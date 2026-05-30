import { Badge, CodeBlock } from "@/components/shared";

const MCP_TOOLS = [
  { name: "cortex.list_spaces", status: "Available", badgeVariant: "emerald" as const },
  { name: "cortex.add_memory", status: "Requires space", badgeVariant: "blue" as const },
  { name: "cortex.search", status: "Space-scoped", badgeVariant: "blue" as const },
  { name: "cortex.get_recent", status: "Space-scoped", badgeVariant: "blue" as const },
];

const MCP_CONFIG = `{
  "mcpServers": {
    "cortex": {
      "command": "python",
      "args": ["-m", "cortex_mcp.server"],
      "cwd": "/path/to/cortex/backend",
      "env": {
        "PYTHONPATH": "/path/to/cortex/backend/src",
        "CORTEX_OPENAI_API_KEY": "your-api-key"
      }
    }
  }
}`;

export function McpPanel() {
  return (
    <section className="flex min-h-0 flex-col bg-white">
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5">
        <div className="mx-auto max-w-3xl space-y-5">
          {/* Connection Status */}
          <div className="rounded-md border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-medium text-slate-900">MCP 接入状态</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Model Context Protocol — 跨模型、跨工具的通用记忆接入层。
                </p>
              </div>
              <Badge variant="emerald">MCP Ready</Badge>
            </div>
          </div>

          {/* Tool List */}
          <div className="rounded-md border border-slate-200 bg-white p-4">
            <h2 className="text-sm font-medium text-slate-900">工具列表</h2>
            <p className="mt-1 text-sm text-slate-500">
              所有 MCP 调用必须携带 <code className="font-mono text-xs">space</code> 参数（格式：<code className="font-mono text-xs">personal</code> 或 <code className="font-mono text-xs">project:{"{name}"}</code>）。
              缺失/非法 space 返回结构化错误。
            </p>
            <div className="mt-4 grid gap-2">
              {MCP_TOOLS.map((tool) => (
                <div
                  className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-4 py-3"
                  key={tool.name}
                >
                  <span className="font-mono text-sm text-slate-700">{tool.name}</span>
                  <Badge variant={tool.badgeVariant}>{tool.status}</Badge>
                </div>
              ))}
            </div>
          </div>

          {/* Configuration */}
          <div className="rounded-md border border-slate-200 bg-white p-4">
            <h2 className="text-sm font-medium text-slate-900">MCP 配置</h2>
            <p className="mt-1 text-sm text-slate-500">
              在 AI 工具中配置以下 JSON 以接入 Cortex MCP Server。配置后即可通过 MCP 协议读写记忆。
            </p>
            <CodeBlock code={MCP_CONFIG} label="将以下配置添加到 AI 工具的 MCP settings 中：" />
          </div>
        </div>
      </div>
    </section>
  );
}
