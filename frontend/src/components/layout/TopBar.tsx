import type { Space } from "@/api/spaces";
import { Badge } from "@/components/shared";

interface TopBarProps {
  spaces: Space[];
  selectedSpaceId: string | null;
  onCreateProject: () => void;
  onSelectSpace: (spaceId: string) => void;
  className?: string;
}

function formatSpaceLabel(space: Space | null) {
  if (!space) {
    return "未选择空间";
  }
  return space.space_type === "personal" ? "personal" : `project:${space.name}`;
}

export function TopBar({
  spaces,
  selectedSpaceId,
  onCreateProject,
  onSelectSpace,
  className = "",
}: TopBarProps) {
  const selectedSpace = spaces.find((space) => space.id === selectedSpaceId) ?? null;
  const projectSpaces = spaces.filter((space) => space.space_type === "project");

  return (
    <header className={`flex h-11 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 ${className}`}>
      <div className="flex min-w-0 items-center gap-3">
        <h1 className="truncate text-sm font-semibold text-slate-900">Cortex</h1>
        <div className="group relative">
          <button
            aria-label="切换 Memory Space"
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium ${
              selectedSpace?.space_type === "personal"
                ? "border-emerald-100 bg-emerald-50 text-emerald-700"
                : selectedSpace?.space_type === "project"
                  ? "border-blue-100 bg-blue-50 text-blue-700"
                  : "border-slate-200 bg-slate-100 text-slate-600"
            }`}
            type="button"
          >
            {formatSpaceLabel(selectedSpace)}
            <span className="text-[10px] opacity-70">⌄</span>
          </button>

          <div className="invisible absolute left-0 top-[calc(100%+8px)] z-50 w-64 rounded-md border border-slate-200 bg-white p-2 opacity-0 shadow-sm transition group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
            <div className="mb-2 px-2 text-xs text-slate-400">切换 Memory Space</div>
            <div className="space-y-1">
              {spaces.map((space) => (
                <button
                  className={`flex w-full items-center justify-between rounded-md px-2 py-2 text-left text-sm ${
                    selectedSpaceId === space.id
                      ? "bg-slate-100 text-slate-950"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-950"
                  }`}
                  key={space.id}
                  onClick={() => onSelectSpace(space.id)}
                  type="button"
                >
                  <span className="truncate">{space.name}</span>
                  <span className="ml-2 shrink-0 text-xs text-slate-400">
                    {space.space_type === "personal" ? "personal" : "project"}
                  </span>
                </button>
              ))}
            </div>
            <button
              className="mt-2 flex w-full items-center justify-center rounded-md border border-slate-200 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50"
              onClick={onCreateProject}
              type="button"
            >
              + 新建项目空间
            </button>
            <div className="mt-2 px-2 text-xs text-slate-400">
              {projectSpaces.length} 个项目空间
            </div>
          </div>
        </div>
      </div>
      <div className="flex items-center gap-2 text-xs text-slate-500">
        <Badge variant="default">Local SQLite</Badge>
        <Badge variant="emerald">MCP Ready</Badge>
      </div>
    </header>
  );
}
