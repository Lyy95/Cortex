"""CLI 入口。

用法:
  python -m agents feat-002                         # 运行完整流水线
  python -m agents --agent planner feat-002         # 单独运行某个 Agent
  python -m agents --dry-run feat-002               # 只打印 prompt，不执行
  python -m agents --list                           # 列出所有 Agent 和当前模型配置
"""
from __future__ import annotations

import argparse
import asyncio
import sys

from .config import AGENTS, MODEL_MAP, EFFORT_MAP
from .definitions import DEFINITION_FACTORIES
from .orchestrator import run_pipeline, run_single_agent


def _list_agents() -> None:
    print("Cortex Agent 系统\n")
    print(f"{'Agent':<22} {'模型':<35} {'Effort':<8} {'MaxTurns':<10}")
    print("-" * 80)
    for name, cfg in AGENTS.items():
        print(f"{name:<22} {cfg.model:<35} {cfg.effort:<8} {cfg.max_turns:<10}")
    print()
    print("模型配置在 agents/config.py 的 MODEL_MAP 中修改")


def _dry_run(agent_name: str | None, feature_id: str) -> None:
    from .roles import build_prompt

    if agent_name:
        cfg = AGENTS.get(agent_name)
        if not cfg:
            print(f"未知 Agent: {agent_name}")
            sys.exit(1)
        prompt = build_prompt(cfg, feature_id)
        print(f"=== {agent_name} prompt ({len(prompt)} chars) ===\n")
        print(prompt[:3000])
        if len(prompt) > 3000:
            print(f"\n... (截断，完整 {len(prompt)} 字符)")
    else:
        for name, cfg in AGENTS.items():
            prompt = build_prompt(cfg, feature_id)
            print(f"=== {name}: {len(prompt)} chars ===")
        print("\n所有 prompt 构造正常")


async def _main() -> None:
    parser = argparse.ArgumentParser(
        prog="cortex-agents",
        description="Cortex Multi-Agent 开发流水线",
    )
    parser.add_argument("feature_id", nargs="?", help="功能 ID，例如 feat-002")
    parser.add_argument("--agent", "-a", help="单独运行某个 Agent")
    parser.add_argument("--dry-run", "-d", action="store_true", help="只打印 prompt，不执行")
    parser.add_argument("--list", "-l", action="store_true", help="列出所有 Agent 配置")

    args = parser.parse_args()

    if args.list:
        _list_agents()
        return

    if not args.feature_id:
        parser.print_help()
        sys.exit(1)

    if args.dry_run:
        _dry_run(args.agent, args.feature_id)
        return

    if args.agent:
        result = await run_single_agent(args.agent, args.feature_id)
        print(result)
    else:
        success = await run_pipeline(args.feature_id)
        sys.exit(0 if success else 1)


def main() -> None:
    asyncio.run(_main())


if __name__ == "__main__":
    main()
