#!/bin/bash
set -e

echo "=== Cortex Harness Initialization ==="
echo ""

# Backend verification
if [ -f backend/pyproject.toml ]; then
  echo "=== Backend: pytest ==="
  cd backend
  python -m pytest tests/ -v --tb=short 2>&1 || echo "WARN: pytest failed or no tests found"
  echo ""
  echo "=== Backend: mypy ==="
  python -m mypy src --strict --no-error-summary 2>&1 || echo "WARN: mypy check failed"
  echo ""
  echo "=== Backend: ruff ==="
  python -m ruff check src 2>&1 || echo "WARN: ruff check failed"
  cd ..
fi

# Frontend verification
if [ -f frontend/package.json ]; then
  echo ""
  echo "=== Frontend: typecheck ==="
  cd frontend
  npm run typecheck 2>&1 || echo "WARN: typecheck failed"
  echo ""
  echo "=== Frontend: lint ==="
  npm run lint 2>&1 || echo "WARN: lint failed"
  echo ""
  echo "=== Frontend: test ==="
  npm run test 2>&1 || echo "WARN: tests failed or no tests found"
  cd ..
fi

echo ""
echo "=== Verification Complete ==="
echo ""
echo "Next steps:"
echo "1. Read feature_list.json to see current feature state"
echo "2. Read artifacts/plan.md for current milestone"
echo "3. Read artifacts/feedback.md if Evaluator left FAIL feedback"
echo "4. Pick ONE unfinished feature to work on"
echo "5. Re-run verification before claiming done"
