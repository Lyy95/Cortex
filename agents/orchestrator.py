"""主编排器：Planner → Generator → Evaluator → QA 流水线。"""
from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

from claude_agent_sdk import (
    AssistantMessage,
    ClaudeAgentOptions,
    ResultMessage,
    TextBlock,
    query,
)

from .config import GENERATOR_MAP, PROJECT_ROOT, AgentConfig, AGENTS
from .definitions import (
    create_backend_generator,
    create_evaluator,
    create_frontend_generator,
    create_mcp_generator,
    create_planner,
    create_qa_agent,
)

MAX_RETRIES = 3


# ------------------------------------------------------------------
# 辅助函数
# ------------------------------------------------------------------

def _log(phase: str, msg: str) -> None:
    print(f"[{phase}] {msg}")


def _read_json(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def _write_json(path: Path, data: Any) -> None:
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def _read_text(path: Path) -> str:
    if path.exists():
        return path.read_text(encoding="utf-8")
    return ""


def _check_dependencies(feature_id: str) -> list[str]:
    """检查 feature 的依赖是否全部 done，返回未完成的依赖列表。"""
    fl = _read_json(PROJECT_ROOT / "feature_list.json")
    features = {f["id"]: f for f in fl.get("features", [])}
    target = features.get(feature_id)
    if not target:
        return [f"{feature_id} 不存在"]
    missing = []
    for dep_id in target.get("dependencies", []):
        dep = features.get(dep_id)
        if not dep or dep.get("status") != "done":
            missing.append(dep_id)
    return missing


def _parse_plan_milestones() -> list[dict[str, Any]]:
    """从 artifacts/plan.md 解析 milestone 列表。

    支持的格式：plan.md 中每个 milestone 以 ## M{N} 开头，
    "负责 Generator" 行指明 Generator 类型。
    """
    plan_text = _read_text(PROJECT_ROOT / "artifacts" / "plan.md")
    milestones: list[dict[str, Any]] = []
    current: dict[str, Any] | None = None

    for line in plan_text.splitlines():
        ms_match = re.match(r"^##\s+(M\d+)\s*[—–\-：:]\s*(.+)", line)
        if ms_match:
            if current:
                milestones.append(current)
            current = {
                "milestone_id": ms_match.group(1),
                "title": ms_match.group(2).strip(),
                "generator": "backend",
                "raw_section": "",
            }
        if current:
            current["raw_section"] += line + "\n"
            gen_match = re.match(r"^(?:[-*]\s*)?负责\s*Generator\s*[：:]\s*(.+)", line)
            if gen_match:
                gen_label = gen_match.group(1).strip()
                current["generator"] = GENERATOR_MAP.get(gen_label, gen_label)

    if current:
        milestones.append(current)
    return milestones


def _parse_verdict() -> str:
    """从 artifacts/feedback.md 提取 verdict。"""
    text = _read_text(PROJECT_ROOT / "artifacts" / "feedback.md")
    for line in text.splitlines():
        m = re.match(r"^verdict:\s*(PASS|FAIL|HUMAN_NEEDED)", line, re.IGNORECASE)
        if m:
            return m.group(1).upper()
    return "UNKNOWN"


def _parse_qa_verdict() -> str:
    """从 artifacts/qa-report.md 提取 QA VERDICT。"""
    text = _read_text(PROJECT_ROOT / "artifacts" / "qa-report.md")
    for line in text.splitlines():
        m = re.match(r"^(?:\*\*)?QA\s+VERDICT:\s*\*?\*?(PASS|FAIL)", line, re.IGNORECASE)
        if m:
            return m.group(1).upper()
    return "UNKNOWN"


def _update_feature_status(feature_id: str, status: str, evidence: str = "") -> None:
    fl_path = PROJECT_ROOT / "feature_list.json"
    fl = _read_json(fl_path)
    for feat in fl.get("features", []):
        if feat["id"] == feature_id:
            feat["status"] = status
            if evidence:
                feat["evidence"] = evidence
            break
    _write_json(fl_path, fl)


# ------------------------------------------------------------------
# Agent 运行器
# ------------------------------------------------------------------

async def run_agent(name: str, definition: Any) -> str:
    """派发一个 Agent 子代理，收集文本输出。"""
    _log(name, "启动...")

    options = ClaudeAgentOptions(
        model=definition.model,
        permission_mode=definition.permissionMode,
        disallowed_tools=definition.disallowedTools or [],
        cwd=str(PROJECT_ROOT),
        max_turns=definition.maxTurns,
        effort=definition.effort,
    )

    result_parts: list[str] = []
    async for message in query(prompt=definition.prompt, options=options):
        if isinstance(message, AssistantMessage):
            for block in message.content:
                if isinstance(block, TextBlock):
                    result_parts.append(block.text)
        elif isinstance(message, ResultMessage):
            _log(name, f"完成 (cost=${message.total_cost_usd:.4f})")

    return "\n".join(result_parts)


# ------------------------------------------------------------------
# 主流水线
# ------------------------------------------------------------------

async def run_pipeline(feature_id: str) -> bool:
    """运行完整的 Planner→Generator→Evaluator→QA 流水线。返回 True 表示成功。"""

    # 0. 前置检查
    missing = _check_dependencies(feature_id)
    if missing:
        _log("检查", f"依赖未完成: {', '.join(missing)}")
        return False

    _log("流水线", f"开始 {feature_id}")

    # Phase 1: Planner
    _log("Phase 1", "运行 Planner...")
    await run_agent("planner", create_planner(feature_id))

    milestones = _parse_plan_milestones()
    if not milestones:
        _log("Phase 1", "plan.md 中没有解析到 milestone，终止")
        return False
    _log("Phase 1", f"解析到 {len(milestones)} 个 milestone")

    # Phase 2+3: Generator → Evaluator 循环
    for ms in milestones:
        ms_id = ms["milestone_id"]
        gen_type = ms["generator"]
        _log("Phase 2", f"Milestone {ms_id}: {ms['title']} (Generator: {gen_type})")

        generator_factory = {
            "backend-generator": create_backend_generator,
            "frontend-generator": create_frontend_generator,
            "mcp-generator": create_mcp_generator,
        }.get(gen_type)

        if not generator_factory:
            _log("Phase 2", f"未知 Generator 类型: {gen_type}，跳过")
            continue

        passed = False
        for retry in range(MAX_RETRIES):
            _log("Phase 2", f"  迭代 {retry + 1}/{MAX_RETRIES}")

            # Generator
            await run_agent(gen_type, generator_factory(feature_id, ms))

            # Evaluator
            _log("Phase 3", "  运行 Evaluator...")
            await run_agent("evaluator", create_evaluator(feature_id, ms))

            verdict = _parse_verdict()
            _log("Phase 3", f"  Verdict: {verdict}")

            if verdict == "PASS":
                passed = True
                break
            elif verdict == "HUMAN_NEEDED":
                _log("Phase 3", "  需要人工介入，终止流水线")
                _log("Phase 3", "  详情见 artifacts/feedback.md")
                return False
            else:
                if retry < MAX_RETRIES - 1:
                    _log("Phase 3", "  FAIL — Generator 将读取反馈并重试")

        if not passed:
            _log("Phase 2", f"  Milestone {ms_id} 达到最大重试次数，终止")
            return False

        _log("Phase 2", f"  Milestone {ms_id} PASS ✓")

    # Phase 4: QA
    _log("Phase 4", "运行 QA Agent...")
    await run_agent("qa", create_qa_agent(feature_id))

    qa_verdict = _parse_qa_verdict()
    _log("Phase 4", f"QA Verdict: {qa_verdict}")

    if qa_verdict == "PASS":
        _update_feature_status(feature_id, "done", f"QA PASS — 流水线自动验证通过")
        _log("完成", f"{feature_id} 全部通过 ✓")
        return True
    else:
        _log("Phase 4", "QA 未通过，详情见 artifacts/qa-report.md")
        return False


async def run_single_agent(agent_name: str, feature_id: str) -> str:
    """单独运行某个 Agent。"""
    from .definitions import DEFINITION_FACTORIES

    factory = DEFINITION_FACTORIES.get(agent_name)
    if not factory:
        raise ValueError(f"未知 Agent: {agent_name}。可选: {', '.join(DEFINITION_FACTORIES)}")

    definition = factory(feature_id)
    return await run_agent(agent_name, definition)
