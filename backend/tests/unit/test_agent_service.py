from collections.abc import AsyncIterator
from pathlib import Path
from unittest.mock import patch

import pytest
import pytest_asyncio
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from api.v1.schemas import (
    AgentRunCreate,
    AgentScenarioCreate,
    AgentWorkflowCreate,
    AgentWorkflowNodeInput,
    AgentWorkflowUpdate,
    SpaceCreate,
)
from core.config import settings
from models.base import Base
from services.agent_service import (
    accept_memory_candidate,
    create_agent_run,
    create_scenario,
    create_workflow,
    list_agents,
    list_memory_candidates,
    list_scenarios,
    list_workflow_nodes,
    list_workflows,
    sync_local_agents,
    update_workflow,
    workflow_plan_steps,
)
from services.memory_service import list_memories
from services.space_service import create_space


@pytest_asyncio.fixture
async def session() -> AsyncIterator[AsyncSession]:
    engine = create_async_engine("sqlite+aiosqlite://", echo=False)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, expire_on_commit=False)
    async with factory() as session:
        yield session
    await engine.dispose()


def test_agent_seed_can_read_role_summary(tmp_path: Path) -> None:
    root = tmp_path / "agency-agents"
    role_file = root / "project-management" / "project-manager-senior.md"
    role_file.parent.mkdir(parents=True)
    role_file.write_text("# Project Manager\nTurns ideas into milestones.\n", encoding="utf-8")

    assert role_file.exists()


async def test_sync_local_agents_seeds_assets_and_scenarios(
    session: AsyncSession,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    root = tmp_path / "agency-agents"
    role_file = root / "project-management" / "project-manager-senior.md"
    role_file.parent.mkdir(parents=True)
    role_file.write_text("# Project Manager\nTurns ideas into milestones.\n", encoding="utf-8")
    monkeypatch.setattr(settings, "agency_agents_path", str(root))

    agents = await sync_local_agents(session)
    scenarios = await list_scenarios(session)

    planner = next(agent for agent in agents if agent.slug == "planner")
    assert planner.role_file_summary == "Project Manager Turns ideas into milestones."
    assert planner.source_path == str(root)
    assert any(scenario.scenario_type == "development" for scenario in scenarios)


async def test_create_custom_scenario_with_selected_agents(
    session: AsyncSession,
) -> None:
    agents = await list_agents(session)
    selected = [agents[0].id, agents[1].slug]

    scenario = await create_scenario(
        session,
        AgentScenarioCreate(
            name="我的研究写作流",
            description="研究后输出文章",
            scenario_type="custom",
            agent_ids=selected,
            default_input_sources=["当前 space"],
            default_output_type="研究文章",
        ),
    )

    assert scenario.name == "我的研究写作流"
    assert scenario.is_system_preset is False


async def test_default_workflow_created_from_scenario_steps(
    session: AsyncSession,
) -> None:
    scenario = (await list_scenarios(session))[0]

    workflows = await list_workflows(session, scenario_id=scenario.id)
    nodes = await list_workflow_nodes(session, workflows[0].id)

    assert workflows[0].scenario_id == scenario.id
    assert workflows[0].is_default is True
    assert len(nodes) >= 1
    assert nodes[0].node_order == 1
    assert "Memory Space" in nodes[0].readable_space_policy


async def test_create_and_update_workflow_order(
    session: AsyncSession,
) -> None:
    scenario = (await list_scenarios(session))[0]
    agents = await list_agents(session)
    selected = agents[:2]
    workflow = await create_workflow(
        session,
        AgentWorkflowCreate(
            scenario_id=scenario.id,
            name="我的开发工作流",
            description="拖拽排序后的线性流程",
            nodes=[
                AgentWorkflowNodeInput(
                    agent_id=selected[0].id,
                    node_order=1,
                    input_contract="需求",
                    output_contract="计划",
                ),
                AgentWorkflowNodeInput(
                    agent_id=selected[1].id,
                    node_order=2,
                    input_contract="计划",
                    output_contract="实现",
                ),
            ],
        ),
    )

    updated = await update_workflow(
        session,
        workflow.id,
        AgentWorkflowUpdate(
            nodes=[
                AgentWorkflowNodeInput(
                    agent_id=selected[1].id,
                    node_order=1,
                    input_contract="计划",
                    output_contract="实现",
                ),
                AgentWorkflowNodeInput(
                    agent_id=selected[0].id,
                    node_order=2,
                    input_contract="实现结果",
                    output_contract="验收计划",
                ),
            ]
        ),
    )
    nodes = await list_workflow_nodes(session, updated.id)

    assert [node.agent_id for node in nodes] == [selected[1].id, selected[0].id]
    assert [node.node_order for node in nodes] == [1, 2]


async def test_workflow_plan_steps_explain_agents(
    session: AsyncSession,
) -> None:
    workflow = (await list_workflows(session))[0]

    plan = await workflow_plan_steps(session, workflow.id)

    assert len(plan) >= 1
    assert {"agent_name", "bound_code_agent", "memory_candidate_policy"}.issubset(
        plan[0].keys()
    )


async def test_create_agent_run_with_memory_candidate(
    session: AsyncSession,
) -> None:
    space = await create_space(session, SpaceCreate(name="Personal", space_type="personal"))
    agent = (await list_agents(session))[0]
    scenario = (await list_scenarios(session))[0]

    run = await create_agent_run(
        session,
        AgentRunCreate(
            space_id=space.id,
            agent_id=agent.slug,
            scenario_id=scenario.id,
            bound_code_agent=agent.bound_code_agent,
            trigger_source="python -m agents feat-015",
            input_summary="分析 Agent 模块需求",
            output_summary="输出功能清单与数据模型",
            artifact_refs=["artifacts/plan.md"],
            tool_call_refs=["cortex.search"],
            memory_candidates=[
                {
                    "target_space_id": space.id,
                    "content": "Agent 输出进入候选记忆后再确认写入。",
                    "metadata": {"source": "unit-test"},
                    "tags": ["agent"],
                    "confidence": 0.9,
                }
            ],
        ),
    )
    candidates = await list_memory_candidates(session, run_id=run.id)

    assert run.agent_id == agent.id
    assert len(candidates) == 1
    assert candidates[0].status == "pending"


async def test_accept_memory_candidate_writes_memory(
    session: AsyncSession,
) -> None:
    space = await create_space(session, SpaceCreate(name="Personal", space_type="personal"))
    agent = (await list_agents(session))[0]
    run = await create_agent_run(
        session,
        AgentRunCreate(
            space_id=space.id,
            agent_id=agent.id,
            bound_code_agent=agent.bound_code_agent,
            trigger_source="manual import",
            input_summary="候选记忆确认",
            output_summary="生成一条候选记忆",
            memory_candidates=[
                {
                    "target_space_id": space.id,
                    "content": "长期记忆写入必须用户确认。",
                    "metadata": {"source": "agent-run"},
                    "tags": ["policy"],
                    "confidence": 0.95,
                }
            ],
        ),
    )
    candidate = (await list_memory_candidates(session, run_id=run.id))[0]

    with patch("services.memory_service.generate_embedding", return_value=[1.0, 0.0]):
        accepted = await accept_memory_candidate(session, candidate.id)

    memories = await list_memories(session, space.id)
    assert accepted.status == "accepted"
    assert memories[0].content == "长期记忆写入必须用户确认。"
