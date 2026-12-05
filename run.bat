@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"

if "%HOST%"=="" set "HOST=0.0.0.0"
if "%PORT%"=="" set "PORT=8000"
set "VENV_PY=%~dp0.venv\Scripts\python.exe"

if not exist "%VENV_PY%" (
  echo [1/3] 创建虚拟环境 .venv ...
  python -m venv .venv
  if errorlevel 1 (
    echo [错误] 无法创建虚拟环境，请确认已安装 Python 3.10+ 并加入 PATH。
    pause
    exit /b 1
  )
)

"%VENV_PY%" -c "import fastapi, uvicorn" >nul 2>nul
if errorlevel 1 (
  echo [2/3] 安装后端依赖 ...
  "%VENV_PY%" -m pip install --quiet --upgrade pip
  "%VENV_PY%" -m pip install -r backend\requirements.txt
  if errorlevel 1 (
    echo [错误] 依赖安装失败，请检查网络或手动执行 pip install -r backend\requirements.txt
    pause
    exit /b 1
  )
)

echo [3/3] 启动服务：http://127.0.0.1:%PORT%
echo       默认账号：admin / admin123（按 Ctrl+C 停止）
cd backend
"%VENV_PY%" -m uvicorn app.main:app --host %HOST% --port %PORT%
if errorlevel 1 pause
