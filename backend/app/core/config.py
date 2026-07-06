from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    app_name: str = "Network Inspector"
    database_url: str = "sqlite+aiosqlite:///./network_inspector.db"
    cors_origins: list[str] = ["http://localhost:5173", "http://127.0.0.1:5173"]
    max_body_capture_bytes: int = 2_000_000  # 2MB cap per request/response body stored
    session_idle_timeout_seconds: int = 1800

    class Config:
        env_file = ".env"


settings = Settings()
