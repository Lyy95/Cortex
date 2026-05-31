# Cortex

Cortex is a boundary-aware AI memory hub. It gives knowledge workers a model-neutral,
local-first place to store long-term memory, Agent traces, Skill configuration, MCP call
evidence, and workflow handoffs without locking that data inside one model or one client.

> Current product focus: personal-first. Team collaboration is intentionally deferred until
> the personal data asset foundation is stable.

## Why Cortex Exists

Modern AI tools are powerful but forgetful. Context windows are limited, long-term memory is
fragmented across vendors, and most memory products treat a person as one flat memory pool.
That creates two problems:

- **Vendor lock-in**: memories live inside ChatGPT, Claude, Gemini, or another tool.
- **Boundary collapse**: personal, project, client, and team contexts leak into one another.

Cortex treats memory as a user-owned digital asset. AI tools can read and write it through
open interfaces, but every operation must carry a clear Memory Space boundary.

## Core Ideas

### Memory Spaces

Cortex separates long-term memory by context:

- **Personal Space**: private, local-first personal memory.
- **Project Spaces**: isolated project or client context.
- **Team Spaces**: future scope; not part of the current personal-first phase.

Every memory, search, Agent trace, Skill output, and MCP tool call must be scoped to a
specific space.

### Model And Tool Neutrality

Cortex is not a model feature. It is a data layer that can serve Codex, Claude Code, Claude,
Cursor, Kimi Code, Trae, or any MCP/REST-compatible client.

### Personal AI Asset Console

The frontend is organized around personal AI assets:

- **Harness**: feature status, validation evidence, and handoff records.
- **Agents**: AI work-role assets, role files, boundaries, scenarios, and traces.
- **Skills**: reusable personal capability assets.
- **Memory**: long-term memory write, browse, and semantic search.
- **MCP**: model-neutral connection instructions and tool boundaries.

## Current Capabilities

Implemented and verified:

- Memory Space CRUD API for personal and project spaces.
- L2 memory storage with embedding and space-scoped semantic search.
- Local SQLite mode with `sqlite-vec`.
- MCP stdio server with:
  - `cortex.list_spaces`
  - `cortex.add_memory`
  - `cortex.search`
  - `cortex.get_recent`
- React/Vite personal data asset console.
- Agent asset registry:
  - Agent assets and permission policies.
  - Agent scenarios and scenario steps.
  - Agent run traces.
  - Agent memory candidates that require user confirmation before long-term write.
  - Local `~/agency-agents` role-file synchronization.

See [feature_list.json](feature_list.json) for the current source of truth.

## Repository Layout

```text
.
├── backend/                 # FastAPI, SQLAlchemy async models/services/API, MCP server
│   ├── src/
│   │   ├── api/v1/          # REST routes and Pydantic schemas
│   │   ├── core/            # config and exceptions
│   │   ├── cortex_mcp/      # MCP stdio server
│   │   ├── models/          # SQLAlchemy models
│   │   ├── services/        # business logic layer
│   │   └── storage/         # async engine/session setup
│   └── tests/               # backend unit and integration tests
├── frontend/                # React 18 + TypeScript + Vite console
│   └── src/
│       ├── api/             # frontend API clients
│       ├── components/      # layout, memory, asset panels
│       └── App.tsx
├── tests/e2e/               # end-to-end REST/MCP validation
├── docs/PRD/                # product positioning documents
├── docs/SOP/                # development SOP and harness flow assets
├── docs/specs/              # frontend/product design specifications
├── artifacts/               # planner/evaluator/status/QA artifacts
├── feature_list.json        # feature status source of truth
├── init.sh                  # standard verification path
├── progress.md              # session continuity log
└── AGENTS.md                # agent workflow and engineering rules
```

## Tech Stack

Backend:

- Python 3.12 target
- FastAPI
- SQLAlchemy 2.0 async
- SQLite + sqlite-vec for local mode
- PostgreSQL + pgvector planned for cloud mode
- OpenAI `text-embedding-3-small` embeddings
- pytest, mypy strict, ruff

Frontend:

- React 18
- TypeScript strict mode
- Vite
- Tailwind CSS
- Vitest + Testing Library

Protocol:

- Model Context Protocol Python SDK
- REST API fallback

## Quick Start

### 1. Clone

```bash
git clone git@github.com:Lyy95/Cortex.git
cd Cortex
```

### 2. Verify The Workspace

```bash
./init.sh
```

`./init.sh` runs the standard project checks:

- backend pytest
- backend mypy strict
- backend ruff
- frontend typecheck
- frontend lint
- frontend vitest

### 3. Run The Backend

```bash
cd backend
.venv/bin/python -m uvicorn main:app --app-dir src --reload --host 127.0.0.1 --port 8000
```

The API will be available at:

```text
http://127.0.0.1:8000
```

Health check:

```bash
curl http://127.0.0.1:8000/health
```

### 4. Run The Frontend

```bash
cd frontend
npm run dev
```

The console will be available at:

```text
http://127.0.0.1:5173
```

The Vite dev server proxies `/api` to `http://localhost:8000`.

## Configuration

Settings use the `CORTEX_` environment prefix and can be placed in `.env`.

Common settings:

```bash
CORTEX_STORAGE_MODE=local
CORTEX_DB_URL=sqlite+aiosqlite:///~/.cortex/cortex.db
CORTEX_OPENAI_API_KEY=...
CORTEX_EMBEDDING_MODEL=text-embedding-3-small
CORTEX_AGENCY_AGENTS_PATH=~/agency-agents
```

Defaults:

- Local database: `~/.cortex/cortex.db`
- Embedding dimensions: `1536`
- Frontend origin: `http://localhost:5173`
- Local agency-agents path: `~/agency-agents`

## REST API Overview

Base path:

```text
/api/v1
```

Memory Spaces:

- `POST /spaces`
- `GET /spaces`
- `GET /spaces/{space_id}`
- `PUT /spaces/{space_id}`
- `DELETE /spaces/{space_id}`

Memories:

- `POST /spaces/{space_id}/memories`
- `GET /spaces/{space_id}/memories`
- `GET /spaces/{space_id}/memories/{memory_id}`
- `DELETE /spaces/{space_id}/memories/{memory_id}`
- `POST /spaces/{space_id}/memories/search`

Agents:

- `GET /agents`
- `GET /agents/{agent_id}`
- `POST /agents/sync-local`
- `GET /agent-scenarios`
- `POST /agent-scenarios`
- `GET /agent-runs`
- `POST /agent-runs`
- `GET /agent-memory-candidates`
- `POST /agent-memory-candidates/{candidate_id}/accept`
- `POST /agent-memory-candidates/{candidate_id}/reject`

## MCP Server

Cortex exposes an MCP stdio server from:

```bash
cd backend
.venv/bin/python -m cortex_mcp.server
```

Available tools:

| Tool | Purpose |
| --- | --- |
| `cortex.list_spaces` | List Memory Spaces |
| `cortex.add_memory` | Add memory to an explicit space |
| `cortex.search` | Semantic search inside one space |
| `cortex.get_recent` | Fetch recent memories from one space |

All MCP calls must include an explicit `space`, such as:

```text
personal
project:cortex
```

Missing, invalid, or nonexistent spaces return structured errors with `code`, `message`,
`details`, and `hint`.

## Agent Asset Model

The Agent module is designed for knowledge workers. It answers practical questions before
technical ones:

- What work can this Agent help me finish?
- Which scenario does it fit?
- What inputs does it need?
- What output does it produce?
- Which code agent is it bound to?
- Which Memory Space can it read or write?
- Which MCP tools can it use?
- What evidence or trace did it leave?

Core entities:

- `AgentAsset`: reusable AI work-role asset.
- `AgentPermissionPolicy`: readable/writable boundaries and allowed MCP tools.
- `AgentScenario`: development, research, marketing, writing, or custom workflows.
- `AgentScenarioStep`: ordered Agent steps and handoff contracts.
- `AgentRun`: external Agent invocation trace.
- `AgentMemoryCandidate`: candidate memory generated from an Agent run.

Long-term memory writes are never automatic. Agent output becomes a candidate memory first,
then the user confirms or rejects it.

## Development Workflow

Read [AGENTS.md](AGENTS.md) before implementing features. The core rules are:

- Work one feature at a time.
- Keep API handlers thin; use service-layer functions for business logic.
- Use SQLAlchemy 2.0 async style only.
- Never use `Session.query()` / `session.query()`.
- Never query across Memory Spaces.
- Keep frontend API calls in `frontend/src/api/`.
- Run verification before claiming completion.
- Update project artifacts when feature status changes.

## Verification Commands

Full verification:

```bash
./init.sh
```

Backend:

```bash
cd backend
.venv/bin/python -m pytest tests/ -v --tb=short
.venv/bin/python -m mypy src --strict --no-error-summary
.venv/bin/python -m ruff check src tests ../tests/e2e
```

Frontend:

```bash
cd frontend
npm run typecheck
npm run lint
npm run test
```

E2E:

```bash
backend/.venv/bin/python -m pytest tests/e2e/ -v --tb=short
```

Legacy query guard:

```bash
rg "Session\\.query|session\\.query" backend/src backend/tests tests/e2e
```

## Product Documents

- Product positioning: [docs/PRD/Cortex-产品定位文档-v2.md](docs/PRD/Cortex-产品定位文档-v2.md)
- Development SOP: [docs/SOP/Cortex-开发SOP-v2.md](docs/SOP/Cortex-开发SOP-v2.md)
- Design specification: [docs/specs/Cortex-个人AI数据资产控制台设计规范.md](docs/specs/Cortex-个人AI数据资产控制台设计规范.md)
- Feature source of truth: [feature_list.json](feature_list.json)
- Current session status: [artifacts/status.md](artifacts/status.md)
- Session continuity: [progress.md](progress.md)

## Project Status

Cortex is under active development. The current milestone focus is the personal AI data asset
console: Memory, Agents, Skills, MCP, and Harness as user-owned assets.

The project is not yet a packaged production release. Treat it as an evolving local-first
product prototype with strict verification discipline.
