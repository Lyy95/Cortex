from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from api.v1.schemas import SpaceCreate, SpaceListResponse, SpaceResponse, SpaceUpdate
from services import space_service
from storage.database import get_session

router = APIRouter(prefix="/spaces", tags=["spaces"])


@router.post("", response_model=SpaceResponse, status_code=status.HTTP_201_CREATED)
async def create_space(
    data: SpaceCreate,
    session: AsyncSession = Depends(get_session),
) -> SpaceResponse:
    space = await space_service.create_space(session, data)
    return SpaceResponse.model_validate(space)


@router.get("", response_model=SpaceListResponse)
async def list_spaces(
    session: AsyncSession = Depends(get_session),
) -> SpaceListResponse:
    spaces = await space_service.list_spaces(session)
    return SpaceListResponse(
        items=[SpaceResponse.model_validate(s) for s in spaces],
        total=len(spaces),
    )


@router.get("/{space_id}", response_model=SpaceResponse)
async def get_space(
    space_id: str,
    session: AsyncSession = Depends(get_session),
) -> SpaceResponse:
    space = await space_service.get_space(session, space_id)
    return SpaceResponse.model_validate(space)


@router.put("/{space_id}", response_model=SpaceResponse)
async def update_space(
    space_id: str,
    data: SpaceUpdate,
    session: AsyncSession = Depends(get_session),
) -> SpaceResponse:
    space = await space_service.update_space(session, space_id, data)
    return SpaceResponse.model_validate(space)


@router.delete("/{space_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_space(
    space_id: str,
    session: AsyncSession = Depends(get_session),
) -> None:
    await space_service.delete_space(session, space_id)
