import type { Space } from "@/api/spaces";

interface SpaceOverviewProps {
  activeSpace: Space | null;
  personalCount: number;
  projectCount: number;
  totalMemories: number;
}

export function SpaceOverview({
  activeSpace,
  personalCount,
  projectCount,
  totalMemories,
}: SpaceOverviewProps) {
  return (
    <section className="rounded-md border border-slate-200 bg-slate-50 p-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            当前 Memory Space
          </p>
          <h2 className="mt-2 truncate text-lg font-semibold">
            {activeSpace ? activeSpace.name : "选择一个 Memory Space 开始"}
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            管理长期记忆、空间边界和 MCP 召回，不承载聊天对话。
          </p>
        </div>
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-3">
        <div className="rounded-md border border-slate-200 bg-white px-4 py-3">
          <p className="text-xs text-slate-500">个人空间</p>
          <p className="mt-1 text-xl font-semibold text-slate-900">{personalCount}</p>
        </div>
        <div className="rounded-md border border-slate-200 bg-white px-4 py-3">
          <p className="text-xs text-slate-500">项目空间</p>
          <p className="mt-1 text-xl font-semibold text-slate-900">{projectCount}</p>
        </div>
        <div className="rounded-md border border-slate-200 bg-white px-4 py-3">
          <p className="text-xs text-slate-500">记忆</p>
          <p className="mt-1 text-xl font-semibold text-slate-900">{totalMemories}</p>
        </div>
      </div>
    </section>
  );
}
