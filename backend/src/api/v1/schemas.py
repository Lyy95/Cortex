from datetime import datetime
from typing import Literal

from pydantic import BaseModel


class SpaceCreate(BaseModel):
    name: str
    space_type: Literal["personal", "project"]
    description: str | None = None


class SpaceUpdate(BaseModel):
    name: str | None = None
    description: str | None = None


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
