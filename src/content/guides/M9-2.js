export default {
  summary:
    'Design the knowledge layer of an AI system: decide where each kind of knowledge should come from, build the ingestion → retrieval → reranking → context assembly → generation pipeline, combine retrieval methods, and handle freshness, permissions and provenance at scale.',
  difficulty: 'advanced',
  estMinutes: 100,
  whyInterviewersAsk: [
    '"Design a chatbot over company documents" is the single most common AI system-design question, and the knowledge layer is most of the answer.',
    'Most production RAG failures are retrieval failures, so interviewers probe chunking, hybrid search, reranking and evaluation of retrieval separately from generation.',
    'Access control in retrieval (users must never see chunks they cannot open) is a classic senior-level probe.',
    'Freshness and re-indexing strategy separate demo-quality RAG from systems that survive real document churn.',
  ],
  keyTerms: [
    { term: 'Parametric knowledge', definition: 'What the model learned in training. Free to use, but frozen at a cut-off date, unverifiable and not private.' },
    { term: 'Ingestion pipeline', definition: 'The offline path: load → parse → clean → chunk → enrich metadata → embed → index. Runs on document change.' },
    { term: 'Hybrid retrieval', definition: 'Combining dense (vector) search with sparse keyword search (BM25) and fusing the results, often with Reciprocal Rank Fusion.' },
    { term: 'Reranker', definition: 'A cross-encoder model that scores (query, chunk) pairs together. Slower than vector search, much more precise; used on the top 20–100 candidates.' },
    { term: 'Context assembly', definition: 'Choosing, ordering, deduplicating and formatting retrieved chunks (with source ids) inside a token budget before generation.' },
    { term: 'Provenance', definition: 'Metadata that records where each chunk came from (document, section, version, URL, timestamp), enabling citations and audits.' },
    { term: 'Document-level ACL', definition: 'Permission metadata stored with each chunk and enforced as a filter at query time, so retrieval respects who can read what.' },
    { term: 'Recall@k', definition: 'Fraction of questions where at least one relevant chunk appears in the top k retrieved results. The first metric to check in RAG.' },
    { term: 'GraphRAG', definition: 'Retrieval over an entity/relationship graph built from documents, useful for multi-hop and "summarise across the corpus" questions.' },
  ],
  concept: {
    analogy:
      'Think of a hospital doctor. Some knowledge is in their head (anatomy: **parametric**). The patient\'s chart is clipped to the bed for this visit (**context**). Lab results are fetched from the records system when needed (**retrieval**). The pharmacy system is queried live for drug stock (**tools**). The doctor\'s notes from last week persist in the file (**memory**). A good hospital decides deliberately where each fact lives, keeps the records fresh, and never shows one patient\'s chart to another.',
    plain:
      'The model only knows what it was trained on plus whatever you put in the prompt. The knowledge architecture decides, for every kind of information, **where it comes from and when it is fetched**: stable general facts from the model, small always-needed instructions in the system prompt, large or private corpora via retrieval, live data via tool/API calls, and user-specific history via memory. For retrieval, the quality of what reaches the prompt is decided by a pipeline of stages, each of which can fail independently.',
    precise:
      'A context pipeline has an **offline path** (ingest, parse, chunk, enrich, embed, index with metadata such as ACLs and timestamps) and an **online path** (query understanding/rewriting → candidate retrieval from one or more indexes → filtering by permissions and freshness → fusion → reranking → context assembly within a token budget → grounded generation with citations). Each stage has its own metrics: parse quality, recall@k for retrieval, precision/nDCG after reranking, and faithfulness/answer relevance for generation.',
    internals: [
      {
        heading: '1. Where should knowledge come from?',
        body:
          '| Knowledge | Example | Best source | Why |\n|---|---|---|---|\n| General, stable | grammar, common facts, coding idioms | Model (parametric) | Free; no retrieval needed |\n| Small, always relevant | brand tone, output format, product list of 20 items | System prompt / cached prefix | Fits in context; provider prompt caching makes it cheap |\n| Large, private, slowly changing | policies, manuals, wikis, tickets | RAG over an index | Too big for context; needs citations |\n| Live / transactional | order status, stock, prices, calendar | Tools / APIs | Must be exact and current; never index it |\n| Per-user, evolving | preferences, past conversations | Memory store | Scoped to user; summarised over time |\n| Relationships across many docs | "which suppliers affect product X?" | Graph / SQL | Multi-hop structure vectors miss |\n\nRule: **if it must be exact and current, call a tool; if it is big and textual, retrieve it; if it is small and always needed, keep it in context.**',
      },
      {
        heading: '2. The full context pipeline, stage by stage',
        body:
          '**Offline (ingestion):** connectors (Drive, Confluence, S3) → parsing (PDF/HTML/tables; this is where many bugs live) → cleaning → chunking (structure-aware, ~300–800 tokens with overlap, keep headings) → enrichment (title, section, doc version, updated_at, ACL groups, language) → embedding → upsert into vector + keyword indexes.\n\n**Online (query time):**\n1. *Query understanding*: rewrite follow-ups into standalone questions, detect intent, extract filters (product, date).\n2. *Candidate retrieval*: vector top-50 + BM25 top-50, **pre-filtered** by ACL and metadata.\n3. *Fusion*: Reciprocal Rank Fusion merges ranked lists without score calibration.\n4. *Reranking*: cross-encoder rescoring of top 50 → keep top 5–8.\n5. *Context assembly*: dedupe, order (most relevant first and last), respect a token budget, label each chunk with a source id.\n6. *Generation*: prompt instructs "answer only from sources, cite [n], say you do not know otherwise".\n7. *Post-check*: verify cited ids exist; optional faithfulness check.',
      },
      {
        heading: '3. Combining retrieval approaches',
        body:
          '- **Dense vectors** catch paraphrases ("reset login" ≈ "forgot password") but miss exact identifiers, codes and rare names.\n- **BM25 / keyword** nails exact tokens (`ERR-4031`, SKU numbers, legal clause ids) but misses synonyms.\n- **Hybrid + RRF** is the strong default for enterprise text: robust gains at low cost.\n- **Metadata / SQL filters** for structured constraints (region = EU, version = 3.2, date > last quarter).\n- **Graph retrieval** for multi-hop or corpus-wide questions; expensive to build and maintain, so justify it with failing eval cases.\n- **Rerankers** (Cohere Rerank, bge-reranker, Voyage) are usually the single best quality upgrade after hybrid search.\n\nAdd a method only when error analysis shows a class of questions failing without it.',
      },
      {
        heading: '4. Freshness, access control, scale and provenance',
        body:
          '**Freshness:** event-driven re-indexing (webhooks / change data capture) for important sources, scheduled crawls for the rest; store `content_hash` so unchanged documents are skipped; delete chunks of removed documents (tombstones). Track **index lag** as a metric.\n\n**Access control:** store ACL groups on every chunk and filter **inside the query** (pre-filter), never after generation. Sync permission changes as eagerly as content changes; revoked access must take effect fast.\n\n**Scale:** millions of chunks fit comfortably in pgvector with HNSW or in Qdrant; beyond that, shard by tenant, use quantization, and keep embedding model versions so you can re-embed in the background.\n\n**Provenance:** every chunk carries `doc_id`, `title`, `url`, `section`, `version`, `updated_at`. That powers citations, "last updated" hints, debugging ("which chunk caused this answer?") and compliance audits.',
      },
      {
        heading: '5. Retrieve dynamically or hold in context?',
        body:
          'Long-context models (1M tokens) tempt you to "just put everything in". Weigh it:\n\n| Hold in context | Retrieve dynamically |\n|---|---|\n| Small (≲ 20–50k tokens), needed on most requests | Large corpus, each request needs a small slice |\n| Stable across requests → benefits from prompt caching | Changes often or per-user permissions differ |\n| Needs whole-document reasoning (one contract) | Needs citations to specific passages |\n\nCosts to remember: every token in context is paid on every call (unless cached), long prompts raise TTFT, and models attend unevenly to the middle of very long contexts. State that is *not* text (cart, workflow step, user settings) belongs in an external store and is injected as a compact summary.',
      },
    ],
  },
  animations: [
    {
      title: 'Query-time context pipeline',
      nodes: [
        { id: 'user', label: 'User', sub: 'asks a question', icon: 'user' },
        { id: 'api', label: 'Query service', sub: 'rewrite + filters', icon: 'server' },
        { id: 'ret', label: 'Hybrid retriever', sub: 'vector + BM25', icon: 'vector' },
        { id: 'rr', label: 'Reranker', sub: 'cross-encoder', icon: 'brain' },
        { id: 'asm', label: 'Context assembler', sub: 'budget + sources', icon: 'doc' },
        { id: 'llm', label: 'LLM', sub: 'grounded answer', icon: 'llm' },
      ],
      steps: [
        { from: 'user', to: 'api', label: '"and for contractors?"', detail: 'A follow-up question. The query service rewrites it using chat history into "What is the parental leave policy for contractors in Germany?" and extracts filters (country = DE).' },
        { from: 'api', to: 'ret', label: 'Search with ACL filter', detail: 'Vector top-50 and BM25 top-50 run in parallel, both pre-filtered to chunks whose acl_groups intersect the user\'s groups and whose status is current.' },
        { from: 'ret', to: 'ret', label: 'Fuse with RRF', detail: 'Reciprocal Rank Fusion merges the two ranked lists into ~70 unique candidates without having to calibrate cosine vs BM25 scores.' },
        { from: 'ret', to: 'rr', label: 'Top 50 candidates', detail: 'The cross-encoder scores each (query, chunk) pair jointly. This catches chunks that are semantically close but do not answer the question.' },
        { from: 'rr', to: 'asm', label: 'Top 6 chunks', detail: 'Low-scoring chunks are dropped. If nothing clears the threshold, the system will abstain rather than guess.' },
        { from: 'asm', to: 'asm', label: 'Dedupe, order, budget', detail: 'Near-duplicate chunks removed, best chunks placed first, total kept under ~3k tokens, each labelled [1]..[6] with title, section and updated_at.' },
        { from: 'asm', to: 'llm', label: 'Prompt with sources', detail: 'Instructions: answer only from the sources, cite [n] after each claim, say "I could not find this" otherwise.' },
        { from: 'llm', to: 'user', label: 'Answer + citations', detail: 'The UI renders citations as links to the exact document version. Cited ids are validated against the provided sources before display.' },
      ],
    },
    {
      title: 'Ingestion and freshness pipeline',
      nodes: [
        { id: 'src', label: 'Source system', sub: 'Confluence / Drive', icon: 'doc' },
        { id: 'q', label: 'Change queue', sub: 'webhook events', icon: 'queue' },
        { id: 'work', label: 'Ingest worker', sub: 'parse, chunk, embed', icon: 'code' },
        { id: 'idx', label: 'Index', sub: 'pgvector + tsvector', icon: 'db' },
        { id: 'mon', label: 'Monitoring', sub: 'index lag, errors', icon: 'chart' },
      ],
      steps: [
        { from: 'src', to: 'q', label: 'page.updated event', detail: 'The source emits a change event (or a scheduled crawler detects a new modified time). Permission changes are events too.' },
        { from: 'q', to: 'work', label: 'Dequeue job', detail: 'A queue decouples bursts of edits from indexing capacity and gives retries with a dead-letter queue for documents that fail to parse.' },
        { from: 'work', to: 'work', label: 'Hash check', detail: 'If the content_hash is unchanged (only metadata changed), skip re-embedding and just update ACL/metadata. Saves most embedding cost.' },
        { from: 'work', to: 'work', label: 'Parse → chunk → embed', detail: 'Structure-aware chunking keeps headings with their paragraphs; each chunk gets doc_id, version, section, updated_at and acl_groups.' },
        { from: 'work', to: 'idx', label: 'Atomic upsert', detail: 'Insert new chunks for the new version, then delete chunks of the old version in one transaction, so queries never see a half-updated document.' },
        { from: 'idx', to: 'mon', label: 'Emit lag metric', detail: 'now() minus source modified time is recorded as index lag. Alert if important sources exceed the freshness SLO (e.g. 15 minutes).' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Reciprocal Rank Fusion: merging vector and keyword results',
      language: 'python',
      code: `from collections import defaultdict


def rrf(rankings: list[list[str]], k: int = 60) -> list[tuple[str, float]]:
    """Reciprocal Rank Fusion: score(d) = sum over lists of 1 / (k + rank)."""
    scores: dict[str, float] = defaultdict(float)
    for ranked in rankings:
        for rank, doc_id in enumerate(ranked, start=1):
            scores[doc_id] += 1.0 / (k + rank)
    return sorted(scores.items(), key=lambda kv: kv[1], reverse=True)


vector_hits = ["d3", "d1", "d7", "d2"]    # semantic neighbours of the query
keyword_hits = ["d1", "d9", "d3", "d4"]   # BM25 matches, e.g. exact error code

for doc_id, score in rrf([vector_hits, keyword_hits]):
    print(doc_id, round(score, 4))`,
      explanation:
        'RRF only uses **ranks**, so you never have to compare a cosine similarity with a BM25 score (which live on different scales). Documents found by **both** retrievers (`d1`, `d3`) rise to the top. `k=60` is the standard constant from the original paper; it damps the influence of the very top ranks. Feed the fused top-50 into a reranker next.',
      output: 'd1 0.0325\nd3 0.0323\nd9 0.0161\nd7 0.0159\nd2 0.0156\nd4 0.0156',
    },
    {
      title: 'Hybrid search in Postgres with ACL and freshness filters (pgvector)',
      language: 'sql',
      code: `-- CREATE EXTENSION IF NOT EXISTS vector;
CREATE TABLE IF NOT EXISTS chunks (
  id          bigserial PRIMARY KEY,
  doc_id      text NOT NULL,
  version     int  NOT NULL,
  title       text,
  section     text,
  url         text,
  body        text NOT NULL,
  updated_at  timestamptz NOT NULL,
  acl_groups  text[] NOT NULL,            -- who may read this chunk
  is_current  boolean NOT NULL DEFAULT true,
  embedding   vector(1536),
  tsv         tsvector GENERATED ALWAYS AS (to_tsvector('english', body)) STORED
);
CREATE INDEX IF NOT EXISTS chunks_hnsw ON chunks USING hnsw (embedding vector_cosine_ops);
CREATE INDEX IF NOT EXISTS chunks_tsv  ON chunks USING gin (tsv);
CREATE INDEX IF NOT EXISTS chunks_acl  ON chunks USING gin (acl_groups);

-- $1 = query embedding, $2 = query text, $3 = user's groups (text[])
WITH allowed AS (
  SELECT * FROM chunks
  WHERE is_current AND acl_groups && $3          -- permission PRE-filter
),
vec AS (
  SELECT id, row_number() OVER (ORDER BY embedding <=> $1) AS r
  FROM allowed ORDER BY embedding <=> $1 LIMIT 50
),
kw AS (
  SELECT id, row_number() OVER (ORDER BY ts_rank_cd(tsv, q) DESC) AS r
  FROM allowed, websearch_to_tsquery('english', $2) AS q
  WHERE tsv @@ q
  ORDER BY ts_rank_cd(tsv, q) DESC LIMIT 50
),
fused AS (
  SELECT id, sum(1.0 / (60 + r)) AS rrf
  FROM (SELECT * FROM vec UNION ALL SELECT * FROM kw) s
  GROUP BY id
)
SELECT c.id, c.doc_id, c.version, c.title, c.section, c.url, c.updated_at, c.body, f.rrf
FROM fused f JOIN chunks c USING (id)
ORDER BY f.rrf DESC
LIMIT 50;`,
      explanation:
        'One query gives you dense + sparse retrieval, RRF fusion, **permission filtering before ranking**, and provenance columns for citations. `acl_groups && $3` means "arrays overlap". `is_current` lets ingestion swap document versions atomically. With a highly selective ACL filter, HNSW may return too few rows; pgvector 0.8+ supports iterative index scans (`SET hnsw.iterative_scan = relaxed_order;`) to keep recall up, or you can partition by tenant.',
    },
    {
      title: 'Context assembly with a token budget and numbered sources',
      language: 'python',
      code: `import hashlib

chunks = [  # already reranked, best first
    {"doc": "leave-policy-v7", "section": "Contractors", "updated": "2026-11-02",
     "score": 0.91, "text": "Contractors are not eligible for paid parental leave."},
    {"doc": "leave-policy-v7", "section": "Contractors", "updated": "2026-11-02",
     "score": 0.90, "text": "Contractors are not eligible for paid parental leave."},  # duplicate
    {"doc": "de-handbook", "section": "Leave", "updated": "2026-09-15",
     "score": 0.74, "text": "In Germany, statutory Elternzeit applies to all employees."},
    {"doc": "old-faq", "section": "Misc", "updated": "2021-01-10",
     "score": 0.22, "text": "Ask HR about leave."},
]


def approx_tokens(text: str) -> int:
    return max(1, len(text) // 4)  # use tiktoken/provider counters in production


def assemble(chunks: list[dict], budget: int = 40, min_score: float = 0.5) -> tuple[str, list[dict]]:
    seen, used, parts, spent = set(), [], [], 0
    for c in chunks:
        if c["score"] < min_score:
            continue
        h = hashlib.sha1(c["text"].strip().lower().encode()).hexdigest()
        if h in seen:
            continue
        cost = approx_tokens(c["text"])
        if spent + cost > budget:
            break
        seen.add(h)
        spent += cost
        used.append(c)
        n = len(used)
        parts.append(f"[{n}] ({c['doc']} > {c['section']}, updated {c['updated']})\\n{c['text']}")
    return "\\n\\n".join(parts), used


context, sources = assemble(chunks)
print(context)
print("sources used:", [s["doc"] for s in sources])
if not sources:
    print("-> abstain: no source cleared the threshold")`,
      explanation:
        'Assembly is where many "the model hallucinated" bugs actually start: duplicates waste budget, low-score chunks add noise, and missing labels make citations impossible. This function drops weak chunks, deduplicates by content hash, enforces a token budget and labels each chunk with provenance so the prompt can require `[n]` citations. An empty result is a signal to **abstain**, not to let the model guess.',
      output:
        '[1] (leave-policy-v7 > Contractors, updated 2026-11-02)\nContractors are not eligible for paid parental leave.\n\n[2] (de-handbook > Leave, updated 2026-09-15)\nIn Germany, statutory Elternzeit applies to all employees.\nsources used: [\'leave-policy-v7\', \'de-handbook\']',
    },
  ],
  gotchas: [
    { title: 'Filtering permissions after generation', body: 'If restricted chunks reach the prompt, the model can paraphrase them; post-filtering the answer is too late. Enforce ACLs **in the retrieval query** and test it with a user who lacks access.' },
    { title: 'Indexing live data', body: 'Prices, stock and order status go stale the moment you index them. Fetch them with a tool call at query time.' },
    { title: 'Evaluating only the final answer', body: 'When answers are wrong you cannot tell whether retrieval or generation failed. Measure **recall@k** on retrieval separately from faithfulness on generation.' },
    { title: 'Never deleting old chunks', body: 'Updating a document by inserting new chunks without removing old versions leaves contradictory sources. Version chunks and swap atomically; handle deletions with tombstones.' },
    { title: 'Stuffing more context to fix quality', body: 'Doubling top-k often lowers quality (more distractors), raises latency and cost. Prefer a reranker and a tighter, better-ordered context.' },
    { title: 'Changing the embedding model in place', body: 'Vectors from different embedding models are not comparable. Re-embed into a new index/column and switch over once it is complete.' },
  ],
  productionReality:
    '**Typical failures:** PDF tables parsed into garbage; a policy updated last week but the index still serves the old version; a follow-up question ("what about contractors?") retrieved nothing because it was not rewritten; an intern seeing a board-only document because ACLs were synced nightly; exact error codes missed by vector search.\n\n**How to diagnose:** log the rewritten query, the retrieved chunk ids with scores and the final prompt for every request (with appropriate redaction). For a bad answer, check in order: was the right document ingested and current? was it retrieved in the top 50? did the reranker keep it? did assembly include it? did the model use it? Each answer points to a different fix.',
  tradeoffs: [
    { option: 'Long context (stuff everything)', pros: 'Simple, whole-document reasoning', cons: 'Cost per call, higher TTFT, lost-in-the-middle, no per-user permissions', useWhen: 'Small stable corpus, or a single document per task' },
    { option: 'Vector-only RAG', pros: 'Easy, handles paraphrases', cons: 'Misses exact identifiers and rare terms', useWhen: 'Prototypes, conversational content' },
    { option: 'Hybrid + reranker', pros: 'Strong default quality on enterprise text', cons: 'Extra index and ~50–200 ms rerank latency', useWhen: 'Most production document assistants' },
    { option: 'GraphRAG', pros: 'Multi-hop and corpus-wide questions', cons: 'Costly extraction, hard to keep fresh', useWhen: 'Eval cases show relationship questions failing' },
    { option: 'Tools / APIs', pros: 'Exact, live data with proper auth', cons: 'Tool latency, need for schemas and permissions', useWhen: 'Transactional or rapidly changing data' },
  ],
  interview: [
    { level: 'basic', q: 'Design the knowledge layer for a chatbot over company documents.', a: 'Offline: connectors per source, parsing, structure-aware chunking, metadata (doc id, version, section, updated_at, ACL groups), embeddings, and a hybrid index (e.g. pgvector + full-text, or Qdrant with sparse vectors). Online: rewrite the query with chat history, hybrid retrieval pre-filtered by the user\'s permissions, RRF fusion, rerank to the top ~6, assemble a budgeted context with numbered sources, and generate with a "cite or abstain" prompt. I evaluate retrieval (recall@k) and generation (faithfulness) separately and track index lag.' },
    { level: 'basic', q: 'When should information come from a tool call instead of RAG?', a: 'When it must be exact and current, or is transactional: order status, inventory, account balance, calendar. Indexing it creates stale copies and permission problems. Tools call the system of record with the user\'s credentials at query time.' },
    { level: 'intermediate', q: 'Why use hybrid retrieval rather than vector search alone?', a: 'Dense vectors handle paraphrases but are weak on exact tokens such as error codes, SKUs, names and clause numbers. BM25 is the opposite. Fusing both, typically with Reciprocal Rank Fusion, gives better recall across query types at little cost. A reranker on top then improves precision.' },
    { level: 'intermediate', q: 'How do you enforce document permissions in RAG?', a: 'Store ACL groups (or tenant id) on every chunk, resolve the user\'s groups from the identity provider at request time, and filter inside the retrieval query so restricted chunks never reach the prompt. Sync permission changes as events, not nightly. For strict multi-tenancy, use separate collections or row-level security. I add tests where a user without access asks about a restricted document.' },
    { level: 'intermediate', q: 'A document was updated yesterday but the bot still quotes the old version. What do you check?', a: 'Whether the change event fired and the ingest job ran (queue, dead-letter queue, parse errors); whether new chunks were written but old ones not deleted (version swap); whether a cache (retrieval or semantic response cache) is serving the old answer; and the index-lag metric for that source. The fix is usually atomic version swaps plus cache invalidation keyed on doc version.' },
    { level: 'intermediate', q: 'What would you put in the context window permanently versus retrieve?', a: 'Permanently: system instructions, output format, small stable reference data needed on most calls, ideally as a stable prefix so provider prompt caching cuts cost and TTFT. Retrieve: large corpora where each request needs a small slice, content with per-user permissions, and anything that needs citations. Exact live data comes from tools; per-user evolving state from a memory store as a compact summary.' },
    { level: 'advanced', q: 'Your RAG system answers 70% correctly. How do you find out where it fails?', a: 'Build an eval set with questions and the ids of the chunks that answer them. Measure recall@50 after retrieval, recall@6 after reranking, then faithfulness and correctness of the answers given the context. If recall@50 is low: parsing, chunking, missing documents or query rewriting. If recall@50 is fine but recall@6 is low: reranker or fusion. If context is right but answers are wrong: prompt, model or context ordering. Fix the biggest bucket first.' },
    { level: 'advanced', q: 'When would you introduce GraphRAG?', a: 'Only when evals show a class of questions failing that need relationships across documents (multi-hop: "which customers are affected by supplier X\'s delay?") or corpus-level summaries. Graph construction with LLM entity extraction is expensive and hard to keep fresh, so I would often first try structured metadata, SQL over extracted tables, or query decomposition, and add a graph only for the domain that needs it.' },
    { level: 'advanced', q: 'You need to switch to a better embedding model on a 50M-chunk index. How?', a: 'Embed into a new column or collection in the background with a versioned embedding model id, throttled by a queue. Run the retrieval eval set against both indexes; shadow-query the new one with real traffic to compare. Switch reads with a flag once quality is confirmed and backfill is complete, keep the old index for rollback, then delete it. Never mix vectors from two models in one index.' },
    { level: 'advanced', q: 'How do you handle a 1M-token context model: does it remove the need for RAG?', a: 'Not for most enterprise cases. Stuffing the corpus costs input tokens on every call, raises TTFT to many seconds, cannot enforce per-user permissions, gives weaker citations and attention degrades in very long contexts. Long context is great for reasoning over one large document or a small stable set, ideally with prompt caching. I would use it alongside retrieval: retrieve the relevant documents, then give the model whole documents rather than tiny chunks.' },
  ],
  quiz: [
    { q: 'Where should live order status come from?', options: ['The model\'s training data', 'A RAG index updated nightly', 'A tool call to the order system', 'The system prompt'], answer: 2, explain: 'Exact, current, transactional data should be fetched from the system of record at query time.' },
    { q: 'Which retrieval method is best at matching an exact error code like ERR-4031?', options: ['Dense embeddings', 'BM25 keyword search', 'Graph traversal', 'Semantic cache'], answer: 1, explain: 'Sparse keyword search matches exact tokens that embeddings often blur.' },
    { q: 'Where should document permissions be enforced?', options: ['In the prompt ("do not reveal restricted info")', 'By filtering the final answer', 'As a filter in the retrieval query', 'Only in the UI'], answer: 2, explain: 'Pre-filtering ensures restricted chunks never reach the model.' },
    { q: 'What does Reciprocal Rank Fusion use to combine result lists?', options: ['Raw similarity scores', 'Ranks only', 'Document length', 'Embedding norms'], answer: 1, explain: 'RRF sums 1/(k + rank), avoiding calibration between different score scales.' },
    { q: 'Answers are wrong, yet the correct chunk is in the top-50 but not the top-6. What do you fix first?', options: ['Chunking', 'The reranker / fusion stage', 'The LLM', 'The ingestion connector'], answer: 1, explain: 'Retrieval found it; the ranking stage dropped it.' },
    { q: 'Why is "put the whole corpus in a 1M context" usually a poor default?', options: ['Models cannot read that much', 'Cost, TTFT, permissions and attention degradation', 'It breaks streaming', 'Embeddings stop working'], answer: 1, explain: 'Every token is paid each call, latency rises, and per-user access cannot be enforced.' },
  ],
  cheatsheet: [
    { k: 'Knowledge sources', v: 'model · prompt · RAG · tools · memory · graph/SQL' },
    { k: 'Rule of thumb', v: 'exact & live → tool; big & textual → RAG; small & always → context' },
    { k: 'Offline path', v: 'connect → parse → chunk → enrich (ACL, version) → embed → index' },
    { k: 'Online path', v: 'rewrite → hybrid retrieve (pre-filter) → RRF → rerank → assemble → generate → verify' },
    { k: 'RRF', v: 'score = Σ 1/(60 + rank)' },
    { k: 'Chunk metadata', v: 'doc_id, version, section, url, updated_at, acl_groups, content_hash' },
    { k: 'Retrieval metric', v: 'recall@k before rerank, precision/nDCG after' },
    { k: 'Generation metric', v: 'faithfulness, answer relevance, citation accuracy' },
    { k: 'Freshness', v: 'event-driven re-index, hash skip, atomic version swap, index-lag SLO' },
    { k: 'Embedding upgrade', v: 'new index, backfill, shadow-eval, switch, keep rollback' },
  ],
  commonWrongAnswers: [
    { wrong: '"Tell the model in the system prompt not to reveal restricted documents."', right: 'Prompts are not access control. Filter by ACL in the retrieval query.' },
    { wrong: '"If quality is low, increase top-k."', right: 'More chunks often add noise. Diagnose with recall@k and add a reranker or fix chunking.' },
    { wrong: '"Long-context models make RAG obsolete."', right: 'They change chunk sizes and help per-document reasoning, but cost, latency, permissions and citations still favour retrieval.' },
  ],
  topicNotes: {
    'Where knowledge should come from':
      'Classify each kind of information: stable general knowledge from the **model**, small always-needed instructions in the **prompt**, large private corpora via **RAG**, exact live data via **tools/APIs**, per-user evolving state via **memory**, and relationships via **graph/SQL**. The deciding questions are size, freshness, exactness and who is allowed to see it.',
    'The full context pipeline':
      'Offline: ingest → parse → chunk → enrich metadata → embed → index. Online: query rewrite → candidate retrieval → filtering → fusion → reranking → context assembly → generation → verification. Each stage has its own failure modes and metrics, so log intermediate outputs (rewritten query, chunk ids and scores) to debug bad answers.',
    'Combining retrieval approaches':
      'Vectors catch meaning, BM25 catches exact tokens, metadata filters enforce structure, and graphs answer multi-hop questions. Hybrid search fused with RRF plus a cross-encoder reranker is the strong default. Add graph or other methods only when a measured class of questions fails.',
    'Freshness, access control & provenance':
      'Re-index on change events, skip unchanged content with hashes, and swap document versions atomically so old chunks disappear. Store ACL groups on every chunk and pre-filter in the query; sync permission changes quickly. Keep provenance (doc, version, section, URL, updated_at) for citations, debugging and audits, and monitor index lag.',
    'Retrieved dynamically or held in context':
      'Keep small, stable, frequently-needed information in the prompt (as a cacheable prefix); retrieve large, changing or permissioned corpora per request. Live state lives in external stores and is injected as compact summaries. Long context costs tokens on every call, raises TTFT and degrades attention, so it complements rather than replaces retrieval.',
  },
  videos: [
    { id: 'X0btK9X0Xnk', topic: 'The full context pipeline', note: 'How RAG works end to end: indexing, retrieval, augmentation and generation.' },
    { id: 'pJdMxwXBsk0', topic: 'Combining retrieval approaches', note: 'Retriever types in LangChain, including multi-query and contextual compression.' },
    { id: '41XDn81nR5c', topic: 'The full context pipeline', note: 'Corrective RAG: grading retrieved documents and falling back to web search.' },
    { id: 'DcPKJrOF9Wo', topic: 'Retrieved dynamically or held in context', note: 'How LLM apps "remember": what lives in context versus external memory.' },
    { id: 'KrXBcokM3Tc', topic: 'Where knowledge should come from', note: 'Long-term memory as a separate knowledge source.' },
  ],
  practice: {
    title: 'Build and debug a permission-aware hybrid retriever',
    steps: [
      'Load 30 documents into Postgres with pgvector using the schema above, giving each an ACL group.',
      'Implement hybrid retrieval with RRF and print the top 10 with scores for 20 test questions.',
      'Label the relevant chunk ids for each question and compute recall@10 for vector-only, BM25-only and hybrid.',
      'Add a reranker (e.g. a bge-reranker cross-encoder) and compare recall@5.',
      'Update a document and verify the old version disappears from results; revoke a group and verify access is lost.',
    ],
    stretch: ['Emit an index-lag metric and alert when a document is more than 15 minutes stale.'],
  },
};
