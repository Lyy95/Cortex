import math
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

import pytest

from core.exceptions import EmbeddingError
from services.embedding_service import (
    bytes_to_vector,
    cosine_similarity,
    generate_embedding,
    vector_to_bytes,
)


async def test_generate_embedding_success() -> None:
    vector = [0.1] * 1536
    client = SimpleNamespace(
        embeddings=SimpleNamespace(
            create=AsyncMock(
                return_value=SimpleNamespace(
                    data=[SimpleNamespace(embedding=vector)],
                )
            )
        )
    )

    with patch("services.embedding_service.AsyncOpenAI", return_value=client):
        result = await generate_embedding("hello")

    assert result == vector
    client.embeddings.create.assert_awaited_once()


async def test_generate_embedding_error_wrapped() -> None:
    client = SimpleNamespace(
        embeddings=SimpleNamespace(create=AsyncMock(side_effect=RuntimeError("boom")))
    )

    with (
        patch("services.embedding_service.AsyncOpenAI", return_value=client),
        pytest.raises(EmbeddingError) as exc_info,
    ):
        await generate_embedding("hello")

    assert exc_info.value.code == "EMBEDDING_FAILED"
    assert "boom" in exc_info.value.message


def test_vector_bytes_roundtrip() -> None:
    vector = [0.1, 0.2, 0.3]
    restored = bytes_to_vector(vector_to_bytes(vector))
    assert restored == pytest.approx(vector)


def test_bytes_to_vector_rejects_invalid_length() -> None:
    with pytest.raises(ValueError, match="divisible by 4"):
        bytes_to_vector(b"abc")


def test_cosine_similarity() -> None:
    assert math.isclose(cosine_similarity([1.0, 0.0], [1.0, 0.0]), 1.0)
    assert math.isclose(cosine_similarity([1.0, 0.0], [0.0, 1.0]), 0.0)
