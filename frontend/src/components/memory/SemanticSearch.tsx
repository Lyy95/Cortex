import type { FormEvent } from "react";
import type { MemorySearchResult } from "@/api/memories";
import { EmptyState } from "@/components/shared";

interface SemanticSearchProps {
  selectedSpaceId: string | null;
  query: string;
  searchResults: MemorySearchResult[];
  isSearching: boolean;
  onChangeQuery: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

export function SemanticSearch({
  selectedSpaceId,
  query,
  searchResults,
  isSearching,
  onChangeQuery,
  onSubmit,
}: SemanticSearchProps) {
  return (
    <section className="rounded-md border border-slate-200 bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-medium text-slate-900">语义搜索</h2>
          <p className="mt-1 text-sm text-slate-500">只搜索当前选中的 Memory Space。</p>
        </div>
        <span className="rounded-md bg-slate-100 px-2 py-1 text-xs text-slate-500">召回</span>
      </div>

      <form className="mt-4 flex gap-2" onSubmit={onSubmit}>
        <input
          className="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500"
          onChange={(e) => onChangeQuery(e.target.value)}
          placeholder="搜索当前空间"
          value={query}
        />
        <button
          className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:bg-slate-300"
          disabled={!selectedSpaceId || isSearching}
          type="submit"
        >
          {isSearching ? "搜索中" : "搜索"}
        </button>
      </form>

      <div className="mt-4 space-y-3">
        {searchResults.length === 0 ? (
          <EmptyState title="没有在当前空间找到相关记忆" />
        ) : (
          searchResults.map((memory) => (
            <article className="rounded-md border border-slate-200 bg-slate-50 p-3" key={memory.id}>
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm leading-6 text-slate-800">{memory.content}</p>
                <span className="shrink-0 font-mono text-xs text-emerald-700">
                  {memory.similarity.toFixed(3)}
                </span>
              </div>
              {memory.metadata ? (
                <p className="mt-2 break-all font-mono text-xs text-slate-500">
                  {memory.metadata}
                </p>
              ) : null}
            </article>
          ))
        )}
      </div>
    </section>
  );
}
