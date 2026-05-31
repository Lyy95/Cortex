import type { ReactNode } from "react";
import { useMemo, useState } from "react";

import { Badge } from "@/components/shared";

type AgentCategory = "推荐" | "系统" | "个人";
type CodeAgent = "Claude Code" | "Codex" | "Kimi Code";

interface CortexAgentAsset {
  id: string;
  name: string;
  role: string;
  avatar: string;
  category: AgentCategory;
  codeAgent: CodeAgent;
  status: "active" | "observed" | "not-bound";
  roleFile: string;
  invokedBy: string[];
  canExecute: string[];
  readableSpaces: string[];
  writableSpaces: string[];
  allowedTools: string[];
  lastRun: string;
  writePolicy: string;
  evidence: string[];
}

const AGENT_ASSETS: CortexAgentAsset[] = [
  {
    id: "frontend-generator",
    name: "Frontend Generator",
    role: "实现 React/TypeScript 前端界面",
    avatar: "FE",
    category: "推荐",
    codeAgent: "Claude Code",
    status: "active",
    roleFile: "engineering/engineering-frontend-developer.md",
    invokedBy: ["python -m agents --agent frontend-generator feat-009"],
    canExecute: ["frontend/src/"],
    readableSpaces: ["personal", "project:cortex"],
    writableSpaces: ["frontend/src/"],
    allowedTools: ["cortex.search", "cortex.get_recent"],
    lastRun: "2026-05-31 10:52",
    writePolicy: "长期记忆写入需用户确认",
    evidence: ["typecheck", "lint", "vitest"],
  },
  {
    id: "planner",
    name: "Planner",
    role: "把 feature 拆成 milestone 和验收标准",
    avatar: "PL",
    category: "系统",
    codeAgent: "Claude Code",
    status: "active",
    roleFile: "project-management/project-manager-senior.md",
    invokedBy: ["python -m agents --agent planner feat-009", "python -m agents feat-009"],
    canExecute: ["artifacts/plan.md"],
    readableSpaces: ["personal", "project:cortex"],
    writableSpaces: ["artifacts only"],
    allowedTools: ["cortex.list_spaces", "cortex.get_recent"],
    lastRun: "2026-05-31 10:20",
    writePolicy: "长期记忆写入需用户确认",
    evidence: ["milestone plan", "acceptance criteria"],
  },
  {
    id: "ui-designer",
    name: "UI Designer",
    role: "生成产品级 UI brief 和视觉规范落地建议",
    avatar: "UI",
    category: "系统",
    codeAgent: "Claude Code",
    status: "active",
    roleFile: "design/design-ui-designer.md",
    invokedBy: ["python -m agents --agent ui-designer feat-009"],
    canExecute: ["artifacts/ui-design-brief.md"],
    readableSpaces: ["personal", "project:cortex"],
    writableSpaces: ["artifacts only"],
    allowedTools: ["cortex.search", "cortex.get_recent"],
    lastRun: "2026-05-31 10:31",
    writePolicy: "长期记忆写入需用户确认",
    evidence: ["UI brief", "design QA checklist"],
  },
  {
    id: "backend-generator",
    name: "Backend Generator",
    role: "实现后端 API、模型和 service 层",
    avatar: "BE",
    category: "系统",
    codeAgent: "Claude Code",
    status: "active",
    roleFile: "engineering/engineering-backend-architect.md",
    invokedBy: ["python -m agents --agent backend-generator feat-010"],
    canExecute: ["backend/src/", "backend/tests/"],
    readableSpaces: ["personal", "project:cortex"],
    writableSpaces: ["backend/src/", "backend/tests/"],
    allowedTools: ["cortex.list_spaces", "cortex.add_memory"],
    lastRun: "未在当前 feature 运行",
    writePolicy: "长期记忆写入需用户确认",
    evidence: ["pytest", "mypy", "ruff"],
  },
  {
    id: "evaluator",
    name: "Evaluator",
    role: "独立代码评审和证据驱动验收",
    avatar: "EV",
    category: "系统",
    codeAgent: "Claude Code",
    status: "active",
    roleFile: "engineering/engineering-code-reviewer.md + testing/testing-evidence-collector.md",
    invokedBy: ["python -m agents --agent evaluator feat-009"],
    canExecute: ["artifacts/feedback.md", "artifacts/status.md"],
    readableSpaces: ["personal", "project:cortex"],
    writableSpaces: ["artifacts only"],
    allowedTools: ["cortex.search", "cortex.get_recent"],
    lastRun: "等待独立验收",
    writePolicy: "长期记忆写入需用户确认",
    evidence: ["PASS / FAIL / HUMAN_NEEDED"],
  },
  {
    id: "qa",
    name: "QA Agent",
    role: "端到端集成验证和现实检查",
    avatar: "QA",
    category: "系统",
    codeAgent: "Claude Code",
    status: "active",
    roleFile: "testing/testing-reality-checker.md",
    invokedBy: ["python -m agents --agent qa feat-009"],
    canExecute: ["tests/e2e/", "artifacts/qa-report.md"],
    readableSpaces: ["personal", "project:cortex"],
    writableSpaces: ["tests/e2e/", "artifacts/qa-report.md"],
    allowedTools: ["cortex.list_spaces", "cortex.search"],
    lastRun: "等待 QA",
    writePolicy: "长期记忆写入需用户确认",
    evidence: ["QA VERDICT"],
  },
  {
    id: "codex-session",
    name: "Codex Session",
    role: "当前协作会话，负责整合、修补和提交",
    avatar: "CX",
    category: "个人",
    codeAgent: "Codex",
    status: "observed",
    roleFile: "AGENTS.md + docs/specs/",
    invokedBy: ["当前用户对话", "浏览器评论"],
    canExecute: ["workspace edits", "git commits", "verification commands"],
    readableSpaces: ["personal", "project:cortex"],
    writableSpaces: ["当前工作区"],
    allowedTools: ["cortex.search", "cortex.add_memory", "cortex.get_recent"],
    lastRun: "当前会话",
    writePolicy: "长期记忆写入需用户确认",
    evidence: ["commit history", "progress.md"],
  },
];

const CATEGORY_ORDER: AgentCategory[] = ["推荐", "系统", "个人"];

const avatarStyles: Record<CodeAgent, string> = {
  "Claude Code": "border-emerald-100 bg-emerald-50 text-emerald-700",
  Codex: "border-cyan-100 bg-cyan-50 text-cyan-700",
  "Kimi Code": "border-slate-200 bg-slate-50 text-slate-500",
};

function statusLabel(status: CortexAgentAsset["status"]) {
  if (status === "active") {
    return "已启用";
  }
  if (status === "observed") {
    return "当前";
  }
  return "未绑定";
}

function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-2 border-t border-slate-100 px-4 py-3 sm:grid-cols-[140px_1fr]">
      <div className="text-sm text-slate-500">{label}</div>
      <div className="min-w-0 text-sm text-slate-900">{children}</div>
    </div>
  );
}

function TagList({ items, variant = "default" }: { items: string[]; variant?: "default" | "blue" | "cyan" | "amber" }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((item) => (
        <Badge key={item} variant={variant}>
          {item}
        </Badge>
      ))}
    </div>
  );
}

function AgentListItem({
  agent,
  onSelect,
}: {
  agent: CortexAgentAsset;
  onSelect: (agent: CortexAgentAsset) => void;
}) {
  return (
    <button
      aria-label={`查看 ${agent.name} 详情`}
      className="group flex w-full items-center gap-4 rounded-md px-3 py-3 text-left transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-cyan-200"
      onClick={() => onSelect(agent)}
      type="button"
    >
      <div
        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border font-mono text-sm font-semibold ${avatarStyles[agent.codeAgent]}`}
      >
        {agent.avatar}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <div className="truncate text-sm font-semibold text-slate-950">{agent.name}</div>
          <Badge variant={agent.codeAgent === "Codex" ? "cyan" : "emerald"}>{agent.codeAgent}</Badge>
        </div>
        <div className="mt-1 truncate text-sm text-slate-500">{agent.role}</div>
      </div>
      <div className="shrink-0 text-sm text-slate-300 group-hover:text-slate-500">{statusLabel(agent.status)}</div>
    </button>
  );
}

function AgentDetail({ agent, onBack }: { agent: CortexAgentAsset; onBack: () => void }) {
  return (
    <div className="mx-auto max-w-4xl py-7">
      <button
        className="mb-6 text-sm text-slate-500 hover:text-slate-900"
        onClick={onBack}
        type="button"
      >
        返回 Agent 资产
      </button>

      <div className="flex items-start gap-5">
        <div
          className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border font-mono text-lg font-semibold ${avatarStyles[agent.codeAgent]}`}
        >
          {agent.avatar}
        </div>
        <div className="min-w-0">
          <h2 className="text-3xl font-semibold tracking-normal text-slate-950">{agent.name}</h2>
          <p className="mt-2 text-lg text-slate-500">{agent.role}</p>
        </div>
      </div>

      <div className="mt-8 rounded-md border border-slate-200 bg-slate-50 p-6">
        <div className="max-w-2xl">
          <div className="text-sm font-medium text-slate-500">如何被调用</div>
          <div className="mt-3 space-y-2">
            {agent.invokedBy.map((source) => (
              <div className="rounded-md bg-white px-3 py-2 font-mono text-sm text-slate-700" key={source}>
                {source}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-10">
        <h3 className="text-base font-semibold text-slate-950">包含内容</h3>
        <div className="mt-3 rounded-md border border-slate-200 bg-white">
          <DetailRow label="绑定工具">
            <Badge variant={agent.codeAgent === "Codex" ? "cyan" : "emerald"}>{agent.codeAgent}</Badge>
          </DetailRow>
          <DetailRow label="角色文件">
            <span className="break-all font-mono text-sm text-slate-700">{agent.roleFile}</span>
          </DetailRow>
          <DetailRow label="输出证据">
            <TagList items={agent.evidence} />
          </DetailRow>
        </div>
      </div>

      <div className="mt-10">
        <h3 className="text-base font-semibold text-slate-950">信息</h3>
        <div className="mt-3 rounded-md border border-slate-200 bg-white">
          <DetailRow label="类别">{agent.category}</DetailRow>
          <DetailRow label="最近运行">{agent.lastRun}</DetailRow>
          <DetailRow label="可以执行到哪里">
            <TagList items={agent.canExecute} variant="blue" />
          </DetailRow>
          <DetailRow label="可读空间">
            <TagList items={agent.readableSpaces} variant="cyan" />
          </DetailRow>
          <DetailRow label="可写边界">
            <TagList items={agent.writableSpaces} variant="amber" />
          </DetailRow>
          <DetailRow label="允许 MCP 工具">
            <TagList items={agent.allowedTools} />
          </DetailRow>
          <DetailRow label="记忆写入">{agent.writePolicy}</DetailRow>
        </div>
      </div>
    </div>
  );
}

export function AgentsPanel() {
  const [query, setQuery] = useState("");
  const [codeAgentFilter, setCodeAgentFilter] = useState<"全部" | CodeAgent>("全部");
  const [selectedAgent, setSelectedAgent] = useState<CortexAgentAsset | null>(null);

  const visibleAgents = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return AGENT_ASSETS.filter((agent) => {
      const matchesQuery =
        normalizedQuery.length === 0 ||
        agent.name.toLowerCase().includes(normalizedQuery) ||
        agent.role.toLowerCase().includes(normalizedQuery);
      const matchesCodeAgent = codeAgentFilter === "全部" || agent.codeAgent === codeAgentFilter;

      return matchesQuery && matchesCodeAgent;
    });
  }, [codeAgentFilter, query]);

  if (selectedAgent) {
    return (
      <section className="flex min-h-0 flex-col bg-white">
        <div className="min-h-0 flex-1 overflow-y-auto px-6">
          <AgentDetail agent={selectedAgent} onBack={() => setSelectedAgent(null)} />
        </div>
      </section>
    );
  }

  return (
    <section className="flex min-h-0 flex-col bg-white">
      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-8">
        <div className="mx-auto max-w-5xl">
          <div className="text-center">
            <h2 className="text-3xl font-semibold tracking-normal text-slate-950">
              让 Cortex 按你的方式调用 Agent
            </h2>
            <p className="mt-3 text-sm text-slate-500">
              Agent 是你的个人 AI 工作资产。先看用途和绑定工具，点开后再看权限、调用来源和执行范围。
            </p>
          </div>

          <div className="mt-8 flex gap-3">
            <label className="min-w-0 flex-1">
              <span className="sr-only">搜索 Agent</span>
              <input
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition placeholder:text-slate-400 focus:border-cyan-300 focus:ring-2 focus:ring-cyan-100"
                onChange={(event) => setQuery(event.target.value)}
                placeholder="搜索 Agent"
                value={query}
              />
            </label>
            <label>
              <span className="sr-only">筛选 code agent</span>
              <select
                className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-800 outline-none focus:border-cyan-300 focus:ring-2 focus:ring-cyan-100"
                onChange={(event) => setCodeAgentFilter(event.target.value as "全部" | CodeAgent)}
                value={codeAgentFilter}
              >
                <option>全部</option>
                <option>Claude Code</option>
                <option>Codex</option>
                <option>Kimi Code</option>
              </select>
            </label>
          </div>

          <div className="mt-8 space-y-10">
            {CATEGORY_ORDER.map((category) => {
              const agents = visibleAgents.filter((agent) => agent.category === category);

              if (agents.length === 0) {
                return null;
              }

              return (
                <section key={category}>
                  <h3 className="border-b border-slate-100 pb-4 text-base font-semibold text-slate-950">
                    {category}
                  </h3>
                  <div className="mt-5 grid gap-x-12 gap-y-4 lg:grid-cols-2">
                    {agents.map((agent) => (
                      <AgentListItem agent={agent} key={agent.id} onSelect={setSelectedAgent} />
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
