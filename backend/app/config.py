"""Application configuration.

All settings can be overridden with environment variables.  Data (including the
SQLite database and a locally generated signing secret) is kept in ``backend/data``
by default, outside of version control.
"""

from __future__ import annotations

import os
import secrets
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
PROJECT_DIR = BASE_DIR.parent
FRONTEND_DIR = PROJECT_DIR / "frontend"

DATA_DIR = Path(os.getenv("EMS_DATA_DIR", str(BASE_DIR / "data"))).expanduser().resolve()
DB_PATH = DATA_DIR / "employee.db"

APP_NAME = "员工管理系统"
APP_VERSION = "1.0.0"

ADMIN_USERNAME = os.getenv("EMS_ADMIN_USERNAME", "admin")
ADMIN_PASSWORD = os.getenv("EMS_ADMIN_PASSWORD", "admin123")

TOKEN_EXPIRE_SECONDS = max(1, int(os.getenv("EMS_TOKEN_EXPIRE_HOURS", "12"))) * 3600
COOKIE_NAME = "ems_token"
COOKIE_SECURE = os.getenv("EMS_COOKIE_SECURE", "false").lower() in {"1", "true", "yes"}
COOKIE_SAMESITE = "lax"


def _load_or_create_secret() -> str:
    """Use EMS_SECRET_KEY when provided, otherwise keep a stable local secret."""
    configured = os.getenv("EMS_SECRET_KEY")
    if configured:
        return configured

    DATA_DIR.mkdir(parents=True, exist_ok=True)
    secret_file = DATA_DIR / ".secret"
    if secret_file.exists():
        value = secret_file.read_text(encoding="utf-8").strip()
        if value:
            return value

    value = secrets.token_urlsafe(48)
    secret_file.write_text(value, encoding="utf-8")
    try:  # Best effort on POSIX; Windows ACLs are managed by the OS user profile.
        os.chmod(secret_file, 0o600)
    except OSError:
        pass
    return value


SECRET_KEY = _load_or_create_secret()
