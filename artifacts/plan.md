# Cortex 开发计划
current_milestone: M0（待 Planner 初始化）

## Milestone 列表

（由 Planner 填写后生效。每个 milestone 包含：milestone_id、标题、负责 Generator、任务列表、acceptance_criteria、不在本期范围的内容。）

---

## Planner 使用说明

> Planner 角色基于 agency-agents 的 `project-manager-senior`（`~/agency-agents/project-management/project-manager-senior.md`）

填写本文件时，每个 milestone 必须包含：

```
## M{N}：{标题}（{负责 Generator}）
负责 Generator：后端 Generator / 前端 Generator / MCP Generator
任务：
- {具体任务 1}
- {具体任务 2}

acceptance_criteria:
- {可用命令或人工操作验证的具体条件 1}
- {可用命令或人工操作验证的具体条件 2}

不在本期范围：{明确列出}
```

**约束**：
- 后端、前端、MCP milestone 分开
- 每个 milestone 不超过 4 小时工作量
- acceptance_criteria 必须具体，禁止写"代码质量好"这种无法验证的描述
- 直接引用 PRD 原文需求，不自行添加 PRD 之外的功能
