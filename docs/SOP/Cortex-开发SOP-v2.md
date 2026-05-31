# Cortex 项目开发 SOP v2
## Harness 工程 × 六角色 Multi-Agent × Claude Code × Git

> 版本：v2.0 | 核心升级：引入 Planner / Generator / Evaluator 三角核心，补充前端 Agent 和 QA Agent
>
> **底层原理**：Generator 和 Evaluator 必须互相独立——让做事的和判断好坏的永远不是同一个 Agent。这是从 Anthropic 官方实践提炼出来的最重要一条。

---

## 一、v1 的角色缺口

上一版 SOP（PM → 架构师 → Code Agent）有三个结构性缺陷：

**缺陷 1：没有独立评估者。** Code Agent 自己写、自己验，相当于学生自己批自己的卷子。它会不自觉地设计能让自己代码通过的测试，或者感觉"差不多了"就说完成。

**缺陷 2：没有规划者协调全局。** 每次会话开始都要重新交代背景，没有一个持续追踪"整体进度在哪、当前 milestone 是什么"的角色，也没有把"验收标准"拆到每个 milestone 级别。

**缺陷 3：没有前端角色和 QA 角色。** Cortex 有 Web 管理界面和 MCP 集成，这些不能塞给同一个 Agent 做。

---

## 二、完整 Agent 架构（六个角色）

```
┌─────────────────────────────────────────────────────────┐
│                   你（人类决策者）                         │
│         负责：初始愿景、人工介入点、最终验收               │
└──────────────────────┬──────────────────────────────────┘
                       │
          ┌────────────▼────────────┐
          │    🗺️  PLANNER（规划者）  │   ← 每个 Feature 只跑一次
          │  把粗糙需求 → 正式计划   │
          │  输出 artifacts/plan.md  │
          └────────────┬────────────┘
                       │ plan.md（milestone + acceptance criteria）
         ┌─────────────┼──────────────┐
         │             │              │
         ▼             ▼              ▼
  ┌──────────┐  ┌──────────┐  ┌──────────────┐
  │ 🏗️  后端  │  │ 🎨  前端  │  │ 🔌  MCP/集成  │
  │GENERATOR │  │GENERATOR │  │  GENERATOR   │
  │（后端实现）│  │（前端实现）│  │（协议层实现） │
  └────┬─────┘  └────┬─────┘  └──────┬───────┘
       │              │               │
       └──────────────┼───────────────┘
                      │ 产出代码提交到 Git
          ┌───────────▼────────────────┐
          │   🔍 EVALUATOR（评估者）    │  ← 独立新会话，不看 Generator 对话历史
          │  先设计测试，再看代码       │
          │  输出 PASS / FAIL / HUMAN_NEEDED │
          └───────────┬────────────────┘
                      │ PASS 后
          ┌───────────▼────────────────┐
          │   📋 QA Agent（集成测试）   │  ← 跨模块端到端验证
          │  MCP 协议 × 多场景         │
          │  输出 QA VERDICT           │
          └────────────────────────────┘
```

### 六个角色职责一览

| Agent | 职责 | 可操作的文件 | 不能操作的文件 |
|-------|------|------------|--------------|
| **Planner** | 把需求分解成有明确验收标准的 milestone | `artifacts/plan.md` | 任何代码 |
| **后端 Generator** | 实现 API、数据模型、存储层 | `backend/src/`, `backend/tests/` | `frontend/`, `artifacts/` |
| **前端 Generator** | 实现 Web 管理界面 | `frontend/src/` | `backend/`, `artifacts/` |
| **MCP Generator** | 实现 MCP 协议层和集成接口 | `backend/src/mcp/` | `frontend/`, `artifacts/` |
| **Evaluator** | 独立验证，输出 verdict | `artifacts/feedback.md`, `artifacts/status.md` | 任何源代码 |
| **QA Agent** | 端到端集成测试（后端+MCP+前端） | `tests/e2e/`, `artifacts/qa-report.md` | 生产代码 |

---

## 三、环境准备（只做一次）

### Step 1：安装 Claude Code

```bash
npm install -g @anthropic-ai/claude-code
claude --version
```

### Step 2：安装 Agency Agents（Agent 角色库）

```bash
git clone https://github.com/msitarzewski/agency-agents.git
cd /Users/lyy/agency-agents
./scripts/install.sh --tool claude-code   # 安装到 ~/.claude/agents/
```

> 中国网络环境可用中文社区版（含更多本土场景角色）：
> `git clone https://github.com/jnMetaCode/agency-agents-zh.git`

### Step 3：安装 Harness Creator 技能

harness-creator 是 walkinglabs 官方提供的 Skill，本质是一个文件夹，安装方式就是把它复制到 Claude Code 的 skills 目录。

```bash
# 克隆整个教程仓库
git clone https://github.com/walkinglabs/learn-harness-engineering.git

# 确保 skills 目录存在
mkdir -p ~/.claude/skills

# 把 harness-creator 复制过去
cp -r learn-harness-engineering/skills/harness-creator ~/.claude/skills/

# 验证安装成功（应该看到 SKILL.md、templates/、references/ 等）
ls ~/.claude/skills/harness-creator/

# 仓库本身不需要保留，可以删掉
rm -rf learn-harness-engineering
```

安装后在 Claude Code 里直接用自然语言触发即可，不需要任何特殊命令：

```
帮我为 Cortex 项目创建一个生产级的 Harness，
技术栈是 Python FastAPI + React + MCP 协议，
需要支持 Planner/Generator/Evaluator 三角架构。
```

Claude Code 会自动识别并加载这个 skill，然后引导你生成 AGENTS.md、init.sh、feature-list.json 等文件。

> **说明**：harness-creator skill 装在 `~/.claude/skills/`（用户级），对你所有项目可用。它生成出来的 AGENTS.md 是项目级文件，放在各自的项目根目录。

### Step 4：初始化 Cortex 仓库

```bash
mkdir cortex && cd cortex
git init && git checkout -b main

mkdir -p \
  backend/src/{api/v1,core,storage,mcp,models,services} \
  backend/tests/{unit,integration} \
  frontend/src/{components,pages,hooks,api} \
  tests/e2e \
  artifacts \
  docs/{adr,specs} \
  scripts

git add . && git commit -m "chore: init project structure"
```

---

## 四、Harness 搭建（项目启动时做一次）

### Step 5：创建 AGENTS.md

这是整个 Harness 的核心文件，对应五个子系统：指令、状态、验证、范围、会话生命周期。

创建 `AGENTS.md`：

```
# Cortex AGENTS.md
# 所有 Agent 开始工作前必须读取本文件

## 【指令子系统】项目概要
Cortex：AI 记忆中枢，通过 MCP 协议提供有边界的长期记忆存储。
核心差异：个人/项目/团队三层记忆空间隔离，模型中立，用户数据主权。

## 【指令子系统】技术栈（严格遵守版本）
后端：
- Python 3.12 + FastAPI + SQLAlchemy 2.0（必须用 async 模式）
- PostgreSQL 16 + pgvector（云端）/ SQLite + sqlite-vec（本地）
- 测试：pytest + httpx | 类型：mypy --strict | 格式：ruff

前端：
- React 18 + TypeScript + Vite
- TailwindCSS + shadcn/ui
- 测试：vitest + @testing-library/react

MCP 层：
- Model Context Protocol 官方 Python SDK
- REST API 兜底（无 MCP 客户端时使用）

## 【指令子系统】架构约定
1. SQLAlchemy 必须用 2.0 async session（禁止 Session.query() 旧写法）
2. 每个 Memory Space 的数据物理隔离（独立 schema 前缀）
3. MCP 工具调用必须携带 space_id
4. 异常统一用 backend/src/core/exceptions.py 里的类
5. 前端 API 调用统一通过 frontend/src/api/ 目录

## 【状态子系统】进度追踪
- 当前 milestone：见 artifacts/plan.md 的 current_milestone 字段
- 最新进度：见 artifacts/status.md
- 最新评估反馈：见 artifacts/feedback.md

## 【验证子系统】验证命令
后端：
  pytest backend/tests/ -v --tb=short
  mypy backend/src --strict --no-error-summary
  ruff check backend/src

前端：
  cd frontend && npm run test
  cd frontend && npm run typecheck

集成（QA Agent）：
  pytest tests/e2e/ -v --tb=short

## 【验证子系统】完成定义
Generator 的工作只有满足以下所有条件才算完成：
- pytest / vitest 全部通过（0 failures）
- mypy / tsc 类型检查无报错
- ruff / eslint 格式检查无报错
- Evaluator 输出 PASS（不是 Generator 自己说完成）

## 【范围子系统】Agent 职责边界
Planner：只能写 artifacts/plan.md，不能碰任何源代码
后端 Generator：只能写 backend/src/ 和 backend/tests/
前端 Generator：只能写 frontend/src/
MCP Generator：只能写 backend/src/mcp/
Evaluator：只能写 artifacts/feedback.md 和 artifacts/status.md，不能改代码
QA Agent：只能写 tests/e2e/ 和 artifacts/qa-report.md

## 【会话生命周期】新会话启动顺序
1. 读取本文件（AGENTS.md）
2. 读取 artifacts/plan.md（了解当前 milestone 和验收标准）
3. 读取 artifacts/status.md（了解上次做到哪）
4. 读取 artifacts/feedback.md（有 FAIL 反馈时必须先看）
5. 告诉用户你了解到的当前状态和本次计划

## 【会话生命周期】会话结束前必须做
1. 更新 artifacts/status.md
2. git add . && git commit
3. 确认 git status 干净
```

```bash
git add AGENTS.md
git commit -m "harness: add AGENTS.md (five-subsystem structure)"
```

### Step 6：创建 Artifacts 通信文件

三个 Agent 通过文件交互，不共享 context：

```bash
# plan.md — Planner 输出，Generator 和 Evaluator 的共同输入
cat > artifacts/plan.md << 'EOF'
# Cortex 开发计划
current_milestone: M0（待 Planner 初始化）

## Milestone 列表
（由 Planner 填写后生效）
EOF

# status.md — 当前状态（每次会话结束更新）
cat > artifacts/status.md << 'EOF'
# 当前状态
最后更新：[日期]
当前 Milestone：M0
状态：初始化中

已完成：
- 项目初始化
- Harness 搭建

进行中：
（待填写）

未解决问题：
（待填写）
EOF

# feedback.md — Evaluator 输出（每次覆盖写入，不累积历史）
cat > artifacts/feedback.md << 'EOF'
# Evaluator 反馈
# 每次 Evaluator 运行后整体覆盖本文件（不累积）

verdict: PENDING
milestone: M0
时间：[待填写]

验证结果：
（待 Evaluator 填写）

失败原因（FAIL 时）：
（待填写）
EOF

git add artifacts/
git commit -m "harness: add artifacts communication files"
```

### Step 7：创建编排脚本

```bash
cat > scripts/init.sh << 'EOF'
#!/bin/bash
echo "=== Cortex 环境初始化 ==="
python --version && node --version
[ -f backend/requirements.txt ] && pip install -r backend/requirements.txt -q
[ -f frontend/package.json ] && cd frontend && npm install --silent && cd ..
echo "=== 初始化完成，请先阅读 AGENTS.md ==="
EOF

cat > scripts/run-milestone.sh << 'EOF'
#!/bin/bash
# 用法：bash scripts/run-milestone.sh M1
MILESTONE=${1:-"current"}
MAX_RETRIES=3
retry_count=0

echo "=== Cortex Harness 启动 | Milestone: $MILESTONE ==="
bash scripts/init.sh

while [ $retry_count -lt $MAX_RETRIES ]; do
  echo ""
  echo "--- 迭代 $((retry_count + 1)) / $MAX_RETRIES ---"
  echo ">>> 在 Claude Code 中运行对应 Generator（新窗口）"
  echo ">>> Generator 说完成后，按回车继续..."
  read -p ""

  echo ">>> 在新的 Claude Code 会话中运行 Evaluator"
  echo ">>> Evaluator 写完 feedback.md 后，按回车继续..."
  read -p ""

  VERDICT=$(grep "^verdict:" artifacts/feedback.md | awk '{print $2}')
  echo "Evaluator verdict: $VERDICT"

  if [ "$VERDICT" = "PASS" ]; then
    echo "✅ $MILESTONE PASS"
    git add . && git commit -m "milestone: $MILESTONE PASS"
    break
  elif [ "$VERDICT" = "HUMAN_NEEDED" ]; then
    echo "⚠️  需要人工介入，查看 artifacts/feedback.md"
    exit 1
  else
    retry_count=$((retry_count + 1))
    echo "❌ FAIL，将进行第 $((retry_count + 1)) 次迭代"
    echo "详细原因见 artifacts/feedback.md"
  fi
done

if [ $retry_count -ge $MAX_RETRIES ]; then
  echo "达到最大重试次数，请人工介入"
  exit 1
fi
EOF

chmod +x scripts/init.sh scripts/run-milestone.sh
git add scripts/
git commit -m "harness: add init and orchestration scripts"
```

---

## 五、日常开发：完整 Milestone 循环

每个 Feature 都走以下完整循环，按角色依次执行。

---

### 🗺️ 阶段 A：Planner（每个 Feature 只跑一次）

```bash
claude
```

**Planner Prompt**：

```
读取 AGENTS.md，然后作为 Planner，把以下需求分解成结构化的开发计划，
写入 artifacts/plan.md。

【本期需求】
[描述需求，例如：实现 Memory Space 管理功能。用户可以创建/读取/更新/删除
个人空间、项目空间。需要后端 API、前端管理页面、MCP 工具三个部分。]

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
```

**Planner 输出示例**（`artifacts/plan.md`）：

```markdown
# Cortex 开发计划
current_milestone: M1

## M1：Memory Space 数据模型 + CRUD API（后端）
负责 Generator：后端 Generator
任务：
- MemorySpace SQLAlchemy 2.0 Model
- CRUD Service 层（async）
- REST API：POST/GET/PUT/DELETE /api/v1/spaces

acceptance_criteria:
- pytest backend/tests/test_spaces.py 全部通过（≥8 个用例）
- mypy backend/src --strict 无报错
- GET /api/v1/spaces 返回 JSON 数组
- personal/project/team 三种 space_type 均可创建
- 删除后 GET 返回 404

不在本期范围：权限控制、跨 space 引用

## M2：Memory Space 前端管理页（前端）
负责 Generator：前端 Generator
...

## M3：MCP 工具层（MCP Generator）
...
```

```bash
git add artifacts/plan.md
git commit -m "plan: memory space feature milestones"
```

---

### 🏗️ 阶段 B：Generator（每个 Milestone 独立运行）

根据 plan.md 里当前 milestone 的"负责 Generator"选择对应角色。

**后端 Generator Prompt**：

```
读取（按顺序）：
1. AGENTS.md
2. artifacts/plan.md（找 current_milestone 的内容）
3. artifacts/feedback.md（有 FAIL 时先看这里）

作为后端工程师，完成当前 milestone 的所有任务。

工作规则：
- 小步提交，每完成一个独立模块就 git commit
- 不要自己验证然后说"完成了"，验证由 Evaluator 做
- 不要修改 artifacts/ 目录
- 有 FAIL 反馈时，先读清楚反馈再动手

提交格式：feat(model): / feat(service): / feat(api): / test(unit):

完成后说："Generator 完成，等待 Evaluator 验证"
```

**前端 Generator Prompt**：

```
读取 AGENTS.md 和 artifacts/plan.md（前端相关 milestone）。

作为前端工程师，完成前端 milestone。

技术约束：
- React 18 + TypeScript（严格模式）
- TailwindCSS + shadcn/ui
- 所有 API 调用通过 frontend/src/api/ 目录
- 组件必须有对应 vitest 单元测试

工作规则：
- 先实现核心交互逻辑，再做样式
- 小步提交：组件、hook、API 模块分开提交
- 不要修改 backend/ 和 artifacts/ 目录

完成后说："Generator 完成，等待 Evaluator 验证"
```

**MCP Generator Prompt**：

```
读取 AGENTS.md 和 artifacts/plan.md（MCP 相关 milestone）。

作为 MCP 协议工程师，实现 MCP 工具层。

技术约束：
- 使用官方 MCP Python SDK
- 每个 MCP 工具必须携带 space_id 参数
- 工具命名：动词_名词（write_memory, search_memory, list_spaces）
- 每个工具必须有完整的 schema 定义和错误处理

完成后说："Generator 完成，等待 Evaluator 验证"
```

---

### 🔍 阶段 C：Evaluator（每次 Generator 完成后，新会话独立运行）

**关键**：Evaluator 必须在**新的 Claude Code 会话**中运行，不能和 Generator 共享对话历史。

```bash
# 开新终端
claude
```

**Evaluator Prompt**：

```
读取：
1. AGENTS.md
2. artifacts/plan.md（当前 milestone 的 acceptance_criteria）

你是 Evaluator。你的任务是独立验证 Generator 的产出。

【操作顺序，必须严格遵守】
第一步：只读 acceptance_criteria，完全不看代码
第二步：根据 acceptance_criteria 设计你的验证方案（写下来！）
第三步：再去看 Generator 写的代码
第四步：执行验证命令
第五步：逐条对照 acceptance_criteria 写结果
第六步：写 verdict

【验证命令（后端 milestone）】
pytest backend/tests/ -v --tb=short 2>&1 | tail -40
mypy backend/src --strict --no-error-summary

【验证命令（前端 milestone）】
cd frontend && npm run test -- --reporter=verbose 2>&1 | tail -40
cd frontend && npm run typecheck

【输出到 artifacts/feedback.md，整体覆盖写入】
---
verdict: PASS 或 FAIL 或 HUMAN_NEEDED
milestone: [id]
时间：[当前时间]

## 我的验证方案（看代码前设计的）
[列出你打算怎么检查每条 acceptance_criteria]

## 逐条验证结果
[每条 criteria → PASS 或 FAIL，附上证据]

## 命令输出摘要
[关键命令的实际输出]

## verdict 理由
[为什么这个 verdict]

## 修复建议（FAIL 时必填，给 Generator 看）
[具体哪条没过，怎么修复]
---

【verdict 规则】
PASS：所有 acceptance_criteria 全部满足
FAIL：任何一条不满足（给出具体修复建议）
HUMAN_NEEDED：发现架构级问题、安全漏洞、或超出 milestone 范围的大问题
```

---

### 🔁 内循环：FAIL → Generator 修复 → Evaluator 再验

```
Evaluator 输出 FAIL
    ↓
Generator 新会话，读取 artifacts/feedback.md 里的修复建议
    ↓
Generator 修复，git commit
    ↓
Evaluator 新会话，再次独立验证
    ↓
直到 PASS（最多3次，超限人工介入）
```

---

### 📋 阶段 D：QA Agent（所有相关 Milestone PASS 后）

```
读取 AGENTS.md 和 artifacts/plan.md。

你是 QA Agent，负责端到端集成测试。
当前要验证的功能：Memory Space（后端 API + 前端界面 + MCP 工具）

【测试场景】

场景 1 - 完整生命周期：
  创建 personal 空间 → GET 验证存在
  → 更新名称 → GET 验证新名称
  → 删除 → GET 验证返回 404

场景 2 - MCP 工具连通性：
  通过 MCP list_spaces 列出空间（期望：正确返回列表）
  通过 MCP write_memory 写入内容（期望：200 成功）
  通过 MCP search_memory 检索（期望：返回刚写入的内容）

场景 3 - 空间隔离性（核心！）：
  在 personal 空间写入内容 A
  在 project 空间写入内容 B
  search_memory(space_id=personal) 不得返回内容 B

场景 4 - 错误处理：
  访问不存在的 space_id → 期望 404
  不携带 space_id 的 MCP 调用 → 期望明确错误信息

【输出到 artifacts/qa-report.md】
每个场景：PASS / FAIL + 详细结果

最后一行必须是：
QA VERDICT: PASS 或 QA VERDICT: FAIL
```

---

## 六、Git 分支策略

```
main
  └── develop
        ├── feat/M1-space-backend        ← 后端 Generator
        ├── feat/M2-space-frontend       ← 前端 Generator
        ├── feat/M3-space-mcp            ← MCP Generator
        └── feat/space-integration       ← QA 通过后三支合并
```

**提交规范**（Agent 也必须遵守）：

```
feat(model): add MemorySpace model with space isolation
feat(service): add async CRUD service for memory spaces
feat(api): add REST endpoints for space management
feat(ui): add SpaceList and SpaceCreate components
feat(mcp): add write_memory tool with space_id validation
test(unit): add space CRUD unit tests
test(e2e): add cross-space isolation test
harness: update AGENTS.md with frontend constraints
```

---

## 七、Phase 1 MVP Milestone 全表

| Milestone | 功能 | Generator | Evaluator 验收核心 | 预计迭代数 |
|-----------|------|-----------|-------------------|-----------|
| M1 | Memory Space 数据模型 + CRUD API | 后端 | pytest ≥8 条 + mypy 通过 | 1-2 |
| M2 | Memory Space 前端管理页 | 前端 | vitest ≥5 条 + 页面可操作 | 1-2 |
| M3 | MCP Server + 3 个工具（write/search/list） | MCP | Claude Desktop 可调用 MCP 工具 | 2-3 |
| M4 | L2 原始内容存储 + 向量化（pgvector） | 后端 | 相似度搜索返回相关结果 | 2-3 |
| M5 | 前端内容管理界面（查看/搜索记忆） | 前端 | UI 连通后端 search API | 1-2 |
| M6 | 本地 SQLite 模式 | 后端 | 本地和云端接口一致 | 2-3 |
| M7 | 端到端集成验证 | QA | 4 个场景全部 QA VERDICT: PASS | 1-2 |

---

## 八、关键坑 & 解法

### 坑 1：Evaluator 看了代码再设计测试（失去独立性）

这是最常见的失败模式。Evaluator 会不自觉地"迁就"Generator 的实现——按代码的逻辑写测试，什么都能过。

**解法**：检查 feedback.md 里有没有"我的验证方案（看代码前设计的）"这一节。如果没有，说明 Evaluator 跳步了，重新运行。在 Prompt 里加粗强调第一步"完全不看代码"。

### 坑 2：Generator 说完成了，但验证命令报错

**这不是坑，这是正确运行。** FAIL 是有价值的信号，记录每次 FAIL 的类型，几轮之后补充到 AGENTS.md 变成永久约束，下次 Generator 就不会再犯同类错误。

### 坑 3：新会话 Agent 不知道上次做到哪

**解法**：每次新会话第一句：
```
先读 AGENTS.md + artifacts/status.md + artifacts/feedback.md，
告诉我当前状态，然后我们再开始。
```

### 坑 4：前后端同时开发，Git 冲突

**解法**：Phase 1 按 Milestone 串行。后端 M1 PASS 后再开前端 M2。用不同 feature branch，合并时 `--no-ff`。

### 坑 5：Evaluator 输出 HUMAN_NEEDED

**这是 Harness 的人机协作入口，不要慌。**

读 feedback.md 的原因，判断类型：
- 架构级问题 → 让 Planner 重新规划这个 milestone
- 安全/隔离问题 → 升级到 AGENTS.md 变成永久约束
- 超出范围的功能 → 新建 Milestone，下期做

---

## 九、快速参考卡

```
每次新会话启动：
  □ git status（确认在正确分支）
  □ bash scripts/init.sh
  □ cat artifacts/status.md
  □ cat artifacts/feedback.md
  □ claude（启动 Claude Code）
  □ 让 Agent 先读 AGENTS.md + status.md + feedback.md

每个 Milestone 的标准循环：
  □ Planner → artifacts/plan.md（只做一次）
  □ Generator（新会话）→ 小步 git commit → 说"等待 Evaluator"
  □ Evaluator（新会话！独立！）→ 先设计测试 → 再看代码 → feedback.md
  □ FAIL → Generator 读 feedback → 修复 → 回到 Evaluator
  □ PASS（≤3次迭代）→ QA Agent → qa-report.md
  □ QA PASS → git merge → 更新 status.md

会话结束前：
  □ 更新 artifacts/status.md
  □ git add . && git commit
  □ git status 确认干净
```

---

## 十、参考资料

- Harness 工程教程（中文）：https://walkinglabs.github.io/learn-harness-engineering/zh/
- 三 Agent 架构实战案例：https://alexjj009.github.io/2026/04/04/harness-engineering-practice-2026/
- agency-agents（英文原版）：https://github.com/msitarzewski/agency-agents
- agency-agents（中文社区版）：https://github.com/jnMetaCode/agency-agents-zh
- wshobson/agents（更丰富的编排）：https://github.com/wshobson/agents
- Anthropic 长任务 Harness：https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents
- Anthropic 应用开发 Harness：https://www.anthropic.com/engineering/harness-design-long-running-apps

---

*SOP 版本：v2.1 | 修正：Step 3 安装命令改为真实的 git clone + cp 方式*
*最后更新：2026-05-24*
