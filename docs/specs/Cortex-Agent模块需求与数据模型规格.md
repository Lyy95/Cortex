# Cortex Agent 模块需求与数据模型规格

## Summary

Agent 模块不应先做成“技术运行面板”，而应做成知识工作者的“个人 AI 工作角色资产库”。用户首先关心：这个 Agent 能帮我完成什么工作、适合什么场景、会产出什么、能读写哪些个人数据、是否可信、用过之后沉淀了什么。

默认边界：先面向个人用户；团队协作暂不做。v1 以 Agent 资产管理、场景组合、详情解释、调用记录和记忆候选沉淀为核心，不在应用内直接实现完整 Agent runtime。

## 业务场景与用户故事

### 1. 研究场景

用户想调研一个主题时，可以选择“研究场景”，组合 Researcher、Evidence Collector、Writer 等 Agent，输入问题或资料，产出研究摘要、证据列表、后续问题，并把可复用结论作为候选记忆写入指定空间。

### 2. 开发场景

用户做产品或代码任务时，可以选择 Planner、Frontend Generator、Backend Generator、Evaluator、QA Agent 等角色，看到每个 Agent 绑定的是 Claude Code、Codex 还是 Kimi Code，以及角色文件、可访问空间、最近调用记录和产出证据。

### 3. 写作与表达场景

用户想把零散想法变成文章、PRD、报告或邮件时，可以选择 Writer / Editor / Style Coach Agent。Agent 应展示适合的输入、典型输出、风格偏好来源，以及是否会读取个人长期偏好记忆。

### 4. 项目管理场景

用户管理一个项目空间时，可以使用 Planner / Risk Reviewer / Handoff Writer，把需求拆为 milestone、验收标准、风险、交接记录。写入记忆时必须明确写入当前项目空间，不污染个人空间。

### 5. 客户/主题空间场景

知识工作者可能同时服务不同客户、研究不同主题。Agent 必须清楚显示“当前只读取哪个 space”，避免跨客户、跨项目错误调用资料。

### 6. 个人 Agent 组合场景

用户可以创建自己的场景组合，例如“我的产品开发流”“我的研究写作流”“我的市场分析流”，选择 Agent 顺序、默认输入、输出目标和记忆写入策略。

## 功能清单

### 1. Agent 资产首页

以简洁卡片或列表展示 Agent。首页只显示名称、角色价值、适用场景、输出类型、绑定 code agent、状态和最近使用，不展示过多技术字段。

### 2. Agent 搜索与筛选

支持按场景、输出类型、绑定工具、状态、来源筛选。例如：开发、研究、营销、写作、自定义；Claude Code、Codex、Kimi Code；系统 Agent、本地 agency-agents、用户自建。

### 3. Agent 详情页

详情页必须展示：角色定位、适用场景、典型输入、典型输出、角色文件路径、角色文件内容摘要、绑定 code agent、可读取空间、可写入空间、允许调用的 MCP 工具、最近运行记录、产出证据和记忆写入策略。

### 4. 场景组合

提供系统预设场景：开发、研究、市场营销、写作/知识整理。用户可以新建自定义场景，选择多个 Agent，定义顺序、交接物、默认输出和记忆写入位置。

### 5. Agent 工作流编排画布（P1 增强）

在场景组合之上增加可视化编排能力。用户可以为开发、研究、市场营销、写作等不同场景配置不同 Agent 工作流程，把 Agent 拖拽到流程中，调整顺序，并为每一步定义输入、输出、交接物、目标 space 和候选记忆策略。

MVP 只做线性流程编排和执行计划，不做完整 runtime。条件分支、并行 DAG、定时触发、自动连续执行、团队审批和复杂低代码平台均延后。

工作流与现有场景关系：

- `AgentScenario` 表示业务场景，例如开发、研究、市场营销、写作。
- `AgentWorkflow` 表示某个场景下的一套可视化流程。
- `AgentWorkflowNode` 表示流程中的 Agent 步骤。
- `AgentWorkflowEdge` 表示步骤之间的交接关系。
- `AgentRun` 继续表示外部执行后归档的调用轨迹。

### 6. 调用轨迹

记录 Agent 被谁调用、在哪里调用、绑定哪个 code agent、开始/结束时间、输入摘要、输出摘要、产物路径、工具调用、失败原因和可沉淀记忆。调用轨迹属于 L3 原始记录，不自动变成长期记忆。

### 7. 记忆候选写入

Agent 输出可以生成“候选记忆”，用户确认后才能写入 Memory Space。候选记忆必须显示来源 Agent、来源 run、目标 space、内容、标签和置信说明。

### 8. 本地 agency-agents 集成

扫描或导入本地 `~/agency-agents/` 的角色文件，把角色注册为 Cortex Agent Asset。详情页展示角色文件路径、来源仓库/目录、最近同步时间，以及它被哪些场景或流程引用。

### 9. 权限与边界

每个 Agent 必须有明确的读取空间、写入空间、允许 MCP 工具和写入确认策略。默认只能读取当前 space，写入长期记忆必须用户确认。

## 数据模型设计

### `AgentAsset`

表示一个可被用户理解和复用的 Agent 资产。

字段包括：`id`、`slug`、`name`、`description`、`value_prop`、`avatar/icon`、`source_type`、`source_path`、`role_file_path`、`role_file_summary`、`bound_code_agent`、`status`、`categories`、`scenario_tags`、`input_types`、`output_types`、`version`、`created_at`、`updated_at`。

### `AgentPermissionPolicy`

表示 Agent 的数据边界。

字段包括：`agent_id`、`readable_space_policy`、`writable_space_policy`、`allowed_mcp_tools`、`requires_memory_confirmation`、`cross_space_read_allowed=false`、`notes`。

### `AgentScenario`

表示一个场景组合。

字段包括：`id`、`name`、`description`、`scenario_type`、`owner_space_id`、`is_system_preset`、`default_input_sources`、`default_output_type`、`memory_write_policy`、`created_at`、`updated_at`。

### `AgentScenarioStep`

表示场景中的 Agent 编排顺序。

字段包括：`scenario_id`、`agent_id`、`step_order`、`handoff_contract`、`expected_output`、`required=false`。

### `AgentWorkflow`

表示一个场景下的可视化 Agent 工作流。

字段包括：`id`、`scenario_id`、`name`、`description`、`layout_mode=linear|canvas`、`is_default`、`status`、`version`、`memory_write_policy`、`created_at`、`updated_at`。

### `AgentWorkflowNode`

表示工作流画布中的一个 Agent 节点。

字段包括：`id`、`workflow_id`、`agent_id`、`node_order`、`x`、`y`、`input_contract`、`output_contract`、`readable_space_policy`、`writable_space_policy`、`memory_candidate_policy`、`config`。

### `AgentWorkflowEdge`

表示工作流节点之间的交接关系。

字段包括：`id`、`workflow_id`、`source_node_id`、`target_node_id`、`handoff_contract`、`condition`。

### `AgentRun`

表示一次 Agent 调用轨迹。

字段包括：`id`、`space_id`、`agent_id`、`scenario_id`、`bound_code_agent`、`trigger_source`、`status`、`input_summary`、`output_summary`、`artifact_refs`、`tool_call_refs`、`started_at`、`ended_at`、`error_message`。

### `AgentMemoryCandidate`

表示一次调用后产生的候选记忆。

字段包括：`id`、`run_id`、`target_space_id`、`content`、`metadata`、`tags`、`confidence`、`status=pending|accepted|rejected`、`reviewed_at`、`created_at`。

## API / Interface

最小后端接口：

- `GET /api/v1/agents`：获取 Agent 列表，支持场景、状态、绑定工具筛选。
- `GET /api/v1/agents/{id}`：获取 Agent 详情、角色文件摘要、权限边界和最近调用。
- `GET /api/v1/agent-scenarios`：获取系统和用户自定义场景。
- `POST /api/v1/agent-scenarios`：创建自定义场景组合。
- `GET /api/v1/agent-workflows`：按 scenario 查询工作流列表。
- `POST /api/v1/agent-workflows`：创建工作流。
- `GET /api/v1/agent-workflows/{id}`：获取工作流、节点、连接和执行计划。
- `PUT /api/v1/agent-workflows/{id}`：更新工作流元信息、节点配置和节点顺序。
- `POST /api/v1/agent-workflows/{id}/plan`：生成可读执行计划，不直接执行 Agent。
- `GET /api/v1/agent-runs`：按 space、agent、scenario 查询调用轨迹。
- `POST /api/v1/agent-runs`：记录一次外部 Agent 调用结果。
- `POST /api/v1/agent-memory-candidates/{id}/accept`：确认写入长期记忆。
- `POST /api/v1/agent-memory-candidates/{id}/reject`：拒绝候选记忆。
- `POST /api/v1/agents/sync-local`：同步本地 agency-agents 角色文件。

## 验收标准

1. 用户能在 Agent 首页快速判断每个 Agent “适合做什么”，而不是只看到技术字段。
2. 用户点击 Agent 后，能看到角色文件、能力、边界、绑定 code agent、最近调用和输出证据。
3. 用户能按开发、研究、市场营销、写作等场景浏览 Agent，并创建自定义组合。
4. 每次 Agent 调用都能归档到指定 Memory Space，不发生跨空间混淆。
5. Agent 输出不会自动污染长期记忆，必须经过候选记忆确认流程。
6. 本地 agency-agents 的角色文件可以被识别为 Agent 资产，并展示来源路径。
7. 默认个人优先，不出现团队协作、组织权限、多人审批等 v1 之外的功能。
8. 用户可以为不同场景保存不同 Agent 工作流，并通过拖拽调整线性顺序。
9. 工作流节点必须展示 Agent、绑定 code agent、输入输出、交接物、目标 space 和记忆策略。
10. 工作流 MVP 只生成执行计划，不自动连续运行 Claude Code / Codex / Kimi Code。

## Assumptions

- v1 不直接在 Cortex 内执行 Claude Code / Codex / Kimi Code，只管理 Agent 资产、场景、边界和调用记录。
- 团队空间、Agent 市场、复杂工作流引擎暂不做。
- Agent 的首要表达方式是“工作价值 + 场景 + 输出 + 边界”，技术细节放到详情页。
- Agent 工作流编排属于 P1 增强，复用 `AgentScenario` 和 `AgentRun`，不替代现有 Agent 资产库。
