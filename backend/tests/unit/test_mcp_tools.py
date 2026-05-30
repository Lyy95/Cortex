from collections.abc import AsyncIterator
from unittest.mock import patch

import pytest_asyncio
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from api.v1.schemas import SpaceCreate
from cortex_mcp import server as cortex_server
from models.base import Base
from services.space_service import create_space


@pytest_asyncio.fixture
async def mcp_session() -> AsyncIterator[AsyncSession]:
    engine = create_async_engine("sqlite+aiosqlite://", echo=False)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, expire_on_commit=False)
    original_factory = cortex_server.async_session_factory
    cortex_server.async_session_factory = factory
    async with factory() as session:
        yield session
    cortex_server.async_session_factory = original_factory
    await engine.dispose()


async def test_mcp_list_spaces_requires_space() -> None:
    response = await cortex_server.list_spaces()

    assert response["ok"] is False
    assert response["error"]["code"] == "MISSING_OR_INVALID_SPACE"
    assert "hint" in response["error"]


async def test_mcp_add_search_recent_project_memory(mcp_session: AsyncSession) -> None:
    await create_space(
        mcp_session,
        SpaceCreate(name="Cortex", space_type="project"),
    )

    async def fake_embedding(text: str) -> list[float]:
        if "query" in text:
            return [1.0, 0.0]
        return [1.0, 0.0]

    with patch("services.memory_service.generate_embedding", side_effect=fake_embedding):
        added = await cortex_server.add_memory(
            space="project:Cortex",
            content="project memory",
            metadata='{"source":"mcp"}',
        )
        searched = await cortex_server.search(space="project:Cortex", query="query")
        recent = await cortex_server.get_recent(space="project:Cortex")

    assert added["ok"] is True
    assert added["memory"]["content"] == "project memory"
    assert searched["ok"] is True
    assert searched["items"][0]["content"] == "project memory"
    assert recent["ok"] is True
    assert recent["items"][0]["metadata"] == '{"source":"mcp"}'


async def test_mcp_invalid_project_space(mcp_session: AsyncSession) -> None:
    response = await cortex_server.search(space="project:Missing", query="x")

    assert response["ok"] is False
    assert response["error"]["code"] == "MISSING_OR_INVALID_SPACE"
