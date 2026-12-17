export default {
  summary:
    'LLMs do not read characters or words; they read tokens, integer ids for sub-word chunks produced by a tokenizer such as BPE. Token counts decide what you pay, how much fits in the context window, how long generation takes, and why models stumble on spelling, counting and arithmetic.',
  difficulty: 'beginner',
  estMinutes: 55,
  whyInterviewersAsk: [
    'Every cost estimate, context-window budget and latency number in an LLM system is expressed in tokens.',
    'Multilingual products (Hindi, Hinglish, Tamil, Arabic) can cost several times more per word than English, and interviewers check whether you know why.',
    '"Why can\'t the model count the r\'s in strawberry?" is a classic question that tests whether you understand tokens.',
    'Chunking for RAG, truncation, and max_tokens all require token-accurate counting rather than character or word counts.',
  ],
  keyTerms: [
    { term: 'Token', definition: 'The unit an LLM reads and writes: a word, sub-word, space+word, punctuation, digit group or raw byte sequence.' },
    { term: 'Token id', definition: 'The integer index of a token in the vocabulary, e.g. " hello" → 24912. The model only ever sees these integers.' },
    { term: 'Vocabulary', definition: 'The fixed list of all tokens a tokenizer knows. Modern ones have ~100k–260k entries (GPT-4o\'s o200k_base has ~200k).' },
    { term: 'Tokenizer', definition: 'The deterministic algorithm that converts text ↔ token ids. It is trained separately from, and before, the model.' },
    { term: 'BPE (Byte-Pair Encoding)', definition: 'Start from bytes/characters and repeatedly merge the most frequent adjacent pair into a new token until the vocabulary is full.' },
    { term: 'Byte-level fallback', definition: 'Any text, including emojis and rare scripts, can always be encoded because unknown pieces fall back to raw UTF-8 bytes. No "unknown token".' },
    { term: 'Context window', definition: 'The maximum number of tokens (input + output) a model can handle in one request, e.g. 128k, 200k or 1M.' },
    { term: 'Fertility', definition: 'Average tokens per word for a language. English ≈ 1.3; many Indic languages are 2–5× higher depending on the tokenizer.' },
  ],
  concept: {
    analogy:
      'Think of **LEGO bricks**. A tokenizer has a fixed box of brick shapes. Common words like " the" or " because" are single big bricks. A rare word like "pneumonoultramicroscopic" must be built from several smaller bricks. A language the box was not designed for (because it was rare in the training data) gets built from many tiny bricks, so the same sentence needs far more pieces, and you pay per piece.',
    plain:
      'Before a model sees your text, a tokenizer chops it into pieces from its vocabulary and replaces each piece with a number. Frequent chunks of English become single tokens; rare words, numbers, code symbols and less-represented scripts split into many tokens. Since APIs bill per token, limit context by tokens and generate one token at a time, **token count, not word count, is the real size of your text**.',
    precise:
      'Modern LLMs use sub-word tokenizers, mostly **byte-level BPE** (OpenAI `tiktoken` encodings `cl100k_base`, `o200k_base`; Llama 3) or **SentencePiece** BPE/Unigram (Gemma, Mistral, older Llama). The tokenizer applies a pre-tokenisation regex (splitting on spaces, digits, punctuation), then applies learned merge rules to map each chunk to vocabulary ids. Different model families use different vocabularies, so the same string yields different ids and counts across providers, and token ids are not portable between models.',
    internals: [
      {
        heading: '1. Characters vs words vs tokens',
        body:
          '| Text | Characters | Words | Tokens (o200k_base, approx.) |\n|---|---|---|---|\n| `Hello world` | 11 | 2 | 2 (`Hello`, ` world`) |\n| `unbelievably` | 12 | 1 | 2–3 |\n| `strawberry` | 10 | 1 | 1–3 depending on tokenizer |\n| `12345678` | 8 | 1 | 3 (digits are grouped in chunks of up to 3) |\n| `नमस्ते दुनिया` | 13 | 2 | ~4–8 depending on tokenizer |\n\nNote the leading space: ` world` (with space) and `world` are different tokens. Rule of thumb for English: **1 token ≈ 4 characters ≈ ¾ of a word**, so 1,000 tokens ≈ 750 words.',
      },
      {
        heading: '2. How BPE learns its vocabulary',
        body:
          '1. Start with the 256 possible bytes as the base vocabulary.\n2. Count every adjacent pair in a huge training corpus.\n3. Merge the most frequent pair (say `t`+`h` → `th`) into a new token.\n4. Repeat (`th`+`e` → `the`, ` `+`the` → ` the`, ...) until the vocabulary hits its target size.\n\nThe result reflects the **training corpus**: languages, scripts and code styles that were common get long, efficient tokens; rare ones get split into many short pieces or raw bytes.',
      },
      {
        heading: '3. Why tokens explain "weird" model behaviour',
        body:
          '- **Spelling and letter counting:** the model sees `strawberry` as one or a few ids, not 10 letters, so "how many r\'s?" requires recalling spelling it never directly observes.\n- **Arithmetic:** `1234567` may split as `123|456|7`, so digit alignment for addition is awkward. Use a code/calculator tool for exact maths.\n- **Reversing strings, anagrams, rhymes:** all character-level tasks over token-level inputs.\n- **Trailing spaces and odd formatting** in prompts create unusual token sequences the model rarely saw, which can degrade output.\n- **Glitch tokens:** a few rarely-trained vocabulary entries historically caused bizarre behaviour.',
      },
      {
        heading: '4. Tokens drive cost, context and latency',
        body:
          '- **Cost** = input tokens × input price + output tokens × output price (output is typically 3–8× more expensive per token). Cached input tokens are often discounted.\n- **Context window** is counted in tokens and is shared between prompt, history, retrieved documents and the answer.\n- **Latency**: each output token is one sequential decode step, so output tokens dominate total time; long inputs raise time-to-first-token.\n- **Language tax:** if Hindi text needs 3× the tokens of its English translation, it costs ~3× more, fills context 3× faster and generates ~3× slower. Newer tokenizers (o200k_base, Llama 3, Gemma) have reduced but not eliminated this gap.',
      },
    ],
  },
  animations: [
    {
      title: 'From text to token ids and back',
      nodes: [
        { id: 'text', label: 'Raw text', sub: '"I love chai!"', icon: 'doc' },
        { id: 'pre', label: 'Pre-tokenise', sub: 'regex split', icon: 'code' },
        { id: 'bpe', label: 'BPE merges', sub: 'vocabulary lookup', icon: 'tool' },
        { id: 'ids', label: 'Token ids', sub: '[40, 3047, 66463, 0]', icon: 'chart' },
        { id: 'llm', label: 'Model', sub: 'sees only integers', icon: 'llm' },
      ],
      steps: [
        { from: 'text', to: 'pre', label: 'UTF-8 bytes in', detail: 'The string is converted to bytes, so every script and emoji is representable.' },
        { from: 'pre', to: 'pre', label: 'Split into chunks', detail: 'A regex splits on word boundaries, keeping the leading space with the word: "I", " love", " chai", "!".' },
        { from: 'pre', to: 'bpe', label: 'Apply merge rules', detail: 'Each chunk is merged into the longest known vocabulary pieces. Common words become one token; rare ones become several.' },
        { from: 'bpe', to: 'ids', label: 'Map to integers', detail: 'Each piece is replaced by its vocabulary index. The exact ids differ between tokenizers (illustrative ids shown).' },
        { from: 'ids', to: 'llm', label: 'Count = what you pay', detail: 'The number of ids is what the API bills and what counts against the context window.' },
        { from: 'llm', to: 'text', label: 'Decode output ids', detail: 'Generated ids are mapped back to bytes and then to text. A multi-byte character may only appear once all its bytes are generated.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Count and inspect tokens with tiktoken',
      language: 'python',
      code:
        '# uv add tiktoken\nimport tiktoken\n\nenc = tiktoken.get_encoding("o200k_base")   # used by GPT-4o / GPT-4.1 family\n\ndef show(text: str) -> None:\n    ids = enc.encode(text)\n    pieces = [enc.decode_single_token_bytes(i).decode("utf-8", errors="replace") for i in ids]\n    print(f"{len(text):>3} chars | {len(text.split()):>2} words | {len(ids):>3} tokens | {pieces}")\n\nshow("Hello world")\nshow("The quick brown fox jumps over the lazy dog.")\nshow("strawberry")\nshow("1234567890")\nshow("def add(a, b):\\n    return a + b")\nshow("I love chai 🍵")',
      explanation:
        '`decode_single_token_bytes` shows the raw piece behind each id; multi-byte characters such as emoji may be split across several ids, which is why they show as `�` when decoded one at a time. Notice spaces are usually attached to the *following* word. Token counts shown are approximate.',
      output:
        " 11 chars |  2 words |   2 tokens | ['Hello', ' world']\n 44 chars |  9 words |  10 tokens | ['The', ' quick', ' brown', ' fox', ' jumps', ' over', ' the', ' lazy', ' dog', '.']\n 10 chars |  1 words |   3 tokens | ['str', 'aw', 'berry']   (split varies by tokenizer)\n 10 chars |  1 words |   4 tokens | ['123', '456', '789', '0']\n ...",
    },
    {
      title: 'Compare English, Hindi, Hinglish, code and numbers across tokenizers',
      language: 'python',
      code:
        '# uv add tiktoken\nimport tiktoken\n\nsamples = {\n    "English": "Please send me the invoice for last month by tomorrow evening.",\n    "Hindi": "कृपया मुझे कल शाम तक पिछले महीने का बिल भेज दीजिए।",\n    "Hinglish": "Please mujhe kal shaam tak last month ka invoice bhej do.",\n    "Python": "for i in range(10):\\n    print(i ** 2)",\n    "Numbers": "3.14159, 2.71828, 1.41421, 1.73205",\n}\n\nencodings = ["cl100k_base", "o200k_base"]   # GPT-4 era vs GPT-4o era\nprint(f"{\'sample\':<10}" + "".join(f"{e:>14}" for e in encodings) + f"{\'words\':>8}")\nfor name, text in samples.items():\n    counts = [len(tiktoken.get_encoding(e).encode(text)) for e in encodings]\n    print(f"{name:<10}" + "".join(f"{c:>14}" for c in counts) + f"{len(text.split()):>8}")',
      explanation:
        'Run this and you will see the Hindi sentence (same meaning, similar word count) costs noticeably more tokens than English, and that the newer `o200k_base` vocabulary shrinks the gap substantially compared with `cl100k_base`. Hinglish written in Latin script usually tokenises closer to English. Exact numbers depend on the text; the *ratios* are the lesson.',
      output:
        'sample       cl100k_base    o200k_base   words\nEnglish               13            13      11\nHindi                ~45           ~18      12\nHinglish             ~16           ~15      11\nPython               ~13           ~13       5\nNumbers              ~19           ~19       4',
    },
    {
      title: 'Count tokens with the provider (Anthropic / Gemini) and estimate cost',
      language: 'python',
      code:
        '# uv add anthropic google-genai\nimport anthropic\nfrom google import genai\n\ntext = "Summarise our refund policy in three bullet points."\n\n# Anthropic: server-side count for the exact model\nclaude = anthropic.Anthropic()          # reads ANTHROPIC_API_KEY\nc = claude.messages.count_tokens(\n    model="claude-sonnet-4-5",\n    messages=[{"role": "user", "content": text}],\n)\nprint("Claude input tokens:", c.input_tokens)\n\n# Gemini: count_tokens on the models client\ngem = genai.Client()                    # reads GEMINI_API_KEY\ng = gem.models.count_tokens(model="gemini-2.5-flash", contents=text)\nprint("Gemini tokens:", g.total_tokens)\n\n# Cost estimate (prices are placeholders: always check the provider\'s pricing page)\nPRICE_IN, PRICE_OUT = 3.00, 15.00       # USD per 1M tokens\ninput_tokens, expected_output = 2_000, 500\ncost = input_tokens / 1e6 * PRICE_IN + expected_output / 1e6 * PRICE_OUT\nprint(f"~${cost:.4f} per request, ~${cost * 100_000:,.0f} per 100k requests")',
      explanation:
        'Each provider has its own tokenizer, so **use the provider\'s counter** (or the `usage` field returned with every response) for billing-accurate numbers; `tiktoken` is only exact for OpenAI models. Every API response also returns usage, e.g. `resp.usage.input_tokens` / `output_tokens` in Anthropic and `resp.usage.prompt_tokens` / `completion_tokens` in OpenAI Chat Completions. Log it on every call.',
      output: 'Claude input tokens: 17\nGemini tokens: 10\n~$0.0135 per request, ~$1,350 per 100k requests',
    },
  ],
  gotchas: [
    { title: 'Counting words or characters instead of tokens', body: 'Budgeting context or chunk sizes with `len(text)` or word counts is wrong by 25–300% depending on language and content. Always count with the model\'s tokenizer.' },
    { title: 'Assuming tokenizers are interchangeable', body: '`tiktoken` counts are exact only for OpenAI models. Claude, Gemini, Llama and Mistral all use different vocabularies; switch provider and your token budgets change.' },
    { title: 'Forgetting hidden tokens', body: 'Chat formatting (role markers), system prompts, tool definitions, JSON schemas and reasoning tokens all count toward cost and context, even though you did not type them in the user message.' },
    { title: 'Truncating in the middle of a character', body: 'Cutting token lists or bytes mid-sequence can split a multi-byte character (Hindi, emoji) and produce garbled text. Truncate by tokens and decode, or truncate at sentence boundaries.' },
    { title: 'Asking the model to count characters', body: 'Letter counts, exact lengths ("write exactly 280 characters") and string reversal are unreliable because of tokenisation. Do it in code, or let the model call a tool.' },
  ],
  productionReality:
    '**Typical failures:** surprise bills after launching in a new language, `context_length_exceeded` errors when retrieved documents are longer than expected, truncated answers because `max_tokens` was too low, and broken Unicode in streamed output.\n\n**How to diagnose:** log `usage` (input, cached, output, reasoning tokens) per request and per feature, plot tokens-per-request by language, and alert when it drifts. Reproduce oversized prompts by counting each component (system, history, RAG chunks, tools) separately.',
  tradeoffs: [
    { option: 'Local tokenizer count (tiktoken / HF tokenizers)', pros: 'Free, instant, offline', cons: 'Exact only for the matching model family', useWhen: 'Chunking, pre-flight budget checks, OpenAI or open-weight models' },
    { option: 'Provider count_tokens endpoint', pros: 'Exact for that model, includes tool/system overhead', cons: 'Network call, may be rate-limited', useWhen: 'Accurate budgeting for Claude/Gemini, large prompts near the limit' },
    { option: 'Characters ÷ 4 heuristic', pros: 'No dependency', cons: 'Very wrong for code, numbers and non-English', useWhen: 'Rough back-of-envelope estimates only' },
  ],
  interview: [
    { level: 'basic', q: 'What is a token, and why don\'t LLMs just use words or characters?', a: 'A token is a sub-word chunk from a fixed vocabulary, mapped to an integer id. Words would need a huge vocabulary and could not handle new words, typos or code; characters would make sequences very long and expensive because attention cost grows with length. Sub-word tokens are the compromise: common words are one token, rare words are a few, and byte fallback means any text can be encoded.' },
    { level: 'basic', q: 'Roughly how many tokens is 1,000 English words?', a: 'About 1,300–1,400 tokens. The rule of thumb is 1 token ≈ 4 characters ≈ 0.75 words in English. For code, numbers or non-English text the ratio is worse, so measure with the real tokenizer.' },
    { level: 'intermediate', q: 'Why does the same sentence cost more in Hindi than in English?', a: 'BPE vocabularies are learned from training data that is mostly English and code, so English chunks get long, efficient tokens while Devanagari is split into many shorter pieces or even bytes. More tokens means higher cost, faster context consumption and slower generation. Newer tokenizers like `o200k_base` and Llama 3\'s 128k vocabulary narrowed the gap, but it still exists, so multilingual products need per-language budgets.' },
    { level: 'intermediate', q: 'Why do LLMs struggle to count the letters in "strawberry"?', a: 'The model receives one or a few token ids for the word, not ten characters. It has to recall the spelling indirectly from patterns it learned. Character-level tasks (counting, reversing, exact lengths) are therefore unreliable; the robust approach is to have the model write and run code or call a tool.' },
    { level: 'intermediate', q: 'How does tokenisation affect arithmetic?', a: 'Numbers are chunked inconsistently (e.g. `1234567` → `123`,`456`,`7`), so digits of different numbers do not line up as they would in column addition, and the same number can tokenise differently depending on context. Models have improved, but for anything that must be exact, use a calculator or code-execution tool.' },
    { level: 'intermediate', q: 'Your RAG chunker splits documents into 500-word chunks, but you hit context-length errors. Why?', a: 'Word counts do not map to tokens: tables, code, URLs, numbers and non-English text can be 2–3× more tokens per word. Chunk by tokens using the target model\'s tokenizer, leave headroom for the system prompt, history and answer, and log the actual prompt token count before calling the API.' },
    { level: 'advanced', q: 'Estimate the monthly cost of a support bot: 50k conversations/day, 1,500 input and 300 output tokens each, at $0.40/M input and $1.60/M output.', a: 'Per conversation: 1,500 × 0.40/1M = $0.0006 input; 300 × 1.60/1M = $0.00048 output; total ≈ $0.00108. Per day ≈ $54; per month ≈ $1,620. Then I would point out the levers: prompt caching for the repeated system prompt, trimming history, capping output, routing easy queries to a cheaper model, and checking language mix since Hindi traffic might double the input tokens.' },
    { level: 'advanced', q: 'Why might streamed output show broken characters, and how do you fix it?', a: 'A single emoji or Devanagari character can span multiple byte-level tokens. If you decode each token independently and flush it, you may emit partial UTF-8 sequences. SDKs usually buffer correctly, but if you handle raw tokens yourself, use an incremental decoder that holds back incomplete byte sequences until they form a valid character.' },
    { level: 'advanced', q: 'Why are token ids not portable between models?', a: 'Each model family trains its own tokenizer with its own vocabulary and merge rules, and the embedding table is indexed by those ids. Id 1234 in GPT-4o is an unrelated string in Llama 3. That is why you must always use the tokenizer that ships with the model, and why counts from one provider do not apply to another.' },
  ],
  quiz: [
    { q: 'In English, roughly how many characters does one token represent on average?', options: ['1', '4', '10', '20'], answer: 1, explain: 'About 4 characters, or ¾ of a word, for typical English prose.' },
    { q: 'Why can a byte-level BPE tokenizer encode any emoji or script?', options: ['It has every Unicode character in its vocabulary', 'It falls back to raw UTF-8 bytes', 'It replaces unknown text with <unk>', 'It translates text to English first'], answer: 1, explain: 'All 256 byte values are base tokens, so anything can be represented, though rare scripts take more tokens.' },
    { q: 'A Hindi sentence uses 3× more tokens than its English translation. Which is NOT a consequence?', options: ['Higher API cost', 'Context window fills faster', 'Slower generation', 'Lower model temperature'], answer: 3, explain: 'Temperature is a sampling setting unrelated to tokenisation.' },
    { q: 'Which tool gives billing-accurate token counts for Claude?', options: ['tiktoken o200k_base', 'len(text) / 4', 'Anthropic\'s count_tokens endpoint or the usage field', 'Word count × 1.3'], answer: 2, explain: 'Each provider uses its own tokenizer; use their counter or the usage returned by the API.' },
    { q: 'Why is "how many r\'s are in strawberry?" hard for an LLM?', options: ['The word is not in its training data', 'It sees tokens, not individual characters', 'The temperature is too high', 'Letters are filtered out during pretraining'], answer: 1, explain: 'Character-level information is hidden inside token ids.' },
    { q: 'What is BPE\'s core training step?', options: ['Merge the most frequent adjacent pair into a new token', 'Split every word into characters', 'Assign one token per dictionary word', 'Cluster words by meaning'], answer: 0, explain: 'BPE repeatedly merges the most frequent pair until the vocabulary reaches the target size.' },
  ],
  cheatsheet: [
    { k: 'Rule of thumb', v: '1 token ≈ 4 chars ≈ 0.75 English words; 1k tokens ≈ 750 words' },
    { k: 'Model sees', v: 'integer token ids only, never raw characters' },
    { k: 'Algorithm', v: 'byte-level BPE (tiktoken, Llama 3) or SentencePiece (Gemma, Mistral)' },
    { k: 'OpenAI encodings', v: 'cl100k_base (GPT-4/3.5) · o200k_base (GPT-4o, 4.1, o-series)' },
    { k: 'Count locally', v: 'len(tiktoken.get_encoding("o200k_base").encode(text))' },
    { k: 'Count Claude', v: 'client.messages.count_tokens(model=..., messages=...).input_tokens' },
    { k: 'Count Gemini', v: 'client.models.count_tokens(model=..., contents=...).total_tokens' },
    { k: 'Cost', v: 'in_tokens × in_price + out_tokens × out_price (output costs more)' },
    { k: 'Language tax', v: 'Indic and other under-represented scripts → more tokens per word' },
    { k: 'Weak spots', v: 'spelling, letter counts, reversing, exact lengths, arithmetic' },
    { k: 'Hidden tokens', v: 'system prompt, role markers, tool schemas, reasoning tokens' },
  ],
  commonWrongAnswers: [
    { wrong: '"One token is one word."', right: 'Tokens are sub-word pieces; common words are one token, rare words and non-English text are several.' },
    { wrong: '"Token counts are the same across providers."', right: 'Each model family has its own tokenizer, so the same text has different counts and costs.' },
    { wrong: '"The model reads letters, so it should be able to count them."', right: 'The model reads token ids; letter-level details are not directly visible.' },
  ],
  topicNotes: {
    'Characters, words & tokens':
      'Characters are what you type, words are space-separated units, and **tokens** are the sub-word pieces from the tokenizer\'s vocabulary, each mapped to an integer id. LLMs operate on tokens because they balance vocabulary size against sequence length. Different tokenizers (OpenAI, Claude, Llama, Gemini) split the same text differently, so counts and ids are model-specific.\n\n```python\nimport tiktoken\nenc = tiktoken.get_encoding("o200k_base")\nprint(enc.encode("Hello world"))  # two ids\n```',
    'Tokenizing across languages & code':
      'Common English words are usually one token, uncommon words split into several, numbers are chunked into groups of up to three digits, code spends tokens on indentation and symbols, and emojis can take multiple byte-level tokens. Hindi/Devanagari typically needs more tokens per word than English, while Latin-script Hinglish tokenises closer to English. Always measure with the target model\'s tokenizer.',
    'Why tokens drive cost and latency':
      'APIs bill per input and output token, context windows are measured in tokens, and every output token is a sequential decode step, so more tokens means more money, less room and more time. Tokenisation also explains spelling, character-counting and arithmetic failures, because the model never sees individual characters or digits cleanly. Log `usage` on every call to track it.',
  },
  videos: [
    { id: 'fKd8s29e-l4', topic: 'Characters, words & tokens', note: 'Vizuara: how the GPT tokenizer\'s byte-pair encoding works, step by step.' },
    { id: 'rsy5Ragmso8', topic: 'Characters, words & tokens', note: 'Vizuara: code a simple tokenizer from scratch in Python.' },
    { id: 'mpifjVPXPdE', topic: 'Why tokens drive cost and latency', note: 'Arize: counting LLM tokens in practice.' },
    { id: '7xTGNNLPyMI', topic: 'Tokenizing across languages & code', note: 'Karpathy: tokenisation and why models struggle with spelling and counting.' },
  ],
  practice: {
    title: 'Build a token cost comparator',
    steps: [
      'Pick one English paragraph (~100 words) and get faithful Hindi and Hinglish versions.',
      'Add a 20-line Python snippet and a list of 30 numbers as further samples.',
      'Count tokens for each sample with `cl100k_base` and `o200k_base`, and (optionally) Claude or Gemini count_tokens.',
      'Compute the tokens-per-word ratio and the cost per 1M requests at a chosen price.',
      'Write two sentences explaining why the costs differ, as you would to a product manager.',
    ],
    stretch: ['Implement a 20-line BPE trainer on a small corpus and print the first 20 merges it learns.'],
  },
};
