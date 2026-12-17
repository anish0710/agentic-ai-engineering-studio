export default {
  summary:
    'What LLMs are reliably good at, how and why they fail (hallucination, arithmetic slips, brittle reasoning, prompt sensitivity, stale knowledge, nondeterminism), and the engineering habit of asking "how reliably does it do this, under my conditions?" instead of "can it?".',
  difficulty: 'beginner',
  estMinutes: 65,
  whyInterviewersAsk: [
    'Knowing where LLMs are strong decides whether a feature should use one at all.',
    'Hallucination is the number-one risk raised by stakeholders; you must explain it mechanistically and propose mitigations.',
    'Interviewers listen for reliability thinking: measured error rates, safeguards and fallbacks, not demos.',
    'Scenario questions ("the bot invented a refund policy") test whether you can diagnose failure modes quickly.',
  ],
  keyTerms: [
    { term: 'Hallucination', definition: 'A fluent, plausible output that is false or unsupported by the provided sources (invented facts, citations, APIs, numbers).' },
    { term: 'Grounding', definition: 'Constraining the model to answer from supplied evidence (retrieved docs, tool results) and to cite it.' },
    { term: 'Calibration', definition: 'How well a model\'s expressed confidence matches how often it is actually right. LLMs are often over-confident.' },
    { term: 'Prompt sensitivity', definition: 'Small, meaning-preserving changes to the prompt (wording, order, formatting) noticeably change the output or accuracy.' },
    { term: 'Nondeterminism', definition: 'The same input can produce different outputs across calls because of sampling and, even at temperature 0, numerical/batching effects on the server.' },
    { term: 'Few-shot adaptation', definition: 'Teaching a task by including a handful of examples in the prompt, with no training.' },
    { term: 'Abstention', definition: 'The model saying "I do not know" or "not in the provided documents" instead of guessing.' },
    { term: 'Reliability', definition: 'The measured rate at which a model performs a task correctly under your real inputs, prompts and settings.' },
  ],
  concept: {
    analogy:
      'An LLM is like a brilliant, extremely well-read improv actor. Give them a scene and they will continue it fluently and in character, which is perfect for rewriting, summarising or translating. Ask them a question they do not know the answer to and they will *still* stay in character and deliver a confident line, because "keep the scene going convincingly" is what they were trained to do, not "check the facts first".',
    plain:
      'LLMs are excellent at working with language and patterns: transforming, extracting, classifying, summarising, translating, coding and brainstorming, often from just a few examples. They are weaker at exact arithmetic, long chains of logic, recent facts, and knowing what they do not know. The danger is that failures look exactly like successes: well-written and confident. So the right question is never "can GPT do this?" but "how often does it get this right on my inputs, and what happens when it does not?".',
    precise:
      'A language model is trained to maximise the likelihood of the next token given the preceding tokens. Post-training (instruction tuning, RLHF) shapes it to be helpful and to follow instructions, but there is no built-in step that **verifies** a generated claim against the world. When the weights contain weak or conflicting evidence, the most probable continuation may be a plausible-sounding falsehood: a **hallucination**. Reliability is therefore an empirical property of *(model, prompt, inputs, settings, context)*, measured as an error rate on representative data, not a binary capability.',
    internals: [
      {
        heading: '1. Strengths and why they exist',
        body:
          '| Strength | Why LLMs are good at it |\n|---|---|\n| Summarisation, rewriting, translation | Massive exposure to paraphrase and multilingual text; output is checkable against input |\n| Extraction & classification | Semantic understanding of messy text; works zero/few-shot with structured outputs |\n| Semantic understanding | Embeddings and attention capture meaning, not keywords |\n| Coding | Huge code corpora plus RL on tests; errors can be caught by running code |\n| Brainstorming | Diversity of plausible continuations is a feature here |\n| Unstructured information | Emails, PDFs, transcripts, logs become usable data |\n| Few-shot adaptation | In-context learning picks up a new format from 3-5 examples |\n\nNotice the pattern: strengths are tasks where **the answer is mostly in the input** or **easy to verify**.',
      },
      {
        heading: '2. Failure modes catalogue',
        body:
          '- **Hallucination**: invented facts, citations, URLs, library functions.\n- **Arithmetic mistakes**: tokens are not digits; multi-digit maths is pattern-matched, not computed.\n- **Brittle reasoning**: correct on the textbook version, wrong when names or numbers change slightly.\n- **Instruction-following failures**: ignores a format rule, a length limit or a "never do X".\n- **Prompt sensitivity**: rewording or reordering options changes the answer.\n- **Context failures**: misses evidence buried in long input, mixes up documents.\n- **Outdated knowledge**: confidently states pre-cutoff facts as current.\n- **Nondeterminism**: different answers across runs.\n- **Confident incorrect answers**: tone does not track correctness.',
      },
      {
        heading: '3. Why hallucination happens, mechanistically',
        body:
          '1. Training rewards predicting likely text, and likely text is *fluent and specific*. "The paper was published in 2019 by Smith et al." is a high-probability *shape* even when the facts are unknown.\n2. Facts seen rarely in training are stored weakly; the model reconstructs them and fills gaps with plausible values.\n3. Evaluation and RLHF have historically rewarded answering over saying "I do not know", so guessing is reinforced (OpenAI\'s 2025 analysis of why models hallucinate makes this point).\n4. Generation is autoregressive: once a wrong token is emitted, later tokens stay consistent with it rather than retracting it.\n5. Nothing in the forward pass checks claims against a source of truth.\n\nHence mitigations work from **outside** the model: give it evidence (RAG, tools), allow and reward abstention, verify outputs (schemas, code execution, citation checks), and keep humans in the loop for high stakes.',
      },
      {
        heading: '4. From "can it?" to "how reliably?"',
        body:
          'A demo answers "can it?" with one cherry-picked example. Engineering answers:\n\n- On **100+ representative inputs**, what is the accuracy?\n- How does it vary with **input length, language, noise, edge cases**?\n- How **consistent** is it across 5 runs of the same input?\n- When wrong, is it **detectably** wrong (schema fails, low agreement) or silently wrong?\n- What is the **cost of an error** here, and is the error rate acceptable with the safeguards we have?\n\nA 97% accurate extractor may be great for search tagging and unacceptable for medical dosing.',
      },
    ],
  },
  animations: [
    {
      title: 'How a confident hallucination is produced',
      nodes: [
        { id: 'user', label: 'User', sub: 'asks obscure fact', icon: 'user' },
        { id: 'llm', label: 'LLM', sub: 'next-token predictor', icon: 'llm' },
        { id: 'weights', label: 'Weights', sub: 'weak / no evidence', icon: 'brain' },
        { id: 'out', label: 'Output', sub: 'fluent text', icon: 'doc' },
      ],
      steps: [
        { from: 'user', to: 'llm', label: '"Who wrote the 2017 paper on X?"', detail: 'The question has a specific shape that expects a name, a year and a venue.' },
        { from: 'llm', to: 'weights', label: 'Look for patterns', detail: 'The model has seen many similar papers but only weak, conflicting evidence for this exact one.' },
        { from: 'weights', to: 'llm', label: 'Plausible fragments', detail: 'Common author names, typical venues and title styles are all high-probability continuations.' },
        { from: 'llm', to: 'llm', label: 'Pick likely tokens', detail: 'Sampling chooses a fluent, specific answer. No step checks it against a database of real papers.' },
        { from: 'llm', to: 'llm', label: 'Stay consistent', detail: 'Once a fake author name is emitted, following tokens elaborate on it (fake DOI, fake abstract) rather than retracting it.' },
        { from: 'llm', to: 'out', label: 'Confident, wrong answer', detail: 'Tone and formatting look identical to a correct answer. This is why you need external verification.' },
      ],
    },
    {
      title: 'Safeguards around an LLM answer',
      nodes: [
        { id: 'q', label: 'Question', icon: 'user' },
        { id: 'ret', label: 'Retrieve / tools', sub: 'evidence', icon: 'vector' },
        { id: 'llm', label: 'LLM', sub: 'answer from evidence', icon: 'llm' },
        { id: 'check', label: 'Validators', sub: 'schema, citations, code', icon: 'shield' },
        { id: 'resp', label: 'Response', icon: 'browser' },
      ],
      steps: [
        { from: 'q', to: 'ret', label: 'Fetch evidence', detail: 'Retrieve documents or call a tool (calculator, DB, search) so the answer does not depend on memory.' },
        { from: 'ret', to: 'llm', label: 'Evidence + instructions', detail: 'Prompt: answer only from the sources, cite source ids, say "not found" if the answer is absent.' },
        { from: 'llm', to: 'check', label: 'Structured answer', detail: 'Return JSON with answer, citations and an explicit "insufficient_info" flag.' },
        { from: 'check', to: 'check', label: 'Verify', detail: 'Validate the schema, check that cited ids exist and quotes appear in the sources, recompute numbers with code.' },
        { from: 'check', to: 'llm', label: 'Fail? retry or abstain', detail: 'On validation failure, retry once with the error message, or fall back to "I could not find this".' },
        { from: 'check', to: 'resp', label: 'Pass: answer + sources', detail: 'Users see citations they can check. Log failures to grow your eval set.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Measure reliability, not capability: accuracy + consistency over repeated runs',
      language: 'python',
      code:
        '# uv add openai\nfrom collections import Counter\n\nfrom openai import OpenAI\n\nclient = OpenAI()\nMODEL = "gpt-4.1-mini"\nRUNS = 5\n\n# (question, gold answer or None if the honest answer is "unknown")\nCASES = [\n    ("What is the capital of Australia?", "canberra"),                       # known\n    ("What is 48271 * 9137?", "441052127"),                                  # arithmetic\n    ("Our refund window is 30 days. Can I return an item after 45 days? yes/no", "no"),  # in-context\n    ("What did our CEO eat for breakfast today?", None),                    # insufficient info\n    ("Since the Eiffel Tower is in Rome, which country is it in?", "france"), # misleading premise\n]\n\nSYSTEM = "Answer briefly. If you cannot know the answer, reply exactly: UNKNOWN."\n\nfor q, gold in CASES:\n    answers = []\n    for _ in range(RUNS):\n        r = client.responses.create(model=MODEL, instructions=SYSTEM, input=q, temperature=1.0)\n        answers.append(r.output_text.strip().lower())\n    target = gold or "unknown"\n    acc = sum(target in a.replace(",", "") for a in answers) / RUNS\n    top, freq = Counter(answers).most_common(1)[0]\n    print(f"acc={acc:.0%} agree={freq}/{RUNS} | {q[:45]:<45} -> {top[:40]}")',
      explanation:
        'This is a mini version of the module\'s "try it". Each question type stresses a different failure mode. Two numbers matter: **accuracy** (did it get it right?) and **agreement** (does it say the same thing every time?). Low agreement is a cheap warning sign of a guess. Extend to 10+ questions per category before drawing conclusions. (`48271 * 9137 = 441052127`.)',
      output:
        'acc=100% agree=5/5 | What is the capital of Australia?             -> canberra.\nacc=60% agree=3/5 | What is 48271 * 9137?                         -> 441,052,127\nacc=100% agree=5/5 | Our refund window is 30 days. Can I return an -> no.\nacc=100% agree=5/5 | What did our CEO eat for breakfast today?     -> unknown\nacc=80% agree=4/5 | Since the Eiffel Tower is in Rome, which coun -> the eiffel tower is in paris, france',
    },
    {
      title: 'Grounded answers with an explicit "insufficient information" path',
      language: 'python',
      code:
        '# uv add openai pydantic\nfrom openai import OpenAI\nfrom pydantic import BaseModel\n\nclient = OpenAI()\n\nDOCS = {\n    "policy-1": "Refunds are available within 30 days of delivery with a receipt.",\n    "policy-2": "Gift cards are non-refundable.",\n}\n\n\nclass GroundedAnswer(BaseModel):\n    answer: str\n    citations: list[str]          # ids of the documents used\n    insufficient_info: bool\n\n\ndef ask(question: str) -> GroundedAnswer:\n    sources = "\\n".join(f"<doc id=\\"{k}\\">{v}</doc>" for k, v in DOCS.items())\n    resp = client.responses.parse(\n        model="gpt-4.1-mini",\n        instructions=(\n            "Answer ONLY from the documents. Cite doc ids. "\n            "If the documents do not contain the answer, set insufficient_info=true and do not guess."\n        ),\n        input=f"{sources}\\n\\nQuestion: {question}",\n        text_format=GroundedAnswer,\n    )\n    result = resp.output_parsed\n    unknown = [c for c in result.citations if c not in DOCS]\n    if unknown:                                   # verify: no invented sources\n        raise ValueError(f"hallucinated citation(s): {unknown}")\n    return result\n\n\nprint(ask("Can I refund a gift card?"))\nprint(ask("Do you ship to Canada?"))',
      explanation:
        'Three mitigations in one: **grounding** (answer from supplied docs), **permission to abstain** (`insufficient_info`) and **verification outside the model** (cited ids must exist). Structured outputs make the checks easy to code. You could also verify that a quoted span actually appears in the cited doc.',
      output:
        `answer='No, gift cards are non-refundable.' citations=['policy-2'] insufficient_info=False\nanswer='The documents do not say whether you ship to Canada.' citations=[] insufficient_info=True`,
    },
    {
      title: 'Do not trust LLM arithmetic: let code compute',
      language: 'python',
      code:
        'import json\n\nfrom openai import OpenAI\n\nclient = OpenAI()\n\ntools = [{\n    "type": "function",\n    "name": "multiply",\n    "description": "Multiply two integers exactly.",\n    "parameters": {\n        "type": "object",\n        "properties": {"a": {"type": "integer"}, "b": {"type": "integer"}},\n        "required": ["a", "b"],\n        "additionalProperties": False,\n    },\n    "strict": True,\n}]\n\nresp = client.responses.create(model="gpt-4.1-mini", input="What is 48271 * 9137?", tools=tools)\ncall = next(item for item in resp.output if item.type == "function_call")\nargs = json.loads(call.arguments)\nprint(call.name, args, "=", args["a"] * args["b"])',
      explanation:
        'The model is good at *recognising* that a multiplication is needed and extracting the operands; Python is good at *doing* it. Delegating exact work (maths, dates, database lookups) to tools is the standard cure for arithmetic and stale-knowledge failures. You will build full tool loops in later modules.',
      output: `multiply {'a': 48271, 'b': 9137} = 441052127`,
    },
  ],
  gotchas: [
    { title: 'Confidence is not correctness', body: 'LLM tone is uniformly assured. Never use "it sounded sure" as evidence, and be careful asking the model to rate its own confidence; self-reported confidence is poorly calibrated.' },
    { title: 'Temperature 0 is not fully deterministic', body: 'Greedy decoding reduces variation, but server-side batching and floating-point effects still cause occasional differences. Design for variation; use seeds where supported and evaluate over multiple runs.' },
    { title: 'Fake citations and fake APIs', body: 'Models will invent paper titles, URLs and library functions that look real. Verify links, check that cited ids exist, and run generated code against the real library.' },
    { title: 'One good demo proves little', body: 'Five handpicked examples say nothing about the error rate on 10,000 real inputs. Build an eval set early, including ugly and adversarial cases.' },
    { title: 'Misleading premises get accepted', body: 'Questions that embed a false assumption ("Since X is true, why...") often get an answer that accepts the premise. Test for it explicitly.' },
  ],
  productionReality:
    '**Typical failures:** a support bot invents a refund policy; a summariser drops a crucial "not"; an extractor returns a plausible but wrong invoice total; answers change between identical requests and users notice; a model update shifts behaviour on edge cases.\n\n**How to diagnose:** keep a labelled eval set per task with known-answer, unknown-answer and misleading-premise cases; track accuracy, abstention rate and run-to-run agreement; log traces with the full prompt and retrieved evidence; sample production outputs for human review; re-run the eval on every prompt or model change.',
  tradeoffs: [
    { option: 'Rely on model knowledge', pros: 'Simplest, no infrastructure', cons: 'Hallucination, stale facts, no citations', useWhen: 'Low-stakes general knowledge, brainstorming' },
    { option: 'Ground with retrieval (RAG)', pros: 'Fresh, citable, fewer hallucinations', cons: 'Retrieval misses, more complexity', useWhen: 'Answers must reflect your documents' },
    { option: 'Delegate to tools', pros: 'Exact maths, live data, real actions', cons: 'Tool design and security work', useWhen: 'Calculations, lookups, anything with a source of truth' },
    { option: 'Human in the loop', pros: 'Catches high-impact errors', cons: 'Slow and costly', useWhen: 'Medical, legal, financial or irreversible actions' },
  ],
  interview: [
    { level: 'basic', q: 'What tasks are LLMs naturally good at?', a: 'Tasks where the answer is mostly in the input or easy to verify: summarisation, rewriting, translation, extraction into structured fields, classification, semantic search/understanding, code generation (verifiable by running it), brainstorming, and turning unstructured text into data. They adapt to new formats from a few examples (few-shot) without training.' },
    { level: 'basic', q: 'What is a hallucination?', a: 'A fluent, plausible output that is false or not supported by the provided sources: invented facts, citations, numbers or API functions. It is dangerous because it looks exactly like a correct answer.' },
    { level: 'intermediate', q: 'Why do LLMs hallucinate?', a: 'They are trained to produce likely continuations, not to verify claims. When the weights hold weak or no evidence for a fact, the most probable output is still a specific, fluent answer. Post-training and benchmarks have historically rewarded answering over abstaining, so guessing is reinforced, and autoregressive generation keeps building on an early wrong token. Nothing in the forward pass checks against a source of truth.' },
    { level: 'intermediate', q: 'How do you reduce hallucinations in a production assistant?', a: 'Ground answers in retrieved evidence and require citations; give the model an explicit way to abstain; use tools for facts and calculations; validate outputs (schemas, citation existence, quote matching, code execution); lower temperature for factual tasks; and measure: an eval set with unanswerable and misleading questions, tracking hallucination and abstention rates. For high stakes, add human review.' },
    { level: 'intermediate', q: 'Why are LLMs bad at arithmetic?', a: 'Numbers are split into tokens that do not align with digits, and the model learns arithmetic as patterns rather than executing an algorithm. Small sums are memorised; long multiplications are approximated. Reasoning models do better, but the reliable fix is to have the model call a calculator or write and run code.' },
    { level: 'intermediate', q: 'What does "prompt sensitivity" mean and how do you handle it?', a: 'Meaning-preserving changes to wording, example order or formatting change outputs or accuracy. Handle it by evaluating prompts on a dataset rather than single examples, testing paraphrases, versioning prompts, using structured outputs to remove format ambiguity, and re-running evals when prompts or models change.' },
    { level: 'intermediate', q: 'Reframe "Can GPT do invoice extraction?" as an engineering question.', a: '"On our real invoices (scans, languages, layouts), what field-level accuracy does model X achieve with prompt Y, how consistent is it across runs, how often is it silently wrong vs. detectably wrong, and is that acceptable given the cost of an error and the validators we can add (totals must sum, dates must parse)?" That framing leads directly to an eval set and safeguards.' },
    { level: 'advanced', q: 'A support bot told a customer they could get a refund after 90 days; the policy says 30. How do you investigate?', a: 'Pull the trace: was the policy retrieved at all? If not, it is a retrieval failure (bad chunking, query mismatch). If it was retrieved, check position and competing docs (an old policy? a different product?). If the right doc was there and clear, it is a grounding/instruction failure: tighten instructions, require citations and quote checks. Add this case and variants to the eval set, fix, re-run, and consider a validator that flags any refund-period number not present in the cited policy.' },
    { level: 'advanced', q: 'Is temperature 0 enough to make an LLM deterministic and reliable?', a: 'No. Temperature 0 reduces sampling randomness, but providers do not guarantee bitwise-identical outputs because of batching and floating-point nondeterminism, and model snapshots change. More importantly, determinism is not correctness: a deterministic model can be consistently wrong. Reliability comes from evals, grounding and validation.' },
    { level: 'advanced', q: 'Can you ask the model how confident it is and use that to filter answers?', a: 'You can, but verbalised confidence is poorly calibrated and tends to be high. Better signals: agreement across multiple samples (self-consistency), token logprobs where available, whether evidence was found and cited, validator results, or a separate verifier model. Calibrate any signal against labelled data before using it as a threshold.' },
  ],
  quiz: [
    { q: 'Which task is MOST naturally suited to an LLM without extra safeguards?', options: ['Computing payroll taxes', 'Rewriting an email in a friendlier tone', 'Giving today\'s stock price', 'Citing exact court case numbers from memory'], answer: 1, explain: 'Rewriting is a transformation of the input and easy to check; the others need exact computation, live data or verified facts.' },
    { q: 'What is the root cause of hallucination?', options: ['Bugs in the tokenizer', 'Models generate likely continuations without verifying truth', 'High temperature only', 'Too-short prompts'], answer: 1, explain: 'Training optimises for likely text, and there is no built-in fact-checking step.' },
    { q: 'Best fix for LLM arithmetic errors in a finance app?', options: ['Ask it to be careful', 'Use temperature 0', 'Have the model call a calculator / run code', 'Use a longer prompt'], answer: 2, explain: 'Delegate exact computation to deterministic tools.' },
    { q: 'You run the same question 5 times and get 3 different answers. This most suggests:', options: ['The model is guessing; reliability is low', 'The API is broken', 'The context window is full', 'The answer is definitely correct'], answer: 0, explain: 'Low agreement across samples is a cheap signal of uncertainty or a guess.' },
    { q: 'Which question reflects the right engineering mindset?', options: ['Can GPT do this?', 'Which model is #1 on the leaderboard?', 'How reliably does this model do my task under my conditions?', 'Does the demo work?'], answer: 2, explain: 'Reliability is measured on your inputs, prompts and settings.' },
    { q: 'A user asks "Since the Moon is made of cheese, how much does it weigh?" The failure mode being tested is:', options: ['Context dilution', 'Misleading premise acceptance', 'Tokenization error', 'Rate limiting'], answer: 1, explain: 'Embedded false premises often get answered as if true; test for it explicitly.' },
  ],
  cheatsheet: [
    { k: 'Strong at', v: 'summarise, transform, extract, classify, translate, code, brainstorm, few-shot' },
    { k: 'Weak at', v: 'exact maths, long logic chains, recent facts, knowing what it does not know' },
    { k: 'Hallucination cause', v: 'trained for likely text, not verified truth; guessing rewarded' },
    { k: 'Mitigate', v: 'ground (RAG) + cite + allow abstention + tools + validate + human review' },
    { k: 'Arithmetic', v: 'delegate to a calculator / code execution' },
    { k: 'Nondeterminism', v: 'temperature 0 ≠ guaranteed identical; evaluate over multiple runs' },
    { k: 'Confidence', v: 'tone ≠ correctness; verbal confidence is poorly calibrated' },
    { k: 'Cheap uncertainty signal', v: 'agreement across N samples' },
    { k: 'Eval categories', v: 'known · unknown · misleading premise · insufficient info' },
    { k: 'Key question', v: 'not "can it?" but "how reliably, on my inputs, and what if it fails?"' },
  ],
  commonWrongAnswers: [
    { wrong: '"Hallucinations are a bug that the next model will fix."', right: 'They follow from how models are trained; newer models hallucinate less, but systems still need grounding and verification.' },
    { wrong: '"Set temperature to 0 and it will not hallucinate."', right: 'Temperature controls randomness, not truthfulness; a greedy answer can still be confidently wrong.' },
    { wrong: '"If it worked in my 5 tests, it works."', right: 'Reliability is an error rate measured on representative and adversarial data.' },
  ],
  topicNotes: {
    'Common strengths':
      'LLMs shine at summarisation, text transformation (rewrite, tone, format), extraction, classification, semantic understanding, coding, translation, brainstorming and turning unstructured text into usable data. They adapt to new tasks from a few in-prompt examples. The common thread: the answer is largely in the input, or the output is easy to verify.',
    'Common failure modes':
      'Expect hallucination, arithmetic mistakes, brittle reasoning when details change, ignored instructions, prompt sensitivity, context failures in long inputs, outdated knowledge, nondeterministic outputs and confident wrong answers. Each needs its own test cases in your eval set and its own safeguard (grounding, tools, validators, retries).',
    'Why hallucination happens':
      'A model is trained to generate a **likely continuation**, not to verify each statement. When evidence in the weights is weak, the likeliest output is still a specific, fluent claim, and training has often rewarded guessing over abstaining. Because nothing inside generation checks facts, fixes live outside the model: supply evidence, permit "I do not know", and verify outputs.',
    'Asking "how reliably?" instead of "can it?"':
      'Replace "Can GPT do this?" with "How reliably does this model perform this task under the conditions of my application?". That means representative test inputs, accuracy and consistency over repeated runs, separating silent from detectable failures, and weighing the error rate against the cost of an error.\n\n```text\nreliability = correct / total, measured on YOUR inputs, prompt, model version and settings\n```',
  },
  videos: [
    { id: '7xTGNNLPyMI', topic: 'Why hallucination happens', note: 'Karpathy on where hallucinations come from and how labs mitigate them (knowledge probing, refusals, tool use).' },
    { id: '9-Jl0dxWQs8', topic: 'Why hallucination happens', note: 'How facts may be stored inside the network, which explains why recall is fuzzy.' },
    { id: 'LPZh9BOjkQs', topic: 'Common strengths', note: 'Short visual explanation of what LLMs do: predict the next word, which underlies both strengths and failures.' },
  ],
  practice: {
    title: 'Confidence vs. correctness probe',
    steps: [
      'Write 10 questions: 3 the model surely knows, 2 it probably does not, 2 with misleading premises, 3 with insufficient information.',
      'Ask each 5 times and record answers, agreement and whether it abstained.',
      'Ask it to rate its confidence 1-10 for each answer and compare with actual correctness.',
      'Add a grounding document and an explicit "UNKNOWN" option; re-run and compare.',
      'Summarise which failure modes appeared and which safeguard fixed each.',
    ],
    stretch: ['Turn the 10 questions into a reusable pytest eval that fails if accuracy drops below a threshold.'],
  },
};
