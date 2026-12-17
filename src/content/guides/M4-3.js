export default {
  summary:
    'What an embedding really is (a learned coordinate for meaning), how to generate them for documents and queries with hosted APIs and open-source models, how to choose a model on quality, dimensions, language, cost and latency, and why vectors from different models can never be compared.',
  difficulty: 'intermediate',
  estMinutes: 75,
  whyInterviewersAsk: [
    'Every RAG, recommendation and semantic-search system rests on embeddings, so a fuzzy mental model shows immediately.',
    'Model choice is a real cost/latency/quality decision: interviewers want to hear MTEB, domain evals and dimension trade-offs, not "we used OpenAI".',
    'The "we upgraded the embedding model and search broke" scenario is a classic production story.',
    'Asymmetric query/document embedding and normalisation details reveal hands-on experience.',
  ],
  keyTerms: [
    { term: 'Embedding', definition: 'A fixed-length list of numbers (a vector) produced by a model so that texts with similar meaning end up close together.' },
    { term: 'Dimension', definition: 'The length of the vector, e.g. 384, 768, 1536 or 3072. More dimensions can hold more nuance but cost more memory and compute.' },
    { term: 'Bi-encoder', definition: 'A model that embeds the query and each document separately, so documents can be embedded once ahead of time. The standard for retrieval.' },
    { term: 'Normalisation', definition: 'Scaling a vector to length 1. Then dot product equals cosine similarity.' },
    { term: 'Asymmetric retrieval', definition: 'Short queries vs long passages. Many models expect different prefixes or task types for each (e.g. "query: " vs "passage: ").' },
    { term: 'MTEB', definition: 'Massive Text Embedding Benchmark: a public leaderboard across retrieval, clustering, classification and more, in many languages.' },
    { term: 'Matryoshka embeddings (MRL)', definition: 'Models trained so the first N dimensions are still a good embedding, letting you truncate 3072 → 1024 → 256 to save space.' },
    { term: 'Vector space', definition: 'The coordinate system a specific model has learned. Each model (and version) has its own, and they are not aligned.' },
  ],
  concept: {
    analogy:
      'Think of a giant supermarket where every product has a shelf location. Things that are used together sit near each other: pasta beside pasta sauce, far from shampoo. An embedding model is the store planner who assigns every sentence a **shelf coordinate**, so "How do I reset my password?" lands right next to "Forgot login credentials" even though they share no words. But each supermarket chain has its own floor plan: aisle 7 in one store means nothing in another. That is why **embeddings from different models cannot be mixed**.',
    plain:
      'An embedding model reads a piece of text and outputs, say, 1,024 numbers. Those numbers are coordinates in a space the model learned from huge amounts of text, where closeness means "similar meaning". You embed all your chunks once and store the vectors; at query time you embed the question with the **same model** and look for the closest chunk vectors.',
    precise:
      'A text embedding model is a function **f: text → ℝᵈ**, typically a transformer encoder whose token outputs are pooled (mean or CLS) and optionally L2-normalised. Retrieval models are trained with **contrastive objectives** (InfoNCE with in-batch and hard negatives) on (query, relevant passage) pairs so that **sim(f(q), f(p⁺)) > sim(f(q), f(p⁻))**. The geometry is only meaningful **within** a given model and version: different models produce unaligned spaces, often with different dimensionality.',
    internals: [
      {
        heading: '1. From tokens to one vector',
        body:
          '1. Tokenise the text (with a max length, e.g. 512 or 8,192 tokens; extra tokens are truncated).\n2. Run the transformer: each token gets a contextual vector.\n3. **Pool** into one vector: mean of token vectors, the [CLS] token, or last-token pooling for decoder-based models.\n4. **Normalise** to unit length (most retrieval models expect this).\n\nNote: these are **sentence/passage embeddings**, different from the per-token input embeddings inside an LLM, although the idea of "meaning as coordinates" is the same.',
      },
      {
        heading: '2. How the model learned "similar"',
        body:
          'Contrastive training: show the model a query, the passage that answers it, and many passages that do not. Pull the right pair together, push the others apart. The result is a space where **"similar" means whatever the training data said was similar**: usually topical relevance for questions and answers. That is why a general model can rank "Python snake habitat" close to a Python programming question, and why domain-specific or fine-tuned models win on legal, medical or code text.',
      },
      {
        heading: '3. Choosing a model in 2026',
        body:
          '| Model | Dims | Notes |\n|---|---|---|\n| OpenAI `text-embedding-3-small` | 1536 (shrinkable) | Cheap ($0.02 / 1M tokens), 8,191-token input, solid default |\n| OpenAI `text-embedding-3-large` | 3072 (shrinkable) | Higher quality, ~6x the price |\n| Google `gemini-embedding-001` | 3072 (MRL: 768/1536) | Strong multilingual, task types |\n| Cohere `embed-v4`, Voyage `voyage-3.5` | various | Strong retrieval, multilingual, domain variants (code, law, finance) |\n| `BAAI/bge-m3` (open) | 1024 | Multilingual, 8k input, dense + sparse outputs |\n| `Qwen3-Embedding` 0.6B/4B/8B (open) | up to 4096 | Top of MTEB multilingual in 2025, instruction-aware |\n| `bge-small-en-v1.5`, `all-MiniLM-L6-v2` (open) | 384 | Tiny, CPU-friendly, good for prototypes |\n\nDecide on: **retrieval quality on your own eval set** (MTEB is a shortlist, not a verdict), languages and domain, max input length, dimensions (storage = N × d × 4 bytes), latency (API round-trip vs local GPU/CPU), cost, and data-residency rules.',
      },
      {
        heading: '4. Why vector spaces cannot be mixed',
        body:
          'Dimension 17 in model A has no relation to dimension 17 in model B, even if both output 1,024 numbers. A query embedded with model B compared against documents embedded with model A returns **plausible-looking but essentially random** scores. Consequences:\n\n- Store `embedding_model` and version with every collection.\n- Upgrading the model means **re-embedding the whole corpus** into a new collection, then switching over.\n- Even "minor" changes (new version, different prefix, different normalisation, truncated dimensions) can shift the space. Treat the embedding config as part of the index schema.',
      },
    ],
  },
  animations: [
    {
      title: 'Indexing and querying with one embedding model',
      nodes: [
        { id: 'chunks', label: 'Chunks', sub: 'from M4.2', icon: 'doc' },
        { id: 'model', label: 'Embedding model', sub: 'same model both sides', icon: 'brain' },
        { id: 'store', label: 'Vector store', sub: 'id · vector · payload', icon: 'vector' },
        { id: 'user', label: 'User query', icon: 'user' },
      ],
      steps: [
        { from: 'chunks', to: 'model', label: 'Batch of 128 passages', detail: 'Offline, chunks are sent in batches (with the "passage" prefix or task type if the model requires one).' },
        { from: 'model', to: 'model', label: 'Tokenise → encode → pool → normalise', detail: 'Each passage becomes one unit-length vector of, say, 1,024 floats.' },
        { from: 'model', to: 'store', label: 'Upsert vectors + metadata', detail: 'Stored with chunk id, text and the embedding model name/version so nobody mixes spaces later.' },
        { from: 'user', to: 'model', label: '"How long is parental leave?"', detail: 'At query time the question is embedded with the SAME model, using the "query" prefix/task type.' },
        { from: 'model', to: 'store', label: 'Query vector', detail: 'The 1,024-float query vector is compared with stored vectors (cosine / dot product).' },
        { from: 'store', to: 'user', label: 'Nearest chunks', detail: 'The chunk about "16 weeks paid leave for primary caregivers" is closest, even though it never uses the word "long".' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Embeddings with the OpenAI API (batching, dimensions, usage)',
      language: 'python',
      code: `# uv add openai numpy     and set OPENAI_API_KEY
import numpy as np
from openai import OpenAI

client = OpenAI()
MODEL = "text-embedding-3-small"

docs = [
    "Primary caregivers receive 16 weeks of paid parental leave.",
    "Expense reports must be submitted within 30 days.",
    "Reset your password from the login page via 'Forgot password'.",
]

resp = client.embeddings.create(model=MODEL, input=docs)       # one call, many inputs
doc_vecs = np.array([d.embedding for d in resp.data], dtype=np.float32)
print(doc_vecs.shape, "tokens used:", resp.usage.total_tokens)

q = client.embeddings.create(model=MODEL, input=["How long is maternity leave?"])
q_vec = np.array(q.data[0].embedding, dtype=np.float32)

scores = doc_vecs @ q_vec        # OpenAI vectors are unit-length, so dot == cosine
for s, d in sorted(zip(scores, docs), reverse=True):
    print(f"{s:.3f}  {d}")

# Shorter vectors (Matryoshka-style) to save storage:
small = client.embeddings.create(model=MODEL, input=docs, dimensions=512)
print(len(small.data[0].embedding))`,
      explanation:
        'Send **lists** of inputs (up to 2,048 per request) rather than one call per chunk; it is faster and the price is per token either way. `dimensions=512` returns a truncated, re-normalised vector that keeps most of the quality at a third of the storage. Store the model name **and** the dimensions with the index.',
      output: '(3, 1536) tokens used: 38\n0.612  Primary caregivers receive 16 weeks of paid parental leave.\n0.142  Expense reports must be submitted within 30 days.\n0.081  Reset your password from the login page via \'Forgot password\'.\n512',
    },
    {
      title: 'Open-source embeddings locally with sentence-transformers (asymmetric prefixes)',
      language: 'python',
      code: `# uv add sentence-transformers
from sentence_transformers import SentenceTransformer

# E5 models REQUIRE "query: " / "passage: " prefixes
model = SentenceTransformer("intfloat/e5-small-v2")
print("dims:", model.get_sentence_embedding_dimension(), "max tokens:", model.max_seq_length)

passages = [
    "passage: Primary caregivers receive 16 weeks of paid parental leave.",
    "passage: Expense reports must be submitted within 30 days.",
    "passage: The cafeteria serves vegetarian options daily.",
]
query = "query: how much time off do new parents get?"

p_emb = model.encode(passages, batch_size=64, normalize_embeddings=True)
q_emb = model.encode(query, normalize_embeddings=True)

for score, text in sorted(zip(p_emb @ q_emb, passages), reverse=True):
    print(f"{score:.3f}  {text.removeprefix('passage: ')}")`,
      explanation:
        'Runs on CPU in milliseconds for small batches; use a GPU (or a server such as Hugging Face TEI) for millions of chunks. Read each model card: E5 needs `query:`/`passage:`, BGE recommends an instruction prefix for queries, Gemini and Cohere use a `task_type`/`input_type` parameter. Forgetting the prefix silently costs several points of recall.',
      output: 'dims: 384 max tokens: 512\n0.873  Primary caregivers receive 16 weeks of paid parental leave.\n0.781  Expense reports must be submitted within 30 days.\n0.765  The cafeteria serves vegetarian options daily.',
    },
    {
      title: 'A production embedder: batching, caching and model tagging',
      language: 'python',
      code: `import hashlib
import json
import sqlite3

import numpy as np
from openai import OpenAI


class Embedder:
    def __init__(self, model: str = "text-embedding-3-small", dims: int = 1536, cache_path: str = "emb_cache.db"):
        self.client, self.model, self.dims = OpenAI(), model, dims
        self.db = sqlite3.connect(cache_path)
        self.db.execute("CREATE TABLE IF NOT EXISTS cache (key TEXT PRIMARY KEY, vec TEXT)")

    def _key(self, text: str) -> str:
        # the model AND dims are part of the key: different spaces must never collide
        return hashlib.sha256(f"{self.model}|{self.dims}|{text}".encode()).hexdigest()

    def embed(self, texts: list[str], batch_size: int = 256) -> np.ndarray:
        keys = [self._key(t) for t in texts]
        found = {k: json.loads(v) for k, v in self.db.execute(
            f"SELECT key, vec FROM cache WHERE key IN ({','.join('?' * len(keys))})", keys)}
        missing = [(k, t) for k, t in zip(keys, texts) if k not in found]
        for i in range(0, len(missing), batch_size):
            batch = missing[i:i + batch_size]
            resp = self.client.embeddings.create(model=self.model, input=[t for _, t in batch], dimensions=self.dims)
            for (k, _), d in zip(batch, resp.data):
                found[k] = d.embedding
                self.db.execute("INSERT OR REPLACE INTO cache VALUES (?, ?)", (k, json.dumps(d.embedding)))
        self.db.commit()
        print(f"cache hits={len(texts) - len(missing)} api={len(missing)}")
        return np.array([found[k] for k in keys], dtype=np.float32)

    @property
    def space_id(self) -> str:
        return f"openai/{self.model}@{self.dims}"   # store this on the collection


e = Embedder()
e.embed(["hello world", "parental leave policy"])
e.embed(["hello world", "parental leave policy", "expense policy"])
print(e.space_id)`,
      explanation:
        'Re-ingestion runs re-embed the same text constantly; a content-addressed cache keyed by **model + dims + text** removes most of that cost. The `space_id` string goes on the collection so search code can refuse to query an index built with a different model.',
      output: 'cache hits=0 api=2\ncache hits=2 api=1\nopenai/text-embedding-3-small@1536',
    },
    {
      title: 'Proof that vector spaces cannot be mixed',
      language: 'python',
      code: `import numpy as np
from sentence_transformers import SentenceTransformer

a = SentenceTransformer("sentence-transformers/all-MiniLM-L6-v2")   # 384 dims
b = SentenceTransformer("BAAI/bge-small-en-v1.5")                    # also 384 dims!

docs = ["Primary caregivers receive 16 weeks of paid parental leave.",
        "Expense reports must be submitted within 30 days."]
query = "how much leave do new parents get?"

docs_a = a.encode(docs, normalize_embeddings=True)
print("same model  :", np.round(docs_a @ a.encode(query, normalize_embeddings=True), 3))
print("mixed models:", np.round(docs_a @ b.encode(query, normalize_embeddings=True), 3))`,
      explanation:
        'Both models output 384 numbers, so nothing crashes, which is exactly why this bug is dangerous. With the same model the leave policy clearly wins; with mixed models the scores are arbitrary (exact values vary) and the ranking is noise. Dimension equality does **not** mean compatibility.',
      output: 'same model  : [0.652 0.071]\nmixed models: [0.034 -0.052]',
    },
  ],
  gotchas: [
    { title: 'Silent truncation', body: 'Inputs longer than the model\'s max length (512 tokens for many open models) are cut off without an error. Check `max_seq_length` and chunk accordingly.' },
    { title: 'Missing query/passage prefixes', body: 'E5, BGE, Nomic, Gemini (task_type) and Cohere (input_type) expect different handling for queries and documents. Skipping it quietly lowers recall.' },
    { title: 'Mixing models or versions', body: 'Re-embedding only new documents with an upgraded model breaks search for everything else. A model change is a full re-index into a new collection.' },
    { title: 'Trusting the leaderboard', body: 'MTEB averages many tasks and languages; the top model may not be best on your domain, and some leaderboard models are huge. Shortlist from MTEB retrieval scores, then evaluate on your own queries.' },
    { title: 'Forgetting normalisation', body: 'If vectors are not unit-length and you use dot product, long documents with large norms can dominate. Normalise, or use cosine distance in the DB.' },
  ],
  productionReality:
    '**Typical failures:** recall drops after a "harmless" model upgrade (mixed spaces), embedding API rate limits during bulk re-indexing (429s), latency spikes because each query makes a remote embedding call, storage costs exploding with 3072-dim float32 vectors, and poor results on non-English or domain jargon.\n\n**How to diagnose:** log the embedding model/version on every write and query, keep a fixed labelled eval set and re-run hit rate@k before any model change, monitor embedding latency and 429 rates separately from LLM calls, and estimate storage as `chunks × dims × 4 bytes` (10M × 1536 × 4 ≈ 61 GB before index overhead).',
  tradeoffs: [
    { option: 'Hosted API (OpenAI, Gemini, Cohere, Voyage)', pros: 'No infra, strong quality, long inputs', cons: 'Per-token cost, network latency, data leaves your boundary, vendor lock-in for the index', useWhen: 'Most teams, especially early on' },
    { option: 'Open model on your own GPU/CPU (BGE, E5, Qwen3-Embedding)', pros: 'Data stays local, no per-call cost, low latency', cons: 'You run and scale the inference service', useWhen: 'Privacy constraints, very high volume, or offline needs' },
    { option: 'Fine-tuned domain model', pros: 'Best recall on specialised vocabulary', cons: 'Needs training pairs, evaluation and re-indexing', useWhen: 'Legal, medical, code or internal jargon where general models underperform' },
  ],
  interview: [
    { level: 'basic', q: 'What is an embedding, in plain words?', a: 'It is a list of numbers that represents the meaning of a piece of text as a point in space. A model learns to put texts with similar meaning close together, so "reset my password" and "forgot login credentials" land near each other even with no shared words. We compare them with cosine similarity or dot product.' },
    { level: 'basic', q: 'Can you compare an embedding from model A with one from model B?', a: 'No. Each model learns its own coordinate system; dimension i means different things in each. Even with identical dimensionality, scores are meaningless. Switching models requires re-embedding the whole corpus.' },
    { level: 'basic', q: 'What does the dimension of an embedding affect?', a: 'Capacity and cost. More dimensions can encode more nuance, but storage and similarity computation scale linearly with d. Many modern models support Matryoshka truncation, so you can store 512 or 1024 dims and keep most of the quality.' },
    { level: 'intermediate', q: 'How would you choose an embedding model for a new RAG project?', a: 'Shortlist 3–4 candidates from MTEB retrieval scores that fit constraints: language coverage, max input length, hosted vs self-hosted, price and latency. Then build a labelled set of 50–200 real queries with relevant chunks and measure recall@k and MRR for each candidate on my corpus. Choose the cheapest model within a small margin of the best, and record its name, version and dims with the index.' },
    { level: 'intermediate', q: 'Why do some models need different prefixes for queries and documents?', a: 'Retrieval is asymmetric: a short question and a long answer passage look different. Models like E5 were trained with "query:" and "passage:" prefixes (BGE with a query instruction; Gemini and Cohere with a task/input type) so the model knows which role the text plays. Using the wrong or no prefix shifts vectors and lowers recall.' },
    { level: 'intermediate', q: 'How are embedding models trained for retrieval?', a: 'With contrastive learning on (query, positive passage) pairs plus negatives, often in-batch negatives and mined hard negatives. The InfoNCE loss pushes the query vector closer to its positive than to all negatives. Many are first pre-trained on large weakly-supervised pairs (title-body, question-answer) and then fine-tuned on curated retrieval data.' },
    { level: 'intermediate', q: 'Your corpus is 60% Hindi and 40% English. What changes?', a: 'I need a multilingual model trained for cross-lingual retrieval (bge-m3, multilingual-e5, Gemini embedding, Cohere multilingual, Qwen3-Embedding) and an eval set with Hindi, English and mixed/transliterated queries. I would also check tokenisation lengths, since Hindi uses more tokens per sentence, and consider adding BM25 for exact terms.' },
    { level: 'advanced', q: 'You must upgrade the embedding model on a live 20M-chunk index. Plan it.', a: 'Create a new collection tagged with the new model, backfill embeddings in rate-limited batches (cached by content hash), and dual-write new or updated documents to both collections during the backfill. Evaluate the new index offline on the labelled set, then shadow-query or A/B a slice of traffic. Switch via a collection alias, keep the old one for rollback, then delete it. Never query the new model against the old vectors.' },
    { level: 'advanced', q: 'Search quality is poor on internal product codes and jargon. Is the embedding model the problem?', a: 'Possibly, since general models have never seen those terms and tokenise them into meaningless pieces. First check that chunks and ingestion are correct. Then add hybrid retrieval (BM25 handles exact codes), add a reranker, and if the domain gap remains, fine-tune an open embedding model on in-domain query-passage pairs (synthetic pairs generated by an LLM work well) and measure recall before and after.' },
    { level: 'advanced', q: 'Estimate storage for 10M chunks with text-embedding-3-large and suggest how to reduce it.', a: '10M × 3072 × 4 bytes ≈ 123 GB of raw float32 vectors, plus HNSW graph overhead. Options: truncate dimensions to 1024 or 512 (Matryoshka), use scalar int8 quantisation (4x smaller) or binary quantisation (32x) with rescoring, or switch to a smaller model. Each step should be validated against the recall eval.' },
  ],
  quiz: [
    { q: 'Two different models both produce 768-dim vectors. Can you search model-A documents with model-B queries?', options: ['Yes, the dimensions match', 'Yes, if you normalise both', 'No, the vector spaces are not aligned', 'Only with Euclidean distance'], answer: 2, explain: 'Same length does not mean the same coordinate system.' },
    { q: 'What usually happens to text longer than an embedding model\'s max sequence length?', options: ['It is silently truncated', 'An error is raised', 'It is split automatically into several vectors', 'The vector gets more dimensions'], answer: 0, explain: 'Most models truncate quietly, so chunk to fit.' },
    { q: 'Why do E5-style models use "query:" and "passage:" prefixes?', options: ['To enable caching', 'Because retrieval is asymmetric and the model was trained with role prefixes', 'To reduce token usage', 'To support Euclidean distance'], answer: 1, explain: 'The prefix tells the model the role of the text, matching how it was trained.' },
    { q: 'Roughly how much raw storage do 1M vectors of 1536 float32 dims need?', options: ['~6 MB', '~60 GB', '~600 MB', '~6 GB'], answer: 3, explain: '1,000,000 × 1536 × 4 bytes ≈ 6.1 GB.' },
    { q: 'What is the best way to pick between three embedding models for your corpus?', options: ['Choose the top of MTEB', 'Choose the largest dimension', 'Measure recall@k on a labelled set of your own queries', 'Choose the cheapest'], answer: 2, explain: 'Public leaderboards shortlist; your own eval decides.' },
    { q: 'What does Matryoshka (MRL) training enable?', options: ['Mixing vector spaces', 'Truncating vectors to fewer dimensions with little quality loss', 'Longer input length', 'Sparse vectors'], answer: 1, explain: 'MRL front-loads information so prefixes of the vector remain useful embeddings.' },
  ],
  cheatsheet: [
    { k: 'Embedding', v: 'text → fixed-length vector; close = similar meaning (per training data)' },
    { k: 'Pipeline', v: 'tokenise → transformer → pool (mean/CLS/last) → L2-normalise' },
    { k: 'Rule #1', v: 'same model + version + prefix + dims for documents and queries' },
    { k: 'OpenAI', v: 'client.embeddings.create(model="text-embedding-3-small", input=[...], dimensions=512)' },
    { k: 'Local', v: 'SentenceTransformer(name).encode(texts, normalize_embeddings=True, batch_size=64)' },
    { k: 'Prefixes', v: 'E5 "query: "/"passage: " · BGE query instruction · Gemini task_type · Cohere input_type' },
    { k: 'Storage', v: 'N × d × 4 bytes (float32); int8 = ÷4; binary = ÷32' },
    { k: 'Choosing', v: 'MTEB shortlist → own eval (recall@k, MRR) → cost/latency/privacy' },
    { k: 'Model upgrade', v: 'new collection → backfill → eval → alias switch → keep old for rollback' },
    { k: 'Small defaults', v: 'bge-small-en-v1.5 / all-MiniLM-L6-v2 (384d); multilingual: bge-m3, multilingual-e5' },
  ],
  commonWrongAnswers: [
    { wrong: '"Higher-dimensional embeddings are always better."', right: 'Quality depends on training; a good 768-dim model can beat a 3072-dim one on your domain, and costs far less to store.' },
    { wrong: '"If dimensions match, models are interchangeable."', right: 'Each model has its own unaligned space; you must re-embed everything to switch.' },
    { wrong: '"Embeddings understand exact IDs and numbers."', right: 'They capture approximate meaning and often blur exact tokens; use keyword/BM25 search for IDs and codes.' },
  ],
  topicNotes: {
    'What an embedding represents':
      'An embedding is a vector, a point in a learned space, where distance reflects semantic similarity as defined by the model\'s training data. A contrastively trained model places a question near passages that answer it, even with no shared words. It captures overall meaning, not exact strings, so it is weaker on IDs and numbers. Different models learn different spaces.',
    'Generating embeddings':
      'Call a hosted API or run an open model locally, in batches, and normalise the vectors. Documents are embedded once at ingestion; queries are embedded at request time with the same model and the right query prefix or task type.\n\n```python\nfrom openai import OpenAI\nvecs = [d.embedding for d in OpenAI().embeddings.create(\n    model="text-embedding-3-small", input=["chunk one", "chunk two"]).data]\n```',
    'Choosing an embedding model':
      'Shortlist from MTEB retrieval scores, then evaluate on your own labelled queries. Weigh dimensions (storage = N × d × 4 bytes), max input length, multilingual and domain performance, price per million tokens, latency (remote API vs local), and privacy. Matryoshka-capable models let you trade dimensions for storage with small quality loss.',
    'Vector spaces cannot be mixed':
      'Vectors from different models, versions or even different prefix/dimension settings live in unaligned spaces, so comparing them gives meaningless scores without any error. Tag every collection with its embedding model, version and dims, and treat a model change as a full re-index into a new collection followed by an alias switch.',
  },
  videos: [
    { id: 'HdcLE8JuMrA', topic: 'Generating embeddings', note: 'LangChain models video including OpenAI and Hugging Face embedding models with code.' },
    { id: 'ghCSGRgVB_o', topic: 'What an embedding represents', note: 'Builds intuition for embeddings as learned vectors where similar meanings sit close together.' },
    { id: 'fNk_zzaMoSs', topic: 'What an embedding represents', note: 'Visual refresher on what a vector is; the geometry behind embeddings.' },
  ],
  practice: {
    title: 'Embedding model bake-off',
    steps: [
      'Use the chunks from M4.2 and your 20 labelled questions.',
      'Embed with three models: all-MiniLM-L6-v2, bge-small-en-v1.5 (with query instruction) and text-embedding-3-small.',
      'For each, compute recall@5 and MRR with brute-force cosine similarity in NumPy.',
      'Record dims, embedding time for the corpus, and estimated cost.',
      'Deliberately mix spaces (docs from one model, queries from another) and observe recall collapse.',
    ],
    stretch: ['Truncate text-embedding-3-small to 256 and 512 dims and plot recall vs storage.'],
  },
};
