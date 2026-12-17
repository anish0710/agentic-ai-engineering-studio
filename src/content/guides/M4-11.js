export default {
  summary:
    'Why the raw user question is often a poor search query, and how to fix it before retrieval: query rewriting, expansion, multi-query retrieval, HyDE, and RAG-Fusion with Reciprocal Rank Fusion, plus how to budget the extra LLM calls and when to skip transformation entirely.',
  difficulty: 'intermediate',
  estMinutes: 90,
  whyInterviewersAsk: [
    '"Users ask vague questions and retrieval fails, what do you do?" is a standard RAG scenario question.',
    'Explaining HyDE and RRF precisely (not just naming them) is a strong seniority signal.',
    'Interviewers check you know the cost: every transformation is another LLM call on the critical path.',
    'Conversational RAG breaks without query rewriting ("what about the second one?"), so it shows up in system design rounds.',
  ],
  keyTerms: [
    { term: 'Query rewriting', definition: 'Using an LLM to turn the user\'s message into a clear, standalone, search-friendly query (resolving pronouns, removing chit-chat).' },
    { term: 'Query expansion', definition: 'Adding synonyms, acronyms or related terms so the query matches the vocabulary used in the documents.' },
    { term: 'Multi-query retrieval', definition: 'Generating several differently worded queries, retrieving for each, and merging the results to raise recall.' },
    { term: 'Query decomposition', definition: 'Splitting a multi-part question into sub-questions that are retrieved (and sometimes answered) separately.' },
    { term: 'HyDE', definition: 'Hypothetical Document Embeddings: ask an LLM to write a plausible answer passage, embed that passage, and search with it instead of the question.' },
    { term: 'RAG-Fusion', definition: 'Multi-query retrieval whose ranked lists are combined with Reciprocal Rank Fusion before generation.' },
    { term: 'Reciprocal Rank Fusion (RRF)', definition: 'Score(d) = Σ 1 / (k + rank_i(d)) over all ranked lists, with k ≈ 60. Merges rankings without needing comparable scores.' },
    { term: 'Step-back prompting', definition: 'Generating a more general question ("what is the leave policy?") alongside the specific one to retrieve background context.' },
  ],
  concept: {
    analogy:
      'Asking a **librarian** "that book about the guy who sailed alone, the blue one?" works because the librarian silently translates it into several searches: "solo circumnavigation memoir", "single-handed sailing", "Joshua Slocum". They check each shelf and pick the books that keep showing up. Query transformation makes your RAG system behave like that librarian instead of a literal keyword box.',
    plain:
      'Users write questions the way they talk: vague, misspelled, full of pronouns, using their own words instead of the documents\' words. Before searching, you can use a cheap LLM call to clean the question, generate several versions of it, or even draft a fake answer to search with. Then you merge the results. You pay for extra calls, so you only do it when baseline retrieval actually struggles.',
    precise:
      'Query transformation is a function T(q, history) → {q_1 … q_m} applied before retrieval. Rewriting produces m=1 standalone query; multi-query and decomposition produce m>1; HyDE replaces the query embedding E(q) with E(LLM(q)), shifting a short question into the "answer space" where document embeddings live. RAG-Fusion retrieves a ranked list L_i for each q_i and fuses them with RRF: s(d) = Σ_i 1/(k + r_i(d)), which rewards documents that rank well across many reformulations and is robust to differing score scales.',
    internals: [
      {
        heading: '1. Why the user question is a poor query',
        body:
          '| Problem | Example | Fix |\n|---|---|---|\n| Conversational references | "and what about contractors?" | rewrite to standalone using history |\n| Vocabulary mismatch | user: "PTO", docs: "annual leave" | expansion / multi-query / hybrid search |\n| Multi-part question | "compare plan A and B pricing and limits" | decomposition |\n| Question ≠ answer shape | short question vs long explanatory chunk | HyDE |\n| Ambiguity | "Python setup" (env? install? IDE?) | multi-query covering interpretations |\n| Noise | "hi!! quick q, sorry if dumb, how do i…" | rewrite strips it |',
      },
      {
        heading: '2. HyDE in detail',
        body:
          'Gao et al. (2022) observed that a question and its answer often sit far apart in embedding space, while two *answers* sit close together. HyDE prompts an LLM: "Write a short passage that answers: {q}". The passage may contain wrong facts, and that is fine: it is never shown to the user, only embedded. Its vocabulary and structure resemble real documents, so nearest neighbours improve.\n\nRisks: if the LLM is confidently wrong about a domain-specific fact, the fake passage can pull retrieval towards the wrong area; and it adds a full generation call (~0.5–2 s) before retrieval even starts.',
      },
      {
        heading: '3. Reciprocal Rank Fusion',
        body:
          'Given ranked lists from different queries (or from BM25 and dense search), RRF ignores raw scores and uses only ranks:\n\n```text\nRRF(d) = Σ over lists  1 / (k + rank(d))        k = 60 (Cormack et al., 2009)\n\ndoc   q1 rank  q2 rank  q3 rank   RRF\nA     1        3        -         1/61 + 1/63        = 0.0323\nB     2        1        2         1/62 + 1/61 + 1/62 = 0.0487  ← winner\nC     -        2        1         1/62 + 1/61        = 0.0325\n```\n\nB wins because it is consistently good, even though it is #1 in only one list. The constant k damps the dominance of any single top rank.',
      },
      {
        heading: '4. The cost model',
        body:
          'Each technique adds work before the first token of the answer:\n\n| Technique | Extra LLM calls | Extra retrievals | Typical added latency |\n|---|---|---|---|\n| Rewrite | 1 (small model) | 0 | 200–600 ms |\n| Multi-query / RAG-Fusion (m=4) | 1 | m (parallel) | 300–900 ms |\n| HyDE | 1 generation | 0 | 500–2000 ms |\n| Decomposition | 1 (+ maybe m answers) | m | 0.5–5 s |\n\nUse a small fast model (e.g. gpt-4.1-nano/mini, Claude Haiku, Gemini Flash), run retrievals in parallel, cache transformations for repeated questions, and gate the whole thing behind a check of whether it is needed.',
      },
    ],
  },
  animations: [
    {
      title: 'RAG-Fusion: many queries, one fused ranking',
      nodes: [
        { id: 'user', label: 'User question', icon: 'user' },
        { id: 'gen', label: 'Query generator', sub: 'small LLM', icon: 'llm' },
        { id: 'ret', label: 'Retriever', sub: 'parallel searches', icon: 'vector' },
        { id: 'rrf', label: 'RRF fusion', sub: 'Σ 1/(60+rank)', icon: 'chart' },
        { id: 'ans', label: 'Answer LLM', icon: 'llm' },
      ],
      steps: [
        { from: 'user', to: 'gen', label: '"is PTO paid out when I quit?"', detail: 'A short, informal question. The handbook never uses the word "PTO" and talks about "termination" not "quitting".' },
        { from: 'gen', to: 'gen', label: 'Generate 4 reformulations', detail: '"annual leave payout on resignation", "unused holiday entitlement at end of employment", "leave encashment policy", plus the original.' },
        { from: 'gen', to: 'ret', label: 'Run 4 searches in parallel', detail: 'asyncio.gather fires all searches at once, so latency is roughly one search, not four.' },
        { from: 'ret', to: 'rrf', label: '4 ranked lists of 20', detail: 'Each list has different winners. Raw cosine scores are not comparable across queries, which is why fusion uses ranks.' },
        { from: 'rrf', to: 'rrf', label: 'Fuse by reciprocal rank', detail: 'A chunk that appears near the top in three lists beats one that is #1 in only one list. Keep the top 5 fused chunks.' },
        { from: 'rrf', to: 'ans', label: 'Top 5 fused chunks + ORIGINAL question', detail: 'Generation uses the user\'s original wording so the answer addresses what they actually asked.' },
      ],
    },
    {
      title: 'HyDE: search with a fake answer',
      nodes: [
        { id: 'q', label: 'Question', icon: 'user' },
        { id: 'llm', label: 'LLM', sub: 'draft an answer', icon: 'llm' },
        { id: 'emb', label: 'Embed draft', icon: 'brain' },
        { id: 'vdb', label: 'Vector index', icon: 'vector' },
      ],
      steps: [
        { from: 'q', to: 'llm', label: '"why do my pods keep restarting?"', detail: 'The question is short and its embedding sits in "question space".' },
        { from: 'llm', to: 'emb', label: 'Hypothetical passage', detail: '"Pods restart when containers exit or fail liveness probes, commonly due to OOMKilled errors, crash loops or misconfigured probes…" Facts may be imperfect; that is fine.' },
        { from: 'emb', to: 'vdb', label: 'Search with E(passage)', detail: 'The draft looks like a documentation paragraph, so its vector lands near real troubleshooting docs.' },
        { from: 'vdb', to: 'q', label: 'Real chunks about CrashLoopBackOff', detail: 'Only the retrieved real chunks are used for the final answer. The hypothetical passage is discarded.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Rewrite a conversational question into a standalone query',
      language: 'python',
      code: `# uv add openai
from openai import OpenAI

client = OpenAI()
FAST = "gpt-4.1-nano"   # cheap, low-latency model for transformations

REWRITE = """Rewrite the user's latest message as ONE standalone search query for a
company knowledge base. Resolve pronouns using the conversation, keep product names
and numbers exactly, remove greetings and filler. Add common synonyms in parentheses
if the user uses slang or acronyms. Return only the query."""


def rewrite(history: list[dict], message: str) -> str:
    convo = "\\n".join(f'{m["role"]}: {m["content"]}' for m in history[-6:])
    resp = client.chat.completions.create(
        model=FAST,
        temperature=0,
        messages=[
            {"role": "system", "content": REWRITE},
            {"role": "user", "content": f"Conversation:\\n{convo}\\n\\nLatest message: {message}"},
        ],
    )
    return resp.choices[0].message.content.strip()


history = [
    {"role": "user", "content": "How much annual leave do full-time staff get?"},
    {"role": "assistant", "content": "Full-time staff get 24 days per year [leave#1]."},
]
print(rewrite(history, "and contractors? is PTO paid out if they quit"))`,
      explanation:
        'Rewriting is the cheapest, highest-value transformation for chat interfaces: without it, "and contractors?" retrieves nothing useful. Only the last few turns are sent to keep the call small. Always generate the final answer from the **original** message plus history, and use the rewrite only for retrieval.',
      output: 'annual leave entitlement for contractors and payout of unused leave (PTO) on resignation',
    },
    {
      title: 'Multi-query + RAG-Fusion with Reciprocal Rank Fusion',
      language: 'python',
      code: `import asyncio
from collections import defaultdict

from openai import AsyncOpenAI
from pydantic import BaseModel

aclient = AsyncOpenAI()


class Queries(BaseModel):
    queries: list[str]


async def generate_queries(question: str, n: int = 4) -> list[str]:
    resp = await aclient.responses.parse(
        model="gpt-4.1-nano",
        input=[
            {"role": "system", "content": f"Generate {n} diverse search queries that would retrieve "
             "documents answering the question. Use different vocabulary and cover different "
             "interpretations if the question is ambiguous."},
            {"role": "user", "content": question},
        ],
        text_format=Queries,
    )
    return [question] + resp.output_parsed.queries[:n]   # always keep the original


def rrf(ranked_lists: list[list[str]], k: int = 60) -> list[tuple[str, float]]:
    scores: dict[str, float] = defaultdict(float)
    for ranking in ranked_lists:
        for rank, doc_id in enumerate(ranking, start=1):
            scores[doc_id] += 1.0 / (k + rank)
    return sorted(scores.items(), key=lambda x: x[1], reverse=True)


async def rag_fusion(question: str, per_query_k: int = 20, final_k: int = 5) -> list[str]:
    queries = await generate_queries(question)
    # retrieve() is the synchronous retriever from M4.9; run searches in parallel threads
    results = await asyncio.gather(*(asyncio.to_thread(retrieve, q, per_query_k) for q in queries))
    fused = rrf([[h["id"] for h in hits] for hits in results])
    for q in queries:
        print("  query:", q)
    return [doc_id for doc_id, _ in fused[:final_k]]


print(asyncio.run(rag_fusion("is PTO paid out when I quit?")))`,
      explanation:
        'Three details matter: keep the original question in the set (transformations sometimes drift), fuse with **ranks** rather than raw scores (scores from different queries are not comparable), and run searches concurrently so m queries cost about one search of latency. The same `rrf` function also fuses BM25 + dense results for hybrid search.',
      output: "  query: is PTO paid out when I quit?\n  query: payout of unused annual leave on resignation\n  query: holiday entitlement when employment ends\n  query: leave encashment policy for departing employees\n  query: final pay and accrued vacation days\n['leave#7', 'payroll#3', 'leave#8', 'offboarding#2', 'leave#1']",
    },
    {
      title: 'HyDE: retrieve with a hypothetical answer',
      language: 'python',
      code: `import numpy as np

HYDE = """Write a short, factual-sounding passage (80-120 words) from internal company
documentation that would answer the question. Do not mention that it is hypothetical."""


def hyde_retrieve(question: str, k: int = 8) -> list[dict]:
    draft = client.chat.completions.create(
        model=FAST,
        temperature=0.3,
        messages=[{"role": "system", "content": HYDE}, {"role": "user", "content": question}],
    ).choices[0].message.content

    # Embed the draft (optionally average with the question embedding for robustness)
    vecs = client.embeddings.create(model="text-embedding-3-small", input=[draft, question]).data
    v = 0.7 * np.array(vecs[0].embedding) + 0.3 * np.array(vecs[1].embedding)
    v /= np.linalg.norm(v)

    scores = INDEX @ v.astype(np.float32)            # INDEX, CHUNKS from M4.9
    top = np.argsort(scores)[::-1][:k]
    return [{**CHUNKS[i], "score": float(scores[i])} for i in top]


for h in hyde_retrieve("why do my pods keep restarting?")[:3]:
    print(f'{h["score"]:.2f} {h["id"]}')`,
      explanation:
        'The draft is used **only** to build a better search vector and is thrown away. Blending in the question vector (0.3 weight here) is a common hedge against a draft that wanders off-topic. HyDE shines for short questions over long, explanatory documents; it is wasted on keyword lookups like error codes, where BM25 is better.',
      output: '0.62 k8s-troubleshooting#4\n0.58 k8s-troubleshooting#5\n0.51 probes#2',
    },
    {
      title: 'Gate it: only transform when baseline retrieval looks weak',
      language: 'python',
      code: `def smart_retrieve(question: str, history: list[dict], k: int = 5,
                   strong: float = 0.55) -> tuple[list[dict], str]:
    q = rewrite(history, question) if history else question   # rewrite only in conversations
    hits = retrieve(q, k=k)
    if hits and hits[0]["score"] >= strong:                      # baseline is confident: stop here
        return hits, "baseline"
    fused_ids = asyncio.run(rag_fusion(q, final_k=k))             # weak: pay for multi-query
    by_id = {c["id"]: c for c in CHUNKS}
    return [by_id[i] for i in fused_ids], "rag-fusion"


hits, path = smart_retrieve("How many days of annual leave do I get?", history=[])
print(path, [h["id"] for h in hits])
hits, path = smart_retrieve("is PTO paid out when I quit?", history=[])
print(path, [h["id"] for h in hits])`,
      explanation:
        'Most queries in a healthy system are easy. A confidence gate (top cosine or, better, top reranker score) lets easy queries skip the extra calls while hard ones get RAG-Fusion. Calibrate the threshold on your golden set and log which path each query took so you can see how often the expensive path fires.',
      output: "baseline ['leave#1', 'leave#2', 'leave#4', 'payroll#1', 'leave#3']\nrag-fusion ['leave#7', 'payroll#3', 'leave#8', 'offboarding#2', 'leave#1']",
    },
  ],
  gotchas: [
    { title: 'Answering the rewritten question', body: 'A rewrite can subtly change intent ("cancel" → "refund"). Use transformed queries for retrieval only; generate the answer from the original question and conversation.' },
    { title: 'Fusing raw scores', body: 'Cosine scores from different queries (or BM25 vs dense) live on different scales. Summing them lets one list dominate. Use RRF or normalise carefully.' },
    { title: 'HyDE on factual lookups', body: 'For "error E1234" or a product SKU, the LLM will invent a plausible but wrong passage and pull retrieval away from the exact match. Use BM25/hybrid for identifiers.' },
    { title: 'Serial calls', body: 'Running 5 searches one after another multiplies latency. Use async/threads so multi-query costs roughly one search.' },
    { title: 'Transforming every query', body: 'If baseline recall is already high, transformation adds cost and latency and can even lower precision by retrieving tangential chunks. Gate it and measure.' },
  ],
  productionReality:
    '**What breaks:** query generators that drift off-topic for domain jargon, rewrites that drop critical constraints (dates, versions, "not"), latency spikes when the small model is rate-limited, and costs that quietly double because every query takes the expensive path.\n\n**What to watch:** log the original and transformed queries side by side, the path taken (baseline vs fused), per-stage latency and tokens. Review a sample of rewrites weekly; bad rewrites are easy to spot by eye. Track recall@k on the golden set for both paths.',
  tradeoffs: [
    { option: 'Rewrite (standalone query)', pros: 'Cheap, essential for chat, removes noise', cons: 'Can drop or alter constraints', useWhen: 'Any multi-turn conversational RAG' },
    { option: 'Multi-query / RAG-Fusion', pros: 'Big recall gains on vague or mismatched vocabulary', cons: 'Extra LLM call + m searches, more candidates to rerank', useWhen: 'Ambiguous, poorly phrased or multi-faceted questions' },
    { option: 'HyDE', pros: 'Bridges question/answer embedding gap', cons: 'Slowest; can hallucinate retrieval off-course', useWhen: 'Short questions over long explanatory docs, zero-shot domains' },
    { option: 'Decomposition', pros: 'Handles comparisons and multi-part questions', cons: 'Many calls; needs answer synthesis', useWhen: '"Compare X and Y", multi-hop questions' },
    { option: 'No transformation', pros: 'Fastest, simplest', cons: 'Fails on vague or conversational input', useWhen: 'Baseline recall is already high' },
  ],
  interview: [
    { level: 'basic', q: 'Why is the user\'s question not always the best retrieval query?', a: 'Users write conversationally: pronouns that refer to earlier turns, their own vocabulary instead of the documents\', several questions in one, typos and filler. Embeddings of a short question also sit in a different region than embeddings of long answer passages. A transformation step turns the message into queries that match how the knowledge base is written.' },
    { level: 'basic', q: 'What is HyDE?', a: 'Hypothetical Document Embeddings. Instead of embedding the question, you ask an LLM to write a passage that would answer it, embed that passage, and use it to search. The passage resembles real documents, so it lands closer to them in embedding space. The fake passage is never shown to the user, only the real retrieved chunks are used for the answer.' },
    { level: 'basic', q: 'Explain Reciprocal Rank Fusion.', a: 'A way to merge several ranked lists using only positions: each document gets the sum over lists of 1/(k + rank), with k usually 60. Documents that rank well across many lists win. It needs no score normalisation, which is why it is used for both RAG-Fusion and hybrid BM25 + dense search.' },
    { level: 'intermediate', q: 'How does RAG-Fusion differ from plain multi-query retrieval?', a: 'Plain multi-query often just unions the results and dedupes. RAG-Fusion fuses the ranked lists with RRF so documents that consistently appear near the top across reformulations get prioritised, and then sends the top fused chunks to the LLM. The fusion step is what turns more recall into good ordering.' },
    { level: 'intermediate', q: 'In a chatbot, the follow-up "what about the premium tier?" retrieves garbage. Fix it.', a: 'Add a condense/rewrite step: send the last few turns plus the new message to a small LLM and ask for a standalone search query, e.g. "refund policy for the premium tier annual plan". Retrieve with that, but answer with the original message plus history. Log original and rewritten queries to review rewrite quality.' },
    { level: 'intermediate', q: 'What does query transformation cost and how do you keep it under control?', a: 'An extra LLM call (and for multi-query, several searches) before retrieval, typically 200 ms to 2 s and some tokens per query. Control: use a small fast model, cap the number of generated queries, run searches in parallel, cache transformations of frequent questions, and gate transformation behind a confidence check so easy queries skip it.' },
    { level: 'intermediate', q: 'How would you handle an ambiguous question like "how do I set up Python?"', a: 'Generate queries for the plausible interpretations (installing Python, creating a virtual environment with uv, configuring the IDE), retrieve for each and fuse. At generation time either answer the most likely interpretation and mention the others, or ask a clarifying question if the interpretations lead to very different answers. Multi-query retrieval makes sure the evidence for each interpretation is at least available.' },
    { level: 'advanced', q: 'You added RAG-Fusion and recall@20 rose from 0.78 to 0.90, but answer faithfulness dropped. What happened?', a: 'More diverse queries bring in more tangential chunks; if the top fused set now contains loosely related material, the generator gets distracted or blends sources. Also some generated queries may have drifted off-intent. Fixes: rerank the fused candidates against the original question before sending top-k, reduce the number of generated queries or constrain the prompt, keep final k small, and check rewrites for drift. Always evaluate end to end, not just recall.' },
    { level: 'advanced', q: 'When would HyDE hurt retrieval?', a: 'When the LLM lacks domain knowledge and writes a confident but wrong passage, pulling the search towards the wrong topic; for identifier lookups (error codes, SKUs, names) where exact match matters; and when documents are short and keyword-heavy so question and document embeddings are already close. Mitigations: blend the question embedding with the draft, combine HyDE with BM25, or only use HyDE when the baseline is weak.' },
    { level: 'advanced', q: 'Design query handling for a support bot with a 1.5 s end-to-end latency budget.', a: 'Always: rewrite only if there is conversation history, using a nano-size model with a 300 ms timeout and fallback to the raw message. Retrieve with hybrid search and rerank. If the top reranker score is below a calibrated threshold, trigger a 3-query RAG-Fusion in parallel (one extra fast LLM call), re-rerank, and if it is still weak, abstain. Cache rewrites and fusions keyed by normalised query. Track what fraction of traffic takes the expensive path and its latency.' },
  ],
  quiz: [
    { q: 'In RRF with k=60, which document ranks highest? A: ranks (1, -, -), B: ranks (3, 2, 4)', options: ['A, because it was #1 once', 'B, because it appears consistently in all lists', 'They tie', 'Cannot be computed without scores'], answer: 1, explain: 'A: 1/61 ≈ 0.0164. B: 1/63 + 1/62 + 1/64 ≈ 0.0476. Consistency wins.' },
    { q: 'What does HyDE embed for retrieval?', options: ['The original question', 'A hypothetical answer passage generated by an LLM', 'The top retrieved chunk', 'The system prompt'], answer: 1, explain: 'The draft answer resembles real documents, improving nearest-neighbour search.' },
    { q: 'Which is the most important transformation for multi-turn chat?', options: ['HyDE', 'Rewriting the message into a standalone query', 'Step-back prompting', 'Translation'], answer: 1, explain: 'Without resolving references like "what about it?", retrieval has nothing to match.' },
    { q: 'Why fuse by rank instead of summing similarity scores?', options: ['Ranks are faster to compute', 'Scores from different queries/retrievers are not on comparable scales', 'RRF needs no retrieval', 'Scores are always identical'], answer: 1, explain: 'Rank-based fusion avoids one list dominating due to its score scale.' },
    { q: 'Which generated text should the final answer be based on?', options: ['The HyDE passage', 'The rewritten query only', 'The retrieved real chunks, answering the original question', 'The query generator output'], answer: 2, explain: 'Transformations are for retrieval; answers must be grounded in real chunks and address what the user asked.' },
    { q: 'Baseline recall@5 is 0.96 on your golden set. Adding multi-query is likely to…', options: ['Greatly improve answers', 'Add cost and latency for little gain', 'Reduce cost', 'Fix generation failures'], answer: 1, explain: 'When baseline retrieval already works, transformation mostly adds overhead.' },
  ],
  cheatsheet: [
    { k: 'Rewrite', v: 'history + message → standalone query (retrieval only)' },
    { k: 'Expansion', v: 'add synonyms/acronyms: "PTO (annual leave, vacation)"' },
    { k: 'Multi-query', v: 'm=3–5 reformulations, keep the original, search in parallel' },
    { k: 'HyDE', v: 'embed an LLM-written answer passage, search with it, discard it' },
    { k: 'RAG-Fusion', v: 'multi-query → per-query ranked lists → RRF → top-k' },
    { k: 'RRF', v: 'score = Σ 1/(60 + rank); rank-based, scale-free' },
    { k: 'Decomposition', v: 'split comparisons / multi-part questions into sub-queries' },
    { k: 'Cost', v: '+1 small LLM call (+m searches) ≈ +0.2–2 s per query' },
    { k: 'Gate', v: 'skip transformation when top retrieval/rerank score is strong' },
    { k: 'After fusion', v: 'rerank against the ORIGINAL question before generating' },
  ],
  commonWrongAnswers: [
    { wrong: '"HyDE is a way to make the LLM answer without retrieval."', right: 'The hypothetical answer is only used to search; the final answer still comes from real retrieved chunks.' },
    { wrong: '"Multi-query always improves RAG."', right: 'It raises recall but adds cost and can add noise; it helps on hard queries and is wasteful on easy ones.' },
    { wrong: '"RRF averages the similarity scores."', right: 'RRF ignores scores and sums 1/(k + rank) across lists.' },
  ],
  topicNotes: {
    'Why the user question is a poor query':
      'Real questions are conversational ("what about that one?"), use different words than the documents ("PTO" vs "annual leave"), bundle several asks, and are short while chunks are long. All of this lowers retrieval recall even when the answer is in the corpus.',
    'Rewriting, expansion, multi-query & HyDE':
      '**Rewriting** produces one clean standalone query; **expansion** adds synonyms and acronyms; **multi-query** generates several reformulations and merges results; **HyDE** embeds an LLM-written hypothetical answer instead of the question. Use transformed queries for retrieval only, never as the question you answer.',
    'RAG-Fusion':
      'Generate several queries, retrieve a ranked list for each, and combine them with Reciprocal Rank Fusion, then send the top fused chunks to the LLM.\n\n```python\nscore[d] += 1 / (60 + rank)   # for every list d appears in\n```',
    'Handling ambiguous questions':
      'For ambiguous or multi-faceted questions, generate one query per interpretation or facet so evidence for each is retrieved, fuse the results, and let the generator answer the likely meaning while mentioning alternatives, or ask a clarifying question when answers would differ a lot.',
    'The extra calls it costs':
      'Each transformation adds an LLM call (and possibly several searches) before retrieval: roughly 0.2–2 s and extra tokens. Use small fast models, parallel searches, caching and timeouts with fallback to the raw query.',
    'When to skip transformation':
      'If baseline recall is already high, or the query is a precise identifier lookup, skip it. Gate transformation on a confidence signal such as the top reranker score, and measure recall and latency for both paths on your golden set.',
  },
  videos: [
    { id: 'pJdMxwXBsk0', topic: 'Rewriting, expansion, multi-query & HyDE', note: 'CampusX retrievers video, including LangChain\'s MultiQueryRetriever for generating multiple query variants.' },
  ],
  practice: {
    title: 'Fix hard queries with transformation, then justify the cost',
    steps: [
      'From your golden set, pick the 10 questions where baseline retrieval fails (gold chunk not in top-5).',
      'Implement rewrite, multi-query + RRF and HyDE as separate functions.',
      'Measure recall@5 for each technique on the hard 10 and on the full set.',
      'Record added latency and tokens per query for each technique.',
      'Add a confidence gate and report what share of queries took the expensive path and the overall recall/latency.',
    ],
    stretch: ['Add a reranker after RAG-Fusion and compare faithfulness with and without it.', 'Implement decomposition for comparison questions ("X vs Y") and fuse sub-query results.'],
  },
};
