import re
from datetime import UTC, datetime

from models.space import MemorySpace, _generate_ulid


ULID_PATTERN = re.compile(r"^[0-9A-Z]{26}$")


def test_ulid_generation() -> None:
    ulid1 = _generate_ulid()
    ulid2 = _generate_ulid()
    assert ULID_PATTERN.match(ulid1)
    assert ULID_PATTERN.match(ulid2)
    assert ulid1 != ulid2


def test_memory_space_fields() -> None:
    now = datetime.now(UTC)
    space = MemorySpace(
        id="01JWNQ0000000000000000TEST",
        name="My Space",
        space_type="personal",
        description="A test space",
        created_at=now,
        updated_at=now,
    )
    assert space.id == "01JWNQ0000000000000000TEST"
    assert space.name == "My Space"
    assert space.space_type == "personal"
    assert space.description == "A test space"
    assert space.created_at == now
    assert space.updated_at == now


def test_memory_space_tablename() -> None:
    assert MemorySpace.__tablename__ == "memory_spaces"


def test_memory_space_nullable_description() -> None:
    space = MemorySpace(
        id="01JWNQ0000000000000000TST2",
        name="No Desc",
        space_type="project",
        created_at=datetime.now(UTC),
        updated_at=datetime.now(UTC),
    )
    assert space.description is None
