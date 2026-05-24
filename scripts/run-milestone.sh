#!/bin/bash
set -euo pipefail

MILESTONE=${1:-"current"}
MAX_RETRIES=3
retry_count=0

echo "╔══════════════════════════════════════════════════╗"
echo "║  Cortex Harness | Milestone: $MILESTONE          "
echo "║  Max retries: $MAX_RETRIES                        "
echo "╚══════════════════════════════════════════════════╝"
echo ""

# Initialize environment
bash scripts/init.sh
echo ""

while [ $retry_count -lt $MAX_RETRIES ]; do
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    echo "  迭代 $((retry_count + 1)) / $MAX_RETRIES"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    echo ""

    echo ">>> Step 1: 在 Claude Code 新会话中运行对应 Generator"
    echo "    Generator prompt 模板见 AGENTS.md"
    echo ""
    read -p "    Generator 说完成后，按 Enter 继续... "
    echo ""

    echo ">>> Step 2: 在新的 Claude Code 会话中运行 Evaluator"
    echo "    Evaluator 必须在独立会话中运行（不共享 Generator 上下文）"
    echo ""
    read -p "    Evaluator 写完 feedback.md 后，按 Enter 继续... "
    echo ""

    # Read verdict
    if [ ! -f artifacts/feedback.md ]; then
        echo "ERROR: artifacts/feedback.md not found"
        exit 1
    fi

    VERDICT=$(grep "^verdict:" artifacts/feedback.md | head -1 | awk '{print $2}')
    echo "  Evaluator verdict: $VERDICT"
    echo ""

    if [ "$VERDICT" = "PASS" ]; then
        echo "  ✅ $MILESTONE PASS"
        echo ""
        git add . && git commit -m "milestone: $MILESTONE PASS"
        echo ""
        echo "  下一步："
        echo "    - 如果所有相关 milestone 已 PASS，运行 QA Agent"
        echo "    - 否则，继续下一个 milestone"
        break

    elif [ "$VERDICT" = "HUMAN_NEEDED" ]; then
        echo "  ⚠️  需要人工介入"
        echo "  详细原因见 artifacts/feedback.md"
        echo ""
        echo "  处理方式："
        echo "    - 架构级问题 → 让 Planner 重新规划"
        echo "    - 安全/隔离问题 → 升级到 AGENTS.md 成为永久约束"
        echo "    - 超出范围 → 新建 Milestone"
        exit 1

    else
        retry_count=$((retry_count + 1))
        echo "  ❌ FAIL（第 $retry_count 次）"
        echo "  详细修复建议见 artifacts/feedback.md"
        echo ""

        if [ $retry_count -lt $MAX_RETRIES ]; then
            echo "  >>> 将进行第 $((retry_count + 1)) 次迭代"
            echo "  >>> Generator 需要先读取 artifacts/feedback.md 中的修复建议"
        fi
    fi
done

if [ $retry_count -ge $MAX_RETRIES ]; then
    echo ""
    echo "  ⛔ 达到最大重试次数 ($MAX_RETRIES)，请人工介入"
    echo "  查看 artifacts/feedback.md 了解失败原因"
    exit 1
fi
