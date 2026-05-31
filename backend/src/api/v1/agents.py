from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from api.v1.schemas import (
    AgentAssetResponse,
    AgentListResponse,
    AgentMemoryCandidateListResponse,
    AgentMemoryCandidateResponse,
    AgentPermissionPolicyResponse,
    AgentRunCreate,
    AgentRunListResponse,
    AgentRunResponse,
    AgentScenarioCreate,
    AgentScenarioListResponse,
    AgentScenarioResponse,
    AgentScenarioStepResponse,
    AgentSyncResponse,
)
from models.agent import (
    AgentAsset,
    AgentMemoryCandidate,
    AgentPermissionPolicy,
    AgentRun,
    AgentScenario,
    AgentScenarioStep,
)
from services import agent_service
from storage.database import get_session

router = APIRouter(tags=["agents"])


def _permission_response(
    policy: AgentPermissionPolicy | None,
) -> AgentPermissionPolicyResponse | None:
    if policy is None:
        return None
    return AgentPermissionPolicyResponse.model_validate(policy)


def _run_response(run: AgentRun) -> AgentRunResponse:
    return AgentRunResponse.model_validate(run)


def _candidate_response(
    candidate: AgentMemoryCandidate,
) -> AgentMemoryCandidateResponse:
    return AgentMemoryCandidateResponse(
        id=candidate.id,
        run_id=candidate.run_id,
        target_space_id=candidate.target_space_id,
        content=candidate.content,
        metadata=candidate.metadata_,
        tags=candidate.tags,
        confidence=candidate.confidence,
        status=candidate.status,
        reviewed_at=candidate.reviewed_at,
        created_at=candidate.created_at,
    )


def _step_response(step: AgentScenarioStep) -> AgentScenarioStepResponse:
    return AgentScenarioStepResponse.model_validate(step)


async def _agent_response(
    session: AsyncSession,
    agent: AgentAsset,
    recent_run_limit: int = 3,
) -> AgentAssetResponse:
    permission = await agent_service.get_agent_permission(session, agent.id)
    recent_runs = await agent_service.list_agent_runs(
        session=session,
        agent_id=agent.id,
        limit=recent_run_limit,
    )
    return AgentAssetResponse(
        id=agent.id,
        slug=agent.slug,
        name=agent.name,
        description=agent.description,
        value_prop=agent.value_prop,
        avatar=agent.avatar,
        icon_gradient=agent.icon_gradient,
        source_type=agent.source_type,
        source_path=agent.source_path,
        role_file_path=agent.role_file_path,
        role_file_summary=agent.role_file_summary,
        role_file_excerpt=agent_service.read_role_file_excerpt(agent),
        bound_code_agent=agent.bound_code_agent,
        status=agent.status,
        categories=agent.categories,
        scenario_tags=agent.scenario_tags,
        input_types=agent.input_types,
        output_types=agent.output_types,
        version=agent.version,
        created_at=agent.created_at,
        updated_at=agent.updated_at,
        permission_policy=_permission_response(permission),
        recent_runs=[_run_response(run) for run in recent_runs],
    )


async def _scenario_response(
    session: AsyncSession,
    scenario: AgentScenario,
) -> AgentScenarioResponse:
    steps = await agent_service.list_scenario_steps(session, scenario.id)
    return AgentScenarioResponse(
        id=scenario.id,
        name=scenario.name,
        description=scenario.description,
        scenario_type=scenario.scenario_type,
        owner_space_id=scenario.owner_space_id,
        is_system_preset=scenario.is_system_preset,
        default_input_sources=scenario.default_input_sources,
        default_output_type=scenario.default_output_type,
        memory_write_policy=scenario.memory_write_policy,
        created_at=scenario.created_at,
        updated_at=scenario.updated_at,
        steps=[_step_response(step) for step in steps],
    )


@router.post("/agents/sync-local", response_model=AgentSyncResponse)
async def sync_local_agents(
    session: AsyncSession = Depends(get_session),
) -> AgentSyncResponse:
    agents = await agent_service.sync_local_agents(session)
    return AgentSyncResponse(
        synced=len(agents),
        items=[await _agent_response(session, agent) for agent in agents],
    )


@router.get("/agents", response_model=AgentListResponse)
async def list_agents(
    scenario_type: str | None = None,
    status: str | None = None,
    bound_code_agent: str | None = None,
    source_type: str | None = None,
    output_type: str | None = None,
    session: AsyncSession = Depends(get_session),
) -> AgentListResponse:
    agents = await agent_service.list_agents(
        session=session,
        scenario_type=scenario_type,
        status=status,
        bound_code_agent=bound_code_agent,
        source_type=source_type,
        output_type=output_type,
    )
    return AgentListResponse(
        items=[await _agent_response(session, agent) for agent in agents],
        total=len(agents),
    )


@router.get("/agents/{agent_id}", response_model=AgentAssetResponse)
async def get_agent(
    agent_id: str,
    session: AsyncSession = Depends(get_session),
) -> AgentAssetResponse:
    agent = await agent_service.get_agent(session, agent_id)
    return await _agent_response(session, agent, recent_run_limit=10)


@router.get("/agent-scenarios", response_model=AgentScenarioListResponse)
async def list_agent_scenarios(
    session: AsyncSession = Depends(get_session),
) -> AgentScenarioListResponse:
    scenarios = await agent_service.list_scenarios(session)
    return AgentScenarioListResponse(
        items=[await _scenario_response(session, scenario) for scenario in scenarios],
        total=len(scenarios),
    )


@router.post(
    "/agent-scenarios",
    response_model=AgentScenarioResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_agent_scenario(
    data: AgentScenarioCreate,
    session: AsyncSession = Depends(get_session),
) -> AgentScenarioResponse:
    scenario = await agent_service.create_scenario(session, data)
    return await _scenario_response(session, scenario)


@router.get("/agent-runs", response_model=AgentRunListResponse)
async def list_agent_runs(
    space_id: str | None = None,
    agent_id: str | None = None,
    scenario_id: str | None = None,
    limit: int = Query(default=20, ge=1, le=100),
    session: AsyncSession = Depends(get_session),
) -> AgentRunListResponse:
    runs = await agent_service.list_agent_runs(
        session=session,
        space_id=space_id,
        agent_id=agent_id,
        scenario_id=scenario_id,
        limit=limit,
    )
    return AgentRunListResponse(items=[_run_response(run) for run in runs], total=len(runs))


@router.post("/agent-runs", response_model=AgentRunResponse, status_code=status.HTTP_201_CREATED)
async def create_agent_run(
    data: AgentRunCreate,
    session: AsyncSession = Depends(get_session),
) -> AgentRunResponse:
    run = await agent_service.create_agent_run(session, data)
    return _run_response(run)


@router.get(
    "/agent-memory-candidates",
    response_model=AgentMemoryCandidateListResponse,
)
async def list_agent_memory_candidates(
    run_id: str | None = None,
    target_space_id: str | None = None,
    candidate_status: str | None = None,
    session: AsyncSession = Depends(get_session),
) -> AgentMemoryCandidateListResponse:
    candidates = await agent_service.list_memory_candidates(
        session=session,
        run_id=run_id,
        target_space_id=target_space_id,
        status=candidate_status,
    )
    return AgentMemoryCandidateListResponse(
        items=[_candidate_response(candidate) for candidate in candidates],
        total=len(candidates),
    )


@router.post(
    "/agent-memory-candidates/{candidate_id}/accept",
    response_model=AgentMemoryCandidateResponse,
)
async def accept_agent_memory_candidate(
    candidate_id: str,
    session: AsyncSession = Depends(get_session),
) -> AgentMemoryCandidateResponse:
    candidate = await agent_service.accept_memory_candidate(session, candidate_id)
    return _candidate_response(candidate)


@router.post(
    "/agent-memory-candidates/{candidate_id}/reject",
    response_model=AgentMemoryCandidateResponse,
)
async def reject_agent_memory_candidate(
    candidate_id: str,
    session: AsyncSession = Depends(get_session),
) -> AgentMemoryCandidateResponse:
    candidate = await agent_service.reject_memory_candidate(session, candidate_id)
    return _candidate_response(candidate)
