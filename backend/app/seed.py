"""First-run seed data: one administrator and a realistic demo team."""

from __future__ import annotations

import sqlite3

from .config import ADMIN_PASSWORD, ADMIN_USERNAME
from .security import hash_password

DEMO_EMPLOYEES: list[dict[str, str]] = [
    # 技术部
    {"employee_no": "EMP-001", "name": "陈思远", "department": "技术部", "position": "研发经理", "phone": "13800001001", "hire_date": "2019-03-18", "status": "在职"},
    {"employee_no": "EMP-002", "name": "林晓妍", "department": "技术部", "position": "前端工程师", "phone": "13800001002", "hire_date": "2021-07-12", "status": "在职"},
    {"employee_no": "EMP-003", "name": "周子涵", "department": "技术部", "position": "后端工程师", "phone": "13800001003", "hire_date": "2022-09-05", "status": "在职"},
    {"employee_no": "EMP-004", "name": "王浩然", "department": "技术部", "position": "测试工程师", "phone": "13800001004", "hire_date": "2023-04-17", "status": "在职"},
    {"employee_no": "EMP-005", "name": "赵一鸣", "department": "技术部", "position": "运维工程师", "phone": "13800001005", "hire_date": "2020-11-02", "status": "离职"},
    {"employee_no": "EMP-006", "name": "蒋思瑶", "department": "技术部", "position": "前端工程师", "phone": "13800001006", "hire_date": "2025-08-25", "status": "在职"},
    # 产品部
    {"employee_no": "EMP-007", "name": "李婉清", "department": "产品部", "position": "产品总监", "phone": "13900002001", "hire_date": "2018-06-25", "status": "在职"},
    {"employee_no": "EMP-008", "name": "孙博文", "department": "产品部", "position": "高级产品经理", "phone": "13900002002", "hire_date": "2020-08-03", "status": "在职"},
    {"employee_no": "EMP-009", "name": "吴雨桐", "department": "产品部", "position": "产品经理", "phone": "13900002003", "hire_date": "2024-02-19", "status": "在职"},
    {"employee_no": "EMP-010", "name": "郑欣冉", "department": "产品部", "position": "用户研究员", "phone": "13900002004", "hire_date": "2025-01-13", "status": "在职"},
    {"employee_no": "EMP-011", "name": "何嘉树", "department": "产品部", "position": "产品助理", "phone": "13900002005", "hire_date": "2022-07-18", "status": "离职"},
    # 市场部
    {"employee_no": "EMP-012", "name": "郑凯文", "department": "市场部", "position": "市场经理", "phone": "13700003001", "hire_date": "2019-10-14", "status": "在职"},
    {"employee_no": "EMP-013", "name": "冯若雪", "department": "市场部", "position": "品牌专员", "phone": "13700003002", "hire_date": "2022-05-09", "status": "在职"},
    {"employee_no": "EMP-014", "name": "何俊杰", "department": "市场部", "position": "渠道专员", "phone": "13700003003", "hire_date": "2023-12-11", "status": "在职"},
    {"employee_no": "EMP-015", "name": "唐可欣", "department": "市场部", "position": "内容运营", "phone": "13700003004", "hire_date": "2024-08-05", "status": "在职"},
    {"employee_no": "EMP-016", "name": "卢子墨", "department": "市场部", "position": "活动策划", "phone": "13700003005", "hire_date": "2026-03-02", "status": "在职"},
    # 人事部
    {"employee_no": "EMP-017", "name": "黄诗涵", "department": "人事部", "position": "人事经理", "phone": "13600004001", "hire_date": "2018-01-08", "status": "在职"},
    {"employee_no": "EMP-018", "name": "徐佳宁", "department": "人事部", "position": "招聘专员", "phone": "13600004002", "hire_date": "2024-06-03", "status": "在职"},
    {"employee_no": "EMP-019", "name": "程雅雯", "department": "人事部", "position": "薪酬专员", "phone": "13600004003", "hire_date": "2022-11-14", "status": "在职"},
    {"employee_no": "EMP-020", "name": "沈嘉禾", "department": "人事部", "position": "人事助理", "phone": "13600004004", "hire_date": "2026-07-06", "status": "在职"},
    # 财务部
    {"employee_no": "EMP-021", "name": "马天宇", "department": "财务部", "position": "财务总监", "phone": "13500005001", "hire_date": "2017-09-21", "status": "在职"},
    {"employee_no": "EMP-022", "name": "朱静怡", "department": "财务部", "position": "会计", "phone": "13500005002", "hire_date": "2021-03-15", "status": "在职"},
    {"employee_no": "EMP-023", "name": "胡明轩", "department": "财务部", "position": "出纳", "phone": "13500005003", "hire_date": "2023-08-28", "status": "在职"},
    {"employee_no": "EMP-024", "name": "宋知远", "department": "财务部", "position": "财务分析师", "phone": "13500005004", "hire_date": "2024-05-27", "status": "离职"},
    # 行政部
    {"employee_no": "EMP-025", "name": "郭子琪", "department": "行政部", "position": "行政主管", "phone": "13400006001", "hire_date": "2019-05-06", "status": "在职"},
    {"employee_no": "EMP-026", "name": "罗晨曦", "department": "行政部", "position": "行政专员", "phone": "13400006002", "hire_date": "2024-10-21", "status": "在职"},
    {"employee_no": "EMP-027", "name": "谢雨辰", "department": "行政部", "position": "前台", "phone": "13400006003", "hire_date": "2025-11-17", "status": "在职"},
    {"employee_no": "EMP-028", "name": "邓文静", "department": "行政部", "position": "后勤专员", "phone": "13400006004", "hire_date": "2021-12-06", "status": "离职"},
]


def ensure_admin(conn: sqlite3.Connection) -> None:
    exists = conn.execute(
        "SELECT 1 FROM users WHERE username = ?", (ADMIN_USERNAME,)
    ).fetchone()
    if exists:
        return
    salt_hex, password_hash = hash_password(ADMIN_PASSWORD)
    conn.execute(
        "INSERT INTO users (username, salt, password_hash) VALUES (?, ?, ?)",
        (ADMIN_USERNAME, salt_hex, password_hash),
    )


def seed_demo_employees(conn: sqlite3.Connection) -> None:
    """Seed demo rows only once, even if the user later deletes every employee."""
    seeded = conn.execute(
        "SELECT 1 FROM app_meta WHERE key = 'demo_seeded'"
    ).fetchone()
    if seeded:
        return

    total = conn.execute("SELECT COUNT(*) FROM employees").fetchone()[0]
    if not total:
        conn.executemany(
            """
            INSERT INTO employees
                (employee_no, name, department, position, phone, hire_date, status)
            VALUES
                (:employee_no, :name, :department, :position, :phone, :hire_date, :status)
            """,
            DEMO_EMPLOYEES,
        )

    conn.execute(
        "INSERT OR REPLACE INTO app_meta (key, value) VALUES ('demo_seeded', '1')"
    )
