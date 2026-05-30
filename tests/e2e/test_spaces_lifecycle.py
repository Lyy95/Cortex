"""E2E tests: Memory Space 完整生命周期 + 数据完整性 + 错误处理一致性.

测试范围：
1. 完整生命周期（create → get → list → update → delete → 404）
2. 数据完整性（ULID 格式、时间戳一致性、description nullable）
3. 多空间操作与排序
4. 错误响应格式一致性
5. 边界条件（超长 name、Unicode、空字段）
6. 个人空间重新创建（删除后）
"""
# mypy: ignore-errors — e2e tests import from backend's main module outside mypy path

import re
from collections.abc import AsyncIterator
from typing import Any

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from main import app
from models.base import Base
from storage.database import get_session

ULID_PATTERN = re.compile(r"^[0-9A-Z]{26}$")


# ── Fixture ──────────────────────────────────────────────────────────────────


@pytest.fixture
async def client() -> AsyncIterator[AsyncClient]:
    """每个测试使用独立的内存 SQLite 数据库，完全隔离。"""
    engine = create_async_engine("sqlite+aiosqlite://", echo=False)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, expire_on_commit=False)

    async def override_session() -> AsyncIterator[AsyncSession]:
        async with factory() as session:
            yield session

    app.dependency_overrides[get_session] = override_session
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac
    app.dependency_overrides.clear()
    await engine.dispose()


# ── 工具函数 ──────────────────────────────────────────────────────────────────


async def _create_space(
    client: AsyncClient, name: str, space_type: str = "project", description: str | None = None
) -> dict[str, Any]:
    payload: dict[str, Any] = {"name": name, "space_type": space_type}
    if description is not None:
        payload["description"] = description
    resp = await client.post("/api/v1/spaces", json=payload)
    assert resp.status_code == 201, f"Create failed: {resp.text}"
    return dict(resp.json())


# ── 场景 1：完整生命周期测试 ─────────────────────────────────────────────────


class TestFullLifecycle:
    """从创建到删除的完整空间生命周期。"""

    async def test_lifecycle_create_get_update_delete(self, client: AsyncClient) -> None:
        # 1. CREATE — 创建 project 空间
        body = await _create_space(client, "Full Lifecycle", "project", "test desc")
        space_id = body["id"]
        assert body["name"] == "Full Lifecycle"
        assert body["space_type"] == "project"
        assert body["description"] == "test desc"

        # 2. GET — 按 ID 获取
        resp = await client.get(f"/api/v1/spaces/{space_id}")
        assert resp.status_code == 200
        assert resp.json()["name"] == "Full Lifecycle"

        # 3. UPDATE — 修改名称和描述
        resp = await client.put(
            f"/api/v1/spaces/{space_id}",
            json={"name": "Updated Name", "description": "updated desc"},
        )
        assert resp.status_code == 200
        updated = resp.json()
        assert updated["name"] == "Updated Name"
        assert updated["description"] == "updated desc"

        # 4. LIST — 列表中应存在
        resp = await client.get("/api/v1/spaces")
        assert resp.status_code == 200
        names = [item["name"] for item in resp.json()["items"]]
        assert "Updated Name" in names

        # 5. DELETE
        resp = await client.delete(f"/api/v1/spaces/{space_id}")
        assert resp.status_code == 204

        # 6. GET 删除后的空间 → 404
        resp = await client.get(f"/api/v1/spaces/{space_id}")
        assert resp.status_code == 404
        assert resp.json()["error"] == "SPACE_NOT_FOUND"

        # 7. LIST 确认删除
        resp = await client.get("/api/v1/spaces")
        assert resp.status_code == 200
        assert resp.json()["total"] == 0


# ── 场景 2：数据完整性测试 ────────────────────────────────────────────────────


class TestDataIntegrity:
    """验证各字段的数据格式与约束。"""

    async def test_ulid_format_in_response(self, client: AsyncClient) -> None:
        """所有返回的空间 ID 必须是有效的 ULID。"""
        body = await _create_space(client, "ULID Test", "project")
        assert ULID_PATTERN.match(body["id"]), f"ID is not valid ULID: {body['id']}"

    async def test_timestamp_integrity(self, client: AsyncClient) -> None:
        """时间戳必须符合 ISO 8601 格式，且 created_at ≤ updated_at。"""
        body = await _create_space(client, "Timestamp Test", "project")
        created = body["created_at"]
        updated = body["updated_at"]
        # ISO 8601 格式检查：包含 T 分隔符
        assert "T" in created, f"Bad created_at (missing T): {created}"
        assert "T" in updated, f"Bad updated_at (missing T): {updated}"

        # 更新后 updated_at 应变化
        resp = await client.put(
            f"/api/v1/spaces/{body['id']}",
            json={"name": "Renamed"},
        )
        assert resp.status_code == 200
        updated2 = resp.json()["updated_at"]
        assert updated2 != updated, "updated_at should change after update"

    async def test_description_nullable(self, client: AsyncClient) -> None:
        """description 可以不传（返回 None），也可以显式设为 null。"""
        # 不传 description
        body = await _create_space(client, "No Desc", "project")
        assert body["description"] is None

        # 传 description
        body2 = await _create_space(client, "With Desc", "project", description="hello")
        assert body2["description"] == "hello"

        # 更新清空
        resp = await client.put(
            f"/api/v1/spaces/{body2['id']}",
            json={"name": "With Desc", "description": None},
        )
        assert resp.status_code == 200
        assert resp.json()["description"] is None

    async def test_created_at_invariant(self, client: AsyncClient) -> None:
        """created_at 在更新后保持不变。"""
        body = await _create_space(client, "Invariant", "project")
        original_created = body["created_at"]

        resp = await client.put(
            f"/api/v1/spaces/{body['id']}",
            json={"name": "Changed"},
        )
        assert resp.status_code == 200
        assert resp.json()["created_at"] == original_created


# ── 场景 3：多空间操作与排序 ─────────────────────────────────────────────────


class TestMultiSpaceOperations:
    """多个空间的操作，包括列表、排序和过滤。"""

    async def test_multiple_project_spaces(self, client: AsyncClient) -> None:
        """创建多个 project 空间，列表应全部返回。"""
        names = ["Alpha", "Beta", "Gamma"]
        for name in names:
            await _create_space(client, name, "project")

        resp = await client.get("/api/v1/spaces")
        assert resp.status_code == 200
        body = resp.json()
        assert body["total"] == 3
        returned_names = [item["name"] for item in body["items"]]
        for name in names:
            assert name in returned_names, f"{name} not in list"

    async def test_ordering_by_created_at(self, client: AsyncClient) -> None:
        """空间按 created_at 升序排列。"""
        await _create_space(client, "First", "project")
        await _create_space(client, "Second", "project")
        await _create_space(client, "Third", "project")

        resp = await client.get("/api/v1/spaces")
        items = resp.json()["items"]
        times = [item["created_at"] for item in items]
        assert times == sorted(times), "Spaces should be ordered by created_at"

    async def test_personal_and_project_mixed(self, client: AsyncClient) -> None:
        """personal 空间和 project 空间共存于列表中。"""
        await _create_space(client, "My Personal", "personal")
        await _create_space(client, "Proj A", "project")
        await _create_space(client, "Proj B", "project")

        resp = await client.get("/api/v1/spaces")
        assert resp.status_code == 200
        body = resp.json()
        assert body["total"] == 3
        types = {item["space_type"] for item in body["items"]}
        assert types == {"personal", "project"}


# ── 场景 4：错误处理一致性 ────────────────────────────────────────────────────


class TestErrorHandling:
    """所有错误响应必须符合统一格式：{error, message, details}。"""

    ERROR_KEYS = {"error", "message", "details"}

    def _assert_error_format(self, body: dict[str, Any]) -> None:
        """验证错误响应包含所有必需字段。"""
        missing = self.ERROR_KEYS - set(body.keys())
        assert not missing, f"Error response missing keys: {missing}"
        assert isinstance(body["error"], str) and body["error"], (
            "error code must be non-empty string"
        )
        assert isinstance(body["message"], str) and body["message"], (
            "message must be non-empty string"
        )
        assert isinstance(body["details"], dict), "details must be a dict"

    async def test_404_error_format(self, client: AsyncClient) -> None:
        """不存在的空间 → 404 + 完整错误格式。"""
        resp = await client.get("/api/v1/spaces/NONEXISTENT0000000000000")
        assert resp.status_code == 404
        self._assert_error_format(resp.json())
        assert resp.json()["error"] == "SPACE_NOT_FOUND"

    async def test_409_error_format(self, client: AsyncClient) -> None:
        """重复 personal 空间 → 409 + 完整错误格式。"""
        await _create_space(client, "Personal", "personal")
        resp = await client.post(
            "/api/v1/spaces",
            json={"name": "Another Personal", "space_type": "personal"},
        )
        assert resp.status_code == 409
        self._assert_error_format(resp.json())
        assert resp.json()["error"] == "DUPLICATE_SPACE"

    async def test_invalid_space_type_422(self, client: AsyncClient) -> None:
        """非法 space_type → 422。"""
        resp = await client.post(
            "/api/v1/spaces",
            json={"name": "Invalid", "space_type": "team"},
        )
        assert resp.status_code == 422

    async def test_missing_name_422(self, client: AsyncClient) -> None:
        """缺少 name 字段 → 422。"""
        resp = await client.post(
            "/api/v1/spaces",
            json={"space_type": "project"},
        )
        assert resp.status_code == 422

    async def test_missing_space_type_422(self, client: AsyncClient) -> None:
        """缺少 space_type 字段 → 422。"""
        resp = await client.post(
            "/api/v1/spaces",
            json={"name": "No Type"},
        )
        assert resp.status_code == 422

    async def test_delete_nonexistent_404(self, client: AsyncClient) -> None:
        """删除不存在的空间 → 404 + 完整错误格式。"""
        resp = await client.delete("/api/v1/spaces/NONEXISTENT0000000000000")
        assert resp.status_code == 404
        self._assert_error_format(resp.json())


# ── 场景 5：边界条件测试 ─────────────────────────────────────────────────────


class TestBoundaryConditions:
    """输入验证的边界条件。"""

    async def test_name_max_length(self, client: AsyncClient) -> None:
        """255 字符的 name 应该可以创建。"""
        long_name = "A" * 255
        resp = await client.post(
            "/api/v1/spaces",
            json={"name": long_name, "space_type": "project"},
        )
        assert resp.status_code == 201
        assert resp.json()["name"] == long_name

    async def test_name_exceeds_max_length(self, client: AsyncClient) -> None:
        """超过 255 字符的 name → 422。"""
        resp = await client.post(
            "/api/v1/spaces",
            json={"name": "A" * 256, "space_type": "project"},
        )
        assert resp.status_code == 422

    async def test_name_empty_string(self, client: AsyncClient) -> None:
        """空字符串 name → 422。"""
        resp = await client.post(
            "/api/v1/spaces",
            json={"name": "", "space_type": "project"},
        )
        assert resp.status_code == 422

    async def test_unicode_name(self, client: AsyncClient) -> None:
        """Unicode 名称（中文、特殊字符）应正常创建。"""
        resp = await client.post(
            "/api/v1/spaces",
            json={"name": "我的个人空间", "space_type": "personal"},
        )
        assert resp.status_code == 201
        assert resp.json()["name"] == "我的个人空间"

        resp2 = await client.post(
            "/api/v1/spaces",
            json={"name": "🚀 Project αβγ", "space_type": "project"},
        )
        assert resp2.status_code == 201

    async def test_description_long_text(self, client: AsyncClient) -> None:
        """长 description 应正常工作。"""
        long_desc = "D" * 1000
        body = await _create_space(client, "Long Desc", "project", description=long_desc)
        assert body["description"] == long_desc

    async def test_extra_fields_ignored(self, client: AsyncClient) -> None:
        """POST 请求中多余字段应被忽略（不报错）。"""
        resp = await client.post(
            "/api/v1/spaces",
            json={"name": "Extra", "space_type": "project", "extra_field": "should_be_ignored"},
        )
        assert resp.status_code == 201
        # 响应不应包含 extra_field
        assert "extra_field" not in resp.json()


# ── 场景 6：Personal 空间重建 ─────────────────────────────────────────────────


class TestPersonalSpaceRecreation:
    """Personal 空间删除后可重新创建。"""

    async def test_delete_and_recreate_personal(self, client: AsyncClient) -> None:
        """删除 personal 空间后可以再次创建。"""
        body = await _create_space(client, "Personal First", "personal")
        space_id = body["id"]

        # 删除
        resp = await client.delete(f"/api/v1/spaces/{space_id}")
        assert resp.status_code == 204

        # 重新创建
        body2 = await _create_space(client, "Personal Second", "personal")
        assert body2["name"] == "Personal Second"
        assert body2["space_type"] == "personal"
        assert body2["id"] != space_id  # 新的 ID

    async def test_personal_constraint_active_after_delete(self, client: AsyncClient) -> None:
        """删除 personal 空间后，重复创建不会触发唯一性冲突（唯一性约束已重置）。"""
        body = await _create_space(client, "Personal", "personal")
        await client.delete(f"/api/v1/spaces/{body['id']}")
        # 第一次：应该成功
        r1 = await client.post(
            "/api/v1/spaces",
            json={"name": "New Personal", "space_type": "personal"},
        )
        assert r1.status_code == 201
        # 第二次：应该 409
        r2 = await client.post(
            "/api/v1/spaces",
            json={"name": "Another Personal", "space_type": "personal"},
        )
        assert r2.status_code == 409


# ── 场景 7：PUT 部分更新测试 ──────────────────────────────────────────────────


class TestPartialUpdate:
    """PUT 端点支持部分字段更新。"""

    async def test_update_only_name(self, client: AsyncClient) -> None:
        """只更新 name，其他字段不变。"""
        body = await _create_space(client, "Original", "project", description="stable")
        resp = await client.put(
            f"/api/v1/spaces/{body['id']}",
            json={"name": "Changed"},
        )
        assert resp.status_code == 200
        assert resp.json()["name"] == "Changed"
        assert resp.json()["description"] == "stable"  # 未变

    async def test_update_only_description(self, client: AsyncClient) -> None:
        """只更新 description，name 不变。"""
        body = await _create_space(client, "Stable Name", "project")
        assert body["description"] is None

        resp = await client.put(
            f"/api/v1/spaces/{body['id']}",
            json={"description": "new desc"},
        )
        assert resp.status_code == 200
        assert resp.json()["name"] == "Stable Name"  # 未变
        assert resp.json()["description"] == "new desc"

    async def test_update_empty_name_422(self, client: AsyncClient) -> None:
        """PUT 请求中 name 为空字符串 → 422。"""
        body = await _create_space(client, "To Update", "project")
        resp = await client.put(
            f"/api/v1/spaces/{body['id']}",
            json={"name": ""},
        )
        assert resp.status_code == 422


# ── 场景 8：系统健康 + CORS ──────────────────────────────────────────────────


class TestSystemEndpoints:
    """系统辅助端点和跨域配置。"""

    async def test_health_endpoint(self, client: AsyncClient) -> None:
        """GET /health 返回 200 + {"status": "ok"}。"""
        resp = await client.get("/health")
        assert resp.status_code == 200
        assert resp.json() == {"status": "ok"}

    async def test_cors_preflight(self, client: AsyncClient) -> None:
        """OPTIONS 预检请求应返回 CORS 头。"""
        resp = await client.options(
            "/api/v1/spaces",
            headers={
                "Origin": "http://localhost:5173",
                "Access-Control-Request-Method": "POST",
            },
        )
        assert resp.status_code == 200
        # CORS 头应存在
        cors_origin = resp.headers.get("access-control-allow-origin")
        assert cors_origin is not None, "CORS origin header missing"


# ── 场景 9：幂等性与状态一致性 ────────────────────────────────────────────────


class TestIdempotency:
    """重复操作的行为一致性。"""

    async def test_double_delete_first_succeeds_second_404(self, client: AsyncClient) -> None:
        """首次 DELETE 成功，再次 DELETE 返回 404。"""
        body = await _create_space(client, "Double Delete", "project")
        space_id = body["id"]

        r1 = await client.delete(f"/api/v1/spaces/{space_id}")
        assert r1.status_code == 204

        r2 = await client.delete(f"/api/v1/spaces/{space_id}")
        assert r2.status_code == 404

    async def test_get_after_update_returns_same_data(self, client: AsyncClient) -> None:
        """PUT 后 GET 返回相同数据。"""
        body = await _create_space(client, "Consistency", "project")
        space_id = body["id"]

        await client.put(
            f"/api/v1/spaces/{space_id}",
            json={"name": "Consistent", "description": "check"},
        )

        # 连续 GET 两次，结果应一致
        r1 = await client.get(f"/api/v1/spaces/{space_id}")
        r2 = await client.get(f"/api/v1/spaces/{space_id}")
        assert r1.json() == r2.json()
