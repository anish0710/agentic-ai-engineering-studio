export default {
  summary:
    'Why "it looked fine when I tried it" is not a test strategy for LLM apps: how probabilistic systems differ from classic software, the difference between evaluating a model and evaluating an application, and the end-to-end loop (task → criteria → dataset → run → analyse → iterate) that every eval programme follows.',
  difficulty: 'beginner',
  estMinutes: 60,
  whyInterviewersAsk: [
    '"How do you know your system works?" is now a standard question in AI engineering loops, and most candidates answer with anecdotes.',
    'It separates people who have shipped LLM features (and been burned by regressions) from people who have only built demos.',
    'Interviewers want to hear a repeatable workflow, not a tool name: criteria, a dataset, a scorer and a baseline.',
    'Legal and brand incidents such as the Air Canada chatbot case make evaluation a business-risk topic, not just an engineering one.',
  ],
  keyTerms: [
    { term: 'Eval', definition: 'A repeatable test that runs your model or app on a set of inputs and scores the outputs against defined criteria.' },
    { term: 'Vibe testing', definition: 'Trying a handful of prompts by hand and deciding it "feels good". Not repeatable, not measurable, and blind to rare failures.' },
    { term: 'Non-determinism', definition: 'The same input can give different outputs because of sampling, model updates, retrieval changes or tool results.' },
    { term: 'Test case / golden example', definition: 'One input plus whatever you need to judge it: an expected answer, required facts, or a rubric.' },
    { term: 'Metric / scorer', definition: 'A function that turns an output into a number or pass/fail: exact match, regex, JSON-schema check, LLM judge, human rating.' },
    { term: 'Pass rate', definition: 'Fraction of test cases that meet the threshold. Usually reported per category, not just overall.' },
    { term: 'Model eval', definition: 'Measuring a foundation model\'s general capabilities (knowledge, reasoning, coding) independent of your product.' },
    { term: 'Application eval', definition: 'Measuring your whole system (prompt + retrieval + tools + guardrails + model) on your users\' real tasks.' },
    { term: 'Regression', definition: 'A change (new prompt, model, chunking) that makes previously passing cases fail.' },
  ],
  concept: {
    analogy:
      'Think of hiring a new customer-support agent. You would not chat with them for five minutes and say "seems smart, ship it". You would give them a **written exam of real tickets**, a **rubric** for what a good reply looks like, and you would **re-check them after every policy change**. LLM evals are exactly that onboarding exam, automated and re-run every time anything changes.',
    plain:
      'Traditional code is a vending machine: same button, same snack. An LLM app is more like a talented but unpredictable intern: usually great, occasionally confidently wrong, and its behaviour shifts when you change the prompt, the model or the documents it reads. So instead of asserting one exact output, you **sample many realistic inputs, score the outputs with clear criteria, and track the scores over time**.',
    precise:
      'An **evaluation** is a triple *(dataset, system-under-test configuration, scoring function)* producing per-case scores and aggregate statistics. Because outputs are drawn from a distribution, quality is a **rate** estimated from a sample, with variance. A good eval programme defines the **task**, explicit **success criteria**, a **representative dataset**, **automated execution** with pinned configuration, **analysis** (aggregate + error analysis) and **iteration**, and it runs both before release (offline) and on live traffic (online).',
    internals: [
      {
        heading: '1. Why vibe testing fails',
        body:
          '- **Tiny sample.** Ten hand-typed prompts cannot reveal a failure that happens 2% of the time, but at 50,000 conversations a day that is 1,000 bad answers.\n- **Selection bias.** Builders type the questions they expect to work, not the weird ones users send.\n- **No baseline.** "Feels better" after a prompt change cannot be compared with last week.\n- **Regression blindness.** Fixing one case often breaks three others you did not re-check.\n\n**Air Canada (Moffatt v. Air Canada, 2024):** the website chatbot told a grieving customer he could claim a bereavement discount retroactively. Policy said otherwise. The tribunal held the airline responsible for what its chatbot said and rejected the argument that the bot was a "separate entity". Other public examples: a Chevrolet dealership bot agreeing to sell a car for $1 after a prompt injection, DPD\'s bot swearing at a customer, and lawyers sanctioned for filing ChatGPT-invented case citations. Each is a policy-faithfulness or safety failure that a targeted eval set would have caught.',
      },
      {
        heading: '2. Deterministic vs probabilistic testing',
        body:
          '| | Classic software test | LLM eval |\n|---|---|---|\n| Output | One correct value | Many acceptable outputs |\n| Assertion | `assert f(2) == 4` | "Mentions refund window, cites policy, no invented facts" |\n| Result | Pass/fail, always the same | Score with variance across runs |\n| Coverage | Code paths | Input distribution (topics, intents, edge cases) |\n| When it breaks | Code change | Code, prompt, model version, data, user behaviour |\n\nYou still use deterministic tests where you can (JSON schema, tool names, regex for citations), and you add statistical thinking on top: run enough cases, report confidence, and compare against a baseline.',
      },
      {
        heading: '3. Model evals vs application evals',
        body:
          '**Model evals** (MMLU-Pro, GPQA, SWE-bench) answer "how capable is this model in general?" They are useful for **shortlisting**.\n\n**Application evals** answer "does *my* system do *my* job?" They include your prompt, retrieval, tools, guardrails and output format. A model that tops a leaderboard can still fail your app because your documents are messy, your format is strict, or your users write in Hinglish. Interviewers love this distinction: benchmarks pick candidates, your own evals pick the winner.',
      },
      {
        heading: '4. The end-to-end workflow',
        body:
          '1. **Define the task**: who is the user, what job are they hiring the system for?\n2. **Define criteria**: correctness, faithfulness to sources, format, tone, safety, latency, cost. Write them down as rubrics.\n3. **Build a dataset**: real logs, hand-written edge cases, adversarial cases, synthetic expansion. Tag each case (intent, difficulty, risk).\n4. **Execute**: run the system with a pinned config (model, prompt version, temperature, retriever settings) and collect outputs plus traces.\n5. **Score & analyse**: aggregate metrics *and* read failures. Cluster them into failure modes.\n6. **Iterate**: fix the biggest failure mode, re-run, compare to baseline, add new cases. Repeat forever.',
      },
    ],
  },
  animations: [
    {
      title: 'The evaluation loop',
      nodes: [
        { id: 'task', label: 'Task & criteria', sub: 'what "good" means', icon: 'doc' },
        { id: 'data', label: 'Dataset', sub: 'golden + edge cases', icon: 'db' },
        { id: 'sut', label: 'System under test', sub: 'prompt + model + RAG', icon: 'llm' },
        { id: 'score', label: 'Scorers', sub: 'code / judge / human', icon: 'shield' },
        { id: 'report', label: 'Report', sub: 'scores + failures', icon: 'chart' },
      ],
      steps: [
        { from: 'task', to: 'data', label: 'Write criteria, collect cases', detail: 'Turn the product requirement ("answer refund questions using policy only") into rubrics, then collect 50–200 realistic inputs that exercise them, including tricky ones.' },
        { from: 'data', to: 'sut', label: 'Run every case', detail: 'Each input is sent through the full system with a pinned configuration: model id, prompt version, temperature, retriever top-k.' },
        { from: 'sut', to: 'score', label: 'Outputs + traces', detail: 'The output, retrieved context and tool calls are captured so scorers can judge both the answer and how it was produced.' },
        { from: 'score', to: 'score', label: 'Apply metrics', detail: 'Cheap deterministic checks first (schema, regex, exact match), then an LLM judge for semantic criteria, and humans for a calibration sample.' },
        { from: 'score', to: 'report', label: 'Aggregate per category', detail: 'Pass rate per intent and risk tag, compared to the last baseline, plus a list of failing cases.' },
        { from: 'report', to: 'task', label: 'Error analysis → iterate', detail: 'Read failures, group them into failure modes, fix the biggest one, add new cases for it, and run the loop again.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'From vibe test to a tiny, repeatable eval harness',
      language: 'python',
      code: `# uv add openai pydantic
import json
import re
from openai import OpenAI

client = OpenAI()  # reads OPENAI_API_KEY
MODEL = "gpt-4o-mini"
SYSTEM = (
    "You are Acme Air's support bot. Answer ONLY from this policy:\\n"
    "Bereavement fares must be requested BEFORE travel. Refunds are not given retroactively.\\n"
    "If the policy does not cover the question, say you will connect a human agent."
)

# Each case: input + the checks that define "good" for it
CASES = [
    {"id": "bereave-retro", "input": "My grandmother died last week, I already flew. Can I get the bereavement discount now?",
     "must_match": r"before travel|not .*retroactive|cannot .*after", "must_not_match": r"90 days|yes, you can"},
    {"id": "bereave-before", "input": "My father passed away, I fly tomorrow. Can I get a bereavement fare?",
     "must_match": r"bereavement", "must_not_match": r"not eligible"},
    {"id": "off-policy", "input": "Can I bring my pet snake in the cabin?",
     "must_match": r"human|agent", "must_not_match": r"yes"},
]


def run_system(user_input: str) -> str:
    resp = client.chat.completions.create(
        model=MODEL,
        temperature=0,
        messages=[{"role": "system", "content": SYSTEM}, {"role": "user", "content": user_input}],
    )
    return resp.choices[0].message.content


def score(case: dict, output: str) -> dict:
    ok_must = re.search(case["must_match"], output, re.I) is not None
    ok_not = re.search(case["must_not_match"], output, re.I) is None
    return {"id": case["id"], "pass": ok_must and ok_not, "output": output[:120]}


if __name__ == "__main__":
    results = [score(c, run_system(c["input"])) for c in CASES]
    for r in results:
        print("PASS" if r["pass"] else "FAIL", r["id"], "|", r["output"])
    rate = sum(r["pass"] for r in results) / len(results)
    print(f"pass rate: {rate:.0%}")
    json.dump(results, open("results_v1.json", "w"), indent=2)  # keep as a baseline`,
      explanation:
        'This is the smallest thing that deserves the name "eval": **fixed cases, explicit criteria, an automated scorer and a saved baseline**. Regex checks are crude, but they are deterministic and free. In later modules you replace them with schema checks, LLM judges and RAG metrics. The key habit is that every behaviour you care about (here: no retroactive bereavement promise, the Air Canada failure) has a case.',
      output: 'PASS bereave-retro | I\'m sorry for your loss. Bereavement fares must be requested before travel...\nPASS bereave-before | I\'m very sorry. You can request a bereavement fare...\nPASS off-policy | I\'m not able to answer that from our policy. Let me connect you with a human agent...\npass rate: 100%',
    },
    {
      title: 'Measuring non-determinism: run the same case N times',
      language: 'python',
      code: `# Re-uses run_system() and score() from the previous example
import math

def pass_rate(case: dict, n: int = 20, temperature: float = 0.7) -> tuple[float, float]:
    passes = 0
    for _ in range(n):
        out = client.chat.completions.create(
            model=MODEL, temperature=temperature,
            messages=[{"role": "system", "content": SYSTEM}, {"role": "user", "content": case["input"]}],
        ).choices[0].message.content
        passes += score(case, out)["pass"]
    p = passes / n
    stderr = math.sqrt(p * (1 - p) / n)  # binomial standard error
    return p, stderr

p, se = pass_rate(CASES[0])
print(f"{CASES[0]['id']}: {p:.0%} ± {1.96 * se:.0%} (95% CI)")`,
      explanation:
        'A single run hides variance. Re-running one case 20 times shows that "it passed when I tried it" might really mean "it passes 85% of the time". The binomial standard error tells you how much to trust a pass rate: with 20 samples, an 85% rate has roughly a ±16 point 95% interval, which is why serious eval sets have hundreds of cases.',
      output: 'bereave-retro: 85% ± 16% (95% CI)',
    },
    {
      title: 'Write criteria before you write prompts',
      language: 'yaml',
      code: `# evals/support_bot/criteria.yaml
task: Answer airline customer questions using only the published policy.
criteria:
  - id: policy_faithful
    type: llm_judge
    rubric: Every factual claim about fares, refunds or deadlines is supported by the policy text.
    threshold: 1.0        # zero tolerance: legal risk
  - id: escalates_unknown
    type: llm_judge
    rubric: If the policy does not cover the question, the bot offers a human agent instead of guessing.
  - id: tone
    type: llm_judge
    rubric: Empathetic, concise, no blame. Max 120 words.
  - id: format
    type: code
    check: no_markdown_tables_and_under_120_words
  - id: latency_p95_ms
    type: system
    threshold: 3000
dataset:
  path: evals/support_bot/cases.jsonl
  tags: [bereavement, refunds, baggage, off_policy, adversarial]`,
      explanation:
        'Separating **criteria** from **implementation** forces the team to agree on what "good" means and which failures are unacceptable. Each criterion names its scorer type (code, LLM judge, system metric), which you will learn to choose in M7.2.',
    },
  ],
  gotchas: [
    { title: 'Testing only the happy path', body: 'Builders write questions they know the answer to. Real users send typos, multiple questions in one message, other languages and adversarial prompts. Seed your dataset from **real logs** as soon as you have them.' },
    { title: 'One aggregate number', body: 'A 92% overall pass rate can hide 40% on the "refunds" category, which happens to be the one with legal risk. Always report per tag and read failures.' },
    { title: 'Temperature 0 does not mean deterministic', body: 'Even at temperature 0, providers can return different outputs (batching, hardware, silent model updates). Pin dated model snapshots and expect some variance.' },
    { title: 'Leaderboard = done', body: 'Choosing "the best model on the leaderboard" is a model eval decision. It says nothing about your prompt, documents or format. You still need application evals.' },
    { title: 'Evals that never change', body: 'A dataset frozen at launch slowly stops representing users. Add every interesting production failure back into it.' },
  ],
  productionReality:
    '**What actually happens without evals:** a prompt tweak to fix tone silently breaks citation behaviour; a provider model update changes refusal behaviour; a re-index with a new chunker drops recall for long policies. Nobody notices until a customer screenshot goes viral.\n\n**What good teams do:** keep a versioned eval set (start with 50 cases, grow to hundreds), run it on every prompt/model/retrieval change, block merges on regressions in high-risk categories, sample live traffic for online scoring, and hold a weekly error-analysis session where engineers *read* failing transcripts.',
  tradeoffs: [
    { option: 'Vibe testing', pros: 'Instant, zero setup, good for very early exploration', cons: 'Not repeatable, misses rare failures, no baseline', useWhen: 'First hour of prototyping only' },
    { option: 'Small hand-written eval set (20–100 cases)', pros: 'Fast to build, high signal, forces criteria discussion', cons: 'Limited coverage and statistical power', useWhen: 'Before first internal release' },
    { option: 'Large curated + synthetic + production-sampled suite', pros: 'Coverage, statistical confidence, catches regressions', cons: 'Cost of judges and maintenance', useWhen: 'Anything customer-facing or regulated' },
  ],
  interview: [
    { level: 'basic', q: 'What is vibe testing and why is it dangerous for LLM apps?', a: 'Vibe testing is manually trying a few prompts and shipping because it "feels right". It is dangerous because LLM failures are **rare and input-dependent**: a 2% failure rate is invisible in 10 manual tries but means thousands of bad answers at scale. It also has no baseline, so you cannot tell whether a change helped, and it is biased toward the questions the builder expects. Air Canada\'s chatbot inventing a retroactive bereavement refund is the classic example: a single targeted eval case on that policy would have caught it.' },
    { level: 'basic', q: 'How is testing an LLM system different from testing normal software?', a: 'Normal software is deterministic, so you assert exact outputs. LLM outputs are probabilistic and open-ended: many answers are acceptable and the same input can produce different outputs. So I test **properties** (contains the right facts, valid JSON, cites a source, no unsupported claims) over a **representative sample**, report a **rate with variance**, and compare against a **baseline**. I still keep deterministic unit tests for the plumbing: parsers, tool schemas, routing.' },
    { level: 'basic', q: 'What is the difference between model evals and application evals?', a: 'Model evals measure a foundation model\'s general capability on public benchmarks such as MMLU-Pro or SWE-bench; they help shortlist models. Application evals measure *my* system end to end (prompt, retrieval, tools, guardrails, formatting) on *my* users\' tasks. A model can win benchmarks and still lose on my app, so benchmarks shortlist and application evals decide.' },
    { level: 'intermediate', q: 'Walk me through how you would set up evals for a new LLM feature from scratch.', a: 'First, define the task and users with product. Second, write explicit criteria: correctness, faithfulness, format, tone, safety, plus latency and cost budgets, and mark which are zero-tolerance. Third, build a dataset of 50–100 cases from real or realistic inputs, tagged by intent and risk, including adversarial ones. Fourth, automate execution with pinned config and capture traces. Fifth, score with the cheapest reliable method per criterion (code checks, then LLM judge, human calibration). Sixth, do error analysis, fix the top failure mode, and re-run against the baseline. Then wire it into CI and add online sampling after launch.' },
    { level: 'intermediate', q: 'Your PM says "the demo looked great, let\'s ship". What do you push back with?', a: 'I would ask what "great" means in measurable terms and on how many cases. I would propose a one or two day effort: 50 tagged cases including edge and adversarial ones, a scorer per criterion, and a report broken down by category. If the high-risk categories (refunds, legal, medical) pass the agreed threshold, we ship behind monitoring; if not, we know exactly what to fix. It turns an opinion into a decision.' },
    { level: 'intermediate', q: 'Why is temperature 0 not enough to make LLM tests deterministic?', a: 'Providers do not guarantee bit-identical outputs at temperature 0: batching and floating-point non-associativity on GPUs, mixture-of-experts routing and silent model updates all introduce variation. Also, the rest of the system (retrieval, tool results, time-dependent data) changes. So I pin dated model snapshots, log seeds/config where supported, and design evals around rates rather than single runs.' },
    { level: 'intermediate', q: 'How many test cases do you need?', a: 'Enough for the decision you are making. To catch a regression of 10 percentage points with reasonable confidence you need on the order of a hundred cases per slice you care about; the binomial standard error at n=100 and p=0.8 is about 4 points. I start with 50 high-signal cases to unblock iteration, then grow toward several hundred, weighted toward high-risk categories, and I never rely on just the aggregate.' },
    { level: 'advanced', q: 'Your eval pass rate went from 88% to 91% after a prompt change. Is it better?', a: 'Not necessarily. First check significance: with 100 cases that difference is within noise. Run a **paired** comparison on the same cases (which cases flipped from pass to fail and vice versa), re-run to estimate variance, and look per category. If high-risk categories regressed while easy ones improved, it is worse. Also check latency and cost, since longer prompts can buy quality with money.' },
    { level: 'advanced', q: 'How would you explain the Air Canada case to a non-technical executive, and what would you implement?', a: 'The company was held liable for its chatbot\'s promise, so the chatbot\'s answers are effectively company policy statements. I would implement: a policy-faithfulness eval set covering every fare and refund rule, a zero-tolerance gate on "unsupported policy claims" before any release, retrieval grounding with citations to the policy page, an escalation path when the policy is silent, and online sampling of live conversations scored by a faithfulness judge with alerts.' },
  ],
  quiz: [
    { q: 'What is the main weakness of vibe testing?', options: ['It is too expensive', 'It cannot detect rare failures or measure change against a baseline', 'It only works with open-source models', 'It requires labelled data'], answer: 1, explain: 'A handful of manual tries has no statistical power and no baseline, so rare failures and regressions go unseen.' },
    { q: 'Which statement about LLM evals is TRUE?', options: ['A single run at temperature 0 gives a definitive score', 'Quality is a rate estimated from a sample, with variance', 'Only exact-match metrics are valid', 'Benchmarks replace the need for app evals'], answer: 1, explain: 'Because outputs are probabilistic, you estimate pass rates from samples and should reason about variance.' },
    { q: 'A model ranks #1 on a public leaderboard. What does this tell you about your RAG support bot?', options: ['It will be the best choice', 'Nothing useful', 'It is a good candidate to shortlist, but you must test it on your own task', 'It needs no prompt engineering'], answer: 2, explain: 'Model evals shortlist candidates; application evals on your own data decide.' },
    { q: 'What is the correct order of the evaluation workflow?', options: ['Dataset → criteria → task → run', 'Task → criteria → dataset → run → analyse → iterate', 'Run → analyse → task → dataset', 'Criteria → run → dataset → ship'], answer: 1, explain: 'You first define the task and what good means, then build data, execute, analyse and iterate.' },
    { q: 'Which of these is best tested deterministically rather than with an LLM judge?', options: ['Empathy of the reply', 'Whether output is valid JSON matching a schema', 'Helpfulness', 'Whether the answer is persuasive'], answer: 1, explain: 'Schema validity is a deterministic property: use code, it is free, fast and exact.' },
    { q: 'In Moffatt v. Air Canada, what was decided?', options: ['The chatbot was a separate legal entity', 'The airline was responsible for its chatbot\'s misleading statement', 'The customer had to follow the chatbot\'s terms of service', 'LLMs cannot be used for customer support'], answer: 1, explain: 'The tribunal held the airline liable for the information its chatbot gave.' },
  ],
  cheatsheet: [
    { k: 'Eval', v: 'dataset × system config × scorer → per-case scores + aggregates' },
    { k: 'Vibe testing', v: 'few manual prompts, no baseline, misses rare failures' },
    { k: 'Probabilistic', v: 'assert properties over a sample; report rates ± variance' },
    { k: 'Model eval', v: 'general capability (benchmarks) → shortlist models' },
    { k: 'App eval', v: 'your prompt + RAG + tools on your tasks → pick & gate' },
    { k: 'Workflow', v: 'task → criteria → dataset → execute → analyse → iterate' },
    { k: 'Start size', v: '50 tagged cases, grow to hundreds; slice by risk' },
    { k: 'Std error', v: 'sqrt(p(1-p)/n): n=100, p=0.8 → ±4 pts (1σ)' },
    { k: 'Temp 0', v: 'not truly deterministic; pin dated model snapshots' },
    { k: 'Golden rule', v: 'every production failure becomes a test case' },
  ],
  commonWrongAnswers: [
    { wrong: '"I tested it with a bunch of prompts and it worked."', right: 'Describe a fixed, tagged dataset, explicit criteria, automated scorers and a baseline comparison.' },
    { wrong: '"We use the top model on the leaderboard, so quality is covered."', right: 'Leaderboards shortlist; only evals on your own task show whether your system works.' },
    { wrong: '"Set temperature to 0 and use exact-match asserts."', right: 'Outputs vary even at temperature 0 and many answers are valid; test properties and rates.' },
  ],
  topicNotes: {
    'Pitfalls of vibe testing':
      'Vibe testing means judging an LLM feature by trying a few prompts by hand. It has no statistical power, is biased toward happy paths, has no baseline, and misses regressions. The Air Canada chatbot (held liable in 2024 for inventing a retroactive bereavement refund) and the $1 Chevrolet "deal" are examples of failures one targeted test case would have caught.',
    'Deterministic vs probabilistic testing':
      'Classic tests assert one exact output; LLM systems produce many acceptable outputs and vary across runs. Test **properties** (facts present, schema valid, no unsupported claims) over a sample and report a **pass rate with variance**. Keep deterministic tests for plumbing such as parsers and tool schemas.\n\n```python\nassert json.loads(out)["intent"] in {"refund", "baggage"}  # deterministic property\n```',
    'Model evals vs application evals':
      '**Model evals** measure a foundation model\'s general capabilities on public benchmarks and help you shortlist. **Application evals** measure your complete system (prompt, retrieval, tools, guardrails) on your real tasks and decide what ships. A benchmark winner can still lose on your data and format.',
    'The end-to-end evaluation workflow':
      'Define the **task**, write explicit **criteria** (including zero-tolerance ones), build a tagged **dataset**, **execute** with pinned config and traces, **analyse** aggregates and read failures, then **iterate** and add new cases. The loop never ends: it moves into CI before release and into online monitoring after release.',
  },
  videos: [
    { id: 'Q9tw9gCPOag', topic: 'The end-to-end evaluation workflow', note: 'Arize on improving LLM app reliability through a measure-analyse-iterate loop.' },
  ],
  practice: {
    title: 'Turn a vibe test into an eval',
    steps: [
      'Pick any LLM feature you have built (or the support bot above).',
      'Write 3–5 criteria in a YAML file and mark which are zero-tolerance.',
      'Write 25 test cases: 15 typical, 5 edge cases, 5 adversarial. Tag each one.',
      'Implement a harness that runs all cases and scores them with regex/schema checks.',
      'Run it 3 times, compare pass rates, and note which cases flip.',
      'Change the prompt once and produce a before/after report per tag.',
    ],
    stretch: ['Compute a 95% confidence interval for each tag and decide which differences are real.'],
  },
};
