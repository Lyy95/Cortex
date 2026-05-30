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

function mockFetchOnce(body: unknown, ok = true) {
  return vi.fn().mockResolvedValue({
    ok,
    status: ok ? 200 : 500,
    json: async () => body,
  });
}

function mockAppFetch() {
  return vi.fn().mockImplementation((input: RequestInfo | URL) => {
    const url = String(input);
    if (url === "/api/v1/spaces") {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => spacesResponse,
      });
    }
    if (url.endsWith("/memories/search")) {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => searchResponse,
      });
    }
    if (url.includes("/memories")) {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => memoriesResponse,
      });
    }
    return Promise.resolve({
      ok: true,
      status: 200,
      json: async () => ({}),
    });
  });
}

describe("App", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", mockAppFetch());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("渲染空间管理标题", async () => {
    render(<App />);

    expect(await screen.findByText("空间管理")).toBeDefined();
  });

  test("从 API 加载并展示空间列表", async () => {
    render(<App />);

    expect((await screen.findAllByText("Personal")).length).toBeGreaterThan(0);
    expect(screen.getByText("Project Atlas")).toBeDefined();
    expect(screen.getByText("个人空间")).toBeDefined();
    expect(screen.getAllByText("项目空间").length).toBeGreaterThan(0);
  });

  test("展示空间和记忆数量汇总", async () => {
    render(<App />);

    await screen.findByText("Project Atlas");
    expect(screen.getByText("2")).toBeDefined();
    expect(screen.getByText("1")).toBeDefined();
    expect(screen.getByText("7")).toBeDefined();
    expect(screen.getByText("5 条记忆")).toBeDefined();
  });

  test("创建项目空间并追加到列表顶部", async () => {
    const created = {
      id: "01JNEWPROJECT000000000000",
      name: "New Project",
      space_type: "project",
      description: "Fresh project",
      created_at: "2026-05-30T00:00:00Z",
      updated_at: "2026-05-30T00:00:00Z",
      memory_count: 0,
    };
    const fetchMock = vi
      .fn()
      .mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url === "/api/v1/spaces" && init?.method === "POST") {
          return Promise.resolve({
            ok: true,
            status: 201,
            json: async () => created,
          });
        }
        if (url === "/api/v1/spaces") {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => spacesResponse,
          });
        }
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => memoriesResponse,
        });
      });
    vi.stubGlobal("fetch", fetchMock);

    render(<App />);

    fireEvent.change(await screen.findByLabelText("名称"), {
      target: { value: "New Project" },
    });
    fireEvent.change(screen.getByLabelText("描述"), {
      target: { value: "Fresh project" },
    });
    fireEvent.click(screen.getByRole("button", { name: "创建" }));

    await waitFor(() =>
      expect(screen.getAllByText("New Project").length).toBeGreaterThan(0),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/v1/spaces",
      expect.objectContaining({
        method: "POST",
      }),
    );
  });

  test("阻止创建空名称项目空间", async () => {
    render(<App />);

    await screen.findByText("Project Atlas");
    fireEvent.click(screen.getByRole("button", { name: "创建" }));

    expect(screen.getByText("项目空间名称不能为空")).toBeDefined();
  });

  test("展示当前空间记忆列表", async () => {
    render(<App />);

    expect(await screen.findByText("Remember the boundary rules")).toBeDefined();
    expect(screen.getByText('{"source":"note"}')).toBeDefined();
  });

  test("提交语义搜索并展示分数", async () => {
    render(<App />);

    fireEvent.change(await screen.findByPlaceholderText("搜索当前空间"), {
      target: { value: "boundary" },
    });
    fireEvent.click(screen.getByRole("button", { name: "搜索" }));

    expect(await screen.findByText("Search result memory")).toBeDefined();
    expect(screen.getByText("0.875")).toBeDefined();
  });

  test("展示空间列表加载错误", async () => {
    vi.stubGlobal(
      "fetch",
      mockFetchOnce({ message: "backend unavailable" }, false),
    );

    render(<App />);

    expect(await screen.findByText("backend unavailable")).toBeDefined();
  });
});
