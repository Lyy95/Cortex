from core.config import Settings


def test_default_settings() -> None:
    s = Settings(openai_api_key="test-key")
    assert s.app_name == "Cortex"
    assert s.embedding_dimensions == 1536
