from datetime import UTC, datetime
from typing import Literal

from sqlalchemy import String
from sqlalchemy.orm import Mapped, mapped_column
from ulid import ULID

from .base import Base

SpaceType = Literal["personal", "project"]


def _generate_ulid() -> str:
    return str(ULID())


class MemorySpace(Base):
    __tablename__ = "memory_spaces"

    id: Mapped[str] = mapped_column(String(26), primary_key=True, default=_generate_ulid)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    space_type: Mapped[str] = mapped_column(String(20), nullable=False)
    description: Mapped[str | None] = mapped_column(String(1000), nullable=True, default=None)
    created_at: Mapped[datetime] = mapped_column(
        nullable=False, default=lambda: datetime.now(UTC)
    )
    updated_at: Mapped[datetime] = mapped_column(
        nullable=False, default=lambda: datetime.now(UTC), onupdate=lambda: datetime.now(UTC)
    )
