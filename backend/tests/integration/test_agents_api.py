from collections.abc import AsyncIterator
from unittest.mock import patch

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from main import app
from models.base import Base
from storage.database import get_session


@pytest.fixture
async def client() -> AsyncIterator[AsyncClient]:  # type: ignore[misc]
    engine = create_async_engine("sqlite+aiosqlite://", echo=False)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, expire_on_commit=False)

    async def override_session() -> AsyncIterator[AsyncSession]:
        async with factory() as session:
            yield session

    app.dependency_overrides[get_session] = override_session
    transport = ASGITransport(app=app)  # type: ignore[arg-type]
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac
    app.dependency_overrides.clear()
    await engine.dispose()


async def _create_personal_space(client: AsyncClient) -> str:
    response = await client.post(
        "/api/v1/spaces",
        json={"name": "Personal", "space_type": "personal"},
    )
    assert response.status_code == 201
    return str(response.json()["id"])


async def test_list_agents_auto_seeds_catalog(client: AsyncClient) -> None:
    response = await client.get("/api/v1/agents")

    assert response.status_code == 200
    body = response.json()
    assert body["total"] >= 8
    names = {item["name"] for item in body["items"]}
    assert {"Planner", "Frontend Generator", "Researcher"}.issubset(names)
    assert body["items"][0]["permission_policy"]["requires_memory_confirmation"] is True


async def test_get_agent_detail_by_slug(client: AsyncClient) -> None:
    response = await client.get("/api/v1/agents/planner")

    assert response.status_code == 200
    body = response.json()
    assert body["slug"] == "planner"
    assert body["role_file_path"] == "project-management/project-manager-senior.md"
    assert "milestone" in " ".join(body["output_types"])


async def test_agent_scenarios_include_steps(client: AsyncClient) -> None:
    response = await client.get("/api/v1/agent-scenarios")

    assert response.status_code == 200
    body = response.json()
    development = next(
        item for item in body["items"] if item["scenario_type"] == "development"
    )
    assert development["is_system_preset"] is True
    assert len(development["steps"]) >= 4


async def test_create_custom_agent_scenario(client: AsyncClient) -> None:
    agents_response = await client.get("/api/v1/agents")
    agent_ids = [item["id"] for item in agents_response.json()["items"][:2]]

    response = await client.post(
        "/api/v1/agent-scenarios",
        json={
            "name": "我的研究写作流",
            "description": "研究后输出文章",
            "scenario_type": "custom",
            "agent_ids": agent_ids,
            "default_input_sources": ["当前 space"],
            "default_output_type": "研究文章",
        },
    )

    assert response.status_code == 201
    body = response.json()
    assert body["name"] == "我的研究写作流"
    assert len(body["steps"]) == 2


async def test_agent_workflows_include_default_plan(client: AsyncClient) -> None:
    scenario = (await client.get("/api/v1/agent-scenarios")).json()["items"][0]

    response = await client.get(f"/api/v1/agent-workflows?scenario_id={scenario['id']}")

    assert response.status_code == 200
    body = response.json()
    assert body["total"] >= 1
    workflow = body["items"][0]
    assert workflow["scenario_id"] == scenario["id"]
    assert workflow["nodes"][0]["node_order"] == 1

    plan_response = await client.post(f"/api/v1/agent-workflows/{workflow['id']}/plan")
    assert plan_response.status_code == 200
    assert "不自动运行" in plan_response.json()["summary"]
    assert plan_response.json()["steps"][0]["bound_code_agent"]


async def test_create_and_update_agent_workflow(client: AsyncClient) -> None:
    scenario = (await client.get("/api/v1/agent-scenarios")).json()["items"][0]
    agents = (await client.get("/api/v1/agents")).json()["items"][:2]

    create_response = await client.post(
        "/api/v1/agent-workflows",
        json={
            "scenario_id": scenario["id"],
            "name": "我的产品开发流",
            "description": "可拖拽排序的线性 Agent 工作流",
            "nodes": [
                {
                    "agent_id": agents[0]["id"],
                    "node_order": 1,
                    "input_contract": "需求",
                    "output_contract": "计划",
                },
                {
                    "agent_id": agents[1]["id"],
                    "node_order": 2,
                    "input_contract": "计划",
                    "output_contract": "实现",
                },
            ],
        },
    )
    assert create_response.status_code == 201
    workflow_id = create_response.json()["id"]

    update_response = await client.put(
        f"/api/v1/agent-workflows/{workflow_id}",
        json={
            "nodes": [
                {
                    "agent_id": agents[1]["id"],
                    "node_order": 1,
                    "input_contract": "计划",
                    "output_contract": "实现",
                },
                {
                    "agent_id": agents[0]["id"],
                    "node_order": 2,
                    "input_contract": "实现结果",
                    "output_contract": "验收",
                },
            ]
        },
    )

    assert update_response.status_code == 200
    nodes = update_response.json()["nodes"]
    assert [node["agent_id"] for node in nodes] == [agents[1]["id"], agents[0]["id"]]


async def test_create_agent_run_and_memory_candidate(client: AsyncClient) -> None:
    space_id = await _create_personal_space(client)
    agent = (await client.get("/api/v1/agents/planner")).json()
    scenario = (await client.get("/api/v1/agent-scenarios")).json()["items"][0]

    response = await client.post(
        "/api/v1/agent-runs",
        json={
            "space_id": space_id,
            "agent_id": agent["id"],
            "scenario_id": scenario["id"],
            "bound_code_agent": agent["bound_code_agent"],
            "trigger_source": "python -m agents feat-015",
            "input_summary": "分析 Agent 模块需求",
            "output_summary": "输出功能清单与数据模型",
            "artifact_refs": ["artifacts/plan.md"],
            "tool_call_refs": ["cortex.search"],
            "memory_candidates": [
                {
                    "target_space_id": space_id,
                    "content": "Agent 调用轨迹属于 L3 原始记录。",
                    "metadata": {"source": "integration-test"},
                    "tags": ["agent"],
                    "confidence": 0.88,
                }
            ],
        },
    )

    assert response.status_code == 201
    run_id = response.json()["id"]
    candidates_response = await client.get(
        f"/api/v1/agent-memory-candidates?run_id={run_id}"
    )
    assert candidates_response.status_code == 200
    assert candidates_response.json()["items"][0]["status"] == "pending"


async def test_accept_memory_candidate_creates_memory(client: AsyncClient) -> None:
    space_id = await _create_personal_space(client)
    agent = (await client.get("/api/v1/agents/planner")).json()
    run_response = await client.post(
        "/api/v1/agent-runs",
        json={
            "space_id": space_id,
            "agent_id": agent["id"],
            "bound_code_agent": agent["bound_code_agent"],
            "trigger_source": "manual",
            "input_summary": "候选记忆确认",
            "output_summary": "生成候选记忆",
            "memory_candidates": [
                {
                    "target_space_id": space_id,
                    "content": "候选记忆确认后才写入长期记忆。",
                    "metadata": {"source": "integration-test"},
                    "tags": ["policy"],
                    "confidence": 0.91,
                }
            ],
        },
    )
    run_id = run_response.json()["id"]
    candidate = (
        await client.get(f"/api/v1/agent-memory-candidates?run_id={run_id}")
    ).json()["items"][0]

    with patch("services.memory_service.generate_embedding", return_value=[1.0, 0.0]):
        accept_response = await client.post(
            f"/api/v1/agent-memory-candidates/{candidate['id']}/accept"
        )

    memories_response = await client.get(f"/api/v1/spaces/{space_id}/memories")
    assert accept_response.status_code == 200
    assert accept_response.json()["status"] == "accepted"
    assert memories_response.json()["items"][0]["content"] == "候选记忆确认后才写入长期记忆。"
