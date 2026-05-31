export type AssetType = "memory" | "mcp" | "agents" | "skills" | "harness";

interface LeftSidebarProps {
  activeAsset: AssetType;
  onSelectAsset: (asset: AssetType) => void;
  className?: string;
}

const ASSETS: { key: AssetType; label: string; icon: string; v1Only?: boolean }[] = [
  { key: "harness", label: "Harness", icon: "\u{1F4CB}" },
  { key: "agents", label: "Agents", icon: "\u{1F916}", v1Only: true },
  { key: "skills", label: "Skills", icon: "⚡", v1Only: true },
  { key: "memory", label: "Memory", icon: "\u{1F4C4}" },
  { key: "mcp", label: "MCP", icon: "\u{1F50C}" },
];

export function LeftSidebar({
  activeAsset,
  onSelectAsset,
  className = "",
}: LeftSidebarProps) {
  return (
    <aside className={`flex min-h-0 flex-col border-r border-slate-200 bg-slate-50 ${className}`}>
      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4">
        <div className="mb-3 text-xs font-medium uppercase tracking-wider text-slate-400">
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
    </aside>
  );
}
