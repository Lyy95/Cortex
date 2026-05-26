# AGENTS.md

Cortex：AI 记忆中枢，通过 MCP 协议提供有边界的长期记忆存储。
核心差异化：个人/项目/团队三层记忆空间隔离，模型中立，用户数据主权。

> 产品定位详见 `PRD/Cortex-产品定位文档-v2.md`

## 启动流程 / Startup Workflow

Before writing code — 写代码之前必须执行以下步骤：

1. **确认工作目录** `pwd`
2. **完整阅读本文件**
3. **阅读项目文档** `PRD/Cortex-产品定位文档-v2.md`、`PRD/Cortex-MVP-PRD-5天版.md`
4. **运行 `./init.sh`** 验证环境健康
5. **阅读 `feature_list.json`** 了解当前功能状态
6. **阅读 `artifacts/plan.md`** 了解当前 milestone 和验收标准
7. **阅读 `artifacts/feedback.md`** 如果 Evaluator 留下了 FAIL 反馈
8. **查看最近提交** `git log --oneline -5`

如果基线验证失败，先修复环境再开始新工作。

## 工作规则

- **一次只做一个功能 / One feature at a time**：从 `feature_list.json` 中选取一个未完成的功能
- **必须验证**：没有跑完验证命令不能声称完成
- **更新产物**：会话结束前更新 `progress.md` 和 `feature_list.json`
- **严守边界 / Stay in scope**：不修改与当前功能无关的文件
- **保持干净**：下次会话必须能直接运行 `./init.sh`（保持 restartable 和 clean 状态）
- **Generator/Evaluator 分离**：做事的和判断好坏的永远不是同一个 Agent

## 必需产物

| 文件 | 用途 |
|------|------|
| `feature_list.json` | 功能状态追踪（唯一事实来源） |
| `progress.md` | 会话连续性日志 |
| `init.sh` | 标准启动和验证路径 |
| `session-handoff.md` | 跨会话/跨 Agent 交接记录 |
| `artifacts/plan.md` | Planner 输出（milestone + 验收标准） |
| `artifacts/feedback.md` | Evaluator 判定（PASS / FAIL / HUMAN_NEEDED） |
| `artifacts/status.md` | 当前 milestone 状态 |
| `artifacts/qa-report.md` | QA Agent 端到端测试报告 |

---

## 技术栈（严格遵守版本）

### 后端
- Python 3.11+ + FastAPI + SQLAlchemy 2.0（**必须用 async 模式，禁止 Session.query()**）
- PostgreSQL 16 + pgvector（云端）/ SQLite + sqlite-vec（本地）
- 测试：pytest + httpx | 类型检查：mypy --strict | 格式化：ruff
- ID 生成：ULID | Embedding：OpenAI text-embedding-3-small（1536 维）

### 前端
- React 18 + TypeScript（严格模式）+ Vite
- TailwindCSS + shadcn/ui
- 测试：vitest + @testing-library/react

### MCP 层
- Model Context Protocol 官方 Python SDK（stdio transport）
- REST API 兜底（无 MCP 客户端时使用）

---

## 架构约定

1. SQLAlchemy 必须用 2.0 async session（禁止 `Session.query()` 旧写法）
2. 每个 Memory Space 的数据物理隔离（独立 schema 前缀）
3. MCP 工具调用必须携带 `space` 参数（格式：`personal` 或 `project:{name}`）
4. 异常统一用 `backend/src/core/exceptions.py` 里的类
5. 前端 API 调用统一通过 `frontend/src/api/` 目录
6. 所有 API 端点必须有对应的 pytest 测试
7. 所有函数必须有类型注解
8. 禁止在 API handler 里直接写 SQL——用 service 层
9. 禁止跨 Memory Space 查询
10. 禁止在代码里硬编码配置——用环境变量或 config 文件

---

## 六角色架构（基于 agency-agents）

```
┌─────────────────────────────────────────────────────────┐
│                   你（人类决策者）                         │
│         负责：初始愿景、人工介入点、最终验收               │
└──────────────────────┬──────────────────────────────────┘
                       │
          ┌────────────▼────────────┐
          │  🗺️ PLANNER（规划者）    │ ← 每个 Feature 只跑一次
          │  agency-agents 角色:     │
          │  project-manager-senior │
          └────────────┬────────────┘
                       │ plan.md（milestone + 验收标准）
         ┌─────────────┼──────────────┐
         ▼             ▼              ▼
  ┌──────────┐  ┌──────────┐  ┌──────────────┐
  │🏗️ 后端    │  │🎨 前端    │  │🔌 MCP/集成    │
  │GENERATOR │  │GENERATOR │  │  GENERATOR   │
  │ backend- │  │ frontend-│  │  backend-    │
  │ architect│  │ developer│  │  architect   │
  └────┬─────┘  └────┬─────┘  └──────┬───────┘
       │              │               │
       └──────────────┼───────────────┘
                      │ 产出代码提交到 Git
          ┌───────────▼────────────────┐
          │ 🔍 EVALUATOR（评估者）      │ ← 独立新会话
          │ agency-agents 角色:         │
          │ code-reviewer +            │
          │ evidence-collector         │
          │ 输出 PASS / FAIL /         │
          │ HUMAN_NEEDED               │
          └───────────┬────────────────┘
                      │ PASS 后
          ┌───────────▼────────────────┐
          │ 📋 QA Agent（集成测试）     │
          │ agency-agents 角色:         │
          │ testing-reality-checker    │
          │ 输出 QA VERDICT            │
          └────────────────────────────┘
```

> 全流程编排由 `agents-orchestrator` 驱动（详见 `~/agency-agents/specialized/agents-orchestrator.md`）

### 角色 → agency-agents 映射

| Cortex 角色 | agency-agents 文件 | 核心能力 |
|---|---|---|
| **Planner** | `project-management/project-manager-senior.md` | 把需求拆解为有验收标准的 milestone |
| **后端 Generator** | `engineering/engineering-backend-architect.md` | 系统架构、数据库设计、API 开发 |
| **前端 Generator** | `engineering/engineering-frontend-developer.md` | React/TypeScript、UI 实现、性能优化 |
| **MCP Generator** | `engineering/engineering-backend-architect.md` | MCP 协议层、stdio transport |
| **Evaluator** | `engineering/engineering-code-reviewer.md` + `testing/testing-evidence-collector.md` | 代码评审 + 证据驱动的 QA |
| **QA Agent** | `testing/testing-reality-checker.md` | 端到端集成验证，默认"需要改进" |
| **编排者** | `specialized/agents-orchestrator.md` | 全流程 Pipeline 管理 |

> agency-agents 安装位置：`~/agency-agents/`

### Agent 文件操作权限

| Agent | 可写 | 禁止写 |
|-------|------|--------|
| **Planner** | `artifacts/plan.md` | 任何源代码 |
| **后端 Generator** | `backend/src/`, `backend/tests/` | `frontend/`, `artifacts/` |
| **前端 Generator** | `frontend/src/` | `backend/`, `artifacts/` |
| **MCP Generator** | `backend/src/mcp/` | `frontend/`, `artifacts/` |
| **Evaluator** | `artifacts/feedback.md`, `artifacts/status.md` | 任何源代码 |
| **QA Agent** | `tests/e2e/`, `artifacts/qa-report.md` | 生产代码 |

---

## 完成定义 / Definition of Done

A feature is done only when — 一个功能只有满足以下**所有条件**才算完成：

- [ ] 目标行为已实现
- [ ] 验证命令实际执行过（测试 / lint / 类型检查）
- [ ] 证据记录到 `feature_list.json` 或 `progress.md`
- [ ] **Evaluator 输出 PASS**（不是 Generator 自己说完成）
- [ ] Repository remains restartable — 仓库保持可从标准启动路径重启

---

## 会话结束 / End of Session

Before ending a session — 结束会话前必须做：

1. 更新 `progress.md` 记录当前状态
2. 更新 `feature_list.json` 中的功能状态
3. 更新 `artifacts/status.md` 记录 milestone 进展
4. 记录未解决的风险或阻塞
5. 在安全状态下提交，附描述性 commit message
6. 保持仓库干净，下次会话能直接运行 `./init.sh`

---

## 验证命令

```bash
# 完整验证（推荐）
./init.sh
```

### 后端
- `pytest backend/tests/ -v --tb=short`
- `mypy backend/src --strict --no-error-summary`
- `ruff check backend/src`

### 前端
- `cd frontend && npm run test`
- `cd frontend && npm run typecheck`
- `cd frontend && npm run lint`

### 端到端（QA Agent）
- `pytest tests/e2e/ -v --tb=short`

---

## Git 约定

```
分支策略：
  main → develop → feat/M{N}-{描述}

提交格式：
  feat(model): / feat(service): / feat(api): / feat(ui): / feat(mcp):
  test(unit): / test(e2e):
  harness: / docs: / chore:
```

---

## 升级处理

遇到以下情况时：
- **架构决策**：查阅 `PRD/` 文档，否则问用户
- **需求不清**：查阅 `PRD/Cortex-MVP-PRD-5天版.md`，否则问用户
- **测试反复失败（≥3 次）**：更新 progress，标记 HUMAN_NEEDED
- **范围不清**：重新阅读 `feature_list.json` 的完成定义
- **安全/隔离问题**：升级为 AGENTS.md 永久约束

---

## Agent 编排系统

基于 Claude Agent SDK 的自动化开发流水线，代码在 `agents/` 目录。

### 运行命令

```bash
# 激活 venv
source backend/.venv/bin/activate

# 完整流水线（Planner→Generator→Evaluator→QA）
python -m agents feat-002

# 单独运行某个 Agent
python -m agents --agent planner feat-002
python -m agents --agent backend-generator feat-002
python -m agents --agent evaluator feat-002
python -m agents --agent qa feat-002

# 只打印 prompt 不执行
python -m agents --dry-run feat-002

# 列出所有 Agent 和当前模型配置
python -m agents --list
```

### 模型配置

在 `agents/config.py` 的 `MODEL_MAP` 中修改每个 Agent 使用的模型：

```python
MODEL_MAP = {
    "planner": "claude-sonnet-4-20250514",
    "backend-generator": "claude-sonnet-4-20250514",  # 可换 DeepSeek 等
    "evaluator": "claude-sonnet-4-20250514",
    ...
}
```

### 环境变量

- `ANTHROPIC_API_KEY` — Claude API 密钥（必需）
