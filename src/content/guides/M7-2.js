export default {
  summary:
    'The three ways to execute an eval (programmatic code, human review, LLM-as-a-Judge), the difference between reference-based and reference-free scoring, when you truly need a golden answer key, and how to match the scoring method to the kind of behaviour you are testing.',
  difficulty: 'intermediate',
  estMinutes: 70,
  whyInterviewersAsk: [
    '"How do you evaluate open-ended outputs?" is the follow-up to every eval answer, and "LLM-as-a-judge" alone is not a complete answer.',
    'They want to see you pick the cheapest reliable method per criterion instead of throwing GPT at everything.',
    'Judge bias (position, verbosity, self-preference) and calibration against humans are favourite advanced probes.',
    'Knowing when a golden dataset is required shows you understand cost and coverage trade-offs.',
  ],
  keyTerms: [
    { term: 'Programmatic eval', definition: 'A scorer written in code: exact match, regex, JSON-schema validation, SQL execution, unit tests, string similarity.' },
    { term: 'Human eval', definition: 'People (domain experts, annotators or users) rate or label outputs. The ground truth for subjective quality, but slow and costly.' },
    { term: 'LLM-as-a-Judge', definition: 'A (usually strong) LLM scores another model\'s output against a rubric, a reference, or another output.' },
    { term: 'Reference-based', definition: 'Scoring compares the output to a known expected answer (a reference / ground truth).' },
    { term: 'Reference-free', definition: 'Scoring judges the output on its own or against the input and context, with no expected answer (e.g. "is it faithful to the retrieved context?").' },
    { term: 'Golden dataset', definition: 'Curated inputs paired with verified expected outputs or facts, used as an answer key.' },
    { term: 'Pairwise comparison', definition: 'A judge sees two outputs for the same input and picks the better one. More stable than absolute scores.' },
    { term: 'Calibration / agreement', definition: 'How closely a judge\'s labels match human labels, measured with accuracy, Cohen\'s kappa or correlation.' },
    { term: 'Rubric', definition: 'Written scoring criteria with explicit levels, e.g. "1 = unsupported claim present, 0 = all claims supported".' },
  ],
  concept: {
    analogy:
      'Grading an exam: a **multiple-choice section** is marked by a machine with an answer key (programmatic, reference-based). An **essay** is marked by a teacher with a rubric (human, often reference-free). When there are 10,000 essays, you train a **teaching assistant** to mark with the same rubric and spot-check their work (LLM-as-a-judge, calibrated against humans).',
    plain:
      'For every criterion ask two questions. **Who or what grades it?** Code if the property is mechanical, a judge model if it is about meaning, humans if it is subjective or high stakes. **Grade against what?** A known correct answer if one exists (reference-based), otherwise the input, the source documents or a rubric (reference-free).',
    precise:
      'An evaluation method is defined by its **executor** (programmatic function, human annotator, LLM judge) and its **paradigm** (reference-based: score = f(output, reference); reference-free: score = f(output, input, context, rubric)). Judges can produce **pointwise** scores (binary or Likert), **pairwise** preferences, or **extracted claims** that are then verified. Any non-programmatic scorer is itself a model that must be validated against human labels before its scores are trusted.',
    internals: [
      {
        heading: '1. The three executors compared',
        body:
          '| | Programmatic | Human | LLM-as-a-Judge |\n|---|---|---|---|\n| Cost per case | ~0 | $0.10–$10+ | ~$0.001–$0.05 |\n| Speed | ms | hours–days | seconds |\n| Consistency | perfect | varies by rater | good with rubric, has biases |\n| Handles meaning | no | yes | yes |\n| Best for | format, exact facts, SQL results, tool names | subjective quality, gold labels, calibration | faithfulness, relevance, rubric criteria at scale |\n\nPractical layering: **run code checks first** (they are free and catch obvious failures), then LLM judges on what remains, and use humans to **label a calibration set** and audit a sample each week.',
      },
      {
        heading: '2. Making LLM judges trustworthy',
        body:
          '- **Binary or low-cardinality scales** ("supported / not supported") agree with humans far better than 1–10 scores.\n- **One criterion per judge call.** A judge asked about tone, accuracy and format at once blurs them together.\n- **Ask for reasoning before the verdict** and return structured JSON.\n- **Known biases:** position bias (prefers the first answer in pairwise), verbosity bias (prefers longer answers), self-preference (prefers its own model family), and sycophancy toward confident wording. Mitigate by swapping positions, length-controlling, using a different model family as judge, and few-shot examples of borderline cases.\n- **Validate:** label 100–200 cases by hand, compute agreement (accuracy, Cohen\'s kappa), and iterate on the judge prompt until it matches humans. Re-check when you change judge model.',
      },
      {
        heading: '3. Reference-based vs reference-free',
        body:
          '**Reference-based** examples: exact match on a classification label, SQL result-set equality, "does the answer contain the expected fact?", semantic similarity to an ideal answer, DeepEval Contextual Recall (needs `expected_output`).\n\n**Reference-free** examples: faithfulness to retrieved context, answer relevance to the question, toxicity, tone, JSON validity, "did the agent finish within 10 steps?".\n\nReference-free metrics scale to live production traffic, where no answer key exists. Reference-based metrics catch **correctness** failures that reference-free ones miss: an answer can be perfectly faithful to the wrong document.',
      },
      {
        heading: '4. When do you need a golden dataset?',
        body:
          'You need an answer key when **correctness depends on facts the judge cannot verify from the input alone**: domain answers (policy, medical, legal, your company\'s data), retrieval evaluation (which chunks *should* have been retrieved), classification/extraction tasks, and Text-to-SQL. You can rely on judge-only, reference-free evaluation when the criterion is **intrinsic** to the output and its context (tone, format, faithfulness to provided context, safety refusals) or when you compare two versions pairwise. Most real suites combine a smaller golden set for correctness with reference-free metrics on a larger or live sample.',
      },
      {
        heading: '5. Match method to behaviour',
        body:
          '| Behaviour type | Example | Method |\n|---|---|---|\n| Deterministic | valid JSON, right tool name, SQL returns correct rows | Programmatic, reference-based |\n| Semantic | answer contains the right facts, faithful to context | LLM judge (with reference if correctness matters) |\n| Subjective | tone, helpfulness, brand voice | Human labels → calibrated LLM judge, pairwise |\n| Operational | latency, tokens, cost, error rate | Instrumentation / tracing, thresholds |',
      },
    ],
  },
  animations: [
    {
      title: 'Choosing a scorer for one criterion',
      nodes: [
        { id: 'crit', label: 'Criterion', sub: 'e.g. "faithful to policy"', icon: 'doc' },
        { id: 'code', label: 'Programmatic', sub: 'schema / regex / exec', icon: 'code' },
        { id: 'judge', label: 'LLM judge', sub: 'rubric + JSON verdict', icon: 'llm' },
        { id: 'human', label: 'Human labels', sub: 'calibration set', icon: 'user' },
        { id: 'score', label: 'Trusted score', icon: 'chart' },
      ],
      steps: [
        { from: 'crit', to: 'code', label: 'Is it mechanical?', detail: 'If the property can be checked by code (JSON schema, tool name, SQL result equality, word count), use code. It is free, fast and exact. Done.' },
        { from: 'crit', to: 'judge', label: 'About meaning?', detail: 'If the criterion depends on meaning (faithfulness, relevance, completeness), write a binary rubric and ask an LLM judge for reasoning plus a JSON verdict.' },
        { from: 'judge', to: 'human', label: 'Validate the judge', detail: 'Experts label 100–200 outputs. Compare judge verdicts with human labels and compute agreement (accuracy, Cohen\'s kappa).' },
        { from: 'human', to: 'judge', label: 'Refine rubric', detail: 'Where the judge disagrees, add few-shot examples of borderline cases or split the criterion. Repeat until agreement is acceptable (e.g. kappa > 0.7).' },
        { from: 'judge', to: 'score', label: 'Run at scale', detail: 'The calibrated judge now scores thousands of offline cases or a sample of live traffic cheaply.' },
        { from: 'code', to: 'score', label: 'Combine', detail: 'Code checks and judge scores are reported per criterion, never merged into one opaque number.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Programmatic scorers: exact, schema, SQL execution',
      language: 'python',
      code: `# uv add pydantic
import json
import sqlite3
from pydantic import BaseModel, ValidationError


class Ticket(BaseModel):
    intent: str
    priority: int


def exact_match(output: str, reference: str) -> bool:
    return output.strip().lower() == reference.strip().lower()


def valid_schema(output: str) -> bool:
    try:
        Ticket.model_validate_json(output)
        return True
    except ValidationError:
        return False


def sql_result_match(pred_sql: str, gold_sql: str, db: sqlite3.Connection) -> bool:
    """Execution accuracy: compare result sets, not SQL text."""
    try:
        pred = set(db.execute(pred_sql).fetchall())
    except sqlite3.Error:
        return False
    return pred == set(db.execute(gold_sql).fetchall())


db = sqlite3.connect(":memory:")
db.executescript("CREATE TABLE users(id INT, country TEXT); INSERT INTO users VALUES (1,'IN'),(2,'US'),(3,'IN');")

print(exact_match("Refund ", "refund"))
print(valid_schema('{"intent": "refund", "priority": "high"}'))
print(sql_result_match("SELECT id FROM users WHERE country='IN'",
                       "SELECT id FROM users WHERE country = 'IN' ORDER BY id", db))`,
      explanation:
        'Three reference-based programmatic metrics. Note that SQL is compared by **executing** both queries: two textually different queries can be equally correct. Schema validation catches the very common "priority came back as a string" failure for free.',
      output: 'True\nFalse\nTrue',
    },
    {
      title: 'A reference-free LLM judge with a binary rubric',
      language: 'python',
      code: `# uv add openai pydantic
from openai import OpenAI
from pydantic import BaseModel

client = OpenAI()
JUDGE_MODEL = "gpt-4.1"  # ideally a different family from the model being judged


class Verdict(BaseModel):
    reasoning: str
    supported: bool


JUDGE_PROMPT = """You are grading a support answer for FAITHFULNESS.
Rubric: supported=true only if EVERY factual claim in the ANSWER is backed by the CONTEXT.
Claims not in the context (even if true in the real world) make it unsupported.
Think step by step in "reasoning", then give the verdict.
Return JSON: {{"reasoning": str, "supported": bool}}

CONTEXT:
{context}

ANSWER:
{answer}"""


def judge_faithfulness(context: str, answer: str) -> Verdict:
    resp = client.chat.completions.create(
        model=JUDGE_MODEL,
        temperature=0,
        response_format={"type": "json_object"},
        messages=[{"role": "user", "content": JUDGE_PROMPT.format(context=context, answer=answer)}],
    )
    return Verdict.model_validate_json(resp.choices[0].message.content)


ctx = "Bereavement fares must be requested before travel. No retroactive refunds."
print(judge_faithfulness(ctx, "You can apply within 90 days after your flight.").supported)
print(judge_faithfulness(ctx, "Please request the bereavement fare before you fly.").supported)`,
      explanation:
        'This judge is **reference-free**: it needs only the context and the answer, so it can run on live traffic. Good practice baked in: one criterion, binary verdict, reasoning first, JSON output validated with Pydantic, temperature 0, and a judge model from a different family where possible.',
      output: 'False\nTrue',
    },
    {
      title: 'Pairwise judging with position swap, then calibrate against humans',
      language: 'python',
      code: `# uv add scikit-learn  (re-uses client from above)
from sklearn.metrics import cohen_kappa_score

PAIR_PROMPT = """Question: {q}
Answer A: {a}
Answer B: {b}
Which answer is more helpful AND accurate? Reply with exactly one letter: A, B, or T (tie)."""


def pick(q: str, a: str, b: str) -> str:
    out = client.chat.completions.create(
        model=JUDGE_MODEL, temperature=0, max_tokens=1,
        messages=[{"role": "user", "content": PAIR_PROMPT.format(q=q, a=a, b=b)}],
    ).choices[0].message.content.strip().upper()
    return out if out in {"A", "B", "T"} else "T"


def pairwise(q: str, x: str, y: str) -> str:
    first = pick(q, x, y)              # x in position A
    second = pick(q, y, x)             # swapped
    second = {"A": "B", "B": "A", "T": "T"}[second]
    return first if first == second else "T"  # inconsistent -> tie (position bias)


# Calibration: compare judge labels with human labels on the same items
human = [1, 0, 1, 1, 0, 1, 0, 0, 1, 1]
judge = [1, 0, 1, 0, 0, 1, 0, 1, 1, 1]
acc = sum(h == j for h, j in zip(human, judge)) / len(human)
print(f"accuracy={acc:.2f}  kappa={cohen_kappa_score(human, judge):.2f}")`,
      explanation:
        'Pairwise comparison is the most robust way to judge subjective quality between two versions. Running both orders and treating disagreement as a tie neutralises **position bias**. Cohen\'s kappa corrects raw agreement for chance; aim for > 0.6 (substantial) before trusting a judge, > 0.8 for high-stakes gates.',
      output: 'accuracy=0.80  kappa=0.58',
    },
  ],
  gotchas: [
    { title: 'Likert 1–10 scores', body: 'Judges cluster around 7–8 and drift between runs. Use binary pass/fail per criterion, or a 3-level scale with a written definition for each level.' },
    { title: 'Judging with the same model you are testing', body: 'Self-preference bias inflates scores. Use a different (and usually stronger) model family as judge, or at least validate against humans.' },
    { title: 'Trusting an unvalidated judge', body: 'A judge prompt is a classifier with unknown accuracy until you measure it. Always build a small human-labelled calibration set.' },
    { title: 'Reference-free only', body: 'Faithfulness to context does not mean correct: if retrieval fetched the wrong policy, a faithful answer is still wrong. Pair reference-free metrics with a golden set for correctness.' },
    { title: 'Exact match on free text', body: '"Refund within 7 days" vs "You have seven days for a refund" fails exact match. Use exact match only for labels, IDs and numbers; use semantic or judge scoring for prose.' },
  ],
  productionReality:
    '**Judge drift:** you upgrade the judge model and every score shifts by five points, which looks like a product regression. Pin the judge model version and re-run calibration when you change it.\n\n**Cost:** a five-metric judge suite on 1,000 cases with a frontier model can cost real money per run. Run cheap programmatic checks first, use a smaller judge for low-risk criteria, cache judge results by (input, output, judge version) hash, and sample live traffic rather than scoring all of it.\n\n**Human review that scales:** use annotation queues (Phoenix, LangSmith, Braintrust and similar tools all have them) so domain experts label in a UI, and feed labels back into judge calibration.',
  tradeoffs: [
    { option: 'Programmatic', pros: 'Free, instant, perfectly consistent', cons: 'Blind to meaning; brittle for free text', useWhen: 'Formats, labels, tool calls, SQL, numbers' },
    { option: 'LLM-as-a-Judge', pros: 'Scales semantic judgment cheaply; works reference-free', cons: 'Biases, drift, needs calibration, costs tokens', useWhen: 'Faithfulness, relevance, completeness, rubric criteria' },
    { option: 'Human eval', pros: 'Ground truth for subjective and expert quality', cons: 'Slow, expensive, inter-rater disagreement', useWhen: 'Calibration sets, high-stakes launches, new domains' },
  ],
  interview: [
    { level: 'basic', q: 'What are the main ways to evaluate LLM outputs?', a: 'Three executors: **programmatic** (code: exact match, regex, schema validation, executing SQL or unit tests), **human** (experts or users rate or label), and **LLM-as-a-judge** (a model scores outputs against a rubric, a reference, or another output). In practice I layer them: code checks first, LLM judges for semantic criteria at scale, and humans to calibrate the judges and audit samples.' },
    { level: 'basic', q: 'What is the difference between reference-based and reference-free evaluation?', a: 'Reference-based compares the output to a known expected answer: exact match on a label, SQL result equality, "contains the expected facts". Reference-free scores the output using only the input, context or a rubric: faithfulness to retrieved context, relevance, tone, toxicity. Reference-free scales to live traffic where no answer key exists; reference-based is needed to verify correctness against facts the judge cannot see.' },
    { level: 'intermediate', q: 'How do you make an LLM judge reliable?', a: 'One criterion per call, a binary or 3-level rubric with written definitions, reasoning before the verdict, structured JSON output, temperature 0, and few-shot examples of borderline cases. Use a different model family to avoid self-preference, swap positions in pairwise comparisons, and control for length. Most importantly, validate it: label 100–200 examples by hand, measure accuracy and Cohen\'s kappa, and iterate on the prompt until agreement is acceptable. Pin the judge version.' },
    { level: 'intermediate', q: 'When do you need a golden dataset, and when can you skip it?', a: 'I need one when correctness depends on facts outside the output and its context: company-specific answers, classification or extraction labels, Text-to-SQL, and retrieval evaluation (which chunks should be retrieved). I can rely on judge-only, reference-free scoring for intrinsic properties like tone, format, faithfulness to provided context and safety refusals, or when comparing two versions pairwise. Most suites use a smaller golden set plus reference-free metrics on a larger sample.' },
    { level: 'intermediate', q: 'Name biases of LLM judges and how to mitigate each.', a: '**Position bias**: prefers the first (or second) answer; run both orders and treat disagreement as a tie. **Verbosity bias**: prefers longer answers; instruct against it, length-normalise, or compare equal-length outputs. **Self-preference**: favours its own family; use a different judge family. **Leniency / score clustering** on 1–10 scales; use binary rubrics. **Sycophancy to confident tone**; require claim-level verification against context.' },
    { level: 'intermediate', q: 'Which method would you use for: JSON validity, tone, latency, factual correctness of a policy answer?', a: 'JSON validity: programmatic schema check. Tone: subjective, so human labels to define it, then a calibrated pairwise or binary LLM judge. Latency: operational, from tracing/instrumentation with a p95 threshold. Factual correctness of a policy answer: semantic and needs a reference, so an LLM judge comparing the answer to a golden answer or the gold policy passage.' },
    { level: 'advanced', q: 'Your LLM judge says faithfulness is 95%, but users keep reporting wrong answers. What is going on?', a: 'Faithfulness is reference-free: it only checks that the answer agrees with the retrieved context. If retrieval returns the wrong or outdated document, a faithful answer is still wrong. I would add reference-based correctness on a golden set and retrieval metrics (contextual recall) to see whether the right chunks are retrieved. I would also check the judge itself against human labels on the reported cases; it may be too lenient.' },
    { level: 'advanced', q: 'How would you measure whether your judge is good enough to gate releases?', a: 'Build a stratified calibration set (including hard borderline cases) labelled by at least two domain experts, measure inter-annotator agreement to know the ceiling, then measure judge agreement with the consensus label using accuracy, precision/recall on the failure class, and Cohen\'s kappa. For a gate I care most about **recall on failures** (the judge must not miss bad outputs). I would require kappa close to human-human agreement and re-validate on every judge model or prompt change.' },
    { level: 'advanced', q: 'Why are pairwise comparisons often preferred over absolute scores?', a: 'Relative judgments are easier and more consistent for both humans and models: "which is better?" has less ambiguity than "is this a 7 or an 8?". Pairwise results aggregate cleanly into win rates or Bradley-Terry/Elo ratings and directly answer the release question "is v2 better than v1?". The downsides are position bias (solve with swapping) and that they do not tell you whether either output is actually acceptable, so I combine them with absolute pass/fail gates on critical criteria.' },
  ],
  quiz: [
    { q: 'Which criterion is best scored programmatically?', options: ['Empathy', 'Faithfulness to sources', 'Output parses as the required JSON schema', 'Overall helpfulness'], answer: 2, explain: 'Schema validity is mechanical: code is exact and free.' },
    { q: 'Faithfulness to retrieved context is an example of...', options: ['Reference-based evaluation', 'Reference-free evaluation', 'Human-only evaluation', 'A system metric'], answer: 1, explain: 'It needs only the answer and the context, not an expected answer.' },
    { q: 'How do you mitigate position bias in pairwise judging?', options: ['Use a 1–10 scale', 'Run both orderings and treat disagreement as a tie', 'Increase temperature', 'Use the same model as the one being tested'], answer: 1, explain: 'Swapping positions reveals and neutralises order preference.' },
    { q: 'Which task most clearly requires a golden dataset?', options: ['Checking tone', 'Checking toxicity', 'Text-to-SQL correctness', 'Checking response length'], answer: 2, explain: 'You need gold queries or result sets to know whether the SQL is correct.' },
    { q: 'Cohen\'s kappa is used to...', options: ['Measure latency', 'Measure agreement between judge and human labels beyond chance', 'Count tokens', 'Rank models on a leaderboard'], answer: 1, explain: 'Kappa corrects raw agreement for agreement expected by chance.' },
    { q: 'Which judge setup is generally most reliable?', options: ['One prompt scoring five criteria 1–10', 'Binary verdict on a single criterion with reasoning and JSON output', 'Free-text opinion', 'Score from the model being evaluated'], answer: 1, explain: 'Single-criterion binary rubrics with reasoning agree best with humans.' },
  ],
  cheatsheet: [
    { k: 'Executors', v: 'programmatic · human · LLM-as-a-Judge' },
    { k: 'Paradigms', v: 'reference-based (vs answer key) · reference-free (vs input/context/rubric)' },
    { k: 'Layering', v: 'code checks → LLM judge → human calibration/audit' },
    { k: 'Judge rubric', v: 'one criterion, binary, reasoning first, JSON out, temp 0' },
    { k: 'Judge biases', v: 'position · verbosity · self-preference · leniency' },
    { k: 'Pairwise', v: 'swap order; disagreement = tie; aggregate to win rate' },
    { k: 'Calibrate', v: '100–200 human labels; kappa > 0.6 ok, > 0.8 for gates' },
    { k: 'Golden needed', v: 'domain facts, labels, SQL, retrieval ground truth' },
    { k: 'Judge-only ok', v: 'tone, format, faithfulness-to-context, safety refusals' },
    { k: 'Behaviour → method', v: 'deterministic→code · semantic→judge · subjective→human+judge · operational→tracing' },
  ],
  commonWrongAnswers: [
    { wrong: '"We just use GPT-4 to score everything 1 to 10."', right: 'Use code where possible, binary single-criterion rubrics for judges, and validate judges against human labels.' },
    { wrong: '"High faithfulness means the answer is correct."', right: 'Faithfulness only means consistent with retrieved context; correctness needs a reference or correct retrieval.' },
    { wrong: '"Human eval is always best."', right: 'Humans are the ground truth for subjective quality but are slow, expensive and inconsistent; use them to calibrate scalable judges.' },
  ],
  topicNotes: {
    'Programmatic, human & LLM-as-a-Judge':
      '**Programmatic** scorers are code (exact match, regex, schema, SQL execution): free and exact but blind to meaning. **Human** eval is the ground truth for subjective quality but slow and expensive. **LLM-as-a-Judge** scales semantic grading using a rubric but has biases and must be calibrated against human labels. Layer them: code first, judges next, humans for calibration and audit.',
    'Reference-based vs reference-free':
      '**Reference-based** metrics compare output to an expected answer (label accuracy, SQL result equality, contains-expected-facts). **Reference-free** metrics need only the input, context or rubric (faithfulness, relevance, toxicity, tone) and can run on live traffic. Reference-free metrics cannot detect "faithful to the wrong document"; reference-based ones can.',
    'When a Golden Dataset is required':
      'You need an answer key when correctness depends on facts a judge cannot verify from the output and its context: company-specific answers, labels, Text-to-SQL, and which chunks retrieval *should* return. Judge-only evaluation is enough for intrinsic properties (tone, format, faithfulness-to-context, refusal behaviour) and for pairwise version comparisons.',
    'Matching method to behaviour':
      'Deterministic behaviour → programmatic checks. Semantic behaviour → LLM judge, with a reference when correctness matters. Subjective behaviour → human labels, then a calibrated (often pairwise) judge. Operational behaviour (latency, tokens, cost, errors) → tracing and thresholds, not judges.',
  },
  videos: [
    { id: '20U6INQJyyU', topic: 'Programmatic, human & LLM-as-a-Judge', note: 'Collecting human feedback by annotating traces, the raw material for judge calibration.' },
  ],
  practice: {
    title: 'Build and calibrate a judge',
    steps: [
      'Take 50 outputs from any LLM feature and label each pass/fail on one criterion (e.g. faithfulness) yourself.',
      'Write a binary LLM judge for that criterion with reasoning-first JSON output.',
      'Run it on the 50 items and compute accuracy and Cohen\'s kappa against your labels.',
      'Inspect disagreements, add two few-shot examples, and re-measure.',
      'Add a programmatic pre-check that removes obviously broken outputs before the judge runs.',
    ],
    stretch: ['Swap the judge to a different model family and compare agreement and cost per 1,000 judgments.'],
  },
};
