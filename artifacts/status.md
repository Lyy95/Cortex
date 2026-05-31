# 当前状态

最后更新：2026-05-31
当前 Milestone：feat-015 Agent 资产模块 — **Evaluator PASS** ✅

## 已完成

- [x] feat-001: 项目环境搭建
- [x] feat-002: Memory Space 数据模型 + CRUD API，QA VERDICT: PASS
- [x] **feat-003**: L2 原始内容存储 + 向量化 ✅ **Evaluator PASS**
- [x] **feat-004**: MCP Server + 4 个工具 ✅ **Evaluator PASS**
- [x] **feat-005**: 前端空间管理页面 ✅ **Evaluator PASS**
- [x] **feat-006**: 前端记忆浏览与语义搜索 ✅ **Evaluator PASS**
- [x] **feat-007**: 本地 SQLite 模式 ✅ **Evaluator PASS**
- [x] **feat-008**: 端到端集成验证 ✅ **Evaluator PASS**
- [x] **feat-015**: Agent 资产与权限轻量面板 ✅ **Evaluator PASS**（9/9 验收标准全部通过）

## 验证证据

- **代码审查**: Agent 数据模型/Service/API/前端面板全部完整，架构合规
- **pytest (backend)**: 65 passed（新增 5 unit + 6 integration agent 测试）
- **mypy --strict**: 0 errors（cd backend && mypy src）
- **ruff check**: All passed
- **frontend typecheck/lint/test**: 0 errors, 12 passed
- **E2E**: 64 passed（Memory/MCP/Space 生命周期与隔离验证）
- **旧式查询**: 0 matches（全 SQLAlchemy 2.0 select() 风格）
- **验收标准**: 9/9 全部通过 ✅

## feat-015 本轮证据

- 后端新增 AgentAsset/AgentPermissionPolicy/AgentScenario/AgentScenarioStep/AgentRun/AgentMemoryCandidate 数据模型
- 后端新增 /api/v1/agents、/agents/{id}、/agents/sync-local、/agent-scenarios、/agent-runs、/agent-memory-candidates 等 REST API
- 前端 Agents 面板改为 API 驱动的资产库：首页场景/筛选/列表，详情页角色文件/边界/调用轨迹/候选记忆
- 详情页新增本地角色文件预览；首页收敛为更简洁的工作角色库，自定义组合默认折叠，避免首屏像技术配置台
- 支持本地 agency-agents 同步、系统预设场景、自定义组合保存、调用轨迹归档、候选记忆确认写入
- `./init.sh` ✅ backend 65 passed, mypy 0 errors, ruff passed, frontend typecheck/lint/test 12 passed
- `backend/.venv/bin/python -m pytest tests/e2e/ -v --tb=short` ✅ 64 passed
- **Evaluator verdict**: PASS（9/9 验收标准全部通过，artifacts/feedback.md 记录）

## 当前风险

- 已完成的 feat-001 至 feat-008 无 blocking 风险。所有既有验收标准全部满足。
- feat-009 个人数据资产工作台信息架构仍需要独立 Evaluator 判定。
- feat-010 至 feat-014 是必须可用的 P0：Memory 工作台、MCP 接入、个人数据边界提示、导出/销毁基础版、本地状态页。
- feat-016/feat-017 是轻量可见的 P0：Skill 面板、Harness 证据面板。
- 前端设计规范已沉淀到 `docs/specs/Cortex-个人AI数据资产控制台设计规范.md`。
