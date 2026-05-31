export interface AgentPermissionPolicy {
  agent_id: string;
  readable_space_policy: string;
  writable_space_policy: string;
  allowed_mcp_tools: string[];
  requires_memory_confirmation: boolean;
  cross_space_read_allowed: boolean;
  notes: string | null;
}

export interface AgentRun {
  id: string;
  space_id: string;
  agent_id: string;
  scenario_id: string | null;
  bound_code_agent: string;
  trigger_source: string;
  status: string;
  input_summary: string;
  output_summary: string;
  artifact_refs: string[];
  tool_call_refs: string[];
  started_at: string;
  ended_at: string | null;
  error_message: string | null;
}

export interface AgentAsset {
  id: string;
  slug: string;
  name: string;
  description: string;
  value_prop: string;
  avatar: string;
  icon_gradient: string;
  source_type: string;
  source_path: string | null;
  role_file_path: string | null;
  role_file_summary: string | null;
  role_file_excerpt: string | null;
  bound_code_agent: string;
  status: string;
  categories: string[];
  scenario_tags: string[];
  input_types: string[];
  output_types: string[];
  version: string;
  created_at: string;
  updated_at: string;
  permission_policy: AgentPermissionPolicy | null;
  recent_runs: AgentRun[];
}

export interface AgentListResponse {
  items: AgentAsset[];
  total: number;
}

export interface AgentScenarioStep {
  id: string;
  scenario_id: string;
  agent_id: string;
  step_order: number;
  handoff_contract: string;
  expected_output: string;
  required: boolean;
}

export interface AgentScenario {
  id: string;
  name: string;
  description: string;
  scenario_type: string;
  owner_space_id: string | null;
  is_system_preset: boolean;
  default_input_sources: string[];
  default_output_type: string;
  memory_write_policy: string;
  created_at: string;
  updated_at: string;
  steps: AgentScenarioStep[];
}

export interface AgentScenarioListResponse {
  items: AgentScenario[];
  total: number;
}

export interface AgentMemoryCandidate {
  id: string;
  run_id: string;
  target_space_id: string;
  content: string;
  metadata: Record<string, unknown> | null;
  tags: string[];
  confidence: number;
  status: string;
  reviewed_at: string | null;
  created_at: string;
}

export interface CreateAgentScenarioInput {
  name: string;
  description: string;
  scenario_type?: string;
  owner_space_id?: string | null;
  agent_ids: string[];
  default_input_sources?: string[];
  default_output_type?: string;
  memory_write_policy?: string;
}

export interface AgentSyncResponse {
  synced: number;
  items: AgentAsset[];
}

const API_BASE = "/api/v1";

async function parseResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let message = `Request failed with status ${response.status}`;
    try {
      const body = (await response.json()) as { message?: string; detail?: string };
      message = body.message ?? body.detail ?? message;
    } catch {
      // Keep the generic status message when the server returns no JSON body.
    }
    throw new Error(message);
  }

  return (await response.json()) as T;
}

export async function listAgents(): Promise<AgentListResponse> {
  const response = await fetch(`${API_BASE}/agents`);
  return parseResponse<AgentListResponse>(response);
}

export async function getAgent(agentId: string): Promise<AgentAsset> {
  const response = await fetch(`${API_BASE}/agents/${agentId}`);
  return parseResponse<AgentAsset>(response);
}

export async function listAgentScenarios(): Promise<AgentScenarioListResponse> {
  const response = await fetch(`${API_BASE}/agent-scenarios`);
  return parseResponse<AgentScenarioListResponse>(response);
}

export async function createAgentScenario(
  input: CreateAgentScenarioInput,
): Promise<AgentScenario> {
  const response = await fetch(`${API_BASE}/agent-scenarios`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name: input.name,
      description: input.description,
      scenario_type: input.scenario_type ?? "custom",
      owner_space_id: input.owner_space_id ?? null,
      agent_ids: input.agent_ids,
      default_input_sources: input.default_input_sources ?? ["当前 Memory Space"],
      default_output_type: input.default_output_type ?? "个人工作流输出",
      memory_write_policy:
        input.memory_write_policy ??
        "Agent 输出只生成候选记忆，确认后写入目标 Memory Space。",
    }),
  });
  return parseResponse<AgentScenario>(response);
}

export async function syncLocalAgents(): Promise<AgentSyncResponse> {
  const response = await fetch(`${API_BASE}/agents/sync-local`, {
    method: "POST",
  });
  return parseResponse<AgentSyncResponse>(response);
}

export async function listAgentMemoryCandidates(
  runId?: string,
): Promise<{ items: AgentMemoryCandidate[]; total: number }> {
  const suffix = runId ? `?run_id=${encodeURIComponent(runId)}` : "";
  const response = await fetch(`${API_BASE}/agent-memory-candidates${suffix}`);
  return parseResponse<{ items: AgentMemoryCandidate[]; total: number }>(response);
}
