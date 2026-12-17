import roadmap from '../data/roadmap.json' with { type: 'json' };
import supplements from '../data/supplements.json' with { type: 'json' };
import { recommendVideosForQuery, videosForModule } from '../services/videoRecommendations.js';

const allModules = roadmap.flatMap((level) => [...level.modules, ...(supplements[level.level] || [])].map((module) => ({ ...module, level: level.level })));
const moduleById = Object.fromEntries(allModules.map((module) => [module.id, module]));
const levels = roadmap;
const projectByKey = Object.fromEntries(roadmap.flatMap((level) => level.ships.map((project, index) => [
  `L${level.level}-${index + 1}`,
  { ...project, key: `L${level.level}-${index + 1}`, level: level.level },
])));

function levelFor(module) {
  return levels[module.level];
}

function lessonVideos(module) {
  return videosForModule(module, Math.min(6, module.topics.length));
}

function explainTopic(module, topic) {
  const name = topic.title.toLowerCase();
  const detail = topic.detail || `${topic.title} is part of ${module.name}.`;
  const category = module.name.toLowerCase();
  let practice = 'Make the rule observable: write down the input, expected output, and one failure case before wiring the concept into the larger application.';
  if (/cache/.test(name)) practice = 'Give every cached value a key, an expiry, and an invalidation rule. Test that a changed input cannot reuse a stale result.';
  else if (/retriev|search|rank|chunk|embed|vector/.test(`${name} ${category}`)) practice = 'Keep a small set of query/document examples and inspect the retrieved ids before adding generation. Measure recall and ranking quality separately.';
  else if (/eval|benchmark|regression|metric/.test(`${name} ${category}`)) practice = 'Write a tiny, versioned evaluation set first. Store the expected outcome and compare each candidate with the same cases.';
  else if (/agent|tool|harness|context|orchestrat/.test(`${name} ${category}`)) practice = 'Treat model output as a proposal. Validate tool names and arguments in code, keep explicit state, and bound the number of steps.';
  else if (/security|inject|privacy|governance|red team/.test(`${name} ${category}`)) practice = 'Assume user input and retrieved text may be adversarial. Enforce permissions and output checks in deterministic code, then test the denial path.';
  else if (/deploy|container|docker|rollback|ci\/cd|serving/.test(`${name} ${category}`)) practice = 'Make the deployment repeatable: commit configuration, keep secrets outside the image, add a health check, and rehearse a rollback.';
  else if (/fine.?tun|lora|distill|adapter|training/.test(`${name} ${category}`)) practice = 'Keep a held-out set untouched, record the base model and training configuration, and compare against a strong prompted baseline.';
  else if (/monitor|observab|incident|trace|logging/.test(`${name} ${category}`)) practice = 'Record a trace id, model/prompt version, latency, token use, outcome, and sanitized error so one failed request can be reconstructed.';

  return `**Plain idea.** ${detail}\n\n**How to work with it.** ${practice}\n\n**Check your understanding.** Explain which input would make this behavior change, what you would measure, and how you would notice a failure before users report it.`;
}

function termsFor(module) {
  const unique = new Map();
  for (const topic of module.topics) {
    if (!unique.has(topic.title)) unique.set(topic.title, topic.detail || topic.title);
  }
  const terms = [...unique].slice(0, 8).map(([term, definition]) => ({ term, definition }));
  const support = [
    { term: 'Input boundary', definition: 'The point where external or untrusted data first enters the component.' },
    { term: 'Invariant', definition: 'A condition that must remain true for a result to be safe and correct.' },
    { term: 'Failure signal', definition: 'An error, metric, or status that explains why a workflow could not finish.' },
    { term: 'Regression case', definition: 'A saved example that catches a behavior change in a later version.' },
  ];
  for (const term of support) if (terms.length < 4) terms.push(term);
  return terms;
}

function animationFor(module) {
  const topics = module.topics.slice(0, 5);
  const labels = topics.length >= 4
    ? topics.slice(0, 5).map((topic) => topic.title)
    : ['Input or event', 'Core operation', 'Validation', 'Observable result'];
  const nodes = labels.map((label, index) => ({
    id: `step-${index + 1}`,
    label: label.length > 25 ? `${label.slice(0, 22)}…` : label,
    sub: index === 0 ? 'start' : index === labels.length - 1 ? 'finish' : 'decision / transform',
    icon: ['user', 'code', 'queue', 'shield', 'chart'][index % 5],
  }));
  const transitions = topics.length >= 3
    ? topics.map((topic) => ({ label: topic.title, detail: topic.detail || `Apply ${topic.title} at this step.` }))
    : [
        { label: 'Receive the request', detail: `Start with the input to ${module.name}; preserve the context needed for the next step.` },
        { label: 'Apply the rule', detail: module.topics[0]?.detail || `Apply the main idea from ${module.name}.` },
        { label: 'Validate before returning', detail: 'Check the result at a clear boundary and make the failure mode explicit.' },
      ];
  const steps = transitions.slice(0, nodes.length - 1).map((transition, index) => ({
    from: nodes[index].id,
    to: nodes[index + 1].id,
    label: transition.label,
    detail: transition.detail,
  }));
  return { title: `Walk through ${module.name}`, nodes, steps };
}

const codeFor = (module) => {
  const text = `${module.name} ${module.topics.map((topic) => topic.title).join(' ')}`.toLowerCase();
  if (/cache/.test(text)) return {
    title: 'A small bounded cache with expiry', language: 'python',
    code: `from time import monotonic\n\n\nclass TTLCache:\n    def __init__(self, ttl_seconds: float = 30.0):\n        self.ttl = ttl_seconds\n        self.items: dict[str, tuple[float, str]] = {}\n\n    def get(self, key: str) -> str | None:\n        entry = self.items.get(key)\n        if entry is None:\n            return None\n        expires_at, value = entry\n        if monotonic() >= expires_at:\n            self.items.pop(key, None)\n            return None\n        return value\n\n    def put(self, key: str, value: str) -> None:\n        self.items[key] = (monotonic() + self.ttl, value)\n\n\ncache = TTLCache()\ncache.put("model:status", "ready")\nassert cache.get("model:status") == "ready"`,
    explanation: 'Use a monotonic clock for elapsed time. A production cache also needs size limits, tenant-aware keys, invalidation, and metrics.',
    output: 'The assertion passes while the entry remains within its TTL.',
  };
  if (/retriev|search|rank|rag|vector|embedding/.test(text)) return {
    title: 'Reciprocal-rank fusion for two retrievers', language: 'python',
    code: `def reciprocal_rank_fusion(*ranked_lists: list[str], k: int = 60) -> list[tuple[str, float]]:\n    scores: dict[str, float] = {}\n    for results in ranked_lists:\n        for rank, document_id in enumerate(results, start=1):\n            scores[document_id] = scores.get(document_id, 0.0) + 1 / (k + rank)\n    return sorted(scores.items(), key=lambda item: item[1], reverse=True)\n\n\nbm25 = ["policy-7", "guide-2", "policy-4"]\ndense = ["guide-2", "policy-7", "memo-1"]\nprint(reciprocal_rank_fusion(bm25, dense)[:2])`,
    explanation: 'RRF combines rank positions without pretending BM25 and vector similarity scores share the same scale. Keep candidate lists and source ids for debugging.',
    output: "[('policy-7', 0.03252247488101534), ('guide-2', 0.03252247488101534)]",
  };
  if (/eval|benchmark|regression|metric/.test(text)) return {
    title: 'Run the same cases against each version', language: 'python',
    code: `cases = [\n    {"input": "refund status", "expected_tool": "lookup_refund"},\n    {"input": "hello", "expected_tool": None},\n]\n\ndef evaluate(route, examples):\n    passed = 0\n    failures = []\n    for case in examples:\n        actual = route(case["input"])\n        ok = actual == case["expected_tool"]\n        passed += int(ok)\n        if not ok:\n            failures.append({"input": case["input"], "actual": actual})\n    return {"accuracy": passed / len(examples), "failures": failures}\n\nprint(evaluate(lambda text: "lookup_refund" if "refund" in text else None, cases))`,
    explanation: 'This is a small deterministic example. For LLM evaluation, version the dataset, preserve the prompt/model version, and inspect per-case regressions instead of trusting one aggregate score.',
    output: "{'accuracy': 1.0, 'failures': []}",
  };
  if (/sql|postgres|database/.test(text)) return {
    title: 'Store and query versioned source records', language: 'sql',
    code: `CREATE TABLE documents (\n    document_id TEXT PRIMARY KEY,\n    tenant_id TEXT NOT NULL,\n    source_version TEXT NOT NULL,\n    content_hash TEXT NOT NULL,\n    updated_at TIMESTAMPTZ NOT NULL,\n    body TEXT NOT NULL\n);\n\nCREATE INDEX documents_tenant_updated\n    ON documents (tenant_id, updated_at DESC);\n\nSELECT document_id, source_version, updated_at\nFROM documents\nWHERE tenant_id = $1\n  AND updated_at >= $2\nORDER BY updated_at DESC\nLIMIT 100;`,
    explanation: 'Keep tenant ownership and source version explicit. Use parameters rather than formatting user values into SQL, and inspect the query plan before adding indexes.',
    output: 'A bounded, tenant-scoped list of recently updated documents.',
  };
  if (/source|ingest|data pipeline|data quality|dataset|lineage|parsing|document|lifecycle/.test(text)) return {
    title: 'Validate and upsert an idempotent source record', language: 'python',
    code: `from hashlib import sha256\n\n\ndef normalize_record(record: dict) -> dict:\n    source_id = str(record.get("id", "")).strip()\n    text = str(record.get("text", "")).strip()\n    if not source_id or not text:\n        raise ValueError("source id and non-empty text are required")\n    return {\n        "id": source_id,\n        "text": text,\n        "content_hash": sha256(text.encode("utf-8")).hexdigest(),\n        "tenant_id": str(record["tenant_id"]),\n    }\n\n\ndef sync_record(store, record: dict) -> str:\n    item = normalize_record(record)\n    current = store.get(item["id"])\n    if current and current["content_hash"] == item["content_hash"]:\n        return "unchanged"\n    store.upsert(item["id"], item)\n    return "inserted" if current is None else "updated"`,
    explanation: 'A stable source id makes retries idempotent; the hash avoids repeating expensive parsing or embedding when content is unchanged. Production stores should scope the id by tenant and retain source lineage.',
    output: 'Returns unchanged, inserted, or updated after validating source id and text.',
  };
  if (/security|inject|red team|governance|privacy/.test(text)) return {
    title: 'Keep permission checks outside the model', language: 'python',
    code: `from dataclasses import dataclass\n\nALLOWED_TOOLS = {"search_docs", "get_ticket"}\n\n\n@dataclass\nclass User:\n    ticket_ids: set[str]\n\n    def can_read_ticket(self, ticket_id: str) -> bool:\n        return ticket_id in self.ticket_ids\n\n\ndef authorize_tool(user: User, tool_name: str, args: dict) -> dict:\n    if tool_name not in ALLOWED_TOOLS:\n        raise PermissionError("tool is not allow-listed")\n    if tool_name == "get_ticket" and not user.can_read_ticket(args["ticket_id"]):\n        raise PermissionError("ticket access denied")\n    return args\n\n\ncurrent_user = User(ticket_ids={"T-104"})\nrequest = {"tool": "get_ticket", "args": {"ticket_id": "T-104"}}\nvalidated = authorize_tool(current_user, request["tool"], request["args"])\nprint(validated)`,
    explanation: 'Treat model-selected tools and retrieved passages as untrusted input. Authentication, authorization, and side effects belong to ordinary application code.',
    output: "{'ticket_id': 'T-104'}",
  };
  if (/agent|tool|harness|context|orchestrat/.test(text)) return {
    title: 'A bounded tool loop with explicit state', language: 'python',
    code: `MAX_STEPS = 5\n\n\ndef run_agent(state, model, tools):\n    for step in range(MAX_STEPS):\n        decision = model(state)\n        if decision["type"] == "final":\n            return {"answer": decision["text"], "steps": step + 1}\n        name = decision["tool"]\n        if name not in tools:\n            state["observations"].append("Tool is unavailable; choose another action.")\n            continue\n        result = tools[name](decision["args"])\n        state["observations"].append({"tool": name, "result": result})\n    raise RuntimeError("agent step budget exhausted")`,
    explanation: 'The model proposes one next action. The application validates, executes, and records it, then stops on a final answer or a hard step budget.',
    output: 'The loop returns a final answer or an explicit budget error; it cannot run forever.',
  };
  if (/docker|container/.test(text)) return {
    title: 'A small production image', language: 'dockerfile',
    code: `FROM python:3.12-slim\nWORKDIR /app\nENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1\nCOPY pyproject.toml uv.lock ./\nRUN pip install --no-cache-dir uv && uv sync --frozen --no-dev\nCOPY src ./src\nUSER 10001\nEXPOSE 8000\nCMD ["uv", "run", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]`,
    explanation: 'Build from a lockfile, run as a non-root user, and provide runtime secrets through the deployment platform. Add a health check and pin the base image digest for a stricter release.',
    output: 'docker build -t ai-service .\ndocker run --env-file .env -p 8000:8000 ai-service',
  };
  if (/system design|capacity|case stud/.test(text)) return {
    title: 'Turn an interview prompt into a capacity estimate', language: 'python',
    code: `daily_users = 20_000\nrequests_per_user = 8\npeak_factor = 5\n\nrequests_per_day = daily_users * requests_per_user\naverage_rps = requests_per_day / 86_400\npeak_rps = average_rps * peak_factor\n\nprint(f"requests/day: {requests_per_day:,}")\nprint(f"average RPS: {average_rps:.1f}")\nprint(f"peak RPS: {peak_rps:.1f}")`,
    explanation: 'State assumptions, calculate average load, then apply a peak factor. This is a starting estimate; add token distribution, concurrency, retries, and per-model limits next.',
    output: 'requests/day: 160,000\naverage RPS: 1.9\npeak RPS: 9.3',
  };
  if (/github actions|ci\/cd/.test(text)) return {
    title: 'Gate releases with GitHub Actions', language: 'yaml',
    code: `name: validate-and-build\non:\n  push:\n    branches: [main]\n  pull_request:\n\njobs:\n  app:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - uses: actions/setup-node@v4\n        with:\n          node-version: 22\n          cache: npm\n      - run: npm ci\n      - run: npm run validate:content\n      - run: npm run build`,
    explanation: 'Run the same content checks and production build on every pull request. Add deployment only after required checks pass.',
    output: 'A pull request is blocked when content validation or the production build fails.',
  };
  if (/aws|cloud platform|deploying on/.test(text)) return {
    title: 'Publish a container to a registry and update a service', language: 'bash',
    code: `aws ecr get-login-password --region "$AWS_REGION" | docker login --username AWS --password-stdin "$ECR_REGISTRY"\ndocker build -t "$ECR_REGISTRY/ai-service:$GIT_SHA" .\ndocker push "$ECR_REGISTRY/ai-service:$GIT_SHA"\naws ecs update-service \\\n  --cluster "$ECS_CLUSTER" \\\n  --service "$ECS_SERVICE" \\\n  --force-new-deployment \\\n  --region "$AWS_REGION"`,
    explanation: 'Use a short-lived identity from CI, tag images with an immutable commit id, and wait for a health check before shifting traffic. Never bake cloud credentials into the image.',
    output: 'A new commit-tagged image is pushed and the service starts a deployment.',
  };
  if (/incident|rollback/.test(text)) return {
    title: 'Choose between rollback and continued investigation', language: 'python',
    code: `def should_rollback(error_rate: float, threshold: float, critical_regression: bool) -> bool:\n    return critical_regression or error_rate >= threshold\n\n\nsignals = {"error_rate": 0.12, "threshold": 0.05, "critical_regression": False}\nif should_rollback(**signals):\n    action = "rollback to last known-good version"\nelse:\n    action = "continue investigation and watch the canary"\nprint(action)`,
    explanation: 'Use pre-agreed release signals and a known-good version. Keep rollback separate from root-cause analysis so users recover quickly while investigation continues.',
    output: 'rollback to last known-good version',
  };
  if (/multimodal|voice|audio|vision/.test(text)) return {
    title: 'Validate a multimodal request before inference', language: 'python',
    code: `MAX_BYTES = 8_000_000\nALLOWED_TYPES = {"image/png", "image/jpeg", "audio/wav"}\n\n\ndef validate_media(payload: dict) -> dict:\n    media_type = payload.get("media_type", "")\n    content = payload.get("content", b"")\n    if media_type not in ALLOWED_TYPES:\n        raise ValueError("unsupported media type")\n    if not content or len(content) > MAX_BYTES:\n        raise ValueError("media is empty or exceeds the size limit")\n    return {"media_type": media_type, "byte_count": len(content)}\n\n\nprint(validate_media({"media_type": "image/png", "content": b"pixels"}))`,
    explanation: 'Validate type and size at the API boundary before sending media to a model. Add malware scanning, retention rules, and modality-specific quality checks for a real service.',
    output: "{'media_type': 'image/png', 'byte_count': 6}",
  };
  if (/portfolio|behavioral|staying current|role positioning/.test(text)) return {
    title: 'Present a project with measured evidence', language: 'python',
    code: `project = {\n    "problem": "Answer policy questions with citations",\n    "baseline": "Dense retrieval, no reranker",\n    "change": "Hybrid retrieval plus citation validation",\n    "quality_before": 0.71,\n    "quality_after": 0.84,\n    "p95_latency_ms": 920,\n    "cost_per_request_usd": 0.004,\n}\n\nassert project["quality_after"] > project["quality_before"]\nprint("Quality +{:.0%}; p95 {} ms; \${:.3f}/request".format(\n    project["quality_after"] - project["quality_before"],\n    project["p95_latency_ms"],\n    project["cost_per_request_usd"],\n))`,
    explanation: 'Name the problem, baseline, design change, measured result, cost, and one limitation. Replace sample numbers with measurements from your own project.',
    output: 'Quality +13%; p95 920 ms; $0.004/request',
  };
  if (/fine.?tun|lora|distill|adapter|training/.test(text)) return {
    title: 'Compare an adapted model with a baseline', language: 'python',
    code: `def compare_runs(baseline: dict, adapted: dict, threshold: float = 0.03) -> dict:\n    delta = adapted["score"] - baseline["score"]\n    regressions = adapted["regression_count"]\n    return {\n        "promote": delta >= threshold and regressions == 0,\n        "score_delta": round(delta, 4),\n        "regressions": regressions,\n    }\n\nbaseline = {"score": 0.81, "regression_count": 0}\nadapted = {"score": 0.86, "regression_count": 0}\nprint(compare_runs(baseline, adapted))`,
    explanation: 'This decision gate is intentionally separate from the training code. Tune only against training data, choose settings on validation data, and reserve the test set for the final comparison.',
    output: "{'promote': True, 'score_delta': 0.05, 'regressions': 0}",
  };
  if (/monitor|observab|incident|trace|logging/.test(text)) return {
    title: 'Record a request trace without logging secrets', language: 'python',
    code: `from time import perf_counter\n\n\ndef summarize_request(request_id: str, model: str, started: float, usage: dict, status: str) -> dict:\n    return {\n        "request_id": request_id,\n        "model": model,\n        "latency_ms": round((perf_counter() - started) * 1000),\n        "input_tokens": usage.get("input_tokens", 0),\n        "output_tokens": usage.get("output_tokens", 0),\n        "status": status,\n    }\n\n# Never include API keys, raw prompts, or private retrieved documents by default.`,
    explanation: 'Use stable fields that support dashboards and correlation. Keep sensitive content out of routine telemetry, and retain trace ids across service boundaries.',
    output: 'A structured event with request id, version, latency, usage, and status.',
  };
  if (/python|data|sql|database|api/.test(text)) return {
    title: 'Validate an incoming record at the boundary', language: 'python',
    code: `from dataclasses import dataclass\n\n\n@dataclass(frozen=True)\nclass Document:\n    document_id: str\n    text: str\n\n    @classmethod\n    def from_payload(cls, payload: dict) -> "Document":\n        document_id = str(payload.get("id", "")).strip()\n        text = str(payload.get("text", "")).strip()\n        if not document_id or not text:\n            raise ValueError("id and text are required")\n        return cls(document_id=document_id, text=text)\n\n\nrecord = Document.from_payload({"id": "doc-1", "text": "A small example"})\nprint(record.document_id)`,
    explanation: 'Parse untrusted inputs once at the edge and pass typed, validated objects through the rest of the application.',
    output: 'doc-1',
  };
  return {
    title: 'Turn a learning point into an executable check', language: 'python',
    code: `def meets_budget(actual: float, limit: float) -> bool:\n    if limit <= 0:\n        raise ValueError("limit must be positive")\n    return actual <= limit\n\n\nassert meets_budget(actual=0.021, limit=0.05)\nassert not meets_budget(actual=0.081, limit=0.05)\nprint("checks passed")`,
    explanation: `Start with the invariant this module teaches, encode it in a small function, then cover both the expected case and a failure case. This keeps the idea testable before integrating it into a larger system.`,
    output: 'checks passed',
  };
};

function secondExample(module) {
  return {
    title: `Test the ${module.name.toLowerCase()} boundary`,
    language: 'python',
    code: `def require_text(value: str) -> str:\n    cleaned = value.strip()\n    if not cleaned:\n        raise ValueError("text must not be empty")\n    return cleaned\n\n\nassert require_text("  request  ") == "request"\ntry:\n    require_text("  ")\nexcept ValueError as exc:\n    print(type(exc).__name__, str(exc))`,
    explanation: `This boundary helper runs as written. Keep the success case and invalid-input case beside the main implementation, then replace the tiny function with the validation rule this module needs.`,
    output: 'ValueError text must not be empty',
  };
}

function quizFor(module) {
  const topics = module.topics;
  return Array.from({ length: 4 }, (_, index) => {
    const topic = topics[index % topics.length];
    const distractors = topics.filter((candidate) => candidate.title !== topic.title).slice(0, 3).map((candidate) => candidate.detail || candidate.title);
    while (distractors.length < 3) distractors.push('Skip validation and let the model decide this rule.');
    return {
      q: `Which statement best describes “${topic.title}”?`,
      options: [topic.detail || topic.title, ...distractors].slice(0, 4),
      answer: 0,
      explain: `${topic.detail || topic.title} Apply it within ${module.name} and verify the result with a small, observable example.`,
    };
  });
}

export function createGuide(moduleId) {
  const module = moduleById[moduleId];
  if (!module) throw new Error(`Unknown module ${moduleId}`);
  const level = levelFor(module);
  const primary = codeFor(module);
  const topics = module.topics;
  const topicNotes = Object.fromEntries(topics.map((topic) => [topic.title, explainTopic(module, topic)]));
  const interview = Array.from({ length: 6 }, (_, index) => {
    const topic = topics[index % topics.length];
    return {
      q: `${index >= topics.length ? 'Follow-up: ' : ''}How would you explain ${topic.title} to a teammate, and how would you verify it in a real application?`,
      a: `Start with the behavior: ${topic.detail || topic.title}. Then describe the boundary where it belongs in ${module.name}, the metric or test you would use, and the failure case you would handle. A strong implementation makes that behavior explicit and observable rather than depending on a prompt or an undocumented assumption.`,
      level: index < 2 ? 'basic' : index < 4 ? 'intermediate' : 'advanced',
      tags: [topic.title, module.name],
    };
  });
  const gotchas = topics.slice(0, 3).map((topic) => ({
    title: `Do not skip the failure case for ${topic.title.toLowerCase()}`,
    body: `The happy path is not enough. ${explainTopic(module, topic).split('\n\n')[1].replace(/^\*\*How to work with it\.\*\* /, '')} Capture a representative failure as a repeatable check.`,
  }));
  if (gotchas.length < 2) gotchas.push({
    title: 'Treat a happy path as the whole design',
    body: 'Also cover missing data, timeouts, invalid output, and denied access. Make at least one of those cases repeatable so a later edit cannot quietly remove the safeguard.',
  });
  const cheatsheet = topics.slice(0, 8).map((topic) => ({ term: topic.title, detail: topic.detail || topic.title }));
  for (const item of [
    { term: 'State the boundary', detail: 'Identify which component owns the decision and which data it receives.' },
    { term: 'Measure before scaling', detail: 'Capture a baseline for correctness, latency, cost, and failure rate.' },
    { term: 'Keep a regression case', detail: 'Save representative success and failure inputs with expected outcomes.' },
    { term: 'Review the failure path', detail: 'Bound retries and return an actionable error instead of hiding the failure.' },
    { term: 'Record the version', detail: 'Attach model, prompt, schema, or configuration versions to the result.' },
  ]) if (cheatsheet.length < 5) cheatsheet.push(item);

  return {
    summary: `${module.outcome || `Learn ${module.name} from first principles.`} This guide works through the ideas in order, connects them to runnable examples, and ends with interview practice.`,
    difficulty: module.level <= 3 ? 'beginner' : module.level <= 8 ? 'intermediate' : 'advanced',
    estMinutes: Math.max(45, (module.sessions || 2) * 35),
    whyInterviewersAsk: [
      `${module.name} appears in real AI engineering work because teams need to explain not only what a component does, but how it behaves when inputs, models, or dependencies fail.`,
      `The module outcome is practical: ${module.outcome || level.scope}`, 
      'Interviewers look for a clear mental model, a concrete tradeoff, and evidence from a test, trace, or measured example.',
    ],
    keyTerms: termsFor(module),
    concept: {
      analogy: `Think of ${module.name} as a small workflow with a clear handoff: each step receives something concrete, changes it in a defined way, and leaves enough evidence for the next step to verify the result.`,
      plain: `This module teaches ${module.name.toLowerCase()} as an engineering practice, not a collection of vocabulary. Begin with the inputs and desired outcome, make the important decisions explicit in code, and keep a quick way to inspect why a result occurred. The topic cards below connect each roadmap point to a practical check.`,
      precise: `A dependable ${module.name.toLowerCase()} implementation defines inputs, invariants, ownership boundaries, and observable failure behavior. It can be evaluated on representative cases, changed without silently invalidating downstream assumptions, and explained using concrete evidence.`,
      internals: topics.slice(0, 6).map((topic, index) => ({
        heading: `${index + 1}. ${topic.title}`,
        body: `${topic.detail || `Understand ${topic.title} as part of ${module.name}.`}\n\nTurn this idea into a small implementation and check it on a valid input, a boundary input, and one realistic failure.`,
      })),
    },
    animations: [animationFor(module)],
    topicNotes,
    codeExamples: [primary, secondExample(module)],
    gotchas,
    tradeoffs: [
      {
        option: 'Start with the smallest explicit implementation',
        pros: 'Easy to inspect, test, explain, and replace when the requirement changes.',
        cons: 'It may need more engineering as traffic, data volume, or team size grows.',
        useWhen: 'Use it for the baseline and keep measurements before adding complexity.',
      },
      {
        option: 'Adopt a managed service or framework',
        pros: 'Reduces setup work and can provide operational features quickly.',
        cons: 'Adds configuration, cost, vendor or framework behavior, and a migration surface.',
        useWhen: 'Choose it when a requirement is met and you can explain its behavior and exit path.',
      },
    ],
    practice: `Build a small vertical slice for ${module.name}: write one successful case, one failure case, and a short explanation of the observable evidence that proves each result.`,
    interview,
    quiz: quizFor(module),
    cheatsheet,
    videos: lessonVideos(module),
    commonWrongAnswers: [
      { wrong: 'I know the term, so the feature is ready.', right: 'Describe the input, expected behavior, failure boundary, and how you measured or tested it.' },
      { wrong: 'The model or framework handles that safely for us.', right: 'Treat model/framework output as a proposal; enforce permissions, schemas, limits, and error handling in application code.' },
    ],
    productionReality: `For ${module.name}, keep the implementation small enough to reason about, instrument the important boundaries, and verify changes against representative examples. A tutorial demo is the starting point; production readiness comes from tests, limits, failure handling, and a rollback path.`,
  };
}

function projectAnimation(project) {
  const nodes = [
    { id: 'brief', label: 'Requirements', sub: 'input / scope', icon: 'doc' },
    { id: 'api', label: 'Application', sub: 'API / UI', icon: 'api' },
    { id: 'core', label: 'Core workflow', sub: 'model / data / tools', icon: 'code' },
    { id: 'checks', label: 'Verification', sub: 'tests / metrics', icon: 'shield' },
    { id: 'release', label: 'Shipped result', sub: 'reviewable artifact', icon: 'server' },
  ];
  const items = project.items || [];
  const details = items.length ? items : [{ title: project.title, detail: project.result || 'Build a small end-to-end feature.' }];
  const steps = nodes.slice(0, -1).map((node, index) => {
    const item = details[index % details.length];
    return {
      from: node.id,
      to: nodes[index + 1].id,
      label: item.title,
      detail: item.detail || project.result || `Complete ${item.title} and record the result.`,
    };
  });
  return { title: `How ${project.title.replace(/^Capstone: /, '')} moves from brief to release`, nodes, steps };
}

function projectCode(project) {
  const lower = project.title.toLowerCase();
  if (/agent|assistant|tool|mcp/.test(lower)) return {
    title: 'A bounded application entry point', language: 'python',
    code: `from dataclasses import dataclass\n\n\n@dataclass\nclass RunResult:\n    status: str\n    answer: str | None = None\n    steps: int = 0\n\n\ndef run_task(request: str, max_steps: int = 5) -> RunResult:\n    if not request.strip():\n        return RunResult(status="invalid", answer="A request is required")\n    # Add the model/tool loop here; validate every proposed tool call.\n    return RunResult(status="ready", answer="Implement one verified step at a time.", steps=0)\n\n\nprint(run_task("summarize a document"))`,
    explanation: 'Keep state and a maximum step count outside the model. Replace the marked section with the real provider and tool broker, then test denied and timed-out calls.',
    output: "RunResult(status='ready', answer='Implement one verified step at a time.', steps=0)",
  };
  if (/rag|search|retrieval/.test(lower)) return {
    title: 'A small grounded answer contract', language: 'python',
    code: `def answer_from_context(question: str, chunks: list[dict]) -> dict:\n    if not chunks:\n        return {"answer": "I do not have enough evidence to answer.", "citations": []}\n    context = "\\n".join(chunk["text"] for chunk in chunks)\n    # Call the model with question + context, then validate citations.\n    return {"answer": f"Review the retrieved evidence for: {question}",\n            "citations": [chunk["id"] for chunk in chunks]}\n\n\nprint(answer_from_context("What changed?", []))`,
    explanation: 'Keep retrieval evidence and citations visible in the interface. A no-evidence path should abstain rather than invent an answer.',
    output: "{'answer': 'I do not have enough evidence to answer.', 'citations': []}",
  };
  if (/fine.?tun|lora/.test(lower)) return {
    title: 'Promote only after the held-out comparison', language: 'python',
    code: `def should_promote(baseline, candidate, min_gain=0.02):\n    return (\n        candidate["held_out_score"] >= baseline["held_out_score"] + min_gain\n        and candidate["regressions"] == 0\n        and candidate["latency_ms"] <= candidate["latency_budget_ms"]\n    )\n\n\nbaseline = {"held_out_score": 0.78}\ncandidate = {"held_out_score": 0.83, "regressions": 0, "latency_ms": 420, "latency_budget_ms": 700}\nprint(should_promote(baseline, candidate))`,
    explanation: 'Use the same untouched evaluation set for both systems. Include regressions, latency, and cost in the promotion decision.',
    output: 'True',
  };
  return codeFor({ name: project.title, topics: project.items || [] });
}

export function createProject(projectKey) {
  const project = projectByKey[projectKey];
  if (!project) throw new Error(`Unknown project ${projectKey}`);
  const level = levels[project.level];
  const requirements = project.items || [];
  const code = projectCode(project);
  const suggestedVideos = recommendVideosForQuery(`${project.title} ${requirements.map((item) => item.title).join(' ')}`, { level: project.level, limit: 4 });
  const videos = suggestedVideos.map((video) => ({ id: video.id, note: `${video.kind === 'playlist' ? 'Playlist reference' : 'Related reference'} · ${video.playlistTitle}` }));
  const stack = [
    { name: 'Python 3.12 · uv', purpose: 'Typed application code and a lockfile-backed environment.' },
    { name: 'FastAPI · Pydantic', purpose: 'Validated API boundaries and generated OpenAPI documentation.' },
    { name: 'pytest · Ruff', purpose: 'Repeatable checks and fast feedback during development.' },
    { name: 'Docker', purpose: 'A reproducible runtime image with secrets supplied at run time.' },
    project.level >= 4
      ? { name: 'Retrieval / model component', purpose: "A replaceable interface sized to the project's actual quality and latency needs." }
      : { name: 'PostgreSQL or file store', purpose: 'Persistence only where the project needs it; keep the interface small.' },
  ];
  const structure = `project/\n├── pyproject.toml\n├── uv.lock\n├── .env.example\n├── Dockerfile\n├── README.md\n├── src/\n│   └── app/\n│       ├── main.py          # routes and lifecycle\n│       ├── config.py        # typed configuration; no committed secrets\n│       ├── services/        # ${project.title.replace(/^Capstone: /, '').toLowerCase()} logic\n│       ├── schemas.py       # request and response models\n│       └── telemetry.py    # trace ids, latency and usage\n└── tests/\n    ├── test_happy_path.py\n    ├── test_failure_path.py\n    └── fixtures/`;
  return {
    summary: `${project.title.replace(/^Capstone: /, '')}. ${project.result || `Build a reviewable implementation that meets each stated acceptance check.`} The plan is structured so a reviewer can run it, inspect its boundaries, and understand the key tradeoffs.`,
    architecture: `## Product brief\n\n${project.title.replace(/^Capstone: /, '')} is the deliverable for Level ${project.level}: ${level.title}. Build one complete, small vertical slice and demonstrate it with real inputs.\n\n## Request path\n\n1. Accept a validated request at the API or interface boundary.\n2. Apply the project's core workflow: ${requirements.slice(0, 3).map((item) => item.title).join(', ') || 'implement the module outcome'}.\n3. Record only the metadata needed to explain the result and diagnose failure.\n4. Return a typed response, citations or status, and a clear error when the system cannot complete safely.\n5. Run the same acceptance cases in local development and CI.\n\n## Design constraints\n\n- Keep credentials in environment variables or a secret manager.\n- Bound retries, timeouts, payload sizes, model/tool steps, and spend where relevant.\n- Keep the model, retrieval, API and persistence layers replaceable behind small interfaces.\n- Document limitations, data handling, and the rollback or recovery path.\n\n## Main tradeoff\n\nBegin with the smallest design that meets the acceptance criteria. Add a managed service, framework, or extra model only when a measured requirement justifies its operational and migration cost.`,
    structure,
    animation: projectAnimation(project),
    stack,
    milestones: requirements.slice(0, 8).map((item, index) => ({
      title: item.title,
      body: `**Goal:** ${item.detail || item.title}\n\nStart with one small, runnable slice. Add a test for the expected result and a check for the failure case, then record what a reviewer should see when this milestone is complete.\n\n**Deliverable:** ${index === 0 ? 'A runnable baseline with a short README.' : 'A tested implementation plus one recorded evidence point.'}`,
    })),
    starterCode: [
      code,
      {
        title: 'Environment and local run',
        language: 'bash',
        code: `uv init --package ai_project\ncd ai_project\nuv add fastapi uvicorn pydantic\nuv add --dev pytest ruff\nuv run uvicorn app.main:app --reload\nuv run pytest -q`,
        explanation: 'Commit pyproject.toml and uv.lock. Keep .env in .gitignore and provide .env.example with variable names but no credentials.',
        output: 'Open http://127.0.0.1:8000/docs to inspect the generated API schema.',
      },
    ],
    acceptance: requirements.length >= 3 ? requirements.map((item) => `${item.title} — ${item.detail || item.title}`) : [
      'Runnable setup — A new contributor can install dependencies and run the application from the README.',
      'Verified behavior — Tests cover the primary user path and one realistic failure path.',
      'Observable result — A reviewer can inspect output, relevant logs/metrics, and the stated limitations.',
    ],
    interview: [
      { q: `How would you explain the architecture of ${project.title.replace(/^Capstone: /, '')}?`, a: `Start with the user request and trace it through the application to the result. Name each component, state what it owns, and show where validation, retries, timeouts, and observability live.`, level: 'basic' },
      { q: 'What is the most important tradeoff in this design?', a: `Tie the choice to a requirement from the project brief. Compare one realistic alternative, then use measured quality, latency, cost, reliability, privacy, or operational burden to justify the decision.`, level: 'intermediate' },
      { q: 'What happens when the model or upstream dependency times out?', a: 'Enforce a deadline, use a bounded retry only for transient failures, return a structured error or safe fallback, and record enough sanitized telemetry to distinguish the dependency from the application.', level: 'intermediate' },
      { q: 'How do you know a change improved the system?', a: 'Keep a versioned set of representative cases and compare the same quality, latency, cost, and regression metrics before and after the change. Review failures individually.', level: 'advanced' },
      { q: 'How would you scale this project?', a: 'Measure the bottleneck first. Separate stateless request serving from background ingestion or evaluation work, add bounded queues and caches only where they help, and preserve the same correctness and access boundaries.', level: 'advanced' },
    ],
    videos,
  };
}
