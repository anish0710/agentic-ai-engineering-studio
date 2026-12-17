export default {
  summary:
    'How to read benchmarks and leaderboards without being misled: what a benchmark is, what MMLU, GPQA, SWE-bench, AIME and friends measure, how LMArena and cost/latency dashboards rank models, why rank rarely transfers to your app, what inflates scores, and how to turn a leaderboard into a shortlist you test yourself.',
  difficulty: 'beginner',
  estMinutes: 60,
  whyInterviewersAsk: [
    'Stakeholders forward leaderboard screenshots; engineers must explain what those numbers do and do not mean.',
    '"Model X scores 90% on MMLU, why does it fail on our data?" is a classic interview scenario.',
    'Understanding contamination and saturation shows you think like an evaluator, a core AI-engineering skill.',
    'It sets up evals (Level 6+): building your own benchmark is the real job.',
  ],
  keyTerms: [
    { term: 'Benchmark', definition: 'A fixed set of tasks plus a fixed scoring method, so different models can be compared on the same yardstick.' },
    { term: 'Leaderboard', definition: 'A ranked table of models on one or more benchmarks or on human preference votes.' },
    { term: 'pass@k', definition: 'Coding metric: probability that at least one of k generated solutions passes the unit tests. pass@1 is the usual headline.' },
    { term: 'Elo / Bradley-Terry rating', definition: 'A score computed from pairwise "A beat B" votes, used by LMArena to rank models by human preference.' },
    { term: 'Data contamination', definition: 'Benchmark questions (or answers) leaked into training data, so the model partly memorised the test.' },
    { term: 'Saturation', definition: 'When top models all score near the ceiling, so the benchmark no longer separates them.' },
    { term: 'Held-out / private test set', definition: 'Questions kept secret or created after the model\'s cutoff, to resist contamination and overfitting.' },
    { term: 'Run configuration', definition: 'Prompt format, few-shot count, CoT, sampling, number of attempts, tools and scaffolding used to obtain a score.' },
  ],
  concept: {
    analogy:
      'Benchmarks are like standardised exams for students. An exam score tells you something real about a student, and it is useful for shortlisting candidates. But a high score does not guarantee they will be good at *your* job, scores can be inflated by practising leaked papers or by extra time, and when everyone scores 99% the exam stops telling them apart. You still interview the shortlist on your own problems.',
    plain:
      'A benchmark is a fixed test: the same questions and the same marking scheme for every model. Model cards quote them to show progress; leaderboards rank models on them or on human votes. They are good for answering "which models are in the right league?" and bad for answering "which model is best for my app?", because your prompts, data and definition of a good answer are different from the benchmark\'s.',
    precise:
      'A benchmark specifies (1) a dataset of inputs, (2) reference outputs or checkers (exact match, unit tests, rubric, human or LLM judge) and (3) an aggregation (accuracy, pass@k, win-rate). A reported score is a function of *(model, benchmark version, run configuration)*. Its usefulness depends on **construct validity** (does it measure the skill you care about?), **headroom** (not saturated), **contamination resistance** and **statistical uncertainty** (a 1-2 point gap on a few hundred questions is often within noise).',
    internals: [
      {
        heading: '1. Benchmarks you will see on model cards',
        body:
          '| Area | Benchmark | What it roughly measures |\n|---|---|---|\n| Knowledge | **MMLU** (57 subjects, multiple choice), **MMLU-Pro** (harder, 10 options) | Broad academic knowledge; MMLU is saturated (~90%+) |\n| Expert reasoning | **GPQA Diamond** | Graduate-level, "Google-proof" science questions |\n| Frontier knowledge | **Humanity\'s Last Exam (HLE)** | Very hard expert questions across fields |\n| Coding | **HumanEval** (saturated), **LiveCodeBench** (fresh contest problems), **SWE-bench Verified** (fix real GitHub issues, tests must pass), **Terminal-Bench** | From function writing to real repo engineering |\n| Maths | **GSM8K** (grade school, saturated), **MATH-500**, **AIME** 2024/2025 | Multi-step mathematical reasoning |\n| Instructions | **IFEval** | Following verifiable format constraints |\n| Agents / tools | **tau-bench**, **BFCL** | Tool calling and multi-turn task completion |\n| Multimodal | **MMMU** | College-level questions with images |\n| Long context | **RULER**, **MRCR**, needle tests | Using information across long inputs |',
      },
      {
        heading: '2. Kinds of leaderboard',
        body:
          '- **Human preference**: **LMArena** (formerly Chatbot Arena). Users chat with two anonymous models and vote; ratings are computed from pairwise votes, with category views (coding, hard prompts, vision, WebDev). Measures *what people prefer*, which correlates with style, length and formatting as well as correctness.\n- **Aggregated capability / cost / latency dashboards**: e.g. **Artificial Analysis**, which runs a suite of evals itself and plots an intelligence index against price per token, output speed and latency. Good for the quality-vs-cost frontier.\n- **Open-model leaderboards**: e.g. the Hugging Face Open LLM Leaderboard (archived in 2025) and community/hub leaderboards; compare open-weight models under one harness, often by size.\n- **Specialised / private**: SWE-bench, LiveBench (refreshed questions), Scale SEAL (private sets), Vellum, Epoch AI benchmarking hub.',
      },
      {
        heading: '3. What inflates published scores',
        body:
          '- **Contamination**: test items appear in web-scraped training data; the model recalls rather than reasons.\n- **Saturation**: near-ceiling scores (MMLU, GSM8K, HumanEval) where differences are noise or label errors.\n- **Overfitting to public sets**: tuning prompts, data or checkpoints to a known test until it no longer generalises.\n- **Favourable run configuration**: more attempts (pass@k or majority@64 vs. pass@1), custom scaffolds, hidden tools, high reasoning budgets, cherry-picked prompts, a specially tuned "experimental" variant for an arena (Llama 4 on LMArena in 2025 is the famous example).\n- **Selective reporting**: only the benchmarks where the model wins appear on the card.\n\nRead footnotes: they usually reveal the configuration.',
      },
      {
        heading: '4. Why rank does not transfer',
        body:
          'Your app differs on every axis the benchmark fixed: **prompts** (your system prompt, format, language), **tasks** (support tickets, not olympiad maths), **aggregation** (an average across 57 subjects hides the one you need), and **definition of good** (your rubric, tone, latency and cost limits). Also, leaderboards ignore cost and latency unless explicitly plotted. Two models 15 Elo apart are practically tied for most users. Use leaderboards to **shortlist**, then evaluate on your own examples.',
      },
    ],
  },
  animations: [
    {
      title: 'How a benchmark score is produced',
      nodes: [
        { id: 'data', label: 'Fixed dataset', sub: 'e.g. 500 questions', icon: 'doc' },
        { id: 'harness', label: 'Eval harness', sub: 'prompt template + config', icon: 'tool' },
        { id: 'model', label: 'Model under test', icon: 'llm' },
        { id: 'scorer', label: 'Scorer', sub: 'exact match / tests / judge', icon: 'shield' },
        { id: 'board', label: 'Leaderboard', icon: 'chart' },
      ],
      steps: [
        { from: 'data', to: 'harness', label: 'Load items', detail: 'Each item has an input and a reference answer or checker (unit tests for code, a final number for maths).' },
        { from: 'harness', to: 'harness', label: 'Apply run configuration', detail: 'Choose prompt format, few-shot examples, CoT or reasoning effort, temperature, number of attempts. These choices change the score.' },
        { from: 'harness', to: 'model', label: 'Query each item', detail: 'Send every formatted item to the model, possibly several times (for pass@k or majority voting).' },
        { from: 'model', to: 'scorer', label: 'Outputs', detail: 'Extract the answer (parse the letter, number or code) and compare to the reference. Parsing failures count as wrong.' },
        { from: 'scorer', to: 'scorer', label: 'Aggregate', detail: 'Compute accuracy / pass@1 / win-rate, ideally with a confidence interval. On 200 items, ±3-4 points is normal noise.' },
        { from: 'scorer', to: 'board', label: 'Publish score', detail: 'One number, stripped of config details unless you read the footnotes. Contamination and saturation are invisible here.' },
      ],
    },
    {
      title: 'From leaderboard to shortlist to decision',
      nodes: [
        { id: 'lb', label: 'Leaderboards', sub: '100+ models', icon: 'chart' },
        { id: 'filter', label: 'Hard filters', sub: 'privacy, context, price', icon: 'tool' },
        { id: 'short', label: 'Shortlist', sub: '3-5 models', icon: 'doc' },
        { id: 'own', label: 'Your eval set', sub: 'your prompts & rubric', icon: 'eye' },
        { id: 'pick', label: 'Decision', icon: 'user' },
      ],
      steps: [
        { from: 'lb', to: 'filter', label: 'Relevant category only', detail: 'Use the coding view for a coding tool, a cost/latency dashboard for a high-volume feature, the open-model board if you must self-host.' },
        { from: 'filter', to: 'short', label: 'Drop the impossible', detail: 'Remove models that fail hard requirements: deployment, licence, context length, modality, budget.' },
        { from: 'short', to: 'own', label: 'Run your examples', detail: 'Same prompts, same settings, 20-200 real examples scored with your rubric.' },
        { from: 'own', to: 'own', label: 'Compare quality, cost, latency', detail: 'Published rank often reshuffles here: a cheaper model may match the leader on your task.' },
        { from: 'own', to: 'pick', label: 'Choose with evidence', detail: 'Decide on measured results, and keep the eval set to re-test when new models arrive.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Build a tiny benchmark: fixed tasks + fixed scorer + confidence interval',
      language: 'python',
      code:
        '# uv add openai\nimport math\nimport re\n\nfrom openai import OpenAI\n\nclient = OpenAI()\n\n# Fixed tasks with fixed reference answers: that is all a benchmark is.\nTASKS = [\n    {"q": "A train leaves at 14:10 and arrives at 17:45. How many minutes is the trip?", "a": "215"},\n    {"q": "What is 17% of 2,300?", "a": "391"},\n    {"q": "If 3 pens cost $4.50, how much do 7 pens cost in dollars?", "a": "10.5"},\n    {"q": "How many weekdays (Mon-Fri) are there in a 3-week period?", "a": "15"},\n    # ... add 50-200 items for a meaningful score\n]\nPROMPT = "Solve the problem. End your reply with \'ANSWER: <number>\'.\\n\\n{q}"\n\n\ndef score(model: str) -> tuple[float, float]:\n    correct = 0\n    for t in TASKS:\n        out = client.responses.create(model=model, input=PROMPT.format(q=t["q"])).output_text\n        m = re.search(r"ANSWER:\\s*\\$?([-\\d.,]+)", out)\n        pred = m.group(1).replace(",", "").rstrip(".") if m else ""\n        try:\n            correct += abs(float(pred) - float(t["a"])) < 1e-9\n        except ValueError:  # missing or unparsable answer counts as wrong\n            pass\n    n = len(TASKS)\n    p = correct / n\n    half = 1.96 * math.sqrt(p * (1 - p) / n)       # normal-approximation 95% CI\n    return p, half\n\n\nfor model in ["gpt-4.1-nano", "gpt-4.1-mini"]:\n    p, half = score(model)\n    print(f"{model:<14} accuracy {p:.0%} ± {half:.0%}  (n={len(TASKS)})")',
      explanation:
        'Same items, same prompt template, same parser, same metric for every model: that is the whole idea. Notice how much the **parser and prompt** matter (a model that forgets the `ANSWER:` line scores zero on that item) and how wide the **confidence interval** is with few items. With 4 tasks the ± is huge; with 200 items at 80% it is about ±6 points.',
      output: 'gpt-4.1-nano   accuracy 75% ± 42%  (n=4)\ngpt-4.1-mini   accuracy 100% ± 0%  (n=4)',
    },
    {
      title: 'Run a standard benchmark yourself with lm-evaluation-harness',
      language: 'bash',
      code:
        '# EleutherAI\'s harness: the same tool behind many open-model leaderboards\nuv venv && source .venv/bin/activate\nuv pip install "lm-eval[hf]"\n\n# Evaluate a small open model on two benchmarks (GPU recommended)\nlm_eval --model hf \\\n  --model_args pretrained=Qwen/Qwen2.5-0.5B-Instruct \\\n  --tasks gsm8k,arc_easy \\\n  --device cuda:0 \\\n  --batch_size 8 \\\n  --output_path results/\n\n# Change ONE setting (few-shot count) and compare: the score moves\nlm_eval --model hf --model_args pretrained=Qwen/Qwen2.5-0.5B-Instruct \\\n  --tasks gsm8k --num_fewshot 0 --device cuda:0 --batch_size 8',
      explanation:
        'Running a benchmark yourself demystifies it, and changing `--num_fewshot`, the chat template (`--apply_chat_template`) or the model revision shows how much **run configuration** moves published numbers. Always report the config alongside a score.',
      output:
        '|  Tasks  |Version|     Filter     |n-shot|  Metric   |   |Value |   |Stderr|\n|---------|------:|----------------|-----:|-----------|---|-----:|---|-----:|\n|arc_easy |      1|none            |     0|acc        |↑  |0.65xx|±  |0.0098|\n|gsm8k    |      3|strict-match    |     5|exact_match|↑  |0.3xxx|±  |0.0127|\n(exact values vary with harness version, chat template and hardware)',
    },
    {
      title: 'Quick contamination smell test: n-gram overlap with a corpus',
      language: 'python',
      code:
        'def ngrams(text: str, n: int = 8) -> set[tuple[str, ...]]:\n    words = text.lower().split()\n    return {tuple(words[i:i + n]) for i in range(len(words) - n + 1)}\n\n\ndef overlap(test_item: str, corpus_docs: list[str], n: int = 8) -> float:\n    item = ngrams(test_item, n)\n    if not item:\n        return 0.0\n    seen = set().union(*(ngrams(d, n) for d in corpus_docs))\n    return len(item & seen) / len(item)\n\n\nquestion = "Natalia sold clips to 48 of her friends in April, and then she sold half as many clips in May. How many clips did Natalia sell altogether in April and May?"\nweb_page = "... forum post: Natalia sold clips to 48 of her friends in April, and then she sold half as many clips in May. How many ... answer 72"\n\nprint(f"8-gram overlap: {overlap(question, [web_page]):.0%}")',
      explanation:
        'Labs use variants of this (n-gram or embedding overlap between benchmark items and training data) to estimate contamination. You usually cannot see a closed model\'s training data, which is why **fresh or private test sets** (LiveCodeBench, LiveBench, your own examples) are more trustworthy than old public ones. The example question is the first item of GSM8K, which is all over the web.',
      output: '8-gram overlap: 62%',
    },
  ],
  gotchas: [
    { title: 'Small gaps are usually noise', body: 'On a 200-question benchmark, 82% vs. 84% is within the confidence interval. On LMArena, a handful of rating points with overlapping intervals is a tie.' },
    { title: 'Different configs, different numbers', body: 'pass@1 vs. pass@10, 0-shot vs. 5-shot, with or without tools, low vs. high reasoning effort: the same model can differ by 10-20 points. Compare only like-for-like.' },
    { title: 'Saturated benchmarks still appear on cards', body: 'MMLU, GSM8K and HumanEval are near ceiling for frontier models. Gains there mean little; look at harder, fresher benchmarks.' },
    { title: 'Preference is not correctness', body: 'Arena votes reward helpful-sounding, well-formatted, often longer answers. A model can rank high while being wrong more often on factual tasks.' },
    { title: 'Leaderboards often ignore cost and latency', body: 'The top model may be 20x the price and 5x slower. Use dashboards that plot quality against price and speed.' },
  ],
  productionReality:
    '**Typical failures:** a team picks the #1 arena model, then discovers it is too slow for their chat UX; a model with a top coding score fails on the company\'s legacy framework; a new model "beats" the old one on paper but regresses on the team\'s edge cases; a vendor\'s headline number turns out to use 64 samples per question.\n\n**How to avoid them:** read the run configuration in footnotes; prefer fresh/private benchmarks for the skill you need; use leaderboards only to shortlist; keep your own versioned eval set (even 30-50 real examples) and re-run it on every candidate; record cost and latency alongside quality.',
  tradeoffs: [
    { option: 'Static public benchmarks (MMLU, GPQA, SWE-bench)', pros: 'Reproducible, comparable across papers and cards', cons: 'Contamination, saturation, may not match your task', useWhen: 'Getting a rough capability tier for a model' },
    { option: 'Human-preference arenas (LMArena)', pros: 'Real prompts, broad coverage, hard to overfit a fixed set', cons: 'Measures preference and style, not verified correctness', useWhen: 'Judging general chat quality and UX feel' },
    { option: 'Capability/cost/latency dashboards', pros: 'Shows the price-performance frontier', cons: 'Their eval mix may not be your workload', useWhen: 'High-volume or latency-sensitive features' },
    { option: 'Your own eval set', pros: 'Directly measures your task with your rubric', cons: 'Costs effort to build and maintain', useWhen: 'Always, for the final decision' },
  ],
  interview: [
    { level: 'basic', q: 'What is a benchmark?', a: 'A fixed set of tasks with a fixed scoring method (exact match, unit tests, a rubric or judge), so different models can be measured against the same yardstick. The score depends on the model and on the run configuration used.' },
    { level: 'basic', q: 'What do MMLU, GPQA, SWE-bench Verified and AIME measure?', a: '**MMLU**: broad multiple-choice knowledge across 57 subjects (now saturated). **GPQA Diamond**: very hard graduate-level science questions designed to resist web search. **SWE-bench Verified**: resolving real GitHub issues in Python repos, judged by the repo\'s tests. **AIME**: competition maths problems with integer answers, used for multi-step reasoning.' },
    { level: 'basic', q: 'How does LMArena rank models?', a: 'Users send a prompt to two anonymous models, see both answers and vote for the better one. Ratings are fitted from these pairwise votes (Bradley-Terry / Elo-style) with confidence intervals, and there are category leaderboards such as coding and hard prompts. It measures human preference, which includes style and formatting, not only correctness.' },
    { level: 'intermediate', q: 'Model A is #1 on a leaderboard. Why might it not be the best for our app?', a: 'Different prompts, tasks and definition of a good answer; averages hide the subdomain we need; the leaderboard may ignore our cost and latency limits; the score may come from a favourable configuration (high reasoning, many samples); and small rank gaps are often noise. We should shortlist from the board and test on our own examples.' },
    { level: 'intermediate', q: 'What is data contamination and how can you detect or avoid it?', a: 'Benchmark items or answers leaking into training data, so the model partly memorises the test. Detection: n-gram/embedding overlap with training data (if you have it), comparing performance on old vs. newly written equivalent questions, or prompting the model to complete a benchmark item verbatim. Avoidance: fresh or rolling benchmarks (LiveCodeBench, LiveBench), private held-out sets, and your own examples.' },
    { level: 'intermediate', q: 'What does "saturated benchmark" mean and why does it matter?', a: 'Top models score near the ceiling, so differences are small, noisy and partly due to label errors. It stops being informative for comparing frontier models (MMLU, GSM8K, HumanEval). The field moves to harder versions (MMLU-Pro, GPQA, HLE) or new task types.' },
    { level: 'intermediate', q: 'A vendor claims 90% on a coding benchmark. What questions do you ask?', a: 'Which benchmark and version (SWE-bench Verified vs. Lite vs. Full)? pass@1 or pass@k? Which scaffold or agent harness, which tools, how many attempts, what reasoning budget, and what time limit? Is it independently reproduced? How does it do on fresh problems after its cutoff? And what are cost and latency at that configuration?' },
    { level: 'advanced', q: 'Two models score 78.4% and 80.1% on a 300-question benchmark. Is the second better?', a: 'Not necessarily. The standard error for p≈0.8 with n=300 is √(0.8·0.2/300) ≈ 2.3%, so the 95% interval is about ±4.5 points; a 1.7-point gap is within noise. A paired comparison on the same items (McNemar test or bootstrap of per-item differences) is more sensitive, but you would still want to check on your own data before concluding.' },
    { level: 'advanced', q: 'How would you turn leaderboards into a model decision for a customer-support summariser?', a: 'Apply hard filters first (data policy, deployment, context length, price ceiling). Use a cost/latency dashboard and relevant categories to pick 3-4 candidates across price tiers, including a cheap one. Build 50-100 real anonymised tickets with reference summaries and a rubric (faithfulness, coverage, tone). Run all candidates with the same prompt; score with humans plus an LLM judge validated against humans; record p95 latency and cost per 1k tickets; inspect failures. Pick the cheapest that meets the bar.' },
    { level: 'advanced', q: 'Why do arena rankings and static benchmark rankings sometimes disagree?', a: 'They measure different things. Arenas capture preference on real user prompts, which rewards helpfulness, tone, formatting and length, and can be gamed by style-tuned variants. Static benchmarks measure verified correctness on narrow task sets and can be inflated by contamination. A model can be pleasant but less accurate, or accurate but terse. Style-controlled arena views reduce, but do not remove, the gap.' },
  ],
  quiz: [
    { q: 'What makes something a benchmark?', options: ['A popular blog post comparing models', 'A fixed task set with a fixed scoring method', 'A vendor\'s marketing page', 'Any chat with a model'], answer: 1, explain: 'Fixed tasks and fixed scoring give a common yardstick.' },
    { q: 'Which benchmark evaluates fixing real GitHub issues with tests?', options: ['MMLU', 'GSM8K', 'SWE-bench Verified', 'IFEval'], answer: 2, explain: 'SWE-bench gives the model a repo and an issue; the repo\'s tests decide success.' },
    { q: 'LMArena primarily measures:', options: ['Exact-match accuracy', 'Human preference in pairwise comparisons', 'Tokens per second', 'Training compute'], answer: 1, explain: 'Users vote between two anonymous answers; ratings come from those votes.' },
    { q: 'A benchmark where all top models score ~92% is best described as:', options: ['Contaminated', 'Saturated', 'Private', 'Adversarial'], answer: 1, explain: 'Near-ceiling scores mean the benchmark no longer separates strong models.' },
    { q: 'Which is a "favourable run configuration"?', options: ['Reporting pass@1', 'Using the standard 0-shot prompt', 'Reporting majority vote over 64 samples as the headline', 'Publishing the eval code'], answer: 2, explain: 'Many samples per question inflate scores relative to single-attempt use in production.' },
    { q: 'The best use of leaderboards in model selection is:', options: ['Pick the #1 model', 'Ignore them completely', 'Narrow the field to a shortlist, then test on your own examples', 'Average all leaderboards'], answer: 2, explain: 'Leaderboards are great at shortlisting; your own evals make the decision.' },
  ],
  cheatsheet: [
    { k: 'Benchmark', v: 'fixed tasks + fixed scorer + aggregation; score depends on run config' },
    { k: 'Knowledge', v: 'MMLU (saturated), MMLU-Pro, GPQA Diamond, Humanity\'s Last Exam' },
    { k: 'Coding', v: 'HumanEval (saturated), LiveCodeBench, SWE-bench Verified, Terminal-Bench' },
    { k: 'Maths', v: 'GSM8K (saturated), MATH-500, AIME' },
    { k: 'Other', v: 'IFEval (instructions), tau-bench/BFCL (tools), MMMU (vision), RULER (long context)' },
    { k: 'Leaderboard kinds', v: 'human preference (LMArena) · capability/cost/latency (Artificial Analysis) · open-model boards' },
    { k: 'Score inflators', v: 'contamination, saturation, overfitting public sets, favourable configs, selective reporting' },
    { k: 'Noise', v: '95% CI ≈ ±1.96·√(p(1-p)/n); n=300, p=0.8 → ±4.5 pts' },
    { k: 'Run it yourself', v: 'lm_eval --model hf --model_args pretrained=<repo> --tasks <task>' },
    { k: 'Rule', v: 'leaderboards → shortlist; your own examples → decision' },
  ],
  commonWrongAnswers: [
    { wrong: '"Higher MMLU means better for our app."', right: 'MMLU is saturated and measures multiple-choice knowledge, not your task.' },
    { wrong: '"Arena rank measures correctness."', right: 'It measures human preference, which includes style and length.' },
    { wrong: '"A 1-point benchmark gain is a real improvement."', right: 'Often within statistical noise; check the confidence interval and test on your data.' },
  ],
  topicNotes: {
    'What a benchmark is':
      'A benchmark is a fixed set of tasks with a fixed scoring method (exact match, unit tests, rubric or judge) and an aggregate metric, so every model is measured against the same yardstick. The reported number also depends on the run configuration, so a score without its config is only half the story.',
    'Benchmarks quoted on model cards':
      'Expect knowledge/reasoning tests (**MMLU**, **MMLU-Pro**, **GPQA Diamond**, **Humanity\'s Last Exam**), coding (**HumanEval**, **LiveCodeBench**, **SWE-bench Verified**), maths (**GSM8K**, **MATH-500**, **AIME**), instruction following (**IFEval**), tool use (**tau-bench**, **BFCL**) and multimodal (**MMMU**). Know which are saturated (MMLU, GSM8K, HumanEval) and which still separate frontier models.',
    'Kinds of leaderboard':
      '**Human-preference rankings** (LMArena/Chatbot Arena) rate models from pairwise votes on real prompts. **Aggregated dashboards** (e.g. Artificial Analysis) combine capability indices with price, speed and latency. **Open-model leaderboards** compare open-weight models under a common harness. Each answers a different question; pick the one that matches your constraint.',
    'Why rank does not transfer':
      'Your prompts, tasks, data distribution and definition of a good answer differ from the benchmark\'s, and averaged scores hide the subdomain you care about. Leaderboards also tend to ignore your cost and latency limits, and small rank gaps are often within noise. Rank is evidence of general strength, not of fitness for your app.',
    'What inflates published scores':
      '**Data contamination** (test items in training data), **saturated benchmarks** (differences are noise), **overfitting to public test sets**, and **favourable run configurations** (many samples, custom scaffolds, high reasoning budgets, special variants) all push numbers up. Read the footnotes and prefer fresh or private benchmarks.',
    'From leaderboard to shortlist':
      'Use leaderboards for what they do well: narrowing hundreds of models to 3-5 candidates in the right capability and price tier. Then judge the shortlist on your own examples with the same prompts and your rubric, recording quality, latency and cost.\n\n```text\nleaderboard (100+) -> hard filters -> shortlist (3-5) -> your 20-200 examples -> decision\n```',
  },
  videos: [
    { id: '7xTGNNLPyMI', topic: 'Kinds of leaderboard', note: 'Karpathy closes with how to keep up with models, including the LM Arena leaderboard and its caveats.' },
    { id: 'zuj_NJNouAA', topic: 'What a benchmark is', note: 'Hands-on: evaluating an LLM against a fixed dataset with a fixed loss metric.' },
    { id: '7m2jV7BOFkA', topic: 'From leaderboard to shortlist', note: 'Scores model outputs on your own examples using another model as the judge (via Ollama).' },
  ],
  practice: {
    title: 'Leaderboard vs. your own ten examples',
    steps: [
      'Pick a task you care about (e.g. summarising meeting notes, SQL generation).',
      'Use LMArena and a cost/latency dashboard to shortlist three models in different price tiers.',
      'Write down their published scores on the most relevant benchmark/category and the run configuration if stated.',
      'Create 10 real examples with a scoring rubric and run all three with the same prompt.',
      'Compare your ranking with the published one and explain the differences (task fit, cost, latency, noise).',
    ],
    stretch: ['Expand to 50 examples and compute a confidence interval for each model\'s score.'],
  },
};
