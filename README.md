# 员工管理系统

一套面向小型公司的内部员工管理系统，用于行政与管理者登记员工档案、维护在职状态并查看部门人员统计。

项目按「可直接交付使用」的标准实现：前后端分离、登录鉴权、完整的员工增删改查、表单校验、搜索 / 筛选 / 分页、部门统计图表、响应式界面、一键启动脚本与自动化测试。

- 前端：原生 HTML + CSS + JavaScript（无 Vue / React / 任何前端框架与构建工具）
- 后端：FastAPI + Pydantic
- 数据库：SQLite（标准库 `sqlite3`，零额外服务）
- 认证：HS256 JWT + HttpOnly Cookie 双通道

---

## 快速启动

环境要求：Python **3.10+**（开发与验收环境为 Python 3.14）。首次启动会自动创建虚拟环境并安装依赖；运行时依赖（含传递依赖）已在 `backend/requirements.txt` 中全部锁定版本。

### 方式一：一键启动（推荐）

Windows：双击 `run.bat`，或在项目根目录执行：

```bat
run.bat
```

macOS / Linux / Windows Git Bash：

```bash
chmod +x run.sh
./run.sh
```

启动后访问 <http://127.0.0.1:8000>。

### 方式二：手动启动

```bash
# 在项目根目录执行
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r backend/requirements.txt

cd backend
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```

> 监听 `0.0.0.0` 便于同一局域网内的同事访问（如 `http://192.168.x.x:8000`）。仅本机使用可改为 `--host 127.0.0.1`。

### 默认账号

| 账号 | 密码 | 角色 |
| --- | --- | --- |
| `admin` | `admin123` | 系统管理员 |

登录页提供「一键填入」演示账号按钮。首次登录后会同时拿到 JWT 与 HttpOnly Cookie；未登录访问 `/employees`、`/statistics` 会被重定向到登录页。

### 常用地址

| 地址 | 说明 |
| --- | --- |
| `/login` | 登录页 |
| `/employees` | 员工档案（需登录） |
| `/statistics` | 部门统计（需登录） |
| `/api/docs` | Swagger 接口文档 |
| `/api/health` | 健康检查 |

### 更换端口

两个启动脚本均支持环境变量：

```bash
PORT=8080 ./run.sh
```

```bat
set PORT=8080 && run.bat
```

---

## 功能清单

### 1. 登录与鉴权

- 账号密码登录，错误提示明确；登录按钮有 loading 反馈。
- 登录成功签发 12 小时有效的 HS256 JWT，并写入 `HttpOnly`、`SameSite=Lax` 的 Cookie。
- 前端同时把 token 存入 `localStorage`，API 请求以 `Authorization: Bearer` 携带；Cookie 用于服务端页面级守卫。
- 未登录直接访问后台页面统一 303 跳转至 `/login?next=...`，登录后回到目标页。
- Token 过期或失效时自动清理本地登录态并提示重新登录。
- 退出登录清空 `localStorage`、调用退出接口并删除 Cookie。

### 2. 员工列表

- 字段：工号、姓名、部门、职位、手机号、入职日期、状态（在职 / 离职）。
- 姓名模糊搜索（300ms 防抖）。
- 部门精确筛选，可与搜索组合使用。
- 服务端分页，每页 10 条，上一页 / 页码 / 下一页完整交互，删除后自动校正页码。
- 每行提供「编辑」「删除」；删除使用二次确认弹窗。
- 空结果、加载骨架、请求失败重试等状态齐全。

### 3. 新增 / 编辑员工

- 弹窗表单，支持键盘操作（Tab 焦点、Esc 关闭、焦点回归）。
- 前后端双重校验：
  - 工号：非空，仅字母 / 数字 / 下划线 / 短横线，最长 20 位，唯一（不区分大小写）。
  - 姓名 / 部门 / 职位：去除首尾空格后非空，最长 30 字符。
  - 手机号：11 位中国大陆手机号（`1[3-9]` 开头）。
  - 入职日期：合法日期，不早于 1950-01-01，不晚于今天。
  - 状态：仅允许「在职 / 离职」。
- 工号重复返回 409，并在对应字段下方提示。

### 4. 部门统计

- 四个概览指标：员工总数、在职人数、部门数量、平均在职时长。
- 纯 CSS / HTML 横向柱状图展示各部门在册人数，带无障碍标签与悬浮明细。
- 明细表展示部门总人数、在职 / 离职拆分、平均在职时长。
- 平均在职时长按**在职员工**的入职日期计算至今日；页面中已明确注明口径。
- 支持手动刷新，并显示数据生成时间。

### 5. 界面与可用性

- 无外部字体 / 图标 / CDN 依赖，离线可用。
- 桌面端侧边栏 + 移动端抽屉导航，适配 1440px 至 390px 宽度。
- 所有渲染到表格 / 图表中的用户数据均经过 HTML 转义，避免 XSS。
- Toast、按钮 loading、错误提示、危险操作确认等反馈完整。
- 尊重 `prefers-reduced-motion`，提供跳转主内容链接与可见焦点样式。

---

## 项目结构

```text
employee-management-system/
├── backend/
│   ├── app/
│   │   ├── main.py          # FastAPI 入口、页面守卫、静态资源挂载
│   │   ├── config.py        # 数据目录、账号、JWT / Cookie 配置
│   │   ├── security.py      # PBKDF2 密码哈希、JWT 签发与校验
│   │   ├── database.py      # SQLite 连接、建表、初始化
│   │   ├── seed.py          # 管理员与 28 条演示员工数据
│   │   ├── schemas.py       # Pydantic 模型与字段校验
│   │   ├── dependencies.py  # 登录依赖（Bearer / Cookie）
│   │   └── routers/
│   │       ├── auth.py      # 登录、当前用户、退出
│   │       ├── employees.py # 员工 CRUD / 搜索 / 筛选 / 分页
│   │       └── stats.py     # 部门统计
│   ├── tests/               # pytest 接口与鉴权测试
│   ├── pytest.ini
│   ├── requirements.txt
│   └── requirements-dev.txt
├── frontend/
│   ├── login.html
│   ├── employees.html
│   ├── statistics.html
│   ├── favicon.svg
│   ├── css/style.css
│   └── js/
│       ├── api.js           # fetch 封装与登录态处理
│       ├── common.js        # 通用工具、导航、Toast、焦点管理
│       ├── login.js
│       ├── employees.js
│       └── statistics.js
├── run.sh
├── run.bat
├── .gitignore
└── README.md
```

前端页面由 FastAPI 同源托管，开发时仍保持清晰的前后端职责：`frontend/` 只负责 UI 与请求，`backend/` 只暴露 `/api/*` JSON 接口。若需独立部署前端，可将 `frontend/` 放入任意静态服务器，并修改 `js/api.js` 中的 `API_ROOT`（当前为同源 `/api`）。跨域部署时还需后端补充 CORS 配置。

---

## API 列表

所有员工与统计接口均需登录。支持两种凭证：`Authorization: Bearer <token>` 或登录接口下发的 `ems_token` Cookie。

### 认证

| 方法 | 路径 | 说明 | 鉴权 |
| --- | --- | --- | --- |
| POST | `/api/auth/login` | 登录，返回 JWT 并设置 Cookie | 否 |
| GET | `/api/auth/me` | 获取当前登录用户 | 是 |
| POST | `/api/auth/logout` | 退出登录，删除 Cookie（204） | 否 |

登录请求示例：

```json
{ "username": "admin", "password": "admin123" }
```

登录响应示例：

```json
{
  "access_token": "<JWT>",
  "token_type": "bearer",
  "expires_in": 43200,
  "user": { "id": 1, "username": "admin" }
}
```

### 员工

| 方法 | 路径 | 说明 | 鉴权 |
| --- | --- | --- | --- |
| GET | `/api/employees` | 分页查询员工 | 是 |
| GET | `/api/employees/departments` | 部门列表（按人数排序） | 是 |
| GET | `/api/employees/{id}` | 查询单个员工 | 是 |
| POST | `/api/employees` | 新增员工（201） | 是 |
| PUT | `/api/employees/{id}` | 更新员工 | 是 |
| DELETE | `/api/employees/{id}` | 删除员工（204） | 是 |

> `PUT /api/employees/{id}` 是**整体替换**语义：请求体必须携带完整的员工对象（含 `employee_no`、`name` 等全部必填字段）。仅传部分字段（如只有 `{"position": "xx"}`）会返回 422「工号不能为空」等缺失字段错误；项目未提供 PATCH 部分更新接口。

`GET /api/employees` 查询参数：

| 参数 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| `search` | string | 空 | 按姓名模糊搜索 |
| `department` | string | 空 | 按部门精确筛选 |
| `page` | int | 1 | 页码，最小 1 |
| `page_size` | int | 10 | 每页条数，1–100 |

响应包含 `items / total / page / page_size / total_pages`，按入职日期倒序、再按 ID 倒序排列，分页稳定。

员工请求体示例：

```json
{
  "employee_no": "EMP-029",
  "name": "张明",
  "department": "产品部",
  "position": "产品经理",
  "phone": "13800002001",
  "hire_date": "2024-05-20",
  "status": "在职"
}
```

### 统计与系统

| 方法 | 路径 | 说明 | 鉴权 |
| --- | --- | --- | --- |
| GET | `/api/stats/departments` | 各部门人数、在职/离职、平均在职时长 | 是 |
| GET | `/api/health` | 健康检查 | 否 |

统计响应同时包含全局 `summary`、按人数倒序的 `departments` 以及 `generated_at` 时间戳。

错误响应统一为 JSON：业务错误返回 `{ "detail": "..." }`；字段校验失败返回 422，并附带 `{ "detail": "首条错误", "errors": [{ "field": "字段", "message": "说明" }] }`。

---

## 数据与配置

- 数据库文件：`backend/data/employee.db`（首次启动自动创建）。
- 首次启动自动写入管理员账号和 **28 条**演示员工（6 个部门、24 在职、4 离职），方便直接验收搜索、分页与统计。
- JWT 签名密钥：优先读取 `EMS_SECRET_KEY`；未配置时自动生成并保存到 `backend/data/.secret`，重启后登录态仍有效。
- 数据文件与密钥均已加入 `.gitignore`，不会提交到仓库。

### 重置演示数据

停止服务后删除 `backend/data/` 目录，再次启动即可重新初始化。**该操作会清空已有的员工数据。**

### 环境变量

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `EMS_DATA_DIR` | `backend/data` | SQLite 数据与密钥目录 |
| `EMS_ADMIN_USERNAME` | `admin` | 首次初始化时的管理员账号 |
| `EMS_ADMIN_PASSWORD` | `admin123` | 首次初始化时的管理员密码 |
| `EMS_SECRET_KEY` | 自动生成 | JWT 签名密钥 |
| `EMS_TOKEN_EXPIRE_HOURS` | `12` | Token 有效小时数 |
| `EMS_COOKIE_SECURE` | `false` | HTTPS 部署时设为 `true` |
| `HOST` / `PORT` | `0.0.0.0` / `8000` | 启动脚本监听地址与端口 |

> 管理员账号仅在数据库中不存在对应用户时初始化；修改环境变量不会覆盖已有账号。生产部署请设置 `EMS_COOKIE_SECURE=true` 并通过 HTTPS 访问。

---

## 测试

```bash
cd backend
pip install -r requirements-dev.txt
python -m pytest
```

> `run.bat` / `run.sh` 只安装运行时依赖（`requirements.txt`）。若当前 `.venv` 是由启动脚本创建的，请先补装一次开发依赖（`requirements-dev.txt` 已包含运行时依赖），否则会提示 `No module named pytest`。

测试使用独立的临时数据目录，不会污染 `backend/data/employee.db`。覆盖范围：

- 登录成功 / 失败、JWT 与 HttpOnly Cookie、篡改 / 非 ASCII 畸形 Token 被拒绝
- 未登录访问页面 303 跳转、API 返回 401
- 退出登录（API 与页面路由）清理登录态
- 员工默认分页、末页数量、排序、姓名搜索、部门筛选、组合查询
- 新增 / 查询 / 编辑 / 删除完整链路、删除不存在员工 404、工号重复 409（不区分大小写）
- 手机号、日期、姓名、工号的前后端校验
- 部门统计总数守恒、在职 / 离职拆分、平均时长与排序

本次交付实测：`21 passed`。

---

## 开发过程（Git 提交）

仓库按可运行的功能增量拆分提交，便于回溯开发过程：

1. 后端骨架：FastAPI 应用、SQLite 数据层、鉴权、员工 CRUD 与统计接口；
2. 登录页与前端鉴权：登录流程、公共样式、fetch 封装与页面级访问守卫；
3. 员工档案与部门统计：搜索、筛选、分页、弹窗表单、删除确认与可视化；
4. 交付配套：自动化测试、一键启动脚本、依赖锁定与说明文档；
5. 交付前修复与清理：非 ASCII 凭证健壮性、登出链路统一、未使用代码与样式清理。

具体提交记录与提交信息见 `git log`。

---

## 常见问题

**端口被占用？** 使用 `PORT=8080 ./run.sh` 或 `set PORT=8080 && run.bat`，也可手动指定 `uvicorn --port`。

**Windows 中文输出乱码？** 浏览器页面与数据均为 UTF-8；若仅终端日志乱码，可执行 `chcp 65001` 后重启脚本。

**局域网其他电脑打不开？** 确认服务以 `--host 0.0.0.0` 启动，并放行本机防火墙的对应端口。

**忘记密码？** 删除 `backend/data/employee.db` 后重启会按 `EMS_ADMIN_USERNAME` / `EMS_ADMIN_PASSWORD` 重新初始化（会清空员工数据）。生产环境建议首次部署时通过环境变量设置强密码。

**删除员工时 Network 面板出现 `net::ERR_ABORTED`？** 正常现象。删除接口按 REST 规范返回 `204 No Content`（空响应体），Chromium DevTools 有时会把这类请求标记为 `net::ERR_ABORTED`，不代表请求失败——实际状态码为 204、数据已删除，前端也不会报错，无需处理。
