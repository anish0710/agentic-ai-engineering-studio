export default {
  summary:
    'Reasoning models spend extra compute "thinking" in hidden tokens before they answer. Learn what test-time compute is, how reasoning effort and thinking budgets work across providers, where the extra thinking pays off, and how to prompt these models.',
  difficulty: 'intermediate',
  estMinutes: 70,
  whyInterviewersAsk: [
    'Choosing between a fast model and a reasoning model is now one of the most common cost/latency decisions in AI products.',
    'Candidates who know that reasoning tokens are billed as output tokens avoid surprise bills and can explain cost spikes.',
    'Interviewers want to see that you route tasks by difficulty instead of sending everything to the most expensive model.',
    'Prompting reasoning models differs from classic chain-of-thought prompting, and many people still get this wrong.',
  ],
  keyTerms: [
    { term: 'Reasoning model', definition: 'An LLM trained (usually with reinforcement learning) to produce a long internal chain of thought before its final answer, e.g. OpenAI o-series / GPT-5 thinking, Claude with extended thinking, Gemini 2.5 thinking, DeepSeek-R1.' },
    { term: 'Test-time compute', definition: 'Compute spent at inference time (when answering) rather than at training time. More thinking tokens = more test-time compute.' },
    { term: 'Reasoning tokens', definition: 'Tokens the model generates while thinking. They occupy context and are billed as output tokens, but are often hidden or summarised in the API response.' },
    { term: 'Reasoning effort', definition: 'A coarse knob (e.g. OpenAI `reasoning.effort`: minimal/low/medium/high) that tells the model roughly how hard to think.' },
    { term: 'Thinking budget', definition: 'A token cap on thinking (e.g. Anthropic `budget_tokens`, Gemini `thinking_budget`). The model may use less than the budget.' },
    { term: 'Chain of thought (CoT)', definition: 'Intermediate reasoning steps written out before the answer. Classic models needed to be asked for it; reasoning models do it natively.' },
    { term: 'Self-consistency', definition: 'Sampling several independent answers and taking the majority vote. Another way to buy accuracy with test-time compute.' },
    { term: 'Overthinking', definition: 'Spending many reasoning tokens on an easy task: higher cost and latency with no quality gain, sometimes even worse answers.' },
  ],
  concept: {
    analogy:
      'Think of two exam candidates. One answers every question instantly from memory (a **fast model**). The other uses scratch paper: writes out steps, checks a result, notices a mistake, backtracks and fixes it before writing the final answer (a **reasoning model**). On "what is the capital of France?" the scratch paper is wasted time. On a tricky geometry proof, it is the difference between passing and failing.',
    plain:
      'An LLM produces one token at a time, and each token gets roughly the same amount of computation. A hard problem therefore cannot be "thought about more" unless the model writes more tokens. Reasoning models are trained to write a long private scratchpad first (planning, trying approaches, verifying), and only then produce the answer you see. You pay for that scratchpad in **time** and **tokens**, and you get better results on problems that genuinely need multiple steps.',
    precise:
      '**Test-time compute scaling** is the observation that accuracy on hard tasks improves as you allow more inference compute, either *sequentially* (longer chains of thought) or *in parallel* (sampling many candidates and selecting with voting or a verifier). Reasoning models are produced by post-training a base/instruct model with **reinforcement learning on verifiable rewards** (maths answers, unit tests) so that long, self-correcting chains of thought are rewarded. At inference, APIs expose controls such as `reasoning.effort` (OpenAI), `thinking.budget_tokens` (Anthropic) or `thinking_config.thinking_budget` / thinking level (Gemini). Reasoning tokens consume the context window and are billed as output tokens even when the raw thoughts are not returned.',
    internals: [
      {
        heading: '1. Why a fixed-size forward pass limits "thinking"',
        body:
          'A transformer does a fixed amount of work per generated token (one forward pass through all layers). If the answer must come out as the very next token, the model gets only that one pass to "solve" the problem. Writing intermediate tokens gives it more passes, and each new token can attend to the previous working. Karpathy puts it as: *models need tokens to think*. Reasoning models simply make this explicit and trained, rather than accidental.',
      },
      {
        heading: '2. How reasoning models are trained',
        body:
          '1. Start from a strong pretrained + instruction-tuned model.\n2. Give it problems with **checkable answers** (maths, code with tests, logic puzzles).\n3. Let it generate long chains of thought and reward only the ones that reach correct, verified answers (RL, e.g. PPO/GRPO-style methods).\n4. Over many iterations, behaviours like *"wait, let me check that"*, backtracking and trying alternatives emerge because they increase reward.\n\nDeepSeek-R1 (Jan 2025) published this recipe openly; OpenAI o1 (Sept 2024) introduced it commercially.',
      },
      {
        heading: '3. Knobs across providers',
        body:
          '| Provider | Control | Notes |\n|---|---|---|\n| OpenAI (Responses API) | `reasoning={"effort": "minimal" \\| "low" \\| "medium" \\| "high"}` | Usage reports `output_tokens_details.reasoning_tokens`. Raw thoughts hidden; optional summaries. |\n| Anthropic | `thinking={"type": "enabled", "budget_tokens": N}` | `budget_tokens` must be below `max_tokens`; returns `thinking` content blocks (summarised on newer models). |\n| Google Gemini | `ThinkingConfig(thinking_budget=N)` (2.5) / thinking level (newer) | Flash models can turn thinking off with budget 0; `-1` means dynamic. |\n| Open weights | DeepSeek-R1, Qwen3 thinking mode, gpt-oss | Thoughts usually visible in `<think>` tags or a reasoning field. |\n\nExact names evolve, so always confirm in the current docs before shipping.',
      },
      {
        heading: '4. Where the extra tokens go in the bill',
        body:
          'Suppose a fast model answers in 150 output tokens. A reasoning model may write 3,000 reasoning tokens + 150 answer tokens. At the same per-token price that is ~20x the output cost and, at ~100 tokens/s, ~30 s extra latency. That is why **routing** (send only hard requests to reasoning) and **effort tuning** matter more than which vendor you pick.',
      },
    ],
  },
  animations: [
    {
      title: 'One request through a reasoning model',
      nodes: [
        { id: 'user', label: 'User', sub: 'hard question', icon: 'user' },
        { id: 'app', label: 'Your app', sub: 'sets effort / budget', icon: 'code' },
        { id: 'model', label: 'Reasoning model', sub: 'hidden thinking', icon: 'brain' },
        { id: 'billing', label: 'Usage & billing', sub: 'tokens + latency', icon: 'chart' },
      ],
      steps: [
        { from: 'user', to: 'app', label: '"Schedule 6 meetings with these 9 constraints"', detail: 'A constraint-heavy planning problem: a fast model often violates one constraint while sounding confident.' },
        { from: 'app', to: 'model', label: 'effort = high', detail: 'The app classifies the task as hard and calls the reasoning model with a high effort / large thinking budget and a generous max output limit.' },
        { from: 'model', to: 'model', label: 'Think: plan, try, check', detail: 'The model generates thousands of reasoning tokens: lists constraints, drafts a schedule, checks each constraint, finds a clash, backtracks and repairs.' },
        { from: 'model', to: 'model', label: 'Stop thinking, write answer', detail: 'Once it is confident (or hits the budget), it writes a concise final answer. Only this part (plus an optional summary) is returned.' },
        { from: 'model', to: 'app', label: 'Answer + usage', detail: 'The response includes the visible answer and usage: e.g. 4,200 reasoning tokens + 180 output tokens, all billed as output.' },
        { from: 'app', to: 'billing', label: 'Log tokens & latency', detail: 'Record reasoning tokens, total latency and cost per request so you can see whether the extra thinking is paying for itself.' },
        { from: 'app', to: 'user', label: 'Valid schedule (after ~25 s)', detail: 'Higher quality, but noticeably slower. Stream a "thinking..." indicator so the wait feels intentional.' },
      ],
    },
    {
      title: 'Routing by difficulty',
      nodes: [
        { id: 'req', label: 'Request', icon: 'user' },
        { id: 'router', label: 'Router', sub: 'rules or small classifier', icon: 'tool' },
        { id: 'fast', label: 'Fast model', sub: 'no / minimal thinking', icon: 'llm' },
        { id: 'reason', label: 'Reasoning model', sub: 'high effort', icon: 'brain' },
      ],
      steps: [
        { from: 'req', to: 'router', label: 'Incoming task', detail: 'Every request first goes through a cheap routing decision.' },
        { from: 'router', to: 'router', label: 'Classify difficulty', detail: 'Signals: task type (extraction vs. planning), length of constraints, presence of maths/code, user tier, or a tiny classifier model.' },
        { from: 'router', to: 'fast', label: 'Easy: sentiment, extract, rewrite', detail: 'Most traffic. Sub-second, cheap, and just as accurate on these tasks.' },
        { from: 'router', to: 'reason', label: 'Hard: maths, multi-step code, planning', detail: 'A small fraction of traffic where accuracy gains justify cost and latency.' },
        { from: 'fast', to: 'router', label: 'Low confidence? escalate', detail: 'Optional cascade: if the fast answer fails validation (schema, tests, self-check), retry on the reasoning model.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Control reasoning effort with the OpenAI Responses API',
      language: 'python',
      code:
        '# uv add openai   (export OPENAI_API_KEY=...)\nimport os\nimport time\n\nfrom openai import OpenAI\n\nclient = OpenAI()\nMODEL = os.environ.get("REASONING_MODEL", "gpt-5-mini")  # any reasoning-capable model\n\nPROBLEM = (\n    "A bat and a ball cost $1.10 in total. The bat costs $1.00 more than the ball. "\n    "How much does the ball cost? Reply with just the amount."\n)\n\nfor effort in ["minimal", "low", "high"]:\n    t0 = time.perf_counter()\n    resp = client.responses.create(\n        model=MODEL,\n        input=PROBLEM,\n        reasoning={"effort": effort},\n    )\n    latency = time.perf_counter() - t0\n    u = resp.usage\n    reasoning = u.output_tokens_details.reasoning_tokens\n    print(f"{effort:>7} | {latency:5.1f}s | reasoning={reasoning:5d} | output={u.output_tokens:5d} | {resp.output_text!r}")',
      explanation:
        'The same question at three effort levels. Watch three numbers: **latency**, **reasoning tokens** (hidden, but billed) and whether the answer changes. On an easy trick question, `low` is usually already correct; `high` mostly adds cost. Supported effort values vary by model, so check the docs if one is rejected.',
      output:
        'minimal |   1.2s | reasoning=    0 | output=    9 | \'$0.05\'\n    low |   2.0s | reasoning=  192 | output=  201 | \'$0.05\'\n   high |   6.8s | reasoning= 1344 | output= 1353 | \'$0.05\'',
    },
    {
      title: 'Extended thinking with a token budget (Anthropic)',
      language: 'python',
      code:
        '# uv add anthropic   (export ANTHROPIC_API_KEY=...)\nimport anthropic\n\nclient = anthropic.Anthropic()\n\nresp = client.messages.create(\n    model="claude-sonnet-4-5",\n    max_tokens=16000,                      # must be larger than budget_tokens\n    thinking={"type": "enabled", "budget_tokens": 8000},\n    messages=[{\n        "role": "user",\n        "content": (\n            "Goal: find all integer pairs (x, y) with x^2 - y^2 = 45 and x, y > 0.\\n"\n            "Constraints: show each pair once.\\n"\n            "Good answer: a list of pairs and a one-line justification."\n        ),\n    }],\n)\n\nfor block in resp.content:\n    if block.type == "thinking":\n        print("[thinking]", block.thinking[:200], "...")\n    elif block.type == "text":\n        print("[answer]", block.text)\n\nprint("output tokens (incl. thinking):", resp.usage.output_tokens)',
      explanation:
        '`budget_tokens` is a ceiling, not a target; the model may stop earlier. Thinking blocks come back (summarised on newer Claude models) and **count as output tokens**. Note the prompt states goal, constraints and what a good answer looks like instead of saying "think step by step".',
      output:
        '[thinking] We need (x-y)(x+y) = 45. Both factors have the same parity and x+y > x-y > 0. Factor pairs of 45: (1,45), (3,15), (5,9) ...\n[answer] (23, 22), (9, 6), (7, 2): from (x-y)(x+y)=45 with factor pairs (1,45), (3,15), (5,9).\noutput tokens (incl. thinking): 1187',
    },
    {
      title: 'Thinking budget on Gemini, including turning it off',
      language: 'python',
      code:
        '# uv add google-genai   (export GEMINI_API_KEY=...)\nfrom google import genai\nfrom google.genai import types\n\nclient = genai.Client()\n\nfor budget in [0, 1024, -1]:            # 0 = off (Flash), -1 = dynamic\n    resp = client.models.generate_content(\n        model="gemini-2.5-flash",\n        contents="Classify the sentiment of: \'The delivery was late again.\' Answer one word.",\n        config=types.GenerateContentConfig(\n            thinking_config=types.ThinkingConfig(thinking_budget=budget),\n        ),\n    )\n    um = resp.usage_metadata\n    print(budget, "| thoughts:", um.thoughts_token_count, "| answer:", resp.text.strip())',
      explanation:
        'Sentiment classification is a textbook "reasoning unnecessary" task: the answer is identical with thinking off, and you save tokens and latency. `thoughts_token_count` may be `None` when no thinking happened.',
      output: '0 | thoughts: None | answer: Negative\n1024 | thoughts: 212 | answer: Negative\n-1 | thoughts: 148 | answer: Negative',
    },
    {
      title: 'A simple difficulty router',
      language: 'python',
      code:
        'from openai import OpenAI\n\nclient = OpenAI()\nHARD_HINTS = ("prove", "optimi", "schedule", "plan", "debug", "algorithm", "constraint")\n\n\ndef pick_effort(task_type: str, prompt: str) -> str:\n    if task_type in {"classify", "extract", "rewrite", "summarize"}:\n        return "minimal"\n    if any(h in prompt.lower() for h in HARD_HINTS) or len(prompt) > 4000:\n        return "high"\n    return "low"\n\n\ndef answer(task_type: str, prompt: str) -> str:\n    effort = pick_effort(task_type, prompt)\n    resp = client.responses.create(model="gpt-5-mini", input=prompt, reasoning={"effort": effort})\n    print(f"effort={effort} reasoning_tokens={resp.usage.output_tokens_details.reasoning_tokens}")\n    return resp.output_text\n\n\nprint(answer("classify", "Sentiment of \'great service!\'? One word."))\nprint(answer("plan", "Plan a 3-city trip under $900 with these constraints: ..."))',
      explanation:
        'Production systems rarely use one effort level for everything. Start with simple rules, log quality/cost per route, then replace the rules with a learned classifier if needed.',
      output: 'effort=minimal reasoning_tokens=0\nPositive\neffort=high reasoning_tokens=2816\n...',
    },
  ],
  gotchas: [
    { title: 'Reasoning tokens are invisible but billed', body: 'The visible answer may be 50 tokens while you pay for 5,000. Always log `reasoning_tokens` / thinking tokens, not just the text length.' },
    { title: 'max_tokens too small', body: 'Thinking counts against the output limit. If `max_output_tokens` / `max_tokens` is low, the model can spend it all thinking and return an **empty or truncated answer** (OpenAI reports `status: "incomplete"`). Give headroom.' },
    { title: '"Think step by step" is redundant', body: 'Reasoning models already reason. Adding CoT instructions or demanding they print their reasoning usually adds tokens without improving accuracy. State the goal, context, constraints and the shape of a good answer instead.' },
    { title: 'Overthinking easy tasks', body: 'High effort on extraction or sentiment adds latency and sometimes *worse* answers (the model second-guesses obvious labels). Match effort to difficulty.' },
    { title: 'Temperature and other params may be ignored or rejected', body: 'Many reasoning models do not support `temperature`, `top_p` or logprobs, or fix them internally. Code that sets them can error after a model swap.' },
    { title: 'Visible thoughts are not a faithful explanation', body: 'Thinking summaries are useful for debugging, but they are not guaranteed to reflect exactly how the answer was produced. Do not show raw thoughts to end users as "proof".' },
  ],
  productionReality:
    '**Typical failures:** p95 latency jumps from 2 s to 40 s after someone switches the default model to a reasoning one; a monthly bill triples because effort defaulted to `medium`/`high`; empty responses because the output limit was consumed by thinking; timeouts at a 30 s gateway limit.\n\n**How to diagnose:** log per request the model, effort/budget, reasoning tokens, output tokens, total latency and time-to-first-token. Break dashboards down by route/task type. Set client and gateway timeouts that fit reasoning workloads (or run them as background jobs), and A/B effort levels on a labelled eval set before changing defaults.',
  tradeoffs: [
    { option: 'Fast model, no thinking', pros: 'Sub-second to a few seconds, cheapest per request, predictable', cons: 'Fails more on multi-step maths, planning and hard code', useWhen: 'Classification, extraction, rewriting, simple summaries, chat UX' },
    { option: 'Reasoning model, low effort', pros: 'Noticeable accuracy gain for moderate problems at modest extra cost', cons: 'Some extra latency and hidden tokens', useWhen: 'Default for agents and coding tasks of medium difficulty' },
    { option: 'Reasoning model, high effort / big budget', pros: 'Best accuracy on hard maths, complex code, constraint satisfaction', cons: '10x+ tokens, tens of seconds latency', useWhen: 'Offline/batch jobs, rare hard queries, high-stakes answers' },
    { option: 'Parallel sampling + vote/verifier', pros: 'Works with any model, easy to parallelise', cons: 'N times the cost; needs a way to compare answers', useWhen: 'Answers are checkable (tests, numeric results)' },
  ],
  interview: [
    { level: 'basic', q: 'What is a reasoning model and how is it different from a regular chat model?', a: 'A reasoning model is trained, typically with reinforcement learning on verifiable problems, to generate a long internal chain of thought before answering. A regular chat model starts answering almost immediately. Both are next-token predictors; the difference is that the reasoning model has learned to spend many tokens planning, checking and backtracking, which improves accuracy on multi-step problems at the cost of tokens and latency.' },
    { level: 'basic', q: 'What does "test-time compute" mean?', a: 'Compute spent at inference rather than during training. You can scale it sequentially (let the model think longer) or in parallel (sample several answers and vote or use a verifier). The key finding of 2024-2025 was that for hard tasks, scaling test-time compute can buy accuracy that previously required a much bigger model.' },
    { level: 'basic', q: 'Are reasoning tokens free because I cannot see them?', a: 'No. They are billed as output tokens and they occupy the context window. The API usage object reports them separately (e.g. `output_tokens_details.reasoning_tokens` on OpenAI). The visible answer can be a small fraction of what you pay for.' },
    { level: 'intermediate', q: 'Give examples of tasks where you would and would not use a reasoning model.', a: '**Use:** competition-style maths, multi-file debugging, algorithm design, multi-step planning, constraint satisfaction (scheduling, configuration), complex agentic tool use. **Skip:** sentiment, simple extraction into a schema, rewriting/tone change, translation, straightforward summarisation, FAQ answers grounded in retrieved text. For those a fast model is as accurate, faster and cheaper.' },
    { level: 'intermediate', q: 'How do you prompt a reasoning model differently?', a: 'Drop "think step by step" and long hand-written reasoning templates. Instead give a clear **goal**, the relevant **context**, explicit **constraints**, and a description of **what a good answer looks like** (format, success criteria). Keep it direct; use delimiters for documents. Few-shot examples help less than with older models and can constrain the reasoning; try zero-shot first. Let the effort knob control depth.' },
    { level: 'intermediate', q: 'A request to a reasoning model came back with an empty answer. What happened?', a: 'Most likely the output token limit was consumed by reasoning, so the model never got to the final answer; OpenAI marks it `incomplete` with reason `max_output_tokens`. Fixes: raise the output limit, lower effort, or simplify the task. Log reasoning tokens to confirm.' },
    { level: 'intermediate', q: 'How would you decide the right reasoning effort for a feature?', a: 'Build a labelled eval set of real requests, run it at each effort level (and on a fast non-reasoning model), and plot accuracy vs. cost vs. p50/p95 latency. Choose the cheapest setting that meets the quality bar and the latency SLO. Re-run when the model version changes. Often the answer is a mix: low by default, high for a detected hard subset.' },
    { level: 'advanced', q: 'Our p95 latency went from 3 s to 35 s and cost tripled after a model upgrade. Walk me through debugging it.', a: 'First check whether the new default is a reasoning model or has a higher default effort; compare reasoning tokens per request before vs. after. Break down by route: often a few task types (e.g. long documents) explode. Then: set explicit effort per route, cap budgets, use a fast model for easy routes, raise timeouts or move hard tasks to async jobs, and stream progress. Confirm with the eval set that quality is preserved after reducing effort.' },
    { level: 'advanced', q: 'Why does letting a model think longer improve accuracy, mechanistically?', a: 'Each token gets a fixed number of layers of computation. Generating intermediate tokens gives the model more forward passes and lets it store partial results in context, which later tokens can attend to. RL training then shapes how that space is used: decomposing problems, checking results, backtracking. It is not unlimited: returns diminish, and on easy tasks overthinking can hurt.' },
    { level: 'advanced', q: 'Compare sequential thinking with parallel sampling (self-consistency / best-of-N).', a: 'Sequential thinking lets the model build on and correct its own work, which helps on deep problems, but latency grows with length. Parallel sampling generates N independent answers at once and picks via majority vote or a verifier (tests, a reward model); latency stays roughly flat but cost is N times, and it only works when answers can be compared or checked. Many systems combine both: moderate thinking plus a few samples verified by unit tests.' },
  ],
  quiz: [
    { q: 'How are reasoning tokens typically billed?', options: ['Not billed because they are hidden', 'As input tokens', 'As output tokens', 'As a flat per-request fee'], answer: 2, explain: 'Reasoning tokens are generated by the model, so they are billed as output tokens even when not shown.' },
    { q: 'Which task benefits LEAST from a reasoning model?', options: ['Scheduling with 12 hard constraints', 'Classifying review sentiment', 'Debugging a race condition across files', 'Solving an olympiad maths problem'], answer: 1, explain: 'Sentiment classification is a single-step pattern-recognition task; reasoning adds cost and latency with no gain.' },
    { q: 'With Anthropic extended thinking, what must be true about `budget_tokens`?', options: ['It must equal max_tokens', 'It must be less than max_tokens', 'It must be above 100k', 'It replaces max_tokens'], answer: 1, explain: 'Thinking is part of the output, so the budget must fit within `max_tokens`, leaving room for the answer.' },
    { q: 'Best prompting approach for a reasoning model?', options: ['Add "think step by step" and a long CoT template', 'Ask it to print every reasoning step', 'State goal, context, constraints and what a good answer looks like', 'Use many few-shot examples by default'], answer: 2, explain: 'Reasoning models reason natively; clear goals and success criteria matter more than CoT instructions.' },
    { q: 'You get an empty/incomplete answer from a reasoning model. Most likely cause?', options: ['Temperature too low', 'The output limit was used up by thinking', 'The API key expired', 'The prompt was too short'], answer: 1, explain: 'Thinking consumes the output token budget; if it runs out, the final answer may never be written.' },
    { q: 'Which is an example of PARALLEL test-time compute?', options: ['Raising reasoning effort to high', 'Sampling 8 answers and majority voting', 'Using a longer system prompt', 'Fine-tuning on more data'], answer: 1, explain: 'Self-consistency / best-of-N spends more compute by generating independent candidates in parallel.' },
  ],
  cheatsheet: [
    { k: 'Core idea', v: 'Models need tokens to think: more thinking tokens = more test-time compute' },
    { k: 'OpenAI', v: 'responses.create(..., reasoning={"effort": "minimal|low|medium|high"})' },
    { k: 'Anthropic', v: 'thinking={"type": "enabled", "budget_tokens": N} with N < max_tokens' },
    { k: 'Gemini 2.5', v: 'ThinkingConfig(thinking_budget=N); 0 = off (Flash), -1 = dynamic' },
    { k: 'Billing', v: 'reasoning tokens = output tokens; log them per request' },
    { k: 'Use reasoning for', v: 'hard maths, complex code, planning, multi-step logic, constraints' },
    { k: 'Skip reasoning for', v: 'sentiment, simple extraction, rewriting, simple summaries' },
    { k: 'Prompting', v: 'goal + context + constraints + definition of a good answer; no "think step by step"' },
    { k: 'Output limit', v: 'leave headroom or the answer gets cut off after thinking' },
    { k: 'Pattern', v: 'route by difficulty; cascade fast → reasoning on failed validation' },
  ],
  commonWrongAnswers: [
    { wrong: '"Reasoning models are a different architecture."', right: 'They are still transformers predicting the next token; the difference is post-training (RL) that teaches long, self-correcting chains of thought.' },
    { wrong: '"Always use the highest effort for best quality."', right: 'Quality saturates (and can drop) on easy tasks while cost and latency keep rising. Tune effort on an eval set.' },
    { wrong: '"Hidden thoughts do not cost anything."', right: 'They are billed as output tokens and occupy context.' },
  ],
  topicNotes: {
    'Why some models think longer':
      'A transformer does a fixed amount of computation per token, so hard problems need more tokens of working. Reasoning models are trained with reinforcement learning on checkable problems to produce long internal chains of thought (plan, attempt, verify, backtrack) before answering. That extra "thinking" is why they are slower and more accurate on multi-step tasks.',
    'Test-time compute & thinking budgets':
      '**Test-time compute** is compute spent while answering. APIs expose it as **reasoning effort** (OpenAI `minimal/low/medium/high`) or a **thinking budget** in tokens (Anthropic `budget_tokens`, Gemini `thinking_budget`). Reasoning tokens are generated internally, occupy context, and are billed as output tokens.\n\n```python\nresp = client.responses.create(model="gpt-5-mini", input=q, reasoning={"effort": "low"})\nprint(resp.usage.output_tokens_details.reasoning_tokens)\n```',
    'Where reasoning helps':
      'Reasoning pays off when the task needs several dependent steps or self-checking: difficult maths, complex coding and debugging, multi-step planning, logic puzzles and constraint-heavy problems such as scheduling or configuration. A quick test: if a careful human would need scratch paper, a reasoning model probably helps.',
    'Where reasoning is unnecessary':
      'Single-step tasks such as sentiment classification, simple extraction into a schema, rewriting/tone changes and straightforward summarisation are already solved well by fast models. Extra thinking adds latency and cost, and occasionally hurts by second-guessing obvious answers. Use minimal effort or a non-reasoning model.',
    'The quality / cost / latency trade-off':
      'More reasoning generally raises quality on hard tasks but increases cost (more output tokens) and latency (more tokens to generate, often 10-60 s). Quality gains diminish with effort, so the right setting is the cheapest one that meets your quality bar and latency SLO, measured on your own eval set. Routing hard requests separately is usually the biggest win.',
    'Prompting reasoning models':
      'Move away from "think step by step". Clearly state the **goal**, give the relevant **context**, list **constraints**, and define **what a good answer looks like** (format, checks). Keep instructions direct, try zero-shot before few-shot, and let the effort/budget knob control depth.\n\n```text\nGoal: choose the cheapest valid shipping plan.\nContext: <orders>...</orders> <rates>...</rates>\nConstraints: deliver within 3 days; max 2 carriers.\nGood answer: a table of order -> carrier and the total cost.\n```',
  },
  videos: [
    { id: '7xTGNNLPyMI', topic: 'Why some models think longer', note: 'Karpathy explains "models need tokens to think" and how RL produces thinking models like DeepSeek-R1.' },
  ],
  practice: {
    title: 'Fast vs. reasoning shoot-out',
    steps: [
      'Collect 15 problems: 5 easy (sentiment, extraction), 5 medium (word problems), 5 hard (logic puzzles, tricky code bugs) with known answers.',
      'Run each on a fast model and on a reasoning model at low and high effort.',
      'Record correctness, latency, reasoning tokens and estimated cost per call in a CSV.',
      'Plot accuracy vs. cost per difficulty bucket and decide which effort each bucket deserves.',
      'Implement a rule-based router and re-run to show the blended cost and accuracy.',
    ],
    stretch: ['Add a cascade: if the fast answer fails a validator, escalate to the reasoning model, and measure how often escalation happens.'],
  },
};
