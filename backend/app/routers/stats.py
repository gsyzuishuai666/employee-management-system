"""Department headcount and tenure statistics."""

from __future__ import annotations

import sqlite3
from datetime import date, datetime

from fastapi import APIRouter, Depends

from ..database import get_db
from ..dependencies import get_current_user
from ..schemas import (
    DepartmentStat,
    DepartmentStatsResponse,
    StatsSummary,
)

router = APIRouter(
    prefix="/stats",
    tags=["部门统计"],
    dependencies=[Depends(get_current_user)],
)

# Average Gregorian month length, used to keep tenure values comparable.
_DAYS_PER_MONTH = 30.4375


def _round_months(value: float | None) -> float | None:
    return round(value, 1) if value is not None else None


@router.get(
    "/departments",
    response_model=DepartmentStatsResponse,
    summary="部门人数与平均在职时长",
)
def department_stats(conn: sqlite3.Connection = Depends(get_db)) -> DepartmentStatsResponse:
    today = date.today().isoformat()
    rows = conn.execute(
        """
        SELECT
            department,
            COUNT(*) AS headcount,
            SUM(CASE WHEN status = '在职' THEN 1 ELSE 0 END) AS active_count,
            SUM(CASE WHEN status = '离职' THEN 1 ELSE 0 END) AS resigned_count,
            AVG(
                CASE WHEN status = '在职'
                     THEN MAX(0, (julianday(?) - julianday(hire_date)) / ?)
                END
            ) AS avg_tenure_months
        FROM employees
        GROUP BY department
        ORDER BY headcount DESC, department ASC
        """,
        (today, _DAYS_PER_MONTH),
    ).fetchall()

    departments = [
        DepartmentStat(
            department=row["department"],
            headcount=row["headcount"],
            active_count=row["active_count"],
            resigned_count=row["resigned_count"],
            avg_tenure_months=_round_months(row["avg_tenure_months"]),
        )
        for row in rows
    ]

    summary_row = conn.execute(
        """
        SELECT
            COUNT(*) AS total_employees,
            SUM(CASE WHEN status = '在职' THEN 1 ELSE 0 END) AS active_employees,
            SUM(CASE WHEN status = '离职' THEN 1 ELSE 0 END) AS resigned_employees,
            AVG(
                CASE WHEN status = '在职'
                     THEN MAX(0, (julianday(?) - julianday(hire_date)) / ?)
                END
            ) AS avg_tenure_months
        FROM employees
        """,
        (today, _DAYS_PER_MONTH),
    ).fetchone()

    total_employees = summary_row["total_employees"] or 0
    summary = StatsSummary(
        total_employees=total_employees,
        active_employees=summary_row["active_employees"] or 0,
        resigned_employees=summary_row["resigned_employees"] or 0,
        department_count=len(departments),
        avg_tenure_months=_round_months(summary_row["avg_tenure_months"]),
    )

    return DepartmentStatsResponse(
        summary=summary,
        departments=departments,
        generated_at=datetime.now().astimezone().isoformat(timespec="seconds"),
    )
