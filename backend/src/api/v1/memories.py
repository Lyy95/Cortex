from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from api.v1.schemas import (
    MemoryCreate,
    MemoryListResponse,
    MemoryResponse,
    MemorySearchRequest,
    MemorySearchResult,
)
from models.memory import Memory
from services import memory_service
from storage.database import get_session

router = APIRouter(prefix="/spaces/{space_id}/memories", tags=["memories"])


def _memory_response(memory: Memory) -> MemoryResponse:
    return MemoryResponse(
        id=memory.id,
        space_id=memory.space_id,
        content=memory.content,
        metadata=memory.metadata_,
        embedding=None,
        created_at=memory.created_at,
        updated_at=memory.updated_at,
    )


@router.post("", response_model=MemoryResponse, status_code=status.HTTP_201_CREATED)
async def create_memory(
    space_id: str,
    data: MemoryCreate,
    session: AsyncSession = Depends(get_session),
) -> MemoryResponse:
    memory = await memory_service.create_memory(
        session=session,
        space_id=space_id,
        content=data.content,
        metadata=data.metadata,
    )
    return _memory_response(memory)


@router.get("", response_model=MemoryListResponse)
async def list_memories(
    space_id: str,
    limit: int = 50,
    offset: int = 0,
    session: AsyncSession = Depends(get_session),
) -> MemoryListResponse:
    memories = await memory_service.list_memories(
        session=session,
        space_id=space_id,
        limit=limit,
        offset=offset,
    )
    total = await memory_service.count_memories(session, space_id)
    return MemoryListResponse(
        items=[_memory_response(memory) for memory in memories],
        total=total,
    )


@router.get("/{memory_id}", response_model=MemoryResponse)
async def get_memory(
    space_id: str,
    memory_id: str,
    session: AsyncSession = Depends(get_session),
) -> MemoryResponse:
    memory = await memory_service.get_memory(session, space_id, memory_id)
    return _memory_response(memory)


@router.delete("/{memory_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_memory(
    space_id: str,
    memory_id: str,
    session: AsyncSession = Depends(get_session),
) -> Response:
    await memory_service.delete_memory(session, space_id, memory_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/search", response_model=list[MemorySearchResult])
async def search_memories(
    space_id: str,
    data: MemorySearchRequest,
    session: AsyncSession = Depends(get_session),
) -> list[MemorySearchResult]:
    results = await memory_service.search_memories(
        session=session,
        space_id=space_id,
        query=data.query,
        limit=data.limit,
    )
    return [
        MemorySearchResult(
            id=memory.id,
            space_id=memory.space_id,
            content=memory.content,
            metadata=memory.metadata_,
            similarity=score,
            created_at=memory.created_at,
        )
        for memory, score in results
    ]
