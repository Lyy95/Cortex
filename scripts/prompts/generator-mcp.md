# MCP Generator Prompt 模板

读取 AGENTS.md 和 artifacts/plan.md（MCP 相关 milestone）。

作为 MCP 协议工程师，实现 MCP 工具层。

技术约束：
- 使用官方 MCP Python SDK
- stdio transport（与 Claude Desktop 通信）
- 每个 MCP 工具必须携带 space 参数
- 4 个工具：cortex.list_spaces / cortex.search / cortex.add_memory / cortex.get_recent
- 每个工具必须有完整的 schema 定义和错误处理
- space 缺失或非法时返回结构化错误 + hint

完成后说："Generator 完成，等待 Evaluator 验证"
