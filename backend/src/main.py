from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from api.v1 import v1_router
from core.config import settings
from core.exceptions import (
    AgentMemoryCandidateNotFoundError,
    AgentNotFoundError,
    AgentRunNotFoundError,
    AgentScenarioNotFoundError,
    AgentWorkflowNotFoundError,
    CortexError,
    DuplicateSpaceError,
    EmbeddingError,
    InvalidSpaceError,
    MemoryNotFoundError,
    SpaceNotFoundError,
)
from storage.database import create_tables


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    await create_tables()
    yield


app = FastAPI(title=settings.app_name, lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(v1_router)


@app.exception_handler(SpaceNotFoundError)
async def space_not_found_handler(request: Request, exc: SpaceNotFoundError) -> JSONResponse:
    return JSONResponse(
        status_code=404,
        content={"error": exc.code, "message": exc.message, "details": exc.details},
    )


@app.exception_handler(DuplicateSpaceError)
async def duplicate_space_handler(request: Request, exc: DuplicateSpaceError) -> JSONResponse:
    return JSONResponse(
        status_code=409,
        content={"error": exc.code, "message": exc.message, "details": exc.details},
    )


@app.exception_handler(InvalidSpaceError)
async def invalid_space_handler(request: Request, exc: InvalidSpaceError) -> JSONResponse:
    return JSONResponse(
        status_code=422,
        content={"error": exc.code, "message": exc.message, "details": exc.details},
    )


@app.exception_handler(MemoryNotFoundError)
async def memory_not_found_handler(request: Request, exc: MemoryNotFoundError) -> JSONResponse:
    return JSONResponse(
        status_code=404,
        content={"error": exc.code, "message": exc.message, "details": exc.details},
    )


@app.exception_handler(AgentNotFoundError)
async def agent_not_found_handler(request: Request, exc: AgentNotFoundError) -> JSONResponse:
    return JSONResponse(
        status_code=404,
        content={"error": exc.code, "message": exc.message, "details": exc.details},
    )


@app.exception_handler(AgentScenarioNotFoundError)
async def agent_scenario_not_found_handler(
    request: Request, exc: AgentScenarioNotFoundError
) -> JSONResponse:
    return JSONResponse(
        status_code=404,
        content={"error": exc.code, "message": exc.message, "details": exc.details},
    )


@app.exception_handler(AgentWorkflowNotFoundError)
async def agent_workflow_not_found_handler(
    request: Request, exc: AgentWorkflowNotFoundError
) -> JSONResponse:
    return JSONResponse(
        status_code=404,
        content={"error": exc.code, "message": exc.message, "details": exc.details},
    )


@app.exception_handler(AgentRunNotFoundError)
async def agent_run_not_found_handler(
    request: Request, exc: AgentRunNotFoundError
) -> JSONResponse:
    return JSONResponse(
        status_code=404,
        content={"error": exc.code, "message": exc.message, "details": exc.details},
    )


@app.exception_handler(AgentMemoryCandidateNotFoundError)
async def agent_memory_candidate_not_found_handler(
    request: Request, exc: AgentMemoryCandidateNotFoundError
) -> JSONResponse:
    return JSONResponse(
        status_code=404,
        content={"error": exc.code, "message": exc.message, "details": exc.details},
    )


@app.exception_handler(EmbeddingError)
async def embedding_error_handler(request: Request, exc: EmbeddingError) -> JSONResponse:
    return JSONResponse(
        status_code=502,
        content={"error": exc.code, "message": exc.message, "details": exc.details},
    )


@app.exception_handler(CortexError)
async def cortex_error_handler(request: Request, exc: CortexError) -> JSONResponse:
    return JSONResponse(
        status_code=500,
        content={"error": exc.code, "message": exc.message, "details": exc.details},
    )


@app.get("/health")
async def health() -> dict[str, Any]:
    return {"status": "ok"}
