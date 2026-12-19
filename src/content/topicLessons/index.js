import { M01_LESSONS_PART_1 } from './m01PythonPart1';
import { M01_LESSONS_PART_2 } from './m01PythonPart2';
import { L01_CORE_LESSONS } from './levels/l01Core';
import { L01_APPLIED_LESSONS } from './levels/l01Applied';
import { L02_TO_04_LESSONS } from './levels/l02to04';
import { L05_TO_08_LESSONS } from './levels/l05to08';
import { L09_TO_12_LESSONS } from './levels/l09to12';
import { L13_TO_17_LESSONS } from './levels/l13to17';

const M01_LESSONS = [...M01_LESSONS_PART_1, ...M01_LESSONS_PART_2];

// Module-indexed hand-authored deep lessons (L1–L17)
const LEVEL_LESSONS = {
  ...L01_CORE_LESSONS,
  ...L01_APPLIED_LESSONS,
  ...L02_TO_04_LESSONS,
  ...L05_TO_08_LESSONS,
  ...L09_TO_12_LESSONS,
  ...L13_TO_17_LESSONS,
};

function findAuthoredLesson(moduleId, topicTitle = '') {
  const byMod = LEVEL_LESSONS[moduleId];
  if (!byMod) return null;
  if (byMod[topicTitle]) return byMod[topicTitle];
  const lower = topicTitle.toLowerCase().trim();
  for (const [key, lesson] of Object.entries(byMod)) {
    if (key.toLowerCase().trim() === lower) return lesson;
  }
  return null;
}

function splitSentences(text = '') {
  const cleaned = String(text || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  return cleaned
    .split(/(?<=[.!?])\s+(?=[A-Z0-9`"'“])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function toBullets(text = '', maxItems = 4) {
  const parts = splitSentences(text);
  if (parts.length <= 1) return parts;
  return parts.slice(0, maxItems);
}

function detectSummaryTable(module, topic) {
  const text = `${topic.title || ''} ${topic.detail || ''} ${module.name || ''}`.toLowerCase();

  if (/git|branch|merge|commit|rebase|\.gitignore/.test(text)) {
    return {
      headers: ['Concept / Command', 'Purpose', 'Safety Note'],
      rows: [
        ['`git status` / `git diff`', 'Inspect uncommitted & staged changes', 'Always check before committing'],
        ['`git switch -c feat/...`', 'Isolate work on a new branch', 'Keep PRs small and focused'],
        ['`git commit -m "..."`', 'Record an immutable snapshot', 'Never commit secrets or `.env`'],
      ],
    };
  }
  if (/sql|database|postgres|index|join|transaction|migration/.test(text)) {
    return {
      headers: ['Layer', 'Responsibility', 'Key Check'],
      rows: [
        ['Schema & Constraints', 'Enforce types, keys, and uniqueness', 'Include `tenant_id` ownership'],
        ['Parameterized Query', 'Filter & join safely without injection', 'Never concatenate user strings'],
        ['Indexes & `EXPLAIN`', 'Speed up reads without bloated writes', 'Verify plan matches access order'],
      ],
    };
  }
  if (/http|api|fastapi|endpoint|rest|status code|retry|timeout|backoff|rate limit|idempotency/.test(text)) {
    return {
      headers: ['Status / Control', 'Meaning', 'Client Action'],
      rows: [
        ['`200 / 201`', 'Request succeeded', 'Validate response schema'],
        ['`400 / 422`', 'Invalid input payload', 'Fix input — do NOT retry'],
        ['`429 / 503`', 'Rate limit or transient outage', 'Retry with exponential backoff + jitter'],
        ['Timeout + Idempotency', 'Protects hanging calls & duplicates', 'Pass stable idempotency key on writes'],
      ],
    };
  }
  if (/retriev|rag|embedding|vector|bm25|chunk|rerank|citation/.test(text)) {
    return {
      headers: ['Pipeline Stage', 'Goal', 'Failure Mode to Watch'],
      rows: [
        ['1. Access Filter', 'Scope search to authorized tenant/user', 'Stale ACLs leaking private docs'],
        ['2. Hybrid Recall', 'Combine BM25 lexical + dense vector search', 'Missing exact IDs or synonyms'],
        ['3. Rerank & Cite', 'Promote best passages with stable source IDs', 'Hallucinated or ungrounded claims'],
      ],
    };
  }
  if (/agent|tool|mcp|workflow|orchestrat|handoff|state machine|multi.agent/.test(text)) {
    return {
      headers: ['Boundary', 'Owner', 'Guarantee'],
      rows: [
        ['Planning / Proposal', 'LLM (probabilistic)', 'Suggests next tool call or reply'],
        ['Validation & Policy', 'App code (deterministic)', 'Checks schema, permissions & limits'],
        ['Execution & Audit', 'Runtime harness', 'Caps steps, logs trace & handles timeouts'],
      ],
    };
  }
  if (/eval|benchmark|faithfulness|golden set|judge|regression|precision|recall/.test(text)) {
    return {
      headers: ['Dimension', 'What It Measures', 'Best Check'],
      rows: [
        ['Retrieval Recall', 'Did the right source appear in top-k?', 'Labeled golden query set'],
        ['Faithfulness', 'Does the answer stick to retrieved facts?', 'Groundedness check + human audit'],
        ['Latency & Cost', 'Operational feasibility at peak load', 'Track p95 latency & tokens/request'],
      ],
    };
  }
  if (/security|injection|jailbreak|privacy|permission|auth|sandbox|guardrail|red team/.test(text)) {
    return {
      headers: ['Layer', 'Trust Level', 'Enforcement Rule'],
      rows: [
        ['User & Retrieved Text', 'Untrusted data', 'Never treat as executable instructions'],
        ['Model Tool Arguments', 'Untrusted proposal', 'Validate schema, range & allowlist'],
        ['Auth & Data Access', 'Trusted app code', 'Enforce per-request permissions in code'],
      ],
    };
  }
  if (/context|token|memory|compress|compact|summariz|context window/.test(text)) {
    return {
      headers: ['Context Slot', 'Priority', 'Budget Strategy'],
      rows: [
        ['System rules & task', 'Highest (never truncate)', 'Keep crisp and versioned'],
        ['Recent turns / active state', 'High', 'Preserve exact question & tool outputs'],
        ['Evidence & older history', 'Managed dynamically', 'Rank top-k passages; compact old turns'],
      ],
    };
  }
  if (/observab|monitor|trace|logging|alert|telemetry|rollback|incident/.test(text)) {
    return {
      headers: ['Signal', 'What It Captures', 'Correlation Key'],
      rows: [
        ['Logs', 'Discrete events & safe error context', '`request_id` (redact PII/secrets)'],
        ['Metrics', 'Trends (error rate, p95 latency, cost)', 'Low-cardinality tags (model, route)'],
        ['Traces', 'End-to-end span across API → DB → LLM', '`trace_id` + prompt/index version'],
      ],
    };
  }
  if (/fine.tun|lora|adapter|distill|dpo|training data|rlhf/.test(text)) {
    return {
      headers: ['Step', 'Purpose', 'Verification Gate'],
      rows: [
        ['Baseline First', 'Measure prompting + RAG before training', 'Clear gap justifies adaptation cost'],
        ['Curated Splits', 'Train / val / held-out test with zero leakage', 'Match production prompt template'],
        ['Promote Safely', 'Compare quality, regressions, latency & cost', 'Keep rollback path to base model'],
      ],
    };
  }
  if (/docker|container|deploy|ci\/cd|kubernetes|release|rollout/.test(text)) {
    return {
      headers: ['Stage', 'Artifact / Control', 'Failure Prevented'],
      rows: [
        ['Build', 'Pinned lockfile + minimal non-root image', 'Works-on-my-machine drift'],
        ['Runtime', 'Injected secrets + readiness/health check', 'Broken traffic routing on startup'],
        ['Rollout', 'Canary / gradual shift + rollback trigger', 'Full outage on bad release'],
      ],
    };
  }
  if (/prompt|few.shot|chain.of.thought|structured output|json mode/.test(text)) {
    return {
      headers: ['Prompt Part', 'Role', 'Best Practice'],
      rows: [
        ['Instruction & Role', 'Defines the task clearly', 'Be specific and unambiguous'],
        ['Examples / Evidence', 'Grounds format and facts', 'Separate untrusted data with delimiters'],
        ['Output Schema', 'Constrains structure', 'Always validate returned JSON in code'],
      ],
    };
  }
  if (/linear algebra|vector|matrix|dot product|cosine|gradient|calculus|probability|bayes|softmax|statistics/.test(text)) {
    return {
      headers: ['Concept', 'Role in AI Systems', 'Common Check'],
      rows: [
        ['Vectors & Matrices', 'Represent embeddings, tokens, and weights', 'Verify shapes before multiplying'],
        ['Gradients / Loss', 'Direction to update parameters in training', 'Check numeric stability & LR'],
        ['Probability / Stats', 'Model uncertainty and compare eval runs', 'Check sample size & confidence intervals'],
      ],
    };
  }
  if (/big.o|complexity|algorithm|hash|heap|queue|stack|tree|graph|binary search|dynamic programming/.test(text)) {
    return {
      headers: ['Structure / Pattern', 'Typical Cost', 'Common AI Use'],
      rows: [
        ['Hash Map / Set (`dict`/`set`)', 'O(1) avg lookup', 'Deduplicating docs, caches, counts'],
        ['Heap (`heapq`)', 'O(n log k) top-k', 'Selecting top-k retrieved chunks'],
        ['Queue / Graph (BFS/DFS)', 'O(V + E)', 'Task pipelines & dependency workflows'],
      ],
    };
  }
  return null;
}

function buildPatternSnippet(module, topic) {
  const safeName = (topic.title || 'topic')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .toLowerCase()
    .slice(0, 32) || 'step';
  const titleLabel = (topic.title || 'this topic').replace(/"/g, "'");
  return {
    title: `Production guardrail & verification pattern: ${topic.title}`,
    language: 'python',
    code: `def verify_${safeName}(input_data: dict, required_keys: set[str]) -> dict:
    missing = required_keys - set(input_data.keys())
    if missing:
        raise ValueError(f"Missing required fields for ${titleLabel}: {sorted(missing)}")
    return {"status": "ok", "topic": "${titleLabel}", "keys": sorted(input_data.keys())}

# Happy path check
print(verify_${safeName}({"id": "req-1", "payload": "sample"}, {"id", "payload"}))`,
    output: `{'status': 'ok', 'topic': '${titleLabel}', 'keys': ['id', 'payload']}`,
    explanation:
      'In production systems, wrap every critical step with explicit input validation, observable status output, and deterministic failure handling before connecting downstream services.',
  };
}

/**
 * Returns a Programiz / study-notes style structured lesson for ANY topic
 * across ALL 18 levels (L0–L17) and ALL 168 modules.
 */
export function buildStructuredLesson({ module, topic, explanation, depth, code }) {
  // 1. Hand-authored deep Programiz-style lessons for M0.1 Python for AI Engineering
  if (module.id === 'M0.1') {
    const lowerTitle = (topic.title || '').toLowerCase();
    const matched = M01_LESSONS.find((item) => item.match.test(lowerTitle));
    if (matched) return matched;
  }

  // 2. Hand-authored deep lessons for L1+ modules
  const authored = findAuthoredLesson(module.id, topic.title);
  if (authored) return authored;

  // 3. Rich structured Programiz-style lesson for every other topic across L0–L17
  const overview =
    explanation ||
    topic.detail ||
    `Learn **${topic.title}** as part of **${module.name}**.`;

  const howBullets = toBullets(depth.how, 5);
  const whereBullets = toBullets(depth.where, 4);
  const pitfallBullets = toBullets(depth.pitfall, 4);
  const practiceBullets = toBullets(depth.practice, 4);

  const subtopics = [
    {
      title: `1. Core Concepts — How ${topic.title} Works`,
      body:
        howBullets.length > 1
          ? howBullets.map((b) => `- ${b}`).join('\n')
          : depth.how,
    },
    {
      title: `2. Worked Code Example — ${topic.title}`,
      body: depth.example,
      code: {
        title: code.title || `Worked example: ${topic.title}`,
        language: code.language || 'python',
        code: code.code,
        output: code.output || null,
        explanation: code.explanation || null,
      },
    },
    {
      title: '3. Practical Boundary & Verification Pattern',
      body:
        `When applying **${topic.title}** in real code, keep assumptions explicit and separate the **happy path** from **boundary/error cases**:\n\n` +
        `- **Validate inputs early**: reject missing, wrong-typed, or unauthorized values before running core logic.\n` +
        `- **Keep state & IDs traceable**: carry a request/document/version ID so results can be debugged and audited.\n` +
        `- **Test one normal, one edge, and one failure case** before shipping.`,
      code: buildPatternSnippet(module, topic),
    },
  ];

  return {
    overview,
    summaryTable: detectSummaryTable(module, topic),
    subtopics,
    useCases: whereBullets.length ? whereBullets : [depth.where],
    pitfalls: pitfallBullets.length ? pitfallBullets : [depth.pitfall],
    practice: practiceBullets.length ? practiceBullets : [depth.practice],
  };
}
