import { FormEvent, useEffect, useMemo, useState } from "react";

import {
  Memory,
  MemorySearchResult,
  listMemories,
  searchMemories,
} from "@/api/memories";
import { Space, createProjectSpace, listSpaces } from "@/api/spaces";

type LoadState = "idle" | "loading" | "ready" | "error";

function formatSpaceType(spaceType: Space["space_type"]): string {
  return spaceType === "personal" ? "个人空间" : "项目空间";
}

function App() {
  const [spaces, setSpaces] = useState<Space[]>([]);
  const [loadState, setLoadState] = useState<LoadState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [selectedSpaceId, setSelectedSpaceId] = useState<string | null>(null);
  const [memories, setMemories] = useState<Memory[]>([]);
  const [memoryError, setMemoryError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<MemorySearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  const projectCount = useMemo(
    () => spaces.filter((space) => space.space_type === "project").length,
    [spaces],
  );
  const totalMemoryCount = useMemo(
    () =>
      spaces.reduce((total, space) => total + (space.memory_count ?? 0), 0),
    [spaces],
  );

  useEffect(() => {
    let ignore = false;

    async function loadSpaces() {
      setLoadState("loading");
      setError(null);

      try {
        const response = await listSpaces();
        if (!ignore) {
          setSpaces(response.items);
          setSelectedSpaceId((current) => current ?? response.items[0]?.id ?? null);
          setLoadState("ready");
        }
      } catch (err) {
        if (!ignore) {
          setError(err instanceof Error ? err.message : "空间列表加载失败");
          setLoadState("error");
        }
      }
    }

    void loadSpaces();

    return () => {
      ignore = true;
    };
  }, []);

  useEffect(() => {
    let ignore = false;

    async function loadMemories() {
      if (!selectedSpaceId) {
        setMemories([]);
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

    void loadMemories();

    return () => {
      ignore = true;
    };
  }, [selectedSpaceId]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = name.trim();
    const trimmedDescription = description.trim();

    if (!trimmedName) {
      setError("项目空间名称不能为空");
      return;
    }

    setIsCreating(true);
    setError(null);

    try {
      const created = await createProjectSpace({
        name: trimmedName,
        description: trimmedDescription || undefined,
      });
      setSpaces((current) => [created, ...current]);
      setSelectedSpaceId(created.id);
      setName("");
      setDescription("");
      setLoadState("ready");
    } catch (err) {
      setError(err instanceof Error ? err.message : "项目空间创建失败");
    } finally {
      setIsCreating(false);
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

  const selectedSpace = spaces.find((space) => space.id === selectedSpaceId) ?? null;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-950">
      <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-6 py-8">
        <header className="flex flex-col gap-4 border-b border-slate-200 pb-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-sm font-medium uppercase tracking-wide text-slate-500">
              Cortex
            </p>
            <h1 className="mt-2 text-3xl font-semibold">空间管理</h1>
          </div>
          <dl className="grid grid-cols-3 gap-3 text-sm">
            <div className="border border-slate-200 bg-white px-4 py-3">
              <dt className="text-slate-500">全部空间</dt>
              <dd className="mt-1 text-xl font-semibold">{spaces.length}</dd>
            </div>
            <div className="border border-slate-200 bg-white px-4 py-3">
              <dt className="text-slate-500">项目空间</dt>
              <dd className="mt-1 text-xl font-semibold">{projectCount}</dd>
            </div>
            <div className="border border-slate-200 bg-white px-4 py-3">
              <dt className="text-slate-500">记忆数量</dt>
              <dd className="mt-1 text-xl font-semibold">{totalMemoryCount}</dd>
            </div>
          </dl>
        </header>

        <section className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-semibold">空间列表</h2>
              {loadState === "loading" ? (
                <span className="text-sm text-slate-500">正在加载</span>
              ) : null}
            </div>

            {loadState === "error" ? (
              <div
                className="border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                role="alert"
              >
                {error}
              </div>
            ) : null}

            {loadState !== "loading" && spaces.length === 0 ? (
              <div className="border border-dashed border-slate-300 bg-white px-6 py-10 text-center text-slate-500">
                暂无空间
              </div>
            ) : null}

            <ul className="grid gap-3">
              {spaces.map((space) => (
                <li
                  className={`grid gap-3 border bg-white p-4 text-left md:grid-cols-[minmax(0,1fr)_120px] ${
                    selectedSpaceId === space.id
                      ? "border-slate-950"
                      : "border-slate-200"
                  }`}
                  key={space.id}
                  onClick={() => setSelectedSpaceId(space.id)}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate text-base font-semibold">
                        {space.name}
                      </h3>
                      <span className="border border-slate-200 px-2 py-0.5 text-xs text-slate-600">
                        {formatSpaceType(space.space_type)}
                      </span>
                    </div>
                    {space.description ? (
                      <p className="mt-2 line-clamp-2 text-sm text-slate-600">
                        {space.description}
                      </p>
                    ) : null}
                    <p className="mt-2 font-mono text-xs text-slate-400">
                      {space.id}
                    </p>
                  </div>
                  <div className="flex items-center justify-start md:justify-end">
                    <span className="text-sm font-medium text-slate-700">
                      {space.memory_count ?? 0} 条记忆
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <aside className="border border-slate-200 bg-white p-5">
            <h2 className="text-lg font-semibold">创建项目空间</h2>
            <form className="mt-5 grid gap-4" onSubmit={handleSubmit}>
              <label className="grid gap-2 text-sm font-medium text-slate-700">
                名称
                <input
                  className="border border-slate-300 px-3 py-2 text-base outline-none focus:border-slate-900"
                  maxLength={255}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="例如 Cortex"
                  value={name}
                />
              </label>
              <label className="grid gap-2 text-sm font-medium text-slate-700">
                描述
                <textarea
                  className="min-h-24 resize-y border border-slate-300 px-3 py-2 text-base outline-none focus:border-slate-900"
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="项目约定、用途或边界"
                  value={description}
                />
              </label>
              {error && loadState !== "error" ? (
                <div
                  className="border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
                  role="alert"
                >
                  {error}
                </div>
              ) : null}
              <button
                className="bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:bg-slate-400"
                disabled={isCreating}
                type="submit"
              >
                {isCreating ? "创建中" : "创建"}
              </button>
            </form>
          </aside>
        </section>

        <section className="grid gap-6 border-t border-slate-200 pt-6 lg:grid-cols-[360px_minmax(0,1fr)]">
          <div>
            <h2 className="text-lg font-semibold">记忆浏览</h2>
            <p className="mt-2 text-sm text-slate-500">
              {selectedSpace ? selectedSpace.name : "请选择一个空间"}
            </p>
            <form className="mt-4 flex gap-2" onSubmit={handleSearch}>
              <input
                className="min-w-0 flex-1 border border-slate-300 px-3 py-2 text-base outline-none focus:border-slate-900"
                onChange={(event) => setQuery(event.target.value)}
                placeholder="搜索当前空间"
                value={query}
              />
              <button
                className="bg-slate-950 px-4 py-2 text-sm font-semibold text-white disabled:bg-slate-400"
                disabled={!selectedSpaceId || isSearching}
                type="submit"
              >
                {isSearching ? "搜索中" : "搜索"}
              </button>
            </form>
            {memoryError ? (
              <div
                className="mt-3 border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
                role="alert"
              >
                {memoryError}
              </div>
            ) : null}
          </div>

          <div className="grid gap-5">
            {searchResults.length > 0 ? (
              <div>
                <h3 className="mb-3 text-sm font-semibold text-slate-600">
                  搜索结果
                </h3>
                <ul className="grid gap-3">
                  {searchResults.map((memory) => (
                    <li
                      className="border border-slate-200 bg-white p-4"
                      key={memory.id}
                    >
                      <div className="flex items-start justify-between gap-4">
                        <p className="text-sm leading-6 text-slate-800">
                          {memory.content}
                        </p>
                        <span className="shrink-0 font-mono text-xs text-slate-500">
                          {memory.similarity.toFixed(3)}
                        </span>
                      </div>
                      {memory.metadata ? (
                        <p className="mt-2 font-mono text-xs text-slate-500">
                          {memory.metadata}
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div>
              <h3 className="mb-3 text-sm font-semibold text-slate-600">
                最近记忆
              </h3>
              {memories.length === 0 ? (
                <div className="border border-dashed border-slate-300 bg-white px-6 py-8 text-center text-slate-500">
                  当前空间暂无记忆
                </div>
              ) : (
                <ul className="grid gap-3">
                  {memories.map((memory) => (
                    <li
                      className="border border-slate-200 bg-white p-4"
                      key={memory.id}
                    >
                      <p className="text-sm leading-6 text-slate-800">
                        {memory.content}
                      </p>
                      {memory.metadata ? (
                        <p className="mt-2 font-mono text-xs text-slate-500">
                          {memory.metadata}
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

export default App;
