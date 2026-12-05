"""Department statistics correctness."""

from __future__ import annotations

from fastapi.testclient import TestClient


def test_department_stats_are_consistent(auth_client: TestClient) -> None:
    response = auth_client.get("/api/stats/departments")
    assert response.status_code == 200

    body = response.json()
    summary = body["summary"]
    departments = body["departments"]

    assert summary["total_employees"] == 28
    assert summary["active_employees"] == 24
    assert summary["resigned_employees"] == 4
    assert summary["department_count"] == 6
    assert summary["avg_tenure_months"] > 0

    assert len(departments) == 6
    assert sum(item["headcount"] for item in departments) == summary["total_employees"]
    assert (
        sum(item["active_count"] for item in departments)
        == summary["active_employees"]
    )
    assert (
        sum(item["resigned_count"] for item in departments)
        == summary["resigned_employees"]
    )

    tech = next(item for item in departments if item["department"] == "技术部")
    assert tech["headcount"] == 6
    assert tech["avg_tenure_months"] is not None

    counts = [item["headcount"] for item in departments]
    assert counts == sorted(counts, reverse=True)
    assert body["generated_at"]
