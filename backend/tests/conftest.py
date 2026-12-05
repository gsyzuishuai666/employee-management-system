"""Shared pytest fixtures.

The data directory and signing secret are overridden *before* importing the
application so tests never touch the developer's real database.
"""

from __future__ import annotations

import os
import secrets
import shutil
import tempfile
from collections.abc import Generator
from pathlib import Path

import pytest

TEST_DATA_DIR = Path(tempfile.mkdtemp(prefix="ems-tests-"))
os.environ["EMS_DATA_DIR"] = str(TEST_DATA_DIR)
os.environ["EMS_SECRET_KEY"] = secrets.token_urlsafe(48)

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

ADMIN = {"username": "admin", "password": "admin123"}


@pytest.fixture(scope="session")
def client() -> Generator[TestClient, None, None]:
    with TestClient(app) as test_client:
        yield test_client
    shutil.rmtree(TEST_DATA_DIR, ignore_errors=True)


@pytest.fixture(scope="session")
def auth_client(client: TestClient) -> TestClient:
    """A client that has completed a real login (JWT in cookie + storage)."""
    response = client.post("/api/auth/login", json=ADMIN)
    assert response.status_code == 200, response.text
    return client


@pytest.fixture()
def sample_employee() -> dict[str, object]:
    return {
        "employee_no": "TST-001",
        "name": "接口测试员",
        "department": "技术部",
        "position": "测试工程师",
        "phone": "13812345678",
        "hire_date": "2022-06-01",
        "status": "在职",
    }
