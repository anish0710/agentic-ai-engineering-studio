export default {
  summary:
    'How foundation models are measured: the core capability areas (knowledge, reasoning, math, code, instruction following, long context, multimodal, safety, tool use), what a benchmark is made of, how public leaderboards rank models, and why benchmark numbers must be read with suspicion.',
  difficulty: 'intermediate',
  estMinutes: 70,
  whyInterviewersAsk: [
    '"Model X scores 90% on MMLU, should we use it?" is a test of whether you can read benchmark claims critically.',
    'Knowing which benchmark measures which capability lets you shortlist models quickly and defend the choice.',
    'Contamination, saturation and configuration gaming are common discussion points in senior and research-adjacent roles.',
    'Understanding benchmark anatomy is the foundation for building your own custom evals (M7.6).',
  ],
  keyTerms: [
    { term: 'Benchmark', definition: 'A fixed dataset plus a prompt format, run configuration and scoring rule, used to compare models on one capability.' },
    { term: 'Few-shot / zero-shot', definition: 'Whether solved examples are included in the prompt (5-shot = five examples) or not.' },
    { term: 'pass@k', definition: 'Probability that at least one of k sampled solutions is correct (common for code). pass@1 is the honest single-try number.' },
    { term: 'Leaderboard', definition: 'A public ranking of models on one or many benchmarks, or on human preference votes.' },
    { term: 'Data contamination', definition: 'Benchmark questions or answers leaked into the model\'s training data, inflating its score.' },
    { term: 'Saturation', definition: 'When top models all score near the ceiling, so the benchmark can no longer tell them apart.' },
    { term: 'Benchmark overfitting', definition: 'Optimising a model (or prompts) for a benchmark until the score rises without the underlying capability improving (Goodhart\'s law).' },
    { term: 'Elo / Bradley-Terry rating', definition: 'A rating computed from pairwise wins and losses, used by LMArena to rank models by human preference.' },
  ],
  concept: {
    analogy:
      'Benchmarks are like **standardised exams** for models. A high SAT score tells you a student is probably strong, but not whether they will be a good surgeon. And if the exam questions were leaked online last year, or one school let students use calculators while another did not, the scores stop being comparable. Reading benchmarks well means asking *what was tested, under what conditions, and could the answers have leaked?*',
    plain:
      'Model makers publish scores on public tests: knowledge quizzes, math competitions, coding tasks, tool-use simulations. Leaderboards collect these, or collect human votes, and rank models. They are great for building a shortlist, and dangerous as a final answer, because tests get leaked, get too easy, and are run with different settings by different labs.',
    precise:
      'A benchmark result is a function of **(dataset, prompt template, run configuration, scoring method, aggregation)**. Change any element (number of shots, chain-of-thought, temperature, majority voting, tool access, answer-extraction regex) and the score changes, sometimes by 10+ points. Valid comparison requires holding all five constant. Validity also requires that test items are **unseen** (no contamination) and that the benchmark is **not saturated** (headroom remains).',
    internals: [
      {
        heading: '1. Core capabilities and representative benchmarks',
        body:
          '| Capability | Representative benchmarks (2025) |\n|---|---|\n| Knowledge | MMLU (saturated), MMLU-Pro, GPQA Diamond, SimpleQA |\n| Reasoning | BIG-Bench Hard, ARC-AGI, Humanity\'s Last Exam |\n| Mathematics | GSM8K (saturated), MATH, AIME 2024/2025, FrontierMath |\n| Coding | HumanEval (saturated), LiveCodeBench, SWE-bench Verified, Aider Polyglot |\n| Instruction following | IFEval, IFBench, MT-Bench / Arena-Hard |\n| Long context | Needle-in-a-haystack, RULER, LongBench v2, MRCR |\n| Multimodal | MMMU, MathVista, ChartQA, Video-MME |\n| Safety | HarmBench, XSTest (over-refusal), StrongREJECT |\n| Tool use / agents | BFCL (function calling), τ-bench, GAIA, OSWorld, Terminal-Bench |',
      },
      {
        heading: '2. Anatomy of a benchmark',
        body:
          '1. **Dataset**: the items (questions, problems, repos), their answers or tests, and splits (dev/test, often a hidden test set).\n2. **Prompts**: template, system prompt, number of few-shot examples, chain-of-thought or not, answer format instructions.\n3. **Run configuration**: model version, temperature, max tokens, number of samples per item, seeds, tool access, reasoning-effort setting, time limits.\n4. **Scoring method**: exact match after answer extraction, multiple-choice log-likelihood, unit tests (pass@k), LLM judge, human rating.\n5. **Aggregation**: micro vs macro average across subjects, mean over n samples, majority vote (maj@k), confidence intervals.\n\nWhen two labs report different numbers for the same model, the difference is almost always in 2–5.',
      },
      {
        heading: '3. Public leaderboards',
        body:
          '- **LMArena** (formerly LMSYS Chatbot Arena): users chat with two anonymous models and vote; votes become Bradley-Terry ratings. Measures human preference, including style; offers "style control" to reduce the formatting/length effect.\n- **Artificial Analysis**: aggregates many benchmarks into an intelligence index and adds **speed, latency and price**, which is useful for shortlisting.\n- **Task leaderboards**: SWE-bench, BFCL, LiveCodeBench, LiveBench (refreshed monthly to limit contamination), Scale SEAL (private held-out sets).\n- **Hugging Face Open LLM Leaderboard**: standardised open-model evaluation (v2 used IFEval, BBH, MATH, GPQA, MuSR, MMLU-Pro); it was retired in 2025 but its method remains a good reference.\n\nLeaderboards differ in *what* they reward, so read the methodology before quoting a rank.',
      },
      {
        heading: '4. Benchmark pitfalls',
        body:
          '- **Contamination**: test items appear in web-scraped pre-training data. Signs: the model can complete the question text verbatim, or scores much higher on old items than on newly written equivalents.\n- **Saturation**: GSM8K, HumanEval and MMLU sit above ~90% for frontier models, so differences are noise.\n- **Overfitting**: labs tune on public dev sets, or train on look-alike synthetic data; scores rise while real-world ability does not.\n- **Configuration gaming**: reporting maj@64 against a rival\'s pass@1, adding tools or extra reasoning budget for one model only, cherry-picking the prompt, or submitting a specially tuned variant to a preference leaderboard (the 2025 Llama 4 LMArena controversy).\n- **Construct validity**: a benchmark may not measure what its name says (multiple-choice knowledge is not "intelligence").',
      },
    ],
  },
  animations: [
    {
      title: 'How a benchmark score is produced',
      nodes: [
        { id: 'ds', label: 'Dataset', sub: 'items + answers', icon: 'db' },
        { id: 'prompt', label: 'Prompt template', sub: 'shots, CoT, format', icon: 'doc' },
        { id: 'model', label: 'Model run', sub: 'temp, samples, tools', icon: 'llm' },
        { id: 'score', label: 'Scorer', sub: 'extract + compare', icon: 'code' },
        { id: 'agg', label: 'Aggregate', sub: 'macro avg ± CI', icon: 'chart' },
      ],
      steps: [
        { from: 'ds', to: 'prompt', label: 'Take one item', detail: 'E.g. an MMLU-Pro question with 10 options and gold answer "C", from the hidden test split.' },
        { from: 'prompt', to: 'model', label: 'Render prompt', detail: 'The template adds instructions, optional few-shot examples and "Answer with the letter only". This choice alone can move scores by several points.' },
        { from: 'model', to: 'model', label: 'Generate under run config', detail: 'Temperature, max tokens, reasoning effort, number of samples and tool access are fixed and recorded.' },
        { from: 'model', to: 'score', label: 'Raw output', detail: 'The output might be "The answer is (C) because...". The scorer must extract "C" reliably; a bad regex silently costs points.' },
        { from: 'score', to: 'agg', label: 'Correct / incorrect', detail: 'Per-item results are averaged per subject, then macro-averaged across subjects, with a confidence interval.' },
        { from: 'agg', to: 'agg', label: 'Compare like-for-like', detail: 'A score is only comparable to another computed with the same dataset version, prompt, config, scorer and aggregation.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Run standard benchmarks with lm-evaluation-harness',
      language: 'bash',
      code: `# EleutherAI's harness (used by many papers and the HF leaderboard)
uv pip install "lm-eval[hf]"

# List available tasks
lm_eval --tasks list | head -40

# Evaluate a small open model on MMLU (5-shot) and TruthfulQA
lm_eval --model hf \\
  --model_args pretrained=Qwen/Qwen2.5-0.5B-Instruct,dtype=bfloat16 \\
  --tasks mmlu,truthfulqa_mc2 \\
  --num_fewshot 5 \\
  --batch_size 8 \\
  --output_path results/qwen05b \\
  --log_samples

# Alternative for API models and agentic evals: UK AISI's Inspect + inspect_evals
uv pip install inspect-ai inspect-evals
inspect eval inspect_evals/gpqa_diamond --model openai/gpt-4o-mini`,
      explanation:
        'Using a shared harness is how you get **like-for-like** numbers: the dataset version, prompt template and scoring are fixed by the task definition. `--log_samples` saves every prompt and response so you can inspect failures and answer-extraction errors instead of trusting a single number.',
      output: '|    Tasks     |Version|Filter|n-shot|Metric|Value |   |Stderr|\n|--------------|------:|------|-----:|------|-----:|---|-----:|\n|mmlu          |      2|none  |      |acc   |0.4710|±  |0.0041|\n|truthfulqa_mc2|      2|none  |     0|acc   |0.4190|±  |0.0150|',
    },
    {
      title: 'Build a tiny MCQ benchmark runner (all five anatomy parts)',
      language: 'python',
      code: `# uv add datasets openai
import re
from collections import defaultdict
from datasets import load_dataset
from openai import OpenAI

client = OpenAI()
# 1. DATASET (fixed split and size so runs are comparable)
ds = load_dataset("TIGER-Lab/MMLU-Pro", split="test").shuffle(seed=0).select(range(200))
LETTERS = "ABCDEFGHIJ"

# 2. PROMPT TEMPLATE (zero-shot, letter-only)
def render(item) -> str:
    opts = "\\n".join(f"{LETTERS[i]}. {o}" for i, o in enumerate(item["options"]))
    return f"{item['question']}\\n\\n{opts}\\n\\nThink briefly, then finish with 'Answer: <letter>'."

# 3. RUN CONFIG (recorded with results)
CONFIG = {"model": "gpt-4o-mini-2024-07-18", "temperature": 0, "max_tokens": 512}

# 4. SCORER (robust extraction; unparseable = wrong)
def extract(text: str) -> str | None:
    m = re.search(r"Answer:\\s*\\(?([A-J])\\)?", text)
    return m.group(1) if m else None

per_cat = defaultdict(list)
for item in ds:
    out = client.chat.completions.create(
        messages=[{"role": "user", "content": render(item)}], **CONFIG
    ).choices[0].message.content
    per_cat[item["category"]].append(extract(out) == item["answer"])

# 5. AGGREGATION (macro average across categories)
cat_acc = {c: sum(v) / len(v) for c, v in per_cat.items()}
for c, a in sorted(cat_acc.items()):
    print(f"{c:<18}{a:.0%}  (n={len(per_cat[c])})")
print(f"macro-avg: {sum(cat_acc.values()) / len(cat_acc):.1%}  config={CONFIG}")`,
      explanation:
        'Each numbered block is one part of a benchmark\'s anatomy. Notice how many arbitrary choices there are: the 200-item sample, zero-shot vs 5-shot, the "Answer:" format, the extraction regex, macro vs micro averaging. Publish them all with your number, or nobody can reproduce it.',
      output: 'biology           74%  (n=19)\nlaw               38%  (n=16)\nmath              61%  (n=23)\n...\nmacro-avg: 58.9%  config={\'model\': \'gpt-4o-mini-2024-07-18\', \'temperature\': 0, \'max_tokens\': 512}',
    },
    {
      title: 'Unbiased pass@k and a quick contamination probe',
      language: 'python',
      code: `from math import comb


def pass_at_k(n: int, c: int, k: int) -> float:
    """n samples generated, c of them correct. Unbiased estimator from the Codex paper."""
    if n - c < k:
        return 1.0
    return 1.0 - comb(n - c, k) / comb(n, k)


print(f"pass@1={pass_at_k(20, 5, 1):.2f}  pass@10={pass_at_k(20, 5, 10):.2f}")


# Contamination probe: can the model complete a benchmark question verbatim?
def completion_overlap(model_continuation: str, true_continuation: str, n: int = 8) -> float:
    grams = lambda s: {tuple(s.split()[i:i + n]) for i in range(max(0, len(s.split()) - n + 1))}
    a, b = grams(model_continuation), grams(true_continuation)
    return len(a & b) / max(1, len(b))

# Give the model the first half of a test question; high overlap with the real second half is a red flag.
print(completion_overlap(
    "the following is a list of the main causes of the french revolution in order",
    "the following is a list of the main causes of the french revolution in order",
))`,
      explanation:
        '**pass@k vs pass@1** is a classic configuration trap: with 5 of 20 samples correct, pass@1 is 0.25 but pass@10 is 0.98. Always compare like with like. The contamination probe is crude, but a model reproducing hidden test text word-for-word is strong evidence it saw the item in training.',
      output: 'pass@1=0.25  pass@10=0.98\n1.0',
    },
  ],
  gotchas: [
    { title: 'Comparing numbers from different configs', body: 'A vendor\'s 5-shot CoT maj@32 score is not comparable with another vendor\'s 0-shot pass@1. Look for the footnotes or re-run with a shared harness.' },
    { title: 'Citing saturated benchmarks', body: 'GSM8K, HumanEval and original MMLU no longer separate frontier models. Quote MMLU-Pro, GPQA Diamond, SWE-bench Verified, AIME or HLE instead.' },
    { title: 'Arena rank = best model', body: 'Preference leaderboards reward style, length and formatting as well as correctness. A top Arena model may not be the most accurate for your domain.' },
    { title: 'Answer extraction bugs', body: 'Many "low scores" are regex failures: the model answered "(C)" and the scorer expected "C". Always inspect logged samples.' },
    { title: 'Ignoring cost and latency', body: 'A reasoning model that scores 5 points higher but costs 20× and takes 40s per answer may be the wrong choice. Leaderboards like Artificial Analysis show both.' },
  ],
  productionReality:
    '**How teams actually use benchmarks:** to build a shortlist of 3–5 models that are strong on the relevant capabilities (e.g. SWE-bench Verified for a coding agent, BFCL/τ-bench for tool use, long-context benchmarks for document QA), and that meet latency, context-window, price and licensing constraints. Then they run **custom evals** on their own data (M7.6).\n\n**Red flags in a vendor launch post:** only saturated benchmarks, scores without settings, comparisons against outdated rival versions, "internal" benchmarks without methodology, and large gains on old benchmarks but not on fresh ones (LiveBench, newly released AIME).',
  tradeoffs: [
    { option: 'Static academic benchmarks', pros: 'Reproducible, cheap, many published results', cons: 'Contamination, saturation, narrow constructs', useWhen: 'Quick capability screening' },
    { option: 'Human-preference arenas', pros: 'Reflect real chat preferences at scale', cons: 'Style bias, gaming, not domain-specific', useWhen: 'General assistant / chat quality' },
    { option: 'Live / private benchmarks', pros: 'Low contamination, fresh items', cons: 'Fewer results, less transparency', useWhen: 'Comparing frontier models fairly' },
  ],
  interview: [
    { level: 'basic', q: 'What are the core capabilities LLM benchmarks try to measure? Give one benchmark for each.', a: 'Knowledge (MMLU-Pro, GPQA), reasoning (BBH, ARC-AGI, HLE), math (MATH, AIME), coding (LiveCodeBench, SWE-bench Verified), instruction following (IFEval), long context (RULER, needle-in-a-haystack), multimodal (MMMU), safety (HarmBench, XSTest for over-refusal), and tool use / agents (BFCL, τ-bench, GAIA).' },
    { level: 'basic', q: 'What is a benchmark made of?', a: 'Five parts: the **dataset** (items, answers, splits), the **prompt** (template, few-shot examples, CoT, answer format), the **run configuration** (model version, temperature, samples, tools, reasoning budget), the **scoring method** (exact match after extraction, log-likelihood, unit tests, judge), and **aggregation** (micro/macro average, mean over samples, majority vote, confidence intervals). Changing any one changes the number.' },
    { level: 'intermediate', q: 'How does LMArena rank models and what are its limitations?', a: 'Users chat with two anonymous models side by side and vote for the better response; the votes are fitted with a Bradley-Terry model to produce Elo-like ratings with confidence intervals. It reflects real human preference across many prompts. Limitations: it rewards style and length (hence style control), prompts skew toward general chat, labs can test many private variants and publish the best, and it says little about domain accuracy or tool use.' },
    { level: 'intermediate', q: 'What is data contamination and how can you detect it?', a: 'Contamination is when test items or answers appear in training data, so the model recalls rather than solves. Detection: check whether the model can complete benchmark questions verbatim, compare performance on items published before vs after its training cutoff, compare on rephrased or freshly written equivalents, and use n-gram overlap if you have access to the training corpus. Mitigations: held-out private sets, live benchmarks with new items (LiveBench, new AIME years), canary strings.' },
    { level: 'intermediate', q: 'Why is reporting pass@k vs pass@1 important?', a: 'pass@k is the chance at least one of k samples is correct, which is much higher than single-try accuracy. Comparing one model\'s pass@10 to another\'s pass@1 is misleading. For user-facing products pass@1 (or even pass^k, all k tries succeed, for reliability) is what matters, unless you have a verifier to pick the right sample.' },
    { level: 'intermediate', q: 'A vendor claims 92% on MMLU. How do you respond?', a: 'MMLU is saturated and heavily contaminated, so 92% mostly says "frontier-class" and does not separate models. I would ask for the settings (shots, CoT), look at harder benchmarks (MMLU-Pro, GPQA Diamond, HLE) and task-relevant ones, check independent re-runs (Artificial Analysis, harness results), and ultimately test on our own task.' },
    { level: 'advanced', q: 'What is configuration gaming? Give examples.', a: 'Choosing evaluation settings that flatter a model rather than reflect normal use: majority voting or best-of-N for your model vs single-shot for rivals, different few-shot counts or prompts, extra reasoning budget or tool access, custom answer extraction, evaluating on a favourable subset, comparing against an old rival version, or submitting a specially tuned variant to a preference leaderboard (as happened with an experimental Llama 4 build on LMArena in 2025). The defence is reproducing results with a shared harness and fixed settings.' },
    { level: 'advanced', q: 'How would you use benchmarks to shortlist a model for a coding agent that edits a large repo?', a: 'Filter on agentic coding benchmarks (SWE-bench Verified, Terminal-Bench, Aider Polyglot) rather than HumanEval, plus long-context and tool-use results (BFCL, τ-bench), and check context window, tool-call reliability, latency, price and data policy. Shortlist 3–4 models, then run a custom eval of 50–100 real tickets from our repos with test-based scoring, measuring success rate, steps, tokens and cost per resolved task.' },
    { level: 'advanced', q: 'Why are macro and micro averages different and which would you report?', a: 'Micro averaging weights every item equally, so large subjects dominate; macro averaging computes accuracy per subject and then averages, so each subject counts equally. MMLU-style reports usually macro-average to avoid a few big subjects dominating. I would report both, with per-subject breakdowns and confidence intervals, because a good overall number can hide a weak area that matters to the product.' },
  ],
  quiz: [
    { q: 'Which benchmark is best for comparing frontier models on knowledge in 2025?', options: ['GSM8K', 'Original MMLU', 'GPQA Diamond', 'HumanEval'], answer: 2, explain: 'The others are saturated; GPQA Diamond still has headroom.' },
    { q: 'Which is NOT one of the five parts of a benchmark\'s anatomy?', options: ['Dataset', 'Scoring method', 'Run configuration', 'Model parameter count'], answer: 3, explain: 'Dataset, prompts, run config, scoring and aggregation define a benchmark; model size does not.' },
    { q: 'LMArena ratings are computed from...', options: ['Multiple-choice accuracy', 'Pairwise human votes fitted with a Bradley-Terry model', 'Unit tests', 'Token throughput'], answer: 1, explain: 'Anonymous side-by-side votes are converted into ratings.' },
    { q: 'A model completes a benchmark question word-for-word from its first half. This suggests...', options: ['Saturation', 'Contamination', 'Position bias', 'Good reasoning'], answer: 1, explain: 'Verbatim recall indicates the item was in training data.' },
    { q: 'With n=20 samples and c=5 correct, which is largest?', options: ['pass@1', 'pass@5', 'pass@10', 'They are equal'], answer: 2, explain: 'pass@k increases with k; pass@10 ≈ 0.98 vs pass@1 = 0.25.' },
    { q: 'Reporting maj@64 for your model and pass@1 for a competitor is an example of...', options: ['Contamination', 'Saturation', 'Configuration gaming', 'Macro averaging'], answer: 2, explain: 'Different run configurations make the comparison unfair.' },
  ],
  cheatsheet: [
    { k: 'Anatomy', v: 'dataset · prompt · run config · scoring · aggregation' },
    { k: 'Knowledge', v: 'MMLU-Pro, GPQA Diamond, SimpleQA (MMLU saturated)' },
    { k: 'Math / code', v: 'AIME, MATH, FrontierMath · LiveCodeBench, SWE-bench Verified' },
    { k: 'Instr. / long ctx', v: 'IFEval · RULER, needle-in-a-haystack, MRCR' },
    { k: 'Tools / agents', v: 'BFCL, τ-bench, GAIA, OSWorld, Terminal-Bench' },
    { k: 'Safety', v: 'HarmBench, StrongREJECT, XSTest (over-refusal)' },
    { k: 'Leaderboards', v: 'LMArena (votes) · Artificial Analysis (quality+speed+price) · LiveBench' },
    { k: 'pass@k', v: '1 − C(n−c,k)/C(n,k); compare pass@1 to pass@1' },
    { k: 'Pitfalls', v: 'contamination · saturation · overfitting · config gaming' },
    { k: 'Harnesses', v: 'lm-evaluation-harness · Inspect (inspect_evals) · HELM' },
    { k: 'Use benchmarks to', v: 'shortlist; then run custom evals on your task' },
  ],
  commonWrongAnswers: [
    { wrong: '"Higher MMLU means the model is smarter."', right: 'MMLU is saturated and contaminated; use harder, task-relevant benchmarks and your own evals.' },
    { wrong: '"The #1 Arena model is the most accurate."', right: 'Arena measures human preference including style; accuracy on your domain needs separate testing.' },
    { wrong: '"Benchmark scores from different papers are directly comparable."', right: 'Only if dataset version, prompts, config, scoring and aggregation match.' },
  ],
  topicNotes: {
    'Core LLM capabilities':
      'Benchmarks group abilities into knowledge (MMLU-Pro, GPQA), reasoning (BBH, HLE), math (MATH, AIME), coding (LiveCodeBench, SWE-bench Verified), instruction following (IFEval), long context (RULER), multimodal (MMMU), safety (HarmBench, XSTest) and tool use (BFCL, τ-bench). Pick the capabilities your application needs and read those numbers, not a single overall score.',
    'Anatomy of a benchmark':
      'Every score comes from a **dataset**, a **prompt template**, a **run configuration**, a **scoring method** and an **aggregation** rule. Changing shots, CoT, temperature, sampling or the answer-extraction regex can move scores by many points, so results are only comparable when all five match.',
    'Public leaderboards':
      'LMArena ranks models from anonymous pairwise human votes (Bradley-Terry ratings); Artificial Analysis aggregates benchmarks with speed and price; task leaderboards (SWE-bench, BFCL, LiveBench, Scale SEAL) focus on one capability, some with private or refreshed test sets. Read each leaderboard\'s methodology: they reward different things.',
    'Benchmark pitfalls':
      '**Contamination** (test items in training data), **saturation** (everyone near 100%), **overfitting** (tuning for the test, Goodhart\'s law) and **configuration gaming** (maj@k vs pass@1, extra tools or reasoning budget, tuned leaderboard variants) all inflate or distort scores. Treat vendor numbers as claims to verify.',
  },
  videos: [],
  practice: {
    title: 'Reproduce and stress-test a benchmark number',
    steps: [
      'Pick a small open model and run `lm_eval` on MMLU and MMLU-Pro with `--log_samples`.',
      'Compare your numbers with the model card. Note every setting that differs.',
      'Re-run MMLU-Pro with 0-shot vs 5-shot and with/without CoT; tabulate the differences.',
      'Inspect 20 logged failures and count how many are answer-extraction errors.',
      'Write a one-paragraph "how to read this model\'s benchmarks" note for your team.',
    ],
    stretch: ['Write 20 new questions in the style of a benchmark subject and compare the model\'s accuracy on old vs new items as a contamination check.'],
  },
};
