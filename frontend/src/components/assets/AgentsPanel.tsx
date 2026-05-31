import type { ReactNode } from "react";
import { useMemo, useState } from "react";

import { Badge } from "@/components/shared";

type AgentCategory = "推荐" | "系统" | "个人";
type CodeAgent = "Claude Code" | "Codex" | "Kimi Code";
type ScenarioId = "development" | "marketing" | "research" | "custom";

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
  scenarios: ScenarioId[];
}

interface Scenario {
  id: ScenarioId;
  name: string;
  description: string;
  agentIds: string[];
}

const SCENARIOS: Scenario[] = [
  {
    id: "development",
    name: "开发场景",
    description: "规划、实现、评审和验证串成一条可追踪的开发流水线。",
    agentIds: ["planner", "frontend-generator", "backend-generator", "evaluator", "qa"],
  },
  {
    id: "marketing",
    name: "市场营销场景",
    description: "把产品定位、内容生产、投放复盘沉淀成可复用的增长资产。",
    agentIds: ["ui-designer", "evaluator", "codex-session"],
  },
  {
    id: "research",
    name: "研究场景",
    description: "围绕问题拆解、证据收集、交叉验证和长期记忆写入组织 agent。",
    agentIds: ["planner", "evaluator", "qa", "codex-session"],
  },
  {
    id: "custom",
    name: "自定义组合",
    description: "选择你常用的一组 agent，形成自己的个人工作流。",
    agentIds: ["frontend-generator", "ui-designer", "codex-session"],
  },
];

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
    scenarios: ["development", "custom"],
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
    scenarios: ["development", "research"],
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
    scenarios: ["development", "marketing", "custom"],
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
    scenarios: ["development"],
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
    scenarios: ["development", "marketing", "research"],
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
    scenarios: ["development", "research"],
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
    scenarios: ["marketing", "research", "custom"],
  },
];

const CATEGORY_ORDER: AgentCategory[] = ["推荐", "系统", "个人"];

const iconStyles: Record<string, string> = {
  "frontend-generator": "from-sky-400 via-cyan-300 to-emerald-300 text-slate-950",
  planner: "from-violet-500 via-fuchsia-400 to-rose-300 text-white",
  "ui-designer": "from-amber-300 via-orange-400 to-pink-400 text-white",
  "backend-generator": "from-indigo-500 via-blue-500 to-cyan-400 text-white",
  evaluator: "from-rose-400 via-red-400 to-amber-300 text-white",
  qa: "from-emerald-400 via-lime-300 to-yellow-300 text-slate-950",
  "codex-session": "from-slate-800 via-cyan-700 to-teal-400 text-white",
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

function AgentIcon({ agent, size = "md" }: { agent: CortexAgentAsset; size?: "md" | "lg" }) {
  const sizeClass = size === "lg" ? "h-20 w-20 rounded-3xl text-xl" : "h-12 w-12 rounded-2xl text-sm";

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center overflow-hidden bg-gradient-to-br font-mono font-bold shadow-sm ${sizeClass} ${iconStyles[agent.id]}`}
    >
      <div className="absolute -right-3 -top-3 h-8 w-8 rounded-full bg-white/35" />
      <div className="absolute -bottom-4 left-2 h-10 w-10 rounded-full bg-white/20" />
      <span className="relative">{agent.avatar}</span>
    </div>
  );
}

function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-2 border-t border-slate-100 px-4 py-3 sm:grid-cols-[150px_1fr]">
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

function ScenarioCard({
  isSelected,
  scenario,
  onSelect,
}: {
  isSelected: boolean;
  scenario: Scenario;
  onSelect: (scenario: ScenarioId) => void;
}) {
  return (
    <button
      className={`rounded-md border p-4 text-left transition ${
        isSelected
          ? "border-cyan-200 bg-cyan-50 shadow-sm"
          : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
      }`}
      onClick={() => onSelect(scenario.id)}
      type="button"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="text-sm font-semibold text-slate-950">{scenario.name}</div>
        <Badge variant={isSelected ? "cyan" : "default"}>{scenario.agentIds.length} agents</Badge>
      </div>
      <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-500">{scenario.description}</p>
    </button>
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
      <AgentIcon agent={agent} />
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

function AgentDetail({
  agent,
  scenarios,
  onBack,
}: {
  agent: CortexAgentAsset;
  scenarios: Scenario[];
  onBack: () => void;
}) {
  const agentScenarios = scenarios.filter((scenario) => agent.scenarios.includes(scenario.id));

  return (
    <div className="mx-auto max-w-4xl py-7">
      <button
        aria-label="返回 Agent 资产"
        className="mb-6 text-sm text-slate-500 hover:text-slate-900"
        onClick={onBack}
        type="button"
      >
        返回 Agent 资产
      </button>

      <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
        <AgentIcon agent={agent} size="lg" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={agent.codeAgent === "Codex" ? "cyan" : "emerald"}>{agent.codeAgent}</Badge>
            <Badge variant="default">{statusLabel(agent.status)}</Badge>
          </div>
          <h2 className="mt-3 text-3xl font-semibold tracking-normal text-slate-950">{agent.name}</h2>
          <p className="mt-2 text-lg leading-8 text-slate-500">{agent.role}</p>
        </div>
      </div>

      <div className="mt-8 rounded-md border border-slate-200 bg-slate-50 p-5">
        <div className="text-sm font-semibold text-slate-950">适合放进哪些场景</div>
        <div className="mt-3 grid gap-3 md:grid-cols-3">
          {agentScenarios.map((scenario) => (
            <div className="rounded-md bg-white p-3" key={scenario.id}>
              <div className="text-sm font-medium text-slate-900">{scenario.name}</div>
              <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500">{scenario.description}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-10">
        <h3 className="text-base font-semibold text-slate-950">角色与来源</h3>
        <div className="mt-3 rounded-md border border-slate-200 bg-white">
          <DetailRow label="绑定工具">
            <Badge variant={agent.codeAgent === "Codex" ? "cyan" : "emerald"}>{agent.codeAgent}</Badge>
          </DetailRow>
          <DetailRow label="角色文件">
            <span className="break-all font-mono text-sm text-slate-700">{agent.roleFile}</span>
          </DetailRow>
          <DetailRow label="被哪里调用">
            <div className="space-y-2">
              {agent.invokedBy.map((source) => (
                <div className="rounded-md bg-slate-50 px-3 py-2 font-mono text-sm text-slate-700" key={source}>
                  {source}
                </div>
              ))}
            </div>
          </DetailRow>
        </div>
      </div>

      <div className="mt-10">
        <h3 className="text-base font-semibold text-slate-950">能力与边界</h3>
        <div className="mt-3 rounded-md border border-slate-200 bg-white">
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

      <div className="mt-10">
        <h3 className="text-base font-semibold text-slate-950">运行信息</h3>
        <div className="mt-3 rounded-md border border-slate-200 bg-white">
          <DetailRow label="类别">{agent.category}</DetailRow>
          <DetailRow label="最近运行">{agent.lastRun}</DetailRow>
          <DetailRow label="输出证据">
            <TagList items={agent.evidence} />
          </DetailRow>
        </div>
      </div>
    </div>
  );
}

export function AgentsPanel() {
  const [query, setQuery] = useState("");
  const [codeAgentFilter, setCodeAgentFilter] = useState<"全部" | CodeAgent>("全部");
  const [selectedScenario, setSelectedScenario] = useState<"全部" | ScenarioId>("development");
  const [selectedAgent, setSelectedAgent] = useState<CortexAgentAsset | null>(null);
  const [customAgentIds, setCustomAgentIds] = useState<string[]>(SCENARIOS.find((scenario) => scenario.id === "custom")?.agentIds ?? []);

  const visibleAgents = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return AGENT_ASSETS.filter((agent) => {
      const matchesScenario =
        selectedScenario === "全部" ||
        (selectedScenario === "custom"
          ? customAgentIds.includes(agent.id)
          : agent.scenarios.includes(selectedScenario));
      const matchesQuery =
        normalizedQuery.length === 0 ||
        agent.name.toLowerCase().includes(normalizedQuery) ||
        agent.role.toLowerCase().includes(normalizedQuery);
      const matchesCodeAgent = codeAgentFilter === "全部" || agent.codeAgent === codeAgentFilter;

      return matchesScenario && matchesQuery && matchesCodeAgent;
    });
  }, [codeAgentFilter, customAgentIds, query, selectedScenario]);

  function toggleCustomAgent(agentId: string) {
    setCustomAgentIds((current) =>
      current.includes(agentId) ? current.filter((id) => id !== agentId) : [...current, agentId],
    );
    setSelectedScenario("custom");
  }

  if (selectedAgent) {
    return (
      <section className="flex min-h-0 flex-col bg-white">
        <div className="min-h-0 flex-1 overflow-y-auto px-6">
          <AgentDetail agent={selectedAgent} onBack={() => setSelectedAgent(null)} scenarios={SCENARIOS} />
        </div>
      </section>
    );
  }

  return (
    <section className="flex min-h-0 flex-col bg-white">
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-7 lg:px-6">
        <div className="mx-auto max-w-6xl">
          <div>
            <h2 className="text-3xl font-semibold tracking-normal text-slate-950">
              Agent 资产与边界
            </h2>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-500">
              登记你的个人 AI 工作角色，查看它们能读取哪些 space、能写入哪里、通过哪些 MCP 工具留下证据。你可以按开发、市场营销、研究或自定义场景组合 agent。
            </p>
          </div>

          <div className="mt-7 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {SCENARIOS.map((scenario) => (
              <ScenarioCard
                isSelected={selectedScenario === scenario.id}
                key={scenario.id}
                onSelect={setSelectedScenario}
                scenario={scenario}
              />
            ))}
          </div>

          <div className="mt-6 rounded-md border border-slate-200 bg-white p-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
              <label className="min-w-0 flex-1">
                <span className="sr-only">搜索 Agent</span>
                <input
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition placeholder:text-slate-400 focus:border-cyan-300 focus:ring-2 focus:ring-cyan-100"
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="搜索 Agent"
                  value={query}
                />
              </label>
              <div className="flex gap-2">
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
                <button
                  className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-800 hover:bg-slate-100"
                  onClick={() => setSelectedScenario("全部")}
                  type="button"
                >
                  全部场景
                </button>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {AGENT_ASSETS.map((agent) => (
                <label
                  className="flex items-center gap-2 rounded-full border border-slate-200 px-3 py-1.5 text-xs text-slate-600"
                  key={agent.id}
                >
                  <input
                    checked={customAgentIds.includes(agent.id)}
                    className="h-3.5 w-3.5 accent-cyan-600"
                    onChange={() => toggleCustomAgent(agent.id)}
                    type="checkbox"
                  />
                  {agent.name}
                </label>
              ))}
            </div>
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
                  <div className="mt-5 grid gap-x-10 gap-y-4 xl:grid-cols-2">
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
