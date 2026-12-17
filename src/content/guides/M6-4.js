export default {
  summary:
    'Stop forcing the whole task history to live inside the window: move plans, progress, decisions, intermediate results and facts into scratchpads, files, databases and memory stores, keep only a compact active view in context, and build agents that write notes and recall them when needed.',
  difficulty: 'intermediate',
  estMinutes: 90,
  whyInterviewersAsk: [
    'Agent design rounds often ask how an agent "remembers" across steps, sessions and context resets.',
    'Distinguishing short-term state (checkpoints), long-term memory (stores) and offloading (files) shows architectural clarity.',
    'Long-running agents fail without persisted plans and progress; interviewers probe how you would resume after a crash.',
    'Memory raises privacy, staleness and poisoning risks that senior engineers are expected to anticipate.',
  ],
  keyTerms: [
    { term: 'Active context', definition: 'What is inside the model\'s window for the current call.' },
    { term: 'Stored (external) context', definition: 'Information kept outside the window (files, DB, vector store) that can be retrieved later.' },
    { term: 'Scratchpad', definition: 'A working area, often a file or a state field, where the agent writes intermediate notes, plans and results during a task.' },
    { term: 'Offloading', definition: 'Moving content out of the window to free space, leaving a pointer or short digest behind.' },
    { term: 'Memory', definition: 'Information persisted so it can be recalled in a later step or session, for example user preferences or learned facts.' },
    { term: 'Checkpointer', definition: 'LangGraph component that saves the graph state of a thread after every step so it can resume, replay or branch.' },
    { term: 'Store', definition: 'LangGraph key-value (optionally vector-searchable) store for long-term memory shared across threads, organised by namespaces.' },
    { term: 'Recitation', definition: 'Re-writing a short plan/todo list into the end of the context each step so the goal stays in the model\'s strongest attention zone.' },
  ],
  concept: {
    analogy:
      'Think of a **detective\'s notebook and evidence room**. The detective cannot hold every witness statement in their head, so they write key facts in a notebook (scratchpad), pin the case plan on a board (task state), and keep the full evidence boxes in a room down the hall (external store). When they need a detail, they go and fetch that box. Their head (the context window) only holds today\'s question, the plan, and the notes that matter right now.',
    plain:
      'Instead of keeping everything in the conversation, the agent writes things down outside it: a plan file, a progress list, a notes file, database rows, or a memory store. Each call then only includes a small "active view" (goal, current step, the few facts needed now) plus tools to read more. Two different reasons for doing this: **remembering** things across steps or sessions, and **freeing space** so the window stays small.',
    precise:
      'Offloading partitions task information into **active context** `A` (sent each call) and **external state** `S` (persisted outside the model), with read/write operations exposed either to the harness (deterministic) or to the model (as tools). Persistence layers: thread state checkpoints (short-term, per conversation), task artifacts (plans, progress, intermediate results, often files or rows), and long-term memory stores (semantic facts, episodic experiences, procedural instructions; retrieved by key or embedding search). The design questions are **what** to write, **when** to write it, **who** decides (harness vs model), and **how** it is retrieved back into `A`.',
    internals: [
      {
        heading: '1. Where information can live',
        body:
          '| Store | Lifetime | Good for | Example |\n|---|---|---|---|\n| State field / scratchpad | One run | Plan, intermediate results | LangGraph state `notes: list[str]` |\n| Files | Run or forever | Progress logs, big outputs, code | `progress.md`, `artifacts/*.json` |\n| Checkpointer | One thread | Resume, replay, human-in-the-loop | `SqliteSaver`, `PostgresSaver` |\n| Relational DB | Forever | Exact structured facts, task rows | `tasks(id, status, result)` |\n| Memory / vector store | Forever | Preferences, learned facts, past episodes | LangGraph `Store`, mem0, pgvector |\n| Git / tests | Forever | Ground truth of work done | commits, CI results |',
      },
      {
        heading: '2. Active view vs stored state',
        body:
          'Rule: the **active view** is a projection of stored state for the current step, not a copy of it.\n\n```text\nstate.json (stored, 40 KB)            active view (rendered, ~250 tokens)\n  goal, constraints                  GOAL: ...\n  18 steps with results       →      PROGRESS: 7/18 done\n  32 decisions                       CURRENT STEP: 8. Port webhook handler\n  facts {120 keys}                   RELEVANT FACTS: WEBHOOK_SECRET env var\n  raw tool outputs                   MORE: read_state(step_id) / read_artifact(path)\n```\n\nThe model can always pull more through tools; it never needs all of it at once.',
      },
      {
        heading: '3. Who writes: harness vs model',
        body:
          '- **Harness-written (deterministic):** step completion, tool results to artifacts, checkpoints after each node, token/cost counters. Reliable, no model judgement needed.\n- **Model-written (agentic):** "this is worth remembering" notes, decisions with reasons, user preferences learned in conversation. Exposed as tools such as `write_note`, or a memory tool (Anthropic\'s memory tool lets Claude create, view and edit files in a `/memories` directory that your code stores).\n- **Background-written:** a separate process extracts memories from finished conversations (LangMem-style), so the hot path stays fast.\n\nCombine them: the harness guarantees the critical state, the model adds judgement.',
      },
      {
        heading: '4. Memory types (borrowed from cognitive science)',
        body:
          '- **Semantic:** facts ("user is vegetarian", "API base URL is X").\n- **Episodic:** past experiences ("last time this migration failed because of Y"); great as few-shot examples.\n- **Procedural:** how to do things; usually lives in instructions or skill files and can be updated over time.\n\nEach memory needs metadata: source, timestamp, confidence and scope (user, project, global). Without it you cannot expire stale memories or resolve conflicts.',
      },
    ],
  },
  animations: [
    {
      title: 'A note-taking agent across a context reset',
      nodes: [
        { id: 'agent', label: 'Agent', sub: 'session 1', icon: 'agent' },
        { id: 'notes', label: 'Notes file', sub: 'progress.md', icon: 'doc' },
        { id: 'store', label: 'Memory store', sub: 'facts & prefs', icon: 'db' },
        { id: 'reset', label: 'Context reset', sub: 'compaction / new session', icon: 'eye' },
        { id: 'agent2', label: 'Agent', sub: 'session 2', icon: 'agent' },
      ],
      steps: [
        { from: 'agent', to: 'agent', label: 'Work on the task', detail: 'The agent reads code, runs tools and makes decisions. Its window fills with observations.' },
        { from: 'agent', to: 'notes', label: 'write_note(progress)', detail: 'After each meaningful step it records what was done, decisions with reasons, and what is next.' },
        { from: 'agent', to: 'store', label: 'save fact', detail: 'Durable facts (the user\'s preferred framework, a tricky config value) go to the long-term store with a timestamp.' },
        { from: 'agent', to: 'reset', label: 'Window is full', detail: 'The run is compacted or the session ends. Everything in the window is gone.' },
        { from: 'reset', to: 'agent2', label: 'Fresh, small context', detail: 'The new run starts with only instructions and the task.' },
        { from: 'agent2', to: 'notes', label: 'read_notes()', detail: 'First action: read progress notes. In ~500 tokens it knows what is done, what failed and what is next.' },
        { from: 'agent2', to: 'store', label: 'search(query)', detail: 'It retrieves only memories relevant to the current step.' },
        { from: 'agent2', to: 'agent2', label: 'Continue, not restart', detail: 'The task resumes exactly where it left off without replaying the whole history.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Persisted task state with a compact active view',
      language: 'python',
      code: `import json
from dataclasses import asdict, dataclass, field
from pathlib import Path


@dataclass
class Step:
    id: int
    title: str
    status: str = "pending"      # pending | in_progress | done | failed
    result: str = ""


@dataclass
class TaskState:
    goal: str
    constraints: list[str]
    steps: list[Step]
    decisions: list[str] = field(default_factory=list)
    facts: dict[str, str] = field(default_factory=dict)

    def save(self, path: Path) -> None:
        path.write_text(json.dumps(asdict(self), indent=2), encoding="utf-8")

    @classmethod
    def load(cls, path: Path) -> "TaskState":
        data = json.loads(path.read_text(encoding="utf-8"))
        data["steps"] = [Step(**s) for s in data["steps"]]
        return cls(**data)

    def complete(self, step_id: int, result: str) -> None:
        step = next(s for s in self.steps if s.id == step_id)
        step.status, step.result = "done", result

    def render_active(self, fact_keys: list[str]) -> str:
        done = sum(s.status == "done" for s in self.steps)
        current = next((s for s in self.steps if s.status != "done"), None)
        lines = [
            f"GOAL: {self.goal}",
            "CONSTRAINTS: " + "; ".join(self.constraints),
            f"PROGRESS: {done}/{len(self.steps)} steps done",
            f"CURRENT STEP: {current.id}. {current.title}" if current else "ALL STEPS DONE",
            "RECENT DECISIONS: " + "; ".join(self.decisions[-2:]),
        ]
        lines += [f"FACT {k} = {self.facts[k]}" for k in fact_keys if k in self.facts]
        lines.append("MORE: read_state(step_id) for earlier results")
        return "\\n".join(lines)


path = Path("state.json")
state = TaskState(
    goal="Port billing API from Flask to FastAPI",
    constraints=["keep /v1 routes", "no new dependencies"],
    steps=[Step(1, "Port /v1/invoices"), Step(2, "Port /v1/customers"), Step(3, "Port webhook handler")],
)
state.complete(1, "ported, 14 tests pass")
state.complete(2, "ported, 9 tests pass")
state.decisions += ["Pydantic v2 for validation", "keep Flask app until cut-over"]
state.facts["WEBHOOK_SECRET"] = "read from env var BILLING_WEBHOOK_SECRET"
state.save(path)

resumed = TaskState.load(path)          # e.g. a new process after a crash
print(resumed.render_active(["WEBHOOK_SECRET"]))`,
      explanation:
        'The full state lives in `state.json` and survives crashes, compaction and new sessions. Each model call gets only `render_active()`: goal, constraints, progress count, the current step, the last two decisions and the facts relevant to this step. Earlier step results are one tool call away. This is the pattern long-running coding agents use with progress files and task lists.',
      output:
        'GOAL: Port billing API from Flask to FastAPI\nCONSTRAINTS: keep /v1 routes; no new dependencies\nPROGRESS: 2/3 steps done\nCURRENT STEP: 3. Port webhook handler\nRECENT DECISIONS: Pydantic v2 for validation; keep Flask app until cut-over\nFACT WEBHOOK_SECRET = read from env var BILLING_WEBHOOK_SECRET\nMORE: read_state(step_id) for earlier results',
    },
    {
      title: 'A note-taking agent with write_note / read_notes tools (Anthropic)',
      language: 'python',
      code: `# uv add anthropic   (needs ANTHROPIC_API_KEY)
from pathlib import Path
import anthropic

client = anthropic.Anthropic()
MODEL = "claude-sonnet-4-5"
NOTES = Path("agent_notes.md")

SYSTEM = """You are a research agent. Your context may be reset at any time.
At the start of a task, call read_notes. After each useful finding or decision, call write_note.
Notes must be short, factual and include exact values (urls, numbers, names)."""

TOOLS = [
    {"name": "write_note",
     "description": "Append a durable note under a topic. Use for findings, decisions and progress.",
     "input_schema": {"type": "object",
                      "properties": {"topic": {"type": "string"}, "note": {"type": "string"}},
                      "required": ["topic", "note"]}},
    {"name": "read_notes",
     "description": "Read saved notes. Optionally filter by topic.",
     "input_schema": {"type": "object", "properties": {"topic": {"type": "string"}}}},
]


def run_tool(name: str, args: dict) -> str:
    if name == "write_note":
        with NOTES.open("a", encoding="utf-8") as f:
            f.write(f"## {args['topic']}\\n- {args['note']}\\n")
        return "saved"
    if name == "read_notes":
        if not NOTES.exists():
            return "(no notes yet)"
        blocks = NOTES.read_text(encoding="utf-8").split("## ")[1:]
        topic = args.get("topic")
        picked = [b for b in blocks if not topic or b.lower().startswith(topic.lower())]
        return ("## " + "## ".join(picked))[-4000:] if picked else "(no matching notes)"
    return f"unknown tool {name}"


def run_agent(task: str, max_steps: int = 12) -> str:
    messages = [{"role": "user", "content": task}]   # fresh context every run
    for _ in range(max_steps):
        resp = client.messages.create(model=MODEL, max_tokens=1024, system=SYSTEM,
                                      tools=TOOLS, messages=messages)
        messages.append({"role": "assistant", "content": resp.content})
        if resp.stop_reason != "tool_use":
            return "".join(b.text for b in resp.content if b.type == "text")
        results = [{"type": "tool_result", "tool_use_id": b.id, "content": run_tool(b.name, b.input)}
                   for b in resp.content if b.type == "tool_use"]
        messages.append({"role": "user", "content": results})
    return "step limit reached"


print(run_agent("Compare pgvector and Qdrant for 10M vectors. Record your findings."))
# ... later, a completely new context:
print(run_agent("Continue the vector DB comparison and write the final recommendation."))`,
      explanation:
        'The second `run_agent` call starts with an empty `messages` list, yet continues the work because the first run wrote notes outside the window. The model decides **what** is worth writing (judgement), while your code owns **where** it is stored. The 4,000-character cap on `read_notes` keeps recall itself from flooding the context. In production, back this with a DB and per-user/per-task namespaces.',
      output:
        '(run 1) ... I compared both and saved notes under "pgvector" and "qdrant".\n(run 2) Read 2 topics of notes. Recommendation: for 10M vectors with an existing Postgres stack, ...',
    },
    {
      title: 'Short-term checkpoints + long-term memory store in LangGraph',
      language: 'python',
      code: `# uv add langgraph langchain langchain-openai   (needs OPENAI_API_KEY)
import uuid

from langchain.chat_models import init_chat_model
from langchain.embeddings import init_embeddings
from langchain_core.runnables import RunnableConfig
from langgraph.checkpoint.memory import InMemorySaver
from langgraph.graph import START, MessagesState, StateGraph
from langgraph.store.base import BaseStore
from langgraph.store.memory import InMemoryStore

llm = init_chat_model("openai:gpt-4.1-mini")
store = InMemoryStore(index={"embed": init_embeddings("openai:text-embedding-3-small"), "dims": 1536})


def chat(state: MessagesState, config: RunnableConfig, *, store: BaseStore):
    user_id = config["configurable"]["user_id"]
    namespace = ("memories", user_id)
    last = state["messages"][-1].content

    if last.lower().startswith("remember"):              # write path (could be a tool or background job)
        store.put(namespace, str(uuid.uuid4()), {"data": last[len("remember"):].strip()})

    hits = store.search(namespace, query=last, limit=3)   # read path: only relevant memories
    memory_block = "\\n".join(f"- {h.value['data']}" for h in hits) or "(none)"
    system = f"You are a helpful assistant.\\n<memory>\\n{memory_block}\\n</memory>"
    reply = llm.invoke([{"role": "system", "content": system}] + state["messages"][-6:])
    return {"messages": [reply]}


builder = StateGraph(MessagesState)
builder.add_node("chat", chat)
builder.add_edge(START, "chat")
graph = builder.compile(checkpointer=InMemorySaver(), store=store)  # use SqliteSaver/PostgresSaver in prod

cfg_a = {"configurable": {"thread_id": "thread-a", "user_id": "u42"}}
graph.invoke({"messages": [{"role": "user", "content": "Remember: I am vegetarian and live in Pune."}]}, cfg_a)

cfg_b = {"configurable": {"thread_id": "thread-b", "user_id": "u42"}}   # new thread, empty history
out = graph.invoke({"messages": [{"role": "user", "content": "Suggest a dinner place near me."}]}, cfg_b)
print(out["messages"][-1].content)`,
      explanation:
        'Two layers, two jobs. The **checkpointer** persists each thread\'s message state (short-term: resume, replay, human-in-the-loop) keyed by `thread_id`. The **store** holds long-term memories keyed by a namespace such as `("memories", user_id)` and shared across threads; with an `index` it supports semantic `search`. Note the node still sends only the last 6 messages plus the top-3 memories: persistence is not the same as putting everything in the window.',
      output: 'Here are a few vegetarian-friendly dinner spots in Pune you might like: ...',
    },
  ],
  gotchas: [
    { title: 'Persisting is not the same as offloading', body: 'Saving the full history in a checkpointer and then replaying all of it into every call frees nothing. Offloading only helps if the active view is smaller than what is stored.' },
    { title: 'Write-only memory', body: 'Agents happily write notes they never read. Make reading part of the protocol (system prompt says "read notes first", or the harness injects them) and measure recall usage.' },
    { title: 'Stale and conflicting memories', body: '"User lives in Delhi" (2024) and "User lives in Pune" (2026) both match a query. Store timestamps, update or supersede instead of only appending, and let users view and delete memories.' },
    { title: 'Memory poisoning and privacy', body: 'Anything written to memory is re-injected later, including injected instructions or sensitive data. Validate writes, scope memories per user, never store secrets, and honour deletion requests.' },
    { title: 'Unbounded recall', body: 'A `read_notes` that returns the whole file just moves the overflow problem. Cap recall size, filter by topic or query, and keep notes concise.' },
  ],
  productionReality:
    '**Typical failures:** the agent restarts a task from scratch after a crash because progress lived only in the conversation; memory search returns an outdated preference; notes grow to 50k tokens and get pasted back wholesale; one user\'s memory leaks into another\'s because the namespace was wrong.\n\n**How to diagnose:** trace every memory read and write (namespace, key, size, score), monitor the size of notes/state files over time, kill and resume runs in tests to verify recovery, and add evals for cross-session recall and for "does not recall other users\' data".',
  tradeoffs: [
    { option: 'Files (markdown/JSON)', pros: 'Simple, human-readable, model-friendly, git-trackable', cons: 'No concurrency control or search by default', useWhen: 'Single-agent long tasks, coding agents' },
    { option: 'Relational DB rows', pros: 'Exact, queryable, transactional', cons: 'Schema work; less flexible for free-form notes', useWhen: 'Task state, structured facts, multi-agent coordination' },
    { option: 'Vector memory store', pros: 'Semantic recall over many free-form memories', cons: 'Fuzzy matches, staleness, needs dedupe', useWhen: 'User preferences and facts across many sessions' },
    { option: 'Checkpointer only', pros: 'Free resume/replay', cons: 'Does not shrink the window on its own', useWhen: 'Always, as the short-term layer' },
  ],
  interview: [
    { level: 'basic', q: 'What is the difference between short-term and long-term memory in an agent?', a: 'Short-term memory is the state of one conversation or run: recent messages, the scratchpad, current plan, usually persisted by a checkpointer keyed by thread id. Long-term memory spans sessions: user preferences, learned facts, past episodes, stored in a DB or memory store keyed by user or project and retrieved selectively.' },
    { level: 'basic', q: 'What is offloading and why do it?', a: 'Moving information out of the context window to an external place (file, DB, store) and leaving a pointer or digest behind. It keeps the window small for quality, cost and latency, while the information stays retrievable when a later step needs it.' },
    { level: 'intermediate', q: 'How is "memory for remembering" different from "offloading for space"?', a: 'Remembering is about **persistence across time**: something must survive a session boundary or context reset. Offloading is about **space**: the content would fit, but it is not needed now, so it moves out to keep the window focused. They use the same storage, but you design them differently: memory needs quality control, scoping and expiry; offloading needs cheap writes and precise retrieval of the original data.' },
    { level: 'intermediate', q: 'Your agent crashed at step 37 of 50. How should it resume?', a: 'From durable state, not from conversation history. The harness checkpoints after each step and writes the task list and results to a state file or DB. On restart, it loads the state, renders an active view (goal, constraints, done/pending, current step), checks the environment (for example git status, tests) to confirm what really completed, and continues from step 37 (making step 37 idempotent or verifying whether it partially ran).' },
    { level: 'intermediate', q: 'Should the model or the harness decide what to write to memory?', a: 'Both, for different things. The harness deterministically records what must never be lost: step status, tool results as artifacts, checkpoints. The model, via tools, records judgement-based items: decisions and reasons, insights, user preferences. Optionally a background job extracts memories after a conversation so the main path stays fast.' },
    { level: 'intermediate', q: 'How do you keep memories from going stale?', a: 'Store metadata (timestamp, source, confidence, scope), update or supersede on conflict rather than append, prefer the newest in ranking, expire or re-confirm old memories, and give users a way to view and delete them. Evaluate with scenarios where a preference changes.' },
    { level: 'advanced', q: 'Design memory for a personal assistant used daily by millions of users.', a: 'Namespaces per user; three memory types: semantic profile facts (structured, small, always or often included), episodic summaries of past conversations (vector-indexed, retrieved top-k), and procedural preferences (how to format answers). Writes: background extraction after each conversation plus explicit "remember this". Reads: retrieve top-k by relevance and recency into a capped `<memory>` block. Store: Postgres + pgvector or a managed memory store; encryption, retention policies, user-visible memory management, PII filters. Evals for recall precision, staleness and cross-user isolation.' },
    { level: 'advanced', q: 'What risks does persistent memory introduce, and how do you mitigate them?', a: '**Poisoning** (injected instructions or false facts saved and replayed later): validate and sanitise writes, tag memory as data, not instructions. **Privacy** (sensitive data stored indefinitely): PII filtering, retention limits, deletion. **Leakage** (wrong namespace): enforce scoping in code, test isolation. **Staleness**: timestamps and supersession. **Bloat**: caps and periodic consolidation.' },
    { level: 'advanced', q: 'Why do some agents re-write their todo list at the end of the context every step?', a: 'It is a recitation technique: by rewriting a short plan with done/pending items near the end of the context, the goal and next step stay in the region the model attends to most, countering lost-in-the-middle in long loops. The file is also durable, so it doubles as progress state after a reset.' },
  ],
  quiz: [
    { q: 'Which LangGraph component persists one conversation\'s state between steps?', options: ['Store', 'Checkpointer', 'Retriever', 'Tool node'], answer: 1, explain: 'Checkpointers save thread state keyed by thread_id; the Store holds cross-thread long-term memory.' },
    { q: 'You save all history in a database and replay it all into every call. What did you gain?', options: ['A smaller context', 'Lower cost', 'Persistence, but no context reduction', 'Better attention'], answer: 2, explain: 'Persistence ≠ offloading; the active view must be smaller than what is stored.' },
    { q: 'Best place for a 2MB intermediate result?', options: ['An artifact file/object store with a pointer in context', 'Inside the next prompt', 'The system prompt', 'Discard it'], answer: 0, explain: 'Offload the bulk, keep a pointer and digest so it can be re-read.' },
    { q: 'Which is an episodic memory?', options: ['"User is vegetarian"', '"Always answer in bullet points"', '"Last migration failed because the DB lock timed out"', '"API base URL is api.acme.com"'], answer: 2, explain: 'Episodic memories are past experiences; the others are semantic facts or procedural rules.' },
    { q: 'A user moved cities. How should the memory system handle it?', options: ['Append the new city and keep both', 'Supersede the old memory with a timestamped update', 'Ignore it', 'Store it only in the conversation'], answer: 1, explain: 'Update/supersede with timestamps to avoid conflicting memories.' },
    { q: 'Who should record "step 12 is done"?', options: ['Only the model, if it remembers', 'The user', 'Nobody, it is in the history', 'The harness, deterministically'], answer: 3, explain: 'Critical progress state should be written by code, not left to model judgement.' },
  ],
  cheatsheet: [
    { k: 'Two goals', v: 'memory = remember across time · offloading = free space now' },
    { k: 'Active view', v: 'goal + constraints + progress + current step + relevant facts + pointers' },
    { k: 'Short-term', v: 'checkpointer per thread_id (InMemorySaver → SqliteSaver/PostgresSaver)' },
    { k: 'Long-term', v: 'store.put(("memories", user_id), key, value) · store.search(ns, query=, limit=)' },
    { k: 'Files', v: 'progress.md, todo list, artifacts/*.json: simple, durable, readable' },
    { k: 'Writers', v: 'harness = critical state · model = judgement notes · background = extraction' },
    { k: 'Memory types', v: 'semantic (facts) · episodic (experiences) · procedural (how-to)' },
    { k: 'Metadata', v: 'source, timestamp, confidence, scope on every memory' },
    { k: 'Cap recall', v: 'filter + limit reads so memory does not flood the window' },
    { k: 'Risks', v: 'poisoning, privacy, cross-user leakage, staleness, bloat' },
  ],
  commonWrongAnswers: [
    { wrong: '"The checkpointer gives the agent long-term memory."', right: 'It persists one thread\'s state; cross-session memory needs a store scoped by user/project.' },
    { wrong: '"Memory means saving the whole chat history."', right: 'Memory is selected, structured information that is retrieved selectively, not a full replay.' },
    { wrong: '"Let the model decide everything it saves."', right: 'Critical state (progress, results) should be written deterministically by the harness.' },
  ],
  topicNotes: {
    'Scratchpads, files & external stores':
      'Information can live in a state field (scratchpad), files (`progress.md`, artifacts), a relational DB (exact task rows), a vector/memory store (fuzzy recall) or git and tests (ground truth). Pick by lifetime, structure and how it will be retrieved; leave a pointer or digest in context.',
    'Active context vs stored context':
      'Stored state is the full record; the active context is a small **projection** rendered for the current step (goal, constraints, progress, current step, relevant facts, pointers). If what you send equals what you store, you are persisting, not offloading.',
    'Persisting plans & progress':
      'Write the plan, step status, decisions with reasons, intermediate results and key facts to durable storage after every step, from the harness. On restart or after compaction, reload and render the active view, verifying against the environment (tests, git) before continuing.',
    'Note-taking agents':
      'Give the agent `write_note`/`read_notes` tools (or a memory tool) and a protocol: read notes first, write after each finding or decision, keep notes short with exact values. Cap and filter recall so reading notes never floods the window.',
    'Remembering vs freeing space':
      '**Memory** persists information across time (sessions, resets) and needs quality control, scoping and expiry. **Offloading** moves not-needed-now content out to keep the window focused and needs cheap writes and exact retrieval. Same storage, different design goals.',
  },
  videos: [
    { id: 'DcPKJrOF9Wo', topic: 'Remembering vs freeing space', note: 'Why LLMs are stateless and how applications give them memory.' },
    { id: 'FSBkTI1QuvY', topic: 'Active context vs stored context', note: 'Short-term memory with checkpointers and keeping only part of the history in the window.' },
    { id: 'KrXBcokM3Tc', topic: 'Scratchpads, files & external stores', note: 'Long-term memory with the LangGraph Store across threads.' },
    { id: '_IPP7_Bi8uA', topic: 'Persisting plans & progress', note: 'Persistence, checkpoints and time travel in LangGraph.' },
    { id: 'c6a47iX5JkU', topic: 'Persisting plans & progress', note: 'Durable SQLite-backed persistence for a LangGraph chatbot.' },
  ],
  practice: {
    title: 'Build an agent that survives resets',
    steps: [
      'Define a TaskState (goal, constraints, steps, decisions, facts) persisted to JSON or SQLite after every step.',
      'Render only an active view into each model call and give the agent a `read_state(step_id)` tool for more.',
      'Add `write_note`/`read_notes` tools with a capped, topic-filtered read.',
      'Kill the process mid-run, restart it, and verify it resumes without redoing completed steps.',
      'Add a LangGraph Store with per-user namespaces and test that user A never sees user B\'s memories.',
    ],
    stretch: ['Add a background job that extracts memories from finished conversations and supersedes outdated ones.'],
  },
};
