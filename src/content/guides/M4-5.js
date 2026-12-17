export default {
  summary:
    'How to store vectors, text, ids and metadata in pgvector or Qdrant, run filtered top-k queries, why brute force stops scaling and Approximate Nearest Neighbour (ANN) indexes exist, the speed ↔ memory ↔ recall trade-offs of HNSW and IVF, and how to handle indexing, updates and deletes in production.',
  difficulty: 'intermediate',
  estMinutes: 110,
  whyInterviewersAsk: [
    '"pgvector or a dedicated vector DB?" is a standard architecture question in every RAG interview.',
    'HNSW vs IVF and their tuning knobs (M, ef, nlist, nprobe) test whether you can reason about recall/latency instead of trusting defaults.',
    'Filtered vector search is where naive designs silently lose results, and interviewers love that edge case.',
    'Updates, deletes, re-indexing and multi-tenancy are the operational questions that separate demos from production systems.',
  ],
  keyTerms: [
    { term: 'Vector database', definition: 'A store that keeps vectors plus ids and metadata (payload) and answers "nearest vectors to this one" quickly, with filters, updates and persistence.' },
    { term: 'pgvector', definition: 'A PostgreSQL extension adding a `vector` column type, distance operators and HNSW/IVFFlat indexes, so vectors live next to your relational data.' },
    { term: 'Qdrant', definition: 'An open-source, Rust-based dedicated vector database with payload filtering, HNSW, quantisation, sparse vectors and hybrid queries.' },
    { term: 'Payload / metadata', definition: 'The JSON stored with each vector (doc_id, source, page, dept, acl, date) used for filtering and citations.' },
    { term: 'ANN', definition: 'Approximate Nearest Neighbour search: return almost the exact top-k (e.g. 95–99% recall) in a tiny fraction of brute-force time.' },
    { term: 'HNSW', definition: 'Hierarchical Navigable Small World: a multi-layer graph where each vector links to its neighbours; search greedily walks the graph from coarse to fine.' },
    { term: 'IVF', definition: 'Inverted File index: cluster vectors with k-means into lists, then only search the few clusters nearest the query.' },
    { term: 'Recall@k (ANN)', definition: 'Fraction of the true top-k (from brute force) that the ANN index returned. The quality metric for an index.' },
    { term: 'Quantisation', definition: 'Storing vectors with fewer bits (int8, binary, product quantisation) to cut memory, usually with a rescoring step.' },
  ],
  concept: {
    analogy:
      'Finding the closest match by brute force is like checking every house in a country to find the one nearest to you. **IVF** is a postcode system: first find the few postcodes nearest you, then only check houses there. **HNSW** is a road network with motorways, main roads and side streets: you take the motorway to the right region, then main roads, then walk the side streets to the exact door. Both are much faster than knocking on every door, and occasionally miss the true closest house, which is the "approximate" in ANN.',
    plain:
      'A vector database stores each chunk as **id + vector + payload** (text and metadata). It builds an index so a query does not compare against every vector, supports filters like "dept = HR and year ≥ 2024", and lets you update and delete documents. pgvector does this inside Postgres; Qdrant is a dedicated engine. Either is fine for most RAG apps up to tens of millions of vectors.',
    precise:
      'ANN indexes trade a small, tunable loss in recall for sub-linear query time. **HNSW** builds a hierarchical proximity graph with up to **M** links per node; build quality is set by **ef_construction** and query-time beam width by **ef_search** (higher = better recall, slower). Memory ≈ vectors + graph (~M × 2 × 4–8 bytes per node per layer 0). **IVF** partitions space into **nlist** k-means cells and probes **nprobe** cells per query; it needs a training step and degrades if data drift moves the centroids. Filtered search must combine predicate evaluation with graph/cell traversal (pre-filter, post-filter or filter-aware traversal).',
    internals: [
      {
        heading: '1. What a stored record looks like',
        body:
          '```javascript\n{\n  "id": "6f1c2a3e-...",            // stable: uuid5(doc_id + "#" + chunk_index)\n  "vector": [0.013, -0.088, ...],   // 384 / 768 / 1536 floats\n  "payload": {\n    "doc_id": "hr-handbook.pdf", "chunk_index": 12, "text": "Primary caregivers ...",\n    "source": "sharepoint://hr/hr-handbook.pdf", "page": 7, "dept": "HR",\n    "acl": ["all-staff"], "updated_at": "2026-11-02", "embedding_model": "bge-small-en-v1.5"\n  }\n}\n```\n\nIndex the payload fields you filter on (`dept`, `doc_id`, `acl`, `updated_at`). Unindexed filters force scans.',
      },
      {
        heading: '2. Why ANN exists: the brute-force wall',
        body:
          'Brute force costs N × d multiply-adds per query. At 10M chunks × 1536 dims that is ~15 billion operations and ~61 GB of float32 to stream through memory **per query**. Even with fast BLAS that is hundreds of milliseconds to seconds, multiplied by concurrent users. ANN indexes visit only a few thousand vectors per query, giving **single-digit millisecond** latency at 95–99% recall. Rule of thumb: brute force is fine below ~100k–1M vectors; above that, use an index.',
      },
      {
        heading: '3. HNSW vs IVF intuition',
        body:
          '| | HNSW | IVF (IVFFlat / IVF-PQ) |\n|---|---|---|\n| Structure | Layered neighbour graph | k-means clusters + inverted lists |\n| Build | Slower, incremental inserts OK | Needs training data first; fast to add |\n| Query speed / recall | Excellent recall at low latency | Good; recall depends on nprobe |\n| Memory | Higher (graph links) | Lower, especially with PQ compression |\n| Updates/deletes | Supported, deletes leave tombstones | Easy appends; centroids go stale with drift |\n| Knobs | M, ef_construction, ef_search | nlist (≈ √N … 4√N), nprobe |\n| Default choice | **Yes for most RAG** | Huge corpora on tight memory, GPU FAISS |\n\nTuning is always the same loop: measure recall@k against brute-force ground truth and p95 latency, then raise `ef_search` / `nprobe` until recall is acceptable.',
      },
      {
        heading: '4. Filters: the silent-recall trap',
        body:
          '**Post-filtering** (search top-10, then drop non-matching) can return 2 results or zero when the filter is selective. **Pre-filtering** (filter first, brute-force the rest) is exact but slow for broad filters. Modern engines do **filter-aware traversal**: Qdrant uses payload indexes and switches strategy by filter cardinality; pgvector 0.8+ adds **iterative index scans** (`SET hnsw.iterative_scan = relaxed_order`) so a filtered HNSW query keeps scanning until it has enough rows. Always test filtered queries for recall, not just unfiltered ones.',
      },
      {
        heading: '5. Indexing, updates and deletes',
        body:
          '- **Stable ids:** derive point ids from `doc_id + chunk_index` (UUIDv5) so re-ingesting is an idempotent upsert.\n- **Document update:** delete all points where `doc_id = X`, then upsert the new chunks (chunk counts change between versions).\n- **Deletes** mark nodes as deleted; space is reclaimed by background optimisation/vacuum. Mass deletes can degrade HNSW until it is rebuilt or optimised.\n- **Bulk loads:** in pgvector, load data first and `CREATE INDEX` afterwards (much faster), raise `maintenance_work_mem`; in Qdrant, upload in batches of a few hundred to a few thousand points.\n- **Re-index / model change:** build a new collection or table, then switch a **collection alias** (Qdrant) or a view (Postgres) atomically.\n- **Ops:** backups/snapshots, replication, monitoring p95 latency, memory, and recall on a canary query set.',
      },
    ],
  },
  animations: [
    {
      title: 'Filtered top-k query in a vector database',
      nodes: [
        { id: 'api', label: 'Search API', sub: 'FastAPI', icon: 'server' },
        { id: 'emb', label: 'Embedder', sub: 'same model as index', icon: 'brain' },
        { id: 'filter', label: 'Payload index', sub: 'dept, acl, date', icon: 'db' },
        { id: 'hnsw', label: 'HNSW graph', sub: 'm=16, ef=128', icon: 'vector' },
        { id: 'res', label: 'Results', sub: 'id · score · payload', icon: 'doc' },
      ],
      steps: [
        { from: 'api', to: 'emb', label: 'Embed "parental leave?"', detail: 'The query is embedded with the model recorded on the collection.' },
        { from: 'emb', to: 'api', label: 'Query vector', detail: 'A unit-length vector of the collection\'s dimension (e.g. 384).' },
        { from: 'api', to: 'filter', label: 'Filter: dept=HR AND acl∋user', detail: 'The payload index estimates how many points match. Very selective filters can switch to exact search over the matching subset.' },
        { from: 'filter', to: 'hnsw', label: 'Allowed points', detail: 'For broad filters, the HNSW traversal skips nodes that fail the predicate but still uses them to navigate.' },
        { from: 'hnsw', to: 'hnsw', label: 'Greedy descent', detail: 'Enter at the top layer, hop to closer neighbours, drop a layer, repeat. At layer 0 keep a beam of ef candidates.' },
        { from: 'hnsw', to: 'res', label: 'Top-k by cosine', detail: 'The best k allowed points are returned with scores and payloads (text, source, page).' },
        { from: 'res', to: 'api', label: '~5 ms, ~98% recall', detail: 'Versus scanning all vectors. Recall is verified offline against brute-force ground truth.' },
      ],
    },
    {
      title: 'Updating a document safely',
      nodes: [
        { id: 'job', label: 'Ingestion job', icon: 'code' },
        { id: 'manifest', label: 'Manifest', sub: 'doc_id → hash', icon: 'db' },
        { id: 'vdb', label: 'Vector DB', icon: 'vector' },
      ],
      steps: [
        { from: 'job', to: 'manifest', label: 'Hash changed for handbook.pdf', detail: 'The new content hash differs from the stored one, so this document must be replaced.' },
        { from: 'job', to: 'vdb', label: 'DELETE where doc_id = handbook.pdf', detail: 'All old chunks go, because the new version may have a different number of chunks.' },
        { from: 'job', to: 'vdb', label: 'UPSERT new chunks', detail: 'Ids are uuid5(doc_id#chunk_index), so re-running the job is idempotent.' },
        { from: 'vdb', to: 'vdb', label: 'Background optimise', detail: 'Deleted points are tombstoned and later compacted; the HNSW graph is repaired by the optimiser.' },
        { from: 'job', to: 'manifest', label: 'Commit new hash', detail: 'Only after the DB write succeeds, so a crash causes a retry rather than silent staleness.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Qdrant: collection, payload index, upsert and filtered search',
      language: 'python',
      code: `# docker run -p 6333:6333 -v qdrant_data:/qdrant/storage qdrant/qdrant
# uv add qdrant-client sentence-transformers
import uuid

from qdrant_client import QdrantClient, models
from sentence_transformers import SentenceTransformer

model = SentenceTransformer("BAAI/bge-small-en-v1.5")       # 384 dims
client = QdrantClient(url="http://localhost:6333")          # or QdrantClient(":memory:") for tests
COLLECTION = "handbook_v1"

if not client.collection_exists(COLLECTION):
    client.create_collection(
        collection_name=COLLECTION,
        vectors_config=models.VectorParams(size=384, distance=models.Distance.COSINE),
        hnsw_config=models.HnswConfigDiff(m=16, ef_construct=128),
    )
    for field in ("doc_id", "dept"):
        client.create_payload_index(COLLECTION, field_name=field, field_schema=models.PayloadSchemaType.KEYWORD)

chunks = [
    {"doc_id": "hr.pdf", "i": 0, "dept": "HR", "page": 7, "text": "Primary caregivers receive 16 weeks of paid parental leave."},
    {"doc_id": "hr.pdf", "i": 1, "dept": "HR", "page": 8, "text": "Employees get 20 days of annual leave per year."},
    {"doc_id": "fin.pdf", "i": 0, "dept": "Finance", "page": 2, "text": "Submit expense reports within 30 days."},
]
vectors = model.encode([c["text"] for c in chunks], normalize_embeddings=True)

client.upsert(
    collection_name=COLLECTION,
    points=[
        models.PointStruct(
            id=str(uuid.uuid5(uuid.NAMESPACE_URL, f"{c['doc_id']}#{c['i']}")),   # stable id
            vector=v.tolist(),
            payload={**c, "embedding_model": "bge-small-en-v1.5"},
        )
        for c, v in zip(chunks, vectors)
    ],
)

query = "Represent this sentence for searching relevant passages: time off for new parents"
hits = client.query_points(
    collection_name=COLLECTION,
    query=model.encode(query, normalize_embeddings=True).tolist(),
    query_filter=models.Filter(must=[models.FieldCondition(key="dept", match=models.MatchValue(value="HR"))]),
    search_params=models.SearchParams(hnsw_ef=128),
    limit=2,
    with_payload=True,
).points

for h in hits:
    print(f"{h.score:.3f}  p.{h.payload['page']}  {h.payload['text']}")`,
      explanation:
        'Key habits: **cosine distance** declared on the collection, **payload indexes** on every field you filter by, **UUIDv5 ids** derived from `doc_id#chunk_index` so upserts are idempotent, and the embedding model stored in the payload. `hnsw_ef` is the query-time recall knob. Use `QdrantClient(":memory:")` for unit tests with the same API.',
      output: '0.781  p.7  Primary caregivers receive 16 weeks of paid parental leave.\n0.655  p.8  Employees get 20 days of annual leave per year.',
    },
    {
      title: 'pgvector: schema, HNSW index and a filtered query',
      language: 'sql',
      code: `-- docker run -e POSTGRES_PASSWORD=pg -p 5432:5432 pgvector/pgvector:pg17
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE chunks (
    id          text PRIMARY KEY,                 -- 'hr.pdf#0'
    doc_id      text NOT NULL,
    chunk_index int  NOT NULL,
    dept        text,
    page        int,
    updated_at  date,
    content     text NOT NULL,
    metadata    jsonb DEFAULT '{}',
    embedding   vector(384) NOT NULL
);
CREATE INDEX ON chunks (doc_id);
CREATE INDEX ON chunks (dept);

-- Build the ANN index AFTER bulk loading (much faster)
SET maintenance_work_mem = '2GB';
CREATE INDEX chunks_embedding_hnsw ON chunks
    USING hnsw (embedding vector_cosine_ops) WITH (m = 16, ef_construction = 64);

-- Query time: recall knob + iterative scans for filtered queries (pgvector >= 0.8)
SET hnsw.ef_search = 100;
SET hnsw.iterative_scan = relaxed_order;

SELECT id, page, content, 1 - (embedding <=> $1) AS cosine_similarity
FROM chunks
WHERE dept = 'HR' AND updated_at >= DATE '2025-01-01'
ORDER BY embedding <=> $1          -- cosine DISTANCE, ascending
LIMIT 5;

-- Alternative IVFFlat index (train on existing data; lists ~ rows/1000 up to 1M rows)
-- CREATE INDEX ON chunks USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);
-- SET ivfflat.probes = 10;`,
      explanation:
        'The **operator class must match the operator**: `vector_cosine_ops` with `<=>`, `vector_l2_ops` with `<->`, `vector_ip_ops` with `<#>`; otherwise Postgres silently falls back to a sequential scan (check with `EXPLAIN ANALYZE`). `$1` is a parameter you bind from Python. The big win of pgvector: vectors, metadata, ACLs and transactions in one database you already operate.',
    },
    {
      title: 'pgvector from Python with psycopg 3',
      language: 'python',
      code: `# uv add "psycopg[binary]" pgvector sentence-transformers
import psycopg
from pgvector.psycopg import register_vector
from sentence_transformers import SentenceTransformer

model = SentenceTransformer("BAAI/bge-small-en-v1.5")

with psycopg.connect("postgresql://postgres:pg@localhost:5432/postgres", autocommit=True) as conn:
    conn.execute("CREATE EXTENSION IF NOT EXISTS vector")
    register_vector(conn)                      # lets you pass numpy arrays as vector params

    docs = [("hr.pdf#0", "hr.pdf", 0, "HR", 7, "Primary caregivers receive 16 weeks of paid parental leave."),
            ("fin.pdf#0", "fin.pdf", 0, "Finance", 2, "Submit expense reports within 30 days.")]
    embs = model.encode([d[-1] for d in docs], normalize_embeddings=True)
    with conn.cursor() as cur:
        cur.executemany(
            """INSERT INTO chunks (id, doc_id, chunk_index, dept, page, content, embedding)
               VALUES (%s, %s, %s, %s, %s, %s, %s)
               ON CONFLICT (id) DO UPDATE SET content = EXCLUDED.content, embedding = EXCLUDED.embedding""",
            [(*d, e) for d, e in zip(docs, embs)],
        )

    q = model.encode("time off for new parents", normalize_embeddings=True)
    rows = conn.execute(
        """SELECT id, content, 1 - (embedding <=> %s) AS sim
           FROM chunks WHERE dept = %s ORDER BY embedding <=> %s LIMIT 3""",
        (q, "HR", q),
    ).fetchall()
    for r in rows:
        print(r)`,
      explanation:
        '`register_vector` adapts NumPy arrays to the `vector` type. `ON CONFLICT ... DO UPDATE` makes the insert an idempotent upsert keyed by the stable chunk id. Because this is plain SQL, you can JOIN to a `documents` or `permissions` table in the same query, which is the strongest argument for pgvector.',
      output: "('hr.pdf#0', 'Primary caregivers receive 16 weeks of paid parental leave.', 0.7134)",
    },
    {
      title: 'Brute force vs HNSW vs IVF: measure the trade-off with FAISS',
      language: 'python',
      code: `# uv add faiss-cpu numpy
import time

import faiss
import numpy as np

rng = np.random.default_rng(0)
N, d, k = 200_000, 384, 10
xb = rng.standard_normal((N, d)).astype("float32")
xq = rng.standard_normal((200, d)).astype("float32")
faiss.normalize_L2(xb)
faiss.normalize_L2(xq)


def bench(name, index):
    t = time.perf_counter()
    _, ids = index.search(xq, k)
    ms = (time.perf_counter() - t) / len(xq) * 1000
    recall = np.mean([len(set(ids[i]) & set(truth[i])) / k for i in range(len(xq))])
    print(f"{name:22} {ms:7.3f} ms/query   recall@{k}={recall:.3f}")


flat = faiss.IndexFlatIP(d)                       # exact brute force = ground truth
flat.add(xb)
_, truth = flat.search(xq, k)
bench("Flat (exact)", flat)

hnsw = faiss.IndexHNSWFlat(d, 32, faiss.METRIC_INNER_PRODUCT)
hnsw.hnsw.efConstruction = 100
hnsw.add(xb)
for ef in (16, 64, 256):
    hnsw.hnsw.efSearch = ef
    bench(f"HNSW M=32 ef={ef}", hnsw)

nlist = 1024
ivf = faiss.IndexIVFFlat(faiss.IndexFlatIP(d), d, nlist, faiss.METRIC_INNER_PRODUCT)
ivf.train(xb[:50_000])                            # k-means centroids
ivf.add(xb)
for nprobe in (4, 16, 64):
    ivf.nprobe = nprobe
    bench(f"IVF nlist={nlist} np={nprobe}", ivf)`,
      explanation:
        'Always measure ANN against an exact **Flat** index as ground truth. The pattern you will see: raising `efSearch` or `nprobe` buys recall with latency. Random Gaussian data is the hardest case for ANN; real embeddings are clustered, so recall at the same settings is usually higher. Exact numbers depend on your CPU.',
      output: 'Flat (exact)             9.800 ms/query   recall@10=1.000\nHNSW M=32 ef=16          0.090 ms/query   recall@10=0.410\nHNSW M=32 ef=64          0.250 ms/query   recall@10=0.720\nHNSW M=32 ef=256         0.800 ms/query   recall@10=0.930\nIVF nlist=1024 np=4      0.150 ms/query   recall@10=0.300\nIVF nlist=1024 np=16     0.450 ms/query   recall@10=0.600\nIVF nlist=1024 np=64     1.600 ms/query   recall@10=0.870',
    },
    {
      title: 'Updates, deletes and zero-downtime re-index in Qdrant',
      language: 'python',
      code: `from qdrant_client import QdrantClient, models

client = QdrantClient(url="http://localhost:6333")


def replace_document(collection: str, doc_id: str, new_points: list[models.PointStruct]) -> None:
    # 1) remove every old chunk of this document (chunk counts change between versions)
    client.delete(
        collection_name=collection,
        points_selector=models.FilterSelector(
            filter=models.Filter(must=[models.FieldCondition(key="doc_id", match=models.MatchValue(value=doc_id))])
        ),
        wait=True,
    )
    # 2) insert the new version
    client.upsert(collection_name=collection, points=new_points, wait=True)


# Zero-downtime model/chunking change: build handbook_v2, then flip the alias atomically
client.update_collection_aliases(
    change_aliases_operations=[
        models.DeleteAliasOperation(delete_alias=models.DeleteAlias(alias_name="handbook")),
        models.CreateAliasOperation(create_alias=models.CreateAlias(collection_name="handbook_v2", alias_name="handbook")),
    ]
)
print(client.get_collection("handbook_v2").points_count)`,
      explanation:
        'Application code always queries the **alias** `handbook`, never `handbook_v1`/`v2`. Re-indexing becomes: build the new collection in the background, evaluate, flip the alias in one atomic call, keep the old collection for rollback. In pgvector the equivalent is a new table plus a view or a transactional rename.',
      output: '18234',
    },
  ],
  gotchas: [
    { title: 'Operator class mismatch in pgvector', body: 'An index built with `vector_l2_ops` is not used by an `ORDER BY embedding <=> q` cosine query. Postgres silently does a full scan. Verify with `EXPLAIN ANALYZE`.' },
    { title: 'Post-filtering empties results', body: 'Searching top-10 then filtering to one tenant can return zero rows. Use engines/settings that filter during traversal (Qdrant payload indexes, pgvector iterative scans) and test filtered recall.' },
    { title: 'Not indexing payload fields', body: 'Filtering on an unindexed field in Qdrant or an unindexed column in Postgres scans everything and destroys latency at scale.' },
    { title: 'Random point ids', body: 'Random UUIDs make re-ingestion insert duplicates. Derive ids deterministically (UUIDv5 of doc_id#chunk_index).' },
    { title: 'Building the index before bulk load', body: 'Inserting millions of rows into an existing HNSW index is far slower than loading first and building the index once (pgvector), or uploading in batches with indexing deferred (Qdrant).' },
    { title: 'IVF on tiny or drifting data', body: 'IVF needs representative training data; building it on an empty or small table, or after heavy drift, gives poor centroids and low recall. Rebuild periodically or use HNSW.' },
  ],
  productionReality:
    '**Typical failures:** p95 latency creeping up as the collection grows past RAM (vectors swapped to disk); filtered queries returning fewer than k results; recall silently dropping after mass deletes or after switching to quantisation; duplicate chunks after a re-ingest with random ids; one huge tenant slowing everyone in a shared collection.\n\n**How to diagnose:** keep a canary set of queries with brute-force ground truth and alert on ANN recall; watch memory, segment counts and optimiser status (Qdrant) or `EXPLAIN ANALYZE` plans and table bloat (Postgres); log filter selectivity alongside latency; and size memory as roughly `N × d × 4 bytes × 1.5` for HNSW with full-precision vectors, or enable int8/binary quantisation with rescoring.',
  tradeoffs: [
    { option: 'pgvector', pros: 'One database for vectors + relational data, SQL joins, transactions, existing backups and ops', cons: 'Tuning and scaling beyond ~10–50M vectors needs care; fewer built-in hybrid features', useWhen: 'You already run Postgres and want simplicity' },
    { option: 'Qdrant (or Weaviate, Milvus)', pros: 'Purpose-built: fast filtered HNSW, quantisation, sparse + hybrid queries, sharding', cons: 'Another system to operate and keep in sync with your source of truth', useWhen: 'Large or fast-growing corpora, heavy filtering, hybrid search' },
    { option: 'Managed (Pinecone, Qdrant Cloud, Azure AI Search, OpenSearch)', pros: 'No ops, autoscaling, SLAs', cons: 'Cost at scale, vendor lock-in, data residency', useWhen: 'Small team, production SLA needed quickly' },
    { option: 'FAISS / NumPy in-process', pros: 'Fastest, zero infra, great for research and ground truth', cons: 'No persistence, filters, or concurrent writes out of the box', useWhen: 'Prototypes, offline batch jobs, evaluation' },
  ],
  interview: [
    { level: 'basic', q: 'Why do we need ANN search instead of brute force?', a: 'Brute force compares the query with all N vectors, O(N·d). At millions of high-dimensional vectors that is hundreds of milliseconds or more per query and huge memory bandwidth. ANN indexes such as HNSW or IVF visit only a small fraction of vectors and return ~95–99% of the true top-k in milliseconds. We accept a tiny, measurable recall loss for orders of magnitude less latency.' },
    { level: 'basic', q: 'What do you store in a vector database alongside the vector?', a: 'A stable id, the chunk text (or a pointer to it), and metadata: doc_id, chunk_index, source, page/section for citations, dept/tenant/ACL for filtering, timestamps for freshness, and the embedding model name/version. I add payload indexes on every field used in filters.' },
    { level: 'intermediate', q: 'Explain HNSW in simple terms and name its tuning parameters.', a: 'HNSW builds a layered graph: top layers have few nodes and long links, lower layers are denser. A search starts at the top, greedily moves to the neighbour closest to the query, drops a layer and repeats, then at the bottom explores a candidate list of size ef. M is links per node (memory and recall), ef_construction is build-time quality, and ef_search is the query-time recall/latency knob.' },
    { level: 'intermediate', q: 'How does IVF work and when would you choose it over HNSW?', a: 'IVF clusters vectors with k-means into nlist cells; each query finds the nprobe nearest centroids and searches only those cells. It uses less memory and builds fast, especially combined with product quantisation, so it suits very large corpora under tight memory or GPU FAISS. HNSW usually gives better recall/latency and handles incremental inserts better, so it is my default for RAG.' },
    { level: 'intermediate', q: 'pgvector or Qdrant for a new RAG product?', a: 'If the team already runs Postgres and the corpus is in the low millions, pgvector: one system, SQL joins to permissions and documents, transactions, familiar backups. If I expect tens of millions of vectors, heavy selective filtering, multi-tenancy at scale, or want native sparse+dense hybrid queries and quantisation, Qdrant. Either way I keep the source of truth in a relational store and make the index rebuildable.' },
    { level: 'intermediate', q: 'How do you handle a document update in the vector store?', a: 'Delete all points with that doc_id, then upsert the new chunks with deterministic ids (UUIDv5 of doc_id#chunk_index). Deleting first matters because the new version can have fewer chunks, and stale extras would otherwise linger. I commit the new content hash to the manifest only after the write succeeds.' },
    { level: 'advanced', q: 'A multi-tenant search returns only 3 results for some tenants even with limit=10. Why?', a: 'Classic post-filtering: the ANN index found the global top candidates and the tenant filter removed most of them. Fixes: a payload index on tenant_id so the engine can filter during traversal or switch to exact search for small tenants; pgvector 0.8 iterative scans; raising ef_search; or partitioning per tenant (separate collections, Qdrant tenant-aware payload indexes/shard keys, or Postgres partitions) for large tenants.' },
    { level: 'advanced', q: 'Your HNSW recall dropped after deleting 30% of the collection. What happened and what do you do?', a: 'Deleted nodes become tombstones; the graph loses connectivity through them and searches waste effort on dead nodes, so recall and latency degrade until compaction or rebuild. Trigger the optimiser/vacuum (Qdrant optimises segments; in pgvector, VACUUM and possibly REINDEX), and for large churn consider rebuilding into a new collection and flipping the alias. Monitor canary recall to catch it.' },
    { level: 'advanced', q: 'You have 100M 1024-dim vectors and limited RAM. Design the index.', a: 'Raw float32 is ~410 GB, so full precision in RAM is out. Options: scalar int8 quantisation (~100 GB) or binary quantisation (~13 GB) kept in RAM with original vectors on disk for rescoring the top candidates; Matryoshka truncation to 512 dims; IVF-PQ for extreme compression; sharding across nodes. Validate each choice with recall@k against brute-force ground truth on a sample, and tune oversampling for rescoring.' },
    { level: 'advanced', q: 'How do you change the embedding model with zero downtime?', a: 'Create a new collection with the new dimensions and model tag, backfill in batches, dual-write new updates to both, evaluate offline, shadow traffic, then atomically switch the alias the application queries. Keep the old collection for rollback, then delete it. Never mix both models in one collection.' },
  ],
  quiz: [
    { q: 'Which HNSW parameter is the main query-time recall/latency knob?', options: ['M', 'ef_construction', 'ef_search', 'nlist'], answer: 2, explain: 'ef_search sets the candidate list size during queries; higher means better recall and slower queries.' },
    { q: 'In IVF, what does nprobe control?', options: ['Number of k-means clusters built', 'Number of clusters searched per query', 'Vector dimension', 'Number of replicas'], answer: 1, explain: 'nlist is the number of cells; nprobe is how many of them each query scans.' },
    { q: 'pgvector query uses ORDER BY embedding <=> q but the index uses vector_l2_ops. Result?', options: ['The index is still used', 'Postgres raises an error', 'A sequential scan is used instead', 'Results are returned in reverse order'], answer: 2, explain: 'The operator class must match the operator for the index to be used.' },
    { q: 'Why delete by doc_id before upserting a new document version?', options: ['The new version may have fewer chunks, leaving stale ones behind', 'Upserts are not supported', 'To rebuild HNSW', 'Deletes are faster than updates'], answer: 0, explain: 'Chunk counts change between versions, so old extras would remain.' },
    { q: 'What is the main risk of post-filtering ANN results?', options: ['Higher memory usage', 'Fewer than k (or zero) results for selective filters', 'Duplicate ids', 'Wrong distance metric'], answer: 1, explain: 'Filtering after retrieving the global top-k can discard most candidates.' },
    { q: 'How do you measure an ANN index\'s quality?', options: ['Index build time', 'Number of dimensions', 'Disk usage', 'Recall@k against brute-force results'], answer: 3, explain: 'Compare against exact search on a query sample.' },
  ],
  cheatsheet: [
    { k: 'Record', v: 'id (uuid5 of doc_id#i) + vector + payload {text, doc_id, page, dept, acl, updated_at, model}' },
    { k: 'Qdrant', v: 'create_collection(VectorParams(size, Distance.COSINE)) · create_payload_index · upsert · query_points(query, query_filter, limit)' },
    { k: 'pgvector', v: 'vector(384) · USING hnsw (embedding vector_cosine_ops) · ORDER BY embedding <=> $1 LIMIT k' },
    { k: 'pgvector knobs', v: 'SET hnsw.ef_search = 100 · SET hnsw.iterative_scan = relaxed_order · ivfflat.probes' },
    { k: 'HNSW', v: 'graph; M (links), ef_construction (build), ef_search (query); default choice' },
    { k: 'IVF', v: 'k-means cells; nlist ≈ √N…4√N, nprobe per query; needs training; low memory with PQ' },
    { k: 'Brute force limit', v: '~100k–1M vectors; beyond that use ANN' },
    { k: 'Memory', v: 'N × d × 4 bytes + graph; int8 ÷4, binary ÷32 (+ rescoring)' },
    { k: 'Update', v: 'delete where doc_id = X → upsert new chunks → commit hash' },
    { k: 'Re-index', v: 'new collection → backfill → eval → flip alias → keep old for rollback' },
    { k: 'Always test', v: 'recall@k vs Flat ground truth, including filtered queries' },
  ],
  commonWrongAnswers: [
    { wrong: '"ANN returns the exact nearest neighbours, just faster."', right: 'It is approximate; you tune recall (often 95–99%) against latency and verify with brute-force ground truth.' },
    { wrong: '"You always need a dedicated vector database for RAG."', right: 'pgvector or even in-memory NumPy/FAISS is often enough; choose a dedicated DB for scale, heavy filtering or hybrid features.' },
    { wrong: '"Filters are free: just add a WHERE clause."', right: 'Selective filters can wreck ANN recall or latency unless the engine filters during traversal and payload fields are indexed.' },
  ],
  topicNotes: {
    'Storing vectors in pgvector or Qdrant':
      'Store a stable id, the vector, the chunk text and metadata. In pgvector that is a table with a `vector(d)` column next to normal columns; in Qdrant it is a point with a JSON payload in a collection declared with size and distance. Record the embedding model on the collection and derive ids deterministically so re-ingestion is idempotent.\n\n```python\nclient.create_collection("docs", vectors_config=models.VectorParams(size=384, distance=models.Distance.COSINE))\n```',
    'Top-k search with metadata filters':
      'Combine similarity with predicates such as dept, tenant, ACL or date: `query_points(..., query_filter=models.Filter(must=[...]), limit=k)` in Qdrant, or `WHERE dept = $2 ORDER BY embedding <=> $1 LIMIT k` in pgvector. Index the filtered fields, and watch for post-filtering that returns fewer than k results; use filter-aware traversal or pgvector 0.8 iterative scans.',
    'Why ANN search exists':
      'Brute force is O(N·d) per query; at millions of vectors it costs hundreds of milliseconds and enormous memory bandwidth per request. ANN indexes visit only a small fraction of vectors and return ~95–99% of the true top-k in milliseconds. The loss is measurable: compare against exact search on a sample.',
    'HNSW & IVF trade-offs':
      'HNSW is a layered neighbour graph with excellent recall/latency and good incremental inserts, but higher memory (knobs: M, ef_construction, ef_search). IVF clusters vectors into nlist cells and probes nprobe of them; it is lighter on memory (especially with PQ) but needs training and degrades with drift. Raising ef_search or nprobe trades latency for recall.',
    'Indexing, updates & deletes':
      'Bulk-load then build the index; upsert with deterministic ids; on document change delete by doc_id then insert new chunks; deletes are tombstoned and compacted by background optimisation or VACUUM. For model or chunking changes, build a new collection and switch an alias atomically. Monitor memory, latency and canary recall.',
  },
  videos: [
    { id: 'k13WK0bxQP0', topic: 'Storing vectors in pgvector or Qdrant', note: 'Vector stores in LangChain (Chroma, FAISS): adding documents with metadata, similarity search with filters, updates and deletes.' },
    { id: 'pJdMxwXBsk0', topic: 'Top-k search with metadata filters', note: 'Retrievers on top of vector stores: top-k similarity search, MMR and related retrieval options.' },
  ],
  practice: {
    title: 'Index a real corpus two ways',
    steps: [
      'Run Qdrant and pgvector (`pgvector/pgvector:pg17`) locally with Docker.',
      'Load your M4.2 chunks into both with stable ids and payload/columns for doc_id, dept and page.',
      'Implement the same filtered top-k query in both and confirm the results match.',
      'Use FAISS Flat as ground truth and measure recall@10 and latency for HNSW at ef_search 16/64/256.',
      'Update one document (delete by doc_id + upsert) and delete another; verify no stale chunks are returned.',
    ],
    stretch: ['Enable scalar quantisation in Qdrant and measure the recall/memory change.', 'Do a zero-downtime alias switch to a re-embedded collection.'],
  },
};
