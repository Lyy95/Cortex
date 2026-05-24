# Cortex — Claude Code 项目配置

## 项目概述
Cortex 是 AI 记忆中枢，通过 MCP 协议为 AI 工具提供有边界的长期记忆存储。
产品定位文档：`PRD/Cortex-产品定位文档-v2.md`

## 首要规则
1. **先读 AGENTS.md** — 所有工作开始前必须读取
2. **先读 artifacts/** — 了解当前 milestone、进度、反馈
3. **遵守角色边界** — 不同 Agent 只能操作指定文件
4. **不自行宣告完成** — 完成标准由 Evaluator 裁定

## 角色体系（基于 agency-agents）
- Planner → `~/agency-agents/project-management/project-manager-senior.md`
- 后端 Generator → `~/agency-agents/engineering/engineering-backend-architect.md`
- 前端 Generator → `~/agency-agents/engineering/engineering-frontend-developer.md`
- Evaluator → `~/agency-agents/engineering/engineering-code-reviewer.md` + `~/agency-agents/testing/testing-evidence-collector.md`
- QA Agent → `~/agency-agents/testing/testing-reality-checker.md`
- 编排者 → `~/agency-agents/specialized/agents-orchestrator.md`

## 技术栈速查
- 后端：Python 3.12 + FastAPI + SQLAlchemy 2.0 (async) + SQLite/PostgreSQL
- 前端：React 18 + TypeScript + Vite + TailwindCSS
- 协议：MCP (Model Context Protocol) Python SDK
- 测试：pytest / vitest

## 验证命令
```bash
# 后端
pytest backend/tests/ -v --tb=short
mypy backend/src --strict --no-error-summary
ruff check backend/src

# 前端
cd frontend && npm run test
cd frontend && npm run typecheck
```

## 关键文件
- `AGENTS.md` — Harness 核心配置（五子系统 + 六角色）
- `feature_list.json` — 功能状态追踪（唯一事实来源）
- `progress.md` — 会话连续性日志
- `init.sh` — 标准启动和验证路径
- `session-handoff.md` — 跨会话交接记录
- `artifacts/plan.md` — 当前开发计划（Planner 输出）
- `artifacts/feedback.md` — Evaluator 反馈
- `artifacts/status.md` — 实时进度
- `artifacts/qa-report.md` — QA 集成测试报告
