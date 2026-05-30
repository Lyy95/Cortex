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
    <div className="min-h-screen bg-zinc-50 text-zinc-950">
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-5 py-6">
        <header className="grid gap-4 border-b border-zinc-300 pb-5 lg:grid-cols-[minmax(0,1fr)_520px] lg:items-end">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-emerald-700">
              Cortex
            </p>
            <h1 className="mt-2 text-3xl font-semibold">AI 记忆工作台</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-600">
              用个人空间和项目空间隔离长期记忆，通过 REST 与 MCP 给 AI 工具调用。
            </p>
          </div>
          <dl className="grid grid-cols-3 gap-3 text-sm">
            <div className="border border-zinc-300 bg-white px-4 py-3">
              <dt className="text-zinc-500">个人空间</dt>
              <dd className="mt-1 text-2xl font-semibold">{personalSpace ? 1 : 0}</dd>
            </div>
            <div className="border border-zinc-300 bg-white px-4 py-3">
              <dt className="text-zinc-500">项目空间</dt>
              <dd className="mt-1 text-2xl font-semibold">{projectSpaces.length}</dd>
            </div>
            <div className="border border-zinc-300 bg-white px-4 py-3">
              <dt className="text-zinc-500">记忆总数</dt>
              <dd className="mt-1 text-2xl font-semibold">{totalMemoryCount}</dd>
            </div>
          </dl>
        </header>

        {error ? (
          <div className="border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
            {error}
          </div>
        ) : null}

        <section className="grid gap-6 xl:grid-cols-[320px_minmax(0,1fr)_360px]">
          <aside className="grid content-start gap-4">
            <div className="border border-zinc-300 bg-white p-4">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h2 className="text-base font-semibold">个人空间</h2>
                {!personalSpace ? (
                  <button
                    className="border border-zinc-950 px-3 py-1.5 text-xs font-semibold disabled:border-zinc-300 disabled:text-zinc-400"
                    disabled={isCreatingPersonal}
                    onClick={handleCreatePersonal}
                    type="button"
                  >
                    {isCreatingPersonal ? "创建中" : "创建"}
                  </button>
                ) : null}
              </div>
              {personalSpace ? (
                <button
                  className={`w-full border px-3 py-3 text-left ${
                    selectedSpaceId === personalSpace.id
                      ? "border-emerald-800 bg-emerald-50"
                      : "border-zinc-200 bg-zinc-50"
                  }`}
                  onClick={() => setSelectedSpaceId(personalSpace.id)}
                  type="button"
                >
                  <span className="block font-medium">{personalSpace.name}</span>
                  <span className="mt-1 block text-sm text-zinc-500">
                    {personalSpace.memory_count ?? 0} 条记忆
                  </span>
                </button>
              ) : (
                <p className="text-sm leading-6 text-zinc-500">
                  还没有个人空间。创建后，生活偏好和私人记忆会留在 personal 边界内。
                </p>
              )}
            </div>

            <div className="border border-zinc-300 bg-white p-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-base font-semibold">项目空间</h2>
                {loadState === "loading" ? (
                  <span className="text-xs text-zinc-500">加载中</span>
                ) : null}
              </div>
              {projectSpaces.length === 0 ? (
                <div className="border border-dashed border-zinc-300 px-4 py-6 text-center text-sm text-zinc-500">
                  暂无项目空间
                </div>
              ) : (
                <ul className="grid gap-2">
                  {projectSpaces.map((space) => (
                    <li key={space.id}>
                      <button
                        className={`w-full border px-3 py-3 text-left ${
                          selectedSpaceId === space.id
                            ? "border-emerald-800 bg-emerald-50"
                            : "border-zinc-200 bg-zinc-50"
                        }`}
                        onClick={() => setSelectedSpaceId(space.id)}
                        type="button"
                      >
                        <span className="block truncate font-medium">{space.name}</span>
                        <span className="mt-1 block text-sm text-zinc-500">
                          {space.memory_count ?? 0} 条记忆
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              <form className="mt-4 grid gap-3 border-t border-zinc-200 pt-4" onSubmit={handleCreateProject}>
                <label className="grid gap-1 text-sm font-medium text-zinc-700">
                  项目名称
                  <input
                    className="border border-zinc-300 px-3 py-2 text-base outline-none focus:border-emerald-800"
                    maxLength={255}
                    onChange={(event) => setProjectName(event.target.value)}
                    placeholder="例如 Cortex"
                    value={projectName}
                  />
                </label>
                <label className="grid gap-1 text-sm font-medium text-zinc-700">
                  边界说明
                  <textarea
                    className="min-h-20 resize-y border border-zinc-300 px-3 py-2 text-base outline-none focus:border-emerald-800"
                    onChange={(event) => setProjectDescription(event.target.value)}
                    placeholder="这个空间保存什么，不保存什么"
                    value={projectDescription}
                  />
                </label>
                <button
                  className="bg-zinc-950 px-4 py-2.5 text-sm font-semibold text-white disabled:bg-zinc-400"
                  disabled={isCreatingProject}
                  type="submit"
                >
                  {isCreatingProject ? "创建中" : "创建项目空间"}
                </button>
              </form>
            </div>
          </aside>

          <section className="grid content-start gap-4">
            <div className="border border-zinc-300 bg-white p-5">
              <div className="flex flex-col gap-2 border-b border-zinc-200 pb-4 md:flex-row md:items-start md:justify-between">
                <div>
                  <p className="text-sm font-medium text-zinc-500">当前空间</p>
                  <h2 className="mt-1 text-2xl font-semibold">
                    {selectedSpace ? selectedSpace.name : "请选择一个空间"}
                  </h2>
                </div>
                {selectedSpace ? (
                  <span className="w-fit border border-zinc-300 px-2.5 py-1 text-xs text-zinc-600">
                    {formatSpaceType(selectedSpace.space_type)}
                  </span>
                ) : null}
              </div>

              <form className="mt-5 grid gap-3" onSubmit={handleWriteMemory}>
                <label className="grid gap-2 text-sm font-medium text-zinc-700">
                  写入记忆
                  <textarea
                    className="min-h-32 resize-y border border-zinc-300 px-3 py-2 text-base leading-6 outline-none focus:border-emerald-800"
                    onChange={(event) => setMemoryContent(event.target.value)}
                    placeholder="输入要沉淀到当前空间的事实、约定、决策或偏好"
                    value={memoryContent}
                  />
                </label>
                <label className="grid gap-2 text-sm font-medium text-zinc-700">
                  元数据
                  <input
                    className="border border-zinc-300 px-3 py-2 text-base outline-none focus:border-emerald-800"
                    onChange={(event) => setMemoryMetadata(event.target.value)}
                    placeholder='例如 {"source":"manual","tags":["prd"]}'
                    value={memoryMetadata}
                  />
                </label>
                <button
                  className="w-fit bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white disabled:bg-zinc-400"
                  disabled={!selectedSpaceId || isWritingMemory}
                  type="submit"
                >
                  {isWritingMemory ? "写入中" : "写入当前空间"}
                </button>
              </form>

              {memoryError ? (
                <div className="mt-4 border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
                  {memoryError}
                </div>
              ) : null}
            </div>

            <div className="border border-zinc-300 bg-white p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-semibold">最近记忆</h2>
                <span className="text-sm text-zinc-500">{memories.length} 条</span>
              </div>
              {memories.length === 0 ? (
                <div className="border border-dashed border-zinc-300 px-6 py-8 text-center text-sm text-zinc-500">
                  当前空间暂无记忆
                </div>
              ) : (
                <ul className="grid gap-3">
                  {memories.map((memory) => (
                    <li className="border border-zinc-200 bg-zinc-50 p-4" key={memory.id}>
                      <p className="text-sm leading-6 text-zinc-800">{memory.content}</p>
                      {memory.metadata ? (
                        <p className="mt-3 break-all font-mono text-xs text-zinc-500">{memory.metadata}</p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          <aside className="grid content-start gap-4">
            <div className="border border-zinc-300 bg-white p-5">
              <h2 className="text-lg font-semibold">语义搜索</h2>
              <form className="mt-4 grid gap-3" onSubmit={handleSearch}>
                <input
                  className="border border-zinc-300 px-3 py-2 text-base outline-none focus:border-emerald-800"
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="搜索当前空间"
                  value={query}
                />
                <button
                  className="bg-zinc-950 px-4 py-2.5 text-sm font-semibold text-white disabled:bg-zinc-400"
                  disabled={!selectedSpaceId || isSearching}
                  type="submit"
                >
                  {isSearching ? "搜索中" : "搜索"}
                </button>
              </form>

              <div className="mt-5 grid gap-3">
                {searchResults.length === 0 ? (
                  <div className="border border-dashed border-zinc-300 px-4 py-6 text-center text-sm text-zinc-500">
                    暂无搜索结果
                  </div>
                ) : (
                  searchResults.map((memory) => (
                    <article className="border border-zinc-200 bg-zinc-50 p-4" key={memory.id}>
                      <div className="flex items-start justify-between gap-3">
                        <p className="text-sm leading-6 text-zinc-800">{memory.content}</p>
                        <span className="font-mono text-xs text-emerald-700">
                          {memory.similarity.toFixed(3)}
                        </span>
                      </div>
                      {memory.metadata ? (
                        <p className="mt-3 break-all font-mono text-xs text-zinc-500">{memory.metadata}</p>
                      ) : null}
                    </article>
                  ))
                )}
              </div>
            </div>

            <div className="border border-zinc-300 bg-white p-5">
              <h2 className="text-lg font-semibold">MCP 接入</h2>
              <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
                {["cortex.list_spaces", "cortex.add_memory", "cortex.search", "cortex.get_recent"].map((tool) => (
                  <span className="border border-zinc-200 bg-zinc-50 px-2 py-2 font-mono" key={tool}>
                    {tool}
                  </span>
                ))}
              </div>
              <pre className="mt-4 max-h-80 overflow-auto border border-zinc-900 bg-zinc-950 p-4 text-xs leading-5 text-zinc-100">
                <code>{MCP_CONFIG}</code>
              </pre>
            </div>
          </aside>
        </section>
      </main>
    </div>
  );
}

export default App;
