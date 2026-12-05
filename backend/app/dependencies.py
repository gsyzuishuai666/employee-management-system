"""Shared FastAPI dependencies (authentication and database access)."""

from __future__ import annotations

import sqlite3

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from .config import COOKIE_NAME
from .database import get_db
from .security import TokenError, decode_access_token

bearer_scheme = HTTPBearer(auto_error=False)


def _unauthorized(message: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=message,
        headers={"WWW-Authenticate": "Bearer"},
    )


def get_token_from_request(
    request: Request, credentials: HTTPAuthorizationCredentials | None
) -> str | None:
    if credentials and credentials.scheme.lower() == "bearer":
        return credentials.credentials
    return request.cookies.get(COOKIE_NAME)


def get_current_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, object]:
    token = get_token_from_request(request, credentials)
    if not token:
        raise _unauthorized("请先登录")

    try:
        payload = decode_access_token(token)
    except TokenError as exc:
        raise _unauthorized(str(exc)) from exc

    row = conn.execute(
        "SELECT id, username FROM users WHERE username = ?", (payload["sub"],)
    ).fetchone()
    if not row:
        raise _unauthorized("账号不存在或已被停用")
    return {"id": row["id"], "username": row["username"]}
