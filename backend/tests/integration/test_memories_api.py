from collections.abc import AsyncIterator
from unittest.mock import patch

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from main import app
from models.base import Base
from storage.database import get_session


@pytest.fixture
async def client() -> AsyncIterator[AsyncClient]:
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


async def _create_space(client: AsyncClient, name: str = "Project") -> str:
    response = await client.post(
        "/api/v1/spaces",
        json={"name": name, "space_type": "project"},
    )
    assert response.status_code == 201
    return str(response.json()["id"])


async def test_create_memory_201(client: AsyncClient) -> None:
    space_id = await _create_space(client)
    with patch("services.memory_service.generate_embedding", return_value=[1.0, 0.0]):
        response = await client.post(
            f"/api/v1/spaces/{space_id}/memories",
            json={"content": "remember this", "metadata": '{"source":"test"}'},
        )

    assert response.status_code == 201
    body = response.json()
    assert body["content"] == "remember this"
    assert body["metadata"] == '{"source":"test"}'
    assert body["embedding"] is None


async def test_list_memories_and_space_memory_count(client: AsyncClient) -> None:
    space_id = await _create_space(client)
    with patch("services.memory_service.generate_embedding", return_value=[1.0, 0.0]):
        await client.post(f"/api/v1/spaces/{space_id}/memories", json={"content": "one"})
        await client.post(f"/api/v1/spaces/{space_id}/memories", json={"content": "two"})

    memories = await client.get(f"/api/v1/spaces/{space_id}/memories")
    space = await client.get(f"/api/v1/spaces/{space_id}")

    assert memories.status_code == 200
    assert memories.json()["total"] == 2
    assert space.json()["memory_count"] == 2


async def test_get_memory(client: AsyncClient) -> None:
    space_id = await _create_space(client)
    with patch("services.memory_service.generate_embedding", return_value=[1.0, 0.0]):
        created = await client.post(
            f"/api/v1/spaces/{space_id}/memories",
            json={"content": "lookup"},
        )
    memory_id = created.json()["id"]

    response = await client.get(f"/api/v1/spaces/{space_id}/memories/{memory_id}")

    assert response.status_code == 200
    assert response.json()["content"] == "lookup"


async def test_delete_memory_then_404(client: AsyncClient) -> None:
    space_id = await _create_space(client)
    with patch("services.memory_service.generate_embedding", return_value=[1.0, 0.0]):
        created = await client.post(
            f"/api/v1/spaces/{space_id}/memories",
            json={"content": "temporary"},
        )
    memory_id = created.json()["id"]

    delete_response = await client.delete(
        f"/api/v1/spaces/{space_id}/memories/{memory_id}"
    )
    get_response = await client.get(f"/api/v1/spaces/{space_id}/memories/{memory_id}")

    assert delete_response.status_code == 204
    assert get_response.status_code == 404


async def test_search_memories_is_space_scoped(client: AsyncClient) -> None:
    personal_id = await _create_space(client, "Personal Project")
    project_id = await _create_space(client, "Work Project")
    vectors = {
        "family health note": [1.0, 0.0],
        "work architecture note": [1.0, 0.0],
        "architecture": [1.0, 0.0],
    }

    async def fake_embedding(text: str) -> list[float]:
        return vectors[text]

    with patch("services.memory_service.generate_embedding", side_effect=fake_embedding):
        await client.post(
            f"/api/v1/spaces/{personal_id}/memories",
            json={"content": "family health note"},
        )
        await client.post(
            f"/api/v1/spaces/{project_id}/memories",
            json={"content": "work architecture note"},
        )
        response = await client.post(
            f"/api/v1/spaces/{project_id}/memories/search",
            json={"query": "architecture"},
        )

    assert response.status_code == 200
    items = response.json()
    assert len(items) == 1
    assert items[0]["content"] == "work architecture note"
    assert "similarity" in items[0]


async def test_create_memory_nonexistent_space_404(client: AsyncClient) -> None:
    with patch("services.memory_service.generate_embedding", return_value=[1.0, 0.0]):
        response = await client.post(
            "/api/v1/spaces/missing/memories",
            json={"content": "orphan"},
        )

    assert response.status_code == 404
    assert response.json()["error"] == "SPACE_NOT_FOUND"


async def test_search_empty_query_422(client: AsyncClient) -> None:
    space_id = await _create_space(client)

    response = await client.post(
        f"/api/v1/spaces/{space_id}/memories/search",
        json={"query": ""},
    )

    assert response.status_code == 422
