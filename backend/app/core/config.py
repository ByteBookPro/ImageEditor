from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import List, Optional, Union

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
    )

    app_name: str = "Personal AI Image Studio"
    version: str = "0.1.0"
    cors_origins: List[str] = Field(default_factory=lambda: ["http://localhost:5173"])
    data_dir: Path = Field(default=Path("./data"))
    gemini_api_key: Optional[str] = Field(default=None, alias="GEMINI_API_KEY")
    max_concurrent_jobs: int = Field(default=2)

    @field_validator("data_dir", mode="before")
    @classmethod
    def _expand_data_dir(cls, value: Union[Path, str]) -> Path:
        return Path(value).expanduser().resolve()


@lru_cache()
def get_settings() -> Settings:
    settings = Settings()
    settings.data_dir.mkdir(parents=True, exist_ok=True)
    return settings


settings = get_settings()
