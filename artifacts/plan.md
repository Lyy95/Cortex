# Cortex 开发计划 -- feat-002: Memory Space 数据模型 + CRUD API
current_milestone: M1

---

## 需求原文（来自 feature_list.json）

> MemorySpace SQLAlchemy 2.0 async 模型、CRUD service 层、REST API（POST/GET/PUT/DELETE /api/v1/spaces）。支持 personal/project 两种空间类型。pytest >=8 条用例，mypy --strict 无报错。

## 技术约束（来自 AGENTS.md + 已有代码）

- SQLAlchemy 2.0 async session，禁止 `Session.query()` 旧写法
- ID 生成使用 ULID（依赖 `python-ulid`，已在 pyproject.toml）
- 异常统一使用 `backend/src/core/exceptions.py` 中的类（`SpaceNotFoundError`、`InvalidSpaceError` 已存在）
- 禁止在 API handler 里直接写 SQL，必须通过 service 层
- 所有函数必须有类型注解（mypy --strict）
- 所有 API 端点必须有对应的 pytest 测试
- 禁止硬编码配置，使用 `core/config.py` 的 `settings`
- 现有 DB 配置：`settings.db_url = "sqlite+aiosqlite:///~/.cortex/cortex.db"`、`settings.db_echo`
- pytest 已配置 `asyncio_mode = "auto"`、`pytest-asyncio` 已安装

## 现有代码基线

- `backend/src/core/config.py` -- Settings（含 db_url、db_echo）
- `backend/src/core/exceptions.py` -- CortexError 基类 + SpaceNotFoundError + InvalidSpaceError + MemoryNotFoundError + EmbeddingError
- `backend/src/models/__init__.py` -- 空
- `backend/src/services/__init__.py` -- 空
- `backend/src/storage/__init__.py` -- 空
- `backend/src/api/v1/__init__.py` -- 空
- `backend/tests/unit/test_config.py` -- 1 条测试
- `backend/tests/unit/test_exceptions.py` -- 3 条测试
- 依赖已安装：fastapi, sqlalchemy[asyncio], aiosqlite, python-ulid, pydantic, pydantic-settings, httpx, pytest, pytest-asyncio, mypy, ruff

---

## M1：SQLAlchemy 数据库引擎 + MemorySpace 模型（后端）

负责 Generator：后端

### 任务

1. **创建 `backend/src/storage/database.py`**：初始化 async engine + async sessionmaker
   - 使用 `create_async_engine(settings.db_url, echo=settings.db_echo)`
   - 创建 `async_sessionmaker` 工厂
   - 提供 `get_session()` async generator（用于 FastAPI Depends 注入）
   - 提供 `create_tables()` async 函数（调用 `Base.metadata.create_all`）

2. **创建 `backend/src/models/base.py`**：声明 SQLAlchemy DeclarativeBase
   - 定义 `class Base(DeclarativeBase)` 作为所有模型的基类

3. **创建 `backend/src/models/space.py`**：MemorySpace 模型
   - 表名 `memory_spaces`
   - 字段：`id`（str, ULID, 主键）、`name`（str, 非空）、`space_type`（str, 枚举 "personal" | "project"）、`description`（str, 可空）、`created_at`（datetime, UTC）、`updated_at`（datetime, UTC）
   - 使用 `Mapped[]` + `mapped_column()` 声明式写法（SQLAlchemy 2.0 风格）
   - ULID 默认值在 Python 层生成（`python-ulid`），不依赖数据库层

4. **创建 `backend/src/models/__init__.py`**：导出 Base、MemorySpace

5. **编写单元测试 `backend/tests/unit/test_space_model.py`**（至少 2 条）
   - 测试 MemorySpace 实例化含所有字段
   - 测试 ULID 默认值生成
   - 测试 space_type 只接受 "personal" / "project"

### acceptance_criteria

- `python -c "from models.space import MemorySpace; print(MemorySpace.__tablename__)"` 在 `backend/src/` 目录下输出 `memory_spaces`
- `python -c "from storage.database import engine, get_session"` 无 ImportError
- `pytest backend/tests/unit/test_space_model.py -v` 全部通过（>=2 条）
- `mypy backend/src/models/ backend/src/storage/database.py --strict --no-error-summary` 返回 0 错误
- `ruff check backend/src/models/ backend/src/storage/database.py` 无报错

### 不在本期范围

- 不做 service 层（M2）
- 不做 API 路由（M3）
- 不做数据库迁移工具（Alembic 等）——直接用 `create_all` 足够
- 不做团队空间类型（team 是未来功能）

---

## M2：MemorySpace CRUD Service 层（后端）

负责 Generator：后端

### 任务

1. **创建 Pydantic schema `backend/src/api/v1/schemas.py`**（或 `backend/src/api/v1/space_schemas.py`）
   - `SpaceCreate`：name（str, 必填）、space_type（Literal["personal", "project"], 必填）、description（str | None = None）
   - `SpaceUpdate`：name（str | None = None）、description（str | None = None）——space_type 创建后不可修改
   - `SpaceResponse`：id、name、space_type、description、created_at、updated_at
   - `SpaceListResponse`：items（list[SpaceResponse]）、total（int）

2. **创建 `backend/src/services/space_service.py`**：SpaceService 类或函数集合
   - `create_space(session, data: SpaceCreate) -> MemorySpace`：创建空间，personal 类型全局唯一（只允许一个 personal 空间）
   - `get_space(session, space_id: str) -> MemorySpace`：按 ID 查找，不存在抛 `SpaceNotFoundError`
   - `list_spaces(session) -> list[MemorySpace]`：返回所有空间
   - `update_space(session, space_id: str, data: SpaceUpdate) -> MemorySpace`：部分更新，不存在抛 `SpaceNotFoundError`
   - `delete_space(session, space_id: str) -> None`：删除空间，不存在抛 `SpaceNotFoundError`
   - 所有查询使用 `select()` 语句（SQLAlchemy 2.0 风格），禁止 `session.query()`

3. **编写单元测试 `backend/tests/unit/test_space_service.py`**（至少 4 条）
   - 测试创建 personal 空间成功
   - 测试创建 project 空间成功
   - 测试 get_space 不存在时抛出 SpaceNotFoundError
   - 测试 update_space 部分更新生效
   - 测试 delete_space 成功删除
   - 测试 personal 空间唯一性约束（已存在时创建第二个应抛异常）
   - 使用内存 SQLite（`sqlite+aiosqlite://`）作为测试数据库，在 conftest.py 或 fixture 中初始化

### acceptance_criteria

- `pytest backend/tests/unit/test_space_service.py -v` 全部通过（>=4 条）
- service 函数不含任何 `session.query()` 调用（`grep -r "session.query" backend/src/services/` 返回空）
- `mypy backend/src/services/ backend/src/api/v1/schemas.py --strict --no-error-summary` 返回 0 错误
- `ruff check backend/src/services/ backend/src/api/v1/` 无报错

### 不在本期范围

- 不做 API 路由绑定（M3）
- 不做分页逻辑（MVP 阶段 list 返回全量即可）
- 不做软删除（直接物理删除）
- 不做级联删除空间内记忆（feat-003 范畴）

---

## M3：REST API 路由 + 集成测试（后端）

负责 Generator：后端

### 任务

1. **创建 `backend/src/api/v1/spaces.py`**：spaces 路由
   - `POST /api/v1/spaces` -- 创建空间，返回 201 + SpaceResponse
   - `GET /api/v1/spaces` -- 列出所有空间，返回 200 + SpaceListResponse
   - `GET /api/v1/spaces/{space_id}` -- 获取单个空间，返回 200 + SpaceResponse
   - `PUT /api/v1/spaces/{space_id}` -- 更新空间，返回 200 + SpaceResponse
   - `DELETE /api/v1/spaces/{space_id}` -- 删除空间，返回 204 No Content
   - 错误处理：SpaceNotFoundError -> 404、InvalidSpaceError -> 422、重复 personal -> 409
   - 通过 FastAPI `Depends(get_session)` 注入数据库 session

2. **创建 `backend/src/api/v1/__init__.py`**：注册 router，设置 prefix `/api/v1`

3. **创建或更新 `backend/src/main.py`**（FastAPI app 入口）
   - 挂载 v1 router
   - 注册全局异常处理器（CortexError -> JSON 响应）
   - 注册 startup 事件中调用 `create_tables()`

4. **编写集成测试 `backend/tests/integration/test_spaces_api.py`**（至少 4 条）
   - 使用 `httpx.AsyncClient` + `ASGITransport(app)` 测试真实 HTTP 请求
   - 测试 POST 创建空间返回 201 + 正确 body
   - 测试 GET 列表返回已创建的空间
   - 测试 GET 单个空间返回正确数据
   - 测试 PUT 更新空间字段生效
   - 测试 DELETE 空间后 GET 返回 404
   - 测试创建第二个 personal 空间返回 409
   - 测试 GET 不存在的空间返回 404
   - 测试数据库使用内存 SQLite，通过 fixture 覆盖 `get_session` 依赖

### acceptance_criteria

- `pytest backend/tests/ -v --tb=short` 全部通过，总用例数 >=8 条（包含 M1、M2 的用例）
- `mypy backend/src --strict --no-error-summary` 返回 0 错误
- `ruff check backend/src` 无报错
- 以下 curl 命令在本地服务器运行时（`uvicorn src.main:app`）均返回预期结果：
  - `curl -X POST http://localhost:8000/api/v1/spaces -H "Content-Type: application/json" -d '{"name":"my personal","space_type":"personal"}' -w "\n%{http_code}"` -- 返回 201 + JSON body 含 id、name、space_type
  - `curl http://localhost:8000/api/v1/spaces -w "\n%{http_code}"` -- 返回 200 + JSON body 含 items 数组
  - `curl http://localhost:8000/api/v1/spaces/{上一步返回的id} -w "\n%{http_code}"` -- 返回 200 + 该空间详情
  - `curl -X PUT http://localhost:8000/api/v1/spaces/{id} -H "Content-Type: application/json" -d '{"name":"renamed"}' -w "\n%{http_code}"` -- 返回 200 + name 已变
  - `curl -X DELETE http://localhost:8000/api/v1/spaces/{id} -w "\n%{http_code}"` -- 返回 204
  - `curl http://localhost:8000/api/v1/spaces/nonexistent -w "\n%{http_code}"` -- 返回 404

### 不在本期范围

- 不做认证/鉴权（MVP 阶段无 auth）
- 不做分页参数（limit/offset）
- 不做空间内记忆的 CRUD（feat-003）
- 不做 CORS 高级配置（已有默认 localhost:5173）
- 不做 Dockerfile 或部署脚本

---

## 全局验收标准（Evaluator 检查清单）

feat-002 整体通过条件：

1. `pytest backend/tests/ -v --tb=short` -- 全部通过，总用例数 >= 8
2. `mypy backend/src --strict --no-error-summary` -- 0 errors
3. `ruff check backend/src` -- 无报错
4. `grep -r "session\.query" backend/src/` -- 返回空（无旧式查询）
5. `grep -r "Session\.query" backend/src/` -- 返回空
6. 所有模型使用 `Mapped[]` + `mapped_column()` 声明（SQLAlchemy 2.0 风格）
7. API 端点 POST/GET/PUT/DELETE 均通过集成测试验证
8. 异常处理使用 `core/exceptions.py` 中的已有类
9. ID 字段为 ULID 格式（26 字符大写字母数字串）
10. feature_list.json 中 feat-002 status 更新为 "done"，evidence 包含验证命令输出摘要

---

## 里程碑执行顺序

```
M1（模型+引擎）→ M2（Service 层）→ M3（API 路由+集成测试）→ Evaluator 验收
```

每个 milestone 完成后，Generator 应更新 `artifacts/status.md` 再进入下一个。
Evaluator 在 M3 完成后运行全局验收标准。
