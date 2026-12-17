export default {
  summary:
    'LangGraph models an agent as an explicit graph: typed state, nodes that update it, and (conditional) edges that decide what runs next. Add a checkpointer and you get loops with limits, persistence, resumable runs, human-in-the-loop interrupts and full state history for debugging.',
  difficulty: 'intermediate',
  estMinutes: 120,
  whyInterviewersAsk: [
    'LangGraph is one of the most common agent runtimes in job descriptions, and interviewers check you understand state, reducers and checkpointing rather than just copying a prebuilt agent.',
    'Human-in-the-loop approval and resumable runs are hard requirements for agents that take real actions.',
    'Debugging "why did the agent do that?" requires knowing how to inspect state and checkpoint history.',
    'They want to hear when a graph is worth it versus a 30-line while loop.',
  ],
  keyTerms: [
    { term: 'StateGraph', definition: 'The LangGraph builder. You declare a state schema, add nodes and edges, then `compile()` it into a runnable graph.' },
    { term: 'State', definition: 'A typed dict (TypedDict, Pydantic model or dataclass) that every node reads and partially updates. It is the single source of truth for a run.' },
    { term: 'Node', definition: 'A plain Python function `state -> partial update`. It may call an LLM, run tools, or do ordinary logic.' },
    { term: 'Edge / conditional edge', definition: 'An edge says "after A, run B". A conditional edge runs a routing function on the state to choose the next node at runtime.' },
    { term: 'Reducer', definition: 'A rule for merging updates into a state key, for example `add_messages` (append/merge chat messages) or `operator.add` (concatenate lists). Without one, updates overwrite.' },
    { term: 'Checkpointer', definition: 'A persistence backend (in-memory, SQLite, Postgres) that saves a snapshot of state after every step, keyed by `thread_id`.' },
    { term: 'Thread', definition: 'One conversation or run, identified by `config={"configurable": {"thread_id": ...}}`. All its checkpoints share this id.' },
    { term: 'interrupt()', definition: 'Pauses the graph inside a node, saves state and returns a payload to the caller. The run continues when you invoke with `Command(resume=value)`.' },
    { term: 'Super-step', definition: 'One "tick" of the graph: all nodes scheduled for this step run (possibly in parallel), their updates are applied, and a checkpoint is written.' },
  ],
  concept: {
    analogy:
      'A plain agent loop is like giving a new employee a goal and saying "figure it out". LangGraph is like giving them a **flowchart** with a **shared clipboard**. Each box on the flowchart (node) does one job and writes results on the clipboard (state). Diamonds (conditional edges) look at the clipboard and decide which box comes next. A photocopier (checkpointer) copies the clipboard after every box, so if the office loses power you resume from the last copy, and if a box says "manager must sign", work pauses until they do.',
    plain:
      'You describe your agent as nodes and edges instead of one big loop. State is a typed dictionary. Each node returns only the keys it wants to change. Edges can be fixed ("always go to `summarise`") or decided at runtime ("if the model asked for a tool, go to `tools`, otherwise finish"). Because the framework, not your code, moves from step to step, it can save progress after every step, pause for a human, resume later, and show you exactly how a run got where it is.',
    precise:
      'LangGraph is a **low-level orchestration runtime for long-running, stateful agents**, inspired by Pregel/message-passing. A compiled graph executes in **super-steps**: the scheduled nodes run, their partial updates are merged into state via per-key **reducers**, then outgoing edges determine the next set of nodes. With a **checkpointer**, a `StateSnapshot` (values, next nodes, config, metadata) is persisted per step per `thread_id`, enabling durable execution, `interrupt()`-based human-in-the-loop, time travel (`get_state_history`, replay from a checkpoint) and `update_state` for manual corrections. Termination happens at `END`, at an interrupt, on an exception, or when `recursion_limit` (max super-steps, default 25) is exceeded.',
    internals: [
      {
        heading: '1. State and reducers',
        body:
          '```python\nfrom typing import Annotated, TypedDict\nimport operator\nfrom langgraph.graph.message import add_messages\n\nclass State(TypedDict):\n    messages: Annotated[list, add_messages]   # append / merge by message id\n    sources: Annotated[list[str], operator.add]  # concatenate\n    attempts: int                              # last write wins\n```\n\nA node returning `{"attempts": 2}` overwrites; one returning `{"sources": ["a"]}` appends. Reducers are what make **parallel** branches safe: two nodes writing to an un-reduced key in the same super-step raises `InvalidUpdateError`.',
      },
      {
        heading: '2. Execution model in one picture',
        body:
          '```text\nSTART ─▶ agent ──(tools_condition)──▶ tools ─┐\n             ▲                               │\n             └───────────────────────────────┘\n         agent ──(no tool calls)──▶ END\n```\n\nEach arrow traversal is a super-step. After each one, the checkpointer writes a snapshot. `recursion_limit` caps the number of super-steps so a confused model cannot loop forever (`GraphRecursionError`).',
      },
      {
        heading: '3. Persistence, threads and resuming',
        body:
          '- `InMemorySaver` for tests, `SqliteSaver` for local apps, `PostgresSaver` for production.\n- Every `invoke/stream` with the same `thread_id` continues the same thread.\n- If a node throws, the last good checkpoint is kept; calling `graph.invoke(None, config)` **resumes** from there, re-running only the failed step.\n- `graph.get_state(config)` shows current values and `.next`; `graph.get_state_history(config)` walks every checkpoint for time travel and debugging.',
      },
      {
        heading: '4. Human-in-the-loop',
        body:
          'Inside a node, `decision = interrupt(payload)` saves state and stops. The caller sees the payload (e.g. under `result["__interrupt__"]`), shows it to a human, then calls `graph.invoke(Command(resume=decision), config)`. **Important:** on resume the node re-runs from its first line, so put side effects *after* the interrupt or in a separate node.',
      },
    ],
  },
  animations: [
    {
      title: 'A LangGraph tool loop, step by step',
      nodes: [
        { id: 'user', label: 'Caller', sub: 'invoke(state, config)', icon: 'user' },
        { id: 'agent', label: 'agent node', sub: 'LLM + bound tools', icon: 'llm' },
        { id: 'router', label: 'tools_condition', sub: 'conditional edge', icon: 'code' },
        { id: 'tools', label: 'tools node', sub: 'ToolNode', icon: 'tool' },
        { id: 'ckpt', label: 'Checkpointer', sub: 'thread_id = t1', icon: 'db' },
      ],
      steps: [
        { from: 'user', to: 'agent', label: 'START → agent', detail: 'The input `{"messages": [user msg]}` is merged into state using the add_messages reducer, and the agent node is scheduled.' },
        { from: 'agent', to: 'agent', label: 'LLM returns tool_calls', detail: 'The model decides it needs `get_weather(city="Pune")` and returns an AIMessage with tool_calls. The node returns `{"messages": [ai_msg]}`.' },
        { from: 'agent', to: 'ckpt', label: 'Checkpoint step 1', detail: 'After the super-step, the full state and the next node are saved under thread t1.' },
        { from: 'agent', to: 'router', label: 'Route on state', detail: 'tools_condition looks at the last message: tool calls present → go to "tools"; none → END.' },
        { from: 'router', to: 'tools', label: 'Run tools', detail: 'ToolNode executes each requested tool and appends ToolMessages with the results (or error text).' },
        { from: 'tools', to: 'agent', label: 'Loop back', detail: 'A normal edge sends control back to the agent so it can read the tool output. This loop is bounded by recursion_limit.' },
        { from: 'agent', to: 'router', label: 'Final answer, no tool calls', detail: 'The model now answers in plain text, so the router chooses END.' },
        { from: 'router', to: 'user', label: 'Return final state', detail: 'invoke returns the final state. Every intermediate snapshot remains inspectable via get_state_history.' },
      ],
    },
    {
      title: 'Interrupt for approval, then resume',
      nodes: [
        { id: 'app', label: 'Your API', icon: 'server' },
        { id: 'graph', label: 'Graph', sub: 'draft → approve → send', icon: 'agent' },
        { id: 'db', label: 'Checkpointer', sub: 'Postgres', icon: 'db' },
        { id: 'human', label: 'Reviewer', sub: 'UI / Slack', icon: 'user' },
      ],
      steps: [
        { from: 'app', to: 'graph', label: 'invoke(thread_id=42)', detail: 'The draft node writes an email draft into state.' },
        { from: 'graph', to: 'graph', label: 'interrupt({"draft": ...})', detail: 'The approve node calls interrupt() before any side effect. Execution stops here.' },
        { from: 'graph', to: 'db', label: 'Save paused state', detail: 'State and the pending interrupt are persisted. The process can exit or crash; nothing is lost.' },
        { from: 'app', to: 'human', label: 'Show draft for approval', detail: 'Your API reads the interrupt payload and sends it to the reviewer. Hours may pass.' },
        { from: 'human', to: 'app', label: '"approve" (or edits)', detail: 'The reviewer approves, rejects, or edits the draft.' },
        { from: 'app', to: 'graph', label: 'invoke(Command(resume=...))', detail: 'Same thread_id. The approve node re-runs from its start; this time interrupt() returns the human decision.' },
        { from: 'graph', to: 'app', label: 'send node runs → END', detail: 'Only after approval does the node with the real side effect (sending the email) run.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'State, nodes, conditional edges and a retry loop (no API key needed)',
      language: 'python',
      code: `# uv add langgraph
from typing import Literal, TypedDict

from langgraph.graph import StateGraph, START, END


class State(TypedDict):
    query: str
    attempts: int
    result: str | None
    error: str | None
    answer: str


def fetch(state: State) -> dict:
    """Pretend tool call that times out twice, then succeeds."""
    n = state["attempts"] + 1
    if n < 3:
        return {"attempts": n, "error": "timeout", "result": None}
    return {"attempts": n, "error": None, "result": f"3 docs about {state['query']}"}


def summarise(state: State) -> dict:
    return {"answer": f"Summary of {state['result']}"}


def give_up(state: State) -> dict:
    return {"answer": f"Could not fetch data after {state['attempts']} attempts ({state['error']})."}


def route(state: State) -> Literal["fetch", "summarise", "give_up"]:
    if state["result"]:
        return "summarise"
    if state["attempts"] >= 4:  # retry budget
        return "give_up"
    return "fetch"  # loop back


builder = StateGraph(State)
builder.add_node("fetch", fetch)
builder.add_node("summarise", summarise)
builder.add_node("give_up", give_up)
builder.add_edge(START, "fetch")
builder.add_conditional_edges("fetch", route)
builder.add_edge("summarise", END)
builder.add_edge("give_up", END)
graph = builder.compile()

init = {"query": "LangGraph", "attempts": 0, "result": None, "error": None, "answer": ""}
for update in graph.stream(init, stream_mode="updates"):
    print(update)

print(graph.get_graph().draw_mermaid()[:120], "...")`,
      explanation:
        'Nodes are plain functions returning **partial updates**. The routing function inspects state and returns the next node name, which gives you a **retry loop with an explicit budget** instead of hoping the model stops. `stream_mode="updates"` prints which node ran and what it changed, the fastest way to see the execution path. `draw_mermaid()` renders the graph for docs and debugging.',
      output: `{'fetch': {'attempts': 1, 'error': 'timeout', 'result': None}}
{'fetch': {'attempts': 2, 'error': 'timeout', 'result': None}}
{'fetch': {'attempts': 3, 'error': None, 'result': '3 docs about LangGraph'}}
{'summarise': {'answer': 'Summary of 3 docs about LangGraph'}}
---
config:
  flowchart:
    curve: linear
---
graph TD;
	__start__([<p>__start__</p>]):::first ...`,
    },
    {
      title: 'A tool-calling agent graph with ToolNode and a step limit',
      language: 'python',
      code: `# uv add langgraph langchain langchain-openai
# export OPENAI_API_KEY=sk-...
from langchain.chat_models import init_chat_model
from langchain_core.tools import tool
from langgraph.errors import GraphRecursionError
from langgraph.graph import StateGraph, MessagesState, START
from langgraph.prebuilt import ToolNode, tools_condition


@tool
def get_weather(city: str) -> str:
    """Get the current weather for a city."""
    return {"pune": "31C, clear", "london": "9C, rain"}.get(city.lower(), "unknown city")


@tool
def convert_c_to_f(celsius: float) -> float:
    """Convert Celsius to Fahrenheit."""
    return round(celsius * 9 / 5 + 32, 1)


tools = [get_weather, convert_c_to_f]
llm = init_chat_model("openai:gpt-4o-mini", temperature=0).bind_tools(tools)


def agent(state: MessagesState):
    return {"messages": [llm.invoke(state["messages"])]}


builder = StateGraph(MessagesState)
builder.add_node("agent", agent)
builder.add_node("tools", ToolNode(tools))
builder.add_edge(START, "agent")
builder.add_conditional_edges("agent", tools_condition)  # -> "tools" or END
builder.add_edge("tools", "agent")
graph = builder.compile()

try:
    out = graph.invoke(
        {"messages": [("user", "What's the weather in Pune, in Fahrenheit?")]},
        {"recursion_limit": 10},  # hard cap on super-steps
    )
    for m in out["messages"]:
        print(type(m).__name__, getattr(m, "tool_calls", None) or m.content)
except GraphRecursionError:
    print("Stopped: step budget exceeded")`,
      explanation:
        'This is the classic ReAct loop expressed as a graph. `MessagesState` gives you a `messages` key with the `add_messages` reducer. `tools_condition` routes to `"tools"` when the last AI message has tool calls, otherwise to `END`. `ToolNode` executes the calls and turns exceptions into ToolMessages the model can react to. `recursion_limit` is your loop guard.',
      output: `HumanMessage What's the weather in Pune, in Fahrenheit?
AIMessage [{'name': 'get_weather', 'args': {'city': 'Pune'}, 'id': 'call_1', 'type': 'tool_call'}]
ToolMessage 31C, clear
AIMessage [{'name': 'convert_c_to_f', 'args': {'celsius': 31}, 'id': 'call_2', 'type': 'tool_call'}]
ToolMessage 87.8
AIMessage It is currently clear in Pune at about 87.8°F (31°C).`,
    },
    {
      title: 'Checkpointing: survive a crash and resume, then inspect history',
      language: 'python',
      code: `# uv add langgraph langgraph-checkpoint-sqlite
from typing import TypedDict

from langgraph.checkpoint.sqlite import SqliteSaver
from langgraph.graph import StateGraph, START, END

CRASH = {"armed": True}
calls = {"extract": 0, "enrich": 0, "report": 0}


class State(TypedDict):
    doc: str
    entities: list[str]
    enriched: list[str]
    report: str


def extract(s):
    calls["extract"] += 1
    return {"entities": ["Acme", "Globex"]}


def enrich(s):
    calls["enrich"] += 1
    if CRASH["armed"]:
        CRASH["armed"] = False
        raise ConnectionError("enrichment API down")
    return {"enriched": [f"{e} (Series B)" for e in s["entities"]]}


def report(s):
    calls["report"] += 1
    return {"report": "; ".join(s["enriched"])}


b = StateGraph(State)
for name, fn in [("extract", extract), ("enrich", enrich), ("report", report)]:
    b.add_node(name, fn)
b.add_edge(START, "extract")
b.add_edge("extract", "enrich")
b.add_edge("enrich", "report")
b.add_edge("report", END)

with SqliteSaver.from_conn_string("runs.db") as saver:
    graph = b.compile(checkpointer=saver)
    cfg = {"configurable": {"thread_id": "job-001"}}

    try:
        graph.invoke({"doc": "...", "entities": [], "enriched": [], "report": ""}, cfg)
    except ConnectionError as e:
        snap = graph.get_state(cfg)
        print("crashed:", e, "| next:", snap.next, "| entities:", snap.values["entities"])

    out = graph.invoke(None, cfg)  # resume from the last checkpoint
    print("resumed ->", out["report"])
    print("node calls:", calls)

    for h in graph.get_state_history(cfg):
        print("step", h.metadata.get("step"), "next", h.next)`,
      explanation:
        'Compiling with a checkpointer saves state after every super-step under the `thread_id`. When `enrich` throws, the checkpoint after `extract` survives; `get_state(cfg).next` shows the run is waiting on `enrich`. Calling `invoke(None, cfg)` **resumes** instead of restarting, so `extract` is not re-run (`calls` proves it). `get_state_history` lists every snapshot newest-first, which is how you debug and time-travel. Delete `runs.db` to rerun from scratch.',
      output: `crashed: enrichment API down | next: ('enrich',) | entities: ['Acme', 'Globex']
resumed -> Acme (Series B); Globex (Series B)
node calls: {'extract': 1, 'enrich': 2, 'report': 1}
step 3 next ()
step 2 next ('report',)
step 1 next ('enrich',)
step 0 next ('extract',)
step -1 next ('__start__',)`,
    },
    {
      title: 'Human-in-the-loop approval with interrupt() and Command(resume=...)',
      language: 'python',
      code: `# uv add langgraph
from typing import TypedDict

from langgraph.checkpoint.memory import InMemorySaver
from langgraph.graph import StateGraph, START, END
from langgraph.types import Command, interrupt


class State(TypedDict):
    to: str
    draft: str
    status: str


def draft(s):
    return {"draft": f"Hi {s['to']}, your refund of 49 USD is approved."}


def approve(s):
    # Nothing with side effects before this line: the node re-runs on resume.
    decision = interrupt({"action": "send_email", "to": s["to"], "draft": s["draft"]})
    if decision["approved"]:
        return {"draft": decision.get("edited_draft") or s["draft"], "status": "approved"}
    return {"status": "rejected"}


def send(s):
    if s["status"] != "approved":
        return {}
    print(f"[SIDE EFFECT] email sent to {s['to']}: {s['draft']}")
    return {"status": "sent"}


b = StateGraph(State)
b.add_node("draft", draft)
b.add_node("approve", approve)
b.add_node("send", send)
b.add_edge(START, "draft")
b.add_edge("draft", "approve")
b.add_edge("approve", "send")
b.add_edge("send", END)
graph = b.compile(checkpointer=InMemorySaver())

cfg = {"configurable": {"thread_id": "refund-77"}}
first = graph.invoke({"to": "asha@example.com", "draft": "", "status": "pending"}, cfg)
print("paused, waiting on:", graph.get_state(cfg).next)
print("payload:", first["__interrupt__"][0].value)

final = graph.invoke(
    Command(resume={"approved": True, "edited_draft": "Hi Asha, your 49 USD refund is on its way."}),
    cfg,
)
print("final status:", final["status"])`,
      explanation:
        '`interrupt()` requires a checkpointer: it saves state, stops the run and surfaces the payload under `__interrupt__`. Your API can show that payload in a UI and return hours later. `Command(resume=value)` on the same thread makes `interrupt()` return `value`, and execution continues. The side effect lives in a **separate node after approval**, so it can never run twice because of a resume.',
      output: `paused, waiting on: ('approve',)
payload: {'action': 'send_email', 'to': 'asha@example.com', 'draft': 'Hi asha@example.com, your refund of 49 USD is approved.'}
[SIDE EFFECT] email sent to asha@example.com: Hi Asha, your 49 USD refund is on its way.
final status: sent`,
    },
  ],
  gotchas: [
    { title: 'Forgetting a reducer', body: 'Without `Annotated[list, operator.add]` (or `add_messages`), a node\'s update **overwrites** the key. Parallel nodes writing the same un-reduced key raise `InvalidUpdateError`.' },
    { title: 'Side effects before interrupt()', body: 'On resume the interrupted node runs again from the top. Charging a card or sending an email before `interrupt()` will happen twice. Put side effects after the interrupt or in a later node, and make them idempotent.' },
    { title: 'No thread_id, no memory', body: 'With a checkpointer you must pass `{"configurable": {"thread_id": ...}}`. Reusing one thread id for different users mixes their state; generating a new one each request loses memory.' },
    { title: 'Relying on recursion_limit as your only stop', body: 'The default limit (25 super-steps) throws an error rather than returning a graceful answer. Track steps/attempts in state and route to a "give up / summarise partial" node before the hard limit.' },
    { title: 'InMemorySaver in production', body: 'In-memory checkpoints vanish on restart and are not shared across replicas. Use `PostgresSaver` (or another durable store) for anything users depend on.' },
    { title: 'Huge state', body: 'Checkpoints store the whole state every step. Keep big blobs (PDFs, datasets) in object storage and put references in state, and trim or summarise message history.' },
  ],
  productionReality:
    '**What breaks and how to diagnose it**\n\n- **"Why did it take that branch?"**: `graph.get_state_history(config)` shows each snapshot\'s values and `next`. Find the step where state became wrong; the node before it is the culprit. LangSmith traces show the same per node.\n- **Stuck threads**: runs paused at an interrupt nobody answered. Query checkpoints for threads whose `next` is non-empty and older than N hours; notify or expire them.\n- **Schema changes break old threads**: adding a required state key means old checkpoints lack it. Give new keys defaults and handle missing keys in nodes.\n- **Fixing a bad run**: `graph.update_state(config, {"plan": corrected})` writes a new checkpoint, then `invoke(None, config)` continues from it.\n- **Streaming UX**: use `stream_mode="updates"` for progress events per node and `"messages"` for token streaming to the UI.\n- **Deployment**: the graph is just Python; wrap it in FastAPI with a Postgres checkpointer, or use LangGraph Platform / the LangGraph server for task queues, persistence and streaming endpoints.',
  tradeoffs: [
    { option: 'Hand-written while loop', pros: 'Tiny, no dependency, every line visible', cons: 'You build persistence, resume, HITL and tracing yourself', useWhen: 'Short-lived agents with a few tools and no approvals' },
    { option: 'create_react_agent / prebuilt agent', pros: 'One line on top of LangGraph, still checkpointable', cons: 'Less control over routing and stopping logic', useWhen: 'Standard tool-calling agent that needs persistence' },
    { option: 'Custom StateGraph', pros: 'Explicit control flow, loops with budgets, interrupts, parallel branches, subgraphs', cons: 'More code and concepts (reducers, threads, super-steps)', useWhen: 'Long-running, approval-gated or multi-stage agents' },
    { option: 'Deterministic workflow (no LLM routing)', pros: 'Predictable, cheapest, easiest to test', cons: 'Cannot adapt to unexpected inputs', useWhen: 'The steps are known in advance' },
  ],
  interview: [
    { level: 'basic', q: 'What is LangGraph and how is it different from LangChain?', a: 'LangChain provides building blocks: model wrappers, tools, retrievers, prompt utilities. **LangGraph** is a low-level **orchestration runtime** for stateful, long-running agents: you define typed state, nodes and edges, and it handles execution, persistence, interrupts and streaming. You can use LangGraph without LangChain models, and LangChain\'s newer agent helpers are built on LangGraph.' },
    { level: 'basic', q: 'Explain state, nodes and edges.', a: '**State** is a typed dict shared by the whole run. **Nodes** are functions that read state and return partial updates. **Edges** connect nodes; **conditional edges** call a routing function on the state to choose the next node. Reducers define how updates merge into each key, e.g. append for messages.' },
    { level: 'basic', q: 'What does a checkpointer give you?', a: 'A saved snapshot of state after every super-step, keyed by thread id. That enables multi-turn memory, resuming after crashes, human-in-the-loop interrupts, time travel through history and debugging. In-memory for tests, SQLite locally, Postgres in production.' },
    { level: 'intermediate', q: 'How do you implement human approval before a risky tool call?', a: 'Put an approval node before the action node. It calls `interrupt(payload)` with the proposed action; the graph pauses and the state is persisted. The API shows the payload to a human; later we call `invoke(Command(resume=decision), config)` on the same thread. The action node runs only if approved. Because the interrupted node re-runs on resume, no side effects go before `interrupt()`, and the action itself is idempotent.' },
    { level: 'intermediate', q: 'What are reducers and why do they matter for parallel branches?', a: 'A reducer is a merge function attached to a state key via `Annotated`. `add_messages` appends/merges messages by id; `operator.add` concatenates lists. Without a reducer the last write wins, and two parallel nodes writing the same key in one super-step cause an `InvalidUpdateError`. Fan-out/fan-in patterns depend on them.' },
    { level: 'intermediate', q: 'How do you stop an agent graph from looping forever?', a: 'Three layers: track counters (attempts, tool calls, cost) in state and route to a graceful "give up / partial answer" node when a budget is hit; set `recursion_limit` as a hard backstop and catch `GraphRecursionError`; and add wall-clock timeouts around the run. Also detect repeated identical tool calls and break out.' },
    { level: 'intermediate', q: 'A long run crashed at step 7 of 10. How do you resume?', a: 'With a durable checkpointer, the last successful checkpoint is stored. I check `graph.get_state(config).next` to confirm where it stopped, fix the cause (or wait for the API to recover), then call `graph.invoke(None, config)`. LangGraph continues from the saved state and re-runs only the failed step. Steps with side effects must be idempotent because they may re-run.' },
    { level: 'advanced', q: 'A user asks why the agent emailed the wrong customer. How do you investigate?', a: 'Find the thread id from logs, then walk `get_state_history(config)` (or the LangSmith trace) step by step. Look at which node first put the wrong customer into state: retrieval returned the wrong record, the model chose wrong arguments, or a state key was overwritten because of a missing reducer. Then fix the root cause, add an eval case, and consider an approval interrupt or a validation node that checks the recipient against the ticket before sending.' },
    { level: 'advanced', q: 'When does a graph beat a simple agent loop?', a: 'When you need **explicit control flow** (mandatory validation steps, fixed stages, branch-specific tools), **durability** (runs that last minutes to days and must survive restarts), **human-in-the-loop** pauses, **parallel branches** with deterministic merging, or **auditability** of each step. For a short chat agent with a few tools, a plain loop or prebuilt agent is simpler and fine.' },
    { level: 'advanced', q: 'How would you deploy a LangGraph agent for many concurrent users?', a: 'Run the compiled graph behind a FastAPI (or LangGraph server) service with stateless workers and a **Postgres checkpointer**, so any replica can resume any thread. Use one `thread_id` per conversation/job, stream `updates` to the client over SSE, run long jobs from a queue with a background worker, enforce per-run budgets, and trace every node with LangSmith or OpenTelemetry. Version the state schema and keep large artefacts out of state.' },
  ],
  quiz: [
    { q: 'A node returns `{"sources": ["b"]}` and the key has no reducer. Existing value is ["a"]. New value?', options: ['["a", "b"]', '["b"]', 'Error', '["a"]'], answer: 1, explain: 'Without a reducer, updates overwrite. With operator.add it would be ["a", "b"].' },
    { q: 'What is required for interrupt() to work?', options: ['A vector store', 'A checkpointer and a thread_id', 'Streaming mode', 'An OpenAI model'], answer: 1, explain: 'The paused state must be persisted and later resumed on the same thread.' },
    { q: 'How do you resume a crashed run from its last checkpoint?', options: ['graph.invoke(original_input, cfg)', 'graph.restart(cfg)', 'graph.invoke(None, cfg)', 'graph.get_state(cfg).resume()'], answer: 2, explain: 'Invoking with None on the same thread continues from the saved state.' },
    { q: 'What does tools_condition do?', options: ['Executes tools', 'Routes to "tools" if the last AI message has tool calls, else END', 'Validates tool schemas', 'Limits the number of tools'], answer: 1, explain: 'It is a prebuilt routing function for conditional edges.' },
    { q: 'After resuming from an interrupt, which code re-executes?', options: ['Nothing; execution continues after interrupt()', 'The whole graph', 'The interrupted node from its first line', 'Only the next node'], answer: 2, explain: 'The node restarts; interrupt() then returns the resume value. Keep side effects after it.' },
    { q: 'What does recursion_limit cap?', options: ['Python recursion depth', 'Number of super-steps in a run', 'Number of tools', 'Tokens per call'], answer: 1, explain: 'It is the maximum number of graph steps; exceeding it raises GraphRecursionError.' },
  ],
  cheatsheet: [
    { k: 'Build', v: 'StateGraph(State) → add_node → add_edge / add_conditional_edges → compile()' },
    { k: 'Entry/exit', v: 'from langgraph.graph import START, END' },
    { k: 'Reducers', v: 'Annotated[list, add_messages] · Annotated[list, operator.add]' },
    { k: 'Tool loop', v: 'ToolNode(tools) + tools_condition + edge tools → agent' },
    { k: 'Persistence', v: 'compile(checkpointer=InMemorySaver() | SqliteSaver | PostgresSaver)' },
    { k: 'Thread', v: 'config = {"configurable": {"thread_id": "..."}}' },
    { k: 'Resume after crash', v: 'graph.invoke(None, config)' },
    { k: 'HITL', v: 'interrupt(payload) → invoke(Command(resume=value), config)' },
    { k: 'Debug', v: 'get_state(cfg).next · get_state_history(cfg) · stream_mode="updates"' },
    { k: 'Fix state', v: 'graph.update_state(cfg, {...}) then invoke(None, cfg)' },
    { k: 'Loop guard', v: '{"recursion_limit": N} + counters in state + GraphRecursionError' },
  ],
  commonWrongAnswers: [
    { wrong: '"LangGraph is LangChain\'s chain syntax for agents."', right: 'It is a separate, low-level runtime with state, super-steps, checkpointing and interrupts; it does not require LangChain components.' },
    { wrong: '"After interrupt, execution continues on the next line."', right: 'The node is re-executed from the start; interrupt() returns the resume value the second time.' },
    { wrong: '"Checkpointing is just chat memory."', right: 'It also enables crash recovery, HITL, time travel and state editing for any graph, not only chatbots.' },
  ],
  topicNotes: {
    'What LangGraph is for':
      'LangGraph is a **low-level orchestration runtime for long-running, stateful agents**. It does not hide prompts or decide your architecture; it executes your graph, persists state between steps, and supports pausing, resuming and streaming. Use it when you need control and durability, not just one LLM call.',
    'State, nodes & edges':
      'State is a typed schema (TypedDict/Pydantic) shared by the run; nodes are functions returning partial updates; edges define the next node. Reducers on keys decide whether updates overwrite or merge.\n\n```python\nclass State(TypedDict):\n    messages: Annotated[list, add_messages]\n    step: int\n```',
    'Building nodes':
      'Keep each node focused: one for the model call, one for tools (`ToolNode`), one for validation or formatting, one for decisions. Nodes return only the keys they change. Plain functions are easy to unit-test without running the graph.',
    'Conditional edges':
      '`add_conditional_edges(source, route_fn)` calls `route_fn(state)` after the source node and goes to the returned node name (or `END`). Annotate the return type with `Literal[...]` so the graph knows possible targets. Routing logic is code, so it is deterministic and testable.',
    'Loops for retries & iteration':
      'Loops are just edges that point back (tools → agent, or fetch → fetch via a router). Keep an `attempts` counter in state and route to a fallback node when the budget is reached; `recursion_limit` is the last-resort cap.',
    'Checkpointing & persistence':
      'Compile with a checkpointer (`InMemorySaver`, `SqliteSaver`, `PostgresSaver`) and pass a `thread_id`. A snapshot is stored after every super-step, so state survives process restarts and can be shared by multiple replicas when the store is durable.',
    'Resuming long runs':
      'If a run stops (exception, deploy, timeout), call `graph.invoke(None, config)` with the same thread id; it continues from the last checkpoint rather than starting over. Make re-runnable steps idempotent, because the failed step executes again.',
    'Human-in-the-loop interrupts':
      'Call `interrupt(payload)` inside a node to pause and surface a question; resume with `Command(resume=value)`. Use it for approving consequential actions, editing a draft or plan, or asking for missing info. Remember: the node restarts on resume.',
    'Inspecting state to debug':
      '`graph.get_state(cfg)` shows current values and `.next`; `graph.get_state_history(cfg)` lists every checkpoint. Use `stream_mode="updates"` to log each node\'s output live, and LangSmith for visual traces. `update_state` lets you correct a bad value and continue.',
    'When a graph beats a loop':
      'Choose a graph when you need mandatory steps, branch-specific logic, durable long runs, approvals, parallel branches or step-level audit. Choose a simple loop when the agent is short-lived with a handful of tools. Many teams start with a loop and migrate when they need persistence or HITL.',
  },
  videos: [
    { id: '31qyMKNB2RA', topic: 'What LangGraph is for', note: 'LangChain vs LangGraph: why a separate orchestration runtime exists.' },
    { id: 'D5KhiCDM9XQ', topic: 'State, nodes & edges', note: 'LangGraph core concepts: state, nodes, edges, reducers and super-steps.' },
    { id: 'bAWujyAl1Kk', topic: 'Building nodes', note: 'Sequential workflows: building and wiring your first nodes.' },
    { id: 'I-dvZqTz-Wc', topic: 'Conditional edges', note: 'Conditional workflows with routing functions.' },
    { id: '7CbSqrovcsE', topic: 'Loops for retries & iteration', note: 'Iterative workflows: loops that generate, evaluate and retry.' },
    { id: '_IPP7_Bi8uA', topic: 'Checkpointing & persistence', note: 'Persistence, threads and time travel in LangGraph.' },
    { id: 'c6a47iX5JkU', topic: 'Resuming long runs', note: 'SQLite checkpointer so conversations and runs survive restarts.' },
    { id: 'xxqZzVZ4gE0', topic: 'Human-in-the-loop interrupts', note: 'Human-in-the-loop with interrupt and Command.' },
    { id: 'ikzN6byFNWw', topic: 'Inspecting state to debug', note: 'LangSmith observability for LangGraph runs.' },
    { id: '_UuUigoM9MA', topic: 'Building nodes', note: 'Tools in LangGraph: ToolNode and tools_condition.' },
    { id: 'UXNtNAiEEf0', note: 'Euron project: implementing AI agents with LangGraph.' },
  ],
  practice: {
    title: 'Durable, approval-gated support agent',
    steps: [
      'Define a `State` with messages (add_messages), `ticket`, `proposed_action`, `attempts` and `status`.',
      'Build nodes: classify → agent (LLM + 3 tools) → tools loop → propose_action → approve (interrupt) → execute → respond.',
      'Compile with `SqliteSaver` and run with a thread id; kill the process mid-run and resume with `invoke(None, cfg)`.',
      'Add an attempts budget and a graceful "escalate" node; verify it triggers with a tool that always fails.',
      'Use `get_state_history` to print the path taken for three different tickets.',
    ],
    stretch: [
      'Wrap it in FastAPI with endpoints `/runs`, `/runs/{id}/approve`, and an SSE stream of `updates`.',
      'Swap to `PostgresSaver` and run two API replicas that resume each other\'s threads.',
    ],
  },
};
