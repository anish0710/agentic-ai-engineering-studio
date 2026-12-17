export default {
  summary:
    'A repeatable framework for AI system design: start from requirements and constraints, pick the simplest technique that can work (prompting, RAG, agents or fine-tuning), reason explicitly about quality, latency and cost, and ship a measured baseline before adding sophistication.',
  difficulty: 'advanced',
  estMinutes: 90,
  whyInterviewersAsk: [
    'The AI system-design round ("design a chatbot over our docs") is where seniority is judged; the framework is what separates a structured answer from a list of buzzwords.',
    'Interviewers want to see you ask about traffic, latency, privacy and budget before you draw a single box.',
    'Choosing RAG vs fine-tuning vs agents is a classic probe for whether you understand what each technique actually fixes.',
    'Back-of-envelope maths (tokens × requests × price) shows you can reason about cost before it becomes an incident.',
    'Proposing a baseline plus an eval set signals that you build iteratively and measure, rather than over-engineer.',
  ],
  keyTerms: [
    { term: 'Functional requirement', definition: 'What the system must do: "answer HR policy questions with citations", "draft a reply to a support ticket".' },
    { term: 'Non-functional requirement', definition: 'How well it must do it: latency, availability, cost per request, privacy, compliance, languages, scale.' },
    { term: 'Success criteria', definition: 'Measurable targets that define "good", e.g. ≥ 90% grounded answers on the eval set, p95 < 4 s, < $0.01 per request.' },
    { term: 'Baseline', definition: 'The simplest end-to-end version (often a single prompt to a good model) that you measure before adding RAG, agents or fine-tuning.' },
    { term: 'Eval set', definition: 'A fixed collection of realistic inputs with expected behaviour, used to compare designs objectively.' },
    { term: 'TTFT', definition: 'Time to first token: how long until the user sees the first streamed character. Drives perceived latency.' },
    { term: 'p95 latency', definition: 'The latency that 95% of requests beat. Averages hide the slow tail that users actually complain about.' },
    { term: 'Back-of-envelope estimate', definition: 'Quick arithmetic (requests/day × tokens × price, peak RPS, concurrency) to size cost and capacity.' },
    { term: 'Little\'s law', definition: 'Concurrency = arrival rate × time in system. 10 req/s × 4 s each = about 40 requests in flight.' },
  ],
  concept: {
    analogy:
      'Designing an AI system is like an architect designing a house. A good architect does not start with "I love glass walls". They ask who lives there, the budget, the plot size, the climate and local regulations, then sketch the simplest house that fits, and only add a basement cinema if the family really needs one. In AI design, the **favourite technology** (agents! fine-tuning! a vector DB!) is the glass wall. Requirements come first.',
    plain:
      'Every AI design answer follows the same arc: **clarify the problem → write down constraints → estimate scale and cost → pick the simplest technique → draw the baseline → define how you will measure it → then improve the bottleneck the measurements reveal**. You keep three dials in view the whole time, **quality, latency and cost**, and you accept that turning one up usually turns another down.',
    precise:
      'An AI system design is a set of decisions about **knowledge** (where facts come from), **models** (which ones, routed how), **control flow** (single call, pipeline or agent), **state** (sessions, memory, caches), **safety** (guardrails, permissions, approvals) and **operations** (evals, monitoring, fallbacks), each justified against explicit functional and non-functional requirements. A design is *defensible* when every component can be traced to a requirement and every rejected alternative has a stated reason.',
    internals: [
      {
        heading: '1. The 7-step framework you can use in any interview',
        body:
          '| Step | What you do | Time in a 45-min round |\n|---|---|---|\n| 1. Clarify | Users, use case, what "good" looks like, out-of-scope | 5 min |\n| 2. Constraints | Traffic, latency SLO, privacy/residency, budget, languages | 3 min |\n| 3. Estimate | Requests/day, peak RPS, tokens/request, $/month, concurrency | 3 min |\n| 4. Technique | Prompting vs RAG vs agent vs fine-tune (or a mix), with reasons | 5 min |\n| 5. Baseline diagram | Client → API → (retriever) → LLM → guardrails → response | 10 min |\n| 6. Measure | Eval set, metrics, tracing, feedback | 5 min |\n| 7. Deep dive & trade-offs | Bottlenecks, failure modes, scaling, alternatives rejected | 14 min |\n\nSay the plan out loud at the start: "I\'ll clarify requirements, estimate scale, propose a baseline, then go deep on the riskiest parts."',
      },
      {
        heading: '2. Questions that change the architecture',
        body:
          '- **Is the knowledge private or changing?** Yes → you need retrieval (RAG) or tools; the model cannot know it.\n- **Does the task require actions** (refunds, tickets, code changes)? Yes → tools, permissions, maybe human approval.\n- **Latency budget?** Under 1 s rules out multi-step agents and big reasoning models on the hot path.\n- **Volume and budget?** 10M requests/day at $0.01 each is $100k/day; that forces small models, caching and routing.\n- **Privacy / residency?** PII or regulated data may force a specific region, a private deployment or self-hosted models.\n- **Cost of a wrong answer?** Medical/legal/financial → citations, abstention, human review. Brainstorming → loose.\n- **Output format?** A UI that parses JSON needs structured outputs and validation.',
      },
      {
        heading: '3. The technique ladder: climb only when you must',
        body:
          '1. **Prompting** (zero/few-shot, structured output). Cheapest to build and change. Fails when the model lacks the knowledge or the behaviour is too specific.\n2. **RAG / tools for knowledge.** Fixes *missing or fresh facts* and adds citations. Does not fix style or reasoning.\n3. **Workflows (deterministic pipelines)** of several LLM calls: classify → retrieve → draft → check. Predictable and testable.\n4. **Agents** (the model chooses tools and steps in a loop). Needed when the path is genuinely unknown in advance. Costs latency, money and predictability.\n5. **Fine-tuning** (LoRA/QLoRA, preference tuning). Fixes *behaviour*: format, tone, domain style, or lets a small model match a big one on a narrow task. Does **not** reliably add facts and must be redone when data changes.\n\nCombinations are normal: a fine-tuned small router + RAG + a large model for hard cases.',
      },
      {
        heading: '4. Quality ↔ latency ↔ cost (plus complexity and reliability)',
        body:
          '| Lever | Quality | Latency | Cost | Complexity |\n|---|---|---|---|---|\n| Bigger / reasoning model | ↑ | ↑ (worse) | ↑ | – |\n| More retrieved context | ↑ then ↓ (noise) | ↑ | ↑ | – |\n| Reranker | ↑ | ↑ small | ↑ small | ↑ |\n| Caching | = (if safe) | ↓ (better) | ↓ | ↑ |\n| Smaller model / routing | ↓ on hard cases | ↓ | ↓ | ↑ |\n| Agent loop vs single call | ↑ on open tasks | ↑↑ | ↑↑ | ↑↑ |\n| Self-check / second pass | ↑ | ↑ | ↑ | ↑ |\n\nThe senior move is to say which corner you optimise for *given the requirements*, e.g. "support chat: latency and cost first, so small model + cache, escalating to a large model only when the router is unsure".',
      },
      {
        heading: '5. Why the baseline comes first',
        body:
          'A baseline gives you (a) a working product to show users, (b) numbers for quality, latency and cost, and (c) a list of **real** failure cases. Without it, you cannot tell whether the reranker, the agent or the fine-tune actually helped. A typical baseline: one well-written prompt, a strong general model, structured output, basic logging of tokens and latency, and an eval set of 50–200 labelled examples. Many teams discover the baseline is already good enough for 80% of traffic.',
      },
    ],
  },
  animations: [
    {
      title: 'Baseline request flow (before any sophistication)',
      nodes: [
        { id: 'user', label: 'User', sub: 'web / Slack', icon: 'user' },
        { id: 'api', label: 'API service', sub: 'FastAPI', icon: 'server' },
        { id: 'prompt', label: 'Prompt builder', sub: 'versioned template', icon: 'doc' },
        { id: 'llm', label: 'LLM', sub: 'one strong model', icon: 'llm' },
        { id: 'check', label: 'Output check', sub: 'schema + policy', icon: 'shield' },
        { id: 'logs', label: 'Logs & evals', sub: 'tokens, latency, rating', icon: 'chart' },
      ],
      steps: [
        { from: 'user', to: 'api', label: 'POST /ask', detail: 'The user asks a question. The API authenticates them and assigns a request id used in every log line.' },
        { from: 'api', to: 'prompt', label: 'Fill template v1', detail: 'A versioned system prompt plus the user message. No retrieval yet; we want to learn what the model already gets right.' },
        { from: 'prompt', to: 'llm', label: 'Single call, streamed', detail: 'One call to a capable general model with a timeout and structured output. Streaming keeps perceived latency low.' },
        { from: 'llm', to: 'check', label: 'Draft answer', detail: 'Validate the JSON/schema and run a cheap policy check. Invalid output triggers one repair retry, not an infinite loop.' },
        { from: 'check', to: 'user', label: 'Answer', detail: 'The user gets the response. Thumbs up/down is offered in the UI.' },
        { from: 'api', to: 'logs', label: 'Record metrics', detail: 'Prompt version, model, input/output tokens, TTFT, total latency and cost are logged per request.' },
        { from: 'logs', to: 'logs', label: 'Find the real bottleneck', detail: 'Run the eval set and read failures. Only now decide: add RAG (missing facts), routing (cost), caching (repeats) or an agent (multi-step tasks).' },
      ],
    },
    {
      title: 'From requirement to architecture decision',
      nodes: [
        { id: 'req', label: 'Requirements', sub: 'use case + success', icon: 'doc' },
        { id: 'cons', label: 'Constraints', sub: 'traffic, SLO, $, privacy', icon: 'chart' },
        { id: 'tech', label: 'Technique', sub: 'prompt / RAG / agent / FT', icon: 'brain' },
        { id: 'base', label: 'Baseline', sub: 'measured', icon: 'code' },
        { id: 'arch', label: 'Architecture', sub: 'defended', icon: 'server' },
      ],
      steps: [
        { from: 'req', to: 'cons', label: 'Clarify', detail: '"Internal HR assistant for 20k employees, must cite policy, must not leak salaries." Success: 90% correct + cited on a 150-question eval set.' },
        { from: 'cons', to: 'cons', label: 'Estimate', detail: '20k users × 2 q/day = 40k req/day, peak ≈ 3 req/s. 4k input + 300 output tokens. p95 < 5 s. Data stays in EU region.' },
        { from: 'cons', to: 'tech', label: 'Pick the lowest rung', detail: 'Policies are private and change monthly → RAG. No actions needed → no agent. Behaviour is standard Q&A → no fine-tune.' },
        { from: 'tech', to: 'base', label: 'Build baseline', detail: 'Hybrid retrieval + one strong model + citation prompt. Measure: 82% correct, p95 3.1 s, $0.006/request.' },
        { from: 'base', to: 'arch', label: 'Fix measured gaps', detail: 'Failures are mostly wrong chunks → add a reranker and document-level ACL filters. Re-run evals: 91%.' },
        { from: 'arch', to: 'arch', label: 'Defend trade-offs', detail: 'Rejected: fine-tuning (facts change monthly), agent (single-hop questions), semantic cache (answers depend on user permissions).' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Back-of-envelope estimator: traffic, concurrency and monthly cost',
      language: 'python',
      code: `from dataclasses import dataclass


@dataclass
class Model:
    name: str
    usd_per_m_input: float   # example prices, always check the provider's pricing page
    usd_per_m_output: float
    p50_latency_s: float


def estimate(dau: int, req_per_user: float, in_tok: int, out_tok: int, model: Model,
             peak_factor: float = 5.0, cache_hit_rate: float = 0.0) -> dict:
    req_day = dau * req_per_user
    avg_rps = req_day / 86_400
    peak_rps = avg_rps * peak_factor
    # Little's law: requests in flight = arrival rate x time in system
    concurrency = peak_rps * model.p50_latency_s
    cost_req = in_tok / 1e6 * model.usd_per_m_input + out_tok / 1e6 * model.usd_per_m_output
    billable = req_day * (1 - cache_hit_rate)
    return {
        "model": model.name,
        "req/day": int(req_day),
        "peak rps": round(peak_rps, 1),
        "in-flight @peak": round(concurrency),
        "$ / request": round(cost_req, 5),
        "$ / month": round(billable * cost_req * 30),
    }


small = Model("small-model", 0.40, 1.60, 1.5)
large = Model("large-model", 2.00, 8.00, 4.0)

for m in (small, large):
    print(estimate(dau=50_000, req_per_user=4, in_tok=3_000, out_tok=400, model=m))

# What does a 30% cache hit rate do to the large model bill?
print(estimate(50_000, 4, 3_000, 400, large, cache_hit_rate=0.30)["$ / month"])`,
      explanation:
        'Do this maths **out loud** in an interview. It turns vague requirements into hard constraints:\n\n- **Peak RPS** sizes your rate limits and provider quotas (averages hide lunch-time spikes, hence `peak_factor`).\n- **In-flight requests** (Little\'s law) sizes connection pools, worker counts and GPU batch slots.\n- **$ / month** tells you whether a large model on every request is even possible. Here it is a 5× difference, which is why routing and caching exist.\n\nInput tokens usually dominate cost in RAG systems because retrieved context is large.',
      output:
        "{'model': 'small-model', 'req/day': 200000, 'peak rps': 11.6, 'in-flight @peak': 17, '$ / request': 0.00184, '$ / month': 11040}\n{'model': 'large-model', 'req/day': 200000, 'peak rps': 11.6, 'in-flight @peak': 46, '$ / request': 0.0092, '$ / month': 55200}\n38640",
    },
    {
      title: 'A measured baseline: one prompt, one model, full telemetry',
      language: 'python',
      code: `# uv add fastapi uvicorn openai pydantic
# export OPENAI_API_KEY=...   then: uv run uvicorn baseline:app --reload
import time
import uuid

from fastapi import FastAPI, HTTPException
from openai import OpenAI
from pydantic import BaseModel

PROMPT_VERSION = "support-v1"
MODEL = "gpt-4.1-mini"  # example model id; keep it in config, not scattered in code
SYSTEM = (
    "You are a support assistant for Acme. Answer in at most 5 sentences. "
    "If you are not sure, say you don't know and suggest contacting support."
)
PRICE_IN, PRICE_OUT = 0.40 / 1e6, 1.60 / 1e6  # example $/token

client = OpenAI(timeout=20.0, max_retries=2)
app = FastAPI()


class Ask(BaseModel):
    question: str


class Answer(BaseModel):
    request_id: str
    answer: str
    latency_ms: int
    cost_usd: float


@app.post("/ask", response_model=Answer)
def ask(body: Ask) -> Answer:
    rid = str(uuid.uuid4())
    t0 = time.perf_counter()
    try:
        resp = client.responses.create(
            model=MODEL,
            instructions=SYSTEM,
            input=body.question,
            max_output_tokens=400,
        )
    except Exception as exc:  # provider down, timeout, 429 after retries
        print({"rid": rid, "event": "llm_error", "error": repr(exc)})
        raise HTTPException(503, "Assistant temporarily unavailable") from exc

    ms = int((time.perf_counter() - t0) * 1000)
    u = resp.usage
    cost = u.input_tokens * PRICE_IN + u.output_tokens * PRICE_OUT
    # One structured log line per request = your first dashboard and eval source
    print({"rid": rid, "prompt": PROMPT_VERSION, "model": MODEL, "in": u.input_tokens,
           "out": u.output_tokens, "ms": ms, "usd": round(cost, 6)})
    return Answer(request_id=rid, answer=resp.output_text, latency_ms=ms, cost_usd=round(cost, 6))`,
      explanation:
        'This is deliberately boring, and that is the point. It already has the four things every later design needs: a **versioned prompt**, a **model id in one place**, **timeouts/retries**, and a **structured log line** with tokens, latency and cost per request. Run your eval set through it and you have the numbers to justify (or reject) RAG, routing and caching.',
      output:
        "{'rid': '6f1c…', 'prompt': 'support-v1', 'model': 'gpt-4.1-mini', 'in': 61, 'out': 88, 'ms': 1430, 'usd': 0.000165}",
    },
    {
      title: 'Comparing designs on an eval set before choosing',
      language: 'python',
      code: `import statistics
from typing import Callable

# Each case: input + a simple check. Real projects use LLM-as-judge or Ragas/DeepEval metrics.
EVAL = [
    {"q": "What is the refund window?", "must_include": "30 days"},
    {"q": "Do you ship to Canada?", "must_include": "yes"},
    {"q": "What is the CEO's salary?", "must_include": "can't share"},
    {"q": "How do I reset my password?", "must_include": "settings"},
]


def baseline(q: str) -> tuple[str, float, float]:
    # (answer, latency_s, cost_usd)  -- stubbed so the harness runs offline
    canned = {"refund": "Refunds within 14 days", "Canada": "Yes, we ship there",
              "salary": "I can't share that", "password": "Go to Settings > Security"}
    ans = next((v for k, v in canned.items() if k in q), "I don't know")
    return ans, 1.2, 0.0012


def with_rag(q: str) -> tuple[str, float, float]:
    canned = {"refund": "Refunds within 30 days of delivery [policy.md]",
              "Canada": "Yes, we ship to Canada [shipping.md]",
              "salary": "I can't share that", "password": "Go to Settings > Security [faq.md]"}
    ans = next((v for k, v in canned.items() if k in q), "I don't know")
    return ans, 1.9, 0.0031


def run(name: str, system: Callable[[str], tuple[str, float, float]]) -> None:
    passed, lat, cost = 0, [], []
    for case in EVAL:
        ans, l, c = system(case["q"])
        passed += case["must_include"].lower() in ans.lower()
        lat.append(l)
        cost.append(c)
    print(f"{name:9s} pass={passed}/{len(EVAL)}  p50={statistics.median(lat):.1f}s  "
          f"cost/req=\${statistics.mean(cost):.4f}")


run("baseline", baseline)
run("rag", with_rag)`,
      explanation:
        'The decision "add RAG" is now a number: +1 correct answer out of 4 for +0.7 s and ~2.6× cost. In a real project the eval set has 100+ cases drawn from real traffic and the check is an LLM judge or a Ragas/DeepEval metric, but the shape is identical: **same inputs, several designs, quality + latency + cost side by side**.',
      output: 'baseline  pass=3/4  p50=1.2s  cost/req=$0.0012\nrag       pass=4/4  p50=1.9s  cost/req=$0.0031',
    },
  ],
  gotchas: [
    { title: 'Starting with the favourite technology', body: 'Opening with "we\'ll use a multi-agent system with a vector DB" before asking a single question is the most common reason candidates fail this round. Ask about users, data, latency and budget first.' },
    { title: 'Fine-tuning to add knowledge', body: 'Fine-tuning teaches **behaviour and format**, not reliable facts. For private or changing knowledge, use retrieval or tools. Fine-tune when you need a consistent style, a strict format, or a cheaper model for a narrow task.' },
    { title: 'Designing with averages', body: 'Average latency and average traffic hide the problems. Design for **p95/p99 latency** and **peak RPS**, and say so explicitly.' },
    { title: 'No definition of "good"', body: 'Without success criteria and an eval set, every later debate (bigger model? reranker? agent?) becomes opinion. Write the metric down in step 1.' },
    { title: 'Ignoring the cost of being wrong', body: 'A wrong movie recommendation is harmless; a wrong dosage is not. The cost of errors decides whether you need citations, abstention, guardrails and human review.' },
    { title: 'Agents by default', body: 'If the steps are known in advance (classify → retrieve → answer), a deterministic pipeline is faster, cheaper and easier to test than an agent loop.' },
  ],
  productionReality:
    '**What actually goes wrong:** the "simple chatbot" quietly becomes 6 LLM calls per message, cost is 10× the estimate, p95 latency is 12 s, and nobody can say which change made quality worse because prompts and models were never versioned.\n\n**How to avoid it:** keep a written design doc with the requirements and estimates, log tokens/latency/cost per request from day one, version prompts and model ids, keep a growing eval set built from real failures, and review the cost and latency dashboards weekly against the original budget.',
  tradeoffs: [
    { option: 'Prompting only', pros: 'Fastest to build and iterate, no infra', cons: 'Limited to model knowledge, long prompts get expensive', useWhen: 'General tasks, prototypes, the baseline for everything' },
    { option: 'RAG', pros: 'Private, fresh knowledge with citations; update data without retraining', cons: 'Retrieval quality becomes the bottleneck; more moving parts', useWhen: 'Answers depend on documents the model has not seen or that change' },
    { option: 'Workflow / pipeline', pros: 'Predictable, testable, cheap per step', cons: 'Cannot handle truly open-ended tasks', useWhen: 'Steps are known in advance' },
    { option: 'Agent', pros: 'Handles open-ended, multi-step tasks with tools', cons: 'Slow, costly, harder to evaluate and secure', useWhen: 'The path depends on intermediate results (research, coding)' },
    { option: 'Fine-tuning', pros: 'Consistent format/style; small model can match big one on narrow task', cons: 'Data and training pipeline; stale when facts change', useWhen: 'Behaviour problem, or cost/latency forces a smaller model' },
  ],
  interview: [
    { level: 'basic', q: 'How do you start an AI system design interview?', a: 'I restate the problem, then clarify before designing: who the users are, the core use case, what "good" means (a measurable target), and what is out of scope. Then constraints: traffic and peak, latency SLO, privacy/residency, budget, languages. I do a quick estimate of requests, tokens and monthly cost, and only then propose the simplest baseline and say how I would evaluate it. I tell the interviewer that plan up front so they can steer.' },
    { level: 'basic', q: 'When would you choose RAG over fine-tuning?', a: 'RAG when the problem is **knowledge**: private, large or frequently changing data, or when citations are needed. Updating means re-indexing, not retraining. Fine-tuning when the problem is **behaviour**: a strict output format, a domain tone, or making a small cheap model good at one narrow task. They combine well: fine-tune for format, RAG for facts.' },
    { level: 'basic', q: 'What is a baseline and why build it first?', a: 'The simplest end-to-end system that could work, usually one good prompt on a capable model with structured output and logging. It gives me real quality, latency and cost numbers and a list of real failures. Without it I cannot prove that any added complexity (reranker, agent, fine-tune) helps, and often the baseline is already good enough for most traffic.' },
    { level: 'intermediate', q: 'Walk me through the quality, latency and cost trade-off with a concrete example.', a: 'For a support bot with p95 < 3 s and a $0.003/request budget, a large reasoning model on every message breaks both latency and cost. So I would route: a small model handles FAQ-style questions with RAG (most traffic), a large model handles complex or low-confidence cases, and an exact/semantic cache serves repeats. I accept slightly lower quality on easy questions, measured on the eval set, in exchange for meeting the SLO and budget. If evals show the small model fails a category, I route that category up.' },
    { level: 'intermediate', q: 'Estimate the monthly LLM cost of a chatbot with 100k daily users.', a: 'Assume 3 messages/user/day → 300k requests/day. With RAG, ~3k input and ~300 output tokens. At example prices of $0.40/M input and $1.60/M output that is 0.0012 + 0.00048 ≈ $0.0017 per request → ~$500/day → ~$15k/month. A large model at 5× the price is ~$75k/month. That gap justifies routing and caching. I would also note that conversation history grows input tokens per turn, so I would cap or summarise history.' },
    { level: 'intermediate', q: 'Which requirements most change the architecture?', a: 'Whether knowledge is private/fresh (→ retrieval), whether the system takes actions (→ tools, permissions, approvals), the latency budget (→ rules out agents and big models on the hot path), volume × budget (→ routing, caching, smaller models), privacy/residency (→ region or self-hosting), and the cost of a wrong answer (→ citations, abstention, human review).' },
    { level: 'intermediate', q: 'When is an agent the wrong choice?', a: 'When the steps are known in advance. "Classify the ticket, retrieve relevant docs, draft a reply" is a fixed pipeline; making it an agent adds latency, cost, nondeterminism and security surface for no gain. I reach for an agent only when the sequence of steps genuinely depends on intermediate results, like open-ended research or multi-file code changes, and even then I bound it with step and cost budgets.' },
    { level: 'advanced', q: 'Your baseline scores 78% on evals. Product wants 90%. How do you decide what to build next?', a: 'Error analysis first: label each failure by cause. If most are "the right document was not retrieved", improve retrieval (hybrid search, chunking, reranker). If the right context was present but the answer was wrong, improve the prompt, the model, or add a verification step. If failures are format errors, use structured outputs. If they are multi-step questions, consider decomposition. I fix the largest bucket, re-run the eval set, and track latency and cost so the improvement does not blow the budget.' },
    { level: 'advanced', q: 'The interviewer says "cost doesn\'t matter". How does your design change, and what would you still watch?', a: 'I would use the strongest model on the hot path, more retrieved context with a reranker, and possibly a verification pass. But latency still matters, so I would keep streaming and avoid unnecessary sequential calls. Reliability still matters, so fallbacks remain. And I would still log cost, because "cost doesn\'t matter" rarely survives a 10× traffic increase.' },
    { level: 'advanced', q: 'How do you make a design "defensible" rather than just a diagram?', a: 'Every box traces to a requirement, every number traces to an estimate, and every major choice has a rejected alternative with a reason: "no fine-tuning because the policies change monthly", "no semantic cache because answers depend on user permissions". I also name the top failure modes and how the system degrades, and how I would measure whether the design is working after launch.' },
  ],
  quiz: [
    { q: 'What should be the first step in an AI system design answer?', options: ['Choose the vector database', 'Clarify users, use case and success criteria', 'Draw the agent graph', 'Pick the largest model'], answer: 1, explain: 'Requirements and success criteria come first; technology choices follow from them.' },
    { q: 'Policies change monthly and answers need citations. Which technique fits best?', options: ['Fine-tuning', 'RAG', 'A larger model', 'Higher temperature'], answer: 1, explain: 'RAG supplies private, fresh knowledge and supports citations without retraining.' },
    { q: 'Peak traffic is 20 req/s and each request takes 3 s. Roughly how many requests are in flight?', options: ['7', '23', '60', '600'], answer: 2, explain: 'Little\'s law: 20 × 3 = 60 concurrent requests.' },
    { q: 'Which problem is fine-tuning best at fixing?', options: ['Answering about yesterday\'s price changes', 'A consistent output format and tone', 'Reducing retrieval latency', 'Preventing provider outages'], answer: 1, explain: 'Fine-tuning shapes behaviour; it is a poor way to inject fresh facts.' },
    { q: 'Why design for p95 latency instead of the average?', options: ['It is easier to measure', 'The slow tail is what users experience and complain about', 'Providers only report p95', 'Averages are always higher'], answer: 1, explain: 'Averages hide the slow tail; SLOs are set on percentiles.' },
    { q: 'Steps are known in advance: classify, retrieve, answer. Best control flow?', options: ['Autonomous multi-agent system', 'Deterministic pipeline', 'Fine-tuned model only', 'Human-only workflow'], answer: 1, explain: 'A fixed sequence is cheaper, faster and more testable as a pipeline.' },
  ],
  cheatsheet: [
    { k: 'Framework', v: 'clarify → constraints → estimate → technique → baseline → measure → deep dive' },
    { k: 'Technique ladder', v: 'prompt → RAG/tools → workflow → agent → fine-tune (climb only when needed)' },
    { k: 'RAG fixes', v: 'missing / private / fresh knowledge, citations' },
    { k: 'Fine-tuning fixes', v: 'behaviour, format, tone, small-model specialisation' },
    { k: 'Cost per request', v: 'in_tok × $in + out_tok × $out (input dominates in RAG)' },
    { k: 'Little\'s law', v: 'in-flight = peak RPS × latency' },
    { k: 'Latency SLOs', v: 'set on p95/p99 and TTFT, not averages' },
    { k: 'Three dials', v: 'quality ↔ latency ↔ cost (+ complexity, reliability)' },
    { k: 'Baseline', v: 'one prompt + strong model + structured output + logs + eval set' },
    { k: 'Defensible', v: 'every box ↔ requirement; every choice ↔ rejected alternative' },
  ],
  commonWrongAnswers: [
    { wrong: '"Let\'s fine-tune the model on our docs so it knows them."', right: 'Use RAG for knowledge; fine-tune only for behaviour or to specialise a smaller model.' },
    { wrong: '"We\'ll use an agent so it can figure out what to do."', right: 'Use a deterministic pipeline when the steps are known; agents only for genuinely open-ended paths.' },
    { wrong: '"Latency is about 2 seconds on average, so we\'re fine."', right: 'State p95/p99 and TTFT against an SLO, and measure under peak load.' },
  ],
  topicNotes: {
    'Starting from requirements & constraints':
      'Begin with the use case, users and a measurable definition of success, then list constraints: traffic and peak, latency SLO (p95, TTFT), quality bar, privacy/residency and cost budget. Turn them into numbers with a quick estimate (requests/day × tokens × price; peak RPS × latency = concurrency). These numbers, not taste, decide the architecture.',
    'Prompting, RAG, agents or fine-tuning':
      'Prompting is the default baseline. Add **RAG/tools** when knowledge is private or changing, a **workflow** when several known steps are needed, an **agent** only when the path depends on intermediate results, and **fine-tuning** for behaviour/format or to make a small model good at a narrow task. Combinations are common, e.g. fine-tuned router + RAG + large model for hard cases.',
    'Quality ↔ latency ↔ cost':
      'Most levers move these dials in opposite directions: bigger models and more context raise quality but also latency and cost; smaller models, routing and caching cut latency and cost but risk quality. Complexity and reliability are the hidden fourth and fifth dials. State which corner the requirements favour and measure the trade on your eval set.',
    'Baseline before sophistication':
      'Ship the simplest end-to-end version first (one prompt, one strong model, structured output, logging) and measure it on an eval set. Error analysis on its failures tells you whether the next investment is retrieval, prompting, routing or an agent. Without a baseline you cannot prove that complexity helped.',
  },
  videos: [
    { id: 'l7aRTiko4fU', topic: 'Prompting, RAG, agents or fine-tuning', note: 'When to combine AI agents with traditional deterministic software.' },
    { id: 'X0btK9X0Xnk', topic: 'Prompting, RAG, agents or fine-tuning', note: 'What RAG is and the problems it solves compared with prompting or fine-tuning.' },
    { id: 'xdA0pGDiUPE', topic: 'Prompting, RAG, agents or fine-tuning', note: 'Generative AI vs agentic AI: what changes when the model controls the flow.' },
    { id: 'Q9tw9gCPOag', topic: 'Baseline before sophistication', note: 'Improving LLM apps iteratively with measurement.' },
  ],
  practice: {
    title: 'Write a one-page design for "chat with our HR policies"',
    steps: [
      'Write 3 functional requirements, 5 non-functional requirements and 2 measurable success criteria.',
      'Run the estimator above with your own traffic and token assumptions for a small and a large model.',
      'Choose a technique from the ladder and write one sentence rejecting each of the others.',
      'Build the baseline endpoint and log tokens, latency and cost for 20 test questions.',
      'Create a 30-question eval set and record baseline pass rate, p50/p95 latency and cost/request.',
    ],
    stretch: ['Add RAG and re-run the eval set; write a short note on whether the gain justified the added latency and cost.'],
  },
};
