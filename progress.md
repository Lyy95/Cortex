# 会话进度日志

## 当前状态 / Current State

**Last Updated / 最后更新：** 2026-05-30
**会话编号：** feat-002 QA Agent 端到端集成测试
**会话编号：** feat-002 实现 + Evaluator 验收
**当前功能：** feat-002 - Memory Space 数据模型 + CRUD API ✅ PASS

## 进展

### What's Done / 已完成

- [x] feat-001: 项目环境搭建（上次会话）
- [x] feat-002 M1: SQLAlchemy 数据库引擎 + MemorySpace 模型
- [x] feat-002 M2: MemorySpace CRUD Service 层 + Pydantic schemas
- [x] feat-002 M3: REST API 路由 + 集成测试
- [x] feat-002 Evaluator 独立验收 → PASS（10/10 验收标准满足）
- [x] 多 Agent 编排系统搭建（agents/ 模块 + .claude/agents/ 子 Agent 定义）
- [x] py.typed markers 添加（解决 mypy 跨包导入问题）

### 进行中

（无 — feat-002 全部完成，QA PASS）

### What's Next / 待做

1. ~~提交 feat-002 代码~~ ✅ 已提交
2. ~~修复 Evaluator 非阻塞建议~~ ✅ 全部修复
3. QA Agent 端到端测试完成 → **29 e2e tests PASS, QA VERDICT: PASS** ✅
4. 开始 feat-003: L2 原始内容存储 + 向量化

## Blockers / 风险

- **Agent SDK 子进程被 API 代理拦截**：`python -m agents` 无法运行，因 API 代理限制（"专用渠道限制: 接口仅可用于CC官方客户端"）。已改用 .claude/agents/ 原生子 Agent 调度，运行正常。

## 已做决策

- **使用 harness-creator 标准文件**：AGENTS.md、feature_list.json、progress.md、session-handoff.md、init.sh 放在项目根目录
- **六角色架构基于 agency-agents**：Planner → project-manager-senior，Generator → backend-architect / frontend-developer，Evaluator → code-reviewer + evidence-collector，QA → reality-checker
- **双层状态追踪**：feature_list.json（标准 harness）+ artifacts/（Planner/Evaluator 通信）
- **子 Agent 调度方式**：放弃 `python -m agents`（SDK 子进程），改用 `.claude/agents/` 原生子 Agent 通过 Agent 工具调度
- **mypy 配置**：添加 `mypy_path = "src"` + `explicit_package_bases = true` 解决双重模块名问题
- **ruff B008 豁免**：FastAPI `Depends()` 模式在 `src/api/**/*.py` 中豁免 B008 规则

## Files Modified / 本次会话修改的文件

### 新增
- `backend/src/models/base.py` — SQLAlchemy DeclarativeBase
- `backend/src/models/space.py` — MemorySpace 模型（ULID, Mapped[], SQLAlchemy 2.0）
- `backend/src/storage/database.py` — async engine + sessionmaker + get_session
- `backend/src/services/space_service.py` — CRUD 服务层（personal 唯一性约束）
- `backend/src/api/v1/schemas.py` — Pydantic schemas
- `backend/src/api/v1/spaces.py` — REST 路由（POST/GET/PUT/DELETE）
- `backend/src/main.py` — FastAPI app + lifespan + 异常处理器
- `backend/tests/unit/test_space_model.py` — 4 条模型测试
- `backend/tests/unit/test_space_service.py` — 7 条服务层测试
- `backend/tests/integration/test_spaces_api.py` — 7 条集成测试
- `backend/src/*/py.typed` — 6 个包的 py.typed marker

### 修改
- `backend/src/models/__init__.py` — 导出 Base, MemorySpace, SpaceType
- `backend/src/api/v1/__init__.py` — 注册 v1_router
- `backend/pyproject.toml` — 添加 mypy_path, explicit_package_bases, ruff per-file-ignores
- `feature_list.json` — feat-002 status → "done"
- `artifacts/status.md` — 更新为 feat-002 完成状态
- `artifacts/feedback.md` — Evaluator PASS 判定

## Evidence of Completion / 完成证据

- [x] pytest: 22 passed in 0.33s
- [x] mypy --strict: 0 errors
- [x] ruff check: All checks passed
- [x] session.query 检查: CLEAN（无旧式查询）
- [x] Evaluator 独立验收: PASS（10/10 验收标准）

## Notes for Next Session / 下次会话备忘

- feat-002 代码尚未 git commit，需要先提交
- feat-003 依赖 feat-002，可以开始
- Evaluator 的非阻塞建议可在 feat-003 或后续迭代中处理
- `python -m agents` 不可用（API 代理限制），使用 `.claude/agents/` + Agent 工具调度

## 2026-05-30: Evaluator 修复回归验证（M2）

**操作**: 对 `3542a0a` 提交的 4 项修复进行独立验证
**范围**: feat-002 M2（MemorySpace CRUD Service 层 + Pydantic Schemas）

**验证结果**:
- M2 验收标准 6/6 通过 ✅
- 修复项 4/4 通过 ✅：
  - S1: `model_fields_set` 支持清空 description ✅
  - S2: `Field(min_length=1, max_length=255)` 校验 ✅
  - N1: `DuplicateSpaceError` 替代字符串匹配 ✅
  - N2: pyproject.toml Python 3.12 ✅
- 全局回归：pytest 26 passed, mypy 0 errors, ruff all passed ✅

**Verdict**: PASS — 写入 `artifacts/feedback.md`

## 2026-05-30: QA Agent 端到端集成测试（feat-002）

**操作**: 对 Memory Space 数据模型 + CRUD API 进行端到端集成测试
**范围**: feat-002 完整 CRUD API（POST/GET/PUT/DELETE /api/v1/spaces）

**设计**:
- 新增 `tests/e2e/test_spaces_lifecycle.py`（29 条测试）
- 新增 `tests/pytest.ini`（为 e2e 目录启用 asyncio_mode）
- 覆盖 9 个场景：完整生命周期、数据完整性、多空间操作、错误处理一致性、边界条件、Personal 空间重建、部分更新、系统健康/CORS、幂等性

**验证结果**:
- 29/29 e2e 测试全部通过 ✅
- 0 回归（既有 26 测试仍全部通过）✅
- 总计 55 tests passed in 0.36s ✅
- mypy 0 errors, ruff all passed ✅
- init.sh 全绿 ✅

**发现的问题**:
1. [MEDIUM] List Spaces 不支持 `?space_type=` 过滤（plan.md 规格偏差）
2. [LOW] CORS allow-origin 值未在测试中验证

**QA Verdict**: PASS — 写入 `artifacts/qa-report.md`

## 2026-05-30: 自动流水线运行 + 解析器修复

**操作**: 通过 `python -m agents feat-002` 运行完整 Planner→Generator→Evaluator→QA 流水线
**结果**: 全部 PASS（Planner + M1/M2/M3 Generator+Evaluator ×3 + QA）
**成本**: ~$4.48

**修复的 bug**:
1. `_parse_plan_milestones()`: 正则不兼容中文冒号 `：`，导致解析到 0 个 milestone
2. `_parse_plan_milestones()`: Generator 行正则要求 bullet 前缀，plan.md 无反缀
3. `_parse_qa_verdict()`: 正则不匹配 markdown bold 格式 `**QA VERDICT: PASS**`

**note**: `python -m agents` 在本机上可正常工作，但之前报告"API 代理拦截"——可能与环境有关。

## 2026-05-30: feat-005 前端空间管理页面实现

**操作**: 根据用户要求推进 feat-004/feat-005；按依赖关系先实现可独立闭环的 feat-005，并将 feat-004 标记为 blocked。

**feat-005 实现范围**:
- 新增 `frontend/src/api/spaces.ts`，统一封装 `GET /api/v1/spaces` 和 `POST /api/v1/spaces`
- 重写 `frontend/src/App.tsx` 为空间管理页面
- 支持空间列表、创建项目空间、空间类型展示、记忆数量展示、加载错误、空状态、创建中状态
- 扩展 `frontend/src/App.test.tsx` 到 6 条 vitest 用例

**验证结果**:
- `cd frontend && npm run typecheck` ✅
- `cd frontend && npm run lint` ✅
- `cd frontend && npm run test` ✅ 6 passed
- `./init.sh` ✅ backend 31 passed, mypy 0 errors, ruff passed, frontend typecheck/lint passed, vitest 6 passed
- Vite dev server 启动成功：`http://127.0.0.1:5173/`
- `curl -I http://127.0.0.1:5173/` 返回 HTTP 200 ✅

**feat-004 状态**:
- 标记为 blocked：依赖 feat-003，但 feat-003 尚未完成 memory write/search/recent 后端能力
- 不应在缺少 feat-003 的情况下硬实现 MCP `cortex.add_memory` / `cortex.search` / `cortex.get_recent`

**剩余风险**:
- feat-005 尚未经过独立 Evaluator，因此 `feature_list.json` 中保持 `in-progress`，等待 Evaluator PASS 后才能改为 `done`
- 当前工作树含上一轮 agents 留下的 feat-003/agents/e2e 历史改动，本次未回滚这些改动

## 2026-05-30: feat-003 至 feat-008 连续实现与验证

**操作**: 按 `feature_list.json` 依赖顺序推进剩余功能。

**完成范围**:
- feat-003: Memory 模型、OpenAI embedding service、Memory CRUD/search service、REST API
- feat-004: FastMCP stdio server 与 `cortex.list_spaces` / `cortex.add_memory` / `cortex.search` / `cortex.get_recent`
- feat-005: 前端空间管理页面与 `frontend/src/api/spaces.ts`
- feat-006: 前端记忆浏览、语义搜索、similarity 和 metadata 展示
- feat-007: 本地 SQLite 默认模式，`~/.cortex/cortex.db` 路径解析，sqlite-vec 加载
- feat-008: REST + MCP + 空间隔离端到端集成测试

**验证结果**:
- `./init.sh` ✅：backend 54 passed，mypy 0 errors，ruff passed，frontend typecheck/lint passed，vitest 8 passed
- `backend/.venv/bin/python -m pytest tests/e2e/ -v --tb=short` ✅：64 passed
- `cd backend && .venv/bin/python -m ruff check src tests ../tests/e2e` ✅：All checks passed
- `cd backend && .venv/bin/python -m mypy src --strict --no-error-summary` ✅：0 errors
- `rg "Session\\.query|session\\.query" backend/src` ✅：无匹配

**Evaluator / QA**:
- `backend/.venv/bin/python -m agents --agent evaluator feat-008` 实际读取当前 `artifacts/plan.md` 中的 feat-003 计划，并对 feat-003 输出 PASS，写入 `artifacts/feedback.md`。
- `backend/.venv/bin/python -m agents --agent qa feat-008` 达到 max turns 退出，但运行期间新增 `tests/e2e/test_memory_lifecycle_comprehensive.py`；随后本会话复跑全部 E2E，64/64 passed。

**状态更新**:
- `feature_list.json` 中 feat-003 至 feat-008 更新为 `done`，evidence 写入对应验证摘要。
- `artifacts/status.md` 和 `artifacts/qa-report.md` 更新为当前验证结果。

**最终补充验收**:
- 更新 `artifacts/plan.md` 为 feat-003 至 feat-008 综合验收计划后，重新运行 `backend/.venv/bin/python -m agents --agent evaluator feat-008`。
- Evaluator 输出 PASS，写入 `artifacts/feedback.md`：48/48 验收标准全部通过，feat-003 至 feat-008 均为 Evaluator PASS。

**剩余风险**:
- 无 blocking 风险。代码尚未提交 git commit，建议在确认工作树范围后提交。

## 2026-05-30: Cortex 首屏工作台补强

**操作**: 根据用户反馈，将前端从工程验收式空间管理页改为真正的 Cortex 工作台首屏。

**完成范围**:
- 首屏标题调整为 `AI 记忆工作台`
- 左侧分区展示个人空间与项目空间
- 支持创建个人空间和项目空间
- 中央提供当前空间记忆写入入口，调用真实 `POST /api/v1/spaces/{space_id}/memories`
- 中央展示当前空间最近记忆
- 右侧提供语义搜索入口，展示 similarity 与 metadata
- 右侧提供 MCP 接入配置和 4 个工具名
- 新增 `frontend/src/api/memories.ts#createMemory`
- 扩展 `frontend/src/api/spaces.ts#createSpace`

**验证结果**:
- `cd frontend && npm run typecheck` ✅
- `cd frontend && npm run lint` ✅
- `cd frontend && npm run test` ✅ 9 passed
- `./init.sh` ✅ backend 54 passed, mypy 0 errors, ruff passed, frontend typecheck/lint/test passed

**说明**:
- 未再写入任何 demo 数据；工作台展示真实本地 SQLite 数据。
- 当前工作树中 PRD/SOP 移动到 `docs/` 的变更不是本次工作台修改产生，本次未处理。

## 2026-05-31: feat-015 Agent 资产模块按个人知识工作者需求重构

**操作**: 按用户确认的 Agent 模块需求规格，把 Agents 从静态前端展示推进为后端数据模型 + API + 前端资产库。

**完成范围**:
- 新增后端 Agent 数据模型：AgentAsset、AgentPermissionPolicy、AgentScenario、AgentScenarioStep、AgentRun、AgentMemoryCandidate。
- 新增 REST API：`/api/v1/agents`、`/api/v1/agents/{id}`、`/api/v1/agents/sync-local`、`/api/v1/agent-scenarios`、`/api/v1/agent-runs`、`/api/v1/agent-memory-candidates`。
- 支持从 `CORTEX_AGENCY_AGENTS_PATH` / 默认 `~/agency-agents` 同步角色文件，展示 role file 路径和摘要。
- 内置开发、研究、市场营销、写作/知识整理场景；支持保存用户自定义 Agent 组合。
- 支持外部 Agent 调用轨迹归档，并生成候选记忆；候选记忆确认后才写入 Memory Space。
- 前端 Agents 面板改为 API 驱动：简洁首页、搜索筛选、场景组合、彩色图标、详情页角色文件/边界/运行证据/候选记忆。
- 修复 `space_service` 运行时依赖 API schema 造成的循环导入风险。

**验证结果**:
- `./init.sh` ✅ backend 65 passed，mypy 0 errors，ruff passed，frontend typecheck/lint/test 12 passed。
- `backend/.venv/bin/python -m pytest tests/e2e/ -v --tb=short` ✅ 64 passed。
- `cd frontend && npm run typecheck` ✅；`npm run lint` ✅；`npm run test` ✅ 12 passed。

**限制/风险**:
- 浏览器插件因安全策略拒绝自动控制 `http://127.0.0.1:5173`，本次未做自动浏览器截图。
- feat-015 仍需独立 Evaluator 判定后才能从 `in-progress` 改为 `done`。
- Skill/MCP 调用轨迹仍属于 feat-018 后续范围；本次只完成 Agent 轨迹和候选记忆。

## 2026-05-30: Cortex 客户端式工作台重构

**操作**: 根据用户反馈，将首屏视觉改成更接近 Codex / Claude 客户端的工作台。

**完成范围**:
- 重构为三栏客户端布局：左侧空间导航，中间记忆流和写入框，右侧搜索与 MCP 配置
- 保留个人空间、项目空间、创建项目、记忆写入、语义搜索、MCP 工具展示等真实工作流
- 调整测试断言以匹配新的紧凑统计文案

**验证结果**:
- `cd frontend && npm run typecheck` ✅
- `cd frontend && npm run lint` ✅
- `cd frontend && npm run test` ✅ 9 passed
- `./init.sh` ✅ backend 54 passed, mypy 0 errors, ruff passed, frontend typecheck/lint/test passed
- 已打开本地页面：`http://127.0.0.1:5173/`

**说明**:
- 本次仅修改前端工作台 UI、对应测试和进度记录。
- 当前工作树中 PRD/SOP 移动到 `docs/` 的变更不是本次工作产生，本次继续保持不处理。

## 2026-05-30: Cortex Codex 风格客户端重构

**操作**: 根据用户截图反馈，彻底切换到 Codex / Claude 客户端视觉语言。

**完成范围**:
- 改为浅灰左侧栏 + 白色主会话区 + 顶部工具栏 + 底部圆角输入框
- 左侧保留新对话、搜索、插件、自动化、项目列表、空间统计、项目创建入口
- 主会话区以对话流/文件卡片/工具卡片方式呈现记忆流、语义搜索、MCP 接入
- 保留真实 API 工作流：空间选择、创建项目空间、写入记忆、语义搜索、MCP 配置展示

**验证结果**:
- `cd frontend && npm run typecheck` ✅
- `cd frontend && npm run lint` ✅
- `cd frontend && npm run test` ✅ 9 passed
- `./init.sh` ✅ backend 54 passed, mypy 0 errors, ruff passed, frontend typecheck/lint/test passed
- 已打开本地页面：`http://127.0.0.1:5173/`

**说明**:
- 只修改 `frontend/src/App.tsx` 和 `progress.md`。
- 当前工作树中 PRD/SOP 移动到 `docs/` 的变更仍不是本次工作产生，本次未处理。

## 2026-05-30: UI Designer Agent 方案重构

**操作**: 使用 `~/agency-agents/design/design-ui-designer.md` 对当前 UI 方向做设计审视，并按其 brief 重构首屏。

**设计结论**:
- Cortex 不是 AI chat wrapper，中间不应是聊天对话流。
- 首屏应是 `Memory Center`：Spaces / Memory Workspace / Space Inspector。
- 视觉可借鉴现代客户端，但信息架构必须服务于空间隔离、长期记忆写入、语义召回、MCP 接入。

**完成范围**:
- 左侧从聊天/项目列表改为 `Memory Spaces` 导航：个人空间、项目空间、记忆总览、项目空间创建。
- 中间改为 `Cortex Memory Center`：当前 Memory Space 概览、沉淀记忆、最近沉淀、语义搜索。
- 右侧新增 `Space Inspector`：边界策略、MCP 工具、MCP 配置、推荐工作流。
- 去掉底部聊天 composer 语义，将写入入口提升为明确的 `沉淀记忆` 面板。
- 更新测试断言以适配新信息架构中的重复导航/标题文案。

**验证结果**:
- `cd frontend && npm run typecheck` ✅
- `cd frontend && npm run lint` ✅
- `cd frontend && npm run test` ✅ 9 passed
- `./init.sh` ✅ backend 54 passed, mypy 0 errors, ruff passed, frontend typecheck/lint/test passed
- 已打开本地页面：`http://127.0.0.1:5173/`

**说明**:
- 本次修改 `frontend/src/App.tsx`、`frontend/src/App.test.tsx`、`progress.md`。
- 当前工作树中 PRD/SOP 移动到 `docs/` 和 `.codex/` 不是本次工作产生，本次未处理。

## 2026-05-30: 接入 agency-agents UI Designer

**操作**: 将 `~/agency-agents/design/design-ui-designer.md` 正式接入本项目 `python -m agents` CLI。

**完成范围**:
- 新增 `ui-designer` agent 配置，模型/effort 纳入统一 `MODEL_MAP` / `EFFORT_MAP`
- `ui-designer` 角色文件指向 `design/design-ui-designer.md`
- 输出边界限定为 `artifacts/ui-design-brief.md`
- 禁止写 `backend/`、`frontend/src/`、`tests/`
- 为 `ui-designer` 增加专用 prompt：读取 PRD、plan、feedback、当前 UI，只输出设计 brief
- PRD 文件发现兼容旧 `PRD/` 和当前 `docs/PRD/`

**验证结果**:
- `backend/.venv/bin/python -m agents --list` ✅ 显示 `ui-designer`
- `backend/.venv/bin/python -m agents --agent ui-designer --dry-run feat-005` ✅ 成功加载 `design-ui-designer.md`
- `backend/.venv/bin/python -m py_compile agents/config.py agents/roles.py agents/runner.py` ✅
- `./init.sh` ✅ backend 54 passed, mypy 0 errors, ruff passed, frontend typecheck/lint/test passed

**用法**:
- `backend/.venv/bin/python -m agents --agent ui-designer feat-005`
- 预期输出：`artifacts/ui-design-brief.md`

**说明**:
- 本次只修改 agents 编排代码和进度记录。
- 当前工作树中 PRD/SOP 移动到 `docs/` 和 `.codex/` 不是本次工作产生，本次未处理。

## 2026-05-30: PRD 功能清单重排

**操作**: 根据 `docs/PRD/Cortex-产品定位文档-v2.md` 重新梳理 `feature_list.json`，明确 Cortex 的核心重点功能。

**产品判断**:
- Cortex 的核心不是聊天 UI，而是有边界感的 AI 记忆中枢。
- P0 必须围绕 Memory Space 隔离、长期记忆写入、MCP 接入、本地优先和数据主权。
- P1 才是 L3/L4、智能切换、迁移工具等差异化增强。
- P2 是团队协作、模板市场、用户画像等商业化和长期护城河。

**完成范围**:
- 新增 `product_focus`，写明定位、核心价值、优先级定义。
- 保留 feat-001 至 feat-008 的历史完成状态和证据。
- 新增 feat-009 至 feat-022，按 `P0_core` / `P1_differentiator` / `P2_growth` 标注优先级。
- 为新增功能补充 pillar、依赖、状态和可验收标准。

**验证结果**:
- `node -e "JSON.parse(...)"` ✅：`feature_list.json OK`
- 本轮开始前已运行 `./init.sh` ✅：backend 54 passed, mypy 0 errors, ruff passed, frontend typecheck/lint/test passed

**说明**:
- 本次只修改 `feature_list.json`、`progress.md` 和 `artifacts/status.md`。
- 当前工作树中 PRD/SOP 移动到 `docs/` 和 `.codex/` 不是本次工作产生，本次未处理。

## 2026-05-31: 按 Product Manager 结论收紧个人优先路线

**操作**: 根据 agency-agents Product Manager 的产品分析，继续调整 `feature_list.json`。

**产品判断**:
- Cortex 近期定位收紧为“个人 AI 数据资产底座”。
- Memory 是底座，MCP 是接口，Agent/Skill 是资产消费者和生产者，Harness 是工作流证据层。
- “边界 Inspector”改为更轻量的“个人数据边界提示面板”，只回答当前 space、存储位置、读写权限、跨空间关闭等核心信任问题。
- P0 分为“必须可用”和“轻量可见”，避免把 Agent/Skill/Harness 做成完整平台。

**完成范围**:
- 更新 `product_focus.positioning` 和 `p0_layers`。
- 将 feat-010 改为 `Memory 工作台：写入、搜索、最近记忆、空间边界`。
- 将 feat-011 提前为 `MCP 接入引导与健康检查`。
- 将 feat-012 改为 `个人数据边界提示面板`。
- 将 feat-013 拆小为 `个人数据导出/销毁基础版`，导入迁移后移到 P1。
- 将 feat-015/feat-016 明确为 Agent/Skill 轻量资产面板，不做 runtime、编排、市场。
- 将 L4 事实提取后移到 P2，团队协作继续 deferred。

**验证结果**:
- `./init.sh` ✅ backend 54 passed, mypy 0 errors, ruff passed, frontend typecheck/lint/test passed
- `node -e "JSON.parse(...)"` ✅：`feature_list.json OK`

**说明**:
- 本次只修改 `feature_list.json`、`progress.md` 和 `artifacts/status.md`。
- 当前工作树中 PRD/SOP 移动到 `docs/` 和 `.codex/` 不是本次工作产生，本次未处理。

## 2026-05-31: 生成前端设计规范

**操作**: 根据 Avicenna 的专业设计建议，生成 Cortex 个人 AI 数据资产控制台设计规范。

**完成范围**:
- 新增 `docs/specs/Cortex-个人AI数据资产控制台设计规范.md`。
- 规范明确 Cortex UI 不是聊天客户端、不是普通笔记、不是企业权限后台。
- 固化颜色体系：slate/zinc 中性色为底，blue/cyan/emerald/amber/rose 表达功能和状态。
- 固化布局结构：Top Bar + Left Nav + Main Workspace + Right Boundary Panel。
- 固化组件规则：Space Switcher、Memory Composer、Memory Record、Semantic Search、MCP Tool Row、Agent Row、Skill Card、Harness Status。
- 固化禁止项：聊天气泡、底部 composer、营销 hero、大面积渐变、复杂权限后台、Agent/Skill runtime。
- 在 `feature_list.json` 的 `product_focus.design_spec` 中引用该规范。

**验证结果**:
- `node -e "JSON.parse(...)"` ✅：`feature_list.json OK`

**说明**:
- 本次只新增设计规范并更新 roadmap 引用，不修改前端代码。
- 当前工作树中 PRD/SOP 移动到 `docs/` 和 `.codex/` 不是本次工作产生，本次未处理。

## 2026-05-31: feat-009 个人数据资产工作台信息架构实现

**操作**: 调用 `ui-designer` 生成 `artifacts/ui-design-brief.md`，再调用 `frontend-generator` 基于设计规范和功能清单实现 feat-009 前端界面。

**完成范围**:
- 修复 agents 编排缺口：`ui-designer` 已加入 `DEFINITION_FACTORIES`，可通过 `backend/.venv/bin/python -m agents --agent ui-designer feat-009` 调用。
- 为 `frontend-generator` prompt 增加强制设计上下文：`docs/specs/Cortex-个人AI数据资产控制台设计规范.md`、`artifacts/ui-design-brief.md`、`feature_list.json`。
- 新增 `artifacts/ui-design-brief.md`，作为 feat-009 的 UI 实现 brief。
- 将 App.tsx 从单体文件拆分为 20 个组件文件
- 新建共享组件：`Badge`、`EmptyState`、`ErrorAlert`、`CodeBlock`
- 新建布局组件：`TopBar`（Cortex / space badge / 存储 / MCP 状态）、`LeftSidebar`（Spaces + Assets 双层导航）、`RightInspector`（边界提示面板）
- 新建 Memory 工作台组件：`MemoryWorkspace`、`SpaceOverview`、`MemoryComposer`、`MemoryList`、`SemanticSearch`
- 新建资产面板组件：`McpPanel`（工具列表 + 配置）、`AgentsPanel`（v1 占位 + 权限说明）、`SkillsPanel`（v1 占位 + 输出策略）、`HarnessPanel`（feature 状态 + 验证命令 + 集成状态）
- 删除左侧 traffic light 装饰点、4 个功能 nav 按钮（写入/搜索/MCP/边界）
- 页面标题从 "Cortex Memory Center" 统一为 Top Bar 的 "Cortex"
- 左侧导航改为 Spaces（个人/项目）+ Assets（Memory/MCP/Agents/Skills/Harness）
- 中间主区根据 activeAsset 状态切换面板，默认 Memory 工作台
- 右侧边界提示面板增强为当前 space、边界策略、Agent/Skill 权限、MCP 工具和配置
- 写入按钮文案动态显示 `写入 personal` / `写入 project:{name}`
- 所有文案符合设计规范：无聊天语义，显式边界提示
- 扩展 vitest 覆盖到 11 条（新增资产导航切换和右侧边界面板测试）

**验证结果**:
- `cd frontend && npm run typecheck` ✅（0 errors）
- `cd frontend && npm run lint` ✅（0 errors）
- `cd frontend && npm run test` ✅（11 passed）
- `./init.sh` ✅：backend 54 passed, mypy 0 errors, ruff all passed, frontend typecheck/lint/test 全部通过

**说明**:
- 本次修改 `frontend/src/`、`agents/definitions.py`、`agents/roles.py`、`feature_list.json`、`progress.md`，并新增 `artifacts/ui-design-brief.md`。
- 不涉及后端业务代码。
- 浏览器自动化视觉检查尝试因本机 Chrome 状态读取超时未完成；已通过前端测试和 `./init.sh` 验证。
- 等待独立 Evaluator 按 feat-009 的 6 条验收标准判定。当前 Generator 不自宣 PASS。

## 2026-05-31: 根据浏览器评论调整项目空间创建入口

**操作**: 处理浏览器评论：创建项目空间表单不应常驻左侧底部，应放到“项目空间”标题右侧的 `+` 动作中，点击后弹出创建空间弹窗。

**完成范围**:
- `LeftSidebar` 中移除底部常驻创建项目空间表单。
- 在“项目空间”标题右侧新增 `+` 按钮，`aria-label="新增项目空间"`。
- 点击 `+` 后弹出创建项目空间 dialog，包含项目名称、边界说明、取消、创建项目空间。
- 创建成功后关闭 dialog，并刷新空间列表。
- 更新前端测试：创建项目空间前需点击 `+`，并新增“表单默认不常驻侧边栏”测试。

**验证结果**:
- `cd frontend && npm run typecheck` ✅
- `cd frontend && npm run lint` ✅
- `cd frontend && npm run test` ✅ 12 passed
- `./init.sh` ✅ backend 54 passed, mypy 0 errors, ruff passed, frontend typecheck/lint/test passed

**说明**:
- 本次只修改 `frontend/src/components/layout/LeftSidebar.tsx`、`frontend/src/App.test.tsx` 和 `progress.md`。

## 2026-05-31: Agents 面板改为 code agent 资产卡片

**操作**: 处理用户反馈：Agents 右侧不要继续用说明/空状态展示，改成卡片形式展示 agent 形象，并明确每个 agent 被哪个 code agent 调用、从哪里调用、可以执行到哪里。

**完成范围**:
- `AgentsPanel` 从空状态改为 agent 资产卡片网格。
- 新增 Claude Code、Codex、Kimi Code 三类 code agent 绑定状态展示。
- 展示本机 `agency-agents` 的 Planner、UI Designer、Frontend Generator、Backend Generator、Evaluator、QA Agent，以及当前 Codex Session。
- 每张卡片展示 avatar initials、用途、状态、角色文件、被哪里调用、可执行范围、可读空间、可写边界、允许 MCP 工具、最近运行和长期记忆写入策略。
- 明确标注 v1 只展示资产、调用来源和执行边界，不直接运行 Agent runtime。
- 扩展前端测试，覆盖 Agents 卡片中的 code agent 绑定、调用命令、执行范围、space、MCP 工具和写入确认策略。

**验证结果**:
- `cd frontend && npm run typecheck` ✅
- `cd frontend && npm run lint` ✅
- `cd frontend && npm run test` ✅ 12 passed
- `./init.sh` ✅ backend 54 passed, mypy 0 errors, ruff passed, frontend typecheck/lint/test passed

**说明**:
- 本次只修改 `frontend/src/components/assets/AgentsPanel.tsx`、`frontend/src/App.test.tsx`、`feature_list.json`、`artifacts/status.md` 和 `progress.md`。
- 这是 feat-015 的前端轻量实现证据，但尚未由独立 Evaluator 判定 PASS。

## 2026-05-31: Agents 列表页降噪并增加详情页

**操作**: 根据用户参考图，把 Agents 首屏从技术参数卡片改为简洁资产列表；点击卡片后再查看调用来源、执行范围、权限和证据。

**完成范围**:
- Agents 首屏改为居中标题、搜索框、code agent 筛选和“推荐 / 系统 / 个人”分组。
- 列表项只展示 avatar initials、名称、用途、绑定 code agent 和状态。
- 移除首屏的角色文件、调用命令、执行目录、MCP 工具等技术细节。
- 点击 agent 后进入详情页，展示调用方式、绑定工具、角色文件、输出证据、可执行范围、可读/可写空间、允许 MCP 工具和记忆写入策略。
- 更新前端测试：确认技术命令默认不在首屏展示，点击 `Frontend Generator` 后才可见。

**验证结果**:
- `cd frontend && npm run typecheck` ✅
- `cd frontend && npm run lint` ✅
- `cd frontend && npm run test` ✅ 12 passed
- `./init.sh` ✅ backend 54 passed, mypy 0 errors, ruff passed, frontend typecheck/lint/test passed

**说明**:
- 本次只修改 `frontend/src/components/assets/AgentsPanel.tsx`、`frontend/src/App.test.tsx`、`feature_list.json`、`progress.md`。
- feat-015 仍保持 `in-progress`，等待独立 Evaluator 判定。

## 2026-05-31: Agents 场景组合与响应式布局改版

**操作**: 根据用户 6 点反馈，继续产品化 Agents 功能：标题文案、彩色图标、详情页信息层级、场景组合、菜单顺序和桌面响应式三栏。

**完成范围**:
- Agents 标题改为 `Agent 资产与边界`，描述强调 space、MCP 工具、证据和个人资产库。
- Agent 图标从素色 initials 改为多彩渐变图标块，按 agent 角色区分视觉。
- 新增开发场景、市场营销场景、研究场景、自定义组合四类场景入口。
- 自定义组合支持勾选 agent，并即时切换到自定义组合视图。
- Agent 详情页调整为成熟产品式分区：适合场景、角色与来源、能力与边界、运行信息；角色文件单独展示。
- 左侧资产菜单顺序调整为 Harness、Agents、Skills、Memory、MCP。
- 主布局在 `lg` 桌面尺寸保持左侧导航、中间内容、右侧边界面板三栏，避免窗口缩小时右侧内容过早消失。
- 扩展前端测试，覆盖菜单顺序、Agents 标题描述、场景入口和角色文件详情。

**验证结果**:
- `cd frontend && npm run typecheck` ✅
- `cd frontend && npm run lint` ✅
- `cd frontend && npm run test` ✅ 12 passed
- `./init.sh` ✅ backend 54 passed, mypy 0 errors, ruff passed, frontend typecheck/lint/test passed

**说明**:
- 本次修改 `frontend/src/App.tsx`、`frontend/src/App.test.tsx`、`frontend/src/components/assets/AgentsPanel.tsx`、`frontend/src/components/layout/LeftSidebar.tsx`、`feature_list.json`、`artifacts/status.md`、`progress.md`。
- feat-015 仍保持 `in-progress`，等待独立 Evaluator 判定。

## 2026-05-31: 移除全局右侧边界面板

**操作**: 根据浏览器评论，直接移除右侧常驻的 `个人数据边界` 面板，避免和 Agent 详情页重复。

**完成范围**:
- `App.tsx` 移除 `RightInspector` import 和渲染。
- 主布局从三栏改为左侧导航 + 主内容两栏。
- MCP 工具测试改为进入 MCP 页面后检查工具和配置。
- 新增测试断言全局右侧边界面板不再常驻展示。

**验证结果**:
- `cd frontend && npm run typecheck` ✅
- `cd frontend && npm run lint` ✅
- `cd frontend && npm run test` ✅ 12 passed
- `./init.sh` ✅ backend 54 passed, mypy 0 errors, ruff passed, frontend typecheck/lint/test passed

**说明**:
- 本次只修改 `frontend/src/App.tsx`、`frontend/src/App.test.tsx`、`progress.md`。

## 2026-05-31: 左上角统一 Space 切换器

**操作**: 根据浏览器评论，将 personal/project 空间从左侧常驻列表改为左上角统一切换入口，并保留新增项目空间动作。

**完成范围**:
- 左侧 Spaces 区改为单个当前 Memory Space 切换器。
- 切换器显示当前 Personal 或项目空间，点击后弹出 personal/project 列表。
- `+` 新增项目空间按钮放在切换器内，不再放在单独的“项目空间”标题行。
- 移除左侧常驻展开的项目空间列表，只保留轻量统计：个人空间与项目空间数量。
- 更新测试：通过切换器打开后查看 Project Atlas，并保留创建项目空间弹窗验证。

**验证结果**:
- `cd frontend && npm run typecheck` ✅
- `cd frontend && npm run lint` ✅
- `cd frontend && npm run test` ✅ 12 passed
- `./init.sh` ✅ backend 54 passed, mypy 0 errors, ruff passed, frontend typecheck/lint/test passed

**说明**:
- 本次只修改 `frontend/src/components/layout/LeftSidebar.tsx`、`frontend/src/App.test.tsx`、`progress.md`。

## 2026-05-31: Space 切换器迁移到顶部栏

**操作**: 根据浏览器评论，将 personal/project 空间切换从左侧栏迁移到顶部 `Cortex` 旁边的空间 badge 位置。

**完成范围**:
- `TopBar` 中的空间 badge 改为全局 Memory Space 切换器。
- 顶部切换器下拉展示 personal/project 空间，并提供 `+ 新建项目空间`。
- 创建项目空间弹窗和 API 调用逻辑上移到 `App.tsx`，不再由左侧栏负责。
- `LeftSidebar` 移除 Spaces 区，只保留 Assets 导航。
- 更新测试：通过顶部切换器查看 Project Atlas 和创建项目空间。

**验证结果**:
- `cd frontend && npm run typecheck` ✅
- `cd frontend && npm run lint` ✅
- `cd frontend && npm run test` ✅ 12 passed
- `./init.sh` ✅ backend 54 passed, mypy 0 errors, ruff passed, frontend typecheck/lint/test passed

**说明**:
- 本次修改 `frontend/src/App.tsx`、`frontend/src/App.test.tsx`、`frontend/src/components/layout/TopBar.tsx`、`frontend/src/components/layout/LeftSidebar.tsx`、`progress.md`。

## 2026-05-31: feat-015 Agent 模块收尾与 Evaluator PASS

**操作**: 根据“页面有问题”的反馈，继续收敛 Agent 模块，让它更像知识工作者的个人 AI 工作角色资产库，而不是技术运行面板。

**完成范围**:
- Agent 首页标题改为 `Agent 工作角色库`，文案聚焦知识工作者、工作价值、场景、输出和边界。
- 图标从字母 initials 进一步改为彩色渐变符号图标，增强辨识度。
- 首页筛选区域改为可换行布局，避免浏览器缩小时控件挤压或内容消失。
- 自定义组合默认折叠，只保留轻量摘要和“编辑组合”入口，减少首屏技术配置感。
- Agent 详情页新增角色文件真实内容预览，由后端读取本地 `agency-agents` 角色文件片段返回。
- 后端 `AgentAssetResponse` 新增 `role_file_excerpt` 字段，详情页展示角色文件路径、摘要和预览。
- 独立 Evaluator 已运行并判定 feat-015 PASS，`feature_list.json` 已标记 `done`。

**验证结果**:
- `cd frontend && npm run typecheck` ✅
- `cd frontend && npm run test` ✅ 12 passed
- `backend/.venv/bin/python -m pytest backend/tests/unit/test_agent_service.py backend/tests/integration/test_agents_api.py -v --tb=short` ✅ 11 passed
- `./init.sh` ✅ backend 65 passed, mypy 0 errors, ruff passed, frontend typecheck/lint/test 12 passed
- `backend/.venv/bin/python -m pytest tests/e2e/ -v --tb=short` ✅ 64 passed
- `backend/.venv/bin/python -m agents --agent evaluator feat-015` ✅ Evaluator PASS（9/9 验收标准全部通过）

**说明**:
- 本次修改 `frontend/src/components/assets/AgentsPanel.tsx`、`frontend/src/api/agents.ts`、`frontend/src/App.test.tsx`、`backend/src/api/v1/agents.py`、`backend/src/api/v1/schemas.py`、`backend/src/services/agent_service.py`、`feature_list.json`、`artifacts/feedback.md`、`artifacts/status.md`、`progress.md`。
- 当前浏览器里如仍显示旧页面，主要原因可能是 5173/8000 仍由旧 dev server 进程提供，需要重启前后端服务。

## 2026-05-31: 补充 Agent 模块需求规格文档

**操作**: 将对话中形成的《Cortex Agent 模块需求与数据模型规格》补充为项目内独立规格文档。

**完成范围**:
- 新增 `docs/specs/Cortex-Agent模块需求与数据模型规格.md`。
- 文档包含 Summary、业务场景与用户故事、功能清单、数据模型、API、验收标准和 Assumptions。

**验证结果**:
- `rg "Cortex Agent 模块需求与数据模型规格|AgentMemoryCandidate" docs/specs` ✅ 可检索到新文档。

## 2026-05-31: 修复窄宽度左侧导航与 Agent 筛选栏

**操作**: 根据浏览器反馈，修复聊天框缩小时左侧导航消失的问题，并收敛 Agent 首页筛选栏的信息表达。

**完成范围**:
- 主布局从 `lg` 才显示左侧导航改为所有宽度保留左侧导航。
- 窄宽度下左侧导航自动变成 56px 图标栏，`sm` 以上恢复文字标签。
- Agent 筛选栏缩小高度和宽度，搜索框不再占满整行。
- 筛选默认项从多个模糊的 `全部` 改为 `全部工具`、`全部来源`、`全部输出`。
- 场景重置按钮从 `全部场景` 改为 `清除场景`，避免和筛选项混淆。

**验证结果**:
- `cd frontend && npm run typecheck` ✅
- `cd frontend && npm run lint` ✅
- `cd frontend && npm run test` ✅ 12 passed
- `./init.sh` ✅ backend 65 passed, mypy 0 errors, ruff passed, frontend typecheck/lint/test 12 passed

## 2026-05-31: 新增 Agent 工作流编排画布需求

**操作**: 根据用户提出的“拖拉拽工作流编排，可以设置不同场景下的不同 agent 工作流程”，将该需求加入 roadmap 和 Agent 规格文档。

**完成范围**:
- `feature_list.json` 新增 `feat-023 Agent 工作流编排画布`。
- 该能力定位为 `P1_differentiator`，依赖 `feat-015`。
- 明确与现有 `AgentScenario` 不重复：`AgentScenario` 是业务场景，`AgentWorkflow` 是场景下的可视化编排层。
- MVP 边界明确为线性拖拽编排 + 执行计划，不做条件分支、并行 DAG、定时触发或完整自动执行 runtime。
- `docs/specs/Cortex-Agent模块需求与数据模型规格.md` 补充 AgentWorkflow、AgentWorkflowNode、AgentWorkflowEdge 数据模型和 API 建议。

**验证结果**:
- `backend/.venv/bin/python -m json.tool feature_list.json` ✅
- `rg "Agent 工作流编排画布|AgentWorkflow" feature_list.json docs/specs` ✅

## 2026-06-01: feat-023 Agent 工作流编排画布实现完成

**操作**: 实现 Agent 模块内的场景工作流编排 MVP，并按 harness 流程完成独立 Evaluator 验收。

**完成范围**:
- 后端新增 `AgentWorkflow`、`AgentWorkflowNode`、`AgentWorkflowEdge` 数据模型。
- 后端新增 `/api/v1/agent-workflows` CRUD、按 `scenario_id` 查询、默认场景工作流生成和 `/plan` 执行计划接口。
- 前端 Agents 面板新增“场景工作流”区域：按当前场景加载 workflow、Agent palette 加入步骤、HTML5 拖拽排序、↑/↓ 辅助排序、移除、保存工作流、生成执行计划。
- 顶部筛选区默认收敛为搜索 + `筛选条件`，详细筛选展开后才显示，避免多个“全部”占满首屏。
- 修复单独运行 Evaluator 时没有把指定 feature 验收标准传入 prompt 的 harness 问题。
- 本地 8000 后端已重启到新版代码，浏览器确认 Agent 页面不再出现 `Not Found`，工作流步骤和执行计划均可正常加载。

**验证结果**:
- `backend/.venv/bin/python -m pytest backend/tests/unit/test_agent_service.py backend/tests/integration/test_agents_api.py -v --tb=short` ✅ 16 passed
- `cd backend && .venv/bin/python -m mypy src --strict --no-error-summary` ✅
- `cd backend && .venv/bin/python -m ruff check src tests` ✅
- `cd frontend && npm run typecheck` ✅
- `cd frontend && npm run lint` ✅
- `cd frontend && npm run test` ✅ 12 passed
- `./init.sh` ✅ backend 70 passed, mypy 0 errors, ruff passed, frontend typecheck/lint/test 12 passed
- Browser 验证 ✅ Agent 页面有 `场景工作流`，工作流步骤非 0，执行计划接口返回成功
- `backend/.venv/bin/python -m agents --agent evaluator feat-023` ✅ Evaluator PASS（8/8 验收标准全部通过）
