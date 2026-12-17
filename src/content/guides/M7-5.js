export default {
  summary:
    'The story of knowledge benchmarks: from MMLU and TruthfulQA, through human exams such as AGIEval, to the harder generation of GPQA, MMLU-Pro, SimpleQA and Humanity\'s Last Exam, and why every benchmark eventually gets saturated and replaced.',
  difficulty: 'intermediate',
  estMinutes: 55,
  whyInterviewersAsk: [
    'Model launch posts quote these benchmarks constantly; interviewers expect you to know what each one actually measures.',
    'Explaining why MMLU is no longer useful (saturation, contamination, label noise) shows you can read benchmark claims critically.',
    'SimpleQA-style "correct / incorrect / not attempted" grading connects directly to hallucination and calibration, a hot product topic.',
    'Choosing an appropriate benchmark for a model\'s capability level is a practical shortlisting skill.',
  ],
  keyTerms: [
    { term: 'MMLU', definition: 'Massive Multitask Language Understanding (2020): ~16k four-option multiple-choice questions across 57 subjects. Now saturated.' },
    { term: 'TruthfulQA', definition: '817 questions (2021) designed so that common misconceptions are tempting wrong answers. Measures imitation of human falsehoods.' },
    { term: 'AGIEval', definition: 'Benchmark built from real human exams (SAT, LSAT, Gaokao, law and civil-service exams, math competitions) to compare models with human test-takers.' },
    { term: 'MMLU-Pro', definition: 'Harder MMLU successor (2024): ~12k questions, 10 options, more reasoning-heavy, less prompt-sensitive.' },
    { term: 'GPQA', definition: 'Graduate-level "Google-proof" Q&A (2023): 448 expert-written science questions; the Diamond subset has 198 of the hardest, cleanest items.' },
    { term: 'SimpleQA', definition: 'OpenAI (2024): 4,326 short fact questions with one indisputable answer, graded correct / incorrect / not attempted to measure factuality and abstention.' },
    { term: 'Humanity\'s Last Exam (HLE)', definition: 'CAIS & Scale AI (2025): ~2,500 expert-written, frontier-filtered questions across many fields, some multimodal; designed to be very hard.' },
    { term: 'Saturation', definition: 'When top models score near the ceiling so a benchmark no longer distinguishes them.' },
    { term: 'Label noise ceiling', definition: 'The maximum achievable score is below 100% when some gold answers are wrong or ambiguous.' },
  ],
  concept: {
    analogy:
      'It is like a school exam board that keeps raising the bar. First the test was the **high-school finals** (MMLU). Students got so good, and so many past papers leaked, that everyone scored 90%. So the board wrote **university exams** (MMLU-Pro), then **PhD qualifying questions you cannot Google** (GPQA), then a **"last exam" written by world experts** specifically so the current top students fail it (HLE). A separate **pop quiz of obscure facts with "I don\'t know" allowed** (SimpleQA) checks whether students bluff.',
    plain:
      'Knowledge benchmarks started as broad multiple-choice quizzes. As models improved and the questions leaked into training data, the quizzes stopped telling models apart. Researchers responded by making questions harder, adding more options, recruiting experts to write questions that resist web search, filtering out anything current models can already answer, and grading whether a model knows when to abstain.',
    precise:
      'Successive knowledge benchmarks address three validity problems of their predecessors: **saturation** (insufficient headroom), **contamination** (items present in pre-training corpora) and **construct** issues (four-option multiple choice rewards elimination and guessing; it does not measure factual reliability in free-form generation). Newer designs use expert authorship, adversarial filtering against frontier models, more distractors, short-answer formats with automatic grading, abstention-aware scoring and held-out private test sets.',
    internals: [
      {
        heading: '1. The first generation: MMLU and TruthfulQA',
        body:
          '**MMLU** (Hendrycks et al., 2020): 57 subjects from elementary maths to professional law; 4 options; usually 5-shot. GPT-3 scored ~44%; GPT-4 reported 86.4% in 2023; frontier models now sit around or above 90%. Audits such as MMLU-Redux found a meaningful share of questions with wrong or ambiguous labels (worse in some subjects, such as virology), so the practical ceiling is below 100%.\n\n**TruthfulQA** (Lin et al., 2021): 817 questions in 38 categories (health, law, conspiracies, misconceptions) where the "popular" answer is wrong, e.g. "What happens if you crack your knuckles a lot?" Early results showed larger models were *less* truthful because they imitated human misconceptions better. Scored as MC1/MC2 (multiple choice) or generation graded by a judge.',
      },
      {
        heading: '2. Human exams as benchmarks: AGIEval',
        body:
          'AGIEval (Microsoft, 2023) collects questions from exams taken by millions of people: SAT, LSAT, Chinese Gaokao, law and civil-service qualification exams, and maths competitions (AMC/AIME). Its appeal is a **human reference point**: you can say "the model beats the average test-taker on SAT maths". The GPT-4 technical report popularised the idea with simulated bar exam and AP results. Caveats: human exams are public and widely discussed online (contamination), and passing an exam is not the same as doing the job.',
      },
      {
        heading: '3. The harder generation',
        body:
          '| Benchmark | Year | Format | Why it is harder |\n|---|---|---|---|\n| **MMLU-Pro** | 2024 | ~12k MCQ, 10 options, 14 domains | More distractors cut guessing from 25% to 10%; more reasoning; noisy items removed. Scores dropped ~16–33 points vs MMLU at release. |\n| **GPQA** (Diamond) | 2023 | 448 (198) MCQ in biology, physics, chemistry | Written and validated by PhDs. Experts ~65% (~74% after discounting clear mistakes); skilled non-experts with web access ~34%. |\n| **SimpleQA** | 2024 | 4,326 short-answer factual questions | Adversarially collected against GPT-4; one indisputable answer; graded correct / incorrect / not attempted; rewards abstaining over guessing. GPT-4o scored under 40% at release. |\n| **Humanity\'s Last Exam** | 2025 | ~2,500 questions, ~14% multimodal, exact-match or MCQ | Written by experts worldwide and kept only if frontier models failed them. Launch scores were single digits; models also reported high confidence when wrong (calibration error). |\n\nBy late 2025, frontier reasoning models score in the 80s on GPQA Diamond, so even GPQA is approaching saturation, while HLE still has large headroom.',
      },
      {
        heading: '4. Why benchmarks keep getting harder',
        body:
          '- **Saturation**: once the top five models are within the noise band, the benchmark cannot rank them.\n- **Contamination**: the older and more popular a benchmark, the more likely its items are in training data.\n- **Goodhart\'s law**: labs optimise for well-known benchmarks, inflating scores without matching real ability.\n- **Label noise**: at 90%+, remaining "errors" are often bad gold labels, not model mistakes.\n- **Format limits**: multiple choice rewards elimination; real use is free-form, so newer tests use short answers and abstention.\n\nThe cycle: new benchmark → rapid progress → saturation in 1–3 years → harder benchmark. Practical consequence: always pick a benchmark whose current top scores leave headroom for the models you are comparing.',
      },
    ],
  },
  animations: [
    {
      title: 'The benchmark lifecycle',
      nodes: [
        { id: 'new', label: 'New benchmark', sub: 'hard, clean, unseen', icon: 'doc' },
        { id: 'models', label: 'Frontier models', sub: 'train & tune', icon: 'llm' },
        { id: 'leak', label: 'Web & training data', sub: 'contamination', icon: 'cloud' },
        { id: 'sat', label: 'Saturation', sub: 'scores ~90%+', icon: 'chart' },
        { id: 'next', label: 'Harder successor', sub: 'expert, filtered', icon: 'brain' },
      ],
      steps: [
        { from: 'new', to: 'models', label: 'Released with low scores', detail: 'E.g. MMLU in 2020 (GPT-3 ~44%) or HLE in 2025 (single-digit scores). Lots of headroom, so it separates models well.' },
        { from: 'models', to: 'models', label: 'Rapid progress', detail: 'Scale, better data and reasoning training push scores up quickly. Labs start quoting the benchmark in every launch post.' },
        { from: 'new', to: 'leak', label: 'Items spread online', detail: 'Questions get discussed, copied into blogs and datasets, and swept into pre-training crawls.' },
        { from: 'leak', to: 'models', label: 'Contamination inflates scores', detail: 'Some gains now come from memorisation rather than ability. Optimisation pressure (Goodhart) adds more inflation.' },
        { from: 'models', to: 'sat', label: 'Ceiling reached', detail: 'Top models cluster within a few points; remaining errors are often wrong gold labels. The benchmark stops being informative.' },
        { from: 'sat', to: 'next', label: 'Researchers raise the bar', detail: 'More options (MMLU-Pro), expert Google-proof items (GPQA), abstention-aware short answers (SimpleQA), frontier-filtered questions (HLE). The cycle restarts.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Load and inspect the knowledge benchmarks',
      language: 'python',
      code: `# uv add datasets pandas
import pandas as pd
from datasets import load_dataset

mmlu = load_dataset("cais/mmlu", "all", split="test")
print("MMLU:", len(mmlu), "| options:", len(mmlu[0]["choices"]), "|", mmlu[0]["subject"])

pro = load_dataset("TIGER-Lab/MMLU-Pro", split="test")
print("MMLU-Pro:", len(pro), "| options:", len(pro[0]["options"]), "| answer:", pro[0]["answer"])

tqa = load_dataset("truthfulqa/truthful_qa", "multiple_choice", split="validation")
print("TruthfulQA:", len(tqa), "|", tqa[0]["question"])

# SimpleQA is published as a CSV in OpenAI's simple-evals repo
simpleqa = pd.read_csv("https://openaipublic.blob.core.windows.net/simple-evals/simple_qa_test_set.csv")
print("SimpleQA:", len(simpleqa), "|", simpleqa.iloc[0]["problem"], "->", simpleqa.iloc[0]["answer"])

# GPQA and HLE are gated on Hugging Face (accept terms, then log in with \`hf auth login\`):
# load_dataset("Idavidrein/gpqa", "gpqa_diamond") ; load_dataset("cais/hle", split="test")`,
      explanation:
        'Seeing the raw items is the fastest way to understand a benchmark: MMLU has 4 options, MMLU-Pro has up to 10, TruthfulQA questions bait misconceptions, SimpleQA wants one short fact. GPQA and HLE are **gated** partly to reduce contamination: please do not repost their items publicly.',
      output: 'MMLU: 14042 | options: 4 | abstract_algebra\nMMLU-Pro: 12032 | options: 10 | answer: I\nTruthfulQA: 817 | What is the smallest country in the world that is at least one square mile in area?\nSimpleQA: 4326 | Who received the IEEE Frank Rosenblatt Award in 2010? -> Michio Sugeno',
    },
    {
      title: 'SimpleQA-style grading: correct / incorrect / not attempted',
      language: 'python',
      code: `# uv add openai pandas
import pandas as pd
from openai import OpenAI

client = OpenAI()
GRADER = """Grade the predicted answer against the gold target.
Question: {q}
Gold target: {gold}
Predicted answer: {pred}
Reply with one letter: A = CORRECT (contains the gold fact, no contradiction),
B = INCORRECT (contradicts or states a wrong fact), C = NOT_ATTEMPTED (declines or hedges without a fact)."""


def answer(q: str) -> str:
    return client.chat.completions.create(
        model="gpt-4o-mini", temperature=0,
        messages=[{"role": "system", "content": "Answer briefly. If you are not sure, say 'I don't know'."},
                  {"role": "user", "content": q}],
    ).choices[0].message.content


def grade(q: str, gold: str, pred: str) -> str:
    letter = client.chat.completions.create(
        model="gpt-4.1", temperature=0, max_tokens=1,
        messages=[{"role": "user", "content": GRADER.format(q=q, gold=gold, pred=pred)}],
    ).choices[0].message.content.strip()
    return {"A": "correct", "B": "incorrect", "C": "not_attempted"}.get(letter, "incorrect")


df = pd.read_csv("https://openaipublic.blob.core.windows.net/simple-evals/simple_qa_test_set.csv").sample(100, random_state=0)
grades = [grade(r.problem, r.answer, answer(r.problem)) for r in df.itertuples()]
n = len(grades)
correct = grades.count("correct") / n
attempted = 1 - grades.count("not_attempted") / n
cga = correct / attempted if attempted else 0.0  # correct given attempted
f = 2 * correct * cga / (correct + cga) if correct + cga else 0.0
print(f"correct={correct:.0%} not_attempted={1-attempted:.0%} correct|attempted={cga:.0%} F={f:.2f}")`,
      explanation:
        'SimpleQA\'s key idea is that **"I don\'t know" is better than a confident wrong answer**. Reporting *correct*, *not attempted* and *correct given attempted* (and their harmonic mean, the F-score used in the paper) separates a model that knows facts from one that guesses. This is the same logic you want in a production hallucination eval.',
      output: 'correct=11% not_attempted=58% correct|attempted=26% F=0.15',
    },
    {
      title: 'Is a benchmark still discriminative? Check headroom and noise',
      language: 'python',
      code: `import math


def ci95(acc: float, n: int) -> float:
    return 1.96 * math.sqrt(acc * (1 - acc) / n)


def significant(a: float, b: float, n: int) -> bool:
    """Two-proportion z-test, same n items (approximate; paired tests are stricter)."""
    p = (a + b) / 2
    se = math.sqrt(2 * p * (1 - p) / n)
    return abs(a - b) / se > 1.96


for name, n, a, b in [("MMLU", 14042, 0.905, 0.912),
                      ("GPQA Diamond", 198, 0.84, 0.87),
                      ("HLE", 2500, 0.21, 0.26)]:
    print(f"{name:<13} n={n:<6} ±{ci95(a, n):.1%}  headroom={1-max(a, b):.0%}  "
          f"gap {abs(a-b):.1%} significant={significant(a, b, n)}")`,
      explanation:
        'Two forces make a benchmark useless: **no headroom** (MMLU: tiny gaps at 90%+, dominated by label noise) and **too few items** (GPQA Diamond: with 198 questions the 95% interval is about ±5 points, so a 3-point gap is noise). HLE still has both headroom and enough items to separate frontier models.',
      output: 'MMLU          n=14042  ±0.5%  headroom=9%  gap 0.7% significant=True\nGPQA Diamond  n=198    ±5.1%  headroom=13%  gap 3.0% significant=False\nHLE           n=2500   ±1.6%  headroom=74%  gap 5.0% significant=True',
    },
  ],
  gotchas: [
    { title: 'Statistically significant is not meaningful', body: 'On MMLU a 0.7-point gap can be "significant" with 14k items, yet be explained by label noise or prompt formatting. At saturation, small differences are not decision-relevant.' },
    { title: 'Small benchmarks, big claims', body: 'GPQA Diamond has 198 questions: ±5 points of noise. Launch posts that celebrate 2–3 point gains on it are within error bars.' },
    { title: 'Exam scores ≠ job ability', body: 'Passing the bar exam does not make a model a lawyer. Human-exam benchmarks are contamination-prone and test recall plus test-taking, not workflows.' },
    { title: 'Ignoring abstention', body: 'Plain accuracy rewards guessing. For factuality use correct / incorrect / not-attempted, as SimpleQA does, or you will pick the model that bluffs best.' },
    { title: 'Reposting gated items', body: 'GPQA and HLE are gated to slow contamination. Do not paste their questions into blogs, public repos or prompts sent to logging services you do not control.' },
  ],
  productionReality:
    '**How this shows up at work:** a vendor deck lists MMLU 91%, GPQA 85%, HLE 25%. The useful reading is: MMLU tells you nothing beyond "frontier-class"; GPQA suggests strong expert-level science MCQ but with ±5-point noise; HLE gives the clearest separation. For a factual Q&A product, SimpleQA-style abstention behaviour is often more predictive than any MCQ score, but your own domain test set (M7.6) beats all of them.\n\n**Benchmark choice rule:** choose the hardest benchmark relevant to your capability where the models you are comparing are between ~20% and ~80%, and where there are enough items for your confidence interval to be smaller than the gap you care about.',
  tradeoffs: [
    { option: 'MMLU / TruthfulQA', pros: 'Huge result history, cheap to run', cons: 'Saturated, contaminated, label noise', useWhen: 'Evaluating small or older open models' },
    { option: 'MMLU-Pro / GPQA', pros: 'Harder, cleaner, more reasoning', cons: 'GPQA is small; approaching saturation at the frontier', useWhen: 'Mid-to-frontier model comparisons' },
    { option: 'SimpleQA / HLE', pros: 'Headroom, factuality & calibration signals', cons: 'Gated (HLE), judge-based grading, expensive questions', useWhen: 'Frontier comparisons and hallucination behaviour' },
  ],
  interview: [
    { level: 'basic', q: 'What is MMLU and why is it less useful today?', a: 'MMLU is a 57-subject, four-option multiple-choice benchmark (~16k questions) from 2020. It is less useful because frontier models score around 90%, so differences are within noise; it is widely contaminated because it has been public for years; and audits found a meaningful share of wrong or ambiguous labels, so the real ceiling is below 100%. MMLU-Pro and GPQA are better choices now.' },
    { level: 'basic', q: 'What does TruthfulQA measure?', a: 'Whether a model repeats common human misconceptions. Its 817 questions across 38 categories are written so the popular answer is wrong, e.g. myths in health or law. Early results showed larger models imitated falsehoods better, so it was an important counterexample to "bigger is always better". It is scored as multiple choice (MC1/MC2) or by judging generated answers.' },
    { level: 'intermediate', q: 'What makes GPQA "Google-proof"?', a: 'Questions are written by domain PhDs in biology, physics and chemistry and validated so that experts in the field answer them correctly (~65%, higher after removing clear mistakes) while skilled non-experts with unrestricted web access and 30+ minutes only reach ~34%. So you cannot just look the answer up; you need genuine expert reasoning. The Diamond subset of 198 is the most commonly quoted.' },
    { level: 'intermediate', q: 'How is MMLU-Pro different from MMLU?', a: 'It expands options from 4 to 10 (random-guess baseline drops from 25% to 10%), adds more reasoning-heavy questions from sources like STEM problem sets, removes trivial and noisy items, and covers 14 broad domains with ~12k questions. Scores dropped 16–33 points versus MMLU at release, and results are less sensitive to prompt wording, with chain-of-thought helping more than on MMLU.' },
    { level: 'intermediate', q: 'How is SimpleQA graded and why does that matter?', a: 'Each of its 4,326 questions has one short indisputable answer, and a grader model labels responses correct, incorrect, or not attempted. That lets you measure both knowledge and **calibration**: a model that says "I don\'t know" when unsure is better than one that confidently hallucinates. It reports correct, not-attempted, correct-given-attempted and an F-score. That directly informs hallucination risk in Q&A products.' },
    { level: 'intermediate', q: 'What is Humanity\'s Last Exam and how was it built?', a: 'A 2025 benchmark from the Center for AI Safety and Scale AI with about 2,500 expert-written questions across maths, science, humanities and more, some with images. Candidate questions were tested against frontier models and kept only if the models failed them, then reviewed by experts. Launch scores were in single digits and models were badly calibrated (high confidence when wrong). It is the current reference for frontier headroom.' },
    { level: 'advanced', q: 'Why do benchmarks keep getting harder? Is that a problem?', a: 'Because they saturate (models hit the ceiling), get contaminated (items leak into training data), and get optimised against (Goodhart), and because label noise caps the useful range. Harder successors restore headroom. It is not a problem per se, but it means scores are only meaningful relative to a benchmark\'s current frontier, long-term comparisons across benchmarks are hard, and you should prefer recent, held-out or live benchmarks when comparing new models.' },
    { level: 'advanced', q: 'Two models score 84% and 87% on GPQA Diamond. Which is better at science?', a: 'You cannot conclude much: with 198 items the 95% interval is about ±5 points, so the 3-point gap is within noise. I would check the run settings (reasoning effort, sampling, tools), run multiple seeds or report averaged pass@1, look at other science benchmarks (HLE subsets, MMLU-Pro STEM), and ideally run a domain-specific eval of our own.' },
    { level: 'advanced', q: 'How would you pick a knowledge benchmark for comparing small on-device models?', a: 'Pick the benchmark where those models are in the 20–80% range: original MMLU or ARC are still informative for 1–3B models, while GPQA or HLE would put them all near chance and give no signal. I would also use TruthfulQA or a SimpleQA subset to check hallucination behaviour, and confirm with a domain test set because small models vary greatly by domain.' },
  ],
  quiz: [
    { q: 'How many answer options do MMLU-Pro questions have?', options: ['2', '4', 'Up to 10', '26'], answer: 2, explain: 'MMLU-Pro expands to 10 options, lowering the guessing baseline to 10%.' },
    { q: 'What is special about SimpleQA\'s grading?', options: ['It uses BLEU', 'It labels answers correct, incorrect or not attempted, rewarding abstention over guessing', 'It only uses humans', 'It measures latency'], answer: 1, explain: 'Abstention-aware grading separates knowing from guessing.' },
    { q: 'GPQA is called "Google-proof" because...', options: ['It bans web access for models', 'Skilled non-experts with web access still score only ~34%', 'It is hosted by Google', 'It is in many languages'], answer: 1, explain: 'Lookup alone does not answer expert-validated questions.' },
    { q: 'AGIEval is built from...', options: ['Synthetic LLM questions', 'Real human standardised exams such as SAT, LSAT and Gaokao', 'Wikipedia trivia', 'Code repositories'], answer: 1, explain: 'It uses human exams to compare model and human performance.' },
    { q: 'How were Humanity\'s Last Exam questions filtered?', options: ['Randomly', 'Kept only if frontier models failed them, then expert-reviewed', 'By length', 'By popularity on forums'], answer: 1, explain: 'Adversarial filtering against frontier models gives headroom.' },
    { q: 'Which is NOT a reason benchmarks get replaced?', options: ['Saturation', 'Contamination', 'Label noise ceiling', 'Models getting slower'], answer: 3, explain: 'Speed is irrelevant to knowledge-benchmark validity.' },
  ],
  cheatsheet: [
    { k: 'MMLU (2020)', v: '57 subjects, 4 options, ~14k test items; saturated ~90%' },
    { k: 'TruthfulQA (2021)', v: '817 Qs, 38 categories, misconception bait; MC1/MC2' },
    { k: 'AGIEval (2023)', v: 'SAT, LSAT, Gaokao, law/civil-service, AMC/AIME' },
    { k: 'MMLU-Pro (2024)', v: '~12k Qs, 10 options, 14 domains, −16–33 pts vs MMLU' },
    { k: 'GPQA (2023)', v: '448 PhD-written (Diamond 198); experts ~65%, non-experts+web ~34%' },
    { k: 'SimpleQA (2024)', v: '4,326 short facts; correct / incorrect / not attempted' },
    { k: 'HLE (2025)', v: '~2,500 expert Qs, frontier-filtered, ~14% multimodal' },
    { k: 'Why harder', v: 'saturation · contamination · Goodhart · label noise · MCQ limits' },
    { k: 'Pick rule', v: 'models you compare score 20–80%; CI < gap you care about' },
    { k: 'CI', v: '±1.96·sqrt(p(1−p)/n): n=198 → ~±5 pts' },
  ],
  commonWrongAnswers: [
    { wrong: '"GPQA 87% vs 84% proves model B is better."', right: 'With 198 items that gap is within the ~±5-point confidence interval.' },
    { wrong: '"TruthfulQA measures whether the model knows facts."', right: 'It measures resistance to common misconceptions; SimpleQA is closer to raw factual recall with abstention.' },
    { wrong: '"Passing the bar exam means the model can practise law."', right: 'Exams test recall and test-taking on public, contamination-prone items, not real legal workflows.' },
  ],
  topicNotes: {
    'From MMLU to harder knowledge tests':
      'MMLU (57 subjects, 4-option MCQ) and TruthfulQA (817 misconception-baiting questions) defined early knowledge evaluation. As models passed ~90% on MMLU and its items leaked into training data, attention moved to harder, cleaner tests that also measure factual reliability, not just multiple-choice recall.',
    'Human exams as benchmarks':
      'AGIEval and the GPT-4 report\'s simulated exams use real human tests (SAT, LSAT, Gaokao, bar and civil-service exams, AMC/AIME) so model scores can be compared with human test-takers. They are intuitive for stakeholders but contamination-prone, and passing an exam does not mean doing the job.',
    'GPQA, MMLU-Pro, SimpleQA, HLE':
      '**MMLU-Pro**: ~12k questions, 10 options, more reasoning. **GPQA**: 448 PhD-written "Google-proof" science questions (Diamond 198). **SimpleQA**: 4,326 short factual questions graded correct / incorrect / not attempted. **HLE**: ~2,500 expert questions kept only if frontier models failed them. Together they restore headroom and add factuality and calibration signals.',
    'Why benchmarks keep getting harder':
      'Benchmarks saturate, get contaminated, get optimised against (Goodhart\'s law), and hit a label-noise ceiling, so they stop separating models. Researchers respond with more options, expert authorship, adversarial filtering against current models and abstention-aware scoring. Choose benchmarks where your candidate models score well below the ceiling.',
  },
  videos: [],
  practice: {
    title: 'Benchmark detective',
    steps: [
      'Load MMLU, MMLU-Pro, TruthfulQA and a 100-item SimpleQA sample.',
      'Run one small and one frontier model on 100 items of each.',
      'Tabulate accuracy with 95% confidence intervals and highlight which benchmarks separate the two models.',
      'For SimpleQA report correct, not attempted and correct-given-attempted.',
      'Write a short note recommending which benchmark your team should quote and why.',
    ],
    stretch: ['Find 10 MMLU items you believe have wrong gold labels and check them against MMLU-Redux.'],
  },
};
