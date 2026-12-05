"""Employee list, search, filter, pagination, CRUD and validation."""

from __future__ import annotations

from fastapi.testclient import TestClient


def test_default_pagination_has_ten_rows(auth_client: TestClient) -> None:
    response = auth_client.get("/api/employees")
    assert response.status_code == 200

    body = response.json()
    assert body["total"] == 28
    assert body["page"] == 1
    assert body["page_size"] == 10
    assert body["total_pages"] == 3
    assert len(body["items"]) == 10


def test_last_page_contains_remaining_rows(auth_client: TestClient) -> None:
    response = auth_client.get("/api/employees", params={"page": 3, "page_size": 10})
    body = response.json()
    assert response.status_code == 200
    assert len(body["items"]) == 8

    # Stable ordering: newest hire dates first, then newest ids.
    dates = [item["hire_date"] for item in body["items"]]
    assert dates == sorted(dates, reverse=True)


def test_search_by_name(auth_client: TestClient) -> None:
    response = auth_client.get("/api/employees", params={"search": "林"})
    body = response.json()
    assert response.status_code == 200
    assert body["total"] >= 1
    assert all("林" in item["name"] for item in body["items"])


def test_filter_by_department(auth_client: TestClient) -> None:
    response = auth_client.get("/api/employees", params={"department": "技术部"})
    body = response.json()
    assert response.status_code == 200
    assert body["total"] == 6
    assert all(item["department"] == "技术部" for item in body["items"])


def test_search_and_department_combine(auth_client: TestClient) -> None:
    response = auth_client.get(
        "/api/employees", params={"department": "技术部", "search": "不存在的人"}
    )
    body = response.json()
    assert response.status_code == 200
    assert body["total"] == 0
    assert body["items"] == []
    assert body["total_pages"] == 0


def test_invalid_page_parameters_rejected(auth_client: TestClient) -> None:
    assert auth_client.get("/api/employees", params={"page": 0}).status_code == 422
    assert (
        auth_client.get("/api/employees", params={"page_size": 101}).status_code == 422
    )


def test_create_requires_valid_phone_date_and_name(
    auth_client: TestClient, sample_employee: dict[str, object]
) -> None:
    for field, value in (
        ("phone", "123"),
        ("phone", "23812345678"),
        ("hire_date", "2026-13-40"),
        ("hire_date", "2099-01-01"),
        ("name", "   "),
        ("employee_no", ""),
    ):
        payload = {**sample_employee, field: value}
        response = auth_client.post("/api/employees", json=payload)
        assert response.status_code == 422, (field, response.text)
        assert response.json()["errors"]


def test_full_crud_cycle(
    auth_client: TestClient, sample_employee: dict[str, object]
) -> None:
    created = auth_client.post("/api/employees", json=sample_employee)
    assert created.status_code == 201, created.text
    employee = created.json()
    employee_id = employee["id"]
    assert employee["name"] == sample_employee["name"]
    assert employee["employee_no"] == sample_employee["employee_no"]

    try:
        fetched = auth_client.get(f"/api/employees/{employee_id}")
        assert fetched.status_code == 200
        assert fetched.json()["phone"] == sample_employee["phone"]

        duplicate = auth_client.post("/api/employees", json=sample_employee)
        assert duplicate.status_code == 409
        assert "工号已存在" in duplicate.json()["detail"]

        updates = {
            **sample_employee,
            "position": "高级测试工程师",
            "status": "离职",
            "phone": "13987654321",
        }
        updated = auth_client.put(f"/api/employees/{employee_id}", json=updates)
        assert updated.status_code == 200
        assert updated.json()["position"] == "高级测试工程师"
        assert updated.json()["status"] == "离职"
        assert updated.json()["phone"] == "13987654321"

        missing = auth_client.put("/api/employees/999999", json=updates)
        assert missing.status_code == 404
    finally:
        deleted = auth_client.delete(f"/api/employees/{employee_id}")
        assert deleted.status_code == 204

    assert auth_client.get(f"/api/employees/{employee_id}").status_code == 404
    assert auth_client.get("/api/employees").json()["total"] == 28


def test_delete_missing_employee_returns_404(auth_client: TestClient) -> None:
    response = auth_client.delete("/api/employees/999999")
    assert response.status_code == 404
    assert "不存在" in response.json()["detail"]


def test_duplicate_employee_no_is_case_insensitive(
    auth_client: TestClient, sample_employee: dict[str, object]
) -> None:
    payload = {**sample_employee, "employee_no": "emp-001"}
    response = auth_client.post("/api/employees", json=payload)
    assert response.status_code == 409


def test_departments_endpoint(auth_client: TestClient) -> None:
    response = auth_client.get("/api/employees/departments")
    assert response.status_code == 200
    departments = response.json()
    assert len(departments) == 6
    assert "技术部" in departments
