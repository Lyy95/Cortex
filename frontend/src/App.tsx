import { FormEvent, useEffect, useMemo, useState } from "react";

import {
  Memory,
  MemorySearchResult,
  createMemory,
  listMemories,
  searchMemories,
} from "@/api/memories";
import {
  Space,
  SpaceType,
  createProjectSpace,
  createSpace,
  listSpaces,
} from "@/api/spaces";

type LoadState = "idle" | "loading" | "ready" | "error";

const MCP_CONFIG = `{
  "mcpServers": {
    "cortex": {
      "command": "/Users/lyy/Documents/Cortex/backend/.venv/bin/python",
      "args": ["-m", "cortex_mcp.server"],
      "cwd": "/Users/lyy/Documents/Cortex/backend",
      "env": {
        "PYTHONPATH": "/Users/lyy/Documents/Cortex/backend/src",
        "CORTEX_OPENAI_API_KEY": "your-api-key"
      }
    }
  }
}`;

function formatSpaceType(spaceType: SpaceType): string {
  return spaceType === "personal" ? "个人空间" : "项目空间";
}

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
  const [loadState, setLoadState] = useState<LoadState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [selectedSpaceId, setSelectedSpaceId] = useState<string | null>(null);

  const [projectName, setProjectName] = useState("");
  const [projectDescription, setProjectDescription] = useState("");
  const [isCreatingProject, setIsCreatingProject] = useState(false);
  const [isCreatingPersonal, setIsCreatingPersonal] = useState(false);

  const [memories, setMemories] = useState<Memory[]>([]);
  const [memoryError, setMemoryError] = useState<string | null>(null);
  const [memoryContent, setMemoryContent] = useState("");
  const [memoryMetadata, setMemoryMetadata] = useState("");
  const [isWritingMemory, setIsWritingMemory] = useState(false);

  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<MemorySearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  const personalSpace = spaces.find((space) => space.space_type === "personal") ?? null;
  const projectSpaces = useMemo(
    () => spaces.filter((space) => space.space_type === "project"),
    [spaces],
  );
  const selectedSpace = spaces.find((space) => space.id === selectedSpaceId) ?? null;
  const totalMemoryCount = spaces.reduce(
    (total, space) => total + (space.memory_count ?? 0),
    0,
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
        if (ignore) {
          return;
        }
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

  async function handleCreatePersonal() {
    setIsCreatingPersonal(true);
    setError(null);
    try {
      const created = await createSpace({
        name: "Personal",
        space_type: "personal",
        description: "只属于你的个人记忆空间",
      });
      await refreshSpaces(created.id);
      setLoadState("ready");
    } catch (err) {
      setError(err instanceof Error ? err.message : "个人空间创建失败");
    } finally {
      setIsCreatingPersonal(false);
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
      setLoadState("ready");
    } catch (err) {
      setError(err instanceof Error ? err.message : "项目空间创建失败");
    } finally {
      setIsCreatingProject(false);
    }
  }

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
    if (!selectedSpaceId || !query.trim()) {
      return;
    }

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

  return (
    <div className="h-screen overflow-hidden bg-[#f2f2f2] text-[#202124]">
      <main className="grid h-full grid-cols-1 overflow-hidden rounded-[10px] border border-zinc-300 bg-white shadow-sm lg:grid-cols-[300px_minmax(0,1fr)]">
        <aside className="hidden min-h-0 border-r border-zinc-200 bg-[#f4f4f5] lg:flex lg:flex-col">
          <div className="flex h-11 items-center gap-2 border-b border-zinc-200 px-4">
            <span className="h-3 w-3 rounded-full bg-[#ff5f57]" />
            <span className="h-3 w-3 rounded-full bg-[#ffbd2e]" />
            <span className="h-3 w-3 rounded-full bg-[#28c840]" />
            <span className="ml-2 h-3 w-3 rounded-[3px] border border-zinc-400" />
            <span className="ml-4 text-zinc-400">←</span>
            <span className="text-zinc-300">→</span>
          </div>

          <nav className="space-y-1 px-2 py-3 text-sm text-zinc-700">
            <div className="flex items-center gap-3 px-3 py-2">
              <span className="text-base">↗</span>
              <span>新对话</span>
            </div>
            <div className="flex items-center gap-3 px-3 py-2">
              <span className="text-base">⌕</span>
              <span>搜索</span>
            </div>
            <div className="flex items-center gap-3 px-3 py-2">
              <span className="text-base">⌘</span>
              <span>插件</span>
            </div>
            <div className="flex items-center gap-3 px-3 py-2">
              <span className="text-base">◷</span>
              <span>自动化</span>
            </div>
          </nav>

          <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
            <div className="px-3 pb-2 pt-3 text-sm text-zinc-400">项目</div>

            <div className="mb-4">
              <div className="flex items-center gap-2 px-3 py-2 text-sm text-zinc-600">
                <span>□</span>
                <span>Cortex</span>
              </div>

              <button
                className={`flex w-full items-center justify-between rounded-[7px] px-3 py-2 text-left text-sm ${
                  personalSpace && selectedSpaceId === personalSpace.id
                    ? "bg-zinc-200 text-zinc-950"
                    : "text-zinc-700 hover:bg-zinc-200/70"
                }`}
                disabled={!personalSpace}
                onClick={() => personalSpace && setSelectedSpaceId(personalSpace.id)}
                type="button"
              >
                <span className="truncate pl-5">{personalSpace?.name ?? "Personal"}</span>
                <span className="ml-2 shrink-0 text-xs text-zinc-500">
                  {personalSpace?.memory_count ?? 0}
                </span>
              </button>

              <div className="mt-2 px-3 text-xs text-zinc-400">个人空间</div>
              {!personalSpace ? (
                <button
                  className="ml-3 mt-2 rounded-[7px] border border-zinc-300 px-3 py-1.5 text-xs text-zinc-700 disabled:text-zinc-400"
                  disabled={isCreatingPersonal}
                  onClick={handleCreatePersonal}
                  type="button"
                >
                  {isCreatingPersonal ? "创建中" : "创建个人空间"}
                </button>
              ) : null}
            </div>

            <div className="mb-2 flex items-center justify-between px-3 text-xs text-zinc-400">
              <span>项目空间</span>
              {loadState === "loading" ? <span>加载中</span> : null}
            </div>
            {projectSpaces.length === 0 ? (
              <div className="mx-3 rounded-[7px] border border-dashed border-zinc-300 px-3 py-4 text-center text-xs text-zinc-500">
                暂无项目空间
              </div>
            ) : (
              <ul className="space-y-1">
                {projectSpaces.map((space) => (
                  <li key={space.id}>
                    <button
                      className={`flex w-full items-center justify-between rounded-[7px] px-3 py-2 text-left text-sm ${
                        selectedSpaceId === space.id
                          ? "bg-zinc-200 text-zinc-950"
                          : "text-zinc-700 hover:bg-zinc-200/70"
                      }`}
                      onClick={() => setSelectedSpaceId(space.id)}
                      type="button"
                    >
                      <span className="truncate pl-5">{space.name}</span>
                      <span className="ml-2 shrink-0 text-xs text-zinc-500">
                        {space.memory_count ?? 0}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-4 px-3 text-xs text-zinc-400">统计</div>
            <div className="mx-3 mt-2 grid grid-cols-3 gap-1 text-center text-xs text-zinc-500">
              <div className="rounded-[7px] bg-white px-2 py-2">
                <div>个人</div>
                <div className="mt-1 text-sm font-medium text-zinc-900">{personalSpace ? 1 : 0}</div>
              </div>
              <div className="rounded-[7px] bg-white px-2 py-2">
                <div>项目</div>
                <div className="mt-1 text-sm font-medium text-zinc-900">{projectSpaces.length}</div>
              </div>
              <div className="rounded-[7px] bg-white px-2 py-2">
                <div>记忆</div>
                <div className="mt-1 text-sm font-medium text-zinc-900">{totalMemoryCount}</div>
              </div>
            </div>
          </div>

          <form className="border-t border-zinc-200 p-3" onSubmit={handleCreateProject}>
            <label className="grid gap-1 text-xs text-zinc-500">
              项目名称
              <input
                className="rounded-[7px] border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-500"
                maxLength={255}
                onChange={(event) => setProjectName(event.target.value)}
                placeholder="例如 Cortex"
                value={projectName}
              />
            </label>
            <label className="mt-2 grid gap-1 text-xs text-zinc-500">
              边界说明
              <textarea
                className="min-h-16 resize-y rounded-[7px] border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-500"
                onChange={(event) => setProjectDescription(event.target.value)}
                placeholder="这个空间保存什么，不保存什么"
                value={projectDescription}
              />
            </label>
            <button
              className="mt-2 w-full rounded-[7px] bg-zinc-900 px-3 py-2 text-sm font-medium text-white disabled:bg-zinc-300"
              disabled={isCreatingProject}
              type="submit"
            >
              {isCreatingProject ? "创建中" : "创建项目空间"}
            </button>
          </form>

          <div className="flex items-center justify-between border-t border-zinc-200 px-4 py-3 text-sm text-zinc-700">
            <span>⚙ 设置</span>
            <span className="text-zinc-400">▯</span>
          </div>
        </aside>

        <section className="flex min-h-0 flex-col bg-white">
          <header className="flex h-11 shrink-0 items-center justify-between border-b border-zinc-200 px-4">
            <div className="flex min-w-0 items-center gap-3">
              <h1 className="truncate text-sm font-medium">AI 记忆工作台</h1>
              <span className="text-zinc-400">...</span>
            </div>
            <div className="flex items-center gap-3 text-sm text-zinc-500">
              <span className="hidden rounded-[7px] border border-zinc-200 px-2 py-1 sm:inline">
                {selectedSpace ? formatSpaceType(selectedSpace.space_type) : "未选择空间"}
              </span>
              <span>⌁</span>
              <span>▭</span>
              <span>◧</span>
            </div>
          </header>

          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5">
            <div className="mx-auto max-w-3xl space-y-5">
              {error ? (
                <div className="rounded-[8px] border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
                  {error}
                </div>
              ) : null}

              {memoryError ? (
                <div className="rounded-[8px] border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
                  {memoryError}
                </div>
              ) : null}

              <section className="space-y-3">
                <p className="text-sm leading-6 text-zinc-900">
                  当前空间：
                  <span className="font-medium">
                    {selectedSpace ? selectedSpace.name : "请选择一个空间"}
                  </span>
                  。Cortex 会把长期记忆按个人空间、项目空间隔离，并通过 MCP 给 AI 工具调用。
                </p>
                <div className="inline-flex items-center rounded-[7px] bg-zinc-100 px-2 py-1 font-mono text-sm text-zinc-700">
                  http://127.0.0.1:5173/
                </div>
              </section>

              <section className="rounded-[8px] border border-zinc-200 bg-white p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-[8px] bg-zinc-100 text-zinc-500">
                    ▣
                  </div>
                  <div>
                    <h2 className="text-sm font-medium">当前记忆流</h2>
                    <p className="text-sm text-zinc-500">
                      {memories.length} 条最近记忆，空间内检索互不跨界。
                    </p>
                  </div>
                </div>

                <div className="mt-4 space-y-3">
                  {memories.length === 0 ? (
                    <div className="rounded-[8px] border border-dashed border-zinc-300 px-5 py-8 text-center text-sm text-zinc-500">
                      当前空间暂无记忆
                    </div>
                  ) : (
                    memories.map((memory) => (
                      <article className="rounded-[8px] border border-zinc-200 bg-zinc-50 px-4 py-3" key={memory.id}>
                        <p className="whitespace-pre-wrap text-sm leading-6 text-zinc-900">
                          {memory.content}
                        </p>
                        {memory.metadata ? (
                          <p className="mt-3 break-all font-mono text-xs text-zinc-500">
                            {memory.metadata}
                          </p>
                        ) : null}
                      </article>
                    ))
                  )}
                </div>
              </section>

              <section className="rounded-[8px] border border-zinc-200 bg-white p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-[8px] bg-zinc-100 text-zinc-500">
                      ⌕
                    </div>
                    <div>
                      <h2 className="text-sm font-medium">语义搜索</h2>
                      <p className="text-sm text-zinc-500">只搜索当前选中的 Memory Space。</p>
                    </div>
                  </div>
                </div>

                <form className="mt-4 flex gap-2" onSubmit={handleSearch}>
                  <input
                    className="min-w-0 flex-1 rounded-[8px] border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500"
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="搜索当前空间"
                    value={query}
                  />
                  <button
                    className="rounded-[8px] bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:bg-zinc-300"
                    disabled={!selectedSpaceId || isSearching}
                    type="submit"
                  >
                    {isSearching ? "搜索中" : "搜索"}
                  </button>
                </form>

                <div className="mt-4 space-y-3">
                  {searchResults.length === 0 ? (
                    <div className="rounded-[8px] border border-dashed border-zinc-300 px-4 py-6 text-center text-sm text-zinc-500">
                      暂无搜索结果
                    </div>
                  ) : (
                    searchResults.map((memory) => (
                      <article className="rounded-[8px] border border-zinc-200 bg-zinc-50 p-3" key={memory.id}>
                        <div className="flex items-start justify-between gap-3">
                          <p className="text-sm leading-6 text-zinc-800">{memory.content}</p>
                          <span className="font-mono text-xs text-emerald-700">
                            {memory.similarity.toFixed(3)}
                          </span>
                        </div>
                        {memory.metadata ? (
                          <p className="mt-3 break-all font-mono text-xs text-zinc-500">
                            {memory.metadata}
                          </p>
                        ) : null}
                      </article>
                    ))
                  )}
                </div>
              </section>

              <section className="rounded-[8px] border border-zinc-200 bg-white p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-[8px] bg-zinc-100 text-zinc-500">
                    ⊞
                  </div>
                  <div>
                    <h2 className="text-sm font-medium">MCP 接入</h2>
                    <p className="text-sm text-zinc-500">把 Cortex 挂到 Codex、Claude 或其他 MCP 客户端。</p>
                  </div>
                </div>

                <div className="mt-4 grid gap-2 text-xs sm:grid-cols-2">
                  {["cortex.list_spaces", "cortex.add_memory", "cortex.search", "cortex.get_recent"].map((tool) => (
                    <span className="rounded-[7px] border border-zinc-200 bg-zinc-50 px-3 py-2 font-mono" key={tool}>
                      {tool}
                    </span>
                  ))}
                </div>

                <pre className="mt-4 max-h-56 overflow-auto rounded-[8px] bg-zinc-950 p-4 text-xs leading-5 text-zinc-100">
                  <code>{MCP_CONFIG}</code>
                </pre>
              </section>
            </div>
          </div>

          <form className="shrink-0 border-t border-zinc-200 bg-white px-4 py-4" onSubmit={handleWriteMemory}>
            <div className="mx-auto max-w-3xl rounded-[22px] border border-zinc-200 bg-white px-4 py-3 shadow-sm">
              <label className="mb-2 block text-sm font-medium text-zinc-700" htmlFor="memory-content">
                写入记忆
              </label>
              <textarea
                aria-label="写入记忆"
                className="min-h-20 w-full resize-none bg-transparent text-sm leading-6 text-zinc-900 outline-none placeholder:text-zinc-400"
                id="memory-content"
                onChange={(event) => setMemoryContent(event.target.value)}
                placeholder="要求后续变更、偏好、约定、项目决策..."
                value={memoryContent}
              />
              <div className="mt-3 flex flex-col gap-2 border-t border-zinc-100 pt-3 sm:flex-row sm:items-center">
                <label className="sr-only" htmlFor="memory-metadata">
                  元数据
                </label>
                <input
                  className="min-w-0 flex-1 bg-transparent font-mono text-xs text-zinc-600 outline-none placeholder:text-zinc-400"
                  id="memory-metadata"
                  onChange={(event) => setMemoryMetadata(event.target.value)}
                  placeholder='{"source":"manual","tags":["prd"]}'
                  value={memoryMetadata}
                />
                <div className="flex items-center justify-between gap-3 sm:justify-end">
                  <span className="text-xs text-zinc-500">默认权限⌄</span>
                  <button
                    className="h-9 rounded-full bg-zinc-900 px-4 text-sm font-medium text-white disabled:bg-zinc-300"
                    disabled={!selectedSpaceId || isWritingMemory}
                    type="submit"
                  >
                    {isWritingMemory ? "写入中" : "写入当前空间"}
                  </button>
                </div>
              </div>
            </div>
          </form>
        </section>
      </main>
    </div>
  );
}

export default App;
