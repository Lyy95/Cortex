from collections.abc import AsyncIterator
from unittest.mock import patch

import pytest
import pytest_asyncio
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from api.v1.schemas import SpaceCreate
from core.exceptions import EmbeddingError, MemoryNotFoundError
from models.base import Base
from models.memory import Memory
from services.memory_service import (
    create_memory,
    delete_memory,
    get_memory,
    list_memories,
    search_memories,
)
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


async def _create_project_space(session: AsyncSession) -> str:
    space = await create_space(
        session,
        SpaceCreate(name="Project", space_type="project"),
    )
    return space.id


async def test_create_memory_success(session: AsyncSession) -> None:
    space_id = await _create_project_space(session)

    with patch(
        "services.memory_service.generate_embedding",
        return_value=[1.0, 0.0, 0.0],
    ):
        memory = await create_memory(session, space_id, "alpha", '{"source":"test"}')

    assert memory.id
    assert memory.space_id == space_id
    assert memory.content == "alpha"
    assert memory.metadata_ == '{"source":"test"}'
    assert memory.embedding is not None


async def test_create_memory_embedding_failure_rollback(session: AsyncSession) -> None:
    space_id = await _create_project_space(session)

    with (
        patch(
            "services.memory_service.generate_embedding",
            side_effect=EmbeddingError("mock failure"),
        ),
        pytest.raises(EmbeddingError),
    ):
        await create_memory(session, space_id, "alpha")

    result = await session.execute(select(Memory))
    assert list(result.scalars().all()) == []


async def test_get_memory(session: AsyncSession) -> None:
    space_id = await _create_project_space(session)
    with patch("services.memory_service.generate_embedding", return_value=[1.0, 0.0]):
        created = await create_memory(session, space_id, "alpha")

    found = await get_memory(session, space_id, created.id)

    assert found.id == created.id


async def test_get_memory_not_found(session: AsyncSession) -> None:
    space_id = await _create_project_space(session)

    with pytest.raises(MemoryNotFoundError):
        await get_memory(session, space_id, "missing")


async def test_list_memories_desc(session: AsyncSession) -> None:
    space_id = await _create_project_space(session)
    with patch("services.memory_service.generate_embedding", return_value=[1.0, 0.0]):
        first = await create_memory(session, space_id, "first")
        second = await create_memory(session, space_id, "second")

    items = await list_memories(session, space_id)

    assert [item.id for item in items] == [second.id, first.id]


async def test_search_memories(session: AsyncSession) -> None:
    space_id = await _create_project_space(session)
    vectors = {
        "alpha": [1.0, 0.0],
        "beta": [0.0, 1.0],
        "query": [1.0, 0.0],
    }

    async def fake_embedding(text: str) -> list[float]:
        return vectors[text]

    with patch("services.memory_service.generate_embedding", side_effect=fake_embedding):
        await create_memory(session, space_id, "alpha")
        await create_memory(session, space_id, "beta")
        results = await search_memories(session, space_id, "query")

    assert results[0][0].content == "alpha"
    assert results[0][1] > results[1][1]


async def test_delete_memory(session: AsyncSession) -> None:
    space_id = await _create_project_space(session)
    with patch("services.memory_service.generate_embedding", return_value=[1.0, 0.0]):
        created = await create_memory(session, space_id, "alpha")

    await delete_memory(session, space_id, created.id)

    with pytest.raises(MemoryNotFoundError):
        await get_memory(session, space_id, created.id)
