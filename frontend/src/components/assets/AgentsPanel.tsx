import { Badge, EmptyState } from "@/components/shared";

export function AgentsPanel() {
  return (
    <section className="flex min-h-0 flex-col bg-white">
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5">
        <div className="mx-auto max-w-3xl space-y-5">
          {/* v1 Notice */}
          <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3">
            <p className="text-sm text-amber-800">
              <span className="font-medium">v1 only:</span> Agent 资产登记与权限展示，不包含运行时。Agent 编排、调度和自动执行将在后续版本提供。
            </p>
          </div>

          {/* Agent List */}
          <div className="rounded-md border border-slate-200 bg-white p-4">
            <h2 className="text-sm font-medium text-slate-900">Agent 资产</h2>
            <p className="mt-1 text-sm text-slate-500">
              当前暂无已登记的 Agent。Agent 将作为个人 AI 资产展示其用途、可读/可写空间和 MCP 工具权限。
            </p>
            <div className="mt-4">
              <EmptyState title="暂无 Agent 资产" />
            </div>
          </div>

          {/* Permission Summary */}
          <div className="rounded-md border border-slate-200 bg-white p-4">
            <h2 className="text-sm font-medium text-slate-900">权限说明</h2>
            <div className="mt-3 space-y-2 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-600">Agent 可读空间</span>
                <Badge variant="cyan">当前 space</Badge>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-600">Agent 可写空间</span>
                <Badge variant="cyan">当前 space</Badge>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-600">允许的 MCP 工具</span>
                <Badge variant="default">list / search / get_recent</Badge>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-600">写入长期记忆</span>
                <Badge variant="amber">需用户确认</Badge>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
