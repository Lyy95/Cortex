import { FormEvent, useEffect, useMemo, useState } from "react";

import {
  Memory,
  MemorySearchResult,
  createMemory,
  listMemories,
  searchMemories,
} from "@/api/memories";
import { Space, listSpaces } from "@/api/spaces";
import { MemoryWorkspace } from "@/components/memory";
import { McpPanel, AgentsPanel, SkillsPanel, HarnessPanel } from "@/components/assets";
import { TopBar, LeftSidebar, RightInspector } from "@/components/layout";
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
      <div className="grid h-full grid-cols-1 grid-rows-[44px_minmax(0,1fr)] overflow-hidden rounded-[10px] border border-slate-300 bg-white shadow-sm lg:grid-cols-[220px_minmax(0,1fr)_300px] 2xl:grid-cols-[260px_minmax(0,1fr)_340px]">
        <TopBar
          activeSpaceName={selectedSpace?.name ?? null}
          activeSpaceType={selectedSpace?.space_type ?? null}
          className="col-span-full row-start-1"
        />

        <LeftSidebar
          activeAsset={activeAsset}
          className="hidden lg:col-start-1 lg:row-start-2 lg:flex"
          onError={setError}
          onRefreshSpaces={refreshSpaces}
          onSelectAsset={setActiveAsset}
          onSelectSpace={handleSelectSpace}
          selectedSpaceId={selectedSpaceId}
          spaces={spaces}
        />

        {/* Main workspace area */}
        <section className="col-start-1 row-start-2 flex min-h-0 min-w-0 flex-col lg:col-start-2">
          {renderMainPanel()}
        </section>

        <RightInspector
          activeSpace={selectedSpace}
          className="hidden lg:col-start-3 lg:row-start-2 lg:flex"
        />
      </div>
    </div>
  );
}

export default App;
