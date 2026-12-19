// Hand-authored Programiz-style deep lessons for Level 1 (LLM 101): M1.7 – M1.S3

export const L01_APPLIED_LESSONS = {
  'M1.7': {
    'Test-time compute & thinking budgets': {
      overview:
        'Traditional LLMs spend roughly the **same compute per token** regardless of whether a question is easy or hard. **Reasoning models** trade extra **test-time compute** (hidden chain-of-thought tokens) for higher accuracy on complex multi-step problems like math, coding, and debugging.',
      summaryTable: {
        headers: ['Task Difficulty', 'Standard Model', 'Reasoning Model', 'Best Choice'],
        rows: [
          ['Simple classification / extraction', 'Fast & cheap, accurate', 'Overkill & slow', 'Standard small model'],
          ['Multi-step math / logic / planning', 'May jump to wrong answer', 'Plans, verifies, self-corrects', 'Reasoning model'],
          ['Interactive voice / autocomplete', 'Low TTFT (<500ms)', 'Hidden thinking hurts TTFT', 'Standard fast model'],
        ],
      },
      subtopics: [
        {
          title: '1. Accounting for Hidden Reasoning Tokens in Cost & Budgets',
          body:
            'Hidden thinking tokens are **billed as output tokens** even though users never see them. Always set an explicit **reasoning effort / thinking budget** and account for it when estimating spend and `max_tokens`.',
          code: {
            title: 'Comparing total output billing with hidden reasoning tokens',
            language: 'python',
            code: `def call_cost(in_tok: int, hidden_think_tok: int, visible_out_tok: int, in_rate=2.0, out_rate=8.0) -> float:
    billed_out = hidden_think_tok + visible_out_tok
    return round((in_tok * in_rate + billed_out * out_rate) / 1_000_000, 5)

std = call_cost(in_tok=1000, hidden_think_tok=0, visible_out_tok=250)
rsn = call_cost(in_tok=1000, hidden_think_tok=2400, visible_out_tok=250)
print(f"Standard: \${std}/req | Reasoning (2.4k think): \${rsn}/req ({rsn/std:.1f}x)")`,
            output: `Standard: \$0.004/req | Reasoning (2.4k think): \$0.0232/req (5.8x)`,
            explanation: 'Routing only hard queries to a reasoning model saves 5×–10× on cost and latency.',
          },
        },
      ],
      useCases: [
        'Multi-step code generation, architecture analysis, SQL debugging, and complex compliance checks.',
      ],
      pitfalls: [
        'Setting `max_output_tokens` too low—hidden thinking can consume the entire budget and return an empty visible answer!',
        'Over-specifying step-by-step CoT instructions when prompting modern reasoning models (keep instructions goal-focused).',
      ],
      practice: [
        'Design a simple router rule that sends short extraction queries to a fast model and multi-step debug queries to a reasoning model.',
      ],
    },
  },
  'M1.8': {
    'What occupies the context window': {
      overview:
        'The **context window** is the model\'s finite working memory for a single request. **Everything** competes for the same token budget: system prompt, tool definitions, conversation history, retrieved documents, user message, and reserved output tokens.',
      subtopics: [
        {
          title: '1. Computing Remaining Token Budget Safely',
          body:
            'Always reserve space for **output tokens** first, then subtract fixed overhead (system prompt + tool schemas). Whatever remains is your budget for retrieved evidence and chat history.',
          code: {
            title: 'Context window budget allocator',
            language: 'python',
            code: `def available_for_rag(
    window: int,
    system_tok: int,
    tools_tok: int,
    history_tok: int,
    output_reserve: int,
) -> int:
    remaining = window - (system_tok + tools_tok + history_tok + output_reserve)
    return max(0, remaining)

budget = available_for_rag(
    window=16_000,
    system_tok=600,
    tools_tok=1_400,
    history_tok=3_000,
    output_reserve=2_000,
)
print("Available for retrieved docs:", budget, "tokens")`,
            output: `Available for retrieved docs: 9000 tokens`,
            explanation: 'Explicit budget math prevents silent truncation of the user question or system instructions.',
          },
        },
      ],
      useCases: [
        'Preventing silent prompt overflows in RAG pipelines and multi-turn agents.',
      ],
      pitfalls: [
        'Filling a 128k context window with noisy low-relevance docs ("context rot" / lost-in-the-middle degradation).',
        'Confusing context window (temporary per-call input) with long-term database memory or model weights.',
      ],
      practice: [
        'Recompute the available RAG budget if `tools_tok` grows from `1,400` to `4,500` tokens.',
      ],
    },
  },
  'M1.9': {
    'Why hallucination happens': {
      overview:
        'Hallucination is not a weird bug—it is a natural consequence of **next-token probability maximization**. When a model lacks grounded facts, it still generates the most *plausible-sounding* continuation because pretraining rewards fluent guesses over saying "I don\'t know."',
      summaryTable: {
        headers: ['Hallucination Type', 'Example', 'Primary Mitigation'],
        rows: [
          ['Factual / Parametric', 'Invents a fake API method or paper date', 'RAG grounding + live docs'],
          ['Context Faithfulness', 'Contradicts the passage just retrieved', 'Citations + groundedness eval'],
          ['Tool / Schema', 'Passes nonexistent ID or invalid parameter', 'Strict JSON schema + validation'],
        ],
      },
      subtopics: [
        {
          title: '1. Verifying Grounded Citations in Code',
          body:
            'Never trust a citation just because the LLM printed `[doc-9]`. Verify in application code that every cited ID actually existed in the retrieved context.',
          code: {
            title: 'Deterministic citation verifier',
            language: 'python',
            code: `def check_citations(cited_ids: list[str], retrieved_ids: set[str]) -> dict:
    invalid = [cid for cid in cited_ids if cid not in retrieved_ids]
    return {"valid": len(invalid) == 0, "hallucinated_ids": invalid}

print(check_citations(["doc-1", "doc-3"], {"doc-1", "doc-2", "doc-3"}))
print(check_citations(["doc-1", "doc-9"], {"doc-1", "doc-2", "doc-3"}))`,
            output: `{'valid': True, 'hallucinated_ids': []}\n{'valid': False, 'hallucinated_ids': ['doc-9']}`,
            explanation: 'A 4-line deterministic check catches fabricated citations before they reach the user.',
          },
        },
      ],
      useCases: [
        'Designing trustworthy RAG apps with explicit "I don\'t know" fallbacks and verified citations.',
      ],
      pitfalls: [
        'Asking the model "Are you sure?" and treating a confident "Yes!" as proof of accuracy.',
      ],
      practice: [
        'Add a check verifying `cited_ids` is non-empty when answering policy questions.',
      ],
    },
  },
  'M1.10': {
    'Closed and API models': {
      overview:
        'Closed/API models (like GPT, Claude, Gemini) are accessed over HTTPS without managing GPUs. Open-weight models (like Llama, Qwen, Mistral) publish downloadable weights you can self-host or run on managed inference providers.',
      summaryTable: {
        headers: ['Factor', 'Closed / API Models', 'Open-Weight Models'],
        rows: [
          ['Setup & ops', 'Instant API key; zero GPU ops', 'Self-hosting or managed host'],
          ['Frontier quality', 'Usually highest out of the box', 'Competitive on focused tasks'],
          ['Data residency / control', 'Vendor policy & region tiers', 'Full control inside your VPC'],
          ['Model deprecation', 'Aliases/versions retire over time', 'Weights stay frozen forever'],
        ],
      },
      subtopics: [
        {
          title: '1. Pinning Exact Model Snapshots',
          body:
            'Always pin immutable version strings (e.g., dated snapshot IDs) in production configs so silent vendor updates do not shift your eval scores or JSON formats overnight.',
          code: {
            title: 'Environment-based model config pinning',
            language: 'python',
            code: `MODEL_CONFIG = {
    "chat_default": {"provider": "openai", "model": "gpt-4o-mini-2024-07-18", "timeout_s": 15},
    "fallback": {"provider": "anthropic", "model": "claude-3-5-haiku-20241022", "timeout_s": 20},
}
print("Primary:", MODEL_CONFIG["chat_default"]["model"])
print("Fallback:", MODEL_CONFIG["fallback"]["model"])`,
            output: `Primary: gpt-4o-mini-2024-07-18\nFallback: claude-3-5-haiku-20241022`,
            explanation: 'Separating model IDs into config makes upgrades, A/B evals, and rollbacks a 1-line change.',
          },
        },
      ],
      useCases: [
        'Making build-vs-buy and privacy/residency decisions for enterprise AI apps.',
      ],
      pitfalls: [
        'Hardcoding moving aliases like `"latest"` in production and forgetting deprecation timelines.',
      ],
      practice: [
        'Compare one closed API model and one open-weight model on privacy, ops burden, and unit cost for your use case.',
      ],
    },
  },
  'M1.11': {
    'Why rank does not transfer': {
      overview:
        'Public leaderboards measure **average performance on generic tasks**—not *your* domain, *your* prompt template, *your* languages, or *your* latency budget. A model ranked #1 on a general arena can easily lose to a smaller model on your invoice-extraction task.',
      subtopics: [
        {
          title: '1. Building a Task-Specific Shortlist Filter',
          body:
            'Use public benchmarks only to build a **shortlist of 2–4 candidates**, then run your **own golden evaluation set** to pick the winner.',
          code: {
            title: 'Filtering model candidates by hard product constraints',
            language: 'python',
            code: `candidates = [
    {"name": "model-xl", "eval_acc": 0.94, "p95_ms": 2100, "cost_per_1k": 1.80},
    {"name": "model-md", "eval_acc": 0.91, "p95_ms": 620, "cost_per_1k": 0.35},
    {"name": "model-sm", "eval_acc": 0.82, "p95_ms": 210, "cost_per_1k": 0.08},
]

eligible = [
    m for m in candidates
    if m["eval_acc"] >= 0.90 and m["p95_ms"] <= 1000 and m["cost_per_1k"] <= 0.50
]
print("Winner:", [m["name"] for m in eligible])`,
            output: `Winner: ['model-md']`,
            explanation: '`model-xl` wins on raw accuracy, yet violates latency and cost limits—making `model-md` the right production choice.',
          },
        },
      ],
      useCases: [
        'Justifying model selection decisions clearly in design reviews and interviews.',
      ],
      pitfalls: [
        'Benchmark contamination (test questions leaked into training data) inflating published scores.',
      ],
      practice: [
        'Define 3 hard constraints (min accuracy, max latency, max cost) for your own app.',
      ],
    },
  },
  'M1.12': {
    'Eight dimensions for model choice': {
      overview:
        'Selecting an LLM is an engineering trade-off across **8 dimensions**: capability, quality on your evals, latency, cost, context length, modalities, privacy/deployment, and product features (structured outputs, tool calling, caching).',
      subtopics: [
        {
          title: '1. Weighted Model Scorecard',
          body:
            'Score your shortlisted models on the dimensions that actually matter for the product rather than chasing the biggest headline model.',
          code: {
            title: 'Simple weighted model scorecard',
            language: 'python',
            code: `weights = {"quality": 0.4, "latency": 0.25, "cost": 0.25, "privacy": 0.1}
models = {
    "frontier": {"quality": 9.5, "latency": 6.0, "cost": 4.0, "privacy": 8.0},
    "balanced": {"quality": 8.8, "latency": 9.0, "cost": 9.0, "privacy": 8.0},
}

for name, scores in models.items():
    total = sum(scores[k] * weights[k] for k in weights)
    print(f"{name:10} -> weighted score = {total:.2f}")`,
            output: `frontier   -> weighted score = 7.10\nbalanced   -> weighted score = 8.82`,
            explanation: 'Making trade-offs explicit helps teams agree objectively on the right default model.',
          },
        },
      ],
      useCases: [
        'Structuring architecture reviews and choosing primary vs fallback models.',
      ],
      pitfalls: [
        'Defaulting every endpoint to the most expensive model when a small model hits 98% of the same quality.',
      ],
      practice: [
        'Change the weight of `quality` to `0.8` and see which model wins.',
      ],
    },
  },
  'M1.S1': {
    'Dot product & cosine similarity': {
      overview:
        'Vector search in RAG and attention inside Transformers both rely on **dot product** (`a · b`) and **cosine similarity** (measuring the angle between two vectors regardless of length, ranging from `-1` to `+1`).',
      subtopics: [
        {
          title: '1. Ranking Documents by Cosine Similarity',
          body:
            'When embeddings are **L2-normalized** (`||v|| = 1`), cosine similarity equals the plain dot product—making bulk vector search super fast.',
          code: {
            title: 'Ranking candidate embeddings in NumPy',
            language: 'python',
            code: `import numpy as np

def cosine_sim(a: np.ndarray, b: np.ndarray) -> float:
    return float(np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b)))

query = np.array([1.0, 0.8, 0.0])
docs = {
    "doc_rag": np.array([0.9, 0.75, 0.05]),
    "doc_sql": np.array([0.0, 0.1, 1.0]),
}
ranked = sorted(docs.items(), key=lambda kv: -cosine_sim(query, kv[1]))
for name, vec in ranked:
    print(f"{name}: {cosine_sim(query, vec):.3f}")`,
            output: `doc_rag: 0.998\ndoc_sql: 0.062`,
            explanation: '`doc_rag` points in almost the same direction as `query`, so it ranks first cleanly.',
          },
        },
      ],
      useCases: [
        'Semantic search, RAG retrieval, clustering, and duplicate detection.',
      ],
      pitfalls: [
        'Dividing by zero when comparing an all-zero vector—always guard against `norm == 0`.',
      ],
      practice: [
        'Normalize both `query` and `doc_rag` to unit length and confirm `np.dot()` equals `cosine_sim()`.',
      ],
    },
  },
  'M1.S2': {
    'Cross-entropy, log-likelihood & perplexity': {
      overview:
        'LLMs are trained by minimizing **cross-entropy loss**: the negative log of the probability assigned to the true next token. **Perplexity** is `exp(avg_cross_entropy)`—intuitively, "how many equally likely words was the model choosing between?"',
      subtopics: [
        {
          title: '1. Computing Cross-Entropy Loss & Perplexity',
          body:
            'A confident correct prediction (`p = 0.9`) gives tiny loss (`0.105`). A bad surprise (`p = 0.01`) gives huge loss (`4.605`)—strongly pushing weights to fix the mistake.',
          code: {
            title: 'Cross-entropy and perplexity from predicted probabilities',
            language: 'python',
            code: `import math

true_token_probs = [0.85, 0.60, 0.90, 0.50]
losses = [-math.log(p) for p in true_token_probs]
avg_loss = sum(losses) / len(losses)
perplexity = math.exp(avg_loss)

print("Per-token losses:", [round(l, 3) for l in losses])
print(f"Avg cross-entropy: {avg_loss:.3f}")
print(f"Perplexity: {perplexity:.2f}")`,
            output: `Per-token losses: [0.163, 0.511, 0.105, 0.693]\nAvg cross-entropy: 0.368\nPerplexity: 1.44`,
            explanation: 'Lower loss and lower perplexity mean the model is better at predicting the validation text.',
          },
        },
      ],
      useCases: [
        'Monitoring pretraining/fine-tuning validation loss curves.',
      ],
      pitfalls: [
        'Comparing perplexity across models with **different tokenizers**—vocab size changes the numbers!',
      ],
      practice: [
        'Replace one probability with `0.05` and see how sharply loss and perplexity jump.',
      ],
    },
  },
  'M1.S3': {
    'Building a tiny GPT in PyTorch': {
      overview:
        'Every modern decoder-only LLM stacks the exact same block: **Token + Position Embeddings → Causal Self-Attention → LayerNorm → MLP → Residual Connection → Linear Head**. Building a tiny version demystifies the entire architecture.',
      subtopics: [
        {
          title: '1. Minimal Residual Transformer Block',
          body:
            'Residual connections (`x + sublayer(x)`) let gradients flow smoothly through dozens of stacked layers without vanishing.',
          code: {
            title: 'Minimal PyTorch decoder block',
            language: 'python',
            code: `import torch
import torch.nn as nn

class TinyBlock(nn.Module):
    def __init__(self, d_model: int = 32, n_heads: int = 4):
        super().__init__()
        self.ln1 = nn.LayerNorm(d_model)
        self.attn = nn.MultiheadAttention(d_model, n_heads, batch_first=True)
        self.ln2 = nn.LayerNorm(d_model)
        self.mlp = nn.Sequential(nn.Linear(d_model, d_model * 4), nn.GELU(), nn.Linear(d_model * 4, d_model))

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        T = x.size(1)
        mask = torch.triu(torch.ones(T, T, dtype=torch.bool, device=x.device), diagonal=1)
        h = self.ln1(x)
        x = x + self.attn(h, h, h, attn_mask=mask, need_weights=False)[0]
        x = x + self.mlp(self.ln2(x))
        return x

x = torch.randn(2, 8, 32)  # (batch, seq_len, d_model)
out = TinyBlock()(x)
print("Input shape:", tuple(x.shape), "-> Output shape:", tuple(out.shape))`,
            output: `Input shape: (2, 8, 32) -> Output shape: (2, 8, 32)`,
            explanation: 'Because the block preserves tensor shape `(B, T, d_model)`, you can stack 6, 32, or 96 blocks cleanly.',
          },
        },
      ],
      useCases: [
        'Deepening intuition for KV caches, layer scaling, and fine-tuning targets (`q_proj`, `v_proj`).',
      ],
      pitfalls: [
        'Omitting the causal `attn_mask` during training—causes the model to cheat by peeking at future tokens!',
      ],
      practice: [
        'Stack 2 `TinyBlock` layers inside `nn.Sequential` and verify the output shape stays `(2, 8, 32)`.',
      ],
    },
  },
};
