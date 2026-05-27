from collections.abc import AsyncIterator
from typing import Any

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


async def test_create_space_201(client: AsyncClient) -> None:
    resp = await client.post(
        "/api/v1/spaces",
        json={"name": "My Personal", "space_type": "personal"},
    )
    assert resp.status_code == 201
    body = resp.json()
    assert body["name"] == "My Personal"
    assert body["space_type"] == "personal"
    assert len(body["id"]) == 26


async def test_list_spaces(client: AsyncClient) -> None:
    await client.post("/api/v1/spaces", json={"name": "A", "space_type": "project"})
    await client.post("/api/v1/spaces", json={"name": "B", "space_type": "project"})
    resp = await client.get("/api/v1/spaces")
    assert resp.status_code == 200
    body = resp.json()
    assert body["total"] == 2
    assert len(body["items"]) == 2


async def test_get_space(client: AsyncClient) -> None:
    create_resp = await client.post(
        "/api/v1/spaces", json={"name": "Lookup", "space_type": "project"}
    )
    space_id = create_resp.json()["id"]
    resp = await client.get(f"/api/v1/spaces/{space_id}")
    assert resp.status_code == 200
    assert resp.json()["name"] == "Lookup"


async def test_update_space(client: AsyncClient) -> None:
    create_resp = await client.post(
        "/api/v1/spaces", json={"name": "Original", "space_type": "project"}
    )
    space_id = create_resp.json()["id"]
    resp = await client.put(
        f"/api/v1/spaces/{space_id}", json={"name": "Renamed"}
    )
    assert resp.status_code == 200
    assert resp.json()["name"] == "Renamed"


async def test_delete_space_then_404(client: AsyncClient) -> None:
    create_resp = await client.post(
        "/api/v1/spaces", json={"name": "Temp", "space_type": "project"}
    )
    space_id = create_resp.json()["id"]
    del_resp = await client.delete(f"/api/v1/spaces/{space_id}")
    assert del_resp.status_code == 204
    get_resp = await client.get(f"/api/v1/spaces/{space_id}")
    assert get_resp.status_code == 404


async def test_duplicate_personal_409(client: AsyncClient) -> None:
    await client.post(
        "/api/v1/spaces", json={"name": "Personal 1", "space_type": "personal"}
    )
    resp = await client.post(
        "/api/v1/spaces", json={"name": "Personal 2", "space_type": "personal"}
    )
    assert resp.status_code == 409


async def test_get_nonexistent_404(client: AsyncClient) -> None:
    resp = await client.get("/api/v1/spaces/nonexistent_id_00000000000")
    assert resp.status_code == 404
    assert resp.json()["error"] == "SPACE_NOT_FOUND"


async def test_create_space_empty_name_422(client: AsyncClient) -> None:
    resp = await client.post(
        "/api/v1/spaces", json={"name": "", "space_type": "project"}
    )
    assert resp.status_code == 422


async def test_update_space_clear_description(client: AsyncClient) -> None:
    create_resp = await client.post(
        "/api/v1/spaces",
        json={"name": "Desc Space", "space_type": "project", "description": "initial"},
    )
    space_id = create_resp.json()["id"]
    assert create_resp.json()["description"] == "initial"

    resp = await client.put(
        f"/api/v1/spaces/{space_id}",
        json={"name": "Desc Space", "description": None},
    )
    assert resp.status_code == 200
    assert resp.json()["description"] is None


async def test_duplicate_personal_409_error_code(client: AsyncClient) -> None:
    await client.post(
        "/api/v1/spaces", json={"name": "Personal 1", "space_type": "personal"}
    )
    resp = await client.post(
        "/api/v1/spaces", json={"name": "Personal 2", "space_type": "personal"}
    )
    assert resp.json()["error"] == "DUPLICATE_SPACE"
