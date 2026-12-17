export default {
  summary:
    'How agents "remember" when LLMs are stateless: the difference between conversation history, state, short-term and long-term memory; implementing thread memory with checkpoints, persistent memory with stores and retrieval; deciding what is worth storing; and the write → retrieve → update → forget lifecycle, plus trimming and summarising growing conversations.',
  difficulty: 'intermediate',
  estMinutes: 100,
  whyInterviewersAsk: [
    'Every chatbot/agent interview asks "how does it remember the user?"; the expected answer starts with "the model is stateless".',
    'Memory design (what to store, how to retrieve, when to forget) separates demo agents from production assistants.',
    'Context growth drives cost and quality issues; trimming and summarisation are standard follow-ups.',
    'Privacy questions (PII in memory, deletion requests) come up in senior and product-facing roles.',
  ],
  keyTerms: [
    { term: 'Stateless model', definition: 'An LLM API remembers nothing between requests. Anything it "remembers" was sent again in the prompt.' },
    { term: 'Conversation history', definition: 'The raw list of messages in a conversation. The simplest memory: resend it every turn.' },
    { term: 'State', definition: 'Structured data an agent carries during a task (messages, plan, intermediate results, flags). In LangGraph it is a typed object saved at every step.' },
    { term: 'Short-term memory', definition: 'Memory scoped to one conversation/thread or task: recent messages and state, typically persisted with a checkpointer keyed by thread_id.' },
    { term: 'Long-term memory', definition: 'Memory that survives across conversations: user facts, preferences, past outcomes, stored in a database or vector store keyed by user/namespace.' },
    { term: 'Semantic / episodic / procedural memory', definition: 'Facts about the world or user (semantic), records of past experiences and outcomes (episodic), and learned instructions or rules (procedural).' },
    { term: 'Checkpointer', definition: 'A LangGraph component that saves graph state after each step (InMemorySaver, SqliteSaver, PostgresSaver) so a thread can resume later.' },
    { term: 'Store', definition: 'A LangGraph key-value store with optional semantic search (InMemoryStore, PostgresStore) for long-term, cross-thread memories, organised by namespace.' },
    { term: 'Trimming / summarisation', definition: 'Keeping context bounded by dropping old messages (trim) or replacing them with a running summary (summarise).' },
  ],
  concept: {
    analogy:
      'A doctor does not memorise every word you ever said. During the appointment they keep the current conversation in their head (**short-term memory**). After it, they write a few lines in your **patient file**: allergies, diagnosis, prescription (**long-term memory**). Next visit they skim the relevant parts of the file, not every past transcript. They also correct the file when something changes and remove things that no longer apply.',
    plain:
      'LLMs forget everything after each request. "Memory" is your code deciding what to send back in. Short-term memory is the current chat, saved so the next turn can see it. Long-term memory is a small, curated collection of useful facts saved in a database; on each turn you search it and include only the few memories that matter. Because chats keep growing, you also trim or summarise old messages.',
    precise:
      'Memory in agent systems is context management across time. **Short-term (thread-scoped)** memory is the agent state for one conversation or task, persisted by a checkpointer and reloaded by thread id; it is bounded via trimming, filtering or summarisation. **Long-term (cross-thread)** memory is a persistent store namespaced by user or org, holding extracted items (semantic facts, episodic summaries, procedural instructions). It is written either "in the hot path" (the agent calls a memory tool during the conversation) or "in the background" (an extraction job after the turn), and read by retrieval (key lookup, metadata filters or embedding similarity), then injected into the prompt. Each item has a lifecycle: write → retrieve → update → forget.',
    internals: [
      {
        heading: '1. Four things people call "memory"',
        body:
          '| Term | Scope | Example | Where it lives |\n|---|---|---|---|\n| Conversation history | One chat | The last 20 messages | Message list |\n| State | One task/run | `{plan, findings, step}` | Graph state, checkpointed |\n| Short-term memory | One thread | History + state of thread `t-42`, survives restarts | Checkpointer (SQLite/Postgres/Redis) |\n| Long-term memory | Across threads | "Prefers vegetarian food", "Works in IST" | Store / DB / vector index, keyed by user |',
      },
      {
        heading: '2. What is worth keeping',
        body:
          'Store **distilled, durable, useful** information, not transcripts:\n\n- **Facts & preferences**: name, role, timezone, tone preference, dietary needs.\n- **Summaries** of long conversations or completed tasks.\n- **Outcomes**: "Refund for order A17 approved on 2026-11-03", "Approach X failed because Y".\n- **Instructions**: "Always reply in British English", learned from feedback.\n\nSkip: small talk, one-off details, things you can re-fetch from a system of record (order status), and sensitive data you have no reason or consent to keep.',
      },
      {
        heading: '3. Write → retrieve → update → forget',
        body:
          '- **Write**: extract candidate memories (LLM with structured output) and store them with metadata (user id, type, timestamp, source).\n- **Retrieve**: at the start of a turn, search by the current message (semantic) plus filters (user, type), take the top-k (3–5), and put them in the system prompt.\n- **Update**: before writing, look for similar existing memories; merge or replace instead of duplicating ("lives in Pune" → "moved to Bengaluru").\n- **Forget**: delete on user request, expire with a TTL, or decay rarely used items. Keep deletion real for privacy (GDPR/DPDP "right to erasure").',
      },
      {
        heading: '4. Hot path vs background writes',
        body:
          '**Hot path**: the agent has a `save_memory` tool and decides during the chat. Memories are available immediately but add latency and depend on the model remembering to save. **Background**: after the turn (or session), a job extracts and consolidates memories. No user-facing latency and better consolidation, but memories appear with a delay. Many systems combine both.',
      },
      {
        heading: '5. Keeping short-term memory bounded',
        body:
          '- **Trim**: keep the system prompt + last N tokens/messages; start on a user message and never split an assistant tool call from its tool results.\n- **Summarise**: when history passes a threshold, replace older messages with a running summary and keep the recent ones verbatim.\n- **Filter**: drop bulky tool outputs after they have been used.\n\nDeeper strategies (offloading to files, compaction, context isolation across sub-agents) come in the later Context Engineering level.',
      },
    ],
  },
  animations: [
    {
      title: 'One turn with short- and long-term memory',
      nodes: [
        { id: 'user', label: 'User', sub: 'user_id=u7', icon: 'user' },
        { id: 'agent', label: 'Agent', sub: 'thread t-42', icon: 'agent' },
        { id: 'ckpt', label: 'Checkpointer', sub: 'short-term', icon: 'db' },
        { id: 'store', label: 'Memory store', sub: 'long-term', icon: 'vector' },
        { id: 'llm', label: 'LLM', icon: 'llm' },
      ],
      steps: [
        { from: 'user', to: 'agent', label: '"Suggest dinner for tonight"', detail: 'A new message arrives for thread t-42 from user u7.' },
        { from: 'agent', to: 'ckpt', label: 'Load thread state', detail: 'The checkpointer restores this thread\'s messages and state, so the agent sees the conversation so far even after a server restart.' },
        { from: 'agent', to: 'store', label: 'Search memories (u7, "dinner")', detail: 'A semantic search in namespace ("memories", "u7") returns the top 3: vegetarian, allergic to peanuts, prefers quick recipes.' },
        { from: 'agent', to: 'agent', label: 'Assemble context', detail: 'System prompt + 3 relevant memories + trimmed recent history. Not the whole past, which keeps tokens low and avoids distraction.' },
        { from: 'agent', to: 'llm', label: 'Generate', detail: 'The model answers: a 20-minute peanut-free vegetarian stir-fry.' },
        { from: 'agent', to: 'ckpt', label: 'Save new state', detail: 'The new user and assistant messages are checkpointed for the thread.' },
        { from: 'agent', to: 'store', label: 'Background: extract & update', detail: 'An extraction step finds no new durable fact this turn, so nothing is written. Writing only when useful keeps memory clean.' },
      ],
    },
    {
      title: 'Memory lifecycle: write → retrieve → update → forget',
      nodes: [
        { id: 'chat', label: 'Conversation', icon: 'doc' },
        { id: 'extract', label: 'Extractor', sub: 'LLM + schema', icon: 'brain' },
        { id: 'mem', label: 'Memory store', icon: 'db' },
        { id: 'policy', label: 'Retention policy', icon: 'shield' },
      ],
      steps: [
        { from: 'chat', to: 'extract', label: '"I live in Pune and I\'m vegetarian"', detail: 'After the turn, an extractor with a Pydantic schema pulls out candidate facts.' },
        { from: 'extract', to: 'mem', label: 'WRITE 2 memories', detail: 'Stored with user id, type=preference/fact, timestamp and source message id.' },
        { from: 'mem', to: 'chat', label: 'RETRIEVE on later turns', detail: 'When the user asks for restaurants, "lives in Pune" and "vegetarian" are retrieved by similarity.' },
        { from: 'chat', to: 'extract', label: '"I moved to Bengaluru last week"', detail: 'A new fact contradicts an existing memory.' },
        { from: 'extract', to: 'mem', label: 'UPDATE, not duplicate', detail: 'The extractor sees the similar existing memory and replaces "lives in Pune" with "lives in Bengaluru (since Dec 2026)".' },
        { from: 'policy', to: 'mem', label: 'FORGET', detail: 'On "forget my location" the memory is deleted; TTLs also expire stale episodic items.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Short-term memory: LangGraph checkpointer + thread_id + trimming',
      language: 'python',
      code: `# uv add langgraph langchain-openai
from langchain_core.messages import trim_messages
from langchain_core.messages.utils import count_tokens_approximately
from langchain_openai import ChatOpenAI
from langgraph.checkpoint.memory import InMemorySaver   # use SqliteSaver/PostgresSaver in prod
from langgraph.graph import StateGraph, MessagesState, START

llm = ChatOpenAI(model="gpt-4.1-mini")
SYSTEM = {"role": "system", "content": "You are a concise, friendly assistant."}

def chat(state: MessagesState):
    recent = trim_messages(
        state["messages"],
        strategy="last",                 # keep the most recent messages
        token_counter=count_tokens_approximately,
        max_tokens=2000,                 # budget for history
        start_on="human",                # never start on a dangling AI/tool message
    )
    return {"messages": [llm.invoke([SYSTEM, *recent])]}

builder = StateGraph(MessagesState)
builder.add_node("chat", chat)
builder.add_edge(START, "chat")
graph = builder.compile(checkpointer=InMemorySaver())

t1 = {"configurable": {"thread_id": "t-1"}}
t2 = {"configurable": {"thread_id": "t-2"}}
graph.invoke({"messages": [("user", "Hi, I'm Asha and I teach physics.")]}, t1)
print(graph.invoke({"messages": [("user", "What do I teach?")]}, t1)["messages"][-1].content)
print(graph.invoke({"messages": [("user", "What do I teach?")]}, t2)["messages"][-1].content)`,
      explanation:
        'The **checkpointer** saves the full state after every step, keyed by `thread_id`; each new invoke only sends the new message and LangGraph reloads the rest. Thread `t-2` knows nothing about Asha: short-term memory is thread-scoped. `trim_messages` bounds what is *sent to the model* while the checkpoint still holds the full history. Swap `InMemorySaver` for `SqliteSaver` / `PostgresSaver` (separate packages) so memory survives restarts.',
      output: 'You teach physics, Asha.\nI do not know yet. What subject do you teach?',
    },
    {
      title: 'Long-term memory from scratch: extract → dedupe/update → retrieve → forget',
      language: 'python',
      code: `# uv add openai pydantic numpy
import time, uuid
import numpy as np
from typing import Literal
from openai import OpenAI
from pydantic import BaseModel

client = OpenAI()
MEMORIES: list[dict] = []          # swap for Postgres+pgvector / Qdrant in production

def embed(text: str) -> np.ndarray:
    v = client.embeddings.create(model="text-embedding-3-small", input=text).data[0].embedding
    return np.array(v) / np.linalg.norm(v)

class Memory(BaseModel):
    kind: Literal["fact", "preference", "outcome"]
    text: str

class Extracted(BaseModel):
    memories: list[Memory]

def extract(user_msg: str) -> list[Memory]:
    prompt = ("Extract durable facts, preferences or outcomes about the user worth remembering "
              "for future conversations. Ignore small talk and one-off details. "
              "Return an empty list if nothing is worth keeping.\\nMessage: " + user_msg)
    out = client.beta.chat.completions.parse(model="gpt-4.1-mini",
        messages=[{"role": "user", "content": prompt}], response_format=Extracted)
    return out.choices[0].message.parsed.memories

def write(user_id: str, user_msg: str, dup_threshold: float = 0.75):
    for m in extract(user_msg):
        vec = embed(m.text)
        mine = [x for x in MEMORIES if x["user"] == user_id and x["kind"] == m.kind]
        best = max(mine, key=lambda x: float(x["vec"] @ vec), default=None)
        if best is not None and float(best["vec"] @ vec) > dup_threshold:
            print(f"UPDATE  {best['text']!r} -> {m.text!r}")
            best.update(text=m.text, vec=vec, updated=time.time())
        else:
            print(f"WRITE   {m.text!r}")
            MEMORIES.append({"id": str(uuid.uuid4()), "user": user_id, "kind": m.kind,
                             "text": m.text, "vec": vec, "updated": time.time()})

def retrieve(user_id: str, query: str, k: int = 3, min_score: float = 0.25) -> list[str]:
    q = embed(query)
    scored = [(float(x["vec"] @ q), x["text"]) for x in MEMORIES if x["user"] == user_id]
    return [t for s, t in sorted(scored, reverse=True)[:k] if s >= min_score]

def forget(user_id: str, about: str) -> int:
    q = embed(about)
    before = len(MEMORIES)
    MEMORIES[:] = [x for x in MEMORIES if not (x["user"] == user_id and float(x["vec"] @ q) > 0.5)]
    return before - len(MEMORIES)

write("u7", "Hey! I live in Pune, I'm vegetarian and I hate long recipes.")
write("u7", "lol it's raining again")                       # nothing worth keeping
write("u7", "Update: I moved to Bengaluru last week.")
print("RETRIEVE", retrieve("u7", "Suggest a dinner place near me"))
print("FORGOT", forget("u7", "where I live"))`,
      explanation:
        'All four operations in one place:\n\n- **Write** only what an extractor (structured output) judges durable; small talk yields nothing.\n- **Update** by checking similarity against existing memories of the same kind, so a move replaces the old city instead of creating a contradiction.\n- **Retrieve** top-k above a score threshold for the current query, scoped to the user.\n- **Forget** deletes matching items for real.\n\nThresholds (0.75, 0.25, 0.5) are illustrative; tune them on your data. For contradictions that are not near-duplicates, many systems ask an LLM to choose ADD / UPDATE / DELETE / NOOP against the retrieved neighbours.',
      output: "WRITE   'Lives in Pune'\nWRITE   'Is vegetarian'\nWRITE   'Prefers short, quick recipes'\nUPDATE  'Lives in Pune' -> 'Lives in Bengaluru (moved recently)'\nRETRIEVE ['Lives in Bengaluru (moved recently)', 'Is vegetarian', 'Prefers short, quick recipes']\nFORGOT 1",
    },
    {
      title: 'Long-term memory across threads with the LangGraph Store',
      language: 'python',
      code: `# uv add langgraph langchain-openai
import uuid
from langchain_openai import ChatOpenAI
from langgraph.checkpoint.memory import InMemorySaver
from langgraph.graph import StateGraph, MessagesState, START
from langgraph.store.base import BaseStore
from langgraph.store.memory import InMemoryStore        # PostgresStore in production
from langchain_core.runnables import RunnableConfig

store = InMemoryStore(index={"embed": "openai:text-embedding-3-small", "dims": 1536})
llm = ChatOpenAI(model="gpt-4.1-mini")

def chat(state: MessagesState, config: RunnableConfig, *, store: BaseStore):
    user_id = config["configurable"]["user_id"]
    ns = ("memories", user_id)
    last = state["messages"][-1].content

    # RETRIEVE: only the few memories relevant to this message
    hits = store.search(ns, query=last, limit=3)
    notes = "\\n".join(f"- {h.value['text']}" for h in hits) or "- (none)"
    system = f"You are a helpful assistant. What you know about the user:\\n{notes}"

    # WRITE (hot path, naive rule for the demo; use an extractor in practice)
    if last.lower().startswith("remember"):
        store.put(ns, str(uuid.uuid4()), {"text": last.split(" ", 1)[1]})

    return {"messages": [llm.invoke([{"role": "system", "content": system}, *state["messages"][-10:]])]}

b = StateGraph(MessagesState)
b.add_node("chat", chat)
b.add_edge(START, "chat")
graph = b.compile(checkpointer=InMemorySaver(), store=store)

graph.invoke({"messages": [("user", "remember I am allergic to peanuts")]},
             {"configurable": {"thread_id": "a", "user_id": "u7"}})
out = graph.invoke({"messages": [("user", "Suggest a quick snack")]},
                   {"configurable": {"thread_id": "b", "user_id": "u7"}})   # new thread!
print(out["messages"][-1].content)`,
      explanation:
        'Two layers working together: the **checkpointer** gives each thread its own short-term history; the **store** holds long-term memories in a per-user **namespace** shared across threads. Thread `b` has never seen the peanut message, yet the agent knows about the allergy because it was retrieved from the store. With `index` configured, `store.search(..., query=...)` does semantic search; without it, you can still `get`/`put`/`delete` by key. Deleting is `store.delete(ns, key)`.',
      output: 'How about apple slices with sunflower-seed butter, or roasted chickpeas? Both are quick and peanut-free.',
    },
    {
      title: 'Summarise when the conversation grows (running summary)',
      language: 'python',
      code: `from langchain_core.messages import RemoveMessage, SystemMessage
from langchain_openai import ChatOpenAI
from langgraph.graph import MessagesState

llm = ChatOpenAI(model="gpt-4.1-mini")
KEEP_LAST, SUMMARISE_AT = 6, 20

class State(MessagesState):
    summary: str

def maybe_summarise(state: State):
    msgs = state["messages"]
    if len(msgs) < SUMMARISE_AT:
        return {}
    old = msgs[:-KEEP_LAST]
    prompt = (f"Current summary:\\n{state.get('summary', '')}\\n\\n"
              "Extend the summary with the new messages below. Keep names, decisions, "
              "open questions and user preferences. Max 150 words.")
    new_summary = llm.invoke([SystemMessage(prompt), *old]).content
    # Delete old messages from state; keep the last KEEP_LAST verbatim
    return {"summary": new_summary, "messages": [RemoveMessage(id=m.id) for m in old]}

def chat(state: State):
    sys = "You are helpful."
    if state.get("summary"):
        sys += f"\\nSummary of earlier conversation: {state['summary']}"
    return {"messages": [llm.invoke([SystemMessage(sys), *state["messages"]])]}

# Wire as: START -> maybe_summarise -> chat, compiled with a checkpointer.`,
      explanation:
        'Instead of losing old turns entirely (trimming), this keeps a **running summary** in state and removes the summarised messages with `RemoveMessage`. Trade-off: one extra LLM call every so often, and summaries lose detail. In practice, combine: summarise old turns, keep the last few verbatim, and store durable facts in long-term memory. When splitting history, avoid separating an AI tool-call message from its tool results.',
    },
  ],
  gotchas: [
    { title: 'Stuffing the whole history every turn', body: 'Works for 10 turns, then costs explode, latency rises and quality drops as old, irrelevant text distracts the model. Bound short-term memory and retrieve long-term memories selectively.' },
    { title: 'Storing everything', body: 'Saving every message as a "memory" makes retrieval noisy and contradictory. Extract distilled, durable facts and outcomes; ignore small talk.' },
    { title: 'Duplicates and contradictions', body: 'Without an update step you end up with "lives in Pune" and "lives in Bengaluru" both retrieved. Check for similar memories before writing and replace or merge.' },
    { title: 'Leaking memories across users', body: 'Always scope memory by user/tenant namespace and filter on it at retrieval. A missing filter is a privacy incident.' },
    { title: 'In-memory stores in production', body: '`InMemorySaver` and `InMemoryStore` vanish on restart and do not work across replicas. Use SQLite/Postgres/Redis-backed checkpointers and stores.' },
    { title: 'Trimming that breaks tool pairs', body: 'Cutting history between an assistant `tool_calls` message and its tool results makes the next API call fail. Trim on message boundaries that start with a user message.' },
  ],
  productionReality:
    '**Typical failures:** the assistant forgets things after a deploy (in-memory checkpointer), recalls the wrong user\'s data (missing namespace filter), surfaces stale or contradictory facts, becomes slow and expensive in long chats, or "remembers" sensitive data the user never consented to store.\n\n**How to diagnose:** log which memories were retrieved and injected for each turn (with scores), track prompt tokens per turn over conversation length, sample memory stores for duplicates and stale items, and build evals: multi-session scripts that check the agent recalls a fact, updates it after a change, and stops using it after "forget". Provide a user-visible memory view and real deletion.',
  tradeoffs: [
    { option: 'Full history (no management)', pros: 'Simplest, nothing lost', cons: 'Unbounded cost/latency, context overflow, distraction', useWhen: 'Short sessions only' },
    { option: 'Trim to last N tokens', pros: 'Cheap, predictable', cons: 'Forgets early details abruptly', useWhen: 'Casual chat, task-local agents' },
    { option: 'Running summary', pros: 'Keeps gist of long sessions', cons: 'Extra LLM calls, loses detail, summary drift', useWhen: 'Long support or tutoring sessions' },
    { option: 'Retrieval-backed long-term memory', pros: 'Personalisation across sessions, bounded context', cons: 'Extraction/update logic, privacy obligations, retrieval errors', useWhen: 'Assistants that serve the same user repeatedly' },
  ],
  interview: [
    { level: 'basic', q: 'How does a chatbot "remember" previous messages if the LLM is stateless?', a: 'The application stores the conversation and resends the relevant part with every request. The model only sees what is in the current prompt. Memory is therefore an application concern: persistence (checkpoints, databases), selection (trimming, retrieval) and injection into the prompt.' },
    { level: 'basic', q: 'Short-term vs long-term memory?', a: '**Short-term** is scoped to one thread or task: recent messages and agent state, persisted by a checkpointer keyed by thread id. **Long-term** survives across threads and sessions: curated facts, preferences, summaries and outcomes stored per user in a database or vector store, retrieved when relevant.' },
    { level: 'basic', q: 'What is the difference between conversation history and state?', a: 'History is the list of messages. State is all the structured data the agent carries: messages plus things like the current plan, retrieved documents, counters, approvals pending. In LangGraph the state is a typed object, and messages are just one field in it.' },
    { level: 'intermediate', q: 'How do you implement short-term memory in LangGraph?', a: 'Compile the graph with a checkpointer (InMemorySaver for dev, SqliteSaver/PostgresSaver for prod) and pass `{"configurable": {"thread_id": ...}}` on every invoke. LangGraph saves state after each step and reloads it for that thread. To bound the prompt I use `trim_messages` or a summarisation node so the stored history can be long while what is sent stays within budget.' },
    { level: 'intermediate', q: 'What should be stored in long-term memory?', a: 'Distilled, durable, useful items: user facts and preferences, summaries of past sessions, outcomes of past tasks ("approach X failed because Y"), and learned instructions. Not raw transcripts, small talk, data you can re-fetch from the system of record, or sensitive data without consent and a reason.' },
    { level: 'intermediate', q: 'Explain the write → retrieve → update → forget lifecycle.', a: '**Write**: extract candidate memories with structured output and store them with metadata. **Retrieve**: per turn, search by the current query plus user filters and inject the top few. **Update**: before writing, find similar memories and merge or replace to avoid duplicates and contradictions. **Forget**: delete on request, expire with TTLs, or decay unused items, and make deletion real for privacy compliance.' },
    { level: 'intermediate', q: 'Trimming vs summarisation: when do you use which?', a: 'Trimming is cheap and deterministic but drops old information abruptly; fine for casual chat and short tasks. Summarisation keeps the gist of long conversations at the cost of extra LLM calls and some detail loss; good for long support or tutoring sessions. A common combo: running summary of old turns + last N messages verbatim + long-term memory for durable facts.' },
    { level: 'advanced', q: 'Design memory for a personal assistant used daily by millions of users.', a: 'Short-term: Postgres/Redis-backed checkpointer per thread with trimming and summaries. Long-term: per-user namespace in Postgres + pgvector (or a vector DB) with typed items (fact, preference, episode), timestamps, source and confidence. Writes happen mostly in a background extraction job after each session with an ADD/UPDATE/DELETE/NOOP consolidation step; a hot-path `remember` tool handles explicit requests. Retrieval: top-k semantic plus filters and recency weighting, capped to a token budget. Privacy: user-visible memory page, hard deletion, PII policies, encryption, retention TTLs. Evals: multi-session recall, update and forget tests.' },
    { level: 'advanced', q: 'Users complain the assistant brings up outdated information. What do you do?', a: 'Inspect retrieved memories for those turns. Likely causes: no update step so old and new facts coexist, no timestamps/recency in ranking, or episodic items never expiring. Fixes: consolidation against similar memories on write, store `valid_from`/updated timestamps and prefer recent items, let the model see dates, add TTLs for time-bound info, and a "forget/correct" path. Add regression tests that change a fact and check the new one wins.' },
    { level: 'advanced', q: 'Hot-path vs background memory writes?', a: 'Hot path: the agent calls a memory tool during the conversation, so memories are available immediately and the user sees it happen, but it adds latency and relies on the model deciding to save. Background: a job extracts and consolidates after the turn or session, with no user-facing latency and better deduplication, but memories lag. I usually do background extraction plus an explicit hot-path tool for "remember this".' },
  ],
  quiz: [
    { q: 'Where does an LLM API keep your previous messages between requests?', options: ['In the model weights', 'In the provider\'s session cache', 'Nowhere: your app must resend them', 'In the embedding model'], answer: 2, explain: 'Chat completion APIs are stateless; memory is the application\'s job (stateful APIs simply do this for you server-side).' },
    { q: 'In LangGraph, what scopes short-term memory?', options: ['thread_id with a checkpointer', 'user_id in the store', 'The model name', 'The tool list'], answer: 0, explain: 'Checkpoints are saved and loaded per thread_id.' },
    { q: 'Which item belongs in long-term memory?', options: ['"lol it is raining"', '"User is allergic to peanuts"', 'The full transcript of every chat', 'Current order status from the orders DB'], answer: 1, explain: 'Durable, useful facts; re-fetchable data and small talk do not belong.' },
    { q: 'User says "I moved from Pune to Bengaluru". Correct memory operation?', options: ['Write a new memory and keep the old', 'Ignore it', 'Delete all memories', 'Update/replace the existing location memory'], answer: 3, explain: 'Update prevents contradictory memories.' },
    { q: 'A trimmed history causes a 400 error about a tool message. Likely cause?', options: ['Too few tokens', 'Trimming separated a tool result from its assistant tool_calls message', 'Wrong model name', 'Store not configured'], answer: 1, explain: 'Tool messages must follow the assistant message that requested them.' },
    { q: 'Main downside of a running summary?', options: ['It cannot be persisted', 'It increases context size', 'Extra LLM calls and loss of detail', 'It breaks thread_id'], answer: 2, explain: 'Summaries cost calls and compress away details.' },
  ],
  cheatsheet: [
    { k: 'Core fact', v: 'LLMs are stateless; memory = what your app resends' },
    { k: 'History vs state', v: 'messages list vs all structured task data (plan, results, flags)' },
    { k: 'Short-term', v: 'thread-scoped; LangGraph checkpointer + thread_id' },
    { k: 'Long-term', v: 'cross-thread; store/DB/vector index, namespace per user' },
    { k: 'Memory types', v: 'semantic (facts) · episodic (past events/outcomes) · procedural (rules)' },
    { k: 'Lifecycle', v: 'write → retrieve → update → forget' },
    { k: 'Store worth keeping', v: 'facts, preferences, summaries, outcomes; skip small talk & re-fetchable data' },
    { k: 'Retrieve', v: 'top-k (3–5) by similarity + user filter + recency, within a token budget' },
    { k: 'Bound context', v: 'trim_messages(strategy="last", start_on="human") or running summary' },
    { k: 'LangGraph store', v: 'store.put(ns, key, value) · store.search(ns, query=..., limit=k) · store.delete(ns, key)' },
    { k: 'Prod backends', v: 'PostgresSaver / SqliteSaver; PostgresStore / pgvector / Redis' },
    { k: 'Privacy', v: 'namespace isolation, consent, user-visible memory, real deletion, TTLs' },
  ],
  commonWrongAnswers: [
    { wrong: '"The model remembers the conversation."', right: 'The app resends history; the model only sees the current prompt.' },
    { wrong: '"Long-term memory means saving all chat logs to a vector DB."', right: 'Store distilled, deduplicated items and retrieve only what is relevant.' },
    { wrong: '"Bigger context windows remove the need for memory management."', right: 'Long contexts still cost more, add latency and degrade attention; selection still matters.' },
  ],
  topicNotes: {
    'History, state, short- & long-term memory':
      '**History** is the message list. **State** is all structured data an agent carries during a task (messages, plan, results). **Short-term memory** is history + state for one thread, persisted so the next turn can continue. **Long-term memory** is curated information that survives across threads and sessions, stored per user.',
    'Short-term memory':
      'Persist thread state and reload it every turn. In LangGraph, compile with a checkpointer and pass a `thread_id`:\n\n```python\ngraph = builder.compile(checkpointer=InMemorySaver())\ngraph.invoke({"messages": [("user", "hi")]},\n             {"configurable": {"thread_id": "t-1"}})\n```\n\nUse SQLite/Postgres checkpointers in production so memory survives restarts.',
    'Long-term memory':
      'Keep a persistent store keyed by user (namespace), such as Postgres + pgvector, a vector DB, or the LangGraph `Store` (`put`, `search`, `delete`). Memories are written by an extractor or a memory tool and retrieved by semantic search plus filters at the start of each turn.',
    'Storing what is worth keeping':
      'Save distilled facts, preferences, session summaries, outcomes of past tasks and learned instructions, not every message. Use an LLM with structured output to decide what is durable, and attach metadata (type, timestamp, source). Skip small talk, data you can re-fetch from the system of record, and sensitive data without consent.',
    'Retrieving only relevant memories':
      'Search memories with the current message as the query, filter by user (and type/recency), keep the top 3–5 above a similarity threshold, and inject them into the system prompt. This keeps prompts small and avoids distracting the model with irrelevant history.',
    'Write → retrieve → update → forget':
      '**Write** extracted items with metadata; **retrieve** relevant ones per turn; **update** by comparing new items to similar existing ones and replacing/merging instead of duplicating; **forget** on user request, by TTL or by decay. Real deletion matters for privacy laws such as GDPR and India\'s DPDP Act.',
    'Trimming & summarizing growth':
      'Bound what is sent to the model: trim to the last N tokens (start on a user message; keep tool-call/result pairs together), or keep a running summary of older turns plus the last few messages verbatim. LangChain\'s `trim_messages` and LangGraph\'s `RemoveMessage` make both easy.',
    'Offloading comes later':
      'This level covers the basics: checkpoints, simple stores, trimming and summaries. More advanced context strategies, such as offloading large artifacts to files, compaction, scratchpads and context isolation across sub-agents, are covered in the Context Engineering level.',
  },
  videos: [
    { id: 'DcPKJrOF9Wo', topic: 'History, state, short- & long-term memory', note: 'Why LLMs have no memory and how applications make them remember.' },
    { id: 'FSBkTI1QuvY', topic: 'Short-term memory', note: 'Implementing short-term memory in LangGraph.' },
    { id: 'KrXBcokM3Tc', topic: 'Long-term memory', note: 'Long-term memory in LangGraph with stores.' },
    { id: '_IPP7_Bi8uA', topic: 'Short-term memory', note: 'Persistence and checkpointers in LangGraph (including time travel).' },
    { id: 'c6a47iX5JkU', topic: 'Short-term memory', note: 'LangGraph + SQLite: a chatbot whose memory survives restarts.' },
    { id: '51Ve2tE3Zns', topic: 'Trimming & summarizing growth', note: 'Building a LangGraph chatbot that keeps conversation state.' },
  ],
  practice: {
    title: 'A chatbot that remembers you across sessions',
    steps: [
      'Build a LangGraph chatbot with a SqliteSaver checkpointer and prove memory survives a restart.',
      'Add trim_messages and log prompt tokens per turn over a 40-turn conversation.',
      'Add long-term memory: an extractor that writes facts to a per-user store with dedupe/update.',
      'Retrieve top-3 memories per turn and show them in a debug panel.',
      'Implement "forget X" and a test script: tell a fact, change it, forget it, across three threads.',
    ],
    stretch: ['Move extraction to a background task after each turn and compare latency with hot-path writes.'],
  },
};
