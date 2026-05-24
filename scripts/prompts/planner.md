# Planner Prompt 模板

读取 AGENTS.md，然后作为 Planner，把以下需求分解成结构化的开发计划，
写入 artifacts/plan.md。

【本期需求】
{在此描述需求}

【plan.md 格式要求】
每个 milestone 包含：
- milestone_id（M1、M2……）
- 标题（一句话）
- 负责 Generator（后端/前端/MCP）
- 具体任务列表
- acceptance_criteria（每条必须可用命令或人工操作验证）
- 不在本期范围的内容

【约束】
- 后端、前端、MCP milestone 分开
- 每个 milestone 不超过 4 小时工作量
- acceptance_criteria 必须具体，禁止写"代码质量好"这种无法验证的描述
