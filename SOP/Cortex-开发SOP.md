# Cortex 项目开发 SOP
## 整合 Harness 工程 × Multi-Agent × Claude Code × Git

> 版本：v1.0 | 适用阶段：Phase 1 MVP（0-3月）
> 核心思路：用 Harness 工程保证 Agent 可靠执行，用 Multi-Agent 角色分工提升质量，用 Git 作为唯一事实来源。

---

## 一、全局架构图

```
你（人类决策者）
    │
    ├── 产品经理 Agent（PM Agent）        ← 定义需求、验收标准
    │     │
    │     ▼
    ├── 后端架构师 Agent（Arch Agent）    ← 技术决策、模块拆分
    │     │
    │     ▼
    └── 代理编辑器 Agent（Code Agent）   ← 具体实现、测试
          │
          ▼
       Git 仓库（唯一事实来源）
          │
          ▼
       Harness 验证层（AGENTS.md + 验证命令 + 进度日志）
```

**关键原则**：
- Agent 永远不直接宣告"完成"——必须跑验证命令通过才算完成
- 每个 Agent 只做自己的职责，不越权
- 所有决策、约定、进度都写进 Git，不放在任何人的脑子里

---

## 二、环境准备（第一次做，只做一次）

### Step 1：安装 Claude Code

```bash
npm install -g @anthropic-ai/claude-code
claude --version   # 验证安装成功
```

### Step 2：克隆 agency-agents 并安装 Agent 角色

```bash
# 克隆项目
git clone https://github.com/msitarzewski/agency-agents.git
cd agency-agents

# 安装到 Claude Code（原生支持，直接复制 .md 文件）
./scripts/install-claude.sh

# 验证安装
ls ~/.claude/agents/
# 应该能看到一堆 .md 文件
```

> 如果你在中国网络环境，可以用中文社区版替代：
> `git clone https://github.com/jnMetaCode/agency-agents-zh.git`

### Step 3：安装 Harness Creator 技能

```bash
# 回到你的工作目录
cd ~

# 安装 harness-creator 技能
npx skills add walkinglabs/learn-harness-engineering --skill harness-creator

# 验证安装
ls ~/.claude/skills/harness-creator/
# 应该能看到 SKILL.md 和参考模式文档
```

### Step 4：初始化 Cortex 项目仓库

```bash
mkdir cortex
cd cortex
git init
git checkout -b main

# 创建基础目录结构
mkdir -p \
  backend/src/{api,core,storage,mcp} \
  backend/tests \
  frontend/src \
  docs/{adr,specs} \
  .claude/agents \
  scripts

# 第一次提交
git add .
git commit -m "chore: init project structure"
```

---

## 三、Harness 搭建（项目启动时做）

这是整个 SOP 最重要的部分。Harness 就是让 Agent 可靠工作的"马鞍"。

### Step 5：创建 AGENTS.md（Harness 核心文件）

在项目根目录创建 `AGENTS.md`，这是 Agent 启动时读取的第一个文件：

```bash
cat > AGENTS.md << 'EOF'
# Cortex AGENTS.md
# 所有 AI Agent 必须在开始工作前读取本文件

## 项目简介
Cortex 是 AI 记忆中枢，通过 MCP 协议为 AI 工具提供有边界的长期记忆存储。
核心特性：记忆空间隔离（个人/项目/团队）、模型中立、数据主权。

## 技术栈（严格遵守，不得随意升级版本）
- 后端：Python 3.12 + FastAPI + PostgreSQL 16 + pgvector + SQLAlchemy 2.0（新语法）
- 本地存储：SQLite + sqlite-vec
- 协议：MCP（Model Context Protocol）+ REST API 兜底
- 测试：pytest + httpx（异步测试客户端）
- 类型检查：mypy --strict
- 代码格式：ruff（不用 black/flake8）

## 架构约定（每个 Agent 必须遵守）
1. 所有 API 端点必须有对应的 pytest 测试
2. 所有函数必须有类型注解
3. 数据库操作必须使用 SQLAlchemy 2.0 的 async session 模式
4. 每个 Memory Space 的数据在物理层面隔离（独立 schema 或独立表前缀）
5. MCP 工具调用必须携带 space_id 参数
6. 错误处理统一使用 app/core/exceptions.py 里定义的异常类

## 验证命令（每次完成功能后必须全部跑通）
```bash
# 单元测试
pytest backend/tests/ -v

# 类型检查
mypy backend/src --strict

# 代码格式
ruff check backend/src

# 集成测试（需要本地 DB）
pytest backend/tests/integration/ -v --tb=short
```

## 完成定义（Definition of Done）
一个功能只有满足以下所有条件才算完成：
- [ ] pytest 全部通过（0 failures, 0 errors）
- [ ] mypy --strict 无报错
- [ ] ruff check 无报错
- [ ] 有对应的 API 文档注释
- [ ] 相关 ADR 已更新（如有架构决策）

## 禁止事项
- 禁止使用 SQLAlchemy 1.x 语法（Session.query()）
- 禁止在 API handler 里直接写 SQL
- 禁止跨 Memory Space 查询（除非有显式的 cross_space_ref）
- 禁止在代码里硬编码配置（用环境变量）
- 禁止修改其他 Agent 负责的模块（见下方职责划分）

## Agent 职责划分
- PM Agent：负责 docs/specs/ 目录，定义功能规格
- Arch Agent：负责 docs/adr/ 目录，定义技术架构
- Code Agent：负责 backend/src/ 和 backend/tests/，具体实现

## 会话交接规则
每次会话结束前，在 docs/progress.md 更新：
- 本次完成了什么
- 下次需要继续做什么
- 遇到的未解决问题

EOF

git add AGENTS.md
git commit -m "harness: add AGENTS.md with project constraints"
```

### Step 6：创建进度日志模板

```bash
cat > docs/progress.md << 'EOF'
# Cortex 开发进度日志

## 最新状态
- 阶段：Phase 1 MVP
- 当前功能：[待填写]
- 上次会话时间：[待填写]

## 已完成
- [x] 项目初始化
- [x] Harness 搭建（AGENTS.md）

## 进行中
- [ ] [功能名称]：[当前状态]

## 待开始
- [ ] MCP Server 基础框架
- [ ] Memory Space CRUD API
- [ ] 向量化存储层
- [ ] Claude Desktop 集成测试

## 已知问题 / 未解决的决策
（每次会话更新）

EOF

git add docs/
git commit -m "harness: add progress tracking template"
```

### Step 7：创建初始化脚本

```bash
cat > scripts/init.sh << 'EOF'
#!/bin/bash
# Cortex 开发环境初始化
# 每次新会话开始时运行

echo "=== Cortex 初始化检查 ==="

# 1. 检查必要工具
echo "检查工具版本..."
python --version
pip --version
node --version

# 2. 安装依赖
echo "安装 Python 依赖..."
pip install -r backend/requirements.txt

# 3. 运行基础验证
echo "运行基础验证..."
cd backend
pytest tests/ -v --tb=short -q
mypy src --strict --no-error-summary

echo "=== 初始化完成 ==="
echo "请先阅读 AGENTS.md 和 docs/progress.md"
EOF

chmod +x scripts/init.sh
git add scripts/
git commit -m "harness: add init script"
```

---

## 四、Multi-Agent 工作流（日常开发流程）

以下是每个开发循环的标准流程，按角色依次执行。

---

### 阶段 A：需求阶段 → PM Agent

**触发时机**：开始一个新功能

**在 Claude Code 中**：

```
# 启动 Claude Code
claude

# 调用 PM Agent
> /agent pm
或
> 作为产品经理，帮我...
```

**给 PM Agent 的标准 Prompt 模板**：

```
作为产品经理，基于 AGENTS.md 和以下需求，
帮我输出一份功能规格文档，保存到 docs/specs/[功能名].md

需求描述：
[在这里描述需求，例如：
实现 Memory Space 的基础 CRUD API。
用户可以创建个人空间/项目空间，
每个空间有名称、类型（personal/project/team）、存储策略（local/cloud）。
]

规格文档需要包含：
1. 功能概述（一段话）
2. API 端点列表（路径、方法、参数）
3. 数据模型定义
4. 边界条件（Edge Cases）
5. 验收标准（可用 pytest 验证的条件）
6. 不在本期范围内的内容
```

**PM Agent 输出**：`docs/specs/memory-space-crud.md`

```bash
git add docs/specs/
git commit -m "spec: add memory space CRUD specification"
```

---

### 阶段 B：架构阶段 → 后端架构师 Agent

**触发时机**：PM 规格完成后

**给 Arch Agent 的标准 Prompt 模板**：

```
作为后端架构师，读取以下文件后做架构设计：
- AGENTS.md（项目约定）
- docs/specs/memory-space-crud.md（功能规格）

请输出架构决策记录（ADR），保存到 docs/adr/[编号]-[功能名].md

ADR 需要包含：
1. 背景与问题
2. 决策选项（至少列出2个）
3. 最终决策及理由
4. 数据库 Schema 设计（SQL DDL）
5. 模块划分（哪些文件、哪些类）
6. 接口契约（函数签名、类型定义）
7. 注意事项（性能、安全、隔离性）

约束提醒：
- 使用 SQLAlchemy 2.0 async 模式
- Memory Space 数据必须物理隔离
- 符合 AGENTS.md 中的所有架构约定
```

**Arch Agent 输出**：`docs/adr/001-memory-space-schema.md`

```bash
git add docs/adr/
git commit -m "adr: memory space schema and module design"
```

---

### 阶段 C：实现阶段 → 代理编辑器 Agent（Code Agent）

**这是最核心的阶段，也是 Harness 工程发挥作用的地方。**

**给 Code Agent 的标准 Prompt 模板**：

```
作为代理编辑器（后端工程师），执行以下任务：

【读取顺序，必须先读再做】
1. AGENTS.md
2. docs/progress.md（了解当前状态）
3. docs/specs/memory-space-crud.md（功能规格）
4. docs/adr/001-memory-space-schema.md（架构决策）

【任务】
实现 Memory Space 的 CRUD API。

【完成标准（做完每一步都要验证）】
- pytest backend/tests/ 全部通过
- mypy backend/src --strict 无报错
- ruff check backend/src 无报错

【工作方式】
1. 先实现数据库 Schema（SQLAlchemy Model）
2. 提交：git commit -m "feat: add memory space model"
3. 再实现 Service 层（业务逻辑）
4. 提交：git commit -m "feat: add memory space service"  
5. 再实现 API 路由层
6. 提交：git commit -m "feat: add memory space API endpoints"
7. 最后写测试
8. 提交：git commit -m "test: add memory space CRUD tests"
9. 跑全量验证，全部通过后更新 docs/progress.md

【禁止事项】
- 不要一次性写完所有代码再测试
- 不要在没跑验证命令的情况下说"完成了"
- 不要修改 docs/ 目录之外由其他 Agent 负责的内容
```

**Code Agent 工作时的 Git 提交规范**：

```bash
# Code Agent 每完成一个小步骤就提交
git add backend/src/models/memory_space.py
git commit -m "feat(model): add MemorySpace SQLAlchemy model"

git add backend/src/services/memory_space.py
git commit -m "feat(service): add MemorySpace CRUD service layer"

git add backend/src/api/v1/spaces.py
git commit -m "feat(api): add memory space CRUD endpoints"

git add backend/tests/test_spaces.py
git commit -m "test: add memory space API tests"
```

---

### 阶段 D：验证 & 交接

每个功能完成后执行：

```bash
# 1. 跑全量验证
cd backend
pytest tests/ -v
mypy src --strict
ruff check src

# 2. 如果全部通过，提交最终状态
git add .
git commit -m "chore: verify all checks pass for memory space CRUD"

# 3. 更新进度日志（让 Code Agent 做）
# 在 docs/progress.md 里更新：
# - 刚完成了什么
# - 下次继续做什么

git add docs/progress.md
git commit -m "docs: update progress log"
```

---

## 五、Git 分支策略

```
main
  │
  ├── develop（日常开发合并到这里）
  │     │
  │     ├── feat/memory-space-crud
  │     ├── feat/mcp-server-base
  │     ├── feat/vector-storage
  │     └── feat/claude-desktop-integration
  │
  └── release/v0.1.0（MVP 完成后打 tag）
```

**日常操作**：

```bash
# 开始新功能
git checkout develop
git pull
git checkout -b feat/memory-space-crud

# 开发过程（小步提交，见上方）

# 功能完成，合并回 develop
git checkout develop
git merge feat/memory-space-crud --no-ff
git push origin develop

# 删除功能分支
git branch -d feat/memory-space-crud
```

**提交信息规范**（必须遵守，Agent 也要遵守）：

```
类型(范围): 简短描述

类型：feat / fix / test / docs / chore / refactor / harness
范围：model / service / api / mcp / storage / agent（可选）

例子：
feat(mcp): add list_spaces tool for MCP server
fix(api): handle missing space_id in memory write endpoint
test(storage): add pgvector similarity search tests
harness: update AGENTS.md with new storage conventions
```

---

## 六、Phase 1 MVP 功能清单 & 执行顺序

按优先级排序，每个功能走完上面的 A→B→C→D 循环：

| 序号 | 功能 | 分支名 | 预计会话数 |
|------|------|--------|-----------|
| 1 | Memory Space 数据模型 | feat/space-model | 1-2 |
| 2 | Memory Space CRUD API | feat/space-crud | 2-3 |
| 3 | L2 原始内容存储（文本写入/读取） | feat/l2-content-storage | 2-3 |
| 4 | 向量化层（pgvector 集成） | feat/vector-search | 2-3 |
| 5 | MCP Server 基础框架 | feat/mcp-server-base | 3-4 |
| 6 | MCP 工具：write_memory | feat/mcp-write | 1-2 |
| 7 | MCP 工具：search_memory | feat/mcp-search | 1-2 |
| 8 | MCP 工具：list_spaces | feat/mcp-list | 1 |
| 9 | Claude Desktop 集成测试 | feat/claude-desktop-test | 1-2 |
| 10 | 本地 SQLite 模式（Cortex Agent 雏形） | feat/local-sqlite | 2-3 |

---

## 七、常见问题 & 解决方案

### Q1：Agent 跑到一半说"完成了"，但验证命令跑不通

**原因**：Harness 的验证缺口——Agent 缺乏客观验证手段。

**解决**：
```
# 在 Prompt 里明确加上这句话：
"完成" 的唯一标准是以下命令全部输出零错误：
pytest backend/tests/ -q && mypy backend/src --strict --no-error-summary && ruff check backend/src
如果命令报错，继续修复直到通过，不要说完成了。
```

### Q2：Code Agent 改了架构师负责的文件

**原因**：职责边界不清。

**解决**：在 AGENTS.md 里加上更明确的文件级职责表，并在 Prompt 里重申"禁止修改 docs/ 目录"。

### Q3：新会话 Agent 不记得上次做了什么

**原因**：AI 无跨会话记忆（正是 Cortex 要解决的问题，有点讽刺）。

**解决**：这就是 `docs/progress.md` 的作用。每次新会话开头：
```
在开始之前，先读取 AGENTS.md 和 docs/progress.md，
了解项目当前状态，然后告诉我你看到了什么、准备做什么。
```

### Q4：多个 Agent 同时写代码产生冲突

**解决**：Phase 1 不并行，严格串行：PM → Arch → Code。功能之间用不同分支隔离。

### Q5：想用 Harness Creator 技能自动生成 AGENTS.md

```bash
# 在 Claude Code 里
claude

> 使用 harness-creator 技能，评估我当前项目的 harness 质量，
> 并给出五子系统（指令/状态/验证/范围/会话生命周期）的评分和改进建议
```

---

## 八、快速参考卡

每次开始新会话时，按这个清单做：

```
□ 1. cd cortex && git status（确认在正确分支）
□ 2. bash scripts/init.sh（环境初始化）
□ 3. cat docs/progress.md（了解当前状态）
□ 4. claude（启动 Claude Code）
□ 5. 在 Claude 里：先读 AGENTS.md 和 progress.md，再开始工作
□ 6. 每完成一个小步骤就 git commit
□ 7. 功能完成跑验证命令，全通过才算完成
□ 8. 更新 docs/progress.md，git commit
□ 9. 会话结束前确认 git status 干净（没有未提交的修改）
```

---

## 九、参考资料

- Harness 工程教程：https://walkinglabs.github.io/learn-harness-engineering/zh/
- agency-agents（英文原版）：https://github.com/msitarzewski/agency-agents
- agency-agents（中文社区版）：https://github.com/jnMetaCode/agency-agents-zh
- wshobson/agents（更丰富的 multi-agent 编排）：https://github.com/wshobson/agents
- Claude Code 官方文档：https://docs.claude.com
- Cortex 产品定位文档：docs/product/positioning-v2.md

---

*SOP 版本：v1.0 | 对应产品阶段：Phase 1 MVP | 最后更新：2026-05-23*
