export default {
  summary:
    'How to make agents fail predictably and recover gracefully: catalogue the common failures, enforce step/time/retry/cost budgets, make side effects idempotent, persist state to resume, fall back or escalate to a human, and give users live progress plus cancel, pause, resume and redirect controls without dumping raw chain-of-thought.',
  difficulty: 'advanced',
  estMinutes: 90,
  whyInterviewersAsk: [
    'Demos work on the happy path; production agents spend most of their engineering time on failure handling, and interviewers probe for that experience.',
    'Infinite loops, double-charged customers and runaway token bills are real incidents that budgets and idempotency prevent.',
    'Product-minded teams care about agent UX: users must see what is happening and be able to stop it.',
    'Questions about exposing (or not exposing) model reasoning test both product judgement and awareness of provider policies.',
  ],
  keyTerms: [
    { term: 'Stopping condition', definition: 'An explicit rule that ends a run: goal reached, budget exhausted, no progress, user cancelled, or an unrecoverable error.' },
    { term: 'Budget', definition: 'A hard cap on steps, wall-clock time, retries, tokens or money for one run. When hit, the agent stops and returns its best partial result.' },
    { term: 'Idempotency', definition: 'Doing an operation twice has the same effect as doing it once. Achieved with idempotency keys, upserts and "check before act".' },
    { term: 'Idempotency key', definition: 'A unique id for one intended action (e.g. `run_42:step_3:refund`). The service stores it and ignores repeats.' },
    { term: 'Durable execution', definition: 'Persisting each step\'s state and results so a run can resume after a crash or deploy without redoing completed work.' },
    { term: 'Fallback', definition: 'An alternative path when the primary fails: another model, a cached answer, a simpler deterministic flow, or a partial answer.' },
    { term: 'Escalation', definition: 'Handing the task to a human with full context (goal, steps taken, what failed, what is needed) when the agent cannot continue safely.' },
    { term: 'Progress event', definition: 'A structured update streamed to the UI: step started, tool called, result summary, source found, approval needed, done.' },
  ],
  concept: {
    analogy:
      'A good agent behaves like a good contractor renovating your kitchen. They have a **budget and deadline**, and they call you before overspending. They do not order the same fridge twice because a delivery confirmation got lost (**idempotency**). They keep a **job log**, so a different worker can pick up tomorrow (**persisted state**). When they hit asbestos they **stop and call a specialist** (**escalation**). And they send you short updates ("tiles arrived, starting the backsplash") rather than their entire inner monologue, while you can always say **"pause"**, **"stop"** or **"actually, change the colour"**.',
    plain:
      'Agents fail in boring, predictable ways: they pick the wrong tool, pass bad arguments, call a tool that is down, repeat the same action, wander off plan, loop forever, or stuff the context until it breaks. You cannot prompt these away. You handle them with ordinary engineering: validation, retries with limits, budgets, loop detection, persisted checkpoints, idempotent writes, fallbacks and human escalation. Then you show the user what is going on and let them stay in control.',
    precise:
      'Reliability for an agent run = **bounded execution + safe retries + recoverable state + graceful degradation + observable progress + user control**.\n\n| Layer | Mechanism |\n|---|---|\n| Bounded | max steps, wall-clock timeout, per-tool timeout, retry budget, token/cost budget, no-progress detector |\n| Safe retries | idempotency keys, upserts, read-before-write, exactly-once ledger of side effects |\n| Recoverable | checkpoint after each step (LangGraph checkpointer, DB), resumable by run id |\n| Degradation | fallback model/tool, cached or partial answer, deterministic workflow, human escalation |\n| Observable | structured progress events (SSE/WebSocket), traces per step, user-facing summaries |\n| Controllable | cancel, pause/resume, redirect (new instruction injected at the next step boundary), approvals |',
    internals: [
      {
        heading: '1. Failure catalogue and the fix for each',
        body:
          '| Failure | Detection | Handling |\n|---|---|---|\n| Wrong tool | evals, traces, tool not suited to args | fewer/clearer tools, better descriptions, routing step |\n| Bad arguments | Pydantic validation error | return the error text to the model; retry once or twice |\n| Tool unavailable | timeout, 5xx | retry with backoff, fallback tool, mark partial |\n| Repeated action | same tool + same args N times | inject "you already did this, result was X" or stop |\n| Incomplete plan | final answer misses required items | checklist/validation node before finishing |\n| Infinite loop | step counter, no new info in K steps | hard step cap → partial answer |\n| Context growth | token count per step | summarise old turns, store big outputs outside context |',
      },
      {
        heading: '2. Budgets as first-class state',
        body:
          '```python\n@dataclass\nclass Budget:\n    max_steps: int = 12\n    max_seconds: float = 120\n    max_cost_usd: float = 0.50\n    max_tool_retries: int = 2\n```\n\nCheck budgets **before** every model or tool call. When one is exhausted, do not throw away the work: return a partial answer that says what is done, what is missing and why it stopped.',
      },
      {
        heading: '3. Idempotency for side effects',
        body:
          'Retries are only safe if repeating an action does not repeat its real-world effect. Derive a deterministic key from `(run_id, step_id, action)`, pass it to APIs that support it (Stripe, many payment and messaging APIs accept an `Idempotency-Key`), and keep your own **side-effect ledger** for APIs that do not: before acting, check whether the key is already recorded as done.',
      },
      {
        heading: '4. Progress without exposing private reasoning',
        body:
          'Stream **what** the agent is doing and **why in one line**, not its raw chain-of-thought:\n\n```text\n✔ Plan: 3 steps (find invoice → check refund policy → draft reply)\n⟳ Searching invoices for "INV-881"…\n✔ Found invoice, paid 2026-11-02 (source: billing DB)\n⏸ Approval needed: issue 49 USD refund?\n```\n\nRaw reasoning is long, can be wrong in confusing ways, may leak system prompts or other users\' data, and some providers return only summaries of it. Show actions, results, sources and decisions instead.',
      },
    ],
  },
  animations: [
    {
      title: 'One guarded agent step',
      nodes: [
        { id: 'loop', label: 'Agent loop', sub: 'run_id=42', icon: 'agent' },
        { id: 'guard', label: 'Guards', sub: 'budgets · loop detector', icon: 'shield' },
        { id: 'llm', label: 'Model', icon: 'llm' },
        { id: 'tool', label: 'Tool', sub: 'refund API', icon: 'tool' },
        { id: 'store', label: 'State store', sub: 'checkpoints + ledger', icon: 'db' },
        { id: 'ui', label: 'User UI', sub: 'SSE progress', icon: 'browser' },
      ],
      steps: [
        { from: 'loop', to: 'guard', label: 'Check budgets', detail: 'Steps 5/12, 38s/120s, $0.11/$0.50, not cancelled: OK to continue. Otherwise stop with a partial answer.' },
        { from: 'loop', to: 'llm', label: 'Next action?', detail: 'The model proposes `issue_refund(invoice="INV-881", amount=49)`.' },
        { from: 'loop', to: 'guard', label: 'Validate + repeat check', detail: 'Arguments pass the Pydantic schema; this exact call has not been made before in this run.' },
        { from: 'loop', to: 'ui', label: 'Event: tool_started', detail: 'The UI shows "Issuing 49 USD refund for INV-881…" (after any required approval).' },
        { from: 'loop', to: 'tool', label: 'Call with Idempotency-Key', detail: 'Key = "42:step5:refund". If the response is lost and we retry, the API returns the original result instead of refunding twice.' },
        { from: 'tool', to: 'loop', label: '503, then success on retry', detail: 'Transient failure retried with backoff within the retry budget.' },
        { from: 'loop', to: 'store', label: 'Checkpoint + ledger', detail: 'State and "refund done" are persisted, so a crash now will not repeat the refund on resume.' },
        { from: 'loop', to: 'ui', label: 'Event: tool_finished', detail: '"Refund issued (ref re_123)". The user sees results and sources, not internal reasoning.' },
      ],
    },
    {
      title: 'User pauses, redirects, then the run resumes',
      nodes: [
        { id: 'user', label: 'User', icon: 'user' },
        { id: 'api', label: 'Run API', sub: '/runs/{id}', icon: 'server' },
        { id: 'worker', label: 'Agent worker', icon: 'agent' },
        { id: 'db', label: 'Checkpoints', icon: 'db' },
      ],
      steps: [
        { from: 'user', to: 'api', label: 'POST /runs/42/pause', detail: 'The UI button sets the run status to "pausing".' },
        { from: 'worker', to: 'worker', label: 'Finish current step', detail: 'The worker checks control flags at step boundaries, never in the middle of a side effect.' },
        { from: 'worker', to: 'db', label: 'Checkpoint, status = paused', detail: 'Everything needed to continue is saved; the worker is freed.' },
        { from: 'user', to: 'api', label: 'POST /runs/42/redirect', detail: '"Only include EU vendors." The instruction is stored as a pending message on the run.' },
        { from: 'user', to: 'api', label: 'POST /runs/42/resume', detail: 'A worker picks the run up again from its checkpoint.' },
        { from: 'api', to: 'worker', label: 'Resume with new instruction', detail: 'The redirect is injected into the context and the plan is revised before the next action.' },
        { from: 'worker', to: 'user', label: 'Progress: "Plan updated: EU only"', detail: 'The user sees that the change took effect.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'A guarded agent loop: budgets, validation, loop detection, partial answers',
      language: 'python',
      code: `# uv add openai pydantic
# export OPENAI_API_KEY=sk-...
import json
import time
from dataclasses import dataclass, field

from openai import OpenAI
from pydantic import BaseModel, ValidationError

client = OpenAI(timeout=30, max_retries=2)  # SDK retries 429/5xx with backoff
MODEL = "gpt-4o-mini"
PRICE_PER_1K = {"in": 0.00015, "out": 0.0006}  # adjust to your model's pricing


class SearchArgs(BaseModel):
    query: str
    limit: int = 3


def search_docs(args: SearchArgs) -> str:
    return json.dumps([{"title": f"Doc about {args.query}", "url": "https://docs.example.com/1"}])


TOOLS = {"search_docs": (SearchArgs, search_docs)}
TOOL_SPECS = [{
    "type": "function",
    "function": {
        "name": "search_docs",
        "description": "Search internal docs. Use short keyword queries.",
        "parameters": SearchArgs.model_json_schema(),
    },
}]


@dataclass
class Budget:
    max_steps: int = 8
    max_seconds: float = 60
    max_cost_usd: float = 0.05
    max_same_call: int = 2


@dataclass
class RunState:
    messages: list
    steps: int = 0
    cost: float = 0.0
    started: float = field(default_factory=time.monotonic)
    seen_calls: dict = field(default_factory=dict)
    stop_reason: str | None = None


def over_budget(s: RunState, b: Budget) -> str | None:
    if s.steps >= b.max_steps:
        return "step budget exhausted"
    if time.monotonic() - s.started > b.max_seconds:
        return "time budget exhausted"
    if s.cost >= b.max_cost_usd:
        return "cost budget exhausted"
    return None


def run(task: str, b: Budget = Budget()) -> dict:
    s = RunState(messages=[{"role": "system", "content": "Answer using tools. Cite URLs."},
                           {"role": "user", "content": task}])
    while True:
        if reason := over_budget(s, b):
            s.stop_reason = reason
            break
        s.steps += 1
        resp = client.chat.completions.create(model=MODEL, messages=s.messages, tools=TOOL_SPECS)
        u = resp.usage
        s.cost += u.prompt_tokens / 1000 * PRICE_PER_1K["in"] + u.completion_tokens / 1000 * PRICE_PER_1K["out"]
        msg = resp.choices[0].message
        s.messages.append(msg)  # the SDK accepts the assistant message object as-is
        if not msg.tool_calls:
            return {"status": "done", "answer": msg.content, "steps": s.steps, "cost": round(s.cost, 4)}

        for call in msg.tool_calls:
            name, raw = call.function.name, call.function.arguments
            sig = f"{name}:{raw}"
            s.seen_calls[sig] = s.seen_calls.get(sig, 0) + 1
            if name not in TOOLS:
                result = f"ERROR: unknown tool '{name}'. Available: {list(TOOLS)}"
            elif s.seen_calls[sig] > b.max_same_call:
                result = "ERROR: you already made this exact call. Use the earlier result or answer now."
            else:
                schema, fn = TOOLS[name]
                try:
                    result = fn(schema.model_validate_json(raw))
                except ValidationError as e:
                    result = f"ERROR: invalid arguments: {e.errors()[0]['msg']}. Fix and retry."
                except Exception as e:  # tool down, timeout, etc.
                    result = f"ERROR: tool failed ({type(e).__name__}). Try another approach."
            s.messages.append({"role": "tool", "tool_call_id": call.id, "content": result})

    # Budget hit: return a partial, honest answer instead of an exception
    return {"status": "partial", "reason": s.stop_reason, "steps": s.steps, "cost": round(s.cost, 4)}


print(run("How do I rotate API keys? Give the doc link."))`,
      explanation:
        'Every failure from the catalogue has a code path: **budgets** are checked before each model call, **bad arguments** are caught by Pydantic and returned to the model as an actionable error, **unknown tools** and **tool exceptions** become tool messages instead of crashes, and **repeated identical calls** are detected by signature. When a budget runs out the run returns a structured `partial` result with the reason, which the UI can show and a human can pick up. The SDK\'s `max_retries` handles transient 429/5xx on the model call itself.',
      output: `{'status': 'done', 'answer': 'Rotate keys from Settings → API keys … (https://docs.example.com/1)', 'steps': 2, 'cost': 0.0004}`,
    },
    {
      title: 'Idempotent side effects with a ledger (runnable, no API key)',
      language: 'python',
      code: `import sqlite3
import uuid

db = sqlite3.connect("ledger.db")
db.execute("""CREATE TABLE IF NOT EXISTS side_effects (
    idem_key TEXT PRIMARY KEY, status TEXT NOT NULL, result TEXT)""")

REFUNDS_ISSUED = []  # stands in for the real payments provider


def payments_refund(invoice: str, amount: int) -> str:
    REFUNDS_ISSUED.append((invoice, amount))
    return f"re_{uuid.uuid4().hex[:8]}"


def idempotent(key: str, action):
    """Run action() at most once per key, even across retries and resumes."""
    row = db.execute("SELECT status, result FROM side_effects WHERE idem_key=?", (key,)).fetchone()
    if row and row[0] == "done":
        return row[1]  # already happened: return the stored result
    if row and row[0] == "started":
        raise RuntimeError(f"{key} in unknown state: reconcile with provider before retrying")
    db.execute("INSERT INTO side_effects VALUES (?, 'started', NULL)", (key,))
    db.commit()
    result = action()
    db.execute("UPDATE side_effects SET status='done', result=? WHERE idem_key=?", (result, key))
    db.commit()
    return result


run_id, step = "run-42", 5
key = f"{run_id}:step{step}:refund:INV-881"

r1 = idempotent(key, lambda: payments_refund("INV-881", 49))
r2 = idempotent(key, lambda: payments_refund("INV-881", 49))  # retry after "lost" response
print(r1 == r2, "refunds actually issued:", len(REFUNDS_ISSUED))

# With providers that support it, also pass the key through, e.g. Stripe:
# stripe.Refund.create(payment_intent=pi, amount=4900, idempotency_key=key)`,
      explanation:
        'The key is **deterministic** (run, step, action, target), so a retry or a resumed run computes the same key. The ledger records `started` before the call and `done` after; a repeat sees `done` and returns the stored result. A row stuck in `started` means the process died mid-call, so the safe move is to **reconcile** (ask the provider whether it happened) rather than blindly repeat. When the provider supports idempotency keys, pass the same key through for end-to-end protection. Delete `ledger.db` to reset.',
      output: `True refunds actually issued: 1`,
    },
    {
      title: 'Progress streaming plus cancel / pause / resume / redirect (FastAPI + SSE)',
      language: 'python',
      code: `# uv add fastapi uvicorn
# uvicorn runs:app --reload   then open: curl -N localhost:8000/runs/demo/events
import asyncio
import json

from fastapi import FastAPI, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

app = FastAPI()


class Run:
    def __init__(self, run_id: str, goal: str):
        self.id, self.goal = run_id, goal
        self.events: asyncio.Queue = asyncio.Queue()
        self.resume_evt = asyncio.Event()
        self.resume_evt.set()
        self.inbox: list[str] = []  # redirect instructions
        self.task: asyncio.Task | None = None

    async def emit(self, type_: str, **data):
        await self.events.put({"type": type_, **data})


RUNS: dict[str, Run] = {}


async def agent_worker(run: Run):
    plan = ["search vendors", "compare pricing", "draft summary"]
    i = 0
    try:
        await run.emit("plan", steps=plan)
        while i < len(plan):
            await run.resume_evt.wait()  # pause point: only between steps
            if run.inbox:
                note = run.inbox.pop(0)
                plan[i:] = [f"{p} ({note})" for p in plan[i:]]
                await run.emit("plan_updated", steps=plan, because=note)
            await run.emit("step_started", index=i, title=plan[i])
            await asyncio.sleep(2)  # stand-in for model/tool work
            await run.emit("step_finished", index=i, summary=f"done: {plan[i]}",
                           sources=["https://example.com/pricing"])
            i += 1
        await run.emit("done", answer="Vendor B is cheapest for EU workloads.")
    except asyncio.CancelledError:
        await run.emit("cancelled", completed_steps=i)
        raise


class StartReq(BaseModel):
    goal: str


@app.post("/runs/{run_id}")
async def start(run_id: str, req: StartReq):
    run = RUNS[run_id] = Run(run_id, req.goal)
    run.task = asyncio.create_task(agent_worker(run))
    return {"run_id": run_id, "status": "running"}


@app.get("/runs/{run_id}/events")
async def events(run_id: str):
    run = RUNS.get(run_id)
    if run is None:
        raise HTTPException(status_code=404, detail="unknown run")

    async def stream():
        while True:
            ev = await run.events.get()
            yield f"event: {ev['type']}\\ndata: {json.dumps(ev)}\\n\\n"
            if ev["type"] in ("done", "cancelled", "failed"):
                break

    return StreamingResponse(stream(), media_type="text/event-stream")


@app.post("/runs/{run_id}/pause")
async def pause(run_id: str):
    RUNS[run_id].resume_evt.clear()
    await RUNS[run_id].emit("paused")
    return {"status": "pausing after current step"}


@app.post("/runs/{run_id}/resume")
async def resume(run_id: str):
    RUNS[run_id].resume_evt.set()
    await RUNS[run_id].emit("resumed")
    return {"status": "running"}


class Redirect(BaseModel):
    instruction: str


@app.post("/runs/{run_id}/redirect")
async def redirect(run_id: str, body: Redirect):
    RUNS[run_id].inbox.append(body.instruction)
    return {"status": "will apply at next step"}


@app.post("/runs/{run_id}/cancel")
async def cancel(run_id: str):
    RUNS[run_id].task.cancel()
    return {"status": "cancelling"}`,
      explanation:
        'Progress is a stream of **typed events** (`plan`, `step_started`, `step_finished` with sources, `paused`, `done`) that a UI renders as a live checklist, rather than raw model text. Controls act at **step boundaries**: pause clears an `asyncio.Event` the worker waits on, redirect queues an instruction that revises the remaining plan, cancel raises `CancelledError` so the worker can emit a final event. In production the worker runs in a queue consumer, run state lives in a DB/checkpointer so any replica can resume, and the event log is persisted so a reconnecting client can replay it.',
      output: `$ curl -X POST localhost:8000/runs/demo -H 'content-type: application/json' -d '{"goal":"cheapest vendor"}'
$ curl -N localhost:8000/runs/demo/events
event: plan
data: {"type": "plan", "steps": ["search vendors", "compare pricing", "draft summary"]}

event: step_started
data: {"type": "step_started", "index": 0, "title": "search vendors"}
...`,
    },
  ],
  gotchas: [
    { title: 'Retrying non-idempotent tools', body: 'A timeout does not mean the action failed. Blindly retrying "send email" or "create order" causes duplicates. Use idempotency keys or a side-effect ledger, and reconcile unknown states.' },
    { title: 'Budgets that throw instead of degrade', body: 'Raising an exception at max steps throws away useful work. Return a partial result with what was done, what is missing and why it stopped.' },
    { title: 'Swallowing tool errors silently', body: 'Returning an empty string on error makes the model think the tool found nothing. Return explicit, actionable error text ("invalid date format, expected YYYY-MM-DD").' },
    { title: 'Cancelling in the middle of a side effect', body: 'Killing a worker mid-payment leaves unknown state. Check control flags at step boundaries and make in-flight actions idempotent and reconcilable.' },
    { title: 'Showing raw chain-of-thought', body: 'It is verbose, can expose system prompts or other data, and users read it as commitments. Show plans, actions, results and sources; keep internal reasoning in traces for engineers.' },
    { title: 'Progress that lies', body: 'Fake progress bars or "almost done" messages destroy trust. Emit events from real state changes and include what is pending, such as approvals.' },
  ],
  productionReality:
    '**What to monitor and how to debug**\n\n- **Run outcome mix**: done / partial / escalated / cancelled / failed per day. A rising `partial: step budget` share usually means a tool or prompt regression.\n- **Loop signals**: repeated identical tool calls, steps per run distribution (p50/p95), runs hitting `max_steps`.\n- **Cost per run**: p95 tokens and dollars; alert on outliers. Large context growth shows up here first.\n- **Tool health**: per-tool error rate, latency and timeout rate; a failing tool often looks like "the agent got dumb".\n- **Escalation quality**: an escalation ticket must include goal, steps, tool results, the failure and a suggested next action, or humans will just restart the run.\n- **Resume correctness**: chaos-test by killing workers mid-run and verifying no duplicate side effects in the ledger.\n\nDebug by run id: the trace (LangSmith/OpenTelemetry) shows each step\'s input, output, budget counters and tool errors, and the checkpoint history shows the state at each step.',
  tradeoffs: [
    { option: 'Fail fast with an error', pros: 'Simple, clear', cons: 'Loses partial work, poor UX', useWhen: 'Batch jobs that are cheap to rerun' },
    { option: 'Partial answer on budget hit', pros: 'Keeps value, honest about gaps', cons: 'Needs careful wording and UI', useWhen: 'Research and analysis agents' },
    { option: 'Automatic fallback (model/tool)', pros: 'Often recovers invisibly', cons: 'Can hide systematic problems; may lower quality', useWhen: 'Transient provider issues, rate limits' },
    { option: 'Human escalation', pros: 'Safe for consequential or ambiguous cases', cons: 'Slow, costs people time', useWhen: 'Money, legal, irreversible actions, low confidence' },
  ],
  interview: [
    { level: 'basic', q: 'What are the most common ways agents fail?', a: 'Picking the wrong tool, passing invalid arguments, calling a tool that is down, repeating the same action, producing an incomplete plan or answer, looping without progress, and context growing until quality drops or the window overflows. Each one needs a specific detection and handling path rather than a better prompt alone.' },
    { level: 'basic', q: 'What budgets would you put on an agent run?', a: 'Max steps (model calls), wall-clock timeout for the run and per tool, retry budget per tool, token/cost budget, and a no-progress detector (same call repeated, no new information in K steps). When any is hit, stop and return a partial result with the reason.' },
    { level: 'intermediate', q: 'What does idempotency mean for agent tools and how do you implement it?', a: 'Repeating an action must not repeat its effect. I derive a deterministic key from run id, step and action, pass it to APIs that support idempotency keys, and maintain a ledger for those that do not: record `started` before and `done` with the result after. On retry or resume, a `done` key returns the stored result; a stuck `started` triggers reconciliation instead of a blind repeat.' },
    { level: 'intermediate', q: 'How should a tool error be returned to the model?', a: 'As a tool result with clear, actionable text: what went wrong and how to fix it ("invalid arguments: date must be YYYY-MM-DD"), or that the tool is unavailable and to try another approach. Never an empty string and never a crash of the whole loop. Count these errors against a retry budget.' },
    { level: 'intermediate', q: 'How do you let users cancel, pause or redirect a long-running agent?', a: 'Run the agent as a background job with a run id and persisted state. Expose endpoints that set control flags; the worker checks them at **step boundaries**, never mid-side-effect. Pause checkpoints and frees the worker; resume reloads from the checkpoint; redirect queues an instruction injected before the next step and triggers a plan revision; cancel stops after the current step and emits a final event with what was completed.' },
    { level: 'intermediate', q: 'What progress information should the UI show?', a: 'The plan, the current step, which tool/action is running in plain language, short result summaries, sources found, pending approval requests and final status. Typed events over SSE or WebSocket, persisted so a reconnecting client can replay them. Not the raw model reasoning.' },
    { level: 'advanced', q: 'Your agent double-booked a customer\'s meeting after a deploy. Diagnose and fix.', a: 'Likely the worker died after the calendar API succeeded but before the result was checkpointed; on resume the step re-ran. Confirm from traces and the checkpoint history. Fix: an idempotency key per (run, step, action) passed to the calendar API or a ledger with a `started/done` state, plus reconciliation for `started` rows (query the calendar for an event with our key in metadata). Add a chaos test that kills workers mid-step.' },
    { level: 'advanced', q: 'Should you show the model\'s chain-of-thought to users?', a: 'Generally no. It is verbose, can be confidently wrong in confusing ways, may reveal system prompts, tool internals or other users\' data, and reasoning models often only expose summaries anyway. I show a concise plan, actions, results, sources and the key decision in one sentence. Full traces stay internal for engineers and audits.' },
    { level: 'advanced', q: 'When should an agent escalate to a human instead of retrying?', a: 'When a required step keeps failing after the retry and fallback budget, when the action is consequential or irreversible and confidence is low, when inputs are ambiguous or conflicting, or when policy requires it (refunds above a threshold, legal text). The escalation must carry full context: goal, steps taken, tool results, the failure, and a proposed next step, so the human can finish rather than restart.' },
    { level: 'advanced', q: 'How do you detect an agent that is stuck in a loop but technically under budget?', a: 'Track signatures of tool calls (name + normalised args) and stop or intervene after N repeats; measure "new information" per step (new sources, new state keys) and stop after K steps without any; compare consecutive plans for oscillation. On detection, inject a message summarising what is already known and asking for a final answer, or end with a partial result.' },
  ],
  quiz: [
    { q: 'A refund API call times out. What is the safest next step?', options: ['Retry immediately', 'Retry with the same idempotency key', 'Tell the user it failed', 'Call the API with a new key'], answer: 1, explain: 'The original may have succeeded; the same key makes the retry safe.' },
    { q: 'Where should a running agent check for pause/cancel requests?', options: ['Inside the middle of tool calls', 'At step boundaries', 'Only at the end', 'Never; let it finish'], answer: 1, explain: 'Step boundaries avoid leaving side effects half-done.' },
    { q: 'The agent hits its max step budget. Best behaviour?', options: ['Raise an exception', 'Silently return nothing', 'Return a partial result with what was done and why it stopped', 'Increase the budget automatically'], answer: 2, explain: 'Graceful degradation keeps the work and is honest about gaps.' },
    { q: 'Which is the best way to return invalid tool arguments to the model?', options: ['An empty string', 'An actionable error message as the tool result', 'Crash the run', 'Ignore the call'], answer: 1, explain: 'The model can fix specific, clear errors.' },
    { q: 'What should a user-facing progress stream contain?', options: ['Raw chain-of-thought tokens', 'Plan, current action, results, sources, approvals', 'Only a spinner', 'The system prompt'], answer: 1, explain: 'Make execution understandable without exposing private reasoning.' },
    { q: 'A ledger row is stuck in "started" after a crash. You should…', options: ['Delete it and retry', 'Mark it done', 'Reconcile with the provider before deciding', 'Ignore it forever'], answer: 2, explain: 'The action may or may not have happened; check before repeating.' },
  ],
  cheatsheet: [
    { k: 'Failure list', v: 'wrong tool · bad args · tool down · repeats · incomplete plan · loops · context growth' },
    { k: 'Budgets', v: 'max steps · run timeout · tool timeout · retry budget · token/$ cap · no-progress' },
    { k: 'On budget hit', v: 'stop → partial answer + reason, never a bare exception' },
    { k: 'Tool errors', v: 'return actionable error text as the tool result; count against retries' },
    { k: 'Repeat detector', v: 'signature = tool name + normalised args; stop after N repeats' },
    { k: 'Idempotency key', v: 'f"{run_id}:{step}:{action}:{target}" + ledger (started/done)' },
    { k: 'Resume', v: 'checkpoint after every step; re-run only incomplete steps' },
    { k: 'Escalate when', v: 'retries/fallbacks exhausted · irreversible + low confidence · policy' },
    { k: 'Progress events', v: 'plan · step_started · tool · result+sources · approval_needed · done' },
    { k: 'Controls', v: 'cancel · pause · resume · redirect at step boundaries' },
    { k: 'Reasoning', v: 'show actions & decisions, keep raw CoT in internal traces' },
  ],
  commonWrongAnswers: [
    { wrong: '"Just tell the model in the prompt not to loop."', right: 'Prompts help, but loops are stopped by code: counters, repeat detection and hard budgets.' },
    { wrong: '"A timeout means the action did not happen."', right: 'It means you do not know. Use idempotency keys and reconcile.' },
    { wrong: '"Transparency means streaming the full chain-of-thought."', right: 'Transparency means showing actions, results, sources and decisions in a form users can act on.' },
  ],
  topicNotes: {
    'Common agent failures':
      'The usual suspects are **wrong tool selection, bad arguments, unavailable tools, repeated actions, incomplete plans, infinite loops and context growth**. Each needs detection (validation errors, repeat signatures, step counters, token counts) and a handling path (actionable error, fallback, summarise, stop). Build a small eval set with one case per failure type.',
    'Step, time, retry & cost budgets':
      'Make budgets explicit state checked before every model/tool call: max steps, wall-clock and per-tool timeouts, retries per tool, tokens or dollars per run, plus a no-progress rule. When any is exhausted, end with a partial answer and the stop reason.\n\n```python\nif state.steps >= MAX_STEPS or time.monotonic() - t0 > MAX_S:\n    return partial(state, reason="budget")\n```',
    'Idempotent operations':
      'Retries and resumes are only safe when repeating an action has no extra effect. Use deterministic idempotency keys (run + step + action), pass them to APIs that support them, keep a side-effect ledger for those that do not, and prefer upserts and "check before act".',
    'Persisting state to resume':
      'Checkpoint after each step (LangGraph checkpointer or your own DB table keyed by run id) with the plan, completed steps, tool results and budget counters. On restart, load the checkpoint and continue from the first incomplete step. Combine with idempotency so a re-run step does not duplicate effects.',
    'Fallbacks & human escalation':
      'Fallbacks: retry with backoff, switch model or provider, use an alternative tool, return cached or partial results, or drop to a deterministic workflow. Escalate to a human when the agent cannot continue **safely**, with a ticket containing goal, steps, results, the failure and a suggested next action.',
    'Surfacing progress to users':
      'Stream typed events (plan, current step, tool being used in plain words, result summaries, sources, approval requests, final status) over SSE/WebSocket and persist them for replay. Users trust agents they can watch, and progress also tells them when to intervene.',
    'Cancel, pause, resume, redirect':
      'Run agents as background jobs with a run id. Controls set flags the worker checks at step boundaries: cancel stops cleanly, pause checkpoints and frees the worker, resume reloads, and redirect injects a new instruction that revises the remaining plan.',
    'Understandable without exposing reasoning':
      'Explain execution through **actions, results, sources and short decision summaries**, not raw chain-of-thought. Raw reasoning is noisy, may leak prompts or data, and is often unavailable from reasoning models. Keep detailed traces internal for debugging and audit.',
  },
  videos: [
    { id: '_IPP7_Bi8uA', topic: 'Persisting state to resume', note: 'Persistence and time travel in LangGraph: the basis for resumable runs.' },
    { id: 'xxqZzVZ4gE0', topic: 'Fallbacks & human escalation', note: 'Human-in-the-loop interrupts for approval and intervention.' },
    { id: 'D1PcZaeQ2eg', topic: 'Surfacing progress to users', note: 'Streaming in LangGraph: send progress and tokens to the UI.' },
    { id: 'Q9tw9gCPOag', topic: 'Common agent failures', note: 'Improving reliability of LLM applications.' },
    { id: 'tzJ7a4-85yM', topic: 'Common agent failures', note: 'Tracing function/tool calls to see where agents go wrong.' },
  ],
  practice: {
    title: 'Break your agent on purpose',
    steps: [
      'Take an agent with 3 tools and add the guarded loop: budgets, validation, repeat detection and partial answers.',
      'Write a fault-injection wrapper that makes tools randomly time out, return 500s or return malformed data.',
      'Add an idempotent "send_notification" tool with a ledger, then kill the process mid-run and resume; verify one notification.',
      'Expose progress over SSE and build a tiny HTML page with Pause, Resume, Redirect and Cancel buttons.',
      'Record run outcomes (done/partial/escalated/cancelled) and steps per run for 30 runs; write down the top failure.',
    ],
    stretch: [
      'Move the loop onto LangGraph with a Postgres checkpointer and an approval interrupt before the side-effecting tool.',
      'Add a cost dashboard (tokens per step, per tool) with an alert on p95 outliers.',
    ],
  },
};
