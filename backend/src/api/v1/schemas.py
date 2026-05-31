from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, Field


class SpaceCreate(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    space_type: Literal["personal", "project"]
    description: str | None = None


class SpaceUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = Field(default=None)


class SpaceResponse(BaseModel):
    id: str
    name: str
    space_type: str
    description: str | None
    memory_count: int = 0
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class SpaceListResponse(BaseModel):
    items: list[SpaceResponse]
    total: int


class MemoryCreate(BaseModel):
    content: str = Field(min_length=1, max_length=100_000)
    metadata: str | None = None


class MemoryResponse(BaseModel):
    id: str
    space_id: str
    content: str
    metadata: str | None = None
    embedding: list[float] | None = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class MemorySearchRequest(BaseModel):
    query: str = Field(min_length=1)
    limit: int = Field(default=10, ge=1, le=100)


class MemorySearchResult(BaseModel):
    id: str
    space_id: str
    content: str
    metadata: str | None = None
    similarity: float
    created_at: datetime


class MemoryListResponse(BaseModel):
    items: list[MemoryResponse]
    total: int


class AgentPermissionPolicyResponse(BaseModel):
    agent_id: str
    readable_space_policy: str
    writable_space_policy: str
    allowed_mcp_tools: list[str]
    requires_memory_confirmation: bool
    cross_space_read_allowed: bool
    notes: str | None = None

    model_config = {"from_attributes": True}


class AgentRunResponse(BaseModel):
    id: str
    space_id: str
    agent_id: str
    scenario_id: str | None = None
    bound_code_agent: str
    trigger_source: str
    status: str
    input_summary: str
    output_summary: str
    artifact_refs: list[str]
    tool_call_refs: list[str]
    started_at: datetime
    ended_at: datetime | None = None
    error_message: str | None = None

    model_config = {"from_attributes": True}


class AgentAssetResponse(BaseModel):
    id: str
    slug: str
    name: str
    description: str
    value_prop: str
    avatar: str
    icon_gradient: str
    source_type: str
    source_path: str | None = None
    role_file_path: str | None = None
    role_file_summary: str | None = None
    role_file_excerpt: str | None = None
    bound_code_agent: str
    status: str
    categories: list[str]
    scenario_tags: list[str]
    input_types: list[str]
    output_types: list[str]
    version: str
    created_at: datetime
    updated_at: datetime
    permission_policy: AgentPermissionPolicyResponse | None = None
    recent_runs: list[AgentRunResponse] = Field(default_factory=list)

    model_config = {"from_attributes": True}


class AgentListResponse(BaseModel):
    items: list[AgentAssetResponse]
    total: int


class AgentScenarioStepResponse(BaseModel):
    id: str
    scenario_id: str
    agent_id: str
    step_order: int
    handoff_contract: str
    expected_output: str
    required: bool

    model_config = {"from_attributes": True}


class AgentScenarioResponse(BaseModel):
    id: str
    name: str
    description: str
    scenario_type: str
    owner_space_id: str | None = None
    is_system_preset: bool
    default_input_sources: list[str]
    default_output_type: str
    memory_write_policy: str
    created_at: datetime
    updated_at: datetime
    steps: list[AgentScenarioStepResponse] = Field(default_factory=list)

    model_config = {"from_attributes": True}


class AgentScenarioListResponse(BaseModel):
    items: list[AgentScenarioResponse]
    total: int


class AgentScenarioCreate(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    description: str = Field(min_length=1, max_length=5000)
    scenario_type: str = Field(default="custom", min_length=1, max_length=80)
    owner_space_id: str | None = None
    agent_ids: list[str] = Field(default_factory=list)
    default_input_sources: list[str] = Field(default_factory=list)
    default_output_type: str = Field(default="工作产物", min_length=1, max_length=120)
    memory_write_policy: str = Field(
        default="Agent 输出只生成候选记忆，确认后写入目标 Memory Space。",
        min_length=1,
        max_length=1000,
    )


class AgentWorkflowNodeInput(BaseModel):
    agent_id: str
    node_order: int = Field(ge=1)
    x: int = 0
    y: int = 0
    input_contract: str = Field(default="接收上一步交接物或手动输入", max_length=5000)
    output_contract: str = Field(default="输出可交接的工作产物", max_length=5000)
    readable_space_policy: str = Field(default="默认只读取当前 Memory Space", max_length=1000)
    writable_space_policy: str = Field(
        default="只生成候选记忆，确认后写入目标 Memory Space",
        max_length=1000,
    )
    memory_candidate_policy: str = Field(default="输出结论进入候选记忆", max_length=1000)
    config: dict[str, Any] | None = None


class AgentWorkflowCreate(BaseModel):
    scenario_id: str
    name: str = Field(min_length=1, max_length=255)
    description: str = Field(min_length=1, max_length=5000)
    layout_mode: Literal["linear", "canvas"] = "linear"
    is_default: bool = False
    status: str = Field(default="draft", min_length=1, max_length=40)
    memory_write_policy: str = Field(
        default="工作流输出只生成候选记忆，确认后写入目标 Memory Space。",
        min_length=1,
        max_length=1000,
    )
    nodes: list[AgentWorkflowNodeInput] = Field(default_factory=list)


class AgentWorkflowUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = Field(default=None, min_length=1, max_length=5000)
    layout_mode: Literal["linear", "canvas"] | None = None
    is_default: bool | None = None
    status: str | None = Field(default=None, min_length=1, max_length=40)
    memory_write_policy: str | None = Field(default=None, min_length=1, max_length=1000)
    nodes: list[AgentWorkflowNodeInput] | None = None


class AgentWorkflowNodeResponse(BaseModel):
    id: str
    workflow_id: str
    agent_id: str
    node_order: int
    x: int
    y: int
    input_contract: str
    output_contract: str
    readable_space_policy: str
    writable_space_policy: str
    memory_candidate_policy: str
    config: dict[str, Any] | None = None

    model_config = {"from_attributes": True}


class AgentWorkflowEdgeResponse(BaseModel):
    id: str
    workflow_id: str
    source_node_id: str
    target_node_id: str
    handoff_contract: str
    condition: str | None = None

    model_config = {"from_attributes": True}


class AgentWorkflowResponse(BaseModel):
    id: str
    scenario_id: str
    name: str
    description: str
    layout_mode: str
    is_default: bool
    status: str
    version: str
    memory_write_policy: str
    created_at: datetime
    updated_at: datetime
    nodes: list[AgentWorkflowNodeResponse] = Field(default_factory=list)
    edges: list[AgentWorkflowEdgeResponse] = Field(default_factory=list)

    model_config = {"from_attributes": True}


class AgentWorkflowListResponse(BaseModel):
    items: list[AgentWorkflowResponse]
    total: int


class AgentWorkflowPlanStep(BaseModel):
    step_order: int
    agent_id: str
    agent_name: str
    bound_code_agent: str
    input_contract: str
    output_contract: str
    handoff_contract: str
    readable_space_policy: str
    writable_space_policy: str
    memory_candidate_policy: str


class AgentWorkflowPlanResponse(BaseModel):
    workflow_id: str
    summary: str
    steps: list[AgentWorkflowPlanStep]


class AgentMemoryCandidateInput(BaseModel):
    target_space_id: str
    content: str = Field(min_length=1, max_length=100_000)
    metadata: dict[str, Any] | None = None
    tags: list[str] = Field(default_factory=list)
    confidence: float = Field(default=0.0, ge=0.0, le=1.0)


class AgentRunCreate(BaseModel):
    space_id: str
    agent_id: str
    scenario_id: str | None = None
    bound_code_agent: str = Field(min_length=1, max_length=40)
    trigger_source: str = Field(min_length=1, max_length=5000)
    status: str = Field(default="completed", min_length=1, max_length=40)
    input_summary: str = Field(min_length=1, max_length=20_000)
    output_summary: str = Field(min_length=1, max_length=20_000)
    artifact_refs: list[str] = Field(default_factory=list)
    tool_call_refs: list[str] = Field(default_factory=list)
    ended_at: datetime | None = None
    error_message: str | None = None
    memory_candidates: list[AgentMemoryCandidateInput] = Field(default_factory=list)


class AgentRunListResponse(BaseModel):
    items: list[AgentRunResponse]
    total: int


class AgentMemoryCandidateResponse(BaseModel):
    id: str
    run_id: str
    target_space_id: str
    content: str
    metadata: dict[str, Any] | None = None
    tags: list[str]
    confidence: float
    status: str
    reviewed_at: datetime | None = None
    created_at: datetime


class AgentMemoryCandidateListResponse(BaseModel):
    items: list[AgentMemoryCandidateResponse]
    total: int


class AgentSyncResponse(BaseModel):
    synced: int
    items: list[AgentAssetResponse]
