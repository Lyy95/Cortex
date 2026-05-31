# 当前状态

最后更新：2026-05-31
当前 Milestone：feat-015 Agent 资产模块实现完成一轮，等待独立 Evaluator 判定

## 已完成

- [x] feat-001: 项目环境搭建
- [x] feat-002: Memory Space 数据模型 + CRUD API，QA VERDICT: PASS
- [x] **feat-003**: L2 原始内容存储 + 向量化 ✅ **Evaluator PASS**
- [x] **feat-004**: MCP Server + 4 个工具 ✅ **Evaluator PASS**
- [x] **feat-005**: 前端空间管理页面 ✅ **Evaluator PASS**
- [x] **feat-006**: 前端记忆浏览与语义搜索 ✅ **Evaluator PASS**
- [x] **feat-007**: 本地 SQLite 模式 ✅ **Evaluator PASS**
- [x] **feat-008**: 端到端集成验证 ✅ **Evaluator PASS**
- [x] **Evaluator verdict**: PASS（48/48 验收标准全部通过）

## 验证证据

- **代码审查**: 全部 6 个 milestone 代码完整，架构合规
- **./init.sh** ✅: backend pytest 54 passed, mypy 0 errors, ruff all passed, frontend typecheck/lint/test 全部通过
- **E2E**: 64 passed (完整生命周期 + MCP 工具 + 空间隔离 + 跨组件一致性)
- **旧式查询**: 0 matches（全 SQLAlchemy 2.0 select() 风格）
- **全局约束**: 7/7 全部通过

## 当前风险

- 已完成的 feat-001 至 feat-008 无 blocking 风险。所有既有验收标准全部满足。
- 新增个人优先 roadmap：feat-009 至 feat-022，其中 P0_core 分为“必须可用”和“轻量可见”。
- 当前最高优先级：feat-009 个人数据资产工作台信息架构，需要独立 Evaluator 按新验收标准确认。
- feat-009 前端 Generator 实现已完成并通过 `./init.sh`，但尚未由独立 Evaluator 判定 PASS。
- feat-015 Agent 资产模块已从静态前端面板推进为后端模型/API + 前端资产库：AgentAsset、权限策略、场景组合、调用轨迹、候选记忆、本地 agency-agents 同步均已实现一轮，仍需独立 Evaluator 判定。
- feat-010 至 feat-014 是必须可用的 P0：Memory 工作台、MCP 接入、个人数据边界提示、导出/销毁基础版、本地状态页。
- feat-015 至 feat-017 是轻量可见的 P0：Agent 面板、Skill 面板、Harness 证据面板，不做完整平台。
- 前端设计规范已沉淀到 `docs/specs/Cortex-个人AI数据资产控制台设计规范.md`，后续 UI 实现应按该规范执行。
- PRD/SOP 已迁移到 `docs/PRD/` 与 `docs/SOP/`；`.codex/agents/` 配置已纳入仓库以便后续 Codex 子 Agent 调度。

## feat-015 本轮证据

- 后端新增 `/api/v1/agents`、`/api/v1/agent-scenarios`、`/api/v1/agent-runs`、`/api/v1/agent-memory-candidates` 等接口。
- 前端 Agents 面板展示工作价值、场景、输出类型、绑定 code agent、来源、角色文件、边界、调用轨迹和候选记忆。
- `./init.sh` ✅ backend 65 passed, mypy 0 errors, ruff passed, frontend typecheck/lint/test 12 passed。
- `backend/.venv/bin/python -m pytest tests/e2e/ -v --tb=short` ✅ 64 passed。
- 浏览器插件因安全策略拒绝自动控制 `http://127.0.0.1:5173`，未产出自动浏览器截图。
