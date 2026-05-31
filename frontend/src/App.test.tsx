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
    expect(screen.getByText("Agent 资产与边界")).toBeDefined();
    expect(screen.getByText(/能读取哪些 space/)).toBeDefined();
    expect(screen.getByText("开发场景")).toBeDefined();
    expect(screen.getByText("市场营销场景")).toBeDefined();
    expect(screen.getByText("研究场景")).toBeDefined();
    expect(screen.getByText("自定义组合")).toBeDefined();
    expect(screen.getAllByText("Claude Code").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Codex").length).toBeGreaterThan(0);
    expect(screen.getByText("Kimi Code")).toBeDefined();
    expect(screen.getAllByText("Frontend Generator").length).toBeGreaterThan(0);
    expect(screen.queryByText("python -m agents --agent frontend-generator feat-009")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "查看 Frontend Generator 详情" }));

    expect(screen.getByText("角色与来源")).toBeDefined();
    expect(screen.getByText("角色文件")).toBeDefined();
    expect(screen.getByText("python -m agents --agent frontend-generator feat-009")).toBeDefined();
    expect(screen.getAllByText("frontend/src/").length).toBeGreaterThan(0);
    expect(screen.getAllByText("personal").length).toBeGreaterThan(0);
    expect(screen.getAllByText("cortex.search").length).toBeGreaterThan(0);
    expect(screen.getAllByText("长期记忆写入需用户确认").length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("button", { name: "返回 Agent 资产" }));
    expect(screen.getByText("Agent 资产与边界")).toBeDefined();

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
