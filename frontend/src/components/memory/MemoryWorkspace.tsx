import type { FormEvent } from "react";
import type { Memory, MemorySearchResult } from "@/api/memories";
import type { Space } from "@/api/spaces";
import { ErrorAlert } from "@/components/shared";
import { MemoryComposer } from "./MemoryComposer";
import { MemoryList } from "./MemoryList";
import { SemanticSearch } from "./SemanticSearch";
import { SpaceOverview } from "./SpaceOverview";

interface MemoryWorkspaceProps {
  activeSpace: Space | null;
  personalCount: number;
  projectCount: number;
  totalMemories: number;
  memories: Memory[];
  memoryError: string | null;
  memoryContent: string;
  memoryMetadata: string;
  isWritingMemory: boolean;
  query: string;
  searchResults: MemorySearchResult[];
  isSearching: boolean;
  selectedSpaceId: string | null;
  onChangeContent: (value: string) => void;
  onChangeMetadata: (value: string) => void;
  onWriteMemory: (event: FormEvent<HTMLFormElement>) => void;
  onChangeQuery: (value: string) => void;
  onSearch: (event: FormEvent<HTMLFormElement>) => void;
  error: string | null;
}

export function MemoryWorkspace({
  activeSpace,
  personalCount,
  projectCount,
  totalMemories,
  memories,
  memoryError,
  memoryContent,
  memoryMetadata,
  isWritingMemory,
  query,
  searchResults,
  isSearching,
  selectedSpaceId,
  onChangeContent,
  onChangeMetadata,
  onWriteMemory,
  onChangeQuery,
  onSearch,
  error,
}: MemoryWorkspaceProps) {
  return (
    <section className="flex min-h-0 flex-col bg-white">
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5">
        <div className="mx-auto max-w-5xl space-y-5">
          {error ? <ErrorAlert message={error} /> : null}
          {memoryError ? <ErrorAlert message={memoryError} /> : null}

          {!activeSpace ? (
            <div className="rounded-md border border-dashed border-slate-300 px-5 py-16 text-center">
              <p className="text-sm text-slate-500">✦ 选择一个 Memory Space 开始</p>
              <p className="mt-2 text-xs text-slate-400">
                请在左侧选择一个 personal 或 project 空间来管理长期记忆。
              </p>
            </div>
          ) : (
            <>
              <SpaceOverview
                activeSpace={activeSpace}
                personalCount={personalCount}
                projectCount={projectCount}
                totalMemories={totalMemories}
              />

              <MemoryComposer
                isWritingMemory={isWritingMemory}
                memoryContent={memoryContent}
                memoryMetadata={memoryMetadata}
                onChangeContent={onChangeContent}
                onChangeMetadata={onChangeMetadata}
                onSubmit={onWriteMemory}
                selectedSpaceId={selectedSpaceId}
                spaceName={activeSpace?.name ?? null}
                spaceType={activeSpace?.space_type ?? null}
              />

              <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
                <MemoryList memories={memories} />
                <SemanticSearch
                  isSearching={isSearching}
                  onChangeQuery={onChangeQuery}
                  onSubmit={onSearch}
                  query={query}
                  searchResults={searchResults}
                  selectedSpaceId={selectedSpaceId}
                />
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
