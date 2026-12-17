export default {
  summary:
    'The map of RAG architectures beyond retrieve-and-stuff: Naive → Advanced → adaptive/self-correcting RAG, Self-RAG, Corrective RAG, Adaptive RAG, iterative and multi-hop RAG, and Graph RAG, with working LangGraph/Python sketches and a framework for choosing by failure mode instead of novelty.',
  difficulty: 'advanced',
  estMinutes: 150,
  whyInterviewersAsk: [
    'Senior RAG interviews ask "what would you do when baseline RAG is not enough?" and expect named patterns with trade-offs.',
    'CRAG, Self-RAG and Graph RAG are on many job descriptions; interviewers check whether you know what each actually does.',
    'The best signal is choosing an architecture from a diagnosed failure mode, with a cost/latency estimate.',
    'Agentic RAG (LangGraph loops) is the bridge from RAG to agents in later levels.',
  ],
  keyTerms: [
    { term: 'Naive RAG', definition: 'Single-shot: embed query, retrieve top-k, stuff into prompt, generate. No pre- or post-retrieval processing.' },
    { term: 'Advanced RAG', definition: 'Naive RAG plus pre-retrieval (query rewriting, routing) and post-retrieval (reranking, compression) improvements, still a fixed pipeline.' },
    { term: 'Modular / adaptive RAG', definition: 'Pipelines with decisions and loops: whether to retrieve, which retriever, whether to retry. Usually built as a graph (LangGraph).' },
    { term: 'Self-RAG', definition: 'A model that decides when to retrieve and critiques both the retrieved passages and its own output using reflection tokens (Asai et al., 2023).' },
    { term: 'CRAG', definition: 'Corrective RAG: a retrieval evaluator grades results as correct, ambiguous or incorrect and triggers refinement or web search (Yan et al., 2024).' },
    { term: 'Adaptive RAG', definition: 'A query-complexity classifier routes each question to no retrieval, single-step retrieval or multi-step retrieval (Jeong et al., 2024).' },
    { term: 'Multi-hop question', definition: 'A question whose answer requires combining facts found in different documents, e.g. "Where was the CEO of the company that acquired X born?"' },
    { term: 'Graph RAG', definition: 'Extract entities and relationships into a knowledge graph, cluster it into communities with summaries, and retrieve over graph structure (e.g. Microsoft GraphRAG).' },
  ],
  concept: {
    analogy:
      'Compare three **research assistants**. The *naive* one runs one search, prints the top five pages and writes a summary no matter what came back. The *advanced* one rephrases your question first and sorts the pages by usefulness. The *adaptive* one thinks: "do I even need to search? These results look off, let me search the web instead. I found who acquired the company, now I need a second search for the CEO. Does my draft actually match the sources?" More capable, but slower and more expensive per question.',
    plain:
      'Every advanced RAG pattern adds **a decision or a loop** to the basic pipeline: decide whether to retrieve, grade what came back and fix it, retrieve again with what you learned, or use a graph to connect facts. Each one targets a specific way that baseline RAG fails. If your system does not fail in that way, the pattern only adds latency and cost.',
    precise:
      'The progression (Gao et al., 2023 survey) is: **Naive RAG** (index → retrieve → generate), **Advanced RAG** (adds pre-retrieval query optimisation and post-retrieval reranking/compression), and **Modular RAG**, where retrieval, grading, routing, rewriting and generation are composable modules connected by conditional control flow. Self-RAG, CRAG and Adaptive RAG are specific control policies over that flow; iterative and multi-hop RAG interleave retrieval with reasoning (IRCoT, FLARE); Graph RAG changes the *index* from flat chunks to an entity-relation graph with hierarchical community summaries.',
    internals: [
      {
        heading: '1. Self-RAG',
        body:
          'Asai et al. (2023) fine-tuned an LM to emit **reflection tokens**:\n\n| Token | Question it answers |\n|---|---|\n| `[Retrieve]` | Do I need to retrieve for the next segment? |\n| `[IsREL]` | Is this passage relevant to the question? |\n| `[IsSUP]` | Is my generated segment supported by the passage? |\n| `[IsUSE]` | Is the response useful overall? |\n\nThe model generates candidates per passage and picks the best by these critique scores. In practice most teams **approximate** Self-RAG with an off-the-shelf LLM and LangGraph nodes: a relevance grader on retrieved docs, a hallucination grader on the answer, and an answer-usefulness grader, looping back to retrieve or regenerate.',
      },
      {
        heading: '2. CRAG (Corrective RAG)',
        body:
          'Yan et al. (2024) add a lightweight **retrieval evaluator** (a fine-tuned T5 in the paper) that scores retrieved documents and returns one of three actions:\n\n- **Correct** → *knowledge refinement*: split docs into "strips", keep only relevant strips, recompose.\n- **Incorrect** → discard and **web search** with a rewritten query.\n- **Ambiguous** → combine refined internal knowledge with web results.\n\nIt directly targets the "retrieval returned junk and the model answered anyway" failure. Production versions use an LLM grader with structured output and either web search or a secondary internal index as the fallback.',
      },
      {
        heading: '3. Adaptive, iterative and multi-hop RAG',
        body:
          '**Adaptive RAG** (Jeong et al., 2024) trains a small classifier to predict query complexity: A = answer without retrieval, B = single-step RAG, C = multi-step iterative RAG. Easy queries become cheap, hard queries get more effort.\n\n**Iterative RAG** loops: retrieve → generate partial reasoning → retrieve again using what was learned, until a sufficiency check passes or a hop budget is hit. IRCoT interleaves retrieval with chain-of-thought steps; FLARE retrieves when the model is about to generate low-confidence tokens.\n\n**Multi-hop RAG** is the problem those loops solve: the second query depends on the first answer ("acquirer of X" → "CEO of that acquirer"). Single-shot similarity search rarely finds the second document because the question never mentions it.',
      },
      {
        heading: '4. Graph RAG',
        body:
          'Microsoft GraphRAG (Edge et al., 2024) builds the index with an LLM:\n\n1. Extract **entities** and **relationships** (with descriptions) from every chunk.\n2. Build a graph and detect **communities** hierarchically (Leiden algorithm).\n3. Generate a **summary report per community**.\n4. Query in **local** mode (start from entities in the question, walk neighbours, gather linked chunks) or **global** mode (map-reduce over community summaries for corpus-wide questions such as "what are the main themes?").\n\nIt shines for global, sense-making questions and highly connected entity data. It is expensive to index (many LLM calls per chunk), harder to update incrementally, and overkill for "what does section 4.2 say?". Lighter variants (LazyGraphRAG, LightRAG, Neo4j + vector hybrids) reduce indexing cost.',
      },
      {
        heading: '5. Choosing by failure mode',
        body:
          '| Observed failure | Pattern that targets it |\n|---|---|\n| Retrieved chunks often irrelevant, model answers anyway | CRAG (grade → correct / fallback) |\n| Answers not supported by retrieved docs | Self-RAG-style hallucination grader + regenerate |\n| Many queries need no retrieval, or need very different effort | Adaptive RAG router |\n| Questions need facts from 2+ linked documents | Iterative / multi-hop RAG |\n| Corpus-wide "themes / overall" questions, dense entity relationships | Graph RAG |\n| Vocabulary mismatch, vague questions | Query transformation (M4.11), not a new architecture |\n| Right chunk retrieved but ranked low | Reranking (M4.10) |\n\nAlways try the cheapest fix that addresses the diagnosed failure, and measure on the same golden set.',
      },
    ],
  },
  animations: [
    {
      title: 'Corrective RAG with a self-check (LangGraph)',
      nodes: [
        { id: 'q', label: 'Question', icon: 'user' },
        { id: 'ret', label: 'Retrieve', sub: 'internal index', icon: 'vector' },
        { id: 'grade', label: 'Grade docs', sub: 'LLM evaluator', icon: 'eye' },
        { id: 'web', label: 'Rewrite + web search', sub: 'fallback', icon: 'tool' },
        { id: 'gen', label: 'Generate', icon: 'llm' },
        { id: 'check', label: 'Support check', sub: 'Self-RAG style', icon: 'shield' },
      ],
      steps: [
        { from: 'q', to: 'ret', label: '"What changed in the 2026 travel policy?"', detail: 'Normal retrieval over the internal index returns 5 chunks.' },
        { from: 'ret', to: 'grade', label: '5 chunks', detail: 'An LLM grader with structured output labels each chunk relevant / not relevant to the question.' },
        { from: 'grade', to: 'grade', label: 'Verdict: ambiguous (1 of 5 relevant)', detail: 'All relevant → correct. None → incorrect. Some → ambiguous. Here only the 2025 policy matched; the 2026 change is missing.' },
        { from: 'grade', to: 'web', label: 'Not enough: corrective retrieval', detail: 'The question is rewritten for search and sent to a fallback source (web search, or a second index such as the policy changelog).' },
        { from: 'web', to: 'gen', label: 'Relevant internal + fallback docs', detail: 'The generator receives only graded-relevant evidence, with source labels.' },
        { from: 'gen', to: 'check', label: 'Draft answer', detail: 'A grader checks whether every claim is supported by the evidence (the IsSUP idea from Self-RAG).' },
        { from: 'check', to: 'gen', label: 'Unsupported → regenerate (max 2)', detail: 'If the check fails, regenerate with stricter instructions. A loop budget prevents infinite retries; after it, abstain.' },
        { from: 'check', to: 'q', label: 'Supported answer + sources', detail: 'Cost: ~3–5 LLM calls instead of 1. Worth it only if baseline often answered from junk.' },
      ],
    },
    {
      title: 'Multi-hop RAG: the second query depends on the first answer',
      nodes: [
        { id: 'q', label: 'Question', icon: 'user' },
        { id: 'plan', label: 'Planner LLM', icon: 'agent' },
        { id: 'ret', label: 'Retriever', icon: 'vector' },
        { id: 'ans', label: 'Final answer', icon: 'llm' },
      ],
      steps: [
        { from: 'q', to: 'plan', label: '"Where is the HQ of the company that acquired Loom?"', detail: 'No single chunk contains both "Loom" and the acquirer\'s HQ.' },
        { from: 'plan', to: 'ret', label: 'Hop 1: "who acquired Loom?"', detail: 'The planner issues the first sub-query.' },
        { from: 'ret', to: 'plan', label: '"Atlassian acquired Loom (2023)"', detail: 'Evidence for hop 1 is added to the scratchpad.' },
        { from: 'plan', to: 'ret', label: 'Hop 2: "Atlassian headquarters"', detail: 'The second query uses the entity discovered in hop 1. Plain similarity search on the original question would rarely find this chunk.' },
        { from: 'ret', to: 'plan', label: '"Atlassian is headquartered in Sydney…"', detail: 'A sufficiency check asks: is there now enough evidence to answer? Yes, so stop (hop budget = 3).' },
        { from: 'plan', to: 'ans', label: 'Answer with both citations', detail: 'The final answer cites the hop-1 and hop-2 chunks, so the reasoning chain is auditable.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Corrective RAG + support check as a LangGraph state machine',
      language: 'python',
      code: `# uv add langgraph openai pydantic tavily-python   (export OPENAI_API_KEY, TAVILY_API_KEY)
from typing import Literal, TypedDict

from langgraph.graph import END, START, StateGraph
from openai import OpenAI
from pydantic import BaseModel
from tavily import TavilyClient

llm = OpenAI()
tavily = TavilyClient()
MODEL = "gpt-4.1-mini"


class Grade(BaseModel):
    relevant: bool


class State(TypedDict, total=False):
    question: str
    docs: list[dict]          # {"id", "text"}
    verdict: str              # correct | ambiguous | incorrect
    answer: str
    tries: int


def ask_bool(prompt: str) -> bool:
    r = llm.responses.parse(model=MODEL, input=prompt, text_format=Grade, temperature=0)
    return r.output_parsed.relevant


def retrieve_node(s: State) -> State:
    return {"docs": retrieve(s["question"], k=5), "tries": 0}          # retrieve() from M4.9


def grade_node(s: State) -> State:
    keep = [d for d in s["docs"]
            if ask_bool(f"Question: {s['question']}\\nDocument: {d['text']}\\n"
                        "Does the document contain information that helps answer the question?")]
    verdict = "correct" if len(keep) == len(s["docs"]) else "incorrect" if not keep else "ambiguous"
    return {"docs": keep, "verdict": verdict}


def web_node(s: State) -> State:
    res = tavily.search(s["question"], max_results=3)
    web = [{"id": r["url"], "text": r["content"]} for r in res["results"]]
    return {"docs": s["docs"] + web}


def generate_node(s: State) -> State:
    ctx = "\\n".join(f'[{d["id"]}] {d["text"]}' for d in s["docs"])
    r = llm.responses.create(model=MODEL, temperature=0, input=[
        {"role": "system", "content": "Answer only from the context, cite [ids], say if unknown."},
        {"role": "user", "content": f"Context:\\n{ctx}\\n\\nQuestion: {s['question']}"}])
    return {"answer": r.output_text, "tries": s.get("tries", 0) + 1}


def after_grade(s: State) -> Literal["generate", "web"]:
    return "generate" if s["verdict"] == "correct" else "web"


def after_generate(s: State) -> Literal["generate", "__end__"]:
    ctx = "\\n".join(d["text"] for d in s["docs"])
    supported = ask_bool(f"Facts:\\n{ctx}\\n\\nAnswer: {s['answer']}\\n"
                         "Is every claim in the answer supported by the facts?")
    return END if supported or s["tries"] >= 2 else "generate"


g = StateGraph(State)
g.add_node("retrieve", retrieve_node)
g.add_node("grade", grade_node)
g.add_node("web", web_node)
g.add_node("generate", generate_node)
g.add_edge(START, "retrieve")
g.add_edge("retrieve", "grade")
g.add_conditional_edges("grade", after_grade, {"generate": "generate", "web": "web"})
g.add_edge("web", "generate")
g.add_conditional_edges("generate", after_generate, {"generate": "generate", END: END})
app = g.compile()

out = app.invoke({"question": "What changed in the 2026 travel policy?"})
print(out["verdict"], "|", out["answer"])`,
      explanation:
        'This is the common production approximation of CRAG + Self-RAG: an LLM **document grader** decides between using internal evidence and a corrective fallback, and an LLM **support grader** decides whether to regenerate. The `tries` budget is essential; without it a stubborn grader loops forever. Grade documents in parallel (or in one batched call) in real systems, since one call per chunk adds latency.',
      output: 'ambiguous | The 2026 policy raises the daily hotel cap to €180 and requires economy class on flights under 6 hours [https://intranet.example.com/travel-2026].',
    },
    {
      title: 'Adaptive RAG: route by query complexity',
      language: 'python',
      code: `from typing import Literal

from pydantic import BaseModel


class Route(BaseModel):
    strategy: Literal["no_retrieval", "single_step", "multi_hop"]
    reason: str


ROUTER = """Classify how to answer the user's question about our company:
- no_retrieval: greetings, general knowledge, or transforming text the user provided
- single_step: one fact or passage from company documents answers it
- multi_hop: needs combining facts from several documents or a chain of lookups"""


def route(question: str) -> Route:
    r = llm.responses.parse(model="gpt-4.1-nano", temperature=0, text_format=Route,
                            input=[{"role": "system", "content": ROUTER},
                                   {"role": "user", "content": question}])
    return r.output_parsed


def adaptive_answer(question: str) -> str:
    plan = route(question)
    print(f"[{plan.strategy}] {plan.reason}")
    if plan.strategy == "no_retrieval":
        return llm.responses.create(model=MODEL, input=question).output_text
    if plan.strategy == "single_step":
        return app.invoke({"question": question})["answer"]      # CRAG graph above
    return multi_hop_answer(question)                              # next example


for q in ["Rewrite this sentence more politely: send me the file now",
          "How many leave days do I get?",
          "Which manager approves expenses for the team that owns the billing service?"]:
    adaptive_answer(q)`,
      explanation:
        'The paper trains a small classifier on labelled complexity; a fast LLM with a constrained `Literal` output is a practical stand-in. Measure the router itself: misrouting a multi-hop question to `no_retrieval` produces a confident hallucination. Log the chosen route per request so you can see the traffic mix and cost.',
      output: '[no_retrieval] The user supplied the text and wants it transformed.\n[single_step] A single HR policy passage answers this.\n[multi_hop] Requires finding the owning team, then its manager, then the approval rule.',
    },
    {
      title: 'Iterative multi-hop RAG with a hop budget',
      language: 'python',
      code: `class Step(BaseModel):
    enough: bool
    next_query: str | None = None


PLANNER = """You are answering a question by searching a knowledge base step by step.
Given the question and the evidence gathered so far, decide whether the evidence is
enough to answer. If not, write the single next search query (use entities you have
discovered, e.g. names found in earlier evidence)."""


def multi_hop_answer(question: str, max_hops: int = 3) -> str:
    evidence: list[dict] = []
    query = question
    for hop in range(1, max_hops + 1):
        new = [h for h in retrieve(query, k=3) if h["id"] not in {e["id"] for e in evidence}]
        evidence += new
        notes = "\\n".join(f'[{e["id"]}] {e["text"]}' for e in evidence)
        step = llm.responses.parse(model=MODEL, temperature=0, text_format=Step, input=[
            {"role": "system", "content": PLANNER},
            {"role": "user", "content": f"Question: {question}\\n\\nEvidence:\\n{notes}"}]).output_parsed
        print(f"hop {hop}: query={query!r} enough={step.enough}")
        if step.enough or not step.next_query:
            break
        query = step.next_query

    notes = "\\n".join(f'[{e["id"]}] {e["text"]}' for e in evidence)
    return llm.responses.create(model=MODEL, temperature=0, input=[
        {"role": "system", "content": "Answer from the evidence only, cite [ids] for each step "
                                      "of the reasoning, and say what is missing if unsure."},
        {"role": "user", "content": f"Evidence:\\n{notes}\\n\\nQuestion: {question}"}]).output_text


print(multi_hop_answer("Which manager approves expenses for the team that owns the billing service?"))`,
      explanation:
        'Each hop asks the model to judge sufficiency and propose the next query using entities it has discovered: that is what makes the second search possible. The `max_hops` budget bounds cost and latency (each hop ≈ one retrieval + one LLM call). Citing every hop keeps the reasoning chain auditable.',
      output: "hop 1: query='Which manager approves expenses for the team that owns the billing service?' enough=False\nhop 2: query='Payments Platform team manager' enough=False\nhop 3: query='expense approval rules for engineering managers' enough=True\nThe billing service is owned by the Payments Platform team [services#12], managed by Priya Nair [org#4]. Engineering managers approve expenses up to €5,000 [expenses#3], so Priya Nair approves them.",
    },
    {
      title: 'Graph RAG with Microsoft GraphRAG (CLI)',
      language: 'bash',
      code: `# Install and scaffold a project
uv tool install graphrag            # or: pip install graphrag
mkdir -p ragtest/input
cp corpus/*.txt ragtest/input/      # plain-text documents
graphrag init --root ./ragtest      # creates settings.yaml, prompts/ and .env
# put your key in ragtest/.env  ->  GRAPHRAG_API_KEY=sk-...
# (optional) edit settings.yaml to choose the chat and embedding models

# Build the graph: entity/relationship extraction, communities, community reports
graphrag index --root ./ragtest

# Global search: map-reduce over community summaries (corpus-wide questions)
graphrag query --root ./ragtest --method global \\
  --query "What are the main risks discussed across these reports?"

# Local search: start from entities in the question and walk the graph
graphrag query --root ./ragtest --method local \\
  --query "Which suppliers are connected to the Hamburg plant outage?"`,
      explanation:
        'Indexing is the expensive part: it calls the LLM for every chunk to extract entities and relations and again for every community report, so try it on a small sample first and estimate cost. **Global** search answers "overall themes" questions that vector RAG cannot (no single chunk contains the answer); **local** search answers entity-centred, relationship-heavy questions. For simple lookups, plain vector RAG is cheaper and usually as good.',
      output: 'SUCCESS: Global Search Response:\nAcross the reports, three risk clusters dominate: supplier concentration in Eastern Europe [Data: Reports (12, 31)], energy price volatility [Data: Reports (4, 9, 22)] and ...',
    },
  ],
  gotchas: [
    { title: 'Advanced RAG for a chunking problem', body: 'If the right passage is split across two chunks, CRAG and Self-RAG will just grade and retry forever. Diagnose the failure first; most fixes are in ingestion, hybrid search or reranking.' },
    { title: 'Unbounded loops', body: 'Graders disagree with themselves. Every loop (regenerate, re-retrieve, next hop) needs a hard budget and a defined fallback (abstain or best-effort answer).' },
    { title: 'Grader cost explosion', body: 'One LLM call per retrieved chunk per attempt quickly turns 1 call into 15. Batch grading in one call, use a small model, or use a reranker score as the grader.' },
    { title: 'Web fallback leaks or pollutes', body: 'CRAG\'s web search can send internal questions to a public API and mix untrusted web content with company policy. Use an internal fallback index or a domain allow-list, and label sources.' },
    { title: 'Graph RAG freshness', body: 'GraphRAG indexes are expensive to rebuild. A corpus that changes daily needs incremental update support or a hybrid where the graph covers stable knowledge and vector RAG covers fresh documents.' },
  ],
  productionReality:
    '**Typical outcomes:** adaptive pipelines improve hard-question accuracy but increase p95 latency 2–5× and make cost per query variable, which surprises finance. Graders become a new failure point (false "irrelevant" verdicts trigger needless web searches). Graph RAG indexing bills can be large, and extraction quality depends heavily on the extraction prompt and model.\n\n**How to operate:** trace every node (LangSmith, Langfuse or OpenTelemetry), record the path each query took, cap loops, set per-request token budgets, and compare every variant against the baseline on the same golden set for quality, p50/p95 latency and cost per 1,000 queries.',
  tradeoffs: [
    { option: 'Advanced RAG (rewrite + hybrid + rerank)', pros: 'Big wins, predictable latency, simple to operate', cons: 'No recovery when retrieval fails', useWhen: 'Default upgrade over naive RAG' },
    { option: 'CRAG', pros: 'Recovers from bad retrieval, fewer answers from junk', cons: 'Grader calls, fallback source needed', useWhen: 'Frequent irrelevant retrieval; questions that may be outside the corpus' },
    { option: 'Self-RAG-style reflection', pros: 'Catches unsupported answers before users see them', cons: 'Extra generation + grading loops', useWhen: 'High-stakes answers where faithfulness is the main issue' },
    { option: 'Adaptive RAG router', pros: 'Cheap path for easy queries, effort where needed', cons: 'Router mistakes are silent and costly', useWhen: 'Mixed traffic: chit-chat, simple lookups and complex questions' },
    { option: 'Iterative / multi-hop', pros: 'Answers questions that single-shot retrieval cannot', cons: 'Latency grows per hop, error compounding', useWhen: 'Questions chain across documents/entities' },
    { option: 'Graph RAG', pros: 'Global "themes" answers, relationship reasoning', cons: 'Expensive indexing, hard updates, complex', useWhen: 'Connected entity data, corpus-wide sense-making questions' },
  ],
  interview: [
    { level: 'basic', q: 'What is the difference between naive, advanced and modular RAG?', a: 'Naive RAG is a fixed retrieve-then-generate pipeline. Advanced RAG keeps the fixed pipeline but adds pre-retrieval steps (query rewriting, routing) and post-retrieval steps (reranking, compression). Modular or adaptive RAG adds decisions and loops: whether to retrieve, grading results, retrying with a different strategy, multi-step retrieval. It is usually implemented as a graph of nodes, for example in LangGraph.' },
    { level: 'basic', q: 'Explain Corrective RAG.', a: 'CRAG adds a retrieval evaluator after retrieval. If documents are graded correct, it refines them, keeping only the relevant parts. If incorrect, it discards them, rewrites the query and uses web search. If ambiguous, it combines both. It targets the failure where the retriever returns irrelevant documents and the generator answers from them anyway.' },
    { level: 'intermediate', q: 'What is Self-RAG and how do people implement it without the fine-tuned model?', a: 'Self-RAG trains a model to emit reflection tokens: whether to retrieve, whether each passage is relevant, whether its output is supported, and whether it is useful, and to select outputs by those critiques. Without the fine-tuned model, teams approximate it with LLM graders in a LangGraph loop: grade retrieved docs, generate, grade the answer for hallucination and usefulness, and loop back to re-retrieve or regenerate with a retry budget.' },
    { level: 'intermediate', q: 'What problem does Adaptive RAG solve?', a: 'Not all queries need the same effort. A router classifies query complexity: answer directly with no retrieval, do single-step RAG, or do multi-step iterative RAG. That reduces cost and latency for easy queries while giving hard ones more retrieval. The risk is misrouting, so the router must be evaluated like any classifier.' },
    { level: 'intermediate', q: 'Why does single-shot RAG fail on multi-hop questions, and how do you fix it?', a: 'The second piece of evidence is about an entity that the question does not mention, for example the acquirer\'s HQ when the question names only the acquired company, so similarity search on the question cannot find it. Fix with iterative retrieval: decompose or plan, retrieve for hop one, extract the bridging entity, issue a new query, check sufficiency, and stop within a hop budget. Cite each hop.' },
    { level: 'intermediate', q: 'How does Microsoft GraphRAG work?', a: 'At indexing time an LLM extracts entities and relationships from every chunk, builds a graph, detects hierarchical communities with the Leiden algorithm and writes a summary report per community. At query time, local search starts from entities in the question and gathers neighbours and their source chunks; global search map-reduces over community reports to answer corpus-wide questions such as main themes.' },
    { level: 'advanced', q: 'When is Graph RAG worth it, and when is it not?', a: 'Worth it when the knowledge is highly connected (people, organisations, systems, dependencies), when questions are about relationships across many documents, and for global sense-making questions that no single chunk answers. Not worth it for point lookups in well-structured documentation, frequently changing corpora (re-indexing cost), or tight budgets, because indexing requires many LLM calls and extraction quality needs tuning.' },
    { level: 'advanced', q: 'Your team wants to add Self-RAG, CRAG and Graph RAG "to make the bot smarter". How do you respond?', a: 'Ask what is failing. I would run the golden set, classify failures (retrieval miss, low ranking, irrelevant context answered anyway, unsupported claims, multi-hop, global questions) and quantify each. Then pick the cheapest fix per failure: hybrid search and reranking for ranking issues, CRAG for junk retrieval, a support grader for faithfulness, multi-hop for chained questions, Graph RAG only if global or relationship questions are a large share. Each change is A/B tested for quality, p95 latency and cost.' },
    { level: 'advanced', q: 'How do you keep a LangGraph-based adaptive RAG system reliable in production?', a: 'Bound every loop with counters and a token budget, set timeouts per node with fallbacks, make graders cheap (small model, batched, or reranker-score based) and evaluate them separately, trace every node with inputs, outputs and path taken, alert on path distribution shifts (e.g. sudden rise in web fallbacks), and run the golden set on every prompt or model change. Persist state with a checkpointer so long runs can resume and be debugged.' },
    { level: 'advanced', q: 'Estimate the cost impact of moving from naive RAG to CRAG with a support check.', a: 'Naive RAG: one generation call. CRAG with per-document grading of k=5: five small grading calls (or one batched call), possibly a rewrite and a web search, one generation, one support check, and sometimes a regeneration. That is typically 3–8 calls instead of 1. With small models for grading the token cost may only rise 1.5–3×, but p95 latency can rise 2–4× because calls are sequential. Present this alongside the measured quality gain.' },
  ],
  quiz: [
    { q: 'CRAG grades retrieved documents as "incorrect". What does it do?', options: ['Generates anyway', 'Discards them and performs corrective retrieval such as web search with a rewritten query', 'Increases temperature', 'Returns the documents to the user'], answer: 1, explain: 'Incorrect retrieval triggers a fallback knowledge source.' },
    { q: 'Which Self-RAG reflection token checks whether the generation is supported by the passage?', options: ['[Retrieve]', '[IsREL]', '[IsSUP]', '[IsUSE]'], answer: 2, explain: 'IsSUP = is the output supported by the retrieved evidence.' },
    { q: 'Adaptive RAG primarily decides…', options: ['Which embedding dimension to use', 'Whether and how much retrieval a query needs', 'How to chunk documents', 'Which GPU to use'], answer: 1, explain: 'It routes by query complexity: none, single-step or multi-step retrieval.' },
    { q: '"What are the main themes across 5,000 incident reports?" is best served by…', options: ['Naive top-5 vector search', 'Graph RAG global search over community summaries', 'HyDE', 'A reranker'], answer: 1, explain: 'No single chunk contains corpus-wide themes; GraphRAG global search map-reduces summaries.' },
    { q: 'Baseline failures are mostly "right chunk retrieved at rank 9 of 10". Best fix?', options: ['Graph RAG', 'Self-RAG', 'Reranking', 'Multi-hop RAG'], answer: 2, explain: 'A ranking problem calls for reranking, the cheapest targeted fix.' },
    { q: 'What must every iterative or self-correcting RAG loop have?', options: ['A web search tool', 'A hard iteration/token budget with a fallback', 'A graph database', 'Temperature above 1'], answer: 1, explain: 'Without a budget, graders that keep failing cause unbounded cost and latency.' },
  ],
  cheatsheet: [
    { k: 'Naive', v: 'retrieve top-k → stuff → generate' },
    { k: 'Advanced', v: '+ rewrite/route before, rerank/compress after' },
    { k: 'Modular/adaptive', v: 'decisions + loops as a graph (LangGraph)' },
    { k: 'Self-RAG', v: '[Retrieve] [IsREL] [IsSUP] [IsUSE] reflection; approximated with LLM graders' },
    { k: 'CRAG', v: 'grade docs → correct: refine · incorrect: rewrite + web · ambiguous: both' },
    { k: 'Adaptive RAG', v: 'route by complexity: no retrieval / single-step / multi-step' },
    { k: 'Iterative', v: 'retrieve → reason → retrieve again until sufficient (IRCoT, FLARE)' },
    { k: 'Multi-hop', v: 'next query uses entity found in previous hop; cite each hop' },
    { k: 'GraphRAG', v: 'entities + relations → Leiden communities → reports; local vs global search' },
    { k: 'Rule', v: 'diagnose failure → cheapest targeted fix → A/B quality, p95, cost' },
    { k: 'Loops', v: 'always bounded: max tries, token budget, timeout, fallback' },
  ],
  commonWrongAnswers: [
    { wrong: '"More advanced RAG is always better."', right: 'Each pattern targets a specific failure and adds latency and cost; without that failure it is pure overhead.' },
    { wrong: '"Graph RAG replaces vector search."', right: 'Graph RAG adds a graph index for relationship and global questions; local search still uses text units and often embeddings.' },
    { wrong: '"Self-RAG means asking the model to double-check itself in the prompt."', right: 'Self-RAG is a trained model with reflection tokens; prompt-based graders in a loop are an approximation of it.' },
  ],
  topicNotes: {
    'Naive → Advanced → adaptive RAG':
      '**Naive** RAG is a fixed retrieve-then-generate pipeline. **Advanced** RAG adds pre-retrieval (rewriting, routing) and post-retrieval (reranking, compression) steps. **Adaptive/modular** RAG adds decisions and loops (retrieve or not, grade, retry) and is typically built as a graph in LangGraph.',
    'Self-RAG':
      'Self-RAG (Asai et al., 2023) trains a model to decide when to retrieve and to critique passages and its own output with reflection tokens ([Retrieve], [IsREL], [IsSUP], [IsUSE]). Production systems usually approximate it with LLM graders for document relevance and answer support inside a bounded loop.',
    'CRAG (Corrective RAG)':
      'CRAG grades retrieved documents. **Correct** → refine and keep the relevant parts; **incorrect** → rewrite the query and use web search (or another source); **ambiguous** → combine both. It addresses answering from irrelevant retrieval.',
    'Adaptive RAG':
      'A router (a trained classifier or a fast LLM with constrained output) predicts query complexity and selects a strategy: no retrieval, single-step RAG or multi-step iterative RAG. This saves cost on easy queries and spends effort on hard ones; evaluate the router\'s accuracy.',
    'Iterative RAG':
      'Retrieval and generation alternate: retrieve, reason over what was found, decide whether evidence is sufficient, and retrieve again with a refined query. Examples: IRCoT (interleaved chain-of-thought) and FLARE (retrieve when confidence drops). Always cap iterations.',
    'Multi-hop RAG':
      'Some questions need facts from several documents linked through a bridging entity ("acquirer of X" → "HQ of acquirer"). Single-shot retrieval misses the second hop because the question never names it. Solve with decomposition or an iterative planner and cite every hop.',
    'Graph RAG':
      'Build a knowledge graph by extracting entities and relationships with an LLM, cluster it into communities with summaries, and retrieve using graph structure: **local** search walks from entities in the question; **global** search map-reduces community summaries. Microsoft GraphRAG: `graphrag init`, `graphrag index`, `graphrag query --method global|local`.',
    'When Graph RAG is useful':
      'Use it for highly connected knowledge (people, organisations, systems), relationship questions, and global questions whose answer is spread across many documents ("main themes", "how are X and Y connected"). Avoid it for point lookups, fast-changing corpora and tight budgets.',
    'Choosing by failure mode, not novelty':
      'Classify baseline failures on a golden set, then pick the cheapest pattern targeting the biggest failure: reranking for ranking, query transformation for vocabulary mismatch, CRAG for junk retrieval, support graders for faithfulness, multi-hop for chained facts, Graph RAG for global/relational questions. Compare quality, complexity, latency and cost against baseline.',
  },
  videos: [
    { id: '41XDn81nR5c', topic: 'CRAG (Corrective RAG)', note: 'CampusX: how Corrective RAG grades retrieval and triggers corrective actions.' },
    { id: 'BbO_XaEjzaA', topic: 'Self-RAG', note: 'CampusX: Self-RAG reflection, relevance and support checks, implemented step by step.' },
    { id: 'E1qP9Xsnmik', topic: 'Naive → Advanced → adaptive RAG', note: 'CampusX: building RAG as a LangGraph workflow, the foundation for adaptive and self-correcting RAG.' },
    { id: '1L6PWeW4Juk', note: 'Euron: an advanced knowledge RAG project for seeing these ideas in an end-to-end build.' },
  ],
  practice: {
    title: 'Diagnose, then choose an advanced pattern',
    steps: [
      'Run your current RAG (with reranking) on a golden set of 50 questions and label every failure by type.',
      'Pick the most common failure type and the pattern that targets it (CRAG, support grader, router, multi-hop or Graph RAG).',
      'Implement it in LangGraph with explicit loop budgets and tracing.',
      'Compare against baseline: accuracy, faithfulness, abstention accuracy, p50/p95 latency and cost per 1,000 queries.',
      'Write a one-page decision record: keep, tune or drop the pattern, with numbers.',
    ],
    stretch: ['Index a 50-document sample with GraphRAG and compare global-search answers to vector RAG on five "themes" questions.', 'Add an Adaptive RAG router in front and report the traffic split across routes.'],
  },
};
