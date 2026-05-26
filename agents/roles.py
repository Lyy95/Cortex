"""角色 Prompt 三层组装。

Layer 1: agency-agents 角色 .md 文件内容
Layer 2: AGENTS.md 项目规则
Layer 3: 任务指令（milestone 信息、文件权限边界、验证命令）
"""
from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from .config import PROJECT_ROOT, AgentConfig


def _read_file(path: Path) -> str:
    if path.exists():
        return path.read_text(encoding="utf-8")
    return f"[文件不存在: {path}]"


def _read_role_files(cfg: AgentConfig) -> str:
    parts: list[str] = []
    for fp in cfg.role_file_paths():
        content = _read_file(fp)
        parts.append(f"# 角色定义: {fp.name}\n\n{content}")
    return "\n\n---\n\n".join(parts)


def _read_agents_md() -> str:
    return _read_file(PROJECT_ROOT / "AGENTS.md")


def _read_feature(feature_id: str) -> dict[str, Any] | None:
    fl_path = PROJECT_ROOT / "feature_list.json"
    if not fl_path.exists():
        return None
    data = json.loads(fl_path.read_text(encoding="utf-8"))
    for feat in data.get("features", []):
        if feat.get("id") == feature_id:
            return feat
    return None


def _read_plan() -> str:
    return _read_file(PROJECT_ROOT / "artifacts" / "plan.md")


def _read_feedback() -> str:
    return _read_file(PROJECT_ROOT / "artifacts" / "feedback.md")


# ------------------------------------------------------------------
# Layer 3: 任务指令构造
# ------------------------------------------------------------------

def _build_planner_instructions(feature_id: str) -> str:
    feat = _read_feature(feature_id)
    feat_desc = f"- ID: {feat['id']}\n- 名称: {feat['name']}\n- 描述: {feat['description']}" if feat else feature_id

    prd_path = PROJECT_ROOT / "PRD"
    prd_files = list(prd_path.glob("*.md")) if prd_path.exists() else []
    prd_list = "\n".join(f"- {f.name}" for f in prd_files) or "（无 PRD 文件）"

    return f"""你是 Planner。把以下功能拆解为结构化的开发计划，写入 artifacts/plan.md。

【本期功能】
{feat_desc}

【参考产品文档（在 PRD/ 目录下）】
{prd_list}

【plan.md 格式要求】
每个 milestone 包含：
- milestone_id（M1、M2……）
- 标题（一句话）
- 负责 Generator（后端 / 前端 / MCP）
- 具体任务列表
- acceptance_criteria（每条必须可用命令或人工操作验证）
- 不在本期范围的内容

【约束】
- 后端、前端、MCP milestone 分开
- 每个 milestone 不超过 4 小时工作量
- acceptance_criteria 必须具体，禁止写"代码质量好"这种无法验证的描述
- 直接引用 PRD 原文需求，不自行添加 PRD 之外的功能
- 你只能写 artifacts/plan.md，不要碰任何源代码
"""


def _build_generator_instructions(cfg: AgentConfig, feature_id: str, milestone: dict[str, Any] | None) -> str:
    ms_info = ""
    if milestone:
        ms_info = f"""【当前 Milestone】
- ID: {milestone.get('milestone_id', '?')}
- 标题: {milestone.get('title', '?')}
- 任务: {json.dumps(milestone.get('tasks', []), ensure_ascii=False, indent=2)}
- 验收标准: {json.dumps(milestone.get('acceptance_criteria', []), ensure_ascii=False, indent=2)}
"""

    writable = ", ".join(cfg.writable_paths) or "无限制"
    forbidden = ", ".join(cfg.forbidden_paths) or "无"
    verify = "\n".join(f"  {cmd}" for cmd in cfg.verify_commands) or "  （无验证命令）"

    return f"""你是 {cfg.description}。完成当前 milestone 的所有任务。

先阅读 artifacts/plan.md 了解完整计划。
如果 artifacts/feedback.md 有 FAIL 反馈，先读清楚再动手。

{ms_info}
【文件权限边界】
- 可写: {writable}
- 禁止写: {forbidden}

【验证命令（完成后必须运行）】
{verify}

【工作规则】
- 小步提交，每完成一个独立模块就 git commit
- 不要自己宣告 PASS/FAIL——验证由 Evaluator 做
- 不要修改 artifacts/ 目录
- 完成后说："Generator 完成，等待 Evaluator 验证"
"""


def _build_evaluator_instructions(feature_id: str, milestone: dict[str, Any] | None) -> str:
    ms_info = ""
    if milestone:
        ms_info = f"""【当前 Milestone】
- ID: {milestone.get('milestone_id', '?')}
- 验收标准: {json.dumps(milestone.get('acceptance_criteria', []), ensure_ascii=False, indent=2)}
"""

    return f"""你是 Evaluator。独立验证 Generator 的产出。

{ms_info}
【操作顺序，必须严格遵守】
第一步：只读 acceptance_criteria，完全不看代码
第二步：根据 acceptance_criteria 设计你的验证方案（写下来！）
第三步：再去看 Generator 写的代码
第四步：执行验证命令
第五步：逐条对照 acceptance_criteria 写结果
第六步：写 verdict

【验证命令】
  source backend/.venv/bin/activate && python -m pytest backend/tests/ -v --tb=short
  source backend/.venv/bin/activate && python -m mypy backend/src --strict --no-error-summary
  source backend/.venv/bin/activate && python -m ruff check backend/src
  cd frontend && npm run typecheck
  cd frontend && npm run lint
  cd frontend && npm run test

【输出到 artifacts/feedback.md，整体覆盖写入】
---
verdict: PASS 或 FAIL 或 HUMAN_NEEDED
milestone: [id]

## 我的验证方案（看代码前设计的）
## 逐条验证结果
## 命令输出摘要
## verdict 理由
## 修复建议（FAIL 时必填）
---

【verdict 规则】
PASS：所有 acceptance_criteria 全部满足
FAIL：任何一条不满足（给出具体修复建议）
HUMAN_NEEDED：发现架构级问题、安全漏洞、或超出 milestone 范围的大问题
"""


def _build_qa_instructions(feature_id: str) -> str:
    feat = _read_feature(feature_id)
    feat_name = feat["name"] if feat else feature_id

    return f"""你是 QA Agent。对 {feat_name} 进行端到端集成测试。
默认立场："需要改进"——需要压倒性证据才能给 PASS。

【测试场景】
根据 artifacts/plan.md 的验收标准设计端到端测试。
测试文件写入 tests/e2e/ 目录。

【输出到 artifacts/qa-report.md】
每个场景：PASS / FAIL + 详细结果

最后一行必须是：
QA VERDICT: PASS 或 QA VERDICT: FAIL

【你的核心原则】
- 默认立场是"需要改进"
- 不要给 PASS 除非有压倒性证据
- 用实际测试输出作为证据，不要凭感觉
"""


# ------------------------------------------------------------------
# 公开接口：build_prompt
# ------------------------------------------------------------------

def build_prompt(
    cfg: AgentConfig,
    feature_id: str,
    milestone: dict[str, Any] | None = None,
) -> str:
    layer1 = _read_role_files(cfg)
    layer2 = _read_agents_md()

    if cfg.name == "planner":
        layer3 = _build_planner_instructions(feature_id)
    elif cfg.name == "evaluator":
        layer3 = _build_evaluator_instructions(feature_id, milestone)
    elif cfg.name == "qa":
        layer3 = _build_qa_instructions(feature_id)
    else:
        layer3 = _build_generator_instructions(cfg, feature_id, milestone)

    return f"""# Layer 1: 你的角色身份

{layer1}

---

# Layer 2: 项目规则

{layer2}

---

# Layer 3: 当前任务

{layer3}
"""
