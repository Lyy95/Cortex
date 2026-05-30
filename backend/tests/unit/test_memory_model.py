import re
from datetime import UTC, datetime

import pytest
import sqlite_vec
from sqlalchemy import event as sa_event
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from models.base import Base
from models.memory import Memory, _generate_ulid

ULID_PATTERN = re.compile(r"^[0-9A-Z]{26}$")


def test_memory_creation() -> None:
    now = datetime.now(UTC)
    memory = Memory(
        id="01JWNQ0000000000000000TEST",
        space_id="01JWNQ0000000000000000SPC1",
        content="This is a test memory",
        metadata_='{"source": "test"}',
        created_at=now,
        updated_at=now,
    )
    assert memory.id == "01JWNQ0000000000000000TEST"
    assert memory.space_id == "01JWNQ0000000000000000SPC1"
    assert memory.content == "This is a test memory"
    assert memory.metadata_ == '{"source": "test"}'
    assert memory.embedding is None
    assert memory.created_at == now
    assert memory.updated_at == now


def test_memory_ulid_generation() -> None:
    ulid1 = _generate_ulid()
    ulid2 = _generate_ulid()
    assert ULID_PATTERN.match(ulid1)
    assert ULID_PATTERN.match(ulid2)
    assert ulid1 != ulid2


def test_memory_tablename() -> None:
    assert Memory.__tablename__ == "memories"
    assert "ix_memories_space_id" in {
        idx.name for idx in Memory.__table__.indexes
    }


@pytest.mark.asyncio
async def test_sqlite_vec_extension_loaded() -> None:
    engine = create_async_engine("sqlite+aiosqlite://", echo=False)

    @sa_event.listens_for(engine.sync_engine, "connect")
    def load_sqlite_vec(dbapi_connection: object, connection_record: object) -> None:
        dbapi_connection.run_async(
            lambda conn: conn.enable_load_extension(True)
        )
        dbapi_connection.run_async(
            lambda conn: conn.load_extension(sqlite_vec.loadable_path())
        )

    async with engine.begin() as conn:
        result = await conn.exec_driver_sql("SELECT vec_version()")
        row = result.fetchone()
        version = row[0]
        assert version is not None
        assert isinstance(version, str)
        assert len(version) > 0

    await engine.dispose()


@pytest.mark.asyncio
async def test_memory_foreign_key_enforced() -> None:
    engine = create_async_engine("sqlite+aiosqlite://", echo=False)

    @sa_event.listens_for(engine.sync_engine, "connect")
    def load_sqlite_vec(dbapi_connection: object, connection_record: object) -> None:
        dbapi_connection.run_async(
            lambda conn: conn.enable_load_extension(True)
        )
        dbapi_connection.run_async(
            lambda conn: conn.load_extension(sqlite_vec.loadable_path())
        )

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    factory = async_sessionmaker(engine, expire_on_commit=False)

    from sqlalchemy import text

    async with factory() as session:
        # Enable FK enforcement for SQLite
        await session.execute(text("PRAGMA foreign_keys = ON"))
        memory = Memory(
            id=_generate_ulid(),
            space_id="NONEXISTENT_SPACE_ID_000000",
            content="Should fail FK constraint",
        )
        session.add(memory)
        with pytest.raises(Exception):  # noqa: B017, PT011
            await session.commit()

    await engine.dispose()
