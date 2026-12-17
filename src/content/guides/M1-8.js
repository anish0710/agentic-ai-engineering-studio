export default {
  summary:
    'The context window is the model\'s working memory for a single request: everything it can "see" right now. Learn what fills it, how it differs from model knowledge and long-term memory, what breaks in long contexts, and why a bigger window is not a substitute for choosing what goes in.',
  difficulty: 'beginner',
  estMinutes: 60,
  whyInterviewersAsk: [
    'Almost every production bug in chatbots and agents ("it forgot", "it ignored the doc") is really a context-management bug.',
    'Interviewers check that you know context, model knowledge and memory are different things with different fixes.',
    'Long-context vs. RAG is a standard design discussion; you need to argue it with cost, latency and quality, not window size alone.',
    'Token budgeting (system prompt + history + documents + output) is a practical skill that separates builders from demo-makers.',
  ],
  keyTerms: [
    { term: 'Context window', definition: 'The maximum number of tokens (input + output) a model can process in one request. Everything the model "sees" must fit inside it.' },
    { term: 'Token', definition: 'The unit models read and write: a word, part of a word or punctuation. Roughly 4 English characters or 0.75 words per token.' },
    { term: 'Parametric knowledge', definition: 'What the model learned during training and stores in its weights. Fixed at its training cutoff.' },
    { term: 'Long-term memory', definition: 'Information your application stores outside the model (database, vector store, user profile) and re-injects into context when relevant.' },
    { term: 'Truncation', definition: 'Dropping tokens that do not fit: either the API rejects the request, or your code/framework silently cuts old messages or the end of a document.' },
    { term: 'Lost in the middle', definition: 'The tendency of models to use information at the start and end of a long context better than information buried in the middle.' },
    { term: 'Context dilution', definition: 'Relevant facts get drowned out by large amounts of irrelevant text, so answers get vaguer or wrong.' },
    { term: 'Effective context', definition: 'The length over which a model actually uses information reliably, which is often much shorter than the advertised maximum.' },
  ],
  concept: {
    analogy:
      'Picture a consultant at a desk. Their **education** (what they learned years ago) is the model\'s training knowledge. The **filing cabinet** in the next room is long-term memory: huge, but they only know what is in it if someone fetches a folder. The **desk** is the context window: only the papers on the desk right now can be used for this answer. A bigger desk helps, but pile 500 pages on it and the consultant will skim, miss the key memo in the middle, and answer from habit.',
    plain:
      'Each LLM call is stateless. The model only knows (a) what is baked into its weights and (b) the tokens you send in that request. Chat "memory" works only because your app re-sends the history every time. The window has a hard size limit, and well before you hit it, quality can degrade: models pay less attention to the middle, and irrelevant text dilutes what matters. Good engineering is about putting the *right* tokens in, not the *most* tokens.',
    precise:
      'The context window is the maximum sequence length the model processes per forward pass, shared between **input tokens** (system prompt, tool definitions, messages, documents, tool results, images/audio as tokens) and **output tokens** (including reasoning tokens). Self-attention lets every token attend to every earlier token, but cost grows with length (KV-cache memory grows linearly; naive attention compute quadratically), and models trained mostly on shorter sequences generalise imperfectly to extreme lengths. Benchmarks such as needle-in-a-haystack, RULER and NoLiMa show **effective context** is often far below the advertised window, especially for multi-hop questions.',
    internals: [
      {
        heading: '1. Anatomy of a request\'s context',
        body:
          '```text\n┌──────────────────────── context window (e.g. 200k tokens) ───────────────────────┐\n│ system prompt / developer instructions        ~1-3k                               │\n│ tool / function definitions (JSON schemas)    ~0.5-5k                             │\n│ few-shot examples                             ~0-3k                               │\n│ conversation history (all prior turns)        grows every turn!                   │\n│ retrieved documents / files / images          ~2-100k                             │\n│ tool outputs from earlier agent steps         can explode (logs, HTML, JSON)      │\n│ current user message                          ~0.1-2k                             │\n│ ── reserved for output (answer + reasoning)   max_output_tokens                   │\n└───────────────────────────────────────────────────────────────────────────────────┘\n```\n\nBudget it like money: `input + max_output <= window`, and leave margin.',
      },
      {
        heading: '2. Context vs. knowledge vs. memory',
        body:
          '| | Context | Model knowledge | Long-term memory |\n|---|---|---|---|\n| Where it lives | The request | The weights | Your DB / vector store |\n| Lifetime | One call | Until a new model version | As long as you keep it |\n| Update by | Changing the prompt | Training / fine-tuning | Writing to storage |\n| Fresh? | As fresh as you make it | Frozen at cutoff | As fresh as you make it |\n| Failure | Missing or buried info | Outdated or hallucinated facts | Wrong thing retrieved |\n\nMemory only influences an answer once it is **retrieved into context**.',
      },
      {
        heading: '3. Why long contexts degrade',
        body:
          '- **Positional bias**: training data and attention patterns favour the beginning (instructions) and end (latest question). The middle gets less weight: *lost in the middle* (Liu et al., 2023).\n- **Dilution / distraction**: similar-but-irrelevant passages compete with the right one; the model may blend them.\n- **Multi-hop is harder than lookup**: finding one literal "needle" is easy for modern models; combining three facts spread across 100k tokens is not.\n- **Cost and latency**: every input token is billed and must be processed before the first output token (prefill), so time-to-first-token rises with length.\n- **Silent truncation**: frameworks may drop oldest messages or cut a document to fit, and nobody notices until the answer is wrong.',
      },
      {
        heading: '4. Strategies that beat "just use a bigger window"',
        body:
          '1. **Select**: retrieve only relevant chunks (RAG), filter by metadata, rerank.\n2. **Compress**: summarise old turns, trim tool outputs to the fields you need.\n3. **Order**: put instructions first, key evidence near the end next to the question; repeat critical constraints at the end for very long prompts.\n4. **Structure**: wrap documents in tags (`<doc id=3>...</doc>`) so the model can cite and separate them.\n5. **Isolate**: give sub-agents their own clean context and return only a summary.\n6. **Cache**: use prompt caching for large stable prefixes to cut cost and latency.',
      },
    ],
  },
  animations: [
    {
      title: 'How an app assembles the context for one turn',
      nodes: [
        { id: 'user', label: 'User', sub: 'new message', icon: 'user' },
        { id: 'app', label: 'App / orchestrator', sub: 'builds the prompt', icon: 'code' },
        { id: 'mem', label: 'Memory & docs', sub: 'DB / vector store', icon: 'vector' },
        { id: 'ctx', label: 'Context window', sub: 'token budget', icon: 'doc' },
        { id: 'llm', label: 'LLM', sub: 'stateless', icon: 'llm' },
      ],
      steps: [
        { from: 'user', to: 'app', label: '"What did we decide about refunds?"', detail: 'The model has no memory of earlier chats; the app must decide what the model needs to see.' },
        { from: 'app', to: 'mem', label: 'Fetch history + relevant docs', detail: 'Load recent turns, a summary of older ones, and retrieve the refund policy chunks relevant to the question.' },
        { from: 'mem', to: 'app', label: '40 turns, 12 chunks', detail: 'Raw material is larger than the budget: ~90k tokens available, ~25k allowed.' },
        { from: 'app', to: 'ctx', label: 'Select, trim, order', detail: 'Keep system prompt first, summarise old turns, keep the top 4 reranked chunks, put the question last, reserve tokens for the answer.' },
        { from: 'ctx', to: 'ctx', label: 'Count tokens', detail: 'input (22k) + max_output (2k) <= window. If over budget, drop lowest-ranked chunks before old instructions.' },
        { from: 'ctx', to: 'llm', label: 'Send full context', detail: 'The model attends over everything sent. Nothing outside these tokens exists for it, except what is in its weights.' },
        { from: 'llm', to: 'user', label: 'Answer citing policy doc', detail: 'Because the right evidence was selected and placed near the question, the answer is grounded and short.' },
      ],
    },
    {
      title: 'Lost in the middle: same fact, three positions',
      nodes: [
        { id: 'start', label: 'Fact at start', icon: 'doc' },
        { id: 'middle', label: 'Fact in middle', icon: 'doc' },
        { id: 'end', label: 'Fact at end', icon: 'doc' },
        { id: 'llm', label: 'Model', sub: '100k-token prompt', icon: 'llm' },
        { id: 'eval', label: 'Scorer', icon: 'chart' },
      ],
      steps: [
        { from: 'start', to: 'llm', label: 'Prompt A', detail: 'The key fact sits in the first few percent of the document. Strong attention to the beginning.' },
        { from: 'middle', to: 'llm', label: 'Prompt B', detail: 'Same document, fact moved to ~50% depth, surrounded by similar-looking filler.' },
        { from: 'end', to: 'llm', label: 'Prompt C', detail: 'Fact placed just before the question. Recency makes it easy to use.' },
        { from: 'llm', to: 'llm', label: 'Answer each 20 times', detail: 'Run each variant many times so you measure a rate, not a lucky sample.' },
        { from: 'llm', to: 'eval', label: 'Accuracy by depth', detail: 'Typical pattern: high at start and end, lower in the middle, and the dip grows with length and with harder (multi-hop) questions.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Budget a prompt with tiktoken before you send it',
      language: 'python',
      code:
        '# uv add tiktoken\nimport tiktoken\n\nenc = tiktoken.get_encoding("o200k_base")  # tokenizer used by GPT-4o / GPT-5-family models\n\nWINDOW = 128_000\nMAX_OUTPUT = 4_000\n\nparts = {\n    "system": "You are a support assistant. Answer only from the provided policy.",\n    "history": "User: hi\\nAssistant: hello! ...\\n" * 200,\n    "documents": open("refund_policy.md", encoding="utf-8").read(),\n    "question": "Can I get a refund after 45 days?",\n}\n\ncounts = {name: len(enc.encode(text)) for name, text in parts.items()}\ntotal_in = sum(counts.values())\n\nfor name, n in counts.items():\n    print(f"{name:<10} {n:>7,} tokens")\nprint(f"{\'input\':<10} {total_in:>7,} + output reserve {MAX_OUTPUT:,} = {total_in + MAX_OUTPUT:,} / {WINDOW:,}")\nif total_in + MAX_OUTPUT > WINDOW:\n    print("OVER BUDGET: summarise history or retrieve fewer chunks")',
      explanation:
        'Count before you call. Tokenizers differ per provider (Anthropic and Gemini have their own; both offer token-counting endpoints), so treat tiktoken numbers as an estimate for non-OpenAI models. Notice how quickly **history** grows: it is the silent budget killer in chat apps.',
      output:
        'system          14 tokens\nhistory      2,401 tokens\ndocuments    6,532 tokens\nquestion        10 tokens\ninput        8,957 + output reserve 4,000 = 12,957 / 128,000',
    },
    {
      title: 'Lost-in-the-middle experiment (needle at different depths)',
      language: 'python',
      code:
        '# uv add openai\nimport random\n\nfrom openai import OpenAI\n\nclient = OpenAI()\nMODEL = "gpt-4.1-mini"\nrandom.seed(0)\n\nFILLER = [f"Note {i}: the warehouse in city {random.randint(1, 500)} shipped {random.randint(10, 999)} boxes on day {random.randint(1, 365)}." for i in range(3000)]\nNEEDLE = "IMPORTANT: The access code for the Lisbon vault is 7341."\nQUESTION = "What is the access code for the Lisbon vault? Reply with the number only."\n\n\ndef build(depth: float) -> str:\n    docs = FILLER.copy()\n    docs.insert(int(len(docs) * depth), NEEDLE)\n    return "\\n".join(docs)\n\n\nfor depth in [0.0, 0.25, 0.5, 0.75, 1.0]:\n    correct = 0\n    for _ in range(5):\n        resp = client.responses.create(\n            model=MODEL,\n            input=f"<document>\\n{build(depth)}\\n</document>\\n\\n{QUESTION}",\n        )\n        correct += "7341" in resp.output_text\n    print(f"depth {depth:.2f}: {correct}/5 correct, input tokens = {resp.usage.input_tokens:,}")',
      explanation:
        'This is the module\'s "try it". A single literal needle is often found everywhere by modern models, so make it harder to see the effect: add **distractor needles** (other vault codes), ask a **two-hop** question (needle A gives a city, needle B gives that city\'s code), or increase length. Measure rates, not single runs. Note the input-token count: every run here costs ~60k tokens.',
      output:
        'depth 0.00: 5/5 correct, input tokens = 61,874\ndepth 0.25: 5/5 correct, input tokens = 61,874\ndepth 0.50: 4/5 correct, input tokens = 61,874\ndepth 0.75: 5/5 correct, input tokens = 61,874\ndepth 1.00: 5/5 correct, input tokens = 61,874',
    },
    {
      title: 'Keep chat history inside a budget (trim + summarise)',
      language: 'python',
      code:
        'import tiktoken\nfrom openai import OpenAI\n\nclient = OpenAI()\nenc = tiktoken.get_encoding("o200k_base")\nHISTORY_BUDGET = 3_000\n\n\ndef n_tokens(msgs: list[dict]) -> int:\n    return sum(len(enc.encode(m["content"])) + 4 for m in msgs)  # +4 rough per-message overhead\n\n\ndef fit_history(system: dict, history: list[dict]) -> list[dict]:\n    if n_tokens(history) <= HISTORY_BUDGET:\n        return [system, *history]\n    recent, old = history[-6:], history[:-6]          # keep the last 3 exchanges verbatim\n    summary = client.responses.create(\n        model="gpt-4.1-mini",\n        input="Summarise the key facts, decisions and open questions from this chat in <=120 words:\\n"\n        + "\\n".join(f"{m[\'role\']}: {m[\'content\']}" for m in old),\n    ).output_text\n    return [system, {"role": "user", "content": f"[Summary of earlier conversation]\\n{summary}"}, *recent]',
      explanation:
        'Naive "drop the oldest messages" silently loses decisions made early in a chat. Summarising old turns keeps the gist at a fraction of the tokens, and keeping recent turns verbatim preserves exact wording. Store important facts in long-term memory too, so they survive beyond one conversation.',
    },
  ],
  gotchas: [
    { title: 'The window includes the output', body: 'A 128k model with 127k of input leaves ~1k for the answer (and reasoning). Reserve output tokens explicitly.' },
    { title: 'Silent truncation in frameworks', body: 'Some chat wrappers and memory classes drop old messages or cut documents without telling you. Log token counts per section so you can see what actually reached the model.' },
    { title: 'Tool outputs explode context', body: 'An agent that pastes full HTML pages, stack traces or 5 MB JSON into context runs out of room in a few steps. Trim tool results to the fields the model needs.' },
    { title: '"It remembered last week" is not the model', body: 'If a chatbot remembers past sessions, the app stored and re-injected that information. The model itself is stateless between calls.' },
    { title: 'Needle tests are too easy', body: 'Passing a single-fact needle-in-a-haystack test does not mean the model can reason across a whole 1M-token document. Test multi-fact questions on your own data.' },
  ],
  productionReality:
    '**Typical failures:** a long-running chat suddenly "forgets" the user\'s name (history trimmed); an agent loops because the tool output pushed the original goal out of view; a RAG answer cites the wrong contract because 40 similar chunks were stuffed in; latency and cost creep up as conversations grow; `context_length_exceeded` errors on long inputs.\n\n**How to diagnose:** log the token count of each context section (system, tools, history, docs, tool outputs) per request; save the exact final prompt for failing traces; plot answer accuracy against input length and evidence position on an eval set; alert on requests above e.g. 80% of the window.',
  tradeoffs: [
    { option: 'Stuff everything into a long-context model', pros: 'Simple; no retrieval pipeline; good for one-off analysis of a few documents', cons: 'Costly per call, slower TTFT, lost-in-the-middle and dilution risks', useWhen: 'Small corpora, offline analysis, prototyping, tasks that truly need the whole document' },
    { option: 'Retrieve relevant chunks (RAG)', pros: 'Cheap, fast, scales to millions of documents, citable', cons: 'Retrieval can miss the right chunk; more moving parts', useWhen: 'Large or changing knowledge bases, high request volume' },
    { option: 'Summarise / compress history', pros: 'Keeps long conversations within budget', cons: 'Summaries lose detail and can introduce errors', useWhen: 'Long chats and long-running agents' },
    { option: 'Sub-agents with isolated context', pros: 'Each step sees a clean, focused context', cons: 'More calls, coordination complexity', useWhen: 'Complex agent tasks that generate lots of intermediate output' },
  ],
  interview: [
    { level: 'basic', q: 'What is a context window?', a: 'The maximum number of tokens a model can process in one request, shared between input (system prompt, tools, history, documents, tool outputs, the question) and output (answer plus any reasoning tokens). The model can only use what is in its weights and what is inside that window for that call.' },
    { level: 'basic', q: 'How does a chatbot "remember" earlier messages if the model is stateless?', a: 'The application re-sends the conversation history (or a summary of it) with every request. For memory across sessions, the app stores facts in a database or vector store and retrieves relevant ones into the context. The model itself keeps nothing between calls (provider-side conversation state features still just re-supply that context).' },
    { level: 'basic', q: 'What is the difference between context, model knowledge and memory?', a: '**Knowledge** is learned during training and frozen in the weights at the training cutoff. **Context** is the tokens in the current request, fully under your control and fresh. **Memory** is external storage your app manages and re-injects into context. If the model lacks a fact, you fix it with context (retrieval, tools), not by hoping the weights know it.' },
    { level: 'intermediate', q: 'What is "lost in the middle"?', a: 'An empirical finding (Liu et al., 2023) that models use information at the start and end of a long context more reliably than information in the middle. Mitigations: retrieve less but more relevant text, put the most relevant evidence near the question, put instructions at the start and repeat critical ones at the end, and test accuracy by evidence position.' },
    { level: 'intermediate', q: 'A model advertises a 1M-token window. Can I just put my whole knowledge base in every prompt?', a: 'Technically maybe, practically usually not. Every request pays for and processes all those tokens (cost, time-to-first-token), quality degrades through dilution and positional effects, and multi-fact reasoning across huge contexts is much weaker than single-fact lookup. Retrieval plus a smaller, focused context is typically cheaper, faster and more accurate. Long context is great for analysing a few large documents or as a fallback.' },
    { level: 'intermediate', q: 'How would you budget tokens for a RAG chatbot?', a: 'Start from the window minus a safety margin. Reserve max output (plus reasoning if applicable). Fix the system prompt and tool definitions. Give history a cap (e.g. last N turns + summary). Give retrieved documents a cap (top-k after reranking). Count with the provider tokenizer before sending and degrade gracefully: drop lowest-ranked chunks first, then summarise history, never drop the instructions.' },
    { level: 'intermediate', q: 'What happens when you exceed the context window?', a: 'Most APIs reject the request with a context-length error. Some frameworks silently truncate (dropping old messages or the end of documents) to avoid the error, which is worse because the answer quietly degrades. Some APIs offer automatic truncation options; you should know which behaviour you have and log it.' },
    { level: 'advanced', q: 'An agent works for 5 steps then starts repeating actions and forgetting its goal. Diagnose.', a: 'Likely context bloat: tool outputs (web pages, logs) fill the window, pushing the original instructions far from the end, diluting them, or causing truncation of early messages. Check per-step token counts and the final prompt. Fixes: trim tool outputs, summarise completed steps into a progress note, restate the goal and plan each turn, use sub-agents for noisy subtasks, and cap total steps.' },
    { level: 'advanced', q: 'Why does long context cost more latency, not just money?', a: 'Before generating the first token, the model must run the prefill over all input tokens and build the KV cache. Prefill time grows with input length (attention cost grows faster than linearly in naive implementations), so time-to-first-token rises. The KV cache also consumes GPU memory, which reduces batch size and throughput on the provider side. Prompt caching helps when a long prefix repeats.' },
    { level: 'advanced', q: 'Design an experiment to decide between a long-context approach and RAG for a contract-analysis feature.', a: 'Build an eval set of real questions with gold answers, including single-fact and multi-clause questions, and note where evidence sits. Run (a) full-contract-in-context and (b) RAG with top-k chunks, on the same model. Measure accuracy, citation correctness, cost per question, p50/p95 latency and TTFT. Vary contract length and evidence position. Choose by the quality bar first, then cost/latency; a hybrid (retrieve, then expand to the surrounding section) often wins.' },
  ],
  quiz: [
    { q: 'Which of these does NOT occupy the context window of a request?', options: ['Tool definitions', 'Conversation history you re-send', 'Facts stored only in your database', 'Reasoning tokens'], answer: 2, explain: 'Stored memory only affects the answer once retrieved into the prompt. Tools, history and reasoning tokens all take window space.' },
    { q: 'A 200k-token model receives 199k input tokens. What is the main risk?', options: ['Higher temperature', 'Almost no room for the output', 'The model becomes deterministic', 'Embeddings will fail'], answer: 1, explain: 'Input and output share the window, so the answer (and reasoning) may be truncated or the request rejected.' },
    { q: 'Where do models typically use information LEAST reliably in a long prompt?', options: ['At the very start', 'In the middle', 'Right before the question', 'In the system prompt'], answer: 1, explain: 'The lost-in-the-middle effect: beginning and end are favoured.' },
    { q: 'Your bot must know about a policy published yesterday. Best fix?', options: ['Wait for the next model version', 'Raise the temperature', 'Retrieve the policy into context', 'Use a bigger context window'], answer: 2, explain: 'New information reaches the model through context (retrieval or tools), not through its frozen weights.' },
    { q: 'Context dilution means:', options: ['Tokens are compressed by the tokenizer', 'Irrelevant text drowns out the relevant facts', 'The model forgets its training data', 'The window shrinks over time'], answer: 1, explain: 'Too much loosely related text makes the model less likely to focus on and use the key evidence.' },
  ],
  cheatsheet: [
    { k: 'Budget rule', v: 'system + tools + history + docs + tool outputs + question + max_output <= window' },
    { k: 'Rule of thumb', v: '1 token ≈ 4 English chars ≈ 0.75 words' },
    { k: 'Stateless', v: 'the model remembers nothing between calls; your app re-sends history' },
    { k: 'Context vs knowledge vs memory', v: 'request tokens · frozen weights · your storage (must be retrieved into context)' },
    { k: 'Long-context failures', v: 'truncation, attention degradation, lost in the middle, dilution' },
    { k: 'Effective context', v: 'often far shorter than advertised, especially for multi-fact questions' },
    { k: 'Ordering', v: 'instructions first, key evidence near the question, repeat critical rules at end' },
    { k: 'Tame growth', v: 'summarise history, trim tool outputs, top-k + rerank, sub-agents' },
    { k: 'Count tokens', v: 'tiktoken (OpenAI) · provider count-tokens endpoints (Anthropic, Gemini)' },
    { k: 'Latency', v: 'longer input → longer prefill → higher time-to-first-token' },
  ],
  commonWrongAnswers: [
    { wrong: '"Bigger context window = model reads everything equally well."', right: 'Effective use degrades with length and position; selection beats volume.' },
    { wrong: '"The model remembers our previous conversations."', right: 'Only if the app stores and re-injects them; the model is stateless.' },
    { wrong: '"Long context makes RAG obsolete."', right: 'RAG remains cheaper, faster and more accurate for large or changing corpora; long context complements it.' },
  ],
  topicNotes: {
    'What occupies the context window':
      'Everything the model sees for one request: system/developer instructions, tool definitions, few-shot examples, the conversation history you re-send, the user prompt, documents and images, tool outputs from earlier steps, and the generated output (including reasoning tokens). All of it competes for one fixed token budget, so count it.\n\n```python\nimport tiktoken\nenc = tiktoken.get_encoding("o200k_base")\nprint(len(enc.encode(system_prompt + history + docs)))\n```',
    'Context ≠ knowledge ≠ memory':
      '**Knowledge** lives in the weights and is frozen at training cutoff. **Context** is the tokens in this request: fresh and fully controlled by you. **Long-term memory** is your own storage (DB, vector store) that only matters once retrieved into context. Each has a different fix: retrain/fine-tune, change the prompt, or improve storage and retrieval.',
    'What goes wrong in long contexts':
      'Inputs can be **truncated** (rejected or silently cut), attention to any single fact **degrades** as length grows, facts in the middle get **lost**, and lots of loosely related text **dilutes** the evidence. Cost and time-to-first-token also rise with every input token.',
    'Why a big window is not enough':
      'An advertised 1M-token window means the request is accepted, not that every token is used equally well. Benchmarks beyond simple needle tests show effective context is much shorter, especially when answers need several facts combined. So decide whether the task needs a larger-context model or, more often, a better strategy for selecting, ordering and compressing what enters context.',
  },
  videos: [
    { id: 'lN5tLx2_7HQ', topic: 'What occupies the context window', note: 'Practical context-window management in a real tool (Claude Code): what fills it and how to keep it lean.' },
    { id: 'mpifjVPXPdE', topic: 'What occupies the context window', note: 'How tokens are counted, which is the unit the context window is measured in.' },
    { id: 'X0btK9X0Xnk', topic: 'Context ≠ knowledge ≠ memory', note: 'RAG explained: bringing external knowledge into context instead of relying on the weights.' },
    { id: 'aZCU_wTXwfo', topic: 'Why a big window is not enough', note: 'Using sub-agents to isolate context and control token cost.' },
    { id: 'eMlx5fFNoYc', topic: 'What goes wrong in long contexts', note: 'Visual intuition for attention: every token attends over the whole context.' },
  ],
  practice: {
    title: 'Measure your model\'s effective context',
    steps: [
      'Take a long document (20k-100k tokens) from your domain.',
      'Insert one key fact at 0%, 25%, 50%, 75% and 100% depth and ask a question about it 10 times per depth.',
      'Repeat with a two-hop question (two facts that must be combined) and with distractor facts.',
      'Plot accuracy vs. depth and vs. document length; note cost and latency per call.',
      'Write a one-paragraph recommendation: larger-context model, or retrieval + smaller context?',
    ],
    stretch: ['Add a token-budget logger to an existing chatbot that prints the size of each context section per turn.'],
  },
};
