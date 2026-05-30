import { Badge, EmptyState } from "@/components/shared";

export function SkillsPanel() {
  return (
    <section className="flex min-h-0 flex-col bg-white">
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5">
        <div className="mx-auto max-w-3xl space-y-5">
          {/* v1 Notice */}
          <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3">
            <p className="text-sm text-amber-800">
              <span className="font-medium">v1 only:</span> Skill 资产登记，不包含 Skill 市场或复杂执行平台。Skill 的定义、执行和编排将在后续版本提供。
            </p>
          </div>

          {/* Skill List */}
          <div className="rounded-md border border-slate-200 bg-white p-4">
            <h2 className="text-sm font-medium text-slate-900">Skill 资产</h2>
            <p className="mt-1 text-sm text-slate-500">
              当前暂无已登记的 Skill。Skill 将作为个人能力资产展示用途、输入输出、依赖空间和输出策略。
            </p>
            <div className="mt-4">
              <EmptyState title="暂无 Skill 资产" />
            </div>
          </div>

          {/* Policy Notice */}
          <div className="rounded-md border border-slate-200 bg-white p-4">
            <h2 className="text-sm font-medium text-slate-900">输出策略</h2>
            <div className="mt-3 space-y-2 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-600">关联空间</span>
                <Badge variant="violet">当前 space</Badge>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-600">输出持久化</span>
                <Badge variant="amber">需用户确认</Badge>
              </div>
            </div>
            <p className="mt-4 text-xs text-slate-500">
              Skill 输出若要长期保存为记忆，必须经过用户确认。不会自动写入长期记忆层。
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
