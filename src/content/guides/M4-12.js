export default {
  summary:
    'Make RAG answers trustworthy: answer only from evidence, attach every claim to the chunk that supports it, verify that citations actually support their claims, abstain when evidence is insufficient, and present quoted evidence separately from model synthesis.',
  difficulty: 'intermediate',
  estMinutes: 75,
  whyInterviewersAsk: [
    'Hallucination in RAG is the top concern of every enterprise buyer; interviewers want concrete mitigations, not "use a better prompt".',
    '"Citations are not grounding" is a subtle point that separates experienced RAG engineers from tutorial followers.',
    'Abstention design (when to say "I don\'t know") is a product and evaluation question that comes up in system design rounds.',
    'Regulated domains (legal, finance, healthcare) require traceable answers, and you will be asked how to prove it.',
  ],
  keyTerms: [
    { term: 'Grounding', definition: 'The property that every claim in an answer is supported by the provided evidence.' },
    { term: 'Citation', definition: 'A pointer from a claim to the source chunk/document (id, title, page, quote) that supports it.' },
    { term: 'Citation precision', definition: 'Fraction of citations whose cited source actually supports the attached claim.' },
    { term: 'Citation recall', definition: 'Fraction of claims that carry at least one supporting citation.' },
    { term: 'Faithfulness', definition: 'Fraction of answer claims entailed by the retrieved context (the Ragas-style metric).' },
    { term: 'Abstention', definition: 'Declining to answer, or answering partially, because the evidence is insufficient.' },
    { term: 'NLI (entailment)', definition: 'Natural Language Inference: classifying whether a premise entails, contradicts or is neutral towards a hypothesis. Used to check claims against sources.' },
    { term: 'Quote grounding', definition: 'Requiring the model to copy the exact supporting sentence so code can verify it exists in the chunk.' },
  ],
  concept: {
    analogy:
      'A good **journalist** writes a story where every factual sentence can be traced to an interview note or document, and an editor checks that the footnote really says what the sentence claims. If the sources do not cover something, the journalist writes "the company declined to comment" rather than guessing. A footnote that points at an unrelated document is worse than no footnote: it looks trustworthy while being wrong.',
    plain:
      'Grounding means the answer comes from the retrieved text, not from the model\'s memory. Citations show *where* each claim came from. But a citation is only useful if the cited text really supports the claim, so you check it. When the evidence does not cover the question, the best answer is a clear "the documents don\'t say", plus whatever partial information they do contain.',
    precise:
      'For an answer A decomposed into atomic claims {a_1…a_n} and retrieved context C = {c_1…c_k}, A is grounded if every a_i is entailed by some subset of C. Citations are a mapping a_i → S_i ⊆ C; they are *correct* when S_i entails a_i (citation precision) and *complete* when every a_i has a non-empty S_i (citation recall). Abstention is a decision policy over evidence sufficiency: answer if the context entails a response to q, partially answer if it covers some facets, refuse otherwise. These are evaluated separately from retrieval recall.',
    internals: [
      {
        heading: '1. Five layers of grounding',
        body:
          '1. **Retrieval gate**: if reranker/similarity scores are below a calibrated threshold, abstain without calling the LLM.\n2. **Prompt contract**: "use only <context>", "cite [chunk-id] after each sentence", "if not covered, say what is missing".\n3. **Structured output**: claims as objects `{text, chunk_ids, quote}` plus `answerable: bool`.\n4. **Verification**: check ids exist, quotes appear verbatim in the cited chunk, and an NLI model or LLM judge confirms the quote supports the claim.\n5. **Evaluation**: track faithfulness, citation precision/recall and abstention accuracy on a golden set with unanswerable questions.',
      },
      {
        heading: '2. Why citations are not grounding',
        body:
          'Models learn that answers "should" have citations, so they produce them even when the claim came from parametric memory. Common failure patterns:\n\n| Pattern | Example |\n|---|---|\n| Decorative citation | correct-sounding claim, cited chunk is on a different topic |\n| Partial support | chunk says "within 30 days", answer says "anytime" |\n| Blended claim | two facts from two chunks merged into a false third fact |\n| Fabricated id | `[doc-17]` when only docs 1–5 were provided |\n\nOnly verification catches these. Studies of generative search engines (Liu et al., 2023, "Evaluating Verifiability") found a large share of citations did not fully support their sentences.',
      },
      {
        heading: '3. Designing abstention',
        body:
          'Abstention is a spectrum, not a binary:\n\n- **Full answer**: evidence covers the question.\n- **Partial answer**: "The policy covers annual leave (24 days) [hr#1] but does not mention sabbaticals."\n- **Clarify**: the question is ambiguous and evidence differs by interpretation.\n- **Refuse with a path**: "I couldn\'t find this in the HR handbook. Contact hr@acme.com."\n\nMeasure it with a confusion matrix over answerable vs unanswerable golden questions. Over-abstaining (refusing answerable questions) is a real failure too: users stop trusting a bot that always says "I don\'t know".',
      },
      {
        heading: '4. Separating evidence from synthesis',
        body:
          'Users and auditors need to know which parts are *quoted* and which are the model\'s *summary or inference*. Practical UI/format patterns:\n\n- Render the answer, then a **Sources** panel with the exact quoted spans, highlighted in the original document.\n- Mark inferences explicitly: "Based on [hr#1] and [hr#4], it follows that…".\n- Return JSON with `claims[]` (each with `quote`) and a separate `synthesis` field.\n\nProvider features help here: Anthropic\'s Citations API returns the exact cited spans with character offsets; several vector-store/assistant APIs return file citations. You still own verification and UI.',
      },
    ],
  },
  animations: [
    {
      title: 'From evidence to a verified, cited answer',
      nodes: [
        { id: 'ctx', label: 'Retrieved chunks', sub: 'with ids', icon: 'doc' },
        { id: 'llm', label: 'LLM', sub: 'claims + quotes', icon: 'llm' },
        { id: 'ver', label: 'Verifier', sub: 'quote match + NLI', icon: 'shield' },
        { id: 'ui', label: 'Response', sub: 'answer + sources', icon: 'browser' },
      ],
      steps: [
        { from: 'ctx', to: 'llm', label: '5 chunks as <chunk id=…>', detail: 'The prompt requires each claim to carry the chunk id and an exact supporting quote, and allows answerable=false.' },
        { from: 'llm', to: 'ver', label: '3 claims, each {text, chunk_id, quote}', detail: 'Example: "Unused leave up to 5 days carries over" → hr#2, quote "up to 5 days can be carried into the next year".' },
        { from: 'ver', to: 'ver', label: 'Does the quote exist in the chunk?', detail: 'A normalised substring check. A quote that is not in the cited chunk means a fabricated or misattributed citation.' },
        { from: 'ver', to: 'ver', label: 'Does the quote entail the claim?', detail: 'An NLI cross-encoder (or LLM judge) scores entailment. Claim 3 ("and it never expires") is not entailed: flagged.' },
        { from: 'ver', to: 'ui', label: 'Drop or soften unsupported claims', detail: 'Unsupported claims are removed or the answer is downgraded to partial. If none survive, the system abstains.' },
        { from: 'ui', to: 'ui', label: 'Answer + highlighted quotes', detail: 'The user sees the synthesis and, separately, the exact source sentences with links, so they can check for themselves.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Claim-level citations with quotes (structured output)',
      language: 'python',
      code: `# uv add openai pydantic
from openai import OpenAI
from pydantic import BaseModel, Field

client = OpenAI()

SYSTEM = """Answer the question using ONLY the chunks in <context>.
Break the answer into short factual claims. For each claim give the id of the chunk
that supports it and copy the exact sentence (verbatim) from that chunk as the quote.
If the context does not answer the question, set answerable=false, list what is
missing, and return no claims. Never use outside knowledge."""


class Claim(BaseModel):
    text: str
    chunk_id: str
    quote: str = Field(description="verbatim sentence copied from the chunk")


class GroundedAnswer(BaseModel):
    answerable: bool
    claims: list[Claim]
    missing: list[str] = Field(default_factory=list, description="aspects the context does not cover")


chunks = {
    "hr#1": "Full-time employees receive 24 days of paid annual leave per year.",
    "hr#2": "Unused annual leave up to 5 days can be carried into the next year. Carried days expire on 31 March.",
}
context = "\\n".join(f'<chunk id="{cid}">{text}</chunk>' for cid, text in chunks.items())


def grounded_answer(question: str) -> GroundedAnswer:
    resp = client.responses.parse(
        model="gpt-4.1-mini",
        temperature=0,
        input=[
            {"role": "system", "content": SYSTEM},
            {"role": "user", "content": f"<context>\\n{context}\\n</context>\\n\\nQuestion: {question}"},
        ],
        text_format=GroundedAnswer,
    )
    return resp.output_parsed


ans = grounded_answer("Can I carry over leave, and does it expire?")
for c in ans.claims:
    print(f"- {c.text} [{c.chunk_id}]  quote: \\"{c.quote}\\"")
print(grounded_answer("How much parental leave do I get?"))`,
      explanation:
        'Asking for a **verbatim quote** per claim turns grounding into something code can check. The schema also makes abstention explicit (`answerable`, `missing`) instead of hoping the model writes "I don\'t know" in prose.',
      output: '- Up to 5 unused days can be carried over [hr#2]  quote: "Unused annual leave up to 5 days can be carried into the next year."\n- Carried-over days expire on 31 March [hr#2]  quote: "Carried days expire on 31 March."\nanswerable=False claims=[] missing=[\'parental leave entitlement\']',
    },
    {
      title: 'Verify citations: quote match + NLI entailment',
      language: 'python',
      code: `# uv add sentence-transformers
import re

from sentence_transformers import CrossEncoder

nli = CrossEncoder("cross-encoder/nli-deberta-v3-base")
LABELS = ["contradiction", "entailment", "neutral"]   # label order from the model card


def norm(s: str) -> str:
    return re.sub(r"\\s+", " ", s).strip().lower()


def verify(answer: GroundedAnswer, chunks: dict[str, str], min_entail: float = 0.5) -> list[dict]:
    report = []
    for c in answer.claims:
        source = chunks.get(c.chunk_id)
        if source is None:
            report.append({"claim": c.text, "ok": False, "why": "unknown chunk id"})
            continue
        if norm(c.quote) not in norm(source):
            report.append({"claim": c.text, "ok": False, "why": "quote not found in cited chunk"})
            continue
        probs = nli.predict([(c.quote, c.text)], apply_softmax=True)[0]
        entail = float(probs[LABELS.index("entailment")])
        report.append({"claim": c.text, "ok": entail >= min_entail,
                       "why": f"entailment={entail:.2f}"})
    return report


bad = GroundedAnswer(answerable=True, claims=[
    Claim(text="Unused leave never expires", chunk_id="hr#2",
          quote="Carried days expire on 31 March."),
])
for row in verify(ans, chunks) + verify(bad, chunks):
    print(row)`,
      explanation:
        'Two cheap checks catch most citation failures: (1) the quote must exist in the cited chunk, which catches fabricated or misattributed citations; (2) an NLI model checks that the quote actually **entails** the claim, which catches "decorative" citations. An LLM judge can replace NLI for complex, multi-sentence claims, at higher cost.',
      output: "{'claim': 'Up to 5 unused days can be carried over', 'ok': True, 'why': 'entailment=0.97'}\n{'claim': 'Carried-over days expire on 31 March', 'ok': True, 'why': 'entailment=0.98'}\n{'claim': 'Unused leave never expires', 'ok': False, 'why': 'entailment=0.01'}",
    },
    {
      title: 'Provider-native citations: Anthropic Citations API',
      language: 'python',
      code: `# uv add anthropic   (export ANTHROPIC_API_KEY=...)
import anthropic

client = anthropic.Anthropic()

docs = [
    {"title": "Leave policy", "text": "Full-time employees receive 24 days of paid annual leave per year. "
                                      "Unused annual leave up to 5 days can be carried into the next year."},
    {"title": "IT policy", "text": "Laptops are refreshed every three years."},
]

content = [
    {"type": "document",
     "source": {"type": "text", "media_type": "text/plain", "data": d["text"]},
     "title": d["title"],
     "citations": {"enabled": True}}
    for d in docs
]
content.append({"type": "text", "text": "How many leave days can I carry over? "
                "If the documents do not say, reply that you don't know."})

msg = client.messages.create(
    model="claude-sonnet-4-5",
    max_tokens=512,
    messages=[{"role": "user", "content": content}],
)

for block in msg.content:
    if block.type == "text":
        print(block.text, end="")
        for cit in block.citations or []:
            print(f'\\n   ↳ [{cit.document_title}] "{cit.cited_text}"', end="")
print()`,
      explanation:
        'With citations enabled, Claude returns text blocks whose `citations` carry the exact `cited_text` span (plus document index and character offsets) from the documents you passed. That removes the "invented quote" problem, but you still need to verify support for blended claims and decide on abstention. Similar ideas exist in other providers\' file-search tools.',
      output: 'Up to 5 days of unused annual leave can be carried into the next year.\n   ↳ [Leave policy] "Unused annual leave up to 5 days can be carried into the next year."',
    },
    {
      title: 'Render evidence and synthesis separately',
      language: 'python',
      code: `def render(answer: GroundedAnswer, report: list[dict], sources: dict[str, dict]) -> str:
    ok = [c for c, r in zip(answer.claims, report) if r["ok"]]
    if not answer.answerable or not ok:
        missing = ", ".join(answer.missing) or "this topic"
        return f"I couldn't find information about {missing} in the knowledge base."

    lines = ["**Answer**"]
    lines += [f"- {c.text} [{c.chunk_id}]" for c in ok]
    if len(ok) < len(answer.claims):
        lines.append("_Some statements were removed because the sources did not support them._")
    if answer.missing:
        lines.append(f"_Not covered by the documents: {', '.join(answer.missing)}._")

    lines.append("\\n**Evidence**")
    for c in ok:
        src = sources[c.chunk_id]
        lines.append(f'> "{c.quote}"  \\n> — {src["title"]}, p.{src["page"]}')
    return "\\n".join(lines)


sources = {"hr#1": {"title": "HR Handbook", "page": 4}, "hr#2": {"title": "HR Handbook", "page": 5}}
print(render(ans, verify(ans, chunks), sources))`,
      explanation:
        'The answer section is model **synthesis**; the evidence section is **verbatim source text** with title and page. Unsupported claims are dropped and the user is told so. This format also makes audits trivial: every bullet maps to a highlighted quote.',
      output: '**Answer**\n- Up to 5 unused days can be carried over [hr#2]\n- Carried-over days expire on 31 March [hr#2]\n\n**Evidence**\n> "Unused annual leave up to 5 days can be carried into the next year."  \n> — HR Handbook, p.5\n> "Carried days expire on 31 March."  \n> — HR Handbook, p.5',
    },
  ],
  gotchas: [
    { title: 'Trusting the presence of citations', body: 'A bracketed id proves nothing. Verify that the id was provided, that the quote exists in that chunk, and that the quote supports the claim.' },
    { title: 'Citing at paragraph level only', body: 'One citation at the end of a five-sentence answer hides which sentence it supports. Cite per claim or per sentence.' },
    { title: 'Over-abstaining', body: 'An aggressive threshold or prompt makes the bot refuse answerable questions. Measure abstention on both answerable and unanswerable sets and tune for both.' },
    { title: 'Parametric "helpfulness" leaks', body: 'Models add background facts ("generally, companies also offer…") from memory. The prompt must forbid it, and verification should flag claims without support.' },
    { title: 'Stale sources', body: 'An answer can be perfectly grounded in an outdated policy. Store `updated_at`/version metadata, prefer the latest version and show the date in the citation.' },
  ],
  productionReality:
    '**What you will see:** claims that blend two chunks into something neither says, correct citations to an old document version, quote copies with small paraphrases that fail exact matching (normalise whitespace and punctuation, or use fuzzy matching), and NLI false negatives on long or numeric claims.\n\n**What to track:** faithfulness, citation precision, citation recall, abstention rate on answerable vs unanswerable questions, and the share of claims dropped by the verifier. A sudden rise in dropped claims usually means a retrieval regression or a prompt change.',
  tradeoffs: [
    { option: 'Prompt-only grounding', pros: 'Zero extra latency or cost', cons: 'No guarantee; citations may be decorative', useWhen: 'Prototypes, low-stakes internal tools' },
    { option: 'Structured claims + quote match', pros: 'Cheap deterministic check that catches fabricated citations', cons: 'Does not prove the quote supports the claim', useWhen: 'Default for production RAG' },
    { option: '+ NLI verification', pros: 'Catches unsupported claims cheaply (~10–50 ms per claim)', cons: 'Weak on numbers, long or multi-hop claims', useWhen: 'Regulated or customer-facing answers' },
    { option: '+ LLM judge verification', pros: 'Handles complex claims and multi-chunk support', cons: 'Extra LLM call, latency, judge can be wrong', useWhen: 'High-stakes answers, offline evaluation' },
    { option: 'Provider-native citations', pros: 'Exact spans and offsets, less prompt engineering', cons: 'Vendor-specific; still need support checks', useWhen: 'You already use that provider and want reliable span extraction' },
  ],
  interview: [
    { level: 'basic', q: 'What does it mean for a RAG answer to be grounded?', a: 'Every factual claim in the answer is supported by the retrieved evidence, not by the model\'s general knowledge or imagination. It is measured as faithfulness: the fraction of claims entailed by the context.' },
    { level: 'basic', q: 'How do you get a model to produce useful citations?', a: 'Give every chunk a stable id and metadata in the prompt, instruct the model to cite the id after each claim, and ideally use structured output with a list of claims each carrying a chunk id and a verbatim quote. Then map ids back to titles, pages and links in the UI.' },
    { level: 'intermediate', q: 'Why are citations not the same as grounding?', a: 'Because models produce citations as a learned format, not as a proof. A citation can point to a chunk that is on-topic but does not support the claim, supports only part of it, or does not exist. Grounding requires that the cited text actually entails the claim, which you verify with quote matching, NLI or an LLM judge, and measure as citation precision.' },
    { level: 'intermediate', q: 'How do you decide when the system should say "I don\'t know"?', a: 'Combine signals: a calibrated threshold on the top reranker score before generation, an explicit `answerable` field in the model output, and post-hoc verification (if no claims survive, abstain). Tune on a golden set containing both answerable and unanswerable questions, tracking false abstentions and false answers, and give a helpful fallback path in the refusal.' },
    { level: 'intermediate', q: 'How would you verify citations automatically?', a: 'Check that each cited id was in the supplied context; require a verbatim quote and check it appears (after normalisation) in the cited chunk; run an NLI cross-encoder with the quote as premise and claim as hypothesis, or an LLM judge for complex claims; drop or flag claims below an entailment threshold. Log citation precision as a metric.' },
    { level: 'intermediate', q: 'What is the difference between faithfulness and answer correctness?', a: 'Faithfulness asks whether the answer is supported by the retrieved context. Correctness asks whether it matches the truth or a reference answer. A faithful answer can be wrong if the retrieved document is outdated or wrong; a correct answer can be unfaithful if the model used memory. You want both, and you debug them differently.' },
    { level: 'advanced', q: 'A legal team says your assistant cited the right contract but misstated a clause. How do you prevent this class of error?', a: 'This is a support failure, not retrieval. Move to claim-level citations with verbatim quotes, verify entailment with an NLI model or a strong LLM judge, and for high-stakes outputs display the quote next to each claim so the reader compares directly. Lower temperature, instruct the model to preserve exact numbers, dates and conditions, and add these failure cases to the eval set with citation precision as a release gate.' },
    { level: 'advanced', q: 'Design a UX that keeps evidence and synthesis distinguishable.', a: 'Show the generated answer with inline citation markers; clicking a marker opens the source with the exact quoted span highlighted. Keep a separate evidence panel with verbatim quotes, document titles, versions and dates. Label inferences explicitly ("inferred from [2] and [4]"). Indicate when statements were removed by verification or when the documents do not cover part of the question.' },
    { level: 'advanced', q: 'Your abstention rate jumped from 8% to 30% after a deploy. How do you investigate?', a: 'Segment abstentions by reason: retrieval gate (scores below threshold), model `answerable=false`, or verifier dropped all claims. If the gate fires more, look for an index or embedding change (model mismatch, a failed re-index, a filter bug). If the model abstains more, diff the prompt and model version. If the verifier drops more, check quote formatting or NLI threshold changes. Compare on the golden set before and after, then roll back the culprit.' },
  ],
  quiz: [
    { q: 'An answer cites [doc-3] for a claim, and doc-3 is about a related topic but does not state the claim. This is…', options: ['Grounded', 'A decorative/unsupported citation', 'A retrieval failure', 'Correct abstention'], answer: 1, explain: 'The citation exists but does not support the claim, so the answer is not grounded.' },
    { q: 'Which check catches a fabricated quote cheaply?', options: ['Raising temperature', 'Checking the quote appears verbatim in the cited chunk', 'Increasing k', 'Using HyDE'], answer: 1, explain: 'A normalised substring match is deterministic and nearly free.' },
    { q: 'In NLI-based verification, the premise and hypothesis are…', options: ['Question and answer', 'Source quote and claim', 'Claim and question', 'Two chunks'], answer: 1, explain: 'We check whether the source text (premise) entails the claim (hypothesis).' },
    { q: 'Which metric measures whether claims are supported by retrieved context?', options: ['Recall@k', 'Faithfulness', 'MRR', 'Latency'], answer: 1, explain: 'Faithfulness is the share of claims entailed by the context.' },
    { q: 'The documents cover part of the question. The best response is…', options: ['Refuse entirely', 'Answer fully using general knowledge for the gaps', 'Answer the covered part with citations and state what is not covered', 'Ask the user to rephrase'], answer: 2, explain: 'Partial answers with explicit gaps are more useful than both refusal and guessing.' },
    { q: 'Why include unanswerable questions in a RAG golden set?', options: ['To test latency', 'To measure whether the system abstains instead of hallucinating', 'To increase recall', 'They are required by vector DBs'], answer: 1, explain: 'Without them you cannot measure false answers on questions the corpus does not cover.' },
  ],
  cheatsheet: [
    { k: 'Grounded', v: 'every claim entailed by retrieved context' },
    { k: 'Citation precision', v: 'cited source actually supports the claim' },
    { k: 'Citation recall', v: 'every claim has a supporting citation' },
    { k: 'Schema', v: '{answerable, claims[{text, chunk_id, quote}], missing[]}' },
    { k: 'Cheap check', v: 'id ∈ provided ids AND quote ⊂ chunk text' },
    { k: 'Support check', v: 'NLI(premise=quote, hypothesis=claim) or LLM judge' },
    { k: 'Abstain layers', v: 'score gate → answerable flag → verifier drops all claims' },
    { k: 'Partial answer', v: 'answer covered facets + "documents don\'t cover X"' },
    { k: 'UI', v: 'synthesis with markers + verbatim highlighted evidence panel' },
    { k: 'Metrics', v: 'faithfulness, citation P/R, abstention accuracy (both directions)' },
  ],
  commonWrongAnswers: [
    { wrong: '"If the answer has citations, it is grounded."', right: 'Only if each cited source actually supports its claim; that must be verified.' },
    { wrong: '"Abstaining more is always safer."', right: 'Over-abstention on answerable questions destroys usefulness and trust; tune both error types.' },
    { wrong: '"A faithful answer is a correct answer."', right: 'Faithful means supported by context; the context itself can be outdated or wrong.' },
  ],
  topicNotes: {
    'Answering from evidence':
      'Instruct the model to use only the supplied context, forbid outside knowledge, and gate generation on retrieval confidence. Grounding is measured as **faithfulness**: the share of answer claims entailed by the retrieved chunks.',
    'Attaching claims to sources':
      'Split the answer into claims and attach a chunk id (and ideally a verbatim quote) to each, via structured output. Map ids to document title, page/section, version and link for display.\n\n```python\nclass Claim(BaseModel):\n    text: str\n    chunk_id: str\n    quote: str\n```',
    'Citations are not grounding':
      'Models generate citations as a format, so they can be decorative, partial, blended or fabricated. Verify: the id was provided, the quote is in the chunk, and the quote entails the claim (NLI or LLM judge). Track **citation precision**.',
    'Abstaining on insufficient evidence':
      'Abstain when retrieval scores are below a calibrated threshold, when the model marks `answerable=false`, or when verification removes every claim. Prefer partial answers that state what is missing, and always offer a next step. Measure false answers and false abstentions on a golden set.',
    'Keeping evidence and synthesis distinct':
      'Show model-written synthesis separately from verbatim evidence: inline citation markers plus a sources panel with highlighted quotes, titles and dates. Label inferences explicitly and tell the user when unsupported statements were removed.',
  },
  videos: [
    { id: '41XDn81nR5c', topic: 'Abstaining on insufficient evidence', note: 'CampusX on Corrective RAG: grading retrieved evidence and reacting when it is weak instead of answering blindly.' },
    { id: 'BbO_XaEjzaA', topic: 'Citations are not grounding', note: 'CampusX on Self-RAG: checking whether a generated answer is actually supported by the retrieved documents.' },
  ],
  practice: {
    title: 'Ship verified citations and calibrated abstention',
    steps: [
      'Change your RAG output to the `GroundedAnswer` schema with per-claim quotes.',
      'Implement `verify()` with quote matching and an NLI model; drop unsupported claims.',
      'Build a golden set: 25 answerable and 10 unanswerable questions, plus 5 partially answerable ones.',
      'Measure faithfulness, citation precision and abstention accuracy (answerable vs unanswerable).',
      'Render answers with a separate evidence section and review 10 outputs by hand.',
    ],
    stretch: ['Compare NLI verification with an LLM judge on 50 claims; report agreement and cost.', 'Try the Anthropic Citations API on the same set and compare citation precision.'],
  },
};
