import { Badge } from "@/components/shared";

interface TopBarProps {
  activeSpaceName: string | null;
  activeSpaceType: "personal" | "project" | null;
  className?: string;
}

export function TopBar({ activeSpaceName, activeSpaceType, className = "" }: TopBarProps) {
  const spaceLabel = activeSpaceName
    ? activeSpaceType === "personal"
      ? "personal"
      : `project:${activeSpaceName}`
    : "未选择空间";

  return (
    <header className={`flex h-11 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 ${className}`}>
      <div className="flex min-w-0 items-center gap-3">
        <h1 className="truncate text-sm font-semibold text-slate-900">Cortex</h1>
        <Badge variant={activeSpaceType === "personal" ? "emerald" : activeSpaceType === "project" ? "blue" : "default"}>
          {spaceLabel}
        </Badge>
      </div>
      <div className="flex items-center gap-2 text-xs text-slate-500">
        <Badge variant="default">Local SQLite</Badge>
        <Badge variant="emerald">MCP Ready</Badge>
      </div>
    </header>
  );
}
