export default {
  summary:
    'The two-stage retrieval pattern: retrieve many candidates cheaply, rerank them with a cross-encoder or hosted reranker, and send only the best few chunks to the LLM. Covers how rerankers work, which models to use, the latency/cost they add, and how to prove (or disprove) they help.',
  difficulty: 'intermediate',
  estMinutes: 90,
  whyInterviewersAsk: [
    '"How would you improve retrieval quality?" almost always expects reranking in the answer, with a reason.',
    'Bi-encoder vs cross-encoder is a classic conceptual question that tests whether you understand embeddings.',
    'Senior interviewers probe the trade-off: what latency does a reranker add and when is it not worth it?',
    'It shows you can improve precision without just raising k and paying for more tokens.',
  ],
  keyTerms: [
    { term: 'Bi-encoder', definition: 'Encodes query and document separately into vectors and compares them with cosine similarity. Fast and indexable; what vector search uses.' },
    { term: 'Cross-encoder', definition: 'Reads the query and a document together in one transformer pass and outputs a relevance score. Much more accurate, much slower, cannot be pre-indexed.' },
    { term: 'Reranker', definition: 'A model (usually a cross-encoder or an LLM) that reorders a candidate list by relevance to the query.' },
    { term: 'Candidate pool (top-N)', definition: 'The larger set (e.g. 50–100) fetched by the first-stage retriever for the reranker to score.' },
    { term: 'top_n', definition: 'How many reranked chunks you keep and send to the LLM (e.g. 3–5).' },
    { term: 'Precision@k', definition: 'The fraction of the top-k results that are relevant. Reranking mainly improves this.' },
    { term: 'MRR', definition: 'Mean Reciprocal Rank: average of 1/rank of the first relevant result. Rewards putting the right chunk at position 1.' },
    { term: 'Late interaction (ColBERT)', definition: 'A middle ground that stores per-token vectors and scores with MaxSim, more accurate than bi-encoders and faster than cross-encoders.' },
  ],
  concept: {
    analogy:
      'Hiring for one job: an **ATS keyword filter** scans 1,000 CVs in seconds and shortlists 50 (first-stage retrieval, cheap and rough). Then a **hiring manager reads each of those 50 CVs carefully against the job description** and picks the top 5 to interview (the reranker). Nobody could read all 1,000 carefully, and nobody should interview based only on the keyword filter.',
    plain:
      'Vector search is fast because it compares pre-computed vectors, but it squeezes a whole chunk into one vector and never looks at the query and chunk *together*. A reranker does look at them together, so it judges relevance much better, but it is too slow to run over a whole corpus. So you retrieve generously (say 50), rerank, and keep the best 3–5 for the prompt.',
    precise:
      'Stage 1 (recall-oriented): a bi-encoder and/or BM25 retrieves top-N candidates in O(log n) via an ANN index. Stage 2 (precision-oriented): a cross-encoder computes s = f(query ⊕ chunk) for each of the N pairs, with full token-level attention between query and document, then sorts by s and keeps top_n. Cost is O(N) transformer forward passes per query, so latency scales with N and chunk length. Reranking can only reorder what stage 1 found: it raises precision@k and MRR, never recall@N.',
    internals: [
      {
        heading: '1. Why cross-encoders are more accurate',
        body:
          'A bi-encoder computes `cos(E(q), E(d))`. The document vector is fixed before the query exists, so it must summarise *everything* the chunk might be asked about. A cross-encoder feeds `[CLS] query [SEP] document [SEP]` through a transformer, so every query token can attend to every document token. It can notice that "Is the refund **not** available after 30 days?" matches a sentence about exceptions, or that a chunk mentions the right product but the wrong version.',
      },
      {
        heading: '2. Reranker options in 2025–2026',
        body:
          '| Type | Examples | Notes |\n|---|---|---|\n| Open cross-encoder (small) | `cross-encoder/ms-marco-MiniLM-L-6-v2` | ~22M params, fast on CPU, English |\n| Open cross-encoder (strong) | `BAAI/bge-reranker-v2-m3`, mixedbread `mxbai-rerank` | multilingual, GPU recommended |\n| Hosted API | Cohere Rerank 3.5, Voyage rerank-2, Jina reranker | no infra, pay per search, data leaves your VPC |\n| LLM as reranker | prompt an LLM to score or sort passages (RankGPT style) | flexible, slowest and most expensive |\n| Late interaction | ColBERT / ColBERTv2 via RAGatouille, Vespa | indexable middle ground |',
      },
      {
        heading: '3. Where the latency goes',
        body:
          'Latency ≈ N × (cost of one forward pass over query + chunk), batched. Rough figures: MiniLM-L6 on CPU reranks 50 × 300-token chunks in ~100–300 ms; a large multilingual reranker needs a GPU to stay under ~100 ms; hosted APIs typically add 100–400 ms including network. Knobs: shrink N (30 instead of 100), truncate chunks to the reranker\'s max length, batch, run on GPU, or cache scores for popular queries.',
      },
      {
        heading: '4. When reranking adds little',
        body:
          '- First-stage retrieval is already precise (small, clean corpus; recall@3 is already ~95%).\n- The relevant chunk is not in the top-N at all: reranking cannot recover it. Fix recall first (hybrid search, chunking, query rewriting).\n- The LLM gets few chunks anyway and the corpus is tiny, so ordering barely matters.\n- Strict latency budgets (voice, autocomplete) where 200 ms is unaffordable.\n- Domain mismatch: a general reranker on legal or code text can be *worse* than your fine-tuned embeddings. Always A/B test.',
      },
    ],
  },
  animations: [
    {
      title: 'Retrieve many → rerank → send the best',
      nodes: [
        { id: 'q', label: 'Query', icon: 'user' },
        { id: 'ann', label: 'Stage 1: hybrid search', sub: 'bi-encoder + BM25', icon: 'vector' },
        { id: 'rr', label: 'Stage 2: reranker', sub: 'cross-encoder', icon: 'brain' },
        { id: 'llm', label: 'LLM', sub: 'top 4 only', icon: 'llm' },
      ],
      steps: [
        { from: 'q', to: 'ann', label: '"refund after 30 days for annual plan?"', detail: 'The query goes to the fast first stage. Its job is recall: do not miss the right chunk.' },
        { from: 'ann', to: 'ann', label: 'ANN + BM25 → top 50', detail: 'In ~20 ms the index returns 50 candidates. The truly best chunk is at rank 14, behind several chunks about monthly plans.' },
        { from: 'ann', to: 'rr', label: '50 (query, chunk) pairs', detail: 'Each candidate is paired with the query. Chunks are truncated to the reranker\'s max length (often 512 tokens).' },
        { from: 'rr', to: 'rr', label: 'Joint attention scoring', detail: 'The cross-encoder reads query and chunk together and notices "annual plan" and "after 30 days" both match. That chunk jumps from rank 14 to rank 1.' },
        { from: 'rr', to: 'rr', label: 'Sort, cut at top_n=4, threshold', detail: 'Keep the 4 best. Optionally drop any with a score below a calibrated cut-off and abstain if none remain.' },
        { from: 'rr', to: 'llm', label: '4 high-precision chunks', detail: 'The prompt is shorter (cheaper, faster generation) and the best evidence sits at the top, where the model attends most.' },
      ],
    },
    {
      title: 'Bi-encoder vs cross-encoder scoring',
      nodes: [
        { id: 'qd', label: 'Query + doc', icon: 'doc' },
        { id: 'bi', label: 'Bi-encoder', sub: 'encode separately', icon: 'vector' },
        { id: 'ce', label: 'Cross-encoder', sub: 'encode jointly', icon: 'brain' },
        { id: 'score', label: 'Relevance score', icon: 'chart' },
      ],
      steps: [
        { from: 'qd', to: 'bi', label: 'E(q) and E(d) independently', detail: 'The document vector was computed at indexing time, without knowing the query. Great for indexing millions of chunks.' },
        { from: 'bi', to: 'score', label: 'cosine(E(q), E(d))', detail: 'A single dot product: microseconds. But the vector is a lossy summary of the whole chunk.' },
        { from: 'qd', to: 'ce', label: '[CLS] q [SEP] d [SEP]', detail: 'Both texts go through the transformer together, so query tokens attend to document tokens.' },
        { from: 'ce', to: 'score', label: 'relevance logit', detail: 'Much more accurate, but one full forward pass per pair and nothing can be precomputed. Hence: only on the top-N.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Rerank with an open cross-encoder (sentence-transformers)',
      language: 'python',
      code: `# uv add sentence-transformers
from sentence_transformers import CrossEncoder

reranker = CrossEncoder("cross-encoder/ms-marco-MiniLM-L-6-v2")  # ~90 MB, runs on CPU

query = "Can I get a refund after 30 days on an annual plan?"
candidates = [
    "Monthly plans can be cancelled at any time; no refunds are given for partial months.",
    "Annual plans are refundable pro rata if cancelled within 30 days of purchase.",
    "After 30 days, annual plans may be refunded only for service outages over 24 hours.",
    "Our office is closed on public holidays.",
]

# Option A: raw scores for (query, doc) pairs
scores = reranker.predict([(query, doc) for doc in candidates])
for s, doc in sorted(zip(scores, candidates), reverse=True):
    print(f"{s:6.2f}  {doc[:70]}")

# Option B: convenience API that sorts for you
for hit in reranker.rank(query, candidates, top_k=2, return_documents=True):
    print(hit["corpus_id"], round(float(hit["score"]), 2), hit["text"][:50])`,
      explanation:
        'MS MARCO cross-encoders output unbounded logits; only the *ordering* matters unless you calibrate a threshold. Notice that the bi-encoder would happily rank the "monthly plans" chunk highly because it shares many words; the cross-encoder understands that "after 30 days" + "annual" is the real match.',
      output: '  7.91  After 30 days, annual plans may be refunded only for service outages\n  4.36  Annual plans are refundable pro rata if cancelled within 30 days of pu\n -2.10  Monthly plans can be cancelled at any time; no refunds are given for p\n-11.02  Our office is closed on public holidays.\n2 7.91 After 30 days, annual plans may be refunded only\n1 4.36 Annual plans are refundable pro rata if cancelled',
    },
    {
      title: 'Plug reranking into the baseline pipeline',
      language: 'python',
      code: `import time

from sentence_transformers import CrossEncoder

reranker = CrossEncoder("BAAI/bge-reranker-v2-m3", max_length=512)  # multilingual, use a GPU if you can


def retrieve_and_rerank(query: str, n_candidates: int = 50, top_n: int = 4,
                        min_score: float | None = None) -> list[dict]:
    t0 = time.perf_counter()
    hits = retrieve(query, k=n_candidates)          # stage 1 from M4.9 (dense or hybrid)
    t1 = time.perf_counter()
    scores = reranker.predict([(query, h["text"]) for h in hits], batch_size=32)
    for h, s in zip(hits, scores):
        h["rerank_score"] = float(s)
    ranked = sorted(hits, key=lambda h: h["rerank_score"], reverse=True)
    if min_score is not None:
        ranked = [h for h in ranked if h["rerank_score"] >= min_score]
    t2 = time.perf_counter()
    print(f"retrieve {1000 * (t1 - t0):.0f} ms | rerank {1000 * (t2 - t1):.0f} ms")
    return ranked[:top_n]


best = retrieve_and_rerank("Can I get a refund after 30 days on an annual plan?")
for h in best:
    print(f'{h["rerank_score"]:.3f}  (was cosine {h["score"]:.2f})  {h["id"]}')`,
      explanation:
        'The pattern is always the same: widen stage 1 (`n_candidates`), narrow with the reranker (`top_n`). `bge-reranker-v2-m3` applies a sigmoid by default in recent sentence-transformers versions, giving 0–1 scores that are easier to threshold. Log both timings: if rerank time dominates, reduce `n_candidates` or move it to a GPU.',
      output: 'retrieve 38 ms | rerank 212 ms\n0.962  (was cosine 0.48)  billing#14\n0.811  (was cosine 0.55)  billing#13\n0.204  (was cosine 0.57)  billing#2\n0.031  (was cosine 0.51)  faq#40',
    },
    {
      title: 'Hosted reranker: Cohere Rerank',
      language: 'python',
      code: `# uv add cohere   (export CO_API_KEY=...)
import cohere

co = cohere.ClientV2()
query = "Can I get a refund after 30 days on an annual plan?"
docs = [h["text"] for h in retrieve(query, k=50)]   # retrieve() from M4.9

res = co.rerank(
    model="rerank-v3.5",
    query=query,
    documents=docs,
    top_n=4,
)
for r in res.results:
    print(f"{r.relevance_score:.3f}  {docs[r.index][:70]}")`,
      explanation:
        'Hosted rerankers remove GPU operations entirely and are strong multilingual models. Trade-offs: per-search pricing, network latency, rate limits, and your chunks leave your infrastructure (check data agreements). `r.index` points back into the list you sent, so keep the list to recover ids and metadata.',
      output: '0.912  After 30 days, annual plans may be refunded only for service outages\n0.744  Annual plans are refundable pro rata if cancelled within 30 days of pu\n...',
    },
    {
      title: 'Prove it: A/B retrieval with and without reranking',
      language: 'python',
      code: `import statistics
import time


def mrr_and_hit(golden: list[dict], fn, k: int = 4) -> dict:
    rr, hits, lat = [], 0, []
    for row in golden:
        t = time.perf_counter()
        ids = [h["id"] for h in fn(row["q"])][:k]
        lat.append(1000 * (time.perf_counter() - t))
        rank = ids.index(row["gold"]) + 1 if row["gold"] in ids else None
        hits += rank is not None
        rr.append(1 / rank if rank else 0.0)
    return {"hit@k": round(hits / len(golden), 3), "mrr": round(statistics.mean(rr), 3),
            "p50_ms": round(statistics.median(lat)), "p95_ms": round(sorted(lat)[int(0.95 * len(lat)) - 1])}


baseline = mrr_and_hit(GOLDEN, lambda q: retrieve(q, k=4))
reranked = mrr_and_hit(GOLDEN, lambda q: retrieve_and_rerank(q, n_candidates=50, top_n=4))
print("baseline ", baseline)
print("reranked ", reranked)`,
      explanation:
        'Compare at the **same final k** (4 chunks sent to the LLM), otherwise you are measuring k, not reranking. If hit@4 and MRR barely move while p95 latency doubles, reranking is not paying for itself on this corpus. Re-run end-to-end answer metrics too, because better MRR does not always mean better answers.',
      output: "baseline  {'hit@k': 0.78, 'mrr': 0.61, 'p50_ms': 41, 'p95_ms': 88}\nreranked  {'hit@k': 0.91, 'mrr': 0.83, 'p50_ms': 236, 'p95_ms': 410}",
    },
  ],
  gotchas: [
    { title: 'Reranking cannot fix recall', body: 'If the right chunk is not in the top-N candidates, no reranker will find it. Check recall@N (e.g. @50) first; if it is low, fix stage 1 with hybrid search, better chunking or query rewriting.' },
    { title: 'Truncation hides the evidence', body: 'Most cross-encoders accept 512 tokens (query + chunk). With 1,000-token chunks the relevant sentence may be cut off silently. Keep chunks short or use a long-context reranker.' },
    { title: 'Treating scores as probabilities', body: 'MS MARCO-style models output logits; different rerankers have different scales. Calibrate any threshold on your own labelled data and re-calibrate when you switch models.' },
    { title: 'Comparing at different k', body: '"Reranking improved answers" is meaningless if the reranked run sent 8 chunks and the baseline sent 4. Fix the number of chunks reaching the LLM.' },
    { title: 'Reranking the whole corpus', body: 'Cross-encoders are O(N) forward passes per query. Running them over thousands of chunks will take seconds to minutes. They are a second stage, never a first stage.' },
  ],
  productionReality:
    '**What you will see:** rerank latency spikes under load on CPU, GPU memory pressure when reranking long chunks in large batches, hosted reranker rate limits (429s) at traffic peaks, and subtle quality regressions after swapping reranker models.\n\n**How to operate it:** emit separate spans for retrieve and rerank in your traces, track p50/p95 per stage, set a timeout on the reranker with a fallback to first-stage order, and keep a golden set that reports hit@k and MRR with and without reranking on every change.',
  tradeoffs: [
    { option: 'No reranker, small k', pros: 'Fastest, cheapest, simplest', cons: 'Lower precision, best chunk may not be first', useWhen: 'Small clean corpora, strict latency budgets' },
    { option: 'Small open cross-encoder (MiniLM)', pros: 'Big precision gain for ~100–300 ms on CPU, data stays local', cons: 'English-centric, 512-token limit', useWhen: 'Default first upgrade for English RAG' },
    { option: 'Large open reranker (bge-reranker-v2-m3)', pros: 'State-of-the-art open quality, multilingual', cons: 'Needs a GPU for low latency', useWhen: 'Multilingual or high-stakes corpora, self-hosting required' },
    { option: 'Hosted reranker API', pros: 'Strong quality, zero infra', cons: 'Per-call cost, network latency, data residency', useWhen: 'Teams without GPU ops, moderate traffic' },
    { option: 'LLM reranking', pros: 'Can follow instructions ("prefer newest policy")', cons: 'Slowest, most expensive, less stable', useWhen: 'Small candidate sets with complex relevance rules' },
  ],
  interview: [
    { level: 'basic', q: 'What is reranking in RAG and why use it?', a: 'A second retrieval stage. A fast first stage (vector and/or BM25) fetches a large candidate set, then a more accurate model scores each candidate against the query and we keep the top few for the prompt. It improves precision and puts the best evidence first, so we can send fewer, better chunks instead of raising k.' },
    { level: 'basic', q: 'Explain bi-encoders vs cross-encoders.', a: 'A bi-encoder embeds query and document separately and compares vectors with cosine similarity, so documents can be embedded once and indexed; it is fast but lossy. A cross-encoder processes the query and document together in one transformer pass, letting tokens attend across both, which is far more accurate but requires a forward pass per pair at query time and cannot be pre-indexed. So: bi-encoder for retrieval, cross-encoder for reranking.' },
    { level: 'intermediate', q: 'How do you choose N (candidates) and top_n (kept)?', a: 'N must be large enough that recall@N is high on my golden set, often 30–100, and small enough that rerank latency fits the budget. top_n is chosen by sweeping end-to-end answer quality, typically 3–6. I measure recall@N, MRR after reranking, answer faithfulness and p95 latency for a few combinations and pick the knee.' },
    { level: 'intermediate', q: 'Reranking added 300 ms. How do you reduce it?', a: 'Lower N if recall@N stays acceptable, truncate chunks to the relevant length, batch pairs, run on a GPU or use a smaller/distilled reranker, quantise or export to ONNX, cache results for frequent queries, and run reranking in parallel with other work such as query logging. If it is still too slow, consider a hosted reranker in-region or late-interaction models like ColBERT.' },
    { level: 'intermediate', q: 'Can reranking hurt?', a: 'Yes. A general-domain reranker can misjudge specialised text (code, legal, medical abbreviations) and reorder worse than tuned embeddings. Truncation can hide the evidence. And it adds latency and a failure point. That is why I A/B it on a golden set at the same final k rather than assuming it helps.' },
    { level: 'intermediate', q: 'How can a reranker help with abstention?', a: 'Reranker scores are much better relevance signals than cosine similarity, so a calibrated threshold on the top reranked score is a good "do we have evidence?" gate. If the best score is below the threshold, return an abstention without calling the LLM, or trigger a fallback such as query rewriting or web search.' },
    { level: 'advanced', q: 'You added a reranker and offline MRR went from 0.6 to 0.85, but user-rated answer quality did not change. Why?', a: 'Possible reasons: the LLM was already finding the evidence within the top-k (lost-in-the-middle was not a problem at that context size), so reordering changed little; the golden set does not represent real traffic; the bottleneck is generation (prompt, abstention, formatting) or recall@N rather than precision; or users judge things like completeness, which needs multiple chunks the reranker now demotes. I would check faithfulness and correctness end to end, segment by query type, and look at traces where reranking changed the top-1.' },
    { level: 'advanced', q: 'Compare cross-encoder reranking with ColBERT-style late interaction.', a: 'ColBERT stores a vector per token for every document and scores with MaxSim: for each query token, the max similarity to any document token, summed. Documents are pre-encoded, so it can act as a first-stage retriever or a fast reranker over large N, with accuracy between bi- and cross-encoders. The cost is a much larger index (many vectors per chunk) and more complex infrastructure. Cross-encoders are simpler to bolt on and usually more accurate per pair, but only practical for small N.' },
    { level: 'advanced', q: 'Design reranking for a multilingual support bot with a 600 ms p95 budget for retrieval.', a: 'Hybrid first stage (BM25 + multilingual embeddings) returning ~40 candidates in under 60 ms. A multilingual reranker such as bge-reranker-v2-m3 served on a GPU with a batching server (or a hosted multilingual reranker in-region), chunks truncated to 384 tokens. Timeout at ~300 ms with fallback to fused first-stage order. Keep top 4, gate on a calibrated score threshold for abstention. Monitor per-language hit@4 because quality often differs by language.' },
  ],
  quiz: [
    { q: 'Why is a cross-encoder not used for first-stage retrieval over millions of chunks?', options: ['It cannot read text', 'It needs one forward pass per (query, chunk) pair and nothing can be pre-indexed', 'It only works with BM25', 'It produces vectors that are too small'], answer: 1, explain: 'Joint encoding is accurate but O(N) at query time.' },
    { q: 'The relevant chunk is at rank 120 in first-stage results and you rerank the top 50. What happens?', options: ['The reranker moves it to rank 1', 'It is never seen; reranking cannot fix recall', 'The reranker fetches it automatically', 'Latency drops'], answer: 1, explain: 'Reranking only reorders the candidates it is given.' },
    { q: 'Which metric improves most directly from reranking?', options: ['Recall@100', 'Index size', 'MRR / precision@k', 'Embedding dimension'], answer: 2, explain: 'Reranking pushes relevant chunks to the top, raising MRR and precision@k.' },
    { q: 'A fair A/B test of reranking should…', options: ['Send more chunks to the LLM in the reranked arm', 'Keep the number of chunks reaching the LLM equal in both arms', 'Use different golden sets', 'Measure only latency'], answer: 1, explain: 'Otherwise you are testing k, not reranking.' },
    { q: 'Which situation suggests reranking will add little value?', options: ['Messy corpus with many near-duplicates', 'Recall@3 is already 97% on a small clean corpus', 'Multilingual queries', 'Many vocabulary mismatches'], answer: 1, explain: 'If the first stage already ranks the right chunk at the top, there is little to gain.' },
    { q: 'MS MARCO cross-encoder scores of 7.9 and -2.1 mean…', options: ['79% and -21% probability', 'Only their order is meaningful unless calibrated', 'The model is broken', 'They are cosine similarities'], answer: 1, explain: 'They are logits; use ordering or calibrate a threshold on your data.' },
  ],
  cheatsheet: [
    { k: 'Pattern', v: 'retrieve N=30–100 (recall) → rerank → keep top_n=3–6 (precision)' },
    { k: 'Bi-encoder', v: 'separate encodings, cosine, indexable, fast, lossy' },
    { k: 'Cross-encoder', v: 'joint encoding, one pass per pair, accurate, slow' },
    { k: 'Open models', v: 'ms-marco-MiniLM-L-6-v2 (fast) · bge-reranker-v2-m3 (strong, multilingual)' },
    { k: 'Hosted', v: 'Cohere rerank-v3.5 · Voyage rerank-2 · Jina reranker' },
    { k: 'sentence-transformers', v: 'CrossEncoder(m).predict(pairs) · .rank(q, docs, top_k)' },
    { k: 'Latency', v: '≈ N × forward pass; shrink N, truncate, batch, GPU, cache' },
    { k: 'Cannot fix', v: 'recall: check recall@N before blaming the reranker' },
    { k: 'Abstention gate', v: 'calibrated threshold on top rerank score' },
    { k: 'Fair test', v: 'same final k; report hit@k, MRR, faithfulness, p95' },
  ],
  commonWrongAnswers: [
    { wrong: '"Just increase k instead of reranking."', right: 'Higher k adds noise and tokens; reranking keeps k small while putting the best evidence first.' },
    { wrong: '"Rerankers improve recall."', right: 'They improve precision and ordering within the candidates; recall is fixed by stage 1.' },
    { wrong: '"A cross-encoder is just a better embedding model."', right: 'It does not produce reusable embeddings at all; it scores (query, document) pairs jointly.' },
  ],
  topicNotes: {
    'Retrieve many, rerank, send the best':
      'Stage 1 retrieves a wide candidate set (30–100) optimised for **recall**; stage 2 reranks with an accurate model optimised for **precision**; only the top 3–6 go to the LLM. You get better evidence with fewer prompt tokens than simply raising k.',
    'Cross-encoder & reranking models':
      'Cross-encoders score a (query, chunk) pair jointly, with full attention between the two. Use `sentence_transformers.CrossEncoder` with `ms-marco-MiniLM-L-6-v2` (fast, English) or `BAAI/bge-reranker-v2-m3` (multilingual), or a hosted reranker (Cohere, Voyage, Jina).\n\n```python\nscores = CrossEncoder("cross-encoder/ms-marco-MiniLM-L-6-v2").predict([(q, d) for d in docs])\n```',
    'Relevance gained, latency added':
      'Reranking typically lifts MRR/precision substantially, but costs one forward pass per candidate (often 100–400 ms) or a paid API call. Control it with smaller N, chunk truncation, batching, GPUs and timeouts with a fallback to first-stage order.',
    'When reranking adds little':
      'If first-stage results are already precise, if the right chunk is not in the candidates at all (a recall problem), if the corpus is tiny, or if latency budgets are extreme, reranking may not pay off. A general reranker can also underperform on specialised domains. Always A/B at equal final k.',
  },
  videos: [
    { id: 'pJdMxwXBsk0', topic: 'Retrieve many, rerank, send the best', note: 'CampusX retrievers video: includes contextual compression and MMR, the LangChain building blocks around post-retrieval filtering and reordering.' },
  ],
  practice: {
    title: 'Add a reranker and prove it helps',
    steps: [
      'Take your baseline RAG from M4.9 and its golden set (30+ questions with gold chunk ids).',
      'Measure recall@50 for stage 1. If it is below ~90%, note that reranking cannot exceed it.',
      'Add `ms-marco-MiniLM-L-6-v2` reranking with N=50, top_n=4 and record hit@4, MRR and p95 latency vs the baseline at k=4.',
      'Swap in `bge-reranker-v2-m3` (or Cohere Rerank) and repeat.',
      'Calibrate an abstention threshold on the top reranker score using your unanswerable questions.',
      'Write a 5-line recommendation: which reranker, which N and top_n, and the latency it costs.',
    ],
    stretch: ['Sweep N ∈ {20, 50, 100} and plot MRR vs p95 latency.', 'Try an LLM-based listwise reranker on the top 20 and compare cost per query.'],
  },
};
