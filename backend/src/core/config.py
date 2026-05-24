from pathlib import Path

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    app_name: str = "Cortex"
    debug: bool = False

    db_url: str = "sqlite+aiosqlite:///~/.cortex/cortex.db"
    db_echo: bool = False

    openai_api_key: str = ""
    embedding_model: str = "text-embedding-3-small"
    embedding_dimensions: int = 1536

    cortex_data_dir: str = str(Path.home() / ".cortex")

    cors_origins: list[str] = ["http://localhost:5173"]

    model_config = {"env_prefix": "CORTEX_", "env_file": ".env"}


settings = Settings()
