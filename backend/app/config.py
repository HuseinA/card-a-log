from datetime import date, datetime
from zoneinfo import ZoneInfo

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str
    # Optional. Without it, only the expense search is switched off.
    expense_database_url: str = ""

    # Used once, on the first start. Change the code later in Settings.
    access_code: str = ""
    session_days: int = 180
    cookie_secure: bool = True   # false only to test over plain http
    trust_proxy: bool = False    # true when a proxy such as Caddy sets X-Real-IP

    image_dir: str = "data/images"
    max_image_mb: int = 15
    timezone: str = "UTC"
    frontend_dir: str = "dist"
    demo: bool = False           # fill an empty database with made-up items


settings = Settings()


def today() -> date:
    return datetime.now(ZoneInfo(settings.timezone)).date()
