# Evaluator 反馈 -- feat-002: Memory Space 数据模型 + CRUD API

verdict: PASS
milestone: feat-002（全局）
time: 2026-05-26

---

## 我的验证方案（看代码前设计的）

1. 运行 `pytest backend/tests/ -v --tb=short`，验证 >= 8 条测试通过
2. 运行 `mypy backend/src --strict --no-error-summary`，验证 0 错误
3. 运行 `ruff check backend/src`，验证无报错
4. 运行 `grep -r "session.query|Session.query" backend/src/`，验证返回为空
5. 检查模型是否使用 `Mapped[]` + `mapped_column()` 声明式写法
6. 验证 ULID 格式：26 字符大写字母数字串
7. 检查异常处理是否使用 `core/exceptions.py` 中的类
8. 检查 API 端点 POST/GET/PUT/DELETE 是否存在且有集成测试
9. 验证 service 层中间模式（API handler 中无直接 SQL）
10. 检查 feature_list.json 中 feat-002 status == "done" 且有证据

---

## 逐条验收结果

### 1. pytest -- 全部通过，总数 >= 8
**通过** -- 22 条测试在 0.33s 内全部通过（4 模型 + 7 服务层 + 7 集成 + 4 已有），远超 >= 8 的门槛。

### 2. mypy --strict -- 0 错误
**通过** -- `mypy src --strict --no-error-summary` 无输出（0 错误）。

### 3. ruff check -- 无报错
**通过** -- `ruff check src` 输出："All checks passed!"

### 4. grep session.query -- 返回为空
**通过** -- `grep -r "session\.query" backend/src/` 返回为空。所有查询均使用 `select()` 语句。

### 5. grep Session.query -- 返回为空
**通过** -- `grep -r "Session\.query" backend/src/` 返回为空。

### 6. 模型使用 Mapped[] + mapped_column()
**通过** -- `backend/src/models/space.py` 的全部 6 个字段均使用 `Mapped[str]`、`Mapped[datetime]`、`Mapped[str | None]` 配合 `mapped_column()`，纯 SQLAlchemy 2.0 声明式风格。

### 7. API 端点 POST/GET/PUT/DELETE 通过集成测试验证
**通过** -- 集成测试覆盖全部四种 CRUD 操作：
- `test_create_space_201` -- POST /api/v1/spaces 返回 201
- `test_list_spaces` -- GET /api/v1/spaces 返回 200，含 items/total
- `test_get_space` -- GET /api/v1/spaces/{id} 返回 200
- `test_update_space` -- PUT /api/v1/spaces/{id} 返回 200
- `test_delete_space_then_404` -- DELETE 返回 204，随后 GET 返回 404
- `test_duplicate_personal_409` -- 重复创建 personal 空间返回 409
- `test_get_nonexistent_404` -- 不存在的空间返回 404

### 8. 异常处理使用 core/exceptions.py 中的类
**通过** -- 服务层导入并抛出 `SpaceNotFoundError` 和 `InvalidSpaceError`。API 层（`main.py`）注册异常处理器映射：
- `SpaceNotFoundError` -> 404
- `InvalidSpaceError` -> 409（当 "already exists" 时）或 422
- `CortexError`（兜底）-> 500

### 9. ID 字段为 ULID 格式（26 字符大写字母数字串）
**通过** -- 程序化验证：`_generate_ulid()` 生成的字符串匹配 `^[0-9A-Z]{26}$`。模型字段使用 `String(26)` 主键，默认值为 `_generate_ulid`。集成测试断言 `len(body["id"]) == 26`。

### 10. feature_list.json 中 feat-002 status == "done"
**通过** -- 状态为 "done"，证据："pytest 22 passed (4 model + 7 service + 7 integration + 4 existing), mypy --strict 0 errors, ruff 0 errors."

---

## 命令输出摘要

```
$ pytest tests/ -v --tb=short
22 passed in 0.33s

$ mypy src --strict --no-error-summary
（无输出 -- 0 错误）

$ ruff check src
All checks passed!

$ grep -r "session\.query\|Session\.query" backend/src/
CLEAN: 未发现旧式 session.query 用法
```

---

## 代码评审发现

### 🔴 阻塞项
无。

### 🟡 建议项

**[S1] update_space 无法将 description 清空为 None** -- `space_service.py` 第 49-50 行检查 `if data.description is not None` 后才更新。这意味着一旦设置了 description，就无法通过 API 将其清回 `None`。`SpaceUpdate` schema 将 `description` 默认为 `None`，导致无法区分"未提供"和"显式设为 null"。这是 Pydantic 部分更新模式的已知限制。建议使用 `model_fields_set` 检查哪些字段被显式提供，或将此作为 MVP 阶段的已知限制。

**[S2] name 字段缺少输入校验** -- `SpaceCreate.name` 接受任意字符串，包括空字符串。建议添加 `min_length=1` 和 `max_length=255` 约束，与数据库列约束 `String(255)` 保持一致。

**[S3] py.typed 标记文件** -- 创建了多个 `py.typed` 标记文件（`api/py.typed`、`core/py.typed`、`models/py.typed` 等）。PEP 561 合规性上没问题，但通常只需要在包根目录放一个。优先级低。

### 💭 细节项

**[N1] InvalidSpaceError 状态码启发式判断** -- `main.py` 第 44 行用字符串匹配（`"already exists" in exc.message`）来决定 409 还是 422。这种方式较脆弱；未来修改消息文本可能破坏映射。建议给 `InvalidSpaceError` 添加 `conflict` 标志，或创建独立的 `DuplicateSpaceError` 异常类。

**[N2] pyproject.toml 的 python_version** -- mypy 中 `python_version = "3.11"`，ruff 中 `target-version = "py311"`，但 AGENTS.md 指定 Python 3.12。代码在 3.11+ 上运行正常（未使用 3.12 独有特性），但配置应与声明的目标版本一致。

---

## 架构合规检查

- **Async session**：所有数据库操作使用 `AsyncSession` 配合 `select()` 语句。**合规**。
- **Service 层模式**：API handler 委托给 `space_service` 函数，handler 中无 SQL。**合规**。
- **异常类**：使用 `core.exceptions` 中的 `SpaceNotFoundError` 和 `InvalidSpaceError`。**合规**。
- **FastAPI Depends 注入**：通过 `Depends()` 使用 `get_session()` async generator。**合规**。
- **Personal 空间唯一性**：在服务层强制执行（应用层检查）。**合规**。
- **无硬编码配置**：数据库 URL 来自 `settings.db_url`，CORS 来自 `settings.cors_origins`。**合规**。

---

## verdict 理由

10 条验收标准全部满足且有证据支撑。代码库展示了规范的 SQLAlchemy 2.0 async 模式、合理的 service 层抽象、完善的测试覆盖（22 条测试，远超 8 条最低要求），以及正确的异常处理。未发现安全漏洞或架构违规。上述建议（S1、S2）是未来迭代的改进方向，非阻塞项。

**注意**：feat-002 代码目前为 main 分支上的未提交变更。Generator 应在进入 feat-003 前提交这些代码。

---

## 给 Generator 的建议（非阻塞，未来改进）

1. 给 `SpaceCreate.name` 添加 `min_length=1, max_length=255` 输入校验
2. 在 `update_space` 中考虑使用 `model_fields_set` 模式以支持清空可空字段
3. 将 pyproject.toml 中的 `python_version` 对齐到 3.12（按 AGENTS.md 要求）
4. 考虑用独立的 `DuplicateSpaceError` 替代对 `InvalidSpaceError.message` 的字符串匹配
