export default {
  summary:
    'Build a complete RAG application by hand: a retriever over your own chunks, a context assembler with a token budget, a grounding prompt, structured answers with citations, graceful handling of weak context, and experiments on k and chunk ordering.',
  difficulty: 'intermediate',
  estMinutes: 120,
  whyInterviewersAsk: [
    'Interviewers want proof you understand the mechanics, not just `RetrievalQA.from_chain_type()`.',
    'Take-home assignments are very often "build a small RAG over these PDFs", and graders read the prompt and context assembly closely.',
    'Questions about k, context size and "lost in the middle" separate people who have run experiments from people who have read blog posts.',
    'Handling "no good context" is the difference between a demo and something you can ship.',
  ],
  keyTerms: [
    { term: 'Top-k', definition: 'The number of highest-scoring chunks the retriever returns for a query.' },
    { term: 'Context budget', definition: 'The maximum number of tokens you allow retrieved text to occupy in the prompt.' },
    { term: 'Context assembly', definition: 'Selecting, deduplicating, ordering and formatting chunks (with ids and metadata) into the prompt.' },
    { term: 'Grounding prompt', definition: 'Instructions that tell the model to use only the supplied evidence, cite it, and abstain otherwise.' },
    { term: 'Similarity threshold', definition: 'A minimum retrieval score below which a chunk is treated as irrelevant and dropped.' },
    { term: 'Lost in the middle', definition: 'The observed tendency of LLMs to use information at the start and end of a long context better than information in the middle (Liu et al., 2023).' },
    { term: 'Abstention', definition: 'Deliberately answering "I don\'t have enough information" instead of guessing.' },
    { term: 'Structured output', definition: 'Forcing the model to return JSON that matches a schema (e.g. answer, citations, supported) so code can check it.' },
  ],
  concept: {
    analogy:
      'Think of a **research assistant preparing a briefing pack** for an executive. They search the archive (retrieve), pick the best 5 pages, staple them in a sensible order with labelled tabs (assemble), and attach a note: "Answer only from these pages, reference the tab, and tell me if the pack does not cover it" (grounding prompt). If the archive search came back with junk, a good assistant says so rather than padding the pack.',
    plain:
      'A baseline RAG app is four functions: `retrieve(query)`, `assemble(chunks)`, `build_prompt(context, query)` and `generate(prompt)`. Building them yourself shows you every knob: how many chunks, in what order, how many tokens, what the instructions say, and what happens when retrieval returns nothing useful.',
    precise:
      'Given a query q, the retriever returns ranked chunks (c_1, s_1)…(c_k, s_k). The assembler filters by a score threshold, removes near-duplicates, fits chunks into a token budget B, and serialises them with stable identifiers. The generator is called with a system prompt defining grounding, citation and abstention rules, and returns a structured object {answer, citations[], supported}. Answer quality depends on recall (is the evidence in the top-k?), precision (how much noise came with it?), position (where in the context the evidence sits) and the instruction following of the model.',
    internals: [
      {
        heading: '1. The baseline architecture',
        body:
          '```text\ningest.py   load → clean → chunk(≈400 tokens, 50 overlap) → embed → save index\nrag.py      retrieve(q, k) → filter(threshold) → assemble(budget) → prompt → LLM → parse\napi.py      POST /ask → {answer, citations, supported, latency_ms, tokens}\neval.py     golden questions → recall@k, correctness, abstention accuracy\n```\nKeep these as separate modules. When something breaks you want to swap one piece without touching the others.',
      },
      {
        heading: '2. Anatomy of a grounding prompt',
        body:
          'A good RAG prompt has five parts, in this order:\n\n1. **Role & scope**: "You answer questions about Acme HR policy."\n2. **Evidence rule**: "Use only the information in <context>. Do not use prior knowledge."\n3. **Citation rule**: "After each claim, cite the chunk id in square brackets, e.g. [hr-12]."\n4. **Abstention rule**: "If the context does not contain the answer, say so and set supported=false."\n5. **Format**: the schema or example output.\n\nThen the context block (delimited with XML-style tags), then the question **last**. Putting the question after the context helps the model attend to it.',
      },
      {
        heading: '3. k, ordering and context size',
        body:
          '| Knob | Too low | Too high |\n|---|---|---|\n| k | evidence missed (recall drops) | noise distracts the model, cost and latency rise |\n| chunk size | facts split across chunks | each chunk is mostly irrelevant text |\n| total context | answer lacks supporting detail | "lost in the middle", slower time-to-first-token |\n\nRules of thumb for a baseline: k = 4–8 chunks, 300–800 tokens per chunk, 2–6k tokens of context. Order chunks by score with the best first; for long contexts, a "sandwich" (best at the start and end, weakest in the middle) mitigates position bias. Then **measure**: sweep k on your eval set instead of trusting rules of thumb.',
      },
      {
        heading: '4. Weak or missing context',
        body:
          'The retriever *always* returns k results, even for "what is the CEO\'s favourite colour?". Defend in layers:\n\n- **Before generation**: drop chunks below a similarity threshold (calibrated on your eval set); if nothing survives, return a fixed "I couldn\'t find this in the knowledge base" without calling the LLM.\n- **During generation**: an explicit abstention instruction plus a `supported` boolean in the output schema.\n- **After generation**: check that every cited id was actually provided; flag answers with no citations.\n\nAbstaining well is a feature. A wrong confident answer costs far more trust than an honest "not in the docs, try HR on Slack".',
      },
    ],
  },
  animations: [
    {
      title: 'One request through a hand-built RAG pipeline',
      nodes: [
        { id: 'api', label: 'POST /ask', sub: 'FastAPI', icon: 'api' },
        { id: 'ret', label: 'retrieve()', sub: 'top-k by cosine', icon: 'vector' },
        { id: 'asm', label: 'assemble()', sub: 'threshold + budget', icon: 'doc' },
        { id: 'llm', label: 'generate()', sub: 'grounded prompt', icon: 'llm' },
        { id: 'chk', label: 'validate()', sub: 'citations check', icon: 'shield' },
      ],
      steps: [
        { from: 'api', to: 'ret', label: 'q = "Can I expense a taxi home?"', detail: 'The handler calls retrieve(q, k=8). The query is embedded with the same model used at indexing time.' },
        { from: 'ret', to: 'asm', label: '8 chunks + cosine scores', detail: 'Scores range from 0.71 (travel-policy#4) down to 0.22 (it-faq#9). Ranking is by score, best first.' },
        { from: 'asm', to: 'asm', label: 'Drop < 0.35, dedupe, fit 3k tokens', detail: 'Five chunks survive the threshold. Two near-identical chunks from an old policy version are deduplicated. Each is wrapped as <chunk id="travel-policy#4">…</chunk>.' },
        { from: 'asm', to: 'llm', label: 'system rules + <context> + question', detail: 'If zero chunks had survived, the pipeline would return an abstention immediately and skip this paid call.' },
        { from: 'llm', to: 'chk', label: '{answer, citations, supported}', detail: 'Structured output: "Yes, after 9pm or when carrying equipment [travel-policy#4]", citations ["travel-policy#4"], supported true.' },
        { from: 'chk', to: 'chk', label: 'Cited ids ⊆ provided ids?', detail: 'Any citation the model invented is a red flag. Unsupported or citation-free answers are downgraded to an abstention.' },
        { from: 'chk', to: 'api', label: '200 + answer + sources + metrics', detail: 'The response includes source titles/links plus latency and token counts that are also written to the trace.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: '1. Ingest: chunk, embed and save a local index',
      language: 'python',
      code: `# uv init rag-baseline && cd rag-baseline
# uv add openai numpy tiktoken
import json
from pathlib import Path

import numpy as np
import tiktoken
from openai import OpenAI

client = OpenAI()
enc = tiktoken.get_encoding("o200k_base")
EMBED_MODEL = "text-embedding-3-small"


def chunk_text(text: str, size: int = 400, overlap: int = 50) -> list[str]:
    """Token-based sliding window. Swap in your own chunker from earlier modules."""
    tokens = enc.encode(text)
    step = size - overlap
    return [enc.decode(tokens[i : i + size]) for i in range(0, max(len(tokens) - overlap, 1), step)]


def embed(texts: list[str]) -> np.ndarray:
    vecs = []
    for i in range(0, len(texts), 256):  # batch to stay under request limits
        resp = client.embeddings.create(model=EMBED_MODEL, input=texts[i : i + 256])
        vecs.extend(d.embedding for d in resp.data)
    return np.array(vecs, dtype=np.float32)


chunks = []
for path in sorted(Path("docs").glob("*.md")):
    for n, piece in enumerate(chunk_text(path.read_text(encoding="utf-8"))):
        chunks.append({"id": f"{path.stem}#{n}", "source": path.name, "text": piece})

vectors = embed([c["text"] for c in chunks])
np.save("index.npy", vectors)
Path("chunks.json").write_text(json.dumps(chunks, ensure_ascii=False, indent=1))
print(f"Indexed {len(chunks)} chunks, dim={vectors.shape[1]}")`,
      explanation:
        'Deliberately boring: a token-window chunker, batched embeddings, and two files on disk. For a real corpus you would plug in the cleaning, structure-aware chunking and vector DB (pgvector/Qdrant) from earlier modules. The important habit is that **every chunk has a stable id and source**, because citations depend on it.',
      output: 'Indexed 412 chunks, dim=1536',
    },
    {
      title: '2. Retrieve and assemble with a threshold and token budget',
      language: 'python',
      code: `import json
from pathlib import Path

import numpy as np
import tiktoken
from openai import OpenAI

client = OpenAI()
enc = tiktoken.get_encoding("o200k_base")
CHUNKS = json.loads(Path("chunks.json").read_text())
INDEX = np.load("index.npy")


def retrieve(query: str, k: int = 8) -> list[dict]:
    q = client.embeddings.create(model="text-embedding-3-small", input=[query]).data[0].embedding
    scores = INDEX @ np.array(q, dtype=np.float32)        # unit vectors → cosine
    top = np.argsort(scores)[::-1][:k]
    return [{**CHUNKS[i], "score": float(scores[i])} for i in top]


def assemble(hits: list[dict], min_score: float = 0.35, budget: int = 3000,
             order: str = "best_first") -> tuple[str, list[dict]]:
    kept, seen, used = [], set(), 0
    for h in hits:                                        # hits arrive best-first
        key = h["text"][:200]
        if h["score"] < min_score or key in seen:
            continue
        n = len(enc.encode(h["text"]))
        if used + n > budget:
            break
        kept.append(h); seen.add(key); used += n
    if order == "sandwich" and len(kept) > 2:             # best at both ends, weakest in the middle
        kept = kept[0::2] + kept[1::2][::-1]
    context = "\\n\\n".join(
        f'<chunk id="{h["id"]}" source="{h["source"]}">\\n{h["text"]}\\n</chunk>' for h in kept
    )
    return context, kept


hits = retrieve("Can I expense a taxi home after working late?")
context, kept = assemble(hits)
for h in kept:
    print(f'{h["score"]:.2f}  {h["id"]}')`,
      explanation:
        '`min_score` is the first line of defence against weak context; calibrate it by looking at scores for questions you *know* are unanswerable. The budget stops a large k from blowing up cost. The `sandwich` option interleaves so the top-1 chunk is first and the top-2 chunk is last, which is a cheap counter to position bias in long contexts.',
      output: '0.71  travel-policy#4\n0.64  travel-policy#5\n0.52  expenses#2\n0.41  expenses#7',
    },
    {
      title: '3. Grounded generation with structured output and abstention',
      language: 'python',
      code: `from pydantic import BaseModel, Field   # uv add pydantic

SYSTEM = """You answer questions about company policy for employees.
Rules:
1. Use ONLY the information inside <context>. Do not use prior knowledge.
2. Cite the chunk id in square brackets after every claim, e.g. [travel-policy#4].
3. If the context does not contain enough information, say what is missing,
   set supported=false and do not guess.
4. Be concise: at most 4 sentences."""


class RagAnswer(BaseModel):
    answer: str
    citations: list[str] = Field(description="chunk ids actually used")
    supported: bool = Field(description="false if the context was insufficient")


NO_CONTEXT = RagAnswer(
    answer="I couldn't find this in the knowledge base. Try asking HR directly.",
    citations=[], supported=False,
)


def ask(question: str, k: int = 8) -> RagAnswer:
    context, kept = assemble(retrieve(question, k))
    if not kept:                                   # nothing relevant: skip the LLM entirely
        return NO_CONTEXT
    resp = client.responses.parse(
        model="gpt-4.1-mini",
        temperature=0,
        input=[
            {"role": "system", "content": SYSTEM},
            {"role": "user", "content": f"<context>\\n{context}\\n</context>\\n\\nQuestion: {question}"},
        ],
        text_format=RagAnswer,
    )
    out = resp.output_parsed
    allowed = {h["id"] for h in kept}
    if not out.citations or not set(out.citations) <= allowed:   # invented or missing citations
        out.supported = False
    print(f"tokens in={resp.usage.input_tokens} out={resp.usage.output_tokens}")
    return out


print(ask("Can I expense a taxi home after working late?"))
print(ask("What is the dress code for the Paris office?"))`,
      explanation:
        'Three layers handle weak context: the score threshold (no LLM call at all), the abstention rule plus `supported` flag in the schema, and a post-check that the citations are a subset of the chunk ids we supplied. `responses.parse` with a Pydantic model returns a validated object via `output_parsed`, so the API layer never has to regex the answer.',
      output: "tokens in=1184 out=61\nanswer='Yes. Taxis home are reimbursable after 9pm or when carrying equipment [travel-policy#4].' citations=['travel-policy#4'] supported=True\ntokens in=903 out=48\nanswer='The context does not mention a dress code for the Paris office.' citations=[] supported=False",
    },
    {
      title: '4. Experiment: sweep k and ordering on a golden set',
      language: 'python',
      code: `GOLDEN = [  # write 30-100 of these from real user questions
    {"q": "Can I expense a taxi home after working late?", "gold": "travel-policy#4", "answerable": True},
    {"q": "How many days of annual leave do I get?",         "gold": "leave#1",         "answerable": True},
    {"q": "What is the dress code for the Paris office?",   "gold": None,              "answerable": False},
]

for order in ["best_first", "sandwich"]:
    for k in [2, 4, 8, 16]:
        hit = abstain_ok = 0
        for row in GOLDEN:
            hits = retrieve(row["q"], k)
            _, kept = assemble(hits, budget=6000, order=order)
            if row["gold"] and row["gold"] in {h["id"] for h in kept}:
                hit += 1
            out = ask(row["q"], k)
            abstain_ok += out.supported == row["answerable"]
        n_ans = sum(r["answerable"] for r in GOLDEN)
        print(f"{order:<10} k={k:<3} recall={hit / n_ans:.2f} supported-acc={abstain_ok / len(GOLDEN):.2f}")`,
      explanation:
        'This is how you choose k: recall usually rises with k and then plateaus, while answer quality can *drop* past a point because of noise. Note `ask` uses the default best-first order; to test ordering end to end, thread the `order` argument through `ask`. Record cost and latency too: doubling k roughly doubles input tokens.',
      output: 'best_first k=2   recall=0.71 supported-acc=0.78\nbest_first k=4   recall=0.86 supported-acc=0.85\nbest_first k=8   recall=0.93 supported-acc=0.86\nbest_first k=16  recall=0.95 supported-acc=0.81\n...',
    },
  ],
  gotchas: [
    { title: 'Different embedding models for index and query', body: 'If you re-embed queries with a new model but keep old document vectors, similarities become meaningless and recall collapses with no error message. Store the model name alongside the index and assert it matches.' },
    { title: 'Question before the context', body: 'With long contexts, a question placed at the very top is easy for the model to lose track of. Put instructions in the system prompt, context in the middle, and the question **last**.' },
    { title: 'No chunk ids', body: 'If chunks are pasted as anonymous text, the model cannot cite and you cannot verify. Always wrap chunks with stable ids and source metadata.' },
    { title: 'Raising k to fix everything', body: 'Larger k improves recall but adds noise, cost and latency, and can lower faithfulness. If you need k=30 to find the answer, fix chunking or add reranking instead.' },
    { title: 'Threshold copied from a blog post', body: 'Cosine score distributions differ by embedding model and corpus (one model\'s 0.3 is another\'s 0.7). Calibrate the threshold on your own answerable vs unanswerable questions.' },
  ],
  productionReality:
    '**Common failures:** answers that mix two versions of a policy (dedupe and filter by `updated_at`), answers that cite the right document but the wrong section (chunk too large), the model ignoring "only use the context" for very general questions, and silent recall drops after re-indexing.\n\n**Diagnose with traces:** for every request log the query, retrieved ids and scores, the kept ids after thresholding, prompt token count, model, answer, `supported`, and latency per stage. Most bugs are visible the moment you look at what was actually in the prompt.',
  tradeoffs: [
    { option: 'Small k (2–4)', pros: 'Cheap, fast, low noise', cons: 'Misses evidence for multi-part questions', useWhen: 'Short factual questions over clean, well-chunked docs' },
    { option: 'Large k (10–20) + reranking', pros: 'High recall with precision restored by the reranker', cons: 'Extra latency and a second model', useWhen: 'Messy corpora, vocabulary mismatch, multi-part questions' },
    { option: 'Best-first ordering', pros: 'Simple, top evidence gets most attention', cons: 'Second-best chunk may sink into the middle', useWhen: 'Short contexts (under ~4k tokens)' },
    { option: 'Sandwich ordering', pros: 'Counters lost-in-the-middle', cons: 'Marginal gains on short contexts', useWhen: 'Long contexts with many chunks' },
  ],
  interview: [
    { level: 'basic', q: 'Walk me through the code path of a baseline RAG request.', a: 'Embed the query with the same model used for indexing, run nearest-neighbour search for top-k chunks, drop low-score chunks and duplicates, fit the rest into a token budget with ids and sources, build a prompt with grounding, citation and abstention rules followed by the context and then the question, call the LLM (ideally with structured output), validate the citations, and return the answer with sources and metrics.' },
    { level: 'basic', q: 'Why build RAG by hand before using a framework?', a: 'Because every quality problem in RAG lives in a detail that frameworks hide: chunk boundaries, k, thresholds, context order, the exact prompt. Building it once by hand means I know which knob to turn when the framework version misbehaves, and I can read its traces.' },
    { level: 'basic', q: 'What goes into a good grounding prompt?', a: 'Scope, an "use only the context" rule, a citation format, an explicit abstention rule with what to say, and an output format. The context is delimited (e.g. XML tags with chunk ids) and the user question comes last. Temperature is low.' },
    { level: 'intermediate', q: 'How do you choose k?', a: 'Empirically. I sweep k (2, 4, 8, 16) on a golden set and plot retrieval recall, answer correctness, faithfulness, tokens and latency. Recall typically plateaus while answer quality peaks and then degrades as noise grows. I pick the knee of the curve, and if the knee is at a very large k I fix chunking or add a reranker instead.' },
    { level: 'intermediate', q: 'What is "lost in the middle" and what do you do about it?', a: 'Liu et al. (2023) showed LLMs use evidence at the start and end of a long context more reliably than evidence in the middle. Mitigations: keep the context short (rerank and send fewer chunks), put the best chunk first, use sandwich ordering for long contexts, and put the question after the context. Newer models are better but the effect is still worth testing.' },
    { level: 'intermediate', q: 'Retrieval returns 8 chunks but none of them is relevant. What should the system do?', a: 'Not call the LLM, ideally. A calibrated similarity or reranker-score threshold removes irrelevant chunks; if none survive, return a fixed "not found in the knowledge base" message with a suggestion. If some weak chunks survive, the prompt\'s abstention rule and a `supported` field let the model decline, and a post-check downgrades answers without valid citations.' },
    { level: 'intermediate', q: 'How do you stop the model citing chunks that it was never given?', a: 'Give each chunk a stable id in the context, ask for citations as a list field in structured output, and in code check `set(citations) ⊆ provided_ids`. Anything outside that set is a hallucinated citation and the answer is flagged or downgraded. Log the rate as a metric.' },
    { level: 'advanced', q: 'Your RAG answers got worse after you increased chunk size from 300 to 1,000 tokens. Explain possible causes.', a: 'Bigger chunks dilute the embedding: one vector now represents several topics, so similarity to a specific question drops and ranking gets noisier. With the same k you now send ~3× more tokens, so more irrelevant text competes for attention and lost-in-the-middle effects grow. Citations also become coarser. I would compare recall@k and faithfulness at both sizes, consider smaller chunks with parent-document expansion (retrieve small, send the surrounding section), or keep large chunks but reduce k and add reranking.' },
    { level: 'advanced', q: 'How would you make the baseline production-ready without adding "advanced RAG"?', a: 'Move the index into a real vector DB with metadata filters and incremental re-indexing, add hybrid search for keywords, put the pipeline behind an API with timeouts and retries, add streaming, cache embeddings for repeated queries, log full traces with per-stage latency and tokens, build a golden eval set run in CI, calibrate abstention thresholds, and add a feedback button that feeds bad answers back into the eval set.' },
  ],
  quiz: [
    { q: 'Where should the user question go in a long RAG prompt?', options: ['Before the system prompt', 'At the very start of the user message', 'After the context block', 'It should be embedded only, not shown to the LLM'], answer: 2, explain: 'Instructions in the system prompt, context next, question last tends to work best.' },
    { q: 'What is the purpose of a similarity threshold before generation?', options: ['To speed up the vector index', 'To drop irrelevant chunks and abstain early when nothing relevant is found', 'To increase k automatically', 'To compress embeddings'], answer: 1, explain: 'It is the cheapest defence against answering from junk context.' },
    { q: 'Increasing k from 4 to 20 most likely causes…', options: ['Lower recall and lower cost', 'Higher recall, more noise, higher cost', 'No change in tokens', 'Guaranteed better answers'], answer: 1, explain: 'More chunks find more evidence but also add irrelevant text and tokens.' },
    { q: 'Which check catches hallucinated citations?', options: ['Lowering temperature', 'Verifying cited ids are a subset of the provided chunk ids', 'Using a larger embedding model', 'Raising the token budget'], answer: 1, explain: 'Any id outside the supplied set was invented by the model.' },
    { q: 'Sandwich ordering places…', options: ['The weakest chunks first', 'Strongest chunks at both the start and end, weakest in the middle', 'Chunks in document order', 'Chunks randomly'], answer: 1, explain: 'It counters the model\'s weaker attention to the middle of long contexts.' },
    { q: 'You changed the embedding model for queries only. What happens?', options: ['Recall improves', 'Nothing, vectors are interchangeable', 'Similarity scores become meaningless and recall collapses', 'The LLM refuses to answer'], answer: 2, explain: 'Query and document vectors must come from the same model and space.' },
  ],
  cheatsheet: [
    { k: 'Four functions', v: 'retrieve → assemble → prompt → generate (+ validate)' },
    { k: 'Baseline defaults', v: 'k 4–8 · chunk 300–800 tokens · context 2–6k tokens · temperature 0' },
    { k: 'Prompt order', v: 'system rules → <context> with ids → question last' },
    { k: 'Grounding rules', v: 'only use context · cite [id] · abstain if insufficient · format' },
    { k: 'Weak context', v: 'threshold → skip LLM · supported=false · citation subset check' },
    { k: 'Ordering', v: 'best-first for short; sandwich for long contexts' },
    { k: 'Lost in the middle', v: 'middle evidence used least → fewer, better chunks' },
    { k: 'Structured output', v: 'client.responses.parse(..., text_format=Model).output_parsed' },
    { k: 'Choose k', v: 'sweep on golden set; plot recall, quality, tokens, latency' },
    { k: 'Never', v: 'mix embedding models between index and query' },
  ],
  commonWrongAnswers: [
    { wrong: '"More context is always better."', right: 'Past a point extra chunks add noise, cost and position effects that lower answer quality.' },
    { wrong: '"If nothing relevant is found, the LLM will just say so."', right: 'Often it answers from memory; add thresholds, an explicit abstention rule and validation.' },
    { wrong: '"Temperature 0 prevents hallucination."', right: 'It reduces randomness, not unsupported claims; grounding comes from evidence, prompts and checks.' },
  ],
  topicNotes: {
    'Building the pipeline by hand':
      'Write `retrieve`, `assemble`, `build_prompt`, `generate` and `validate` as plain functions over the retriever you built earlier (numpy, pgvector or Qdrant). No framework. This makes every parameter visible and every stage independently testable and loggable.',
    'Retrieve, assemble, generate':
      'Retrieve top-k chunks with scores, assemble them into an id-tagged context within a token budget, then generate with a prompt that demands grounded, cited answers.\n\n```python\ncontext, kept = assemble(retrieve(q, k=8), min_score=0.35, budget=3000)\nanswer = generate(SYSTEM, context, q)\n```',
    'Prompting for grounded answers':
      'Tell the model to use only the supplied context, to cite chunk ids after each claim, and to say what is missing rather than guess. Delimit context with tags, put the question last, use low temperature and structured output so citations and a `supported` flag can be checked in code.',
    'Handling weak or missing context':
      'Retrieval always returns something, so add layers: a calibrated score threshold that skips the LLM when nothing relevant survives, an abstention rule plus `supported` field, and a post-check that citations refer to supplied chunks. Return a helpful fallback ("not in the docs, contact HR") rather than a guess.',
    'The effect of k and chunk ordering':
      'Larger k raises recall but adds noise, tokens and latency; quality often peaks at a moderate k. Models attend best to the start and end of long contexts, so put the best chunk first or use sandwich ordering. Measure with a k-sweep on a golden set instead of guessing.',
  },
  videos: [
    { id: '_a2CZXa0j3M', topic: 'Building the pipeline by hand', note: 'Euron: implementing a RAG pipeline step by step from loading to answering.' },
    { id: 'J5_-l7WIO_w', topic: 'Retrieve, assemble, generate', note: 'CampusX: indexing, retrieval, augmentation and generation for a YouTube-transcript chatbot.' },
    { id: 'X0btK9X0Xnk', topic: 'Retrieve, assemble, generate', note: 'Conceptual walkthrough of the retrieve → augment → generate stages.' },
  ],
  practice: {
    title: 'Baseline RAG over your own documents',
    steps: [
      'Collect 20–100 real documents (company handbook, product docs, or a public set such as a framework\'s docs).',
      'Run the ingest script and inspect 10 random chunks: do they read as self-contained passages?',
      'Implement retrieve/assemble/ask exactly as above and expose `ask` through a FastAPI `POST /ask` endpoint.',
      'Write a golden set of 30 questions (including 5 unanswerable ones) with gold chunk ids.',
      'Sweep k ∈ {2, 4, 8, 16} and both orderings; pick defaults and write down why.',
      'Calibrate `min_score` so that most unanswerable questions abstain while answerable ones still pass.',
    ],
    stretch: ['Add streaming (`stream=True`) and measure time-to-first-token for k=4 vs k=16.', 'Swap numpy for pgvector or Qdrant without changing `assemble` or `ask`.'],
  },
};
