from collections.abc import AsyncIterator
from pathlib import Path
from typing import Any

import sqlite_vec
from sqlalchemy import event
from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)

from core.config import settings
from models.base import Base

if settings.resolved_db_url.startswith("sqlite+aiosqlite:///"):
    sqlite_path = settings.resolved_db_url.removeprefix("sqlite+aiosqlite:///")
    if sqlite_path and sqlite_path != ":memory:":
        Path(sqlite_path).parent.mkdir(parents=True, exist_ok=True)

engine: AsyncEngine = create_async_engine(settings.resolved_db_url, echo=settings.db_echo)

if "sqlite" in settings.resolved_db_url:

    @event.listens_for(engine.sync_engine, "connect")
    def load_sqlite_vec(dbapi_connection: Any, connection_record: Any) -> None:
        dbapi_connection.run_async(
            lambda conn: conn.enable_load_extension(True)
        )
        dbapi_connection.run_async(
            lambda conn: conn.load_extension(sqlite_vec.loadable_path())
        )

async_session_factory: async_sessionmaker[AsyncSession] = async_sessionmaker(
    engine, expire_on_commit=False
)


async def get_session() -> AsyncIterator[AsyncSession]:
    async with async_session_factory() as session:
        yield session


async def create_tables() -> None:
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
