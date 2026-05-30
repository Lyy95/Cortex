import type { FormEvent } from "react";
import { Badge } from "@/components/shared";

interface MemoryComposerProps {
  selectedSpaceId: string | null;
  spaceName: string | null;
  spaceType: "personal" | "project" | null;
  memoryContent: string;
  memoryMetadata: string;
  isWritingMemory: boolean;
  onChangeContent: (value: string) => void;
  onChangeMetadata: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

export function MemoryComposer({
  selectedSpaceId,
  spaceName,
  spaceType,
  memoryContent,
  memoryMetadata,
  isWritingMemory,
  onChangeContent,
  onChangeMetadata,
  onSubmit,
}: MemoryComposerProps) {
  const spaceLabel =
    spaceType === "personal" ? "personal" : spaceType === "project" ? `project:${spaceName ?? ""}` : "当前空间";

  return (
    <section className="rounded-md border border-slate-200 bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-medium text-slate-900">沉淀记忆</h2>
          <p className="mt-1 text-sm text-slate-500">
            记录一个决策、约定、偏好、踩坑或参考资料。
          </p>
        </div>
        <Badge variant="info">仅当前空间可见</Badge>
      </div>

      <form className="mt-4 grid gap-3" onSubmit={onSubmit}>
        <label className="grid gap-2 text-sm font-medium text-slate-700" htmlFor="memory-content">
          记忆内容
          <textarea
            aria-label="写入记忆"
            className="min-h-28 resize-y rounded-md border border-slate-300 bg-white px-3 py-2 text-sm leading-6 outline-none focus:border-blue-500"
            id="memory-content"
            onChange={(e) => onChangeContent(e.target.value)}
            placeholder="记录一个决策、约定、偏好、踩坑或参考资料..."
            value={memoryContent}
          />
        </label>

        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_180px]">
          <label className="grid gap-2 text-sm font-medium text-slate-700" htmlFor="memory-metadata">
            元数据
            <input
              aria-label="元数据"
              className="rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-700 outline-none focus:border-blue-500"
              id="memory-metadata"
              onChange={(e) => onChangeMetadata(e.target.value)}
              placeholder='{"source":"manual","tags":["prd"]}'
              value={memoryMetadata}
            />
          </label>
          <button
            className="self-end rounded-md bg-slate-900 px-4 py-2.5 text-sm font-medium text-white disabled:bg-slate-300"
            disabled={!selectedSpaceId || isWritingMemory}
            type="submit"
          >
            {isWritingMemory ? "正在写入..." : `写入 ${spaceLabel}`}
          </button>
        </div>
      </form>
    </section>
  );
}
