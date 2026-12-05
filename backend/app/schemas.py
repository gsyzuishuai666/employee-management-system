"""Pydantic request and response models."""

from __future__ import annotations

import re
from datetime import date
from typing import Literal

from pydantic import BaseModel, Field, field_validator

EmployeeStatus = Literal["在职", "离职"]
_PHONE_RE = re.compile(r"^1[3-9]\d{9}$")
_EMPLOYEE_NO_RE = re.compile(r"^[A-Za-z0-9_-]{1,20}$")


class LoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=50)
    password: str = Field(min_length=1, max_length=128)


class UserOut(BaseModel):
    id: int
    username: str


class LoginResponse(BaseModel):
    access_token: str
    token_type: Literal["bearer"] = "bearer"
    expires_in: int
    user: UserOut


class EmployeePayload(BaseModel):
    employee_no: str
    name: str
    department: str
    position: str
    phone: str
    hire_date: date
    status: EmployeeStatus = "在职"

    @field_validator("employee_no", mode="before")
    @classmethod
    def validate_employee_no(cls, value: object) -> str:
        text = str(value).strip() if value is not None else ""
        if not text:
            raise ValueError("工号不能为空")
        if not _EMPLOYEE_NO_RE.fullmatch(text):
            raise ValueError("工号只能包含字母、数字、下划线或短横线，且不超过 20 位")
        return text

    @field_validator("name", "department", "position", mode="before")
    @classmethod
    def validate_required_text(cls, value: object, info) -> str:
        labels = {"name": "姓名", "department": "部门", "position": "职位"}
        text = str(value).strip() if value is not None else ""
        if not text:
            raise ValueError(f"{labels[info.field_name]}不能为空")
        if len(text) > 30:
            raise ValueError(f"{labels[info.field_name]}不能超过 30 个字符")
        return text

    @field_validator("phone", mode="before")
    @classmethod
    def validate_phone(cls, value: object) -> str:
        text = str(value).strip() if value is not None else ""
        if not text:
            raise ValueError("手机号不能为空")
        if not _PHONE_RE.fullmatch(text):
            raise ValueError("请输入 11 位有效手机号")
        return text

    @field_validator("hire_date")
    @classmethod
    def validate_hire_date(cls, value: date) -> date:
        if value < date(1950, 1, 1):
            raise ValueError("入职日期不合法")
        if value > date.today():
            raise ValueError("入职日期不能晚于今天")
        return value


class EmployeeCreate(EmployeePayload):
    pass


class EmployeeUpdate(EmployeePayload):
    pass


class EmployeeOut(EmployeePayload):
    id: int
    created_at: str
    updated_at: str


class EmployeePage(BaseModel):
    items: list[EmployeeOut]
    total: int
    page: int
    page_size: int
    total_pages: int


class DepartmentOption(BaseModel):
    name: str


class DepartmentStat(BaseModel):
    department: str
    headcount: int
    active_count: int
    resigned_count: int
    avg_tenure_months: float | None


class StatsSummary(BaseModel):
    total_employees: int
    active_employees: int
    resigned_employees: int
    department_count: int
    avg_tenure_months: float | None


class DepartmentStatsResponse(BaseModel):
    summary: StatsSummary
    departments: list[DepartmentStat]
    generated_at: str
