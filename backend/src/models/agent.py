from datetime import UTC, datetime

from sqlalchemy import JSON, Boolean, Float, ForeignKey, Index, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column
from ulid import ULID

from .base import Base


def _generate_ulid() -> str:
    return str(ULID())


class AgentAsset(Base):
    __tablename__ = "agent_assets"
    __table_args__ = (
        Index("ix_agent_assets_slug", "slug", unique=True),
        Index("ix_agent_assets_status", "status"),
    )

    id: Mapped[str] = mapped_column(String(26), primary_key=True, default=_generate_ulid)
    slug: Mapped[str] = mapped_column(String(120), nullable=False)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    value_prop: Mapped[str] = mapped_column(Text, nullable=False)
    avatar: Mapped[str] = mapped_column(String(12), nullable=False)
    icon_gradient: Mapped[str] = mapped_column(String(255), nullable=False)
    source_type: Mapped[str] = mapped_column(String(40), nullable=False)
    source_path: Mapped[str | None] = mapped_column(Text, nullable=True, default=None)
    role_file_path: Mapped[str | None] = mapped_column(Text, nullable=True, default=None)
    role_file_summary: Mapped[str | None] = mapped_column(Text, nullable=True, default=None)
    bound_code_agent: Mapped[str] = mapped_column(String(40), nullable=False)
    status: Mapped[str] = mapped_column(String(40), nullable=False)
    categories: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    scenario_tags: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    input_types: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    output_types: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    version: Mapped[str] = mapped_column(String(40), nullable=False, default="v1")
    created_at: Mapped[datetime] = mapped_column(
        nullable=False, default=lambda: datetime.now(UTC)
    )
    updated_at: Mapped[datetime] = mapped_column(
        nullable=False, default=lambda: datetime.now(UTC), onupdate=lambda: datetime.now(UTC)
    )


class AgentPermissionPolicy(Base):
    __tablename__ = "agent_permission_policies"

    agent_id: Mapped[str] = mapped_column(
        String(26),
        ForeignKey("agent_assets.id", ondelete="CASCADE"),
        primary_key=True,
    )
    readable_space_policy: Mapped[str] = mapped_column(Text, nullable=False)
    writable_space_policy: Mapped[str] = mapped_column(Text, nullable=False)
    allowed_mcp_tools: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    requires_memory_confirmation: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True
    )
    cross_space_read_allowed: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False
    )
    notes: Mapped[str | None] = mapped_column(Text, nullable=True, default=None)


class AgentScenario(Base):
    __tablename__ = "agent_scenarios"
    __table_args__ = (
        Index("ix_agent_scenarios_type", "scenario_type"),
        Index("ix_agent_scenarios_preset", "is_system_preset"),
    )

    id: Mapped[str] = mapped_column(String(26), primary_key=True, default=_generate_ulid)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    scenario_type: Mapped[str] = mapped_column(String(80), nullable=False)
    owner_space_id: Mapped[str | None] = mapped_column(
        String(26),
        ForeignKey("memory_spaces.id", ondelete="SET NULL"),
        nullable=True,
        default=None,
    )
    is_system_preset: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    default_input_sources: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    default_output_type: Mapped[str] = mapped_column(String(120), nullable=False)
    memory_write_policy: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        nullable=False, default=lambda: datetime.now(UTC)
    )
    updated_at: Mapped[datetime] = mapped_column(
        nullable=False, default=lambda: datetime.now(UTC), onupdate=lambda: datetime.now(UTC)
    )


class AgentScenarioStep(Base):
    __tablename__ = "agent_scenario_steps"
    __table_args__ = (Index("ix_agent_scenario_steps_scenario", "scenario_id"),)

    id: Mapped[str] = mapped_column(String(26), primary_key=True, default=_generate_ulid)
    scenario_id: Mapped[str] = mapped_column(
        String(26),
        ForeignKey("agent_scenarios.id", ondelete="CASCADE"),
        nullable=False,
    )
    agent_id: Mapped[str] = mapped_column(
        String(26),
        ForeignKey("agent_assets.id", ondelete="CASCADE"),
        nullable=False,
    )
    step_order: Mapped[int] = mapped_column(Integer, nullable=False)
    handoff_contract: Mapped[str] = mapped_column(Text, nullable=False)
    expected_output: Mapped[str] = mapped_column(Text, nullable=False)
    required: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)


class AgentWorkflow(Base):
    __tablename__ = "agent_workflows"
    __table_args__ = (
        Index("ix_agent_workflows_scenario_id", "scenario_id"),
        Index("ix_agent_workflows_default", "is_default"),
    )

    id: Mapped[str] = mapped_column(String(26), primary_key=True, default=_generate_ulid)
    scenario_id: Mapped[str] = mapped_column(
        String(26),
        ForeignKey("agent_scenarios.id", ondelete="CASCADE"),
        nullable=False,
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    layout_mode: Mapped[str] = mapped_column(String(40), nullable=False, default="linear")
    is_default: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    status: Mapped[str] = mapped_column(String(40), nullable=False, default="draft")
    version: Mapped[str] = mapped_column(String(40), nullable=False, default="v1")
    memory_write_policy: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        nullable=False, default=lambda: datetime.now(UTC)
    )
    updated_at: Mapped[datetime] = mapped_column(
        nullable=False, default=lambda: datetime.now(UTC), onupdate=lambda: datetime.now(UTC)
    )


class AgentWorkflowNode(Base):
    __tablename__ = "agent_workflow_nodes"
    __table_args__ = (Index("ix_agent_workflow_nodes_workflow", "workflow_id"),)

    id: Mapped[str] = mapped_column(String(26), primary_key=True, default=_generate_ulid)
    workflow_id: Mapped[str] = mapped_column(
        String(26),
        ForeignKey("agent_workflows.id", ondelete="CASCADE"),
        nullable=False,
    )
    agent_id: Mapped[str] = mapped_column(
        String(26),
        ForeignKey("agent_assets.id", ondelete="CASCADE"),
        nullable=False,
    )
    node_order: Mapped[int] = mapped_column(Integer, nullable=False)
    x: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    y: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    input_contract: Mapped[str] = mapped_column(Text, nullable=False)
    output_contract: Mapped[str] = mapped_column(Text, nullable=False)
    readable_space_policy: Mapped[str] = mapped_column(Text, nullable=False)
    writable_space_policy: Mapped[str] = mapped_column(Text, nullable=False)
    memory_candidate_policy: Mapped[str] = mapped_column(Text, nullable=False)
    config: Mapped[dict[str, object] | None] = mapped_column(JSON, nullable=True, default=None)


class AgentWorkflowEdge(Base):
    __tablename__ = "agent_workflow_edges"
    __table_args__ = (Index("ix_agent_workflow_edges_workflow", "workflow_id"),)

    id: Mapped[str] = mapped_column(String(26), primary_key=True, default=_generate_ulid)
    workflow_id: Mapped[str] = mapped_column(
        String(26),
        ForeignKey("agent_workflows.id", ondelete="CASCADE"),
        nullable=False,
    )
    source_node_id: Mapped[str] = mapped_column(
        String(26),
        ForeignKey("agent_workflow_nodes.id", ondelete="CASCADE"),
        nullable=False,
    )
    target_node_id: Mapped[str] = mapped_column(
        String(26),
        ForeignKey("agent_workflow_nodes.id", ondelete="CASCADE"),
        nullable=False,
    )
    handoff_contract: Mapped[str] = mapped_column(Text, nullable=False)
    condition: Mapped[str | None] = mapped_column(Text, nullable=True, default=None)


class AgentRun(Base):
    __tablename__ = "agent_runs"
    __table_args__ = (
        Index("ix_agent_runs_space_id", "space_id"),
        Index("ix_agent_runs_agent_id", "agent_id"),
        Index("ix_agent_runs_scenario_id", "scenario_id"),
    )

    id: Mapped[str] = mapped_column(String(26), primary_key=True, default=_generate_ulid)
    space_id: Mapped[str] = mapped_column(
        String(26),
        ForeignKey("memory_spaces.id", ondelete="CASCADE"),
        nullable=False,
    )
    agent_id: Mapped[str] = mapped_column(
        String(26),
        ForeignKey("agent_assets.id", ondelete="CASCADE"),
        nullable=False,
    )
    scenario_id: Mapped[str | None] = mapped_column(
        String(26),
        ForeignKey("agent_scenarios.id", ondelete="SET NULL"),
        nullable=True,
        default=None,
    )
    bound_code_agent: Mapped[str] = mapped_column(String(40), nullable=False)
    trigger_source: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String(40), nullable=False)
    input_summary: Mapped[str] = mapped_column(Text, nullable=False)
    output_summary: Mapped[str] = mapped_column(Text, nullable=False)
    artifact_refs: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    tool_call_refs: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    started_at: Mapped[datetime] = mapped_column(
        nullable=False, default=lambda: datetime.now(UTC)
    )
    ended_at: Mapped[datetime | None] = mapped_column(nullable=True, default=None)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True, default=None)


class AgentMemoryCandidate(Base):
    __tablename__ = "agent_memory_candidates"
    __table_args__ = (
        Index("ix_agent_memory_candidates_run_id", "run_id"),
        Index("ix_agent_memory_candidates_target_space_id", "target_space_id"),
    )

    id: Mapped[str] = mapped_column(String(26), primary_key=True, default=_generate_ulid)
    run_id: Mapped[str] = mapped_column(
        String(26),
        ForeignKey("agent_runs.id", ondelete="CASCADE"),
        nullable=False,
    )
    target_space_id: Mapped[str] = mapped_column(
        String(26),
        ForeignKey("memory_spaces.id", ondelete="CASCADE"),
        nullable=False,
    )
    content: Mapped[str] = mapped_column(Text, nullable=False)
    metadata_: Mapped[dict[str, object] | None] = mapped_column(
        "metadata", JSON, nullable=True, default=None
    )
    tags: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    confidence: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    status: Mapped[str] = mapped_column(String(40), nullable=False, default="pending")
    reviewed_at: Mapped[datetime | None] = mapped_column(nullable=True, default=None)
    created_at: Mapped[datetime] = mapped_column(
        nullable=False, default=lambda: datetime.now(UTC)
    )
