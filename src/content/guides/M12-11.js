export default {
  summary:
    'Design research agents that run for many minutes across many sources and still produce something a human can trust: decompose the question, search broad then deep, read sources critically, reconcile disagreement, keep every claim attached to its source, manage context with notes, know when to stop, and ship an auditable report.',
  difficulty: 'advanced',
  estMinutes: 130,
  whyInterviewersAsk: [
    '"Deep research" agents (OpenAI, Gemini, Perplexity, Claude Research) are a flagship long-horizon agent pattern, and many teams are building in-house versions.',
    'Long runs expose problems single prompts hide: context overflow, drift, compounding errors and cost blow-ups.',
    'Citation faithfulness is a hard, testable requirement, so interviewers probe how you would verify it.',
    'It combines planning, tool use, memory, evaluation and stopping criteria in one design question.',
  ],
  keyTerms: [
    { term: 'Long-horizon task', definition: 'A task that needs many steps, tool calls and minutes (or hours) to complete, far beyond one prompt-response.' },
    { term: 'Decomposition', definition: 'Splitting a research question into sub-questions that can be investigated independently.' },
    { term: 'Breadth-first search', definition: 'Gathering many candidate sources cheaply (titles, snippets) before reading a few closely.' },
    { term: 'Primary source', definition: 'Original evidence: the paper, dataset, filing, spec, official docs or changelog itself.' },
    { term: 'Claim ledger', definition: 'A structured store of atomic claims, each with source URL, quote and date.' },
    { term: 'Context compaction', definition: 'Replacing raw source text in the working context with distilled notes and summaries.' },
    { term: 'Stopping condition', definition: 'A rule that ends the run: question answered, sources saturating, or budget exhausted.' },
    { term: 'Citation faithfulness', definition: 'Whether the cited source actually supports the exact sentence it is attached to.' },
    { term: 'Drift', definition: 'Gradually researching something adjacent to, but not the same as, the original question.' },
  ],
  concept: {
    analogy:
      'Think of a **good investigative journalist** writing a long-form piece. They start by breaking the story into questions, skim dozens of articles to find leads, then go deep on a few primary documents. They keep a notebook where every fact has a source next to it, they note where sources disagree, and they stop when new interviews only repeat what they already know. The editor can check any sentence by following the footnote. A deep research agent should work the same way.',
    plain:
      'A single prompt answers from what the model already knows or from a few retrieved chunks. A long research run is different: it plans, searches many times, reads many pages, and must fit all of that through a limited context window over many minutes. So the agent needs a plan, a way to pick which sources deserve reading, a notebook of findings with sources, rules for when sources disagree, a rule for when to stop, and a final report structured so a human can check every claim.',
    precise:
      'A deep research system is an orchestrated agent loop: **plan** (decompose the question into sub-questions with success criteria) → **fan-out search** per sub-question (parallel, breadth-first) → **triage** (rank sources by relevance, authority, recency) → **read & extract** atomic claims with verbatim evidence spans and metadata into a persistent ledger → **reflect** (identify gaps and conflicts, generate follow-up queries) → loop until a stopping condition → **synthesise** a report where each sentence references ledger entries → **verify** citations (span exists, entailment check). State lives outside the context window (ledger, notes, summaries); the model sees compacted findings, not raw pages. Orchestration is commonly built with LangGraph (map-reduce via `Send`), or via hosted agents such as OpenAI\'s deep research models in the Responses API.',
    internals: [
      {
        heading: '1. Why long runs are different',
        body:
          '| Single prompt | Long-horizon run |\n|---|---|\n| One context, fits easily | Raw material exceeds context many times over |\n| Errors visible immediately | Errors **compound**: a bad early sub-question poisons later steps |\n| Cost ≈ one call | Cost = hundreds of calls; needs budgets |\n| No memory needed | Needs external state: ledger, notes, checkpoints |\n| Stop when answered | Must **decide** when to stop |\n| Easy to eval | Needs process + outcome evals |\n\nCheckpointing (e.g. LangGraph checkpointers) lets a 30-minute run resume after a crash instead of restarting.',
      },
      {
        heading: '2. Source triage: what counts as evidence',
        body:
          '| Type | Examples | Weight |\n|---|---|---|\n| Primary | Paper, official docs, changelog, SEC filing, dataset, standard | Highest, but check date |\n| Secondary | Reputable journalism, review articles, expert blogs | Good for context and leads |\n| Marketing | Vendor landing pages, sponsored comparisons | Claims to verify, not evidence |\n| Outdated | Pre-version-change docs, old benchmarks | Flag date, prefer newer |\n| User-generated | Forums, Reddit, SEO content farms | Leads only |\n\nRecord **publication date** and **source type** with every claim; the synthesis step needs both to reconcile conflicts.',
      },
      {
        heading: '3. State that outlives the context window',
        body:
          '```text\nledger.jsonl   {claim_id, sub_question, claim, quote, url, title, published, source_type}\nnotes.md       running findings per sub-question, open questions, conflicts\nsummary_k.md   interim summary after every k iterations (replaces older notes in context)\nsources.json   every URL seen, triage decision, reason discarded\n```\n\nThe working prompt each iteration = original question + plan + current notes/summary + gap list. **Never** carry raw page text forward; extract claims and drop the page.',
      },
      {
        heading: '4. Stopping conditions',
        body:
          'Stop when any of these is true:\n\n1. **Answered**: every sub-question has ≥ N supporting claims from ≥ 2 independent sources (or one authoritative primary source).\n2. **Saturation**: the last k searches yielded no new claims (novelty rate below a threshold).\n3. **Irreducible uncertainty**: remaining gaps need data that is not public; more searching will not help. Report them.\n4. **Budget**: hard caps on wall time, tool calls, tokens and dollars.\n\nLog *which* condition fired; it is part of the audit trail.',
      },
    ],
  },
  animations: [
    {
      title: 'The deep research loop',
      nodes: [
        { id: 'user', label: 'Question', sub: 'scoped', icon: 'user' },
        { id: 'plan', label: 'Planner', sub: 'sub-questions', icon: 'brain' },
        { id: 'search', label: 'Search fan-out', sub: 'parallel', icon: 'tool' },
        { id: 'read', label: 'Reader', sub: 'extract claims', icon: 'doc' },
        { id: 'ledger', label: 'Claim ledger', sub: 'notes + sources', icon: 'db' },
        { id: 'writer', label: 'Writer + verifier', sub: 'report', icon: 'agent' },
      ],
      steps: [
        { from: 'user', to: 'plan', label: '"Is pgvector good enough vs Qdrant at 50M vectors?"', detail: 'If the question is vague, the planner first asks clarifying questions (budget? latency target? managed or self-hosted?) instead of guessing.' },
        { from: 'plan', to: 'search', label: '4 sub-questions', detail: 'E.g. index types and limits; published benchmarks; operational cost; filtering performance. Each gets 3–5 diverse queries.' },
        { from: 'search', to: 'search', label: 'Breadth first', detail: 'Collect 40+ candidates (titles, snippets, dates). Triage: keep a handful of primary and high-quality secondary sources per sub-question, log why others were discarded.' },
        { from: 'search', to: 'read', label: 'Read selected pages', detail: 'Fetch full text only for the chosen sources. Depth is spent where it matters.' },
        { from: 'read', to: 'ledger', label: 'Atomic claims + quotes', detail: 'Each claim is stored with a verbatim quote, URL, date and source type. The raw page is then dropped from context.' },
        { from: 'ledger', to: 'plan', label: 'Reflect: gaps & conflicts', detail: 'The planner reads compact notes, not pages. It spots a benchmark conflict and missing cost data, and issues follow-up queries, or decides a stopping condition is met.' },
        { from: 'ledger', to: 'writer', label: 'Synthesise from ledger', detail: 'The report is written only from ledger claims; each sentence cites claim ids. Conflicts and gaps get their own sections.' },
        { from: 'writer', to: 'user', label: 'Verified, auditable report', detail: 'A verifier checks each citation: quote present in the source and entails the sentence. Unsupported sentences are removed or downgraded to "unverified".' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Structured state: claims, sub-questions and the report schema (Pydantic v2)',
      language: 'python',
      code: `# uv add pydantic
from datetime import date
from typing import Literal
from pydantic import BaseModel, Field

class SubQuestion(BaseModel):
    id: str
    question: str
    done_when: str = Field(description="What evidence would answer this")

class Plan(BaseModel):
    clarifications_needed: list[str] = []          # non-empty => ask the user before researching
    sub_questions: list[SubQuestion] = []

class Claim(BaseModel):
    id: str
    sub_question_id: str
    claim: str = Field(description="One atomic, checkable statement")
    quote: str = Field(description="Verbatim span from the source that supports the claim")
    url: str                                       # plain str: strict JSON-schema modes reject "uri" format
    title: str
    published: date | None = None
    source_type: Literal["primary", "secondary", "marketing", "forum"]

class Conflict(BaseModel):
    topic: str
    claim_ids: list[str]
    resolution: str = Field(description="Which evidence is stronger and why, or 'unresolved'")

class Report(BaseModel):
    question: str
    answer: str = Field(description="2-4 sentence direct answer with [claim_id] citations")
    findings: list[str] = Field(description="Each bullet ends with one or more [claim_id]")
    conflicts: list[Conflict]
    gaps: list[str] = Field(description="What could not be established and why")
    stop_reason: Literal["answered", "saturated", "irreducible_uncertainty", "budget"]`,
      explanation:
        'The schema **is** the methodology: claims must be atomic and carry a verbatim `quote`, a date and a source type; the report must state conflicts, gaps and why it stopped. With `llm.with_structured_output(Plan)` (or the provider\'s JSON-schema mode) every step produces validated objects you can store, diff and evaluate, rather than free text.',
    },
    {
      title: 'A compact deep-research graph in LangGraph (plan → parallel research → reflect → write)',
      language: 'python',
      code: `# uv add langgraph langchain-openai tavily-python
import operator
from typing import Annotated, TypedDict
from langchain_openai import ChatOpenAI
from langgraph.graph import StateGraph, START, END
from langgraph.types import Send
from tavily import TavilyClient
from pydantic import BaseModel
# Plan, SubQuestion, Claim, Report from the previous example

llm = ChatOpenAI(model="gpt-4.1", temperature=0)
tavily = TavilyClient()                                  # reads TAVILY_API_KEY
MAX_ROUNDS, MAX_CLAIMS = 3, 80

class Claims(BaseModel):
    claims: list[Claim]

class FollowUp(BaseModel):
    stop: bool
    stop_reason: str
    new_sub_questions: list[SubQuestion] = []

class State(TypedDict):
    question: str
    sub_questions: list[SubQuestion]
    claims: Annotated[list[Claim], operator.add]       # parallel branches append here
    notes: str
    rounds: int
    stop_reason: str
    report: Report | None

def plan(state: State):
    p = llm.with_structured_output(Plan).invoke(
        f"Decompose into 3-5 independent sub-questions with done_when criteria:\\n{state['question']}")
    return {"sub_questions": p.sub_questions, "rounds": 0}

def fan_out(state: State):
    return [Send("research", {"sq": sq, "question": state["question"]}) for sq in state["sub_questions"]]

def research(payload: dict):
    sq = payload["sq"]
    hits = tavily.search(sq.question, max_results=8)["results"]          # breadth: snippets first
    chosen = sorted(hits, key=lambda h: h.get("score", 0), reverse=True)[:3]  # depth: read the best few
    pages = "\\n\\n".join(f"URL: {h['url']}\\nTITLE: {h['title']}\\n{h['content']}" for h in chosen)
    out = llm.with_structured_output(Claims).invoke(
        f"Sub-question {sq.id}: {sq.question}\\nExtract atomic claims ONLY if a verbatim quote supports them. "
        f"Classify source_type honestly (vendor pages = marketing).\\n\\n{pages}")
    return {"claims": out.claims}

def reflect(state: State):
    digest = "\\n".join(f"[{c.id}] ({c.source_type}, {c.published}) {c.claim}" for c in state["claims"][-MAX_CLAIMS:])
    f = llm.with_structured_output(FollowUp).invoke(
        f"Question: {state['question']}\\nFindings so far:\\n{digest}\\n"
        "List gaps or conflicts as new sub-questions. Set stop=true if answered, saturated or unresolvable.")
    rounds = state["rounds"] + 1
    stop = f.stop or rounds >= MAX_ROUNDS
    return {"sub_questions": [] if stop else f.new_sub_questions, "rounds": rounds,
            "notes": digest, "stop_reason": f.stop_reason if f.stop else "budget"}

def route(state: State):
    return "write" if not state["sub_questions"] else fan_out(state)

def write(state: State):
    r = llm.with_structured_output(Report).invoke(
        f"Write an auditable report for: {state['question']}\\nUse ONLY these claims and cite [id]:\\n{state['notes']}\\n"
        f"Stop reason: {state['stop_reason']}. State conflicts and gaps explicitly; do not average disagreements.")
    return {"report": r}

g = StateGraph(State)
g.add_node("plan", plan); g.add_node("research", research)
g.add_node("reflect", reflect); g.add_node("write", write)
g.add_edge(START, "plan")
g.add_conditional_edges("plan", fan_out, ["research"])
g.add_edge("research", "reflect")
g.add_conditional_edges("reflect", route, ["research", "write"])
g.add_edge("write", END)
app = g.compile()

result = app.invoke({"question": "Is pgvector sufficient vs Qdrant for 50M vectors with filters?",
                     "claims": [], "notes": "", "report": None})
print(result["report"].model_dump_json(indent=2)[:600])`,
      explanation:
        'Key design moves: **`Send` fans out** one research branch per sub-question in parallel, and the `operator.add` reducer merges their claims; each branch searches broadly (8 snippets) but reads deeply only the best 3; **reflect** sees a compact digest of claims, never raw pages, and decides follow-ups or stop; a hard `MAX_ROUNDS` budget guarantees termination; the writer may only use ledger claims. Add a checkpointer (`compile(checkpointer=...)`) for resumable long runs, and use Tavily `extract` or your own fetcher for full page text in production.',
      output: '{\n  "question": "Is pgvector sufficient vs Qdrant for 50M vectors with filters?",\n  "answer": "Likely yes for moderate QPS with HNSW and careful filtering [c3][c7], but published benchmarks conflict at high filter selectivity [c11][c14]...",\n  "findings": [ ... ],\n  "conflicts": [ { "topic": "filtered recall", "claim_ids": ["c11","c14"], "resolution": "c14 is newer and uses iterative scans; c11 predates pgvector 0.8" } ],\n  "gaps": ["No public benchmark at exactly 50M with our filter mix"],\n  "stop_reason": "saturated"\n}',
    },
    {
      title: 'Verify that each citation actually supports its sentence',
      language: 'python',
      code: `import re
from rapidfuzz import fuzz                 # uv add rapidfuzz
from pydantic import BaseModel

class Verdict(BaseModel):
    supported: bool
    reason: str

def quote_in_source(quote: str, source_text: str, threshold: int = 90) -> bool:
    return fuzz.partial_ratio(quote.lower(), source_text.lower()) >= threshold

def verify_report(report, claims_by_id: dict, fetch_text, judge) -> list[dict]:
    problems = []
    for sentence in [report.answer, *report.findings]:
        for cid in re.findall(r"\\[(c\\d+)\\]", sentence):
            claim = claims_by_id.get(cid)
            if claim is None:
                problems.append({"sentence": sentence, "issue": f"unknown citation {cid}"}); continue
            if not quote_in_source(claim.quote, fetch_text(str(claim.url))):
                problems.append({"sentence": sentence, "issue": f"{cid}: quote not found in source"}); continue
            v = judge.with_structured_output(Verdict).invoke(
                f"Evidence: \\"{claim.quote}\\"\\nSentence: \\"{sentence}\\"\\n"
                "Does the evidence fully support the sentence's specific claim (numbers, scope, dates)?")
            if not v.supported:
                problems.append({"sentence": sentence, "issue": f"{cid}: {v.reason}"})
    return problems`,
      explanation:
        'Two cheap checks catch most citation failures: (1) the quote must really exist in the fetched source (fuzzy match tolerates whitespace and punctuation), and (2) an LLM judge checks **entailment between quote and sentence**, which catches the subtle failure where a real source is cited for a stronger or different claim. Drop or rewrite flagged sentences and report the verification rate as a quality metric.',
      output: "[{'sentence': 'Qdrant is 4x faster than pgvector at all scales [c9].', 'issue': 'c9: evidence covers one 10M-vector benchmark, not all scales'}]",
    },
    {
      title: 'Interim summaries: keep findings, drop raw text',
      language: 'python',
      code: `from pathlib import Path

NOTES = Path("run_42/notes.md")
SUMMARY_EVERY = 10                                       # tool calls

def compact(llm, question: str, notes: str, new_claims: list) -> str:
    claims = "\\n".join(f"- [{c.id}] {c.claim} ({c.source_type}, {c.published})" for c in new_claims)
    return llm.invoke(
        "You maintain research notes. Merge the new claims into the notes.\\n"
        "Keep: claim ids, numbers, dates, conflicts, open questions. Remove: duplicates, raw quotes, fluff.\\n"
        f"Stay focused on the ORIGINAL question: {question}\\n\\nNOTES:\\n{notes}\\n\\nNEW CLAIMS:\\n{claims}"
    ).content

def maybe_compact(step: int, llm, question: str, pending: list) -> list:
    if step % SUMMARY_EVERY or not pending:
        return pending
    notes = NOTES.read_text(encoding="utf-8") if NOTES.exists() else ""
    NOTES.write_text(compact(llm, question, notes, pending), encoding="utf-8")
    return []                                            # pending claims now live in notes (and the ledger)`,
      explanation:
        'Notes are the agent\'s working memory; the ledger is its permanent record. Re-stating the **original question** in every compaction prompt is a cheap, effective guard against drift. Keep the notes file on disk so a human can watch a long run and so the run can resume.',
    },
  ],
  gotchas: [
    { title: 'Researching a vague question', body: '"What is the best vector DB?" has no answer without scale, budget, latency and ops constraints. Ask clarifying questions or state assumptions explicitly before spending 30 minutes.' },
    { title: 'Accumulating instead of reading', body: 'Fifty sources skimmed is worse than five read carefully. Triage breadth-first, then read deeply, and record why sources were discarded.' },
    { title: 'Averaging disagreement', body: 'If one benchmark says 2× and another says 10×, "about 5×" is fabricated. Prefer better evidence (newer, primary, matching setup) or report the disagreement.' },
    { title: 'Citations that look right but are not', body: 'The URL is real and on-topic, but it does not support the specific number or scope in the sentence. Verify entailment, not just existence.' },
    { title: 'Carrying raw pages in context', body: 'Context fills, cost explodes, and the model loses the plot ("lost in the middle"). Extract claims, then drop pages.' },
    { title: 'No budget', body: 'Without caps on rounds, tool calls and dollars, a reflective loop can keep "finding gaps" forever.' },
  ],
  productionReality:
    '**How long runs fail:** they **drift** (a question about pgvector filtering becomes a survey of all vector DBs); they produce **confident synthesis from thin evidence** (two blog posts become "industry consensus"); they **mis-cite** (real URLs that do not support the sentence); they over-trust vendor pages; they loop until the budget runs out; and they fail late (a crash at minute 25 loses everything without checkpoints).\n\n**How to diagnose and control:** trace every step (OpenTelemetry/LangSmith spans for plan, each search, each read, reflect decisions), store the ledger and notes per run, log the stop reason, and measure: citation verification rate, share of primary sources, claims per sub-question, cost and wall time per run. Keep a small eval set of research questions with known good answers and run it on every prompt or model change. Compare a 5-minute and a 30-minute budget on the same question to see what extra time actually buys.',
  tradeoffs: [
    { option: 'Hosted deep research (OpenAI deep research models, Gemini Deep Research, Perplexity)', pros: 'Strong out of the box, no orchestration to build', cons: 'Limited control over sources, cost per run, harder to audit internals, data leaves your boundary', useWhen: 'Public-web research, prototypes, ad-hoc analyst work' },
    { option: 'Custom LangGraph research agent', pros: 'Your sources (internal docs, paid databases), your citation rules, full traces and evals', cons: 'Engineering and maintenance effort', useWhen: 'Internal knowledge, regulated domains, repeatable report formats' },
    { option: 'Single-shot RAG answer', pros: 'Fast and cheap', cons: 'No decomposition, reflection or conflict handling', useWhen: 'Narrow factual questions answerable from a few chunks' },
  ],
  interview: [
    { level: 'basic', q: 'What makes long-horizon research different from a single RAG call?', a: 'The raw material far exceeds the context window, errors compound across steps, cost and time need budgets, and the agent must decide what to read, when sources conflict and when to stop. So you need explicit planning, external state (a claim ledger and notes), context compaction, stopping conditions, checkpointing and process-level evaluation, none of which a single RAG call needs.' },
    { level: 'basic', q: 'How do you decompose a research question?', a: 'Split it into 3–6 sub-questions that can be investigated independently and together answer the original, each with a "done when" criterion. For "Should we move from pgvector to Qdrant?": capabilities and limits, benchmarks at our scale, filtering behaviour, operational cost, migration effort. If I cannot write success criteria, the question is too vague, so I ask the user for constraints first.' },
    { level: 'basic', q: 'Why breadth first, then depth?', a: 'Searching is cheap and reading is expensive. Gathering many candidates first (titles, snippets, dates) lets you triage for relevance, authority and recency, then spend reading budget on the few best sources. Going deep on the first result risks anchoring on a weak or outdated source. Record discarded sources and reasons for auditability.' },
    { level: 'intermediate', q: 'How should an agent read sources critically?', a: 'Classify each source: primary evidence, secondary commentary, marketing, or forum content; record publication date and whether it is still current for the version in question. Extract atomic claims with verbatim quotes rather than paraphrased impressions. Weight primary and recent sources higher, treat vendor claims as hypotheses to verify, and note methodology (a benchmark\'s hardware and dataset) so conflicting numbers can be compared fairly.' },
    { level: 'intermediate', q: 'Two credible sources disagree. What does the agent do?', a: 'Never average them. First check whether they actually measure the same thing (version, setup, date). Prefer the stronger evidence (primary over secondary, newer over outdated, reproducible over anecdotal) and say why. If neither is clearly better, report the disagreement explicitly with both citations and the likely cause. If it matters for the answer, generate follow-up queries to resolve it, and if it cannot be resolved, list it under gaps.' },
    { level: 'intermediate', q: 'How do you keep every claim attached to its source?', a: 'Make it structural: the reader extracts atomic claims into a ledger, each with URL, title, date, source type and a verbatim supporting quote. The writer may only use ledger claims and must cite claim ids per sentence. A verifier checks that each quote exists in the source and that it entails the sentence. The final report links each citation to its URL and quote so a reader can check any statement alone.' },
    { level: 'intermediate', q: 'How do you manage a run that outlives the context window?', a: 'Keep state outside the prompt: ledger, notes file, source list and checkpoints. After reading a page, extract claims and drop the page. Every k steps, compact the notes into an interim summary that keeps ids, numbers, conflicts and open questions. Each iteration\'s prompt is the original question, the plan, the current summary and the gap list. Sub-agents with their own contexts for each sub-question also help.' },
    { level: 'advanced', q: 'When should a research agent stop?', a: 'When the question is answered to the stated criteria (each sub-question supported by independent or authoritative sources), when searches are saturating (no new claims in the last k queries), when the remaining uncertainty cannot be resolved with public information, or when a hard budget on time, calls or cost is hit. The stop reason is reported, because "stopped on budget" and "answered" deserve different levels of trust.' },
    { level: 'advanced', q: 'Your research agent\'s reports read well but reviewers keep finding wrong citations. Fix it.', a: 'Measure first: sample reports, check each citation, and categorise failures: quote not in source, source supports a weaker claim, wrong source for the sentence, or the claim came from model memory with a citation attached later. Then fix structurally: force verbatim quotes at extraction, restrict the writer to ledger claims with ids, add a verification pass (fuzzy quote match + entailment judge) that removes or flags unsupported sentences, and track citation verification rate as a release metric.' },
    { level: 'advanced', q: 'How do you evaluate a deep research system?', a: 'Outcome: on a set of questions with expert reference answers, score correctness, coverage of key points, and calibrated uncertainty. Faithfulness: citation verification rate and unsupported-sentence rate. Process: share of primary sources, drift (relevance of sub-questions to the original), redundant searches, stop reasons. Efficiency: cost and wall time per run, and quality vs budget curves (5 vs 30 minutes). Use LLM judges calibrated against human reviews and spot-check manually.' },
    { level: 'advanced', q: 'How do you prevent drift over a 30-minute run?', a: 'Anchor every planner, reflection and compaction prompt on the original question and the success criteria; score new sub-questions for relevance to the original and reject low scorers; cap depth of follow-up chains; and have the reflection step explicitly ask "does this help answer the original question?". Traces make drift visible afterwards, so review sub-question trees during development.' },
  ],
  quiz: [
    { q: 'Two benchmarks report 2× and 10× speedups for the same system. Best report behaviour?', options: ['Report the average, 6×', 'Report the higher number', 'Compare setups, prefer stronger evidence or state the disagreement explicitly', 'Omit the topic'], answer: 2, explain: 'Averaging fabricates a number; reconcile or surface the conflict with citations.' },
    { q: 'What should be carried forward in context between iterations?', options: ['Full text of every page read', 'Distilled findings, open questions and claim ids', 'Only the final answer draft', 'Nothing, start fresh each time'], answer: 1, explain: 'Raw text overflows context; compact notes keep the run focused and cheap.' },
    { q: 'Which is a valid stopping condition?', options: ['The report is longer than 2,000 words', 'The last several searches produced no new claims', 'The model says it is confident', 'Ten sources have been cited'], answer: 1, explain: 'Saturation is a classic stopping signal; length or source count are not.' },
    { q: 'A citation is "unfaithful" when...', options: ['The URL is broken', 'The source is a PDF', 'The source does not support the specific sentence it is attached to', 'The source is older than one year'], answer: 2, explain: 'Faithfulness is about support for the exact claim, including numbers and scope.' },
    { q: 'In LangGraph, what lets one research branch run per sub-question in parallel?', options: ['add_edge', 'Send objects returned from a conditional edge', 'A for-loop inside one node', 'MemorySaver'], answer: 1, explain: 'Returning a list of `Send` objects maps a node over many inputs; a reducer merges the results.' },
    { q: 'A user asks "What is the best database?". The agent should first...', options: ['Search 50 sources', 'Ask for constraints or state assumptions, since the question is too vague to decompose', 'Answer from memory', 'Write the report outline'], answer: 1, explain: 'Without success criteria the run will drift; clarify first.' },
  ],
  cheatsheet: [
    { k: 'Loop', v: 'plan → fan-out search → triage → read & extract → reflect → (loop | stop) → write → verify' },
    { k: 'Decompose', v: '3–6 independent sub-questions, each with done_when; too vague → clarify' },
    { k: 'Breadth → depth', v: 'many snippets, read the best few, log discards with reasons' },
    { k: 'Source types', v: 'primary > secondary > marketing/forum; always record date' },
    { k: 'Conflicts', v: 'compare setups, prefer stronger evidence, else state disagreement; never average' },
    { k: 'Claim ledger', v: '{id, claim, verbatim quote, url, date, source_type, sub_question}' },
    { k: 'Context', v: 'extract then drop pages; interim summaries every k steps; restate original question' },
    { k: 'Stop when', v: 'answered · saturated · irreducible uncertainty · budget; log the reason' },
    { k: 'Report', v: 'question, answer, cited findings, conflicts, gaps, stop reason' },
    { k: 'Verify', v: 'quote exists in source (fuzzy) + entailment judge per sentence' },
    { k: 'LangGraph', v: 'Send for map-reduce, Annotated[list, operator.add], checkpointer for resume' },
    { k: 'Failure modes', v: 'drift, thin-evidence confidence, unfaithful citations, endless loops' },
  ],
  commonWrongAnswers: [
    { wrong: '"More sources means a better report."', right: 'Better-chosen and carefully read sources matter; quantity often adds noise and cost.' },
    { wrong: '"If there is a URL, the claim is cited."', right: 'A citation counts only if the source supports that specific sentence.' },
    { wrong: '"Let the agent run until it is confident."', right: 'Use explicit stopping conditions and hard budgets; model confidence is not a stopping rule.' },
  ],
  topicNotes: {
    'Why long runs are different':
      'A long run handles more material than fits in context, takes many minutes and hundreds of calls, and lets early mistakes compound. It needs a plan, external state (ledger, notes), checkpoints for resumption, budgets and explicit stopping rules, none of which a single prompt needs.',
    'Decomposing a research question':
      'Split the question into independent sub-questions that jointly answer it, each with a "done when" criterion. If you cannot state success criteria, the question is too vague: ask for constraints (scale, budget, region, timeframe) or state assumptions before researching.\n\n```python\nplan = llm.with_structured_output(Plan).invoke(f"Decompose with done_when criteria: {q}")\n```',
    'Breadth first, then depth':
      'Run several diverse queries per sub-question and collect many candidates cheaply (titles, snippets, dates). Triage by relevance, authority and recency, read only the best few in full, and log discarded sources with a reason so the selection itself can be audited.',
    'Reading sources critically':
      'Classify every source as primary, secondary, marketing or forum, and record its date and the version it describes. Extract atomic claims with verbatim quotes, treat vendor claims as hypotheses, and note methodology so numbers can be compared fairly.',
    'Reconciling disagreement':
      'When sources conflict, check whether they measure the same thing, then prefer stronger evidence (primary, newer, reproducible) and explain why. If neither wins, state the disagreement with both citations or list it as a gap. Never average conflicting numbers.',
    'Claims attached to sources':
      'Store each finding as an atomic claim with URL, title, date and a verbatim quote, and make the writer cite claim ids per sentence. A verification pass checks that the quote exists in the source and that it supports the sentence, so a reader can check any statement independently.',
    'Notes and interim summaries':
      'Extract claims and drop raw pages; maintain a notes file and compact it into an interim summary every few steps, keeping ids, numbers, conflicts and open questions. Restate the original question in every compaction prompt to resist drift, and keep notes on disk for resumption and human monitoring.',
    'Knowing when to stop':
      'Stop when sub-questions meet their criteria, when new searches stop producing new claims (saturation), when remaining gaps need non-public data, or when a hard budget is reached. Report which condition fired; "budget" deserves less trust than "answered".',
    'A report a human can audit':
      'Structure it as: question, direct answer, findings with per-sentence citations, conflicts and how they were resolved, gaps that remain, and the stop reason, plus a source list with quotes and dates. Generate it from the claim ledger with a Pydantic schema so the structure is guaranteed.',
    'How long runs fail':
      'Characteristic failures are drift from the original question, confident synthesis from thin evidence, citations that do not support their sentence, over-trusting marketing, endless reflection loops and late crashes. Counter them with question-anchored prompts, evidence thresholds, citation verification, budgets, checkpoints and full traces.',
  },
  videos: [
    { id: 'Ou_v9lk0rxg', topic: 'Decomposing a research question', note: 'A LangGraph agent that plans, researches and writes: decomposition and orchestration in practice.' },
    { id: 'O6ryuSpqdOw', topic: 'Breadth first, then depth', note: 'Parallel workflows in LangGraph, the pattern behind fanning out searches per sub-question.' },
    { id: '7CbSqrovcsE', topic: 'Knowing when to stop', note: 'Iterative workflows with loop exit conditions in LangGraph.' },
    { id: 'aZCU_wTXwfo', topic: 'Notes and interim summaries', note: 'Using sub-agents to keep context small and control token cost on long tasks.' },
  ],
  practice: {
    title: 'Five minutes vs thirty minutes on the same question',
    steps: [
      'Pick a real technical question from your work (e.g. "Should we use pgvector or Qdrant at our scale?") and write its constraints.',
      'Build the LangGraph research agent with the claim ledger and Report schema.',
      'Run it with a 5-minute budget (1 round) and a 30-minute budget (4 rounds, more sources per sub-question).',
      'Run the citation verifier on both reports and record the verification rate.',
      'Compare: new findings, resolved conflicts, remaining gaps, cost and stop reason. Write down what the extra time actually bought.',
    ],
    stretch: ['Add a checkpointer and kill the run mid-way to confirm it resumes.', 'Compare against a hosted deep research product on the same question.'],
  },
};
