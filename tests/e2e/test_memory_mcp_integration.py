"""E2E tests for memory lifecycle, MCP tools, and space isolation."""
# mypy: ignore-errors — e2e tests import backend modules through the repo root runner

from __future__ import annotations

from dataclasses import dataclass
from typing import TYPE_CHECKING
from unittest.mock import patch

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from cortex_mcp import server as cortex_server
from main import app
from models.base import Base
from storage.database import get_session

if TYPE_CHECKING:
    from collections.abc import AsyncIterator


@dataclass
class IntegrationEnv:
    client: AsyncClient


async def fake_embedding(text: str) -> list[float]:
    lowered = text.lower()
    if "project" in lowered or "roadmap" in lowered:
        return [0.0, 1.0]
    return [1.0, 0.0]


@pytest.fixture
async def env() -> AsyncIterator[IntegrationEnv]:
    engine = create_async_engine("sqlite+aiosqlite://", echo=False)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, expire_on_commit=False)

    async def override_session() -> AsyncIterator[AsyncSession]:
        async with factory() as session:
            yield session

    app.dependency_overrides[get_session] = override_session
    original_factory = cortex_server.async_session_factory
    cortex_server.async_session_factory = factory

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        yield IntegrationEnv(client=client)

    cortex_server.async_session_factory = original_factory
    app.dependency_overrides.clear()
    await engine.dispose()


async def create_space(client: AsyncClient, name: str, space_type: str) -> dict[str, object]:
    response = await client.post(
        "/api/v1/spaces",
        json={"name": name, "space_type": space_type},
    )
    assert response.status_code == 201, response.text
    return dict(response.json())


async def test_rest_memory_lifecycle(env: IntegrationEnv) -> None:
    project = await create_space(env.client, "Memory Lifecycle", "project")

    with patch("services.memory_service.generate_embedding", side_effect=fake_embedding):
        created = await env.client.post(
            f"/api/v1/spaces/{project['id']}/memories",
            json={"content": "project roadmap memory", "metadata": '{"source":"e2e"}'},
        )
        assert created.status_code == 201, created.text
        memory = created.json()

        listed = await env.client.get(f"/api/v1/spaces/{project['id']}/memories")
        assert listed.status_code == 200
        assert listed.json()["total"] == 1
        assert listed.json()["items"][0]["content"] == "project roadmap memory"

        searched = await env.client.post(
            f"/api/v1/spaces/{project['id']}/memories/search",
            json={"query": "roadmap", "limit": 5},
        )
        assert searched.status_code == 200
        assert searched.json()[0]["id"] == memory["id"]
        assert searched.json()[0]["similarity"] > 0.99

        fetched = await env.client.get(
            f"/api/v1/spaces/{project['id']}/memories/{memory['id']}"
        )
        assert fetched.status_code == 200
        assert fetched.json()["metadata"] == '{"source":"e2e"}'

        deleted = await env.client.delete(
            f"/api/v1/spaces/{project['id']}/memories/{memory['id']}"
        )
        assert deleted.status_code == 204

        missing = await env.client.get(
            f"/api/v1/spaces/{project['id']}/memories/{memory['id']}"
        )
        assert missing.status_code == 404
        assert missing.json()["error"] == "MEMORY_NOT_FOUND"


async def test_rest_search_keeps_space_isolation(env: IntegrationEnv) -> None:
    personal = await create_space(env.client, "Personal", "personal")
    project = await create_space(env.client, "Search Project", "project")

    with patch("services.memory_service.generate_embedding", side_effect=fake_embedding):
        await env.client.post(
            f"/api/v1/spaces/{personal['id']}/memories",
            json={"content": "personal apple memory"},
        )
        await env.client.post(
            f"/api/v1/spaces/{project['id']}/memories",
            json={"content": "project roadmap memory"},
        )

        personal_results = await env.client.post(
            f"/api/v1/spaces/{personal['id']}/memories/search",
            json={"query": "apple"},
        )
        project_results = await env.client.post(
            f"/api/v1/spaces/{project['id']}/memories/search",
            json={"query": "apple"},
        )

    assert [item["content"] for item in personal_results.json()] == ["personal apple memory"]
    assert [item["content"] for item in project_results.json()] == ["project roadmap memory"]
    assert "personal" not in project_results.json()[0]["content"]


async def test_mcp_tools_connect_to_memory_services(env: IntegrationEnv) -> None:
    await create_space(env.client, "Personal", "personal")
    await create_space(env.client, "MCP Project", "project")

    with patch("services.memory_service.generate_embedding", side_effect=fake_embedding):
        added = await cortex_server.add_memory(
            space="project:MCP Project",
            content="project roadmap via mcp",
            metadata='{"source":"mcp-e2e"}',
        )
        searched = await cortex_server.search(space="project:MCP Project", query="roadmap")
        recent = await cortex_server.get_recent(space="project:MCP Project")
        spaces = await cortex_server.list_spaces(space="project:MCP Project")

    assert added["ok"] is True
    assert searched["ok"] is True
    assert searched["items"][0]["content"] == "project roadmap via mcp"
    assert recent["ok"] is True
    assert recent["items"][0]["metadata"] == '{"source":"mcp-e2e"}'
    assert spaces["ok"] is True
    assert spaces["total"] == 2


async def test_mcp_missing_space_returns_structured_error(env: IntegrationEnv) -> None:
    response = await cortex_server.search(query="roadmap")

    assert response["ok"] is False
    assert response["error"]["code"] == "MISSING_OR_INVALID_SPACE"
    assert "hint" in response["error"]
    assert "space" in response["error"]["hint"]
