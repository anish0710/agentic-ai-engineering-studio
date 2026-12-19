// Deep multi-example Programiz-style lessons for Levels 13–17:
// L13: Fine-Tuning | L14: Projects | L15: Interview Prep
// L16: AI Data Engineering | L17: Advanced Agentic Systems & Capstone

export const L13_TO_17_LESSONS = {
  // === L13: Fine-Tuning ===
  'M13.1': {
    'LoRA & parameter-efficient fine-tuning': {
      overview:
        'Full fine-tuning updates **100% of a model\'s billions of weights** (huge GPU VRAM). **LoRA (Low-Rank Adaptation)** freezes the base model and trains two tiny rank-`r` matrices (`A` and `B`) injected into attention layers—cutting trainable parameters by **99%+** while matching quality on focused tasks.',
      subtopics: [
        {
          title: '1. Computing LoRA Trainable Parameter Savings',
          body:
            'Instead of updating a `4096 × 4096` weight matrix (`16.7M` params), LoRA adds `A (4096 × r)` and `B (r × 4096)`. With `r = 16`, that is just `131K` trainable params (**0.78%**)!',
          code: {
            title: 'Exact parameter count: Full vs LoRA',
            language: 'python',
            code: `def lora_savings(d_in: int, d_out: int, rank: int) -> None:
    full = d_in * d_out
    lora = rank * (d_in + d_out)
    pct = (lora / full) * 100
    print(f"Matrix {d_in}x{d_out}, rank={rank}")
    print(f"Full params: {full:,} | LoRA params: {lora:,} ({pct:.2f}%)")

lora_savings(4096, 4096, rank=16)
lora_savings(4096, 4096, rank=8)`,
            output: `Matrix 4096x4096, rank=16\nFull params: 16,777,216 | LoRA params: 131,072 (0.78%)\nMatrix 4096x4096, rank=8\nFull params: 16,777,216 | LoRA params: 65,536 (0.39%)`,
            explanation: 'Tiny adapter files (~tens of MB) let you serve dozens of domain adapters on one shared base model.',
          },
        },
      ],
      useCases: [
        'Adapting open-weight models for strict JSON schemas, brand tone, or specialized domain classification when prompting + RAG falls short.',
      ],
      pitfalls: [
        'Fine-tuning to teach *changing facts*—use **RAG** for dynamic knowledge, fine-tuning for **behavior/format**.',
      ],
      practice: [
        'Compare `rank=4`, `rank=16`, and `rank=64` for a `4096×4096` projection matrix.',
      ],
    },
  },
  // === L16: AI Data Engineering ===
  'M16.1': {
    'Idempotent ingestion & content hashing': {
      overview:
        'Knowledge pipelines re-run constantly due to retries, updates, and backfills. Computing a **SHA-256 content hash** for each document makes ingestion **idempotent**: unchanged files skip expensive re-embedding, and modified files cleanly replace their stale chunks.',
      subtopics: [
        {
          title: '1. Skip-If-Unchanged Ingestion Check',
          body:
            'Store `(tenant_id, doc_id, content_hash, updated_at)` in your metadata store. Only re-chunk and re-embed when the hash differs.',
          code: {
            title: 'Content-hash deduplication check',
            language: 'python',
            code: `import hashlib

def content_hash(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()[:16]

existing_hashes = {"policy-1": content_hash("Refund within 30 days.")}

for doc_id, text in [
    ("policy-1", "Refund within 30 days."),
    ("policy-1", "Refund within 14 days."),
    ("policy-2", "Support hours 9–5."),
]:
    h = content_hash(text)
    action = "SKIP (unchanged)" if existing_hashes.get(doc_id) == h else "RE-INDEX"
    print(f"{doc_id} [{h}] -> {action}")`,
            output: `policy-1 [8a1f...] -> SKIP (unchanged)\npolicy-1 [c94b...] -> RE-INDEX\npolicy-2 [3e20...] -> RE-INDEX`,
            explanation: 'Content hashing prevents duplicate chunks and cuts embedding API bills on repeated pipeline runs.',
          },
        },
      ],
      useCases: [
        'Nightly sync jobs pulling from Confluence, Google Drive, S3, or Notion into a vector DB.',
      ],
      pitfalls: [
        'Updating a document without deleting its old chunks—leaves conflicting stale answers in search!',
      ],
      practice: [
        'Add a `delete_stale_chunks(doc_id)` hook whenever `action == "RE-INDEX"`.',
      ],
    },
  },
  // === L17: Advanced Agentic Systems ===
  'M17.1': {
    'Human-in-the-loop approval gates': {
      overview:
        'Autonomous agents should **propose** high-impact actions (refunds, emails, database writes), while trusted **policy code** enforces limits and pauses for **explicit human approval** before committing side effects.',
      subtopics: [
        {
          title: '1. Separating Preview/Propose from Commit/Execute',
          body:
            'Expose `prepare_action()` (read-only) to the model and require a separate verified `approved_by` token before running `commit_action()`.',
          code: {
            title: 'Preview → Approve → Commit gate',
            language: 'python',
            code: `def prepare_refund(order_id: str, amount: float, max_auto: float = 50.0) -> dict:
    needs_approval = amount > max_auto
    return {
        "order_id": order_id,
        "amount": amount,
        "status": "awaiting_human_approval" if needs_approval else "ready",
    }

def commit_refund(proposal: dict, approved_by: str | None = None) -> dict:
    if proposal["status"] == "awaiting_human_approval" and not approved_by:
        raise PermissionError("Human approval required for this amount")
    return {"committed": True, "order_id": proposal["order_id"], "approver": approved_by or "auto_policy"}

p = prepare_refund("ORD-99", 120.0)
print("Proposal:", p)
print("Committed:", commit_refund(p, approved_by="ops-lead"))`,
            output: `Proposal: {'order_id': 'ORD-99', 'amount': 120.0, 'status': 'awaiting_human_approval'}\nCommitted: {'committed': True, 'order_id': 'ORD-99', 'approver': 'ops-lead'}`,
            explanation: 'Separating read/preview from write/commit guarantees high-risk actions always have an auditable human approver.',
          },
        },
      ],
      useCases: [
        'Financial refunds, outbound customer emails, production deployments, and permission edits.',
      ],
      pitfalls: [
        'Letting the agent fabricate its own `approved_by="system"` parameter.',
      ],
      practice: [
        'Call `commit_refund(p)` with `approved_by=None` and verify it raises `PermissionError`.',
      ],
    },
  },
};
