#!/usr/bin/env bash
# One-click launcher for macOS / Linux / Git Bash on Windows.
# First run creates .venv and installs dependencies; later runs start immediately.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"

HOST="${HOST:-0.0.0.0}"
PORT="${PORT:-8000}"

find_venv_python() {
  if [ -x "$ROOT/.venv/bin/python" ]; then
    echo "$ROOT/.venv/bin/python"
  elif [ -x "$ROOT/.venv/Scripts/python.exe" ]; then
    echo "$ROOT/.venv/Scripts/python.exe"
  fi
}

VENV_PY="$(find_venv_python)"

if [ -z "$VENV_PY" ]; then
  if [ -n "${PYTHON:-}" ]; then
    BASE_PYTHON="$PYTHON"
  elif command -v python3 >/dev/null 2>&1; then
    BASE_PYTHON="python3"
  else
    BASE_PYTHON="python"
  fi
  echo "[1/3] 创建虚拟环境 .venv ..."
  "$BASE_PYTHON" -m venv "$ROOT/.venv"
  VENV_PY="$(find_venv_python)"
fi

if ! "$VENV_PY" -c "import fastapi, uvicorn" >/dev/null 2>&1; then
  echo "[2/3] 安装后端依赖 ..."
  "$VENV_PY" -m pip install --quiet --upgrade pip
  "$VENV_PY" -m pip install -r "$ROOT/backend/requirements.txt"
fi

echo "[3/3] 启动服务：http://127.0.0.1:${PORT}"
echo "      默认账号：admin / admin123（Ctrl+C 停止）"
cd "$ROOT/backend"
exec "$VENV_PY" -m uvicorn app.main:app --host "$HOST" --port "$PORT"
