import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import App from "./App";

const spacesResponse = {
  items: [
    {
      id: "01JTESTPERSONAL0000000000",
      name: "Personal",
      space_type: "personal",
      description: "Private memory",
      created_at: "2026-05-30T00:00:00Z",
      updated_at: "2026-05-30T00:00:00Z",
      memory_count: 2,
    },
    {
      id: "01JTESTPROJECT00000000000",
      name: "Project Atlas",
      space_type: "project",
      description: "AI memory hub",
      created_at: "2026-05-30T00:00:00Z",
      updated_at: "2026-05-30T00:00:00Z",
      memory_count: 5,
    },
  ],
};

const memoriesResponse = {
  items: [
    {
      id: "01JMEMORY000000000000000",
      space_id: "01JTESTPERSONAL0000000000",
      content: "Remember the boundary rules",
      metadata: '{"source":"note"}',
      embedding: null,
      created_at: "2026-05-30T00:00:00Z",
      updated_at: "2026-05-30T00:00:00Z",
    },
  ],
  total: 1,
};

const searchResponse = [
  {
    id: "01JSEARCH000000000000000",
    space_id: "01JTESTPERSONAL0000000000",
    content: "Search result memory",
    metadata: '{"source":"search"}',
    similarity: 0.875,
    created_at: "2026-05-30T00:00:00Z",
  },
];

const createdProject = {
  id: "01JNEWPROJECT000000000000",
  name: "New Project",
  space_type: "project",
  description: "Fresh project",
  created_at: "2026-05-30T00:00:00Z",
  updated_at: "2026-05-30T00:00:00Z",
  memory_count: 0,
};

const createdMemory = {
  id: "01JNEWMEMORY000000000000",
  space_id: "01JTESTPERSONAL0000000000",
  content: "New boundary note",
  metadata: '{"source":"manual"}',
  embedding: null,
  created_at: "2026-05-30T00:00:00Z",
  updated_at: "2026-05-30T00:00:00Z",
};

const frontendRun = {
  id: "01JAGENTRUNFE00000000000",
  space_id: "01JTESTPROJECT00000000000",
  agent_id: "01JAGENTFE0000000000000",
  scenario_id: "01JSCENARIODEV000000000",
  bound_code_agent: "Claude Code",
  trigger_source: "python -m agents --agent frontend-generator feat-015",
  status: "completed",
  input_summary: "实现 Agent 资产面板",
  output_summary: "完成 Agent 首页、详情页和调用证据展示",
  artifact_refs: ["frontend/src/components/assets/AgentsPanel.tsx"],
  tool_call_refs: ["cortex.search"],
  started_at: "2026-05-31T10:52:00Z",
  ended_at: "2026-05-31T11:10:00Z",
  error_message: null,
};

const frontendAgent = {
  id: "01JAGENTFE0000000000000",
  slug: "frontend-generator",
  name: "Frontend Generator",
  description: "把产品需求落成 React/TypeScript 前端界面。",
  value_prop: "适合把已经确定的信息架构、交互和视觉规范做成可用页面。",
  avatar: "FE",
  icon_gradient: "from-sky-400 via-cyan-300 to-emerald-300 text-slate-950",
  source_type: "local-agency-agents",
  source_path: "/Users/lyy/agency-agents",
  role_file_path: "engineering/engineering-frontend-developer.md",
  role_file_summary: "Frontend developer agent for React, TypeScript, and UI implementation.",
  role_file_excerpt: "# Frontend Developer\nBuilds React and TypeScript user interfaces.",
  bound_code_agent: "Claude Code",
  status: "active",
  categories: ["推荐", "系统"],
  scenario_tags: ["development", "writing"],
  input_types: ["UI brief", "功能清单"],
  output_types: ["React UI", "frontend tests"],
  version: "v1",
  created_at: "2026-05-31T10:00:00Z",
  updated_at: "2026-05-31T10:00:00Z",
  permission_policy: {
    agent_id: "01JAGENTFE0000000000000",
    readable_space_policy: "默认读取当前项目空间的 PRD、设计规范和最近反馈。",
    writable_space_policy: "只写 frontend/src/，不写 Memory Space。",
    allowed_mcp_tools: ["cortex.search", "cortex.get_recent"],
    requires_memory_confirmation: true,
    cross_space_read_allowed: false,
    notes: "前端实现证据可成为候选记忆，长期写入需确认。",
  },
  recent_runs: [frontendRun],
};

const plannerAgent = {
  ...frontendAgent,
  id: "01JAGENTPL0000000000000",
  slug: "planner",
  name: "Planner",
  description: "把模糊需求拆成 milestone、验收标准和可交接的工作计划。",
  value_prop: "适合在开工前把目标、范围和验收标准讲清楚。",
  avatar: "PL",
  role_file_path: "project-management/project-manager-senior.md",
  bound_code_agent: "Claude Code",
  output_types: ["milestone plan", "acceptance criteria"],
  recent_runs: [],
};

const researcherAgent = {
  ...frontendAgent,
  id: "01JAGENTRS0000000000000",
  slug: "researcher",
  name: "Researcher",
  description: "围绕问题收集证据、提炼结论并标记待验证假设。",
  value_prop: "适合把资料阅读、证据对照和研究摘要沉淀成可复用资产。",
  avatar: "RS",
  role_file_path: "product/product-trend-researcher.md",
  bound_code_agent: "Kimi Code",
  categories: ["推荐", "个人"],
  scenario_tags: ["research", "marketing"],
  output_types: ["research brief", "evidence list"],
  recent_runs: [],
};

const productAgent = {
  ...frontendAgent,
  id: "01JAGENTPM0000000000000",
  slug: "product-manager",
  name: "Product Manager",
  description: "梳理用户、场景、功能优先级和产品边界。",
  value_prop: "适合把用户意图转成可执行的产品需求和功能清单。",
  avatar: "PM",
  bound_code_agent: "Codex",
  categories: ["个人"],
  output_types: ["PRD", "user stories"],
  recent_runs: [],
};

const agentsResponse = {
  items: [frontendAgent, plannerAgent, researcherAgent, productAgent],
  total: 4,
};

const scenariosResponse = {
  items: [
    {
      id: "01JSCENARIODEV000000000",
      name: "开发场景",
      description: "把需求规划、前后端实现、评审和 QA 验证串成可追踪的开发流水线。",
      scenario_type: "development",
      owner_space_id: null,
      is_system_preset: true,
      default_input_sources: ["PRD", "feature_list.json"],
      default_output_type: "可验证的代码与验收证据",
      memory_write_policy: "实现结论和踩坑只生成候选记忆，用户确认后写入项目空间。",
      created_at: "2026-05-31T10:00:00Z",
      updated_at: "2026-05-31T10:00:00Z",
      steps: [
        {
          id: "01JSTEPFE0000000000000",
          scenario_id: "01JSCENARIODEV000000000",
          agent_id: "01JAGENTFE0000000000000",
          step_order: 1,
          handoff_contract: "实现前端",
          expected_output: "React UI",
          required: true,
        },
        {
          id: "01JSTEPPL0000000000000",
          scenario_id: "01JSCENARIODEV000000000",
          agent_id: "01JAGENTPL0000000000000",
          step_order: 2,
          handoff_contract: "输出计划",
          expected_output: "plan.md",
          required: true,
        },
      ],
    },
    {
      id: "01JSCENARIOMKT000000000",
      name: "市场营销场景",
      description: "把产品定位、内容角度、渠道动作和复盘沉淀为个人增长资产。",
      scenario_type: "marketing",
      owner_space_id: null,
      is_system_preset: true,
      default_input_sources: ["产品定位"],
      default_output_type: "campaign brief 与复盘结论",
      memory_write_policy: "复盘结论必须确认后写入当前产品或主题空间。",
      created_at: "2026-05-31T10:00:00Z",
      updated_at: "2026-05-31T10:00:00Z",
      steps: [],
    },
    {
      id: "01JSCENARIORS000000000",
      name: "研究场景",
      description: "围绕问题拆解、证据收集、交叉验证和长期知识沉淀组织 Agent。",
      scenario_type: "research",
      owner_space_id: null,
      is_system_preset: true,
      default_input_sources: ["研究问题"],
      default_output_type: "研究摘要与证据列表",
      memory_write_policy: "可复用结论进入候选记忆，不自动污染长期记忆。",
      created_at: "2026-05-31T10:00:00Z",
      updated_at: "2026-05-31T10:00:00Z",
      steps: [
        {
          id: "01JSTEPRS0000000000000",
          scenario_id: "01JSCENARIORS000000000",
          agent_id: "01JAGENTRS0000000000000",
          step_order: 1,
          handoff_contract: "收集证据",
          expected_output: "research brief",
          required: true,
        },
      ],
    },
  ],
  total: 3,
};

const createdScenario = {
  ...scenariosResponse.items[0],
  id: "01JSCENARIOCUSTOM00000",
  name: "我的 Agent 组合",
  scenario_type: "custom",
  is_system_preset: false,
};

const developmentWorkflow = {
  id: "01JWORKFLOWDEV000000000",
  scenario_id: "01JSCENARIODEV000000000",
  name: "开发场景工作流",
  description: "把开发场景 Agent 串成可调整的个人工作流。",
  layout_mode: "canvas",
  is_default: true,
  status: "draft",
  version: "v1",
  memory_write_policy: scenariosResponse.items[0].memory_write_policy,
  created_at: "2026-05-31T10:00:00Z",
  updated_at: "2026-05-31T10:00:00Z",
  nodes: [
    {
      id: "01JWFNODEFE00000000000",
      workflow_id: "01JWORKFLOWDEV000000000",
      agent_id: frontendAgent.id,
      node_order: 1,
      x: 80,
      y: 120,
      input_contract: "接收用户输入、当前 Memory Space 与场景默认资料",
      output_contract: "React UI",
      readable_space_policy: frontendAgent.permission_policy.readable_space_policy,
      writable_space_policy: frontendAgent.permission_policy.writable_space_policy,
      memory_candidate_policy: "可复用结论进入候选记忆，用户确认后写入项目空间",
      config: null,
    },
    {
      id: "01JWFNODEPL00000000000",
      workflow_id: "01JWORKFLOWDEV000000000",
      agent_id: plannerAgent.id,
      node_order: 2,
      x: 300,
      y: 120,
      input_contract: "接收上一步交接物与必要证据",
      output_contract: "milestone plan",
      readable_space_policy: plannerAgent.permission_policy.readable_space_policy,
      writable_space_policy: plannerAgent.permission_policy.writable_space_policy,
      memory_candidate_policy: "可复用结论进入候选记忆，用户确认后写入项目空间",
      config: null,
    },
  ],
  edges: [
    {
      id: "01JWFEDGE000000000000",
      workflow_id: "01JWORKFLOWDEV000000000",
      source_node_id: "01JWFNODEFE00000000000",
      target_node_id: "01JWFNODEPL00000000000",
      handoff_contract: "上一步输出交给下一位 Agent，保留证据与边界说明",
      condition: null,
    },
  ],
};

const workflowPlanResponse = {
  workflow_id: developmentWorkflow.id,
  summary: "这是一个可检查的 Agent 工作流执行计划，不自动运行外部 code agent。",
  steps: [
    {
      step_order: 1,
      agent_id: frontendAgent.id,
      agent_name: frontendAgent.name,
      bound_code_agent: frontendAgent.bound_code_agent,
      input_contract: developmentWorkflow.nodes[0].input_contract,
      output_contract: developmentWorkflow.nodes[0].output_contract,
      handoff_contract: "上一步输出交给下一位 Agent，保留证据与边界说明",
      readable_space_policy: developmentWorkflow.nodes[0].readable_space_policy,
      writable_space_policy: developmentWorkflow.nodes[0].writable_space_policy,
      memory_candidate_policy: developmentWorkflow.nodes[0].memory_candidate_policy,
    },
    {
      step_order: 2,
      agent_id: plannerAgent.id,
      agent_name: plannerAgent.name,
      bound_code_agent: plannerAgent.bound_code_agent,
      input_contract: developmentWorkflow.nodes[1].input_contract,
      output_contract: developmentWorkflow.nodes[1].output_contract,
      handoff_contract: "上一步输出交给下一位 Agent，保留证据与边界说明",
      readable_space_policy: developmentWorkflow.nodes[1].readable_space_policy,
      writable_space_policy: developmentWorkflow.nodes[1].writable_space_policy,
      memory_candidate_policy: developmentWorkflow.nodes[1].memory_candidate_policy,
    },
  ],
};

const agentCandidatesResponse = {
  items: [
    {
      id: "01JCANDIDATE0000000000",
      run_id: frontendRun.id,
      target_space_id: "01JTESTPROJECT00000000000",
      content: "Agent 输出进入候选记忆后再确认写入。",
      metadata: { source: "test" },
      tags: ["agent"],
      confidence: 0.9,
      status: "pending",
      reviewed_at: null,
      created_at: "2026-05-31T11:10:00Z",
    },
  ],
  total: 1,
};

function jsonResponse(body: unknown, ok = true, status = 200) {
  return Promise.resolve({
    ok,
    status,
    json: async () => body,
  });
}

function mockWorkbenchFetch() {
  return vi.fn().mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);

    if (url === "/api/v1/agents/sync-local" && init?.method === "POST") {
      return jsonResponse({ synced: agentsResponse.total, items: agentsResponse.items });
    }

    if (url === "/api/v1/agent-scenarios" && init?.method === "POST") {
      return jsonResponse(createdScenario, true, 201);
    }

    if (url === "/api/v1/agent-scenarios") {
      return jsonResponse(scenariosResponse);
    }

    if (url.endsWith("/plan") && url.startsWith("/api/v1/agent-workflows/") && init?.method === "POST") {
      return jsonResponse(workflowPlanResponse);
    }

    if (url.startsWith("/api/v1/agent-workflows/") && init?.method === "PUT") {
      const body = JSON.parse(String(init.body ?? "{}")) as {
        nodes?: typeof developmentWorkflow.nodes;
      };
      return jsonResponse({
        ...developmentWorkflow,
        ...body,
        nodes: (body.nodes ?? developmentWorkflow.nodes).map((node, index) => ({
          ...developmentWorkflow.nodes[index % developmentWorkflow.nodes.length],
          ...node,
          id: `01JWFNODEUPDATED${index}`,
          workflow_id: developmentWorkflow.id,
          node_order: index + 1,
        })),
        updated_at: "2026-05-31T11:30:00Z",
      });
    }

    if (url === "/api/v1/agent-workflows" && init?.method === "POST") {
      const body = JSON.parse(String(init.body ?? "{}")) as {
        nodes?: typeof developmentWorkflow.nodes;
      };
      return jsonResponse(
        {
          ...developmentWorkflow,
          ...body,
          id: "01JWORKFLOWCUSTOM000000",
          is_default: false,
          nodes: (body.nodes ?? developmentWorkflow.nodes).map((node, index) => ({
            ...developmentWorkflow.nodes[index % developmentWorkflow.nodes.length],
            ...node,
            id: `01JWFNODECREATED${index}`,
            workflow_id: "01JWORKFLOWCUSTOM000000",
            node_order: index + 1,
          })),
        },
        true,
        201,
      );
    }

    if (url.startsWith("/api/v1/agent-workflows")) {
      return jsonResponse({ items: [developmentWorkflow], total: 1 });
    }

    if (url.startsWith("/api/v1/agent-memory-candidates")) {
      return jsonResponse(agentCandidatesResponse);
    }

    if (url === `/api/v1/agents/${frontendAgent.id}` || url === "/api/v1/agents/frontend-generator") {
      return jsonResponse(frontendAgent);
    }

    if (url === `/api/v1/agents/${plannerAgent.id}` || url === "/api/v1/agents/planner") {
      return jsonResponse(plannerAgent);
    }

    if (url === "/api/v1/agents") {
      return jsonResponse(agentsResponse);
    }

    if (url === "/api/v1/spaces" && init?.method === "POST") {
      return jsonResponse(createdProject, true, 201);
    }

    if (url === "/api/v1/spaces") {
      return jsonResponse(spacesResponse);
    }

    if (url.endsWith("/memories/search")) {
      return jsonResponse(searchResponse);
    }

    if (url.includes("/memories") && init?.method === "POST") {
      return jsonResponse(createdMemory, true, 201);
    }

    if (url.includes("/memories")) {
      return jsonResponse(memoriesResponse);
    }

    return jsonResponse({});
  });
}

describe("App", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", mockWorkbenchFetch());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("渲染 Cortex 个人数据资产控制台首屏", async () => {
    render(<App />);

    // TopBar shows "Cortex" product name
    expect(await screen.findByText("Cortex")).toBeDefined();

    // Left sidebar shows asset navigation labels
    const assetNav = screen.getByRole("navigation", { name: "Asset panels" });
    const assetButtons = assetNav.querySelectorAll("button");
    expect(Array.from(assetButtons).map((button) => button.textContent?.replace("v1 only", "").trim())).toEqual([
      "📋Harness",
      "🤖Agents",
      "⚡Skills",
      "📄Memory",
      "🔌MCP",
    ]);

    // Top bar shows a unified space switcher
    expect(screen.getByRole("button", { name: "切换 Memory Space" })).toBeDefined();

    // Memory workspace is the default active panel
    expect(screen.getByText("沉淀记忆")).toBeDefined();
    expect(screen.getByText("最近沉淀")).toBeDefined();
    expect(screen.getByText("语义搜索")).toBeDefined();
  });

  test("展示个人空间、项目空间和记忆汇总", async () => {
    render(<App />);

    // Active space appears in the top bar switcher
    expect((await screen.findAllByText("Personal")).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("button", { name: "切换 Memory Space" }));

    expect(screen.getByText("Project Atlas")).toBeDefined();
    expect(screen.getByText("1 个项目空间")).toBeDefined();

    // Total memory count (2 + 5 = 7) appears in space overview
    expect(await screen.findByText("7")).toBeDefined();
  });

  test("创建项目空间走统一 API", async () => {
    const fetchMock = mockWorkbenchFetch();
    vi.stubGlobal("fetch", fetchMock);

    render(<App />);

    await screen.findByRole("button", { name: "切换 Memory Space" });
    fireEvent.click(screen.getByRole("button", { name: "切换 Memory Space" }));
    fireEvent.click(screen.getByRole("button", { name: "+ 新建项目空间" }));

    fireEvent.change(await screen.findByLabelText("项目名称"), {
      target: { value: "New Project" },
    });
    fireEvent.change(screen.getByLabelText("边界说明"), {
      target: { value: "Fresh project" },
    });
    fireEvent.click(screen.getByRole("button", { name: "创建项目空间" }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/v1/spaces",
        expect.objectContaining({ method: "POST" }),
      );
    });
  });

  test("阻止创建空名称项目空间", async () => {
    render(<App />);

    await screen.findByRole("button", { name: "切换 Memory Space" });
    fireEvent.click(screen.getByRole("button", { name: "切换 Memory Space" }));
    fireEvent.click(screen.getByRole("button", { name: "+ 新建项目空间" }));
    fireEvent.click(screen.getByRole("button", { name: "创建项目空间" }));

    expect(screen.getByText("项目空间名称不能为空")).toBeDefined();
  });

  test("创建项目空间表单默认不常驻侧边栏", async () => {
    render(<App />);

    await screen.findByRole("button", { name: "切换 Memory Space" });

    expect(screen.queryByLabelText("项目名称")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "切换 Memory Space" }));
    fireEvent.click(screen.getByRole("button", { name: "+ 新建项目空间" }));

    expect(await screen.findByRole("dialog")).toBeDefined();
    expect(screen.getByLabelText("项目名称")).toBeDefined();
  });

  test("展示当前空间最近记忆", async () => {
    render(<App />);

    expect(await screen.findByText("Remember the boundary rules")).toBeDefined();
    expect(screen.getByText('{"source":"note"}')).toBeDefined();
  });

  test("写入记忆入口调用后端 memories API", async () => {
    const fetchMock = mockWorkbenchFetch();
    vi.stubGlobal("fetch", fetchMock);

    render(<App />);

    fireEvent.change(await screen.findByLabelText("写入记忆"), {
      target: { value: "New boundary note" },
    });
    fireEvent.change(screen.getByLabelText("元数据"), {
      target: { value: '{"source":"manual"}' },
    });
    fireEvent.click(screen.getByRole("button", { name: /写入 personal/ }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/v1/spaces/01JTESTPERSONAL0000000000/memories",
        expect.objectContaining({ method: "POST" }),
      );
    });
  });

  test("提交语义搜索并展示分数和元数据", async () => {
    render(<App />);

    fireEvent.change(await screen.findByPlaceholderText("搜索当前空间"), {
      target: { value: "boundary" },
    });
    fireEvent.click(screen.getByRole("button", { name: "搜索" }));

    expect(await screen.findByText("Search result memory")).toBeDefined();
    expect(screen.getByText("0.875")).toBeDefined();
    expect(screen.getByText('{"source":"search"}')).toBeDefined();
  });

  test("展示 MCP 工具和配置片段", async () => {
    render(<App />);

    await screen.findByText("Cortex");
    fireEvent.click(screen.getByText("MCP"));

    expect(screen.getByText("cortex.list_spaces")).toBeDefined();
    expect(screen.getByText("cortex.add_memory")).toBeDefined();
    expect(screen.getByText(/cortex_mcp\.server/)).toBeDefined();
  });

  test("展示空间列表加载错误", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
        json: async () => ({ message: "backend unavailable" }),
      }),
    );

    render(<App />);

    expect(await screen.findByText("backend unavailable")).toBeDefined();
  });

  test("资产导航面板切换", async () => {
    render(<App />);

    // Default is Memory workspace
    expect(await screen.findByText("沉淀记忆")).toBeDefined();

    // Click MCP in assets nav
    fireEvent.click(screen.getByText("MCP"));
    expect(screen.getByText("MCP 接入状态")).toBeDefined();
    expect(screen.getByText("工具列表")).toBeDefined();

    // Click Agents
    fireEvent.click(screen.getByText("Agents"));
    expect(await screen.findByText("Agent 工作角色库")).toBeDefined();
    expect(screen.getByText(/调用轨迹和候选记忆/)).toBeDefined();
    expect((await screen.findAllByText("开发场景")).length).toBeGreaterThan(0);
    expect(screen.getByText("市场营销场景")).toBeDefined();
    expect(screen.getByText("研究场景")).toBeDefined();
    expect(screen.getByText("自定义组合")).toBeDefined();
    expect(await screen.findByText("场景工作流")).toBeDefined();
    expect(screen.getByText("保存工作流")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "生成执行计划" }));
    expect(await screen.findByText("执行计划")).toBeDefined();
    expect(screen.getByText(/不自动运行外部 code agent/)).toBeDefined();
    expect(screen.getAllByText("Claude Code").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Codex").length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "清除筛选" }));
    expect((await screen.findAllByText("Kimi Code")).length).toBeGreaterThan(0);
    expect(screen.getAllByText("Frontend Generator").length).toBeGreaterThan(0);
    expect(screen.queryByText("python -m agents --agent frontend-generator feat-009")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "查看 Frontend Generator 详情" }));

    expect(await screen.findByText("角色文件")).toBeDefined();
    expect(screen.getByText("engineering/engineering-frontend-developer.md")).toBeDefined();
    expect(screen.getByText("python -m agents --agent frontend-generator feat-015")).toBeDefined();
    expect(screen.getAllByText(/frontend\/src/).length).toBeGreaterThan(0);
    expect(screen.getByText(/默认读取当前项目空间/)).toBeDefined();
    expect(screen.getAllByText("cortex.search").length).toBeGreaterThan(0);
    expect(screen.getAllByText("长期记忆写入需用户确认").length).toBeGreaterThan(0);
    expect(screen.getByText("1 条候选记忆等待确认")).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: "返回 Agent 资产" }));
    expect(screen.getByText("Agent 工作角色库")).toBeDefined();

    // Click Skills
    fireEvent.click(screen.getByText("Skills"));
    expect(screen.getByText("Skill 资产")).toBeDefined();

    // Click Harness
    fireEvent.click(screen.getByText("Harness"));
    expect(screen.getByText("当前 Feature")).toBeDefined();

    // Click back to Memory
    fireEvent.click(screen.getByText("Memory"));
    expect(screen.getByText("沉淀记忆")).toBeDefined();
  });

  test("全局右侧边界面板不再常驻展示", async () => {
    render(<App />);

    await screen.findByText("Cortex");

    expect(screen.queryByText("个人数据边界")).toBeNull();
  });
});
