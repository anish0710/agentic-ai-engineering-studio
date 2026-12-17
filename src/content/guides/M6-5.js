export default {
  summary:
    'Choose the right strategy for very long documents, conversations and agent runs: understand why million-token windows do not remove context problems, counter lost-in-the-middle with positioning and restructuring, and pick between full stuffing, retrieval, summarisation, hierarchical context and selective loading based on the question.',
  difficulty: 'advanced',
  estMinutes: 60,
  whyInterviewersAsk: [
    '"Why do we still need RAG if models have 1M-token windows?" is now one of the most common GenAI interview questions.',
    'It tests whether you can match strategy to query type (local lookup vs global synthesis) instead of applying one pattern everywhere.',
    'Cost and latency arguments with real numbers separate engineers who have shipped from those who have only prototyped.',
    'Knowing positional tricks and benchmarks (needle-in-a-haystack, RULER) shows depth beyond tutorials.',
  ],
  keyTerms: [
    { term: 'Full-context stuffing', definition: 'Putting the entire document, corpus or history into one prompt.' },
    { term: 'Retrieval-over-history', definition: 'Indexing past conversation or agent steps and retrieving only the relevant ones for the current turn.' },
    { term: 'Map-reduce', definition: 'Process chunks independently (map), then combine the partial results (reduce). Used for summarising or answering global questions over huge inputs.' },
    { term: 'Hierarchical context', definition: 'A tree of summaries (document → section → chunk) that lets the model start broad and drill down.' },
    { term: 'Selective loading', definition: 'Giving the model an index or table of contents and tools to load only the parts it decides it needs.' },
    { term: 'Needle-in-a-haystack (NIAH)', definition: 'A test that hides a fact at different depths in a long context to measure retrieval by position and length.' },
    { term: 'Local vs global question', definition: 'Local: answer lives in a few passages ("what is the notice period?"). Global: needs the whole input ("what are the main themes?").' },
    { term: 'Prefill latency', definition: 'Time the model spends processing input tokens before producing the first output token; grows with input length.' },
  ],
  concept: {
    analogy:
      'A huge context window is like a **giant warehouse with no shelving**. Yes, everything fits, and you can technically find anything, but walking past every box each time you need a screwdriver is slow and you will sometimes grab the wrong one. Good strategies add a catalogue (retrieval), labelled aisles (hierarchy), summary sheets on each aisle (summaries), and a rule to bring only the boxes you need to the workbench (selective loading).',
    plain:
      'Even when everything fits, quality, speed and cost still get worse as you add tokens. So for long material, decide based on the question. If the answer is in a few places, retrieve those places. If the question needs the whole thing, summarise it in pieces and combine, or give the model a table of contents and let it load sections. Use full stuffing only when the input is moderate in size, the task needs global view, and you have checked quality with evals.',
    precise:
      'Long-context performance depends on input length, information position and distractor density; long-context benchmarks (RULER, NoLiMa, Chroma\'s context-rot study) show effective length well below advertised limits, especially for multi-hop reasoning and when the needle is not a literal string match. Costs are linear in input tokens per call and prefill latency grows with length. Strategies trade **recall** (did the relevant information get in?) against **precision** (how much noise came with it) and **cost**: stuffing maximises recall and minimises precision; retrieval maximises precision at the risk of recall misses; hierarchical/map-reduce and selective loading sit in between and suit global questions.',
    internals: [
      {
        heading: '1. Why big windows do not solve it',
        body:
          '- **Quality:** accuracy falls with length and with similar distractors; multi-hop reasoning degrades much faster than simple lookup.\n- **Position:** facts in the middle are still used less reliably.\n- **Cost:** 800k input tokens at $3/M is $2.40 **per question**; a chat that resends it ten times costs $24.\n- **Latency:** prefill of hundreds of thousands of tokens takes many seconds before the first token streams.\n- **Control:** stuffing bypasses permission filtering, freshness rules and citation tracking that retrieval gives you.\n\nLong windows are excellent for **one-off whole-document analysis** and for reducing chunking errors, but they are not a free replacement for curation.',
      },
      {
        heading: '2. Managing lost-in-the-middle',
        body:
          '1. **Shrink first:** fewer, better passages beat clever ordering of many.\n2. **Position:** instructions at the top, the most relevant evidence at the **edges**, the question at the **end** (Anthropic recommends putting long documents above the query).\n3. **Reorder:** with ranked chunks, place the best at the start and end and the weakest in the middle (LangChain\'s `LongContextReorder` does this).\n4. **Restructure:** wrap each document in tags with ids and titles, add a short table of contents, and ask the model to first quote the relevant passages, then answer.\n5. **Split the task:** ask multiple focused questions instead of one giant one.',
      },
      {
        heading: '3. Strategy comparison',
        body:
          '| Strategy | Best for | Weakness | Cost/latency |\n|---|---|---|---|\n| Full stuffing | Moderate inputs, global questions, one-off analysis | Rot, distractors, price per call | High |\n| Retrieval (RAG / over history) | Local lookups, large or changing corpora | Misses multi-hop or global questions | Low |\n| Summarisation (map-reduce) | Global synthesis over huge inputs | Loses details; many calls | Medium, parallel |\n| Hierarchical context | Long structured docs, drill-down | Build/maintain the tree | Low per query |\n| Selective loading (TOC + tools) | Codebases, manuals, agent exploration | Model may not load what it needs | Variable |\n\nHybrids are common: summary of the whole document **plus** retrieved passages for detail.',
      },
      {
        heading: '4. More context or better context?',
        body:
          'Give **more** context when: the question is global, the input is moderately sized, retrieval recall is poor (answers spread across many sections), or you need the model to notice cross-references. Give **better (less)** context when: the question is local, the corpus is large or changing, the same context would be resent many times, latency matters, or permissions and citations matter.\n\nDecide with an eval: run the same question set under both, compare accuracy, tokens, p95 latency and cost.',
      },
    ],
  },
  animations: [
    {
      title: 'Routing a question over a 600-page document',
      nodes: [
        { id: 'q', label: 'Question', icon: 'user' },
        { id: 'router', label: 'Strategy router', sub: 'local or global?', icon: 'agent' },
        { id: 'index', label: 'Index', sub: 'chunks + TOC + summaries', icon: 'vector' },
        { id: 'map', label: 'Map workers', sub: 'parallel chunk calls', icon: 'llm' },
        { id: 'answer', label: 'Answer LLM', sub: 'small, ordered context', icon: 'brain' },
      ],
      steps: [
        { from: 'q', to: 'router', label: '"What is the termination notice period?"', detail: 'The router (rules or a cheap classifier) labels this a local lookup.' },
        { from: 'router', to: 'index', label: 'Retrieve top-6 passages', detail: 'Hybrid search + rerank finds the clause and two cross-referenced definitions (~3k tokens instead of 450k).' },
        { from: 'index', to: 'answer', label: 'Reordered evidence', detail: 'Best passage at the end next to the question, second-best at the start; weaker ones in the middle.' },
        { from: 'q', to: 'router', label: '"What are the main risks across the whole contract?"', detail: 'A second question is labelled global: no single passage contains the answer.' },
        { from: 'router', to: 'map', label: 'Map over sections', detail: 'Each of 40 sections is analysed in parallel for risks, producing short structured notes with section ids.' },
        { from: 'map', to: 'answer', label: 'Reduce notes', detail: 'The 40 notes (~8k tokens) are merged into a ranked risk list with citations.' },
        { from: 'answer', to: 'answer', label: 'Cite and verify', detail: 'Answers cite section ids so a user (or a checker) can verify against the source.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Reorder ranked chunks so the best sit at the edges',
      language: 'python',
      code: `def edge_reorder(ranked: list[str]) -> list[str]:
    """ranked: best first. Returns best at the END, 2nd best at the START, weakest in the middle.
    Same algorithm as LangChain's LongContextReorder."""
    out: list[str] = []
    for i, item in enumerate(reversed(ranked)):
        if i % 2 == 1:
            out.append(item)
        else:
            out.insert(0, item)
    return out


ranked = ["d1", "d2", "d3", "d4", "d5", "d6"]   # d1 = most relevant
print(edge_reorder(ranked))

# Build the prompt: documents first, question last
docs = {"d1": "Termination requires 60 days written notice.", "d2": "Notice means written notice by email."}
blocks = "".join(f'<document id="{i}">{docs.get(i, "...")}</document>' for i in edge_reorder(ranked))
prompt = f"<documents>{blocks}</documents>\\nFirst quote the relevant passages, then answer.\\n<question>What is the notice period?</question>"`,
      explanation:
        'With the best chunk last (right before the question) and the second-best first, the weakest material lands in the middle where attention is weakest. Pair this with "quote first, then answer", which makes the model locate evidence before reasoning. Reordering helps at the margin; cutting to fewer, better chunks helps more.',
      output: "['d2', 'd4', 'd6', 'd5', 'd3', 'd1']",
    },
    {
      title: 'A simple strategy router',
      language: 'python',
      code: `def choose_strategy(doc_tokens: int, question_kind: str, resend_count: int = 1,
                    budget: int = 30_000, window: int = 200_000) -> str:
    """question_kind: 'local' (answer in a few places) or 'global' (needs the whole input)."""
    if doc_tokens <= budget:
        return "stuff (small enough)"
    if question_kind == "local":
        return "retrieve top-k + rerank + edge-reorder"
    if doc_tokens <= window // 2 and resend_count == 1:
        return "stuff long context (one-off; confirm with evals)"
    return "map-reduce / hierarchical summaries + retrieval for detail"


cases = [
    (12_000, "global", 1),    # a 30-page report
    (450_000, "local", 1),    # contract lookup
    (90_000, "global", 1),    # one-off summary of a book chapter
    (90_000, "global", 20),   # same doc, but asked about in a 20-turn chat
    (2_000_000, "global", 1), # a whole wiki
]
for tokens, kind, resends in cases:
    print(f"{tokens:>9,} tok  {kind:<6} x{resends:<3} -> {choose_strategy(tokens, kind, resends)}")`,
      explanation:
        'Real routers add more signals (latency SLO, permissions, freshness), but the core inputs are **size**, **question kind** and **how often the context would be resent**. Note case 4: the same 90k document is fine to stuff once, but in a 20-turn chat you would resend ~1.8M tokens, so build summaries and retrieve instead (or at least cache it, M6.7).',
      output:
        '   12,000 tok  global x1   -> stuff (small enough)\n  450,000 tok  local  x1   -> retrieve top-k + rerank + edge-reorder\n   90,000 tok  global x1   -> stuff long context (one-off; confirm with evals)\n   90,000 tok  global x20  -> map-reduce / hierarchical summaries + retrieval for detail\n2,000,000 tok  global x1   -> map-reduce / hierarchical summaries + retrieval for detail',
    },
    {
      title: 'Map-reduce over a long document (parallel, cited)',
      language: 'python',
      code: `# uv add openai   (needs OPENAI_API_KEY)
import asyncio
from openai import AsyncOpenAI

client = AsyncOpenAI()
MODEL = "gpt-4.1-mini"


def chunk(text: str, size: int = 12_000) -> list[str]:
    return [text[i:i + size] for i in range(0, len(text), size)]  # use a token-aware splitter in prod


async def map_one(i: int, part: str, question: str, sem: asyncio.Semaphore) -> str:
    async with sem:
        r = await client.chat.completions.create(model=MODEL, messages=[
            {"role": "system", "content": "Extract only information relevant to the question. "
                                          "Cite as [part N]. If nothing is relevant reply NONE."},
            {"role": "user", "content": f"<part n=\\"{i}\\">{part}</part>\\n<question>{question}</question>"},
        ])
        return r.choices[0].message.content


async def map_reduce(text: str, question: str) -> str:
    sem = asyncio.Semaphore(8)  # respect rate limits
    notes = await asyncio.gather(*(map_one(i, p, question, sem) for i, p in enumerate(chunk(text))))
    useful = [n for n in notes if n.strip() != "NONE"]
    r = await client.chat.completions.create(model=MODEL, messages=[
        {"role": "system", "content": "Combine the notes into one answer. Keep the [part N] citations."},
        {"role": "user", "content": "\\n\\n".join(useful) + f"\\n\\n<question>{question}</question>"},
    ])
    return r.choices[0].message.content


text = open("contract.txt", encoding="utf-8").read()
print(asyncio.run(map_reduce(text, "List the main risks for the buyer.")))`,
      explanation:
        'Each map call sees one small, focused chunk (no lost-in-the-middle) and runs in parallel, so wall-clock time is about one map call plus one reduce call. Dropping `NONE` notes is selective loading in action. For very large inputs, add another reduce level (hierarchical). The weakness: cross-chunk reasoning, so overlap chunks or add a final retrieval pass for details.',
      output: '1. Uncapped indemnity for IP claims [part 7]\n2. Auto-renewal with 90-day notice [part 2]\n3. ...',
    },
  ],
  gotchas: [
    { title: 'Trusting needle-in-a-haystack scores', body: 'Vendors report near-perfect NIAH results, but literal single-fact lookup is the easiest case. Multi-hop, paraphrased or reasoning-heavy questions degrade much earlier. Test your own task.' },
    { title: 'Stuffing in a multi-turn chat', body: 'A 200k-token document resent on every turn multiplies cost and latency by the number of turns. At minimum cache it; usually summarise and retrieve.' },
    { title: 'Using RAG for global questions', body: '"Summarise the main themes" cannot be answered from top-5 chunks. Route global questions to map-reduce or hierarchical summaries.' },
    { title: 'Question before the documents', body: 'With long inputs, putting the question at the top and 100k tokens of documents after it hurts. Put long material first and the question last.' },
  ],
  productionReality:
    '**Typical failures:** a "just use the 1M model" prototype works in demos and then costs dollars per question with 20-second time-to-first-token; RAG answers to "overall" questions are confidently partial; long-context answers miss a clause in the middle of a contract.\n\n**How to diagnose:** classify your real queries into local vs global, build an eval set for each, and run strategies side by side, recording accuracy, input tokens, p95 latency and cost. Run a position test (needle at 10/50/90% depth) on your own documents and model.',
  tradeoffs: [
    { option: 'Full stuffing', pros: 'Highest recall, no retrieval pipeline', cons: 'Rot, cost, latency; no permission filtering', useWhen: 'One-off analysis of moderate inputs, verified by evals' },
    { option: 'Retrieval', pros: 'Cheap, fast, citable, fresh', cons: 'Recall misses; weak on global questions', useWhen: 'Local lookups over large or changing corpora' },
    { option: 'Map-reduce / hierarchical', pros: 'Handles any size; parallel; good for global questions', cons: 'Many calls; loses cross-chunk links', useWhen: 'Summaries and themes over huge inputs' },
    { option: 'Selective loading', pros: 'Model loads what it needs; small window', cons: 'Depends on model choosing well; more steps', useWhen: 'Codebases, manuals, exploratory agents' },
  ],
  interview: [
    { level: 'basic', q: 'Models now have million-token windows. Why do we still need RAG?', a: 'Because fitting is not the same as using well. Accuracy degrades with length and distractors and is positional; cost is per token per call, so resending a big corpus is expensive; prefill latency grows with input size; and retrieval gives freshness, permission filtering and citations. Long context is great for one-off whole-document tasks, and it makes chunking less fragile, but for most products retrieval (or hybrid) wins on quality, cost and latency.' },
    { level: 'basic', q: 'What is the difference between a local and a global question, and why does it matter?', a: 'A local question\'s answer lives in a few passages (notice period); a global question needs the whole input (main themes, all risks). Retrieval is great for local and poor for global; global questions need summarisation (map-reduce/hierarchical) or full-context reading. So I route by question type.' },
    { level: 'intermediate', q: 'How do you mitigate lost-in-the-middle in a RAG prompt?', a: 'First reduce: rerank and keep fewer, better passages. Then position: instructions on top, documents next, question last; put the best passage nearest the question and the second-best at the start (edge reordering). Structure with tagged documents and ids, and ask the model to quote relevant passages before answering.' },
    { level: 'intermediate', q: 'Compare map-reduce and full-context stuffing for summarising a 500-page book.', a: 'Stuffing (if it fits) sees cross-chapter links and is one call, but is expensive, slow, and prone to skipping middle chapters. Map-reduce summarises each chapter in parallel with focused attention, then combines; cheaper per call, scalable to any size and easy to cite, but can lose cross-chapter themes. A good compromise is hierarchical: chapter summaries, then a book summary, with retrieval for details.' },
    { level: 'intermediate', q: 'How would you handle a 300-turn support conversation?', a: 'Keep recent turns verbatim, keep a rolling or hierarchical summary of older turns, pin structured facts (account id, order ids, the customer\'s issue), and index all past turns for **retrieval-over-history** so the model can pull an exact earlier message when needed. Never resend all 300 turns.' },
    { level: 'advanced', q: 'Design an evaluation to decide between long-context and RAG for a legal-document product.', a: 'Collect real questions, label them local/global/multi-hop, and get gold answers with cited clauses. Run variants: full stuffing, RAG top-k (several k), hybrid (summary + RAG). Measure answer accuracy (LLM judge + spot human review), citation correctness, recall of required clauses, input tokens, p95 TTFT and cost per question. Add position probes by moving key clauses. Choose per question type and possibly route.' },
    { level: 'advanced', q: 'What is selective loading and when is it better than retrieval?', a: 'You give the model a map (table of contents, file tree, section summaries) and tools to open specific parts, so it navigates like a human expert. It is better when relevance is hard to express as a single query: code changes that touch several files, manuals with cross-references, multi-hop investigation. Cost is more steps and the risk that it does not open the right section, so you give it good indexes and search tools as well.' },
    { level: 'advanced', q: 'A long-context answer missed a clause on page 212 of 400. How do you debug it?', a: 'Reproduce with the exact prompt. Test position: move the clause to the start or end; if found, it is a positional/attention problem. Test distractors: are there similar clauses elsewhere? Test reduction: retrieve the top sections and ask again. Fixes: route such questions to retrieval or map-reduce, add a quote-first step, or split the document. Add the case to evals.' },
  ],
  quiz: [
    { q: 'Which question is best served by retrieval rather than full stuffing?', options: ['"What are the overall themes of this book?"', '"What is the termination notice period?"', '"Summarise every chapter"', '"Compare the tone of all sections"'], answer: 1, explain: 'A local lookup: the answer lives in a few passages.' },
    { q: 'With edge reordering of ranked chunks [d1..d4] (best first), where does d1 go?', options: ['First', 'Middle', 'Last, next to the question', 'It is dropped'], answer: 2, explain: 'The best chunk goes last (nearest the question), the second-best first.' },
    { q: 'Main reason stuffing a 200k document into a 20-turn chat is a bad idea?', options: ['The model cannot read it', 'It breaks streaming', 'Tokenizers fail on long input', 'It is resent every turn, multiplying cost and latency'], answer: 3, explain: 'Costs and prefill latency scale with tokens on every call.' },
    { q: 'Which strategy suits "list all risks in this 900-page contract"?', options: ['Map-reduce or hierarchical summarisation', 'Top-3 retrieval', 'Only the first 50 pages', 'A bigger temperature'], answer: 0, explain: 'A global question over a huge input needs coverage of every section.' },
    { q: 'What do NIAH results tell you?', options: ['Real multi-hop performance', 'Literal single-fact retrieval by position and length', 'Cost per token', 'Hallucination rate'], answer: 1, explain: 'NIAH tests easy lookup; harder tasks degrade sooner.' },
  ],
  cheatsheet: [
    { k: 'Big window', v: 'raises the limit, not the effective attention; cost/latency still linear per call' },
    { k: 'Route by', v: 'question kind (local/global) · size · resend count · latency · permissions' },
    { k: 'Local', v: 'retrieve + rerank + edge-reorder' },
    { k: 'Global', v: 'map-reduce / hierarchical summaries (+ retrieval for detail)' },
    { k: 'Layout', v: 'instructions → long docs → question last' },
    { k: 'Edge reorder', v: 'best last, 2nd best first, weakest middle (LongContextReorder)' },
    { k: 'Quote first', v: 'ask the model to extract relevant passages, then answer' },
    { k: 'History', v: 'recent verbatim + summary + retrieval-over-history' },
    { k: 'Selective loading', v: 'TOC / file tree + open/search tools' },
    { k: 'Decide with', v: 'side-by-side evals: accuracy, tokens, p95 TTFT, cost' },
  ],
  commonWrongAnswers: [
    { wrong: '"RAG is obsolete now that windows are huge."', right: 'Retrieval still wins on cost, latency, freshness, permissions and often accuracy; long context complements it.' },
    { wrong: '"Long-context models pass needle-in-a-haystack, so they read everything perfectly."', right: 'NIAH measures the easiest case; multi-hop and paraphrased questions degrade much earlier.' },
    { wrong: '"Use the same RAG pipeline for every question."', right: 'Global questions need summarisation or full reading; route by question type.' },
  ],
  topicNotes: {
    'Why big windows do not solve it':
      'Bigger windows raise the hard limit, but accuracy still drops with length, position and distractors, especially for multi-hop reasoning. Every call pays for and waits on every token, and stuffing bypasses permission filtering, freshness and citation control. Use long context for one-off whole-document work, verified with evals.',
    'Managing lost-in-the-middle':
      'Reduce first, then position: instructions top, long documents next, question last; put the best evidence next to the question and the second-best at the start (edge reordering). Tag documents with ids, add a TOC, and ask the model to quote relevant passages before answering.',
    'Stuffing vs retrieval vs summarization':
      '**Stuffing:** max recall, high cost, rot risk. **Retrieval:** precise and cheap, weak on global questions. **Summarisation (map-reduce):** scales to any size, loses detail. **Hierarchical:** tree of summaries with drill-down. **Selective loading:** TOC + tools so the model opens only what it needs. Hybrids are common.',
    'More context or better context':
      'More context for global questions, moderate inputs, poor retrieval recall or heavy cross-referencing. Better (less) context for local questions, large or changing corpora, repeated resending, tight latency, and when permissions or citations matter. Decide with side-by-side evals on accuracy, tokens, latency and cost.',
  },
  videos: [
    { id: 'X0btK9X0Xnk', topic: 'Stuffing vs retrieval vs summarization', note: 'Why retrieval exists: the RAG pattern compared with putting everything in the prompt.' },
    { id: 'pJdMxwXBsk0', topic: 'More context or better context', note: 'Retrievers, MMR and contextual compression for sending less but better context.' },
    { id: 'SEWS9P4ODmc', topic: 'Managing lost-in-the-middle', note: 'Chunking strategies that decide what units can be retrieved and positioned.' },
  ],
  practice: {
    title: 'Long-context vs retrieval shoot-out',
    steps: [
      'Pick a 100k+ token document (a contract, manual or book) and write 15 local and 5 global questions with gold answers.',
      'Run full stuffing, RAG top-5 with edge reordering, and map-reduce on all 20.',
      'Record accuracy, input tokens, time-to-first-token and cost per question for each strategy.',
      'Run a needle test at 10/50/90% depth with a paraphrased (not literal) needle.',
      'Write a routing rule based on your results and justify it with the numbers.',
    ],
    stretch: ['Build a hierarchical index (chapter → section summaries) and give an agent open_section/search tools for selective loading.'],
  },
};
