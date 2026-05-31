# Cortex 个人 AI 数据资产工作台 — UI Design Brief

> **对应 Feature**: feat-009 | **状态**: in-progress | **设计日期**: 2026-05-31  
> **设计角色**: UI Designer | **实施方**: Frontend Generator  
> **参考文件**: `docs/PRD/Cortex-产品定位文档-v2.md` · `docs/specs/Cortex-个人AI数据资产控制台设计规范.md` · `feature_list.json` · `frontend/src/App.tsx`

---

## 1. 产品定位判断：Cortex 不是聊天客户端

### 现状问题

当前 `frontend/src/App.tsx` 虽然已从纯 demo 初步改造为 "Memory Center"，但以下语义仍不清晰：

- 左侧导航展示的是 `写入记忆`、`语义搜索`、`MCP 接入`、`边界审计` 四个功能入口，**没有按资产维度组织**
- 主区承载了 "Memory 工作台" 内容，但尚缺少 Agents、Skills、MCP、Harness 的独立面板切换
- 整个 UI 仍然是一个单页面承载所有功能，没有明确的 **导航 → 资产面板** 映射关系

### 设计定位声明

> Cortex 是**个人 AI 数据资产底座**，不是聊天客户端、不是笔记应用、不是权限后台。
>
> 它管理用户的五项数字资产——Memory、Agent、Skill、MCP、Harness——每一项都有空间边界、存储位置和调用权限。
>
> 界面应当像**本地桌面工具 + AI 基础设施控制台**：安静、可信、信息密度适中。

### 核心设计原则

| # | 原则 | 说明 |
|---|------|------|
| 1 | 资产即导航 | 左侧导航列出五项资产，而不是功能动作 |
| 2 | 空间即语境 | 所有操作绑定当前 space，永远可见 |
| 3 | 边界即特性 | 数据边界不是安全约束，而是产品核心价值 |
| 4 | 沉默但可查 | 不推送通知，不弹欢迎，所有信息可查可追溯 |
| 5 | 模型不可见 | 不展示任何模型 logo、模型品牌色、模型聊天语义 |

---

## 2. 信息架构

### 三栏布局总览

```
┌─────────────────────────────────────────────────────────────────────┐
│ Top Bar: [Cortex] · [当前 space badge] · [存储模式] · [MCP 状态] · [···] │
├──────────────┬─────────────────────────────┬───────────────────────┤
│ LEFT NAV     │ MAIN WORKSPACE              │ RIGHT INSPECTOR       │
│ 260-300px    │ flex-1                      │ 320-360px             │
│              │                             │                       │
│ Spaces       │ 当前选中资产的主工作区        │ 个人数据边界提示面板    │
│ ├ Personal   │                             │                       │
│ ├ Project A  │ 默认：Memory 工作台          │ 当前 space 信息        │
│ ├ Project B  │                             │ 存储策略               │
│ │            │ 可选：Agent 面板             │ MCP 接入状态           │
│ Assets       │ │ 可选：Skill 面板           │ 跨空间读写规则          │
│ ├ Memory     │ │ 可选：MCP 面板             │ Harness 运行证据        │
│ ├ MCP        │ │ 可选：Harness 面板         │                       │
│ ├ Agents     │                             │                       │
│ ├ Skills     │                             │                       │
│ ├ Harness    │                             │                       │
└──────────────┴─────────────────────────────┴───────────────────────┘
```

### 导航 → 面板映射

| 左侧导航项 | 主工作区面板 | 右侧 Inspector 联动 | 当前 API 状态 |
|------------|-------------|---------------------|--------------|
| **Spaces > Personal** | Memory 工作台 | 显示 personal 边界 | ✅ API 就绪 |
| **Spaces > Project X** | Memory 工作台（X 空间语境） | 显示 project X 边界 | ✅ API 就绪 |
| **Assets > Memory** | Memory 工作台（当前 space） | 显示边界策略 | ✅ API 就绪 |
| **Assets > MCP** | MCP 接入配置面板 | 显示 MCP 边界 | ⚠️ 需前端面板 |
| **Assets > Agents** | Agent 资产登记面板 | 显示 Agent 权限 | ⚠️ 需前端面板 |
| **Assets > Skills** | Skill 资产登记面板 | 显示 Skill 边界 | ⚠️ 需前端面板 |
| **Assets > Harness** | Harness 运行证据面板 | 显示 Harness 状态 | ⚠️ 需前端面板 |

> **约束**：Agents、Skills、Harness 面板 v1 只做**轻量资产展示/占位**，不实现 runtime、编排或市场。MCP 面板展示配置、工具列表、连接状态。

### 导航切换逻辑

1. 点击 **Spaces 下的空间** → Main 切换到该空间的 Memory 工作台
2. 点击 **Assets 下的资产类型** → Main 切换到对应的资产面板
3. **Right Inspector** 跟随选中的 space 和资产上下文联动
4. 当前 active space 在所有面板中始终显示

---

## 3. 视觉系统

### 3.1 颜色体系

严格遵守 `docs/specs/` 中定义的语义色体系。

#### 基础色（中性）

| Token | Tailwind | 用途 |
|-------|----------|------|
| App 背景 | `bg-slate-100` | 应用窗外层背景 |
| 面板背景 | `bg-white` | 主工作区、卡片 |
| 侧栏背景 | `bg-slate-50` | 左右侧面板背景 |
| 边界线 | `border-slate-200` | 面板分割、卡片边框 |
| 输入框边框 | `border-slate-300` | 表单控件边框 |
| 主文字 | `text-slate-950` | 标题、关键数值 |
| 正文 | `text-slate-700` | 段落、描述 |
| 次级 | `text-slate-500` | 辅助信息、提示 |
| 弱提示 | `text-slate-400` | 标签、占位符 |
| 主操作 | `bg-blue-600 hover:bg-blue-700 text-white` | 主要按钮、确认 |

#### 语义色（功能色，非装饰色）

| 语义 | Tailwind | 用途 | 示例 |
|------|----------|------|------|
| Personal | `emerald-50` bg · `emerald-700` text · `emerald-100` border | 个人空间标识、本地连接 | 选中 personal、Isolated badge |
| Project | `blue-50` bg · `blue-700` text · `blue-100` border | 项目空间、主操作 | 选中 project、主按钮 |
| MCP/Agent | `cyan-50` bg · `cyan-700` text | 工具接入、调用状态 | MCP Ready badge、Agent 标签 |
| Skill | `violet-50` bg · `violet-700` text | Skill 资产标签（小面积） | Skill 类型标签 |
| Harness | `amber-50` bg · `amber-700` text | 运行证据、待确认 | 验证状态、pending badge |
| Danger | `rose-50` bg · `rose-700` text | 错误、越界、删除 | 错误 alert、跨空间禁止 |
| Info | `bg-blue-50 text-blue-700` | 边界提示 | "仅当前空间可见" |

> **规则**：语义色只用于表达状态和空间类型。禁止装饰性渐变、大面积色块、霓虹色。

### 3.2 字体层级

| 层级 | 类名 | 字重 | 用途 |
|------|------|------|------|
| 页面标题 | `text-lg font-semibold` | 600 | 主工作区标题 |
| 区块标题 | `text-sm font-semibold` | 600 | 面板内区块标题 |
| 资产名 | `text-sm font-medium` | 500 | 导航项、资产名称 |
| 正文 | `text-sm leading-6` | 400 | 记忆内容、说明文字 |
| 辅助 | `text-xs` | 400 | 次要信息、时间戳、计数 |
| 代码/ID | `font-mono text-xs` | 400 | 工具名、元数据、ID、配置 |
| input/textarea | `text-sm` | 400 | 表单输入内容 |

> 禁止动态视口单位 (`vw`/`vh`) 控制字号。所有字号用 `text-*` token。

### 3.3 Spacing 系统

| 层级 | Tailwind | 用途 |
|------|----------|------|
| 面板内边距 | `p-4` (必要时 `p-5`) | 左右面板、主区面板 |
| 区块间距 | `space-y-4` / `space-y-5` | 垂直区块排列 |
| 栅格间距 | `gap-2` / `gap-3` / `gap-4` | grid 栅格 |
| 内边距小控件 | `px-2 py-1` / `px-3 py-2` | badge、按钮、小标签 |
| 导航项内距 | `px-3 py-2` | 左侧导航项 |

### 3.4 Radius 系统

| 层级 | Tailwind | 用途 |
|------|----------|------|
| 面板 | `rounded-lg` | 主面板、侧面板（视觉区隔） |
| 卡片 | `rounded-md` | 独立记录、配置块、状态块 |
| 按钮 | `rounded-md` | 主操作、次操作按钮 |
| Badge 标签 | `rounded-md` | 语义标签、状态标记 |
| 导航项 | `rounded-md` | 左侧导航选中项 |

> 禁止 `rounded-3xl`、巨型圆角、卡片套卡片。

### 3.5 阴影系统

| 层级 | Tailwind | 用途 |
|------|----------|------|
| 0 | `shadow-none` | 面板间分割用 border，不用 shadow |
| 1 | `shadow-sm` | hover 卡片、选中状态（必要时） |

> **禁止大面积阴影**。Cortex 界面以边框分割为主，不用浮层阴影模拟层级。

### 3.6 浅色/深色模式原则

**MVP 阶段只做浅色模式**，深色模式遵循以下原则为后续预留：

- 所有颜色通过 Tailwind 语义 token 表达（如 `text-slate-700`），深色模式只需覆盖 token
- 不依赖 `bg-white` 硬编码白色背景——但 MVP 阶段允许简化
- 深色模式下：`slate-100` → `slate-900` 映射，语义色 `*-50` → `*-950`/`*-900` 映射
- 不做深色模式的独立设计，等 P2 再做

---

## 4. Top Bar 设计

### 位置与高度

- 整个三栏布局的顶部，固定高度 `h-11`
- 跨三栏无缝横条，不切分

### 内容

```
┌────────────────────────────────────────────────────────────────────┐
│ 🧠 Cortex          [personal]  [Local SQLite]  [MCP Ready]      ⚙ │
└────────────────────────────────────────────────────────────────────┘
```

| 元素 | 内容 | 说明 |
|------|------|------|
| 最左 | `Cortex` (`text-sm font-semibold text-slate-900`) | 产品名，非 logo |
| 空间中段 | `[personal]` / `[project:cortex]` badge | 始终显示当前 active space |
| 存储状态 | `[Local SQLite]` / `[Cloud]` | 当前存储模式 |
| MCP 状态 | `[MCP Ready]` / `[MCP Disconnected]` | 连接状态 |
| 最右 | `⚙` 设置（或 `···` 更多） | 预留扩展入口 |

> 当前 Top Bar 已在 App.tsx 中实现了一部分（header 含 `Cortex Memory Center` 标题 + space type + `Local SQLite` + `Isolated` 标签），需要改为上述结构。

---

## 5. 核心组件设计

### 5.1 左侧导航 (Left Sidebar)

#### 结构分层

```
┌─ Left Sidebar ─────────────────────┐
│                                     │
│  Spaces                             │
│  ┌────────────────────────────────┐ │
│  │ □ Personal                 12 │ │ ← emerald 选中态
│  │ □ project:a               —  │ │
│  │ □ project:b               3  │ │ ← blue 选中态
│  │ [+ 项目空间]                  │ │
│  └────────────────────────────────┘ │
│                                     │
│  Assets                             │
│  ┌────────────────────────────────┐ │
│  │ 📄 Memory          ● active  │ │ ← 当前激活面板
│  │ 🔌 MCP                        │ │
│  │ 🤖 Agents          v1 only    │ │
│  │ ⚡ Skills          v1 only    │ │
│  │ 📋 Harness                     │ │
│  └────────────────────────────────┘ │
│                                     │
│  记忆总览（紧凑）                    │
│  ┌──────────┬─────────┬──────────┐ │
│  │ 个人  1   │ 项目  2  │ 记忆 N   │ │
│  └──────────┴─────────┴──────────┘ │
└─────────────────────────────────────┘
```

#### Spaces 区

- 分组标题：`Spaces` (`text-xs text-slate-400 font-medium uppercase tracking-wider`)
- Personal 始终在列表第一项
- Project 列表在 Personal 下方
- 每项右侧显示 `memory_count`
- 选中 personal 用 emerald 小面积强调；选中 project 用 blue 小面积强调
- 底部有「创建项目空间」入口（当前已在 App.tsx 底部表单，可保留但移到 inline 入口）

#### Assets 区

- 分组标题：`Assets` (`text-xs text-slate-400 font-medium uppercase tracking-wider`)
- 五项资产列表：Memory、MCP、Agents、Skills、Harness
- 每项左侧 icon（纯文字符号或简单 Unicode 符号，不引入 icon 库）
- 当前激活的资产面板用 `bg-slate-200/70 text-slate-900` 小面积强调
- MCP、Agents、Skills 当前不可用或 v1-only 时，右侧标注 `v1 only` / `coming soon`

> **当前与 `App.tsx` 的差异**：左侧需要从「功能入口列表」重构为「Spaces + Assets」双层导航。当前的写入/搜索/MCP/边界四个功能按钮移除，改为资产维度。

### 5.2 空间导航 (Space Switcher)

**复用当前 `App.tsx` 中的空间选择逻辑**，但展示形式调整为：

1. 左侧 Spaces 列表直接选择 → 切换当前 active space
2. 选中后 Top Bar 的 `[personal]` / `[project:{name}]` badge 同步更新
3. 主区 Memory 工作台自动加载新 space 的记忆数据
4. Right Inspector 切换为新 space 的边界信息

**选中态规范**：
- personal: `border-emerald-200 bg-emerald-50 text-emerald-900`
- project: `border-blue-200 bg-blue-50 text-blue-900`

**交互状态**：

| 状态 | 行为 |
|------|------|
| 默认 | 显示空间名 + memory_count |
| hover | `bg-slate-200/70` 轻量提升 |
| 选中 | 按空间类型使用 emerald/blue 强调 |
| 无 Personal | 显示"创建个人空间"按钮（当前已实现） |
| 无项目 | 显示虚线占位框"暂无项目空间"（当前已实现） |

### 5.3 Memory 工作台 (默认主面板)

#### 结构

```
┌─ Main: Memory 工作台 ───────────────────────────────┐
│                                                       │
│  ┌─ 空间概览 ──────────────────────────────────────┐ │
│  │ 当前 Memory Space: personal (或个人/项目空间名称)  │ │
│  │ 管理长期记忆、空间边界和 MCP 召回，不承载聊天对话。 │ │
│  │ [个人 1]  [项目 2]  [记忆 N]                    │ │
│  └────────────────────────────────────────────────┘ │
│                                                       │
│  ┌─ 沉淀记忆 ───────────────────────────────────────┐ │
│  │ 记录一个决策、约定、偏好、踩坑或参考资料。         │ │
│  │ [仅当前空间可见]                                 │ │
│  │ ┌──────────────────────────────────────────────┐ │ │
│  │ │ textarea (min-h-28)                           │ │ │
│  │ └──────────────────────────────────────────────┘ │ │
│  │ 元数据 [input]    [写入 personal]                │ │
│  └────────────────────────────────────────────────┘ │
│                                                       │
│  ┌─ 最近沉淀 ───────────────────┐ ┌─ 语义搜索 ────┐ │
│  │ [L2 原始内容]               │ │ [recall]     │ │
│  │                              │ │ [搜索输入 ______]│ │
│  │ memory · YYYY-MM-DD          │ │               │ │
│  │ 记忆内容...                   │ │ 搜索结果       │ │
│  │ metadata / tags              │ │ content       │ │
│  │                              │ │ similarity    │ │
│  │ ...                          │ │ metadata      │ │
│  └──────────────────────────────┘ └───────────────┘ │
└───────────────────────────────────────────────────────┘
```

#### 保留当前 App.tsx 中的内容（已验证可用）

- 空间概览区块（当前 `App.tsx` lines 422-454）
- 沉淀记忆表单（lines 456-501）
- 最近沉淀列表（lines 503-550）
- 语义搜索区块（lines 552-600）

#### 需要调整的内容

| 当前 | 调整为 |
|------|--------|
| Header 标题 "Cortex Memory Center" | Top Bar 统一展示 "Cortex" |
| 主区可展示所有内容 | 添加导航切换逻辑，默认显示 Memory 工作台 |
| 搜索侧边位置固定 | 保留与最近沉淀的并排布局（xl 以上）|

#### 关键文案（禁止聊天语义）

| 语境 | 正确文案 | 错误文案 |
|------|---------|---------|
| 写记忆 | "沉淀记忆" · "记录一个决策、约定、偏好、踩坑或参考资料" | "发送消息" · "新对话" |
| 查记忆 | "最近沉淀" · "按当前空间读取" | "聊天历史" · "最近会话" |
| 搜索 | "语义搜索" · "只搜索当前选中的 Memory Space" | "搜索所有对话" |
| 按钮 | "写入 personal" / "写入 project:cortex" | "发送" · "提交" |
| 空状态 | "这个空间还没有长期记忆" | "暂无消息" · "开始对话" |
| 标签 | "L2 原始内容" · "仅当前空间可见" | — |

### 5.4 MCP 接入面板

#### 定位
MCP 是横跨所有 AI 工具的统一接入层，不是某个工具的专属配置。

#### 内容

- **连接状态**：`MCP Ready` / `Not Connected`
- **工具列表**（每行展示）：
  - `cortex.list_spaces` · Available
  - `cortex.add_memory` · Requires space
  - `cortex.search` · Space-scoped
  - `cortex.get_recent` · Space-scoped
- **配置代码块**（带 copy 按钮）
- **工具约束说明**：所有 MCP 调用必须携带 `space` 参数，缺失/非法 space 返回结构化错误

#### 当前状态复用

当前 `App.tsx` 的右侧 Inspector 中已包含 MCP 工具列表和配置代码块（lines 632-646），可迁移到主区 MCP 面板。

### 5.5 Agent 资产面板 (v1 · 轻量占位)

#### 定位
v1 不做 Agent runtime、编排或自动执行。只展示资产登记和权限。

#### 内容

- 说明条：`v1 only: Agent 资产登记与权限展示，不包含运行时。`
- Agent 假设列表（接口就绪后可展示）：
  - name · purpose · readable spaces · writable spaces · allowed MCP tools · last run
- 每条标注：`Agent 写入长期记忆需确认`
- 无 Agent 时：`暂无 Agent 资产`

### 5.6 Skill 资产面板 (v1 · 轻量占位)

#### 定位
v1 只展示用途、输入输出、依赖空间和输出策略。

#### 内容

- 说明条：`v1 only: Skill 资产登记，不包含 Skill 市场。`
- Skill 假设列表：
  - name · purpose · input · output · linked space · output persistence policy
- 无 Skill 时：`暂无 Skill 资产`
- 每项标注：`Skill 输出若要长期保存，必须经过用户确认`

### 5.7 Harness 运行证据面板

#### 定位
Harness 是 AI coding 项目的可见证据资产，不泛化成通用 DevOps。

#### 内容

- current feature · status · required verification commands
- latest init/test/lint/typecheck result
- Evaluator status · QA status · session-handoff status
- Harness 记录可导出

#### 数据来源

Harness 面板的数据来自 `artifacts/` 目录下的本地文件：
- `feature_list.json` → feature 状态
- `artifacts/plan.md` → 当前 milestone
- `artifacts/feedback.md` → Evaluator 结论
- `artifacts/qa-report.md` → QA 结论
- `session-handoff.md` → 交接状态

> 当前无 API 接口提供这些数据，Harness 面板 v1 可先展示静态占位或样例数据。

### 5.8 右侧边界提示面板 (Space Inspector)

#### 定位
「个人数据边界提示面板」——回答用户最关心的问题，不是复杂权限后台。

#### 当前状态

`App.tsx` 已实现右侧面板（lines 606-657），包含：
- 边界策略区块（默认隔离、MCP 携带 space、跨空间检索）
- MCP 接入区块（工具列表 + 配置代码块）
- 推荐工作流

#### 增强建议

| 区块 | 当前 | 增强 |
|------|------|------|
| 当前 space | — | 添加当前 active space 的名称和类型 |
| 存储策略 | 仅有 `Local SQLite` tag | 扩展为：存储位置、本地优先策略 |
| 边界策略 | ✅ 已实现 | 保持 |
| MCP 状态 | ✅ 已实现 | 与主区 MCP 面板联动 |
| Agent/Skill 权限 | — | 添加 Agent/Skill 读写权限简要说明 |
| 跨空间读取 | ✅ 已实现 "禁止" | 保持 |
| 写入确认 | — | 添加 "Agent/Skill 写入长期记忆需确认" |
| 导出/销毁入口 | — | 预留导出入口 |

---

## 6. 交互状态设计

### 6.1 未选择空间

```
┌─────────────────────────────────────┐
│  ✦ 选择一个 Memory Space 开始       │
│                                     │
│  请在左侧选择一个 personal 或        │
│  project 空间来管理长期记忆。        │
│                                     │
│  [创建个人空间]                      │
└─────────────────────────────────────┘
```

- 主区展示引导状态，而不是空白页
- Top Bar 的 space badge 显示 `未选择空间`
- 搜索和写入按钮禁用

### 6.2 空空间（已选空间但没有记忆）

```
「这个空间还没有长期记忆」
「写入第一条 personal 记忆」← 引导按钮
```

- 使用虚线边框 `border-dashed border-slate-300` 视觉区隔（当前已实现）
- 提供引导：直接跳转到写表单

### 6.3 写入状态

| 子状态 | 视觉 | 说明 |
|--------|------|------|
| 空闲 | 表单可见，按钮文字「写入 personal」 | 当前 space 名动态填充 |
| 写入中 | 按钮 `disabled + bg-slate-300`，文字变为「正在写入...」 | 按钮不可重复点击 |
| 成功 | 不弹 toast，不清空表单（或让用户自行决定），刷新列表 | 避免打扰式反馈 |
| 失败 | 红色 alert 显示错误信息，表单内容保留 | 用户可修改后重试 |

### 6.4 搜索状态

| 子状态 | 视觉 | 说明 |
|--------|------|------|
| 空闲 | 搜索框 placeholder 动态显示当前 space | placeholder = `搜索 personal 内的长期记忆` |
| 搜索中 | 按钮 `disabled`，文字「搜索中」 | — |
| 结果为空 | `没有在当前空间找到相关记忆` 虚线框 | 不显示「没有结果，换个问题试试」聊天式文案 |
| 有结果 | 列表显示 content + similarity + metadata | similarity 用 `font-mono text-xs text-emerald-700` |

### 6.5 MCP 配置状态

| 子状态 | 视觉 |
|--------|------|
| 已配置（当前默认） | `MCP Ready` badge · 代码块显示配置 · 工具列表 |
| 未配置 | `MCP Not Connected` · 显示配置引导 · 提示「配置后可在外部 AI 工具中调用」 |
| 配置错误 | `MCP Error` · 显示错误信息和排查步骤 |

### 6.6 错误提示

- 使用红色 alert 区块：`border-red-200 bg-red-50 text-red-700` · `role="alert"`
- 错误信息需指出边界或连接问题：
  - `当前 MCP 调用缺少 space 参数`
  - `{space} 空间不存在`
  - `后端服务未启动，请运行 ./init.sh`
- 禁止笼统的 `Something went wrong`

---

## 7. React/Tailwind 落地建议

### 7.1 推荐的组件层级

```
frontend/src/
├── App.tsx                          # 三栏布局 + 路由/状态
├── api/                             # API 调用层（已有）
│   ├── spaces.ts
│   └── memories.ts
├── components/
│   ├── layout/
│   │   ├── TopBar.tsx               # 顶部栏：Cortex / space / 状态
│   │   ├── LeftSidebar.tsx          # 左侧导航：Spaces + Assets
│   │   └── RightInspector.tsx       # 右侧边界提示面板
│   ├── spaces/
│   │   ├── SpaceList.tsx            # 空间列表（personal + projects）
│   │   ├── SpaceItem.tsx            # 单个空间项
│   │   └── CreateProjectForm.tsx    # 创建项目空间表单
│   ├── memory/
│   │   ├── MemoryWorkspace.tsx      # Memory 工作台主面板
│   │   ├── SpaceOverview.tsx        # 空间概览统计
│   │   ├── MemoryComposer.tsx       # 沉淀记忆表单
│   │   ├── MemoryList.tsx           # 最近沉淀列表
│   │   └── SemanticSearch.tsx       # 语义搜索区域
│   ├── assets/
│   │   ├── McpPanel.tsx             # MCP 接入面板
│   │   ├── AgentsPanel.tsx          # Agent 资产面板 (v1)
│   │   ├── SkillsPanel.tsx          # Skill 资产面板 (v1)
│   │   └── HarnessPanel.tsx         # Harness 运行证据面板
│   └── shared/
│       ├── Badge.tsx                # 语义标签（复用空间类型/状态）
│       ├── EmptyState.tsx           # 空状态占位
│       ├── ErrorAlert.tsx           # 错误提示
│       └── CodeBlock.tsx            # 代码块 + copy 按钮
```

### 7.2 布局栅格实现

```tsx
// App.tsx 三栏布局骨架
<div className="h-screen overflow-hidden bg-slate-100 text-slate-950">
  <main className="grid h-full grid-cols-1 overflow-hidden lg:grid-cols-[260px_minmax(0,1fr)] xl:grid-cols-[260px_minmax(0,1fr)_340px]">
    <TopBar className="col-span-full" />
    <LeftSidebar />
    <section className="flex min-h-0 flex-col bg-white overflow-y-auto">
      {/* 根据 activeAsset 渲染对应面板 */}
    </section>
    <RightInspector className="hidden xl:flex" />
  </main>
</div>
```

> **注意**：当前 `App.tsx` 的 grid 定义是 `lg:grid-cols-[300px_minmax(0,1fr)_340px]`，左侧 300px 略宽，建议调整为 260px 以容纳更多导航内容同时保持紧凑。

### 7.3 响应式策略

| 断点 | 布局 | 说明 |
|------|------|------|
| `xl` (≥1280px) | 三栏完整 | 左 260 + 中 flex + 右 340 |
| `lg` (≥1024px) | 两栏：左 + 中 | 右侧边栏隐藏或可折叠 |
| `<lg` | 单栏 | 左侧导航变为 hamburger / 底部 tab |

### 7.4 可访问性注意点 (WCAG AA)

| # | 要求 | 实现方式 |
|---|------|---------|
| 1 | 颜色对比度 ≥4.5:1 | 使用 Tailwind 预设 token（slate-700/900 在 white 背景上 ≥ 4.5:1） |
| 2 | 语义色不可作为唯一信息通道 | 空间类型差异同时用颜色 + 文字 + icon 表达 |
| 3 | 键盘导航 | 所有交互元素可 tab 到达，按钮/链接可用 Enter 触发 |
| 4 | Focus 可见 | `focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2` |
| 5 | ARIA label | 表单控件有 `aria-label` 或 `<label>` 关联；导航用 `<nav aria-label="...">` |
| 6 | 角色标注 | 动态区域用 `role="region"` + `aria-label`；错误用 `role="alert"` |
| 7 | 减少动效 | 不引入自动动画、轮播、闪烁元素 |

### 7.5 开发顺序建议

```
Phase 1: 重构布局（保持功能不变）
1. 将 App.tsx 拆分为 TopBar + LeftSidebar + RightInspector
2. 验证现有功能（空间列表、记忆写入搜索）在新结构下正常

Phase 2: 资产面板
3. 添加 activeAsset 状态和导航切换
4. 创建 Assets 导航组（Memory / MCP / Agents / Skills / Harness）
5. Memory 作为 default 面板（复用现有代码）
6. MCP 面板（复用现有右侧面板中的 MCP 内容）
7. Agents 面板（v1 占位）
8. Skills 面板（v1 占位）
9. Harness 面板（v1 占位）

Phase 3: 右侧面板增强
10. 将 RightInspector 聚焦为边界提示
11. 联动当前 space 和资产上下文
```

---

## 8. 设计 QA Checklist

Frontend Generator 实施完成后，由 UI Designer 或 Evaluator 按以下 checklist 逐条验收。全部通过后标记为设计验收通过。

### 8.1 定位检查

- [ ] 首屏没有聊天客户端语义（无「新对话」「发送消息」「聊天历史」「继续对话」）
- [ ] 首屏明确表达 Cortex 是个人数据资产底座，不是模型附属功能
- [ ] 默认模块是 Memory 工作台，而不是对话界面
- [ ] 不存在大面积紫色、霓虹渐变、黑客风黑背景或营销宣传卡片

### 8.2 导航检查

- [ ] 左侧导航包含 Spaces（Personal + Projects）+ Assets（Memory / MCP / Agents / Skills / Harness）
- [ ] 团队协作不出现在近期主导航
- [ ] 选中 personal 用 emerald 色，选中 project 用 blue 色
- [ ] 当前 active space 始终可见（Top Bar 或导航中）

### 8.3 主区检查

- [ ] 默认展示 Memory 工作台：空间概览 → 沉淀记忆 → 最近沉淀 + 语义搜索
- [ ] Agents / Skills 面板是轻量资产展示，不是执行平台
- [ ] Harness 面板是工作流证据，不是通用 DevOps
- [ ] MCP 面板展示配置代码块（带 copy 按钮）和工具列表
- [ ] 写入记忆组件是表单/记录编辑器，不使用聊天气泡或底部 chat composer

### 8.4 边界检查

- [ ] 写入和搜索都明确绑定当前 space（文案含 space 名称）
- [ ] 右侧面板展示：当前 space、存储策略、MCP 状态、隔离策略、跨空间规则
- [ ] 「仅当前空间可见」在写入表单中可见
- [ ] Agent/Skill 写入长期记忆需确认 标注可见（哪怕 v1 占位）

### 8.5 视觉检查

- [ ] 使用 `slate`/`blue`/`emerald`/`cyan`/`amber`/`rose` 语义色，不使用装饰性颜色
- [ ] 颜色只用于表达状态和空间类型，不做装饰
- [ ] 组件不嵌套卡片（无卡片套卡片）
- [ ] 字号符合客户端工具密度：正文 `text-sm`，辅助 `text-xs`，标题不超过 `text-lg`
- [ ] 间距使用 `space-*` 和 `gap-*` token，无硬编码 px 值

### 8.6 状态检查

- [ ] 未选择空间 → 引导提示
- [ ] 空空间 → 虚线空心占位 + 引导写入
- [ ] 写入中/成功/失败 → 按钮状态 + alert
- [ ] 搜索中/空结果 → 按钮状态 + 虚线占位
- [ ] 错误状态 → 红色 alert，说明边界或连接问题
- [ ] MCP 未配置 → 显示配置引导，不报错

### 8.7 可访问性检查

- [ ] Tab 导航可到达所有交互元素
- [ ] Focus 环 visible
- [ ] 颜色不是唯一信息通道（空间类型同时用颜色 + 文字区分）
- [ ] 错误提示使用 `role="alert"`
- [ ] 表单控件有 label 关联或 aria-label

---

## 9. 当前 App.tsx 与目标的差距清单

| 维度 | 当前状态 (App.tsx) | 目标状态 (本 brief) | 改动量 |
|------|-------------------|-------------------|--------|
| 左侧导航 | 四个功能按钮（写入/搜索/MCP/边界）+ 空间列表 + 底部创建表单 + 记忆统计 | Spaces + Assets 双层导航，功能按钮移除 | 中等 |
| Top Bar | "Cortex Memory Center" 标题 + space type tag + 状态标签 | "Cortex" 产品名 + space badge + 存储 + MCP 状态 | 小 |
| 主区内容 | Memory 工作台（概览 + 写 + 列表 + 搜索）+ 全局 error | Memory 工作台（默认）+ MCP/Agent/Skill/Harness 面板切换 | 中等 |
| 右侧面板 | Space Inspector（边界 + MCP + 推荐工作流） | 边界提示面板 + space 联动 + Agent/Skill 权限 + 导出入口 | 中等 |
| 页面标题 | "Cortex Memory Center" | 统一改为 "Cortex" | 小 |
| 组件拆分 | 全部在 App.tsx | 按组件层级拆分为独立文件 | 大 |
| Agents/Skills/Harness | 不存在 | v1 轻量占位面板 | 新 |
| MCP 配置 | 在右侧面板中 | 在主区有独立面板 + 右侧联动 | 中等 |

---

## 10. 关键设计决策记录

| # | 决策 | 原因 |
|---|------|------|
| 1 | 左侧导航分 Spaces + Assets 两级，而不是平铺所有入口 | 空间选择是全局语境（影响所有操作），资产选择是面板切换（只影响主区）|
| 2 | 主区默认 Memory 工作台 | Memory 是 Cortex 当前最成熟的功能，也是用户最常使用的资产 |
| 3 | Agents/Skills/Harness v1 做轻量占位 | 不新增 PRD 之外的产品能力，只设计当前已有能力的合理占位 |
| 4 | 右侧面板跟随 space 和资产上下文联动 | 边界提示必须始终与用户当前操作空间一致 |
| 5 | 不使用 icon 库（只用 Unicode 符号或文字）| 避免依赖，保持轻量，文字本身即可表达 |
| 6 | 错误提示用红色 alert 而非 toast/notification | 符合控制台风格，信息持久可见不自动消失 |
| 7 | 不引入路由库（用 state 驱动面板切换）| 当前功能量不需要路由系统，减少复杂度 |
| 8 | 保持三栏同一 scroll 区域 | 避免多滚动条带来的认知负载，主区负责滚动 |

---

## 11. 视觉验证参考：当前 App.tsx 截图描述

当前 UI（`frontend/src/App.tsx`）的视觉状态：

- **左侧面板**：300px 宽，slate-50 背景。顶部有红黄绿三颗 traffic light 装饰点（模拟 macOS 窗口风格）。下方是四个 nav 按钮（写入记忆/语义搜索/MCP 接入/边界审计），然后是空间列表和记忆统计。
- **中间主区**：white 背景。顶部 header 有 "Cortex Memory Center" 标题和 `Isolated` green tag。下方是空间概览卡片、沉淀记忆表单、最近沉淀列表和语义搜索。
- **右侧面板**：340px 宽，slate-50 背景，仅 xl 断点显示。包含 "Space Inspector" 标题，边界策略区块（默认隔离/MCP 强制/跨空间禁止）、MCP 接入区块和推荐工作流。

**重构要点**：
1. 左侧 traffic light 装饰点 → 移除（不模拟任何操作系统窗口风格）
2. 四个功能 nav 按钮 → 替换为 Spaces + Assets 分组导航
3. 中间 header "Cortex Memory Center" → 统一到 Top Bar 的 "Cortex"
4. 右侧 Space Inspector → 增强为完整的边界提示面板
5. 底部创建项目空间表单 → 保持功能，但移到 Spaces 区域的 inline 入口

---

*UI Designer brief 完成，等待 Frontend Generator 实现*
