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
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class SpaceListResponse(BaseModel):
    items: list[SpaceResponse]
    total: int
