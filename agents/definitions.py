"""AgentDefinition 工厂函数 — 每个角色一个构造器。"""
from __future__ import annotations

from typing import Any

from claude_agent_sdk import AgentDefinition

from .config import AGENTS, AgentConfig
from .roles import build_prompt


def _make_definition(
    cfg: AgentConfig,
    feature_id: str,
    milestone: dict[str, Any] | None = None,
) -> AgentDefinition:
    prompt = build_prompt(cfg, feature_id, milestone)
    return AgentDefinition(
        description=cfg.description,
        prompt=prompt,
        disallowedTools=cfg.disallowed_tools or None,
        model=cfg.model,
        effort=cfg.effort,
        permissionMode=cfg.permission_mode,
        maxTurns=cfg.max_turns,
    )


def create_planner(feature_id: str) -> AgentDefinition:
    return _make_definition(AGENTS["planner"], feature_id)


def create_ui_designer(feature_id: str) -> AgentDefinition:
    return _make_definition(AGENTS["ui-designer"], feature_id)


def create_backend_generator(
    feature_id: str, milestone: dict[str, Any] | None = None
) -> AgentDefinition:
    return _make_definition(AGENTS["backend-generator"], feature_id, milestone)


def create_frontend_generator(
    feature_id: str, milestone: dict[str, Any] | None = None
) -> AgentDefinition:
    return _make_definition(AGENTS["frontend-generator"], feature_id, milestone)


def create_mcp_generator(
    feature_id: str, milestone: dict[str, Any] | None = None
) -> AgentDefinition:
    return _make_definition(AGENTS["mcp-generator"], feature_id, milestone)


def create_evaluator(
    feature_id: str, milestone: dict[str, Any] | None = None
) -> AgentDefinition:
    return _make_definition(AGENTS["evaluator"], feature_id, milestone)


def create_qa_agent(feature_id: str) -> AgentDefinition:
    return _make_definition(AGENTS["qa"], feature_id)


DEFINITION_FACTORIES: dict[str, Any] = {
    "planner": create_planner,
    "ui-designer": create_ui_designer,
    "backend-generator": create_backend_generator,
    "frontend-generator": create_frontend_generator,
    "mcp-generator": create_mcp_generator,
    "evaluator": create_evaluator,
    "qa": create_qa_agent,
}
