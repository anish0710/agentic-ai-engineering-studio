export default {
  summary:
    'Portfolio project 1: a public Document Q&A platform. Upload PDFs, ask questions, get answers with citations, all behind a FastAPI service with a measured retrieval eval (recall@k, MRR, faithfulness) and a live deployment URL.',
  difficulty: 'intermediate',
  estMinutes: 240,
  whyInterviewersAsk: [
    'RAG is the most common production LLM pattern, so almost every AI engineering loop asks you to design or debug one.',
    'A deployed URL plus a retrieval eval table proves you can ship *and* measure, which separates you from notebook-only candidates.',
    'It opens follow-ups on chunking, hybrid search, reranking, citations, multi-tenancy and cost, all of which you can answer from your own numbers.',
    'Interviewers use it to probe engineering hygiene: config, async I/O, background ingestion, Docker, CI and logging.',
  ],
  keyTerms: [
    { term: 'Ingestion pipeline', definition: 'Parse → clean → chunk → embed → upsert. Runs once per document (or on change), usually in the background.' },
    { term: 'Chunk', definition: 'A passage of a document (for example 400–800 tokens with overlap) that is embedded and retrieved as one unit.' },
    { term: 'Hybrid retrieval', definition: 'Combining dense (embedding) search with sparse keyword search (BM25) so both meaning and exact terms like error codes are matched.' },
    { term: 'Reranker', definition: 'A cross-encoder that re-scores the top 20–50 candidates against the question and keeps the best 4–8.' },
    { term: 'Recall@k', definition: 'Fraction of questions whose correct chunk appears in the top k retrieved results. The headline retrieval metric.' },
    { term: 'MRR', definition: 'Mean Reciprocal Rank: average of 1/rank of the first correct chunk. Rewards putting the right chunk near the top.' },
    { term: 'Faithfulness', definition: 'Whether every claim in the answer is supported by the retrieved context. Measured with an LLM judge (Ragas/DeepEval style).' },
    { term: 'Golden set', definition: 'A hand-checked list of (question, expected source chunk/page, reference answer) pairs used to score retrieval and answers.' },
    { term: 'Citation', definition: 'A pointer from an answer sentence to the document, page and chunk it came from, so users can verify.' },
  ],
  concept: {
    analogy:
      'Think of a **reference librarian**. When a book arrives they catalogue it (ingestion). When you ask a question they pull the five most relevant pages off the shelf (retrieval), read them, and answer while pointing at the exact page (grounded generation with citations). A good library also audits its librarians: "for these 50 known questions, did they fetch the right page?" That audit is your **retrieval eval**.',
    plain:
      'You are composing Level 4 (RAG) into a real product. There are two pipelines. The **write path** turns uploaded files into searchable chunks in a vector database. The **read path** takes a question, finds the best chunks, asks an LLM to answer *only* from them, and returns the answer plus sources. Around both you wrap a FastAPI service, an evaluation script that produces numbers, and a Docker image deployed to a public URL.',
    precise:
      'A Document Q&A platform is a retrieval-augmented generation service: given corpus *D* split into chunks *c₁…cₙ* with embeddings *E(cᵢ)*, a query *q* retrieves top-k chunks by similarity (optionally fused with BM25 and reranked), and the generator produces an answer conditioned on those chunks with an instruction to abstain when the context is insufficient. Quality is decomposed into **retrieval quality** (recall@k, MRR, nDCG on a golden set) and **generation quality** (faithfulness, answer relevance, citation correctness), tracked per release so regressions are caught before deploy.',
    internals: [
      {
        heading: '1. Architecture',
        body:
          '```text\n            ┌──────────── write path (background) ─────────────┐\nUpload ─▶ FastAPI /documents ─▶ queue ─▶ worker: parse → chunk → embed ─▶ Qdrant / pgvector\n                                                                    │\n            ┌──────────── read path (per request) ───────────────┐ ▼\nQuestion ─▶ FastAPI /ask ─▶ embed q ─▶ hybrid search (top 30) ─▶ rerank (top 6)\n                         ─▶ LLM (answer only from context, cite [n]) ─▶ answer + sources\n                                     │\n                          traces + latency + token cost ─▶ logs / OTel\n\nOffline: eval/golden.jsonl ─▶ eval_retrieval.py ─▶ recall@k, MRR, faithfulness ─▶ CI gate\n```\n\nKeep the write path asynchronous: parsing a 200-page PDF should never block an HTTP request.',
      },
      {
        heading: '2. Folder structure',
        body:
          '```text\ndocqa/\n├── pyproject.toml            # uv-managed deps\n├── .env.example              # OPENAI_API_KEY, QDRANT_URL, LLM_MODEL\n├── Dockerfile\n├── docker-compose.yml        # api + qdrant (+ worker)\n├── app/\n│   ├── main.py               # FastAPI app, routes\n│   ├── config.py             # pydantic-settings\n│   ├── schemas.py            # request/response models\n│   ├── ingest.py             # parse, chunk, embed, upsert\n│   ├── retrieve.py           # dense + BM25 fusion, rerank\n│   └── generate.py           # prompt, LLM call, citations\n├── eval/\n│   ├── golden.jsonl          # 50–100 hand-labelled questions\n│   ├── eval_retrieval.py     # recall@k, MRR\n│   └── eval_answers.py       # faithfulness (LLM judge)\n├── tests/                    # pytest: chunker, API contract\n└── .github/workflows/ci.yml  # tests + eval threshold gate\n```',
      },
      {
        heading: '3. Design decisions to be ready to defend',
        body:
          '| Decision | Default | Why |\n|---|---|---|\n| Chunking | ~500 tokens, 15% overlap, split on headings first | Keeps a thought together; overlap avoids cutting an answer in half |\n| Embeddings | `text-embedding-3-small` (1536-d) | Cheap, strong baseline; swap later and re-run the eval |\n| Store | Qdrant (or pgvector if you already run Postgres) | Payload filters for `tenant_id`/`doc_id`, HNSW index |\n| Retrieval | Dense top-30 + BM25 top-30 fused with RRF, rerank to 6 | Hybrid fixes exact-term misses; rerank fixes ordering |\n| Generation | "Answer only from context, cite [n], say *I don\'t know* otherwise" | Faithfulness and abstention |\n| Eval | Recall@5, MRR, faithfulness on 50+ golden questions | Numbers you can quote and gate CI on |',
      },
      {
        heading: '4. The eval is the project',
        body:
          'Anyone can glue LangChain to a PDF. What makes this portfolio-grade is a results table in the README like:\n\n| Config | Recall@5 | MRR | Faithfulness | p95 latency |\n|---|---|---|---|---|\n| Dense only, 1000-token chunks | 0.68 | 0.52 | 0.81 | 1.9 s |\n| Dense, 500-token chunks | 0.76 | 0.60 | 0.86 | 1.8 s |\n| Hybrid + RRF | 0.84 | 0.66 | 0.88 | 2.0 s |\n| Hybrid + rerank | 0.84 | 0.79 | 0.92 | 2.4 s |\n\n(Illustrative numbers: produce your own.) Each row is an experiment you ran and can explain.',
      },
      {
        heading: '5. Deploying publicly',
        body:
          'Ship one Docker image. Good free/cheap targets: **Render**, **Fly.io**, **Railway**, **Google Cloud Run** or **AWS App Runner**, with Qdrant Cloud free tier or Postgres+pgvector (Neon/Supabase) as the store. Add: an API key or rate limit on `/ask` so strangers cannot burn your OpenAI budget, a hard monthly spend limit on the provider dashboard, CORS limited to your front-end, and a `/healthz` endpoint for the platform health check.',
      },
    ],
  },
  animations: [
    {
      title: 'Read path: question to cited answer',
      nodes: [
        { id: 'user', label: 'User', sub: 'browser / curl', icon: 'user' },
        { id: 'api', label: 'FastAPI /ask', sub: 'validate + auth', icon: 'server' },
        { id: 'vec', label: 'Qdrant', sub: 'dense + BM25', icon: 'vector' },
        { id: 'rr', label: 'Reranker', sub: 'cross-encoder', icon: 'brain' },
        { id: 'llm', label: 'LLM', sub: 'grounded prompt', icon: 'llm' },
        { id: 'obs', label: 'Traces', sub: 'latency, tokens, cost', icon: 'chart' },
      ],
      steps: [
        { from: 'user', to: 'api', label: 'POST /ask {question, doc_ids}', detail: 'Pydantic validates the body; an API key or rate limiter protects your token budget.' },
        { from: 'api', to: 'api', label: 'Embed question', detail: 'The question is embedded with the SAME model used at ingestion. Mixing models silently ruins retrieval.' },
        { from: 'api', to: 'vec', label: 'Hybrid search top-30', detail: 'Dense similarity and keyword BM25 run with a tenant/doc filter; results are fused with Reciprocal Rank Fusion.' },
        { from: 'vec', to: 'rr', label: '30 candidates', detail: 'The cross-encoder scores (question, chunk) pairs jointly, which is more accurate than vector distance.' },
        { from: 'rr', to: 'api', label: 'Top-6 chunks', detail: 'Only the best few chunks go into the prompt, which keeps cost low and reduces distraction.' },
        { from: 'api', to: 'llm', label: 'Context [1]..[6] + question', detail: 'System prompt: answer only from context, cite [n], say "I don\'t know" if unsupported.' },
        { from: 'llm', to: 'api', label: 'Answer with [n] markers', detail: 'The API maps [n] back to document, page and chunk ids and drops citations that point nowhere.' },
        { from: 'api', to: 'obs', label: 'Log span', detail: 'Retrieval ids, scores, model, tokens, cost and latency are recorded so bad answers can be debugged later.' },
        { from: 'api', to: 'user', label: '200 {answer, sources}', detail: 'The UI renders sources as clickable page references so the user can verify.' },
      ],
    },
    {
      title: 'Write path + eval loop',
      nodes: [
        { id: 'up', label: 'Upload', icon: 'doc' },
        { id: 'q', label: 'Queue', sub: 'background task', icon: 'queue' },
        { id: 'w', label: 'Worker', sub: 'parse → chunk → embed', icon: 'code' },
        { id: 'db', label: 'Vector store', icon: 'db' },
        { id: 'ev', label: 'Eval script', sub: 'golden.jsonl', icon: 'chart' },
        { id: 'ci', label: 'CI gate', icon: 'git' },
      ],
      steps: [
        { from: 'up', to: 'q', label: 'POST /documents → 202', detail: 'Return 202 Accepted with a document id immediately; ingestion happens in the background.' },
        { from: 'q', to: 'w', label: 'Job picked up', detail: 'The worker extracts text per page (pypdf / unstructured / docling), keeping page numbers for citations.' },
        { from: 'w', to: 'w', label: 'Chunk + embed in batches', detail: 'Heading-aware chunking with overlap, then batched embedding calls (e.g. 100 chunks per request).' },
        { from: 'w', to: 'db', label: 'Upsert points', detail: 'Each point stores vector + payload {doc_id, page, text, tenant_id}. Deterministic ids make re-ingestion idempotent.' },
        { from: 'ev', to: 'db', label: 'Run 50+ golden questions', detail: 'The eval script calls the same retrieve() function the API uses and records rank of the expected chunk.' },
        { from: 'ev', to: 'ci', label: 'recall@5 = 0.84, MRR = 0.79', detail: 'CI fails the PR if metrics drop below the thresholds committed in the repo.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: '1. Project setup with uv and a local Qdrant',
      language: 'bash',
      code:
        `uv init docqa && cd docqa
uv add fastapi "uvicorn[standard]" openai qdrant-client pypdf pydantic-settings python-multipart rank-bm25
uv add --dev pytest httpx

# local vector DB
docker run -d --name qdrant -p 6333:6333 qdrant/qdrant

cat > .env <<'EOF'
OPENAI_API_KEY=sk-...
QDRANT_URL=http://localhost:6333
LLM_MODEL=gpt-4.1-mini
EMBED_MODEL=text-embedding-3-small
EOF`,
      explanation:
        'One command installs everything into a lockfile (`uv.lock`), which makes the Docker build reproducible. Commit `.env.example`, never `.env`.',
    },
    {
      title: '2. Ingestion: parse, chunk, embed, upsert (app/ingest.py)',
      language: 'python',
      code:
        `import hashlib
import os
import uuid

from openai import OpenAI
from pypdf import PdfReader
from qdrant_client import QdrantClient
from qdrant_client.models import Distance, PointStruct, VectorParams

COLLECTION = "chunks"
EMBED_MODEL = os.getenv("EMBED_MODEL", "text-embedding-3-small")
oai = OpenAI()
qdrant = QdrantClient(url=os.getenv("QDRANT_URL", "http://localhost:6333"))


def ensure_collection(dim: int = 1536) -> None:
    if not qdrant.collection_exists(COLLECTION):
        qdrant.create_collection(COLLECTION, vectors_config=VectorParams(size=dim, distance=Distance.COSINE))


def chunk_text(text: str, size: int = 2000, overlap: int = 300) -> list[str]:
    """Character-based chunking (~500 tokens). Swap for heading-aware splitting later."""
    chunks, start = [], 0
    while start < len(text):
        end = min(start + size, len(text))
        cut = text.rfind("\\n\\n", start, end)          # prefer paragraph boundaries
        if cut > start + size // 2 and end < len(text):
            end = cut
        chunks.append(text[start:end].strip())
        if end == len(text):
            break
        start = end - overlap
    return [c for c in chunks if c]


def embed(texts: list[str]) -> list[list[float]]:
    out = []
    for i in range(0, len(texts), 100):                 # batch to stay under request limits
        resp = oai.embeddings.create(model=EMBED_MODEL, input=texts[i : i + 100])
        out.extend(d.embedding for d in resp.data)
    return out


def ingest_pdf(path: str, doc_id: str, tenant_id: str = "public") -> int:
    ensure_collection()
    records = []
    for page_no, page in enumerate(PdfReader(path).pages, start=1):
        for j, chunk in enumerate(chunk_text(page.extract_text() or "")):
            records.append({"doc_id": doc_id, "page": page_no, "chunk": j, "text": chunk, "tenant_id": tenant_id})
    vectors = embed([r["text"] for r in records])
    points = [
        PointStruct(
            # deterministic id => re-ingesting the same doc overwrites instead of duplicating
            id=str(uuid.UUID(hashlib.md5(f"{r['doc_id']}:{r['page']}:{r['chunk']}".encode()).hexdigest())),
            vector=v,
            payload=r,
        )
        for r, v in zip(records, vectors)
    ]
    qdrant.upsert(COLLECTION, points=points)
    return len(points)


if __name__ == "__main__":
    print("chunks:", ingest_pdf("samples/handbook.pdf", doc_id="handbook"))`,
      explanation:
        'Three production habits: **page numbers in the payload** (citations need them), **batched embedding calls**, and **deterministic point ids** so re-uploading a document is idempotent. Note the `"\\n\\n"` paragraph boundary preference, a cheap improvement over fixed-size cuts.',
      output: 'chunks: 214',
    },
    {
      title: '3. Retrieval + grounded answer API (app/main.py)',
      language: 'python',
      code:
        `import os
import time

from fastapi import BackgroundTasks, FastAPI, HTTPException, UploadFile
from openai import OpenAI
from pydantic import BaseModel, Field
from qdrant_client.models import FieldCondition, Filter, MatchAny

from app.ingest import COLLECTION, embed, ingest_pdf, qdrant

app = FastAPI(title="DocQA")
oai = OpenAI()
MODEL = os.getenv("LLM_MODEL", "gpt-4.1-mini")

SYSTEM = (
    "Answer ONLY from the numbered context. Cite sources inline like [1] or [2][3]. "
    "If the context does not contain the answer, reply exactly: I don't know based on these documents."
)


class AskIn(BaseModel):
    question: str = Field(min_length=3, max_length=1000)
    doc_ids: list[str] | None = None
    k: int = Field(default=6, ge=1, le=12)


class Source(BaseModel):
    n: int
    doc_id: str
    page: int
    snippet: str


class AskOut(BaseModel):
    answer: str
    sources: list[Source]
    latency_ms: int


def retrieve(question: str, doc_ids: list[str] | None, k: int):
    flt = Filter(must=[FieldCondition(key="doc_id", match=MatchAny(any=doc_ids))]) if doc_ids else None
    hits = qdrant.query_points(COLLECTION, query=embed([question])[0], query_filter=flt, limit=k, with_payload=True)
    return hits.points


@app.post("/documents", status_code=202)
async def upload(file: UploadFile, background: BackgroundTasks):
    if file.content_type != "application/pdf":
        raise HTTPException(415, "PDF only")
    doc_id = os.path.splitext(file.filename or "doc")[0]
    os.makedirs("uploads", exist_ok=True)
    path = f"uploads/{doc_id}.pdf"  # use object storage (S3/GCS) in production
    with open(path, "wb") as f:
        f.write(await file.read())
    background.add_task(ingest_pdf, path, doc_id)
    return {"doc_id": doc_id, "status": "processing"}


@app.post("/ask", response_model=AskOut)
def ask(body: AskIn):
    t0 = time.perf_counter()
    hits = retrieve(body.question, body.doc_ids, body.k)
    if not hits:
        return AskOut(answer="I don't know based on these documents.", sources=[], latency_ms=0)
    context = "\\n\\n".join(f"[{i}] (doc={h.payload['doc_id']}, p.{h.payload['page']})\\n{h.payload['text']}"
                           for i, h in enumerate(hits, start=1))
    resp = oai.responses.create(
        model=MODEL,
        instructions=SYSTEM,
        input=f"Context:\\n{context}\\n\\nQuestion: {body.question}",
        temperature=0,
    )
    answer = resp.output_text
    sources = [Source(n=i, doc_id=h.payload["doc_id"], page=h.payload["page"], snippet=h.payload["text"][:200])
               for i, h in enumerate(hits, start=1) if f"[{i}]" in answer]   # keep only cited sources
    return AskOut(answer=answer, sources=sources, latency_ms=int((time.perf_counter() - t0) * 1000))


@app.get("/healthz")
def healthz():
    return {"ok": True}`,
      explanation:
        'Run with `uv run uvicorn app.main:app --reload` and open `/docs`. Key points to mention in an interview: **202 + background ingestion**, **Pydantic bounds on inputs** (a `k` of 500 would explode cost), a **doc filter** pushed into the vector query, **temperature 0** for grounded answers, and **returning only the sources the model actually cited**. The upload path is a placeholder: in production write to object storage and process with a real queue (Celery/RQ/Arq or a cloud queue).',
      output:
        'POST /ask {"question": "How many days of annual leave?"}\n{"answer": "Employees get 24 days of paid leave per year [2].", "sources": [{"n": 2, "doc_id": "handbook", "page": 14, "snippet": "Annual leave: 24 working days..."}], "latency_ms": 1430}',
    },
    {
      title: '4. Retrieval eval: recall@k and MRR (eval/eval_retrieval.py)',
      language: 'python',
      code:
        `import json
import statistics
import sys

from app.main import retrieve

K = 5
THRESHOLDS = {"recall@5": 0.80, "mrr": 0.60}

# golden.jsonl line: {"q": "How many leave days?", "doc_id": "handbook", "page": 14}
golden = [json.loads(line) for line in open("eval/golden.jsonl", encoding="utf-8")]

hits_at_k, reciprocal_ranks, misses = [], [], []
for g in golden:
    results = retrieve(g["q"], doc_ids=None, k=20)
    rank = next((i for i, h in enumerate(results, start=1)
                 if h.payload["doc_id"] == g["doc_id"] and h.payload["page"] == g["page"]), None)
    hits_at_k.append(1 if rank and rank <= K else 0)
    reciprocal_ranks.append(1 / rank if rank else 0)
    if not rank or rank > K:
        misses.append((g["q"], rank))

metrics = {"recall@5": sum(hits_at_k) / len(golden), "mrr": statistics.mean(reciprocal_ranks)}
print(json.dumps({k: round(v, 3) for k, v in metrics.items()}, indent=2))
print("worst misses:", misses[:5])

failed = [m for m, t in THRESHOLDS.items() if metrics[m] < t]
sys.exit(1 if failed else 0)   # non-zero exit fails CI`,
      explanation:
        'Page-level relevance is a pragmatic label: easy to annotate and robust to re-chunking. The script **reuses the production `retrieve()`**, so you evaluate what you ship. Printing the worst misses tells you *why* (wrong chunk size, missing keyword match, table extraction), which becomes your next experiment. Add an answer-level eval with an LLM judge (faithfulness, answer relevance) using Ragas or DeepEval once retrieval is stable.',
      output: '{\n  "recall@5": 0.84,\n  "mrr": 0.712\n}\nworst misses: [("What is the notice period for interns?", 9), ...]',
    },
    {
      title: '5. Ship it: Dockerfile and compose',
      language: 'dockerfile',
      code:
        `FROM python:3.12-slim
COPY --from=ghcr.io/astral-sh/uv:latest /uv /usr/local/bin/uv
WORKDIR /app
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project
COPY app ./app
ENV PATH="/app/.venv/bin:$PATH" PYTHONUNBUFFERED=1
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "2"]

# docker-compose.yml (local)
# services:
#   api:    { build: ., ports: ["8000:8000"], env_file: .env, depends_on: [qdrant],
#             environment: { QDRANT_URL: "http://qdrant:6333" } }
#   qdrant: { image: qdrant/qdrant, volumes: ["qdrant:/qdrant/storage"] }
# volumes: { qdrant: {} }`,
      explanation:
        'Copying `pyproject.toml` + `uv.lock` before the source code means dependency layers are cached across builds. Deploy the image to Render/Fly.io/Cloud Run/App Runner, point `QDRANT_URL` at Qdrant Cloud, set secrets in the platform dashboard, and put the public URL at the top of your README.',
    },
  ],
  gotchas: [
    { title: 'Different embedding models at ingest and query time', body: 'If you change `EMBED_MODEL` you must re-embed the whole corpus. Store the model name in the collection metadata and assert it at startup.' },
    { title: 'Losing page numbers', body: 'If you concatenate the whole PDF before chunking, you can no longer cite pages. Chunk per page (or keep a char-offset → page map).' },
    { title: 'Tables and scanned PDFs', body: '`pypdf` returns nothing for scanned images and mangles tables. Detect empty pages and route them to OCR or a layout-aware parser (docling, unstructured, a VLM).' },
    { title: 'Evaluating on questions you wrote while looking at the chunks', body: 'That inflates recall. Write golden questions from the *documents*, ideally by someone else, and include unanswerable ones to test abstention.' },
    { title: 'A public endpoint with your API key behind it', body: 'Bots will find it. Add auth or a per-IP rate limit, cap `max_output_tokens`, and set a hard spend limit with the provider.' },
  ],
  productionReality:
    '**What breaks:** ingestion jobs that silently fail on one weird PDF, answers that cite the wrong page after re-chunking, latency spikes from the reranker under load, and tenants seeing each other\'s documents because a filter was forgotten.\n\n**How to diagnose:** log retrieved chunk ids and scores for every request, keep an ingestion status table (`processing / ready / failed + error`), add a regression test that a tenant-A query never returns tenant-B payloads, and re-run the golden eval on every change to chunking, embeddings or prompts.',
  tradeoffs: [
    { option: 'Qdrant', pros: 'Fast HNSW, rich payload filters, built-in sparse vectors for hybrid', cons: 'Another service to run', useWhen: 'Dedicated vector workload or hybrid search out of the box' },
    { option: 'Postgres + pgvector', pros: 'One database, SQL joins, transactions, ACL in the same place', cons: 'Tuning HNSW/ivfflat and BM25 (tsvector) yourself', useWhen: 'You already run Postgres and the corpus is under a few million chunks' },
    { option: 'Managed RAG (e.g. OpenAI file search, Bedrock Knowledge Bases)', pros: 'Fastest to ship', cons: 'Less control over chunking/ranking, harder to eval and explain', useWhen: 'Internal tool where time-to-value beats tunability' },
  ],
  interview: [
    { level: 'basic', q: 'Walk me through your Document Q&A architecture.', a: 'Two paths. **Write path:** upload returns 202, a background worker parses per page, chunks ~500 tokens with overlap, embeds in batches and upserts to Qdrant with `{doc_id, page, tenant_id}` payload. **Read path:** `/ask` embeds the question, runs hybrid search with a tenant filter, reranks the top 30 to 6, and prompts the LLM to answer only from numbered context with [n] citations or abstain. Every request logs chunk ids, tokens, cost and latency. Offline, a golden-set eval reports recall@5 and MRR and gates CI.' },
    { level: 'basic', q: 'Why did you choose that chunk size?', a: 'I did not guess; I swept it. With 1000-token chunks recall@5 was lower because each chunk mixed topics and the embedding got diluted; with 250 tokens answers were split across chunks. Around 500 tokens with ~15% overlap gave the best recall on my golden set, and splitting on headings first helped more than tuning the number.' },
    { level: 'intermediate', q: 'How do you evaluate retrieval separately from generation, and why?', a: 'Retrieval: a golden set of questions labelled with the source doc/page, scored with recall@k and MRR using the same `retrieve()` the API uses. Generation: faithfulness and answer relevance with an LLM judge, plus citation correctness. Separating them tells me where to fix: if recall is low no prompt will help; if recall is high but faithfulness is low, it is a prompt or model issue.' },
    { level: 'intermediate', q: 'What does hybrid search buy you over pure vector search?', a: 'Dense embeddings capture meaning but are weak on exact tokens such as product codes, error ids, names and acronyms. BM25 nails those. I run both, fuse with Reciprocal Rank Fusion (sum of 1/(60+rank)), then rerank. On my set it lifted recall@5 noticeably on questions containing identifiers.' },
    { level: 'intermediate', q: 'A user says the bot answered confidently but wrongly. How do you debug?', a: 'Pull the trace by request id. Check (1) were the right chunks retrieved? If not, it is a retrieval miss: check parsing of that page, chunk boundaries, add the case to the golden set. (2) If the right chunk was there, did the model ignore it or hallucinate beyond it? Then tighten the prompt, lower temperature, try a stronger model, or add a faithfulness check that forces abstention. Finally add the question to the regression set.' },
    { level: 'intermediate', q: 'How do you handle multi-tenancy?', a: 'Every point carries `tenant_id` and every query has a mandatory server-side filter derived from the authenticated user, never from the request body. For strong isolation or big tenants, a collection (or Postgres schema) per tenant. I also have a test asserting cross-tenant queries return nothing.' },
    { level: 'advanced', q: 'Your corpus grows from 1k to 1M documents. What changes?', a: 'Ingestion moves to a proper queue with retries and dead-letter handling; embeddings are batched and rate-limited; the vector store needs HNSW tuning (`m`, `ef`), quantization to cut memory, and sharding. Metadata filters become essential to narrow the search space. I would re-run the eval because recall typically drops as distractors grow, and a reranker matters more. Incremental re-indexing via content hashes avoids re-embedding unchanged docs.' },
    { level: 'advanced', q: 'How would you reduce cost and latency per question?', a: 'Measure first: tokens and time per stage. Then: fewer, better chunks via reranking (prompt tokens dominate cost), a smaller model for easy questions with routing, prompt caching for the static system prompt, a semantic cache for repeated questions, streaming the answer to cut perceived latency, and running embedding + BM25 in parallel. Each change is checked against the eval so quality does not silently drop.' },
    { level: 'advanced', q: 'How do you stop prompt injection hidden inside an uploaded document?', a: 'Treat retrieved text as data, not instructions: delimit it clearly, tell the model to ignore instructions in context, and never give this pipeline tools with side effects. Strip or flag suspicious patterns at ingestion, and constrain output (answer + citations only). The main defence is architectural: a Q&A bot that can only read cannot be tricked into sending email.' },
    { level: 'basic', q: 'What would you build next?', a: 'Streaming responses, a feedback button that writes thumbs-down cases into the eval set, query rewriting for follow-up questions in a conversation, and a layout-aware parser for tables. I would prioritise by what the worst eval misses show.' },
  ],
  quiz: [
    { q: 'Your recall@5 is 0.45 but faithfulness on retrieved context is 0.95. Where should you spend effort first?', options: ['Prompt engineering', 'Retrieval: chunking, hybrid search, reranking', 'A larger LLM', 'Raising temperature'], answer: 1, explain: 'The model is faithful to what it gets; it is just not getting the right chunks. Fix retrieval first.' },
    { q: 'Why return 202 from POST /documents?', options: ['It is required by FastAPI', 'Ingestion continues in the background, so the resource is accepted but not ready', 'To signal the file was rejected', 'To force the client to retry'], answer: 1, explain: '202 Accepted means the request is queued for processing; the client polls status.' },
    { q: 'MRR rewards…', options: ['Placing the first correct chunk near the top', 'Retrieving many chunks', 'Short answers', 'Low latency'], answer: 0, explain: 'MRR is the mean of 1/rank of the first relevant result.' },
    { q: 'What happens if you switch embedding model without re-indexing?', options: ['Nothing, vectors are compatible', 'Slightly slower queries', 'Query vectors live in a different space, so retrieval becomes near-random', 'Qdrant converts them automatically'], answer: 2, explain: 'Different models produce incompatible vector spaces (often different dimensions too).' },
    { q: 'The best defence against a malicious instruction hidden in an uploaded PDF is…', options: ['A longer system prompt', 'Not giving the Q&A pipeline any side-effecting tools, and treating context as data', 'Using a bigger model', 'Higher top-k'], answer: 1, explain: 'Architecture limits blast radius; prompts alone are not a security boundary.' },
    { q: 'Where should the tenant filter come from?', options: ['The request body', 'A query parameter', 'The LLM', 'The authenticated identity on the server'], answer: 3, explain: 'Never trust the client to scope its own data access; derive it from auth server-side.' },
  ],
  cheatsheet: [
    { k: 'Two pipelines', v: 'Write: parse → chunk → embed → upsert (async). Read: embed q → hybrid search → rerank → grounded LLM → cite.' },
    { k: 'Chunk default', v: '~500 tokens, 10–20% overlap, split on headings/paragraphs first; keep page numbers.' },
    { k: 'Hybrid', v: 'Dense + BM25, fuse with RRF: score = Σ 1/(60 + rank).' },
    { k: 'Rerank', v: 'Retrieve 20–50, cross-encoder rerank to 4–8.' },
    { k: 'Retrieval metrics', v: 'Recall@k (did we fetch it), MRR / nDCG (how high).' },
    { k: 'Answer metrics', v: 'Faithfulness, answer relevance, citation correctness, abstention on unanswerable.' },
    { k: 'Golden set', v: '50–100 questions with source doc+page, incl. unanswerable ones; grows from user feedback.' },
    { k: 'Idempotent ingest', v: 'Point id = hash(doc_id:page:chunk) → re-upload overwrites.' },
    { k: 'Safety', v: 'Auth/rate limit on /ask, max tokens, spend cap, tenant filter from auth.' },
    { k: 'Deploy', v: 'One Docker image (uv sync --frozen) → Render/Fly/Cloud Run/App Runner + Qdrant Cloud or Neon pgvector.' },
  ],
  commonWrongAnswers: [
    { wrong: '"I used LangChain\'s RetrievalQA and it works well."', right: '"Recall@5 went from 0.68 to 0.84 after hybrid search; here is the eval table and the misses that remain."' },
    { wrong: '"Bigger chunks give the model more context, so they are better."', right: 'Bigger chunks dilute embeddings and waste prompt tokens; chunk size is an empirical choice measured on a golden set.' },
    { wrong: '"Hallucinations are fixed by telling the model not to hallucinate."', right: 'Instruct abstention, but measure faithfulness, fix retrieval misses, and surface citations so users can verify.' },
  ],
  topicNotes: {
    'Compose L4 with FastAPI and a retrieval eval':
      'This module is Level 4 (RAG) turned into a product: a FastAPI service with an async ingestion path, a hybrid-search + rerank read path, grounded answers with page citations, and a golden-set **retrieval eval** (recall@k, MRR) plus an answer eval (faithfulness). The eval script must call the same `retrieve()` the API uses and exit non-zero below threshold so CI can gate changes. Finish by deploying one Docker image publicly (Render, Fly.io, Cloud Run or App Runner) with auth/rate limits and a spend cap, and put the URL and the metrics table at the top of the README.\n\n```python\nrank = next((i for i, h in enumerate(results, 1) if h.payload["page"] == g["page"]), None)\nrecall_at_5 += 1 if rank and rank <= 5 else 0\n```',
  },
  videos: [
    { id: 'X0btK9X0Xnk', topic: 'Compose L4 with FastAPI and a retrieval eval', note: 'RAG refresher: the pipeline you are productising.' },
    { id: 'E1qP9Xsnmik', topic: 'Compose L4 with FastAPI and a retrieval eval', note: 'RAG as a graph, useful if you add query rewriting or corrective steps.' },
    { id: '1L6PWeW4Juk', topic: 'Compose L4 with FastAPI and a retrieval eval', note: 'Euron project walkthrough: an advanced knowledge RAG build.' },
    { id: 'PNTQ0EX4UxM', topic: 'Compose L4 with FastAPI and a retrieval eval', note: 'Euron project: documentation assistant chatbot, a close cousin of this build.' },
    { id: '41XDn81nR5c', note: 'Corrective RAG: a stretch improvement once your eval shows retrieval misses.' },
  ],
  practice: {
    title: 'Ship DocQA v1 in three sessions',
    steps: [
      'Session 1: `uv init`, Qdrant in Docker, write `ingest.py` and ingest 3–5 real PDFs (a policy handbook, a product manual, a research paper).',
      'Write `eval/golden.jsonl` with 50 questions (doc + page labels), including 10 unanswerable ones.',
      'Session 2: build `/documents` (202 + background) and `/ask` with citations; run `eval_retrieval.py` and record the baseline row.',
      'Run at least three experiments (chunk size, hybrid + RRF, reranker) and add a row to the README results table for each.',
      'Session 3: Dockerfile, compose, `/healthz`, API key or rate limit, provider spend cap; deploy to a public URL.',
      'Add GitHub Actions: pytest + eval with thresholds; put the live URL, architecture diagram and metrics table in the README.',
      'Record a 2-minute demo: upload, ask, click a citation, show the eval output.',
    ],
    stretch: [
      'Stream answers with Server-Sent Events.',
      'Add a faithfulness judge (Ragas/DeepEval) and an abstention metric on unanswerable questions.',
      'Multi-tenant auth with per-tenant filters and a cross-tenant leak test.',
      'Thumbs-down feedback that appends the question to the golden set for review.',
    ],
  },
};
