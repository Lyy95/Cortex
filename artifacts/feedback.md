# Evaluator 反馈
# 每次 Evaluator 运行后整体覆盖本文件（不累积历史）
# Evaluator 角色基于 agency-agents: code-reviewer + evidence-collector

verdict: PENDING
milestone: M0
时间：2026-05-24

## 我的验证方案（看代码前设计的）
（待 Evaluator 填写——必须在看代码之前就写好）

## 逐条验证结果
（待 Evaluator 填写——每条 acceptance_criteria → PASS 或 FAIL，附上证据）

## 命令输出摘要
（待 Evaluator 填写——关键验证命令的实际输出）

## verdict 理由
（待 Evaluator 填写）

## 修复建议（FAIL 时必填，给 Generator 看）
（待 Evaluator 填写——具体哪条没过，怎么修复）

---

### verdict 规则
- **PASS**：所有 acceptance_criteria 全部满足
- **FAIL**：任何一条不满足（必须给出具体修复建议）
- **HUMAN_NEEDED**：发现架构级问题、安全漏洞、或超出 milestone 范围的大问题
