export default {
  summary:
    'When and how to split work across several cooperating agents: orchestrator → workers, sequential handoffs, parallel specialists and supervisor hierarchies, plus state passing, aggregation, failure handling, A2A vs MCP, and the honest case for one strong agent instead.',
  difficulty: 'advanced',
  estMinutes: 120,
  whyInterviewersAsk: [
    '"Multi-agent" is on many job descriptions, and interviewers want to know whether you can justify it or are just following hype.',
    'System-design rounds for agent products ask you to decompose a task, choose a coordination pattern and explain how state flows between agents.',
    'Failure handling (a worker times out, returns garbage, or two workers disagree) separates people who have shipped agents from people who have only seen demos.',
    'A2A vs MCP is a common "do you follow the ecosystem" question, and mixing them up is an instant red flag.',
    'Cost and latency grow quickly with every agent you add, so seniors are expected to argue for the simplest design that works.',
  ],
  keyTerms: [
    { term: 'Multi-agent system', definition: 'Two or more LLM-driven agents, each with its own instructions, tools and context, that cooperate on one overall task.' },
    { term: 'Orchestrator', definition: 'The agent (or code) that breaks a task into sub-tasks, sends them to workers and combines the results.' },
    { term: 'Worker / specialist', definition: 'An agent with a narrow job (research, SQL, writing) and only the tools and permissions it needs for that job.' },
    { term: 'Handoff', definition: 'Passing control of the conversation from one agent to another, usually with a summary of what has happened so far.' },
    { term: 'Supervisor', definition: 'A manager agent that decides which worker acts next, checks results and may route back for rework. Supervisors can be nested into hierarchies.' },
    { term: 'Fan-out / fan-in', definition: 'Running several workers in parallel (fan-out) and then merging their outputs into one result (fan-in, or aggregation).' },
    { term: 'Shared state', definition: 'The structured record (plan, findings, sources, status) that agents read from and write to, instead of passing whole chat transcripts around.' },
    { term: 'A2A (Agent2Agent)', definition: 'An open protocol for independently built agents to discover each other (Agent Cards) and exchange tasks, messages and artifacts over HTTP.' },
    { term: 'MCP (Model Context Protocol)', definition: 'An open protocol that connects an agent or app to tools, resources and prompts exposed by servers. MCP is agent-to-tool; A2A is agent-to-agent.' },
  ],
  concept: {
    analogy:
      'Think of a newspaper. An **editor** (orchestrator) decides what stories the issue needs, assigns them to **reporters** (workers) who each cover one beat, a **fact-checker** reviews their drafts, and the editor assembles the final paper. It works because each person has a focused job and a clear brief. But if you hire ten reporters to write one 300-word article, they mostly get in each other\'s way. That is the whole multi-agent trade-off.',
    plain:
      'A multi-agent system is just several agent loops wired together. Each agent has its own system prompt, tools and context window. Something (an orchestrator agent, or plain code) decides who works on what, passes each one the information it needs, and combines the answers.\n\nYou split work across agents for the same reasons you split code into services: **different tools, different permissions, different models, different expertise, or work that can run in parallel**. You pay for it in extra LLM calls, extra latency, and more places for things to go wrong.',
    precise:
      'Formally, a multi-agent architecture is a set of agents `A1..An` plus a **coordination policy** that decides (a) task decomposition, (b) routing/assignment, (c) what context each agent receives, (d) how outputs are merged, and (e) when to stop. Common topologies:\n\n| Pattern | Control | Typical use |\n|---|---|---|\n| Orchestrator → workers | Central planner assigns dynamic sub-tasks | Research reports, code changes across many files |\n| Sequential handoffs | Fixed or model-chosen chain A → B → C | Triage → specialist, draft → review → publish |\n| Parallel specialists | Fan-out to independent experts, then merge | Multi-source research, multi-perspective review |\n| Hierarchical supervisor/worker | Supervisors manage teams of workers | Large tasks with sub-teams (research team, writing team) |\n\nThe key design decision is **context engineering between agents**: what minimal, structured state each agent needs, rather than forwarding the entire transcript.',
    internals: [
      {
        heading: '1. Why more than one agent (good reasons only)',
        body:
          '- **Tool overload**: one agent with 40 tools picks the wrong one more often. Splitting into specialists with 5 tools each improves selection.\n- **Different permissions**: the "refund" agent may call the payments API; the "chat" agent must not.\n- **Different models**: a cheap fast model for classification, a strong reasoning model for planning.\n- **Context isolation**: a research worker can read 50 pages and return a 300-word summary, so the orchestrator\'s context stays clean. This is the main reason coding agents use sub-agents.\n- **Parallelism**: independent sub-tasks (search 5 sources) finish faster when run at the same time.\n\nBad reasons: "it feels more agentic", or giving agents human job titles when a single prompt would do.',
      },
      {
        heading: '2. How state flows between agents',
        body:
          'Agents should communicate through **structured state**, not raw chat history:\n\n```text\nState = {\n  task:        "Compare pgvector vs Qdrant for 10M vectors",\n  plan:        [ {id:1, goal:"benchmarks", status:"done"}, ... ],\n  findings:    [ {subtask:1, summary:"...", sources:[url1,url2]} ],\n  errors:      [ {subtask:3, error:"timeout", attempts:2} ],\n  final:       null\n}\n```\n\nEach worker gets only its sub-task plus the bits of state it needs. It returns a typed result (validated with Pydantic), and an **aggregator** merges results using a clear rule: concatenate sections, deduplicate sources, vote, or ask a judge model to resolve conflicts.',
      },
      {
        heading: '3. Failure handling in the coordinator',
        body:
          'Treat workers like unreliable remote services:\n\n1. **Timeout** every worker call.\n2. **Validate** output against a schema; invalid output counts as a failure.\n3. **Retry** with a bounded budget (and a hint about what was wrong).\n4. **Reassign** to a fallback worker or a stronger model.\n5. **Degrade**: continue with partial results and mark the gap clearly.\n6. **Escalate** to a human when a required sub-task cannot be completed safely.\n\nAll of this is ordinary code in the orchestrator. Do not ask an LLM to "remember to retry".',
      },
      {
        heading: '4. A2A vs MCP',
        body:
          '| | MCP | A2A |\n|---|---|---|\n| Connects | Agent/app ↔ tools, resources, prompts | Agent ↔ agent |\n| Other side is | A server exposing functions/data | An opaque, independently built agent |\n| Discovery | `tools/list`, `resources/list` | Agent Card (JSON at a well-known URL) |\n| Unit of work | Tool call with arguments → result | Task with messages, status updates and artifacts |\n| Typical transport | stdio or Streamable HTTP, JSON-RPC | HTTP(S), JSON-RPC, SSE streaming |\n\nThey are complementary: an agent might expose itself over **A2A** to other agents, while internally using **MCP** to reach its tools.',
      },
    ],
  },
  animations: [
    {
      title: 'Orchestrator → parallel workers → aggregation',
      nodes: [
        { id: 'user', label: 'User', sub: 'research request', icon: 'user' },
        { id: 'orch', label: 'Orchestrator', sub: 'plans & delegates', icon: 'agent' },
        { id: 'w1', label: 'Search worker', sub: 'web tools', icon: 'tool' },
        { id: 'w2', label: 'Data worker', sub: 'SQL tools', icon: 'db' },
        { id: 'agg', label: 'Aggregator', sub: 'merge & cite', icon: 'doc' },
      ],
      steps: [
        { from: 'user', to: 'orch', label: '"Compare vendors A and B"', detail: 'The request arrives at the orchestrator, which is the only agent that sees the whole task.' },
        { from: 'orch', to: 'orch', label: 'Decompose into sub-tasks', detail: 'The orchestrator calls an LLM with structured output and gets a plan: [market research, internal usage data]. The plan is saved to shared state.' },
        { from: 'orch', to: 'w1', label: 'Send sub-task 1', detail: 'The search worker receives only its sub-task and the tools it needs. It does not see the internal database.' },
        { from: 'orch', to: 'w2', label: 'Send sub-task 2 (in parallel)', detail: 'The data worker runs at the same time with read-only SQL access. Total latency is roughly the slowest worker, not the sum.' },
        { from: 'w1', to: 'agg', label: 'Summary + sources', detail: 'Each worker returns a compact, schema-validated result instead of its full transcript, keeping the next context small.' },
        { from: 'w2', to: 'agg', label: 'Numbers + query used', detail: 'The aggregator receives both results via a reducer that appends to a list in shared state.' },
        { from: 'agg', to: 'agg', label: 'Resolve conflicts, dedupe', detail: 'It merges sections, deduplicates sources and flags any contradictions between workers.' },
        { from: 'agg', to: 'user', label: 'Final report with citations', detail: 'The user gets one coherent answer; logs keep the per-worker traces for debugging.' },
      ],
    },
    {
      title: 'Worker failure → retry → reassign → escalate',
      nodes: [
        { id: 'orch', label: 'Orchestrator', icon: 'agent' },
        { id: 'w', label: 'Primary worker', sub: 'cheap model', icon: 'llm' },
        { id: 'fb', label: 'Fallback worker', sub: 'stronger model', icon: 'brain' },
        { id: 'human', label: 'Human reviewer', icon: 'user' },
      ],
      steps: [
        { from: 'orch', to: 'w', label: 'Assign sub-task (timeout 30s)', detail: 'Every delegation has a deadline and an expected output schema.' },
        { from: 'w', to: 'orch', label: 'Invalid JSON', detail: 'Output fails Pydantic validation. That counts as a failure, exactly like an exception.' },
        { from: 'orch', to: 'w', label: 'Retry with error hint', detail: 'Retry once, appending the validation error so the worker can correct itself. Retry budget: 2.' },
        { from: 'w', to: 'orch', label: 'Timeout again', detail: 'Budget exhausted. The orchestrator does not loop forever.' },
        { from: 'orch', to: 'fb', label: 'Reassign', detail: 'The sub-task goes to a fallback worker with a stronger model or a different tool.' },
        { from: 'fb', to: 'orch', label: 'Also fails (tool down)', detail: 'Some failures are not fixable by the agent, for example an upstream API outage.' },
        { from: 'orch', to: 'human', label: 'Escalate with context', detail: 'The orchestrator returns partial results and a clear "needs human" ticket: what was tried, what failed, what is missing.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Orchestrator → workers with LangGraph (Send API for fan-out)',
      language: 'python',
      code: `# uv add langgraph langchain langchain-openai pydantic
# export OPENAI_API_KEY=sk-...
import operator
from typing import Annotated, TypedDict

from langchain.chat_models import init_chat_model
from langgraph.graph import StateGraph, START, END
from langgraph.types import Send
from pydantic import BaseModel, Field

llm = init_chat_model("openai:gpt-4o-mini", temperature=0)


class SubTask(BaseModel):
    title: str = Field(description="Short name of the sub-task")
    instructions: str = Field(description="What the worker must find or write")


class Plan(BaseModel):
    subtasks: list[SubTask] = Field(max_length=4)


class State(TypedDict):
    task: str
    subtasks: list[SubTask]
    results: Annotated[list[str], operator.add]  # reducer: parallel workers append
    final: str


class WorkerState(TypedDict):
    subtask: SubTask
    results: Annotated[list[str], operator.add]


planner = llm.with_structured_output(Plan)


def orchestrator(state: State):
    plan = planner.invoke(
        f"Break this task into 2-4 independent sub-tasks for specialist workers:\\n{state['task']}"
    )
    return {"subtasks": plan.subtasks}


def worker(state: WorkerState):
    st = state["subtask"]
    msg = llm.invoke(
        f"You are a specialist. Complete ONLY this sub-task in <=120 words.\\n"
        f"Title: {st.title}\\nInstructions: {st.instructions}"
    )
    return {"results": [f"## {st.title}\\n{msg.content}"]}


def fan_out(state: State):
    # One Send per sub-task -> LangGraph runs the workers in parallel
    return [Send("worker", {"subtask": st}) for st in state["subtasks"]]


def aggregator(state: State):
    joined = "\\n\\n".join(state["results"])
    msg = llm.invoke(
        "Merge these worker outputs into one coherent answer. "
        "Remove duplication and point out any contradictions.\\n\\n" + joined
    )
    return {"final": msg.content}


builder = StateGraph(State)
builder.add_node("orchestrator", orchestrator)
builder.add_node("worker", worker)
builder.add_node("aggregator", aggregator)
builder.add_edge(START, "orchestrator")
builder.add_conditional_edges("orchestrator", fan_out, ["worker"])
builder.add_edge("worker", "aggregator")
builder.add_edge("aggregator", END)
graph = builder.compile()

out = graph.invoke({"task": "Should a 5-person startup use pgvector or Qdrant for RAG?"})
print(len(out["results"]), "worker results")
print(out["final"][:400])`,
      explanation:
        'The orchestrator produces a **typed plan** (Pydantic + `with_structured_output`), so the number and content of sub-tasks is decided at runtime. `Send("worker", payload)` creates one worker invocation per sub-task, and LangGraph runs them in the same super-step, in parallel. The `Annotated[list, operator.add]` **reducer** is what makes parallel writes safe: each worker returns a one-item list and LangGraph concatenates them. The aggregator then sees only compact results, not every worker\'s full context.',
      output: `3 worker results
**Recommendation:** For a 5-person startup already running Postgres, start with pgvector...`,
    },
    {
      title: 'Worker failure handling: timeout, validate, retry, reassign, escalate (no API key needed)',
      language: 'python',
      code: `# Pure Python, runnable as-is: python escalate.py
import asyncio
import random
from dataclasses import dataclass, field

from pydantic import BaseModel, ValidationError


class Finding(BaseModel):
    summary: str
    sources: list[str]


@dataclass
class Outcome:
    subtask: str
    finding: Finding | None = None
    attempts: list[str] = field(default_factory=list)
    escalated: bool = False


async def flaky_worker(subtask: str) -> dict:
    """Simulates an LLM worker: sometimes slow, sometimes returns bad JSON."""
    roll = random.random()
    if roll < 0.3:
        await asyncio.sleep(5)  # will hit the timeout
    if roll < 0.6:
        return {"summary": "partial"}  # missing 'sources' -> invalid
    return {"summary": f"Answer for {subtask}", "sources": ["https://example.com"]}


async def strong_worker(subtask: str) -> dict:
    if "billing" in subtask:  # simulate an upstream tool outage
        raise RuntimeError("billing API unavailable")
    return {"summary": f"Careful answer for {subtask}", "sources": ["https://docs.example.com"]}


async def run_with_policy(subtask: str, retries: int = 2, timeout: float = 1.0) -> Outcome:
    out = Outcome(subtask)
    for name, worker, budget in [("primary", flaky_worker, retries), ("fallback", strong_worker, 1)]:
        for i in range(budget):
            try:
                raw = await asyncio.wait_for(worker(subtask), timeout=timeout)
                out.finding = Finding.model_validate(raw)
                out.attempts.append(f"{name}#{i + 1}: ok")
                return out
            except asyncio.TimeoutError:
                out.attempts.append(f"{name}#{i + 1}: timeout")
            except ValidationError as e:
                out.attempts.append(f"{name}#{i + 1}: invalid ({e.error_count()} errors)")
            except Exception as e:
                out.attempts.append(f"{name}#{i + 1}: error {e}")
    out.escalated = True  # nothing worked -> hand to a human with full context
    return out


async def main():
    random.seed(7)
    subtasks = ["pricing research", "billing reconciliation", "competitor features"]
    outcomes = await asyncio.gather(*(run_with_policy(s) for s in subtasks))
    for o in outcomes:
        status = "ESCALATE" if o.escalated else "done"
        print(f"{o.subtask:24} {status:9} {o.attempts}")


asyncio.run(main())`,
      explanation:
        'The coordination policy lives in **code**, not in a prompt. Each worker call has a timeout, the output must pass a Pydantic schema, retries are bounded, a fallback worker is tried, and only then is the sub-task escalated. `asyncio.gather` runs sub-tasks in parallel, and every outcome carries an `attempts` log you can show a human or write to traces. The output below is illustrative: which attempts fail depends on the random rolls.',
      output: `pricing research         done      ['primary#1: invalid (1 errors)', 'primary#2: ok']
billing reconciliation   ESCALATE  ['primary#1: timeout', 'primary#2: invalid (1 errors)', 'fallback#1: error billing API unavailable']
competitor features      done      ['primary#1: ok']`,
    },
    {
      title: 'Handoffs vs agents-as-tools with the OpenAI Agents SDK',
      language: 'python',
      code: `# uv add openai-agents
# export OPENAI_API_KEY=sk-...
from agents import Agent, Runner, function_tool


@function_tool
def lookup_invoice(invoice_id: str) -> str:
    """Return the status of an invoice."""
    return f"Invoice {invoice_id}: paid on 2026-11-02, amount 49 USD"


billing_agent = Agent(
    name="Billing specialist",
    handoff_description="Handles invoices, refunds and payment questions.",
    instructions="Answer billing questions. Use lookup_invoice when an id is given.",
    tools=[lookup_invoice],
)

tech_agent = Agent(
    name="Tech specialist",
    handoff_description="Handles bugs, errors and how-to questions about the product.",
    instructions="Diagnose technical problems step by step and ask for logs if needed.",
)

# Pattern 1: sequential handoff -> the specialist takes over the conversation
triage = Agent(
    name="Triage",
    instructions="Route the user to the right specialist. Do not answer yourself.",
    handoffs=[billing_agent, tech_agent],
)

# Pattern 2: orchestrator keeps control and calls specialists like tools
manager = Agent(
    name="Manager",
    instructions="Use the specialist tools to answer, then write one combined reply.",
    tools=[
        billing_agent.as_tool(tool_name="ask_billing", tool_description="Ask billing a question"),
        tech_agent.as_tool(tool_name="ask_tech", tool_description="Ask tech support a question"),
    ],
)

r1 = Runner.run_sync(triage, "Was invoice INV-881 paid?")
print("handoff ->", r1.last_agent.name, "|", r1.final_output)

r2 = Runner.run_sync(manager, "Invoice INV-881 shows unpaid and the export button errors. Help?")
print("manager ->", r2.final_output[:200])`,
      explanation:
        'Two ways to wire specialists. A **handoff** transfers control: after triage, the billing agent owns the conversation (`last_agent` tells you who finished). **Agents-as-tools** keeps the manager in charge: it calls specialists like functions, receives their outputs and writes the final reply. Use handoffs for routing to a specialist who should talk to the user directly; use agents-as-tools when one agent must combine several specialists\' answers.',
      output: `handoff -> Billing specialist | Invoice INV-881 was paid on 2026-11-02 (49 USD).
manager -> Good news on billing: INV-881 was actually paid on 2026-11-02. For the export error, could you share...`,
    },
    {
      title: 'An A2A Agent Card (how another agent discovers yours)',
      language: 'json',
      code: `{
  "protocolVersion": "0.3.0",
  "name": "Vendor Research Agent",
  "description": "Researches software vendors and returns a cited comparison.",
  "url": "https://agents.example.com/a2a/vendor-research",
  "version": "1.2.0",
  "capabilities": { "streaming": true, "pushNotifications": false },
  "defaultInputModes": ["text/plain"],
  "defaultOutputModes": ["text/markdown", "application/json"],
  "securitySchemes": {
    "bearer": { "type": "http", "scheme": "bearer" }
  },
  "security": [{ "bearer": [] }],
  "skills": [
    {
      "id": "compare-vendors",
      "name": "Compare vendors",
      "description": "Given 2-5 vendor names and criteria, returns a comparison table with sources.",
      "tags": ["research", "procurement"],
      "examples": ["Compare Qdrant and Pinecone on price and self-hosting"]
    }
  ]
}`,
      explanation:
        'In A2A, each agent publishes an **Agent Card** (served at `/.well-known/agent-card.json`) describing its endpoint, auth, capabilities and skills. A client agent reads the card, then sends a message that creates a **task**; the remote agent streams status updates and returns **artifacts**. The remote agent\'s internals (framework, model, tools, possibly MCP servers) stay hidden. Compare with MCP, where you call specific tools with typed arguments.',
    },
  ],
  gotchas: [
    { title: 'Forwarding full transcripts between agents', body: 'Passing every message from agent A to agent B blows up context, cost and latency and confuses B with irrelevant detail. Pass a **structured summary**: goal, constraints, findings so far, open questions.' },
    { title: 'Duplicated and overlapping work', body: 'Vague sub-tasks ("research the topic") make parallel workers search the same things. Give each worker a distinct, bounded brief and an explicit "do not cover X" list.' },
    { title: 'No owner for the final answer', body: 'If three agents each write part of the reply, nobody checks consistency. One aggregator or supervisor must own merging, conflict resolution and the final format.' },
    { title: 'Unbounded delegation loops', body: 'Supervisors can bounce work back and forth ("revise", "revise again"). Cap revision rounds and total steps per run, and stop with a best-effort answer when the cap is hit.' },
    { title: 'Permissions leaking through the orchestrator', body: 'If the orchestrator holds every tool and every credential, splitting into agents gains no safety. Give credentials to the specialist that needs them, and nowhere else.' },
    { title: 'Evaluating only the final answer', body: 'When quality drops you need per-agent traces: which plan was produced, what each worker returned, how the merge happened. Trace every agent call with a shared run id.' },
  ],
  productionReality:
    '**Typical failure modes and how to diagnose them**\n\n- **Cost explosion**: a 4-worker design can be 5-15x the tokens of a single agent. Track tokens per agent per run; set a run-level budget.\n- **Latency**: sequential chains add up; a 3-hop handoff with 4s per hop is 12s before the user sees anything. Parallelise independent work and stream progress.\n- **Conflicting results**: two workers return different numbers. Store sources with every finding so the aggregator (or a human) can decide, instead of averaging.\n- **Silent partial failure**: one worker failed and the final report just skips that section. Make gaps explicit in the output (`"Section 3 unavailable: billing API down"`).\n- **Debugging**: use one trace per run with a child span per agent (LangSmith, OpenAI Agents tracing, or OpenTelemetry). Replay a single worker with its exact input when it misbehaves.\n\nRule of thumb from teams shipping agents: **start with one agent and good tools; add a second agent only when you can name the specific problem it solves** (context isolation, permissions, parallelism, or a different model).',
  tradeoffs: [
    { option: 'One agent + several tools', pros: 'Simplest, cheapest, easiest to debug, single context', cons: 'Tool selection degrades with many tools; one context window fills up', useWhen: 'Most tasks; fewer than ~10-15 well-described tools' },
    { option: 'Orchestrator → workers', pros: 'Dynamic decomposition, parallel work, context isolation', cons: 'More calls, aggregation logic, planning errors cascade', useWhen: 'Open-ended research or multi-file work where sub-tasks are not known upfront' },
    { option: 'Sequential handoffs', pros: 'Easy to reason about, each stage specialised', cons: 'Latency adds up, context lost at each handoff', useWhen: 'Triage/routing, staged pipelines (draft → review)' },
    { option: 'Parallel specialists', pros: 'Low latency, diverse perspectives', cons: 'Conflicts to resolve, duplicated work if briefs overlap', useWhen: 'Independent sources or review angles' },
    { option: 'Hierarchical supervisors', pros: 'Scales to large tasks with sub-teams', cons: 'Deepest call trees, hardest to debug and to budget', useWhen: 'Genuinely large workflows; rarely needed early' },
  ],
  interview: [
    { level: 'basic', q: 'When would you use multiple agents instead of one?', a: 'When there is a concrete reason: the task needs **different tools or permissions** (one agent may touch payments, another must not), **different models** (cheap router, strong planner), **context isolation** (a researcher reads 50 pages and returns a summary), or **parallelism** for independent sub-tasks. If none of those apply, one agent with good tools is simpler, cheaper and easier to debug.' },
    { level: 'basic', q: 'What is the difference between MCP and A2A?', a: '**MCP** connects an agent to *tools, resources and prompts* exposed by servers; you call a specific tool with typed arguments and get a result. **A2A** connects *agents to agents*: a client discovers a remote agent through its Agent Card and delegates a task; the remote agent is opaque and may run for a while, streaming updates and returning artifacts. They are complementary: an agent can be an A2A server to its peers and an MCP client to its tools.' },
    { level: 'basic', q: 'Name the common multi-agent patterns.', a: '**Orchestrator → workers** (a planner decomposes and delegates dynamically), **sequential handoffs** (A then B then C, or triage to a specialist), **parallel specialists** (fan-out to independent experts, fan-in to merge), and **hierarchical supervisor/worker** (supervisors managing teams). Plus the baseline: a single agent with tools.' },
    { level: 'intermediate', q: 'How should agents share context?', a: 'Through **structured shared state** rather than transcripts: task, plan with statuses, findings with sources, errors. Each agent receives only what it needs for its sub-task and returns a schema-validated result. That keeps context small, makes outputs testable, and lets the aggregator merge deterministically (append, dedupe sources, flag conflicts).' },
    { level: 'intermediate', q: 'Handoff vs agent-as-tool: what is the difference?', a: 'With a **handoff**, control transfers and the new agent continues the conversation with the user. With **agent-as-tool**, the calling agent stays in charge, invokes the specialist like a function and uses its output. Handoffs fit routing to a specialist; agents-as-tools fit cases where a manager must combine several specialists\' answers into one reply.' },
    { level: 'intermediate', q: 'How do you handle a worker that fails or returns garbage?', a: 'Treat it like an unreliable remote service: timeout every call, validate output against a schema, retry with a bounded budget (feeding back the validation error), reassign to a fallback worker or stronger model, and if it still fails, degrade gracefully with an explicit gap in the output or escalate to a human with the attempt log. The policy is code in the orchestrator, not an instruction in a prompt.' },
    { level: 'intermediate', q: 'What goes wrong as you add more agents?', a: 'Duplicated work from overlapping briefs, coordination overhead (more calls to decide who does what), context growth as summaries pile up, conflicting results, latency from sequential hops, and cost multiplying per agent. Debugging is also harder because a bad final answer may come from the plan, any worker, or the merge step.' },
    { level: 'advanced', q: 'Design a research assistant that produces a cited market report. Single or multi-agent?', a: 'I would start with an **orchestrator → workers** design: a planner produces 3-5 typed sub-questions; search workers run in parallel with web/search tools and return `{summary, sources}`; an aggregator merges and a writer formats the report with citations. Justification: sub-tasks are independent (parallelism) and each worker reads a lot of pages (context isolation). Controls: max 5 sub-tasks, per-worker timeout and token budget, schema validation, source dedupe, and explicit "not found" markers. I would benchmark it against a single agent with the same tools on 20 real questions; if quality is equal I keep the single agent.' },
    { level: 'advanced', q: 'Two parallel workers return contradictory facts. What does your system do?', a: 'Never silently average or pick the last one. Each finding carries sources, so the aggregator can: prefer the more authoritative/recent source by rule, run a targeted verification sub-task, or surface the conflict explicitly in the output ("Source A says X, source B says Y"). For high-stakes outputs, route conflicts to a human. I log conflicts as a metric because a high rate usually means the briefs overlap or a source is stale.' },
    { level: 'advanced', q: 'Your multi-agent system costs 8x what you budgeted. How do you diagnose and fix it?', a: 'Pull traces and break down tokens **per agent and per step**. Usual culprits: transcripts being forwarded between agents, a supervisor looping on revisions, too many workers per task, or a strong model used for trivial routing. Fixes: pass summaries instead of history, cap revisions and fan-out, use a small model for routing/classification, cache repeated tool results, and test whether a single agent matches quality. Then add a hard per-run token budget so regressions are caught.' },
    { level: 'advanced', q: 'When is one strong agent better than a multi-agent system?', a: 'When the task is tightly coupled (each step depends on the previous one), when total tools are manageable (roughly under 10-15), when latency matters, and when the same context is needed throughout. Splitting tightly coupled work forces lossy summaries at every boundary. A strong model with good tool descriptions and a clean loop often beats a team of weaker agents and is far easier to evaluate.' },
  ],
  quiz: [
    { q: 'Which is the strongest justification for adding a second agent?', options: ['It makes the demo look more agentic', 'A sub-task needs credentials the main agent must not hold', 'Every agent should have a human job title', 'The model supports long context'], answer: 1, explain: 'Permission separation, tool overload, context isolation, different models and parallelism are real reasons. Branding is not.' },
    { q: 'In LangGraph, what makes it safe for parallel workers to write to the same state key?', options: ['A global lock', 'A reducer such as operator.add on that key', 'Running workers sequentially', 'Using a database checkpointer'], answer: 1, explain: 'A reducer defines how concurrent updates are combined, for example appending lists.' },
    { q: 'MCP primarily connects…', options: ['Agents to other independently built agents', 'Agents/apps to tools, resources and prompts', 'Browsers to LLM APIs', 'Vector databases to embedding models'], answer: 1, explain: 'MCP is agent-to-tool. A2A is agent-to-agent.' },
    { q: 'A worker keeps returning output that fails schema validation. Best orchestrator behaviour?', options: ['Retry forever', 'Accept it anyway', 'Bounded retries with the error fed back, then fallback or escalate', 'Ask the user to rephrase'], answer: 2, explain: 'Bounded retry → reassign → degrade/escalate is the standard policy.' },
    { q: 'Which pattern fits "route the customer to billing or tech support, who then talk to the customer"?', options: ['Sequential handoff / triage', 'Parallel specialists', 'Map-reduce summarisation', 'Hierarchical supervisors'], answer: 0, explain: 'A triage agent hands off control to the specialist who continues the conversation.' },
    { q: 'What is usually the biggest hidden cost in multi-agent systems?', options: ['Embedding calls', 'Passing large transcripts and repeated coordination calls between agents', 'Network egress', 'Logging'], answer: 1, explain: 'Context passed between agents and coordination overhead multiply token usage.' },
  ],
  cheatsheet: [
    { k: 'Valid reasons', v: 'tools/permissions, different models, context isolation, parallelism' },
    { k: 'Patterns', v: 'orchestrator→workers · handoffs · parallel specialists · supervisor hierarchy' },
    { k: 'Share via', v: 'typed state (plan, findings+sources, errors), not transcripts' },
    { k: 'Fan-out in LangGraph', v: 'return [Send("worker", payload) ...] from a conditional edge' },
    { k: 'Fan-in', v: 'Annotated[list, operator.add] reducer + aggregator node' },
    { k: 'Failure policy', v: 'timeout → validate → retry (bounded) → reassign → degrade/escalate' },
    { k: 'Handoff vs as_tool', v: 'handoff transfers control · as_tool keeps the caller in charge' },
    { k: 'MCP vs A2A', v: 'MCP = agent↔tools/resources · A2A = agent↔agent (Agent Card, tasks, artifacts)' },
    { k: 'Budgets', v: 'max workers, max revisions, per-worker timeout, run token cap' },
    { k: 'Default', v: 'start with one agent; add agents only to solve a named problem' },
  ],
  commonWrongAnswers: [
    { wrong: '"More agents means better results."', right: 'More agents means more cost, latency and failure points. Quality improves only when decomposition or specialisation actually helps.' },
    { wrong: '"A2A replaces MCP."', right: 'They solve different problems and are used together: A2A between agents, MCP from an agent to its tools.' },
    { wrong: '"The orchestrator prompt tells workers to retry on failure."', right: 'Retries, timeouts and escalation are deterministic code in the coordinator.' },
  ],
  topicNotes: {
    'Why more than one agent':
      'Split into multiple agents when sub-tasks need **different tools, permissions, instructions, models or expertise**, when a worker\'s large reading load should be isolated from the main context, or when independent work can run in parallel. Each of these is a concrete engineering reason you can name. Without one, you only add cost and failure points.',
    'Common patterns':
      'Four patterns cover most systems: **orchestrator → workers**, **sequential handoffs**, **parallel specialists** and **hierarchical supervisor/worker**. They differ in who decides what runs next (code, a planner, or a supervisor), whether work runs in series or in parallel, and how results are merged. Pick the simplest one that fits the dependency structure of the task.',
    'Orchestrator → workers':
      'A central orchestrator decomposes the task **at runtime** into sub-tasks, delegates each to a worker, and synthesises results. It suits open-ended tasks where you cannot predict sub-tasks upfront (research, multi-file code changes). In LangGraph this is a planner node plus `Send()` fan-out to a worker node and an aggregator.',
    'Sequential handoffs':
      'Agents run in a chain, each passing a summary to the next: triage → specialist, or draft → review → publish. Easy to reason about, but latency adds up and information is lost at each boundary unless you pass structured state. The OpenAI Agents SDK models this with `handoffs=[...]`.',
    'Parallel specialists':
      'Fan-out the same input (or independent sub-inputs) to several specialists at once, such as a security reviewer, a performance reviewer and a style reviewer, then fan-in to merge. Latency is roughly the slowest specialist. You must define how conflicts are resolved.\n\n```python\nresults = await asyncio.gather(sec_review(diff), perf_review(diff), style_review(diff))\n```',
    'Hierarchical supervisor/worker':
      'A top-level supervisor manages team supervisors, who manage workers (e.g. research team and writing team). It scales to large tasks but has the deepest call trees, the most coordination overhead and the hardest debugging. In LangGraph each team is usually a **subgraph**.',
    'Building an orchestrator':
      'The orchestrator should produce a **typed plan** (Pydantic via structured output), assign each sub-task with a clear brief and boundaries, track sub-task status in state, and own stopping conditions. Keep its own context small: it sees plans and summaries, not worker transcripts.',
    'Passing state & aggregating output':
      'Pass the minimum structured context each agent needs (goal, constraints, relevant findings) and require schema-validated outputs. Aggregate with an explicit rule: concatenate sections, dedupe sources, vote, or use a judge model, and keep sources attached to each claim so conflicts can be traced.',
    'Worker failure & escalation':
      'Wrap every delegation with a timeout and schema validation, retry with a bounded budget (feeding the error back), reassign to a fallback worker or stronger model, then either continue with an explicit gap or escalate to a human with the attempt log. Never let the system loop indefinitely on one failing sub-task.',
    'What goes wrong with many agents':
      'Typical problems are **duplicated work**, **coordination overhead**, **context growth**, **conflicting results**, compounding **latency** and multiplying **cost**. Each extra agent is another prompt to maintain and evaluate. Measure tokens and latency per agent so you can see which one is not pulling its weight.',
    'A2A vs MCP':
      '**MCP** connects an agent to tools/resources on MCP servers (typed tool calls). **A2A** lets independently built agents discover each other via Agent Cards and delegate **tasks** that return **artifacts**, without exposing internals. Use MCP for "give my agent capabilities" and A2A for "let my agent collaborate with someone else\'s agent".',
    'When one strong agent is better':
      'Prefer one agent when steps are tightly coupled, the tool set is manageable, latency matters, or the same context is needed throughout. Splitting such tasks forces lossy summaries between agents. A good test: build the single-agent baseline first and add agents only when evals show a measurable gain.',
  },
  videos: [
    { id: 'O6ryuSpqdOw', topic: 'Parallel specialists', note: 'Parallel workflows in LangGraph: fan-out and merge, the mechanics behind parallel specialists.' },
    { id: 'bAWujyAl1Kk', topic: 'Sequential handoffs', note: 'Sequential workflows in LangGraph, the basis for staged handoff pipelines.' },
    { id: 'wcHcocpAoX4', topic: 'Hierarchical supervisor/worker', note: 'Subgraphs in LangGraph, the usual way to build teams under a supervisor.' },
    { id: 'Ou_v9lk0rxg', topic: 'Building an orchestrator', note: 'A planner → researcher → writer agent built with LangGraph.' },
    { id: 'o0IzfLWx3PY', topic: 'Common patterns', note: 'Multi-agent system built with Phidata (now Agno).' },
    { id: 'aZCU_wTXwfo', topic: 'Why more than one agent', note: 'Sub-agents for context isolation and token cost, explained with Claude Code.' },
    { id: 'Zmy439spZB4', topic: 'A2A vs MCP', note: 'Why MCP exists: the agent-to-tool side of the comparison.' },
  ],
  practice: {
    title: 'Single agent vs orchestrator showdown',
    steps: [
      'Pick a research-style task (e.g. "compare three vector databases for a 10M-vector workload").',
      'Build a single agent with 3 tools (web search, fetch page, calculator) and record quality, latency and tokens on 10 questions.',
      'Build an orchestrator → workers version with LangGraph `Send` and a typed plan.',
      'Add the failure policy from the example: timeouts, schema validation, bounded retries, fallback and escalation.',
      'Compare both versions in a small table and write one paragraph defending which one you would ship.',
    ],
    stretch: [
      'Expose your research agent over A2A with an Agent Card and call it from a second agent.',
      'Add a judge step that detects contradictions between workers and reports them.',
    ],
  },
};
