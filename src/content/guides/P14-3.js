export default {
  summary:
    'Portfolio project 3: a multi-agent research report system in LangGraph. A planner breaks a topic into sections, a human approves the plan, parallel researcher agents search the web, a writer drafts a cited report and a critic loops it back until it passes, all with typed shared state, checkpointing and tracing.',
  difficulty: 'advanced',
  estMinutes: 240,
  whyInterviewersAsk: [
    'Agent orchestration is where most LLM projects get messy; LangGraph state, reducers and checkpointers are frequent interview topics.',
    'It demonstrates the core workflow patterns in one build: sequential, parallel fan-out (map-reduce), conditional routing, loops and human-in-the-loop.',
    'Interviewers want to hear *why* you chose multiple agents, and how you bounded cost, loops and hallucinated citations.',
    'Persistence and resumability (thread ids, interrupts, time travel) separate production agents from demos.',
  ],
  keyTerms: [
    { term: 'StateGraph', definition: 'LangGraph\'s builder: nodes are functions that read state and return partial updates; edges decide what runs next.' },
    { term: 'State + reducer', definition: 'A TypedDict shared by all nodes. A reducer (e.g. `operator.add`) says how concurrent updates to one key are merged instead of overwritten.' },
    { term: 'Send', definition: 'A dynamic edge that launches one node invocation per item with its own input: the map step of map-reduce.' },
    { term: 'Conditional edge', definition: 'A routing function that inspects state and returns the next node name (or END).' },
    { term: 'Checkpointer', definition: 'Saves state after every super-step under a `thread_id` (InMemorySaver, SqliteSaver, PostgresSaver), enabling resume, memory and time travel.' },
    { term: 'interrupt()', definition: 'Pauses the graph inside a node and returns a payload to the caller; `Command(resume=...)` continues from the same point.' },
    { term: 'Super-step', definition: 'One tick of the graph: all nodes scheduled together run (possibly in parallel), then state is merged and checkpointed.' },
    { term: 'Supervisor pattern', definition: 'One orchestrator decides which specialist runs next; contrasted with a fixed pipeline graph.' },
  ],
  concept: {
    analogy:
      'A **newsroom**. The editor (planner) splits a story into angles and the chief editor (human) signs off. Several reporters (researchers) go out *at the same time*, each with one angle, and file notes into a shared folder (state). A writer turns the notes into an article, and a fact-checker (critic) sends it back with comments until it is good enough or the deadline (revision cap) hits. The shared folder is saved after every step, so if the office loses power, work resumes where it stopped (checkpointing).',
    plain:
      'Instead of one giant prompt, you split the job into small, focused LLM calls connected by a graph. Each node does one thing and writes its result into shared state. LangGraph runs nodes in the right order, runs independent ones in parallel, merges their outputs safely, loops when the critic says "revise", and can pause for a human. Because state is checkpointed per thread, you can stream progress, resume after failure and inspect every intermediate step.',
    precise:
      'The system is a LangGraph `StateGraph` over a `TypedDict` state whose list-valued keys use reducer annotations (`Annotated[list, operator.add]`) so parallel branches append rather than clobber. Topology: `START → planner → human_review (interrupt) → Send×N researcher → writer → critic → (writer | END)`. Execution follows the Pregel/BSP model: nodes in one super-step run concurrently, updates are reduced, then a checkpoint is written keyed by `thread_id`. Loop termination is guaranteed by a revision counter plus LangGraph\'s `recursion_limit`.',
    internals: [
      {
        heading: '1. Architecture',
        body:
          '```text\n          ┌──────────┐     ┌──────────────┐  Send×N   ┌──────────────┐\nSTART ──▶ │ planner  │ ──▶ │ human_review │ ────────▶ │ researcher_1 │──┐\n          │ (struct) │     │  interrupt() │ ────────▶ │ researcher_2 │──┤ notes (operator.add)\n          └──────────┘     └──────────────┘ ────────▶ │ researcher_3 │──┤\n                                                      └──────────────┘  ▼\n                                     ┌────────┐   revise   ┌────────┐\n                                     │ critic │ ─────────▶ │ writer │\n                               END ◀─│(struct)│ ◀───────── │        │\n                          approved   └────────┘            └────────┘\n                          or revisions ≥ 2\n\nCheckpointer (Sqlite/Postgres) saves state after every super-step, keyed by thread_id.\nLangSmith / OTel traces every node, LLM call and tool call.\n```',
      },
      {
        heading: '2. Folder structure',
        body:
          '```text\nresearch-agents/\n├── pyproject.toml\n├── .env.example            # OPENAI_API_KEY, TAVILY_API_KEY, LANGSMITH_API_KEY\n├── app/\n│   ├── state.py            # ReportState, ResearchTask, Plan, Critique\n│   ├── nodes/\n│   │   ├── planner.py\n│   │   ├── researcher.py   # Tavily search + summarise with [n] sources\n│   │   ├── writer.py\n│   │   └── critic.py\n│   ├── graph.py            # builder, edges, compile(checkpointer)\n│   ├── api.py              # FastAPI: start, approve, stream, get report\n│   └── prompts.py          # versioned prompt strings\n├── eval/\n│   ├── topics.jsonl        # 20 research topics\n│   ├── judge.py            # rubric LLM-judge: coverage, structure, citation support\n│   └── citations.py        # every cited URL must exist in state.notes\n├── langgraph.json          # optional: LangGraph Studio / Platform config\n└── tests/\n```',
      },
      {
        heading: '3. State design is the hardest part',
        body:
          '| Key | Type | Reducer | Written by |\n|---|---|---|---|\n| `topic` | str | overwrite | input |\n| `sections`, `queries` | list[str] | overwrite | planner, human |\n| `notes` | list[dict] | **operator.add** | researchers (in parallel) |\n| `draft` | str | overwrite | writer |\n| `critique`, `approved` | str, bool | overwrite | critic |\n| `revisions` | int | overwrite | writer |\n\nWithout the `operator.add` reducer, three researchers writing `notes` in the same super-step raise an `InvalidUpdateError` (or would overwrite each other). Keep state small and serialisable: store URLs and summaries, not raw HTML.',
      },
      {
        heading: '4. Why multiple agents (and when not to)',
        body:
          'Multi-agent is justified here because sub-tasks are **independent** (parallel research cuts latency), need **different prompts** (planning vs summarising vs critiquing) and benefit from **context isolation** (each researcher sees only its own search results, so no 100k-token context). It is *not* justified when one well-prompted call with tools works: more agents mean more tokens, more latency and more failure points. Say this in the interview; it signals judgement.',
      },
      {
        heading: '5. Bounding cost and loops',
        body:
          '- Revision cap (`revisions >= 2 → END`) plus `recursion_limit` in the run config.\n- Max sections (planner schema: 3–5 items) and `max_results=4` per search.\n- Cheap model for researchers/critic, stronger model for writer only.\n- Cache search results by query hash.\n- Per-thread token budget tracked in state; abort to a partial report if exceeded.',
      },
    ],
  },
  animations: [
    {
      title: 'One report run, super-step by super-step',
      nodes: [
        { id: 'user', label: 'User', icon: 'user' },
        { id: 'plan', label: 'Planner', sub: 'structured plan', icon: 'brain' },
        { id: 'human', label: 'Human review', sub: 'interrupt()', icon: 'eye' },
        { id: 'res', label: 'Researchers ×N', sub: 'Send + Tavily', icon: 'agent' },
        { id: 'write', label: 'Writer', sub: 'cited draft', icon: 'doc' },
        { id: 'critic', label: 'Critic', sub: 'approve / revise', icon: 'shield' },
      ],
      steps: [
        { from: 'user', to: 'plan', label: 'invoke({topic}, thread_id=r1)', detail: 'The run starts on a thread. The checkpointer will save state after every step under r1.' },
        { from: 'plan', to: 'human', label: '{sections[4], queries[4]}', detail: 'with_structured_output(Plan) returns typed sections and one search query per section.' },
        { from: 'human', to: 'user', label: '__interrupt__: approve plan?', detail: 'The graph pauses and returns the plan. Nothing is lost; state is checkpointed.' },
        { from: 'user', to: 'human', label: 'Command(resume={approved: true})', detail: 'Hours later, the same thread resumes exactly where it paused (optionally with edited sections).' },
        { from: 'human', to: 'res', label: 'Send("researcher", task) × 4', detail: 'Four researcher invocations run in parallel in one super-step, each with only its own section and query.' },
        { from: 'res', to: 'write', label: 'notes += [...] (reducer)', detail: 'operator.add merges the four note lists. The writer runs once, after all branches finish.' },
        { from: 'write', to: 'critic', label: 'draft v1', detail: 'Markdown report with [n] citations that must map to URLs in notes.' },
        { from: 'critic', to: 'write', label: 'revise: "section 3 unsupported"', detail: 'Conditional edge: not approved and revisions < 2 → back to writer with feedback.' },
        { from: 'critic', to: 'user', label: 'END → final report', detail: 'Approved (or revision cap hit). The final state, including all notes and critiques, is persisted for audit.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: '1. Setup',
      language: 'bash',
      code:
        `uv init research-agents && cd research-agents
uv add langgraph langchain "langchain[openai]" tavily-python pydantic fastapi "uvicorn[standard]" langgraph-checkpoint-sqlite
export OPENAI_API_KEY=sk-...
export TAVILY_API_KEY=tvly-...
# optional tracing of every node and LLM call
export LANGSMITH_TRACING=true
export LANGSMITH_API_KEY=lsv2-...`,
      explanation:
        'Tavily is a search API built for agents (returns cleaned snippets + URLs). LangSmith tracing is enabled purely by environment variables; no code changes are needed for LangChain/LangGraph runs.',
    },
    {
      title: '2. State, nodes and graph (app/graph.py)',
      language: 'python',
      code:
        `import operator
from typing import Annotated, TypedDict

from langchain.chat_models import init_chat_model
from langgraph.checkpoint.memory import InMemorySaver
from langgraph.graph import END, START, StateGraph
from langgraph.types import Send, interrupt
from pydantic import BaseModel, Field
from tavily import TavilyClient

fast = init_chat_model("openai:gpt-4.1-mini", temperature=0)
strong = init_chat_model("openai:gpt-4.1", temperature=0.2)
tavily = TavilyClient()  # reads TAVILY_API_KEY
MAX_REVISIONS = 2


class Plan(BaseModel):
    sections: list[str] = Field(description="3-5 section titles")
    queries: list[str] = Field(description="One web search query per section, same order")


class Critique(BaseModel):
    approved: bool
    feedback: str = Field(description="Concrete fixes; mention unsupported claims")


class ReportState(TypedDict, total=False):
    topic: str
    sections: list[str]
    queries: list[str]
    notes: Annotated[list[dict], operator.add]   # parallel researchers append here
    draft: str
    critique: str
    approved: bool
    revisions: int


class ResearchTask(TypedDict):
    section: str
    query: str


def planner(state: ReportState) -> dict:
    plan = fast.with_structured_output(Plan).invoke(
        f"Plan a concise research report on: {state['topic']}. 3-5 sections, one search query each.")
    n = min(len(plan.sections), len(plan.queries), 5)   # enforce the cap in code
    return {"sections": plan.sections[:n], "queries": plan.queries[:n]}


def human_review(state: ReportState) -> dict:
    decision = interrupt({"sections": state["sections"], "queries": state["queries"]})
    if decision.get("sections"):                       # reviewer may edit the plan
        return {"sections": decision["sections"], "queries": decision["queries"]}
    return {}


def fan_out(state: ReportState) -> list[Send]:
    return [Send("researcher", {"section": s, "query": q}) for s, q in zip(state["sections"], state["queries"])]


def researcher(task: ResearchTask) -> dict:
    results = tavily.search(task["query"], max_results=4)["results"]
    sources = "\\n\\n".join(f"URL: {r['url']}\\n{r['content']}" for r in results)
    summary = fast.invoke(
        f"Summarise facts relevant to '{task['section']}' using ONLY these sources. "
        f"After each fact put the source URL in parentheses.\\n\\n{sources}").content
    return {"notes": [{"section": task["section"], "summary": summary, "urls": [r["url"] for r in results]}]}


def writer(state: ReportState) -> dict:
    notes = "\\n\\n".join(f"## {n['section']}\\n{n['summary']}" for n in state["notes"])
    feedback = f"\\nReviewer feedback to address:\\n{state['critique']}" if state.get("critique") else ""
    draft = strong.invoke(
        f"Write a markdown report on '{state['topic']}' with sections {state['sections']}. "
        f"Use only the notes; cite URLs inline.\\n\\nNOTES:\\n{notes}{feedback}").content
    return {"draft": draft, "revisions": state.get("revisions", 0) + 1}


def critic(state: ReportState) -> dict:
    c = fast.with_structured_output(Critique).invoke(
        f"Review this report for coverage of {state['sections']}, unsupported claims and missing citations.\\n\\n{state['draft']}")
    return {"approved": c.approved, "critique": c.feedback}


def after_critic(state: ReportState) -> str:
    return END if state["approved"] or state["revisions"] >= MAX_REVISIONS else "writer"


builder = StateGraph(ReportState)
for name, fn in [("planner", planner), ("human_review", human_review), ("researcher", researcher),
                 ("writer", writer), ("critic", critic)]:
    builder.add_node(name, fn)
builder.add_edge(START, "planner")
builder.add_edge("planner", "human_review")
builder.add_conditional_edges("human_review", fan_out, ["researcher"])
builder.add_edge("researcher", "writer")
builder.add_edge("writer", "critic")
builder.add_conditional_edges("critic", after_critic, ["writer", END])

graph = builder.compile(checkpointer=InMemorySaver())   # SqliteSaver/PostgresSaver in production`,
      explanation:
        'Every L5 concept appears once: **structured output** (planner, critic), **interrupt** for HITL, **Send** for parallel map, an **`operator.add` reducer** to merge parallel writes, a **conditional loop** with a hard revision cap, and a **checkpointer**. Notice the researcher receives a small `ResearchTask`, not the whole state: that is context isolation.',
    },
    {
      title: '3. Run it: pause, approve, resume, stream',
      language: 'python',
      code:
        `from langgraph.types import Command

from app.graph import graph

config = {"configurable": {"thread_id": "report-42"}, "recursion_limit": 25}

# 1) runs planner, then pauses inside human_review
first = graph.invoke({"topic": "State of small language models in 2026", "revisions": 0}, config)
print("PLAN:", first["__interrupt__"][0].value["sections"])

# 2) resume the SAME thread; stream node-by-node updates
for update in graph.stream(Command(resume={"approved": True}), config, stream_mode="updates"):
    node = next(iter(update))
    print("finished:", node)

final = graph.get_state(config).values
print(final["draft"][:400])
print("revisions:", final["revisions"], "| sources:", sum(len(n["urls"]) for n in final["notes"]))

# 3) time travel: list checkpoints for debugging
for snap in list(graph.get_state_history(config))[:3]:
    print(snap.next, snap.config["configurable"]["checkpoint_id"])`,
      explanation:
        'The `thread_id` is the handle for the whole run: you can resume tomorrow, from a different process, if the checkpointer is durable (Sqlite/Postgres). `stream_mode="updates"` gives per-node progress you can forward to a UI over SSE. `get_state_history` lists every checkpoint, which is how you replay or fork from a bad step.',
      output:
        "PLAN: ['Definition and landscape', 'Benchmarks vs large models', 'On-device deployment', 'Open problems']\nfinished: researcher\nfinished: researcher\nfinished: researcher\nfinished: researcher\nfinished: writer\nfinished: critic\nfinished: writer\nfinished: critic\n# State of Small Language Models in 2026 ...\nrevisions: 2 | sources: 16",
    },
    {
      title: '4. API wrapper and a citation guard (app/api.py)',
      language: 'python',
      code:
        `import re
import uuid

from fastapi import FastAPI, HTTPException
from langgraph.types import Command
from pydantic import BaseModel

from app.graph import graph

app = FastAPI(title="Research reports")
URL = re.compile(r"https?://[^\\s)\\]]+")


class StartIn(BaseModel):
    topic: str


@app.post("/reports")
def start(body: StartIn):
    thread_id = str(uuid.uuid4())
    out = graph.invoke({"topic": body.topic, "revisions": 0}, {"configurable": {"thread_id": thread_id}})
    return {"thread_id": thread_id, "plan": out["__interrupt__"][0].value}


@app.post("/reports/{thread_id}/approve")
def approve(thread_id: str, edits: dict | None = None):
    cfg = {"configurable": {"thread_id": thread_id}, "recursion_limit": 25}
    graph.invoke(Command(resume=edits or {"approved": True}), cfg)
    state = graph.get_state(cfg).values
    allowed = {u for n in state["notes"] for u in n["urls"]}
    cited = set(URL.findall(state["draft"]))
    invented = sorted(cited - allowed)
    if invented:   # writer cited something no researcher found
        raise HTTPException(422, {"error": "uncited_sources", "urls": invented})
    return {"report": state["draft"], "revisions": state["revisions"], "sources": sorted(cited)}`,
      explanation:
        'Two endpoints mirror the interrupt: **start** returns the plan for approval, **approve** resumes the thread. The citation guard is a cheap, deterministic hallucination check: every URL in the report must have been returned by a researcher. In production run the graph in a worker and stream progress; a long research run should not hold an HTTP request open.',
    },
  ],
  gotchas: [
    { title: 'Forgetting the reducer on parallel keys', body: 'Parallel nodes writing the same key without a reducer raise `InvalidUpdateError`. Annotate with `operator.add` (or a custom merge).' },
    { title: 'Infinite revise loops', body: 'Critics rarely say "perfect". Always cap revisions in state and set `recursion_limit` in the run config.' },
    { title: 'InMemorySaver in production', body: 'State disappears on restart and is not shared between workers. Use SqliteSaver for a single box or PostgresSaver for real deployments.' },
    { title: 'Passing the whole state to every agent', body: 'Context bloat raises cost and confuses models. Send each researcher only its task; give the writer summaries, not raw pages.' },
    { title: 'Side effects before an interrupt', body: 'When a node resumes after `interrupt()`, the node re-runs from the top. Put side effects after the interrupt or in a separate node.' },
  ],
  productionReality:
    '**What goes wrong:** one search call hangs and stalls the super-step, the critic keeps rejecting so every report hits the cap, token cost per report varies 5×, and the writer cites URLs that no researcher found.\n\n**Diagnose with:** LangSmith/OTel traces per node (latency, tokens), per-thread cost in state, timeouts and retries on tool calls (LangGraph node `retry_policy`), the citation guard, and a rubric-judge eval over 20 fixed topics run on every prompt change.',
  tradeoffs: [
    { option: 'Fixed graph (this design)', pros: 'Predictable, testable, easy to trace and bound', cons: 'Less flexible for open-ended tasks', useWhen: 'The workflow shape is known (plan → research → write → review)' },
    { option: 'Supervisor agent choosing specialists', pros: 'Adapts to the task; can skip or repeat steps', cons: 'Harder to bound cost; routing errors', useWhen: 'Varied requests needing different specialists' },
    { option: 'Single ReAct agent with search tool', pros: 'Least code, fewest tokens for small tasks', cons: 'Long contexts, sequential, weaker structure', useWhen: 'Quick answers rather than multi-section reports' },
  ],
  interview: [
    { level: 'basic', q: 'Explain your graph.', a: 'Planner produces a structured plan; a human-review node interrupts for approval; a conditional edge returns one `Send` per section so researchers run in parallel; their notes merge via an `operator.add` reducer; the writer drafts a cited report; the critic returns approve/revise and a conditional edge loops back to the writer at most twice. A checkpointer saves state per thread after every super-step.' },
    { level: 'basic', q: 'Why LangGraph instead of a plain LangChain chain?', a: 'Chains are DAGs without first-class state, loops, parallel fan-out, or pause/resume. I needed all four: a revise loop, parallel researchers, human approval mid-run, and durable state per thread. LangGraph gives explicit state, reducers, checkpointers and interrupts, and it traces cleanly in LangSmith.' },
    { level: 'intermediate', q: 'What is a reducer and where did you need one?', a: 'A reducer defines how updates to a state key are combined. Default is overwrite. Researchers run in the same super-step and all write `notes`, so I annotated it `Annotated[list[dict], operator.add]` to append. Without it LangGraph raises an invalid concurrent update error.' },
    { level: 'intermediate', q: 'How does human-in-the-loop work under the hood?', a: '`interrupt(payload)` raises inside the node; LangGraph saves a checkpoint and returns the payload to the caller under `__interrupt__`. Later, invoking with `Command(resume=value)` on the same thread re-runs that node, and `interrupt()` now returns `value`. That is why the checkpointer is mandatory and why side effects must come after the interrupt.' },
    { level: 'intermediate', q: 'How do you make sure the report does not hallucinate sources?', a: 'Researchers only summarise retrieved snippets and attach URLs; the writer only sees those notes; then a deterministic guard rejects any URL in the draft not present in `notes`. The critic flags unsupported claims, and the offline eval measures claim support with an LLM judge on sampled sentences.' },
    { level: 'advanced', q: 'How do you evaluate a multi-agent system?', a: 'At three levels. **Node level:** planner plan quality, researcher summary faithfulness to snippets. **Trajectory level:** number of revisions, tool calls, tokens and latency per run. **Outcome level:** a rubric judge (coverage of sections, structure, citation support) on 20 fixed topics, plus the citation guard pass rate. Prompt or model changes must not regress these before merge.' },
    { level: 'advanced', q: 'The run cost doubled after a prompt change. How do you find out why?', a: 'Compare traces before and after: tokens per node and number of super-steps. Typical culprits: the critic became stricter so every run hits the revision cap, the planner now returns 5 sections instead of 3, or the writer gets raw text instead of summaries. Fix the cause and add cost per run to the eval report so it is caught next time.' },
    { level: 'advanced', q: 'How would you deploy this for many concurrent users?', a: 'Run the API and graph workers separately: the API creates a thread and enqueues; workers execute with a PostgresSaver so any worker can resume any thread; progress streams to the client via SSE from the checkpointer or a pub/sub channel. Rate-limit search and LLM calls globally, cache search results, and set per-user budgets. LangGraph Platform is an option if you want this managed.' },
    { level: 'intermediate', q: 'When would you NOT use multiple agents?', a: 'When the task is small, sequential or needs shared context throughout. Each extra agent adds tokens, latency and failure points. I start with one model call plus tools and split only when there is independent parallel work, distinct expertise prompts, or context that is too large for one window.' },
    { level: 'basic', q: 'What does the thread_id give you?', a: 'A durable identity for a run. All checkpoints are stored under it, so I can resume after an interrupt or crash, show progress, inspect history, and fork from an earlier checkpoint (time travel) to debug.' },
  ],
  quiz: [
    { q: 'Which LangGraph primitive launches one researcher per section in parallel?', options: ['add_edge', 'interrupt', 'Command', 'Send'], answer: 3, explain: 'Returning a list of Send objects from a conditional edge fans out with per-item inputs.' },
    { q: 'Three parallel nodes write the key `notes`. What do you need?', options: ['A larger recursion_limit', 'A reducer such as operator.add on that key', 'Three different checkpointers', 'temperature=0'], answer: 1, explain: 'Reducers define how concurrent updates merge.' },
    { q: 'After interrupt() and Command(resume=...), the interrupted node…', options: ['Continues from the exact line after interrupt', 'Is skipped', 'Re-runs from the start, and interrupt() returns the resume value', 'Starts a new thread'], answer: 2, explain: 'Nodes re-execute on resume, so put side effects after the interrupt.' },
    { q: 'Which checkpointer is appropriate for a multi-worker production deployment?', options: ['PostgresSaver', 'InMemorySaver', 'No checkpointer', 'A Python dict'], answer: 0, explain: 'A shared durable store lets any worker resume any thread.' },
    { q: 'The best deterministic guard against invented citations is…', options: ['Asking the critic nicely', 'Checking every cited URL exists in the researchers\' notes', 'Raising temperature', 'Using more sections'], answer: 1, explain: 'A set difference between cited and retrieved URLs is cheap and exact.' },
    { q: 'What guarantees the revise loop terminates?', options: ['The critic always approves', 'Streaming mode', 'The reducer', 'A revision counter in state plus recursion_limit'], answer: 3, explain: 'Explicit caps bound loops regardless of model behaviour.' },
  ],
  cheatsheet: [
    { k: 'Builder', v: 'StateGraph(State) → add_node → add_edge / add_conditional_edges → compile(checkpointer=...)' },
    { k: 'Parallel map', v: 'Conditional edge returns [Send("node", payload), ...].' },
    { k: 'Reducer', v: 'notes: Annotated[list, operator.add] → parallel appends merge.' },
    { k: 'Loop', v: 'Conditional edge back to writer; cap with revisions counter + recursion_limit.' },
    { k: 'HITL', v: 'value = interrupt(payload); resume with graph.invoke(Command(resume=value), config).' },
    { k: 'Persistence', v: 'thread_id in config; InMemorySaver (dev) → SqliteSaver → PostgresSaver (prod).' },
    { k: 'Streaming', v: 'graph.stream(input, config, stream_mode="updates" | "messages" | "values").' },
    { k: 'Debug', v: 'graph.get_state(config), get_state_history(config) for time travel; LangSmith via env vars.' },
    { k: 'Context isolation', v: 'Send each worker only its task; writer gets summaries, not raw pages.' },
    { k: 'Eval', v: 'Rubric judge + citation guard + tokens/latency per run on fixed topics.' },
  ],
  commonWrongAnswers: [
    { wrong: '"More agents make the system smarter."', right: 'More agents add cost and failure points; split only for parallelism, distinct roles or context limits, and show the latency/cost numbers.' },
    { wrong: '"State is just passed along like function arguments."', right: 'State is a shared, checkpointed object with per-key reducers; nodes return partial updates that LangGraph merges each super-step.' },
  ],
  topicNotes: {
    'Show LangGraph orchestration and state management (L5).':
      'Build a planner → human review → parallel researchers → writer ⇄ critic graph that exercises every L5 primitive: typed `TypedDict` state, an `operator.add` reducer for parallel writes, `Send` for fan-out, conditional edges for routing and loops, `interrupt()` + `Command(resume=...)` for HITL, and a checkpointer keyed by `thread_id` for resume and time travel. Bound it with a revision cap and `recursion_limit`, trace it in LangSmith, and add a citation guard plus a rubric eval so you can defend quality and cost.\n\n```python\nbuilder.add_conditional_edges("human_review", lambda s: [Send("researcher", t) for t in tasks(s)], ["researcher"])\n```',
  },
  videos: [
    { id: 'Ou_v9lk0rxg', topic: 'Show LangGraph orchestration and state management (L5).', note: 'CampusX project: an agent that plans, researches and writes, the closest match to this build.' },
    { id: 'O6ryuSpqdOw', topic: 'Show LangGraph orchestration and state management (L5).', note: 'Parallel workflows and reducers.' },
    { id: '7CbSqrovcsE', topic: 'Show LangGraph orchestration and state management (L5).', note: 'Iterative workflows: the writer ⇄ critic loop.' },
    { id: 'xxqZzVZ4gE0', topic: 'Show LangGraph orchestration and state management (L5).', note: 'Human-in-the-loop with interrupts.' },
    { id: '_IPP7_Bi8uA', topic: 'Show LangGraph orchestration and state management (L5).', note: 'Persistence, checkpointers and time travel.' },
    { id: 'ikzN6byFNWw', note: 'Tracing LangGraph runs with LangSmith.' },
    { id: 'UXNtNAiEEf0', note: 'Euron project: implementing AI agents using LangGraph.' },
  ],
  practice: {
    title: 'Ship the research report system',
    steps: [
      'Write `state.py` with the TypedDict, reducer and Pydantic `Plan`/`Critique`; unit-test the routing functions with fake states.',
      'Implement planner and researcher; run with a fixed topic and print notes with URLs.',
      'Add writer, critic and the capped loop; verify in traces that the loop stops at 2 revisions.',
      'Add `interrupt()` for plan approval and resume from a second Python process using SqliteSaver.',
      'Wrap in FastAPI (start / approve) with the citation guard; stream node updates over SSE.',
      'Create `eval/topics.jsonl` (20 topics) and a rubric judge; record quality, tokens, cost and latency per run in the README.',
      'Draw the graph (`graph.get_graph().draw_mermaid()`) and include it in the README.',
    ],
    stretch: [
      'Swap the fixed researcher for a supervisor that can request a second search round for weak sections.',
      'Add long-term memory: store approved reports in a vector store and let the planner reuse them.',
      'Deploy workers with PostgresSaver behind a queue and show resume after killing a worker mid-run.',
    ],
  },
};
