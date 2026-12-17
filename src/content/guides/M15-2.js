export default {
  summary:
    'How to whiteboard, defend and debug a production-scale RAG system in an interview: messy-document ingestion, serving thousands of concurrent users, splitting into stateless services over stateful stores, queues, fallbacks, storage choices, SLAs, IAM, secrets, CI/CD, and a systematic method for the classic "quality dropped after a week" debugging question.',
  difficulty: 'advanced',
  estMinutes: 120,
  whyInterviewersAsk: [
    'RAG is the most deployed GenAI pattern in enterprises, so nearly every AI Engineer loop has a RAG design or debugging round.',
    'A demo "retriever → LLM" answer is the most common failure; interviewers want ingestion, scale, security and evals.',
    'The "quality dropped after a week" question tests whether you debug by isolating stages with data or by guessing.',
    'It reveals whether you understand distributed-systems basics (statelessness, queues, idempotency, fallbacks) applied to AI.',
  ],
  keyTerms: [
    { term: 'Ingestion pipeline', definition: 'The offline/async path: fetch documents → parse (layout, tables, OCR) → chunk → enrich metadata → embed → index. It runs continuously as documents change.' },
    { term: 'Query path', definition: 'The online path: authenticate → rewrite query → retrieve (hybrid) → filter by permissions → rerank → build context → generate → cite → log.' },
    { term: 'Hybrid retrieval', definition: 'Combining lexical search (BM25) with dense vector search, usually fused with Reciprocal Rank Fusion, then reranked by a cross-encoder.' },
    { term: 'Golden set', definition: 'A versioned set of real questions with known relevant documents and reference answers, used to measure retrieval recall and answer quality on every change.' },
    { term: 'Document-level ACL', definition: 'Permission metadata stored with each chunk so retrieval only returns content the requesting user is allowed to see.' },
    { term: 'Idempotent upsert', definition: 'Writing a chunk keyed by a deterministic id (doc id + chunk hash) so re-processing the same document never creates duplicates.' },
    { term: 'SLO / SLA', definition: 'Service Level Objective is the internal target (p95 < 3s, 99.9% availability); SLA is the contractual promise with consequences.' },
    { term: 'Stage isolation', definition: 'Debugging by measuring each pipeline stage independently (ingestion, retrieval, generation, infra) to find where quality is lost.' },
  ],
  concept: {
    analogy:
      'A production RAG system is a **library with a reference desk**. Ingestion is the back office that receives deliveries of books in every condition (scanned, water-damaged, with fold-out tables), catalogues them and shelves them. The query path is the librarian at the desk: they check your library card (permissions), search the catalogue and the shelves, pick the five best pages and answer with citations. A demo RAG is one librarian with ten clean books. Production is a library with millions of books, a thousand visitors at once, new deliveries every hour and restricted sections.',
    plain:
      'In the interview, split RAG into **two pipelines**: an asynchronous **ingestion** pipeline that turns messy documents into searchable, permission-tagged chunks, and a synchronous **query** pipeline that must answer within a latency budget. Keep the services that run code stateless so they scale horizontally, and push all state into purpose-built stores. Then add the production layer: queues, fallbacks, observability, IAM, secrets and CI/CD with evals.',
    precise:
      'A production RAG architecture is a set of independently scalable services (ingestion workers, embedding service, retrieval service, reranker, orchestration API, LLM gateway) over stateful stores (object storage for raw files, a metadata DB, a vector index, a lexical index, optionally a graph DB, a cache). Quality is a product of stage-level metrics: **parse fidelity × chunk quality × retrieval recall@k × rerank precision × generation faithfulness**. A drop in end-to-end quality must therefore be traced to the stage whose metric moved.',
    internals: [
      {
        heading: '1. Ingestion for messy enterprise data',
        body:
          '- **Connectors** (SharePoint, Confluence, S3, Google Drive) emit change events or are polled; each document gets a stable id, a version and its ACLs.\n- **Parsing by type**: layout-aware PDF parsing (Docling, Unstructured, Azure Document Intelligence, AWS Textract), OCR for scans, table extraction to Markdown/HTML so rows stay intact, captions or VLM descriptions for diagrams.\n- **Structure-aware chunking**: split on headings and sections, keep tables whole, attach breadcrumbs ("Policy > Travel > Per diem") and page numbers.\n- **Change handling**: hash each chunk; on update, re-embed only changed chunks and **delete stale ones**. Deleted source documents must be tombstoned from every index.\n- **Dead-letter queue** for documents that fail parsing, with metrics on failure rate per type.',
      },
      {
        heading: '2. Serving many concurrent users over a large corpus',
        body:
          'Do the arithmetic aloud: 5k concurrent users × 1 question per 30s ≈ **170 QPS** at peak. Each query does 1 embedding call, 1 vector search, 1 BM25 search, 1 rerank of ~50 candidates and 1 LLM call of ~4k input tokens.\n\n- The **LLM call dominates latency and cost**, so cache (exact + semantic), stream tokens, and cap context.\n- Vector search on 50M chunks: HNSW in Qdrant/Milvus/OpenSearch/pgvector with **sharding and replicas**; filter by tenant and ACL *inside* the search, not after.\n- Reranker is GPU-bound: batch requests, cap candidates, or use a hosted rerank API.\n- Autoscale stateless services on QPS/latency; rate-limit per tenant to protect shared capacity.',
      },
      {
        heading: '3. Services and where state lives',
        body:
          '| Service (stateless) | Store (stateful) |\n|---|---|\n| Ingestion workers | Object store (raw files, parsed output) |\n| Embedding service | Vector DB (chunks + embeddings + ACL metadata) |\n| Retrieval service | Search index (BM25 / OpenSearch) |\n| Orchestration API | Metadata DB (Postgres: docs, versions, jobs) |\n| LLM gateway | Cache (Redis: responses, embeddings, sessions) |\n| Reranker | Graph DB (optional: entities and relations) |\n\nStateless services can be killed, restarted and scaled without losing anything; conversation history and job state live in Redis/Postgres, not in process memory. This is what makes rolling deploys and autoscaling safe.',
      },
      {
        heading: '4. The production layer around RAG',
        body:
          '- **Queues** (SQS, Pub/Sub, Kafka, RabbitMQ) decouple ingestion bursts from embedding capacity and give retries plus DLQs.\n- **Fallbacks**: secondary LLM provider/region, BM25-only retrieval if the vector DB is degraded, cached answers, and a graceful "I could not find this" response.\n- **Observability & SLAs**: OpenTelemetry traces per stage, metrics (p50/p95 per stage, tokens, cost, cache hit rate, empty-retrieval rate), online quality signals (thumbs, faithfulness sampled by an LLM judge).\n- **Networking & IAM**: private subnets, VPC endpoints/private links to model providers, workload identity instead of static keys, least-privilege roles per service.\n- **Secrets & encryption**: secret manager, rotation, TLS in transit, KMS at rest, PII redaction before logging.\n- **CI/CD**: prompt, chunking and retriever configs are versioned code; every PR runs the golden-set eval; deploy with canary and automatic rollback.',
      },
      {
        heading: '5. "Quality dropped after a week": the stage-isolation method',
        body:
          '1. **Confirm and scope**: which metric moved, since when, for which users, tenants or document types? Correlate with the change log (deploys, prompt edits, provider model updates, index rebuilds, connector changes).\n2. **Replay the golden set** against today\'s system. If it still scores well, the problem is **query drift** (new kinds of questions) rather than a broken system.\n3. **Retrieval**: compute recall@k on failing queries. Are the right documents even in the index? Look for stale or duplicated chunks, failed ingestion (DLQ growth), embedding model mismatch between index and query, ACL filters suddenly excluding content.\n4. **Generation**: given the correct context, does the model answer correctly? If not: prompt change, provider silently updated the model, context truncation, temperature change.\n5. **Infrastructure**: timeouts causing fallback to BM25-only, reranker disabled under load, cache serving stale answers.\n6. Fix, add the failing queries to the golden set, and add an alert on the metric that would have caught it.',
      },
    ],
  },
  animations: [
    {
      title: 'Production RAG: query path under load',
      nodes: [
        { id: 'user', label: 'User', sub: 'SSO identity', icon: 'user' },
        { id: 'api', label: 'Orchestration API', sub: 'stateless, autoscaled', icon: 'server' },
        { id: 'cache', label: 'Cache', sub: 'Redis', icon: 'cache' },
        { id: 'ret', label: 'Retrieval', sub: 'hybrid + ACL filter', icon: 'vector' },
        { id: 'rerank', label: 'Reranker', sub: 'cross-encoder', icon: 'tool' },
        { id: 'llm', label: 'LLM gateway', sub: 'primary + fallback', icon: 'llm' },
      ],
      steps: [
        { from: 'user', to: 'api', label: 'Question + JWT', detail: 'The API validates the token and resolves the user\'s groups. Groups become a filter; the model never decides who may see what.' },
        { from: 'api', to: 'cache', label: 'Cache lookup', detail: 'Exact-match key on (normalised question, user permission scope, index version). A hit returns in milliseconds and skips the expensive LLM call.' },
        { from: 'api', to: 'ret', label: 'Hybrid search', detail: 'Query rewritten, then BM25 and vector search run in parallel with tenant and ACL filters inside the index query. Results fused with RRF, top ~50.' },
        { from: 'ret', to: 'rerank', label: '50 candidates', detail: 'A cross-encoder scores query–chunk pairs and keeps the top 5–8. It is GPU-bound, so requests are batched and candidates capped.' },
        { from: 'rerank', to: 'llm', label: 'Context + prompt', detail: 'The gateway enforces token budgets, applies retries with backoff, and fails over to a secondary model or region on 5xx/timeouts.' },
        { from: 'llm', to: 'api', label: 'Streamed answer + citations', detail: 'Tokens stream back so time-to-first-token stays low. Citations map to chunk ids so the UI can link to source pages.' },
        { from: 'api', to: 'user', label: 'Answer, trace id', detail: 'Every stage emitted an OpenTelemetry span with latency, token counts and retrieval ids. That trace is how you debug quality later.' },
      ],
    },
    {
      title: 'Debugging "quality dropped after a week"',
      nodes: [
        { id: 'alert', label: 'Quality alert', sub: 'thumbs-down ↑', icon: 'chart' },
        { id: 'changes', label: 'Change log', sub: 'deploys, model, data', icon: 'git' },
        { id: 'golden', label: 'Golden set replay', icon: 'doc' },
        { id: 'retr', label: 'Retrieval metrics', sub: 'recall@k', icon: 'vector' },
        { id: 'gen', label: 'Generation check', sub: 'faithfulness', icon: 'llm' },
        { id: 'fix', label: 'Fix + regression test', icon: 'shield' },
      ],
      steps: [
        { from: 'alert', to: 'changes', label: 'Scope & correlate', detail: 'When did it start, for which tenants and document types? Line it up with deploys, prompt edits, provider model updates, connector changes and index rebuilds.' },
        { from: 'changes', to: 'golden', label: 'Replay the golden set', detail: 'If the golden set still scores well, the system is fine and users are asking new kinds of questions (query drift). If it dropped, something in the system changed.' },
        { from: 'golden', to: 'retr', label: 'Is the right chunk retrieved?', detail: 'Measure recall@k on failing queries. Common culprits: stale or duplicated chunks, failed ingestion in the DLQ, a new embedding model used for queries but not the index, or ACL filters excluding content.' },
        { from: 'retr', to: 'gen', label: 'Given correct context, is the answer right?', detail: 'Feed the known-good chunks directly. If the answer is still wrong, suspect a prompt change, a silent provider model update, context truncation or a decoding change.' },
        { from: 'gen', to: 'fix', label: 'Fix the stage that moved', detail: 'Roll back or repair that stage only. Add the failing queries to the golden set and alert on the stage metric that would have caught it earlier.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Stage-isolation harness: is it retrieval or generation?',
      language: 'python',
      code: `# uv run isolate.py   (stdlib only; plug in your real retriever/generator)
from dataclasses import dataclass


@dataclass
class Case:
    question: str
    relevant_ids: set[str]  # chunk ids a human marked as containing the answer
    answer_keywords: set[str]


def recall_at_k(retrieved: list[str], relevant: set[str], k: int = 5) -> float:
    return len(set(retrieved[:k]) & relevant) / len(relevant) if relevant else 0.0


def answer_ok(answer: str, keywords: set[str]) -> bool:
    return all(k.lower() in answer.lower() for k in keywords)


def diagnose(cases, retrieve, generate, k=5):
    rows = []
    for c in cases:
        got = retrieve(c.question)
        r = recall_at_k(got, c.relevant_ids, k)
        e2e = answer_ok(generate(c.question, got[:k]), c.answer_keywords)
        oracle = answer_ok(generate(c.question, sorted(c.relevant_ids)), c.answer_keywords)
        stage = "ok" if e2e else ("generation" if not oracle else "retrieval")
        rows.append((c.question[:32], r, e2e, oracle, stage))
    for q, r, e2e, oracle, stage in rows:
        print(f"{q:<34} recall@{k}={r:.2f} e2e={e2e!s:<5} oracle_ctx={oracle!s:<5} -> {stage}")
    blame = [s for *_, s in rows if s != "ok"]
    print("failing stage counts:", {s: blame.count(s) for s in sorted(set(blame))})


# --- toy system that reproduces a real incident: stale index + a prompt regression ---
DOCS = {"c1": "Per diem is 60 EUR per day.", "c2": "Per diem was 45 EUR (2023 policy).",
        "c3": "Laptops are refreshed every 3 years."}

def retrieve(q):
    return ["c2", "c3"] if "per diem" in q.lower() else ["c3", "c1"]  # stale chunk c2 ranks first

def generate(q, ids):
    ctx = " ".join(DOCS[i] for i in ids)
    return "I don't know." if "laptop" in q.lower() else ctx  # prompt regression

cases = [Case("What is the per diem?", {"c1"}, {"60"}),
         Case("How often are laptops refreshed?", {"c3"}, {"3 years"})]
diagnose(cases, retrieve, generate)`,
      explanation:
        'The key move is the **oracle-context check**: feed the known-relevant chunks straight to the generator. If the oracle answer is right but end-to-end is wrong, retrieval is to blame; if even the oracle answer is wrong, generation (prompt/model/decoding) is to blame. Saying this aloud in an interview is a strong signal.',
      output: 'What is the per diem?              recall@5=0.00 e2e=False oracle_ctx=True  -> retrieval\nHow often are laptops refreshed?   recall@5=1.00 e2e=False oracle_ctx=False -> generation\nfailing stage counts: {\'generation\': 1, \'retrieval\': 1}',
    },
    {
      title: 'Idempotent, change-aware ingestion worker',
      language: 'python',
      code: `# uv run ingest.py   (stdlib; swap the dicts for Postgres + your vector DB)
import hashlib
import json
import queue

vector_index: dict[str, dict] = {}       # chunk_id -> {"doc_id", "text", "acl"}
doc_chunks: dict[str, set[str]] = {}     # doc_id -> current chunk ids
dead_letter: list[dict] = []


def chunk(text: str) -> list[str]:
    return [p.strip() for p in text.split("\\n\\n") if p.strip()]  # stand-in for structure-aware chunking


def chunk_id(doc_id: str, text: str) -> str:
    return f"{doc_id}:{hashlib.sha256(text.encode()).hexdigest()[:12]}"


def handle(event: dict) -> str:
    doc_id = event["doc_id"]
    if event["type"] == "deleted":
        for cid in doc_chunks.pop(doc_id, set()):
            vector_index.pop(cid, None)  # tombstone everywhere, or deleted policies keep being cited
        return "deleted"
    new = {chunk_id(doc_id, c): c for c in chunk(event["text"])}
    old = doc_chunks.get(doc_id, set())
    for cid in old - new.keys():
        vector_index.pop(cid, None)                       # stale chunks removed
    added = new.keys() - old
    for cid in added:                                     # only changed chunks get (re-)embedded
        vector_index[cid] = {"doc_id": doc_id, "text": new[cid], "acl": event["acl"]}
    doc_chunks[doc_id] = set(new)
    return f"upserted {len(added)} removed {len(old - new.keys())}"


q: "queue.Queue[dict]" = queue.Queue()
for e in [
    {"type": "upsert", "doc_id": "travel", "acl": ["all"], "text": "Per diem: 45 EUR.\\n\\nBook via portal."},
    {"type": "upsert", "doc_id": "travel", "acl": ["all"], "text": "Per diem: 60 EUR.\\n\\nBook via portal."},
    {"type": "upsert", "doc_id": "travel", "acl": ["all"], "text": "Per diem: 60 EUR.\\n\\nBook via portal."},
    {"type": "upsert", "doc_id": "bad"},  # malformed -> DLQ
    {"type": "deleted", "doc_id": "travel"},
]:
    q.put(e)

while not q.empty():
    ev = q.get()
    try:
        print(ev["doc_id"], "->", handle(ev), "| index size", len(vector_index))
    except KeyError as exc:
        dead_letter.append({"event": ev, "error": f"missing {exc}"})
print("DLQ:", json.dumps(dead_letter))`,
      explanation:
        'Three production properties interviewers listen for: **deterministic chunk ids** (re-delivery of the same event is a no-op), **diffing** (only changed chunks are re-embedded and stale ones removed, the #1 cause of "the bot quotes the old policy"), and a **dead-letter queue** so one bad file never blocks the pipeline.',
      output: 'travel -> upserted 2 removed 0 | index size 2\ntravel -> upserted 1 removed 1 | index size 2\ntravel -> upserted 0 removed 0 | index size 2\ntravel -> deleted | index size 0\nDLQ: [{"event": {"type": "upsert", "doc_id": "bad"}, "error": "missing \'text\'"}]',
    },
    {
      title: 'Graceful degradation: retrieval and LLM fallbacks with a latency budget',
      language: 'python',
      code: `# uv run fallback.py
import asyncio


async def vector_search(q):  # simulates a degraded vector DB
    await asyncio.sleep(2.0)
    return ["vec-1", "vec-2"]

async def bm25_search(q):
    await asyncio.sleep(0.03)
    return ["bm25-1", "bm25-2"]

async def primary_llm(prompt):
    raise TimeoutError("provider 504")

async def secondary_llm(prompt):
    await asyncio.sleep(0.1)
    return "answer from secondary model"


async def retrieve(q, budget_s=0.5):
    vec, lex = await asyncio.gather(
        asyncio.wait_for(vector_search(q), budget_s), bm25_search(q), return_exceptions=True)
    if isinstance(vec, Exception):
        print("vector search over budget -> degrade to BM25 only")
        return lex, "degraded"
    return vec + lex, "full"


async def generate(prompt):
    for name, fn in (("primary", primary_llm), ("secondary", secondary_llm)):
        try:
            return await asyncio.wait_for(fn(prompt), 5), name
        except Exception as exc:
            print(f"{name} failed: {exc!r}")
    return "Sorry, I can't answer right now. Here are the top documents instead.", "static"


async def main():
    docs, mode = await retrieve("per diem")
    answer, model = await generate(f"context={docs}")
    print({"retrieval_mode": mode, "model": model, "answer": answer})

asyncio.run(main())`,
      explanation:
        'Degradation is a **ladder**, not on/off: hybrid → BM25-only → cached → "here are the documents". Record which rung served each request (`retrieval_mode`, `model`) as span attributes; otherwise a silent fallback looks exactly like a quality regression on dashboards.',
      output: "vector search over budget -> degrade to BM25 only\nprimary failed: TimeoutError('provider 504')\n{'retrieval_mode': 'degraded', 'model': 'secondary', 'answer': 'answer from secondary model'}",
    },
  ],
  gotchas: [
    { title: 'Filtering permissions after retrieval', body: 'Post-filtering top-k by ACL leaves users with empty or poor results and risks leaking data through logs or caches. Push tenant/ACL filters **into** the vector and lexical query, and include permission scope in cache keys.' },
    { title: 'Never deleting stale chunks', body: 'Updating a document by inserting new chunks without removing old ones means both versions are retrieved and the model mixes policies. Diff by chunk hash and tombstone deletions.' },
    { title: 'Mixing embedding models', body: 'Upgrading the query embedding model without re-indexing silently destroys recall. Version the index with the embedding model id and switch with a blue/green re-index.' },
    { title: 'Silent fallbacks', body: 'A fallback that is not logged looks like a quality regression. Tag every response with retrieval mode and model used.' },
    { title: 'Designing only the happy path', body: 'Interviewers will ask "what if the vector DB is slow / the provider is down / a 500-page scanned PDF arrives?". Pre-empt with queues, budgets, fallbacks and DLQs.' },
    { title: 'Stateful API pods', body: 'Keeping conversation history in process memory breaks autoscaling and rolling deploys. Store sessions in Redis/Postgres keyed by conversation id.' },
  ],
  productionReality:
    '**Typical incidents:** stale answers after a policy update (old chunks never deleted), recall collapse after an embedding model upgrade, p95 latency spikes when the reranker queues under load, empty answers for one tenant after an ACL sync bug, cost spikes when a prompt change doubled context size, and provider-side model updates shifting answer style.\n\n**How to diagnose:** per-stage OpenTelemetry spans with retrieval ids, a nightly golden-set replay with recall@k and faithfulness, dashboards for empty-retrieval rate, DLQ depth, index freshness lag (source updated → indexed), cache hit rate and cost per query, and a change log that includes data and provider changes, not just code deploys.',
  tradeoffs: [
    { option: 'pgvector in Postgres', pros: 'One database, transactions, joins with metadata and ACLs, simple ops', cons: 'Tuning and scale limits beyond tens of millions of vectors; heavy writes compete with OLTP', useWhen: 'Up to ~10–50M chunks, team already runs Postgres' },
    { option: 'Dedicated vector DB (Qdrant, Milvus, Weaviate, Pinecone)', pros: 'Built for ANN at scale, payload filtering, sharding/replication, quantisation', cons: 'Another stateful system to secure, back up and keep in sync', useWhen: 'Large corpora, high QPS, heavy filtered search' },
    { option: 'OpenSearch / Elasticsearch hybrid', pros: 'BM25 + vectors + aggregations in one engine, mature ops', cons: 'Heavier cluster management, vector performance varies by version', useWhen: 'Search-heavy products, existing ELK estate, strong lexical needs' },
    { option: 'Add a graph DB (GraphRAG)', pros: 'Multi-hop and relationship questions, entity-centric navigation', cons: 'Expensive extraction, harder freshness, more moving parts', useWhen: 'Questions span entities and relations that chunks cannot capture' },
  ],
  interview: [
    { level: 'basic', q: 'Draw a production RAG system, not a demo.', a: 'I split it into two paths. **Ingestion (async)**: connectors emit change events → queue → parsing workers (layout-aware PDF, OCR, tables) → structure-aware chunking with metadata and ACLs → embedding service → vector + BM25 indexes, with raw files in object storage, document state in Postgres and a DLQ. **Query (sync)**: API authenticates the user → cache → query rewrite → hybrid retrieval with ACL filters → rerank → context builder with token budget → LLM gateway with fallback → streamed answer with citations. Around both: OpenTelemetry tracing, golden-set evals in CI, secret manager, private networking and canary deploys.' },
    { level: 'intermediate', q: 'Design ingestion for 2 million enterprise PDFs with nested tables, diagrams and frequent updates.', a: 'Route by document type: native PDFs through a layout-aware parser; scans through OCR; tables converted to Markdown/HTML and kept whole as their own chunks with the caption and header row repeated; diagrams captioned by a vision model so they are searchable. Chunk on headings with breadcrumbs and page numbers. Each chunk id = doc id + content hash, so updates diff cleanly: re-embed changed chunks, delete stale ones, tombstone deleted docs. Run it on queue-driven autoscaled workers with a DLQ, and track parse-failure rate per type, freshness lag and per-type retrieval recall. The initial backfill is a batch job with rate-limited embedding calls; incremental updates are event-driven.' },
    { level: 'intermediate', q: 'How would you size a RAG system for 5,000 concurrent users?', a: 'Convert concurrency to throughput: if each user asks every ~30s at peak, that is ~170 QPS. Then budget per stage for a p95 of ~3s: embed 30ms, hybrid search 80ms, rerank 150ms, LLM time-to-first-token under 1s with streaming. The LLM is the bottleneck: at 4k input + 400 output tokens, 170 QPS is ~700k input tokens/s, so I check provider rate limits or GPU capacity, add exact and semantic caching, and trim context. Vector DB gets replicas for read QPS and shards for size. All services are stateless and autoscale on QPS and latency, with per-tenant rate limits.' },
    { level: 'intermediate', q: 'Why keep the RAG services stateless? Where does state go?', a: 'Stateless services can be horizontally scaled, restarted and rolled out without losing anything, and any replica can serve any request. State goes to purpose-built stores: raw and parsed files in object storage, document/job metadata in Postgres, embeddings in the vector DB, lexical index in OpenSearch, sessions and caches in Redis, relationships in a graph DB if needed. That also makes backups, encryption and access control a store-level concern instead of being scattered across pods.' },
    { level: 'intermediate', q: 'Where do queues help in a RAG system, and where would you avoid them?', a: 'Queues belong on the **ingestion path**: they absorb bursts (a 100k-document backfill), let embedding workers scale independently, give retries with backoff and a DLQ, and make processing idempotent and resumable. I avoid queues on the **interactive query path** because they add latency; there I use direct calls with timeouts and fallbacks. An exception is long-running jobs (report generation over 500 docs), which become async jobs with status polling or webhooks.' },
    { level: 'advanced', q: 'The RAG system worked well for a week and then quality dropped. How would you investigate?', a: 'First **scope**: which metric, since when, which tenants and document types, and what changed in that window (code deploys, prompt edits, provider model updates, index rebuilds, connector changes). Then **replay the golden set**: if it still passes, it is query drift, so I mine failing production queries and extend coverage. If it fails, **isolate the stage**: recall@k on failing queries (stale or duplicate chunks, DLQ growth, embedding mismatch, ACL filter changes); then feed the oracle context to the generator (prompt regression, provider model change, truncation, decoding settings); then infra (timeouts silently degrading to BM25-only, reranker disabled, stale cache). Fix the stage, add the queries to the golden set, add an alert on that stage metric.' },
    { level: 'advanced', q: 'Retrieval recall dropped from 0.86 to 0.61 overnight, but nobody deployed code. What do you check?', a: 'Things that change without a code deploy: **data** (a connector re-synced and duplicated or truncated documents; a bulk upload of low-quality docs crowding results), **index** (a rebuild with different HNSW parameters or quantisation; a partial re-index with a new embedding model so query and doc vectors are in different spaces), **permissions** (an ACL sync changed group ids so filters exclude content), **config** (feature flag changing top-k or disabling hybrid), and **provider** (a hosted embedding endpoint version change). I check index metadata (embedding model id, count, last build), compare chunk counts per source over time, and diff retrieved ids for golden queries between yesterday and today.' },
    { level: 'intermediate', q: 'What fallbacks would you design, and how do you avoid fallbacks hiding problems?', a: 'A ladder: primary LLM → secondary provider/region or smaller model; hybrid retrieval → BM25-only if the vector DB exceeds its latency budget; reranker → skip and use fused order; and finally a cached answer or "here are the most relevant documents". Each fallback is triggered by timeouts or circuit breakers, not just errors. To keep them honest, every response is tagged with the path that served it, dashboards show fallback rate, and an alert fires if fallback rate exceeds a threshold, because a 30% silent fallback looks like a mysterious quality drop.' },
    { level: 'advanced', q: 'How do you enforce document permissions in RAG?', a: 'Ingest ACLs with each chunk (user/group ids from the source system), sync them on change, and resolve the user\'s groups from SSO at query time. Apply the filter **inside** the vector and lexical queries so top-k is computed only over allowed chunks. Include permission scope in cache keys so one user\'s cached answer is never served to another. Never rely on the prompt to "not reveal" restricted content, and audit-log which chunk ids were returned to whom. For strict tenants, use separate collections or indexes per tenant.' },
    { level: 'intermediate', q: 'What are the SLOs and dashboards you would set for a RAG service?', a: 'SLOs: availability 99.9%, p95 end-to-end latency under 3s, time-to-first-token under 1s, freshness lag under 1 hour from source update to searchable. Dashboards: per-stage latency, QPS, error and fallback rate, tokens and cost per query, cache hit rate, empty-retrieval rate, DLQ depth, index size per source, and quality signals: thumbs-down rate, sampled LLM-judge faithfulness and citation validity, and nightly golden-set recall@k and answer score. Alerts on rates and trends, not single failures.' },
    { level: 'advanced', q: 'How would you secure this RAG system for a bank?', a: '**Network**: services in private subnets, model access via private endpoints/VPC endpoints, no public ingress except through an API gateway with WAF. **Identity**: SSO for users, workload identity / IAM roles for services, least privilege per service (the ingestion worker can read SharePoint and write the index; the query API can only read). **Secrets**: in a secret manager with rotation, never in env files in images. **Encryption**: TLS everywhere, KMS-managed keys at rest for object storage, DB and vector store. **Data**: PII detection and redaction before indexing where allowed and before logging, retention policies, zero-retention agreements with providers. **Audit**: who asked what, which chunks were returned. Plus prompt-injection defences for content pulled from documents.' },
    { level: 'intermediate', q: 'How do CI/CD and deployment differ for a RAG system compared with a normal web service?', a: 'Besides code, I version **prompts, chunking parameters, retrieval config, embedding model and index version** as deployable artefacts. Every PR runs unit tests plus a golden-set eval (recall@k, faithfulness, answer correctness) with thresholds that block merges. Index changes are deployed **blue/green**: build the new index in parallel, evaluate it, then switch an alias. Model or prompt changes go out as canaries with online metrics and automatic rollback. Infrastructure is Terraform, images are scanned, and the deploy pipeline is the only path to production.' },
    { level: 'advanced', q: 'When would you add a graph database or search engine instead of only a vector DB?', a: 'I add **lexical search** (BM25 in OpenSearch) almost always, because enterprise queries contain ids, codes, names and acronyms that embeddings handle poorly. I add a **graph** only when questions are relational or multi-hop ("which suppliers of product X had incidents in plants that use process Y?") and chunk retrieval measurably fails on them. Graph extraction is expensive and harder to keep fresh, so I justify it with a failing eval slice, not because GraphRAG is fashionable.' },
    { level: 'advanced', q: 'Users report the bot answers with an outdated policy. Walk me through the root cause and fix.', a: 'Hypothesis order: (1) the new document never got indexed (connector failure, DLQ, freshness lag); (2) it was indexed but **old chunks were never deleted**, so both versions compete and the old one ranks higher; (3) a cache is serving pre-update answers; (4) the old policy exists in other documents (FAQs, emails). I search the index for both versions by doc id and check timestamps and cache TTLs. Fix: hash-based diffing with deletes, tombstones for removed docs, cache keys that include index version, metadata like `effective_date` with a recency boost, and a freshness-lag alert.' },
  ],
  quiz: [
    { q: 'Where should document permission filtering happen in production RAG?', options: ['In the system prompt', 'After generating the answer', 'Inside the retrieval query (pre-filter) with ACL metadata', 'In the frontend'], answer: 2, explain: 'Pre-filtering in the index ensures top-k only contains allowed chunks and nothing restricted ever reaches the model.' },
    { q: 'The golden set still scores well but users complain more. Most likely:', options: ['Query drift: users ask new kinds of questions', 'The vector DB is down', 'The embedding model changed', 'The reranker is broken'], answer: 0, explain: 'If the system still passes its known tests, the traffic changed. Mine failing production queries and extend the set.' },
    { q: 'An answer is wrong end-to-end, but correct when you feed the known-relevant chunks directly. The failing stage is:', options: ['Generation', 'Retrieval', 'Networking', 'Tokenisation'], answer: 1, explain: 'The oracle-context check proves the generator can answer; retrieval did not supply the right chunks.' },
    { q: 'Why use deterministic chunk ids (doc id + content hash)?', options: ['To compress embeddings', 'To make re-processing idempotent and enable diffing on updates', 'To speed up the LLM', 'To improve tokenisation'], answer: 1, explain: 'Same content → same id, so retries do not duplicate, and changed chunks are easy to detect and replace.' },
    { q: 'Which belongs on the interactive query path?', options: ['A message queue between API and LLM', 'Batch re-embedding', 'Direct calls with timeouts, budgets and fallbacks', 'A nightly cron job'], answer: 2, explain: 'Queues add latency; interactive paths use timeouts and fallback ladders. Queues belong on ingestion and long jobs.' },
    { q: 'You upgraded the embedding model for queries only. Expected result:', options: ['Better recall', 'Recall collapses because query and document vectors live in different spaces', 'No change', 'Lower latency only'], answer: 1, explain: 'Embeddings from different models are not comparable. Re-index with the new model (blue/green) before switching queries.' },
  ],
  cheatsheet: [
    { k: 'Two paths', v: 'async ingestion (queue, workers, DLQ) + sync query (budgeted, fallbacks)' },
    { k: 'Query path', v: 'auth → cache → rewrite → hybrid (ACL pre-filter) → rerank → context budget → LLM gateway → cite' },
    { k: 'Messy docs', v: 'layout-aware parse, OCR, tables kept whole, diagram captions, heading-based chunks + breadcrumbs' },
    { k: 'Updates', v: 'chunk id = doc id + hash; diff, delete stale, tombstone deleted docs' },
    { k: 'Scale maths', v: 'concurrent users ÷ think time = QPS; LLM dominates latency and cost' },
    { k: 'State', v: 'stateless services; state in object store, Postgres, vector DB, search index, Redis, graph' },
    { k: 'Fallback ladder', v: 'primary → secondary LLM; hybrid → BM25; rerank → fused order; → cached / docs list' },
    { k: 'Observability', v: 'per-stage spans, fallback rate, empty-retrieval rate, freshness lag, cost/query, golden-set recall@k' },
    { k: 'Security', v: 'private endpoints, workload IAM, secret manager, KMS, PII redaction, audit chunk access' },
    { k: 'Quality-drop drill', v: 'scope → change log → golden replay → recall@k → oracle context → infra → fix + regression test' },
    { k: 'Index changes', v: 'version by embedding model; blue/green re-index; switch alias after eval' },
  ],
  commonWrongAnswers: [
    { wrong: '"I would just tell the model not to reveal restricted documents."', right: 'Enforce permissions in retrieval with ACL pre-filters; prompts are not access control.' },
    { wrong: '"Quality dropped, so I would switch to a bigger model."', right: 'Isolate the failing stage first; most drops are data, index or retrieval changes.' },
    { wrong: '"Put a queue in front of the LLM to handle load."', right: 'On the interactive path use rate limits, caching, autoscaling and fallbacks; queues suit ingestion and async jobs.' },
  ],
  topicNotes: {
    'Ingestion for messy enterprise data':
      'Route documents by type: layout-aware parsing for native PDFs, OCR for scans, tables extracted to Markdown/HTML and kept whole, and VLM captions for diagrams. Chunk on structure with breadcrumbs, page numbers and ACL metadata. Make it continuous and idempotent: content-hash chunk ids, diff on update, tombstone deletions, and a DLQ for failures.',
    'RAG at concurrent-user scale':
      'Turn concurrency into QPS (users ÷ think time) and set per-stage latency budgets. The LLM call dominates latency and cost, so stream, cache and cap context; scale the vector DB with replicas for QPS and shards for size; batch the reranker on GPUs. Autoscale stateless services and rate-limit per tenant.',
    'Splitting the architecture into services':
      'Separate ingestion workers, embedding, retrieval, reranking, orchestration and the LLM gateway so each scales and fails independently. Embedding and reranking are GPU-heavy; orchestration is I/O-bound; ingestion is bursty. Clear service boundaries also give clear SLOs and ownership.',
    'Stateless services, stateful stores':
      'Application and orchestration pods keep no durable state, so they can be scaled, killed and redeployed freely. Persistent state lives in object storage, Postgres, the vector DB, a search index, Redis or a graph DB, each with backups, encryption and access control. Conversation history is keyed by conversation id in Redis/Postgres, never in process memory.',
    'Production infrastructure around RAG':
      'A production RAG answer covers more than retrieval: queues, fallbacks, storage choices, observability and SLAs, networking and IAM, secrets and encryption, and CI/CD. Mention each briefly in a design round and go deep where the interviewer pushes. This is what separates a production design from a notebook demo.',
    'Asynchronous messaging & queues':
      'Use SQS, Pub/Sub, Kafka or RabbitMQ to decouple document change events from parsing and embedding capacity, absorb backfill bursts, and provide retries and dead-letter queues. Consumers must be idempotent because messages can be delivered more than once. Keep queues off the interactive query path unless the job is long-running and async by design.',
    'Service fallbacks':
      'Design a degradation ladder: secondary LLM provider or region, BM25-only retrieval when vector search breaches its budget, skip reranking, then cached answers or a documents-only response. Trigger on timeouts and circuit breakers, and tag every response with the path used so fallbacks are visible on dashboards.',
    'Object, vector, graph & search storage':
      'Object storage holds raw and parsed files cheaply and durably; the vector DB holds embeddings with filterable payloads; a search engine provides BM25, which matters for ids and acronyms; a graph DB supports multi-hop relationship questions. Postgres + pgvector can cover metadata and vectors at moderate scale. Choose by query patterns and scale, not fashion.',
    'Observability & SLAs':
      'Instrument every stage with OpenTelemetry spans (latency, tokens, retrieved ids, fallback path). Track p50/p95 latency, error and fallback rate, cost per query, cache hit rate, empty-retrieval rate, freshness lag and quality signals (thumbs, sampled faithfulness, nightly golden-set recall@k). SLOs such as "p95 < 3s, 99.9% availability, freshness < 1h" make trade-offs concrete.',
    'Networking & IAM':
      'Run services in private subnets, reach model providers through private endpoints or VPC endpoints, and expose only an API gateway with WAF. Use workload identity (IAM roles, managed identities) instead of static keys, with least-privilege roles per service. User identity from SSO drives document-level ACL filtering.',
    'Secrets & encryption':
      'Store API keys and DB credentials in a secret manager with rotation; never bake them into images or repos. Encrypt in transit with TLS and at rest with KMS-managed keys across object storage, databases and vector stores. Redact PII before logging and agree zero-retention terms with model providers.',
    'CI/CD & deployment':
      'Treat prompts, chunking settings, retrieval config, embedding model and index version as versioned artefacts. CI runs unit tests plus a golden-set eval with blocking thresholds; indexes deploy blue/green behind an alias; prompt and model changes roll out as canaries with automatic rollback.\n\n```yaml\n- name: rag-eval\n  run: uv run pytest evals/ --min-recall-at-5 0.85 --min-faithfulness 0.9\n```',
    '"Quality dropped after a week"':
      'A classic scenario question. Scope the drop (metric, time, users, document types), line it up with every change including data and provider updates, then replay the golden set to separate query drift from system regression. Narrate this method rather than jumping to "use a bigger model".',
    'Isolating the failing stage':
      'Measure each stage independently: ingestion (parse failures, freshness, duplicates), retrieval (recall@k on failing queries), generation (oracle-context test), data changes, model changes (provider updates, embedding mismatch) and infrastructure (timeouts, fallbacks, cache). The stage whose metric moved is where you fix, and the failing queries become regression tests.',
  },
  videos: [
    { id: 'bL92ALSZ2Cg', topic: 'Ingestion for messy enterprise data', note: 'Document loaders in LangChain: the entry point of any ingestion pipeline.' },
    { id: 'SEWS9P4ODmc', topic: 'Ingestion for messy enterprise data', note: 'Text splitters and chunking strategies, the basis for structure-aware chunking.' },
    { id: '41XDn81nR5c', topic: '"Quality dropped after a week"', note: 'Corrective RAG: grading retrieved documents and correcting when retrieval is poor.' },
    { id: '0I0ZrmyoTpM', topic: 'Observability & SLAs', note: 'OpenTelemetry and LLM observability: the tracing you need to debug RAG stages.' },
    { id: 'yKE7ui1A1UE', topic: 'CI/CD & deployment', note: 'CI/CD for AI applications, including evals as part of the pipeline.' },
    { id: '0FjtD6AQNgM', topic: 'Isolating the failing stage', note: 'Troubleshooting and tracing a search application stage by stage.' },
  ],
  practice: {
    title: 'Run a RAG incident drill',
    steps: [
      'Take a RAG project you built and write a 30-question golden set with relevant chunk ids and reference answers.',
      'Implement recall@k and the oracle-context check from the harness above against your real pipeline.',
      'Inject three faults one at a time: stale duplicate chunks, a different query embedding model, and a prompt regression.',
      'For each fault, time how long it takes you to name the failing stage using only metrics and traces.',
      'Draw the full production architecture (both paths, stores, fallbacks, security, CI/CD) in under 10 minutes and explain it aloud.',
    ],
    stretch: ['Add a freshness-lag metric (source updated → searchable) and an alert, and show it catching a broken connector.'],
  },
};
