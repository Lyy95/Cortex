import type { Space } from "@/api/spaces";
import { Badge } from "@/components/shared";

interface RightInspectorProps {
  activeSpace: Space | null;
  className?: string;
}

const MCP_TOOLS = [
  "cortex.list_spaces",
  "cortex.add_memory",
  "cortex.search",
  "cortex.get_recent",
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

export function RightInspector({ activeSpace, className = "" }: RightInspectorProps) {
  const spaceTypeLabel = activeSpace
    ? activeSpace.space_type === "personal"
      ? "personal"
      : `project:${activeSpace.name}`
    : "未选择";

  return (
    <aside className={`flex min-h-0 flex-col border-l border-slate-200 bg-slate-50 ${className}`}>
      <div className="border-b border-slate-200 px-4 py-4">
        <h2 className="text-sm font-medium text-slate-900">个人数据边界</h2>
        <p className="mt-1 text-sm text-slate-500">
          当前 space、存储和权限提示。
        </p>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {/* Current Space */}
        <section className="rounded-md border border-slate-200 bg-white p-4">
          <h3 className="text-sm font-medium">当前空间</h3>
          <div className="mt-3 space-y-2 text-sm">
            <div className="flex items-center justify-between gap-3">
              <span className="text-slate-600">空间</span>
              <Badge
                variant={
                  activeSpace?.space_type === "personal"
                    ? "emerald"
                    : activeSpace?.space_type === "project"
                      ? "blue"
                      : "default"
                }
              >
                {spaceTypeLabel}
              </Badge>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-slate-600">存储策略</span>
              <Badge variant="default">Local SQLite</Badge>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-slate-600">MCP 状态</span>
              <Badge variant="emerald">MCP Ready</Badge>
            </div>
          </div>
        </section>

        {/* Boundary Policy */}
        <section className="mt-4 rounded-md border border-slate-200 bg-white p-4">
          <h3 className="text-sm font-medium">边界策略</h3>
          <div className="mt-3 space-y-2 text-sm">
            <div className="flex items-center justify-between gap-3">
              <span className="text-slate-600">默认隔离</span>
              <Badge variant="emerald">开启</Badge>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-slate-600">MCP 调用携带 space</span>
              <Badge variant="blue">强制</Badge>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-slate-600">跨空间检索</span>
              <Badge variant="rose">禁止</Badge>
            </div>
          </div>
        </section>

        {/* Agent / Skill Permissions */}
        <section className="mt-4 rounded-md border border-slate-200 bg-white p-4">
          <h3 className="text-sm font-medium">Agent / Skill 权限</h3>
          <div className="mt-3 space-y-2 text-sm">
            <div className="flex items-center justify-between gap-3">
              <span className="text-slate-600">Agent 可读</span>
              <Badge variant="cyan">当前 space</Badge>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-slate-600">Agent 写入长期记忆</span>
              <Badge variant="amber">需确认</Badge>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-slate-600">Skill 输出保存</span>
              <Badge variant="amber">需确认</Badge>
            </div>
          </div>
        </section>

        {/* MCP Tool List */}
        <section className="mt-4 rounded-md border border-slate-200 bg-white p-4">
          <h3 className="text-sm font-medium">MCP 工具</h3>
          <p className="mt-1 text-sm text-slate-500">所有调用必须携带 space。</p>
          <div className="mt-3 grid gap-1.5 text-xs">
            {MCP_TOOLS.map((tool) => (
              <span
                className="rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-slate-700"
                key={tool}
              >
                {tool}
              </span>
            ))}
          </div>
        </section>

        {/* MCP Config */}
        <section className="mt-4 rounded-md border border-slate-200 bg-white p-4">
          <h3 className="text-sm font-medium">MCP 配置</h3>
          <p className="mt-1 text-sm text-slate-500">在 AI 工具中配置 Cortex MCP 接入。</p>
          <pre className="mt-3 max-h-48 overflow-auto rounded-md bg-slate-950 p-3 text-xs leading-5 text-slate-100">
            <code>{MCP_CONFIG}</code>
          </pre>
        </section>
      </div>
    </aside>
  );
}
