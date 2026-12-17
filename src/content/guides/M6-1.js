export default {
  summary:
    'Treat the context window as a scarce, priced budget: understand why quality drops as inputs grow (context rot, lost-in-the-middle, distraction, conflicts), measure exactly what enters the window, and allocate tokens deliberately across instructions, history, retrieval, memory, tools and state.',
  difficulty: 'intermediate',
  estMinutes: 70,
  whyInterviewersAsk: [
    'Many "the model got dumber" incidents in RAG and agent systems are really context problems, and senior candidates are expected to diagnose them.',
    'Token growth is the hidden driver of cost and latency in multi-turn and agentic apps; interviewers want to see you reason about it numerically.',
    'Knowing lost-in-the-middle and context rot shows you understand that a 1M-token window is not 1M tokens of reliable attention.',
    'Being able to say "first I would dump and count the exact prompt" is a strong debugging signal.',
  ],
  keyTerms: [
    { term: 'Context window', definition: 'The maximum number of tokens (input + output) a model can process in one call. Everything the model "knows" about the current task must fit inside it.' },
    { term: 'Context budget', definition: 'Your own deliberate cap on how many tokens each part of the prompt may use, usually far below the model maximum.' },
    { term: 'Context rot', definition: 'The measured tendency of model accuracy to fall as input length grows, even when the task itself stays equally easy.' },
    { term: 'Lost-in-the-middle', definition: 'Models use information at the start and end of a long prompt better than information buried in the middle (a U-shaped accuracy curve).' },
    { term: 'Distractor', definition: 'Text that looks relevant but is not, pulling the model toward a wrong answer.' },
    { term: 'Context conflict', definition: 'Two pieces of context that disagree (old vs new policy, two tool results), leaving the model to guess which one wins.' },
    { term: 'Effective context length', definition: 'The length up to which a model still performs well on a task, usually much shorter than its advertised window.' },
    { term: 'Output reservation', definition: 'Tokens you must leave free for the answer (and reasoning tokens for thinking models); input + max output must fit the window.' },
  ],
  concept: {
    analogy:
      'Think of the context window as the **desk** of a very fast analyst, not their filing cabinet. They can only work with what is on the desk right now. Pile 400 pages on it and they still technically "have" everything, but they skim, miss the memo in the middle of the pile, and get confused when two memos disagree. A good assistant keeps the desk clean: the brief on top, only the relevant pages, and everything else in the cabinet where it can be fetched.',
    plain:
      'Every model call sees one flat sequence of tokens: system prompt, tool definitions, past messages, retrieved documents, tool results and your new question. More is not automatically better. Each extra token costs money, adds latency, and competes for the model\'s attention. So you treat the window like a budget: decide how much each part may spend, look at what is actually being sent, and cut what does not help the current decision.',
    precise:
      'A transformer computes attention over all tokens in the input, so the model\'s per-token "focus" is a finite resource spread over the whole sequence. Empirically (Liu et al., *Lost in the Middle*, 2023; NVIDIA RULER, 2024; Chroma *Context Rot*, 2025) accuracy degrades with input length, with position, with semantically similar distractors and with conflicting statements. Cost and time-to-first-token scale roughly linearly with input tokens (prefill), and in an agent loop the full history is resent every turn, so cumulative tokens grow roughly **quadratically** with the number of steps. Context engineering is the discipline of choosing the **smallest set of high-signal tokens** that maximises the chance of the desired output.',
    internals: [
      {
        heading: '1. Where the tokens actually go',
        body:
          'A typical agent request, sent in this order on every turn:\n\n| Section | Typical size | Changes per turn? |\n|---|---|---|\n| System prompt / instructions | 500–3,000 | Rarely |\n| Tool definitions (JSON schemas) | 100–400 **per tool** | Rarely |\n| Memory / user profile | 100–1,000 | Sometimes |\n| Retrieved documents | 1,000–20,000 | Every turn |\n| Conversation + tool-call history | grows without bound | Every turn |\n| Tool results (observations) | 0–50,000+ | Every turn |\n| Current user message | 10–500 | Every turn |\n\nThe surprise for most teams is that **history and tool results**, not the question, dominate after a few turns.',
      },
      {
        heading: '2. The four ways long context hurts quality',
        body:
          '- **Rot / dilution:** accuracy drops as total length grows, even on simple retrieval.\n- **Lost-in-the-middle:** facts in the middle of a long prompt are used less reliably than facts at the edges.\n- **Distraction:** near-miss passages (same topic, wrong answer) pull the model off course; this is worse than random noise.\n- **Confusion / conflict:** stale and fresh facts, or two tools disagreeing, with no signal about which is authoritative.\n\nA fifth, agent-specific failure is **context poisoning**: an early hallucination or error gets written into history and is then repeatedly re-read as if it were fact.',
      },
      {
        heading: '3. The economics: why it grows quadratically',
        body:
          'If each agent step adds ~2,000 tokens (tool call + result) and you resend everything, step *n* sends ~2,000·*n* tokens. Over 50 steps that is 2,000 · (1 + 2 + … + 50) ≈ **2.55M input tokens** for a single task. At $3 per million input tokens that is ~$7.65 for one run, and the last calls each take seconds just to prefill. Caching (M6.7) cuts the price of the stable prefix; context management cuts the tokens themselves.',
      },
      {
        heading: '4. A budget is a policy, not a number',
        body:
          'Start from the window and subtract the output reservation, then give each section a cap and a priority:\n\n```text\nwindow 200k, but target <= 40k for quality and cost\n  output reservation       8k  (answer + reasoning)\n  instructions             3k  (always present)\n  tool definitions         4k  (only tools for this step)\n  working state / plan     2k  (always present)\n  memory                   2k  (top-k relevant)\n  retrieval               12k  (top-k chunks, reranked)\n  history                  9k  (recent turns verbatim + summary)\n```\n\nWhen a section overflows, its **policy** decides what happens: drop lowest-ranked chunks, summarise older turns, or offload tool output to a file and keep a pointer.',
      },
    ],
  },
  animations: [
    {
      title: 'How an agent\'s context fills up turn by turn',
      nodes: [
        { id: 'user', label: 'User', sub: 'task', icon: 'user' },
        { id: 'harness', label: 'Harness', sub: 'assembles prompt', icon: 'code' },
        { id: 'window', label: 'Context window', sub: 'flat token sequence', icon: 'doc' },
        { id: 'llm', label: 'LLM', sub: 'attention over all tokens', icon: 'llm' },
        { id: 'tool', label: 'Tools', sub: 'search / API / DB', icon: 'tool' },
      ],
      steps: [
        { from: 'user', to: 'harness', label: 'Task arrives (80 tokens)', detail: 'The user asks the agent to investigate failing orders. The question itself is tiny.' },
        { from: 'harness', to: 'window', label: 'System + 25 tool schemas', detail: 'Before any work happens, instructions and tool definitions already take ~9k tokens.' },
        { from: 'window', to: 'llm', label: 'Turn 1: 9k tokens', detail: 'The model reads everything, decides to call search_orders.' },
        { from: 'llm', to: 'tool', label: 'search_orders()', detail: 'The tool returns 600 rows of raw JSON (~15k tokens).' },
        { from: 'tool', to: 'window', label: 'Append raw result', detail: 'A naive harness appends the full observation to history. The window is now ~24k tokens.' },
        { from: 'window', to: 'window', label: 'Turns 2..30 repeat', detail: 'Each step appends calls and results. By turn 30 the window is 150k+ tokens, the original goal sits in the middle, and old results contradict new ones.' },
        { from: 'window', to: 'llm', label: 'Turn 30: rot sets in', detail: 'Latency and cost per call are 15x turn 1, and the model starts repeating tool calls and forgetting constraints. This is a context problem, not a model problem.' },
      ],
    },
    {
      title: 'Diagnosing degradation: is it the context?',
      nodes: [
        { id: 'bug', label: 'Bad answer', icon: 'eye' },
        { id: 'dump', label: 'Dump exact prompt', sub: 'trace / log', icon: 'doc' },
        { id: 'count', label: 'Count by section', sub: 'tokens + %', icon: 'chart' },
        { id: 'ablate', label: 'Ablate & replay', sub: 'remove sections', icon: 'code' },
        { id: 'fix', label: 'Budget policy', icon: 'shield' },
      ],
      steps: [
        { from: 'bug', to: 'dump', label: 'Capture the real request', detail: 'Pull the exact messages, tools and parameters from your tracing (LangSmith, Langfuse, Phoenix, OpenTelemetry). Never debug from what you think was sent.' },
        { from: 'dump', to: 'count', label: 'Measure every section', detail: 'Count tokens for system, tools, memory, retrieval, history and tool results. Look for one section dominating.' },
        { from: 'count', to: 'count', label: 'Mark signal vs noise', detail: 'Was the needed fact present? Where was it positioned? Is there a stale or conflicting copy?' },
        { from: 'count', to: 'ablate', label: 'Replay with less', detail: 'Replay the same call with old history removed or retrieval cut to top-3. If the answer becomes correct, you have proven a context-management problem.' },
        { from: 'ablate', to: 'fix', label: 'Encode the fix as policy', detail: 'Set caps per section, summarise history, filter tool output, and add an eval case so it cannot regress.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Measure what actually enters the window (per-section token report)',
      language: 'python',
      code: `# uv add tiktoken
import json
import tiktoken

enc = tiktoken.get_encoding("o200k_base")  # tokenizer used by GPT-4o / GPT-4.1 family


def n_tokens(obj) -> int:
    text = obj if isinstance(obj, str) else json.dumps(obj)
    return len(enc.encode(text))


def context_report(sections: dict) -> None:
    counts = {name: n_tokens(value) for name, value in sections.items()}
    total = sum(counts.values())
    for name, c in sorted(counts.items(), key=lambda kv: -kv[1]):
        bar = "#" * int(40 * c / total)
        print(f"{name:<13}{c:>8,} tok {c / total:6.1%}  {bar}")
    print(f"{'TOTAL':<13}{total:>8,} tok")


# A realistic agent request after ~20 turns
system = "You are a support agent for Acme. Answer only from the provided docs. " * 25
tools = [
    {"name": f"tool_{i}", "description": "Look up an order by id and return its JSON record.",
     "input_schema": {"type": "object", "properties": {"order_id": {"type": "string"}}, "required": ["order_id"]}}
    for i in range(25)
]
history = [{"role": "user", "content": "Any update on order A1?"},
           {"role": "assistant", "content": "Checking the order system now."}] * 20
retrieved = ["Refunds are issued within 5 business days of approval. " * 20 for _ in range(6)]
tool_results = [json.dumps({"order_id": "A1", "events": [{"t": i, "status": "scan"} for i in range(400)]})]
question = "Why has order A1 not been refunded yet?"

context_report({"system": system, "tools": tools, "history": history,
                "retrieved": retrieved, "tool_results": tool_results, "question": question})`,
      explanation:
        'Always start debugging by **measuring**. Run this against the exact payload you send (pull it from your trace). In real agents you will usually see `tool_results` and `history` dwarf everything else, while the actual question is under 1%. Exact numbers depend on the tokenizer; use the provider\'s own counter for billing-accurate figures (next example).',
      output:
        '(approximate; exact counts vary by tokenizer version)\ntool_results    ~4,800 tok ~56%  ######################\ntools           ~1,500 tok ~17%  ######\nretrieved       ~1,350 tok ~16%  ######\nhistory           ~600 tok  ~7%  ##\nsystem            ~350 tok  ~4%  #\nquestion           ~10 tok  0.1%\nTOTAL           ~8,600 tok',
    },
    {
      title: 'Provider-accurate counts, including tools and system (Anthropic)',
      language: 'python',
      code: `# uv add anthropic   (needs ANTHROPIC_API_KEY)
import anthropic

client = anthropic.Anthropic()
MODEL = "claude-sonnet-4-5"

tools = [{
    "name": "get_order",
    "description": "Fetch one order by id.",
    "input_schema": {"type": "object", "properties": {"order_id": {"type": "string"}}, "required": ["order_id"]},
}]
system = "You are a support agent for Acme. Be concise."
messages = [{"role": "user", "content": "Why has order A1 not been refunded yet?"}]

full = client.messages.count_tokens(model=MODEL, system=system, tools=tools, messages=messages)
no_tools = client.messages.count_tokens(model=MODEL, system=system, messages=messages)

print("total input tokens:", full.input_tokens)
print("tool definitions cost:", full.input_tokens - no_tools.input_tokens)

# After a real call, the response tells you what you were billed for
resp = client.messages.create(model=MODEL, max_tokens=300, system=system, tools=tools, messages=messages)
print(resp.usage)  # input_tokens, output_tokens, cache_creation_input_tokens, cache_read_input_tokens`,
      explanation:
        '`messages.count_tokens` is free to call and counts exactly what the model will see, including the hidden tool-use system prompt the provider injects when tools are present. Diffing two counts is the easiest way to measure the cost of one section. OpenAI returns the same information in `response.usage` (`prompt_tokens` / `input_tokens` and `cached_tokens` details).',
      output: 'total input tokens: 6xx\ntool definitions cost: 4xx\nUsage(input_tokens=6xx, output_tokens=8x, cache_creation_input_tokens=0, cache_read_input_tokens=0, ...)',
    },
    {
      title: 'A budget allocator that enforces caps by priority',
      language: 'python',
      code: `from dataclasses import dataclass, field


@dataclass
class Section:
    name: str
    items: list[str]          # already ranked, best first
    cap: int                  # max tokens for this section
    priority: int             # lower = more important, never dropped first
    required: bool = False    # e.g. instructions, current goal


@dataclass
class Budget:
    window: int
    reserve_output: int
    sections: list[Section] = field(default_factory=list)

    def assemble(self, count) -> dict[str, list[str]]:
        available = self.window - self.reserve_output
        out: dict[str, list[str]] = {}
        for s in sorted(self.sections, key=lambda s: s.priority):
            kept, used = [], 0
            for item in s.items:
                t = count(item)
                if used + t > s.cap or t > available:
                    if s.required:
                        raise ValueError(f"required section {s.name} does not fit")
                    break
                kept.append(item)
                used += t
                available -= t
            out[s.name] = kept
            print(f"{s.name:<12} kept {len(kept)}/{len(s.items)} items, {used} tok")
        print("left unused:", available)
        return out


words = lambda text: len(text.split())  # stand-in counter; use tiktoken in practice
budget = Budget(window=4000, reserve_output=1000, sections=[
    Section("instructions", ["word " * 300], cap=400, priority=0, required=True),
    Section("state", ["goal and plan " * 50], cap=300, priority=1, required=True),
    Section("retrieval", ["chunk " * 250] * 10, cap=1500, priority=2),
    Section("history", ["turn " * 120] * 20, cap=800, priority=3),
])
budget.assemble(words)`,
      explanation:
        'The point is not this exact class but the **shape**: an output reservation, a cap per section, a priority order, and sections that are allowed to fail loudly if they do not fit. Lower-priority sections only get what is left. In production the "items" are already ranked (reranker scores, recency) so dropping from the tail drops the least useful content.',
      output:
        'instructions kept 1/1 items, 300 tok\nstate        kept 1/1 items, 200 tok\nretrieval    kept 6/10 items, 1500 tok\nhistory      kept 6/20 items, 720 tok\nleft unused: 280',
    },
  ],
  gotchas: [
    { title: '"It fits, so it is fine"', body: 'Fitting in the window is a hard limit, not a quality target. A 120k-token prompt that fits in a 200k window can still answer worse than a 15k one, and it will be slower and pricier on every turn.' },
    { title: 'Forgetting the output reservation', body: 'Input + `max_tokens` (and reasoning tokens for thinking models) must fit the window. Teams fill the input to the limit and then get truncated answers or context-length errors only on long conversations.' },
    { title: 'Counting with the wrong tokenizer', body: 'Different models tokenize differently, and providers add hidden tokens for tool schemas and chat formatting. Use the provider\'s count endpoint or the `usage` field for billing-accurate numbers; use `tiktoken` only as an estimate.' },
    { title: 'Tool schemas are invisible weight', body: 'Twenty verbose tools can cost 5–10k tokens before the user says anything. Because they are "configuration", nobody looks at them when debugging.' },
    { title: 'Debugging the template, not the request', body: 'The prompt template in your repo is not what the model saw. Retrieval, memory and history are injected at runtime. Always inspect the rendered request from a trace.' },
  ],
  productionReality:
    '**Typical symptoms:** quality is great in demos and worse after 20 turns; cost per conversation creeps up week over week; the agent repeats a tool call it already made; answers cite an old policy that was updated; p95 latency is dominated by long sessions.\n\n**How to diagnose:** log input tokens per call broken down by section, plot tokens against turn number, and keep the rendered prompt in your traces. Build an eval set of long conversations, not just single turns. When quality drops, replay the failing call with sections removed (ablation). If the answer improves, you have a context-management bug and the fix is a budget policy, not a bigger model.',
  tradeoffs: [
    { option: 'Keep everything', pros: 'Zero engineering, no information loss', cons: 'Rot, cost and latency grow every turn; hits the hard limit eventually', useWhen: 'Short, bounded conversations (under ~10 turns, small tool outputs)' },
    { option: 'Fixed caps per section', pros: 'Predictable cost and latency, easy to reason about', cons: 'Needs tuning; can drop something important when a section overflows', useWhen: 'Default for production chat and RAG' },
    { option: 'Dynamic budget per step', pros: 'Spends tokens where the current decision needs them', cons: 'More moving parts; harder to test', useWhen: 'Long-running agents with very different step types' },
  ],
  interview: [
    { level: 'basic', q: 'What is a context window, and why would you not just fill it?', a: 'It is the maximum number of tokens the model can process per call, input plus output. Filling it hurts in three ways: **quality** (accuracy degrades with length, information in the middle is used less, distractors and contradictions confuse the model), **cost** (you pay per input token on every call), and **latency** (prefill time grows with input length). So I treat the window as a budget and send the smallest set of high-signal tokens for the current decision.' },
    { level: 'basic', q: 'Explain lost-in-the-middle.', a: 'Research (Liu et al., 2023) showed that when the relevant fact is placed at different positions in a long context, accuracy is highest when it is near the start or the end and lowest in the middle, a U-shaped curve. Newer models are better but the effect has not disappeared. Practically: put instructions and the most relevant evidence at the edges, keep the prompt short, and do not bury the key document among twenty others.' },
    { level: 'basic', q: 'What is context rot?', a: 'The observation (popularised by Chroma\'s 2025 study across many frontier models) that performance degrades as input length increases, even on tasks that stay trivially easy, such as finding a single fact. It means advertised window size is not effective window size; you should measure your model on your task at your lengths.' },
    { level: 'intermediate', q: 'Your agent works well for the first 10 steps and then starts repeating tool calls and ignoring constraints. How do you debug it?', a: 'I suspect context first. 1) Pull the exact prompt for a failing step from tracing. 2) Count tokens per section; usually history and raw tool outputs dominate. 3) Check where the original goal and constraints sit: probably buried in the middle under 100k tokens of observations. 4) Replay that step with history compacted and tool outputs summarised. If behaviour recovers, the fix is context management: compaction, tool-output filtering, and keeping a short goal/plan block pinned near the end of the prompt.' },
    { level: 'intermediate', q: 'How would you allocate a budget for a RAG chatbot on a 128k model?', a: 'I would not aim for 128k. I would target maybe 15–25k for quality and cost: reserve output (2–4k), instructions (~1–2k, always), user profile/memory (~1k, top-k), retrieval (~8–12k, top 5–8 reranked chunks), history (~4–6k: last few turns verbatim plus a running summary). Then I would tune caps with evals: if recall@k is the bottleneck, give retrieval more; if multi-turn coherence fails, give history more.' },
    { level: 'intermediate', q: 'Why does agent cost grow faster than linearly with the number of steps?', a: 'Because each step resends the entire accumulated history. If every step adds roughly *k* tokens, step *n* sends about *k·n*, and the total over *N* steps is about *k·N²/2*. Fifty steps at 2k tokens per step is about 2.5M input tokens. Prompt caching reduces the price of the repeated prefix, but only compaction, offloading and filtering reduce the tokens.' },
    { level: 'intermediate', q: 'How do you know which parts of the context are signal and which are noise?', a: 'Empirically. Measure sections, then run ablations: remove or shrink one section at a time on an eval set and watch the metric. Check attribution too: which retrieved chunks were actually cited. Sections that can be cut without hurting quality are noise. Also look for duplicates (same document twice), stale versions, and tool results the model never referred to again.' },
    { level: 'advanced', q: 'A 1M-token model is available. A PM asks why we still need retrieval and summarisation. What do you say?', a: 'Three reasons. Quality: effective context is shorter than the advertised window, and rot, positional bias and distractors get worse as you add more. Cost and latency: we pay for and wait on every token on every call, and in a multi-turn product that multiplies. Control: retrieval and curated state give us provenance, freshness and permission filtering, which raw stuffing does not. Long context is great for one-off whole-document analysis; for a product, smaller curated context usually wins on all three axes. I would prove it with an eval comparing both.' },
    { level: 'advanced', q: 'What is context poisoning and how do you defend against it?', a: 'An error or hallucination enters the context, for example a wrong intermediate conclusion or a misleading tool result, and the model keeps re-reading it as established fact, compounding the mistake. Defences: keep provenance labels on content (tool output vs model claim vs verified fact), validate tool results, allow the harness to overwrite or delete wrong state rather than only appending, re-derive key facts from source when stakes are high, and start fresh contexts with a clean summary when a run goes off the rails.' },
    { level: 'advanced', q: 'How would you set up monitoring so context problems are caught before users complain?', a: 'Emit per-call metrics: input tokens by section, output tokens, cached tokens, turn index, latency and cost. Dashboard p50/p95 tokens per call and per session, alert on growth trends. Sample long sessions into an eval queue with an LLM judge checking goal adherence. Add regression evals with long multi-turn transcripts. Trace every request (OpenTelemetry GenAI conventions or LangSmith/Langfuse/Phoenix) with the rendered prompt so any bad answer can be replayed.' },
  ],
  quiz: [
    { q: 'A relevant fact is most likely to be missed when it is placed…', options: ['At the very start of the prompt', 'In the middle of a long prompt', 'At the very end of the prompt', 'In the system prompt'], answer: 1, explain: 'Lost-in-the-middle: models attend best to the edges of long inputs.' },
    { q: 'An agent adds ~2k tokens per step and resends full history. Total input tokens over N steps grow roughly…', options: ['Constant', 'Logarithmically', 'Linearly', 'Quadratically'], answer: 3, explain: 'Sum of 2k·n for n = 1..N is about k·N²: quadratic.' },
    { q: 'Which is the most reliable way to know what a model actually saw?', options: ['Read the prompt template in the repo', 'Ask the model to repeat its prompt', 'Inspect the rendered request in a trace and count tokens per section', 'Check the model card'], answer: 2, explain: 'Runtime injection (retrieval, memory, history, tools) means only the rendered request is the truth.' },
    { q: 'Which type of extra content usually hurts accuracy the most?', options: ['Random unrelated text', 'Semantically similar but wrong passages', 'Whitespace', 'A short system prompt'], answer: 1, explain: 'Near-miss distractors look relevant and actively pull the model toward wrong answers.' },
    { q: 'Why must you reserve part of the window?', options: ['For the output (and reasoning) tokens', 'For the provider\'s logging', 'For embeddings', 'You do not need to'], answer: 0, explain: 'Input + max output must fit; thinking models also consume reasoning tokens.' },
  ],
  cheatsheet: [
    { k: 'Golden rule', v: 'smallest set of high-signal tokens for THIS decision' },
    { k: 'Fit ≠ good', v: 'window size is a hard limit, not a quality target' },
    { k: 'Failure modes', v: 'rot · lost-in-the-middle · distraction · conflict · poisoning' },
    { k: 'Agent cost', v: 'resending history ⇒ total tokens ≈ k·N²/2' },
    { k: 'Debug step 1', v: 'dump the rendered prompt from a trace and count per section' },
    { k: 'Debug step 2', v: 'ablate a section and replay; if it fixes it, it is a context bug' },
    { k: 'Accurate counts', v: 'client.messages.count_tokens(...) / response.usage' },
    { k: 'Estimates', v: 'tiktoken.get_encoding("o200k_base")' },
    { k: 'Budget order', v: 'output reserve → instructions → state → tools → memory → retrieval → history' },
    { k: 'Positioning', v: 'key instructions + evidence at the edges, not the middle' },
  ],
  commonWrongAnswers: [
    { wrong: '"Just use a model with a bigger window."', right: 'Bigger windows raise the hard limit but not effective attention; cost, latency and rot still grow with every token.' },
    { wrong: '"The question is the biggest part of the prompt."', right: 'After a few turns, history, retrieval and tool outputs usually dominate; the question is often under 1%.' },
    { wrong: '"If the fact is in the context, the model will use it."', right: 'Presence is not use: position, distractors and conflicts all reduce the chance it is used correctly.' },
  ],
  topicNotes: {
    'Context as a budget':
      'The window is a limit, but your **budget** is a deliberate target well below it, chosen for quality, cost and latency. Every section must earn its tokens for the current decision. Think "what is the minimum the model needs to do this step well?" rather than "what else could I add?".',
    'Context rot & lost-in-the-middle':
      'Accuracy falls as input grows (**rot**), facts in the middle are used less than those at the edges (**lost-in-the-middle**), similar-but-wrong passages mislead (**distraction**), and disagreeing sources force guesses (**conflict**). Meanwhile tokens, cost and latency grow on every turn, quadratically in agent loops.',
    'Inspecting what actually enters':
      'Dump the rendered request from tracing and count tokens per section, then label each part as signal or noise. Use provider counters for accuracy:\n\n```python\nn = client.messages.count_tokens(model=MODEL, system=sys, tools=tools, messages=msgs).input_tokens\n```\n\nAblation (remove a section, replay, compare) proves what matters.',
    'Allocating the budget':
      'Reserve output first, then give each section a cap and priority: instructions and current state are required; tools only for this step; memory and retrieval top-k; history as recent turns plus a summary. Tune the caps with evals rather than intuition, and decide in advance what happens when a section overflows (drop, summarise or offload).',
  },
  videos: [
    { id: 'lN5tLx2_7HQ', topic: 'Context as a budget', note: 'Watching and managing a real agent\'s context window in Claude Code (/context, /compact, /clear).' },
    { id: 'mpifjVPXPdE', topic: 'Inspecting what actually enters', note: 'How LLM token counting works and how to measure it in traces.' },
    { id: 'DcPKJrOF9Wo', topic: 'Context as a budget', note: 'Why the model only "knows" what is resent in the window each call.' },
    { id: '7xTGNNLPyMI', topic: 'Context as a budget', note: 'Karpathy on the context window as the model\'s working memory.' },
  ],
  practice: {
    title: 'Profile and budget a real conversation',
    steps: [
      'Take a chatbot or agent from an earlier level and log the full rendered request for every call in a 30-turn session.',
      'Write a per-section token report (system, tools, memory, retrieval, history, tool results) and plot total tokens vs turn number.',
      'Insert a key constraint at turn 1 and test at turn 30 whether the model still honours it.',
      'Run an ablation: replay turn 30 with history cut to the last 4 turns. Compare answer quality, tokens and latency.',
      'Write a budget table (caps + priority + overflow policy per section) and implement it as a function.',
    ],
    stretch: ['Run a needle-in-a-haystack test on your own data: place the needle at 10%, 50% and 90% depth at three total lengths and chart accuracy.'],
  },
};
