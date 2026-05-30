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
    <div className="h-screen overflow-hidden bg-slate-100 text-slate-950">
      <main className="grid h-full grid-cols-1 overflow-hidden rounded-[10px] border border-slate-300 bg-white shadow-sm lg:grid-cols-[300px_minmax(0,1fr)_340px]">
        <aside className="hidden min-h-0 border-r border-slate-200 bg-slate-50 lg:flex lg:flex-col">
          <div className="flex h-11 items-center gap-2 border-b border-slate-200 px-4">
            <span className="h-3 w-3 rounded-full bg-[#ff5f57]" />
            <span className="h-3 w-3 rounded-full bg-[#ffbd2e]" />
            <span className="h-3 w-3 rounded-full bg-[#28c840]" />
            <span className="ml-2 h-3 w-3 rounded-[3px] border border-slate-400" />
            <span className="ml-4 text-slate-400">←</span>
            <span className="text-slate-300">→</span>
          </div>

          <nav className="space-y-1 px-2 py-3 text-sm text-slate-700">
            <div className="flex items-center gap-3 px-3 py-2">
              <span className="text-base">＋</span>
              <span>写入记忆</span>
            </div>
            <div className="flex items-center gap-3 px-3 py-2">
              <span className="text-base">⌕</span>
              <span>语义搜索</span>
            </div>
            <div className="flex items-center gap-3 px-3 py-2">
              <span className="text-base">⌘</span>
              <span>MCP 接入</span>
            </div>
            <div className="flex items-center gap-3 px-3 py-2">
              <span className="text-base">◌</span>
              <span>边界审计</span>
            </div>
          </nav>

          <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
            <div className="px-3 pb-2 pt-3 text-sm text-slate-400">Memory Spaces</div>

            <div className="mb-4">
              <div className="flex items-center gap-2 px-3 py-2 text-sm text-slate-600">
                <span>□</span>
                <span>个人空间</span>
              </div>

              <button
                className={`flex w-full items-center justify-between rounded-[7px] border px-3 py-2 text-left text-sm ${
                  personalSpace && selectedSpaceId === personalSpace.id
                    ? "border-emerald-100 bg-emerald-50 text-emerald-900"
                    : "border-transparent text-slate-700 hover:bg-slate-200/70"
                }`}
                disabled={!personalSpace}
                onClick={() => personalSpace && setSelectedSpaceId(personalSpace.id)}
                type="button"
              >
                <span className="truncate pl-5">{personalSpace?.name ?? "Personal"}</span>
                <span className="ml-2 shrink-0 text-xs text-slate-500">
                  {personalSpace?.memory_count ?? 0}
                </span>
              </button>

              <div className="mt-2 px-3 text-xs text-slate-400">个人空间</div>
              {!personalSpace ? (
                <button
                  className="ml-3 mt-2 rounded-[7px] border border-slate-300 px-3 py-1.5 text-xs text-slate-700 disabled:text-slate-400"
                  disabled={isCreatingPersonal}
                  onClick={handleCreatePersonal}
                  type="button"
                >
                  {isCreatingPersonal ? "创建中" : "创建个人空间"}
                </button>
              ) : null}
            </div>

            <div className="mb-2 flex items-center justify-between px-3 text-xs text-slate-400">
              <span>项目空间</span>
              {loadState === "loading" ? <span>加载中</span> : null}
            </div>
            {projectSpaces.length === 0 ? (
              <div className="mx-3 rounded-[7px] border border-dashed border-slate-300 px-3 py-4 text-center text-xs text-slate-500">
                暂无项目空间
              </div>
            ) : (
              <ul className="space-y-1">
                {projectSpaces.map((space) => (
                  <li key={space.id}>
                    <button
                      className={`flex w-full items-center justify-between rounded-[7px] border px-3 py-2 text-left text-sm ${
                        selectedSpaceId === space.id
                          ? "border-blue-100 bg-blue-50 text-blue-900"
                          : "border-transparent text-slate-700 hover:bg-slate-200/70"
                      }`}
                      onClick={() => setSelectedSpaceId(space.id)}
                      type="button"
                    >
                      <span className="truncate pl-5">{space.name}</span>
                      <span className="ml-2 shrink-0 text-xs text-slate-500">
                        {space.memory_count ?? 0}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-4 px-3 text-xs text-slate-400">记忆总览</div>
            <div className="mx-3 mt-2 grid grid-cols-3 gap-1 text-center text-xs text-slate-500">
              <div className="rounded-[7px] bg-white px-2 py-2">
                <div>个人</div>
                <div className="mt-1 text-sm font-medium text-slate-900">{personalSpace ? 1 : 0}</div>
              </div>
              <div className="rounded-[7px] bg-white px-2 py-2">
                <div>项目</div>
                <div className="mt-1 text-sm font-medium text-slate-900">{projectSpaces.length}</div>
              </div>
              <div className="rounded-[7px] bg-white px-2 py-2">
                <div>记忆</div>
                <div className="mt-1 text-sm font-medium text-slate-900">{totalMemoryCount}</div>
              </div>
            </div>
          </div>

          <form className="border-t border-slate-200 p-3" onSubmit={handleCreateProject}>
            <label className="grid gap-1 text-xs text-slate-500">
              项目名称
              <input
                className="rounded-[7px] border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500"
                maxLength={255}
                onChange={(event) => setProjectName(event.target.value)}
                placeholder="例如 Cortex"
                value={projectName}
              />
            </label>
            <label className="mt-2 grid gap-1 text-xs text-slate-500">
              边界说明
              <textarea
                className="min-h-16 resize-y rounded-[7px] border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500"
                onChange={(event) => setProjectDescription(event.target.value)}
                placeholder="这个空间保存什么，不保存什么"
                value={projectDescription}
              />
            </label>
            <button
              className="mt-2 w-full rounded-[7px] bg-slate-900 px-3 py-2 text-sm font-medium text-white disabled:bg-slate-300"
              disabled={isCreatingProject}
              type="submit"
            >
              {isCreatingProject ? "创建中" : "创建项目空间"}
            </button>
          </form>
        </aside>

        <section className="flex min-h-0 flex-col bg-white">
          <header className="flex h-11 shrink-0 items-center justify-between border-b border-slate-200 px-4">
            <div className="flex min-w-0 items-center gap-3">
              <h1 className="truncate text-sm font-medium">Cortex Memory Center</h1>
              <span className="sr-only">AI 记忆工作台</span>
              <span className="rounded-[7px] bg-slate-100 px-2 py-1 text-xs text-slate-500">
                {selectedSpace ? formatSpaceType(selectedSpace.space_type) : "未选择空间"}
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span className="rounded-[7px] border border-slate-200 px-2 py-1">Local SQLite</span>
              <span className="rounded-[7px] border border-emerald-100 bg-emerald-50 px-2 py-1 text-emerald-700">
                Isolated
              </span>
            </div>
          </header>

          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5">
            <div className="mx-auto max-w-5xl space-y-5">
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

              <section className="rounded-[8px] border border-slate-200 bg-slate-50 p-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                      当前 Memory Space
                    </p>
                    <h2 className="mt-2 truncate text-2xl font-semibold">
                      {selectedSpace ? selectedSpace.name : "选择一个 Memory Space 开始"}
                    </h2>
                    <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">
                      这里管理长期记忆、空间边界和 MCP 召回，不承载聊天对话。
                    </p>
                  </div>
                  <span className="w-fit rounded-[7px] border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-600">
                    {selectedSpace ? formatSpaceType(selectedSpace.space_type) : "未选择空间"}
                  </span>
                </div>

                <div className="mt-5 grid gap-2 sm:grid-cols-3">
                  <div className="rounded-[8px] border border-slate-200 bg-white px-4 py-3">
                    <p className="text-xs text-slate-500">个人空间</p>
                    <p className="mt-1 text-xl font-semibold">{personalSpace ? 1 : 0}</p>
                  </div>
                  <div className="rounded-[8px] border border-slate-200 bg-white px-4 py-3">
                    <p className="text-xs text-slate-500">项目空间</p>
                    <p className="mt-1 text-xl font-semibold">{projectSpaces.length}</p>
                  </div>
                  <div className="rounded-[8px] border border-slate-200 bg-white px-4 py-3">
                    <p className="text-xs text-slate-500">记忆</p>
                    <p className="mt-1 text-xl font-semibold">{totalMemoryCount}</p>
                  </div>
                </div>
              </section>

              <section className="rounded-[8px] border border-slate-200 bg-white p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-medium">沉淀记忆</h2>
                    <p className="mt-1 text-sm text-slate-500">
                      记录一个决策、约定、偏好、踩坑或参考资料。
                    </p>
                  </div>
                  <span className="rounded-[7px] bg-blue-50 px-2 py-1 text-xs text-blue-700">
                    仅当前空间可见
                  </span>
                </div>
                <form className="mt-4 grid gap-3" onSubmit={handleWriteMemory}>
                  <label className="grid gap-2 text-sm font-medium text-slate-700" htmlFor="memory-content">
                    记忆内容
                    <textarea
                      aria-label="写入记忆"
                      className="min-h-28 resize-y rounded-[8px] border border-slate-300 bg-white px-3 py-2 text-sm leading-6 outline-none focus:border-blue-500"
                      id="memory-content"
                      onChange={(event) => setMemoryContent(event.target.value)}
                      placeholder="记录一个决策、约定、偏好、踩坑或参考资料..."
                      value={memoryContent}
                    />
                  </label>
                  <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_180px]">
                    <label className="grid gap-2 text-sm font-medium text-slate-700" htmlFor="memory-metadata">
                      元数据
                      <input
                        aria-label="元数据"
                        className="rounded-[8px] border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-700 outline-none focus:border-blue-500"
                        id="memory-metadata"
                        onChange={(event) => setMemoryMetadata(event.target.value)}
                        placeholder='{"source":"manual","tags":["prd"]}'
                        value={memoryMetadata}
                      />
                    </label>
                    <button
                      className="self-end rounded-[8px] bg-slate-900 px-4 py-2.5 text-sm font-medium text-white disabled:bg-slate-300"
                      disabled={!selectedSpaceId || isWritingMemory}
                      type="submit"
                    >
                      {isWritingMemory ? "正在写入" : "写入当前空间"}
                    </button>
                  </div>
                </form>
              </section>

              <section className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
                <div className="rounded-[8px] border border-slate-200 bg-white">
                  <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
                    <div>
                      <h2 className="text-sm font-medium">最近沉淀</h2>
                      <p className="mt-1 text-sm text-slate-500">
                        {memories.length} 条最近记忆，按当前空间读取。
                      </p>
                    </div>
                    <span className="rounded-[7px] bg-slate-100 px-2 py-1 text-xs text-slate-500">
                      L2 原始内容
                    </span>
                  </div>

                  <div className="p-5">
                    {memories.length === 0 ? (
                      <div className="rounded-[8px] border border-dashed border-slate-300 px-5 py-10 text-center text-sm text-slate-500">
                        这个空间还没有长期记忆
                      </div>
                    ) : (
                      <div className="overflow-hidden rounded-[8px] border border-slate-200">
                        {memories.map((memory, index) => (
                          <article
                            className={`grid gap-3 bg-white px-4 py-3 sm:grid-cols-[96px_minmax(0,1fr)] ${
                              index === 0 ? "" : "border-t border-slate-200"
                            }`}
                            key={memory.id}
                          >
                            <div className="text-xs text-slate-500">
                              <div className="font-mono">memory</div>
                              <div className="mt-1">{memory.created_at.slice(0, 10)}</div>
                            </div>
                            <div className="min-w-0">
                              <p className="whitespace-pre-wrap text-sm leading-6 text-slate-900">
                                {memory.content}
                              </p>
                              {memory.metadata ? (
                                <p className="mt-3 break-all rounded-[7px] bg-slate-50 px-2 py-1 font-mono text-xs text-slate-500">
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

                <section className="rounded-[8px] border border-slate-200 bg-white p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-sm font-medium">语义搜索</h2>
                      <p className="mt-1 text-sm text-slate-500">只搜索当前选中的 Memory Space。</p>
                    </div>
                    <span className="rounded-[7px] bg-slate-100 px-2 py-1 text-xs text-slate-500">召回</span>
                  </div>

                  <form className="mt-4 flex gap-2" onSubmit={handleSearch}>
                    <input
                      className="min-w-0 flex-1 rounded-[8px] border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500"
                      onChange={(event) => setQuery(event.target.value)}
                      placeholder="搜索当前空间"
                      value={query}
                    />
                    <button
                      className="rounded-[8px] bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:bg-slate-300"
                      disabled={!selectedSpaceId || isSearching}
                      type="submit"
                    >
                      {isSearching ? "搜索中" : "搜索"}
                    </button>
                  </form>

                  <div className="mt-4 space-y-3">
                    {searchResults.length === 0 ? (
                      <div className="rounded-[8px] border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500">
                        没有在当前空间找到相关记忆
                      </div>
                    ) : (
                      searchResults.map((memory) => (
                        <article className="rounded-[8px] border border-slate-200 bg-slate-50 p-3" key={memory.id}>
                          <div className="flex items-start justify-between gap-3">
                            <p className="text-sm leading-6 text-slate-800">{memory.content}</p>
                            <span className="font-mono text-xs text-emerald-700">
                              {memory.similarity.toFixed(3)}
                            </span>
                          </div>
                          {memory.metadata ? (
                            <p className="mt-3 break-all font-mono text-xs text-slate-500">
                              {memory.metadata}
                            </p>
                          ) : null}
                        </article>
                      ))
                    )}
                  </div>
                </section>
              </section>
            </div>
          </div>
        </section>

        <aside className="hidden min-h-0 border-l border-slate-200 bg-slate-50 xl:flex xl:flex-col">
          <div className="border-b border-slate-200 px-4 py-4">
            <h2 className="text-sm font-medium">Space Inspector</h2>
            <p className="mt-1 text-sm text-slate-500">
              边界、存储与 MCP 接入状态。
            </p>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            <section className="rounded-[8px] border border-slate-200 bg-white p-4">
              <h3 className="text-sm font-medium">边界策略</h3>
              <div className="mt-4 space-y-3 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-600">默认隔离</span>
                  <span className="rounded-full bg-emerald-50 px-2 py-1 text-xs text-emerald-700">开启</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-600">MCP 调用携带 space</span>
                  <span className="rounded-full bg-blue-50 px-2 py-1 text-xs text-blue-700">强制</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-600">跨空间检索</span>
                  <span className="rounded-full bg-red-50 px-2 py-1 text-xs text-red-700">禁止</span>
                </div>
              </div>
            </section>

            <section className="mt-4 rounded-[8px] border border-slate-200 bg-white p-4">
              <h3 className="text-sm font-medium">MCP 接入</h3>
              <p className="mt-1 text-sm text-slate-500">AI 工具必须显式传入 space。</p>
              <div className="mt-4 grid gap-2 text-xs">
                {["cortex.list_spaces", "cortex.add_memory", "cortex.search", "cortex.get_recent"].map((tool) => (
                  <span className="rounded-[7px] border border-slate-200 bg-slate-50 px-3 py-2 font-mono" key={tool}>
                    {tool}
                  </span>
                ))}
              </div>
              <pre className="mt-4 max-h-56 overflow-auto rounded-[8px] bg-slate-950 p-4 text-xs leading-5 text-slate-100">
                <code>{MCP_CONFIG}</code>
              </pre>
            </section>

            <section className="mt-4 rounded-[8px] border border-slate-200 bg-white p-4">
              <h3 className="text-sm font-medium">推荐工作流</h3>
              <ol className="mt-4 space-y-3 text-sm text-slate-600">
                <li>1. 选择 personal 或 project 空间。</li>
                <li>2. 沉淀事实、偏好、约定、决策。</li>
                <li>3. 通过 MCP 在外部 AI 工具中召回。</li>
              </ol>
            </section>
          </div>
        </aside>
      </main>
    </div>
  );
}

export default App;
