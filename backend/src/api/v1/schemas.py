from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


class SpaceCreate(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    space_type: Literal["personal", "project"]
    description: str | None = None


class SpaceUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = Field(default=None)


class SpaceResponse(BaseModel):
    id: str
    name: str
    space_type: str
    description: str | None
    memory_count: int = 0
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class SpaceListResponse(BaseModel):
    items: list[SpaceResponse]
    total: int


class MemoryCreate(BaseModel):
    content: str = Field(min_length=1, max_length=100_000)
    metadata: str | None = None


class MemoryResponse(BaseModel):
    id: str
    space_id: str
    content: str
    metadata: str | None = None
    embedding: list[float] | None = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class MemorySearchRequest(BaseModel):
    query: str = Field(min_length=1)
    limit: int = Field(default=10, ge=1, le=100)


class MemorySearchResult(BaseModel):
    id: str
    space_id: str
    content: str
    metadata: str | None = None
    similarity: float
    created_at: datetime


class MemoryListResponse(BaseModel):
    items: list[MemoryResponse]
    total: int
