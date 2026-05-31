from typing import Any


class CortexError(Exception):
    def __init__(self, message: str, code: str, details: dict[str, Any] | None = None) -> None:
        self.message = message
        self.code = code
        self.details = details or {}
        super().__init__(message)


class SpaceNotFoundError(CortexError):
    def __init__(self, space_id: str) -> None:
        super().__init__(
            message=f"Space '{space_id}' not found",
            code="SPACE_NOT_FOUND",
            details={"space_id": space_id},
        )


class InvalidSpaceError(CortexError):
    def __init__(self, space_id: str, reason: str = "") -> None:
        msg = f"Invalid space identifier: '{space_id}'"
        if reason:
            msg += f" — {reason}"
        super().__init__(
            message=msg,
            code="MISSING_OR_INVALID_SPACE",
            details={"space_id": space_id, "reason": reason},
        )


class DuplicateSpaceError(CortexError):
    def __init__(self, space_type: str) -> None:
        super().__init__(
            message=f"A {space_type} space already exists",
            code="DUPLICATE_SPACE",
            details={"space_type": space_type},
        )


class MemoryNotFoundError(CortexError):
    def __init__(self, memory_id: str) -> None:
        super().__init__(
            message=f"Memory '{memory_id}' not found",
            code="MEMORY_NOT_FOUND",
            details={"memory_id": memory_id},
        )


class AgentNotFoundError(CortexError):
    def __init__(self, agent_id: str) -> None:
        super().__init__(
            message=f"Agent '{agent_id}' not found",
            code="AGENT_NOT_FOUND",
            details={"agent_id": agent_id},
        )


class AgentScenarioNotFoundError(CortexError):
    def __init__(self, scenario_id: str) -> None:
        super().__init__(
            message=f"Agent scenario '{scenario_id}' not found",
            code="AGENT_SCENARIO_NOT_FOUND",
            details={"scenario_id": scenario_id},
        )


class AgentWorkflowNotFoundError(CortexError):
    def __init__(self, workflow_id: str) -> None:
        super().__init__(
            message=f"Agent workflow '{workflow_id}' not found",
            code="AGENT_WORKFLOW_NOT_FOUND",
            details={"workflow_id": workflow_id},
        )


class AgentRunNotFoundError(CortexError):
    def __init__(self, run_id: str) -> None:
        super().__init__(
            message=f"Agent run '{run_id}' not found",
            code="AGENT_RUN_NOT_FOUND",
            details={"run_id": run_id},
        )


class AgentMemoryCandidateNotFoundError(CortexError):
    def __init__(self, candidate_id: str) -> None:
        super().__init__(
            message=f"Agent memory candidate '{candidate_id}' not found",
            code="AGENT_MEMORY_CANDIDATE_NOT_FOUND",
            details={"candidate_id": candidate_id},
        )


class EmbeddingError(CortexError):
    def __init__(self, reason: str) -> None:
        super().__init__(
            message=f"Embedding generation failed: {reason}",
            code="EMBEDDING_FAILED",
            details={"reason": reason},
        )
