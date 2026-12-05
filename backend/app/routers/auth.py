"""Login, current-user and logout endpoints."""

from __future__ import annotations

import sqlite3

from fastapi import APIRouter, Depends, HTTPException, Response, status

from ..config import COOKIE_NAME, COOKIE_SAMESITE, COOKIE_SECURE, TOKEN_EXPIRE_SECONDS
from ..database import get_db
from ..dependencies import get_current_user
from ..schemas import LoginRequest, LoginResponse, UserOut
from ..security import create_access_token, verify_password

router = APIRouter(prefix="/auth", tags=["认证"])


@router.post("/login", response_model=LoginResponse, summary="管理员登录")
def login(
    payload: LoginRequest,
    response: Response,
    conn: sqlite3.Connection = Depends(get_db),
) -> LoginResponse:
    username = payload.username.strip()
    row = conn.execute(
        "SELECT id, username, salt, password_hash FROM users WHERE username = ?",
        (username,),
    ).fetchone()
    if not row or not verify_password(payload.password, row["salt"], row["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="账号或密码错误",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token = create_access_token(row["username"])
    response.set_cookie(
        key=COOKIE_NAME,
        value=token,
        max_age=TOKEN_EXPIRE_SECONDS,
        httponly=True,
        secure=COOKIE_SECURE,
        samesite=COOKIE_SAMESITE,
        path="/",
    )
    response.headers["Cache-Control"] = "no-store"
    return LoginResponse(
        access_token=token,
        expires_in=TOKEN_EXPIRE_SECONDS,
        user=UserOut(id=row["id"], username=row["username"]),
    )


@router.get("/me", response_model=UserOut, summary="获取当前登录用户")
def me(current_user: dict[str, object] = Depends(get_current_user)) -> UserOut:
    return UserOut(**current_user)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT, summary="退出登录")
def logout() -> Response:
    response = Response(status_code=status.HTTP_204_NO_CONTENT)
    response.delete_cookie(COOKIE_NAME, path="/", samesite=COOKIE_SAMESITE)
    response.headers["Cache-Control"] = "no-store"
    return response
