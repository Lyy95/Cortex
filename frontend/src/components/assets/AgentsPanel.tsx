import { Badge } from "@/components/shared";

type CodeAgent = "Claude Code" | "Codex" | "Kimi Code";

interface CortexAgentAsset {
  id: string;
  name: string;
  role: string;
  avatar: string;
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

const CODE_AGENT_STATUS: {
  name: CodeAgent;
  description: string;
  variant: "emerald" | "cyan" | "default";
}[] = [
  {
    name: "Claude Code",
    description: "本机 agency-agents 通过 claude_agent_sdk 调用",
    variant: "emerald",
  },
  {
    name: "Codex",
    description: "当前会话可审阅、编排和提交结果",
    variant: "cyan",
  },
  {
    name: "Kimi Code",
    description: "尚未绑定到本项目 agent runner",
    variant: "default",
  },
];

const AGENT_ASSETS: CortexAgentAsset[] = [
  {
    id: "planner",
    name: "Planner",
    role: "把 feature 拆成 milestone 和验收标准",
    avatar: "PL",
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
    id: "frontend-generator",
    name: "Frontend Generator",
    role: "实现 React/TypeScript 前端界面",
    avatar: "FE",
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
    id: "backend-generator",
    name: "Backend Generator",
    role: "实现后端 API、模型和 service 层",
    avatar: "BE",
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

function statusVariant(status: CortexAgentAsset["status"]) {
  if (status === "active") {
    return "emerald";
  }
  if (status === "observed") {
    return "cyan";
  }
  return "default";
}

function statusLabel(status: CortexAgentAsset["status"]) {
  if (status === "active") {
    return "可调用";
  }
  if (status === "observed") {
    return "当前会话";
  }
  return "未绑定";
}

function AgentCard({ agent }: { agent: CortexAgentAsset }) {
  return (
    <article className="rounded-md border border-slate-200 bg-white p-4">
      <div className="flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 font-mono text-sm font-semibold text-slate-700">
          {agent.avatar}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-slate-900">{agent.name}</h3>
            <Badge variant={statusVariant(agent.status)}>{statusLabel(agent.status)}</Badge>
            <Badge variant={agent.codeAgent === "Codex" ? "cyan" : "emerald"}>
              {agent.codeAgent}
            </Badge>
          </div>
          <p className="mt-1 text-sm leading-6 text-slate-600">{agent.role}</p>
        </div>
      </div>

      <div className="mt-4 grid gap-3 text-xs">
        <div>
          <div className="mb-1 text-slate-400">角色文件</div>
          <div className="break-all rounded-md bg-slate-50 px-2 py-1.5 font-mono text-slate-600">
            {agent.roleFile}
          </div>
        </div>

        <div>
          <div className="mb-1 text-slate-400">被哪里调用</div>
          <div className="space-y-1">
            {agent.invokedBy.map((source) => (
              <div className="rounded-md bg-slate-50 px-2 py-1.5 font-mono text-slate-600" key={source}>
                {source}
              </div>
            ))}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <div className="mb-1 text-slate-400">可以执行到哪里</div>
            <div className="flex flex-wrap gap-1.5">
              {agent.canExecute.map((scope) => (
                <Badge key={scope} variant="blue">
                  {scope}
                </Badge>
              ))}
            </div>
          </div>
          <div>
            <div className="mb-1 text-slate-400">输出证据</div>
            <div className="flex flex-wrap gap-1.5">
              {agent.evidence.map((item) => (
                <Badge key={item} variant="default">
                  {item}
                </Badge>
              ))}
            </div>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <div className="mb-1 text-slate-400">可读空间</div>
            <div className="flex flex-wrap gap-1.5">
              {agent.readableSpaces.map((space) => (
                <Badge key={space} variant="cyan">
                  {space}
                </Badge>
              ))}
            </div>
          </div>
          <div>
            <div className="mb-1 text-slate-400">可写边界</div>
            <div className="flex flex-wrap gap-1.5">
              {agent.writableSpaces.map((space) => (
                <Badge key={space} variant="amber">
                  {space}
                </Badge>
              ))}
            </div>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <div className="mb-1 text-slate-400">允许 MCP 工具</div>
            <div className="flex flex-wrap gap-1.5">
              {agent.allowedTools.map((tool) => (
                <Badge key={tool} variant="default">
                  {tool}
                </Badge>
              ))}
            </div>
          </div>
          <div>
            <div className="mb-1 text-slate-400">最近运行</div>
            <div className="rounded-md bg-slate-50 px-2 py-1.5 text-slate-600">{agent.lastRun}</div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 rounded-md border border-amber-100 bg-amber-50 px-2 py-2">
          <span className="text-xs font-medium text-amber-800">{agent.writePolicy}</span>
        </div>
      </div>
    </article>
  );
}

export function AgentsPanel() {
  return (
    <section className="flex min-h-0 flex-col bg-white">
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5">
        <div className="mx-auto max-w-5xl space-y-5">
          <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3">
            <p className="text-sm text-amber-800">
              <span className="font-medium">v1 only:</span> 这里展示 agent 资产、调用来源和执行边界，不直接运行 Agent runtime。真正执行仍通过项目的 agent runner 或当前协作会话触发。
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Agent 资产</h2>
              <p className="mt-1 text-sm leading-6 text-slate-500">
                这台机器上的 agency-agents 会被不同 code agent 调用。Cortex 只展示绑定关系、调用入口和执行边界，避免把个人数据交给不可见的工具链。
              </p>
            </div>
            <Badge variant="cyan">agency-agents</Badge>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            {CODE_AGENT_STATUS.map((item) => (
              <article className="rounded-md border border-slate-200 bg-slate-50 p-3" key={item.name}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-slate-900">{item.name}</span>
                  <Badge variant={item.variant}>{item.name === "Kimi Code" ? "未绑定" : "已识别"}</Badge>
                </div>
                <p className="mt-2 text-xs leading-5 text-slate-500">{item.description}</p>
              </article>
            ))}
          </div>

          <div className="grid gap-3 xl:grid-cols-2">
            {AGENT_ASSETS.map((agent) => (
              <AgentCard agent={agent} key={agent.id} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
