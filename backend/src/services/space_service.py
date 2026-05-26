from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from api.v1.schemas import SpaceCreate, SpaceUpdate
from core.exceptions import InvalidSpaceError, SpaceNotFoundError
from models.space import MemorySpace


async def create_space(session: AsyncSession, data: SpaceCreate) -> MemorySpace:
    if data.space_type == "personal":
        stmt = select(MemorySpace).where(MemorySpace.space_type == "personal")
        result = await session.execute(stmt)
        if result.scalar_one_or_none() is not None:
            raise InvalidSpaceError("personal", reason="A personal space already exists")

    space = MemorySpace(
        name=data.name,
        space_type=data.space_type,
        description=data.description,
    )
    session.add(space)
    await session.commit()
    await session.refresh(space)
    return space


async def get_space(session: AsyncSession, space_id: str) -> MemorySpace:
    stmt = select(MemorySpace).where(MemorySpace.id == space_id)
    result = await session.execute(stmt)
    space = result.scalar_one_or_none()
    if space is None:
        raise SpaceNotFoundError(space_id)
    return space


async def list_spaces(session: AsyncSession) -> list[MemorySpace]:
    stmt = select(MemorySpace).order_by(MemorySpace.created_at)
    result = await session.execute(stmt)
    return list(result.scalars().all())


async def update_space(
    session: AsyncSession, space_id: str, data: SpaceUpdate
) -> MemorySpace:
    space = await get_space(session, space_id)
    if data.name is not None:
        space.name = data.name
    if data.description is not None:
        space.description = data.description
    space.updated_at = datetime.now(UTC)
    await session.commit()
    await session.refresh(space)
    return space


async def delete_space(session: AsyncSession, space_id: str) -> None:
    space = await get_space(session, space_id)
    await session.delete(space)
    await session.commit()
