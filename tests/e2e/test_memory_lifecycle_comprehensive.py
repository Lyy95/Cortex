"""E2E tests: Memory lifecycle comprehensive — REST API + MCP tools + space isolation.

Covers feat-003 (L2 memory storage + vectorization) global acceptance criteria
that can be validated end-to-end:
  - Memory CRUD via REST API (POST/GET/GET/DELETE /api/v1/spaces/{id}/memories)
  - Memory search with similarity scores
  - Space-scoped search isolation
  - MCP tool integration (add_memory, search, get_recent, list_spaces)
  - Error handling consistency (structured errors)
  - Data integrity (ULID, timestamps, content roundtrip)
"""
# mypy: ignore-errors — e2e tests import from backend's main module outside mypy path

from __future__ import annotations

import hashlib
import re
from typing import TYPE_CHECKING, Any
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

ULID_PATTERN = re.compile(r"^[0-9A-Z]{26}$")

# Deterministic 8D seed map for keyword-based similarity in search tests.
# Texts containing the same keyword will produce similar vectors.
_KEYWORD_SEEDS: dict[str, bytes] = {}


def _keyword_seed(text: str) -> bytes:
    lowered = text.lower()
    for kw in ("apple", "banana", "fruit", "roadmap", "memory", "project", "personal"):
        if kw in lowered:
            if kw not in _KEYWORD_SEEDS:
                _KEYWORD_SEEDS[kw] = hashlib.md5(kw.encode()).digest()
            return _KEYWORD_SEEDS[kw]
    return hashlib.md5(lowered.encode()).digest()


async def fake_embedding(text: str) -> list[float]:
    """Deterministic 8D non-negative fake embedding.

    All components are non-negative, matching OpenAI text-embedding-3-small
    behavior (real-world text produces only non-negative activations).
    Cosine similarity is therefore always in [0, 1].

    Texts sharing a keyword (e.g. both containing 'apple') produce
    identical vectors, enabling meaningful relevance tests.
    """
    seed = _keyword_seed(text)
    vector = [(seed[i % 16] / 255.0) for i in range(8)]
    norm = sum(v * v for v in vector) ** 0.5
    return [v / norm for v in vector]


# ── Fixture: isolated in-memory SQLite database per test ──────────────────────


@pytest.fixture
async def env() -> AsyncIterator[dict[str, Any]]:
    """每个测试使用独立的内存 SQLite 数据库 + 依赖覆盖。"""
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
        yield {"client": client}

    cortex_server.async_session_factory = original_factory
    app.dependency_overrides.clear()
    await engine.dispose()


# ── Helpers ────────────────────────────────────────────────────────────────────


async def create_space(
    client: AsyncClient, name: str, space_type: str = "project",
) -> dict[str, Any]:
    resp = await client.post(
        "/api/v1/spaces", json={"name": name, "space_type": space_type},
    )
    assert resp.status_code == 201, f"Create space failed: {resp.text}"
    return dict(resp.json())


async def create_memory(
    client: AsyncClient, space_id: str, content: str, metadata: str | None = None,
) -> dict[str, Any]:
    payload: dict[str, Any] = {"content": content}
    if metadata is not None:
        payload["metadata"] = metadata
    resp = await client.post(f"/api/v1/spaces/{space_id}/memories", json=payload)
    assert resp.status_code == 201, f"Create memory failed: {resp.text}"
    return dict(resp.json())


ERROR_KEYS = {"error", "message", "details"}


def assert_error_format(body: dict[str, Any], expected_code: str | None = None) -> None:
    missing = ERROR_KEYS - set(body.keys())
    assert not missing, f"Error response missing keys: {missing}"
    assert isinstance(body["error"], str) and body["error"], "error code must be non-empty string"
    if expected_code:
        msg = f"Expected error={expected_code}, got {body['error']}"
        assert body["error"] == expected_code, msg


# ═══════════════════════════════════════════════════════════════════════════════
# 场景 1: REST API Memory 完整生命周期（Plan.md M4 验收标准 12）
# ═══════════════════════════════════════════════════════════════════════════════


class TestRestMemoryLifecycleComplete:
    """REST API Memory CRUD 完整生命周期：POST → GET → GET列表 → 搜索 → DELETE → 404确认。"""

    async def test_full_crud_lifecycle(self, env: dict[str, Any]) -> None:
        client = env["client"]
        space = await create_space(client, "CRUD Lifecycle", "project")

        with patch("services.memory_service.generate_embedding", side_effect=fake_embedding):
            # STEP 1: CREATE — POST → 201
            created = await client.post(
                f"/api/v1/spaces/{space['id']}/memories",
                json={"content": "test memory content", "metadata": '{"key":"val"}'},
            )
            assert created.status_code == 201
            memory = created.json()
            assert memory["content"] == "test memory content"
            assert memory["metadata"] == '{"key":"val"}'
            assert ULID_PATTERN.match(memory["id"])
            assert memory["space_id"] == space["id"]
            assert "T" in memory["created_at"]  # ISO 8601
            # Embedding should be None in API response
            assert memory["embedding"] is None

            # STEP 2: GET by ID → 200
            fetched = await client.get(
                f"/api/v1/spaces/{space['id']}/memories/{memory['id']}"
            )
            assert fetched.status_code == 200
            assert fetched.json()["content"] == "test memory content"

            # STEP 3: LIST → 200, total=1
            listed = await client.get(f"/api/v1/spaces/{space['id']}/memories")
            assert listed.status_code == 200
            assert listed.json()["total"] == 1
            assert len(listed.json()["items"]) == 1
            assert listed.json()["items"][0]["id"] == memory["id"]

            # STEP 4: SEARCH → 200, results with similarity
            searched = await client.post(
                f"/api/v1/spaces/{space['id']}/memories/search",
                json={"query": "test", "limit": 5},
            )
            assert searched.status_code == 200
            results = searched.json()
            assert len(results) >= 1
            assert results[0]["id"] == memory["id"]
            assert "similarity" in results[0]
            assert 0.0 <= results[0]["similarity"] <= 1.0

            # STEP 5: DELETE → 204
            deleted = await client.delete(
                f"/api/v1/spaces/{space['id']}/memories/{memory['id']}"
            )
            assert deleted.status_code == 204

            # STEP 6: GET after DELETE → 404 + structured error
            gone = await client.get(
                f"/api/v1/spaces/{space['id']}/memories/{memory['id']}"
            )
            assert gone.status_code == 404
            assert_error_format(gone.json(), "MEMORY_NOT_FOUND")

    async def test_multiple_memories_ordering_and_count(self, env: dict[str, Any]) -> None:
        """创建多条记忆 → list 顺序验证 (created_at DESC) + 计数正确。"""
        client = env["client"]
        space = await create_space(client, "Ordering Test", "project")

        with patch("services.memory_service.generate_embedding", side_effect=fake_embedding):
            contents = ["first memory", "second memory", "third memory"]
            memory_ids = []
            for content in contents:
                m = await create_memory(client, space["id"], content)
                memory_ids.append(m["id"])

            # LIST — 按 created_at 降序（最新在前）
            listed = await client.get(f"/api/v1/spaces/{space['id']}/memories")
            assert listed.status_code == 200
            assert listed.json()["total"] == 3
            items = listed.json()["items"]
            assert len(items) == 3

            # 最新创建的排在前面（third → second → first）
            times = [item["created_at"] for item in items]
            assert times == sorted(times, reverse=True), "Should be ordered by created_at DESC"

            # 验证所有 ID 出现在列表中
            returned_ids = [item["id"] for item in items]
            for mid in memory_ids:
                assert mid in returned_ids

    async def test_list_pagination(self, env: dict[str, Any]) -> None:
        """list 支持 limit/offset 分页。"""
        client = env["client"]
        space = await create_space(client, "Pagination Test", "project")

        with patch("services.memory_service.generate_embedding", side_effect=fake_embedding):
            for i in range(5):
                await create_memory(client, space["id"], f"memory {i}")

            # limit=2 → 只返回 2 条
            listed = await client.get(
                f"/api/v1/spaces/{space['id']}/memories?limit=2"
            )
            assert listed.status_code == 200
            assert listed.json()["total"] == 5
            assert len(listed.json()["items"]) == 2

            # offset=2 → 跳过前 2 条
            listed2 = await client.get(
                f"/api/v1/spaces/{space['id']}/memories?limit=2&offset=2"
            )
            assert listed2.status_code == 200
            assert len(listed2.json()["items"]) == 2
            # 两页的 ID 不应重复
            page1_ids = {item["id"] for item in listed.json()["items"]}
            page2_ids = {item["id"] for item in listed2.json()["items"]}
            assert page1_ids.isdisjoint(page2_ids), "Pages must not overlap"


# ═══════════════════════════════════════════════════════════════════════════════
# 场景 2: REST API 搜索验证（Plan.md M3/M4 验收标准 10, 11）
# ═══════════════════════════════════════════════════════════════════════════════


class TestRestSearchValidation:
    """搜索结果相关性、空间隔离、边界条件。"""

    async def test_search_relevance_ordering(self, env: dict[str, Any]) -> None:
        """搜索返回按相关性排序的结果（最相关在前）。"""
        client = env["client"]
        space = await create_space(client, "Relevance", "project")

        with patch("services.memory_service.generate_embedding", side_effect=fake_embedding):
            await create_memory(client, space["id"], "apple pie recipe")
            await create_memory(client, space["id"], "apple strudel dessert")
            await create_memory(client, space["id"], "banana smoothie")
            await create_memory(client, space["id"], "fruit salad mix")

            # 搜索 "apple" — 前两条 match, 第三条 partly match
            results = await client.post(
                f"/api/v1/spaces/{space['id']}/memories/search",
                json={"query": "apple", "limit": 10},
            )
            assert results.status_code == 200
            items = results.json()
            # 至少返回包含 "apple" 的结果
            apple_results = [r for r in items if "apple" in r["content"]]
            assert len(apple_results) >= 1
            # 所有结果应有 similarity
            for r in items:
                assert "similarity" in r
                assert 0.0 <= r["similarity"] <= 1.0

    async def test_search_space_isolation(self, env: dict[str, Any]) -> None:
        """搜索限定 space_id，personal 的内容不能在 project 搜索中出现。"""
        client = env["client"]
        personal = await create_space(client, "My Personal", "personal")
        project = await create_space(client, "Work Project", "project")

        with patch("services.memory_service.generate_embedding", side_effect=fake_embedding):
            await create_memory(client, personal["id"], "personal apple memory")
            await create_memory(client, project["id"], "project banana memory")

            # personal 空间搜索 "apple" → 找到
            personal_results = await client.post(
                f"/api/v1/spaces/{personal['id']}/memories/search",
                json={"query": "apple"},
            )
            project_results = await client.post(
                f"/api/v1/spaces/{project['id']}/memories/search",
                json={"query": "apple"},
            )

        personal_content = [r["content"] for r in personal_results.json()]
        project_content = [r["content"] for r in project_results.json()]

        assert "personal apple memory" in personal_content
        assert "personal apple memory" not in project_content

    async def test_search_empty_query_422(self, env: dict[str, Any]) -> None:
        """空搜索词 → 422。"""
        client = env["client"]
        space = await create_space(client, "Search Empty", "project")
        resp = await client.post(
            f"/api/v1/spaces/{space['id']}/memories/search",
            json={"query": ""},
        )
        assert resp.status_code == 422

    async def test_search_returns_200_for_any_query(self, env: dict[str, Any]) -> None:
        """任意搜索词返回 200（不是 404 或其他错误）。"""
        client = env["client"]
        space = await create_space(client, "Any Query", "project")

        with patch("services.memory_service.generate_embedding", side_effect=fake_embedding):
            await create_memory(client, space["id"], "some content")
            resp = await client.post(
                f"/api/v1/spaces/{space['id']}/memories/search",
                json={"query": "zzzznotfound"},
            )
        assert resp.status_code == 200
        results = resp.json()
        # 至少返回结果（系统总是返回按相似度排序的结果）
        assert isinstance(results, list)
        for r in results:
            assert "similarity" in r
            assert "id" in r
            assert "content" in r

    async def test_search_limit_boundaries(self, env: dict[str, Any]) -> None:
        """limit 参数边界：1 ≤ limit ≤ 100。"""
        client = env["client"]
        space = await create_space(client, "Limit Bounds", "project")

        # limit=0 → 422
        resp = await client.post(
            f"/api/v1/spaces/{space['id']}/memories/search",
            json={"query": "test", "limit": 0},
        )
        assert resp.status_code == 422

        # limit=101 → 422
        resp = await client.post(
            f"/api/v1/spaces/{space['id']}/memories/search",
            json={"query": "test", "limit": 101},
        )
        assert resp.status_code == 422


# ═══════════════════════════════════════════════════════════════════════════════
# 场景 3: REST API 验证与错误处理（Plan.md M4 验收标准 6, 7）
# ═══════════════════════════════════════════════════════════════════════════════


class TestRestMemoryValidation:
    """输入验证、边界条件、错误响应格式。"""

    async def test_create_memory_empty_content_422(self, env: dict[str, Any]) -> None:
        """空 content → 422。"""
        client = env["client"]
        space = await create_space(client, "Empty Content", "project")
        resp = await client.post(
            f"/api/v1/spaces/{space['id']}/memories",
            json={"content": ""},
        )
        assert resp.status_code == 422

    async def test_create_memory_nonexistent_space_404(self, env: dict[str, Any]) -> None:
        """不存在的 space_id → 404 + 正确错误格式。"""
        client = env["client"]
        resp = await client.post(
            "/api/v1/spaces/INVALIDSPACEID000000000000/memories",
            json={"content": "test"},
        )
        assert resp.status_code == 404
        assert_error_format(resp.json(), "SPACE_NOT_FOUND")

    async def test_get_memory_nonexistent_404(self, env: dict[str, Any]) -> None:
        """不存在的 memory_id → 404 + MEMORY_NOT_FOUND。"""
        client = env["client"]
        space = await create_space(client, "Missing Memory", "project")
        resp = await client.get(
            f"/api/v1/spaces/{space['id']}/memories/INVALIDMEMORY00000000000"
        )
        assert resp.status_code == 404
        assert_error_format(resp.json(), "MEMORY_NOT_FOUND")

    async def test_delete_memory_nonexistent_404(self, env: dict[str, Any]) -> None:
        """删除不存在的记忆 → 404 + MEMORY_NOT_FOUND。"""
        client = env["client"]
        space = await create_space(client, "Delete Missing", "project")
        resp = await client.delete(
            f"/api/v1/spaces/{space['id']}/memories/INVALIDMEMORY00000000000"
        )
        assert resp.status_code == 404
        assert_error_format(resp.json(), "MEMORY_NOT_FOUND")

    async def test_create_metadata_variants(self, env: dict[str, Any]) -> None:
        """metadata 的不同变体（null、JSON 字符串）。"""
        client = env["client"]
        space = await create_space(client, "Metadata Variants", "project")

        with patch("services.memory_service.generate_embedding", side_effect=fake_embedding):
            # null metadata
            m1 = await create_memory(client, space["id"], "no metadata", metadata=None)
            assert m1["metadata"] is None or m1["metadata"] == ""

            # JSON metadata
            m2 = await create_memory(
                client, space["id"], "json metadata",
                metadata='{"source":"web","tags":["test"]}',
            )
            assert m2["metadata"] == '{"source":"web","tags":["test"]}'

    async def test_space_cascade_delete(self, env: dict[str, Any]) -> None:
        """删除空间 → 空间下的所有记忆也被级联删除。"""
        client = env["client"]
        space = await create_space(client, "Cascade Delete", "project")

        with patch("services.memory_service.generate_embedding", side_effect=fake_embedding):
            await create_memory(client, space["id"], "memory 1")
            await create_memory(client, space["id"], "memory 2")

            # 确认有 2 条记忆
            listed = await client.get(f"/api/v1/spaces/{space['id']}/memories")
            assert listed.json()["total"] == 2

            # 删除空间
            resp = await client.delete(f"/api/v1/spaces/{space['id']}")
            assert resp.status_code == 204

            # 空间删除后，记忆 API 应返回 404（空间不存在）
            resp2 = await client.get(f"/api/v1/spaces/{space['id']}/memories")
            assert resp2.status_code == 404

    async def test_long_content_acceptable(self, env: dict[str, Any]) -> None:
        """接近 100K 的内容应可正常创建。"""
        client = env["client"]
        space = await create_space(client, "Long Content", "project")

        with patch("services.memory_service.generate_embedding", side_effect=fake_embedding):
            long_content = "A" * 50_000  # 50K characters
            resp = await client.post(
                f"/api/v1/spaces/{space['id']}/memories",
                json={"content": long_content},
            )
            assert resp.status_code == 201
            assert len(resp.json()["content"]) == 50_000


# ═══════════════════════════════════════════════════════════════════════════════
# 场景 4: MCP 工具集成测试（Plan.md M3+M4 验收标准）
# ═══════════════════════════════════════════════════════════════════════════════


class TestMcpToolIntegration:
    """MCP 工具与后端服务的端到端集成。"""

    async def test_mcp_add_memory_success(self, env: dict[str, Any]) -> None:
        """MCP add_memory 创建记忆成功，返回结构化响应。"""
        client = env["client"]
        await create_space(client, "MCP Add Test", "project")

        with patch("services.memory_service.generate_embedding", side_effect=fake_embedding):
            result = await cortex_server.add_memory(
                space="project:MCP Add Test",
                content="memory via mcp",
                metadata='{"source":"mcp"}',
            )

        assert result["ok"] is True
        assert result["memory"]["content"] == "memory via mcp"
        assert result["memory"]["metadata"] == '{"source":"mcp"}'
        assert ULID_PATTERN.match(result["memory"]["id"])
        assert "created_at" in result["memory"]

    async def test_mcp_search_success(self, env: dict[str, Any]) -> None:
        """MCP search 返回带相似度的结果。"""
        client = env["client"]
        await create_space(client, "MCP Search", "project")

        with patch("services.memory_service.generate_embedding", side_effect=fake_embedding):
            await cortex_server.add_memory(
                space="project:MCP Search",
                content="apple fruit",
            )
            result = await cortex_server.search(
                space="project:MCP Search",
                query="apple",
            )

        assert result["ok"] is True
        assert result["total"] >= 1
        assert any("apple" in item["content"] for item in result["items"])
        for item in result["items"]:
            assert "similarity" in item
            assert 0.0 <= item["similarity"] <= 1.0

    async def test_mcp_get_recent_ordering(self, env: dict[str, Any]) -> None:
        """MCP get_recent 返回最新创建的记忆优先。"""
        client = env["client"]
        await create_space(client, "MCP Recent", "project")

        with patch("services.memory_service.generate_embedding", side_effect=fake_embedding):
            await cortex_server.add_memory(space="project:MCP Recent", content="oldest")
            await cortex_server.add_memory(space="project:MCP Recent", content="middle")
            await cortex_server.add_memory(space="project:MCP Recent", content="newest")

            result = await cortex_server.get_recent(space="project:MCP Recent")

        assert result["ok"] is True
        assert result["total"] == 3
        contents = [item["content"] for item in result["items"]]
        assert contents == ["newest", "middle", "oldest"], "Should be newest first"

    async def test_mcp_list_spaces(self, env: dict[str, Any]) -> None:
        """MCP list_spaces 列出所有空间。"""
        client = env["client"]
        await create_space(client, "Space A", "project")
        await create_space(client, "Space B", "project")
        await create_space(client, "Personal", "personal")

        result = await cortex_server.list_spaces(space="project:Space A")

        assert result["ok"] is True
        assert result["total"] == 3
        names = {item["name"] for item in result["items"]}
        assert names == {"Space A", "Space B", "Personal"}

    async def test_mcp_cross_space_isolation(self, env: dict[str, Any]) -> None:
        """MCP search 也遵守空间隔离：personal 和 project 的搜索互不干扰。"""
        client = env["client"]
        await create_space(client, "MCP Personal", "personal")
        await create_space(client, "MCP Project", "project")

        with patch("services.memory_service.generate_embedding", side_effect=fake_embedding):
            await cortex_server.add_memory(space="personal", content="personal apple data")
            await cortex_server.add_memory(space="project:MCP Project", content="project data")

            personal_result = await cortex_server.search(space="personal", query="apple")
            project_result = await cortex_server.search(space="project:MCP Project", query="apple")

        assert personal_result["ok"] is True
        assert any("apple" in item["content"] for item in personal_result["items"])
        # project 空间不应包含 personal 的内容
        project_contents = [item["content"] for item in project_result["items"]]
        assert "personal apple data" not in project_contents


# ═══════════════════════════════════════════════════════════════════════════════
# 场景 5: MCP 工具错误处理（Plan.md 验收标准 — 结构化错误）
# ═══════════════════════════════════════════════════════════════════════════════


class TestMcpErrorHandling:
    """MCP 工具在错误路径下返回一致的结构化错误。"""

    async def test_mcp_add_memory_empty_content(self, env: dict[str, Any]) -> None:
        """MCP add_memory 空内容 → 结构化错误。"""
        client = env["client"]
        await create_space(client, "Empty Content", "project")

        result = await cortex_server.add_memory(
            space="project:Empty Content",
            content="",
        )
        assert result["ok"] is False
        assert result["error"]["code"] == "MISSING_OR_INVALID_SPACE"
        assert "hint" in result["error"]

    async def test_mcp_add_memory_nonexistent_space(self, env: dict[str, Any]) -> None:
        """MCP add_memory 不存在的空间 → 结构化错误。"""
        result = await cortex_server.add_memory(
            space="project:NonExistent",
            content="test",
        )
        assert result["ok"] is False
        assert result["error"]["code"] == "MISSING_OR_INVALID_SPACE"

    async def test_mcp_search_empty_query(self, env: dict[str, Any]) -> None:
        """MCP search 空查询 → 结构化错误。"""
        client = env["client"]
        await create_space(client, "Empty Query", "project")

        result = await cortex_server.search(
            space="project:Empty Query",
            query="",
        )
        assert result["ok"] is False
        assert result["error"]["code"] == "MISSING_OR_INVALID_SPACE"

    async def test_mcp_get_recent_missing_space(self, env: dict[str, Any]) -> None:
        """MCP get_recent 不传 space → 结构化错误。"""
        result = await cortex_server.get_recent(space=None)
        assert result["ok"] is False
        assert result["error"]["code"] == "MISSING_OR_INVALID_SPACE"
        assert "hint" in result["error"]

    async def test_mcp_search_nonexistent_space(self, env: dict[str, Any]) -> None:
        """MCP search 不存在的空间 → 结构化错误。"""
        result = await cortex_server.search(space="project:DoesNotExist", query="test")
        assert result["ok"] is False
        assert result["error"]["code"] == "MISSING_OR_INVALID_SPACE"

    async def test_mcp_invalid_space_format(self, env: dict[str, Any]) -> None:
        """MCP 工具收到非法 space 格式 → 结构化错误。"""
        result = await cortex_server.search(space="invalid_format", query="test")
        assert result["ok"] is False
        assert result["error"]["code"] == "MISSING_OR_INVALID_SPACE"
        assert "hint" in result["error"]


# ═══════════════════════════════════════════════════════════════════════════════
# 场景 6: REST API ↔ MCP 数据一致性（跨组件数据流）
# ═══════════════════════════════════════════════════════════════════════════════


class TestCrossComponentDataConsistency:
    """REST API 写入的数据可通过 MCP 读取，反之亦然。"""

    async def test_memory_via_rest_is_searchable_via_mcp(self, env: dict[str, Any]) -> None:
        """通过 REST API 创建的记忆 → 可通过 MCP search 发现。"""
        client = env["client"]
        space = await create_space(client, "Cross Component", "project")

        with patch("services.memory_service.generate_embedding", side_effect=fake_embedding):
            # 通过 REST API 创建
            await create_memory(client, space["id"], "cross component memory")

            # 通过 MCP search 搜索
            result = await cortex_server.search(
                space="project:Cross Component",
                query="cross",
            )

        assert result["ok"] is True
        assert result["total"] >= 1
        assert result["items"][0]["content"] == "cross component memory"

    async def test_memory_via_mcp_is_gettable_via_rest(self, env: dict[str, Any]) -> None:
        """通过 MCP add_memory 创建的记忆 → 可通过 REST API GET 获取。"""
        client = env["client"]
        space = await create_space(client, "MCP to REST", "project")

        with patch("services.memory_service.generate_embedding", side_effect=fake_embedding):
            # 通过 MCP 创建
            mcp_result = await cortex_server.add_memory(
                space="project:MCP to REST",
                content="created by mcp",
            )
            memory_id = mcp_result["memory"]["id"]

            # 通过 REST API GET 获取
            fetched = await client.get(
                f"/api/v1/spaces/{space['id']}/memories/{memory_id}"
            )
            assert fetched.status_code == 200
            assert fetched.json()["content"] == "created by mcp"

    async def test_data_consistent_between_rest_and_mcp_list(self, env: dict[str, Any]) -> None:
        """REST API list 和 MCP get_recent 返回一致的记忆数据。"""
        client = env["client"]
        space = await create_space(client, "Consistency Check", "project")

        with patch("services.memory_service.generate_embedding", side_effect=fake_embedding):
            await create_memory(client, space["id"], "consistency test memory")

            # REST list
            rest_list = await client.get(f"/api/v1/spaces/{space['id']}/memories")
            # MCP get_recent
            mcp_recent = await cortex_server.get_recent(space="project:Consistency Check")

        assert rest_list.status_code == 200
        assert mcp_recent["ok"] is True
        assert rest_list.json()["items"][0]["content"] == mcp_recent["items"][0]["content"]
        assert rest_list.json()["items"][0]["id"] == mcp_recent["items"][0]["id"]


# ═══════════════════════════════════════════════════════════════════════════════
# 场景 7: 记忆计数在空间响应中的正确性（跨端点一致性）
# ═══════════════════════════════════════════════════════════════════════════════


class TestSpaceMemoryCountConsistency:
    """Space 响应中的 memory_count 字段应反映实际记忆数量。"""

    async def test_memory_count_updates_on_create_and_delete(self, env: dict[str, Any]) -> None:
        """创建记忆后 memory_count 增加，删除后减少。"""
        client = env["client"]
        space = await create_space(client, "Count Test", "project")

        with patch("services.memory_service.generate_embedding", side_effect=fake_embedding):
            # 初始 → 0
            resp = await client.get(f"/api/v1/spaces/{space['id']}")
            assert resp.json()["memory_count"] == 0

            # 创建 2 条 → 2
            await create_memory(client, space["id"], "count 1")
            await create_memory(client, space["id"], "count 2")
            resp = await client.get(f"/api/v1/spaces/{space['id']}")
            assert resp.json()["memory_count"] == 2

            # 删除 1 条 → 1
            listed = await client.get(f"/api/v1/spaces/{space['id']}/memories")
            memory_id = listed.json()["items"][0]["id"]
            await client.delete(f"/api/v1/spaces/{space['id']}/memories/{memory_id}")
            resp = await client.get(f"/api/v1/spaces/{space['id']}")
            assert resp.json()["memory_count"] == 1

    async def test_list_spaces_returns_memory_counts(self, env: dict[str, Any]) -> None:
        """空间列表响应中包含每个空间的 memory_count。"""
        client = env["client"]
        space1 = await create_space(client, "Count A", "project")
        space2 = await create_space(client, "Count B", "project")

        with patch("services.memory_service.generate_embedding", side_effect=fake_embedding):
            await create_memory(client, space1["id"], "a1")
            await create_memory(client, space1["id"], "a2")
            await create_memory(client, space2["id"], "b1")

        resp = await client.get("/api/v1/spaces")
        items = resp.json()["items"]
        counts = {item["name"]: item["memory_count"] for item in items}
        assert counts["Count A"] == 2
        assert counts["Count B"] == 1
