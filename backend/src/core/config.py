from pathlib import Path
from typing import Literal

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    app_name: str = "Cortex"
    debug: bool = False

    storage_mode: Literal["local", "cloud"] = "local"
    db_url: str = "sqlite+aiosqlite:///~/.cortex/cortex.db"
    db_echo: bool = False

    openai_api_key: str = ""
    embedding_model: str = "text-embedding-3-small"
    embedding_dimensions: int = 1536

    cortex_data_dir: str = str(Path.home() / ".cortex")
    agency_agents_path: str = str(Path.home() / "agency-agents")

    cors_origins: list[str] = ["http://localhost:5173"]

    model_config = {"env_prefix": "CORTEX_", "env_file": ".env"}

    @property
    def resolved_db_url(self) -> str:
        if self.db_url.startswith("sqlite+aiosqlite:///~"):
            suffix = self.db_url.removeprefix("sqlite+aiosqlite:///~")
            return f"sqlite+aiosqlite:///{Path.home()}{suffix}"
        return self.db_url


settings = Settings()
