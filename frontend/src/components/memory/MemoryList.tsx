import type { Memory } from "@/api/memories";
import { EmptyState } from "@/components/shared";

interface MemoryListProps {
  memories: Memory[];
}

export function MemoryList({ memories }: MemoryListProps) {
  return (
    <div className="rounded-md border border-slate-200 bg-white">
      <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-4">
        <div>
          <h2 className="text-sm font-medium text-slate-900">最近沉淀</h2>
          <p className="mt-1 text-sm text-slate-500">
            {memories.length} 条最近记忆，按当前空间读取。
          </p>
        </div>
        <span className="rounded-md bg-slate-100 px-2 py-1 text-xs text-slate-500">
          L2 原始内容
        </span>
      </div>

      <div className="p-4">
        {memories.length === 0 ? (
          <EmptyState title="这个空间还没有长期记忆" />
        ) : (
          <div className="overflow-hidden rounded-md border border-slate-200">
            {memories.map((memory, index) => (
              <article
                className={`grid gap-3 bg-white px-4 py-3 sm:grid-cols-[96px_minmax(0,1fr)] ${
                  index === 0 ? "" : "border-t border-slate-200"
                }`}
                key={memory.id}
              >
                <div className="text-xs text-slate-500">
                  <div className="font-mono text-slate-600">memory</div>
                  <div className="mt-1">{memory.created_at.slice(0, 10)}</div>
                </div>
                <div className="min-w-0">
                  <p className="whitespace-pre-wrap text-sm leading-6 text-slate-900">
                    {memory.content}
                  </p>
                  {memory.metadata ? (
                    <p className="mt-2 break-all rounded-md bg-slate-50 px-2 py-1 font-mono text-xs text-slate-500">
                      {memory.metadata}
                    </p>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
