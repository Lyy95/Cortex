#!/bin/bash
set -euo pipefail

echo "=== Cortex 环境初始化 ==="
echo ""

# Check required tools
echo "--- 检查工具版本 ---"
python3 --version 2>/dev/null || { echo "ERROR: Python 3 not found"; exit 1; }
node --version 2>/dev/null || { echo "ERROR: Node.js not found"; exit 1; }
echo ""

# Backend setup
if [ -f backend/pyproject.toml ]; then
    echo "--- 安装后端依赖 ---"
    cd backend
    if command -v uv &>/dev/null; then
        uv pip install -e ".[dev]" -q 2>/dev/null || uv pip install -e . -q 2>/dev/null || echo "WARN: backend install skipped (run manually)"
    else
        pip install -e ".[dev]" -q 2>/dev/null || pip install -e . -q 2>/dev/null || echo "WARN: backend install skipped (run manually)"
    fi
    cd ..
fi

# Frontend setup
if [ -f frontend/package.json ]; then
    echo "--- 安装前端依赖 ---"
    cd frontend
    npm install --silent 2>/dev/null || echo "WARN: frontend install skipped (run manually)"
    cd ..
fi

echo ""
echo "=== 初始化完成 ==="
echo ""
echo "请先阅读以下文件："
echo "  1. AGENTS.md"
echo "  2. artifacts/plan.md"
echo "  3. artifacts/status.md"
echo "  4. artifacts/feedback.md"
