import pytest
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from api.v1.schemas import SpaceCreate, SpaceUpdate
from core.exceptions import DuplicateSpaceError, InvalidSpaceError, SpaceNotFoundError
from models.base import Base
from services.space_service import (
    create_space,
    delete_space,
    get_space,
    list_spaces,
    update_space,
)


@pytest.fixture
async def session() -> AsyncSession:  # type: ignore[misc]
    engine = create_async_engine("sqlite+aiosqlite://", echo=False)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, expire_on_commit=False)
    async with factory() as s:
        yield s  # type: ignore[misc]
    await engine.dispose()


async def test_create_personal_space(session: AsyncSession) -> None:
    space = await create_space(session, SpaceCreate(name="My Brain", space_type="personal"))
    assert space.name == "My Brain"
    assert space.space_type == "personal"
    assert len(space.id) == 26


async def test_create_project_space(session: AsyncSession) -> None:
    space = await create_space(
        session,
        SpaceCreate(name="Cortex Dev", space_type="project", description="Dev project"),
    )
    assert space.name == "Cortex Dev"
    assert space.space_type == "project"
    assert space.description == "Dev project"


async def test_get_space_not_found(session: AsyncSession) -> None:
    with pytest.raises(SpaceNotFoundError):
        await get_space(session, "nonexistent_id_00000000000")


async def test_update_space_partial(session: AsyncSession) -> None:
    space = await create_space(session, SpaceCreate(name="Original", space_type="project"))
    updated = await update_space(session, space.id, SpaceUpdate(name="Renamed"))
    assert updated.name == "Renamed"
    assert updated.space_type == "project"


async def test_delete_space(session: AsyncSession) -> None:
    space = await create_space(session, SpaceCreate(name="Temp", space_type="project"))
    await delete_space(session, space.id)
    with pytest.raises(SpaceNotFoundError):
        await get_space(session, space.id)


async def test_personal_space_uniqueness(session: AsyncSession) -> None:
    await create_space(session, SpaceCreate(name="Personal 1", space_type="personal"))
    with pytest.raises(DuplicateSpaceError):
        await create_space(session, SpaceCreate(name="Personal 2", space_type="personal"))


async def test_list_spaces(session: AsyncSession) -> None:
    await create_space(session, SpaceCreate(name="Space A", space_type="project"))
    await create_space(session, SpaceCreate(name="Space B", space_type="project"))
    spaces = await list_spaces(session)
    assert len(spaces) == 2


async def test_update_space_clear_description(session: AsyncSession) -> None:
    space = await create_space(
        session,
        SpaceCreate(name="With Desc", space_type="project", description="will be cleared"),
    )
    assert space.description == "will be cleared"
    updated = await update_space(session, space.id, SpaceUpdate(name="X", description=None))
    assert updated.description is None
