"""Employee CRUD, search, filtering and pagination endpoints."""

from __future__ import annotations

import math
import sqlite3

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status

from ..database import get_db
from ..dependencies import get_current_user
from ..schemas import (
    EmployeeCreate,
    EmployeeOut,
    EmployeePage,
    EmployeeUpdate,
)

router = APIRouter(
    prefix="/employees",
    tags=["员工管理"],
    dependencies=[Depends(get_current_user)],
)


def _fetch_employee(conn: sqlite3.Connection, employee_id: int) -> sqlite3.Row | None:
    return conn.execute(
        "SELECT * FROM employees WHERE id = ?", (employee_id,)
    ).fetchone()


def _duplicate_employee_no() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_409_CONFLICT,
        detail="该工号已存在，请使用其他工号",
    )


@router.get("", response_model=EmployeePage, summary="分页查询员工")
def list_employees(
    search: str | None = Query(default=None, max_length=50, description="按姓名搜索"),
    department: str | None = Query(default=None, max_length=30, description="按部门筛选"),
    page: int = Query(default=1, ge=1, description="页码，从 1 开始"),
    page_size: int = Query(default=10, ge=1, le=100, description="每页条数"),
    conn: sqlite3.Connection = Depends(get_db),
) -> EmployeePage:
    clauses: list[str] = []
    params: list[object] = []

    keyword = (search or "").strip()
    if keyword:
        clauses.append("name LIKE ?")
        params.append(f"%{keyword}%")

    selected_department = (department or "").strip()
    if selected_department:
        clauses.append("department = ?")
        params.append(selected_department)

    where_sql = f" WHERE {' AND '.join(clauses)}" if clauses else ""
    total = conn.execute(
        f"SELECT COUNT(*) FROM employees{where_sql}", params
    ).fetchone()[0]

    rows = conn.execute(
        f"""
        SELECT * FROM employees{where_sql}
        ORDER BY hire_date DESC, id DESC
        LIMIT ? OFFSET ?
        """,
        [*params, page_size, (page - 1) * page_size],
    ).fetchall()

    return EmployeePage(
        items=[EmployeeOut(**dict(row)) for row in rows],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=math.ceil(total / page_size) if total else 0,
    )


@router.get("/departments", response_model=list[str], summary="获取部门列表")
def list_departments(conn: sqlite3.Connection = Depends(get_db)) -> list[str]:
    rows = conn.execute(
        """
        SELECT department, COUNT(*) AS headcount
        FROM employees
        GROUP BY department
        ORDER BY headcount DESC, department ASC
        """
    ).fetchall()
    return [row["department"] for row in rows]


@router.get("/{employee_id}", response_model=EmployeeOut, summary="获取单个员工")
def get_employee(
    employee_id: int, conn: sqlite3.Connection = Depends(get_db)
) -> EmployeeOut:
    row = _fetch_employee(conn, employee_id)
    if not row:
        raise HTTPException(status_code=404, detail="员工不存在或已被删除")
    return EmployeeOut(**dict(row))


@router.post(
    "",
    response_model=EmployeeOut,
    status_code=status.HTTP_201_CREATED,
    summary="新增员工",
)
def create_employee(
    payload: EmployeeCreate, conn: sqlite3.Connection = Depends(get_db)
) -> EmployeeOut:
    data = payload.model_dump()
    data["hire_date"] = payload.hire_date.isoformat()
    try:
        with conn:
            cursor = conn.execute(
                """
                INSERT INTO employees
                    (employee_no, name, department, position, phone, hire_date, status)
                VALUES
                    (:employee_no, :name, :department, :position, :phone, :hire_date, :status)
                """,
                data,
            )
    except sqlite3.IntegrityError as exc:
        if "employee_no" in str(exc).lower() or "unique" in str(exc).lower():
            raise _duplicate_employee_no() from exc
        raise HTTPException(status_code=400, detail="员工信息不符合要求") from exc

    row = _fetch_employee(conn, int(cursor.lastrowid))
    return EmployeeOut(**dict(row))


@router.put("/{employee_id}", response_model=EmployeeOut, summary="更新员工")
def update_employee(
    employee_id: int,
    payload: EmployeeUpdate,
    conn: sqlite3.Connection = Depends(get_db),
) -> EmployeeOut:
    if not _fetch_employee(conn, employee_id):
        raise HTTPException(status_code=404, detail="员工不存在或已被删除")

    data = payload.model_dump()
    data["hire_date"] = payload.hire_date.isoformat()
    try:
        with conn:
            conn.execute(
                """
                UPDATE employees
                SET employee_no = :employee_no,
                    name = :name,
                    department = :department,
                    position = :position,
                    phone = :phone,
                    hire_date = :hire_date,
                    status = :status,
                    updated_at = datetime('now', 'localtime')
                WHERE id = :employee_id
                """,
                {**data, "employee_id": employee_id},
            )
    except sqlite3.IntegrityError as exc:
        if "employee_no" in str(exc).lower() or "unique" in str(exc).lower():
            raise _duplicate_employee_no() from exc
        raise HTTPException(status_code=400, detail="员工信息不符合要求") from exc

    row = _fetch_employee(conn, employee_id)
    return EmployeeOut(**dict(row))


@router.delete(
    "/{employee_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="删除员工",
)
def delete_employee(
    employee_id: int, conn: sqlite3.Connection = Depends(get_db)
) -> Response:
    with conn:
        cursor = conn.execute("DELETE FROM employees WHERE id = ?", (employee_id,))
    if cursor.rowcount == 0:
        raise HTTPException(status_code=404, detail="员工不存在或已被删除")
    return Response(status_code=status.HTTP_204_NO_CONTENT)
