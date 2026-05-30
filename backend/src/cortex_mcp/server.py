from __future__ import annotations

from typing import TYPE_CHECKING, Any

from mcp.server.fastmcp import FastMCP
from sqlalchemy import select

from core.exceptions import CortexError, InvalidSpaceError
from models.space import MemorySpace
from services import memory_service, space_service
from storage.database import async_session_factory, create_tables

if TYPE_CHECKING:
    from sqlalchemy.ext.asyncio import AsyncSession

mcp = FastMCP("cortex")


def _error(exc: CortexError, hint: str) -> dict[str, Any]:
    return {
        "ok": False,
        "error": {
            "code": exc.code,
            "message": exc.message,
            "details": exc.details,
            "hint": hint,
        },
    }


def _memory_payload(memory: Any, similarity: float | None = None) -> dict[str, Any]:
    payload = {
        "id": memory.id,
        "space_id": memory.space_id,
        "content": memory.content,
        "metadata": memory.metadata_,
        "created_at": memory.created_at.isoformat(),
        "updated_at": memory.updated_at.isoformat(),
    }
    if similarity is not None:
        payload["similarity"] = similarity
    return payload


async def _resolve_space_id(session: AsyncSession, space: str | None) -> str:
    if not space:
        raise InvalidSpaceError("", "space is required")
    if space == "personal":
        stmt = select(MemorySpace).where(MemorySpace.space_type == "personal")
    elif space.startswith("project:") and space.removeprefix("project:").strip():
        project_name = space.removeprefix("project:").strip()
        stmt = select(MemorySpace).where(
            MemorySpace.space_type == "project",
            MemorySpace.name == project_name,
        )
    else:
        raise InvalidSpaceError(space, "expected 'personal' or 'project:{name}'")

    result = await session.execute(stmt)
    resolved = result.scalar_one_or_none()
    if resolved is None:
        raise InvalidSpaceError(space, "space does not exist")
    return resolved.id


@mcp.tool(name="cortex.list_spaces")
async def list_spaces(space: str | None = None) -> dict[str, Any]:
    try:
        async with async_session_factory() as session:
            await _resolve_space_id(session, space)
            spaces = await space_service.list_spaces(session)
            return {
                "ok": True,
                "items": [
                    {
                        "id": item.id,
                        "name": item.name,
                        "space_type": item.space_type,
                        "description": item.description,
                        "created_at": item.created_at.isoformat(),
                        "updated_at": item.updated_at.isoformat(),
                    }
                    for item in spaces
                ],
                "total": len(spaces),
            }
    except CortexError as exc:
        return _error(exc, "Pass space='personal' or space='project:{name}'.")


@mcp.tool(name="cortex.add_memory")
async def add_memory(
    space: str | None = None,
    content: str = "",
    metadata: str | None = None,
) -> dict[str, Any]:
    try:
        if not content.strip():
            raise InvalidSpaceError(space or "", "content is required")
        async with async_session_factory() as session:
            space_id = await _resolve_space_id(session, space)
            memory = await memory_service.create_memory(
                session=session,
                space_id=space_id,
                content=content,
                metadata=metadata,
            )
            return {"ok": True, "memory": _memory_payload(memory)}
    except CortexError as exc:
        return _error(exc, "Pass a valid space and non-empty content.")


@mcp.tool(name="cortex.search")
async def search(
    space: str | None = None,
    query: str = "",
    limit: int = 10,
) -> dict[str, Any]:
    try:
        if not query.strip():
            raise InvalidSpaceError(space or "", "query is required")
        async with async_session_factory() as session:
            space_id = await _resolve_space_id(session, space)
            results = await memory_service.search_memories(
                session=session,
                space_id=space_id,
                query=query,
                limit=limit,
            )
            return {
                "ok": True,
                "items": [
                    _memory_payload(memory, similarity=similarity)
                    for memory, similarity in results
                ],
                "total": len(results),
            }
    except CortexError as exc:
        return _error(exc, "Pass space='personal' or space='project:{name}' and a query.")


@mcp.tool(name="cortex.get_recent")
async def get_recent(space: str | None = None, limit: int = 10) -> dict[str, Any]:
    try:
        async with async_session_factory() as session:
            space_id = await _resolve_space_id(session, space)
            memories = await memory_service.get_recent_memories(
                session=session,
                space_id=space_id,
                limit=limit,
            )
            return {
                "ok": True,
                "items": [_memory_payload(memory) for memory in memories],
                "total": len(memories),
            }
    except CortexError as exc:
        return _error(exc, "Pass space='personal' or space='project:{name}'.")


async def run_stdio() -> None:
    await create_tables()
    await mcp.run_stdio_async()


def main() -> None:
    import asyncio

    asyncio.run(run_stdio())


if __name__ == "__main__":
    main()
