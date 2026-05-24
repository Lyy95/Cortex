# Cortex AGENTS.md
# All Agents MUST read this file before starting any work.

---

## 【指令子系统】项目概要

Cortex：AI 记忆中枢，通过 MCP 协议提供有边界的长期记忆存储。
核心差异：个人/项目/团队三层记忆空间隔离，模型中立，用户数据主权。

产品定位：大模型的"外置海马体"——大模型做推理/生成，Cortex 做持久存储和有边界的精准召回。

## 【指令子系统】技术栈（严格遵守版本，不得随意升级）

### 后端
- Python 3.12 + FastAPI
- SQLAlchemy 2.0（**必须用 async 模式，禁止 Session.query() 旧写法**）
- PostgreSQL 16 + pgvector（云端）/ SQLite + sqlite-vec（本地）
- 测试：pytest + httpx（异步测试客户端）
- 类型检查：mypy --strict
- 格式化：ruff（不用 black/flake8）
- ID 生成：ULID（时间有序、可读）

### 前端
- React 18 + TypeScript（严格模式）+ Vite
- TailwindCSS + shadcn/ui
- 测试：vitest + @testing-library/react
- Lint：eslint

### MCP 层
- Model Context Protocol 官方 Python SDK
- stdio transport（与 Claude Desktop 通信）
- REST API 兜底（无 MCP 客户端时使用）

### Embedding
- OpenAI text-embedding-3-small（1536 维）
- 相似度：cosine
- embed 失败 → 整条操作回滚，不写脏数据

---

## 【指令子系统】架构约定

1. SQLAlchemy 必须用 2.0 async session（禁止 Session.query() 旧写法）
2. 每个 Memory Space 的数据物理隔离（独立 schema 前缀）
3. MCP 工具调用必须携带 space 参数（格式：`personal` 或 `project:{name}`）
4. 异常统一用 `backend/src/core/exceptions.py` 里的类
5. 前端 API 调用统一通过 `frontend/src/api/` 目录
6. 所有 API 端点必须有对应的 pytest 测试
7. 所有函数必须有类型注解
8. 禁止在 API handler 里直接写 SQL
9. 禁止跨 Memory Space 查询（除非有显式的 cross_space_ref）
10. 禁止在代码里硬编码配置（用环境变量或 config 文件）

---

## 【指令子系统】空间模型规约

### 空间类型
| 类型 | space 字符串格式 | 数量 | 创建方式 |
|------|-----------------|------|---------|
| 个人空间 | `personal`（固定字面量） | 全局唯一 1 个 | 系统初始化时自动创建 |
| 项目空间 | `project:{name}` | N 个 | 首次 add_memory 时 lazy 创建 |

`{name}` 命名规则：小写字母/数字/横杠，长度 1-32，正则 `^[a-z0-9-]{1,32}$`

### 隔离约束
- 所有调用必须显式传 space，server 不做猜测
- 不存在任何跨空间检索/跨空间引用 API
- personal 不可删除；MVP 阶段所有空间都不可删除

---

## 【状态子系统】进度追踪

- 当前 milestone：见 `artifacts/plan.md` 的 `current_milestone` 字段
- 最新进度：见 `artifacts/status.md`
- 最新评估反馈：见 `artifacts/feedback.md`
- QA 报告：见 `artifacts/qa-report.md`

---

## 【验证子系统】验证命令

### 后端验证
```bash
pytest backend/tests/ -v --tb=short
mypy backend/src --strict --no-error-summary
ruff check backend/src
```

### 前端验证
```bash
cd frontend && npm run test
cd frontend && npm run typecheck
cd frontend && npm run lint
```

### 端到端集成（QA Agent）
```bash
pytest tests/e2e/ -v --tb=short
```

## 【验证子系统】完成定义（Definition of Done）

Generator 的工作只有满足以下**所有条件**才算完成：
- pytest / vitest 全部通过（0 failures, 0 errors）
- mypy / tsc 类型检查无报错
- ruff / eslint 格式检查无报错
- **Evaluator 输出 PASS**（不是 Generator 自己说完成）

**"完成"的唯一标准是验证命令全部零错误 + Evaluator PASS。**
Agent 不得自行宣告"完成"——必须由 Evaluator 独立验证确认。

---

## 【范围子系统】Agent 职责边界（六角色）

```
┌─────────────────────────────────────────────────────────┐
│                   你（人类决策者）                         │
│         负责：初始愿景、人工介入点、最终验收               │
└──────────────────────┬──────────────────────────────────┘
                       │
          ┌────────────▼────────────┐
          │    PLANNER（规划者）      │   ← 每个 Feature 只跑一次
          │  把粗糙需求 → 正式计划   │
          │  输出 artifacts/plan.md  │
          └────────────┬────────────┘
                       │ plan.md（milestone + acceptance criteria）
         ┌─────────────┼──────────────┐
         │             │              │
         ▼             ▼              ▼
  ┌──────────┐  ┌──────────┐  ┌──────────────┐
  │ 后端      │  │ 前端      │  │ MCP/集成      │
  │GENERATOR │  │GENERATOR │  │  GENERATOR   │
  │（后端实现）│  │（前端实现）│  │（协议层实现） │
  └────┬─────┘  └────┬─────┘  └──────┬───────┘
       │              │               │
       └──────────────┼───────────────┘
                      │ 产出代码提交到 Git
          ┌───────────▼────────────────┐
          │   EVALUATOR（评估者）       │  ← 独立新会话
          │  先设计测试方案，再看代码    │
          │  输出 PASS / FAIL / HUMAN_NEEDED │
          └───────────┬────────────────┘
                      │ PASS 后
          ┌───────────▼────────────────┐
          │   QA Agent（集成测试）      │  ← 跨模块端到端
          │  MCP 协议 × 多场景         │
          │  输出 QA VERDICT           │
          └────────────────────────────┘
```

### 文件操作权限矩阵

| Agent | 可操作的文件 | 不能操作的文件 |
|-------|------------|--------------|
| **Planner** | `artifacts/plan.md` | 任何源代码 |
| **后端 Generator** | `backend/src/`, `backend/tests/` | `frontend/`, `artifacts/` |
| **前端 Generator** | `frontend/src/` | `backend/`, `artifacts/` |
| **MCP Generator** | `backend/src/mcp/` | `frontend/`, `artifacts/` |
| **Evaluator** | `artifacts/feedback.md`, `artifacts/status.md` | 任何源代码 |
| **QA Agent** | `tests/e2e/`, `artifacts/qa-report.md` | 生产代码 |

### 核心原则
> **Generator 和 Evaluator 必须互相独立——让做事的和判断好坏的永远不是同一个 Agent。**

---

## 【范围子系统】禁止事项

- 禁止使用 SQLAlchemy 1.x 语法（Session.query()）
- 禁止在 API handler 里直接写 SQL
- 禁止跨 Memory Space 查询
- 禁止在代码里硬编码配置
- 禁止修改其他 Agent 负责的模块（见上方职责划分）
- 禁止 Generator 自行宣告"完成"
- 禁止 Evaluator 修改任何源代码

---

## 【会话生命周期】新会话启动顺序

1. 读取本文件（AGENTS.md）
2. 读取 `artifacts/plan.md`（了解当前 milestone 和验收标准）
3. 读取 `artifacts/status.md`（了解上次做到哪）
4. 读取 `artifacts/feedback.md`（有 FAIL 反馈时必须先看）
5. 告诉用户你了解到的当前状态和本次计划

## 【会话生命周期】会话结束前必须做

1. 更新 `artifacts/status.md`
2. `git add . && git commit`
3. 确认 `git status` 干净（没有未提交的修改）

---

## 【会话生命周期】Git 提交规范

```
类型(范围): 简短描述

类型：feat / fix / test / docs / chore / refactor / harness
范围：model / service / api / mcp / storage / ui / e2e（可选）

示例：
feat(model): add MemorySpace model with space isolation
feat(service): add async CRUD service for memory spaces
feat(api): add REST endpoints for space management
feat(ui): add SpaceList and SpaceCreate components
feat(mcp): add write_memory tool with space_id validation
test(unit): add space CRUD unit tests
test(e2e): add cross-space isolation test
harness: update AGENTS.md with frontend constraints
```

## 【会话生命周期】分支策略

```
main
  └── develop
        ├── feat/M1-space-backend        ← 后端 Generator
        ├── feat/M2-space-frontend       ← 前端 Generator
        ├── feat/M3-space-mcp            ← MCP Generator
        └── feat/space-integration       ← QA 通过后合并
```
