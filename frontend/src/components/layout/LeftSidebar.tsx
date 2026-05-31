import type { FormEvent } from "react";
import { useMemo, useState } from "react";

import type { Space } from "@/api/spaces";
import { createSpace, createProjectSpace } from "@/api/spaces";

export type AssetType = "memory" | "mcp" | "agents" | "skills" | "harness";

interface LeftSidebarProps {
  spaces: Space[];
  selectedSpaceId: string | null;
  onSelectSpace: (spaceId: string) => void;
  activeAsset: AssetType;
  onSelectAsset: (asset: AssetType) => void;
  onRefreshSpaces: (nextSelectedId?: string) => Promise<void>;
  onError: (error: string | null) => void;
  className?: string;
}

function SpaceItem({
  space,
  isSelected,
  onSelect,
  variant,
}: {
  space: Space;
  isSelected: boolean;
  onSelect: () => void;
  variant: "emerald" | "blue";
}) {
  const selectedStyles =
    variant === "emerald"
      ? "border-emerald-100 bg-emerald-50 text-emerald-900"
      : "border-blue-100 bg-blue-50 text-blue-900";

  return (
    <button
      className={`flex w-full items-center justify-between rounded-md border px-3 py-2 text-left text-sm ${
        isSelected ? selectedStyles : "border-transparent text-slate-700 hover:bg-slate-200/70"
      }`}
      onClick={onSelect}
      type="button"
    >
      <span className="truncate">{space.name}</span>
      <span className="ml-2 shrink-0 text-xs text-slate-500">
        {space.memory_count ?? 0}
      </span>
    </button>
  );
}

const ASSETS: { key: AssetType; label: string; icon: string; v1Only?: boolean }[] = [
  { key: "harness", label: "Harness", icon: "\u{1F4CB}" },
  { key: "agents", label: "Agents", icon: "\u{1F916}", v1Only: true },
  { key: "skills", label: "Skills", icon: "⚡", v1Only: true },
  { key: "memory", label: "Memory", icon: "\u{1F4C4}" },
  { key: "mcp", label: "MCP", icon: "\u{1F50C}" },
];

function spaceLabel(space: Space | null) {
  if (!space) {
    return "选择空间";
  }
  return space.space_type === "personal" ? "Personal" : space.name;
}

export function LeftSidebar({
  spaces,
  selectedSpaceId,
  onSelectSpace,
  activeAsset,
  onSelectAsset,
  onRefreshSpaces,
  onError,
  className = "",
}: LeftSidebarProps) {
  const [projectName, setProjectName] = useState("");
  const [projectDescription, setProjectDescription] = useState("");
  const [isCreatingProject, setIsCreatingProject] = useState(false);
  const [isCreatingPersonal, setIsCreatingPersonal] = useState(false);
  const [isProjectDialogOpen, setIsProjectDialogOpen] = useState(false);
  const [isSpaceSwitcherOpen, setIsSpaceSwitcherOpen] = useState(false);

  const personalSpace = useMemo(
    () => spaces.find((s) => s.space_type === "personal") ?? null,
    [spaces],
  );
  const projectSpaces = useMemo(
    () => spaces.filter((s) => s.space_type === "project"),
    [spaces],
  );
  const selectedSpace = useMemo(
    () => spaces.find((space) => space.id === selectedSpaceId) ?? null,
    [selectedSpaceId, spaces],
  );

  async function handleCreatePersonal() {
    setIsCreatingPersonal(true);
    onError(null);
    try {
      const created = await createSpace({
        name: "Personal",
        space_type: "personal",
        description: "只属于你的个人记忆空间",
      });
      await onRefreshSpaces(created.id);
    } catch (err) {
      onError(err instanceof Error ? err.message : "个人空间创建失败");
    } finally {
      setIsCreatingPersonal(false);
    }
  }

  async function handleCreateProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = projectName.trim();
    if (!trimmedName) {
      onError("项目空间名称不能为空");
      return;
    }
    setIsCreatingProject(true);
    onError(null);
    try {
      const created = await createProjectSpace({
        name: trimmedName,
        description: projectDescription.trim() || undefined,
      });
      await onRefreshSpaces(created.id);
      setProjectName("");
      setProjectDescription("");
      setIsProjectDialogOpen(false);
    } catch (err) {
      onError(err instanceof Error ? err.message : "项目空间创建失败");
    } finally {
      setIsCreatingProject(false);
    }
  }

  return (
    <aside className={`flex min-h-0 flex-col border-r border-slate-200 bg-slate-50 ${className}`}>
      {/* Spaces section */}
      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4">
        <div className="mb-3 text-xs font-medium uppercase tracking-wider text-slate-400">
          Spaces
        </div>

        <div className="relative">
          <button
            aria-expanded={isSpaceSwitcherOpen}
            aria-label="切换 Memory Space"
            className="flex w-full items-center justify-between rounded-md border border-slate-200 bg-white px-3 py-2 text-left text-sm text-slate-900 hover:bg-slate-50"
            onClick={() => setIsSpaceSwitcherOpen((current) => !current)}
            type="button"
          >
            <span className="min-w-0">
              <span className="block truncate font-medium">{spaceLabel(selectedSpace)}</span>
              <span className="block text-xs text-slate-400">
                {selectedSpace?.space_type === "project" ? "项目空间" : "个人空间"}
              </span>
            </span>
            <span className="text-xs text-slate-400">⌄</span>
          </button>

          <button
            aria-label="新增项目空间"
            className="absolute right-8 top-2 flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-sm text-slate-500 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
            onClick={() => setIsProjectDialogOpen(true)}
            type="button"
          >
            +
          </button>

          {isSpaceSwitcherOpen ? (
            <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-20 rounded-md border border-slate-200 bg-white p-2 shadow-sm">
              <div className="mb-2 px-2 text-xs text-slate-400">切换空间</div>
              <div className="space-y-1">
                {personalSpace ? (
                  <SpaceItem
                    isSelected={selectedSpaceId === personalSpace.id}
                    onSelect={() => {
                      onSelectSpace(personalSpace.id);
                      setIsSpaceSwitcherOpen(false);
                    }}
                    space={personalSpace}
                    variant="emerald"
                  />
                ) : (
                  <button
                    className="w-full rounded-md border border-dashed border-slate-200 px-3 py-2 text-left text-sm text-slate-500 disabled:text-slate-400"
                    disabled={isCreatingPersonal}
                    onClick={handleCreatePersonal}
                    type="button"
                  >
                    {isCreatingPersonal ? "创建中..." : "创建个人空间"}
                  </button>
                )}

                {projectSpaces.map((space) => (
                  <SpaceItem
                    isSelected={selectedSpaceId === space.id}
                    key={space.id}
                    onSelect={() => {
                      onSelectSpace(space.id);
                      setIsSpaceSwitcherOpen(false);
                    }}
                    space={space}
                    variant="blue"
                  />
                ))}
              </div>
              <button
                className="mt-2 flex w-full items-center justify-center rounded-md border border-slate-200 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50"
                onClick={() => {
                  setIsProjectDialogOpen(true);
                  setIsSpaceSwitcherOpen(false);
                }}
                type="button"
              >
                + 新建项目空间
              </button>
            </div>
          ) : null}
        </div>

        <div className="mt-3 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-500">
          {personalSpace ? "个人空间" : "暂无个人空间"} · {projectSpaces.length} 个项目空间
        </div>

        {/* Assets section */}
        <div className="mb-3 mt-6 text-xs font-medium uppercase tracking-wider text-slate-400">
          Assets
        </div>
        <nav className="space-y-1" aria-label="Asset panels">
          {ASSETS.map((asset) => (
            <button
              key={asset.key}
              className={`flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm ${
                activeAsset === asset.key
                  ? "bg-slate-200/70 text-slate-900"
                  : "text-slate-700 hover:bg-slate-200/50"
              }`}
              onClick={() => onSelectAsset(asset.key)}
              type="button"
            >
              <span className="text-base">{asset.icon}</span>
              <span className="flex-1">{asset.label}</span>
              {asset.v1Only ? (
                <span className="rounded-md bg-slate-200 px-1.5 py-0.5 text-[10px] text-slate-500">
                  v1 only
                </span>
              ) : null}
            </button>
          ))}
        </nav>
      </div>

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
                onChange={(e) => setProjectName(e.target.value)}
                placeholder="例如 Cortex"
                value={projectName}
              />
            </label>
            <label className="mt-3 grid gap-1 text-xs text-slate-500">
              边界说明
              <textarea
                className="min-h-20 resize-y rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500"
                onChange={(e) => setProjectDescription(e.target.value)}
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
    </aside>
  );
}
