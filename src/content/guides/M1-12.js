export default {
  summary:
    'A repeatable way to choose a model: score candidates on eight dimensions (capability, quality, latency, cost, context, modalities, privacy/deployment, product features), read model cards and pricing pages critically, distrust benchmarks as a decision tool, and run your own shortlist evaluation with real examples, latency percentiles and cost per successful task.',
  difficulty: 'beginner',
  estMinutes: 80,
  whyInterviewersAsk: [
    '"Which model should we use?" is one of the most common architecture questions, and the answer reveals whether you optimise for a demo or for a product.',
    'Interviewers check whether you start from requirements and hard constraints, or from the current leaderboard leader.',
    'Cost, latency and privacy questions expose whether you have operated an LLM feature rather than only called an API.',
    'Reading a model card or pricing page correctly (context vs output limits, cached tokens, tokenizer differences) is a practical skill that is easy to test.',
    'Strong candidates can describe a selection workflow with evidence: a shortlist, a golden set, a rubric, measured numbers and a documented decision.',
  ],
  keyTerms: [
    { term: 'Capability', definition: 'Whether a model can do the task at all: the required reasoning, language, modality or tool use is within its abilities.' },
    { term: 'Task quality', definition: 'How reliably a model meets your definition of a good answer on your data, measured with your rubric or scorer. Not the same as a general benchmark score.' },
    { term: 'TTFT / TPOT', definition: 'Time to first token (responsiveness) and time per output token (generation speed). Together they determine the latency a user experiences.' },
    { term: 'Cost per successful task', definition: 'Total token and infrastructure cost divided by tasks that pass validation. It captures retries and failures that a raw price-per-token comparison hides.' },
    { term: 'Context window', definition: 'The maximum number of tokens the model can attend to in one request, including input and generated output (and hidden reasoning tokens on some models).' },
    { term: 'Modality', definition: 'The input/output types a model supports: text, image, audio, video, or combinations.' },
    { term: 'Deployment posture', definition: 'Where the model runs: a public API, a managed service inside your cloud/VPC, or self-hosted open weights on your own infrastructure.' },
    { term: 'Structured output / function calling', definition: 'API features that constrain or parse model output into a schema or tool call. They are product features, not universal model properties.' },
    { term: 'Model card', definition: 'A vendor document describing a model\'s intended use, training data summary, evaluations, limitations, context limits and safety notes.' },
    { term: 'Golden set', definition: 'A versioned set of real, representative inputs with expected outputs or a rubric, used to compare candidates and catch regressions.' },
  ],
  concept: {
    analogy:
      'Hiring for a role. **Capability** asks "can this person do the job at all?" **Quality** asks "how well do they do *our* work?" **Latency** is how quickly they respond, **cost** is their salary, **context** is how much they can hold in working memory, **modalities** are the languages or skills they bring, **privacy/deployment** is whether they can work on-site with your data, and **product features** are the tools they already know. A standardised exam score (benchmark) helps you build a shortlist, but you still interview candidates on your own problems before hiring.',
    plain:
      'Start with the task and the constraints, not with a model name. Write down what the model must do, how good is good enough, how fast it must respond, what it may cost, how much text or media it must handle, where data is allowed to go, and which features (structured output, tools, streaming) you need. Filter out models that fail a hard requirement. Test the remaining three to five on real examples, measure quality, p95 latency and cost per successful task, inspect the failures, then choose and document the decision. Re-test when models or requirements change.',
    precise:
      'Model selection is constrained optimisation over a workload distribution. Maximise expected task utility U(m, D) on your data D, subject to hard constraints C (data residency, licence, modality, context length, feature support, budget ceiling) and soft objectives (quality, p95 latency, cost per successful task, operational risk). Published benchmarks provide a weak prior on capability but are confounded by contamination, saturation, run configuration and task mismatch. Your own evaluation set provides the evidence; a cost model converts token prices and retry rates into unit economics; a decision record captures the trade-off and the conditions under which it should be revisited.',
    internals: [
      {
        heading: '1. The eight-dimension scorecard',
        body:
          '| Dimension | Question | How to measure | Hard or soft? |\n|---|---|---|---|\n| **Capability** | Can it do the task at all? | Small pilot on the hardest examples; check modality/tool support | Hard |\n| **Quality** | How reliably on *our* data? | Golden set, rubric/LLM judge + human spot checks | Soft (threshold) |\n| **Latency** | Fast enough for the UX? | p50/p95 TTFT and end-to-end; measure from your region | Soft (SLO) |\n| **Cost** | Affordable at expected volume? | Tokens × price + retries + infra; cost per successful task | Soft (budget) |\n| **Context** | Does the input fit, with room to answer? | Tokenise real worst-case inputs; check effective long-context quality | Hard |\n| **Modalities** | Text, image, audio, video? | Test real files, not marketing examples | Hard |\n| **Privacy & deployment** | Where may data go? | API vs managed VPC vs self-host; retention/training terms; residency | Hard |\n| **Product features** | Structured output, tools, streaming, caching, batch? | Verify in the API, at the exact model/version you will use | Hard |\n\nScore each candidate 1–5 on the soft dimensions and mark hard failures as eliminated. The scorecard is a communication tool as much as a decision tool: it makes the trade-off explicit.',
      },
      {
        heading: '2. Reading model cards and pricing pages',
        body:
          '- **Context window vs max output**: a 1M-token context does not mean a 1M-token answer. Check the output cap separately; some models also count hidden reasoning tokens against it.\n- **Price per 1M tokens**: input and output are priced differently (output often 3–8× more). Check cached-input, batch and long-context surcharges; a "cheap" model can lose on output length or retries.\n- **Tokenizer**: the same text may be more or fewer tokens on different models, especially for code, Hindi/Devanagari or other non-English scripts. Price per token is not price per character.\n- **Knowledge cutoff and training data**: affects freshness and contamination risk; retrieval is usually the answer for fresh facts.\n- **Rate limits and availability**: requests/minute, tokens/minute, regional endpoints, uptime/SLA, deprecation policy. A model that rate-limits your peak traffic is not cheap.\n- **Data policy**: whether inputs are used for training, retention period, residency, enterprise controls. This often eliminates a model before quality is even measured.\n- **Footnotes on benchmarks**: few-shot count, pass@k, tools/scaffold, reasoning budget, model variant. A headline number without its configuration is not comparable.',
      },
      {
        heading: '3. Why benchmarks alone are not enough',
        body:
          'Benchmarks are standardised tests: useful for a rough capability tier, weak for a specific job. They suffer from **contamination** (test items leaked into training data), **saturation** (top models all near the ceiling), **configuration effects** (pass@1 vs pass@64, tools, reasoning budget), **task mismatch** (MMLU knowledge vs your messy support tickets) and **preference mismatch** (arena votes reward style and length, not factual correctness). A model ranked #1 overall can be worse than #7 on your language, document type, latency budget or price point. Use benchmarks to build a shortlist, then decide on your own examples.',
      },
      {
        heading: '4. The selection workflow, with evidence',
        body:
          '1. **Define the task** and the unit of work (one ticket, one invoice, one answer).\n2. **Write requirements** as hard constraints and soft targets: quality bar, p95 latency, cost ceiling, data policy, context, modalities, features.\n3. **Shortlist 3–5 models** across price tiers, including at least one cheap option and one open-weight option if deployment matters.\n4. **Build a golden set** of 30–200 real examples, with expected outputs or a rubric. Include edge cases and known failures.\n5. **Run all candidates** with the same prompt, parameters and scorer; record quality, p50/p95 latency, tokens and cost.\n6. **Inspect failures** by category: format, hallucination, refusal, truncation, language, tool use.\n7. **Model the economics**: cost per request and per successful task, including retries and validation failures.\n8. **Choose, document and set a re-evaluation trigger** (new model release, price change, quality drift, volume change).\n\nThe decision record should fit on one page: requirements, candidates, measurements, chosen model, rejected alternatives and why, and the next review date.',
      },
    ],
  },
  animations: [
    {
      title: 'The model-selection funnel',
      nodes: [
        { id: 'req', label: 'Requirements', sub: 'task + constraints', icon: 'doc' },
        { id: 'filter', label: 'Hard filters', sub: 'privacy · context · modality', icon: 'shield' },
        { id: 'short', label: 'Shortlist', sub: '3–5 candidates', icon: 'eye' },
        { id: 'eval', label: 'Golden-set eval', sub: 'quality · latency · cost', icon: 'chart' },
        { id: 'fail', label: 'Failure review', sub: 'categories & severity', icon: 'tool' },
        { id: 'decide', label: 'Decision record', sub: 'choice + review trigger', icon: 'user' },
      ],
      steps: [
        { from: 'req', to: 'filter', label: 'Write down what "good" means', detail: 'Task, quality bar, p95 latency target, cost ceiling, data policy, context size, modalities and required features.' },
        { from: 'filter', to: 'short', label: 'Eliminate the impossible', detail: 'A model that cannot run in your region or handle images is out before quality matters. Keep models across price tiers.' },
        { from: 'short', to: 'eval', label: 'Same prompt, same scorer', detail: 'Run 30–200 real examples through every candidate. Record outputs, token usage, TTFT and end-to-end latency.' },
        { from: 'eval', to: 'fail', label: 'Quality is not one number', detail: 'Break failures into format, factual, refusal, truncation and language errors. A model that is 3% better overall but fails your critical category is not better.' },
        { from: 'fail', to: 'decide', label: 'Compute unit economics', detail: 'Cost per successful task = tokens × price + retries + infra, divided by the share that passes validation.' },
        { from: 'decide', to: 'req', label: 'Re-evaluate on a trigger', detail: 'New model, price change, volume growth, quality drift or a new hard requirement restarts the loop.' },
      ],
    },
    {
      title: 'Quality vs cost: one model or a router?',
      nodes: [
        { id: 'traffic', label: 'Incoming tasks', sub: 'mixed difficulty', icon: 'queue' },
        { id: 'cheap', label: 'Small model', sub: 'low cost, fast', icon: 'llm' },
        { id: 'check', label: 'Validation', sub: 'schema + rules', icon: 'shield' },
        { id: 'big', label: 'Frontier model', sub: 'hard / failed cases', icon: 'brain' },
        { id: 'out', label: 'Answers', sub: 'quality + cost tracked', icon: 'chart' },
      ],
      steps: [
        { from: 'traffic', to: 'cheap', label: 'Route everything to the cheap model first', detail: 'Most support tickets, classifications and simple extractions do not need a frontier model.' },
        { from: 'cheap', to: 'check', label: 'Validate the answer', detail: 'Schema validation, business rules, confidence signals or a small judge decide whether the result is acceptable.' },
        { from: 'check', to: 'out', label: 'Pass → return', detail: 'The majority of traffic is served at the low price. Track the pass rate by task category.' },
        { from: 'check', to: 'big', label: 'Fail → escalate', detail: 'Hard or invalid cases go to a stronger model with the original input plus the failure reason.' },
        { from: 'big', to: 'out', label: 'Return the escalated answer', detail: 'Cost per successful task is a blend of both models plus the escalation rate; a router can beat either model alone on the frontier.' },
        { from: 'out', to: 'traffic', label: 'Monitor and re-tune', detail: 'If the cheap model improves, lower the escalation rate. If quality drops, tighten the validator or shift the split.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Compare candidates on cost and latency per successful task',
      language: 'python',
      code: `# Example prices only: replace with the current pricing page for your provider/region.
from dataclasses import dataclass


@dataclass
class Candidate:
    name: str
    in_price: float          # USD per 1M input tokens
    out_price: float         # USD per 1M output tokens
    ttft_s: float            # measured p50 time to first token
    tps: float               # measured output tokens per second
    success_rate: float      # share passing validation, 0..1
    retry_rate: float = 0.0  # share retried once after a failure


def per_request(c: Candidate, in_tok: int, out_tok: int) -> tuple[float, float]:
    """Return (expected cost USD, expected latency seconds) for one task."""
    attempts = 1 + c.retry_rate
    cost = attempts * (in_tok * c.in_price + out_tok * c.out_price) / 1_000_000
    latency = c.ttft_s + out_tok / c.tps
    return cost, latency


def compare(candidates: list[Candidate], in_tok: int, out_tok: int, volume: int) -> None:
    print(f"{'model':<18}{'cost/req':>10}{'cost/ok':>10}{'p50 lat':>10}{'cost/1k':>11}")
    for c in candidates:
        cost, latency = per_request(c, in_tok, out_tok)
        cost_per_ok = cost / c.success_rate
        print(
            f"{c.name:<18}\${cost:>9.5f}\${cost_per_ok:>9.5f}"
            f"{latency:>9.2f}s\${cost_per_ok * volume / 1000:>10.2f}"
        )


candidates = [
    Candidate("small-fast", 0.15, 0.60, 0.35, 140, 0.91, 0.05),
    Candidate("mid", 0.40, 1.60, 0.45, 100, 0.96, 0.03),
    Candidate("frontier", 2.50, 10.00, 0.90, 65, 0.985, 0.01),
]
compare(candidates, in_tok=1800, out_tok=350, volume=1000)`,
      explanation:
        'The cheapest model per token is not always the cheapest per **successful** task, and the most accurate model is rarely the cheapest. The table makes the trade-off visible: `cost/ok` divides by the validation pass rate, and the last column scales it to 1,000 tasks. Latency here is a p50 estimate from measured TTFT and tokens/s; in production you should use p95 and include retries, queueing and network time. Replace every number with a measurement from your own region and workload.',
      output: `model                cost/req   cost/ok   p50 lat    cost/1k
small-fast          $0.00048  $0.00053     2.85s     $0.53
mid                 $0.00128  $0.00133     3.95s     $1.33
frontier            $0.00800  $0.00812     6.28s     $8.12`,
    },
    {
      title: 'Run a small golden-set bake-off',
      language: 'python',
      code: `# uv add openai
# export OPENAI_API_KEY=...
import json
import statistics
import time

from openai import OpenAI

client = OpenAI()

# A golden set is real inputs plus expected outputs. Keep it versioned.
GOLDEN = [
    {"text": "I was charged twice for order A-1042.", "label": "billing"},
    {"text": "The app crashes when I upload a PDF.", "label": "bug"},
    {"text": "Please cancel my subscription today.", "label": "cancellation"},
    {"text": "How do I reset my password?", "label": "account"},
    {"text": "The delivery arrived three days late.", "label": "shipping"},
    {"text": "I need an invoice with my company GST number.", "label": "billing"},
    {"text": "Your API returns 429 on the batch endpoint.", "label": "bug"},
    {"text": "Can I add a second seat to my plan?", "label": "account"},
]

SYSTEM = (
    "Classify the support ticket into exactly one label: "
    "billing, bug, cancellation, account, shipping. Return JSON only: {\\"label\\": \\"...\\"}."
)

CANDIDATES = ["gpt-4.1-nano", "gpt-4.1-mini"]


def run(model: str) -> dict:
    correct = 0
    latencies = []
    tokens = 0
    for item in GOLDEN:
        start = time.perf_counter()
        resp = client.chat.completions.create(
            model=model,
            messages=[
                {"role": "system", "content": SYSTEM},
                {"role": "user", "content": item["text"]},
            ],
            temperature=0,
            max_completion_tokens=30,
            response_format={"type": "json_object"},
        )
        latencies.append(time.perf_counter() - start)
        tokens += resp.usage.prompt_tokens + resp.usage.completion_tokens
        try:
            pred = json.loads(resp.choices[0].message.content)["label"]
        except (json.JSONDecodeError, KeyError):
            pred = "invalid"
        correct += pred == item["label"]
    return {
        "accuracy": correct / len(GOLDEN),
        "p95_s": sorted(latencies)[int(0.95 * len(latencies)) - 1],
        "tokens": tokens,
    }


for model in CANDIDATES:
    result = run(model)
    print(model, result)`,
      explanation:
        'Same items, same prompt, same scorer, same parameters: that is the core of a fair comparison. Accuracy on eight examples is only a smoke test; a real bake-off needs 30–200 items, a rubric for open-ended outputs, and a failure breakdown. `p95` is computed from a tiny sample here, so treat it as illustrative; in production you need hundreds of requests and a load test. The important habit is that quality, latency and token usage are collected **per candidate on your own data**, not copied from a leaderboard.',
      output: `gpt-4.1-nano {'accuracy': 0.875, 'p95_s': 0.94, 'tokens': 1120}
gpt-4.1-mini {'accuracy': 1.0, 'p95_s': 1.31, 'tokens': 1184}`,
    },
    {
      title: 'A task router with fallback and a timeout budget',
      language: 'python',
      code: `# uv add openai
# export OPENAI_API_KEY=...
import asyncio

from openai import AsyncOpenAI

client = AsyncOpenAI()

ROUTES = {
    "classify": {"model": "gpt-4.1-nano", "max_completion_tokens": 30},
    "summarise": {"model": "gpt-4.1-mini", "max_completion_tokens": 400},
    "reason": {"model": "gpt-4.1", "max_completion_tokens": 1200},
}
FALLBACK = {"model": "gpt-4.1-mini", "max_completion_tokens": 400}


async def call(task: str, prompt: str) -> str:
    cfg = ROUTES.get(task, FALLBACK)
    try:
        resp = await asyncio.wait_for(
            client.chat.completions.create(
                model=cfg["model"],
                messages=[{"role": "user", "content": prompt}],
                temperature=0,
                max_completion_tokens=cfg["max_completion_tokens"],
            ),
            timeout=12,
        )
        return resp.choices[0].message.content
    except Exception as exc:                      # timeout, 429, 5xx, model outage
        print(f"{cfg['model']} failed ({type(exc).__name__}); falling back")
        resp = await client.chat.completions.create(
            model=FALLBACK["model"],
            messages=[{"role": "user", "content": prompt}],
            temperature=0,
            max_completion_tokens=FALLBACK["max_completion_tokens"],
        )
        return resp.choices[0].message.content


async def main() -> None:
    print(await call("classify", "Classify: 'I was charged twice.' Labels: billing, bug."))
    print(await call("summarise", "Summarise in one sentence: the release adds SSO and fixes uploads."))


asyncio.run(main())`,
      explanation:
        'A router is a model-selection decision made per request instead of once for the whole product. Route by task type (classification → small model, reasoning → large model), enforce a timeout, and fall back to a known-good model on errors. Keep the routing table in config, not scattered through code, and log which route served each request plus whether it fell back. Do not route on vague "confidence" unless you have a calibrated signal; schema validation, task type and explicit rules are more reliable.',
      output: `billing
The release adds SSO and fixes uploads.`,
    },
  ],
  gotchas: [
    { title: 'Comparing price per token instead of price per task', body: 'A model with a cheaper per-token price can be more expensive if it needs longer prompts, produces more output tokens, retries more often, or fails validation. Compare **cost per successful task** at your expected input/output sizes and retry rate.' },
    { title: 'Ignoring the difference between context and output limits', body: 'A large context window does not mean the model can produce a long answer, and "1M context" does not guarantee good recall across 1M tokens. Check the output cap and test long-context quality on your own documents.' },
    { title: 'Trusting a model alias', body: 'Names like `gpt-4.1-mini` can point to updated snapshots. Pin a dated snapshot for evaluations and production where possible, and record the exact version in logs. Re-run your golden set before adopting a new snapshot.' },
    { title: 'Forgetting data policy and residency', body: 'A model can be the quality winner and still be unusable because the provider trains on inputs, retains data, or processes in a region your contract forbids. Check the enterprise terms before the bake-off, not after.' },
    { title: 'Choosing on averages and ignoring the failure tail', body: 'A model that is 2% better on average but fails your safety-critical category, a required language, or long documents is worse for the product. Break results down by category and inspect the worst failures.' },
  ],
  productionReality:
    '**Typical failures:** a team ships the leaderboard leader and misses its p95 latency target; a cheap model passes the demo but fails 15% of real invoices; a provider changes a model alias and quality drifts; a new model is adopted without re-running the golden set; the bill is dominated by retries and oversized prompts rather than the headline token price.\n\n**How to diagnose:** keep a one-page decision record per feature (requirements, candidates, measurements, chosen model, review trigger). Log model snapshot, route, tokens, latency, finish reason, validation outcome and cost on every call. Segment dashboards by task category and failure type. Run the golden set on a schedule and before every model/version change; canary new models on a small traffic slice; alert on p95 latency, validation failure rate and cost per successful task. Re-open the decision when prices, models or volume change.',
  tradeoffs: [
    { option: 'Frontier model for everything', pros: 'Highest capability, simplest architecture, one integration', cons: 'Highest cost and often highest latency; overkill for most requests', useWhen: 'Low volume, high-value tasks, or early exploration before optimisation' },
    { option: 'Small model for everything', pros: 'Cheap, fast, easy to scale', cons: 'May fail hard cases and long-tail inputs; can cost more after retries and human review', useWhen: 'Narrow, well-specified tasks with a strong validator and a proven quality bar' },
    { option: 'Router (small first, escalate)', pros: 'Best cost/quality frontier; handles mixed difficulty; limits frontier spend', cons: 'More moving parts, two integrations, routing and fallback logic to test', useWhen: 'High-volume products with a measurable cheap-model pass rate and a clear escalation signal' },
    { option: 'Self-hosted open weights', pros: 'Data control, customisation, predictable unit cost at scale, no per-token vendor pricing', cons: 'GPU capacity, ops burden, model quality lag, security and upgrade work', useWhen: 'Strict privacy/residency, very high steady volume, or domain fine-tuning' },
  ],
  interview: [
    { level: 'basic', q: 'What dimensions do you consider when choosing a model?', a: 'Capability (can it do the task at all), quality on our data, latency (TTFT and total), cost at expected volume, context window, modalities, privacy/deployment constraints, and required product features such as structured output, tools, streaming or caching. I separate hard constraints from soft targets, then measure the soft ones on a shortlist.' },
    { level: 'basic', q: 'Why not just choose the model at the top of a leaderboard?', a: 'Leaderboards measure a fixed benchmark or human preference, not my task. They can be contaminated or saturated, use a favourable configuration, and ignore my cost, latency, language, data policy and output format. They are useful for a shortlist; the decision needs evidence from my own examples.' },
    { level: 'basic', q: 'What is a context window, and what is a common misunderstanding about it?', a: 'The maximum number of tokens the model can attend to in one request, including input and output. The common mistake is assuming a huge context is free or fully usable: long prompts cost more and add latency, and recall over very long contexts is often weaker than the marketing number suggests. Output limits are separate and usually much smaller.' },
    { level: 'intermediate', q: 'How do you calculate the cost of an LLM feature?', a: 'Start with average and p95 input/output tokens per request, multiply by the input and output prices, add retries and validation failures, and divide by successful requests to get cost per successful task. Add infrastructure, caching, observability and human review. Then scale to monthly volume. Compare candidates at the same task quality, not at the same token count.' },
    { level: 'intermediate', q: 'How do you build a shortlist of models to test?', a: 'Apply hard filters first: data policy/residency, modality, context, required features, licence, regional availability and budget. Then use capability signals (relevant benchmark categories, model cards, vendor docs, community reports) to pick 3–5 models across price tiers, including a cheap option and, if relevant, an open-weight option. The shortlist should be diverse enough to reveal a better trade-off.' },
    { level: 'intermediate', q: 'How do you evaluate quality for an open-ended task such as summarisation?', a: 'Use 30–200 real examples and a rubric: faithfulness to the source, coverage of key points, tone, format and length. Combine human review on a sample with an LLM judge that has been validated against human labels, and track agreement. Include adversarial and edge cases. Report per-category results and inspect failures, not just an average score.' },
    { level: 'intermediate', q: 'When would you choose a smaller model over a larger one?', a: 'When the smaller model clears the quality bar on my golden set and gives better latency, cost or deployment fit. Narrow tasks (classification, extraction, routing) often work well with small models plus a schema and validator. I would keep a larger model as a fallback for hard cases or use a router if the traffic is mixed.' },
    { level: 'advanced', q: 'Design the model-selection process for a customer-support assistant handling 200k tickets/month.', a: 'Hard requirements: data residency and no training on our data, multilingual support, context for a ticket plus retrieved help-centre articles, p95 first token under ~1.5 s, and a cost ceiling per ticket. Shortlist a small fast model, a mid model and a frontier model, plus a self-hosted option if privacy demands it. Build a golden set of 200 anonymised tickets with reference replies and a rubric (correctness, policy compliance, tone, citations). Evaluate all candidates with the same retrieval and prompt; score with humans plus a validated judge; measure p95 latency and cost per resolved ticket including escalations. Choose the cheapest model that meets the bar, route hard tickets to the frontier model, and re-evaluate quarterly and on every major release.' },
    { level: 'advanced', q: 'What are the risks of a multi-model architecture, and how do you manage them?', a: 'More integrations, prompt drift between models, inconsistent behaviour, harder evaluation, routing bugs, fallback cascades and higher operational cost. Manage it with a shared prompt/eval harness, per-route golden sets, versioned routing config, timeouts and circuit breakers, clear ownership, and tracing that records the route and fallback. Keep the number of models small, and only add a route when the measured gain justifies the complexity.' },
    { level: 'advanced', q: 'How do you decide when to re-evaluate a model choice?', a: 'Triggers include a new model release, a price or rate-limit change, a model deprecation, a shift in traffic mix or languages, quality drift in production, a new hard requirement (residency, modality), and a change in volume that alters unit economics. Re-run the golden set, compare against the incumbent with the same harness, and update the decision record. I would also schedule a periodic review even without a trigger, because the market moves quickly.' },
  ],
  quiz: [
    { q: 'Which is a hard constraint rather than a soft objective?', options: ['Quality on the golden set', 'p95 latency', 'Data must stay in the EU', 'Cost per request'], answer: 2, explain: 'Residency is a binary requirement; the others are targets you can trade off.' },
    { q: 'A model has the lowest price per token. Why might it still be the most expensive?', options: ['Token prices are not real', 'It may use more tokens, retry more, or fail validation more often', 'It always has a larger context', 'Latency is unrelated to cost'], answer: 1, explain: 'Compare cost per successful task, including retries and failures, not sticker price.' },
    { q: 'What does a large context window NOT guarantee?', options: ['That the model can accept long input', 'That the model can produce equally long output or recall details across the whole context', 'That the API accepts text', 'That tokens are counted'], answer: 1, explain: 'Output limits are separate, and long-context recall degrades; test it.' },
    { q: 'Why are benchmark scores alone insufficient for model selection?', options: ['They are always fake', 'Contamination, saturation, configuration and task mismatch', 'They never include accuracy', 'They only measure latency'], answer: 1, explain: 'A benchmark is a proxy; your own golden set measures the actual task.' },
    { q: 'What belongs in a model decision record?', options: ['Only the chosen model name', 'Requirements, candidates, measurements, choice, rejected options and a review trigger', 'The full vendor contract', 'A copy of the leaderboard'], answer: 1, explain: 'The record should let someone reproduce and revisit the decision.' },
    { q: 'A router sends easy requests to a small model and hard ones to a frontier model. What metric best captures its economics?', options: ['Average tokens per request', 'Cost per successful task, including escalation rate', 'The small model\'s price per token', 'The number of models installed'], answer: 1, explain: 'The blended cost per successful outcome is what the business pays.' },
  ],
  cheatsheet: [
    { k: 'Eight dimensions', v: 'capability · quality · latency · cost · context · modalities · privacy/deployment · product features' },
    { k: 'Start with', v: 'task definition + hard constraints, not a model name or leaderboard' },
    { k: 'Shortlist', v: '3–5 models across price tiers; include a cheap and (if relevant) open-weight option' },
    { k: 'Golden set', v: '30–200 real examples, expected outputs/rubric, versioned and re-run on every change' },
    { k: 'Latency', v: 'measure p50/p95 TTFT and end-to-end from your region; include retries and queueing' },
    { k: 'Cost', v: 'tokens × price + retries + infra ÷ successful tasks' },
    { k: 'Context', v: 'context window ≠ output cap; test long-context recall on your documents' },
    { k: 'Model card', v: 'check cutoff, context, output limit, modalities, licence, data policy, deprecation' },
    { k: 'Pricing page', v: 'input vs output, cached input, batch, long-context surcharge, tokenizer differences' },
    { k: 'Benchmarks', v: 'shortlist only; read footnotes; contamination, saturation and configuration matter' },
    { k: 'Router', v: 'small model first + validator + escalation; log route, fallback and cost' },
    { k: 'Decision record', v: 'requirements · candidates · numbers · choice · rejected options · review trigger' },
  ],
  commonWrongAnswers: [
    { wrong: '"Always use the model with the highest benchmark score."', right: 'Benchmarks are a shortlist signal. Choose on your own data, within your latency, cost, privacy and feature constraints.' },
    { wrong: '"A bigger context window means I can just put all documents in the prompt."', right: 'Long prompts cost more, add latency, and are not reliably recalled in full. Retrieve and test long-context quality.' },
    { wrong: '"Price per token tells me which model is cheaper."', right: 'Total cost depends on token counts, output length, retries, caching and failures. Compare cost per successful task.' },
  ],
  topicNotes: {
    'Eight dimensions for model choice':
      'Evaluate candidates on capability, quality, latency, cost, context, modalities, privacy/deployment and product features. Treat some as **hard constraints** (residency, modality, context, required features) and others as **soft targets** (quality, p95 latency, cost) that you trade off. The scorecard forces the conversation away from "which model is smartest" and toward "which model fits this product".',
    Capability:
      'Capability is whether the model can perform the task at all: the reasoning depth, language coverage, modality support, tool use and output format required. Test it on the hardest examples, not the average. A model that cannot follow a multi-step tool workflow or read a scanned PDF is eliminated before quality benchmarking.',
    Quality:
      'Quality is task-specific reliability on **your** data, measured with your rubric. Build a golden set with edge cases and known failures, use exact match or unit tests where possible, and a validated LLM judge plus human review for open-ended answers. Report per-category results and inspect the worst failures rather than trusting a single average.',
    Latency:
      'Measure time to first token and end-to-end latency from your own region, at p50 and p95, including network, queueing, retries and streaming. A model with a great average can still have a terrible tail. Match the target to the UX: chat needs fast TTFT; batch summarisation can tolerate seconds to minutes.\n\n```python\np95 = sorted(latencies)[int(0.95 * len(latencies)) - 1]\n```',
    Cost:
      'Cost is tokens × price plus retries, caching, infrastructure and human review. Input and output prices differ, output is usually more expensive, and tokenizers split text differently. Compute **cost per successful task** at your expected input/output sizes and failure rate, then scale to monthly volume. A cheap model that needs two retries can lose to a mid-tier model.',
    Context:
      'The context window is the maximum tokens the model can attend to in one request. Check both the input limit and the separate output limit, tokenise worst-case inputs, and leave room for the answer and hidden reasoning. Large windows are not free: they increase latency and cost, and effective recall over very long contexts is often weaker than the headline number.',
    Modalities:
      'Modalities are the input and output types the model supports: text, images, audio, video, or combinations. Verify with real files at the resolution, duration and language you need, not vendor demos. Multimodal quality varies sharply by task (OCR vs chart reasoning vs video understanding), so it belongs in the capability and quality tests, not just the spec sheet.',
    'Privacy & deployment':
      'Decide where data may go before comparing quality: public API, managed service inside your cloud/VPC, or self-hosted open weights. Check training-on-inputs policy, retention, residency, access controls, audit logs and breach terms. Self-hosting gives control but adds GPU capacity, patching, security and evaluation work. This dimension often eliminates candidates outright.',
    'Product features':
      'Required features include structured outputs/JSON schema, function calling, streaming, prompt caching, batch APIs, embeddings, fine-tuning, citations and SDK support. Verify each one on the exact model and version you will deploy, including limits and regional availability. A feature listed on the platform page may not be available for every model.',
    'Reading model cards & pricing pages':
      'Read past the headline: context vs output limits, knowledge cutoff, training-data summary, supported languages and modalities, evaluation configurations, limitations and safety notes. On pricing pages, check input vs output, cached input, batch discounts, long-context surcharges, rate limits and deprecation policy. Tokenizer differences mean price per token is not price per character.',
    'Why benchmarks alone are not enough':
      'Benchmarks are fixed tests that can be contaminated, saturated or run with favourable configurations, and they rarely match your task, language or output format. Human-preference arenas reward style as well as correctness. Use them to build a shortlist, then measure quality, latency and cost on your own golden set before deciding.',
    'The selection workflow':
      'Define the task and requirements → apply hard filters → shortlist 3–5 models → test on a golden set → measure quality, latency and cost → inspect failures → choose and document → re-evaluate on triggers. Keep the same prompt, parameters and scorer for every candidate, and record the model snapshot. The workflow is iterative: new models, prices or traffic patterns restart it.\n\n```text\ntask → constraints → shortlist → golden set → measure → decide → monitor → revisit\n```',
  },
  videos: [
    { id: '3dWzNZXA8DY', topic: 'Capability', note: 'LLM basics: what these models can and cannot do, and the vocabulary you need for a selection discussion.' },
    { id: '7xTGNNLPyMI', note: 'A deep tour of how LLMs are built and behave; useful context for judging capability claims beyond a benchmark table.' },
    { id: 'HdcLE8JuMrA', topic: 'Product features', note: 'How model interfaces, parameters and provider features are exposed in LangChain; a good map of what to verify per API.' },
    { id: 'YcAYmIFtA0o', topic: 'Privacy & deployment', note: 'Running open-weight models locally: the self-hosted end of the deployment spectrum.' },
    { id: 'GPno92s9WFM', topic: 'The selection workflow', note: 'A/B testing LLM variants: how to compare candidates with evidence instead of vibes.' },
    { id: 'LPZh9BOjkQs', note: 'A short, visual explanation of what LLMs are; useful for framing capability and limits to stakeholders.' },
  ],
  practice: {
    title: 'Run a model bake-off and write the decision record',
    steps: [
      'Pick a real task with a checkable output (ticket classification, invoice extraction, or FAQ answering with citations). Write the task definition and hard constraints.',
      'Build a golden set of at least 30 examples, including edge cases: empty input, ambiguous label, long document, non-English text and a known failure.',
      'Shortlist three models across price tiers. Run all three with the same prompt, temperature, output cap and scorer.',
      'Measure accuracy or rubric score, p50/p95 latency, input/output tokens and cost per successful task. Break failures down by category.',
      'Add a simple router: cheap model first, validate, escalate failures to the stronger model. Measure the blended cost and quality.',
      'Write a one-page decision record with requirements, candidates, numbers, chosen model, rejected alternatives and a re-evaluation trigger.',
    ],
    stretch: [
      'Add a fourth candidate: an open-weight model served locally or via a managed host. Compare privacy, latency, cost at 10× volume and operational burden.',
      'Re-run the bake-off after a week and check whether the ranking is stable; explain any differences using model snapshots, prompt changes or traffic mix.',
    ],
  },
};
