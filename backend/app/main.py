"""FastAPI application entry point.

The backend owns the API and also serves the static frontend, so the whole
system can be started with a single process during deployment.
"""

from __future__ import annotations

from contextlib import asynccontextmanager
from pathlib import Path
from urllib.parse import quote

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles

from .config import (
    APP_NAME,
    APP_VERSION,
    COOKIE_NAME,
    COOKIE_SAMESITE,
    FRONTEND_DIR,
)
from .database import init_db
from .routers import auth, employees, stats
from .security import TokenError, decode_access_token


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    yield


app = FastAPI(
    title=f"{APP_NAME} API",
    version=APP_VERSION,
    description="内部员工管理系统 REST API，所有员工与统计接口均需登录后访问。",
    docs_url="/api/docs",
    redoc_url=None,
    openapi_url="/api/openapi.json",
    lifespan=lifespan,
)

app.include_router(auth.router, prefix="/api")
app.include_router(employees.router, prefix="/api")
app.include_router(stats.router, prefix="/api")


_FIELD_LABELS = {
    "username": "账号",
    "password": "密码",
    "employee_no": "工号",
    "name": "姓名",
    "department": "部门",
    "position": "职位",
    "phone": "手机号",
    "hire_date": "入职日期",
    "status": "状态",
    "page": "页码",
    "page_size": "每页条数",
}


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(
    _: Request, exc: RequestValidationError
) -> JSONResponse:
    """Return friendly, field-aware Chinese messages for invalid input."""
    normalized: list[dict[str, str]] = []
    for error in exc.errors():
        loc = [part for part in error.get("loc", []) if part not in ("body", "query")]
        field = str(loc[-1]) if loc else ""
        label = _FIELD_LABELS.get(field, field or "提交内容")
        error_type = str(error.get("type", ""))
        raw_message = str(error.get("msg", ""))

        if raw_message.startswith("Value error, "):
            message = raw_message[len("Value error, ") :]
        elif error_type == "missing":
            message = f"{label}不能为空"
        elif field == "hire_date" and (
            "date" in error_type or "valid date" in raw_message.lower()
        ):
            message = "入职日期格式不正确，请使用 YYYY-MM-DD"
        elif error_type in {"literal_error", "enum"}:
            message = f"{label}取值不合法"
        elif error_type in {"int_parsing", "int_type"}:
            message = f"{label}必须是整数"
        elif error_type in {"string_too_long", "too_long"}:
            message = f"{label}长度超出限制"
        elif error_type in {"string_too_short", "too_short"}:
            message = f"{label}不能为空"
        else:
            message = f"{label}格式不正确"

        normalized.append({"field": label, "message": message})

    first = normalized[0]["message"] if normalized else "提交内容格式不正确"
    return JSONResponse(
        status_code=422, content={"detail": first, "errors": normalized}
    )


@app.middleware("http")
async def security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "same-origin")
    if request.url.path.startswith("/api/"):
        response.headers.setdefault("Cache-Control", "no-store")
    return response


def _has_valid_session(request: Request) -> bool:
    token = request.cookies.get(COOKIE_NAME, "")
    try:
        decode_access_token(token)
    except TokenError:
        return False
    return True


def _serve_page(filename: str) -> FileResponse:
    path: Path = FRONTEND_DIR / filename
    return FileResponse(path, headers={"Cache-Control": "no-cache"})


def _login_redirect(request: Request) -> RedirectResponse:
    target = request.url.path
    return RedirectResponse(
        url=f"/login?next={quote(target, safe='')}", status_code=303
    )


@app.get("/", include_in_schema=False)
def root(request: Request):
    if _has_valid_session(request):
        return RedirectResponse("/employees", status_code=303)
    return RedirectResponse("/login", status_code=303)


@app.get("/login", include_in_schema=False)
def login_page(request: Request):
    if _has_valid_session(request):
        return RedirectResponse("/employees", status_code=303)
    return _serve_page("login.html")


@app.get("/employees", include_in_schema=False)
def employees_page(request: Request):
    if not _has_valid_session(request):
        return _login_redirect(request)
    return _serve_page("employees.html")


@app.get("/statistics", include_in_schema=False)
def statistics_page(request: Request):
    if not _has_valid_session(request):
        return _login_redirect(request)
    return _serve_page("statistics.html")


@app.get("/logout", include_in_schema=False)
def logout_page() -> RedirectResponse:
    response = RedirectResponse("/login?logged_out=1", status_code=303)
    response.delete_cookie(COOKIE_NAME, path="/", samesite=COOKIE_SAMESITE)
    return response


@app.get("/favicon.svg", include_in_schema=False)
def favicon() -> FileResponse:
    return FileResponse(
        FRONTEND_DIR / "favicon.svg",
        media_type="image/svg+xml",
        headers={"Cache-Control": "public, max-age=86400"},
    )


@app.get("/api/health", tags=["系统"], summary="健康检查")
def health() -> dict[str, str]:
    return {"status": "ok", "name": APP_NAME, "version": APP_VERSION}


app.mount("/css", StaticFiles(directory=FRONTEND_DIR / "css"), name="css")
app.mount("/js", StaticFiles(directory=FRONTEND_DIR / "js"), name="js")
