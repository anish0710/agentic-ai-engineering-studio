export default {
  summary:
    'Turn the Level 7 eval suite into automated DeepEval tests that run like unit tests, score RAG (faithfulness, answer relevancy, contextual precision) and agent behaviour (tool selection, task completion, step efficiency), fail the build when a metric drops below its baseline-derived threshold, and log every gated run to MLflow.',
  difficulty: 'advanced',
  estMinutes: 120,
  whyInterviewersAsk: [
    '"How do you stop a prompt change from breaking production?" is one of the most common LLMOps questions.',
    'It tests whether you understand LLM-as-judge metrics, their noise, and how to set thresholds that are neither flaky nor toothless.',
    'Cost and speed of evals in CI is a real engineering trade-off interviewers like to probe.',
    'It shows you treat prompts, models and retrieval settings with the same rigour as code.',
  ],
  keyTerms: [
    { term: 'Release gate', definition: 'An automated check in CI that must pass before a change can be merged or deployed; here, the eval suite.' },
    { term: 'DeepEval', definition: 'An open-source LLM evaluation framework with pytest-style tests (`assert_test`, `deepeval test run`) and ready-made RAG, agent and G-Eval metrics.' },
    { term: 'LLMTestCase', definition: 'One evaluated example: input, actual_output, and optionally expected_output, retrieval_context, tools_called, expected_tools.' },
    { term: 'Faithfulness', definition: 'Share of claims in the answer that are supported by the retrieved context. Low = hallucination.' },
    { term: 'Contextual precision', definition: 'Whether the relevant retrieved chunks are ranked above irrelevant ones, judged against the expected output.' },
    { term: 'Tool correctness', definition: 'Whether the agent called the expected tools (optionally with the expected arguments/order).' },
    { term: 'Tolerance band', definition: 'An allowed drop below baseline (e.g. 0.03) that absorbs run-to-run noise before the gate fails.' },
    { term: 'Golden', definition: 'A reviewed dataset entry (input + expected output/context) that test cases are built from.' },
  ],
  concept: {
    analogy:
      'A unit test is a **ruler**: the part is 10.0 mm or it is not. An eval gate is a **tasting panel**: judges score dishes from 0 to 1, scores wobble a bit between tastings, and you only reject a new recipe if it scores clearly worse than tonight\'s menu on the dishes that matter. You keep the panel small and quick for every recipe tweak, and do the full banquet tasting before opening night.',
    plain:
      'Your Level 7 eval set becomes a test file. CI runs your RAG app and agent on each case, scores the outputs with metrics (many of them use an LLM as a judge), compares the scores with the baseline you recorded, and fails the build if any metric drops too far. Because scores are noisy, you use tolerance bands and repeats. Because evals cost money and time, you run a small subset on every pull request and the full suite before release. And a prompt or model change goes through exactly the same gate as a code change.',
    precise:
      'DeepEval models each example as an `LLMTestCase`; metrics such as `FaithfulnessMetric`, `AnswerRelevancyMetric`, `ContextualPrecisionMetric`, `ToolCorrectnessMetric` and custom `GEval` criteria compute a score in [0, 1] with a reason, using a configurable judge model. `assert_test(case, metrics)` raises if any metric is below its `threshold`, so `deepeval test run` (a pytest wrapper) or plain `pytest` fails. A robust gate aggregates per-metric means over the suite, compares each to `baseline − tolerance`, optionally repeats borderline runs, and logs the result (and the release manifest) to MLflow so the metric history is attributable to releases.',
    internals: [
      {
        heading: '1. Metrics for each app',
        body:
          '| App | Metric | What it catches | Needs |\n|---|---|---|---|\n| RAG | Faithfulness | hallucinated claims | actual_output, retrieval_context |\n| RAG | Answer relevancy | rambling or off-topic answers | input, actual_output |\n| RAG | Contextual precision | retriever/reranker ranking regressions | expected_output, retrieval_context |\n| Agent | Tool correctness | wrong or missing tool calls | tools_called, expected_tools |\n| Agent | Task completion | the user\'s goal not achieved | input, actual_output (+ tools) |\n| Agent | Step efficiency | loops, redundant calls | step count vs expected max |\n\nAdd cheap deterministic checks too: JSON schema validity, citation present, refusal when the answer is not in the docs, latency and token budgets.',
      },
      {
        heading: '2. Thresholds from the baseline, per metric',
        body:
          'Do not invent a global 0.7. Run the baseline (M10.3), then set `threshold = baseline_mean − tolerance` **per metric**, where the tolerance is about 2× the standard deviation you saw across repeated baseline runs. Also keep a few **critical cases** (legal, refunds, safety) that must pass individually regardless of the average.\n\n```json\n{"faithfulness": {"baseline": 0.91, "tolerance": 0.03},\n "answer_relevancy": {"baseline": 0.88, "tolerance": 0.04},\n "contextual_precision": {"baseline": 0.80, "tolerance": 0.05}}\n```',
      },
      {
        heading: '3. Handling non-determinism',
        body:
          '- Fix sampling where the task allows: `temperature=0` (or low), a `seed` where the provider supports it, a pinned judge model.\n- Aggregate over many cases; single-case scores are noisy.\n- Repeat runs (e.g. 3×) for the full suite or when a metric lands inside the band, and gate on the mean.\n- Use tolerance bands, not exact baselines.\n- Cache model outputs per (input, release) so re-running the judge does not re-generate answers.',
      },
      {
        heading: '4. Fast subset vs full suite',
        body:
          '| When | What runs | Size | Time/cost |\n|---|---|---|---|\n| Every PR push | smoke subset (critical + stratified sample) | 20–40 cases | 1–3 min, cents |\n| Merge to main / pre-release | full suite, 3 repeats | 200–1000 cases | 10–30 min, dollars |\n| Nightly | full suite on current prod + provider snapshot check | full | catches silent changes |\n\nTag cases with `smoke` in the dataset and select them with a pytest marker or an env var.',
      },
      {
        heading: '5. Reviewed synthetic cases',
        body:
          'DeepEval\'s `Synthesizer` can generate goldens from your documents (questions + expected answers + source context). They expand coverage quickly but contain wrong or trivial items, so write them to a **pending** folder, have a person accept/edit/reject each one, and only then merge them into the next dataset version.',
      },
      {
        heading: '6. Everything passes the same gate',
        body:
          'A prompt label move, a model snapshot bump, a top-k change, a reranker swap and an index rebuild are all releases. In practice: prompts referenced by version in config, so changing them is a PR; registry promotions triggered by a CI job that runs the gate first; and a nightly job that re-runs the suite against production to catch changes that bypassed CI.',
      },
    ],
  },
  animations: [
    {
      title: 'A weakened prompt meets the eval gate',
      nodes: [
        { id: 'pr', label: 'Pull request', sub: 'prompt v8', icon: 'git' },
        { id: 'ci', label: 'CI runner', icon: 'server' },
        { id: 'app', label: 'App under test', icon: 'code' },
        { id: 'judge', label: 'Judge model', sub: 'DeepEval metrics', icon: 'llm' },
        { id: 'gate', label: 'Gate', sub: 'thresholds', icon: 'shield' },
        { id: 'mlflow', label: 'MLflow', icon: 'chart' },
      ],
      steps: [
        { from: 'pr', to: 'ci', label: 'Push: config points to rag-system v8', detail: 'v8 removed "answer only from the context". No Python changed, but the config diff triggers the pipeline.' },
        { from: 'ci', to: 'ci', label: 'Unit tests pass', detail: 'Deterministic tests pass because nothing structural broke. That is exactly why unit tests alone are not enough.' },
        { from: 'ci', to: 'app', label: 'Run smoke subset', detail: 'The app answers 30 tagged cases using v8 with temperature 0 and the pinned model.' },
        { from: 'app', to: 'judge', label: 'Score each case', detail: 'Faithfulness, answer relevancy and contextual precision are computed with a pinned judge model.' },
        { from: 'judge', to: 'gate', label: 'Aggregate per metric', detail: 'faithfulness 0.79 vs threshold 0.88 (baseline 0.91 − 0.03). Relevancy is fine.' },
        { from: 'gate', to: 'mlflow', label: 'Log gated run', detail: 'Scores, thresholds, release manifest and failing cases are logged, so metric history shows which release moved it.' },
        { from: 'gate', to: 'pr', label: 'FAIL: faithfulness', detail: 'The check fails with a report listing the metric, the delta and the five worst cases with judge reasons. The prompt never reaches production.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'RAG eval suite as DeepEval tests',
      language: 'python',
      code: `# uv add --dev deepeval pytest
# tests/evals/test_rag.py   run:  uv run deepeval test run tests/evals/test_rag.py
#                            or:  uv run pytest tests/evals/test_rag.py
import json
import os
from pathlib import Path

import pytest
from deepeval import assert_test
from deepeval.metrics import AnswerRelevancyMetric, ContextualPrecisionMetric, FaithfulnessMetric
from deepeval.test_case import LLMTestCase

from app.rag import answer   # answer(question) -> {"answer": str, "contexts": list[str]}

JUDGE = os.getenv("EVAL_JUDGE_MODEL", "gpt-4.1-mini")   # pin the judge too
SUBSET = os.getenv("EVAL_SUBSET", "smoke")               # smoke | full
CASES = [json.loads(l) for l in Path("evals/rag_v5.jsonl").read_text().splitlines() if l.strip()]
if SUBSET == "smoke":
    CASES = [c for c in CASES if "smoke" in c.get("tags", [])]

# Only "critical" cases are asserted one by one; averages are gated in gate.py.
CRITICAL = [c for c in CASES if "critical" in c.get("tags", [])]


@pytest.mark.parametrize("case", CRITICAL, ids=lambda c: c["id"])
def test_critical_rag_case(case):
    out = answer(case["question"])
    test_case = LLMTestCase(
        input=case["question"],
        actual_output=out["answer"],
        expected_output=case["expected"],
        retrieval_context=out["contexts"],
    )
    assert_test(test_case, [
        FaithfulnessMetric(threshold=0.9, model=JUDGE, include_reason=True),
        AnswerRelevancyMetric(threshold=0.8, model=JUDGE),
        ContextualPrecisionMetric(threshold=0.7, model=JUDGE),
    ])`,
      explanation:
        '`assert_test` raises when any metric is under its threshold, which pytest reports as a normal failure with the judge\'s reason. Keep per-case assertions for the handful of cases that must never fail; gate the overall suite on per-metric **averages** (next example) so one noisy case does not block every PR. Metrics need `OPENAI_API_KEY` (or another configured judge) at runtime.',
      output: 'tests/evals/test_rag.py::test_critical_rag_case[refund-001] PASSED\ntests/evals/test_rag.py::test_critical_rag_case[legal-004] FAILED\n  Metric: Faithfulness (score: 0.5, threshold: 0.9)\n  Reason: The answer states a 30-day window that is not present in the retrieval context.',
    },
    {
      title: 'The aggregate gate: thresholds from baseline, repeats, MLflow logging',
      language: 'python',
      code: `# evals/gate.py   run:  uv run python -m evals.gate --subset smoke --repeats 1
import argparse
import json
import statistics
import sys
from pathlib import Path

import mlflow
from deepeval.metrics import AnswerRelevancyMetric, ContextualPrecisionMetric, FaithfulnessMetric
from deepeval.test_case import LLMTestCase

from app.config import get_config
from app.rag import answer

JUDGE = "gpt-4.1-mini"
BASELINE = json.loads(Path("evals/baseline_rag.json").read_text())
# {"faithfulness": {"baseline": 0.91, "tolerance": 0.03}, ...}


def make_metrics():
    return {
        "faithfulness": FaithfulnessMetric(model=JUDGE, async_mode=False),
        "answer_relevancy": AnswerRelevancyMetric(model=JUDGE, async_mode=False),
        "contextual_precision": ContextualPrecisionMetric(model=JUDGE, async_mode=False),
    }


def score_once(cases) -> tuple[dict, list]:
    per_metric = {name: [] for name in BASELINE}
    rows = []
    for case in cases:
        out = answer(case["question"])
        tc = LLMTestCase(input=case["question"], actual_output=out["answer"],
                         expected_output=case["expected"], retrieval_context=out["contexts"])
        row = {"id": case["id"]}
        for name, metric in make_metrics().items():
            metric.measure(tc)
            per_metric[name].append(metric.score)
            row[name], row[f"{name}_reason"] = metric.score, metric.reason
        rows.append(row)
    return {k: statistics.mean(v) for k, v in per_metric.items()}, rows


def main() -> int:
    p = argparse.ArgumentParser()
    p.add_argument("--subset", default="smoke")
    p.add_argument("--repeats", type=int, default=1)
    args = p.parse_args()

    cases = [json.loads(l) for l in open("evals/rag_v5.jsonl") if l.strip()]
    if args.subset == "smoke":
        cases = [c for c in cases if "smoke" in c.get("tags", [])]

    runs = [score_once(cases) for _ in range(args.repeats)]
    means = {m: statistics.mean(r[0][m] for r in runs) for m in BASELINE}
    rows = runs[-1][1]

    failures = []
    for metric, ref in BASELINE.items():
        threshold = ref["baseline"] - ref["tolerance"]
        status = "PASS" if means[metric] >= threshold else "FAIL"
        print(f"{status} {metric:22s} {means[metric]:.3f} (threshold {threshold:.3f}, baseline {ref['baseline']:.3f})")
        if status == "FAIL":
            failures.append(metric)
            worst = sorted(rows, key=lambda r: r[metric])[:3]
            for r in worst:
                print(f"     {r['id']}: {r[metric]:.2f} - {r[metric + '_reason']}")

    cfg = get_config()
    mlflow.set_experiment("rag-eval-gate")
    with mlflow.start_run(run_name=f"gate-{args.subset}"):
        mlflow.set_tags({"release": cfg.release, "gate": "fail" if failures else "pass", "subset": args.subset})
        mlflow.log_params({"model": cfg.model.id, "top_k": cfg.retrieval.top_k, "repeats": args.repeats, "n_cases": len(cases)})
        mlflow.log_metrics(means)
        mlflow.log_dict(cfg.model_dump(), "config.json")
        mlflow.log_dict({"rows": rows}, "cases.json")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())`,
      explanation:
        'This is the script CI calls. A non-zero exit code fails the job. Thresholds come from the recorded baseline minus a tolerance **per metric**, failures print the worst cases with judge reasons (the "clear report" a reviewer needs), and every gated run is logged to MLflow with the release tag, so the faithfulness chart over time shows exactly which release moved it. Use `--subset full --repeats 3` before release.',
      output: 'FAIL faithfulness           0.792 (threshold 0.880, baseline 0.910)\n     refund-003: 0.40 - The answer claims refunds are instant, which the context does not support.\n     legal-004: 0.50 - The 30-day window is not in the retrieval context.\n     ship-011: 0.60 - Two of five claims are unsupported.\nPASS answer_relevancy       0.871 (threshold 0.840, baseline 0.880)\nPASS contextual_precision   0.802 (threshold 0.750, baseline 0.800)',
    },
    {
      title: 'Agent metrics: tool selection, task completion and step efficiency',
      language: 'python',
      code: `# tests/evals/test_agent.py
import json
from pathlib import Path

import pytest
from deepeval import assert_test
from deepeval.metrics import GEval, ToolCorrectnessMetric
from deepeval.test_case import LLMTestCase, LLMTestCaseParams, ToolCall

from app.agent import run_agent   # -> {"output": str, "tool_calls": [{"name":..., "args":{...}}], "steps": int}

CASES = [json.loads(l) for l in Path("evals/agent_v3.jsonl").read_text().splitlines() if l.strip()]
# {"id": "order-007", "task": "Where is order 1042?", "expected_tools": ["get_order"], "max_steps": 3}

task_completion = GEval(
    name="Task completion",
    criteria="Did the actual output fully accomplish the user's task in the input, using facts from tool results, without asking unnecessary follow-ups?",
    evaluation_params=[LLMTestCaseParams.INPUT, LLMTestCaseParams.ACTUAL_OUTPUT],
    model="gpt-4.1-mini",
    threshold=0.7,
)


@pytest.mark.parametrize("case", CASES, ids=lambda c: c["id"])
def test_agent_case(case):
    result = run_agent(case["task"])

    # Step efficiency is deterministic: no judge needed.
    assert result["steps"] <= case["max_steps"], f"{result['steps']} steps > budget {case['max_steps']}"

    tc = LLMTestCase(
        input=case["task"],
        actual_output=result["output"],
        tools_called=[ToolCall(name=t["name"], input_parameters=t["args"]) for t in result["tool_calls"]],
        expected_tools=[ToolCall(name=n) for n in case["expected_tools"]],
    )
    assert_test(tc, [ToolCorrectnessMetric(threshold=1.0), task_completion])`,
      explanation:
        '`ToolCorrectnessMetric` compares called vs expected tools deterministically (no judge). Task completion is a `GEval` rubric judged by an LLM. Step efficiency is a plain assertion against a per-case budget, which also catches loops before they reach production. Record tool calls and step count in your agent\'s return value (or from its trace) so tests can see them.',
      output: 'test_agent_case[order-007] PASSED\ntest_agent_case[refund-012] FAILED  AssertionError: 9 steps > budget 4',
    },
    {
      title: 'Generate synthetic cases for human review',
      language: 'python',
      code: `# evals/synthesize.py   run: uv run python -m evals.synthesize
from deepeval.synthesizer import Synthesizer

synth = Synthesizer(model="gpt-4.1-mini")
goldens = synth.generate_goldens_from_docs(
    document_paths=["docs/refund-policy.md", "docs/shipping.md"],
    include_expected_output=True,
)
print(f"generated {len(goldens)} candidate goldens")

# Do NOT add these to the suite directly: write them for review first.
synth.save_as(file_type="json", directory="evals/pending_review")

for g in goldens[:2]:
    print("Q:", g.input)
    print("A:", g.expected_output)`,
      explanation:
        'Synthetic goldens fill gaps (rare topics, multi-hop questions) cheaply, but a fraction will be ambiguous, trivial or wrong. A reviewer accepts, edits or rejects each one from `pending_review/` and the accepted cases are appended to the next dataset version (`rag_v6.jsonl`). Unreviewed synthetic data in a gate means you are testing against the generator\'s mistakes.',
      output: 'generated 24 candidate goldens\nQ: If an item arrives damaged, how long do I have to request a refund?\nA: You must report damage within 48 hours of delivery to be eligible for a refund.',
    },
  ],
  gotchas: [
    { title: 'Gating on single-case scores', body: 'One noisy judge score should not block a PR. Gate on per-metric averages with tolerance, and assert individually only on a small critical set.' },
    { title: 'Unpinned judge model', body: 'If the judge model changes, all scores shift and the baseline becomes meaningless. Pin the judge and re-baseline deliberately when you change it.' },
    { title: 'Thresholds from thin air', body: 'A universal 0.7 is either flaky or toothless. Derive each threshold from the baseline and the noise you measured.' },
    { title: 'Prompts that bypass the gate', body: 'If someone can move the production label in the UI without running evals, the gate is decorative. Promote prompts through a CI job or restrict who can move labels.' },
    { title: 'Eval cost explosion', body: 'Full suite × 3 repeats × 3 judge metrics on every push gets expensive. Smoke subset on PRs, full suite on main/release, cache generated outputs.' },
    { title: 'Secrets in fork PRs', body: 'Eval jobs need API keys. GitHub does not expose secrets to `pull_request` runs from forks; run the gate on trusted branches or via a maintainer-approved workflow (M10.7).' },
  ],
  productionReality:
    '**Typical failure modes:** the gate is flaky so people start re-running until it passes (fix: tolerance + repeats); the gate passes but production regresses because the eval set no longer matches traffic (fix: feed production failures back, M10.9); a provider snapshot change is never gated because no PR happened (fix: nightly run against production config); judge costs balloon (fix: subset + caching + cheaper judge for smoke).\n\n**Diagnosing a failed gate:** read the worst cases and judge reasons first, then diff the release manifest vs baseline (prompt version, model id, top_k), and re-run just the failed cases 3× to rule out noise.',
  tradeoffs: [
    { option: 'LLM-as-judge metrics (DeepEval, Ragas)', pros: 'Measure semantic quality, no exact answers needed', cons: 'Cost, latency, noise, judge bias', useWhen: 'Faithfulness, relevance, task completion' },
    { option: 'Deterministic checks', pros: 'Free, fast, stable', cons: 'Only catch structural problems', useWhen: 'Schema validity, tool selection, step budgets, citations present' },
    { option: 'Human review', pros: 'Ground truth for nuanced quality', cons: 'Slow and expensive', useWhen: 'Calibrating judges, reviewing synthetic cases, release sign-off for big changes' },
  ],
  interview: [
    { level: 'basic', q: 'How do you prevent a prompt change from degrading production quality?', a: 'Treat it as a release: the prompt version is referenced in config, so changing it is a PR that runs the eval gate. The gate runs the eval suite (DeepEval metrics like faithfulness and answer relevancy), compares per-metric averages with baseline-derived thresholds, and fails the build with a report of the failing metric and worst cases. Only after passing is the production label moved.' },
    { level: 'basic', q: 'What metrics would you gate a RAG app on, and an agent?', a: 'RAG: faithfulness (hallucination), answer relevancy, contextual precision (retrieval ranking), plus deterministic checks like citation presence and refusal when the answer is not in the docs. Agent: tool correctness, task completion (G-Eval rubric) and step efficiency (steps vs budget), plus spend per task.' },
    { level: 'intermediate', q: 'How do you set thresholds?', a: 'Run the baseline several times to get mean and spread per metric. Threshold = baseline mean − tolerance, where tolerance is roughly two standard deviations of that spread. Separate thresholds per metric because noise differs. A small critical set is asserted case by case at a high bar.' },
    { level: 'intermediate', q: 'Your eval gate is flaky. What do you do?', a: 'Measure the noise: re-run the baseline 5× and look at the variance per metric. Then fix sources: temperature 0 / seeds for the app under test, pinned judge model, more cases in the subset, gate on means not individual cases, and repeat borderline runs. If a metric stays noisy, widen its tolerance or replace it with a more deterministic check. Never let people "re-run until green".' },
    { level: 'intermediate', q: 'How do you keep eval cost and time reasonable in CI?', a: 'A stratified smoke subset (critical + sampled cases, ~30) on every PR, the full suite with repeats on main and before release, and nightly runs against production. Cache app outputs per input and release, use a cheaper judge for smoke runs if calibrated against the main judge, and run cases concurrently within rate limits.' },
    { level: 'intermediate', q: 'How do you use synthetic test data safely?', a: 'Generate goldens from the docs with DeepEval\'s Synthesizer to cover gaps, but write them to a pending folder for human review. Reviewers fix or reject bad items, and accepted ones go into a new dataset version. Track which cases are synthetic so you can analyse them separately.' },
    { level: 'advanced', q: 'The provider announces a new model snapshot. Walk me through how your gate handles it.', a: 'Open a PR that changes only the model id in config. CI runs unit tests, then the full suite with repeats on both RAG and agent, logs to MLflow against the baseline, and reports per-metric deltas plus cost and latency. If it passes, staging deploys and we run online evals on staging traffic; production needs approval. If it fails, we either adjust the prompt for the new model (new prompt version, gated again) or stay pinned until the old snapshot is deprecated.' },
    { level: 'advanced', q: 'Your gate passed, yet users report worse answers after the release. How can that happen and what do you change?', a: 'The eval set does not cover what users now ask, the smoke subset missed the affected slice, the judge is blind to the failure type (e.g. tone, outdated info), or something changed outside the gated release (index rebuild, label moved in the UI, provider update). Fix: mine failing traces and feedback into new cases, add a metric or deterministic check for the failure type, run the full suite pre-release, and close the bypass paths.' },
    { level: 'advanced', q: 'Why log gated runs to MLflow if CI already shows pass/fail?', a: 'Pass/fail is a point in time; MLflow gives history. With release tags on every gated run you can chart faithfulness across months, see slow erosion that never crossed a threshold, attribute jumps to specific releases, and reopen a run\'s config and per-case outputs during an incident.' },
  ],
  quiz: [
    { q: 'Which DeepEval function makes a pytest test fail when a metric is below threshold?', options: ['evaluate_once', 'assert_test', 'metric.fail', 'check_case'], answer: 1, explain: '`assert_test(test_case, metrics)` raises on any failing metric.' },
    { q: 'Faithfulness primarily detects…', options: ['Slow responses', 'Claims not supported by retrieved context', 'Bad chunk ranking', 'Wrong tool calls'], answer: 1, explain: 'It checks whether answer claims are grounded in retrieval_context.' },
    { q: 'A sensible threshold for a metric is…', options: ['Always 0.7', 'The best score ever seen', 'Baseline mean minus a tolerance based on measured noise', 'Zero'], answer: 2, explain: 'Thresholds should be relative to the baseline and its noise.' },
    { q: 'What should run on every pull request?', options: ['Nothing; evals are too expensive', 'A fast smoke subset', 'The full suite 10 times', 'Only human review'], answer: 1, explain: 'Smoke subset per PR, full suite before release.' },
    { q: 'Which agent check needs no judge model?', options: ['Task completion via G-Eval', 'Answer relevancy', 'Tool correctness against expected tools', 'Faithfulness'], answer: 2, explain: 'Tool correctness compares tool names deterministically.' },
    { q: 'A change only moves the model id from one snapshot to another. Should it run the gate?', options: ['No, no code changed', 'Only if latency changes', 'Yes, model changes are releases', 'Only in production'], answer: 2, explain: 'Prompt, model and retrieval changes are gated exactly like code.' },
  ],
  cheatsheet: [
    { k: 'Test case', v: 'LLMTestCase(input, actual_output, expected_output, retrieval_context)' },
    { k: 'Assert', v: 'assert_test(tc, [FaithfulnessMetric(threshold=0.9)])' },
    { k: 'Run', v: 'deepeval test run tests/evals/  (or plain pytest)' },
    { k: 'RAG metrics', v: 'Faithfulness · AnswerRelevancy · ContextualPrecision' },
    { k: 'Agent metrics', v: 'ToolCorrectness · GEval task completion · steps ≤ budget' },
    { k: 'Threshold', v: 'baseline − tolerance (≈ 2σ of repeated baseline runs), per metric' },
    { k: 'Noise', v: 'temp 0, pinned judge, means over many cases, repeats, tolerance bands' },
    { k: 'Budget', v: 'smoke subset per PR · full suite ×3 pre-release · nightly vs prod' },
    { k: 'Synthetic', v: 'Synthesizer → pending_review/ → human accept → new dataset version' },
    { k: 'History', v: 'log every gated run to MLflow with release tag' },
  ],
  commonWrongAnswers: [
    { wrong: '"We run the evals manually before big releases."', right: 'Manual evals get skipped under pressure; the gate must be automatic and block the merge/deploy.' },
    { wrong: '"Temperature 0 makes the eval gate deterministic."', right: 'It reduces variance, but the judge and provider still add noise; use tolerance bands and aggregates.' },
  ],
  topicNotes: {
    'The eval suite as DeepEval tests':
      'Convert each Level 7 case into an `LLMTestCase` and score it with DeepEval metrics inside pytest. `assert_test` fails the test when a metric is under threshold, so `deepeval test run` or `pytest` in CI becomes the quality check.\n\n```python\nassert_test(LLMTestCase(input=q, actual_output=a, retrieval_context=ctx), [FaithfulnessMetric(threshold=0.9)])\n```',
    'RAG & agent metrics':
      'Score RAG on faithfulness (grounded claims), answer relevancy and contextual precision (good chunks ranked first). Score the agent on tool selection (`ToolCorrectnessMetric`), task completion (a G-Eval rubric) and step efficiency (steps vs a per-case budget).',
    'Per-metric thresholds':
      'For each metric set `threshold = baseline − tolerance` using the recorded baseline and its measured noise, and fail the build when the suite average drops below it. Print the failing metric, the delta and the worst cases so the report is actionable.',
    'Reviewed synthetic cases':
      'Use DeepEval\'s `Synthesizer.generate_goldens_from_docs` to propose new cases, save them for review, and let a person accept or fix each before it joins a new dataset version. Unreviewed synthetic cases put the generator\'s mistakes into your gate.',
    'Handling non-determinism':
      'Use low temperature and seeds where possible, pin the judge model, gate on averages over many cases, repeat runs for the full suite or borderline results, and allow a tolerance band. Never "re-run until green".',
    'Fast subset vs full suite':
      'Run a tagged smoke subset (critical + stratified sample) on every PR in a few minutes, and the full suite with repeats on main and before release. A nightly run against the production config catches changes that never went through a PR.',
    'Prompt & model changes gated too':
      'A prompt version bump, model snapshot change or retrieval tweak is a release. Reference them in config so they arrive as PRs, and promote registry labels only from a CI job that has run the gate.',
    'Gated runs logged in MLflow':
      'Log each gate run with its scores, thresholds, release tag, config and per-case outputs to an MLflow experiment. The metric history then shows which release moved quality, including slow drift that never tripped a threshold.',
  },
  videos: [
    { id: 'yKE7ui1A1UE', topic: 'Prompt & model changes gated too', note: 'CI/CD for AI applications: running evals as part of the pipeline.' },
    { id: 'Rsu-UZ1ZVZU', topic: 'RAG & agent metrics', note: 'Evaluating function calls and tool use (agent tool-selection metrics).' },
  ],
  practice: {
    title: 'Build a gate that blocks a bad prompt',
    steps: [
      'Tag 20–30 cases in your eval set as `smoke` and 3–5 as `critical`.',
      'Write `tests/evals/test_rag.py` with critical-case assertions and `evals/gate.py` with per-metric thresholds.',
      'Run the baseline 3× and fill `baseline_rag.json` with means and tolerances.',
      'Weaken the system prompt (remove the grounding instruction) and run the gate; confirm it fails on faithfulness with a clear report.',
      'Add agent tests for tool correctness and step budget.',
    ],
    stretch: ['Generate 20 synthetic goldens, review them, and measure how many you had to reject.'],
  },
};
