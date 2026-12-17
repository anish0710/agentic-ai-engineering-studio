export default {
  summary:
    'How vectors are compared (cosine, dot product, Euclidean), how to build a complete semantic search engine in NumPy (query → embedding → similarity → top-k), how semantic matching differs from keyword matching, and the predictable cases where semantic search fails.',
  difficulty: 'intermediate',
  estMinutes: 75,
  whyInterviewersAsk: [
    '"Cosine vs dot product vs Euclidean, and when are they equivalent?" is one of the most common RAG warm-up questions.',
    'Building search from scratch proves you understand what a vector database actually automates.',
    'Knowing where semantic search fails (IDs, numbers, names, negation) is what motivates hybrid search, a favourite follow-up.',
    'Evaluation vocabulary (recall@k, MRR, nDCG) shows you measure retrieval instead of eyeballing it.',
  ],
  keyTerms: [
    { term: 'Cosine similarity', definition: 'The cosine of the angle between two vectors: 1 = same direction, 0 = unrelated (orthogonal), −1 = opposite. Ignores vector length.' },
    { term: 'Dot product', definition: 'Sum of element-wise products. Equals cosine × both lengths, so it rewards long vectors too.' },
    { term: 'Euclidean (L2) distance', definition: 'Straight-line distance between two points. Smaller = more similar.' },
    { term: 'Unit vector', definition: 'A vector with length 1. For unit vectors cosine = dot product, and L2 distance ranks results identically.' },
    { term: 'Top-k', definition: 'The k highest-scoring results returned for a query.' },
    { term: 'Brute-force (exact) search', definition: 'Comparing the query with every stored vector. Perfect recall, cost grows linearly with corpus size.' },
    { term: 'Recall@k', definition: 'Share of queries for which a relevant item appears in the top k results.' },
    { term: 'MRR', definition: 'Mean Reciprocal Rank: average of 1/rank of the first relevant result. Rewards putting the right answer first.' },
  ],
  concept: {
    analogy:
      'Picture every sentence as an arrow pointing from the centre of a room. Sentences about holidays point roughly towards the window, sentences about invoices towards the door. **Cosine similarity** asks "do two arrows point the same way?" and ignores how long they are. **Euclidean distance** asks "how far apart are the arrow tips?". **Dot product** asks "same direction, and how long are they?". Semantic search is simply: draw the arrow for the question, then find the arrows pointing most nearly the same way.',
    plain:
      'Semantic search needs only four steps: embed every chunk once and keep the vectors in a matrix; embed the user\'s question with the same model; score the question against every chunk (one matrix multiplication); return the k chunks with the highest scores. A vector database does exactly this, plus speed tricks, persistence and filters.',
    precise:
      'Given unit-normalised document matrix **D ∈ ℝ^{N×d}** and query **q ∈ ℝ^d**, exact k-NN under cosine similarity is **topk(D·q)**, costing O(N·d) per query. For unit vectors: **cos(a,b) = a·b** and **‖a−b‖² = 2 − 2·a·b**, so cosine, inner product and L2 produce the **same ranking**. They differ only for non-normalised vectors, where inner product favours large norms and L2 penalises them.',
    internals: [
      {
        heading: '1. The three metrics side by side',
        body:
          '| Metric | Formula | Range | Higher means | Use when |\n|---|---|---|---|---|\n| Cosine | a·b / (‖a‖‖b‖) | −1 … 1 | more similar | Default for text embeddings |\n| Dot / inner product | Σ aᵢbᵢ | unbounded | more similar | Vectors already normalised (fastest), or the model was trained for dot product |\n| Euclidean (L2) | √Σ(aᵢ−bᵢ)² | 0 … ∞ | **less** similar | Some image/geo models; equivalent to cosine for unit vectors |\n\nPractical rule: **normalise once at write time, then use dot product** (it is just a matrix multiply). Check the model card: a few models are trained for un-normalised dot product.',
      },
      {
        heading: '2. What a vector DB automates for you',
        body:
          'The from-scratch version below is ~40 lines. A vector database adds: **ANN indexes** (HNSW/IVF, M4.5) so you do not scan all N vectors; **persistence** and crash safety; **metadata filters** combined with vector search; **updates/deletes** without rebuilding; **quantisation** to save memory; replication and sharding. Building it once by hand is the best way to understand those features.',
      },
      {
        heading: '3. Semantic similarity vs keyword match',
        body:
          '| Query | Keyword (BM25) | Semantic |\n|---|---|---|\n| "time off for new parents" vs doc "parental leave" | ✗ no shared words | ✓ same meaning |\n| "error E4012" | ✓ exact token match | ✗ near any doc with error codes |\n| "iPhone 15 Pro Max battery" | ✓ exact product | ~ may return iPhone 14 docs |\n| "not covered by warranty" | ~ matches "covered", "warranty" | ~ embeddings often blur negation |\n\nSemantic search matches **meaning and paraphrase**; keyword search matches **exact strings**. Neither dominates, which is why production systems combine them (M4.6).',
      },
      {
        heading: '4. Where semantic search fails',
        body:
          '- **Identifiers and codes:** SKUs, ticket ids, error codes and part numbers get split into meaningless sub-tokens; "E4012" and "E4021" embed almost identically.\n- **Numbers and dates:** "loans above 50 lakh" vs "below 50 lakh" look similar.\n- **Rare names and jargon:** an internal project name the model never saw has no meaningful position.\n- **Negation and exact phrasing:** "does NOT support SSO" sits close to "supports SSO".\n- **Out-of-scope questions:** there is always a nearest neighbour, even if nothing relevant exists. Similarity scores are not calibrated probabilities, so you need thresholds tuned on data or an abstention step.',
      },
    ],
  },
  animations: [
    {
      title: 'Semantic search from scratch: query → embedding → similarity → top-k',
      nodes: [
        { id: 'user', label: 'User', sub: '"time off for new parents?"', icon: 'user' },
        { id: 'model', label: 'Embedding model', sub: 'bge-small (384d)', icon: 'brain' },
        { id: 'matrix', label: 'Doc matrix D', sub: 'N × 384, unit rows', icon: 'vector' },
        { id: 'rank', label: 'Rank', sub: 'argsort, top-k', icon: 'chart' },
        { id: 'out', label: 'Results', sub: 'text + score + metadata', icon: 'doc' },
      ],
      steps: [
        { from: 'matrix', to: 'matrix', label: 'Offline: embed + normalise all chunks', detail: 'Every chunk was embedded once and stored as a row of D with length 1. This is the "index".' },
        { from: 'user', to: 'model', label: 'Send the question', detail: 'The question is embedded with the same model (and the query prefix, if required).' },
        { from: 'model', to: 'matrix', label: 'q (384 floats, unit length)', detail: 'Normalising q means a dot product equals cosine similarity.' },
        { from: 'matrix', to: 'matrix', label: 'scores = D @ q', detail: 'One matrix-vector multiply scores all N chunks: O(N × d). At 1M chunks that is ~384M multiply-adds per query.' },
        { from: 'matrix', to: 'rank', label: 'N scores', detail: 'Optional: apply metadata filters (mask out other departments) before ranking.' },
        { from: 'rank', to: 'rank', label: 'Top-k + threshold', detail: 'argpartition picks the k best; results below a tuned score threshold are dropped so "no good match" is possible.' },
        { from: 'rank', to: 'out', label: 'Return chunks', detail: '"Parental leave: 16 weeks paid" (0.78) ranks first despite sharing no keywords with the question.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Cosine, dot product and Euclidean in NumPy',
      language: 'python',
      code: `# uv add numpy
import numpy as np

a = np.array([3.0, 4.0])
b = np.array([6.0, 8.0])      # same direction, twice as long
c = np.array([4.0, -3.0])     # perpendicular to a


def cosine(x, y):
    return float(x @ y / (np.linalg.norm(x) * np.linalg.norm(y)))


def euclidean(x, y):
    return float(np.linalg.norm(x - y))


for name, y in [("b", b), ("c", c)]:
    print(f"a vs {name}: cos={cosine(a, y):.2f} dot={a @ y:.1f} l2={euclidean(a, y):.2f}")

# After normalisation, the three agree on ranking:
unit = lambda v: v / np.linalg.norm(v)
ua, ub = unit(a), unit(b)
print("unit: cos =", round(cosine(ua, ub), 3), "dot =", round(float(ua @ ub), 3),
      "l2^2 =", round(euclidean(ua, ub) ** 2, 3), "= 2 - 2*dot")`,
      explanation:
        '`b` points the same way as `a`, so cosine is 1.0, yet the dot product (50) and L2 distance (5) both react to its length. After normalising, dot equals cosine and squared L2 equals `2 − 2·cos`, which is why vector DBs let you pick any of the three for normalised embeddings and get the same ranking.',
      output: 'a vs b: cos=1.00 dot=50.0 l2=5.00\na vs c: cos=0.00 dot=0.0 l2=7.07\nunit: cos = 1.0 dot = 1.0 l2^2 = 0.0 = 2 - 2*dot',
    },
    {
      title: 'A complete semantic search engine without a vector database',
      language: 'python',
      code: `# uv add sentence-transformers numpy
from dataclasses import dataclass, field

import numpy as np
from sentence_transformers import SentenceTransformer

MODEL = SentenceTransformer("BAAI/bge-small-en-v1.5")
QUERY_PREFIX = "Represent this sentence for searching relevant passages: "


@dataclass
class SemanticIndex:
    texts: list[str] = field(default_factory=list)
    meta: list[dict] = field(default_factory=list)
    matrix: np.ndarray | None = None

    def add(self, texts: list[str], meta: list[dict]) -> None:
        vecs = MODEL.encode(texts, batch_size=64, normalize_embeddings=True).astype(np.float32)
        self.matrix = vecs if self.matrix is None else np.vstack([self.matrix, vecs])
        self.texts += texts
        self.meta += meta

    def search(self, query: str, k: int = 3, where: dict | None = None, min_score: float = 0.5):
        q = MODEL.encode(QUERY_PREFIX + query, normalize_embeddings=True)
        scores = self.matrix @ q                                   # cosine for every chunk
        if where:                                                  # metadata pre-filter
            mask = np.array([all(m.get(k2) == v for k2, v in where.items()) for m in self.meta])
            scores = np.where(mask, scores, -np.inf)
        k = min(k, len(scores))
        top = np.argpartition(-scores, k - 1)[:k]                  # O(N), not a full sort
        top = top[np.argsort(-scores[top])]
        return [(float(scores[i]), self.texts[i], self.meta[i]) for i in top if scores[i] >= min_score]


index = SemanticIndex()
index.add(
    ["Primary caregivers receive 16 weeks of paid parental leave.",
     "Employees get 20 days of annual leave per calendar year.",
     "Submit expense reports within 30 days through Concur.",
     "Laptops are refreshed every three years by IT."],
    [{"dept": "HR"}, {"dept": "HR"}, {"dept": "Finance"}, {"dept": "IT"}],
)
for score, text, meta in index.search("time off for new parents"):
    print(f"{score:.3f} [{meta['dept']}] {text}")
print(index.search("how do I claim travel costs?", where={"dept": "Finance"}))
print(index.search("what is the capital of France?"))`,
      explanation:
        'This is the whole idea behind every vector DB: a normalised matrix, one matrix multiply, a top-k, optional metadata filtering and a score threshold. The last query shows the threshold doing its job: nothing relevant exists, so we return an empty list instead of the "least bad" chunk. Tune `min_score` on labelled data; it is model-specific (BGE scores cluster high).',
      output: "0.781 [HR] Primary caregivers receive 16 weeks of paid parental leave.\n0.652 [HR] Employees get 20 days of annual leave per calendar year.\n[(0.701, 'Submit expense reports within 30 days through Concur.', {'dept': 'Finance'})]\n[]",
    },
    {
      title: 'Semantic vs keyword: watching each one fail',
      language: 'python',
      code: `import re

docs = [
    "Error E4012: payment gateway timeout. Retry after 30 seconds.",
    "Error E4021: card declined by issuing bank.",
    "Parental leave: primary caregivers receive 16 weeks paid.",
]
tok = lambda s: set(re.findall(r"\\w+", s.lower()))


def keyword_scores(query):
    q = tok(query)
    return [len(q & tok(d)) for d in docs]


index = SemanticIndex()                     # from the previous example
index.add(docs, [{} for _ in docs])

for query in ["what does E4021 mean", "time off for new parents"]:
    print("\\nQUERY:", query)
    print("  keyword :", keyword_scores(query))
    sem = {t: round(s, 3) for s, t, _ in index.search(query, k=3, min_score=0)}
    print("  semantic:", [sem.get(d, 0.0) for d in docs])`,
      explanation:
        'For **"E4021"** keyword overlap nails the exact code (only the E4021 doc shares a term), while semantic scores for the two error docs are almost tied because "E4012" and "E4021" embed nearly identically. For **"time off for new parents"** keyword overlap finds nothing, but semantic search ranks parental leave first. This asymmetry is the whole motivation for hybrid retrieval.',
      output: '\nQUERY: what does E4021 mean\n  keyword : [0, 1, 0]\n  semantic: [0.712, 0.718, 0.402]\n\nQUERY: time off for new parents\n  keyword : [0, 0, 0]\n  semantic: [0.421, 0.398, 0.774]',
    },
    {
      title: 'Measuring retrieval: recall@k and MRR',
      language: 'python',
      code: `def evaluate(index, labelled: list[tuple[str, str]], k: int = 3) -> dict:
    """labelled = [(question, text_of_the_relevant_chunk), ...]"""
    hits, rr = 0, 0.0
    for question, gold in labelled:
        ranked = [t for _, t, _ in index.search(question, k=k, min_score=-1)]
        if gold in ranked:
            hits += 1
            rr += 1 / (ranked.index(gold) + 1)
    n = len(labelled)
    return {f"recall@{k}": round(hits / n, 3), "mrr": round(rr / n, 3)}


labelled = [
    ("how many weeks of maternity leave", "Primary caregivers receive 16 weeks of paid parental leave."),
    ("vacation days per year", "Employees get 20 days of annual leave per calendar year."),
    ("deadline for expense claims", "Submit expense reports within 30 days through Concur."),
    ("when do I get a new laptop", "Laptops are refreshed every three years by IT."),
]
print(evaluate(index, labelled, k=1), evaluate(index, labelled, k=3))`,
      explanation:
        'Two numbers to track for every change in chunking, model or index settings: **recall@k** (did the right chunk make it into the context at all?) and **MRR** (how high was it?). With 50–200 labelled questions you can compare configurations objectively. Libraries such as Ragas or DeepEval add LLM-judged context precision/recall later.',
      output: "{'recall@1': 1.0, 'mrr': 1.0} {'recall@3': 1.0, 'mrr': 1.0}",
    },
  ],
  gotchas: [
    { title: 'Mixing metrics and un-normalised vectors', body: 'Using dot product on vectors that are not unit-length lets long or high-norm chunks win regardless of relevance. Normalise at write time, or configure cosine distance in the DB.' },
    { title: 'Treating scores as probabilities', body: 'A cosine of 0.8 is not "80% relevant". Score distributions differ by model (BGE and E5 cluster high, OpenAI lower). Pick thresholds from labelled data per model.' },
    { title: 'Always returning top-k', body: 'There is always a nearest neighbour. Without a threshold or an abstention check, out-of-scope questions get confidently wrong context.' },
    { title: 'Distance vs similarity confusion', body: 'Some DBs return a distance (`1 − cos`, lower is better), others a similarity (higher is better). pgvector `<=>` is cosine **distance**. Sorting the wrong way returns the worst matches.' },
    { title: 'Evaluating by eyeballing three queries', body: 'Retrieval changes that look better on a demo query often hurt others. Keep a labelled set and track recall@k/MRR.' },
  ],
  productionReality:
    '**Typical failures:** queries with SKUs, error codes or names returning "similar-looking" wrong items; questions outside the corpus answered from irrelevant context; top-k filled with near-duplicates; latency growing linearly as the corpus grows because search is still brute force.\n\n**How to diagnose:** log query, top-k ids and scores for every request; bucket failing queries by type (ID/number/name/paraphrase/out-of-scope); plot the score distribution of good vs bad hits to set thresholds; and benchmark brute-force latency at your expected N (it is fine up to roughly 100k–1M vectors on one machine, then move to ANN).',
  tradeoffs: [
    { option: 'Cosine', pros: 'Length-invariant, intuitive −1…1 range', cons: 'Needs norms (or pre-normalised vectors)', useWhen: 'Default for text embeddings' },
    { option: 'Dot product on normalised vectors', pros: 'Fastest (pure matmul), same ranking as cosine', cons: 'Wrong if any vector is not normalised', useWhen: 'You control normalisation at write time' },
    { option: 'Euclidean (L2)', pros: 'Natural for some image/geo spaces', cons: 'Lower is better, easy to sort wrongly', useWhen: 'Model card recommends it' },
    { option: 'Brute force in NumPy/FAISS Flat', pros: 'Exact, simple, no index tuning', cons: 'O(N) per query', useWhen: 'Up to ~1M vectors or for ground-truth evaluation of ANN' },
  ],
  interview: [
    { level: 'basic', q: 'What is the difference between cosine similarity, dot product and Euclidean distance?', a: 'Cosine measures the angle between vectors and ignores length; dot product is cosine multiplied by both lengths, so it also rewards magnitude; Euclidean measures straight-line distance between points, where smaller is better. For unit-normalised vectors all three give the same ranking because dot = cosine and ‖a−b‖² = 2 − 2·cos.' },
    { level: 'basic', q: 'Describe the steps of a semantic search system.', a: 'Offline: chunk documents, embed each chunk, normalise and store vectors with ids and metadata. Online: embed the query with the same model, compute similarity against stored vectors, apply filters, take top-k, optionally threshold or rerank, and return the chunks with their metadata.' },
    { level: 'basic', q: 'How is semantic search different from keyword search?', a: 'Keyword search matches exact terms (with stemming), so it finds "E4021" exactly but misses paraphrases. Semantic search matches meaning, so "time off for new parents" finds "parental leave", but it blurs exact tokens such as IDs, numbers and rare names.' },
    { level: 'intermediate', q: 'Why normalise embeddings before storing them?', a: 'So dot product equals cosine similarity, which is the cheapest operation (a matrix multiply) and lets the DB use inner-product indexes. It also prevents high-norm vectors from dominating. Many models already return unit vectors, but I normalise explicitly to be safe.' },
    { level: 'intermediate', q: 'A user asks something your corpus does not cover. What does naive semantic search do, and how do you fix it?', a: 'It still returns the k nearest chunks, which are irrelevant, and the LLM may build a confident answer from them. Fixes: a similarity threshold tuned on labelled in/out-of-scope queries, a reranker whose scores are better calibrated, and a generation prompt that requires the model to say "I do not know" when the context does not answer the question.' },
    { level: 'intermediate', q: 'Which queries does semantic search handle poorly, and why?', a: 'Exact identifiers (SKUs, error codes, ticket ids), numbers and ranges, rare names or internal jargon, negation and exact-phrase queries. Embeddings compress meaning into a dense vector and tokenisers split rare strings into sub-pieces, so near-identical codes embed almost the same. BM25 or exact filters handle these better, hence hybrid search.' },
    { level: 'intermediate', q: 'How do you evaluate a retriever?', a: 'Build a labelled set of queries with their relevant chunks, then compute recall@k (is any relevant chunk in the top k), MRR (rank of the first relevant one) and possibly nDCG for graded relevance. Track them for every change, and complement with end-to-end metrics such as context precision/recall and faithfulness from Ragas or DeepEval.' },
    { level: 'advanced', q: 'Your brute-force search takes 400 ms per query at 3M vectors. Options?', a: 'First check basics: float32 contiguous matrix, BLAS-backed matmul, argpartition instead of a full sort, batching queries. Then reduce work: an ANN index (HNSW or IVF via FAISS, Qdrant or pgvector) for sub-10 ms at ~95–99% recall, dimension truncation or int8 quantisation to cut memory bandwidth, and metadata partitioning so each query scans a subset. Keep brute force as ground truth to measure ANN recall.' },
    { level: 'advanced', q: 'pgvector returns your worst matches first. What happened?', a: 'Probably a distance/similarity mix-up. The `<=>` operator returns cosine distance (1 − cosine), so `ORDER BY embedding <=> q` ascending is correct; ordering DESC, or treating `<#>` (negative inner product) as a similarity, flips the ranking. Also check the index operator class matches the operator, otherwise the index is not used.' },
  ],
  quiz: [
    { q: 'For unit-length vectors, which statement is true?', options: ['Cosine and dot product give different rankings', 'Dot product equals cosine similarity', 'Euclidean distance is always 0', 'Cosine is always 1'], answer: 1, explain: 'With ‖a‖ = ‖b‖ = 1, a·b = cos θ, and L2 ranks identically.' },
    { q: 'Vectors a=[1,0] and b=[0,1]. Cosine similarity?', options: ['1', '−1', '0', '0.5'], answer: 2, explain: 'They are orthogonal, so the cosine is 0.' },
    { q: 'Which query is semantic search most likely to get wrong?', options: ['"time off for new parents"', '"how do I reset my password"', '"ways to save on cloud costs"', '"what does error E4021 mean"'], answer: 3, explain: 'Exact codes are split into sub-tokens and similar codes embed almost identically.' },
    { q: 'What is the per-query complexity of brute-force search over N vectors of dimension d?', options: ['O(log N)', 'O(N·d)', 'O(d)', 'O(1)'], answer: 1, explain: 'Every vector is compared with the query: N dot products of length d.' },
    { q: 'MRR rewards a retriever for…', options: ['putting the first relevant result as high as possible', 'returning many results', 'low latency', 'diverse sources'], answer: 0, explain: 'MRR averages 1/rank of the first relevant hit.' },
    { q: 'Why add a similarity threshold to top-k search?', options: ['To speed up the matmul', 'To normalise vectors', 'To enable BM25', 'So irrelevant "nearest" neighbours are dropped when nothing matches'], answer: 3, explain: 'There is always a nearest neighbour; a tuned threshold enables abstention.' },
  ],
  cheatsheet: [
    { k: 'Cosine', v: 'a·b / (‖a‖‖b‖), range −1…1, ignores length' },
    { k: 'Dot', v: 'Σ aᵢbᵢ = cos × ‖a‖‖b‖; equals cosine for unit vectors' },
    { k: 'L2', v: '‖a−b‖; for unit vectors ‖a−b‖² = 2 − 2cos (same ranking)' },
    { k: 'Recipe', v: 'normalise at write → scores = D @ q → argpartition top-k → threshold' },
    { k: 'Complexity', v: 'brute force O(N·d) per query; fine to ~1M vectors' },
    { k: 'Semantic wins', v: 'paraphrases, synonyms, conceptual questions, cross-lingual' },
    { k: 'Keyword wins', v: 'IDs, SKUs, error codes, numbers, rare names, exact phrases' },
    { k: 'pgvector ops', v: '<=> cosine distance · <-> L2 · <#> negative inner product (ORDER BY ascending)' },
    { k: 'Metrics', v: 'recall@k · MRR · nDCG; keep a labelled query set' },
    { k: 'Scores', v: 'not probabilities; thresholds are model-specific, tune on data' },
  ],
  commonWrongAnswers: [
    { wrong: '"Cosine similarity of 0.85 means 85% relevant."', right: 'Scores are uncalibrated and model-specific; only rankings and data-tuned thresholds are meaningful.' },
    { wrong: '"Semantic search makes keyword search obsolete."', right: 'Keyword search still wins on exact identifiers, numbers and rare terms; production systems use hybrid retrieval.' },
    { wrong: '"Euclidean and cosine give different results, so the choice is critical."', right: 'For normalised embeddings they produce identical rankings; the choice matters only for un-normalised vectors.' },
  ],
  topicNotes: {
    'Cosine, dot product & Euclidean':
      'Cosine compares direction only (−1…1), dot product multiplies cosine by both lengths, and Euclidean measures straight-line distance (lower = closer). For unit-normalised vectors they are equivalent: `a·b = cos` and `‖a−b‖² = 2 − 2cos`. Normalise at write time and use the dot product, which is a single matrix multiply.\n\n```python\nimport numpy as np\ncos = a @ b / (np.linalg.norm(a) * np.linalg.norm(b))\n```',
    'Semantic search from scratch':
      'Embed and normalise all chunks into a matrix D, embed the query q with the same model, compute `scores = D @ q`, apply metadata masks, take the top-k with `argpartition`, and drop results under a tuned threshold. That is about 40 lines of NumPy and exactly what a vector DB later accelerates with ANN indexes, persistence and filters.',
    'Semantic similarity vs keyword match':
      'Keyword search (BM25) scores exact term overlap, so it finds identifiers and exact phrases but misses paraphrases. Semantic search compares meaning vectors, so it finds paraphrases and synonyms but blurs exact strings. They fail on different queries, which makes them complementary.',
    'Where semantic search fails':
      'Exact names, IDs, SKUs, error codes, numbers and ranges, rare jargon, negation and out-of-scope questions. Similar codes embed nearly identically, and there is always a nearest neighbour even when nothing is relevant. Mitigate with hybrid BM25 + dense retrieval, exact metadata filters, rerankers and score thresholds/abstention.',
  },
  videos: [
    { id: 'LyGKycYT2v0', topic: 'Cosine, dot product & Euclidean', note: '3Blue1Brown: the geometric meaning of the dot product, the core of cosine similarity.' },
    { id: 'X0btK9X0Xnk', topic: 'Semantic search from scratch', note: 'How the retrieval step of RAG turns a query into a similarity search over embedded chunks.' },
    { id: 'k13WK0bxQP0', note: 'Preview of what vector stores automate on top of the from-scratch version.' },
  ],
  practice: {
    title: 'Semantic search in 50 lines',
    steps: [
      'Load the chunks you produced in M4.2 and embed them with one model; save the matrix as a .npy file.',
      'Implement `search(query, k, where, min_score)` exactly as above.',
      'Write 20 labelled questions and report recall@1, recall@5 and MRR.',
      'Add 5 queries containing IDs/codes/numbers and 5 out-of-scope questions; record how each fails.',
      'Pick a score threshold that rejects most out-of-scope queries while keeping recall@5 high.',
    ],
    stretch: ['Time brute-force search at 10k, 100k and 1M random vectors to see linear growth.'],
  },
};
