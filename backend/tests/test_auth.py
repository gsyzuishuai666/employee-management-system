"""Authentication and page-guard behaviour."""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.security import TokenError, decode_access_token

from .conftest import ADMIN


def test_login_rejects_wrong_password(client: TestClient) -> None:
    response = client.post(
        "/api/auth/login", json={"username": "admin", "password": "wrong-password"}
    )
    assert response.status_code == 401
    assert response.json()["detail"] == "账号或密码错误"


def test_login_returns_jwt_and_sets_httponly_cookie(client: TestClient) -> None:
    response = client.post("/api/auth/login", json=ADMIN)
    assert response.status_code == 200

    body = response.json()
    assert body["token_type"] == "bearer"
    assert body["expires_in"] > 0
    assert body["user"]["username"] == "admin"
    assert body["access_token"].count(".") == 2

    cookie_header = response.headers["set-cookie"].lower()
    assert "ems_token=" in cookie_header
    assert "httponly" in cookie_header
    assert "samesite=lax" in cookie_header

    me = client.get(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {body['access_token']}"},
    )
    assert me.status_code == 200
    assert me.json()["username"] == "admin"


def test_protected_api_requires_login(client: TestClient) -> None:
    anonymous = TestClient(client.app)
    assert anonymous.get("/api/employees").status_code == 401
    assert anonymous.get("/api/stats/departments").status_code == 401


def test_protected_pages_redirect_anonymous_visitors(client: TestClient) -> None:
    anonymous = TestClient(client.app)
    for path in ("/employees", "/statistics"):
        response = anonymous.get(path, follow_redirects=False)
        assert response.status_code == 303
        assert response.headers["location"].startswith("/login?next=")


def test_pages_open_with_session_cookie(auth_client: TestClient) -> None:
    for path in ("/employees", "/statistics"):
        response = auth_client.get(path)
        assert response.status_code == 200
        assert "text/html" in response.headers["content-type"]


def test_logout_clears_session(client: TestClient) -> None:
    logout_client = TestClient(client.app)
    assert logout_client.post("/api/auth/login", json=ADMIN).status_code == 200
    assert logout_client.get("/api/auth/me").status_code == 200

    response = logout_client.post("/api/auth/logout")
    assert response.status_code == 204
    assert "ems_token=" in response.headers.get("set-cookie", "")
    assert logout_client.get("/api/auth/me").status_code == 401
    assert (
        logout_client.get("/employees", follow_redirects=False).status_code == 303
    )


def test_logout_page_redirects_and_deletes_cookie(client: TestClient) -> None:
    page_client = TestClient(client.app)
    assert page_client.post("/api/auth/login", json=ADMIN).status_code == 200

    response = page_client.get("/logout", follow_redirects=False)
    assert response.status_code == 303
    assert response.headers["location"] == "/login?logged_out=1"
    assert "Max-Age=0" in response.headers.get("set-cookie", "")


def test_tampered_token_is_rejected(auth_client: TestClient) -> None:
    response = auth_client.get(
        "/api/employees", headers={"Authorization": "Bearer not-a-real-token"}
    )
    assert response.status_code == 401


def test_non_ascii_token_is_rejected() -> None:
    """A malformed token must raise TokenError, not a UnicodeEncodeError."""
    with pytest.raises(TokenError):
        decode_access_token("é.x.y")
