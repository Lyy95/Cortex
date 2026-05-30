"""Agent 配置：角色文件、工具权限、验证命令、模型映射。

模型配置集中在 MODEL_MAP 里，换模型只改这一处。
"""
from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path

AGENCY_AGENTS_DIR = Path.home() / "agency-agents"
PROJECT_ROOT = Path(__file__).resolve().parent.parent

# ------------------------------------------------------------------
# 模型映射 — 换模型只改这里
# ------------------------------------------------------------------
MODEL_MAP: dict[str, str] = {
    "planner": "claude-sonnet-4-20250514",
    "ui-designer": "claude-sonnet-4-20250514",
    "backend-generator": "claude-sonnet-4-20250514",
    "frontend-generator": "claude-sonnet-4-20250514",
    "mcp-generator": "claude-sonnet-4-20250514",
    "evaluator": "claude-sonnet-4-20250514",
    "qa": "claude-sonnet-4-20250514",
}

# ------------------------------------------------------------------
# Effort 级别 — low / medium / high / xhigh / max
# ------------------------------------------------------------------
EFFORT_MAP: dict[str, str] = {
    "planner": "high",
    "ui-designer": "high",
    "backend-generator": "high",
    "frontend-generator": "high",
    "mcp-generator": "high",
    "evaluator": "high",
    "qa": "high",
}


@dataclass(frozen=True)
class AgentConfig:
    name: str
    description: str
    role_files: list[str]
    allowed_tools: list[str] | None = None
    disallowed_tools: list[str] = field(default_factory=list)
    writable_paths: list[str] = field(default_factory=list)
    forbidden_paths: list[str] = field(default_factory=list)
    verify_commands: list[str] = field(default_factory=list)
    max_turns: int = 30
    permission_mode: str = "acceptEdits"

    @property
    def model(self) -> str:
        return MODEL_MAP.get(self.name, "claude-sonnet-4-20250514")

    @property
    def effort(self) -> str:
        return EFFORT_MAP.get(self.name, "high")

    def role_file_paths(self) -> list[Path]:
        return [AGENCY_AGENTS_DIR / rf for rf in self.role_files]


# ------------------------------------------------------------------
# 6 个 Agent 定义
# ------------------------------------------------------------------

PLANNER = AgentConfig(
    name="planner",
    description="Planner: 把功能拆解为 milestone + 验收标准",
    role_files=["project-management/project-manager-senior.md"],
    disallowed_tools=["Edit", "Bash"],
    writable_paths=["artifacts/plan.md"],
    forbidden_paths=["backend/", "frontend/", "tests/"],
    max_turns=20,
)

UI_DESIGNER = AgentConfig(
    name="ui-designer",
    description="UI Designer: 产出 Cortex 产品 UI 设计系统、信息架构和可执行界面 brief",
    role_files=["design/design-ui-designer.md"],
    writable_paths=["artifacts/ui-design-brief.md"],
    forbidden_paths=["backend/", "frontend/src/", "tests/"],
    verify_commands=[
        "test -s artifacts/ui-design-brief.md",
    ],
    max_turns=25,
)

BACKEND_GENERATOR = AgentConfig(
    name="backend-generator",
    description="Backend Generator: 实现后端 milestone",
    role_files=["engineering/engineering-backend-architect.md"],
    writable_paths=["backend/src/", "backend/tests/"],
    forbidden_paths=["frontend/", "artifacts/"],
    verify_commands=[
        "source backend/.venv/bin/activate && python -m pytest backend/tests/ -v --tb=short",
        "source backend/.venv/bin/activate && python -m mypy backend/src --strict --no-error-summary",
        "source backend/.venv/bin/activate && python -m ruff check backend/src",
    ],
    max_turns=50,
)

FRONTEND_GENERATOR = AgentConfig(
    name="frontend-generator",
    description="Frontend Generator: 实现前端 milestone",
    role_files=["engineering/engineering-frontend-developer.md"],
    writable_paths=["frontend/src/"],
    forbidden_paths=["backend/", "artifacts/"],
    verify_commands=[
        "cd frontend && npm run typecheck",
        "cd frontend && npm run lint",
        "cd frontend && npm run test",
    ],
    max_turns=50,
)

MCP_GENERATOR = AgentConfig(
    name="mcp-generator",
    description="MCP Generator: 实现 MCP 协议层",
    role_files=["engineering/engineering-backend-architect.md"],
    writable_paths=["backend/src/mcp/"],
    forbidden_paths=["frontend/", "artifacts/"],
    verify_commands=[
        "source backend/.venv/bin/activate && python -m pytest backend/tests/ -v --tb=short",
        "source backend/.venv/bin/activate && python -m mypy backend/src --strict --no-error-summary",
    ],
    max_turns=50,
)

EVALUATOR = AgentConfig(
    name="evaluator",
    description="Evaluator: 独立验证 Generator 产出",
    role_files=[
        "engineering/engineering-code-reviewer.md",
        "testing/testing-evidence-collector.md",
    ],
    disallowed_tools=["Write", "Edit"],
    writable_paths=["artifacts/feedback.md", "artifacts/status.md"],
    forbidden_paths=["backend/src/", "frontend/src/"],
    verify_commands=[
        "source backend/.venv/bin/activate && python -m pytest backend/tests/ -v --tb=short",
        "source backend/.venv/bin/activate && python -m mypy backend/src --strict --no-error-summary",
        "source backend/.venv/bin/activate && python -m ruff check backend/src",
    ],
    max_turns=30,
)

QA_AGENT = AgentConfig(
    name="qa",
    description="QA Agent: 端到端集成验证",
    role_files=["testing/testing-reality-checker.md"],
    writable_paths=["tests/e2e/", "artifacts/qa-report.md"],
    forbidden_paths=["backend/src/", "frontend/src/"],
    max_turns=40,
)


AGENTS: dict[str, AgentConfig] = {
    "planner": PLANNER,
    "ui-designer": UI_DESIGNER,
    "backend-generator": BACKEND_GENERATOR,
    "frontend-generator": FRONTEND_GENERATOR,
    "mcp-generator": MCP_GENERATOR,
    "evaluator": EVALUATOR,
    "qa": QA_AGENT,
}

GENERATOR_MAP: dict[str, str] = {
    "后端": "backend-generator",
    "前端": "frontend-generator",
    "MCP": "mcp-generator",
    "backend": "backend-generator",
    "frontend": "frontend-generator",
    "mcp": "mcp-generator",
}
