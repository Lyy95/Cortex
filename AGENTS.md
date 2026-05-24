# AGENTS.md

Cortex：AI 记忆中枢，通过 MCP 协议提供有边界的长期记忆存储。
核心差异：个人/项目/团队三层记忆空间隔离，模型中立，用户数据主权。

## Startup Workflow

Before writing code:

1. **Confirm working directory** with `pwd`
2. **Read this file** completely
3. **Read project docs if present** (`PRD/Cortex-产品定位文档-v2.md`, `PRD/Cortex-MVP-PRD-5天版.md`)
4. **Run `./init.sh`** to verify environment is healthy
5. **Read `feature_list.json`** to see current feature state
6. **Read `artifacts/plan.md`** to see current milestone and acceptance criteria
7. **Read `artifacts/feedback.md`** if Evaluator has left FAIL feedback
8. **Review recent commits** with `git log --oneline -5`

If baseline verification is failing, repair that first before adding new scope.

## Working Rules

- **One feature at a time**: Pick exactly one unfinished feature from `feature_list.json`
- **Verification required**: Don't claim done without running verification commands
- **Update artifacts**: Before ending session, update `progress.md` and `feature_list.json`
- **Stay in scope**: Don't modify files unrelated to the current feature
- **Leave clean state**: Next session must be able to run `./init.sh` immediately
- **Generator/Evaluator 分离**: 做事的和判断好坏的永远不是同一个 Agent

## Required Artifacts

- `feature_list.json` — Feature state tracker (source of truth)
- `progress.md` — Session continuity log
- `init.sh` — Standard startup and verification path
- `session-handoff.md` — For multi-session work and cross-agent handoff
- `artifacts/plan.md` — Planner output (milestone + acceptance criteria)
- `artifacts/feedback.md` — Evaluator verdict (PASS/FAIL/HUMAN_NEEDED)
- `artifacts/status.md` — Current milestone status
- `artifacts/qa-report.md` — QA Agent end-to-end test report

## Technology Stack（严格遵守版本）

### Backend
- Python 3.12 + FastAPI + SQLAlchemy 2.0（**必须用 async 模式，禁止 Session.query()**）
- PostgreSQL 16 + pgvector（云端）/ SQLite + sqlite-vec（本地）
- Testing: pytest + httpx | Types: mypy --strict | Format: ruff
- ID: ULID | Embedding: OpenAI text-embedding-3-small (1536d)

### Frontend
- React 18 + TypeScript (strict) + Vite
- TailwindCSS + shadcn/ui
- Testing: vitest + @testing-library/react

### MCP Layer
- Model Context Protocol official Python SDK (stdio transport)
- REST API fallback for non-MCP clients

## Architecture Constraints

1. SQLAlchemy 2.0 async session only (no Session.query())
2. Memory Space data physically isolated (independent schema prefix)
3. MCP tool calls must carry `space` param (`personal` or `project:{name}`)
4. Exceptions unified via `backend/src/core/exceptions.py`
5. Frontend API calls unified via `frontend/src/api/`
6. All API endpoints must have corresponding pytest tests
7. All functions must have type annotations
8. No SQL in API handlers — use service layer
9. No cross-space queries
10. No hardcoded config — use env vars or config files

## Six-Agent Architecture（六角色）

```
┌─────────────────────────────────────────────────────────┐
│                   你（人类决策者）                         │
│         负责：初始愿景、人工介入点、最终验收               │
└──────────────────────┬──────────────────────────────────┘
                       │
          ┌────────────▼────────────┐
          │    PLANNER（规划者）      │   ← 每个 Feature 只跑一次
          └────────────┬────────────┘
         ┌─────────────┼──────────────┐
         ▼             ▼              ▼
  ┌──────────┐  ┌──────────┐  ┌──────────────┐
  │ Backend  │  │ Frontend │  │     MCP      │
  │GENERATOR │  │GENERATOR │  │  GENERATOR   │
  └────┬─────┘  └────┬─────┘  └──────┬───────┘
       └──────────────┼───────────────┘
          ┌───────────▼────────────────┐
          │   EVALUATOR（独立新会话）    │
          └───────────┬────────────────┘
          ┌───────────▼────────────────┐
          │   QA Agent（端到端集成）     │
          └────────────────────────────┘
```

### Agent File Permissions

| Agent | Can Write | Cannot Write |
|-------|-----------|-------------|
| **Planner** | `artifacts/plan.md` | Any source code |
| **Backend Generator** | `backend/src/`, `backend/tests/` | `frontend/`, `artifacts/` |
| **Frontend Generator** | `frontend/src/` | `backend/`, `artifacts/` |
| **MCP Generator** | `backend/src/mcp/` | `frontend/`, `artifacts/` |
| **Evaluator** | `artifacts/feedback.md`, `artifacts/status.md` | Any source code |
| **QA Agent** | `tests/e2e/`, `artifacts/qa-report.md` | Production code |

## Definition of Done

A feature is done only when ALL of the following are true:

- [ ] Target behavior is implemented
- [ ] Required verification actually ran (tests / lint / type-check)
- [ ] Evidence recorded in `feature_list.json` or `progress.md`
- [ ] **Evaluator outputs PASS** (not Generator self-declaring done)
- [ ] Repository remains restartable from standard startup path

## End of Session

Before ending a session:

1. Update `progress.md` with current state
2. Update `feature_list.json` with new feature status
3. Update `artifacts/status.md` with milestone progress
4. Record any unresolved risks or blockers
5. Commit with descriptive message once work is in safe state
6. Leave repo clean enough for next session to run `./init.sh` immediately

## Verification Commands

```bash
# Full verification (recommended)
./init.sh
```

Required checks:

### Backend
- `pytest backend/tests/ -v --tb=short`
- `mypy backend/src --strict --no-error-summary`
- `ruff check backend/src`

### Frontend
- `cd frontend && npm run test`
- `cd frontend && npm run typecheck`
- `cd frontend && npm run lint`

### End-to-end (QA Agent)
- `pytest tests/e2e/ -v --tb=short`

## Git Conventions

```
Branch strategy:
  main → develop → feat/M{N}-{description}

Commit format:
  feat(model): / feat(service): / feat(api): / feat(ui): / feat(mcp):
  test(unit): / test(e2e):
  harness: / docs: / chore:
```

## Escalation

If you encounter:
- **Architecture decisions**: Consult `PRD/` docs, otherwise ask user
- **Unclear requirements**: Check `PRD/Cortex-MVP-PRD-5天版.md`, otherwise ask user
- **Repeated test failures (≥3)**: Update progress, flag for human review (HUMAN_NEEDED)
- **Scope ambiguity**: Re-read `feature_list.json` for definition of done
- **Security / isolation issue**: Escalate to AGENTS.md as permanent constraint
