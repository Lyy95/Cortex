import { FormEvent, useEffect, useMemo, useState } from "react";

import {
  Memory,
  MemorySearchResult,
  createMemory,
  listMemories,
  searchMemories,
} from "@/api/memories";
import { Space, createProjectSpace, listSpaces } from "@/api/spaces";
import { MemoryWorkspace } from "@/components/memory";
import { McpPanel, AgentsPanel, SkillsPanel, HarnessPanel } from "@/components/assets";
import { TopBar, LeftSidebar } from "@/components/layout";
import type { AssetType } from "@/components/layout";

type LoadState = "idle" | "loading" | "ready" | "error";

function sortSpaces(items: Space[]): Space[] {
  return [...items].sort((a, b) => {
    if (a.space_type !== b.space_type) {
      return a.space_type === "personal" ? -1 : 1;
    }
    return a.name.localeCompare(b.name);
  });
}

function App() {
  const [spaces, setSpaces] = useState<Space[]>([]);
  const [, setLoadState] = useState<LoadState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [selectedSpaceId, setSelectedSpaceId] = useState<string | null>(null);
  const [activeAsset, setActiveAsset] = useState<AssetType>("memory");
  const [projectName, setProjectName] = useState("");
  const [projectDescription, setProjectDescription] = useState("");
  const [isCreatingProject, setIsCreatingProject] = useState(false);
  const [isProjectDialogOpen, setIsProjectDialogOpen] = useState(false);

  const [memories, setMemories] = useState<Memory[]>([]);
  const [memoryError, setMemoryError] = useState<string | null>(null);
  const [memoryContent, setMemoryContent] = useState("");
  const [memoryMetadata, setMemoryMetadata] = useState("");
  const [isWritingMemory, setIsWritingMemory] = useState(false);

  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<MemorySearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  const personalSpace = useMemo(
    () => spaces.find((space) => space.space_type === "personal") ?? null,
    [spaces],
  );
  const projectSpaces = useMemo(
    () => spaces.filter((space) => space.space_type === "project"),
    [spaces],
  );
  const personalCount = personalSpace ? 1 : 0;
  const selectedSpace = useMemo(
    () => spaces.find((space) => space.id === selectedSpaceId) ?? null,
    [spaces, selectedSpaceId],
  );
  const totalMemoryCount = useMemo(
    () => spaces.reduce((total, space) => total + (space.memory_count ?? 0), 0),
    [spaces],
  );

  async function refreshSpaces(nextSelectedId?: string) {
    const response = await listSpaces();
    const sorted = sortSpaces(response.items);
    setSpaces(sorted);
    setSelectedSpaceId((current) => nextSelectedId ?? current ?? sorted[0]?.id ?? null);
  }

  async function refreshMemories(spaceId: string) {
    const response = await listMemories(spaceId);
    setMemories(response.items);
  }

  useEffect(() => {
    let ignore = false;

    async function loadInitialData() {
      setLoadState("loading");
      setError(null);

      try {
        const response = await listSpaces();
        if (ignore) return;
        const sorted = sortSpaces(response.items);
        setSpaces(sorted);
        setSelectedSpaceId(sorted[0]?.id ?? null);
        setLoadState("ready");
      } catch (err) {
        if (!ignore) {
          setError(err instanceof Error ? err.message : "空间列表加载失败");
          setLoadState("error");
        }
      }
    }

    void loadInitialData();
    return () => {
      ignore = true;
    };
  }, []);

  useEffect(() => {
    let ignore = false;

    async function loadSpaceMemories() {
      if (!selectedSpaceId) {
        setMemories([]);
        setSearchResults([]);
        return;
      }
      setMemoryError(null);
      try {
        const response = await listMemories(selectedSpaceId);
        if (!ignore) {
          setMemories(response.items);
          setSearchResults([]);
        }
      } catch (err) {
        if (!ignore) {
          setMemoryError(err instanceof Error ? err.message : "记忆列表加载失败");
          setMemories([]);
        }
      }
    }

    void loadSpaceMemories();
    return () => {
      ignore = true;
    };
  }, [selectedSpaceId]);

  async function handleWriteMemory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedSpaceId || !memoryContent.trim()) {
      setMemoryError("请选择空间并输入记忆内容");
      return;
    }

    setIsWritingMemory(true);
    setMemoryError(null);

    try {
      await createMemory(selectedSpaceId, {
        content: memoryContent.trim(),
        metadata: memoryMetadata.trim() || undefined,
      });
      setMemoryContent("");
      setMemoryMetadata("");
      await refreshMemories(selectedSpaceId);
      await refreshSpaces(selectedSpaceId);
    } catch (err) {
      setMemoryError(err instanceof Error ? err.message : "记忆写入失败");
    } finally {
      setIsWritingMemory(false);
    }
  }

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedSpaceId || !query.trim()) return;

    setIsSearching(true);
    setMemoryError(null);
    try {
      const results = await searchMemories(selectedSpaceId, query.trim());
      setSearchResults(results);
    } catch (err) {
      setMemoryError(err instanceof Error ? err.message : "搜索失败");
    } finally {
      setIsSearching(false);
    }
  }

  function handleSelectSpace(spaceId: string) {
    setSelectedSpaceId(spaceId);
    // When selecting a space, switch to Memory workspace if not already there
    if (activeAsset !== "memory") {
      setActiveAsset("memory");
    }
  }

  async function handleCreateProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = projectName.trim();
    if (!trimmedName) {
      setError("项目空间名称不能为空");
      return;
    }

    setIsCreatingProject(true);
    setError(null);
    try {
      const created = await createProjectSpace({
        name: trimmedName,
        description: projectDescription.trim() || undefined,
      });
      await refreshSpaces(created.id);
      setProjectName("");
      setProjectDescription("");
      setIsProjectDialogOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "项目空间创建失败");
    } finally {
      setIsCreatingProject(false);
    }
  }

  function renderMainPanel() {
    switch (activeAsset) {
      case "mcp":
        return <McpPanel />;
      case "agents":
        return <AgentsPanel />;
      case "skills":
        return <SkillsPanel />;
      case "harness":
        return <HarnessPanel personalCount={personalCount} projectCount={projectSpaces.length} totalMemories={totalMemoryCount} />;
      case "memory":
      default:
        return (
          <MemoryWorkspace
            activeSpace={selectedSpace}
            error={error}
            isWritingMemory={isWritingMemory}
            isSearching={isSearching}
            memories={memories}
            memoryContent={memoryContent}
            memoryError={memoryError}
            memoryMetadata={memoryMetadata}
            onChangeContent={setMemoryContent}
            onChangeMetadata={setMemoryMetadata}
            onChangeQuery={setQuery}
            onSearch={handleSearch}
            onWriteMemory={handleWriteMemory}
            personalCount={personalCount}
            projectCount={projectSpaces.length}
            query={query}
            searchResults={searchResults}
            selectedSpaceId={selectedSpaceId}
            totalMemories={totalMemoryCount}
          />
        );
    }
  }

  return (
    <div className="h-screen overflow-hidden bg-slate-100 text-slate-950">
      <div className="grid h-full grid-cols-[56px_minmax(0,1fr)] grid-rows-[44px_minmax(0,1fr)] overflow-hidden rounded-[10px] border border-slate-300 bg-white shadow-sm sm:grid-cols-[180px_minmax(0,1fr)] lg:grid-cols-[220px_minmax(0,1fr)] 2xl:grid-cols-[260px_minmax(0,1fr)]">
        <TopBar
          className="col-span-full row-start-1"
          onCreateProject={() => setIsProjectDialogOpen(true)}
          onSelectSpace={handleSelectSpace}
          selectedSpaceId={selectedSpaceId}
          spaces={spaces}
        />

        <LeftSidebar
          activeAsset={activeAsset}
          className="col-start-1 row-start-2 flex"
          onSelectAsset={setActiveAsset}
        />

        {/* Main workspace area */}
        <section className="col-start-2 row-start-2 flex min-h-0 min-w-0 flex-col">
          {renderMainPanel()}
        </section>

        {isProjectDialogOpen ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/30 px-4">
            <form
              aria-modal="true"
              className="w-full max-w-sm rounded-lg border border-slate-200 bg-white p-4 shadow-sm"
              onSubmit={handleCreateProject}
              role="dialog"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">创建项目空间</h2>
                  <p className="mt-1 text-xs leading-5 text-slate-500">
                    项目空间用于隔离项目记忆，不会读取 personal 记忆。
                  </p>
                </div>
                <button
                  aria-label="关闭创建项目空间"
                  className="rounded-md px-2 py-1 text-sm text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  onClick={() => setIsProjectDialogOpen(false)}
                  type="button"
                >
                  ×
                </button>
              </div>

              <label className="mt-4 grid gap-1 text-xs text-slate-500">
                项目名称
                <input
                  className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500"
                  maxLength={255}
                  onChange={(event) => setProjectName(event.target.value)}
                  placeholder="例如 Cortex"
                  value={projectName}
                />
              </label>
              <label className="mt-3 grid gap-1 text-xs text-slate-500">
                边界说明
                <textarea
                  className="min-h-20 resize-y rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500"
                  onChange={(event) => setProjectDescription(event.target.value)}
                  placeholder="这个空间保存什么，不保存什么"
                  value={projectDescription}
                />
              </label>

              <div className="mt-4 flex justify-end gap-2">
                <button
                  className="rounded-md border border-slate-200 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50"
                  onClick={() => setIsProjectDialogOpen(false)}
                  type="button"
                >
                  取消
                </button>
                <button
                  className="rounded-md bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:bg-slate-300"
                  disabled={isCreatingProject}
                  type="submit"
                >
                  {isCreatingProject ? "创建中" : "创建项目空间"}
                </button>
              </div>
            </form>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default App;
