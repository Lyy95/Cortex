# Cortex 开发计划 — feat-003 至 feat-008 收尾验收

current_milestone: feat-003-to-feat-008-verification

## 范围

按 `feature_list.json` 依赖顺序完成并验证：

- feat-003: L2 原始内容存储 + 向量化
- feat-004: MCP Server + 4 个工具
- feat-005: 前端空间管理页面
- feat-006: 前端记忆浏览与搜索
- feat-007: 本地 SQLite 模式
- feat-008: 端到端集成验证

## 全局约束

- 后端使用 SQLAlchemy 2.0 async，禁止 `Session.query()` / `session.query()`
- API handler 不直接写 SQL，必须通过 service 层
- Memory Space 查询和 memory/search 均不得跨空间
- MCP 工具必须显式传 `space`
- 配置不得硬编码，必须通过 `core/config.py` 或环境变量
- 前端 API 调用统一放在 `frontend/src/api/`
- 标准启动路径 `./init.sh` 必须全绿

## M1 — feat-003 L2 原始内容存储 + 向量化

负责 Generator：后端

### acceptance_criteria

- `backend/src/models/memory.py` 定义 `Memory` 模型，包含 `id`、`space_id`、`content`、`metadata`、`embedding`、`created_at`、`updated_at`
- `Memory.space_id` 外键关联 `memory_spaces.id`，删除空间会级联删除记忆
- `backend/src/services/embedding_service.py` 使用 `text-embedding-3-small`，返回 1536 维向量
- embedding 异常统一包装为 `EmbeddingError`
- `backend/src/services/memory_service.py` 提供 create/get/list/delete/search/recent 能力
- embedding 失败时写入操作回滚，数据库不新增 memory
- search 返回 similarity，且仅搜索指定 `space_id`
- REST API 提供 `/api/v1/spaces/{space_id}/memories` 写入、列表、详情、删除、搜索端点
- 后端测试覆盖模型、embedding、service、REST API

## M2 — feat-004 MCP Server + 4 个工具

负责 Generator：MCP

### acceptance_criteria

- MCP server 可通过 stdio transport 运行
- 提供 `cortex.list_spaces`
- 提供 `cortex.add_memory`
- 提供 `cortex.search`
- 提供 `cortex.get_recent`
- 所有工具要求显式 `space` 参数，格式为 `personal` 或 `project:{name}`
- 缺失、非法或不存在的 `space` 返回结构化错误，包含 `code`、`message`、`details`、`hint`
- MCP 工具复用后端 service 层，不绕过空间隔离
- 单元测试和 E2E 覆盖 MCP 成功路径与错误路径

## M3 — feat-005 前端空间管理页面

负责 Generator：前端

### acceptance_criteria

- 前端空间管理页可列出空间
- 可创建 project 空间
- 展示每个空间的 `memory_count`
- 加载中、空状态、错误状态可见
- API 调用通过 `frontend/src/api/spaces.ts`
- vitest 至少 5 条用例覆盖关键行为

## M4 — feat-006 前端记忆浏览与搜索

负责 Generator：前端

### acceptance_criteria

- 前端可按选中空间加载 memory 列表
- 前端可调用后端 search API 进行语义搜索
- 搜索结果展示 similarity 分数
- 搜索结果展示 metadata
- API 调用通过 `frontend/src/api/memories.ts`
- 前端 typecheck、lint、test 全部通过

## M5 — feat-007 本地 SQLite 模式

负责 Generator：后端

### acceptance_criteria

- 默认本地模式使用 SQLite
- 默认数据库路径为 `~/.cortex/cortex.db`
- `~` 路径解析为用户 home 目录
- SQLite 父目录不存在时会自动创建
- sqlite-vec 在 SQLite 连接时加载并有测试覆盖
- 保留 `storage_mode` 配置，可区分 `local` 与 `cloud`
- 本地模式与 REST/MCP API 接口一致

## M6 — feat-008 端到端集成验证

负责 Generator：QA

### acceptance_criteria

- E2E 覆盖 REST memory 完整生命周期：create → list → search → get → delete → 404
- E2E 覆盖 MCP 工具连通性：add_memory/search/get_recent/list_spaces
- E2E 覆盖空间隔离：personal 内容不能出现在 project 搜索结果中
- E2E 覆盖缺失/非法 `space` 的结构化错误
- E2E 覆盖 REST 与 MCP 的跨组件一致性
- `backend/.venv/bin/python -m pytest tests/e2e/ -v --tb=short` 全部通过
- `./init.sh` 全部通过

## 必跑验证命令

```bash
./init.sh
backend/.venv/bin/python -m pytest tests/e2e/ -v --tb=short
cd backend && .venv/bin/python -m mypy src --strict --no-error-summary
cd backend && .venv/bin/python -m ruff check src tests ../tests/e2e
cd frontend && npm run typecheck
cd frontend && npm run lint
cd frontend && npm run test
rg "Session\\.query|session\\.query" backend/src
```
