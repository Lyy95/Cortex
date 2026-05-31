---
verdict: PASS
milestone: feat-015

## 我的验证方案（看代码前设计的）

**验证范围**：feat-015 Agent 资产与权限轻量面板

### 第一层：后端代码审查
- 逐文件审查 agent 数据模型 (`backend/src/models/agent.py`)
- 审查 agent service 层 (`backend/src/services/agent_service.py`)
- 审查 agent API 路由 (`backend/src/api/v1/agents.py`)
- 审查 API schemas (`backend/src/api/v1/schemas.py`)
- 审查 main.py 异常处理器注册
- 审查 router 注册

### 第二层：前端代码审查
- 审查 Agents 面板组件 (`frontend/src/components/assets/AgentsPanel.tsx`)
- 审查前端 API 封装 (`frontend/src/api/agents.ts`)
- 审查 LeftSidebar 导航集成 (`frontend/src/components/layout/LeftSidebar.tsx`)
- 审查 App.tsx 面板路由
- 审查前端测试 (`frontend/src/App.test.tsx`) 中 Agent 相关断言

### 第三层：全局约束检查
- SQLAlchemy 2.0 async (无 `session.query()`) — 检查 agent 相关文件
- API handler → service 层
- 类型注解完整性
- 无硬编码配置

### 第四层：验证命令执行
```bash
pytest backend/tests/ -v --tb=short          # 后端测试
cd backend && mypy src --strict              # 类型检查
ruff check backend/src backend/tests         # 代码风格
cd frontend && npm run typecheck && npm run lint && npm run test  # 前端
rg "Session\.query|session\.query" backend/src backend/tests    # 旧式查询
```

## 逐条验证结果

### AC #1：左侧或主区存在 Agents 资产入口
| 结果 | 证据 |
|------|------|
| ✅ **PASS** | `LeftSidebar.tsx` 的 ASSETS 数组包含 `{ key: "agents", label: "Agents", icon: 🤖, v1Only: true }`。`App.tsx` line 217 在 `activeAsset === "agents"` 时渲染 `<AgentsPanel />`。测试 line 523 验证点击 "Agents" 后出现相关 UI。 |

### AC #2：Agent 首页以简洁卡片/列表展示工作价值、适用场景、输出类型、绑定 code agent、状态和最近调用
| 结果 | 证据 |
|------|------|
| ✅ **PASS** | `AgentListItem` 展示 name、value_prop、output_types（最多 3 个标签）、bound_code_agent (Badge)、source_type (Badge)、status、最近运行时间。ScenarioCard 在顶部展示场景卡片。测试 line 524-534 验证首页内容。 |

### AC #3：支持按场景、输出类型、绑定工具和来源筛选 Agent
| 结果 | 证据 |
|------|------|
| ✅ **PASS** | 搜索输入框 (query)、code agent 筛选 dropdown (bound_code_agent)、来源筛选 dropdown (source_type)、输出类型筛选 dropdown (output_types)、场景卡片选择 + "全部场景" 按钮。所有筛选在 `visibleAgents` useMemo 中组合生效。 |

### AC #4：Agent 详情展示角色文件路径、角色摘要、典型输入输出、可读/可写边界、MCP 工具权限、最近调用和候选记忆
| 结果 | 证据 |
|------|------|
| ✅ **PASS** | `AgentDetail` 组件展示：角色文件路径 (role_file_path)、角色摘要 (role_file_summary) + 文件预览 (role_file_excerpt)、典型输入输出 (input_types/output_types 的 TagList)、可读/可写边界 (readable_space_policy / writable_space_policy)、允许 MCP 工具 (allowed_mcp_tools 的 TagList)、最近调用 (recent_runs 的 trigger_source/status/output_summary/artifact_refs/tool_call_refs)、候选记忆 (candidatesByRun)。测试 line 536-548 验证详情页内容。 |

### AC #5：提供开发、研究、市场营销、写作/知识整理系统场景，并支持用户保存自定义 Agent 组合
| 结果 | 证据 |
|------|------|
| ✅ **PASS** | `agent_service.py` 中 `SCENARIO_SEEDS` 定义 4 个系统场景：development、research、marketing、writing。前端 ScenarioCard 渲染所有场景。"自定义组合" 区域支持勾选 Agent checkbox → 保存我的 Agent 组合 → 调用 `POST /agent-scenarios`。测试 line 528-531 验证场景展示。 |

### AC #6：后端提供 AgentAsset、AgentScenario、AgentRun、AgentMemoryCandidate 数据模型和 REST API
| 结果 | 证据 |
|------|------|
| ✅ **PASS** | 数据模型：`AgentAsset`、`AgentPermissionPolicy`、`AgentScenario`、`AgentScenarioStep`、`AgentRun`、`AgentMemoryCandidate`。REST API：`GET/POST /api/v1/agents`、`GET /api/v1/agents/{id}`、`POST /api/v1/agents/sync-local`、`GET/POST /api/v1/agent-scenarios`、`GET/POST /api/v1/agent-runs`、`GET /api/v1/agent-memory-candidates`、`POST /api/v1/agent-memory-candidates/{id}/accept`、`POST /api/v1/agent-memory-candidates/{id}/reject`。测试覆盖：5 unit + 6 integration。 |

### AC #7：本地 agency-agents 角色文件可以同步为 Cortex Agent Asset
| 结果 | 证据 |
|------|------|
| ✅ **PASS** | `sync_local_agents()` 从 `settings.agency_agents_path`（默认 `~/agency-agents`）读取 AGENT_SEEDS 中定义的角色文件摘要（`_role_file_summary()` 读取文件前 4 行非空内容），创建/更新 AgentAsset + AgentPermissionPolicy + AgentScenario + AgentScenarioStep 记录。API: `POST /api/v1/agents/sync-local`。测试: `test_sync_local_agents_seeds_assets_and_scenarios` 通过。 |

### AC #8：明确标注 v1 不执行 Agent，只登记资产、边界、场景和外部调用轨迹
| 结果 | 证据 |
|------|------|
| ✅ **PASS** | LeftSidebar 中 Agents 导航项显示 "v1 only" badge。首页描述语："面向知识工作者管理可复用的 AI 工作角色"。详情页空状态："还没有调用轨迹。外部 Agent 执行后会归档到这里。" 首页不展示执行命令（测试 line 534 验证 `python -m agents...` 在列表中不出现），仅在详情页展示为已有调用证据。信息架构整体传达资产管理语义，非执行平台。 |

### AC #9：Agent 写入长期记忆必须经过用户确认
| 结果 | 证据 |
|------|------|
| ✅ **PASS** | `AgentPermissionPolicy.requires_memory_confirmation` 默认 `True`（model line 58-60），所有 seeded agents 均为 `True`（service line 486/495）。`AgentMemoryCandidate` 模型需要显式 `accept`/`reject` 后才能写入 memory。`accept_memory_candidate()`（service line 799-822）先确认用户操作后才调用 `memory_service.create_memory()`。前端详情页显示 "长期记忆写入需用户确认"（panel line 308-310）。测试 line 544 验证该文案存在。 |

## 命令输出摘要

### pytest（backend 65 passed）
```
tests/unit/test_agent_service.py .....         (5 passed)  ← 新增
tests/integration/test_agents_api.py ......    (6 passed)  ← 新增
tests/unit/test_memory_model.py .....          (5)
tests/unit/test_memory_service.py .......      (7)
tests/unit/test_space_model.py ....            (4)
tests/unit/test_space_service.py ........      (8)
tests/unit/test_embedding_service.py .....     (5)
tests/unit/test_exceptions.py ...              (3)
tests/unit/test_config.py ..                   (2)
tests/unit/test_mcp_tools.py ...               (3)
tests/integration/test_memories_api.py ....... (7)
tests/integration/test_spaces_api.py ......... (9)
============================== 65 passed in 1.20s ====
```

### mypy --strict（cd backend && mypy src）
```
0 errors (exit 0)
```

### ruff check
```
backend/src/  → All checks passed!
backend/tests/ → All checks passed!
```

### frontend typecheck / lint / test
```
tsc --noEmit      → 0 errors (exit 0)
eslint src/       → 0 errors (exit 0)
vitest run        → 1 file, 12 tests passed (217ms)
```

### 旧式查询检查
```
rg "Session\.query|session\.query" backend/src backend/tests → 无匹配
```

## verdict 理由

**PASS** — 全部 9 条 acceptance_criteria 满足。

### 业务逻辑验证
1. **Agent 资产模型完整**：AgentAsset + PermissionPolicy + Scenario + ScenarioStep + Run + MemoryCandidate 覆盖资产登记、边界、场景、调用轨迹和候选记忆全链路。
2. **本地 agency-agents 同步**：支持从 `~/agency-agents` 读取角色文件摘要，创建 9 个预设 Agent（Planner/Frontend Generator/Backend Generator/Evaluator/QA/UI Designer/Product Manager/Researcher/Writer/Marketing Strategist）。
3. **场景组合**：4 个系统预设场景（开发/研究/市场营销/写作）+ 用户自定义组合保存。
4. **写入确认流**：候选记忆 → 用户确认/拒绝 → 写入 Memory Space 的完整流程，不绕过 space 隔离。
5. **Agent 资产 UI**：API 驱动的前端 Agents 面板，首页筛选 + 列表 + 场景入口，详情页角色文件、边界、调用证据和候选记忆。

### 架构合规
- **SQLAlchemy 2.0 async**：全 `select()` 风格，0 处旧式查询
- **Service 层隔离**：API handler 调用 service 层，不直接写 SQL
- **异常处理**：4 个 Agent 专用异常类（AgentNotFoundError、AgentScenarioNotFoundError、AgentRunNotFoundError、AgentMemoryCandidateNotFoundError）+ main.py 异常处理器
- **配置管理**：`agency_agents_path` 通过 Pydantic settings 管理
- **类型注解**：全函数有类型注解

### 测试覆盖
- **Unit (5)**: role file summary 读取、sync local agents、自定义场景、agent run + memory candidate、候选记忆确认写入 memory
- **Integration (6)**: list agents auto-seed、get agent by slug、scenarios include steps、custom scenario、create run + candidate、accept candidate → memory
- **Frontend (12)**: 覆盖 Agents 页面导航、场景展示、筛选、详情页角色文件/边界/工具/候选记忆、返回列表

### 代码质量评价
- **代码质量**: 良好 — 语义化命名、模块化清晰、async/await 正确、异常处理统一
- **测试覆盖**: 良好 — 11 条新增测试覆盖 service + API 正向和部分错误路径
- **架构合规**: 全部绿色 — SQLAlchemy 2.0 async、service 层隔离、类型注解完整
- **无回归**: 既有 54 条 backend 测试 + 8 条 frontend 测试全部通过

## 修复建议

当前全部验收标准满足，以下为可选改进建议（非 blocking）：

### 🟡 建议改

1. **Agent 筛选「场景类型」的前端交互**：当前场景筛选通过 ScenarioCard 点击切换 `selectedScenarioId`，若想回到「全部」需点「全部场景」按钮。可考虑点击同一场景卡片可取消选中态。

2. **自定义组合的持久化**：保存自定义组合后刷新即选中，但页面刷新需重新选择。当前无服务端保存用户偏好，长期高频使用建议做持久化。

3. **`requires_memory_confirmation` DB 层默认值**：当前默认值只在 Python 模型层 (`default=True`)，建议加 `server_default` 避免 SQL 直接写入时的 NULL 问题。

### 💭 值得注意

1. **mypy 的 "Source file found twice" 警告**：仅在从项目根目录运行 `mypy backend/src` 时出现，`cd backend && mypy src` 无问题。此配置级误报已知存在于 pyproject.toml 的 mypy_path 设置中。
2. **未提交代码**：feat-015 代码当前为 uncommitted 状态。建议 PASS 后尽快提交。
