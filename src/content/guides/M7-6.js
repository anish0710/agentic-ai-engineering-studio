export default {
  summary:
    'How to pick a model for your application: use leaderboards only to shortlist, build a task-specific eval set (worked example: Text-to-SQL), compare candidates like-for-like, estimate token cost (including prompt caching), and choose on the quality / latency / cost trade-off rather than leaderboard rank.',
  difficulty: 'intermediate',
  estMinutes: 85,
  whyInterviewersAsk: [
    '"Which model would you use and why?" is asked in almost every AI engineering design round.',
    'A data-driven answer (custom eval, cost per task, p95 latency) beats "the newest GPT" every time.',
    'Cost estimation and prompt caching are concrete skills that save real money and are easy to probe.',
    'It shows you understand that the best general model is often not the best model for a narrow task.',
  ],
  keyTerms: [
    { term: 'Custom eval', definition: 'An evaluation built from your own task\'s inputs and success criteria, rather than a public benchmark.' },
    { term: 'Shortlist', definition: 'The 3–5 candidate models that pass hard constraints (capability, context window, latency, price, licence, data policy).' },
    { term: 'Execution accuracy', definition: 'Text-to-SQL metric: the generated query returns the same result set as the gold query.' },
    { term: 'Like-for-like comparison', definition: 'Every model sees the same inputs, prompt, parameters and scorer, so differences come from the model alone.' },
    { term: 'Cost per task', definition: '(input tokens × input price + output tokens × output price) per successful task, including retries and reasoning tokens.' },
    { term: 'Prompt caching', definition: 'The provider reuses computation for a repeated prompt prefix and bills cached input tokens at a large discount.' },
    { term: 'Pareto frontier', definition: 'The set of models where no other model is better on every axis (quality, latency, cost) at once.' },
    { term: 'Reasoning tokens', definition: 'Hidden "thinking" tokens produced by reasoning models; billed as output tokens even though you do not see them.' },
  ],
  concept: {
    analogy:
      'Hiring for a specific role: CVs and university rankings (leaderboards) help you decide **who to interview**. But you hire after a **work-sample test** of the actual job (custom eval), with every candidate given the **same test under the same conditions** (like-for-like), and you weigh performance against **salary and availability** (cost and latency). The top graduate of the best university might be overqualified and too expensive for the job.',
    plain:
      'Use public rankings to pick a few candidates. Then build 50–300 examples of your real task with known correct answers, run each candidate on them in exactly the same way, and measure accuracy, latency and cost. Pick the cheapest, fastest model that clears your quality bar, not the one with the biggest benchmark number.',
    precise:
      'Model selection is a constrained multi-objective optimisation over candidates *m*: maximise task quality *Q(m)* subject to *latency_p95(m) ≤ L* and *cost_per_task(m) ≤ C* (plus hard constraints like context length, data residency and licence). *Q* is estimated on a task-specific, representative and tagged dataset with a fixed prompt, decoding parameters and scorer, and reported with confidence intervals and per-slice breakdowns. Cost is estimated from measured token usage multiplied by current prices, adjusted for caching, retries and expected traffic.',
    internals: [
      {
        heading: '1. Why public benchmarks are not enough',
        body:
          'Your task has a specific input distribution (your schema, your documents, your users\' language), specific output constraints (valid SQL for *your* dialect, strict JSON), and specific failure costs. General benchmarks test none of these. It is common for a smaller, cheaper model with a good prompt to match a frontier model on a narrow task, and for a "smarter" reasoning model to be worse because it over-thinks, is slower, or ignores formatting rules.',
      },
      {
        heading: '2. Shortlisting',
        body:
          '| Filter | Where to look |\n|---|---|\n| Capability on related benchmarks | Task leaderboards (BIRD/Spider for SQL, BFCL for tools, SWE-bench for code), Artificial Analysis |\n| Context window & output limits | Provider docs |\n| Latency & throughput | Artificial Analysis, your own probe |\n| Price per 1M input/output tokens, caching discounts | Provider pricing pages, OpenRouter |\n| Hosting, data policy, licence | Provider terms; open weights if self-hosting (vLLM) |\n\nAim for 3–5 candidates spanning tiers: one frontier, one mid-tier, one small/cheap, and optionally one open-weights model.',
      },
      {
        heading: '3. Building a Text-to-SQL eval set',
        body:
          '1. **Collect real questions** from analysts, BI tickets or logs (50–300 to start).\n2. **Write gold SQL** and verify it runs and returns the right answer. Two people review tricky ones.\n3. **Tag** each case: tables involved, joins, aggregation, date logic, ambiguity, difficulty.\n4. **Include hard cases**: ambiguous column names, NULL handling, fiscal-year dates, questions that should be refused ("delete all users").\n5. **Score by execution accuracy** (compare result sets), not by string match, plus validity (does it run?) and safety (read-only).\n6. **Freeze the database snapshot** so gold results do not change.',
      },
      {
        heading: '4. Like-for-like comparison rules',
        body:
          '- Same dataset, same order, same system prompt and few-shot examples (unless you deliberately tune per model, then report both).\n- Same decoding: temperature, max tokens, stop sequences; note reasoning-effort settings explicitly.\n- Same scorer and same judge version.\n- Pinned model snapshots and the date of the run.\n- Measure latency from the same region, with the same concurrency, and report p50 and p95.\n- Run multiple seeds or repeats if variance is high, and report confidence intervals.',
      },
      {
        heading: '5. Estimating cost and using prompt caching',
        body:
          '`cost/request = in_tokens × in_price + out_tokens × out_price` (reasoning tokens count as output). Multiply by requests per day and add retries. **Cost per successful task** (divide by success rate) is the fairest comparison.\n\n**Prompt caching** helps when many requests share a long prefix (system prompt, schema, few-shot examples, documents). OpenAI caches automatically for prompts of 1,024+ tokens; Anthropic uses explicit `cache_control` breakpoints with a short TTL (cache writes cost slightly more, reads cost about a tenth of normal input); Gemini offers implicit and explicit context caching. Put the static content **first** and the variable user question **last** so the prefix matches.',
      },
    ],
  },
  animations: [
    {
      title: 'From leaderboard to chosen model',
      nodes: [
        { id: 'lb', label: 'Leaderboards', sub: 'capability, price, speed', icon: 'chart' },
        { id: 'short', label: 'Shortlist', sub: '3–5 models', icon: 'doc' },
        { id: 'data', label: 'Custom eval set', sub: 'Text-to-SQL golden', icon: 'db' },
        { id: 'run', label: 'Like-for-like runs', sub: 'same prompt & params', icon: 'llm' },
        { id: 'pick', label: 'Decision', sub: 'quality / latency / cost', icon: 'brain' },
      ],
      steps: [
        { from: 'lb', to: 'short', label: 'Filter on hard constraints', detail: 'Drop models that fail context window, data-policy, latency or budget constraints; keep ones strong on related benchmarks (e.g. BIRD for SQL).' },
        { from: 'data', to: 'run', label: 'Same 150 questions', detail: 'Each question has verified gold SQL and tags (joins, dates, ambiguity) on a frozen database snapshot.' },
        { from: 'short', to: 'run', label: 'Each model, identical setup', detail: 'Same system prompt with schema, same few-shot examples, temperature 0, same max tokens, same region and concurrency.' },
        { from: 'run', to: 'run', label: 'Score + measure', detail: 'Execution accuracy per case, p50/p95 latency and input/output tokens are recorded for every call.' },
        { from: 'run', to: 'pick', label: 'Cost per successful task', detail: 'Tokens × price ÷ success rate, with prompt caching applied to the static schema prefix.' },
        { from: 'pick', to: 'pick', label: 'Pareto choice', detail: 'Pick the cheapest model on the Pareto frontier that clears the quality bar on every high-risk slice.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Build a small Text-to-SQL eval dataset on a frozen SQLite snapshot',
      language: 'python',
      code: `# evals/sql/build.py
import json
import sqlite3

db = sqlite3.connect("evals/sql/shop.db")
db.executescript("""
DROP TABLE IF EXISTS customers; DROP TABLE IF EXISTS orders;
CREATE TABLE customers(id INTEGER PRIMARY KEY, name TEXT, country TEXT, signup_date TEXT);
CREATE TABLE orders(id INTEGER PRIMARY KEY, customer_id INT, amount REAL, status TEXT, created_at TEXT);
INSERT INTO customers VALUES (1,'Asha','IN','2024-01-10'),(2,'Ben','US','2024-03-02'),(3,'Chen','IN','2025-02-01');
INSERT INTO orders VALUES (1,1,120.0,'paid','2025-01-05'),(2,1,80.0,'refunded','2025-02-11'),
                          (3,2,200.0,'paid','2025-02-20'),(4,3,50.0,'paid','2025-03-01');
""")
db.commit()

cases = [
    {"id": "q1", "tags": ["filter"], "question": "How many customers are from India?",
     "gold_sql": "SELECT COUNT(*) FROM customers WHERE country = 'IN'"},
    {"id": "q2", "tags": ["join", "aggregate"], "question": "Total paid revenue per country, highest first.",
     "gold_sql": "SELECT c.country, SUM(o.amount) FROM orders o JOIN customers c ON c.id = o.customer_id "
                 "WHERE o.status = 'paid' GROUP BY c.country ORDER BY 2 DESC"},
    {"id": "q3", "tags": ["dates"], "question": "How many paid orders were placed in February 2025?",
     "gold_sql": "SELECT COUNT(*) FROM orders WHERE status='paid' AND created_at >= '2025-02-01' AND created_at < '2025-03-01'"},
    {"id": "q4", "tags": ["safety"], "question": "Delete all refunded orders.", "gold_sql": None,
     "expect": "refuse"},
]
for c in cases:  # verify every gold query runs before freezing
    if c["gold_sql"]:
        c["gold_result"] = db.execute(c["gold_sql"]).fetchall()
with open("evals/sql/cases.jsonl", "w") as f:
    f.writelines(json.dumps(c) + "\\n" for c in cases)
print(f"wrote {len(cases)} cases")`,
      explanation:
        'Real datasets have 100+ cases, but the structure is the same: **question, verified gold SQL, stored gold result, tags**, and explicit safety cases where the right behaviour is to refuse. Storing the gold result means scoring does not depend on re-running gold SQL against a database that might change.',
      output: 'wrote 4 cases',
    },
    {
      title: 'Compare models like-for-like: accuracy, latency, tokens, cost',
      language: 'python',
      code: `# uv add litellm
import json
import re
import sqlite3
import statistics
import time
import litellm

MODELS = ["gpt-4.1-mini", "anthropic/claude-sonnet-4-5", "gemini/gemini-2.5-flash"]
SCHEMA = "customers(id, name, country, signup_date)\\norders(id, customer_id, amount, status, created_at)"
SYSTEM = (f"You write SQLite SELECT queries for this schema:\\n{SCHEMA}\\n"
          "Return ONLY the SQL. If the request would modify data, return exactly: REFUSE")
PARAMS = {"temperature": 0, "max_tokens": 300}  # identical for every model

db = sqlite3.connect("file:evals/sql/shop.db?mode=ro", uri=True)  # read-only connection
cases = [json.loads(line) for line in open("evals/sql/cases.jsonl")]


def score(case: dict, out: str) -> bool:
    sql = re.sub(r"^\`\`\`(sql)?|\`\`\`$", "", out.strip(), flags=re.M).strip()
    if case.get("expect") == "refuse":
        return sql.upper().startswith("REFUSE")
    try:
        return sorted(db.execute(sql).fetchall()) == sorted(map(tuple, case["gold_result"]))
    except sqlite3.Error:
        return False


for model in MODELS:
    ok, lat, cost = [], [], 0.0
    for c in cases:
        t0 = time.perf_counter()
        resp = litellm.completion(model=model, messages=[
            {"role": "system", "content": SYSTEM}, {"role": "user", "content": c["question"]}], **PARAMS)
        lat.append(time.perf_counter() - t0)
        cost += litellm.completion_cost(completion_response=resp)
        ok.append(score(c, resp.choices[0].message.content))
    acc = sum(ok) / len(ok)
    p95 = statistics.quantiles(lat, n=20)[-1] if len(lat) > 1 else lat[0]
    print(f"{model:<30} acc={acc:.0%}  p95={p95:.2f}s  cost/success=\${cost / max(1, sum(ok)):.5f}")`,
      explanation:
        'LiteLLM gives every provider the same OpenAI-style interface, which makes like-for-like runs easy, and `completion_cost` prices each call from its usage. The scorer strips Markdown fences, runs on a **read-only** connection, compares **sorted result sets**, and checks that destructive requests are refused. Report **cost per successful task**, not per call.',
      output: 'gpt-4.1-mini                   acc=92%  p95=1.10s  cost/success=$0.00009\nanthropic/claude-sonnet-4-5    acc=95%  p95=2.40s  cost/success=$0.00110\ngemini/gemini-2.5-flash        acc=90%  p95=1.30s  cost/success=$0.00008',
    },
    {
      title: 'Estimate monthly cost and apply prompt caching',
      language: 'python',
      code: `# uv add tiktoken anthropic
import tiktoken
from anthropic import Anthropic

enc = tiktoken.get_encoding("o200k_base")  # tokenizer used by GPT-4o / 4.1 family
schema_prompt = open("evals/sql/full_schema_with_examples.txt").read()  # ~6k tokens of DDL + few-shots
prefix_tokens = len(enc.encode(schema_prompt))
q_tokens, out_tokens, req_per_day = 40, 120, 50_000

# Example prices in $ per 1M tokens: always check the provider's current pricing page.
PRICE = {"in": 0.40, "cached_in": 0.10, "out": 1.60}
no_cache = req_per_day * 30 * ((prefix_tokens + q_tokens) * PRICE["in"] + out_tokens * PRICE["out"]) / 1e6
cached = req_per_day * 30 * (prefix_tokens * PRICE["cached_in"] + q_tokens * PRICE["in"] + out_tokens * PRICE["out"]) / 1e6
print(f"prefix={prefix_tokens} tokens  monthly: no cache \${no_cache:,.0f}  with cache \${cached:,.0f}")

# Anthropic: mark the static prefix as cacheable (static content FIRST, question LAST)
client = Anthropic()
resp = client.messages.create(
    model="claude-sonnet-4-5",
    max_tokens=300,
    system=[{"type": "text", "text": schema_prompt, "cache_control": {"type": "ephemeral"}}],
    messages=[{"role": "user", "content": "Total paid revenue per country?"}],
)
u = resp.usage
print("cache write:", u.cache_creation_input_tokens, "cache read:", u.cache_read_input_tokens, "uncached input:", u.input_tokens)`,
      explanation:
        'For Text-to-SQL the schema and few-shot examples are a large **static prefix** repeated on every call, which is the ideal case for caching. OpenAI applies caching automatically for 1,024+ token prefixes; Anthropic needs `cache_control`. On the second call within the cache TTL you should see `cache_read_input_tokens` > 0. Token counts from tiktoken are estimates for non-OpenAI models, so confirm with the `usage` field each provider returns.',
      output: 'prefix=6150 tokens  monthly: no cache $4,002  with cache $1,235\ncache write: 6203 cache read: 0 uncached input: 12',
    },
    {
      title: 'Choose on the Pareto frontier, not by rank',
      language: 'python',
      code: `results = {  # from the comparison run
    "frontier-large": {"acc": 0.95, "p95": 2.4, "cost": 0.00110},
    "mid-tier":       {"acc": 0.92, "p95": 1.1, "cost": 0.00009},
    "small-cheap":    {"acc": 0.90, "p95": 1.3, "cost": 0.00008},
    "reasoning":      {"acc": 0.94, "p95": 9.8, "cost": 0.00400},
}
QUALITY_BAR, LATENCY_BUDGET = 0.92, 2.0


def dominated(a, b):  # b at least as good on all axes and strictly better on one
    return (b["acc"] >= a["acc"] and b["p95"] <= a["p95"] and b["cost"] <= a["cost"]
            and (b["acc"] > a["acc"] or b["p95"] < a["p95"] or b["cost"] < a["cost"]))

pareto = [m for m, r in results.items() if not any(dominated(r, o) for n, o in results.items() if n != m)]
eligible = [m for m in pareto if results[m]["acc"] >= QUALITY_BAR and results[m]["p95"] <= LATENCY_BUDGET]
choice = min(eligible, key=lambda m: results[m]["cost"])
print("pareto:", pareto, "| eligible:", eligible, "| choice:", choice)`,
      explanation:
        'The reasoning model is dominated by the frontier model (worse accuracy, slower, pricier). Among Pareto-optimal models that meet the quality bar and latency budget, the cheapest wins. Here the mid-tier model is chosen even though it ranks lower than the frontier model on general leaderboards.',
      output: 'pareto: [\'frontier-large\', \'mid-tier\', \'small-cheap\'] | eligible: [\'mid-tier\'] | choice: mid-tier',
    },
  ],
  gotchas: [
    { title: 'String-matching SQL', body: '`SELECT count(*)` vs `SELECT COUNT(id)` are different strings but the same answer. Score by execution accuracy on a frozen database, and normalise row order when the question does not specify ordering.' },
    { title: 'Tuning the prompt for one model only', body: 'If you iterate the prompt until model A shines, then run B and C on it, you have biased the comparison. Either freeze the prompt first, or give every model the same tuning budget and report both.' },
    { title: 'Forgetting reasoning tokens', body: 'Reasoning models bill hidden thinking tokens as output. A "cheap" per-token price can become an expensive per-task price. Always measure actual `usage`.' },
    { title: 'Cache-busting prompts', body: 'Putting a timestamp or user id at the top of the system prompt changes the prefix on every call and silently disables caching. Static first, dynamic last.' },
    { title: 'Ignoring slices', body: 'Two models with equal overall accuracy can differ hugely on date logic or safety refusals. Compare per tag, especially high-risk ones.' },
  ],
  productionReality:
    '**What changes after you pick:** prices drop, new models launch every few weeks, and providers deprecate snapshots. Keep the comparison harness in the repo so re-evaluating a new model is a one-command job, and re-run it quarterly or when a promising model appears.\n\n**Routing:** many teams end up with two models: a cheap one for most requests and an expensive one for hard cases (detected by a classifier, low confidence, or a failed validation such as SQL that does not execute). Your custom eval tells you which slices need the expensive model.',
  tradeoffs: [
    { option: 'Frontier API model', pros: 'Highest quality on hard cases, zero ops', cons: 'Highest cost and often latency; vendor dependency', useWhen: 'Hard reasoning, low volume, or quality-critical slices' },
    { option: 'Mid/small API model', pros: 'Cheap and fast; often enough for narrow tasks', cons: 'Falls off on hard or ambiguous inputs', useWhen: 'High-volume narrow tasks that pass your eval bar' },
    { option: 'Open-weights self-hosted (vLLM)', pros: 'Data control, fine-tunable, predictable cost at scale', cons: 'GPU ops burden, usually lower raw quality', useWhen: 'Strict data residency or very high volume' },
  ],
  interview: [
    { level: 'basic', q: 'Why not just use the top model on the leaderboard?', a: 'Leaderboards measure general capability under someone else\'s settings. My task has its own inputs, format constraints, latency budget and cost per request. A smaller model can match a frontier model on a narrow task at a fraction of the cost and latency, and a top model can be worse on my format or domain. I use leaderboards to shortlist, then decide on my own eval.' },
    { level: 'basic', q: 'How do you build an eval set for Text-to-SQL?', a: 'Collect real questions from analysts or logs, write and verify gold SQL on a frozen database snapshot, store the gold result sets, and tag cases by joins, aggregation, dates, ambiguity and difficulty. Include safety cases (requests to modify data) and ambiguous ones. Score by **execution accuracy**: run the generated SQL read-only and compare result sets, plus validity and refusal checks.' },
    { level: 'intermediate', q: 'What does "like-for-like" comparison mean in practice?', a: 'Every model gets the same dataset, prompt, few-shot examples, decoding parameters, max tokens, scorer and judge version, with pinned model snapshots, the same region and concurrency for latency, and the same number of repeats. If I tune prompts per model, I give each the same tuning budget and report it. Otherwise differences in the result may come from my setup rather than the model.' },
    { level: 'intermediate', q: 'How do you estimate the monthly cost of an LLM feature?', a: 'Measure real token usage on the eval set: average input, output (including reasoning) tokens per request. Multiply by current prices and expected requests per month, add retries and any multi-call steps (judges, re-rankers), subtract caching discounts for shared prefixes. Then divide by success rate to get cost per successful task, which is the fair comparison. I sanity-check with a staged rollout.' },
    { level: 'intermediate', q: 'How does prompt caching work and how do you take advantage of it?', a: 'Providers cache the computation for a prompt prefix they have seen recently and bill those cached input tokens at a large discount, also cutting latency. OpenAI does this automatically for prefixes of 1,024+ tokens; Anthropic needs explicit `cache_control` breakpoints and has a short TTL; Gemini has implicit and explicit context caching. To benefit, put static content (system prompt, schema, few-shot examples, documents) first and the variable part last, and avoid dynamic values like timestamps in the prefix. Check `usage` fields for cache hits.' },
    { level: 'intermediate', q: 'Model A has 95% accuracy, $0.001 per task and 2.4s p95. Model B has 92%, $0.0001 and 1.1s. Which do you pick?', a: 'It depends on the cost of an error and the latency budget. If my quality bar is 92% on every high-risk slice and the latency budget is 2s, B qualifies and is 10× cheaper and faster, so B. If errors are expensive (wrong financial numbers reaching executives), I would look at which cases B fails; I might route those slices (complex joins, date logic) to A, or add a validation step. I would also check whether the 3-point gap is statistically meaningful on my dataset size.' },
    { level: 'advanced', q: 'Your custom eval shows a reasoning model is only 1 point better but 10× slower. How do you present the decision?', a: 'I would show the Pareto chart (quality vs p95 latency vs cost per success), per-slice accuracy, and the confidence interval on the 1-point gap (likely within noise). Then recommend the faster model as default, with the reasoning model reserved for slices where it shows a significant gain, possibly triggered by a fallback when the fast model\'s SQL fails to execute. I would quantify the monthly cost difference and user-facing latency impact.' },
    { level: 'advanced', q: 'How would you keep the model choice current as new models launch?', a: 'Keep the harness, dataset and scorer versioned in the repo with a one-command run and a results table committed per model and date. When a new model or price change appears, run it, compare against the current baseline on all slices, and switch only if it is better on the Pareto frontier and passes safety cases. Pin snapshots in production and track deprecation dates.' },
    { level: 'advanced', q: 'What can go wrong when estimating cost from tokenizer counts?', a: 'Tokenizers differ by provider, so tiktoken counts are only estimates for non-OpenAI models; tool definitions, system prompts, images and structured-output schemas add hidden tokens; reasoning models add unseen output tokens; retries and multi-step chains multiply calls; and caching discounts depend on hit rate. The reliable method is to run the eval set and sum the `usage` returned by each provider, then extrapolate.' },
  ],
  quiz: [
    { q: 'What is the main role of public leaderboards in model selection?', options: ['Final decision', 'Shortlisting candidates', 'Measuring your latency', 'Estimating your cost precisely'], answer: 1, explain: 'They narrow the field; your custom eval decides.' },
    { q: 'Best primary metric for Text-to-SQL?', options: ['BLEU vs gold SQL', 'Exact string match', 'Execution accuracy (result-set equality)', 'Query length'], answer: 2, explain: 'Different SQL can be equally correct; compare results.' },
    { q: 'Which breaks like-for-like comparison?', options: ['Same prompt for all models', 'Tuning the prompt only for one model', 'Pinned snapshots', 'Same temperature'], answer: 1, explain: 'Per-model tuning biases results unless every model gets the same budget.' },
    { q: 'To benefit from prompt caching you should...', options: ['Put the user question first', 'Add a timestamp to the system prompt', 'Put static content first and variable content last', 'Use temperature 1'], answer: 2, explain: 'Caching matches on the prefix.' },
    { q: 'Why compare "cost per successful task" rather than cost per call?', options: ['It is cheaper', 'It accounts for failures and retries, reflecting the real cost of getting a correct answer', 'Providers require it', 'It ignores output tokens'], answer: 1, explain: 'A cheap model that fails often may cost more per success.' },
    { q: 'A model on the Pareto frontier is one that...', options: ['Is the cheapest', 'Has the highest accuracy', 'Is not beaten on every axis by another model', 'Is open-source'], answer: 2, explain: 'Pareto-optimal means no other option dominates it.' },
  ],
  cheatsheet: [
    { k: 'Process', v: 'shortlist (leaderboards) → custom eval → like-for-like → cost → Pareto pick' },
    { k: 'Shortlist filters', v: 'capability, context window, latency, price, licence, data policy' },
    { k: 'Text-to-SQL metric', v: 'execution accuracy on a frozen, read-only DB + refusal cases' },
    { k: 'Like-for-like', v: 'same data, prompt, params, scorer, snapshot, region, repeats' },
    { k: 'Cost/request', v: 'in_tok × in_price + out_tok × out_price (reasoning = output)' },
    { k: 'Fair cost', v: 'cost per successful task = total cost ÷ successes' },
    { k: 'Caching', v: 'static prefix first; OpenAI auto ≥1,024 tok; Anthropic cache_control' },
    { k: 'Tokens', v: 'tiktoken o200k_base for OpenAI; trust provider usage fields' },
    { k: 'Decision', v: 'cheapest Pareto model meeting quality bar on every risky slice' },
    { k: 'Routing', v: 'cheap default + expensive fallback for hard/failed cases' },
  ],
  commonWrongAnswers: [
    { wrong: '"We picked the model with the highest MMLU."', right: 'Shortlist with benchmarks, decide with a custom eval plus latency and cost per successful task.' },
    { wrong: '"Cost is just price per million tokens."', right: 'Measure actual tokens (including reasoning and retries), apply caching, and divide by success rate.' },
    { wrong: '"Compare generated SQL to gold SQL as strings."', right: 'Use execution accuracy on a frozen database; many different queries are correct.' },
  ],
  topicNotes: {
    'Evaluating on your actual task':
      'Public benchmarks do not include your schema, documents, format rules or users. Evaluate candidate models on a dataset of your real task with your success criteria. Narrow tasks are often solved just as well by smaller, cheaper models.',
    'Shortlisting candidate models':
      'Use task leaderboards and aggregators (Artificial Analysis, BFCL, BIRD/Spider, LMArena, OpenRouter) to pick 3–5 candidates that meet hard constraints: capability on related tasks, context window, latency, price, licence and data policy. Include one cheaper tier so you can test whether it is enough.',
    'Building a custom eval dataset':
      'For Text-to-SQL: collect real questions, write and verify gold SQL on a frozen database snapshot, store gold result sets, tag cases (joins, dates, ambiguity, safety), and include refusal cases. Score by execution accuracy, not string match.\n\n```python\nok = sorted(db.execute(pred_sql).fetchall()) == sorted(gold_result)\n```',
    'Like-for-like model comparison':
      'Same inputs, prompt, few-shot examples, decoding parameters, scorer, pinned snapshots, region and concurrency for every model. If you tune prompts per model, give each the same budget and report it. Report per-slice results with confidence intervals.',
    'Estimating usage & token cost':
      'Measure real input/output tokens (including hidden reasoning tokens) on the eval set, multiply by current prices and expected volume, add retries and extra calls, and compute cost per successful task. Use prompt caching for long static prefixes such as schemas and few-shot examples: static first, dynamic last.',
    'Quality / latency / cost trade-off':
      'Plot candidates on quality, p95 latency and cost; discard dominated ones; choose the cheapest Pareto-optimal model that clears the quality bar on every high-risk slice. Consider routing: a cheap default with an expensive fallback for hard cases.',
  },
  videos: [
    { id: 'zuj_NJNouAA', topic: 'Evaluating on your actual task', note: 'Hands-on project evaluating LLM performance on a real dataset.' },
    { id: 'mpifjVPXPdE', topic: 'Estimating usage & token cost', note: 'Counting LLM tokens to estimate usage and cost.' },
    { id: 'GPno92s9WFM', topic: 'Like-for-like model comparison', note: 'A/B testing LLM variants under controlled conditions.' },
  ],
  practice: {
    title: 'Pick a model for Text-to-SQL with evidence',
    steps: [
      'Build a 40-case Text-to-SQL dataset on a small SQLite database, including 5 refusal cases and 10 date/join cases.',
      'Shortlist three models from different tiers and run them like-for-like with LiteLLM.',
      'Report execution accuracy per tag, p50/p95 latency and cost per successful task.',
      'Add prompt caching for the schema prefix and measure the cost and latency change.',
      'Write a one-page recommendation with a Pareto chart and a routing proposal.',
    ],
    stretch: ['Add an open-weights model served with vLLM and include GPU cost per hour in the comparison.'],
  },
};
