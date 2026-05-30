from datetime import UTC, datetime

from sqlalchemy import ForeignKey, Index, LargeBinary, String, Text
from sqlalchemy.orm import Mapped, mapped_column
from ulid import ULID

from .base import Base


def _generate_ulid() -> str:
    return str(ULID())


class Memory(Base):
    __tablename__ = "memories"
    __table_args__ = (Index("ix_memories_space_id", "space_id"),)

    id: Mapped[str] = mapped_column(String(26), primary_key=True, default=_generate_ulid)
    space_id: Mapped[str] = mapped_column(
        String(26), ForeignKey("memory_spaces.id", ondelete="CASCADE"), nullable=False
    )
    content: Mapped[str] = mapped_column(Text, nullable=False)
    metadata_: Mapped[str | None] = mapped_column("metadata", Text, nullable=True, default=None)
    embedding: Mapped[bytes | None] = mapped_column(
        LargeBinary(6144), nullable=True, default=None
    )
    created_at: Mapped[datetime] = mapped_column(
        nullable=False, default=lambda: datetime.now(UTC)
    )
    updated_at: Mapped[datetime] = mapped_column(
        nullable=False, default=lambda: datetime.now(UTC), onupdate=lambda: datetime.now(UTC)
    )
