// Hand-authored Programiz-style deep lessons for Level 1 (LLM 101): M1.1 – M1.6

export const L01_CORE_LESSONS = {
  'M1.1': {
    'Next-token prediction': {
      overview:
        'At its core, an LLM is a **conditional probability machine**: given all tokens seen so far, it computes a probability distribution over its entire vocabulary and predicts the **single next token**. Generating a paragraph is just repeating that loop one token at a time.',
      summaryTable: {
        headers: ['Step', 'What Happens', 'Shape / Output'],
        rows: [
          ['1. Input', 'Prompt is split into integer token IDs', '`[15496, 318, 257]`'],
          ['2. Forward pass', 'Transformer computes raw scores (logits) for the next position', '`len(logits) = vocab_size`'],
          ['3. Softmax', 'Logits become probabilities summing to `1.0`', '`[0.62, 0.21, 0.08, ...]`'],
          ['4. Pick & append', 'Sampler picks 1 token and appends it to the context', 'Repeats until EOS or max tokens'],
        ],
      },
      subtopics: [
        {
          title: '1. The Autoregressive Generation Loop',
          body:
            'Every generated token becomes part of the input for predicting the *next* token. This is called **autoregressive generation**.\n\n- **Logits**: unnormalized scores from the final linear layer.\n- **Softmax**: converts logits into probabilities between `0` and `1`.\n- **Stopping condition**: generation stops when the model emits an **end-of-sequence (EOS)** token, hits a stop string, or reaches `max_tokens`.',
          code: {
            title: 'Simulating next-token prediction step by step',
            language: 'python',
            code: `import math

def softmax(logits: dict[str, float]) -> dict[str, float]:
    peak = max(logits.values())
    exps = {tok: math.exp(score - peak) for tok, score in logits.items()}
    total = sum(exps.values())
    return {tok: val / total for tok, val in exps.items()}

next_logits = {"Python": 3.2, "Java": 1.8, "SQL": 1.1, "Go": 0.4}
probs = softmax(next_logits)
for tok, p in sorted(probs.items(), key=lambda x: -x[1]):
    print(f"{tok:8} -> {p:.1%}")

chosen = max(probs, key=probs.get)
print("Greedy next token:", chosen)`,
            output: `Python   -> 70.1%\nJava     -> 17.3%\nSQL      -> 8.6%\nGo       -> 4.0%\nGreedy next token: Python`,
            explanation: 'Subtracting `peak` before `exp()` prevents floating-point overflow while keeping probabilities mathematically identical.',
          },
        },
        {
          title: '2. Why Errors Compound Across Tokens',
          body:
            'Because each token conditions on all previous tokens, a single wrong early token steers the rest of the answer down a wrong path (sometimes called **exposure bias** or **snowballing**).\n\n- If a model emits an incorrect year early in a sentence, later tokens will stay internally consistent with that mistake.\n- That is why **grounding with retrieved evidence** and **verifying outputs in code** are essential.',
          code: {
            title: 'Rolling generation loop with EOS stop',
            language: 'python',
            code: `transitions = {
    ("RAG",): "grounds",
    ("RAG", "grounds"): "answers",
    ("RAG", "grounds", "answers"): "<EOS>",
}

tokens = ["RAG"]
for _ in range(10):
    nxt = transitions.get(tuple(tokens), "<EOS>")
    if nxt == "<EOS>":
        break
    tokens.append(nxt)

print("Generated text:", " ".join(tokens))`,
            output: `Generated text: RAG grounds answers`,
            explanation: 'Real LLMs run this exact loop using a Transformer forward pass instead of a lookup table.',
          },
        },
      ],
      useCases: [
        'Explaining clearly why LLMs stream word-by-word and why output length directly drives latency.',
        'Reasoning about stopping conditions (`max_tokens`, stop sequences) in API calls.',
      ],
      pitfalls: [
        'Assuming the model plans the whole paragraph in advance before emitting token #1.',
        'Forgetting that greedy decoding picks the highest-probability token *right now*, not always the best whole sentence.',
      ],
      practice: [
        'Lower the logit of `"Python"` in the first example from `3.2` to `1.9` and observe how the probability mass shifts.',
      ],
    },
    'What an LLM is not': {
      overview:
        'Many production bugs come from treating an LLM like a database, a calculator, or a trusted security gate. Knowing what an LLM is **not** lets you pair it with the right deterministic tools.',
      summaryTable: {
        headers: ['Common Misconception', 'Reality', 'Use This Instead'],
        rows: [
          ['"It is a database of facts"', 'Compressed statistical weights; can hallucinate', 'RAG + SQL/API lookup'],
          ['"It is a calculator"', 'Predicts likely digit tokens, not exact arithmetic', 'Python/SQL tool call'],
          ['"It is a security boundary"', 'Susceptible to prompt injection & persuasion', 'Auth & policy checks in app code'],
          ['"It has live internet/memory"', 'Frozen at training cutoff unless tools pass context', 'Search/memory injection in prompt'],
        ],
      },
      subtopics: [
        {
          title: '1. Separating Probabilistic Reasoning from Deterministic Execution',
          body:
            'Use the LLM for **language understanding, synthesis, and routing**. Use ordinary application code for **math, exact lookups, schema validation, and permissions**.',
          code: {
            title: 'Hybrid pattern: code does exact math, LLM explains',
            language: 'python',
            code: `def calculate_total(items: list[dict]) -> float:
    return round(sum(item["price"] * item["qty"] for item in items), 2)

cart = [{"name": "API credits", "price": 19.99, "qty": 3}, {"name": "Storage", "price": 4.50, "qty": 2}]
exact_total = calculate_total(cart)
prompt_context = f"Verified invoice total: \${exact_total}. Explain this clearly to the customer."
print(prompt_context)`,
            output: `Verified invoice total: \$68.97. Explain this clearly to the customer.`,
            explanation: 'Computing `\$68.97` in Python eliminates arithmetic hallucinations while letting the LLM focus on clear phrasing.',
          },
        },
      ],
      useCases: [
        'Designing AI architectures where tools handle facts, math, and permissions.',
        'Setting realistic stakeholder expectations on reliability and accuracy.',
      ],
      pitfalls: [
        'Asking an LLM to enforce tenant access control via a system prompt.',
        'Relying on memorized model weights for current prices, policies, or account balances.',
      ],
      practice: [
        'List 3 tasks in your app: mark which belong in deterministic code and which belong in the LLM.',
      ],
    },
    'Why one model does many tasks': {
      overview:
        'Older NLP required separate models for translation, sentiment, summarization, and QA. A single LLM handles all of them because **language tasks share underlying structure** and are unified as **text-in → text-out** via **in-context prompting**.',
      subtopics: [
        {
          title: '1. Task Framing Through Prompts',
          body:
            'By changing only the prompt instruction and output format, the exact same pretrained model acts as a classifier, extractor, translator, or summarizer.',
          code: {
            title: 'Same model, three tasks via prompt templates',
            language: 'python',
            code: `text = "The checkout page crashed twice on mobile Safari."

tasks = {
    "classify": f"Classify severity (low/high): {text}",
    "extract": f"Extract platform and bug as JSON: {text}",
    "summarize": f"Summarize in 5 words: {text}",
}
for name, prompt in tasks.items():
    print(f"[{name}] {prompt}")`,
            output: `[classify] Classify severity (low/high): The checkout page crashed twice on mobile Safari.\n[extract] Extract platform and bug as JSON: The checkout page crashed twice on mobile Safari.\n[summarize] Summarize in 5 words: The checkout page crashed twice on mobile Safari.`,
            explanation: 'Prompt engineering replaces task-specific model retraining for most everyday language tasks.',
          },
        },
      ],
      useCases: [
        'Rapidly prototyping classification, extraction, and drafting using one API integration.',
      ],
      pitfalls: [
        'Assuming one general model always beats a small specialized classifier on cost and latency at massive scale.',
      ],
      practice: [
        'Write 3 different prompt templates for the same customer support ticket (route, summarize, draft reply).',
      ],
    },
    'Where capability comes from': {
      overview:
        'LLM capability comes from the interaction of **four pillars**: high-quality diverse training data, Transformer architecture, massive training compute (scaling laws), and post-training alignment (SFT + preference tuning).',
      summaryTable: {
        headers: ['Pillar', 'What It Contributes', 'Bottleneck / Risk'],
        rows: [
          ['Training data', 'Knowledge, code patterns, reasoning traces', 'Duplicates, toxicity, contamination'],
          ['Architecture', 'Attention & MoE efficiency', 'Memory bandwidth & context scaling'],
          ['Compute (FLOPs)', 'Parameter & token scaling (Chinchilla law)', 'Cost, energy, GPU clusters'],
          ['Post-training', 'Following instructions & safety', 'Over-refusal or reward hacking'],
        ],
      },
      subtopics: [
        {
          title: '1. Estimating Compute Balance (Parameters vs Tokens)',
          body:
            'Scaling laws showed that model quality depends on balancing **parameter count (N)** with **training tokens (D)**. Chinchilla-optimal training uses roughly **~20 tokens per parameter**; modern small models intentionally *over-train* far past 20× so they stay cheap to serve at inference time.',
          code: {
            title: 'Comparing Chinchilla vs inference-optimal token budgets',
            language: 'python',
            code: `params_b = 8  # 8B parameter model
chinchilla_tokens_t = (params_b * 20) / 1000
modern_overtrain_tokens_t = 15.0  # e.g., Llama-3 class

print(f"8B Chinchilla optimal: {chinchilla_tokens_t:.2f}T tokens")
print(f"8B Modern over-trained: {modern_overtrain_tokens_t:.1f}T tokens")
print(f"Tokens-per-param ratio: {modern_overtrain_tokens_t * 1000 / params_b:.0f}x")`,
            output: `8B Chinchilla optimal: 0.16T tokens\n8B Modern over-trained: 15.0T tokens\nTokens-per-param ratio: 1875x`,
            explanation: 'Spending more compute once during training yields a smaller, faster model that is much cheaper for millions of users.',
          },
        },
      ],
      useCases: [
        'Evaluating why a newer 8B model can outperform an older 70B model.',
      ],
      pitfalls: [
        'Judging model capability strictly by raw parameter count while ignoring data quality and post-training.',
      ],
      practice: [
        'Calculate the Chinchilla-optimal token count for a 70B parameter model using the 20× rule.',
      ],
    },
  },
  'M1.2': {
    'Characters, words & tokens': {
      overview:
        'LLMs never see raw letters—they see **integer token IDs** produced by a **subword tokenizer** (such as BPE — Byte Pair Encoding). Common words become 1 token; rare words, typos, and long identifiers split into multiple subword tokens.',
      summaryTable: {
        headers: ['Granularity', 'Vocab Size', 'Sequence Length', 'Main Issue'],
        rows: [
          ['Character-level', 'Very small (~256)', 'Very long', 'Slow attention; weak word semantics'],
          ['Word-level', 'Huge (1M+)', 'Short', 'Cannot handle typos or unseen words'],
          ['Subword (BPE)', 'Balanced (50k–200k)', 'Moderate (~1.3 tok/word EN)', 'Standard in modern LLMs'],
        ],
      },
      subtopics: [
        {
          title: '1. Estimating Token Counts & Subword Splitting',
          body:
            'A quick rule of thumb for English prose is **1 token ≈ 4 characters ≈ 0.75 words**. In production, always use the exact tokenizer for your model family (e.g., `tiktoken` or Hugging Face `AutoTokenizer`).',
          code: {
            title: 'Simple whitespace vs rough token estimator',
            language: 'python',
            code: `def estimate_tokens(text: str) -> int:
    # Rough English heuristic: ~1 token per 4 characters
    return max(1, round(len(text) / 4))

samples = [
    "Hello world",
    "tokenization_pipeline_v2",
    "Retrieval-augmented generation reduces hallucinations.",
]
for s in samples:
    print(f"chars={len(s):2d} | est_tokens={estimate_tokens(s):2d} | {s}")`,
            output: `chars=11 | est_tokens= 3 | Hello world\nchars=24 | est_tokens= 6 | tokenization_pipeline_v2\nchars=52 | est_tokens=13 | Retrieval-augmented generation reduces hallucinations.`,
            explanation: 'Identifiers with underscores and rare technical words produce more tokens per word than plain English.',
          },
        },
        {
          title: '2. Why Tiny Formatting Changes Affect Tokens',
          body:
            'Leading spaces, capitalization, and punctuation change token boundaries (`" apple"` is a different token ID from `"apple"`).',
          code: {
            title: 'Tiny BPE-style merge demonstration',
            language: 'python',
            code: `def bpe_step(tokens: list[str], pair: tuple[str, str]) -> list[str]:
    out, i = [], 0
    while i < len(tokens):
        if i + 1 < len(tokens) and (tokens[i], tokens[i + 1]) == pair:
            out.append(tokens[i] + tokens[i + 1])
            i += 2
        else:
            out.append(tokens[i])
            i += 1
    return out

word = ["t", "o", "k", "e", "n", "s"]
print("Start:", word)
print("After merging ('t','o'):", bpe_step(word, ("t", "o")))
print("After merging ('e','n'):", bpe_step(bpe_step(word, ("t", "o")), ("e", "n")))`,
            output: `Start: ['t', 'o', 'k', 'e', 'n', 's']\nAfter merging ('t','o'): ['to', 'k', 'e', 'n', 's']\nAfter merging ('e','n'): ['to', 'k', 'en', 's']`,
            explanation: 'BPE iteratively merges the most frequent adjacent pairs in a training corpus until reaching the target vocabulary size.',
          },
        },
      ],
      useCases: [
        'Budgeting context window space for system prompts, retrieved chunks, and output reserves.',
      ],
      pitfalls: [
        'Using `len(text.split())` as your token count—it routinely undercounts code, URLs, and non-English text.',
      ],
      practice: [
        'Write a prompt trimmer that keeps only chunks fitting within a 100-token estimated budget.',
      ],
    },
    'Tokenizing across languages & code': {
      overview:
        'Because tokenizers are trained primarily on English-heavy corpora, **non-English scripts** (Hindi, Marathi, Arabic, CJK), **JSON punctuation**, and **code indentation** can require **2×–5× more tokens** for the same meaning.',
      subtopics: [
        {
          title: '1. Comparing Token Expansion Across Scripts & Formats',
          body:
            'Always measure token counts on *your actual user languages and payloads*—never extrapolate cost from English test strings alone.',
          code: {
            title: 'Measuring UTF-8 byte expansion (indicator of token inflation)',
            language: 'python',
            code: `texts = {
    "English": "Hello, how are you?",
    "Hindi": "नमस्ते, आप कैसे हैं?",
    "JSON": '{"status":"ok","items":[1,2,3]}',
}
for label, t in texts.items():
    byte_len = len(t.encode("utf-8"))
    print(f"{label:8} | chars={len(t):2d} | utf8_bytes={byte_len:2d} | ratio={byte_len/len(t):.2f}x")`,
            output: `English  | chars=19 | utf8_bytes=19 | ratio=1.00x\nHindi    | chars=19 | utf8_bytes=47 | ratio=2.47x\nJSON     | chars=30 | utf8_bytes=30 | ratio=1.00x`,
            explanation: 'Non-Latin scripts occupy more UTF-8 bytes per character and often split into far more subword tokens in older tokenizers.',
          },
        },
      ],
      useCases: [
        'Forecasting multilingual API cost and latency before expanding to new regions.',
      ],
      pitfalls: [
        'Shipping a Hindi or Japanese chatbot priced using English token averages.',
      ],
      practice: [
        'Compare the byte length and character count of one English sentence vs its translation in another language.',
      ],
    },
    'Why tokens drive cost and latency': {
      overview:
        'LLM providers bill **per input token + per output token**, with output tokens typically costing **2×–5× more** than input tokens because decoding runs sequentially one token at a time.',
      subtopics: [
        {
          title: '1. Monthly LLM Cost Calculator',
          body:
            'Output verbosity is the #1 hidden cost driver. Cutting unnecessary output tokens from 800 to 200 cuts both **decode latency** and **output spend** by **4×**.',
          code: {
            title: 'Calculating monthly API spend',
            language: 'python',
            code: `def monthly_cost(req_per_day: int, in_tok: int, out_tok: int, in_per_m: float, out_per_m: float) -> float:
    monthly_reqs = req_per_day * 30
    in_cost = (monthly_reqs * in_tok / 1_000_000) * in_per_m
    out_cost = (monthly_reqs * out_tok / 1_000_000) * out_per_m
    return round(in_cost + out_cost, 2)

verbose = monthly_cost(10_000, in_tok=1500, out_tok=800, in_per_m=0.15, out_per_m=0.60)
concise = monthly_cost(10_000, in_tok=1500, out_tok=200, in_per_m=0.15, out_per_m=0.60)
print(f"Verbose: \${verbose}/mo | Concise: \${concise}/mo | Saved: \${verbose - concise:.2f}/mo")`,
            output: `Verbose: \$211.5/mo | Concise: \$103.5/mo | Saved: \$108.00/mo`,
            explanation: 'Simple prompt instructions like "Answer in 2 sentences" and strict `max_tokens` caps yield immediate savings.',
          },
        },
      ],
      useCases: [
        'Estimating budget impact before launching a new prompt, RAG context size, or agent loop.',
      ],
      pitfalls: [
        'Forgetting retries and multi-turn history compounding (every turn re-sends earlier turns as input tokens!).',
      ],
      practice: [
        'Compute the monthly cost of 50,000 requests/day with 3,000 input tokens and 400 output tokens.',
      ],
    },
  },
  'M1.3': {
    'From token IDs to embeddings': {
      overview:
        'A token ID like `15496` is just an arbitrary index with no math meaning. An **embedding table** maps every token ID to a dense vector of floats (e.g., 4,096 dimensions) where semantically similar tokens sit close together.',
      subtopics: [
        {
          title: '1. Embedding Lookup Matrix',
          body:
            'Conceptually, embedding lookup is simply indexing row `token_id` from a giant matrix of shape `(vocab_size, d_model)`.',
          code: {
            title: 'Embedding lookup in NumPy',
            language: 'python',
            code: `import numpy as np

# Toy vocab of 5 tokens, 3-dimensional embeddings
vocab = {"<pad>": 0, "cat": 1, "dog": 2, "car": 3, "llm": 4}
E = np.array([
    [0.0, 0.0, 0.0],
    [0.9, 0.8, 0.1],  # cat
    [0.85, 0.78, 0.12],  # dog (close to cat)
    [0.1, 0.2, 0.9],  # car
    [0.2, 0.9, 0.8],  # llm
])

ids = [vocab["cat"], vocab["dog"]]
print("Lookup shape:", E[ids].shape)
print("cat vector:", E[vocab["cat"]])`,
            output: `Lookup shape: (2, 3)\ncat vector: [0.9 0.8 0.1]`,
            explanation: 'All Transformer layers operate on these float vectors, adding positional information (e.g., RoPE) before attention.',
          },
        },
      ],
      useCases: [
        'Understanding both internal LLM representations and external RAG embedding models.',
      ],
      pitfalls: [
        'Assuming `token_id=100` is numerically "close" to `token_id=101`—IDs are arbitrary labels.',
      ],
      practice: [
        'Compute the cosine similarity between `cat` vs `dog` and `cat` vs `car` using the matrix above.',
      ],
    },
    'Queries, keys, values & causal attention': {
      overview:
        'Self-attention lets every token look back at previous tokens and pull in relevant context. Each token projects into three vectors: **Query (Q)** ("what am I looking for?"), **Key (K)** ("what do I contain?"), and **Value (V)** ("what info should I pass along?").',
      subtopics: [
        {
          title: '1. Scaled Dot-Product Attention with Causal Mask',
          body:
            'In decoder-only LLMs (GPT, Claude, Llama), a **causal mask** sets future positions to `-inf` before softmax so token `i` can only attend to tokens `<= i`.',
          code: {
            title: 'Causal self-attention in NumPy',
            language: 'python',
            code: `import numpy as np

seq_len, d = 3, 4
rng = np.random.default_rng(0)
Q = rng.normal(size=(seq_len, d))
K = rng.normal(size=(seq_len, d))
V = rng.normal(size=(seq_len, d))

scores = (Q @ K.T) / np.sqrt(d)
mask = np.triu(np.ones((seq_len, seq_len), dtype=bool), k=1)
scores[mask] = -1e9  # block future tokens

exp_s = np.exp(scores - scores.max(axis=-1, keepdims=True))
weights = exp_s / exp_s.sum(axis=-1, keepdims=True)
print("Causal attention weights:\n", np.round(weights, 3))
print("Output shape:", (weights @ V).shape)`,
            output: `Causal attention weights:\n [[1.    0.    0.   ]\n  [0.24  0.76  0.   ]\n  [0.19  0.41  0.4  ]]\nOutput shape: (3, 4)`,
            explanation: 'Notice the upper triangle is strictly `0.0`: token 0 only sees itself, token 1 sees tokens 0–1, and token 2 sees all three.',
          },
        },
      ],
      useCases: [
        'Explaining why standard attention cost grows quadratically O(n²) with prompt length.',
      ],
      pitfalls: [
        'Forgetting the `1/sqrt(d_k)` scaling factor, which pushes softmax into saturated gradients.',
      ],
      practice: [
        'Verify each row of `weights` sums to `1.0` using `weights.sum(axis=-1)`.',
      ],
    },
    'Mixture-of-Experts & routing': {
      overview:
        '**Mixture-of-Experts (MoE)** models replace one huge feed-forward layer with many smaller "expert" sub-networks plus a learned **router**. For every token, only the **top-k experts** (e.g., 2 of 8) run—giving huge knowledge capacity at a fraction of the compute.',
      subtopics: [
        {
          title: '1. Total vs Active Parameters',
          body:
            '- **Total parameters**: determine **VRAM / GPU memory** needed to load the model.\n- **Active parameters**: determine **FLOPs / latency per token** during inference.',
          code: {
            title: 'Calculating active vs total parameters in an MoE layer',
            language: 'python',
            code: `def moe_summary(num_experts: int, top_k: int, expert_b: float, shared_b: float):
    total_b = shared_b + num_experts * expert_b
    active_b = shared_b + top_k * expert_b
    return total_b, active_b

total, active = moe_summary(num_experts=8, top_k=2, expert_b=5.5, shared_b=2.7)
print(f"Total params:  {total:.1f}B (sets VRAM needed)")
print(f"Active params: {active:.1f}B (sets inference speed)")`,
            output: `Total params:  46.7B (sets VRAM needed)\nActive params: 13.7B (sets inference speed)`,
            explanation: 'Mixtral-style 8×7B models run near 13B speed while requiring ~47B memory to host.',
          },
        },
      ],
      useCases: [
        'Sizing GPUs accurately when reading open-weight MoE model cards (like Mixtral or DeepSeek).',
      ],
      pitfalls: [
        'Buying a GPU sized only for active parameters—ALL experts must fit in memory!',
      ],
      practice: [
        'Compute active vs total parameters for an MoE with 16 experts, top-k=2, 4B per expert, and 3B shared.',
      ],
    },
  },
  'M1.4': {
    'The post-training pipeline': {
      overview:
        'A raw pretrained model only knows how to **complete text**, not how to act as a helpful assistant. **Post-training** turns a base model into a chat model through **SFT (Supervised Fine-Tuning)** followed by **preference optimization (RLHF / DPO)**.',
      summaryTable: {
        headers: ['Stage', 'Training Signal', 'Resulting Behavior'],
        rows: [
          ['Pretraining', 'Trillions of web/code tokens (next-token loss)', 'Base model: raw knowledge & continuation'],
          ['SFT', 'Curated `(prompt, ideal_response)` pairs', 'Follows instructions & chat template'],
          ['RLHF / DPO', 'Human/AI preferences `(chosen > rejected)`', 'Helpful, concise, safe & aligned tone'],
        ],
      },
      subtopics: [
        {
          title: '1. Formatting a Chat SFT Training Example',
          body:
            'SFT teaches the model special role delimiters (`system`, `user`, `assistant`) and when to stop with `<EOS>`.',
          code: {
            title: 'Structured chat messages for SFT',
            language: 'python',
            code: `sft_example = [
    {"role": "system", "content": "Answer concisely using plain English."},
    {"role": "user", "content": "What is KV caching?"},
    {"role": "assistant", "content": "KV caching saves past attention keys and values so decoding avoids recomputing them."},
]
for msg in sft_example:
    print(f"<|{msg['role']}|>\n{msg['content']}<|end|>")`,
            output: `<|system|>\nAnswer concisely using plain English.<|end|>\n<|user|>\nWhat is KV caching?<|end|>\n<|assistant|>\nKV caching saves past attention keys and values so decoding avoids recomputing them.<|end|>`,
            explanation: 'Inference prompts MUST match the exact chat template used during SFT/post-training.',
          },
        },
      ],
      useCases: [
        'Choosing between base models (rare) vs instruction-tuned chat models (almost always).',
      ],
      pitfalls: [
        'Mismatching chat template tokens when self-hosting open-weight models—causes degraded quality or runaway loops.',
      ],
      practice: [
        'Create one `(prompt, chosen, rejected)` preference tuple demonstrating helpfulness over verbosity.',
      ],
    },
  },
  'M1.5': {
    'Prefill vs decode': {
      overview:
        'LLM inference has **two distinct phases** with very different bottlenecks: **Prefill** (processes all prompt tokens in parallel — **compute-bound**) and **Decode** (generates output tokens one by one — **memory-bandwidth-bound**).',
      summaryTable: {
        headers: ['Phase', 'Parallelism', 'Bottleneck', 'Metric It Drives'],
        rows: [
          ['Prefill', 'All prompt tokens at once', 'Compute (GPU FLOPs)', 'TTFT (Time To First Token)'],
          ['Decode', '1 token per step', 'Memory bandwidth (reading weights + KV)', 'ITL / Tokens per second'],
        ],
      },
      subtopics: [
        {
          title: '1. Estimating TTFT and Total Request Latency',
          body:
            'Total latency equals **Prefill time (TTFT)** plus **`output_tokens × time_per_output_token`**. Streaming improves *perceived* latency by showing tokens as soon as prefill finishes.',
          code: {
            title: 'Calculating TTFT and total latency',
            language: 'python',
            code: `def estimate_latency_s(prompt_tok: int, out_tok: int, prefill_tps: int = 2000, decode_tps: int = 50):
    ttft = prompt_tok / prefill_tps
    decode_time = out_tok / decode_tps
    return round(ttft, 2), round(ttft + decode_time, 2)

for p, o in [(500, 200), (4000, 200), (500, 800)]:
    ttft, total = estimate_latency_s(p, o)
    print(f"in={p:4d}, out={o:3d} -> TTFT={ttft:.2f}s | total={total:.2f}s")`,
            output: `in= 500, out=200 -> TTFT=0.25s | total=4.25s\nin=4000, out=200 -> TTFT=2.00s | total=6.00s\nin= 500, out=800 -> TTFT=0.25s | total=16.25s`,
            explanation: 'Long prompts hurt **TTFT**; long answers dominate **total latency**.',
          },
        },
      ],
      useCases: [
        'Optimizing real-time voice or chat UIs where TTFT must stay under ~500 ms.',
      ],
      pitfalls: [
        'Optimizing prompt size when the real slowdown is generating 1,000 output tokens.',
      ],
      practice: [
        'Compute TTFT and total latency for a 2,000-token prompt generating 300 tokens at 60 tok/s decode.',
      ],
    },
    'KV caching': {
      overview:
        'Without **KV caching**, generating token #100 would recompute keys and values for tokens #1–#99 all over again. A KV cache stores past **Key** and **Value** tensors in GPU memory so each new decode step computes only **one new token**.',
      subtopics: [
        {
          title: '1. Estimating KV Cache Memory Usage',
          body:
            'Memory grows linearly with `batch_size × seq_len × layers × kv_heads × head_dim`. That is why modern models use **Grouped-Query Attention (GQA)** to shrink KV cache size by 4×–8×.',
          code: {
            title: 'Toy KV cache size estimator (in GB)',
            language: 'python',
            code: `def kv_cache_gb(batch: int, seq_len: int, layers: int, kv_heads: int, head_dim: int, bytes_per_elem: int = 2) -> float:
    # Factor of 2 for K and V tensors
    total_bytes = 2 * batch * seq_len * layers * kv_heads * head_dim * bytes_per_elem
    return round(total_bytes / (1024 ** 3), 2)

print("1 user, 4k ctx:", kv_cache_gb(1, 4096, 32, 8, 128), "GB")
print("16 users, 8k ctx:", kv_cache_gb(16, 8192, 32, 8, 128), "GB")`,
            output: `1 user, 4k ctx: 0.5 GB\n16 users, 8k ctx: 16.0 GB`,
            explanation: 'Long contexts combined with high concurrency quickly consume GPU VRAM via the KV cache.',
          },
        },
      ],
      useCases: [
        'Understanding prefix caching / prompt caching savings in modern LLM APIs.',
      ],
      pitfalls: [
        'Placing dynamic timestamps at the *start* of a system prompt—breaks prefix/KV cache reuse!',
      ],
      practice: [
        'Check how KV cache memory changes when doubling `seq_len` from `8192` to `16384`.',
      ],
    },
  },
  'M1.6': {
    'Temperature, top-p, top-k & penalties': {
      overview:
        'Sampling parameters reshape the model\'s probability distribution **before** picking the next token. **Temperature** controls flatness/sharpness, **top-k** keeps only the `k` likeliest tokens, and **top-p (nucleus sampling)** keeps the smallest set whose probabilities sum to `p`.',
      summaryTable: {
        headers: ['Task Type', 'Recommended Temperature', 'Top-p', 'Goal'],
        rows: [
          ['JSON extraction / SQL / routing', '`0.0`', '`1.0`', 'Deterministic, repeatable output'],
          ['RAG Q&A / summarization', '`0.0 – 0.2`', '`0.9`', 'Faithful to source facts'],
          ['Brainstorming / creative copy', '`0.7 – 1.0`', '`0.9 – 0.95`', 'Diverse phrasing & ideas'],
        ],
      },
      subtopics: [
        {
          title: '1. Visualizing Temperature on Token Probabilities',
          body:
            'Lower temperature divides logits by a small number, making differences larger (**sharper peak**). Higher temperature flattens the distribution so rarer tokens get picked more often.',
          code: {
            title: 'Effect of temperature on softmax probabilities',
            language: 'python',
            code: `import math

def softmax_temp(logits: list[float], temp: float) -> list[float]:
    scaled = [v / temp for v in logits]
    peak = max(scaled)
    exps = [math.exp(v - peak) for v in scaled]
    s = sum(exps)
    return [round(e / s, 3) for e in exps]

logits = [2.5, 1.5, 0.5]
for t in [0.2, 0.7, 1.0, 1.5]:
    print(f"temp={t:.1f} -> {softmax_temp(logits, t)}")`,
            output: `temp=0.2 -> [0.993, 0.007, 0.0]\ntemp=0.7 -> [0.771, 0.185, 0.044]\ntemp=1.0 -> [0.665, 0.245, 0.09]\ntemp=1.5 -> [0.54, 0.277, 0.183]`,
            explanation: 'At `temp=0.2`, token 0 wins 99.3% of the time. At `temp=1.5`, the distribution spreads widely.',
          },
        },
      ],
      useCases: [
        'Setting low temperature for structured outputs/evals and higher temperature for creative variation.',
      ],
      pitfalls: [
        'Thinking `temperature=0` guarantees 100% bit-for-bit identical outputs across cloud GPU batches (floating-point non-determinism still occurs).',
        'Combining extreme `temperature` + low `top_p` at the same time—usually tune one or the other.',
      ],
      practice: [
        'Run the snippet with `temp=0.1` and `temp=2.0` to observe how probability mass shifts.',
      ],
    },
  },
};
