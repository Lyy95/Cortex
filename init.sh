#!/bin/bash
set -e

echo "=== Cortex Harness 环境初始化 ==="
echo ""

# 后端验证
if [ -f backend/pyproject.toml ]; then
  cd backend
  if [ -f .venv/bin/activate ]; then
    source .venv/bin/activate
  fi
  echo "=== 后端：pytest ==="
  python -m pytest tests/ -v --tb=short 2>&1 || echo "警告：pytest 失败或未找到测试"
  echo ""
  echo "=== 后端：mypy ==="
  python -m mypy src --strict --no-error-summary 2>&1 || echo "警告：mypy 检查失败"
  echo ""
  echo "=== 后端：ruff ==="
  python -m ruff check src 2>&1 || echo "警告：ruff 检查失败"
  cd ..
fi

# 前端验证
if [ -f frontend/package.json ]; then
  echo ""
  echo "=== 前端：类型检查 ==="
  cd frontend
  npm run typecheck 2>&1 || echo "警告：类型检查失败"
  echo ""
  echo "=== 前端：lint ==="
  npm run lint 2>&1 || echo "警告：lint 失败"
  echo ""
  echo "=== 前端：测试 ==="
  npm run test 2>&1 || echo "警告：测试失败或未找到测试"
  cd ..
fi

echo ""
echo "=== 验证完成 ==="
echo ""
echo "下一步："
echo "1. 阅读 feature_list.json 了解当前功能状态"
echo "2. 阅读 artifacts/plan.md 了解当前 milestone"
echo "3. 如果 Evaluator 留下了 FAIL 反馈，先看 artifacts/feedback.md"
echo "4. 选择一个未完成的功能开始工作"
echo "5. 完成后重新运行验证"
