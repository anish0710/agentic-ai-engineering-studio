export default {
  summary:
    'How to design, defend and debug agentic systems in an interview: scoping an agent for a real business task, choosing a deterministic workflow versus an autonomous agent, reasoning about tools, MCP, memory and multi-agent setups, handling the classic failure modes (loops, bad tool choice, tool errors, nondeterminism, cost, context rot, over-powered permissions), adding human-in-the-loop checkpoints, and debugging from trajectories.',
  difficulty: 'advanced',
  estMinutes: 120,
  whyInterviewersAsk: [
    'Agents are the fastest-growing GenAI pattern and also the one most often over-engineered, so judgement about autonomy is a key hiring signal.',
    'Agent incidents (runaway loops, wrong refunds, leaked data) have real blast radius; interviewers want candidates who design for containment.',
    '"It worked in testing but fails in production" is the standard agent debugging prompt; it tests trace literacy and systematic thinking.',
    'Many candidates jump to multi-agent frameworks; interviewers reward those who start with a workflow and justify each step up in autonomy.',
  ],
  keyTerms: [
    { term: 'Agent loop', definition: 'The model repeatedly decides an action (tool call or final answer), the runtime executes it, and the observation is appended to context, until a stop condition.' },
    { term: 'Workflow', definition: 'A predefined graph of steps where code decides the control flow and LLMs fill in individual steps (classify, extract, draft).' },
    { term: 'Trajectory', definition: 'The full ordered record of an agent run: prompts, model outputs, tool calls with arguments, observations, tokens, latency and final result.' },
    { term: 'MCP (Model Context Protocol)', definition: 'An open protocol for exposing tools, resources and prompts from servers to LLM clients through a standard interface, so integrations are reusable across apps.' },
    { term: 'Blast radius', definition: 'The worst-case damage if the agent does the wrong thing: what data it can read, what it can change, how much it can spend.' },
    { term: 'Human-in-the-loop (HITL)', definition: 'A checkpoint where execution pauses for a person to approve, edit or reject a proposed consequential action.' },
    { term: 'Context degradation', definition: 'Quality loss as the context fills with long tool outputs and history: the model loses the goal, repeats work or ignores instructions.' },
    { term: 'Least privilege', definition: 'Each tool and credential gets only the minimum scope needed (read-only, one table, capped amount), enforced in code, not in the prompt.' },
  ],
  concept: {
    analogy:
      'Think of hiring a **new operations assistant**. You would not give them the company credit card, admin access to every system and the instruction "handle customer issues". You would give them a checklist for common cases (a **workflow**), let them use judgement only for the messy ones (an **agent**), give them read access broadly but write access narrowly (**least privilege**), require a manager\'s sign-off above $200 (**HITL**), and review their activity log when something goes wrong (**trajectory**). Good agent design is good delegation.',
    plain:
      'An agent is an LLM in a loop that chooses its own next step using tools. That flexibility is powerful for open-ended tasks but costs predictability, latency, money and safety. In interviews, start from the business task, use the **least autonomy that solves it**, constrain tools and budgets in code, put humans in front of consequential actions, and make every run observable so you can debug trajectories.',
    precise:
      'An agentic system is a control loop `state → policy (LLM) → action → environment → observation → state\'` bounded by stop conditions (goal reached, max steps, budget, timeout, escalation). Reliability is a function of: tool interface quality (names, descriptions, typed schemas, errors that are informative), context management (what is kept, summarised or retrieved per step), guardrails (permissions, validation, approval gates), and evaluation over **trajectories** (task success, step efficiency, tool-call accuracy, cost) rather than single outputs.',
    internals: [
      {
        heading: '1. Designing an agent for a business task',
        body:
          'Example: *"Resolve tier-1 refund requests for an e-commerce company."*\n\n1. **Define success and limits**: resolved without escalation, correct policy applied, refund ≤ $200 automated, CSAT, cost per ticket < $0.10, p95 < 60s.\n2. **Tools** (typed, narrow): `get_order(order_id)`, `get_policy(topic)`, `issue_refund(order_id, amount, reason)` (capped, idempotency key), `escalate(ticket_id, summary)`.\n3. **Planning**: most tickets follow three patterns, so a router plus workflows handles 80%; an agent handles the long tail.\n4. **Memory**: short-term = the ticket thread; long-term = customer history from the CRM via a tool, not a growing prompt.\n5. **Guardrails**: refunds over threshold or flagged accounts go to HITL; all writes are logged and reversible where possible.\n6. **Evals**: 200 historical tickets replayed in a sandbox with expected outcomes.',
      },
      {
        heading: '2. Workflow or autonomous agent?',
        body:
          '| Question | Workflow | Agent |\n|---|---|---|\n| Are the steps known in advance? | Yes | No, they depend on what is discovered |\n| Is predictability/auditability critical? | Yes | Less so |\n| Latency/cost budget | Tight | Can afford several model calls |\n| Variety of inputs | Low–medium | High, long tail |\n| Failure cost | Any | Must be contained |\n\nThe autonomy ladder: **single call → chain → router → workflow with LLM steps → single agent with tools → multi-agent**. Move up one rung only when an eval shows the lower rung cannot reach the quality bar.',
      },
      {
        heading: '3. Tools, MCP, memory and multi-agent',
        body:
          '- **Tools**: few, well-named, typed (JSON Schema/Pydantic), with descriptions that say *when* to use them; return compact, structured results and actionable errors.\n- **MCP**: wrap internal systems as MCP servers (tools/resources/prompts) so any MCP-capable client or agent can reuse them; run remote servers with OAuth and per-user scopes; treat third-party servers as untrusted code and content.\n- **Memory**: working memory (current context), episodic (past runs/summaries), semantic (facts in a DB or vector store). Retrieve memory into context deliberately; never let it grow unbounded.\n- **Multi-agent**: justified for genuinely separable roles with isolated context (a researcher sub-agent that returns a summary) or parallelism. Costs: more tokens (often several times a single agent), coordination failures, harder debugging.',
      },
      {
        heading: '4. The failure catalogue and its containment',
        body:
          '| Failure | Symptom | Containment |\n|---|---|---|\n| Runaway loop | Same tool + args repeated, steps hit max | Max steps, repeated-action detector, budget, "no progress" check |\n| Poor tool selection | Wrong tool or invented args | Fewer, clearer tools; descriptions with examples; tool-call evals; routing |\n| Tool failures | Timeouts, 500s, schema errors | Retries with backoff, informative errors back to the model, fallbacks, circuit breakers |\n| Nondeterministic trajectories | Same input, different paths | Low temperature, pinned model versions, structured outputs, evaluate distributions over N runs |\n| Excessive token/cost | Huge contexts, many calls | Token/cost budgets per run, summarise tool outputs, cheaper models for sub-steps, caching |\n| Context degradation | Forgets goal, repeats work | Trim/summarise history, keep goal and plan pinned, sub-agents with fresh context |\n| Over-powered permissions | Agent can delete, pay, email anyone | Least-privilege credentials, allow-lists, caps, HITL, sandboxing, audit logs |',
      },
      {
        heading: '5. Debugging from the trajectory',
        body:
          'When an agent passes tests but fails in production, compare trajectories, not just outputs:\n\n1. Pull failing production traces (OpenTelemetry/LangSmith/Phoenix/Langfuse) and successful test traces for similar tasks.\n2. Find the **first divergent step**: the first tool choice, argument or observation that differs.\n3. Classify the cause: **input distribution** (real requests are longer, multilingual, ambiguous), **environment** (prod tools return bigger payloads, slower, different errors, pagination), **context** (overflow after step N), **model** (different version or temperature), or **permissions** (tool works in staging with admin creds).\n4. Reproduce with the recorded observations (replay), fix the tool interface, prompt or guardrail, and add the trace as an eval case.',
      },
    ],
  },
  animations: [
    {
      title: 'A guarded agent loop with a human checkpoint',
      nodes: [
        { id: 'user', label: 'Customer ticket', icon: 'user' },
        { id: 'agent', label: 'Agent (LLM)', sub: 'policy', icon: 'agent' },
        { id: 'guard', label: 'Guard layer', sub: 'budget · perms · loop check', icon: 'shield' },
        { id: 'tools', label: 'Tools / MCP', sub: 'orders, policy, refunds', icon: 'tool' },
        { id: 'human', label: 'Human approver', icon: 'eye' },
        { id: 'trace', label: 'Trace store', sub: 'OpenTelemetry', icon: 'chart' },
      ],
      steps: [
        { from: 'user', to: 'agent', label: '"Refund my broken blender"', detail: 'The ticket and a pinned goal/plan enter context. The agent has four narrow, typed tools and a step limit of 8.' },
        { from: 'agent', to: 'guard', label: 'Propose get_order(1234)', detail: 'Every proposed action goes through the guard: is the tool allowed, are arguments valid against the schema, is the budget left, is this a repeat of a previous call?' },
        { from: 'guard', to: 'tools', label: 'Execute read-only call', detail: 'Read tools run immediately with a timeout and retry. The large JSON result is summarised to the fields the agent needs before entering context.' },
        { from: 'tools', to: 'agent', label: 'Observation', detail: 'Order is 12 days old, $340, eligible under the 30-day policy. The agent proposes issue_refund(1234, 340).' },
        { from: 'guard', to: 'human', label: 'Amount > $200 → approval', detail: 'Consequential writes above a threshold pause the run and create an approval task with the proposed action, evidence and the agent\'s reasoning summary.' },
        { from: 'human', to: 'tools', label: 'Approve → refund executes', detail: 'The refund tool uses an idempotency key so a retry cannot pay twice. Rejections go back to the agent as an observation.' },
        { from: 'agent', to: 'trace', label: 'Every step traced', detail: 'Prompt, tool name, args, observation size, tokens, cost and latency are recorded per step. This trajectory is what you debug and evaluate.' },
      ],
    },
    {
      title: 'Debugging a production-only agent failure',
      nodes: [
        { id: 'fail', label: 'Failing prod traces', icon: 'chart' },
        { id: 'pass', label: 'Passing test traces', icon: 'doc' },
        { id: 'diff', label: 'First divergent step', icon: 'eye' },
        { id: 'cause', label: 'Classify cause', sub: 'input · env · context · model · perms', icon: 'brain' },
        { id: 'fix', label: 'Fix + eval case', icon: 'shield' },
      ],
      steps: [
        { from: 'fail', to: 'diff', label: 'Align trajectories', detail: 'Group failing runs by task type and line them up step by step against passing test runs for similar tasks.' },
        { from: 'pass', to: 'diff', label: 'Compare tool calls', detail: 'Example: in tests, search_orders returns 3 rows; in production it returns 400 rows of JSON, pushing the goal out of context by step 4.' },
        { from: 'diff', to: 'cause', label: 'Name the class of cause', detail: 'Here it is environment + context: prod data is bigger. Other common causes: real users write differently, staging tools ran with admin credentials, or the model version differs.' },
        { from: 'cause', to: 'cause', label: 'Replay to confirm', detail: 'Replay the recorded observations against the agent with the proposed fix (paginate and summarise tool output) and confirm the trajectory now converges.' },
        { from: 'cause', to: 'fix', label: 'Ship and lock in', detail: 'Deploy behind a flag, add the trace as a regression eval case, and alert on steps-per-task and tokens-per-task so the drift is visible next time.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'A budgeted agent loop with loop detection (provider-agnostic)',
      language: 'python',
      code: `# uv run guarded_loop.py   (stdlib; replace fake_llm with your provider's tool-calling API)
import json
from dataclasses import dataclass, field


@dataclass
class Budget:
    max_steps: int = 8
    max_cost_usd: float = 0.05
    steps: int = 0
    cost_usd: float = 0.0
    seen: dict = field(default_factory=dict)

    def charge(self, tokens_in: int, tokens_out: int) -> None:
        self.steps += 1
        self.cost_usd += tokens_in * 0.4e-6 + tokens_out * 1.6e-6

    def check(self, tool: str, args: dict) -> str | None:
        key = (tool, json.dumps(args, sort_keys=True))
        self.seen[key] = self.seen.get(key, 0) + 1
        if self.seen[key] >= 3:
            return f"loop: {tool} called 3x with identical args"
        if self.steps >= self.max_steps:
            return "max steps reached"
        if self.cost_usd >= self.max_cost_usd:
            return "cost budget exhausted"
        return None


TOOLS = {"search_kb": lambda q: {"hits": []}}  # a tool that keeps returning nothing


def fake_llm(messages):  # a model that keeps retrying the same search: a classic runaway loop
    return {"tool": "search_kb", "args": {"q": "reset 2FA"}, "tokens_in": 3000, "tokens_out": 60}


def run(task: str):
    budget, messages = Budget(), [{"role": "user", "content": task}]
    while True:
        out = fake_llm(messages)
        budget.charge(out["tokens_in"], out["tokens_out"])
        if "final" in out:
            return out["final"]
        stop = budget.check(out["tool"], out["args"])
        if stop:
            print(f"STOP after {budget.steps} steps, \${budget.cost_usd:.4f}: {stop}")
            return "Escalated to a human with the trajectory attached."
        obs = TOOLS[out["tool"]](**out["args"])
        messages.append({"role": "tool", "content": json.dumps(obs)})
        print(f"step {budget.steps}: {out['tool']}({out['args']}) -> {obs}")


print(run("How do I reset 2FA?"))`,
      explanation:
        'Stop conditions belong in **code**, not in the prompt. The loop detector keys on (tool, canonical args); budgets cap both steps and dollars; when a limit trips, the agent **escalates with its trajectory** rather than failing silently. In a real system the same guard also validates arguments and permissions.',
      output: "step 1: search_kb({'q': 'reset 2FA'}) -> {'hits': []}\nstep 2: search_kb({'q': 'reset 2FA'}) -> {'hits': []}\nSTOP after 3 steps, $0.0039: loop: search_kb called 3x with identical args\nEscalated to a human with the trajectory attached.",
    },
    {
      title: 'Least-privilege tools with typed args and a HITL approval gate',
      language: 'python',
      code: `# uv add pydantic   then: uv run tools.py
from typing import Literal

from pydantic import BaseModel, Field, ValidationError


class RefundArgs(BaseModel):
    order_id: str = Field(pattern=r"^ORD-\\d{4,}$")
    amount: float = Field(gt=0, le=1000)  # hard cap enforced in code, whatever the model says
    reason: Literal["damaged", "late", "wrong_item", "other"]


AUTO_APPROVE_LIMIT = 200.0
approval_queue: list[dict] = []


def issue_refund(raw_args: dict, *, caller_scopes: set[str]) -> dict:
    if "refunds:write" not in caller_scopes:
        return {"error": "permission_denied", "hint": "escalate to a human agent"}
    try:
        args = RefundArgs.model_validate(raw_args)
    except ValidationError as e:
        # informative errors let the model self-correct instead of looping
        return {"error": "invalid_arguments", "details": e.errors(include_url=False)[0]["msg"]}
    if args.amount > AUTO_APPROVE_LIMIT:
        approval_queue.append(args.model_dump())
        return {"status": "pending_approval", "approver": "support-lead"}
    return {"status": "refunded", "order_id": args.order_id, "idempotency_key": f"refund-{args.order_id}"}


scopes = {"orders:read", "refunds:write"}
print(issue_refund({"order_id": "ORD-1234", "amount": 49.0, "reason": "damaged"}, caller_scopes=scopes))
print(issue_refund({"order_id": "ORD-1234", "amount": 340.0, "reason": "damaged"}, caller_scopes=scopes))
print(issue_refund({"order_id": "1234", "amount": 49.0, "reason": "damaged"}, caller_scopes=scopes))
print(issue_refund({"order_id": "ORD-1234", "amount": 49.0, "reason": "damaged"}, caller_scopes={"orders:read"}))
print("awaiting approval:", approval_queue)`,
      explanation:
        'Four layers of containment the interviewer wants to hear: **scopes** (the credential decides, not the model), **schema validation with hard caps**, **approval thresholds** for consequential actions, and **idempotency keys** so retries never double-pay. Errors are structured so the model can correct itself instead of retrying blindly.',
      output: "{'status': 'refunded', 'order_id': 'ORD-1234', 'idempotency_key': 'refund-ORD-1234'}\n{'status': 'pending_approval', 'approver': 'support-lead'}\n{'error': 'invalid_arguments', 'details': \"String should match pattern '^ORD-\\\\d{4,}$'\"}\n{'error': 'permission_denied', 'hint': 'escalate to a human agent'}\nawaiting approval: [{'order_id': 'ORD-1234', 'amount': 340.0, 'reason': 'damaged'}]",
    },
    {
      title: 'Trajectory analysis: find loops, cost hogs and context bloat',
      language: 'python',
      code: `# uv run analyse_traces.py   (stdlib; feed it spans exported from your tracing tool)
from collections import Counter, defaultdict

spans = [  # one row per step: run_id, step, tool, args, tokens_in, observation_chars, ok
    ("r1", 1, "search_orders", "cust=7", 1200, 900, True),
    ("r1", 2, "get_order", "ORD-1", 1900, 600, True),
    ("r1", 3, "final", "", 2300, 0, True),
    ("r2", 1, "search_orders", "cust=9", 1200, 48000, True),
    ("r2", 2, "search_orders", "cust=9", 14000, 48000, True),
    ("r2", 3, "search_orders", "cust=9", 27000, 48000, True),
    ("r2", 4, "escalate", "", 40000, 0, True),
]

runs = defaultdict(list)
for s in spans:
    runs[s[0]].append(s)

for run_id, steps in runs.items():
    calls = Counter((t, a) for _, _, t, a, *_ in steps if t not in ("final", "escalate"))
    repeats = {k: v for k, v in calls.items() if v > 1}
    tokens = sum(s[4] for s in steps)
    growth = steps[-1][4] / steps[0][4]
    biggest_obs = max(steps, key=lambda s: s[5])
    flags = []
    if repeats:
        flags.append(f"repeated calls {repeats}")
    if growth > 5:
        flags.append(f"context grew {growth:.0f}x")
    if biggest_obs[5] > 20_000:
        flags.append(f"huge observation from {biggest_obs[2]} ({biggest_obs[5]:,} chars)")
    print(f"{run_id}: steps={len(steps)} tokens_in={tokens:,} outcome={steps[-1][2]}")
    for f in flags:
        print("   !", f)`,
      explanation:
        'This is the mental model for "debug an agent from its trajectory": per run, look at **steps, repeated (tool, args) pairs, context growth and observation size**. Run r2 shows the classic production-only failure: the tool returns 48k characters in prod (3 rows in tests), the context explodes, the agent re-queries and finally escalates. Fix: paginate and summarise tool output.',
      output: "r1: steps=3 tokens_in=5,400 outcome=final\nr2: steps=4 tokens_in=82,200 outcome=escalate\n   ! repeated calls {('search_orders', 'cust=9'): 3}\n   ! context grew 33x\n   ! huge observation from search_orders (48,000 chars)",
    },
  ],
  gotchas: [
    { title: 'Prompt-based permissions', body: '"Never issue refunds above $200" in a system prompt is a suggestion, not a control. Enforce caps, scopes and approvals in the tool layer and in credentials.' },
    { title: 'Multi-agent by default', body: 'Multi-agent setups multiply tokens and failure points. Start with a workflow or a single agent and prove with evals that splitting roles helps.' },
    { title: 'Testing only final answers', body: 'Two runs can reach the same answer with very different cost and risk. Evaluate trajectories: tool-call accuracy, steps, cost and policy violations.' },
    { title: 'Dumping raw tool output into context', body: 'Large JSON payloads cause context degradation and cost blow-ups. Paginate, select fields and summarise before appending observations.' },
    { title: 'Retrying non-idempotent tools', body: 'A timed-out "send email" or "issue refund" retried by the model can happen twice. Use idempotency keys and make the runtime, not the model, own retries.' },
    { title: 'Trusting tool and document content', body: 'Retrieved pages, emails and MCP server outputs can carry prompt injections. Treat them as data, constrain what actions can follow, and require approval for sensitive actions.' },
  ],
  productionReality:
    '**Common agent incidents:** loops that burn hundreds of dollars overnight on a scheduled job, the agent picking a similarly named but wrong tool after a new tool was added, tools that time out in production and get retried until the budget is gone, staging that ran with admin credentials hiding permission errors, and context overflow when real data is 100x larger than test fixtures.\n\n**How to operate them:** trace every step, chart steps-per-task, tokens-per-task, cost-per-task, tool error rate and escalation rate per task type, alert on budget trips and loop detections, keep a replayable trajectory store, and run a trajectory eval suite (task success, tool-call accuracy, policy violations) on every prompt, tool or model change.',
  tradeoffs: [
    { option: 'Deterministic workflow (LLM steps in a fixed graph)', pros: 'Predictable, cheap, auditable, easy to test', cons: 'Brittle on the long tail, more upfront design', useWhen: 'Known processes, regulated actions, tight latency/cost' },
    { option: 'Single tool-using agent', pros: 'Handles varied tasks, less code per case', cons: 'Variable cost/latency, harder to test, needs guardrails', useWhen: 'Open-ended tasks with bounded tools and budgets' },
    { option: 'Multi-agent (supervisor + specialists)', pros: 'Context isolation, parallelism, separation of concerns', cons: 'Several times the tokens, coordination failures, hard debugging', useWhen: 'Clearly separable sub-tasks or research-style breadth where evals prove the gain' },
    { option: 'Hybrid: router → workflows + agent fallback', pros: 'Cheap and predictable for the common cases, flexible for the tail', cons: 'Router errors, two systems to maintain', useWhen: 'Most production support/ops use cases' },
  ],
  interview: [
    { level: 'intermediate', q: 'Design an agent that handles tier-1 customer refund requests.', a: 'I start with requirements: volume (say 5k tickets/day), automation target (60%), refund policy, max auto-refund ($200), latency (< 60s), cost (< $0.10/ticket), and audit needs. Architecture: an intent **router** sends known patterns (late delivery, damaged item, wrong item) to deterministic workflows; an **agent** handles the remainder with four typed tools: `get_order`, `get_policy`, `issue_refund` (capped, idempotent) and `escalate`. Guardrails in code: scoped credentials, schema validation, budget and step limits, HITL above $200 or for flagged accounts. Memory: ticket thread in context, customer history via a CRM tool. Evals: 200 historical tickets replayed in a sandbox scoring correct outcome, policy compliance, steps and cost. Observability: traces per step and dashboards for escalation and refund rates.' },
    { level: 'basic', q: 'When would you choose a deterministic workflow over an autonomous agent?', a: 'When the steps are known in advance, predictability and auditability matter, and latency and cost are tight. Workflows are cheaper, testable and explainable. I choose an agent only when the path genuinely depends on what is discovered at runtime (open-ended research, diverse troubleshooting) and I can bound its tools and budget. My default is to climb the autonomy ladder one rung at a time and only when an eval shows the lower rung misses the quality bar.' },
    { level: 'intermediate', q: 'Your agent got into a loop and spent $400 overnight. What happened and how do you prevent it?', a: 'Likely the agent kept calling a tool that returned empty or erroring results and the model kept retrying with the same or slightly varied arguments, with no stop condition other than a high max-steps value, on a scheduled job nobody was watching. Prevention in layers: per-run **step and cost budgets** enforced in code, a **repeated-action detector** keyed on tool and canonical args, a "no progress in N steps" check, informative tool errors so the model can change strategy, escalation instead of retrying forever, per-tenant daily spend caps, and alerts on budget trips. Then I replay the trajectory, fix the tool or prompt and add it as an eval.' },
    { level: 'intermediate', q: 'The agent keeps choosing the wrong tool. How do you fix it?', a: 'First measure: build a tool-selection eval of labelled requests → expected tool and args, and check accuracy per tool. Common fixes: **reduce and merge tools** (20 overlapping tools confuse the model), give tools distinct names and descriptions that say when *and when not* to use them, add one or two examples, make argument schemas strict, and move routing out of the model for obvious cases. If there are many tools, retrieve a relevant subset per request. Re-run the eval after each change.' },
    { level: 'intermediate', q: 'How do you handle tool failures inside an agent?', a: 'The **runtime** owns resilience: timeouts, retries with backoff for transient errors, circuit breakers on failing dependencies and fallbacks to an alternative tool or cached data. Non-idempotent tools use idempotency keys so retries are safe. Errors return to the model as structured, actionable observations ("invalid_arguments: order_id must look like ORD-1234") so it can self-correct, and after N failures the agent escalates instead of looping. Tool error rates are tracked per tool.' },
    { level: 'advanced', q: 'The same input produces different trajectories each run. Is that a problem, and what do you do?', a: 'Some variation is inherent, but it becomes a problem when outcomes, cost or risk vary. I reduce sources of nondeterminism: low temperature, pinned model versions, structured outputs for tool calls, deterministic tool ordering, and stable prompts. Then I evaluate **distributions**: run each eval case N times and report pass rate (pass@k and pass^k), mean and p95 steps and cost. If variance stays high on a task type, that is a signal the task should be a workflow, or that a decision point needs a deterministic rule.' },
    { level: 'intermediate', q: 'How do you control token usage and cost in an agent?', a: 'Budget it like infrastructure: per-run token and dollar caps, max steps, and per-tenant daily limits. Reduce consumption: summarise or field-select tool outputs, keep a compact running state instead of full history, use a cheaper model for routine sub-steps (classification, extraction) and a stronger one for planning, cache tool results and prompt prefixes, and parallelise independent tool calls to cut latency. Measure cost-per-successful-task, not cost per call.' },
    { level: 'advanced', q: 'Long agent runs get worse after 15–20 steps. Why, and what do you do?', a: 'That is **context degradation**: the window fills with tool outputs and intermediate reasoning, the original goal and constraints get diluted, and the model starts repeating work or ignoring instructions (and cost grows quadratically-ish with re-sent context). Fixes: pin the goal and plan at the top of context, compact history into a running summary every few steps, store large observations externally and pass references, delegate sub-tasks to sub-agents that return short summaries with fresh context, and split long tasks into checkpointed phases.' },
    { level: 'advanced', q: 'What permissions should an agent with access to email, CRM and payments have?', a: 'Least privilege per tool, enforced by credentials: read-only CRM by default, write access only to specific fields; email limited to replying on the current ticket thread or to allow-listed domains; payments capped per transaction and per day, with idempotency keys and HITL above a threshold. Use per-user delegated auth (OAuth scopes) so the agent cannot exceed the user\'s rights, run code tools in sandboxes, log every write with the trajectory id, and design for reversibility. Never rely on the prompt for any of this, especially since retrieved content may contain prompt injections.' },
    { level: 'intermediate', q: 'Where would you put human-in-the-loop checkpoints?', a: 'Before **consequential or irreversible actions**: payments above a threshold, sending external emails, deleting or modifying records, deploying code, or anything legal/medical. Also when confidence is low (ambiguous request, policy conflict) or a guardrail trips. The checkpoint shows the proposed action, the evidence and a short rationale, supports approve/edit/reject, and the run state is persisted (e.g. LangGraph interrupts with a checkpointer) so it can resume. I track approval rates: if humans approve 99% of a category, raise the threshold; if they reject often, fix the agent.' },
    { level: 'advanced', q: 'Your agent passes all tests but fails in production. Walk me through debugging it from trajectories.', a: 'I pull failing production traces and passing test traces for similar tasks and find the **first divergent step**. Then I classify the cause: **inputs** (real users are vaguer, multilingual, multi-intent), **environment** (production tools return 100x more data, paginate, are slower or return different error formats), **context** (overflow after step N), **model config** (different model version, temperature, or provider), or **permissions** (staging ran with admin credentials). I confirm by replaying the recorded observations with a candidate fix, ship behind a flag, add the traces as eval cases and alert on steps- and tokens-per-task.' },
    { level: 'advanced', q: 'When would you use MCP, and what are the risks?', a: 'MCP is useful when tools should be **reusable across agents and clients**: wrap internal systems (ticketing, data warehouse, docs) as MCP servers once and any MCP-capable host can use them, with a standard way to list tools, resources and prompts. Remote servers should use OAuth with per-user scopes and run in our network. Risks: third-party servers are code and content you do not control (tool poisoning, prompt injection via descriptions or results, over-broad scopes), and the number of exposed tools can degrade tool selection. Mitigate with an allow-list of vetted servers, pinned versions, scoped credentials, a gateway that logs and filters calls, and exposing only the tools a task needs.' },
    { level: 'intermediate', q: 'When should you NOT build a multi-agent or autonomous system?', a: 'When a workflow or single agent already meets the quality bar; when the task has a known sequence of steps; when latency or cost budgets are tight; when actions are high-stakes and must be auditable; when you do not have evals or tracing to debug it; or when the team cannot operate it. Multi-agent mainly helps with genuinely parallel or separable sub-tasks with isolated context. Saying "I considered an agent and chose a workflow because..." is often the strongest answer in the room.' },
    { level: 'advanced', q: 'How do you evaluate an agent before launch?', a: 'Build a scenario suite from real historical tasks with expected outcomes, run it in a **sandboxed environment** with recorded or mocked tools, multiple times per case. Score: task success (programmatic checks where possible, LLM judge with rubric otherwise), **tool-call accuracy** (right tool, valid args), policy violations (should be zero for critical rules), steps, latency, cost per task and escalation appropriateness. Include adversarial cases (prompt injection in documents, missing data, tool outages). Gate releases on these metrics, then canary in production with online monitoring.' },
    { level: 'basic', q: 'What memory does an agent need, and how do you keep it from growing forever?', a: 'Three kinds: **working memory** (the current conversation and plan), **episodic** (summaries of past runs or sessions), and **semantic** (facts and preferences stored in a DB or vector store). Only working memory lives in the prompt; the rest is retrieved deliberately when relevant. I compact working memory with running summaries, set TTLs and size limits on stored memories, and let users view and delete what is remembered for privacy.' },
  ],
  quiz: [
    { q: 'Where should a "$200 maximum auto-refund" rule be enforced?', options: ['In the system prompt', 'In the tool layer/credentials with a hard cap and approval gate', 'In the final answer formatter', 'In the user interface only'], answer: 1, explain: 'Controls must be in code and credentials; prompts can be ignored or overridden by injected content.' },
    { q: 'Best first step when the agent often picks the wrong tool:', options: ['Switch to multi-agent', 'Increase temperature', 'Build a labelled tool-selection eval and measure accuracy per tool', 'Add more tools'], answer: 2, explain: 'Measure first; then merge/rename tools, improve descriptions and tighten schemas.' },
    { q: 'An agent repeats the same tool call with identical args. Which guard catches it?', options: ['Repeated-action detector keyed on (tool, canonical args)', 'Output schema validation', 'Rate limiting the user', 'Lowering max tokens'], answer: 0, explain: 'Loop detection on repeated (tool, args) pairs plus step/cost budgets stops runaway loops.' },
    { q: 'Which is the most likely production-only cause of context degradation?', options: ['The model forgot its training', 'Production tools return far larger payloads than test fixtures', 'Temperature was 0', 'The trace store is down'], answer: 1, explain: 'Real data volumes bloat context; paginate and summarise tool output.' },
    { q: 'Multi-agent architectures are best justified when:', options: ['You want the system to look advanced', 'Steps are fixed and auditable', 'Sub-tasks are separable or parallel and evals show a gain over a single agent', 'Latency must be minimal'], answer: 2, explain: 'Multi-agent costs more tokens and complexity; justify it with separable work and measured improvement.' },
    { q: 'Why give non-idempotent tools an idempotency key?', options: ['To speed up the model', 'So runtime retries cannot execute the action twice', 'To reduce token usage', 'To encrypt arguments'], answer: 1, explain: 'Timeouts are ambiguous; idempotency keys let the server deduplicate retries.' },
  ],
  cheatsheet: [
    { k: 'Autonomy ladder', v: 'call → chain → router → workflow → single agent → multi-agent (climb only with eval evidence)' },
    { k: 'Agent design', v: 'success metric · narrow typed tools · memory plan · guardrails · HITL · evals · tracing' },
    { k: 'Stop conditions', v: 'goal reached · max steps · cost/token budget · repeated action · no progress · timeout' },
    { k: 'Tool hygiene', v: 'few, distinct names, "when to use", strict schemas, compact outputs, actionable errors' },
    { k: 'Tool failures', v: 'runtime retries + backoff, circuit breaker, idempotency keys, escalate after N' },
    { k: 'Nondeterminism', v: 'low temp, pinned model, structured outputs; eval pass rate over N runs' },
    { k: 'Context rot fix', v: 'pin goal/plan, rolling summary, external storage for big observations, sub-agents' },
    { k: 'Permissions', v: 'least privilege in credentials, caps, allow-lists, sandbox, audit log; never prompt-only' },
    { k: 'HITL', v: 'before irreversible/consequential actions or low confidence; persist state to resume' },
    { k: 'Trajectory debug', v: 'first divergent step → input / env / context / model / perms → replay → eval case' },
    { k: 'MCP', v: 'reusable tool servers; OAuth scopes; vet & pin servers; watch tool poisoning' },
  ],
  commonWrongAnswers: [
    { wrong: '"I would tell the agent in the prompt not to do dangerous things."', right: 'Enforce permissions, caps and approvals in code and credentials; prompts are not security controls.' },
    { wrong: '"I would use a multi-agent framework so each agent specialises."', right: 'Start with a workflow or single agent; justify multi-agent with separable work and eval evidence.' },
    { wrong: '"If it loops, I would just raise max_steps."', right: 'Add loop detection, cost budgets, better tool errors and escalation; investigate why it is not making progress.' },
  ],
  topicNotes: {
    'Designing an agent for a business task':
      'Start from the business outcome and limits (success metric, volume, latency, cost per task, allowed actions). Define a few narrow, typed tools, a memory plan, guardrails and HITL thresholds, and an eval suite built from historical tasks. Often a router plus workflows covers the common cases and an agent handles the long tail.',
    'Workflow or autonomous agent':
      'Workflows are code-controlled graphs with LLM steps: predictable, cheap and auditable. Agents let the model choose steps: flexible for open-ended tasks but costlier and harder to test. Defend your choice with the task\'s variability, risk, latency and cost, and climb the autonomy ladder only with eval evidence.',
    'Tools, MCP, memory & multi-agent':
      'Tools should be few, distinct and strictly typed with compact outputs. MCP standardises exposing tools/resources so integrations are reusable, but third-party servers must be vetted and scoped. Memory splits into working, episodic and semantic; only working memory lives in context. Multi-agent helps with separable or parallel sub-tasks at the cost of tokens and debuggability.',
    'Common failure scenarios':
      'Interviewers probe a standard catalogue: runaway loops, poor tool selection, tool failures, nondeterministic trajectories, excessive cost, context degradation and over-powered permissions. For each, name the symptom, how you detect it in traces and metrics, and the containment in code.',
    'Runaway loops':
      'Symptoms: the same tool and arguments repeated, steps hitting the max, cost spikes on unattended jobs. Contain with step and cost budgets, a repeated-action detector, a no-progress check and escalation. Root causes are usually unhelpful tool results or errors the model cannot act on.',
    'Poor tool selection':
      'Caused by too many overlapping tools, vague names and descriptions, or loose schemas. Measure with a labelled tool-selection eval, then merge tools, clarify "when to use", add examples, tighten schemas and retrieve a relevant tool subset per request.',
    'Tool failures':
      'Timeouts, 5xx and schema errors are normal in production. The runtime owns retries with backoff, circuit breakers and fallbacks; non-idempotent tools need idempotency keys; errors return to the model as structured, actionable messages; repeated failure escalates.',
    'Nondeterministic trajectories':
      'Identical inputs can follow different paths due to sampling, model updates and tool timing. Reduce variance with low temperature, pinned versions and structured outputs, and evaluate pass rate, steps and cost over N runs per case. High variance on a task type suggests turning it into a workflow.',
    'Excessive token & cost usage':
      'Agents re-send growing context every step, so cost grows fast. Cap tokens and dollars per run and per tenant, summarise or field-select observations, use cheaper models for sub-steps, cache, and track cost per successful task.',
    'Context degradation':
      'As context fills with tool output and history, the model loses the goal and repeats work. Pin the goal and plan, compact history into rolling summaries, store large observations externally, and use sub-agents with fresh context that return short summaries.',
    'Overly powerful tool permissions':
      'An agent can only be as safe as its credentials. Use least-privilege scopes, per-user delegated auth, caps and allow-lists, sandboxes for code execution and audit logs for every write. Assume prompt injection will happen and design so the worst case is contained.',
    'Human-in-the-loop checkpoints':
      'Pause for approval before irreversible or consequential actions, or when confidence is low or a guardrail trips. Show the proposed action, evidence and rationale; persist state so the run resumes after approval (e.g. LangGraph interrupts with a checkpointer). Tune thresholds using approval and rejection rates.',
    'Debugging an agent from its trajectory':
      'Compare failing production traces to passing test traces and find the first divergent step. Classify the cause as input distribution, environment (tool payloads, latency, errors), context overflow, model config or permissions, confirm with a replay, then fix and add the trace as an eval case.',
    'When not to go autonomous':
      'Avoid agents and multi-agent setups when steps are known, actions are high-stakes, budgets are tight, or you lack evals and tracing. A workflow that meets the bar is cheaper, faster and safer. Explaining why you chose less autonomy is a strong interview signal.',
  },
  videos: [
    { id: 'xdA0pGDiUPE', topic: 'Workflow or autonomous agent', note: 'Generative AI vs agentic AI: where autonomy starts and what it adds.' },
    { id: 'I-dvZqTz-Wc', topic: 'Workflow or autonomous agent', note: 'Conditional workflows in LangGraph: deterministic control flow with LLM steps.' },
    { id: 'nQa31xdXbGk', topic: 'Tools, MCP, memory & multi-agent', note: 'MCP architecture: hosts, clients, servers and how tools are exposed.' },
    { id: 'Rsu-UZ1ZVZU', topic: 'Poor tool selection', note: 'Evaluating function calls and tool use with Phoenix.' },
    { id: 'aZCU_wTXwfo', topic: 'Context degradation', note: 'Sub-agents as a way to solve context and token-cost problems.' },
    { id: 'ikzN6byFNWw', topic: 'Debugging an agent from its trajectory', note: 'Tracing LangGraph agents in LangSmith to inspect each step.' },
    { id: 'ugY6fQT9cfw', topic: 'Human-in-the-loop checkpoints', note: 'Guardrails for AI applications, complementary to approval gates.' },
    { id: 'l7aRTiko4fU', topic: 'When not to go autonomous', note: 'Combining AI agents with traditional deterministic software.' },
  ],
  practice: {
    title: 'Agent failure drill',
    steps: [
      'Take an agent you built and add the budget/loop guard and typed, least-privilege tools from the examples.',
      'Write 30 scenario evals from realistic tasks, run each 5 times, and record pass rate, steps and cost.',
      'Inject failures: a tool returning 50k characters, a tool timing out, an ambiguous request, a prompt injection inside a document.',
      'Debug each from the trajectory and write a one-paragraph incident note: first divergent step, cause class, fix.',
      'Prepare a 5-minute whiteboard explaining why your design uses the autonomy level it does.',
    ],
    stretch: ['Replace one agent path with a deterministic workflow and compare cost, latency and success rate on the same evals.'],
  },
};
