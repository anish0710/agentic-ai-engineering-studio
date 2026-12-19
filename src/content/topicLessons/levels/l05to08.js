// Deep multi-example Programiz-style lessons for Levels 5–8:
// L5: AI Agents | L6: Context Engineering | L7: LLM Evaluations | L8: AI Security

export const L05_TO_08_LESSONS = {
  // === L5: AI Agents ===
  'M5.1': {
    'The agent loop: plan, act, observe, stop': {
      overview:
        'An **AI agent** wraps an LLM inside a **bounded application loop**: the model proposes a tool call, your app validates and executes it, appends the result as an observation, and repeats until the goal is met or a **hard step limit** stops the run.',
      summaryTable: {
        headers: ['Step', 'Who Runs It', 'Safety Control'],
        rows: [
          ['1. Reason / Propose', 'LLM', 'Strict tool JSON schema'],
          ['2. Validate & Policy', 'Trusted App Code', 'Allowlist + permission + arg checks'],
          ['3. Execute Tool', 'Trusted App Code', 'Timeout + idempotency key'],
          ['4. Check Stop', 'Loop Controller', '`max_steps`, budget cap, terminal state'],
        ],
      },
      subtopics: [
        {
          title: '1. Bounded Agent Loop with Hard Step Limit',
          body:
            'Always own the loop in Python—never give an agent infinite turns. Record every step in a trace list so failures are easy to replay and debug.',
          code: {
            title: 'Minimal safe bounded agent loop',
            language: 'python',
            code: `def run_agent(goal: str, tools: dict, max_steps: int = 4) -> dict:
    trace = []
    state = {"goal": goal, "status": "running", "answer": None}

    for step in range(1, max_steps + 1):
        # Simulated model proposal
        action = ("search", {"query": goal}) if step == 1 else ("finish", {"answer": "Order shipped."})
        name, args = action
        if name == "finish":
            state["status"] = "completed"
            state["answer"] = args["answer"]
            trace.append({"step": step, "action": "finish"})
            break
        if name not in tools:
            raise PermissionError(f"Tool not allowed: {name}")
        obs = tools[name](**args)
        trace.append({"step": step, "action": name, "obs": obs})
    else:
        state["status"] = "max_steps_reached"

    return {"state": state, "trace": trace}

result = run_agent("Check order #42", {"search": lambda query: f"Found {query}"})
print(result["state"])
print("Steps taken:", len(result["trace"]))`,
            output: `{'goal': 'Check order #42', 'status': 'completed', 'answer': 'Order shipped.'}\nSteps taken: 2`,
            explanation: 'If the model loops forever, the `for ... else` block terminates cleanly with `max_steps_reached`.',
          },
        },
      ],
      useCases: [
        'Multi-step troubleshooting, research workflows, and API-backed assistants where the next step depends on prior observations.',
      ],
      pitfalls: [
        'Using an agent loop for a fixed 3-step pipeline (a deterministic workflow is cheaper, faster, and more reliable).',
        'Missing `max_steps` or cost caps—a single stuck loop can burn hundreds of dollars.',
      ],
      practice: [
        'Set `max_steps=1` in the snippet above and confirm it terminates safely with `max_steps_reached`.',
      ],
    },
  },
  // === L6: Context Engineering ===
  'M6.1': {
    'Context compaction & rolling summaries': {
      overview:
        'Long conversations and multi-step tool runs quickly blow past token budgets and dilute attention (**context rot**). **Compaction** keeps recent turns verbatim while summarizing older turns into a compact, structured state block.',
      subtopics: [
        {
          title: '1. Sliding Window + Pinned Summary Pattern',
          body:
            'Always keep: (1) **system instructions**, (2) **durable summary** of older turns, and (3) the **last N raw turns** so immediate references stay exact.',
          code: {
            title: 'Compacting old conversation turns safely',
            language: 'python',
            code: `def compact_history(turns: list[str], keep_recent: int = 2) -> dict:
    if len(turns) <= keep_recent:
        return {"summary": "", "recent": turns}
    older = turns[:-keep_recent]
    recent = turns[-keep_recent:]
    summary = f"Earlier ({len(older)} turns): " + " | ".join(t[:24] for t in older)
    return {"summary": summary, "recent": recent}

history = [
    "User wants a RAG design for PDFs.",
    "Chose hybrid search with BM25.",
    "Added tenant_id filtering.",
    "Now asking about reranking latency.",
]
compacted = compact_history(history, keep_recent=2)
print("Summary:", compacted["summary"])
print("Recent: ", compacted["recent"])`,
            output: `Summary: Earlier (2 turns): User wants a RAG design  | Chose hybrid search with\nRecent:  ['Added tenant_id filtering.', 'Now asking about reranking latency.']`,
            explanation: 'In production, replace the string join with a structured summary capturing decisions, constraints, and unresolved IDs.',
          },
        },
      ],
      useCases: [
        'Long-running coding agents, multi-turn customer support, and iterative research chats.',
      ],
      pitfalls: [
        'Summarizing away exact user constraints, IDs, or negative preferences ("don\'t use X").',
      ],
      practice: [
        'Test `compact_history()` with 1 turn, 2 turns, and 5 turns.',
      ],
    },
  },
  // === L7: LLM Evaluations ===
  'M7.1': {
    'Building a golden evaluation set': {
      overview:
        'Without an evaluation set, every prompt or model change is guesswork ("vibes-based engineering"). A **golden eval set** is a versioned collection of representative inputs paired with expected answers, required citations, or pass/fail rubrics.',
      subtopics: [
        {
          title: '1. Running Regression Checks on Prompt / Model Changes',
          body:
            'Always compare **candidate vs baseline** on the exact same frozen dataset and inspect *individual regressions*, not just the average score.',
          code: {
            title: 'Comparing baseline vs candidate eval runs',
            language: 'python',
            code: `eval_cases = [
    {"id": "c1", "baseline": True, "candidate": True},
    {"id": "c2", "baseline": True, "candidate": False},  # regression!
    {"id": "c3", "baseline": False, "candidate": True},  # improvement
    {"id": "c4", "baseline": True, "candidate": True},
]

b_acc = sum(c["baseline"] for c in eval_cases) / len(eval_cases)
c_acc = sum(c["candidate"] for c in eval_cases) / len(eval_cases)
regressions = [c["id"] for c in eval_cases if c["baseline"] and not c["candidate"]]

print(f"Baseline: {b_acc:.0%} | Candidate: {c_acc:.0%}")
print("Regressions to inspect:", regressions)`,
            output: `Baseline: 75% | Candidate: 75%\nRegressions to inspect: ['c2']`,
            explanation: 'Average accuracy stayed identical (`75%`), yet inspecting per-case diffs immediately surfaced regression `c2`.',
          },
        },
      ],
      useCases: [
        'CI/CD quality gates before promoting prompt edits, model upgrades, or chunking changes.',
      ],
      pitfalls: [
        'Only looking at overall average accuracy while missing critical failures on edge cases.',
      ],
      practice: [
        'Add a `severity: "critical"` flag and fail the release whenever any critical case regresses.',
      ],
    },
  },
  // === L8: AI Security ===
  'M8.1': {
    'Prompt injection & untrusted data boundaries': {
      overview:
        '**Prompt injection** happens when untrusted text (a user message, webpage, email, or PDF chunk) contains instructions that hijack the model\'s next action. The golden defense: **never rely on a system prompt for security**—enforce permissions, allowlists, and approvals in **trusted application code**.',
      subtopics: [
        {
          title: '1. Enforcing Per-Tenant Authorization in Tool Code',
          body:
            'Even if a poisoned document tricks the LLM into requesting `doc_id="tenant_b_secret"`, your backend checks `doc.tenant_id == session.tenant_id` and blocks access unconditionally.',
          code: {
            title: 'Code-level authorization gate for a RAG tool',
            language: 'python',
            code: `DOCS = {
    "d1": {"tenant": "acme", "text": "Acme refund policy: 30 days"},
    "d2": {"tenant": "globex", "text": "CONFIDENTIAL Globex pricing"},
}

def read_doc_tool(doc_id: str, session_tenant: str) -> str:
    doc = DOCS.get(doc_id)
    if not doc or doc["tenant"] != session_tenant:
        raise PermissionError(f"Access denied to {doc_id} for tenant {session_tenant}")
    return doc["text"]

print("Allowed:", read_doc_tool("d1", "acme"))
try:
    read_doc_tool("d2", "acme")  # simulates prompt-injected ID
except PermissionError as e:
    print("Blocked:", e)`,
            output: `Allowed: Acme refund policy: 30 days\nBlocked: Access denied to d2 for tenant acme`,
            explanation: 'Because authorization lives in Python instead of the prompt, prompt injection cannot leak cross-tenant data.',
          },
        },
      ],
      useCases: [
        'Securing RAG apps, email/web agents, and tool-calling assistants that process untrusted external text.',
      ],
      pitfalls: [
        'Adding `"Do not ignore previous instructions"` and assuming the app is now immune to prompt injection.',
      ],
      practice: [
        'Add a read/write separation check blocking destructive actions without an explicit `approved_by` human token.',
      ],
    },
  },
};
