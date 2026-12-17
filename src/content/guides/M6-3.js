export default {
  summary:
    'Shrink context without losing what the task depends on: compact growing history into goal-preserving summaries, squeeze large tool outputs before they re-enter the window, use rolling and hierarchical summaries for long runs, and keep exact data (ids, numbers, paths) out of lossy summarisation.',
  difficulty: 'intermediate',
  estMinutes: 90,
  whyInterviewersAsk: [
    '"How do you handle conversations longer than the context window?" is a standard chatbot and agent design question.',
    'Naive summarisation silently drops constraints and identifiers; interviewers want to hear how you prevent that.',
    'Tool-output bloat is the most common cause of runaway agent cost, so compaction strategy is a practical seniority signal.',
    'It tests whether you think about information loss as a measurable trade-off rather than a free optimisation.',
  ],
  keyTerms: [
    { term: 'Compaction', definition: 'Replacing a long span of context (old turns, tool outputs) with a shorter representation and continuing from it, often in a fresh context window.' },
    { term: 'Rolling summary', definition: 'A running summary that is updated as old messages fall out of a verbatim window of recent turns.' },
    { term: 'Hierarchical summarisation', definition: 'Summaries of summaries: chunk-level summaries are periodically merged into a higher-level summary, like chapters into a book synopsis.' },
    { term: 'Trimming', definition: 'Dropping old messages by count or token budget with no summary. Cheap and lossless for what remains, but loses everything dropped.' },
    { term: 'Tool-output compaction', definition: 'Reducing a raw tool result to what the model needs (counts, key rows, errors) and storing the full result elsewhere.' },
    { term: 'Pinned facts', definition: 'Exact structured values (ids, amounts, file paths, constraints) stored separately and re-injected verbatim, never paraphrased.' },
    { term: 'Information loss', definition: 'Task-relevant detail that compaction removed or distorted; measured by whether the agent can still complete the task.' },
    { term: 'Compression ratio', definition: 'Tokens before / tokens after. High ratios are only good if task success stays the same.' },
  ],
  concept: {
    analogy:
      'Think of a **shift handover in a hospital**. The night nurse does not read the day nurse the entire 12-hour log. They get a structured handover: the patient\'s condition and goal, allergies and hard constraints, what was done, what is pending, and the exact numbers (dosage 5 mg at 14:00). The full chart stays in the file if anyone needs it. A bad handover ("patient fine, had some meds") is short but dangerous. Compaction is writing a good handover.',
    plain:
      'As a conversation or agent run grows, you periodically replace old material with a shorter version. Old turns become a summary that keeps the goal, constraints, decisions and unfinished work. Huge tool results become a short digest plus a link to the full data. Exact values that a summary might garble are stored separately and pasted back verbatim. The model then continues with a much smaller, cleaner context.',
    precise:
      'Compaction is a lossy transform `C(context) -> context\'` with `|context\'| << |context|`, applied when a trigger fires (token threshold, turn count, task boundary). A good `C` is **schema-guided** (it must fill goal, constraints, decisions, completed, open items, key facts), **preserves exact structured data out-of-band**, and is **evaluated by downstream task success**, not by how pleasant the summary reads. Common forms: trimming (drop), clearing (replace old tool results with placeholders), rolling summaries, hierarchical (map-reduce) summaries, and extractive filtering of tool output.',
    internals: [
      {
        heading: '1. When to compact (triggers)',
        body:
          '- **Token threshold:** e.g. at 60–80% of your budget (Claude Code auto-compacts near its window limit; you can also run `/compact` manually with focus instructions).\n- **Task boundary:** after a sub-task is done, compact its details into one "completed" line.\n- **Tool result age:** results older than N steps are cleared and replaced with a pointer (Anthropic\'s context-editing beta does this server-side for old tool results).\n- **Before handing off:** to a sub-agent or a fresh session.\n\nCompacting too often wastes calls and loses nuance; too late and quality has already rotted.',
      },
      {
        heading: '2. What a goal-preserving summary must contain',
        body:
          '| Field | Example |\n|---|---|\n| Goal (verbatim) | "Migrate the billing service from Flask to FastAPI without changing the public API" |\n| Constraints | "Python 3.12", "no new dependencies", "keep /v1 routes" |\n| Decisions + why | "Use Pydantic v2 models; chosen over dataclasses for validation" |\n| Completed | "Routes /invoices and /customers ported, tests green" |\n| Open items | "Webhook signature check still failing on test_webhooks.py::test_replay" |\n| Key facts (exact) | `DB_URL env var`, `invoice id INV-2025-00042`, `src/billing/api.py` |\n\nForcing this schema (structured outputs) is far more reliable than "summarise the conversation".',
      },
      {
        heading: '3. Rolling vs hierarchical',
        body:
          '```text\nRolling:       [summary] + [last k turns verbatim]\n               when turns overflow → fold oldest into summary\n\nHierarchical:  L2 epoch summary\n                 ├─ L1 chunk summary (turns 1–20)\n                 ├─ L1 chunk summary (turns 21–40)\n                 └─ ... when too many L1s → merge into L2\n               + last k turns verbatim\n```\n\nRolling is simple but repeatedly re-summarising a summary causes **drift** (details erode a little each time). Hierarchical bounds the number of times any detail is re-summarised and lets you drill back down to a chunk summary or the raw log when needed.',
      },
      {
        heading: '4. Compacting tool outputs',
        body:
          'Tool outputs are usually the biggest and least reusable tokens. Before appending a result:\n\n1. **Filter fields** to those the task uses.\n2. **Aggregate** (counts, totals, min/max, distinct values).\n3. **Sample** a few representative rows and **all** errors/anomalies.\n4. **Store the full result** in a file/DB/object store and return a **pointer** plus a way to query it.\n5. For text (web pages, logs), extract the relevant passages or run a cheap model to summarise against the current sub-goal.\n\nThis is the boundary between compaction (this module) and offloading (M6.4/M6.6): the digest stays in context, the full data moves out.',
      },
    ],
  },
  animations: [
    {
      title: 'Compacting a long agent run without losing the goal',
      nodes: [
        { id: 'ctx', label: 'Live context', sub: '150k tokens', icon: 'doc' },
        { id: 'trigger', label: 'Trigger', sub: '80% of budget', icon: 'eye' },
        { id: 'pinned', label: 'Pinned facts', sub: 'exact values', icon: 'db' },
        { id: 'summ', label: 'Summariser', sub: 'schema-guided LLM', icon: 'llm' },
        { id: 'fresh', label: 'Fresh context', sub: '~12k tokens', icon: 'brain' },
      ],
      steps: [
        { from: 'ctx', to: 'trigger', label: 'Budget threshold hit', detail: 'After 40 tool-heavy steps, the context reaches 80% of the configured budget. The harness pauses before the next model call.' },
        { from: 'trigger', to: 'pinned', label: 'Extract exact data', detail: 'Ids, file paths, amounts and the verbatim goal and constraints are already stored in structured state; they are never paraphrased.' },
        { from: 'trigger', to: 'summ', label: 'Send older span', detail: 'Everything except the last few turns goes to a summariser with a fixed schema: goal, constraints, decisions, completed, open items.' },
        { from: 'summ', to: 'summ', label: 'Fill the schema', detail: 'Structured outputs force every field to be filled. Old raw tool outputs become one-line results with pointers to stored artifacts.' },
        { from: 'summ', to: 'fresh', label: 'Compacted history', detail: 'The summary (~1.5k tokens) replaces ~135k tokens of history.' },
        { from: 'pinned', to: 'fresh', label: 'Re-inject verbatim', detail: 'Pinned facts and constraints are rendered exactly as stored, in a <task_state> block near the end.' },
        { from: 'fresh', to: 'fresh', label: 'Verify and continue', detail: 'A cheap check confirms every constraint and open item survived. The agent continues with ~12k tokens instead of 150k.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Goal-preserving compaction with a schema (Pydantic + structured outputs)',
      language: 'python',
      code: `# uv add openai pydantic   (needs OPENAI_API_KEY)
from openai import OpenAI
from pydantic import BaseModel, Field

client = OpenAI()


class KeyFact(BaseModel):
    name: str
    value: str = Field(description="Exact value copied from the transcript, never paraphrased")


class Compaction(BaseModel):
    goal: str = Field(description="The user's objective, verbatim where possible")
    constraints: list[str]
    decisions: list[str] = Field(description="Decision and the reason for it")
    completed: list[str]
    open_items: list[str] = Field(description="Unresolved problems and pending work")
    key_facts: list[KeyFact]


PROMPT = """You compact an agent transcript so work can continue in a fresh context.
Keep: the goal, every constraint, decisions with reasons, completed work, unresolved items,
and exact identifiers, numbers, file paths and dates. Do not invent anything.
Drop: greetings, repeated tool output, reasoning that led nowhere."""


def compact(transcript: str) -> Compaction:
    resp = client.chat.completions.parse(
        model="gpt-4.1-mini",
        messages=[{"role": "system", "content": PROMPT}, {"role": "user", "content": transcript}],
        response_format=Compaction,
    )
    return resp.choices[0].message.parsed


def render(c: Compaction) -> str:
    lines = [f"<compacted_history>", f"GOAL: {c.goal}"]
    lines += [f"CONSTRAINT: {x}" for x in c.constraints]
    lines += [f"DECIDED: {x}" for x in c.decisions]
    lines += [f"DONE: {x}" for x in c.completed]
    lines += [f"OPEN: {x}" for x in c.open_items]
    lines += [f"FACT {f.name} = {f.value}" for f in c.key_facts]
    lines.append("</compacted_history>")
    return "\\n".join(lines)


def missing_constraints(c: Compaction, pinned: list[str]) -> list[str]:
    """Pinned constraints live in app state; never trust the summary alone."""
    text = " ".join(c.constraints).lower()
    return [p for p in pinned if p.lower() not in text]


transcript = open("transcript.txt", encoding="utf-8").read()
summary = compact(transcript)
print(render(summary))
print("lost constraints:", missing_constraints(summary, ["no new dependencies", "keep /v1 routes"]))`,
      explanation:
        'Three ideas: (1) a **schema** forces the summariser to account for goal, constraints, decisions and open work instead of writing a vague paragraph; (2) exact values go into `key_facts`, which you should also keep in real application state; (3) a cheap **post-check** compares the summary against constraints you already store, and if something is missing you append it back verbatim. The new context is `[system] + render(summary) + last few turns`.',
      output:
        '<compacted_history>\nGOAL: Migrate the billing service from Flask to FastAPI without changing the public API\nCONSTRAINT: no new dependencies\nCONSTRAINT: keep /v1 routes\nDECIDED: use Pydantic v2 models for request validation (needed for 422 parity)\nDONE: ported /v1/invoices and /v1/customers; tests passing\nOPEN: test_webhooks.py::test_replay fails (signature timestamp check)\nFACT entrypoint = src/billing/api.py\n</compacted_history>\nlost constraints: []',
    },
    {
      title: 'Rolling + hierarchical summaries (bounded drift)',
      language: 'python',
      code: `from typing import Callable

Summarize = Callable[[list[str], int], str]


class HierarchicalMemory:
    """recent turns verbatim -> L1 chunk summaries -> one L2 epoch summary."""

    def __init__(self, summarize: Summarize, keep_recent: int = 4, max_l1: int = 3):
        self.summarize, self.keep_recent, self.max_l1 = summarize, keep_recent, max_l1
        self.recent: list[str] = []
        self.l1: list[str] = []
        self.l2: str = ""

    def add(self, msg: str) -> None:
        self.recent.append(msg)
        if len(self.recent) > 2 * self.keep_recent:
            old, self.recent = self.recent[:-self.keep_recent], self.recent[-self.keep_recent:]
            self.l1.append(self.summarize(old, 1))
        if len(self.l1) > self.max_l1:
            parts = ([self.l2] if self.l2 else []) + self.l1
            self.l2, self.l1 = self.summarize(parts, 2), []

    def render(self) -> list[str]:
        head = [f"[EPOCH SUMMARY] {self.l2}"] if self.l2 else []
        return head + [f"[CHUNK SUMMARY] {s}" for s in self.l1] + self.recent


# Real summariser (any LLM); level 2 merges summaries and must keep goals/constraints
def llm_summarize(items: list[str], level: int) -> str:
    from anthropic import Anthropic  # uv add anthropic
    prompt = ("Merge these summaries" if level == 2 else "Summarize these turns") + \\
        ". Keep goal, constraints, decisions, open items and exact values.\\n\\n" + "\\n".join(items)
    msg = Anthropic().messages.create(model="claude-haiku-4-5", max_tokens=400,
                                      messages=[{"role": "user", "content": prompt}])
    return msg.content[0].text


# Deterministic demo with a fake summariser
fake = lambda items, level: f"L{level}[{len(items)} items]"
mem = HierarchicalMemory(fake, keep_recent=4, max_l1=3)
for i in range(1, 41):
    mem.add(f"m{i}")
print("L2:", mem.l2)
print("L1:", mem.l1)
print("recent:", mem.recent)`,
      explanation:
        'Recent turns stay verbatim (recency matters most). When they overflow, the oldest block becomes an L1 summary. When there are too many L1 summaries, they are merged into a single L2 summary. Any detail is re-summarised at most twice, which limits drift, and you can keep the raw messages in a log for drill-down. Swap `fake` for `llm_summarize` in real use, and use a cheap, fast model for summarisation.',
      output: "L2: L2[4 items]\nL1: ['L1[5 items]', 'L1[5 items]', 'L1[5 items]']\nrecent: ['m36', 'm37', 'm38', 'm39', 'm40']",
    },
    {
      title: 'Compact a large tool result before it re-enters the window',
      language: 'python',
      code: `import hashlib
import json
from collections import Counter
from pathlib import Path

ARTIFACTS = Path("artifacts")
ARTIFACTS.mkdir(exist_ok=True)


def compact_rows(tool: str, rows: list[dict], fields=("id", "status", "amount"), keep: int = 3) -> str:
    raw = json.dumps(rows)
    path = ARTIFACTS / f"{tool}-{hashlib.sha1(raw.encode()).hexdigest()[:8]}.json"
    path.write_text(raw, encoding="utf-8")       # full result kept outside the window
    digest = {
        "tool": tool,
        "rows": len(rows),
        "fields": sorted(rows[0]),
        "status_counts": dict(Counter(r["status"] for r in rows)),
        "amount_total": sum(r["amount"] for r in rows),
        "errors": [r["id"] for r in rows if r["status"] == "failed"][:keep],
        "sample": [{k: r[k] for k in fields} for r in rows[:keep]],
        "full_result": path.as_posix(),
        "hint": "call query_artifact(path, filter) for more rows",
    }
    return json.dumps(digest)


rows = [{"id": f"o{i}", "status": ["paid", "refunded", "failed"][i % 3], "amount": 10 + i,
         "customer": {"name": "x" * 20, "email": "x@example.com"}, "events": list(range(20))}
        for i in range(300)]
raw_chars, compact = len(json.dumps(rows)), compact_rows("search_orders", rows)
print(f"{raw_chars:,} chars -> {len(compact):,} chars")
print(compact)`,
      explanation:
        'The model rarely needs 300 raw rows. It needs the shape (fields), aggregates (counts, totals), the anomalies (failed ids) and a **pointer** to get more. Keep this logic in the tool wrapper so every call is compacted consistently. The compression here is roughly 100x; for logs and HTML pages it is often 100x+.',
      output:
        '61,300 chars -> ~560 chars   (digest length varies slightly with the hash)\n{"tool": "search_orders", "rows": 300, "fields": ["amount", "customer", "events", "id", "status"], "status_counts": {"paid": 100, "refunded": 100, "failed": 100}, "amount_total": 47850, "errors": ["o2", "o5", "o8"], "sample": [{"id": "o0", "status": "paid", "amount": 10}, {"id": "o1", "status": "refunded", "amount": 11}, {"id": "o2", "status": "failed", "amount": 12}], "full_result": "artifacts/search_orders-<hash>.json", "hint": "call query_artifact(path, filter) for more rows"}',
    },
  ],
  gotchas: [
    { title: '"Summarise this conversation"', body: 'An unstructured prompt produces a fluent paragraph that drops constraints, identifiers and unfinished work. Use a schema and a post-check against stored constraints.' },
    { title: 'Summarising exact values', body: 'Models paraphrase: `INV-2025-00042` becomes "the invoice", `$1,249.50` becomes "about $1,250". Keep exact values in structured state and re-inject them verbatim.' },
    { title: 'Summary drift', body: 'Re-summarising a summary every few turns erodes detail and can amplify an early mistake. Use hierarchical summaries and keep raw logs for drill-down.' },
    { title: 'Compacting the recent turns', body: 'The last few turns carry the most relevant detail and the exact phrasing of the user\'s latest request. Keep them verbatim; compact only the older span.' },
    { title: 'Breaking tool-call pairs', body: 'When trimming, never keep a tool result without its tool call (or the reverse); most APIs reject the request. Trim on turn boundaries (`start_on="human"` in LangChain\'s `trim_messages`).' },
  ],
  productionReality:
    '**Typical failures:** after an auto-compaction the agent redoes work it already finished, forgets a constraint, invents a file path that "sounds right", or loses the user\'s exact wording. Costs spike because compaction runs every turn once the threshold is hit.\n\n**How to diagnose:** log every compaction event with before/after token counts and the summary text. Build evals that run long tasks past the compaction point and check goal adherence, constraint violations and duplicated work. Measure compression ratio **and** task success together; a 50x ratio with a 10% drop in success is a regression, not a win.',
  tradeoffs: [
    { option: 'Trimming (drop old turns)', pros: 'Free, instant, no hallucinated summaries', cons: 'Everything dropped is gone, including early constraints', useWhen: 'Short chats; combine with pinned goal/constraints' },
    { option: 'Clearing old tool results', pros: 'Big savings, keeps reasoning trail; can re-fetch', cons: 'Model may need the detail again', useWhen: 'Tool-heavy agents (first thing to try)' },
    { option: 'Rolling summary', pros: 'Simple, keeps continuity', cons: 'Drift from repeated re-summarisation; extra LLM calls', useWhen: 'Long chats with moderate detail' },
    { option: 'Hierarchical summary', pros: 'Bounded drift, drill-down possible', cons: 'More complex; more state', useWhen: 'Very long agent runs, multi-session tasks' },
  ],
  interview: [
    { level: 'basic', q: 'How would you handle a conversation that is longer than the context window?', a: 'Keep the last few turns verbatim, compact older turns into a structured summary (goal, constraints, decisions, completed, open items), pin exact facts in app state and re-inject them, and store the full transcript outside so it can be retrieved if needed. Trigger compaction at a token threshold, well before the hard limit.' },
    { level: 'basic', q: 'What is the difference between trimming and summarising?', a: '**Trimming** drops old messages: zero cost and no distortion of what remains, but dropped information is lost. **Summarising** replaces them with a shorter version: keeps continuity but costs an LLM call and can lose or distort details. In practice: trim for short chats with pinned constraints; summarise (or clear old tool results) for long ones.' },
    { level: 'intermediate', q: 'How do you make sure a summary does not lose the user\'s constraints?', a: 'Do not rely on the summary alone. Store constraints and goal as structured state when they are first stated and re-inject them verbatim every call. Use a schema for the summary with explicit fields for constraints and open items, and run a post-check comparing the summary to stored constraints. Add eval cases that violate constraints only if they were forgotten.' },
    { level: 'intermediate', q: 'An API returns 5MB of JSON to your agent. What do you do?', a: 'Never append it raw. In the tool wrapper: filter to the needed fields, compute aggregates, include a small sample and all anomalies, store the full payload as an artifact, and return a digest with a pointer plus a query tool for drilling in. Make the digest size bounded (for example under 1k tokens) so tool output cannot blow the budget.' },
    { level: 'intermediate', q: 'What is summary drift and how do you limit it?', a: 'Each time you summarise an existing summary, small details are lost or distorted, and errors can compound. Limit it by summarising each raw span once, merging summaries hierarchically (so a detail is re-summarised a bounded number of times), keeping exact facts out of the summary, and keeping raw logs for drill-down.' },
    { level: 'intermediate', q: 'When should compaction trigger?', a: 'On a token threshold (say 60–80% of my budget, not the model limit), at task boundaries when a sub-task finishes, when tool results age past N steps, and before handoffs to sub-agents or new sessions. Too early wastes calls and nuance; too late means quality has already degraded.' },
    { level: 'advanced', q: 'How would you evaluate a compaction strategy?', a: 'With downstream task metrics, not summary quality alone. Build long-horizon tasks that cross the compaction point; measure task success, constraint violations, duplicated work (tools re-called), and factual accuracy of ids/numbers after compaction, plus tokens, latency and cost. Compare strategies (trim, clear, rolling, hierarchical) on the same tasks. Also run probes: after compaction, ask questions whose answers were only in the compacted span.' },
    { level: 'advanced', q: 'Claude Code (or a similar agent) auto-compacted and then started redoing finished work. What went wrong and how would you design around it?', a: 'The compacted summary lost the "completed" state or it was vague, so the agent re-derived the plan. Design around it by keeping progress in **durable artifacts** outside the conversation: a progress file or task list with done/pending status, git commits, test results. After compaction the agent re-reads those instead of trusting memory. You can also steer compaction with focus instructions (for example `/compact keep the task list and failing tests`).' },
    { level: 'advanced', q: 'Which content do you compact first in a tool-heavy agent?', a: 'Old tool results, because they are the largest and least likely to be needed verbatim, and they can be re-fetched. Replacing them with a one-line result plus a pointer often removes most of the tokens while keeping the reasoning trail intact. Only then summarise the model\'s own turns, and never the latest turns or pinned state.' },
  ],
  quiz: [
    { q: 'Which content should almost never be summarised?', options: ['Old tool outputs', 'Greetings and small talk', 'Exact ids, amounts and constraints', 'Abandoned reasoning paths'], answer: 2, explain: 'Exact values get paraphrased or invented; store and re-inject them verbatim.' },
    { q: 'What is the main advantage of hierarchical over simple rolling summaries?', options: ['Fewer tokens in the final prompt', 'Bounded re-summarisation (less drift) and drill-down', 'No LLM calls needed', 'Works without recent turns'], answer: 1, explain: 'Each detail is re-summarised a limited number of times and lower levels remain available.' },
    { q: 'Your agent gets a 300-row result. Best default?', options: ['Return a digest (counts, sample, anomalies) and store the full result with a pointer', 'Append it raw', 'Drop it', 'Ask the user to paste fewer rows'], answer: 0, explain: 'The digest keeps what the model needs; the full data is retrievable.' },
    { q: 'How should you judge whether a compaction strategy is good?', options: ['Highest compression ratio', 'Most fluent summary', 'Lowest number of LLM calls', 'Task success and constraint adherence at a lower token cost'], answer: 3, explain: 'Compression only matters if the agent still succeeds.' },
    { q: 'When trimming messages, what must you avoid?', options: ['Keeping the system message', 'Splitting a tool call from its tool result', 'Keeping recent turns', 'Counting tokens'], answer: 1, explain: 'APIs require tool results to follow their calls; trim on turn boundaries.' },
    { q: 'Good first target for compaction in a tool-heavy agent?', options: ['The system prompt', 'The latest user message', 'Old tool results', 'The pinned goal'], answer: 2, explain: 'Old tool results are big, rarely needed verbatim and can be re-fetched.' },
  ],
  cheatsheet: [
    { k: 'Order of attack', v: 'clear old tool results → compact tool outputs → summarise old turns' },
    { k: 'Keep verbatim', v: 'last k turns, goal, constraints, exact ids/numbers/paths' },
    { k: 'Summary schema', v: 'goal · constraints · decisions · completed · open items · key facts' },
    { k: 'Trigger', v: '60–80% of budget · task boundary · tool result age · before handoff' },
    { k: 'Rolling', v: '[summary] + [recent k]; simple, but drifts' },
    { k: 'Hierarchical', v: 'recent → L1 chunk summaries → L2 epoch summary' },
    { k: 'Tool digest', v: 'fields + aggregates + sample + anomalies + pointer' },
    { k: 'LangChain trim', v: 'trim_messages(msgs, max_tokens=, strategy="last", start_on="human", include_system=True)' },
    { k: 'Claude Code', v: '/compact [focus instructions] · auto-compact near limit · /context to inspect' },
    { k: 'Evaluate', v: 'task success + violations + duplicated work vs tokens saved' },
  ],
  commonWrongAnswers: [
    { wrong: '"Summarisation is lossless if the model is good."', right: 'All summarisation is lossy; protect what matters with schemas, pinned facts and evals.' },
    { wrong: '"Just summarise every turn to keep context minimal."', right: 'Over-compaction drifts and costs calls; keep recent turns verbatim and compact on triggers.' },
    { wrong: '"Big tool outputs are fine because the window is large."', right: 'They dominate tokens, cost and attention; digest them and store the full result outside.' },
  ],
  topicNotes: {
    'Summarizing history without losing goals':
      'Compact the older span into a **schema**: goal, constraints, decisions (with reasons), completed, open items and key facts. Keep the latest turns verbatim, and post-check the summary against constraints stored in app state. LangChain example for the cheap first step:\n\n```python\nfrom langchain_core.messages import trim_messages\nfrom langchain_core.messages.utils import count_tokens_approximately\nkept = trim_messages(msgs, max_tokens=4000, strategy="last", token_counter=count_tokens_approximately, include_system=True, start_on="human")\n```',
    'Compacting large tool outputs':
      'Do it in the tool wrapper before the result reaches the model: filter fields, aggregate, sample rows, include all anomalies, cap the digest size, and store the full payload with a pointer. For text pages or logs, extract only passages relevant to the current sub-goal.',
    'Rolling & hierarchical summaries':
      'A **rolling** summary folds turns that fall out of the recent window into one running summary. **Hierarchical** summaries create chunk-level summaries and periodically merge them into an epoch summary, which bounds drift and allows drilling back down. Use a cheap fast model for summarising.',
    'Preserving exact structured data':
      'Ids, amounts, dates, file paths, URLs and constraints should live in structured state (a dict, DB row, or task file), captured when they first appear, and be rendered verbatim every call. Summaries can reference them but must not be their only copy.',
    'Reduction vs information loss':
      'Every compaction trades tokens for risk. Measure both sides: tokens, latency and cost saved vs task success, constraint violations, duplicated work and factual errors after compaction. Prefer reversible reductions (pointers, stored raw logs) over irreversible ones.',
  },
  videos: [
    { id: 'FSBkTI1QuvY', topic: 'Summarizing history without losing goals', note: 'Short-term memory in LangGraph, including trimming and summarising message history.' },
    { id: 'lN5tLx2_7HQ', topic: 'Summarizing history without losing goals', note: 'Compaction in practice: /compact, auto-compact and /clear in Claude Code.' },
    { id: 'aZCU_wTXwfo', topic: 'Compacting large tool outputs', note: 'Using sub-agents so verbose exploration output never enters the main context.' },
  ],
  practice: {
    title: 'Make a long run survive compaction',
    steps: [
      'Create a 60-turn scripted conversation with a goal and three constraints stated early, plus several large tool outputs.',
      'Implement trimming, rolling summary and schema-guided compaction behind one interface.',
      'Wrap a tool so it returns a digest + artifact pointer instead of raw rows.',
      'After turn 60, probe: ask for the goal, each constraint, and two exact ids from early tool results.',
      'Tabulate tokens, cost and probe accuracy for each strategy.',
    ],
    stretch: ['Add a hierarchical layer and measure drift by checking how many exact facts survive after 200 turns.'],
  },
};
