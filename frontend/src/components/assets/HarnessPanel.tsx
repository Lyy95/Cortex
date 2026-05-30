import { Badge } from "@/components/shared";

interface HarnessPanelProps {
  personalCount: number;
  projectCount: number;
  totalMemories: number;
}

export function HarnessPanel({ personalCount, projectCount, totalMemories }: HarnessPanelProps) {
  const commands = [
    { command: "./init.sh", description: "完整验证路径" },
    { command: "pytest backend/tests/", description: "后端测试" },
    { command: "mypy backend/src --strict", description: "类型检查" },
    { command: "ruff check backend/src", description: "代码风格" },
    { command: "cd frontend && npm run test", description: "前端测试" },
  ];

  return (
    <section className="flex min-h-0 flex-col bg-white">
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5">
        <div className="mx-auto max-w-3xl space-y-5">
          {/* Feature Status */}
          <div className="rounded-md border border-slate-200 bg-white p-4">
            <h2 className="text-sm font-medium text-slate-900">当前 Feature</h2>
            <div className="mt-3 text-sm">
              <div className="flex items-center justify-between gap-3 py-1.5">
                <span className="text-slate-600">feat-009</span>
                <Badge variant="amber">in-progress</Badge>
              </div>
              <div className="flex items-center justify-between gap-3 py-1.5">
                <span className="text-slate-600">个人数据资产工作台信息架构</span>
                <span className="text-xs text-slate-500">P0 · 个人资产底座</span>
              </div>
            </div>
          </div>

          {/* Asset Summary */}
          <div className="rounded-md border border-slate-200 bg-white p-4">
            <h2 className="text-sm font-medium text-slate-900">资产摘要</h2>
            <div className="mt-3 grid grid-cols-3 gap-3 text-center text-xs">
              <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-3">
                <div className="text-slate-500">个人空间</div>
                <div className="mt-1 text-lg font-semibold text-slate-900">{personalCount}</div>
              </div>
              <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-3">
                <div className="text-slate-500">项目空间</div>
                <div className="mt-1 text-lg font-semibold text-slate-900">{projectCount}</div>
              </div>
              <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-3">
                <div className="text-slate-500">记忆</div>
                <div className="mt-1 text-lg font-semibold text-slate-900">{totalMemories}</div>
              </div>
            </div>
          </div>

          {/* Verification Commands */}
          <div className="rounded-md border border-slate-200 bg-white p-4">
            <h2 className="text-sm font-medium text-slate-900">验证命令</h2>
            <div className="mt-3 space-y-2">
              {commands.map((item) => (
                <div
                  className="flex items-center justify-between gap-3 rounded-md bg-slate-50 px-4 py-2.5"
                  key={item.command}
                >
                  <code className="font-mono text-xs text-slate-700">{item.command}</code>
                  <span className="shrink-0 text-xs text-slate-500">{item.description}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Integration Status */}
          <div className="rounded-md border border-slate-200 bg-white p-4">
            <h2 className="text-sm font-medium text-slate-900">集成状态</h2>
            <div className="mt-3 space-y-2 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-600">Evaluator</span>
                <Badge variant="emerald">PASS</Badge>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-600">QA</span>
                <Badge variant="emerald">PASS</Badge>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-600">Session Handoff</span>
                <Badge variant="default">就绪</Badge>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
