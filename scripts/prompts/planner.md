# Planner Prompt 模板
# 角色：project-manager-senior（~/agency-agents/project-management/project-manager-senior.md）

先阅读 ~/agency-agents/project-management/project-manager-senior.md 了解你的角色。
然后阅读 AGENTS.md，作为 Planner，把以下需求分解成结构化的开发计划，
写入 artifacts/plan.md。

【本期需求】
{在此描述需求}

【参考产品文档】
- PRD/Cortex-产品定位文档-v2.md（产品定位和架构）
- PRD/Cortex-MVP-PRD-5天版.md（MVP 范围）

【plan.md 格式要求】
每个 milestone 包含：
- milestone_id（M1、M2……）
- 标题（一句话）
- 负责 Generator（后端 / 前端 / MCP）
- 具体任务列表
- acceptance_criteria（每条必须可用命令或人工操作验证）
- 不在本期范围的内容

【约束】
- 后端、前端、MCP milestone 分开
- 每个 milestone 不超过 4 小时工作量
- acceptance_criteria 必须具体，禁止写"代码质量好"这种无法验证的描述
- 直接引用 PRD 原文需求，不自行添加 PRD 之外的功能
