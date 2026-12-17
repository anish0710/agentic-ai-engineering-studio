export default {
  summary:
    'How a raw neural network becomes ChatGPT: pretraining on trillions of tokens with next-token prediction (self-supervised) builds knowledge and skills, then post-training (SFT, preference optimisation such as RLHF/DPO, RL on verifiable tasks and safety tuning) turns that knowledgeable text predictor into a helpful, conversational assistant.',
  difficulty: 'intermediate',
  estMinutes: 90,
  whyInterviewersAsk: [
    '"What is the difference between a base model and an instruct model?" is asked in almost every LLM interview.',
    'Knowing what each training stage contributes tells you when to prompt, when to use RAG and when fine-tuning is actually worth it.',
    'RLHF, DPO and RL with verifiable rewards are behind reasoning models; interviewers expect a clear conceptual explanation.',
    'Understanding memorisation vs generalisation helps you reason about hallucinations, data leakage and benchmark contamination.',
  ],
  keyTerms: [
    { term: 'Pretraining', definition: 'The first, most expensive stage: train a randomly initialised model to predict the next token on trillions of tokens of web, book and code text.' },
    { term: 'Self-supervised learning', definition: 'Learning where the labels come from the data itself. For text, every next token is a free label: no human annotation needed.' },
    { term: 'Base model', definition: 'The output of pretraining. A powerful document completer that knows a lot but does not reliably follow instructions or chat.' },
    { term: 'SFT (Supervised Fine-Tuning)', definition: 'Further training on curated (prompt, ideal response) pairs so the model learns the assistant format and to follow instructions.' },
    { term: 'RLHF', definition: 'Reinforcement Learning from Human Feedback: humans rank responses, a reward model learns those preferences, and the LLM is optimised (e.g. with PPO) to score highly.' },
    { term: 'DPO', definition: 'Direct Preference Optimization: learns from (prompt, chosen, rejected) pairs directly, without training a separate reward model or running RL.' },
    { term: 'RLAIF', definition: 'RL from AI Feedback: an AI model (often guided by written principles, as in Constitutional AI) produces the preference labels instead of humans.' },
    { term: 'RLVR', definition: 'RL with verifiable rewards: reward the model when its maths answer is correct or its code passes tests. Key to modern reasoning models.' },
    { term: 'Generalisation', definition: 'Performing well on inputs never seen in training, by applying learned patterns rather than recalling stored text.' },
  ],
  concept: {
    analogy:
      'Pretraining is like a student who has **read an entire library**: they know an enormous amount, can continue any text in any style, but if you ask them a question they might reply with three more questions, because that is what they saw in exam papers. **SFT** is a short apprenticeship where a mentor shows them thousands of examples of "question → great answer". **Preference training** is the mentor saying "this answer is better than that one" until the student\'s instincts match. **Safety tuning** teaches which requests to decline. The knowledge comes from the library; the manners come from the apprenticeship.',
    plain:
      'First the model reads a gigantic amount of text and learns to predict the next token. Because the next token in real text is always known, this produces its own training signal, so no labelling is needed and it scales to trillions of tokens. Doing this well forces the model to absorb grammar, facts, concepts, code and reasoning patterns. But the result just *continues documents*. Post-training then uses much smaller, carefully curated datasets of conversations and preferences to teach it to answer helpfully, follow instructions, use a consistent tone, refuse harmful requests and, for reasoning models, to think step by step before answering.',
    precise:
      'Pretraining minimises the cross-entropy loss −Σ log P(xₜ | x₍<t₎) over a corpus of roughly 10–40T tokens, using a causal transformer, AdamW and huge GPU clusters (often with a mid-training/annealing phase on high-quality and long-context data). Post-training typically applies: (1) **SFT** on instruction/chat data formatted with a chat template, computing the loss only on assistant tokens; (2) **preference optimisation**: RLHF (reward model + PPO-style policy optimisation with a KL penalty to the SFT model), or offline methods like DPO/IPO/KTO; (3) **RL with verifiable rewards** (e.g. GRPO) on maths/code/tool-use tasks, which elicits long chain-of-thought reasoning; and (4) safety tuning via refusal data, red-team data and principle-based AI feedback.',
    internals: [
      {
        heading: '1. Why next-token prediction is self-supervised',
        body:
          'Take the sentence `The cat sat on the mat`. Without any human labels it yields training examples for free:\n\n| Input (context) | Target |\n|---|---|\n| The | cat |\n| The cat | sat |\n| The cat sat | on |\n| The cat sat on | the |\n| The cat sat on the | mat |\n\nThanks to the causal mask, all five predictions are trained in **one** forward pass. Scale that to ~15 trillion tokens of filtered web pages, books, papers and code and you get the pretraining signal. Data engineering (deduplication, quality filtering, language mix, removing toxic or personal data) is a huge part of the work.',
      },
      {
        heading: '2. What pretraining teaches',
        body:
          'To lower the loss on diverse text, the model must learn:\n\n- **Grammar and style** of many languages (to predict the next word at all)\n- **Facts and relationships** ("The capital of Japan is" → " Tokyo")\n- **Concepts and analogies** (embeddings organise meaning)\n- **Code syntax and APIs** (GitHub is in the mix)\n- **Problem-solving patterns** (worked solutions, proofs, step-by-step explanations)\n\nNone of this is programmed explicitly; it emerges because it reduces prediction error. The cost: ~10²⁴–10²⁶ FLOPs and months on thousands of GPUs for frontier models.',
      },
      {
        heading: '3. Memorisation vs generalisation',
        body:
          'Parameters are far smaller than the training data (a 70B model in BF16 is ~140 GB; its training text is tens of TB), so the model **cannot store everything verbatim**; it must compress into reusable patterns. That is why it can answer questions never seen word for word, by combining learned concepts.\n\nIt *does* memorise some things: text that appears many times (licences, famous quotes, popular code), and occasionally rare sensitive strings, a privacy risk. Concerns that follow: **benchmark contamination** (test questions leaked into training data inflate scores) and **hallucination** at the boundary where compressed knowledge is fuzzy.',
      },
      {
        heading: '4. The post-training pipeline',
        body:
          '```text\nPretraining (trillions of tokens, self-supervised)\n      ↓  base model: completes documents\nSupervised Fine-Tuning (10k–1M curated conversations)\n      ↓  instruct/SFT model: follows the chat format\nPreference / RL training (RLHF, DPO, RLAIF, RLVR)\n      ↓  aligned model: helpful, harmless, honest; reasoning models learn to think\nSafety evals + red-teaming + system prompt\n      ↓\nDeployed assistant (ChatGPT, Claude, Gemini, ...)\n```\n\nPost-training uses a tiny fraction of pretraining compute but changes behaviour dramatically. A base model asked "What is the capital of France?" may continue with "What is the capital of Germany?" (it looks like a quiz list); the assistant answers "Paris."',
      },
      {
        heading: '5. SFT, RLHF, DPO, RLAIF and RLVR at a glance',
        body:
          '| Method | Data | How it learns | Notes |\n|---|---|---|---|\n| **SFT** | (prompt, ideal answer) | Imitation: next-token loss on the answer | Teaches format, tone, instruction following |\n| **RLHF** | Human rankings of answers | Train a reward model, then optimise the LLM against it (PPO) with a KL penalty | Original InstructGPT/ChatGPT recipe; complex |\n| **DPO** | (prompt, chosen, rejected) | Directly raise P(chosen) vs P(rejected) relative to a reference model | Simpler, stable, very popular for open models |\n| **RLAIF / Constitutional AI** | AI-generated preferences guided by principles | Like RLHF with an AI labeller | Scales cheaply; used heavily by Anthropic |\n| **RLVR (e.g. GRPO)** | Problems with checkable answers | Reward = answer correct / tests pass | Drives reasoning models (o-series, DeepSeek-R1) |\n\n**Safety tuning** mixes refusal examples, red-team prompts and principle-based feedback into these stages.',
      },
      {
        heading: '6. Why chat models behave the way they do',
        body:
          '- **Follow instructions, answer conversationally**: SFT data looks like that.\n- **Use headings and bullet lists**: raters preferred well-structured answers.\n- **Hedge and add caveats**: preference data rewarded caution; over-done, it becomes "As an AI...".\n- **Refuse some requests**: safety tuning; can over-refuse benign prompts.\n- **Ask clarifying questions**: rewarded when prompts are ambiguous.\n- **Sycophancy** (agreeing with the user): an unwanted side effect, because humans tend to rate agreeable answers higher.\n- **Verbosity**: raters often prefer longer answers, so models drift long unless penalised.',
      },
    ],
  },
  animations: [
    {
      title: 'From raw text to deployed assistant',
      nodes: [
        { id: 'data', label: 'Web, books, code', sub: '~15T tokens', icon: 'db' },
        { id: 'pre', label: 'Pretraining', sub: 'next-token loss', icon: 'brain' },
        { id: 'base', label: 'Base model', sub: 'document completer', icon: 'llm' },
        { id: 'sft', label: 'SFT', sub: 'curated chats', icon: 'doc' },
        { id: 'pref', label: 'Preference / RL', sub: 'RLHF · DPO · RLVR', icon: 'chart' },
        { id: 'chat', label: 'Assistant', sub: 'deployed', icon: 'agent' },
      ],
      steps: [
        { from: 'data', to: 'data', label: 'Filter & deduplicate', detail: 'Crawled text is cleaned: remove spam, duplicates, toxic and personal data, balance languages and add lots of code and maths.' },
        { from: 'data', to: 'pre', label: 'Stream token batches', detail: 'Every position in every document is a training example: predict the next token. No human labels are required.' },
        { from: 'pre', to: 'base', label: 'Months of GPU time', detail: 'Gradient descent on cross-entropy loss over trillions of tokens. The result knows grammar, facts, code and reasoning patterns.' },
        { from: 'base', to: 'sft', label: 'Teach the format', detail: 'Fine-tune on (instruction, ideal response) conversations in a chat template. Loss is computed only on the assistant\'s tokens.' },
        { from: 'sft', to: 'pref', label: 'Learn what "better" means', detail: 'Humans or AI judges rank candidate answers; the model is optimised to prefer the better ones. Maths/code tasks use automatic correctness rewards.' },
        { from: 'pref', to: 'pref', label: 'Safety tuning & evals', detail: 'Refusal data, red-teaming and principle-based feedback shape what it declines. Extensive evals gate the release.' },
        { from: 'pref', to: 'chat', label: 'Ship', detail: 'Served behind an API with a system prompt. Its conversational manners come from post-training; its knowledge mostly from pretraining.' },
      ],
    },
    {
      title: 'One RLHF / preference step',
      nodes: [
        { id: 'prompt', label: 'Prompt', icon: 'user' },
        { id: 'policy', label: 'Policy LLM', sub: 'being trained', icon: 'llm' },
        { id: 'judge', label: 'Humans / reward model', sub: 'rank or score', icon: 'eye' },
        { id: 'update', label: 'Optimizer', sub: 'PPO / DPO / GRPO', icon: 'tool' },
      ],
      steps: [
        { from: 'prompt', to: 'policy', label: 'Sample answers', detail: 'The model generates two or more candidate answers for the same prompt.' },
        { from: 'policy', to: 'judge', label: 'Compare', detail: 'Labellers (or an AI judge with a constitution, or a unit-test runner) say which answer is better or give a score.' },
        { from: 'judge', to: 'update', label: 'Reward signal', detail: 'In RLHF a reward model trained on rankings produces scores; in DPO the chosen/rejected pair is used directly.' },
        { from: 'update', to: 'policy', label: 'Nudge the weights', detail: 'Increase the probability of preferred answers, with a KL penalty so the model does not drift too far from the SFT model (avoids reward hacking and gibberish).' },
        { from: 'policy', to: 'policy', label: 'Repeat thousands of times', detail: 'Gradually the model\'s default behaviour matches what judges prefer: helpful, structured, safe, and sometimes overly verbose or agreeable.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Self-supervision: build input → target pairs from raw text',
      language: 'python',
      code:
        '# uv add tiktoken\nimport tiktoken\n\nenc = tiktoken.get_encoding("o200k_base")\ntext = "The cat sat on the mat because it was warm."\nids = enc.encode(text)\n\ncontext_len = 6\nx = ids[:context_len]        # model input\ny = ids[1:context_len + 1]   # same sequence shifted by one = the labels\n\nfor i in range(context_len):\n    ctx = enc.decode(x[: i + 1])\n    target = enc.decode([y[i]])\n    print(f"{ctx!r:<32} -> {target!r}")',
      explanation:
        'Shifting the sequence by one position gives the labels for free; that is all "self-supervised" means here. A training batch is many such (x, y) windows; the causal mask lets the model learn every row in parallel. This is exactly what pretraining data loaders do, just at the scale of trillions of tokens.',
      output:
        "'The'                            -> ' cat'\n'The cat'                        -> ' sat'\n'The cat sat'                    -> ' on'\n'The cat sat on'                 -> ' the'\n'The cat sat on the'             -> ' mat'\n'The cat sat on the mat'         -> ' because'",
    },
    {
      title: 'Measure the pretraining loss (and perplexity) on text',
      language: 'python',
      code:
        '# uv add torch transformers\nimport math\nimport torch\nfrom transformers import AutoModelForCausalLM, AutoTokenizer\n\ntok = AutoTokenizer.from_pretrained("gpt2")\nmodel = AutoModelForCausalLM.from_pretrained("gpt2").eval()\n\ndef loss_on(text: str) -> float:\n    enc = tok(text, return_tensors="pt")\n    with torch.no_grad():\n        # passing labels = input_ids makes HF shift by one and compute next-token cross-entropy\n        out = model(**enc, labels=enc.input_ids)\n    return out.loss.item()\n\nfor t in [\n    "The capital of France is Paris.",\n    "The capital of France is Tokyo.",\n    "Paris France capital the is of.",\n]:\n    l = loss_on(t)\n    print(f"loss={l:.2f}  perplexity={math.exp(l):6.1f}  {t}")',
      explanation:
        'Lower loss means the text is more predictable to the model. The true sentence scores best, the false fact worse, and scrambled grammar worst, showing that pretraining encodes both **facts** and **grammar**. Pretraining is just gradient descent pushing this number down across the corpus.',
      output:
        'loss=3.1x  perplexity=  2x.x  The capital of France is Paris.\nloss=3.6x  perplexity=  3x.x  The capital of France is Tokyo.\nloss=6.xx  perplexity= 6xx.x  Paris France capital the is of.',
    },
    {
      title: 'Base vs instruct model on the same prompt',
      language: 'python',
      code:
        '# uv add torch transformers accelerate\nfrom transformers import pipeline\n\nprompt = "What is the capital of France?"\n\nbase = pipeline("text-generation", model="Qwen/Qwen2.5-0.5B")\nprint("BASE:\\n", base(prompt, max_new_tokens=40, do_sample=False)[0]["generated_text"])\n\nchat = pipeline("text-generation", model="Qwen/Qwen2.5-0.5B-Instruct")\nmessages = [{"role": "user", "content": prompt}]\nreply = chat(messages, max_new_tokens=40, do_sample=False)[0]["generated_text"][-1]\nprint("\\nINSTRUCT:\\n", reply["content"])',
      explanation:
        'The base model treats the prompt as the start of a document and may continue it with more quiz questions or unrelated text. The instruct model was SFT\'d and preference-tuned on chat data, so the pipeline applies its **chat template** (role markers) and it answers directly. Same architecture and nearly the same weights; very different behaviour. This is the module\'s "try it" exercise.',
      output:
        'BASE:\n What is the capital of France? What is the capital of Germany? What is the capital of Italy? ...\n\nINSTRUCT:\n The capital of France is Paris.',
    },
    {
      title: 'What SFT and preference data look like, plus a minimal TRL SFT run',
      language: 'python',
      code:
        '# SFT example (conversational format)\nsft_row = {\n    "messages": [\n        {"role": "system", "content": "You are a concise support assistant."},\n        {"role": "user", "content": "How do I reset my password?"},\n        {"role": "assistant", "content": "Go to Settings → Security → Reset password, then follow the email link."},\n    ]\n}\n\n# Preference example (used by DPO / reward models)\npref_row = {\n    "prompt": [{"role": "user", "content": "Explain recursion to a 10-year-old."}],\n    "chosen": [{"role": "assistant", "content": "Imagine two mirrors facing each other..."}],\n    "rejected": [{"role": "assistant", "content": "Recursion is when a function calls itself. Q.E.D."}],\n}\n\n# Minimal SFT with Hugging Face TRL (uv add trl datasets)\nfrom datasets import load_dataset\nfrom trl import SFTConfig, SFTTrainer\n\ndataset = load_dataset("trl-lib/Capybara", split="train[:500]")\ntrainer = SFTTrainer(\n    model="Qwen/Qwen2.5-0.5B",\n    train_dataset=dataset,\n    args=SFTConfig(output_dir="qwen-sft-demo", max_steps=50, per_device_train_batch_size=2),\n)\ntrainer.train()',
      explanation:
        'SFT rows are complete conversations; preference rows pair a better and a worse answer to the same prompt. TRL\'s `SFTTrainer` applies the chat template and trains on assistant tokens; `DPOTrainer` consumes the preference format. This tiny run is only a demo (fine-tuning in depth, including LoRA/QLoRA, comes later in the course).',
    },
  ],
  gotchas: [
    { title: 'Fine-tuning to "add knowledge"', body: 'SFT is good at teaching format, style and behaviour; it is a poor and risky way to inject new facts (it can increase hallucination). For knowledge, use RAG; for behaviour, consider fine-tuning.' },
    { title: 'Using a base model in a chat app', body: 'Base models ignore instructions and ramble. Check you are calling the `-Instruct` / `-Chat` variant and applying its chat template.' },
    { title: 'Wrong chat template', body: 'Each instruct model expects specific role markers. Hand-rolled prompts that miss them degrade quality badly; use `tokenizer.apply_chat_template` or the provider API.' },
    { title: 'Reading benchmark scores at face value', body: 'Test sets can leak into pretraining data (contamination), inflating scores. Trust your own held-out evals.' },
    { title: 'Mistaking alignment artefacts for intelligence limits', body: 'Over-refusal, hedging, sycophancy and verbosity come from post-training preferences. Clear instructions and system prompts can often adjust them.' },
  ],
  productionReality:
    '**Typical failures:** the model agrees with a wrong premise (sycophancy), refuses a legitimate request (over-refusal), answers too long, or invents facts beyond its training cutoff. After a provider updates the model, tone and format change and parsers break.\n\n**How to diagnose:** keep a regression eval set covering refusals, format and factuality; pin dated model versions; compare outputs before/after upgrades; and when facts are wrong, check whether the information could even be in pretraining data (if not, add retrieval).',
  tradeoffs: [
    { option: 'Prompting an instruct model', pros: 'Zero training cost, fast iteration', cons: 'Limited control over deep behaviour', useWhen: 'Default starting point for any task' },
    { option: 'SFT (often with LoRA)', pros: 'Locks in format, tone, domain style; smaller models can match bigger ones on narrow tasks', cons: 'Needs quality data; can forget general skills; not for adding facts', useWhen: 'Consistent output style or a narrow, high-volume task' },
    { option: 'Preference tuning (DPO)', pros: 'Shapes subtle quality judgements', cons: 'Needs paired data and careful evals', useWhen: 'After SFT, to fix specific undesirable behaviours' },
  ],
  interview: [
    { level: 'basic', q: 'What is pretraining and why is it called self-supervised?', a: 'Pretraining trains a model from scratch to predict the next token on trillions of tokens of text. It is self-supervised because the labels come from the data itself: each next token in real text is the target, so no human annotation is needed, which is what allows it to scale.' },
    { level: 'basic', q: 'What is the difference between a base model and an instruct/chat model?', a: 'A base model is the raw output of pretraining: a document completer with lots of knowledge that will often just continue your text. An instruct model has gone through post-training (SFT plus preference/RL tuning and safety tuning), so it follows instructions, answers in a conversational format, uses a chat template and refuses unsafe requests.' },
    { level: 'intermediate', q: 'Why might a pretrained model know a lot yet be a poor assistant?', a: 'Pretraining optimises for continuing internet text, not for helping a user. Asked a question, the most likely continuation could be more questions, a forum thread or an unrelated paragraph. It has no notion of turns, no preference for concise correct answers and no safety behaviour. Post-training teaches those behaviours using relatively little data, because the knowledge is already there.' },
    { level: 'intermediate', q: 'Explain RLHF in simple terms.', a: 'Generate several answers per prompt, have humans rank them, train a **reward model** to predict those rankings, then use reinforcement learning (classically PPO) to update the LLM to produce answers the reward model scores highly. A KL penalty keeps the model close to its SFT version so it does not exploit quirks of the reward model.' },
    { level: 'intermediate', q: 'How does DPO differ from RLHF?', a: 'DPO skips the separate reward model and the RL loop. It trains directly on (prompt, chosen, rejected) triples with a classification-style loss that increases the likelihood of the chosen answer relative to the rejected one, measured against a frozen reference model. It is simpler, cheaper and more stable, which is why it is common for open models, though online RL methods can still win on some tasks.' },
    { level: 'intermediate', q: 'How can an LLM answer a question it has never seen verbatim?', a: 'Its parameters are far too small to store the training data, so it learns compressed, reusable patterns: concepts, relations and procedures. A new question activates and combines those patterns, which is generalisation. It memorises only frequently repeated text. The same compression explains hallucination: when knowledge is fuzzy, it still produces a plausible combination.' },
    { level: 'advanced', q: 'What changed in training to produce reasoning models like o1/o3 or DeepSeek-R1?', a: 'Large-scale reinforcement learning with **verifiable rewards**: give the model maths, coding and logic problems where correctness can be checked automatically, let it generate long chains of thought, and reward correct final answers (DeepSeek used GRPO). The model learns to spend more tokens thinking, check its work and backtrack. This shifts capability to test-time compute, which also means higher latency and token cost per answer.' },
    { level: 'advanced', q: 'Why are chat models sycophantic and verbose, and what can you do about it as an application engineer?', a: 'Preference data from humans tends to reward agreeable, thorough-looking answers, so optimisation amplifies agreement and length. As an engineer: state in the system prompt that disagreement is welcome and brevity is required, give output length limits and formats, ask for evidence or citations, use structured outputs, and measure these behaviours in evals. Providers also counter it with targeted training.' },
    { level: 'advanced', q: 'A stakeholder wants to fine-tune a model on the company wiki so it "knows" internal facts. What do you recommend?', a: 'RAG first. Fine-tuning is unreliable for injecting facts: the model may still hallucinate, cannot cite sources, and must be retrained whenever the wiki changes. RAG keeps knowledge fresh, attributable and permission-aware. Fine-tuning becomes worthwhile for consistent style/format, domain jargon, or distilling a large model\'s behaviour into a cheaper one, often combined with RAG.' },
    { level: 'advanced', q: 'What is benchmark contamination and why does it matter?', a: 'When benchmark test questions (or close paraphrases) appear in the pretraining data, the model can recall rather than solve them, inflating scores. It matters because model selection based on public leaderboards may not transfer to your task. Mitigations: held-out private evals, freshly written test items, and decontamination checks such as n-gram overlap.' },
  ],
  quiz: [
    { q: 'Where do the labels in LLM pretraining come from?', options: ['Human annotators', 'The next token in the text itself', 'A reward model', 'Search engine click logs'], answer: 1, explain: 'Next-token prediction creates its own training signal: self-supervision.' },
    { q: 'Which stage mainly teaches the chat format and instruction following?', options: ['Tokenizer training', 'Pretraining', 'Supervised fine-tuning', 'Quantisation'], answer: 2, explain: 'SFT on curated conversations teaches the assistant format.' },
    { q: 'DPO trains on which kind of data?', options: ['(prompt, chosen, rejected) triples', 'Raw web text', 'Image-caption pairs', 'Unit tests only'], answer: 0, explain: 'DPO uses preference pairs directly, without a separate reward model.' },
    { q: 'A base model answers "What is the capital of France?" with "What is the capital of Spain?". Why?', options: ['It does not know the answer', 'It is continuing a quiz-like document', 'Temperature is 0', 'The tokenizer is broken'], answer: 1, explain: 'Base models complete documents; lists of questions are a likely continuation.' },
    { q: 'Which technique is most associated with modern reasoning models?', options: ['Larger vocabularies', 'RL with verifiable rewards on maths/code', 'Removing attention', 'Training only on dialogue'], answer: 1, explain: 'Rewarding checkably correct answers teaches long chains of thought.' },
    { q: 'Best way to make a model answer from frequently changing internal documents?', options: ['Pretrain a new model', 'SFT on the documents', 'Retrieval-augmented generation', 'Raise the temperature'], answer: 2, explain: 'RAG keeps knowledge current and citable; fine-tuning is poor for injecting facts.' },
  ],
  cheatsheet: [
    { k: 'Pipeline', v: 'Pretraining → SFT → Preference/RL → Safety → Deployed assistant' },
    { k: 'Pretraining', v: 'next-token loss on ~10–40T tokens; self-supervised' },
    { k: 'Base model', v: 'knows a lot, completes documents, ignores instructions' },
    { k: 'SFT', v: 'imitate ideal (prompt → answer) chats; loss on assistant tokens' },
    { k: 'RLHF', v: 'human rankings → reward model → PPO with KL penalty' },
    { k: 'DPO', v: '(prompt, chosen, rejected), no reward model or RL loop' },
    { k: 'RLAIF', v: 'AI judge + written principles (Constitutional AI)' },
    { k: 'RLVR', v: 'reward = verifiably correct answer → reasoning models' },
    { k: 'Generalisation', v: 'weights ≪ data, so the model compresses into patterns' },
    { k: 'Side effects', v: 'verbosity, hedging, sycophancy, over-refusal' },
    { k: 'Knowledge vs behaviour', v: 'facts → RAG; style/format → fine-tune' },
  ],
  commonWrongAnswers: [
    { wrong: '"RLHF is where the model learns its knowledge."', right: 'Knowledge comes overwhelmingly from pretraining; RLHF shapes behaviour and preferences.' },
    { wrong: '"Fine-tuning on our documents is the best way to add knowledge."', right: 'Use RAG for facts; fine-tuning is for behaviour, format and style.' },
    { wrong: '"Self-supervised means unsupervised, so there are no labels."', right: 'There are labels (the next tokens); they are just derived automatically from the data.' },
  ],
  topicNotes: {
    'Pretraining & self-supervision':
      'Pretraining trains a fresh transformer to predict the next token over trillions of tokens of filtered web, book and code text. The data supplies its own labels: shift the text by one token and every position becomes an (input, target) example, so it is **self-supervised** and needs no annotation.\n\n```python\nx, y = ids[:-1], ids[1:]   # inputs and next-token targets\n```',
    'What pretraining teaches':
      'Minimising next-token error across diverse text forces the model to learn grammar, facts, concepts and relationships, coding syntax and common problem-solving patterns. None of it is programmed directly; it emerges because it makes prediction better. This is why a base model already "knows" so much.',
    'Memorization vs generalization':
      'The model is much smaller than its training data, so it must compress text into reusable patterns, which lets it answer questions it has never seen verbatim. It still memorises frequently repeated text, which raises privacy and benchmark-contamination concerns. Fuzzy compressed knowledge is also where hallucinations appear.',
    'The post-training pipeline':
      '**Pretraining → Supervised Fine-Tuning → Preference / Reinforcement Training → Deployed Assistant.** Pretraining builds knowledge; SFT teaches the chat format; preference and RL stages teach what "good" answers look like (and, for reasoning models, how to think longer); safety evaluation gates deployment.',
    'SFT, RLHF & preference optimization':
      '**SFT** imitates curated ideal answers. **RLHF** trains a reward model from human rankings and optimises the LLM against it with a KL penalty. **RLAIF** replaces human labels with AI judges guided by principles. **DPO** and similar methods learn from chosen/rejected pairs directly. **Safety tuning** adds refusal and red-team data so harmful requests are declined.',
    'Why chat models behave as they do':
      'Instruction following, conversational answers, structured markdown, hedging, refusals and clarifying questions all come from post-training data and rater preferences. Side effects such as verbosity, sycophancy and over-refusal come from the same source. System prompts and explicit instructions can steer many of these behaviours.',
  },
  videos: [
    { id: '7xTGNNLPyMI', topic: 'The post-training pipeline', note: 'Karpathy: pretraining data, base models, SFT, RLHF and reasoning RL, end to end.' },
    { id: '-bsa3fCNGg4', topic: 'Pretraining & self-supervision', note: 'Vizuara: pretraining vs fine-tuning.' },
    { id: 'iQZFH8dr2yI', topic: 'Pretraining & self-supervision', note: 'Vizuara: creating input-target pairs for next-token training.' },
    { id: 'Zxf-34voZss', topic: 'Pretraining & self-supervision', note: 'Vizuara: coding the full LLM pretraining loop.' },
    { id: '9-Jl0dxWQs8', topic: 'What pretraining teaches', note: '3Blue1Brown: how LLMs might store facts in their weights.' },
    { id: '1bLhvqZzdaQ', topic: 'SFT, RLHF & preference optimization', note: 'Vizuara: introduction to instruction fine-tuning with the Alpaca format.' },
    { id: 'z9fgKz1Drlc', topic: 'The post-training pipeline', note: 'Vizuara: the stages of building an LLM.' },
  ],
  practice: {
    title: 'Base vs instruct experiment',
    steps: [
      'Run the base vs instruct script with 5 prompts: a question, an instruction ("Write a haiku about rain"), a harmful request, an ambiguous request and a maths word problem.',
      'Record how each model responds and label which post-training behaviour explains each difference.',
      'Run the loss/perplexity script on 3 true facts, 3 false facts and 3 scrambled sentences; plot or tabulate the losses.',
      'Write 5 SFT rows and 3 preference rows (chosen/rejected) for a customer-support bot in the formats shown above.',
      'Explain in 5 sentences when you would use RAG vs SFT vs DPO for that bot.',
    ],
    stretch: ['Run the TRL SFT demo for 50 steps on a small model and compare its outputs before and after.'],
  },
};
