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


def _list_prd_files() -> str:
    prd_dirs = [PROJECT_ROOT / "PRD", PROJECT_ROOT / "docs" / "PRD"]
    files = [path for prd_dir in prd_dirs if prd_dir.exists() for path in prd_dir.glob("*.md")]
    return "\n".join(f"- {f.relative_to(PROJECT_ROOT)}" for f in files) or "（无 PRD 文件）"


# ------------------------------------------------------------------
# Layer 3: 任务指令构造
# ------------------------------------------------------------------

def _build_planner_instructions(feature_id: str) -> str:
    feat = _read_feature(feature_id)
    feat_desc = f"- ID: {feat['id']}\n- 名称: {feat['name']}\n- 描述: {feat['description']}" if feat else feature_id

    prd_list = _list_prd_files()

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


def _build_ui_designer_instructions(feature_id: str) -> str:
    feat = _read_feature(feature_id)
    feat_desc = f"- ID: {feat['id']}\n- 名称: {feat['name']}\n- 描述: {feat['description']}" if feat else feature_id
    prd_list = _list_prd_files()

    return f"""你是 UI Designer。请为 Cortex 产出产品级 UI 设计 brief，写入 artifacts/ui-design-brief.md。

【本期功能 / 目标】
{feat_desc}

【参考产品文档】
{prd_list}

【必须先阅读】
- AGENTS.md
- feature_list.json
- artifacts/plan.md
- artifacts/feedback.md（如果存在）
- 上方列出的 PRD 文档
- frontend/src/App.tsx（只读，用于理解当前 UI，不要修改）

【输出文件】
你只能写入 artifacts/ui-design-brief.md。
不要修改 backend/、frontend/src/、tests/ 或其他生产代码。

【brief 必须包含】
- 产品定位判断：Cortex 为什么不是聊天客户端，而是 AI 记忆中枢
- 信息架构：Spaces / Memory Workspace / Space Inspector
- 视觉系统：颜色、字体层级、spacing、radius、状态色、深浅模式原则
- 核心组件：空间导航、空间概览、沉淀记忆、语义搜索、最近沉淀、MCP 接入、边界策略
- 关键文案：避免聊天语义，突出记忆写入、空间隔离、MCP 召回
- 交互状态：未选择空间、空空间、写入中/成功/失败、搜索中/空结果、MCP 未配置、错误提示
- React/Tailwind 落地建议：组件层级、布局栅格、可访问性注意点
- 设计 QA checklist：实现后如何人工验收

【约束】
- WCAG AA minimum
- UI 要像现代桌面客户端，但不能把中间区域设计成对话框
- 不新增 PRD 之外的产品能力，只能设计当前前端已有能力和合理占位
- 完成后说："UI Designer brief 完成，等待 Frontend Generator 实现"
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
    frontend_context = ""
    if cfg.name == "frontend-generator":
        frontend_context = """
【前端设计上下文，必须阅读】
- docs/specs/Cortex-个人AI数据资产控制台设计规范.md
- artifacts/ui-design-brief.md
- feature_list.json 中 product_focus.design_spec 与当前 feature 的 acceptance_criteria

【前端实现约束】
- 严格按设计规范实现：Top Bar + Left Nav + Main Workspace + Right Boundary Panel
- 不要实现聊天客户端语义：禁止新对话、发送消息、聊天历史、聊天气泡、底部 chat composer
- Agents / Skills / Harness 只做轻量资产面板，不做 runtime、编排、市场或通用 DevOps
- MCP 配置和工具列表必须可见，不能藏到深层设置页
- 所有写入、搜索、调用文案必须显示当前 space 边界
"""

    return f"""你是 {cfg.description}。完成当前 milestone 的所有任务。

先阅读 artifacts/plan.md 了解完整计划。
如果 artifacts/feedback.md 有 FAIL 反馈，先读清楚再动手。

{ms_info}
{frontend_context}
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
    else:
        feat = _read_feature(feature_id)
        if feat:
            ms_info = f"""【当前 Feature】
- ID: {feat.get('id', feature_id)}
- 名称: {feat.get('name', '')}
- 描述: {feat.get('description', '')}
- 验收标准: {json.dumps(feat.get('acceptance_criteria', []), ensure_ascii=False, indent=2)}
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
    elif cfg.name == "ui-designer":
        layer3 = _build_ui_designer_instructions(feature_id)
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
