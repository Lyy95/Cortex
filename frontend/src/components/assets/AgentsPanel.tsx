import type { ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";

import {
  AgentAsset,
  AgentMemoryCandidate,
  AgentScenario,
  AgentWorkflow,
  AgentWorkflowNodeInput,
  AgentWorkflowPlan,
  createAgentScenario,
  createAgentWorkflow,
  getAgent,
  listAgentMemoryCandidates,
  listAgentScenarios,
  listAgentWorkflows,
  listAgents,
  planAgentWorkflow,
  syncLocalAgents,
  updateAgentWorkflow,
} from "@/api/agents";
import { Badge, ErrorAlert } from "@/components/shared";

const CATEGORY_ORDER = ["推荐", "系统", "个人"];

const ICON_SYMBOLS: Record<string, string> = {
  "backend-generator": "⌘",
  evaluator: "✓",
  "frontend-generator": "✦",
  "marketing-strategist": "◈",
  planner: "◇",
  "product-manager": "◆",
  qa: "◎",
  researcher: "✺",
  "ui-designer": "✹",
  writer: "✎",
};

const ICON_STYLES: Record<string, string> = {
  "frontend-generator": "from-sky-400 via-cyan-300 to-emerald-300 text-slate-950",
  planner: "from-violet-500 via-fuchsia-400 to-rose-300 text-white",
  "ui-designer": "from-amber-300 via-orange-400 to-pink-400 text-white",
  "backend-generator": "from-indigo-500 via-blue-500 to-cyan-400 text-white",
  evaluator: "from-rose-400 via-red-400 to-amber-300 text-white",
  qa: "from-emerald-400 via-lime-300 to-yellow-300 text-slate-950",
  "product-manager": "from-blue-500 via-cyan-400 to-teal-300 text-white",
  researcher: "from-purple-500 via-sky-400 to-emerald-300 text-white",
  writer: "from-cyan-500 via-blue-500 to-indigo-500 text-white",
  "marketing-strategist": "from-pink-500 via-red-400 to-yellow-300 text-white",
};

function statusLabel(status: string) {
  if (status === "active") return "已启用";
  if (status === "observed") return "当前";
  if (status === "not-bound") return "未绑定";
  return status;
}

function sourceLabel(sourceType: string) {
  if (sourceType === "local-agency-agents") return "agency-agents";
  if (sourceType === "manual") return "手动登记";
  return sourceType;
}

function filterOptionLabel(type: "tool" | "source" | "output", value: string) {
  if (value !== "全部") {
    return type === "source" ? sourceLabel(value) : value;
  }
  if (type === "tool") return "全部工具";
  if (type === "source") return "全部来源";
  return "全部输出";
}

function compactDate(value: string | null | undefined) {
  if (!value) return "未归档调用";
  return value.replace("T", " ").slice(0, 16);
}

function AgentIcon({ agent, size = "md" }: { agent: AgentAsset; size?: "md" | "lg" }) {
  const sizeClass = size === "lg" ? "h-20 w-20 rounded-3xl text-3xl" : "h-12 w-12 rounded-2xl text-xl";
  const palette = ICON_STYLES[agent.slug] ?? "from-slate-700 via-cyan-600 to-emerald-400 text-white";
  const symbol = ICON_SYMBOLS[agent.slug] ?? agent.avatar;

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center overflow-hidden bg-gradient-to-br font-mono font-bold shadow-sm ${sizeClass} ${palette}`}
    >
      <div className="absolute -right-3 -top-3 h-8 w-8 rounded-full bg-white/35" />
      <div className="absolute -bottom-4 left-2 h-10 w-10 rounded-full bg-white/20" />
      <span className="relative font-sans">{symbol}</span>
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

function TagList({ items, variant = "default" }: { items: string[]; variant?: "default" | "blue" | "cyan" | "amber" | "emerald" }) {
  if (items.length === 0) {
    return <span className="text-slate-400">未设置</span>;
  }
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

function scenarioAgentIds(scenario: AgentScenario | null) {
  return new Set(scenario?.steps.map((step) => step.agent_id) ?? []);
}

function moveItem<T>(items: T[], fromIndex: number, toIndex: number) {
  const next = [...items];
  const [item] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, item);
  return next;
}

function workflowNodeIds(workflow: AgentWorkflow | null) {
  return [...(workflow?.nodes ?? [])]
    .sort((a, b) => a.node_order - b.node_order)
    .map((node) => node.agent_id);
}

function ScenarioCard({
  isSelected,
  scenario,
  onSelect,
}: {
  isSelected: boolean;
  scenario: AgentScenario;
  onSelect: (scenarioId: string) => void;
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
        <Badge variant={isSelected ? "cyan" : "default"}>
          {scenario.steps.length} agents
        </Badge>
      </div>
      <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-500">
        {scenario.description}
      </p>
      <div className="mt-3 text-xs text-slate-400">{scenario.default_output_type}</div>
    </button>
  );
}

function AgentListItem({
  agent,
  onSelect,
}: {
  agent: AgentAsset;
  onSelect: (agent: AgentAsset) => void;
}) {
  const latestRun = agent.recent_runs[0];

  return (
    <button
      aria-label={`查看 ${agent.name} 详情`}
      className="group flex w-full items-center gap-4 rounded-md px-3 py-3 text-left transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-cyan-200"
      onClick={() => onSelect(agent)}
      type="button"
    >
      <AgentIcon agent={agent} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <div className="truncate text-sm font-semibold text-slate-950">{agent.name}</div>
          <Badge variant={agent.bound_code_agent === "Codex" ? "cyan" : "emerald"}>
            {agent.bound_code_agent}
          </Badge>
          <Badge variant="default">{sourceLabel(agent.source_type)}</Badge>
        </div>
        <div className="mt-1 truncate text-sm text-slate-500">{agent.value_prop}</div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {agent.output_types.slice(0, 3).map((item) => (
            <span
              className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-500"
              key={item}
            >
              {item}
            </span>
          ))}
        </div>
      </div>
      <div className="hidden shrink-0 text-right text-xs text-slate-400 sm:block">
        <div>{statusLabel(agent.status)}</div>
        <div className="mt-1">{compactDate(latestRun?.started_at)}</div>
      </div>
    </button>
  );
}

function AgentDetail({
  agent,
  candidatesByRun,
  detailError,
  isLoading,
  scenarios,
  onBack,
}: {
  agent: AgentAsset;
  candidatesByRun: Record<string, AgentMemoryCandidate[]>;
  detailError: string | null;
  isLoading: boolean;
  scenarios: AgentScenario[];
  onBack: () => void;
}) {
  const agentScenarioIds = new Set(
    scenarios
      .filter((scenario) => scenario.steps.some((step) => step.agent_id === agent.id))
      .map((scenario) => scenario.id),
  );
  const agentScenarios = scenarios.filter((scenario) => agentScenarioIds.has(scenario.id));
  const permission = agent.permission_policy;

  return (
    <div className="mx-auto max-w-5xl py-7">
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
            <Badge variant={agent.bound_code_agent === "Codex" ? "cyan" : "emerald"}>
              {agent.bound_code_agent}
            </Badge>
            <Badge variant="default">{statusLabel(agent.status)}</Badge>
            <Badge variant="default">{sourceLabel(agent.source_type)}</Badge>
          </div>
          <h2 className="mt-3 text-3xl font-semibold tracking-normal text-slate-950">
            {agent.name}
          </h2>
          <p className="mt-2 text-lg leading-8 text-slate-500">{agent.description}</p>
        </div>
      </div>

      {detailError ? <div className="mt-6"><ErrorAlert message={detailError} /></div> : null}
      {isLoading ? <div className="mt-6 text-sm text-slate-400">正在刷新 Agent 详情...</div> : null}

      <div className="mt-8 rounded-md border border-slate-200 bg-slate-50 p-5">
        <div className="text-sm font-semibold text-slate-950">适合放进哪些场景</div>
        <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {agentScenarios.length > 0 ? (
            agentScenarios.map((scenario) => (
              <div className="rounded-md bg-white p-3" key={scenario.id}>
                <div className="text-sm font-medium text-slate-900">{scenario.name}</div>
                <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500">
                  {scenario.description}
                </p>
              </div>
            ))
          ) : (
            <div className="rounded-md bg-white p-3 text-sm text-slate-500">
              暂未加入场景组合，可以在首页加入你的自定义组合。
            </div>
          )}
        </div>
      </div>

      <div className="mt-10">
        <h3 className="text-base font-semibold text-slate-950">角色文件</h3>
        <div className="mt-3 rounded-md border border-slate-200 bg-white">
          <DetailRow label="文件路径">
            <span className="break-all font-mono text-sm text-slate-700">
              {agent.role_file_path ?? "未绑定角色文件"}
            </span>
          </DetailRow>
          <DetailRow label="来源目录">
            <span className="break-all font-mono text-sm text-slate-700">
              {agent.source_path ?? "手动登记"}
            </span>
          </DetailRow>
          <DetailRow label="角色摘要">
            <p className="leading-6 text-slate-700">
              {agent.role_file_summary ?? "暂无角色文件摘要"}
            </p>
          </DetailRow>
          <DetailRow label="文件预览">
            {agent.role_file_excerpt ? (
              <pre className="max-h-72 overflow-auto whitespace-pre-wrap rounded-md bg-slate-950 p-4 font-mono text-xs leading-5 text-slate-100">
                {agent.role_file_excerpt}
              </pre>
            ) : (
              <span className="text-slate-400">未读取到本地角色文件内容</span>
            )}
          </DetailRow>
        </div>
      </div>

      <div className="mt-10">
        <h3 className="text-base font-semibold text-slate-950">输入、输出与边界</h3>
        <div className="mt-3 rounded-md border border-slate-200 bg-white">
          <DetailRow label="典型输入">
            <TagList items={agent.input_types} variant="blue" />
          </DetailRow>
          <DetailRow label="典型输出">
            <TagList items={agent.output_types} variant="emerald" />
          </DetailRow>
          <DetailRow label="可读空间">
            {permission?.readable_space_policy ?? "默认只读取当前 Memory Space"}
          </DetailRow>
          <DetailRow label="可写边界">
            {permission?.writable_space_policy ?? "写入长期记忆前必须确认"}
          </DetailRow>
          <DetailRow label="允许 MCP 工具">
            <TagList items={permission?.allowed_mcp_tools ?? []} />
          </DetailRow>
          <DetailRow label="记忆写入">
            {permission?.requires_memory_confirmation
              ? "长期记忆写入需用户确认"
              : "允许自动写入"}
          </DetailRow>
          <DetailRow label="跨空间读取">
            {permission?.cross_space_read_allowed ? "已开启" : "默认关闭"}
          </DetailRow>
        </div>
      </div>

      <div className="mt-10">
        <h3 className="text-base font-semibold text-slate-950">最近调用与候选记忆</h3>
        <div className="mt-3 overflow-hidden rounded-md border border-slate-200 bg-white">
          {agent.recent_runs.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-slate-400">
              还没有调用轨迹。外部 Agent 执行后会归档到这里。
            </div>
          ) : (
            agent.recent_runs.map((run) => {
              const candidates = candidatesByRun[run.id] ?? [];
              return (
                <div className="border-t border-slate-100 px-4 py-4 first:border-t-0" key={run.id}>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="text-sm font-medium text-slate-900">
                      {run.trigger_source}
                    </div>
                    <Badge variant={run.status === "completed" ? "emerald" : "amber"}>
                      {run.status}
                    </Badge>
                  </div>
                  <p className="mt-2 text-sm leading-6 text-slate-500">{run.output_summary}</p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <TagList items={run.artifact_refs} variant="blue" />
                    <TagList items={run.tool_call_refs} />
                  </div>
                  {candidates.length > 0 ? (
                    <div className="mt-3 rounded-md bg-cyan-50 px-3 py-2 text-xs text-cyan-800">
                      {candidates.length} 条候选记忆等待确认
                    </div>
                  ) : null}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

export function AgentsPanel() {
  const [agents, setAgents] = useState<AgentAsset[]>([]);
  const [scenarios, setScenarios] = useState<AgentScenario[]>([]);
  const [query, setQuery] = useState("");
  const [codeAgentFilter, setCodeAgentFilter] = useState("全部");
  const [sourceFilter, setSourceFilter] = useState("全部");
  const [outputFilter, setOutputFilter] = useState("全部");
  const [selectedScenarioId, setSelectedScenarioId] = useState("all");
  const [selectedAgent, setSelectedAgent] = useState<AgentAsset | null>(null);
  const [customAgentIds, setCustomAgentIds] = useState<string[]>([]);
  const [workflows, setWorkflows] = useState<AgentWorkflow[]>([]);
  const [selectedWorkflowId, setSelectedWorkflowId] = useState<string | null>(null);
  const [workflowAgentIds, setWorkflowAgentIds] = useState<string[]>([]);
  const [workflowPlan, setWorkflowPlan] = useState<AgentWorkflowPlan | null>(null);
  const [draggedWorkflowAgentId, setDraggedWorkflowAgentId] = useState<string | null>(null);
  const [candidatesByRun, setCandidatesByRun] = useState<Record<string, AgentMemoryCandidate[]>>({});
  const [error, setError] = useState<string | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isSavingScenario, setIsSavingScenario] = useState(false);
  const [isWorkflowLoading, setIsWorkflowLoading] = useState(false);
  const [isWorkflowSaving, setIsWorkflowSaving] = useState(false);
  const [isWorkflowPlanning, setIsWorkflowPlanning] = useState(false);
  const [isDetailLoading, setIsDetailLoading] = useState(false);
  const [isCustomComposerOpen, setIsCustomComposerOpen] = useState(false);
  const [isFilterOpen, setIsFilterOpen] = useState(false);

  const selectedScenario = useMemo(
    () => scenarios.find((scenario) => scenario.id === selectedScenarioId) ?? null,
    [scenarios, selectedScenarioId],
  );
  const agentById = useMemo(
    () => new Map(agents.map((agent) => [agent.id, agent])),
    [agents],
  );
  const selectedWorkflow = useMemo(
    () => workflows.find((workflow) => workflow.id === selectedWorkflowId) ?? workflows[0] ?? null,
    [selectedWorkflowId, workflows],
  );
  const workflowAgents = useMemo(
    () =>
      workflowAgentIds
        .map((agentId) => agentById.get(agentId))
        .filter((agent): agent is AgentAsset => Boolean(agent)),
    [agentById, workflowAgentIds],
  );

  const codeAgents = useMemo(
    () => ["全部", ...Array.from(new Set(agents.map((agent) => agent.bound_code_agent)))],
    [agents],
  );
  const sourceTypes = useMemo(
    () => ["全部", ...Array.from(new Set(agents.map((agent) => agent.source_type)))],
    [agents],
  );
  const outputTypes = useMemo(
    () => ["全部", ...Array.from(new Set(agents.flatMap((agent) => agent.output_types)))],
    [agents],
  );

  async function refreshCatalog() {
    const [agentResponse, scenarioResponse] = await Promise.all([
      listAgents(),
      listAgentScenarios(),
    ]);
    setAgents(agentResponse.items);
    setScenarios(scenarioResponse.items);
    if (selectedScenarioId === "all") {
      const development = scenarioResponse.items.find(
        (scenario) => scenario.scenario_type === "development",
      );
      setSelectedScenarioId(development?.id ?? "all");
    }
  }

  useEffect(() => {
    let ignore = false;

    async function loadCatalog() {
      setIsLoading(true);
      setError(null);
      try {
        const [agentResponse, scenarioResponse] = await Promise.all([
          listAgents(),
          listAgentScenarios(),
        ]);
        if (ignore) return;
        setAgents(agentResponse.items);
        setScenarios(scenarioResponse.items);
        setCustomAgentIds(agentResponse.items.slice(0, 3).map((agent) => agent.id));
        const development = scenarioResponse.items.find(
          (scenario) => scenario.scenario_type === "development",
        );
        setSelectedScenarioId(development?.id ?? "all");
      } catch (err) {
        if (!ignore) {
          setError(err instanceof Error ? err.message : "Agent 资产加载失败");
        }
      } finally {
        if (!ignore) {
          setIsLoading(false);
        }
      }
    }

    void loadCatalog();
    return () => {
      ignore = true;
    };
  }, []);

  const visibleAgents = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const selectedIds = scenarioAgentIds(selectedScenario);

    return agents.filter((agent) => {
      const matchesScenario =
        selectedScenarioId === "all" ||
        (selectedScenarioId === "custom-draft"
          ? customAgentIds.includes(agent.id)
          : selectedIds.has(agent.id) || agent.scenario_tags.includes(selectedScenario?.scenario_type ?? ""));
      const matchesQuery =
        normalizedQuery.length === 0 ||
        agent.name.toLowerCase().includes(normalizedQuery) ||
        agent.description.toLowerCase().includes(normalizedQuery) ||
        agent.value_prop.toLowerCase().includes(normalizedQuery);
      const matchesCodeAgent =
        codeAgentFilter === "全部" || agent.bound_code_agent === codeAgentFilter;
      const matchesSource = sourceFilter === "全部" || agent.source_type === sourceFilter;
      const matchesOutput =
        outputFilter === "全部" || agent.output_types.includes(outputFilter);

      return matchesScenario && matchesQuery && matchesCodeAgent && matchesSource && matchesOutput;
    });
  }, [
    agents,
    codeAgentFilter,
    customAgentIds,
    outputFilter,
    query,
    selectedScenario,
    selectedScenarioId,
    sourceFilter,
  ]);
  const workflowPaletteAgents = useMemo(
    () => visibleAgents.filter((agent) => !workflowAgentIds.includes(agent.id)),
    [visibleAgents, workflowAgentIds],
  );

  useEffect(() => {
    let ignore = false;

    async function loadWorkflows() {
      setWorkflowPlan(null);
      if (selectedScenarioId === "custom-draft") {
        setWorkflows([]);
        setSelectedWorkflowId(null);
        setWorkflowAgentIds(customAgentIds);
        return;
      }
      if (!selectedScenario || agents.length === 0) {
        setWorkflows([]);
        setSelectedWorkflowId(null);
        setWorkflowAgentIds([]);
        return;
      }

      setIsWorkflowLoading(true);
      try {
        const response = await listAgentWorkflows(selectedScenario.id);
        if (ignore) return;

        const firstWorkflow = response.items[0] ?? null;
        const fallbackAgentIds = [...selectedScenario.steps]
          .sort((a, b) => a.step_order - b.step_order)
          .map((step) => step.agent_id);
        const nextAgentIds = workflowNodeIds(firstWorkflow).filter((agentId) =>
          agentById.has(agentId),
        );

        setWorkflows(response.items);
        setSelectedWorkflowId(firstWorkflow?.id ?? null);
        setWorkflowAgentIds(nextAgentIds.length > 0 ? nextAgentIds : fallbackAgentIds);
      } catch (err) {
        if (!ignore) {
          setError(err instanceof Error ? err.message : "Agent 工作流加载失败");
        }
      } finally {
        if (!ignore) {
          setIsWorkflowLoading(false);
        }
      }
    }

    void loadWorkflows();
    return () => {
      ignore = true;
    };
  }, [agentById, agents.length, customAgentIds, selectedScenario, selectedScenarioId]);

  function toggleCustomAgent(agentId: string) {
    setCustomAgentIds((current) =>
      current.includes(agentId) ? current.filter((id) => id !== agentId) : [...current, agentId],
    );
    setSelectedScenarioId("custom-draft");
  }

  async function handleSyncLocalAgents() {
    setIsSyncing(true);
    setError(null);
    try {
      await syncLocalAgents();
      await refreshCatalog();
    } catch (err) {
      setError(err instanceof Error ? err.message : "本地 Agent 同步失败");
    } finally {
      setIsSyncing(false);
    }
  }

  async function handleSaveCustomScenario() {
    if (customAgentIds.length === 0) {
      setError("至少选择一个 Agent 才能保存组合");
      return;
    }
    setIsSavingScenario(true);
    setError(null);
    try {
      const scenario = await createAgentScenario({
        name: "我的 Agent 组合",
        description: "个人自定义场景组合，可继续按工作方式调整。",
        scenario_type: "custom",
        agent_ids: customAgentIds,
        default_input_sources: ["当前 Memory Space", "手动输入"],
        default_output_type: "个人工作流输出",
      });
      await refreshCatalog();
      setSelectedScenarioId(scenario.id);
      setIsCustomComposerOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "自定义组合保存失败");
    } finally {
      setIsSavingScenario(false);
    }
  }

  function buildWorkflowNodes(agentIds: string[]): AgentWorkflowNodeInput[] {
    return agentIds.map((agentId, index) => {
      const agent = agentById.get(agentId);
      const outputContract = agent?.output_types.slice(0, 2).join(" / ") || "工作产物";
      const permission = agent?.permission_policy;

      return {
        agent_id: agentId,
        node_order: index + 1,
        x: 80 + index * 220,
        y: 120,
        input_contract:
          index === 0
            ? "接收用户输入、当前 Memory Space 与场景默认资料"
            : "接收上一步交接物与必要证据",
        output_contract: outputContract,
        readable_space_policy:
          permission?.readable_space_policy ?? "默认只读取当前 Memory Space",
        writable_space_policy:
          permission?.writable_space_policy ?? "只生成候选记忆，确认后写入目标空间",
        memory_candidate_policy:
          "可复用结论进入候选记忆，用户确认后写入当前场景指定的 Memory Space",
        config: {
          value_prop: agent?.value_prop ?? "",
          bound_code_agent: agent?.bound_code_agent ?? "",
        },
      };
    });
  }

  function handleAddWorkflowAgent(agentId: string) {
    setWorkflowAgentIds((current) =>
      current.includes(agentId) ? current : [...current, agentId],
    );
    setWorkflowPlan(null);
  }

  function handleRemoveWorkflowAgent(agentId: string) {
    setWorkflowAgentIds((current) => current.filter((id) => id !== agentId));
    setWorkflowPlan(null);
  }

  function handleMoveWorkflowAgent(agentId: string, direction: -1 | 1) {
    setWorkflowAgentIds((current) => {
      const currentIndex = current.indexOf(agentId);
      const nextIndex = currentIndex + direction;
      if (currentIndex < 0 || nextIndex < 0 || nextIndex >= current.length) {
        return current;
      }
      return moveItem(current, currentIndex, nextIndex);
    });
    setWorkflowPlan(null);
  }

  function handleDropWorkflowAgent(targetAgentId: string) {
    if (!draggedWorkflowAgentId || draggedWorkflowAgentId === targetAgentId) return;
    setWorkflowAgentIds((current) => {
      const fromIndex = current.indexOf(draggedWorkflowAgentId);
      const toIndex = current.indexOf(targetAgentId);
      if (fromIndex < 0 || toIndex < 0) return current;
      return moveItem(current, fromIndex, toIndex);
    });
    setDraggedWorkflowAgentId(null);
    setWorkflowPlan(null);
  }

  async function saveWorkflowDraft(): Promise<AgentWorkflow | null> {
    if (selectedScenarioId === "custom-draft") {
      setError("请先保存自定义组合，再编排可持久化的工作流");
      return null;
    }
    if (!selectedScenario) {
      setError("请先选择一个场景");
      return null;
    }
    if (workflowAgentIds.length === 0) {
      setError("工作流至少需要一个 Agent");
      return null;
    }

    setIsWorkflowSaving(true);
    setError(null);
    try {
      const nodes = buildWorkflowNodes(workflowAgentIds);
      const commonInput = {
        name: selectedWorkflow?.name ?? `${selectedScenario.name}工作流`,
        description:
          selectedWorkflow?.description ??
          "按场景组织的个人 Agent 工作流程，可调整顺序、交接物和记忆写入策略。",
        layout_mode: "canvas" as const,
        status: "draft",
        memory_write_policy: selectedScenario.memory_write_policy,
        nodes,
      };
      const saved = selectedWorkflow
        ? await updateAgentWorkflow(selectedWorkflow.id, commonInput)
        : await createAgentWorkflow({
            scenario_id: selectedScenario.id,
            is_default: false,
            ...commonInput,
          });
      const response = await listAgentWorkflows(selectedScenario.id);
      setWorkflows(response.items);
      setSelectedWorkflowId(saved.id);
      setWorkflowAgentIds(workflowNodeIds(saved));
      return saved;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Agent 工作流保存失败");
      return null;
    } finally {
      setIsWorkflowSaving(false);
    }
  }

  async function handleSaveWorkflow() {
    await saveWorkflowDraft();
  }

  async function handlePlanWorkflow() {
    setIsWorkflowPlanning(true);
    setWorkflowPlan(null);
    try {
      const saved = await saveWorkflowDraft();
      if (!saved) return;
      const plan = await planAgentWorkflow(saved.id);
      setWorkflowPlan(plan);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Agent 工作流执行计划生成失败");
    } finally {
      setIsWorkflowPlanning(false);
    }
  }

  async function handleSelectAgent(agent: AgentAsset) {
    setSelectedAgent(agent);
    setCandidatesByRun({});
    setDetailError(null);
    setIsDetailLoading(true);
    try {
      const detail = await getAgent(agent.id);
      setSelectedAgent(detail);
      const candidateEntries = await Promise.all(
        detail.recent_runs.map(async (run) => {
          const response = await listAgentMemoryCandidates(run.id);
          return [run.id, response.items] as const;
        }),
      );
      setCandidatesByRun(Object.fromEntries(candidateEntries));
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : "Agent 详情加载失败");
    } finally {
      setIsDetailLoading(false);
    }
  }

  if (selectedAgent) {
    return (
      <section className="flex min-h-0 flex-col bg-white">
        <div className="min-h-0 flex-1 overflow-y-auto px-5 lg:px-8">
          <AgentDetail
            agent={selectedAgent}
            candidatesByRun={candidatesByRun}
            detailError={detailError}
            isLoading={isDetailLoading}
            onBack={() => setSelectedAgent(null)}
            scenarios={scenarios}
          />
        </div>
      </section>
    );
  }

  return (
    <section className="flex min-h-0 flex-col bg-white">
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-7 lg:px-8">
        <div className="mx-auto max-w-6xl">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <h2 className="text-3xl font-semibold tracking-normal text-slate-950">
                Agent 工作角色库
              </h2>
              <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-500">
                面向知识工作者管理可复用的 AI 工作角色：先看场景、工作价值和输出类型，再进入详情查看角色文件、数据边界、调用轨迹和候选记忆。
              </p>
            </div>
            <button
              className="h-10 shrink-0 rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:text-slate-300"
              disabled={isSyncing}
              onClick={handleSyncLocalAgents}
              type="button"
            >
              {isSyncing ? "同步中" : "同步本地 agency-agents"}
            </button>
          </div>

          {error ? <div className="mt-5"><ErrorAlert message={error} /></div> : null}

          <div className="mt-7 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {scenarios.map((scenario) => (
              <ScenarioCard
                isSelected={selectedScenarioId === scenario.id}
                key={scenario.id}
                onSelect={setSelectedScenarioId}
                scenario={scenario}
              />
            ))}
          </div>

          <div className="mt-6 rounded-md border border-slate-200 bg-white p-3">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
              <label className="min-w-0 flex-1">
                <span className="sr-only">搜索 Agent</span>
                <input
                  className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-cyan-300 focus:ring-2 focus:ring-cyan-100"
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="搜索 Agent、工作价值或输出"
                  value={query}
                />
              </label>
              <div className="flex shrink-0 flex-wrap gap-2">
                <button
                  className="h-10 rounded-md border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-700 hover:bg-slate-100"
                  onClick={() => setIsFilterOpen((current) => !current)}
                  type="button"
                >
                  {isFilterOpen ? "收起筛选" : "筛选条件"}
                </button>
                <button
                  className="h-10 rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  onClick={() => {
                    setQuery("");
                    setCodeAgentFilter("全部");
                    setSourceFilter("全部");
                    setOutputFilter("全部");
                    setSelectedScenarioId("all");
                  }}
                  type="button"
                >
                  清除筛选
                </button>
              </div>
            </div>

            {isFilterOpen ? (
              <div className="mt-3 grid gap-2 md:grid-cols-3">
                <label className="grid gap-1 text-xs font-medium text-slate-500">
                  执行工具
                  <select
                    aria-label="筛选 code agent"
                    className="h-10 rounded-md border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-800 outline-none"
                    onChange={(event) => setCodeAgentFilter(event.target.value)}
                    value={codeAgentFilter}
                  >
                    {codeAgents.map((item) => (
                      <option key={item} value={item}>
                        {filterOptionLabel("tool", item)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1 text-xs font-medium text-slate-500">
                  来源
                  <select
                    aria-label="筛选来源"
                    className="h-10 rounded-md border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-800 outline-none"
                    onChange={(event) => setSourceFilter(event.target.value)}
                    value={sourceFilter}
                  >
                    {sourceTypes.map((item) => (
                      <option key={item} value={item}>
                        {filterOptionLabel("source", item)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1 text-xs font-medium text-slate-500">
                  输出类型
                  <select
                    aria-label="筛选输出"
                    className="h-10 rounded-md border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-800 outline-none"
                    onChange={(event) => setOutputFilter(event.target.value)}
                    value={outputFilter}
                  >
                    {outputTypes.map((item) => (
                      <option key={item} value={item}>
                        {filterOptionLabel("output", item)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            ) : (
              <div className="mt-2 text-xs text-slate-400">
                当前场景：{selectedScenario?.name ?? "全部场景"} · {visibleAgents.length} 个 Agent
              </div>
            )}

            <div className="mt-4 rounded-md bg-slate-50 p-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-medium text-slate-900">自定义组合</div>
                  <div className="mt-1 text-xs text-slate-500">
                    选择常用角色，保存成你的个人工作场景。
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                    onClick={() => setIsCustomComposerOpen((current) => !current)}
                    type="button"
                  >
                    {isCustomComposerOpen ? "收起" : "编辑组合"}
                  </button>
                  {isCustomComposerOpen ? (
                    <button
                      className="rounded-md bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:bg-slate-300"
                      disabled={isSavingScenario}
                      onClick={handleSaveCustomScenario}
                      type="button"
                    >
                      {isSavingScenario ? "保存中" : "保存组合"}
                    </button>
                  ) : null}
                </div>
              </div>
              {!isCustomComposerOpen ? (
                <div className="mt-3 text-xs text-slate-500">
                  已选 {customAgentIds.length} 个 Agent。首页保持浏览为主，需要编排时再展开。
                </div>
              ) : null}
              {isCustomComposerOpen ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  {agents.map((agent) => (
                    <label
                      className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-600"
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
              ) : null}
            </div>
          </div>

          <section className="mt-6 rounded-md border border-slate-200 bg-white p-4">
            <div className="flex flex-col gap-3 xl:flex-row xl:items-start xl:justify-between">
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-950">场景工作流</div>
                <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-500">
                  为当前场景组合 Agent 顺序、交接物和记忆写入策略。v1 先管理流程和执行计划，不在 Cortex 内直接运行外部 code agent。
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <Badge variant="cyan">{selectedScenario?.name ?? "未选择场景"}</Badge>
                  <Badge variant="default">{workflowAgents.length} 个步骤</Badge>
                  <Badge variant="default">{selectedWorkflow?.layout_mode ?? "canvas"}</Badge>
                </div>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                {workflows.length > 1 ? (
                  <select
                    aria-label="选择工作流"
                    className="h-10 rounded-md border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-800 outline-none"
                    onChange={(event) => {
                      const nextWorkflow =
                        workflows.find((workflow) => workflow.id === event.target.value) ?? null;
                      setSelectedWorkflowId(nextWorkflow?.id ?? null);
                      setWorkflowAgentIds(workflowNodeIds(nextWorkflow));
                      setWorkflowPlan(null);
                    }}
                    value={selectedWorkflow?.id ?? ""}
                  >
                    {workflows.map((workflow) => (
                      <option key={workflow.id} value={workflow.id}>
                        {workflow.name}
                      </option>
                    ))}
                  </select>
                ) : null}
                <button
                  className="h-10 rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:text-slate-300"
                  disabled={isWorkflowLoading || isWorkflowSaving || workflowAgentIds.length === 0}
                  onClick={handleSaveWorkflow}
                  type="button"
                >
                  {isWorkflowSaving ? "保存中" : "保存工作流"}
                </button>
                <button
                  className="h-10 rounded-md bg-slate-900 px-3 text-sm font-medium text-white hover:bg-slate-800 disabled:bg-slate-300"
                  disabled={
                    isWorkflowLoading ||
                    isWorkflowSaving ||
                    isWorkflowPlanning ||
                    workflowAgentIds.length === 0
                  }
                  onClick={handlePlanWorkflow}
                  type="button"
                >
                  {isWorkflowPlanning ? "生成中" : "生成执行计划"}
                </button>
              </div>
            </div>

            {selectedScenarioId === "custom-draft" ? (
              <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                当前是临时自定义组合。保存组合后，工作流顺序、交接物和记忆策略才会持久化。
              </div>
            ) : null}

            <div className="mt-5 grid gap-4 xl:grid-cols-[minmax(220px,300px)_minmax(0,1fr)]">
              <aside className="rounded-md bg-slate-50 p-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="text-sm font-medium text-slate-900">可加入 Agent</div>
                  <span className="text-xs text-slate-400">{workflowPaletteAgents.length}</span>
                </div>
                <div className="mt-3 max-h-72 space-y-2 overflow-y-auto pr-1">
                  {workflowPaletteAgents.length === 0 ? (
                    <div className="rounded-md border border-dashed border-slate-200 px-3 py-6 text-center text-xs text-slate-400">
                      当前筛选下没有可加入的 Agent
                    </div>
                  ) : (
                    workflowPaletteAgents.map((agent) => (
                      <button
                        className="flex w-full items-center gap-2 rounded-md border border-slate-200 bg-white px-2 py-2 text-left hover:border-cyan-200 hover:bg-cyan-50"
                        key={agent.id}
                        onClick={() => handleAddWorkflowAgent(agent.id)}
                        type="button"
                      >
                        <AgentIcon agent={agent} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-slate-900">
                            {agent.name}
                          </span>
                          <span className="block truncate text-xs text-slate-500">
                            {agent.bound_code_agent}
                          </span>
                        </span>
                        <span className="text-lg leading-none text-cyan-700">+</span>
                      </button>
                    ))
                  )}
                </div>
              </aside>

              <div className="min-w-0">
                <div className="rounded-md border border-slate-200 bg-slate-50/70 p-3">
                  {isWorkflowLoading ? (
                    <div className="rounded-md border border-dashed border-slate-200 bg-white px-4 py-12 text-center text-sm text-slate-400">
                      正在加载场景工作流...
                    </div>
                  ) : null}

                  {!isWorkflowLoading && workflowAgents.length === 0 ? (
                    <div className="rounded-md border border-dashed border-slate-200 bg-white px-4 py-12 text-center text-sm text-slate-400">
                      从左侧加入 Agent，形成你的个人工作流。
                    </div>
                  ) : null}

                  {!isWorkflowLoading && workflowAgents.length > 0 ? (
                    <ol className="space-y-2">
                      {workflowAgents.map((agent, index) => (
                        <li
                          className="group flex min-w-0 flex-col gap-3 rounded-md border border-slate-200 bg-white p-3 shadow-sm transition hover:border-cyan-200 sm:flex-row sm:items-center"
                          draggable
                          key={agent.id}
                          onDragEnd={() => setDraggedWorkflowAgentId(null)}
                          onDragOver={(event) => event.preventDefault()}
                          onDragStart={() => setDraggedWorkflowAgentId(agent.id)}
                          onDrop={() => handleDropWorkflowAgent(agent.id)}
                        >
                          <div className="flex min-w-0 flex-1 items-center gap-3">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white">
                              {index + 1}
                            </div>
                            <AgentIcon agent={agent} />
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <div className="truncate text-sm font-semibold text-slate-950">
                                  {agent.name}
                                </div>
                                <Badge variant={agent.bound_code_agent === "Codex" ? "cyan" : "emerald"}>
                                  {agent.bound_code_agent}
                                </Badge>
                              </div>
                              <div className="mt-1 line-clamp-1 text-xs text-slate-500">
                                {agent.value_prop}
                              </div>
                              <div className="mt-2 flex flex-wrap gap-1.5">
                                {agent.output_types.slice(0, 2).map((item) => (
                                  <span
                                    className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-500"
                                    key={item}
                                  >
                                    {item}
                                  </span>
                                ))}
                              </div>
                            </div>
                          </div>
                          <div className="flex shrink-0 gap-1 self-end sm:self-center">
                            <button
                              aria-label={`上移 ${agent.name}`}
                              className="h-8 w-8 rounded-md border border-slate-200 text-sm text-slate-500 hover:bg-slate-50 disabled:text-slate-200"
                              disabled={index === 0}
                              onClick={() => handleMoveWorkflowAgent(agent.id, -1)}
                              type="button"
                            >
                              ↑
                            </button>
                            <button
                              aria-label={`下移 ${agent.name}`}
                              className="h-8 w-8 rounded-md border border-slate-200 text-sm text-slate-500 hover:bg-slate-50 disabled:text-slate-200"
                              disabled={index === workflowAgents.length - 1}
                              onClick={() => handleMoveWorkflowAgent(agent.id, 1)}
                              type="button"
                            >
                              ↓
                            </button>
                            <button
                              className="h-8 rounded-md border border-slate-200 px-2 text-xs text-slate-500 hover:bg-slate-50"
                              onClick={() => handleRemoveWorkflowAgent(agent.id)}
                              type="button"
                            >
                              移除
                            </button>
                          </div>
                        </li>
                      ))}
                    </ol>
                  ) : null}
                </div>

                {workflowPlan ? (
                  <div className="mt-3 rounded-md border border-cyan-100 bg-cyan-50 p-3">
                    <div className="text-sm font-medium text-cyan-950">执行计划</div>
                    <p className="mt-1 text-sm leading-6 text-cyan-800">{workflowPlan.summary}</p>
                    <div className="mt-3 space-y-2">
                      {workflowPlan.steps.map((step) => (
                        <div
                          className="rounded-md bg-white px-3 py-2 text-sm text-slate-700"
                          key={`${step.agent_id}-${step.step_order}`}
                        >
                          <div className="font-medium text-slate-950">
                            {step.step_order}. {step.agent_name} · {step.bound_code_agent}
                          </div>
                          <div className="mt-1 text-xs leading-5 text-slate-500">
                            输入：{step.input_contract}；输出：{step.output_contract}；交接：{step.handoff_contract}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          </section>

          <div className="mt-8 space-y-10">
            {isLoading ? (
              <div className="rounded-md border border-dashed border-slate-200 px-4 py-12 text-center text-sm text-slate-400">
                正在加载 Agent 资产...
              </div>
            ) : null}

            {!isLoading && visibleAgents.length === 0 ? (
              <div className="rounded-md border border-dashed border-slate-200 px-4 py-12 text-center text-sm text-slate-400">
                当前筛选下没有 Agent
              </div>
            ) : null}

            {CATEGORY_ORDER.map((category) => {
              const categoryAgents = visibleAgents.filter((agent) =>
                (agent.categories[0] ?? "个人") === category,
              );

              if (categoryAgents.length === 0) {
                return null;
              }

              return (
                <section key={category}>
                  <h3 className="border-b border-slate-100 pb-4 text-base font-semibold text-slate-950">
                    {category}
                  </h3>
                  <div className="mt-5 grid gap-x-10 gap-y-4 xl:grid-cols-2">
                    {categoryAgents.map((agent) => (
                      <AgentListItem agent={agent} key={agent.id} onSelect={handleSelectAgent} />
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
