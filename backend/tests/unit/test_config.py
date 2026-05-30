from core.config import Settings


def test_default_settings() -> None:
    s = Settings(openai_api_key="test-key")
    assert s.app_name == "Cortex"
    assert s.embedding_dimensions == 1536
    assert s.storage_mode == "local"


def test_resolved_db_url_expands_home() -> None:
    s = Settings(openai_api_key="test-key", db_url="sqlite+aiosqlite:///~/.cortex/cortex.db")

    assert "~" not in s.resolved_db_url
    assert s.resolved_db_url.startswith("sqlite+aiosqlite:///")
    assert s.resolved_db_url.endswith("/.cortex/cortex.db")
