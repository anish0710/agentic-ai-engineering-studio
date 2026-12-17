// Theme pack: sparse & hybrid retrieval and RAG frameworks (M4.6, M4.14).
export const TP_RETRIEVAL = {
  retrieval: {
    label: 'Hybrid retrieval & RAG frameworks',
    facts: [
      { term: 'BM25', def: 'A lexical ranking function scoring documents by query-term frequency, inverse document frequency and length normalisation. It is fast, needs no training, and excels on exact names, codes, IDs and rare tokens.' },
      { term: 'Dense retrieval', def: 'Embedding the query and documents into vectors and ranking by similarity. It captures synonyms and paraphrase, but can miss rare exact tokens and IDs.' },
      { term: 'Sparse retrieval', def: 'High-dimensional lexical representations (BM25 or learned sparse vectors such as SPLADE) that weight explicit vocabulary terms. Strong on exact matches.' },
      { term: 'Hybrid retrieval', def: 'Combining dense and sparse candidates, usually by merging ranked lists, so semantic matches and exact-token matches both surface.' },
      { term: 'Reciprocal Rank Fusion (RRF)', def: 'Merging rankings by summing 1 / (k + rank) per list, with k typically 60. It uses ranks rather than raw scores, so no score normalisation is needed.' },
      { term: 'Reranker', def: 'A second-stage cross-encoder that scores each query-document pair jointly and reorders the top candidates; more accurate, slower and more expensive than first-stage retrieval.' },
      { term: 'Recall@k', def: 'The fraction of labelled relevant chunks that appear in the top k retrieved results. The main retrieval metric when a missed chunk means a wrong answer.' },
      { term: 'Query engine', def: 'A framework abstraction that combines retrieval, prompt assembly and generation. Useful for speed, but inspect retrieved nodes and tune chunking and top-k yourself.' },
      { term: 'Metadata filter', def: 'A structured constraint (tenant, date, collection, access level) applied during retrieval so only authorised or relevant documents are eligible.' },
    ],
    analogy:
      'A law library needs **two librarians**. One has read every book and remembers ideas, so she finds passages about "ending a contract early" even when the book says "termination". The other has memorised every case number, error code and surname, so she finds "Article 17(3)" instantly. You ask both, then merge their shortlists: a hit that appears near the top of both lists rises to the top. RRF is the rule for merging. A reranker is a senior editor who reads each shortlisted page against your question before it reaches your desk. In {module}, you decide when the second librarian is worth hiring and how to measure whether the merged list is actually better.',
    plain:
      'Dense embeddings find meaning but miss exact rare tokens such as product codes, error strings and names. BM25 finds exact tokens but misses paraphrase. Hybrid retrieval runs both and fuses the rankings, usually with Reciprocal Rank Fusion because BM25 and cosine scores live on different scales. Reranking then applies a slower cross-encoder to the top candidates. You evaluate the retriever separately from the generator using labelled queries and metrics like Recall@k and MRR. Frameworks such as LlamaIndex and LangChain wrap ingestion, chunking, embedding, retrieval and answering into a query engine; they save plumbing time but hide the knobs you still need to tune and debug.',
    precise:
      'A retrieval system maps a query q and corpus D to a ranked list of k chunks. Sparse scoring (BM25) computes a weighted lexical overlap with length normalisation; dense scoring embeds q and each chunk and ranks by cosine similarity. Hybrid retrieval produces two ranked lists and fuses them; RRF assigns each document score sum over lists of weight_l / (k + rank_l) and sorts by that sum. Because the contribution depends only on rank, the fusion is invariant to score scale. A reranker scores top-N candidates with a cross-encoder to produce the final top-k. Evaluation uses labelled (query, relevant chunk ids) sets and metrics such as Recall@k, Precision@k and MRR, with misses (relevant chunk absent) diagnosed separately from noise (irrelevant chunks crowding the context). Framework query engines wrap these stages, and their behaviour is only as good as the configuration and labels you give them.',
    internals: [
      {
        heading: 'Hybrid retrieval and RRF in one picture',
        body:
          '1. **Query** arrives. Optionally normalise or expand it.\n2. **Two retrievers** run in parallel: BM25 over an inverted index and a dense/ANN search over embeddings. Each returns its top N (for example 50 or 100), not just the top 5.\n3. **Fuse** the two ranked lists. RRF gives each document sum(1 / (60 + rank)) across lists, so a document ranked highly by either retriever rises, and agreement between retrievers is rewarded. Unlike weighted score sums, RRF needs no calibration between BM25 and cosine.\n4. **Rerank** the top fused candidates (say top 20-30) with a cross-encoder to get a better ordering. This is optional and adds latency.\n5. **Filter** by metadata (tenant, access scope, date) before or after retrieval, never only in the prompt.\n6. **Return top-k** to the generator and log which retriever surfaced each chunk for diagnosis.',
      },
      {
        heading: 'When hybrid helps - and how to prove it',
        body:
          'Hybrid usually helps when queries contain **names, technical terms, IDs, error codes, numbers, version strings or exact phrases**, or when users mix natural language with product jargon. Dense-only can miss a token the embedding model has never seen; BM25-only misses synonyms. It helps less when the corpus is small and clean or queries are pure paraphrase. Prove it on a labelled set: compute Recall@k for dense-only, BM25-only and hybrid; look at misses vs noisy queries. Note that hybrid is not free - you maintain an index and embedding pipeline, run two searches, and spend more engineering time tuning weights and k. Measure before adopting it, and rerank only if the cross-encoder measurably improves end-to-end answer quality.',
      },
    ],
    gotchas: [
      { title: 'Do not add BM25 and cosine scores directly', body: 'BM25 scores are unbounded and dataset-dependent; cosine similarities sit in a narrow range. Rank-based fusion (RRF) avoids fake calibration, or you need a labelled set to tune normalisation.' },
      { title: 'Frameworks hide retrieval failures', body: 'A LlamaIndex or LangChain query engine can look like it is "working" while a prompt is stuffing irrelevant chunks. Always inspect the retrieved nodes separately from the answer, print scores and metadata, and evaluate retrieval on its own.' },
      { title: 'Retrieving top-5 from both and calling it hybrid is weak', body: 'Fusion needs depth: retrieve top 50+ per retriever before merging, otherwise a document ranked 30th by dense and 4th by BM25 never gets its RRF boost.' },
    ],
    productionReality:
      '**Typical failures:** exact error codes return nothing because only a dense index exists; hybrid looks fine in a demo but Recall@10 drops after an embedding model upgrade; an index mixes tenants because metadata filtering happens only in the prompt; a framework query engine changes its default top-k in a minor-release upgrade. **How to diagnose:** log per-retriever results, fusion ranks, reranker scores, active filters and the final chunks sent to the model. Maintain a golden set of queries with relevant chunk ids. Compare Recall@k, Precision@k and MRR before and after each configuration or library change. Inspect misses (chunk never retrieved) and noisy contexts (too many irrelevant chunks) separately.',
    tradeoffs: [
      { option: 'BM25 only', pros: 'Simple, fast, interpretable, strong on exact terms; no embedding pipeline.', cons: 'Misses synonyms and paraphrase; weak for conceptual questions.', useWhen: 'Corpus is jargon-dense, queries contain codes/IDs, or as a first baseline.' },
      { option: 'Dense only', pros: 'Handles paraphrases and semantic similarity; one index.', cons: 'Misses rare exact tokens and short IDs; embedding upgrades require re-indexing; costs more compute.', useWhen: 'Conceptual Q&A over natural-language content with few exact identifiers.' },
      { option: 'Hybrid + reranker', pros: 'Best retrieval quality across mixed queries; reranker improves ordering.', cons: 'Two indexes plus a cross-encoder; more latency, cost and tuning surface.', useWhen: 'Quality matters and a labelled set shows measurable Recall@k or answer gains over dense-only.' },
    ],
    qas: [
      { q: 'When does hybrid retrieval help, and when is dense-only enough?', a: 'Hybrid helps when queries mix meaning with exact tokens - product names, error codes, IDs, numbers, version strings or rare jargon - because dense embeddings can miss tokens they have not seen while BM25 catches them. Dense-only is often fine for conceptual questions over natural-language content where exact tokens are rare. The honest answer is that you prove it on a labelled query set: compare Recall@k for dense-only, BM25-only and hybrid and check whether hybrid reduces misses without adding noise.' },
      { q: 'Explain Reciprocal Rank Fusion and why not simply add the retriever scores.', a: 'RRF merges ranked lists by giving each document the sum over lists of 1 / (k + rank), with k around 60, then sorting by the sum. It only uses rank, so it does not care that BM25 scores are unbounded and cosine similarities are in a different range. Adding raw scores would let one retriever dominate arbitrarily or would require careful normalisation tuned per dataset. RRF is simple, robust and has almost no parameters to tune; its weakness is that it ignores the size of the score gap between rank 1 and rank 2.' },
      { q: 'How do you evaluate a retriever separately from the generator?', a: 'Build a labelled set of queries with relevant chunk ids. For each configuration compute Recall@k (did the relevant chunk make the top k?), Precision@k (how much of the top k is relevant) and MRR (how high the first relevant chunk ranks). Bucket failures into misses (no relevant chunk retrieved) and noise (relevant chunk buried under irrelevant ones or many irrelevant chunks in the context). That tells you whether to improve the retriever (chunking, embeddings, hybrid, query rewriting) or the downstream ranking and context assembly.' },
      { q: 'What is a reranker and how does it fit into a retrieval pipeline?', a: 'A reranker is usually a cross-encoder that reads the query and document together and outputs a relevance score. First-stage retrieval (BM25, dense or hybrid) fetches a broad candidate set cheaply; the reranker reorders the top 20-50 candidates accurately and you keep the top few for generation. It improves precision and ordering but adds latency and cost, so use it when end-to-end evals show retrieval noise is hurting answers and the budget allows.' },
      { q: 'You rebuilt the RAG pipeline with LlamaIndex instead of hand-rolled code. What do you gain and what do you give up?', a: 'You gain speed: loaders, splitters, vector-store integrations, retrievers, rerankers and query-engine plumbing are standard components, so you ship sooner and get common patterns for free. You give up visibility and some control: defaults for chunking, top-k and prompt assembly can hide retrieval failures, and upgrading a framework can change behaviour. Keep an independent retrieval eval, log the retrieved nodes and tune chunking and top-k yourself rather than trusting defaults.' },
    ],
    answerTails: [
      'In an interview, be concrete about the query type where it helps - IDs, codes, names and rare terms - and say how you would prove the gain with Recall@k.',
      'The reason to evaluate retrieval separately is diagnosis: a missed retrieval and a noisy retrieval need different fixes.',
      'Keep the baseline honest: dense-only or BM25-only on the same labelled queries shows whether the added complexity earns its place.',
      'Fusion should use ranks (RRF) unless you have calibrated scores on data; raw score addition is a common and misleading shortcut.',
      'Remember that metadata filtering and access scoping happen in the retriever or database, never only in the prompt.',
    ],
    topicTails: [
      'Measure it against a labelled query set instead of trusting intuition about your corpus.',
      'Log the intermediate candidates and scores so retrieval failures can be separated from generation failures.',
      'In an interview, connect {topic} to a concrete query type or failure mode - exact token, paraphrase, noisy context or stale index.',
      'Keep the simplest configuration that clears the quality bar; extra retrieval stages add latency, cost and maintenance.',
      'Decide up front whether the goal is better recall (missed chunks) or better precision (irrelevant context), because the fixes differ.',
      'Re-run the retrieval eval whenever the chunker, embedding model, index or fusion parameters change.',
    ],
    topicGotchaTails: [
      'The trap is testing only on queries that resemble the documentation rather than real user traffic with typos, IDs and shorthand.',
      'Teams often add a sophisticated component before measuring whether the simpler baseline fails for the reason they think.',
      'A hidden default in a library or index setting can silently undo the thing you were sure you configured.',
    ],
    animations: [
      {
        title: 'Hybrid retrieval with Reciprocal Rank Fusion',
        nodes: [
          { id: 'query', label: 'User query', sub: 'names, codes, meaning', icon: 'user' },
          { id: 'dense', label: 'Dense search', sub: 'embedding similarity', icon: 'vector' },
          { id: 'sparse', label: 'BM25 search', sub: 'exact terms', icon: 'doc' },
          { id: 'rrf', label: 'RRF fusion', sub: 'sum 1 / (60 + rank)', icon: 'chart' },
          { id: 'rerank', label: 'Reranker', sub: 'cross-encoder top-N', icon: 'brain' },
          { id: 'llm', label: 'Generator', sub: 'top-k chunks + citations', icon: 'llm' },
        ],
        steps: [
          { from: 'query', to: 'dense', label: 'Semantic candidates', detail: 'The query is embedded and vector search returns its top ~50 chunks, including paraphrases that share meaning.' },
          { from: 'query', to: 'sparse', label: 'Lexical candidates', detail: 'BM25 scores documents by exact term overlap, so error codes, product IDs and uncommon names are found.' },
          { from: 'dense', to: 'rrf', label: 'Ranked list A', detail: 'Only the ranks matter. Cosine scores from different queries are not compared directly.' },
          { from: 'sparse', to: 'rrf', label: 'Ranked list B', detail: 'A second ranking arrives. Documents strong in either list now compete in one fusion step.' },
          { from: 'rrf', to: 'rrf', label: 'Fuse by rank', detail: 'Each document gets sum(weight / (60 + rank)) over lists. Agreement between retrievers lifts a chunk; no score normalisation is needed.' },
          { from: 'rrf', to: 'rerank', label: 'Rerank top candidates', detail: 'A cross-encoder reads query and chunk together to reorder the top 20-30. Skip it if evals show it does not pay for its latency.' },
          { from: 'rerank', to: 'llm', label: 'Context assembly', detail: 'Top-k chunks, filtered by metadata and access scope, are placed in the prompt with source ids for citations.' },
        ],
      },
    ],
    misconceptions: [
      { wrong: 'Hybrid retrieval just means adding the BM25 score to the embedding cosine score.', right: 'Those scores have different scales and distributions. Hybrid merges ranked lists (RRF) or learns calibrated weights on a labelled set.' },
      { wrong: 'Dense embeddings make keyword search obsolete.', right: 'Dense retrieval misses exact rare tokens such as error codes, IDs, names and version numbers; BM25 remains strong there and the two are complementary.' },
      { wrong: 'Using a framework like LlamaIndex means retrieval quality is handled for you.', right: 'A framework wires the pipeline quickly, but chunking, top-k, filters and prompt assembly are still your decisions and still need a retrieval eval.' },
    ],
    lab: {
      title: 'Prove whether hybrid retrieval earns its complexity',
      steps: [
        'Take a small corpus (50-100 chunks) and write 20 queries with labelled relevant chunks, including at least 6 containing exact IDs, codes or rare names and 6 paraphrases.',
        'Implement BM25 and dense retrieval separately over the same chunks. Compute Recall@3 and MRR for each retriever.',
        'Implement RRF fusion over the top 20 of each list and compare the same metrics. Inspect misses and noisy results one by one.',
        'Add metadata filters (for example source or access scope) and verify they remove forbidden chunks before fusion. Write a test that a filtered query cannot return an out-of-scope chunk.',
        'Bonus: wire the best configuration into a LlamaIndex query engine and confirm the retrieved node ids match your hand-built pipeline on the same queries.',
      ],
      stretch: [
        'Add a reranker and measure the improvement in Recall@3 and answer faithfulness against the latency it costs.',
        'Tune the RRF k constant on your labelled set and see whether the default 60 is hard to beat.',
      ],
    },
    video: {
      playlists: ['RAG Playlist', 'Generative AI using LangChain', 'Agentic AI Projects'],
      keywords: ['rag', 'retriev', 'vector', 'embedding', 'langchain', 'chunk'],
    },
  },
};
