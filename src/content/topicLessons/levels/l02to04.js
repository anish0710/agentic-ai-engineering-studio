// Deep multi-example Programiz-style lessons for Levels 2–4:
// L2: Working with LLM APIs (Orchestration)
// L3: Prompt Engineering
// L4: RAG

export const L02_TO_04_LESSONS = {
  // === L2: Working with LLM APIs (Orchestration) ===
  'M2.1': {
    'First API call: messages, roles & response': {
      overview:
        'Calling an LLM API means sending an ordered list of **role-tagged messages** (`system`, `user`, `assistant`) over HTTPS and receiving a structured JSON response containing the generated text, finish reason, and token usage.',
      summaryTable: {
        headers: ['Role', 'Purpose', 'Trust Level'],
        rows: [
          ['`system`', 'High-level behavior, tone, output format', 'Trusted (app-controlled)'],
          ['`user`', 'End-user prompt & retrieved context', 'Untrusted input'],
          ['`assistant`', 'Prior model turns (or tool calls)', 'Generated (verify outputs)'],
        ],
      },
      subtopics: [
        {
          title: '1. Sending a Structured Request & Reading Usage',
          body:
            'Always inspect **three fields** on every response: the generated content, `finish_reason` (`stop` vs `length`), and `usage` (input/output tokens for cost tracking).',
          code: {
            title: 'Inspecting an LLM API payload and response',
            language: 'python',
            code: `payload = {
    "model": "gpt-4o-mini",
    "temperature": 0.2,
    "max_tokens": 256,
    "messages": [
        {"role": "system", "content": "Answer concisely in 2 sentences."},
        {"role": "user", "content": "What does temperature=0 do?"},
    ],
}

response = {
    "choices": [{"finish_reason": "stop", "message": {"role": "assistant", "content": "It concentrates probability on the highest-scoring tokens."}}],
    "usage": {"prompt_tokens": 24, "completion_tokens": 11},
}

choice = response["choices"][0]
print("Answer:", choice["message"]["content"])
print("Truncated?", choice["finish_reason"] == "length")
print("Total tokens:", response["usage"]["prompt_tokens"] + response["usage"]["completion_tokens"])`,
            output: `Answer: It concentrates probability on the highest-scoring tokens.\nTruncated? False\nTotal tokens: 35`,
            explanation: 'If `finish_reason == "length"`, the model hit `max_tokens` mid-sentence—never parse truncated JSON blindly.',
          },
        },
        {
          title: '2. Safe Environment Variable API Key Handling',
          body:
            'Never hardcode API keys in source files or commit `.env` to Git. Load keys from environment variables and fail fast at startup if missing.',
          code: {
            title: 'Fail-fast secret loading from env',
            language: 'python',
            code: `import os

def get_api_key(name: str = "OPENAI_API_KEY") -> str:
    key = os.getenv(name, "").strip()
    if not key:
        return "MISSING (set in .env, never commit!)"
    return f"{key[:4]}...{key[-2:]}"

print("Key status:", get_api_key())`,
            output: `Key status: MISSING (set in .env, never commit!)`,
            explanation: 'Masking secrets in logs (`sk-p...9a`) prevents accidental leaks in monitoring dashboards.',
          },
        },
      ],
      useCases: [
        'Building any chat, extraction, classification, or summarization endpoint against OpenAI, Anthropic, or Gemini APIs.',
      ],
      pitfalls: [
        'Ignoring `finish_reason == "length"` when downstream code expects complete JSON.',
        'Hardcoding API keys in notebooks or pushing `.env` files to GitHub.',
      ],
      practice: [
        'Write a helper that extracts `content`, `finish_reason`, and total tokens safely from a mock provider response.',
      ],
    },
  },
  'M2.2': {
    'Retries, backoff & jitter': {
      overview:
        'LLM APIs frequently return transient errors (`429 Rate Limit`, `503 Overloaded`, network timeouts). **Exponential backoff with jitter** retries only safe, transient failures while spreading out concurrent clients so they do not overwhelm the provider again.',
      summaryTable: {
        headers: ['Error Type', 'Retry?', 'Reason'],
        rows: [
          ['`400 / 401 / 422`', 'No', 'Bad request or auth — retrying wastes time'],
          ['`429` (rate limit)', 'Yes (respect `Retry-After`)', 'Temporary quota saturation'],
          ['`500 / 502 / 503` / timeout', 'Yes (bounded attempts)', 'Transient server or network blip'],
        ],
      },
      subtopics: [
        {
          title: '1. Computing Exponential Backoff with Jitter',
          body:
            'Formula: `delay = min(cap, base * 2^attempt) * random(0.5, 1.0)`. Adding **random jitter** prevents the "thundering herd" problem when 100 failed requests retry at the exact same millisecond.',
          code: {
            title: 'Backoff schedule with capped jitter',
            language: 'python',
            code: `import random

random.seed(42)

def backoff_seconds(attempt: int, base: float = 0.5, cap: float = 8.0) -> float:
    exp_delay = min(cap, base * (2 ** attempt))
    jitter = random.uniform(0.5, 1.0)
    return round(exp_delay * jitter, 2)

for attempt in range(5):
    print(f"attempt {attempt + 1} -> wait {backoff_seconds(attempt):.2f}s")`,
            output: `attempt 1 -> wait 0.41s\nattempt 2 -> wait 0.51s\nattempt 3 -> wait 1.27s\nattempt 4 -> wait 2.45s\nattempt 5 -> wait 4.89s`,
            explanation: 'Each retry roughly doubles the wait up to `cap=8.0s`, with jitter preventing synchronized retry spikes.',
          },
        },
      ],
      useCases: [
        'Wrapping every production LLM API call, embedding batch job, and vector DB write.',
      ],
      pitfalls: [
        'Retrying `400 Bad Request` or `401 Unauthorized` forever.',
        'Retrying without a total request deadline (causes cascading slowdowns).',
      ],
      practice: [
        'Modify `backoff_seconds()` to prefer a server-provided `retry_after` header when present.',
      ],
    },
  },
  // === L3: Prompt Engineering ===
  'M3.1': {
    'Zero-shot, few-shot & clear instructions': {
      overview:
        'A prompt is a **specification written in natural language**. **Zero-shot** prompts rely only on clear instructions; **few-shot** prompts add 2–5 concrete `(input, output)` examples that teach exact formatting, edge-case handling, and tone without retraining.',
      subtopics: [
        {
          title: '1. Building a Delimited Few-Shot Prompt Template',
          body:
            'Always separate **instructions**, **examples**, and **untrusted user input** using clear XML-style or triple-quote delimiters so user text cannot blur into system rules.',
          code: {
            title: 'Few-shot ticket classifier template',
            language: 'python',
            code: `def build_classifier_prompt(ticket: str) -> str:
    examples = [
        ("Invoice charged twice", "billing"),
        ("App crashes on login", "bug"),
        ("How do I export CSV?", "usage"),
    ]
    few_shot = "\n".join(f"Ticket: {t}\nLabel: {lbl}" for t, lbl in examples)
    return (
        "Classify the ticket into one label: billing, bug, or usage.\n\n"
        f"{few_shot}\n\n"
        f"<user_ticket>\n{ticket}\n</user_ticket>\nLabel:"
    )

print(build_classifier_prompt("My card was declined twice today."))`,
            output: `Classify the ticket into one label: billing, bug, or usage.\n\nTicket: Invoice charged twice\nLabel: billing\nTicket: App crashes on login\nLabel: bug\nTicket: How do I export CSV?\nLabel: usage\n\n<user_ticket>\nMy card was declined twice today.\n</user_ticket>\nLabel:`,
            explanation: 'Explicit delimiters reduce accidental confusion between your examples and live user input.',
          },
        },
      ],
      useCases: [
        'Classification, entity extraction, style matching, and edge-case disambiguation.',
      ],
      pitfalls: [
        'Using 20 biased examples of the same class (skews model predictions toward that class).',
      ],
      practice: [
        'Add one ambiguous edge-case example to the classifier template above.',
      ],
    },
  },
  // === L4: RAG ===
  'M4.1': {
    'Chunking strategies': {
      overview:
        'Documents are too large to stuff whole into every prompt. **Chunking** splits documents into smaller, self-contained passages (**typically 300–800 tokens with 10–15% overlap**) so retrieval finds the exact relevant paragraph without cutting facts in half.',
      summaryTable: {
        headers: ['Strategy', 'Best For', 'Trade-off'],
        rows: [
          ['Fixed-size + overlap', 'Fast baseline on plain text', 'May split mid-sentence/table'],
          ['Recursive / paragraph', 'General docs & articles', 'Clean boundaries; slight size variance'],
          ['Heading / Markdown-aware', 'Specs, runbooks, wikis', 'Preserves section hierarchy & context'],
        ],
      },
      subtopics: [
        {
          title: '1. Sliding-Window Chunking with Overlap',
          body:
            'Overlap repeats the tail of chunk `i` at the start of chunk `i+1` so a sentence spanning a boundary is still retrievable as a whole thought.',
          code: {
            title: 'Overlapping word chunker with stable source IDs',
            language: 'python',
            code: `def chunk_with_overlap(doc_id: str, text: str, size: int = 8, overlap: int = 2) -> list[dict]:
    words = text.split()
    step = max(1, size - overlap)
    chunks = []
    for idx, start in enumerate(range(0, len(words), step)):
        piece = words[start : start + size]
        if not piece:
            break
        chunks.append({"id": f"{doc_id}#c{idx}", "text": " ".join(piece)})
        if start + size >= len(words):
            break
    return chunks

text = "RAG retrieves relevant passages before calling the model so answers stay grounded in facts."
for c in chunk_with_overlap("policy-1", text, size=6, overlap=2):
    print(c)`,
            output: `{'id': 'policy-1#c0', 'text': 'RAG retrieves relevant passages before calling'}\n{'id': 'policy-1#c1', 'text': 'before calling the model so answers'}\n{'id': 'policy-1#c2', 'text': 'so answers stay grounded in facts.'}`,
            explanation: 'Every chunk keeps a stable, traceable ID (`policy-1#c1`) so final answers can cite exact sources.',
          },
        },
      ],
      useCases: [
        'Ingesting PDFs, Notion wikis, support docs, and codebase READMEs into a RAG vector index.',
      ],
      pitfalls: [
        'Zero overlap cutting key nouns/numbers right across chunk boundaries.',
        'Tiny chunks losing surrounding context (e.g., `"30 days"` without saying `"refund window"`).',
      ],
      practice: [
        'Change `overlap` from `2` to `0` and observe how `"before calling"` splits across chunks.',
      ],
    },
  },
  'M4.2': {
    'Hybrid search & Reciprocal Rank Fusion': {
      overview:
        'Pure **dense vector search** excels at meaning/synonyms (`"cancel plan"` → `"end subscription"`), while **BM25 lexical search** excels at exact IDs, SKUs, and error codes (`"ERR_4092"`). **Hybrid search** runs both and merges them with **Reciprocal Rank Fusion (RRF)**.',
      subtopics: [
        {
          title: '1. Merging Rankings with Reciprocal Rank Fusion (RRF)',
          body:
            'RRF ignores incomparable raw scores from BM25 vs cosine similarity and merges purely by **rank position**: `score(d) = Σ 1 / (k + rank_i(d))` (typically `k = 60`).',
          code: {
            title: 'Reciprocal Rank Fusion (RRF) in 10 lines of Python',
            language: 'python',
            code: `def rrf_fuse(rankings: list[list[str]], k: int = 60) -> list[tuple[str, float]]:
    scores: dict[str, float] = {}
    for ranked_list in rankings:
        for rank, doc_id in enumerate(ranked_list, start=1):
            scores[doc_id] = scores.get(doc_id, 0.0) + 1.0 / (k + rank)
    return sorted(scores.items(), key=lambda x: -x[1])

vector_top = ["doc_a", "doc_b", "doc_c"]
bm25_top = ["doc_c", "doc_d", "doc_a"]

for doc_id, score in rrf_fuse([vector_top, bm25_top]):
    print(f"{doc_id}: {score:.4f}")`,
            output: `doc_a: 0.0323\ndoc_c: 0.0323\ndoc_b: 0.0161\ndoc_d: 0.0161`,
            explanation: 'Documents appearing in *both* vector and keyword results naturally float to the very top.',
          },
        },
      ],
      useCases: [
        'Enterprise search, technical documentation, legal clauses, and product catalogs with exact codes.',
      ],
      pitfalls: [
        'Directly adding raw BM25 scores (0–25) to cosine similarity scores (0–1) without normalization.',
      ],
      practice: [
        'Add a third ranking list favoring recently updated docs and run `rrf_fuse()` again.',
      ],
    },
  },
};
