from __future__ import annotations

import json
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
from typing import TYPE_CHECKING

from sqlalchemy import delete, desc, func, or_, select

from api.v1.schemas import AgentWorkflowNodeInput
from core.config import settings
from core.exceptions import (
    AgentMemoryCandidateNotFoundError,
    AgentNotFoundError,
    AgentRunNotFoundError,
    AgentScenarioNotFoundError,
    AgentWorkflowNotFoundError,
)
from models.agent import (
    AgentAsset,
    AgentMemoryCandidate,
    AgentPermissionPolicy,
    AgentRun,
    AgentScenario,
    AgentScenarioStep,
    AgentWorkflow,
    AgentWorkflowEdge,
    AgentWorkflowNode,
)
from services import memory_service
from services.space_service import get_space

if TYPE_CHECKING:
    from sqlalchemy.ext.asyncio import AsyncSession

    from api.v1.schemas import (
        AgentRunCreate,
        AgentScenarioCreate,
        AgentWorkflowCreate,
        AgentWorkflowUpdate,
    )


@dataclass(frozen=True)
class AgentSeed:
    slug: str
    name: str
    description: str
    value_prop: str
    avatar: str
    icon_gradient: str
    source_type: str
    role_file_path: str | None
    bound_code_agent: str
    status: str
    categories: list[str]
    scenario_tags: list[str]
    input_types: list[str]
    output_types: list[str]
    readable_space_policy: str
    writable_space_policy: str
    allowed_mcp_tools: list[str]
    permission_notes: str
    fallback_summary: str


@dataclass(frozen=True)
class ScenarioStepSeed:
    agent_slug: str
    handoff_contract: str
    expected_output: str
    required: bool = True


@dataclass(frozen=True)
class ScenarioSeed:
    scenario_type: str
    name: str
    description: str
    default_input_sources: list[str]
    default_output_type: str
    memory_write_policy: str
    steps: list[ScenarioStepSeed]


AGENT_SEEDS: list[AgentSeed] = [
    AgentSeed(
        slug="planner",
        name="Planner",
        description="把模糊需求拆成 milestone、验收标准和可交接的工作计划。",
        value_prop="适合在开工前把目标、范围和验收标准讲清楚。",
        avatar="PL",
        icon_gradient="from-violet-500 via-fuchsia-400 to-rose-300 text-white",
        source_type="local-agency-agents",
        role_file_path="project-management/project-manager-senior.md",
        bound_code_agent="Claude Code",
        status="active",
        categories=["推荐", "系统"],
        scenario_tags=["development", "research", "project-management"],
        input_types=["需求", "feature id", "产品反馈"],
        output_types=["milestone plan", "acceptance criteria", "handoff"],
        readable_space_policy="默认只读取当前 Memory Space，可读取 project:cortex 的 PRD/SOP。",
        writable_space_policy="只写 artifacts/plan.md，不直接写长期记忆。",
        allowed_mcp_tools=["cortex.list_spaces", "cortex.get_recent"],
        permission_notes="规划输出如果需要沉淀，先生成候选记忆，用户确认后写入。",
        fallback_summary="Senior project manager agent for decomposing work into milestones.",
    ),
    AgentSeed(
        slug="frontend-generator",
        name="Frontend Generator",
        description="把产品需求落成 React/TypeScript 前端界面。",
        value_prop="适合把已经确定的信息架构、交互和视觉规范做成可用页面。",
        avatar="FE",
        icon_gradient="from-sky-400 via-cyan-300 to-emerald-300 text-slate-950",
        source_type="local-agency-agents",
        role_file_path="engineering/engineering-frontend-developer.md",
        bound_code_agent="Claude Code",
        status="active",
        categories=["推荐", "系统"],
        scenario_tags=["development", "writing"],
        input_types=["UI brief", "功能清单", "验收标准"],
        output_types=["React UI", "frontend tests", "visual states"],
        readable_space_policy="默认读取当前项目空间的 PRD、设计规范和最近反馈。",
        writable_space_policy="只写 frontend/src/，不写 Memory Space。",
        allowed_mcp_tools=["cortex.search", "cortex.get_recent"],
        permission_notes="前端实现证据可成为候选记忆，长期写入需确认。",
        fallback_summary="Frontend developer agent for React, TypeScript, and UI implementation.",
    ),
    AgentSeed(
        slug="backend-generator",
        name="Backend Generator",
        description="实现数据模型、service 层、API 和后端测试。",
        value_prop="适合把明确的数据资产设计变成可验证的后端能力。",
        avatar="BE",
        icon_gradient="from-indigo-500 via-blue-500 to-cyan-400 text-white",
        source_type="local-agency-agents",
        role_file_path="engineering/engineering-backend-architect.md",
        bound_code_agent="Claude Code",
        status="active",
        categories=["系统"],
        scenario_tags=["development"],
        input_types=["数据模型", "API spec", "验收标准"],
        output_types=["SQLAlchemy model", "service", "REST API", "pytest"],
        readable_space_policy="默认读取当前项目空间的架构约束和验收标准。",
        writable_space_policy="只写 backend/src/ 与 backend/tests/。",
        allowed_mcp_tools=["cortex.list_spaces", "cortex.get_recent"],
        permission_notes="不得绕过 service 层，不得跨 Memory Space 查询。",
        fallback_summary="Backend architect agent for APIs, data modeling, and services.",
    ),
    AgentSeed(
        slug="evaluator",
        name="Evaluator",
        description="独立做代码审查、风险识别和证据驱动验收。",
        value_prop="适合在交付前判断实现是否真的满足验收标准。",
        avatar="EV",
        icon_gradient="from-rose-400 via-red-400 to-amber-300 text-white",
        source_type="local-agency-agents",
        role_file_path="engineering/engineering-code-reviewer.md",
        bound_code_agent="Claude Code",
        status="active",
        categories=["系统"],
        scenario_tags=["development", "research"],
        input_types=["diff", "验收标准", "验证输出"],
        output_types=["PASS/FAIL", "review findings", "risk notes"],
        readable_space_policy="读取当前项目空间和本次实现证据。",
        writable_space_policy="只写 artifacts/feedback.md 与 artifacts/status.md。",
        allowed_mcp_tools=["cortex.search", "cortex.get_recent"],
        permission_notes="Evaluator 不能修改生产代码。",
        fallback_summary="Code reviewer agent for defects, risks, and missing tests.",
    ),
    AgentSeed(
        slug="qa",
        name="QA Agent",
        description="做端到端验证、现实检查和可复现证据收集。",
        value_prop="适合确认一个功能从用户路径上是否真的能跑通。",
        avatar="QA",
        icon_gradient="from-emerald-400 via-lime-300 to-yellow-300 text-slate-950",
        source_type="local-agency-agents",
        role_file_path="testing/testing-reality-checker.md",
        bound_code_agent="Claude Code",
        status="active",
        categories=["系统"],
        scenario_tags=["development", "research"],
        input_types=["feature build", "test target", "验收标准"],
        output_types=["QA verdict", "e2e report", "repro steps"],
        readable_space_policy="读取当前项目空间和测试证据。",
        writable_space_policy="只写 tests/e2e/ 与 artifacts/qa-report.md。",
        allowed_mcp_tools=["cortex.list_spaces", "cortex.search"],
        permission_notes="默认判定需要改进，除非证据足够。",
        fallback_summary="Reality-checking QA agent for end-to-end validation.",
    ),
    AgentSeed(
        slug="ui-designer",
        name="UI Designer",
        description="把产品定位转成布局、颜色、组件和体验规范。",
        value_prop="适合在前端实现前建立统一审美和交互方向。",
        avatar="UI",
        icon_gradient="from-amber-300 via-orange-400 to-pink-400 text-white",
        source_type="local-agency-agents",
        role_file_path="design/design-ui-designer.md",
        bound_code_agent="Claude Code",
        status="active",
        categories=["推荐", "系统"],
        scenario_tags=["development", "marketing", "writing"],
        input_types=["PRD", "用户反馈", "竞品参考"],
        output_types=["design brief", "layout rules", "visual QA"],
        readable_space_policy="读取当前项目空间的 PRD、设计规范和用户反馈。",
        writable_space_policy="只写设计说明或 artifacts，不直接改长期记忆。",
        allowed_mcp_tools=["cortex.search", "cortex.get_recent"],
        permission_notes="设计结论可以作为候选记忆等待确认。",
        fallback_summary="UI designer agent for product-grade visual and interaction design.",
    ),
    AgentSeed(
        slug="product-manager",
        name="Product Manager",
        description="梳理用户、场景、功能优先级和产品边界。",
        value_prop="适合把用户意图转成可执行的产品需求和功能清单。",
        avatar="PM",
        icon_gradient="from-blue-500 via-cyan-400 to-teal-300 text-white",
        source_type="local-agency-agents",
        role_file_path="product/product-manager.md",
        bound_code_agent="Codex",
        status="active",
        categories=["推荐", "个人"],
        scenario_tags=["research", "project-management", "writing"],
        input_types=["用户访谈", "产品想法", "业务约束"],
        output_types=["PRD", "user stories", "feature list"],
        readable_space_policy="默认读取当前 space 的产品记忆和用户反馈。",
        writable_space_policy="只生成候选记忆，不直接写入长期记忆。",
        allowed_mcp_tools=["cortex.search", "cortex.add_memory", "cortex.get_recent"],
        permission_notes="PRD 结论写入前必须选择目标 Memory Space。",
        fallback_summary="Product manager agent for requirements and prioritization.",
    ),
    AgentSeed(
        slug="researcher",
        name="Researcher",
        description="围绕问题收集证据、提炼结论并标记待验证假设。",
        value_prop="适合把资料阅读、证据对照和研究摘要沉淀成可复用资产。",
        avatar="RS",
        icon_gradient="from-purple-500 via-sky-400 to-emerald-300 text-white",
        source_type="local-agency-agents",
        role_file_path="product/product-trend-researcher.md",
        bound_code_agent="Kimi Code",
        status="active",
        categories=["推荐", "个人"],
        scenario_tags=["research", "marketing"],
        input_types=["研究问题", "网页资料", "文献片段"],
        output_types=["research brief", "evidence list", "open questions"],
        readable_space_policy="默认只读取当前研究或项目空间。",
        writable_space_policy="研究结论进入候选记忆，确认后写入目标空间。",
        allowed_mcp_tools=["cortex.search", "cortex.get_recent"],
        permission_notes="不允许默认跨客户、跨课题读取资料。",
        fallback_summary="Trend researcher agent for evidence gathering and synthesis.",
    ),
    AgentSeed(
        slug="writer",
        name="Writer",
        description="把零散材料改写成文章、报告、PRD 或交接文档。",
        value_prop="适合把已有记忆、风格偏好和项目资料组织成可交付文本。",
        avatar="WR",
        icon_gradient="from-cyan-500 via-blue-500 to-indigo-500 text-white",
        source_type="local-agency-agents",
        role_file_path="engineering/engineering-technical-writer.md",
        bound_code_agent="Codex",
        status="active",
        categories=["个人"],
        scenario_tags=["writing", "research", "project-management"],
        input_types=["笔记", "运行证据", "用户偏好"],
        output_types=["article", "report", "handoff", "docs"],
        readable_space_policy="读取当前 space 的资料和明确授权的个人风格偏好。",
        writable_space_policy="输出文稿不自动写入长期记忆。",
        allowed_mcp_tools=["cortex.search", "cortex.get_recent"],
        permission_notes="涉及个人画像或风格偏好时必须显式标注来源。",
        fallback_summary="Technical writer agent for docs, reports, and handoffs.",
    ),
    AgentSeed(
        slug="marketing-strategist",
        name="Marketing Strategist",
        description="把产品定位、渠道、内容角度和复盘指标组织起来。",
        value_prop="适合把市场营销工作从一次性灵感变成可复用流程。",
        avatar="MK",
        icon_gradient="from-pink-500 via-red-400 to-yellow-300 text-white",
        source_type="local-agency-agents",
        role_file_path="marketing/marketing-content-creator.md",
        bound_code_agent="Kimi Code",
        status="active",
        categories=["个人"],
        scenario_tags=["marketing", "writing"],
        input_types=["产品定位", "目标用户", "渠道反馈"],
        output_types=["content brief", "campaign angle", "retrospective"],
        readable_space_policy="读取当前产品或营销主题空间。",
        writable_space_policy="营销复盘可以生成候选记忆，确认后写入。",
        allowed_mcp_tools=["cortex.search", "cortex.add_memory"],
        permission_notes="不把营销假设自动写成长期事实。",
        fallback_summary="Marketing content agent for positioning and campaign ideas.",
    ),
]


SCENARIO_SEEDS: list[ScenarioSeed] = [
    ScenarioSeed(
        scenario_type="development",
        name="开发场景",
        description="把需求规划、前后端实现、评审和 QA 验证串成可追踪的开发流水线。",
        default_input_sources=["PRD", "feature_list.json", "artifacts/plan.md"],
        default_output_type="可验证的代码与验收证据",
        memory_write_policy="实现结论和踩坑只生成候选记忆，用户确认后写入项目空间。",
        steps=[
            ScenarioStepSeed("planner", "输出 milestone 与验收标准", "plan.md"),
            ScenarioStepSeed("frontend-generator", "按 UI brief 实现前端", "React UI + tests"),
            ScenarioStepSeed(
                "backend-generator",
                "实现模型、service 与 API",
                "backend code + pytest",
            ),
            ScenarioStepSeed("evaluator", "独立评审代码与证据", "PASS / FAIL"),
            ScenarioStepSeed("qa", "跑端到端验证", "QA report"),
        ],
    ),
    ScenarioSeed(
        scenario_type="research",
        name="研究场景",
        description="围绕问题拆解、证据收集、交叉验证和长期知识沉淀组织 Agent。",
        default_input_sources=["研究问题", "当前 space 资料", "外部资料摘要"],
        default_output_type="研究摘要与证据列表",
        memory_write_policy="可复用结论进入候选记忆，不自动污染长期记忆。",
        steps=[
            ScenarioStepSeed("planner", "拆解研究问题", "research plan"),
            ScenarioStepSeed("researcher", "收集证据并标记置信度", "evidence list"),
            ScenarioStepSeed("writer", "整合成研究摘要", "research brief"),
            ScenarioStepSeed("evaluator", "检查证据和结论是否匹配", "review notes", required=False),
        ],
    ),
    ScenarioSeed(
        scenario_type="marketing",
        name="市场营销场景",
        description="把产品定位、内容角度、渠道动作和复盘沉淀为个人增长资产。",
        default_input_sources=["产品定位", "目标用户", "渠道反馈"],
        default_output_type="campaign brief 与复盘结论",
        memory_write_policy="复盘结论必须确认后写入当前产品或主题空间。",
        steps=[
            ScenarioStepSeed("product-manager", "明确目标用户与价值主张", "positioning brief"),
            ScenarioStepSeed("marketing-strategist", "生成内容角度和渠道动作", "campaign angles"),
            ScenarioStepSeed("writer", "整理成可发布内容", "draft content"),
            ScenarioStepSeed("evaluator", "检查证据和风险", "review notes", required=False),
        ],
    ),
    ScenarioSeed(
        scenario_type="writing",
        name="写作/知识整理",
        description="把零散记忆、证据和个人风格偏好组织成文章、报告或交接文档。",
        default_input_sources=["当前 space 记忆", "草稿", "风格偏好"],
        default_output_type="文章、报告或交接文档",
        memory_write_policy="写作输出不自动写记忆；提炼出的偏好或约定需确认。",
        steps=[
            ScenarioStepSeed("researcher", "补齐事实和证据", "evidence notes", required=False),
            ScenarioStepSeed("writer", "生成结构化文稿", "draft"),
            ScenarioStepSeed(
                "ui-designer",
                "必要时给出呈现建议",
                "presentation notes",
                required=False,
            ),
        ],
    ),
]


def _agency_root() -> Path:
    return Path(settings.agency_agents_path).expanduser()


def _role_file_summary(root: Path, relative_path: str | None, fallback: str) -> str:
    if relative_path is None:
        return fallback
    path = root / relative_path
    if not path.exists():
        return fallback
    try:
        lines = path.read_text(encoding="utf-8").splitlines()
    except OSError:
        return fallback
    useful: list[str] = []
    for line in lines:
        stripped = line.strip().strip("#").strip()
        if not stripped or stripped in {"---", "```"}:
            continue
        useful.append(stripped)
        if len(useful) == 4:
            break
    return " ".join(useful)[:500] or fallback


def read_role_file_excerpt(agent: AgentAsset, max_chars: int = 1400) -> str | None:
    if agent.role_file_path is None:
        return None

    source_root = Path(agent.source_path).expanduser() if agent.source_path else _agency_root()
    path = source_root / agent.role_file_path
    if not path.exists():
        return None

    try:
        content = path.read_text(encoding="utf-8")
    except OSError:
        return None

    stripped = content.strip()
    if not stripped:
        return None
    return stripped[:max_chars]


async def _agent_count(session: AsyncSession) -> int:
    result = await session.execute(select(func.count()).select_from(AgentAsset))
    return int(result.scalar_one())


async def _get_agent_by_slug(session: AsyncSession, slug: str) -> AgentAsset | None:
    result = await session.execute(select(AgentAsset).where(AgentAsset.slug == slug))
    return result.scalar_one_or_none()


async def _get_policy(
    session: AsyncSession,
    agent_id: str,
) -> AgentPermissionPolicy | None:
    result = await session.execute(
        select(AgentPermissionPolicy).where(AgentPermissionPolicy.agent_id == agent_id)
    )
    return result.scalar_one_or_none()


async def _ensure_seeded(session: AsyncSession) -> None:
    if await _agent_count(session) == 0:
        await sync_local_agents(session)


async def sync_local_agents(session: AsyncSession) -> list[AgentAsset]:
    root = _agency_root()
    agent_by_slug: dict[str, AgentAsset] = {}

    for seed in AGENT_SEEDS:
        summary = _role_file_summary(root, seed.role_file_path, seed.fallback_summary)
        source_path = str(root) if seed.source_type == "local-agency-agents" else None
        existing = await _get_agent_by_slug(session, seed.slug)
        if existing is None:
            agent = AgentAsset(
                slug=seed.slug,
                name=seed.name,
                description=seed.description,
                value_prop=seed.value_prop,
                avatar=seed.avatar,
                icon_gradient=seed.icon_gradient,
                source_type=seed.source_type,
                source_path=source_path,
                role_file_path=seed.role_file_path,
                role_file_summary=summary,
                bound_code_agent=seed.bound_code_agent,
                status=seed.status,
                categories=seed.categories,
                scenario_tags=seed.scenario_tags,
                input_types=seed.input_types,
                output_types=seed.output_types,
            )
            session.add(agent)
            await session.flush()
        else:
            agent = existing
            agent.name = seed.name
            agent.description = seed.description
            agent.value_prop = seed.value_prop
            agent.avatar = seed.avatar
            agent.icon_gradient = seed.icon_gradient
            agent.source_type = seed.source_type
            agent.source_path = source_path
            agent.role_file_path = seed.role_file_path
            agent.role_file_summary = summary
            agent.bound_code_agent = seed.bound_code_agent
            agent.status = seed.status
            agent.categories = seed.categories
            agent.scenario_tags = seed.scenario_tags
            agent.input_types = seed.input_types
            agent.output_types = seed.output_types
            agent.updated_at = datetime.now(UTC)

        policy = await _get_policy(session, agent.id)
        if policy is None:
            session.add(
                AgentPermissionPolicy(
                    agent_id=agent.id,
                    readable_space_policy=seed.readable_space_policy,
                    writable_space_policy=seed.writable_space_policy,
                    allowed_mcp_tools=seed.allowed_mcp_tools,
                    requires_memory_confirmation=True,
                    cross_space_read_allowed=False,
                    notes=seed.permission_notes,
                )
            )
        else:
            policy.readable_space_policy = seed.readable_space_policy
            policy.writable_space_policy = seed.writable_space_policy
            policy.allowed_mcp_tools = seed.allowed_mcp_tools
            policy.requires_memory_confirmation = True
            policy.cross_space_read_allowed = False
            policy.notes = seed.permission_notes

        agent_by_slug[seed.slug] = agent

    for scenario_seed in SCENARIO_SEEDS:
        result = await session.execute(
            select(AgentScenario).where(
                AgentScenario.scenario_type == scenario_seed.scenario_type,
                AgentScenario.is_system_preset.is_(True),
            )
        )
        scenario = result.scalar_one_or_none()
        if scenario is None:
            scenario = AgentScenario(
                name=scenario_seed.name,
                description=scenario_seed.description,
                scenario_type=scenario_seed.scenario_type,
                is_system_preset=True,
                default_input_sources=scenario_seed.default_input_sources,
                default_output_type=scenario_seed.default_output_type,
                memory_write_policy=scenario_seed.memory_write_policy,
            )
            session.add(scenario)
            await session.flush()
        else:
            scenario.name = scenario_seed.name
            scenario.description = scenario_seed.description
            scenario.default_input_sources = scenario_seed.default_input_sources
            scenario.default_output_type = scenario_seed.default_output_type
            scenario.memory_write_policy = scenario_seed.memory_write_policy
            scenario.updated_at = datetime.now(UTC)

        await session.execute(
            delete(AgentScenarioStep).where(AgentScenarioStep.scenario_id == scenario.id)
        )
        for index, step in enumerate(scenario_seed.steps, start=1):
            agent = agent_by_slug[step.agent_slug]
            session.add(
                AgentScenarioStep(
                    scenario_id=scenario.id,
                    agent_id=agent.id,
                    step_order=index,
                    handoff_contract=step.handoff_contract,
                    expected_output=step.expected_output,
                    required=step.required,
                )
            )

    await session.commit()
    return await list_agents(session, ensure_seeded=False)


async def list_agents(
    session: AsyncSession,
    scenario_type: str | None = None,
    status: str | None = None,
    bound_code_agent: str | None = None,
    source_type: str | None = None,
    output_type: str | None = None,
    ensure_seeded: bool = True,
) -> list[AgentAsset]:
    if ensure_seeded:
        await _ensure_seeded(session)

    stmt = select(AgentAsset).order_by(AgentAsset.name)
    if status is not None:
        stmt = stmt.where(AgentAsset.status == status)
    if bound_code_agent is not None:
        stmt = stmt.where(AgentAsset.bound_code_agent == bound_code_agent)
    if source_type is not None:
        stmt = stmt.where(AgentAsset.source_type == source_type)
    result = await session.execute(stmt)
    agents = list(result.scalars().all())

    if scenario_type is not None:
        scenario_agent_ids = await _agent_ids_for_scenario_type(session, scenario_type)
        agents = [
            agent
            for agent in agents
            if agent.id in scenario_agent_ids or scenario_type in agent.scenario_tags
        ]

    if output_type is not None:
        output_query = output_type.lower()
        agents = [
            agent
            for agent in agents
            if any(output_query in item.lower() for item in agent.output_types)
        ]

    return agents


async def get_agent(session: AsyncSession, agent_id: str) -> AgentAsset:
    await _ensure_seeded(session)
    result = await session.execute(
        select(AgentAsset).where(or_(AgentAsset.id == agent_id, AgentAsset.slug == agent_id))
    )
    agent = result.scalar_one_or_none()
    if agent is None:
        raise AgentNotFoundError(agent_id)
    return agent


async def get_agent_permission(
    session: AsyncSession,
    agent_id: str,
) -> AgentPermissionPolicy | None:
    return await _get_policy(session, agent_id)


async def list_scenarios(session: AsyncSession) -> list[AgentScenario]:
    await _ensure_seeded(session)
    result = await session.execute(
        select(AgentScenario).order_by(
            AgentScenario.is_system_preset.desc(),
            AgentScenario.created_at,
        )
    )
    return list(result.scalars().all())


async def get_scenario(session: AsyncSession, scenario_id: str) -> AgentScenario:
    await _ensure_seeded(session)
    result = await session.execute(select(AgentScenario).where(AgentScenario.id == scenario_id))
    scenario = result.scalar_one_or_none()
    if scenario is None:
        raise AgentScenarioNotFoundError(scenario_id)
    return scenario


async def list_scenario_steps(
    session: AsyncSession,
    scenario_id: str,
) -> list[AgentScenarioStep]:
    result = await session.execute(
        select(AgentScenarioStep)
        .where(AgentScenarioStep.scenario_id == scenario_id)
        .order_by(AgentScenarioStep.step_order)
    )
    return list(result.scalars().all())


async def create_scenario(
    session: AsyncSession,
    data: AgentScenarioCreate,
) -> AgentScenario:
    if data.owner_space_id is not None:
        await get_space(session, data.owner_space_id)

    agents = [await get_agent(session, agent_id) for agent_id in data.agent_ids]
    scenario = AgentScenario(
        name=data.name,
        description=data.description,
        scenario_type=data.scenario_type,
        owner_space_id=data.owner_space_id,
        is_system_preset=False,
        default_input_sources=data.default_input_sources,
        default_output_type=data.default_output_type,
        memory_write_policy=data.memory_write_policy,
    )
    session.add(scenario)
    await session.flush()

    for index, agent in enumerate(agents, start=1):
        session.add(
            AgentScenarioStep(
                scenario_id=scenario.id,
                agent_id=agent.id,
                step_order=index,
                handoff_contract=f"{agent.name} 输出交接给下一步",
                expected_output=", ".join(agent.output_types),
                required=True,
            )
        )

    await session.commit()
    await session.refresh(scenario)
    return scenario


async def _workflow_count_for_scenario(session: AsyncSession, scenario_id: str) -> int:
    result = await session.execute(
        select(func.count())
        .select_from(AgentWorkflow)
        .where(AgentWorkflow.scenario_id == scenario_id)
    )
    return int(result.scalar_one())


async def _agent_default_policy(
    session: AsyncSession,
    agent_id: str,
) -> tuple[str, str, str]:
    policy = await get_agent_permission(session, agent_id)
    readable = policy.readable_space_policy if policy else "默认只读取当前 Memory Space"
    writable = (
        policy.writable_space_policy
        if policy
        else "只生成候选记忆，确认后写入目标 Memory Space"
    )
    memory = "输出结论进入候选记忆，用户确认后写入目标 Memory Space"
    return readable, writable, memory


async def _replace_workflow_nodes(
    session: AsyncSession,
    workflow: AgentWorkflow,
    nodes: list[AgentWorkflowNodeInput],
) -> None:
    await session.execute(
        delete(AgentWorkflowEdge).where(AgentWorkflowEdge.workflow_id == workflow.id)
    )
    await session.execute(
        delete(AgentWorkflowNode).where(AgentWorkflowNode.workflow_id == workflow.id)
    )
    await session.flush()

    created_nodes: list[AgentWorkflowNode] = []
    for index, node_input in enumerate(sorted(nodes, key=lambda item: item.node_order), start=1):
        agent = await get_agent(session, node_input.agent_id)
        readable, writable, memory = await _agent_default_policy(session, agent.id)
        node = AgentWorkflowNode(
            workflow_id=workflow.id,
            agent_id=agent.id,
            node_order=index,
            x=node_input.x,
            y=node_input.y,
            input_contract=node_input.input_contract,
            output_contract=node_input.output_contract,
            readable_space_policy=node_input.readable_space_policy or readable,
            writable_space_policy=node_input.writable_space_policy or writable,
            memory_candidate_policy=node_input.memory_candidate_policy or memory,
            config=node_input.config,
        )
        session.add(node)
        await session.flush()
        created_nodes.append(node)

    for source, target in zip(created_nodes, created_nodes[1:], strict=False):
        session.add(
            AgentWorkflowEdge(
                workflow_id=workflow.id,
                source_node_id=source.id,
                target_node_id=target.id,
                handoff_contract=f"{source.output_contract} → {target.input_contract}",
            )
        )


async def _scenario_default_node_inputs(
    session: AsyncSession,
    scenario_id: str,
) -> list[AgentWorkflowNodeInput]:
    steps = await list_scenario_steps(session, scenario_id)
    nodes: list[AgentWorkflowNodeInput] = []
    for index, step in enumerate(steps, start=1):
        agent = await get_agent(session, step.agent_id)
        readable, writable, memory = await _agent_default_policy(session, agent.id)
        nodes.append(
            AgentWorkflowNodeInput(
                agent_id=agent.id,
                node_order=index,
                x=80 + (index - 1) * 220,
                y=120,
                input_contract=step.handoff_contract
                if index > 1
                else "接收用户输入、当前 Memory Space 和场景默认资料",
                output_contract=step.expected_output,
                readable_space_policy=readable,
                writable_space_policy=writable,
                memory_candidate_policy=memory,
                config={"source": "scenario_step", "required": step.required},
            )
        )
    return nodes


async def _ensure_default_workflow_for_scenario(
    session: AsyncSession,
    scenario: AgentScenario,
) -> None:
    if await _workflow_count_for_scenario(session, scenario.id) > 0:
        return
    nodes = await _scenario_default_node_inputs(session, scenario.id)
    workflow = AgentWorkflow(
        scenario_id=scenario.id,
        name=f"{scenario.name}默认工作流",
        description=f"由 {scenario.name} 的场景步骤生成的线性 Agent 编排。",
        layout_mode="linear",
        is_default=True,
        status="draft",
        memory_write_policy=scenario.memory_write_policy,
    )
    session.add(workflow)
    await session.flush()
    await _replace_workflow_nodes(session, workflow, nodes)
    await session.commit()


async def _ensure_default_workflows(session: AsyncSession) -> None:
    scenarios = await list_scenarios(session)
    for scenario in scenarios:
        await _ensure_default_workflow_for_scenario(session, scenario)


async def list_workflows(
    session: AsyncSession,
    scenario_id: str | None = None,
) -> list[AgentWorkflow]:
    await _ensure_default_workflows(session)
    stmt = select(AgentWorkflow).order_by(
        AgentWorkflow.is_default.desc(),
        AgentWorkflow.created_at,
    )
    if scenario_id is not None:
        await get_scenario(session, scenario_id)
        stmt = stmt.where(AgentWorkflow.scenario_id == scenario_id)
    result = await session.execute(stmt)
    return list(result.scalars().all())


async def get_workflow(session: AsyncSession, workflow_id: str) -> AgentWorkflow:
    await _ensure_default_workflows(session)
    result = await session.execute(select(AgentWorkflow).where(AgentWorkflow.id == workflow_id))
    workflow = result.scalar_one_or_none()
    if workflow is None:
        raise AgentWorkflowNotFoundError(workflow_id)
    return workflow


async def list_workflow_nodes(
    session: AsyncSession,
    workflow_id: str,
) -> list[AgentWorkflowNode]:
    result = await session.execute(
        select(AgentWorkflowNode)
        .where(AgentWorkflowNode.workflow_id == workflow_id)
        .order_by(AgentWorkflowNode.node_order)
    )
    return list(result.scalars().all())


async def list_workflow_edges(
    session: AsyncSession,
    workflow_id: str,
) -> list[AgentWorkflowEdge]:
    result = await session.execute(
        select(AgentWorkflowEdge).where(AgentWorkflowEdge.workflow_id == workflow_id)
    )
    return list(result.scalars().all())


async def create_workflow(
    session: AsyncSession,
    data: AgentWorkflowCreate,
) -> AgentWorkflow:
    scenario = await get_scenario(session, data.scenario_id)
    nodes = data.nodes or await _scenario_default_node_inputs(session, scenario.id)
    is_default = data.is_default or await _workflow_count_for_scenario(session, scenario.id) == 0
    if is_default:
        existing = await session.execute(
            select(AgentWorkflow).where(AgentWorkflow.scenario_id == scenario.id)
        )
        for workflow in existing.scalars().all():
            workflow.is_default = False

    workflow = AgentWorkflow(
        scenario_id=scenario.id,
        name=data.name,
        description=data.description,
        layout_mode=data.layout_mode,
        is_default=is_default,
        status=data.status,
        memory_write_policy=data.memory_write_policy,
    )
    session.add(workflow)
    await session.flush()
    await _replace_workflow_nodes(session, workflow, nodes)
    await session.commit()
    await session.refresh(workflow)
    return workflow


async def update_workflow(
    session: AsyncSession,
    workflow_id: str,
    data: AgentWorkflowUpdate,
) -> AgentWorkflow:
    workflow = await get_workflow(session, workflow_id)
    if data.name is not None:
        workflow.name = data.name
    if data.description is not None:
        workflow.description = data.description
    if data.layout_mode is not None:
        workflow.layout_mode = data.layout_mode
    if data.status is not None:
        workflow.status = data.status
    if data.memory_write_policy is not None:
        workflow.memory_write_policy = data.memory_write_policy
    if data.is_default is not None:
        workflow.is_default = data.is_default
        if data.is_default:
            result = await session.execute(
                select(AgentWorkflow).where(
                    AgentWorkflow.scenario_id == workflow.scenario_id,
                    AgentWorkflow.id != workflow.id,
                )
            )
            for other in result.scalars().all():
                other.is_default = False
    if data.nodes is not None:
        await _replace_workflow_nodes(session, workflow, data.nodes)
    workflow.updated_at = datetime.now(UTC)
    await session.commit()
    await session.refresh(workflow)
    return workflow


async def workflow_plan_steps(
    session: AsyncSession,
    workflow_id: str,
) -> list[dict[str, object]]:
    workflow = await get_workflow(session, workflow_id)
    nodes = await list_workflow_nodes(session, workflow.id)
    plan: list[dict[str, object]] = []
    for node in nodes:
        agent = await get_agent(session, node.agent_id)
        plan.append(
            {
                "step_order": node.node_order,
                "agent_id": agent.id,
                "agent_name": agent.name,
                "bound_code_agent": agent.bound_code_agent,
                "input_contract": node.input_contract,
                "output_contract": node.output_contract,
                "handoff_contract": node.output_contract,
                "readable_space_policy": node.readable_space_policy,
                "writable_space_policy": node.writable_space_policy,
                "memory_candidate_policy": node.memory_candidate_policy,
            }
        )
    return plan


async def _agent_ids_for_scenario_type(
    session: AsyncSession,
    scenario_type: str,
) -> set[str]:
    result = await session.execute(
        select(AgentScenario.id).where(AgentScenario.scenario_type == scenario_type)
    )
    scenario_ids = list(result.scalars().all())
    if not scenario_ids:
        return set()
    steps = await session.execute(
        select(AgentScenarioStep.agent_id).where(
            AgentScenarioStep.scenario_id.in_(scenario_ids)
        )
    )
    return set(steps.scalars().all())


async def create_agent_run(session: AsyncSession, data: AgentRunCreate) -> AgentRun:
    await get_space(session, data.space_id)
    agent = await get_agent(session, data.agent_id)
    if data.scenario_id is not None:
        await get_scenario(session, data.scenario_id)

    run = AgentRun(
        space_id=data.space_id,
        agent_id=agent.id,
        scenario_id=data.scenario_id,
        bound_code_agent=data.bound_code_agent,
        trigger_source=data.trigger_source,
        status=data.status,
        input_summary=data.input_summary,
        output_summary=data.output_summary,
        artifact_refs=data.artifact_refs,
        tool_call_refs=data.tool_call_refs,
        ended_at=data.ended_at,
        error_message=data.error_message,
    )
    session.add(run)
    await session.flush()

    for candidate in data.memory_candidates:
        await get_space(session, candidate.target_space_id)
        session.add(
            AgentMemoryCandidate(
                run_id=run.id,
                target_space_id=candidate.target_space_id,
                content=candidate.content,
                metadata_=candidate.metadata,
                tags=candidate.tags,
                confidence=candidate.confidence,
            )
        )

    await session.commit()
    await session.refresh(run)
    return run


async def get_agent_run(session: AsyncSession, run_id: str) -> AgentRun:
    result = await session.execute(select(AgentRun).where(AgentRun.id == run_id))
    run = result.scalar_one_or_none()
    if run is None:
        raise AgentRunNotFoundError(run_id)
    return run


async def list_agent_runs(
    session: AsyncSession,
    space_id: str | None = None,
    agent_id: str | None = None,
    scenario_id: str | None = None,
    limit: int = 20,
) -> list[AgentRun]:
    stmt = select(AgentRun).order_by(desc(AgentRun.started_at)).limit(limit)
    if space_id is not None:
        await get_space(session, space_id)
        stmt = stmt.where(AgentRun.space_id == space_id)
    if agent_id is not None:
        agent = await get_agent(session, agent_id)
        stmt = stmt.where(AgentRun.agent_id == agent.id)
    if scenario_id is not None:
        await get_scenario(session, scenario_id)
        stmt = stmt.where(AgentRun.scenario_id == scenario_id)
    result = await session.execute(stmt)
    return list(result.scalars().all())


async def get_memory_candidate(
    session: AsyncSession,
    candidate_id: str,
) -> AgentMemoryCandidate:
    result = await session.execute(
        select(AgentMemoryCandidate).where(AgentMemoryCandidate.id == candidate_id)
    )
    candidate = result.scalar_one_or_none()
    if candidate is None:
        raise AgentMemoryCandidateNotFoundError(candidate_id)
    return candidate


async def list_memory_candidates(
    session: AsyncSession,
    run_id: str | None = None,
    target_space_id: str | None = None,
    status: str | None = None,
) -> list[AgentMemoryCandidate]:
    stmt = select(AgentMemoryCandidate).order_by(desc(AgentMemoryCandidate.created_at))
    if run_id is not None:
        await get_agent_run(session, run_id)
        stmt = stmt.where(AgentMemoryCandidate.run_id == run_id)
    if target_space_id is not None:
        await get_space(session, target_space_id)
        stmt = stmt.where(AgentMemoryCandidate.target_space_id == target_space_id)
    if status is not None:
        stmt = stmt.where(AgentMemoryCandidate.status == status)
    result = await session.execute(stmt)
    return list(result.scalars().all())


async def accept_memory_candidate(
    session: AsyncSession,
    candidate_id: str,
) -> AgentMemoryCandidate:
    candidate = await get_memory_candidate(session, candidate_id)
    if candidate.status != "accepted":
        metadata: dict[str, object] = dict(candidate.metadata_ or {})
        metadata.update(
            {
                "source": "agent_memory_candidate",
                "candidate_id": candidate.id,
                "run_id": candidate.run_id,
            }
        )
        await memory_service.create_memory(
            session=session,
            space_id=candidate.target_space_id,
            content=candidate.content,
            metadata=json.dumps(metadata, ensure_ascii=False),
        )
        candidate.status = "accepted"
        candidate.reviewed_at = datetime.now(UTC)
        await session.commit()
        await session.refresh(candidate)
    return candidate


async def reject_memory_candidate(
    session: AsyncSession,
    candidate_id: str,
) -> AgentMemoryCandidate:
    candidate = await get_memory_candidate(session, candidate_id)
    candidate.status = "rejected"
    candidate.reviewed_at = datetime.now(UTC)
    await session.commit()
    await session.refresh(candidate)
    return candidate
