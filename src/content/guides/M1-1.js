export default {
  summary:
    'An LLM is a giant next-token predictor: given the tokens so far, it outputs a probability for every possible next token, picks one, appends it and repeats. Everything else (chat, code, summaries) is built on that one loop.',
  difficulty: 'beginner',
  estMinutes: 50,
  whyInterviewersAsk: [
    '"Explain an LLM to a non-technical stakeholder" is one of the most common AI engineering openers, and a vague answer is an instant red flag.',
    'Knowing that output is *sampled* from probabilities explains hallucinations, non-determinism and why evals are needed.',
    'Candidates who think an LLM "looks things up" design broken systems (no RAG, no grounding, no validation).',
    'Understanding where capability comes from (data, compute, scale, post-training) helps you pick models and predict their limits.',
  ],
  keyTerms: [
    { term: 'Large Language Model (LLM)', definition: 'A neural network (almost always a transformer) with billions of parameters, trained to predict the next token of text.' },
    { term: 'Token', definition: 'A chunk of text the model reads and writes: a word, part of a word, a space plus a word, a digit or a symbol. Roughly 3–4 English characters on average.' },
    { term: 'Context', definition: 'All the tokens the model can see right now: system prompt, conversation, documents and what it has generated so far.' },
    { term: 'Probability distribution', definition: 'A score between 0 and 1 for every token in the vocabulary, summing to 1, that says how likely each one is to come next.' },
    { term: 'Autoregressive generation', definition: 'Producing output one token at a time, where each new token is fed back in as input for the next prediction.' },
    { term: 'Parameters (weights)', definition: 'The billions of numbers learned during training. They encode patterns, not a lookup table of documents.' },
    { term: 'Hallucination', definition: 'Fluent, confident output that is false or unsupported, a natural side effect of generating plausible text rather than retrieving facts.' },
    { term: 'Scaling laws', definition: 'Empirical finding that loss falls predictably as you increase model size, data and compute together.' },
  ],
  concept: {
    analogy:
      'Think of the **autocomplete on your phone keyboard**, but one that has read a large fraction of the public internet, books and code. Your phone suggests the next word from a few recent ones; an LLM considers *thousands* of previous tokens and has learned deep patterns about grammar, facts, reasoning steps and code. Now imagine tapping the suggestion over and over: a whole essay appears. That is all generation is.',
    plain:
      'An LLM never "decides on an answer" and then writes it out. At every step it asks one question: **"given everything so far, what token probably comes next?"** It produces a probability for each possible token, one is chosen (sometimes the top one, sometimes a random pick weighted by probability), it is appended to the text, and the loop runs again until a stop token or a length limit. Because the same loop can continue *any* text, the same model can translate, summarise, write code or answer questions: you just set up the text so that the desired output is the natural continuation.',
    precise:
      'Formally, a causal language model learns a function that maps a token sequence x₁…xₜ to a distribution P(xₜ₊₁ | x₁…xₜ) over a fixed vocabulary (typically 32k–260k tokens). It is trained by minimising **cross-entropy loss** on the true next token across trillions of tokens. Generation is **autoregressive**: sample xₜ₊₁ from the distribution (via greedy, temperature, top-p, etc.), append it, and repeat. The probability of a full sequence is the product of these per-token conditionals.',
    internals: [
      {
        heading: '1. The generation loop: predict → choose → append → repeat',
        body:
          'Prompt: `The capital of France is`\n\n| Step | Context ends with | Top predictions | Chosen |\n|---|---|---|---|\n| 1 | `...France is` | ` Paris` 0.91, ` a` 0.03, ` the` 0.02 | ` Paris` |\n| 2 | `...is Paris` | `.` 0.62, `,` 0.21, ` and` 0.05 | `.` |\n| 3 | `...Paris.` | `<end>` 0.40, ` It` 0.30 ... | `<end>` |\n\nEach row is one full forward pass through the network. A 500-token answer means 500 passes, which is why output length dominates latency.',
      },
      {
        heading: '2. Why it looks like understanding',
        body:
          'To predict the next token *well* across the whole internet, the model has to internalise a lot: grammar, which facts co-occur, how arguments are structured, how Python indentation works, how a proof proceeds. None of that was programmed in; it emerged because it lowers prediction error. That is why a "mere" next-token predictor can solve problems: solving them is the best way to predict what comes next in a worked solution.',
      },
      {
        heading: '3. What an LLM is not',
        body:
          '| It is not | Why that matters |\n|---|---|\n| A **database** | No rows to query; facts are smeared across weights and can be wrong or blended. |\n| A **search engine** | It does not browse at inference time (unless you give it a tool). Knowledge stops at the training cutoff. |\n| A **deterministic program** | The same prompt can give different outputs because tokens are sampled. |\n| A **store of answers** | It generates a new answer each time; it does not retrieve a saved one. |\n\nThis is the root of hallucination: the model produces *plausible* continuations, and plausible is not the same as true. Engineering fixes are grounding (RAG), tools, structured output validation and evals.',
      },
      {
        heading: '4. Where capability comes from',
        body:
          '- **More and better data**: trillions of tokens, heavily filtered and deduplicated, with more code, maths and synthetic reasoning data in recent models.\n- **More compute**: training FLOPs grow by orders of magnitude between generations.\n- **Larger models**: more parameters give more capacity to store patterns (Chinchilla showed size and data must grow *together*).\n- **Better training**: architecture tweaks, Mixture-of-Experts, and above all **post-training** (instruction tuning, RLHF, reinforcement learning on verifiable tasks) which turns a raw predictor into a helpful assistant and, for reasoning models, teaches it to "think" for longer before answering.',
      },
    ],
  },
  animations: [
    {
      title: 'The next-token generation loop',
      nodes: [
        { id: 'user', label: 'Prompt', sub: '"The capital of France is"', icon: 'user' },
        { id: 'tok', label: 'Tokenizer', sub: 'text → token ids', icon: 'code' },
        { id: 'llm', label: 'Transformer', sub: 'one forward pass', icon: 'llm' },
        { id: 'probs', label: 'Probabilities', sub: 'over ~100k tokens', icon: 'chart' },
        { id: 'out', label: 'Output text', sub: 'grows by 1 token', icon: 'doc' },
      ],
      steps: [
        { from: 'user', to: 'tok', label: 'Split into tokens', detail: 'The prompt becomes a list of integers such as [791, 6864, 315, 9822, 374]. The model never sees raw characters.' },
        { from: 'tok', to: 'llm', label: 'Feed the whole context', detail: 'All tokens so far go into the network together. It builds a representation of what the text means.' },
        { from: 'llm', to: 'probs', label: 'Score every possible next token', detail: 'The last position outputs a probability for each vocabulary entry: " Paris" 0.91, " a" 0.03, ...' },
        { from: 'probs', to: 'probs', label: 'Choose one token', detail: 'A decoding rule picks a token: greedy takes the top one; sampling with temperature picks proportionally. This is where randomness enters.' },
        { from: 'probs', to: 'out', label: 'Append " Paris"', detail: 'The chosen token is added to the output and streamed to the user.' },
        { from: 'out', to: 'llm', label: 'Repeat with the longer context', detail: 'The new token becomes input for the next step. The loop continues until an end-of-sequence token, a stop sequence or max_tokens.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'A toy next-token predictor in pure Python',
      language: 'python',
      code:
        'import random\nfrom collections import Counter, defaultdict\n\ncorpus = (\n    "the cat sat on the mat . the dog sat on the rug . "\n    "the cat ate the fish . the dog ate the bone ."\n).split()\n\n# "Training": count which word follows which (a bigram model)\nnext_counts = defaultdict(Counter)\nfor prev, nxt in zip(corpus, corpus[1:]):\n    next_counts[prev][nxt] += 1\n\ndef next_token_probs(prev: str) -> dict[str, float]:\n    counts = next_counts[prev]\n    total = sum(counts.values())\n    return {tok: c / total for tok, c in counts.most_common()}\n\nprint("P(next | \'the\') =", next_token_probs("the"))\n\ndef generate(start: str, n: int = 8, seed: int | None = None) -> str:\n    rng = random.Random(seed)\n    out = [start]\n    for _ in range(n):\n        probs = next_token_probs(out[-1])          # predict\n        if not probs:\n            break\n        tok = rng.choices(list(probs), weights=list(probs.values()))[0]  # choose\n        out.append(tok)                             # append, then repeat\n    return " ".join(out)\n\nfor s in range(3):\n    print(generate("the", seed=s))',
      explanation:
        'A real LLM replaces the word-count table with a transformer that looks at the *entire* context, and words with tokens, but the loop is identical: **predict → choose → append → repeat**. Different seeds give different outputs from the same "model", exactly like an LLM at temperature > 0. (The probability line is exact; the three sampled lines shown are illustrative and depend on the seed.)',
      output:
        "P(next | 'the') = {'cat': 0.25, 'dog': 0.25, 'mat': 0.125, 'rug': 0.125, 'fish': 0.125, 'bone': 0.125}\nthe dog ate the cat sat on the rug\nthe cat sat on the mat . the dog\nthe bone . the cat ate the fish .",
    },
    {
      title: 'See real next-token probabilities from GPT-2',
      language: 'python',
      code:
        '# uv add torch transformers\nimport torch\nfrom transformers import AutoModelForCausalLM, AutoTokenizer\n\ntok = AutoTokenizer.from_pretrained("gpt2")\nmodel = AutoModelForCausalLM.from_pretrained("gpt2")\nmodel.eval()\n\nprompt = "The capital of France is"\ninputs = tok(prompt, return_tensors="pt")\n\nwith torch.no_grad():\n    logits = model(**inputs).logits          # shape: [1, seq_len, vocab_size]\n\nprobs = torch.softmax(logits[0, -1], dim=-1)  # distribution for the NEXT token\ntop = torch.topk(probs, k=5)\nfor p, idx in zip(top.values, top.indices):\n    print(f"{tok.decode(idx)!r:>12}  {p.item():.3f}")\n\n# Greedy generation = always take the top token\nout = model.generate(**inputs, max_new_tokens=8, do_sample=False,\n                     pad_token_id=tok.eos_token_id)\nprint(tok.decode(out[0]))',
      explanation:
        '`logits[0, -1]` is the model\'s raw score for every one of GPT-2\'s 50,257 tokens at the last position; `softmax` turns them into probabilities. Notice GPT-2 (a small 2019 base model) is not very confident, and greedy output can be dull or repetitive. Modern models are far larger and post-trained, but expose the same mechanics. (Exact probabilities shown are approximate and vary slightly by library version.)',
      output:
        "    ' the'  0.085\n      ' a'  0.050\n  ' Paris'  0.034\n    ' now'  0.020\n    ' not'  0.018\nThe capital of France is the capital of the French Republic",
    },
    {
      title: 'Same prompt, different answers (OpenAI API)',
      language: 'python',
      code:
        '# uv add openai   and   export OPENAI_API_KEY=...\nfrom openai import OpenAI\n\nclient = OpenAI()\nprompt = "Give me a one-line name idea for a coffee shop run by robots."\n\nfor temperature in (0.0, 1.0):\n    print(f"--- temperature={temperature}")\n    for _ in range(3):\n        resp = client.chat.completions.create(\n            model="gpt-4.1-mini",\n            messages=[{"role": "user", "content": prompt}],\n            temperature=temperature,\n            max_tokens=20,\n        )\n        print(resp.choices[0].message.content.strip())',
      explanation:
        'At temperature 0 the outputs are *mostly* identical (not guaranteed, because of batching and floating-point effects on the server). At 1.0 you see real variety. This is the "try it" exercise for this module: the model is not looking up a stored answer, it is sampling a new continuation each time.',
      output:
        '--- temperature=0.0\nBrew-Bots Café\nBrew-Bots Café\nBrew-Bots Café\n--- temperature=1.0\nCircuit Roast\nThe Automatic Bean\nByte & Brew',
    },
  ],
  gotchas: [
    { title: '"The model knows" vs "the model predicts"', body: 'An LLM has no notion of truth, only of likelihood. A confident tone tells you nothing about correctness. Ground answers in retrieved sources or verify with tools when correctness matters.' },
    { title: 'Temperature 0 is not fully deterministic', body: 'Hosted APIs batch requests together and use non-associative floating-point arithmetic on GPUs, so even greedy decoding can occasionally differ. Never build logic that assumes byte-identical outputs; use structured outputs and validation.' },
    { title: 'Knowledge cutoff', body: 'Weights are frozen at training time. Ask about last week\'s news and the model will either refuse or confidently invent. Fresh or private data must be put into the context (RAG, tools).' },
    { title: 'The model does not remember you', body: 'Each API call is stateless. "Memory" in chat apps is the application re-sending previous messages (or summaries) in the context.' },
    { title: 'Bigger is not a fix for everything', body: 'Scale improves average capability but does not eliminate hallucination, bias or prompt injection. Those need system design, not just a bigger model.' },
  ],
  productionReality:
    '**Typical failures:** confident wrong facts (hallucination), answers that change between runs and break brittle parsers, outdated knowledge, and the model "agreeing" with false premises in the prompt.\n\n**How to diagnose:** log the full prompt and output for every call, run the same input several times to measure variance, compare against a small labelled eval set, and check whether the needed fact was ever in the context. If it was not, the fix is retrieval or tools, not prompt wording.',
  tradeoffs: [
    { option: 'Use the LLM\'s built-in knowledge', pros: 'Zero setup, fast, good for general knowledge and language tasks', cons: 'Cutoff date, hallucinations, no citations', useWhen: 'Drafting, rewriting, general reasoning, coding help' },
    { option: 'Ground with retrieval (RAG)', pros: 'Fresh/private data, citations, fewer hallucinations', cons: 'Needs an indexing pipeline and retrieval quality work', useWhen: 'Answers must reflect specific documents or recent data' },
    { option: 'Give the LLM tools', pros: 'Exact computation, live data, real actions', cons: 'More latency, security surface, orchestration complexity', useWhen: 'Maths, databases, APIs, anything that must be exact' },
  ],
  interview: [
    { level: 'basic', q: 'Explain what an LLM does in one or two sentences.', a: 'An LLM takes a sequence of tokens and outputs a probability distribution over what the next token should be. Generation is that prediction run in a loop: predict, choose a token, append it, and repeat until a stop condition.' },
    { level: 'basic', q: 'Why does the same prompt give different answers?', a: 'Because the next token is usually **sampled** from the probability distribution rather than always taking the top choice. With temperature above zero, lower-probability tokens sometimes win, and one different early token changes everything after it. Even at temperature 0, server-side batching and floating-point non-determinism can cause small differences.' },
    { level: 'basic', q: 'Is an LLM a database of facts?', a: 'No. There are no stored rows or documents to look up. Training compresses statistical patterns into billions of weights, so facts are reconstructed rather than retrieved, which is why they can be blended, outdated or invented. If you need reliable facts you put them in the context via retrieval or tools.' },
    { level: 'intermediate', q: 'If it only predicts the next token, how can it write working code or solve a maths problem?', a: 'Predicting the next token of real code or worked solutions *well* forces the model to learn the underlying structure: syntax, APIs, logical steps. Those internal representations are what generalise. Post-training on instructions and on verifiable tasks (unit tests, maths answers) strengthens this further. "Next-token prediction" describes the interface and the training objective, not the limit of what is learned internally.' },
    { level: 'intermediate', q: 'Why can one model translate, summarise, classify and code?', a: 'All of those tasks can be expressed as "continue this text". A translation prompt makes the translation the most probable continuation; a classification prompt makes the label the most probable continuation. The model learned all these patterns during pretraining on diverse data, and instruction tuning taught it to follow task descriptions directly, so you switch tasks by changing the prompt, not the model.' },
    { level: 'intermediate', q: 'What is a hallucination, and why does it happen mechanically?', a: 'It is fluent output that is false or unsupported. Mechanically, the model always produces *some* high-probability continuation; there is no built-in "I do not know" unless training taught it. When the right fact is missing or weakly represented, a plausible-sounding token sequence still wins. Mitigations: ground with retrieved sources, ask for citations, constrain output, allow abstention, and evaluate.' },
    { level: 'intermediate', q: 'Where does an LLM\'s capability come from?', a: 'Four levers: **data** (quantity, quality, diversity, code and maths), **compute** (training FLOPs), **model size** (parameters, which must scale with data per Chinchilla), and **training method** (architecture improvements, MoE, and post-training such as SFT, RLHF and RL on verifiable rewards). Recently, test-time compute (reasoning models that generate long hidden chains of thought) has become a fifth lever.' },
    { level: 'advanced', q: 'A product manager wants the chatbot to "always give the same answer". What do you tell them?', a: 'Set temperature to 0 (or the lowest the API allows), fix the prompt and model version (pin a dated snapshot), and use a seed if the provider supports it. But explain that hosted LLMs do not guarantee bit-identical output, and model updates change behaviour. For things that truly must be identical (policy text, prices), do not generate them: retrieve or template them, and use the LLM only for the parts where variation is acceptable. Add regression evals so drift is detected.' },
    { level: 'advanced', q: 'Why does generating 1,000 tokens take so much longer than reading a 1,000-token prompt?', a: 'The prompt is processed in parallel in one forward pass (prefill). Output tokens must be generated sequentially, one forward pass per token, because each depends on the previous one. So output length scales latency almost linearly, while input mostly affects time to first token. This is why you cap `max_tokens` and ask for concise formats.' },
  ],
  quiz: [
    { q: 'What does an LLM output at each step of generation?', options: ['A probability distribution over the next token', 'A complete answer', 'A database query', 'A list of search results'], answer: 0, explain: 'The model scores every vocabulary token; one is chosen and appended.' },
    { q: 'Which statement about LLMs is TRUE?', options: ['They search the internet for each answer by default', 'They store answers and return the best match', 'They generate text by repeatedly predicting the next token', 'They are deterministic programs'], answer: 2, explain: 'Without tools, an LLM only predicts continuations from its weights and context.' },
    { q: 'Why can the same model do translation and classification?', options: ['It has a separate module per task', 'Both can be framed as continuing text', 'It switches weights for each task', 'Classification is done by a hidden rule engine'], answer: 1, explain: 'Any text task can be phrased so that the desired output is the natural continuation.' },
    { q: 'A model confidently cites a paper that does not exist. This is best described as:', options: ['A tokenizer bug', 'A hallucination', 'A rate limit', 'Overfitting to the prompt'], answer: 1, explain: 'Plausible but unsupported output is a hallucination; grounding and verification reduce it.' },
    { q: 'Which lever did the Chinchilla scaling work emphasise?', options: ['Only adding parameters', 'Only adding data', 'Scaling parameters and training tokens together', 'Using larger vocabularies'], answer: 2, explain: 'Compute-optimal training grows data roughly in proportion to model size.' },
    { q: 'You ask about an event from last month and get a wrong answer. The most likely cause is:', options: ['Temperature too low', 'Too many output tokens', 'The tokenizer', 'Training data cutoff'], answer: 3, explain: 'The weights were frozen before the event. Supply fresh information in the context.' },
  ],
  cheatsheet: [
    { k: 'Core idea', v: 'LLM = P(next token | all previous tokens)' },
    { k: 'Generation loop', v: 'predict → choose → append → repeat until stop' },
    { k: 'Randomness', v: 'comes from sampling the next token, not from the weights' },
    { k: 'Not a', v: 'database, search engine, deterministic program, answer store' },
    { k: 'Many tasks', v: 'every task is framed as "continue this text"' },
    { k: 'Hallucination', v: 'plausible ≠ true; fix with grounding, tools, validation' },
    { k: 'Capability levers', v: 'data · compute · model size · training/post-training' },
    { k: 'Stateless', v: 'chat memory = the app resending previous messages' },
    { k: 'Latency', v: 'one forward pass per output token, so output length dominates' },
    { k: 'Cutoff', v: 'fresh/private knowledge must come through the context' },
  ],
  commonWrongAnswers: [
    { wrong: '"The model searches its training data for the answer."', right: 'Training data is not stored; the model regenerates text from learned patterns in its weights.' },
    { wrong: '"Temperature 0 guarantees identical outputs."', right: 'It makes outputs mostly stable, but hosted inference can still vary slightly; design for variance.' },
    { wrong: '"It is just autocomplete, so it cannot reason."', right: 'The objective is next-token prediction, but learning it at scale produces internal representations that support multi-step reasoning, imperfectly.' },
  ],
  topicNotes: {
    'Next-token prediction':
      'An LLM maps the tokens seen so far to a probability for every possible next token. Generation repeats **predict → choose → append → repeat** until an end token, a stop sequence or a length limit. Each output token costs one forward pass, so long answers are slow and expensive.',
    'What an LLM is not':
      'It is not a **database** (no rows to query), not a **search engine** (no browsing unless you give it a tool), not a **deterministic program** (outputs are sampled), and not a **repository of stored answers** (each reply is newly generated). These facts explain hallucinations, knowledge cutoffs and run-to-run variation.',
    'Why one model does many tasks':
      'Writing, summarisation, translation, coding, QA and classification can all be phrased as "continue this text". Pretraining on diverse data taught the model all these patterns, and instruction tuning taught it to follow a task description. You change the task by changing the prompt:\n\n```text\nTranslate to French: "Good morning" ->\nSentiment (positive/negative): "I loved it" ->\n```',
    'Where capability comes from':
      'Capability grows with **better data** (cleaner, more diverse, more code/maths), **more compute**, **larger models** scaled together with data (Chinchilla), and **better training** (architecture, MoE, post-training, RL on verifiable tasks). Recent "reasoning" models add test-time compute: spending more tokens thinking before answering.',
  },
  videos: [
    { id: 'LPZh9BOjkQs', topic: 'Next-token prediction', note: '3Blue1Brown: a short, visual explanation of what an LLM does.' },
    { id: '7xTGNNLPyMI', topic: 'Where capability comes from', note: 'Karpathy: the full pipeline from internet data to ChatGPT, including hallucinations and what models know.' },
    { id: '3dWzNZXA8DY', topic: 'Why one model does many tasks', note: 'Vizuara: LLM basics and why general-purpose models replaced task-specific NLP.' },
    { id: '8fX3rOjTloc', topic: 'Where capability comes from', note: 'CampusX: the history from LSTMs to ChatGPT and what changed at each step.' },
  ],
  practice: {
    title: 'Play the next-token game',
    steps: [
      'Write 5 short sentence starters ("The capital of Japan is", "def add(a, b):\\n    return"). Predict the next token yourself.',
      'Run the GPT-2 script above on each and compare your guess to the top-5 probabilities.',
      'Send one creative prompt to a hosted model 5 times at temperature 0 and 5 times at 1.0. Record how many distinct answers you get.',
      'Ask the model about a very recent event and about a made-up paper title. Note how it responds.',
      'Write a 3-sentence explanation of an LLM for a non-technical friend using the autocomplete analogy.',
    ],
    stretch: ['Extend the bigram toy to a trigram (two previous words) and compare output quality.'],
  },
};
