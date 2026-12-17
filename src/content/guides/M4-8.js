export default {
  summary:
    'What Retrieval-Augmented Generation actually is (query → retrieve → assemble context → generate), which problems it genuinely solves, when a long prompt or a plain LLM call is the better tool, and how to tell a retrieval failure from a generation failure.',
  difficulty: 'intermediate',
  estMinutes: 60,
  whyInterviewersAsk: [
    'RAG is the single most common architecture in AI job descriptions, so "explain RAG end to end" is close to guaranteed.',
    'Strong candidates can say when NOT to use RAG; weak ones bolt a vector database onto every problem.',
    'Debugging questions ("the bot gave a wrong answer, what do you check?") test whether you separate retrieval from generation.',
    'It reveals whether you understand context windows, cost and freshness as engineering constraints, not buzzwords.',
  ],
  keyTerms: [
    { term: 'RAG', definition: 'Retrieval-Augmented Generation: fetch relevant text from an external store at query time and put it in the prompt so the LLM answers from it.' },
    { term: 'Parametric knowledge', definition: 'What the model learned during training and stores in its weights. Frozen at the training cutoff and not citable.' },
    { term: 'Non-parametric knowledge', definition: 'Knowledge kept outside the model (documents, databases) and looked up at run time. Can be updated in minutes.' },
    { term: 'Chunk', definition: 'A small passage of a document (for example 300–800 tokens) that is embedded and retrieved as a unit.' },
    { term: 'Retriever', definition: 'The component that takes a query and returns the top-k most relevant chunks (dense, BM25 or hybrid search).' },
    { term: 'Context assembly', definition: 'Formatting retrieved chunks (with ids, titles, metadata) into the prompt in a chosen order and within a token budget.' },
    { term: 'Grounded answer', definition: 'An answer whose claims are supported by the supplied context rather than invented or recalled from training.' },
    { term: 'Recall@k', definition: 'Fraction of questions where at least one relevant chunk appears in the top-k results. The headline retrieval metric.' },
    { term: 'Faithfulness', definition: 'Fraction of answer claims that are supported by the retrieved context. The headline generation metric.' },
  ],
  concept: {
    analogy:
      'Imagine an **open-book exam**. A closed-book student (a plain LLM) answers from memory: fluent, sometimes wrong, and unable to know anything published after they studied. An open-book student first flips to the right pages (**retrieval**), lays them on the desk (**context assembly**) and writes the answer while looking at them (**generation**). If the answer is wrong you ask two separate questions: *did they open the right page?* and *did they read it correctly?*',
    plain:
      'RAG does not change the model. It changes **what the model sees**. At question time you search your own documents, paste the best passages into the prompt, and instruct the model to answer only from them and to cite them. That gives the model private, fresh, and checkable knowledge without fine-tuning.',
    precise:
      'Formally RAG models p(answer | query, D_k) where D_k = top-k documents returned by a retriever R(query, corpus). The original paper (Lewis et al., 2020) trained retriever and generator jointly; in modern practice the retriever (embedding model + vector/BM25 index) and the generator (a hosted or open LLM) are separate, frozen components glued together by a prompt. Quality is therefore bounded by **retrieval recall** (is the evidence in D_k?) multiplied by **generation faithfulness** (does the model use it correctly?).',
    internals: [
      {
        heading: '1. The two pipelines: offline indexing and online querying',
        body:
          '| Stage | When | What happens |\n|---|---|---|\n| Load & clean | offline | PDFs, HTML, tickets → plain text + metadata (source, date, ACL) |\n| Chunk | offline | split into passages that each answer one kind of question |\n| Embed & index | offline | vectors into pgvector/Qdrant, text into a BM25 index |\n| Retrieve | per query | embed the query, fetch top-k (dense, sparse or hybrid), apply filters |\n| Assemble | per query | order, dedupe and trim chunks to a token budget, add ids for citation |\n| Generate | per query | LLM answers from context with citations, or abstains |\n\nMost "RAG is bad" complaints are really indexing problems: broken PDF parsing, chunks that split tables in half, or missing metadata filters.',
      },
      {
        heading: '2. What RAG buys you (and what it does not)',
        body:
          '- **Private knowledge**: internal wikis, contracts, tickets that the model never saw.\n- **Freshness**: re-index a document and the next query sees it; no retraining.\n- **Scale**: a corpus of 10 million tokens will never fit in a prompt, but the 5 relevant chunks will.\n- **Traceability**: every answer can point at the chunk it came from, which is what compliance teams ask for.\n\nRAG does **not** teach the model a new skill, format or tone (that is prompting or fine-tuning), and it does not fix reasoning errors over the evidence it is given.',
      },
      {
        heading: '3. RAG vs long context vs fine-tuning',
        body:
          '| Need | Best first tool |\n|---|---|\n| Knowledge fits in ~50–100k tokens and changes rarely | Put it all in the prompt (with prompt caching) |\n| Large or frequently changing corpus, citations needed | RAG |\n| New behaviour, style, output format or domain jargon | Prompting first, then fine-tuning |\n| Exact lookups (order status, balances) | A tool call / SQL query, not vector search |\n\nLong-context models (1M-token windows) shrink RAG\'s territory for small corpora, but cost, latency, "lost in the middle" effects and access control keep retrieval relevant for anything large or permissioned.',
      },
      {
        heading: '4. Two failure families',
        body:
          '**Retrieval failure**: the evidence needed is not in the context. Causes: bad chunking, vocabulary mismatch (user says "PTO", docs say "annual leave"), k too small, missing filters, stale index, the answer is not in the corpus at all.\n\n**Generation failure**: the evidence *is* in the context but the answer is still wrong. Causes: the model ignored or misread it, mixed in parametric knowledge, got distracted by irrelevant chunks, or the prompt did not demand grounding.\n\nThe diagnostic is mechanical: for a failing question, look at the retrieved chunks. If the right chunk is absent, fix retrieval. If present, fix the prompt/model/context ordering.',
      },
    ],
  },
  animations: [
    {
      title: 'The core RAG pipeline at query time',
      nodes: [
        { id: 'user', label: 'User', sub: 'question', icon: 'user' },
        { id: 'app', label: 'RAG service', sub: 'orchestrator', icon: 'server' },
        { id: 'embed', label: 'Embedding model', sub: 'query → vector', icon: 'brain' },
        { id: 'vdb', label: 'Vector / BM25 index', sub: 'chunks + metadata', icon: 'vector' },
        { id: 'llm', label: 'LLM', sub: 'generator', icon: 'llm' },
      ],
      steps: [
        { from: 'user', to: 'app', label: '"How many leave days do I get?"', detail: 'The question arrives with user context such as tenant id and permissions, which become metadata filters later.' },
        { from: 'app', to: 'embed', label: 'Embed the query', detail: 'The same embedding model used at indexing time turns the question into a vector. Mismatched models silently destroy recall.' },
        { from: 'app', to: 'vdb', label: 'Search top-k with filters', detail: 'Nearest-neighbour search (often fused with BM25) returns the k best chunks the user is allowed to see.' },
        { from: 'vdb', to: 'app', label: '5 chunks + scores', detail: 'Each chunk carries an id, source, page and score. Low scores are an early warning that the corpus may not contain the answer.' },
        { from: 'app', to: 'app', label: 'Assemble context', detail: 'Dedupe, order, trim to a token budget and wrap each chunk as [doc-id] text so the model can cite it.' },
        { from: 'app', to: 'llm', label: 'System rules + context + question', detail: 'The prompt says: answer only from the context, cite ids, say "I don\'t know" if the context is insufficient.' },
        { from: 'llm', to: 'app', label: 'Answer with [hr-policy#3]', detail: 'The model synthesises a grounded answer. The service can verify that cited ids were actually retrieved.' },
        { from: 'app', to: 'user', label: 'Answer + sources', detail: 'Return the answer, clickable sources and (in logs) latency, tokens and retrieved ids for later debugging.' },
      ],
    },
    {
      title: 'Debugging a wrong answer: retrieval or generation?',
      nodes: [
        { id: 'bug', label: 'Wrong answer', icon: 'eye' },
        { id: 'trace', label: 'Trace', sub: 'retrieved chunks', icon: 'doc' },
        { id: 'ret', label: 'Fix retrieval', sub: 'chunking, hybrid, k', icon: 'vector' },
        { id: 'gen', label: 'Fix generation', sub: 'prompt, model, order', icon: 'llm' },
      ],
      steps: [
        { from: 'bug', to: 'trace', label: 'Open the trace', detail: 'Pull the logged query, rewritten query (if any), retrieved chunk ids and the final prompt for this request.' },
        { from: 'trace', to: 'trace', label: 'Is the gold evidence present?', detail: 'Search the retrieved chunks for the fact the answer needed. Also check the corpus itself: maybe the document was never indexed.' },
        { from: 'trace', to: 'ret', label: 'Absent → retrieval failure', detail: 'Try hybrid search for keyword terms, larger k plus reranking, better chunk boundaries, query rewriting, or metadata filters.' },
        { from: 'trace', to: 'gen', label: 'Present → generation failure', detail: 'Tighten grounding instructions, move the key chunk to the start or end, drop noisy chunks, or use a stronger model.' },
        { from: 'ret', to: 'bug', label: 'Add to eval set', detail: 'Every fixed bug becomes a regression test with the question, gold chunk id and expected answer.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Does it even need RAG? Measure the corpus in tokens',
      language: 'python',
      code: `# uv add tiktoken
from pathlib import Path

import tiktoken

enc = tiktoken.get_encoding("o200k_base")  # tokenizer used by GPT-4o / GPT-4.1 family

total = 0
for path in Path("docs").rglob("*.md"):
    n = len(enc.encode(path.read_text(encoding="utf-8")))
    total += n
    print(f"{path.name:<30} {n:>8,} tokens")

print(f"\\nCorpus total: {total:,} tokens")
if total < 50_000:
    print("Fits comfortably in one prompt: try long context + prompt caching first.")
elif total < 500_000:
    print("Borderline: long context is possible but slow/expensive per query. RAG likely wins.")
else:
    print("Too large for a prompt: you need retrieval.")`,
      explanation:
        'The cheapest RAG system is the one you do not build. Before reaching for a vector database, count tokens. A 30-page handbook (~20k tokens) can simply be placed in the system prompt; with **prompt caching** repeated queries are cheap. Retrieval becomes necessary as size, update frequency, per-user permissions or citation requirements grow.',
      output: 'leave-policy.md                   3,412 tokens\nexpenses.md                       5,120 tokens\n...\n\nCorpus total: 1,284,906 tokens\nToo large for a prompt: you need retrieval.',
    },
    {
      title: 'The whole RAG loop in ~40 lines (no framework)',
      language: 'python',
      code: `# uv add openai numpy
import numpy as np
from openai import OpenAI

client = OpenAI()  # reads OPENAI_API_KEY
EMBED = "text-embedding-3-small"

chunks = [
    {"id": "hr#1", "text": "Full-time employees receive 24 days of paid annual leave per year."},
    {"id": "hr#2", "text": "Unused annual leave up to 5 days can be carried into the next year."},
    {"id": "it#1", "text": "Laptops are refreshed every three years by the IT team."},
]

def embed(texts: list[str]) -> np.ndarray:
    resp = client.embeddings.create(model=EMBED, input=texts)
    return np.array([d.embedding for d in resp.data])

# Offline: index (these vectors are unit-normalised, so dot product = cosine)
index = embed([c["text"] for c in chunks])

def answer(question: str, k: int = 2) -> str:
    q = embed([question])[0]                         # 1. embed query
    top = np.argsort(index @ q)[::-1][:k]            # 2. retrieve top-k
    context = "\\n".join(f"[{chunks[i]['id']}] {chunks[i]['text']}" for i in top)  # 3. assemble
    resp = client.chat.completions.create(           # 4. generate
        model="gpt-4.1-mini",
        temperature=0,
        messages=[
            {"role": "system", "content": "Answer ONLY from the context. Cite ids like [hr#1]. "
                                          "If the context is insufficient, say you don't know."},
            {"role": "user", "content": f"Context:\\n{context}\\n\\nQuestion: {question}"},
        ],
    )
    return resp.choices[0].message.content

print(answer("How many leave days can I carry over?"))
print(answer("What is the parental leave policy?"))`,
      explanation:
        'Every RAG system, however fancy, is these four steps. Notice the two things that make it *RAG and not just search*: chunk ids in the context (so the model can cite) and an explicit abstention rule (so it does not fall back on training data when the corpus is silent).',
      output: 'You can carry over up to 5 days of unused annual leave into the next year [hr#2].\nI don\'t know. The provided context does not describe a parental leave policy.',
    },
    {
      title: 'Separate retrieval failures from generation failures',
      language: 'python',
      code: `# A tiny labelled set: question, the chunk id that contains the answer, a key fact.
EVAL = [
    {"q": "How many leave days can I carry over?", "gold": "hr#2", "must_contain": "5"},
    {"q": "How often are laptops replaced?",      "gold": "it#1", "must_contain": "three"},
]

def retrieve_ids(question: str, k: int = 2) -> list[str]:
    q = embed([question])[0]
    return [chunks[i]["id"] for i in np.argsort(index @ q)[::-1][:k]]

report = {"ok": 0, "retrieval_fail": 0, "generation_fail": 0}
for row in EVAL:
    hit = row["gold"] in retrieve_ids(row["q"])
    correct = row["must_contain"].lower() in answer(row["q"]).lower()
    if correct:
        report["ok"] += 1
    elif not hit:
        report["retrieval_fail"] += 1    # evidence never reached the model
    else:
        report["generation_fail"] += 1   # evidence was there, model still got it wrong
print(report)`,
      explanation:
        'This reuses `embed`, `index`, `chunks` and `answer` from the previous example. The key idea is to **score the two stages independently**: recall@k for retrieval, correctness/faithfulness for generation. Real projects replace `must_contain` with an LLM judge or a Ragas/DeepEval metric, but the split is identical.',
      output: "{'ok': 2, 'retrieval_fail': 0, 'generation_fail': 0}",
    },
  ],
  gotchas: [
    { title: 'RAG for questions the model already answers', body: '"Explain recursion" or "summarise this email I pasted" need no retrieval. Adding RAG there adds latency, cost and the risk that irrelevant chunks *distract* the model into a worse answer.' },
    { title: 'Vector search for exact lookups', body: 'Order numbers, SKUs, account balances and "how many tickets last week" are database queries. Semantic search returns *similar* rows, not *the* row. Route these to SQL or an API tool.' },
    { title: 'Blaming the LLM first', body: 'Teams swap GPT for Claude for Gemini while the real issue is that the right chunk was never retrieved. Always inspect retrieved context before touching the generator.' },
    { title: 'Ignoring access control', body: 'If every user searches the same index without permission filters, RAG becomes a data-leak machine. Store ACL metadata on chunks and filter at query time, never after generation.' },
    { title: 'Assuming a 1M-token window ends RAG', body: 'Long context is great for one-off analysis, but stuffing a whole corpus per query is slow, expensive, and models still miss facts buried in the middle. It also cannot enforce per-user permissions.' },
  ],
  productionReality:
    '**What breaks first:** ingestion (scanned PDFs with no text layer, tables flattened into gibberish), stale indexes (the policy changed, the vectors did not), and vocabulary mismatch between users and documents.\n\n**How teams diagnose it:** log every request as a trace (query, rewritten query, retrieved ids + scores, prompt tokens, answer, latency). Build a golden set of 50–200 real questions with the chunk that answers each. Track **recall@k** and **faithfulness** separately on every change, because an improvement to one can hide a regression in the other.',
  tradeoffs: [
    { option: 'Plain LLM call', pros: 'Simplest, fastest, no infrastructure', cons: 'No private or fresh knowledge, cannot cite', useWhen: 'Transformational tasks: rewrite, translate, summarise supplied text, general knowledge' },
    { option: 'Long context (whole corpus in prompt)', pros: 'No retrieval errors, very easy to build, works with prompt caching', cons: 'Cost and latency scale with corpus, middle-of-context misses, no per-user ACL', useWhen: 'Small, stable corpus (tens of thousands of tokens)' },
    { option: 'RAG', pros: 'Scales to huge corpora, fresh, permission-aware, citable', cons: 'More moving parts; retrieval can fail silently', useWhen: 'Large or changing private knowledge where answers must be traceable' },
    { option: 'Fine-tuning', pros: 'Teaches behaviour, format, style, domain phrasing', cons: 'Poor at injecting facts, expensive to update, no citations', useWhen: 'Behaviour problems, usually combined with RAG for facts' },
  ],
  interview: [
    { level: 'basic', q: 'Explain RAG to me as if I were a product manager.', a: 'The model is a smart writer with an outdated memory and no access to our documents. RAG gives it a search step: when a user asks something, we find the most relevant passages from our own knowledge base and hand them to the model with the instruction "answer only from these and cite them". The result is answers that reflect our data, can be updated by re-indexing a document, and link back to the source.' },
    { level: 'basic', q: 'What are the stages of a RAG pipeline?', a: 'Offline: load and clean documents, chunk them, embed chunks and store them in a vector (and usually BM25) index with metadata. Online: take the query, optionally rewrite it, retrieve the top-k chunks with filters, optionally rerank, assemble them into a prompt within a token budget, generate an answer with citations, and log everything for evaluation.' },
    { level: 'basic', q: 'What problems does RAG solve that a bigger model does not?', a: 'Four: private knowledge the model never trained on, information that changes after the training cutoff, corpora far bigger than any context window, and the need for answers that can be traced to a source. A bigger model is smarter but still has frozen, uncitable knowledge.' },
    { level: 'intermediate', q: 'When would you NOT use RAG?', a: 'When the model already knows enough (general coding or maths help), when the task is purely transformational on text the user supplies (summarise, translate, extract), when the whole knowledge base fits comfortably in the prompt and changes rarely (just include it, ideally with prompt caching), and when the "knowledge" is really structured data that a SQL or API tool can fetch exactly.' },
    { level: 'intermediate', q: 'RAG vs fine-tuning: how do you choose?', a: 'RAG is for **knowledge**: facts that are large, private, changing or need citations. Fine-tuning is for **behaviour**: format, tone, task-specific skills, or using domain jargon fluently. Fine-tuning is a poor way to inject facts (hard to update, hallucination-prone, no sources). Many production systems do both: a fine-tuned or well-prompted model that reads retrieved context.' },
    { level: 'intermediate', q: 'A user says the bot gave a wrong answer. Walk me through debugging it.', a: 'Pull the trace for that request. First check the retrieved chunks: is the evidence that answers the question there? If not, it is a retrieval failure: check whether the document is even indexed, how it was chunked, whether the query wording matches the document wording (hybrid search, rewriting), whether filters excluded it, whether k was too small. If the evidence *was* there, it is a generation failure: check the prompt\'s grounding rules, context ordering, noisy chunks and model choice. Then add the case to the eval set so it stays fixed.' },
    { level: 'intermediate', q: 'How do you measure retrieval quality separately from answer quality?', a: 'Build a labelled set of questions with the chunk ids that contain the answer. Retrieval metrics: recall@k / hit rate, MRR or nDCG. Generation metrics: faithfulness (claims supported by context), answer relevance and correctness against a reference, often via an LLM judge (Ragas, DeepEval). Report both, because a better retriever can still yield worse answers if it adds noise.' },
    { level: 'advanced', q: 'Models now have 1M-token context windows. Is RAG dead?', a: 'No, its territory shrinks. For small, stable corpora, long context is often simpler and better. But per-query cost and latency scale with input tokens, recall over very long contexts still degrades for facts in the middle, you cannot enforce per-user permissions on a single giant prompt, and enterprise corpora are measured in billions of tokens. The modern pattern is retrieval to narrow down, then a generous context budget for the narrowed set.' },
    { level: 'advanced', q: 'Your RAG system answers confidently even when the corpus does not contain the answer. Why, and how do you fix it?', a: 'Retrieval always returns k chunks, even if they are irrelevant, and models are trained to be helpful, so they fill gaps from parametric memory. Fixes: an explicit abstention instruction with an example, a relevance threshold or reranker score cut-off before generation, a structured output with a `supported: bool` field, a post-hoc faithfulness check, and eval cases where the correct answer is "I don\'t know".' },
    { level: 'advanced', q: 'Design the high-level architecture for RAG over 2 million internal documents with per-team permissions.', a: 'Ingestion workers (queue-driven) parse, clean, chunk and embed documents, storing chunks with metadata such as team, ACL groups, source URL and updated_at in a vector DB that supports filtered search (Qdrant, pgvector, OpenSearch) plus a BM25 index. Change-data-capture re-indexes edited documents. At query time an API resolves the user\'s groups, runs hybrid retrieval *with ACL filters*, reranks, assembles a budgeted context and calls the LLM with citation and abstention rules. Everything is traced (OpenTelemetry/Langfuse) and an offline eval suite gates changes.' },
  ],
  quiz: [
    { q: 'Which statement best describes what RAG changes?', options: ['The model weights', 'The tokenizer', 'What the model sees in its prompt at query time', 'The decoding temperature'], answer: 2, explain: 'RAG leaves the model untouched and injects retrieved evidence into the prompt.' },
    { q: 'Your corpus is a 15-page FAQ that changes twice a year. Best first approach?', options: ['Fine-tune a model on it', 'Put the FAQ directly in the prompt (with caching)', 'Build a hybrid RAG pipeline with reranking', 'Use Graph RAG'], answer: 1, explain: 'It fits easily in context and rarely changes. Retrieval adds complexity for no gain.' },
    { q: 'The correct chunk is in the retrieved context but the answer is wrong. This is a…', options: ['Retrieval failure', 'Generation failure', 'Indexing failure', 'Embedding failure'], answer: 1, explain: 'The evidence reached the model, so the generator (prompt, ordering, model) is at fault.' },
    { q: 'Which request is the worst fit for vector-search RAG?', options: ['"What does our travel policy say about hotels?"', '"Summarise the onboarding guide"', '"What is the current status of order #88412?"', '"Which teams own the payments service?"'], answer: 2, explain: 'Exact, live structured data belongs to a database/API tool, not similarity search.' },
    { q: 'Which metric directly measures retrieval quality?', options: ['Faithfulness', 'Recall@k', 'BLEU', 'Perplexity'], answer: 1, explain: 'Recall@k checks whether a relevant chunk appears in the top-k results.' },
    { q: 'Why does RAG help compliance teams?', options: ['It encrypts prompts', 'Answers can cite the source chunk they came from', 'It removes the need for logging', 'It makes models deterministic'], answer: 1, explain: 'Traceability to sources is one of RAG\'s core benefits.' },
  ],
  cheatsheet: [
    { k: 'Core loop', v: 'query → retrieve top-k → assemble context → generate (cite or abstain)' },
    { k: 'Offline half', v: 'load → clean → chunk → embed → index (+ metadata/ACLs)' },
    { k: 'RAG is for', v: 'private, fresh, large, citable knowledge' },
    { k: 'Not RAG', v: 'general knowledge, transform-the-input tasks, small corpora, exact lookups' },
    { k: 'RAG vs FT', v: 'RAG = knowledge · fine-tuning = behaviour' },
    { k: 'Quality bound', v: 'answer quality ≤ retrieval recall × generation faithfulness' },
    { k: 'Debug rule', v: 'evidence absent → fix retrieval · evidence present → fix generation' },
    { k: 'Retrieval metrics', v: 'recall@k, hit rate, MRR, nDCG' },
    { k: 'Generation metrics', v: 'faithfulness, answer relevance, correctness' },
    { k: 'Must log', v: 'query, retrieved ids + scores, prompt tokens, answer, latency' },
  ],
  commonWrongAnswers: [
    { wrong: '"RAG trains the model on your documents."', right: 'RAG does no training; it retrieves documents at query time and puts them in the prompt.' },
    { wrong: '"If the answer is wrong, switch to a better LLM."', right: 'First check whether the right evidence was retrieved; most failures are retrieval failures.' },
    { wrong: '"Long context windows make RAG obsolete."', right: 'They make RAG unnecessary for small corpora, but cost, latency, recall and access control keep it essential at scale.' },
  ],
  topicNotes: {
    'The core RAG pipeline':
      'At query time: **embed/rewrite the query → retrieve top-k chunks (with filters) → assemble them into a budgeted, id-tagged context → generate an answer that cites or abstains**. Offline, documents are loaded, chunked, embedded and indexed. Each stage is a separate thing you can measure and improve.',
    'What RAG solves':
      'RAG gives a frozen model access to **private** knowledge, **frequently changing** information, **knowledge bases far larger than a context window**, and the ability to give **source-grounded, citable** answers. Updating knowledge becomes "re-index a document" instead of "retrain a model".',
    'When not to use RAG':
      'Skip RAG when the model already knows enough, when the task is purely transformational on user-supplied text (summarise, translate, extract), or when the needed knowledge simply fits in the prompt. Exact structured lookups should be SQL/API tools. Every unnecessary retrieval step adds latency, cost and distraction risk.',
    'Retrieval failure vs generation failure':
      'Look at the retrieved chunks for a failing question. **Evidence absent** → retrieval failure (chunking, query mismatch, k, filters, stale index). **Evidence present but answer wrong** → generation failure (prompt, ordering, noise, model). Measure them separately with recall@k and faithfulness.',
  },
  videos: [
    { id: 'X0btK9X0Xnk', topic: 'The core RAG pipeline', note: 'CampusX: what RAG is, why it exists and how the retrieve → augment → generate loop works.' },
    { id: 'J5_-l7WIO_w', topic: 'The core RAG pipeline', note: 'Builds an end-to-end RAG system (YouTube chatbot) so you can see every stage in code.' },
  ],
  practice: {
    title: 'RAG or not? A decision memo plus a diagnostic harness',
    steps: [
      'Pick three candidate use cases at your company or from public data (e.g. HR FAQ bot, support ticket search, code-review helper).',
      'For each, count corpus tokens, update frequency and permission needs, and decide: plain LLM, long context, RAG, tool call or fine-tuning. Write one paragraph per decision.',
      'For the use case that needs RAG, build the 40-line pipeline above over 20–50 real documents.',
      'Write 15 questions with the chunk id that answers each, including 3 that the corpus cannot answer.',
      'Run the diagnostic harness and classify every failure as retrieval or generation.',
    ],
    stretch: ['Compare the same 15 questions with the entire corpus stuffed into the prompt. Record accuracy, latency and cost per query for both approaches.'],
  },
};
