# Cortex 个人 AI 数据资产控制台设计规范

最后更新：2026-05-31

## 1. 设计定位

Cortex 的界面不是聊天客户端、不是普通笔记应用、不是企业权限后台。

它应该被设计成一个安静、可信、边界清楚的个人 AI 数据资产控制台：

- 管理个人长期记忆，而不是发起对话。
- 管理 MCP 接入，而不是绑定某个模型。
- 管理 Agent、Skill、Harness 的资产状态，而不是构建完整执行平台。
- 持续提示当前数据属于哪个 space、存在哪里、谁能读取、谁能写入。

一句话心智：

> 我的 Memory、Agent、Skill、MCP 接入和 Harness 证据都在这里；每一项资产都有空间边界、存储位置和调用权限。

## 2. 视觉原则

### 必须遵守

- 安静、清晰、可信，像本地数据工具和 AI 基础设施控制台。
- 信息密度中高，适合 AI 重度用户、开发者、研究者、产品人快速扫读。
- 使用颜色表达状态、空间类型和风险，不使用颜色做装饰。
- 所有写入、搜索、调用动作都必须显示当前 `space`。
- Memory 条目像知识资产记录，不像聊天消息。

### 明确禁止

- 禁止聊天气泡、底部 chat composer、消息发送语义。
- 禁止出现“新对话”“发送消息”“聊天历史”“继续对话”等聊天客户端文案。
- 禁止营销 landing page 式 hero、大面积宣传卡片。
- 禁止大面积紫色、霓虹渐变、黑客风全黑背景。
- 禁止把 Agent/Skill 做成完整 runtime、编排平台或市场。
- 禁止复杂 IAM 权限后台；近期只做个人边界提示。

## 3. 颜色体系

采用“安静中性色 + 少量功能色”的体系。

### 基础颜色

| 用途 | Tailwind token |
|---|---|
| App 背景 | `bg-slate-100` |
| 主面板 | `bg-white` |
| 侧边栏 | `bg-slate-50` |
| 边界线 | `border-slate-200` / `border-slate-300` |
| 主文字 | `text-slate-950` |
| 正文 | `text-slate-700` |
| 次级文字 | `text-slate-500` |
| 弱提示 | `text-slate-400` |
| 主操作 | `bg-blue-600 text-white hover:bg-blue-700` |

### 语义颜色

| 语义 | Tailwind token | 用途 |
|---|---|---|
| Personal Space | `emerald` | 个人空间、本地优先、已连接 |
| Project Space | `blue` | 项目空间、当前选中、主操作 |
| MCP / Agent | `cyan` | 工具接入、调用状态、Agent 绑定 |
| Skill | `violet` | 小面积 Skill 标签，不做主色 |
| Harness / Pending | `amber` | 验证、待确认、运行证据 |
| Danger / Violation | `rose` | 删除、越界、危险操作 |

### 状态 badge 示例

```txt
Local
Cloud
Isolated
MCP Ready
Space Scoped
Model Neutral
Exportable
Needs Confirmation
```

## 4. 布局结构

使用三栏桌面客户端布局，移动端可降级为单栏分区。

```txt
┌────────────────────────────────────────────────────────────┐
│ Top Bar: Cortex / 当前空间 / 本地状态 / MCP 状态 / 设置      │
├──────────────┬──────────────────────────────┬──────────────┤
│ Left Nav     │ Main Workspace               │ Right Panel  │
│ Spaces       │ 默认 Memory 工作台            │ Boundary     │
│ Memory       │ 写入 / 搜索 / 最近记忆         │ Storage      │
│ MCP          │ MCP / Agent / Skill / Harness │ MCP Status   │
│ Agents       │ 按模块切换                    │ Evidence     │
│ Skills       │                              │              │
│ Harness      │                              │              │
└──────────────┴──────────────────────────────┴──────────────┘
```

### Top Bar

必须展示：

- 产品名：`Cortex`
- 当前 active space：如 `personal` 或 `project:cortex`
- 本地存储状态：如 `Local SQLite`
- MCP 状态：如 `MCP Ready` / `Not Connected`

### Left Nav

左侧导航展示对象和模块，不展示聊天历史。

推荐结构：

```txt
Spaces
- Personal
- Projects

Assets
- Memory
- MCP
- Agents
- Skills
- Harness
```

近期不要放 Team 主入口。团队协作属于 deferred。

### Main Workspace

默认进入 Memory 工作台：

- 当前 space 概览
- 写入记忆表单
- 语义搜索
- 最近记忆
- 空状态、加载状态、错误状态

其他模块：

- MCP：配置、工具列表、调用示例、连接状态
- Agents：资产登记、可读/可写空间、最近运行
- Skills：用途、输入输出、依赖空间、输出策略
- Harness：feature 状态、验证命令、Evaluator/QA、handoff

### Right Panel

右侧面板叫“个人数据边界提示面板”，不是复杂权限后台。

它只回答：

- 当前数据属于哪个 space？
- 数据存在哪里？
- MCP/Agent/Skill 能不能读？
- MCP/Agent/Skill 能不能写？
- 跨空间读取是否关闭？
- 写入长期记忆是否需要确认？

## 5. 信息密度与排版

### 字号

| 用途 | 建议 |
|---|---|
| 页面标题 | `text-lg` / `text-xl`，不要更大 |
| 区块标题 | `text-sm font-semibold` |
| 正文 | `text-sm` |
| 辅助说明 | `text-xs` |
| 代码 / id / MCP 工具名 | `font-mono text-xs` |

不要使用视口宽度驱动字体大小。

### 间距与圆角

| 用途 | 建议 |
|---|---|
| 栅格间距 | `gap-2` / `gap-3` / `gap-4` |
| 面板内边距 | `p-4`，必要时 `p-5` |
| 小控件内边距 | `px-2 py-1` / `px-3 py-2` |
| 圆角 | `rounded-md` / `rounded-lg` |

避免 `rounded-3xl`、巨型卡片和卡片套卡片。

## 6. 核心组件规则

### Space Switcher

必须展示：

- space 名称
- space 类型
- memory_count
- 当前选中状态

选中 personal 用 emerald 小面积强调；选中 project 用 blue 小面积强调。

### Memory Composer

写入记忆必须是记录编辑器，不是聊天输入框。

推荐字段：

- Content textarea
- Source
- Tags
- 当前目标 space badge
- Submit：`写入 personal` / `写入 project:cortex`

必须显示：

- `仅当前空间可见`
- `Agent/Skill 写入长期记忆需确认`

### Memory Record

Memory 条目像知识资产记录：

```txt
[personal] [source: manual] [score: 0.842]
这条记忆的正文...
created_at · tags · copy id · delete
```

不要做成聊天消息。

### Semantic Search

搜索必须绑定当前 space。

搜索框 placeholder 示例：

```txt
搜索 personal 内的长期记忆
搜索 project:cortex 内的长期记忆
```

搜索结果必须展示：

- content
- similarity
- metadata/source
- space

### MCP Tool Row

MCP 工具展示像能力清单：

```txt
cortex.list_spaces    Available
cortex.add_memory     Requires space
cortex.search         Space-scoped
cortex.get_recent     Space-scoped
```

MCP 配置用代码块展示，并提供 copy action。不要藏到深层设置页。

### Agent Row

Agent v1 只做轻量资产展示：

- name
- purpose
- readable spaces
- writable spaces
- allowed MCP tools
- last run

必须标注：

```txt
v1 only: registry and permissions, no runtime
```

### Skill Card

Skill v1 只做轻量资产展示：

- name
- purpose
- input
- output
- linked space
- output persistence policy

必须标注：

```txt
Skill 输出若要长期保存，必须经过用户确认
```

### Harness Status

Harness 面板服务 AI coding 项目，不泛化成 DevOps。

展示：

- current feature
- feature status
- required verification commands
- latest init/test/lint/typecheck result
- Evaluator status
- QA status
- session-handoff status

## 7. 文案规则

### 推荐文案

- `个人 AI 数据资产底座`
- `当前空间：personal`
- `本地存储：已启用`
- `MCP 调用必须携带 space`
- `跨空间读取默认关闭`
- `Agent/Skill 写入长期记忆需确认`
- `导出 / 销毁由用户控制`
- `模型中立，工具中立`

### 禁止文案

- `新对话`
- `发送消息`
- `聊天历史`
- `继续对话`
- `AI 助手正在输入`
- `问我任何问题`

## 8. 响应式规则

桌面端：

- 三栏布局。
- 左栏固定宽度约 260-300px。
- 右栏固定宽度约 320-360px。
- 中间自适应。

平板端：

- 左侧可折叠。
- 右侧面板可变为下方详情区。

移动端：

- 单栏。
- Top Bar 保留当前 space 和本地状态。
- 模块导航使用 tabs 或 segmented control。
- 边界提示以紧凑状态块展示。

## 9. 验收清单

任何前端改动完成前必须检查：

- [ ] 首屏没有聊天客户端语义。
- [ ] 默认模块是 Memory，而不是对话。
- [ ] 当前 active space 始终可见。
- [ ] 写入和搜索都明确绑定当前 space。
- [ ] MCP 配置和工具列表可见。
- [ ] Agent/Skill 是轻量资产面板，不是执行平台。
- [ ] Harness 是工作流证据，不是通用 DevOps。
- [ ] 使用 slate/blue/emerald/cyan/amber/rose 语义色，不使用装饰性渐变。
- [ ] 组件不使用卡片套卡片。
- [ ] 字号和间距符合客户端工具密度。
- [ ] 错误状态说明边界或连接问题。
- [ ] 团队协作不出现在近期主导航。

## 10. 实现原则摘要

```txt
1. App 使用三栏布局：left nav + main workspace + right boundary panel。
2. 左侧导航展示对象和模块，不展示聊天历史。
3. 主区域默认展示当前 Memory Space 的概览、写入、搜索、最近记忆。
4. 写入记忆组件必须是表单/记录编辑器，不使用聊天气泡或底部 chat composer。
5. 每个可写入/可搜索动作都必须显示当前 space。
6. 所有 Memory、MCP、Agent 操作都用 badge 显示边界状态。
7. MCP 配置用代码块和 copy action 呈现，不做成大段说明文字。
8. 颜色只用于表达状态和空间类型，不做装饰性渐变。
9. 卡片只用于独立记录、配置块、状态块，不嵌套卡片。
10. 字号保持客户端工具密度：正文 text-sm，辅助 text-xs，页面标题不超过 text-xl。
11. 空状态要引导下一步操作，例如“写入第一条 personal 记忆”。
12. 错误状态要指出边界或连接问题，例如“当前 MCP 调用缺少 space 参数”。
```
