from __future__ import annotations

import math
import struct

import openai
from openai import AsyncOpenAI

from core.config import settings
from core.exceptions import EmbeddingError


async def generate_embedding(text: str) -> list[float]:
    client = AsyncOpenAI(api_key=settings.openai_api_key)
    try:
        response = await client.embeddings.create(
            model=settings.embedding_model,
            input=text,
            dimensions=settings.embedding_dimensions,
        )
    except openai.AuthenticationError as exc:
        raise EmbeddingError("invalid API key") from exc
    except openai.RateLimitError as exc:
        raise EmbeddingError("rate limited") from exc
    except openai.APITimeoutError as exc:
        raise EmbeddingError("API timeout") from exc
    except Exception as exc:
        raise EmbeddingError(str(exc)) from exc

    embedding = response.data[0].embedding
    return [float(value) for value in embedding]


async def generate_embeddings_batch(texts: list[str]) -> list[list[float]]:
    client = AsyncOpenAI(api_key=settings.openai_api_key)
    try:
        response = await client.embeddings.create(
            model=settings.embedding_model,
            input=texts,
            dimensions=settings.embedding_dimensions,
        )
    except openai.AuthenticationError as exc:
        raise EmbeddingError("invalid API key") from exc
    except openai.RateLimitError as exc:
        raise EmbeddingError("rate limited") from exc
    except openai.APITimeoutError as exc:
        raise EmbeddingError("API timeout") from exc
    except Exception as exc:
        raise EmbeddingError(str(exc)) from exc

    return [[float(value) for value in item.embedding] for item in response.data]


def vector_to_bytes(vector: list[float]) -> bytes:
    return struct.pack(f"<{len(vector)}f", *vector)


def bytes_to_vector(data: bytes) -> list[float]:
    if len(data) % 4 != 0:
        raise ValueError("vector byte length must be divisible by 4")
    size = len(data) // 4
    return [float(value) for value in struct.unpack(f"<{size}f", data)]


def cosine_similarity(a: list[float], b: list[float]) -> float:
    if len(a) != len(b):
        raise ValueError("vectors must have the same dimension")
    dot = sum(left * right for left, right in zip(a, b, strict=True))
    norm_a = math.sqrt(sum(value * value for value in a))
    norm_b = math.sqrt(sum(value * value for value in b))
    if norm_a == 0.0 or norm_b == 0.0:
        return 0.0
    return dot / (norm_a * norm_b)
