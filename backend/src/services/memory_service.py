from __future__ import annotations

from typing import TYPE_CHECKING

from sqlalchemy import desc, func, select

from core.exceptions import MemoryNotFoundError
from models.memory import Memory
from services.embedding_service import (
    bytes_to_vector,
    cosine_similarity,
    generate_embedding,
    vector_to_bytes,
)
from services.space_service import get_space

if TYPE_CHECKING:
    from sqlalchemy.ext.asyncio import AsyncSession


async def create_memory(
    session: AsyncSession,
    space_id: str,
    content: str,
    metadata: str | None = None,
) -> Memory:
    await get_space(session, space_id)
    embedding = await generate_embedding(content)
    memory = Memory(
        space_id=space_id,
        content=content,
        metadata_=metadata,
        embedding=vector_to_bytes(embedding),
    )
    session.add(memory)
    await session.commit()
    await session.refresh(memory)
    return memory


async def get_memory(
    session: AsyncSession,
    space_id: str,
    memory_id: str,
) -> Memory:
    stmt = select(Memory).where(Memory.id == memory_id, Memory.space_id == space_id)
    result = await session.execute(stmt)
    memory = result.scalar_one_or_none()
    if memory is None:
        raise MemoryNotFoundError(memory_id)
    return memory


async def list_memories(
    session: AsyncSession,
    space_id: str,
    limit: int = 50,
    offset: int = 0,
) -> list[Memory]:
    await get_space(session, space_id)
    stmt = (
        select(Memory)
        .where(Memory.space_id == space_id)
        .order_by(desc(Memory.created_at))
        .limit(limit)
        .offset(offset)
    )
    result = await session.execute(stmt)
    return list(result.scalars().all())


async def count_memories(session: AsyncSession, space_id: str) -> int:
    stmt = select(func.count()).select_from(Memory).where(Memory.space_id == space_id)
    result = await session.execute(stmt)
    return int(result.scalar_one())


async def delete_memory(session: AsyncSession, space_id: str, memory_id: str) -> None:
    memory = await get_memory(session, space_id, memory_id)
    await session.delete(memory)
    await session.commit()


async def search_memories(
    session: AsyncSession,
    space_id: str,
    query: str,
    limit: int = 10,
) -> list[tuple[Memory, float]]:
    await get_space(session, space_id)
    query_embedding = await generate_embedding(query)
    stmt = select(Memory).where(
        Memory.space_id == space_id,
        Memory.embedding.is_not(None),
    )
    result = await session.execute(stmt)
    scored: list[tuple[Memory, float]] = []
    for memory in result.scalars().all():
        if memory.embedding is None:
            continue
        score = cosine_similarity(query_embedding, bytes_to_vector(memory.embedding))
        scored.append((memory, score))
    scored.sort(key=lambda item: item[1], reverse=True)
    return scored[:limit]


async def get_recent_memories(
    session: AsyncSession,
    space_id: str,
    limit: int = 10,
) -> list[Memory]:
    return await list_memories(session, space_id, limit=limit, offset=0)
