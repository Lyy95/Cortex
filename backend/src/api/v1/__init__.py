from fastapi import APIRouter

from api.v1.agents import router as agents_router
from api.v1.memories import router as memories_router
from api.v1.spaces import router as spaces_router

v1_router = APIRouter(prefix="/api/v1")
v1_router.include_router(agents_router)
v1_router.include_router(memories_router)
v1_router.include_router(spaces_router)
