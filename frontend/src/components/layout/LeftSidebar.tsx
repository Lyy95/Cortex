import type { FormEvent } from "react";
import { useState, useMemo } from "react";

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
  { key: "memory", label: "Memory", icon: "\u{1F4C4}" },
  { key: "mcp", label: "MCP", icon: "\u{1F50C}" },
  { key: "agents", label: "Agents", icon: "\u{1F916}", v1Only: true },
  { key: "skills", label: "Skills", icon: "⚡", v1Only: true },
  { key: "harness", label: "Harness", icon: "\u{1F4CB}" },
];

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

  const personalSpace = useMemo(
    () => spaces.find((s) => s.space_type === "personal") ?? null,
    [spaces],
  );
  const projectSpaces = useMemo(
    () => spaces.filter((s) => s.space_type === "project"),
    [spaces],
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

        {/* Personal Space */}
        <div className="mb-4">
          {personalSpace ? (
            <SpaceItem
              isSelected={selectedSpaceId === personalSpace.id}
              onSelect={() => onSelectSpace(personalSpace.id)}
              space={personalSpace}
              variant="emerald"
            />
          ) : (
            <div className="space-y-2">
              <div className="px-1 text-xs text-slate-400">暂无个人空间</div>
              <button
                className="rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-700 disabled:text-slate-400"
                disabled={isCreatingPersonal}
                onClick={handleCreatePersonal}
                type="button"
              >
                {isCreatingPersonal ? "创建中..." : "创建个人空间"}
              </button>
            </div>
          )}
        </div>

        {/* Project Spaces */}
        <div className="mb-2 text-xs text-slate-400">项目空间</div>
        {projectSpaces.length === 0 ? (
          <div className="mb-4 rounded-md border border-dashed border-slate-300 px-3 py-4 text-center text-xs text-slate-500">
            暂无项目空间
          </div>
        ) : (
          <ul className="mb-4 space-y-1">
            {projectSpaces.map((space) => (
              <li key={space.id}>
                <SpaceItem
                  isSelected={selectedSpaceId === space.id}
                  onSelect={() => onSelectSpace(space.id)}
                  space={space}
                  variant="blue"
                />
              </li>
            ))}
          </ul>
        )}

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

      {/* Create project form */}
      <form className="border-t border-slate-200 p-3" onSubmit={handleCreateProject}>
        <label className="grid gap-1 text-xs text-slate-500">
          项目名称
          <input
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500"
            maxLength={255}
            onChange={(e) => setProjectName(e.target.value)}
            placeholder="例如 Cortex"
            value={projectName}
          />
        </label>
        <label className="mt-2 grid gap-1 text-xs text-slate-500">
          边界说明
          <textarea
            className="min-h-14 resize-y rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500"
            onChange={(e) => setProjectDescription(e.target.value)}
            placeholder="这个空间保存什么，不保存什么"
            value={projectDescription}
          />
        </label>
        <button
          className="mt-2 w-full rounded-md bg-slate-900 px-3 py-2 text-sm font-medium text-white disabled:bg-slate-300"
          disabled={isCreatingProject}
          type="submit"
        >
          {isCreatingProject ? "创建中" : "创建项目空间"}
        </button>
      </form>
    </aside>
  );
}
