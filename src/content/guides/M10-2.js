export default {
  summary:
    'Get your Level 4 RAG app and Level 5 agent ready for production: move every behaviour-changing setting into versioned configuration, pin model and dependency versions, make each request traceable from the first line, and adopt the Level 7 eval set as the fixed yardstick.',
  difficulty: 'intermediate',
  estMinutes: 75,
  whyInterviewersAsk: [
    'It tests whether you can turn a notebook prototype into a service another engineer can run, change and debug.',
    '"How would you swap the model without a redeploy?" is a common practical question; the answer is configuration, not code.',
    'Reproducibility (lockfiles, pinned snapshots) is a basic signal of engineering maturity.',
    'Request IDs and prompt versions on every log line are what make later debugging and incident questions answerable.',
  ],
  keyTerms: [
    { term: 'Configuration', definition: 'Values that change behaviour (model id, prompt names, top-k, chunk size, tool list) kept outside the code in files or environment variables, and validated at startup.' },
    { term: '12-factor config', definition: 'The convention of reading deployment-specific settings from the environment so the same build runs in dev, staging and production.' },
    { term: 'Lockfile', definition: 'A file (uv.lock, poetry.lock) that pins the exact version and hash of every direct and transitive dependency.' },
    { term: 'Dated model snapshot', definition: 'A specific, immutable model version such as `gpt-4.1-mini-2025-04-14` instead of a moving alias.' },
    { term: 'Request ID', definition: 'A unique id created at the edge of the system and attached to every log, span and downstream call for that request.' },
    { term: 'Correlation context', definition: 'The bundle of ids that travel with a request: request id, release id, prompt version, model id, user/session id.' },
    { term: 'Golden / eval set', definition: 'A fixed, reviewed set of inputs with expected outputs or reference contexts used to score every change.' },
    { term: 'Baseline', definition: 'The scores the current production release achieves on the eval set; every candidate is compared against it.' },
  ],
  concept: {
    analogy:
      'A prototype is a home-cooked meal: the cook remembers how much salt went in. A production kitchen writes **recipes with exact quantities** (configuration), buys **the same brand of ingredients every time** (pinned versions), puts a **ticket number on every order** so a complaint can be traced to the cook and the batch (request ids), and keeps a **tasting panel with a fixed menu** that every recipe change must pass (the eval set).',
    plain:
      'Before you add CI, Docker or AWS, make the two apps you already have *operable*. Everything that changes answers should be a named setting in a config file, not a constant buried in code. Every dependency and every model should be pinned so rebuilding next month gives the same system. Every request should carry an id plus the prompt and model version that served it. And the eval dataset you built in Level 7 becomes the ruler you measure every future change with.',
    precise:
      'Production readiness here means four properties. (1) **Explicit configuration**: a typed, validated config object (Pydantic) loaded from a versioned file per environment plus environment variables for secrets, so the model, prompts, retrieval parameters and tools are data. (2) **Reproducible builds**: dependencies pinned with hashes in a lockfile, a pinned Python version, and dated model snapshots. (3) **Traceability**: a request id generated or accepted at ingress, propagated via context variables and OpenTelemetry context into logs, spans and outbound calls, with release metadata as attributes. (4) **A fixed yardstick**: a versioned eval dataset and a recorded baseline score for the current release.',
    internals: [
      {
        heading: '1. Reuse, do not rebuild',
        body:
          'This level operates two systems you already have: the **RAG app from Level 4** (ingest → chunk → embed → retrieve → generate) and the **agent from Level 5** (LLM + tools + loop). Building new apps would hide the real work, which is making *existing* code safe to change. Expect to refactor: pull logic out of notebooks into a package (`app/rag.py`, `app/agent.py`), give it a single entry function, and delete hard-coded constants.',
      },
      {
        heading: '2. What goes in config, what stays in code',
        body:
          '| In config (data) | In code (logic) | In secrets (runtime env) |\n|---|---|---|\n| model provider + dated id, temperature, max tokens | how a prompt is assembled | provider API keys |\n| prompt names + labels/versions | retrieval algorithm, reranking logic | DB passwords |\n| chunk size, overlap, top-k, reranker on/off | tool implementations | registry tokens |\n| enabled tools, step cap, spend cap | guardrail logic | |\n| vector collection name / alias | API routes | |\n\nRule: if changing it could change an answer and someone might want to tune it, it is config. If it is secret, it comes from the environment at runtime and never lives in the config file or the image.',
      },
      {
        heading: '3. Pinning: three layers',
        body:
          '- **Python**: `requires-python = ">=3.12,<3.13"` and a `.python-version` file.\n- **Dependencies**: `uv lock` writes exact versions + hashes; build with `uv sync --frozen` so CI fails if the lock is stale. LangChain, OpenAI SDK and tokenizers change behaviour between minors.\n- **Models**: dated snapshot ids in config. For embeddings this is critical: mixing vectors from two embedding models in one index silently breaks retrieval, so store the embedder name with the collection.',
      },
      {
        heading: '4. Traceable from the first request',
        body:
          'Generate (or accept from an `X-Request-ID` header) a request id in middleware, store it in a `contextvars.ContextVar`, and add it to every log record and span. Add release metadata once at process start (`service.version`, release id) and per-request metadata (prompt version, model id) when known. Return the id in the response header so a user complaint can be mapped to a trace in seconds.',
      },
      {
        heading: '5. The eval set as yardstick',
        body:
          'Freeze the Level 7 dataset as a versioned file (`evals/rag_v5.jsonl`), record which release produced the baseline scores, and never edit cases in place: add new ones and bump the version. Every later module compares against this: MLflow runs (M10.3), the CI gate (M10.4), guardrail false-positive checks (M10.5) and incident regression cases (M10.10).',
      },
    ],
  },
  animations: [
    {
      title: 'One request, fully attributable',
      nodes: [
        { id: 'user', label: 'Client', icon: 'user' },
        { id: 'mw', label: 'Middleware', sub: 'request id', icon: 'shield' },
        { id: 'cfg', label: 'Config', sub: 'typed, versioned', icon: 'doc' },
        { id: 'app', label: 'RAG / agent', icon: 'code' },
        { id: 'llm', label: 'Model API', sub: 'pinned snapshot', icon: 'llm' },
        { id: 'logs', label: 'Logs & traces', icon: 'eye' },
      ],
      steps: [
        { from: 'user', to: 'mw', label: 'POST /ask', detail: 'The request arrives with or without an X-Request-ID header.' },
        { from: 'mw', to: 'mw', label: 'Assign request id', detail: 'Middleware reuses the incoming id or creates a UUID and stores it in a ContextVar, so every function can read it without passing it around.' },
        { from: 'mw', to: 'cfg', label: 'Read active config', detail: 'Config was loaded and validated at startup from config/prod.yaml: model id, prompt version, top_k, chunk size, tools.' },
        { from: 'cfg', to: 'app', label: 'Run pipeline with config', detail: 'Retrieval uses top_k=5 from config, not a literal in code. Changing it is a config change, not a rewrite.' },
        { from: 'app', to: 'llm', label: 'Call pinned model', detail: 'The model id is a dated snapshot. The returned response.model is recorded to detect any mismatch.' },
        { from: 'app', to: 'logs', label: 'Log with full context', detail: 'Each log line and span carries request_id, release, prompt_version and model, so any answer can be traced to exactly what produced it.' },
        { from: 'mw', to: 'user', label: 'Response + X-Request-ID', detail: 'The id goes back to the client; support can paste it into the trace search.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Typed configuration per environment (no code edits to change model or chunk size)',
      language: 'python',
      code: `# uv add pydantic pyyaml
# config/prod.yaml
# ----------------
# release: rag-api@2026.12.16-1
# model: {provider: openai, id: gpt-4.1-mini-2025-04-14, temperature: 0.1, max_tokens: 600}
# prompts: {system: {name: rag-system, label: production}}
# retrieval: {embedder: text-embedding-3-small, collection: docs_v12, chunk_size: 800, overlap: 120, top_k: 5}
# agent: {tools: [search_docs, get_order], max_steps: 8, max_cost_usd: 0.05}

# app/config.py
import os
import re
from functools import lru_cache
from pathlib import Path

import yaml
from pydantic import BaseModel, Field, field_validator


class ModelCfg(BaseModel):
    provider: str
    id: str
    temperature: float = Field(0.1, ge=0, le=2)
    max_tokens: int = 600

    @field_validator("id")
    @classmethod
    def must_be_pinned(cls, v: str) -> str:
        # dated snapshots end in a date: gpt-4.1-mini-2025-04-14, claude-sonnet-4-5-20250929
        if not re.search(r"(\\d{4}-\\d{2}-\\d{2}|\\d{8})$", v):
            raise ValueError(f"model id '{v}' looks like a floating alias; pin a dated snapshot")
        return v


class PromptRef(BaseModel):
    name: str
    label: str = "production"


class RetrievalCfg(BaseModel):
    embedder: str
    collection: str
    chunk_size: int = Field(gt=100, le=4000)
    overlap: int = Field(ge=0)
    top_k: int = Field(gt=0, le=50)


class AgentCfg(BaseModel):
    tools: list[str] = []
    max_steps: int = 8
    max_cost_usd: float = 0.05


class AppConfig(BaseModel):
    release: str
    model: ModelCfg
    prompts: dict[str, PromptRef]
    retrieval: RetrievalCfg
    agent: AgentCfg = AgentCfg()


@lru_cache
def get_config() -> AppConfig:
    env = os.getenv("APP_ENV", "dev")                 # dev | staging | prod
    raw = yaml.safe_load(Path(f"config/{env}.yaml").read_text())
    return AppConfig.model_validate(raw)              # fails fast on typos/bad values


if __name__ == "__main__":
    cfg = get_config()
    print(cfg.release, cfg.model.id, "top_k =", cfg.retrieval.top_k)`,
      explanation:
        'The app reads one validated object. To try a bigger chunk size or another model you edit `config/staging.yaml`, not Python. Validation runs at startup, so a typo (`top_k: 0`, a floating alias) crashes the deploy instead of silently degrading answers. Secrets (API keys) are **not** in this file; the SDKs read them from environment variables at runtime.',
      output: 'rag-api@2026.12.16-1 gpt-4.1-mini-2025-04-14 top_k = 5',
    },
    {
      title: 'Pin Python, dependencies and build reproducibly with uv',
      language: 'bash',
      code: `# pyproject.toml (excerpt)
# [project]
# name = "rag-api"
# requires-python = ">=3.12,<3.13"
# dependencies = ["fastapi>=0.115", "openai>=1.60", "qdrant-client>=1.12", "pydantic>=2.9", "pyyaml>=6"]

uv python pin 3.12          # writes .python-version
uv add fastapi openai qdrant-client pydantic pyyaml
uv lock                     # resolves and writes uv.lock with exact versions + hashes

# In CI and Docker: install exactly what is locked, fail if pyproject and lock disagree
uv sync --frozen --no-dev

# Upgrades are deliberate, reviewed and evaluated
uv lock --upgrade-package openai
git diff uv.lock | head -20`,
      explanation:
        '`--frozen` means "use the lockfile as-is"; combined with a pinned Python version, a rebuild next month installs byte-identical packages. Upgrading a package is a pull request that changes `uv.lock`, so it goes through the eval gate like any other change.',
    },
    {
      title: 'Request id + release metadata on every log line and span',
      language: 'python',
      code: `# uv add fastapi uvicorn opentelemetry-sdk
import contextvars
import logging
import uuid

from fastapi import FastAPI, Request
from opentelemetry import trace
from opentelemetry.sdk.resources import Resource
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import ConsoleSpanExporter, SimpleSpanProcessor

from app.config import get_config

cfg = get_config()
request_id_var: contextvars.ContextVar[str] = contextvars.ContextVar("request_id", default="-")

# Release metadata is attached once, to every span this process emits.
provider = TracerProvider(resource=Resource.create({"service.name": "rag-api", "service.version": cfg.release}))
provider.add_span_processor(SimpleSpanProcessor(ConsoleSpanExporter()))
trace.set_tracer_provider(provider)
tracer = trace.get_tracer("rag-api")


class ContextFilter(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        record.request_id = request_id_var.get()
        record.release = cfg.release
        return True


handler = logging.StreamHandler()
handler.addFilter(ContextFilter())
handler.setFormatter(logging.Formatter("%(levelname)s rid=%(request_id)s rel=%(release)s %(message)s"))
log = logging.getLogger("rag")
log.addHandler(handler)
log.setLevel(logging.INFO)

app = FastAPI()


@app.middleware("http")
async def request_id_middleware(request: Request, call_next):
    rid = request.headers.get("x-request-id") or uuid.uuid4().hex
    token = request_id_var.set(rid)
    try:
        response = await call_next(request)
    finally:
        request_id_var.reset(token)
    response.headers["X-Request-ID"] = rid
    return response


@app.post("/ask")
async def ask(payload: dict):
    with tracer.start_as_current_span("rag.ask") as span:
        span.set_attribute("app.request_id", request_id_var.get())
        span.set_attribute("app.prompt.name", cfg.prompts["system"].name)
        span.set_attribute("gen_ai.request.model", cfg.model.id)
        span.set_attribute("app.retrieval.top_k", cfg.retrieval.top_k)
        log.info("question received chars=%d", len(payload.get("question", "")))
        return {"answer": "(pipeline goes here)", "request_id": request_id_var.get()}`,
      explanation:
        'A `ContextVar` is async-safe: each concurrent request sees its own id. The logging filter stamps it onto every record, and spans carry the same id plus prompt name, model and top-k. Run with `uv run uvicorn app.main:app` and call `curl -s -XPOST localhost:8000/ask -d "{}" -H "content-type: application/json" -i` to see the `X-Request-ID` header. In M10.9 the console exporter is swapped for OTLP to Langfuse or another backend.',
      output: 'INFO rid=5b0e7c1f2a8d4e0c9d3b6a1f0e2c4d5a rel=rag-api@2026.12.16-1 question received chars=0\nHTTP/1.1 200 OK\nx-request-id: 5b0e7c1f2a8d4e0c9d3b6a1f0e2c4d5a',
    },
    {
      title: 'Load the Level 7 eval set and record a baseline',
      language: 'python',
      code: `# evals/rag_v5.jsonl  (one JSON object per line, never edited in place)
# {"id": "refund-001", "question": "How long do refunds take?", "expected": "5-7 business days", "tags": ["refunds"]}
import json
import statistics
import time
from pathlib import Path

from app.config import get_config
from app.rag import answer   # your Level 4 entry point: answer(question) -> dict(answer, contexts)

DATASET = Path("evals/rag_v5.jsonl")


def contains_expected(pred: str, expected: str) -> float:
    return float(expected.lower() in pred.lower())  # placeholder; M10.4 swaps in DeepEval metrics


def run_baseline() -> dict:
    cfg = get_config()
    cases = [json.loads(line) for line in DATASET.read_text().splitlines() if line.strip()]
    scores, latencies = [], []
    for case in cases:
        t0 = time.perf_counter()
        out = answer(case["question"])
        latencies.append(time.perf_counter() - t0)
        scores.append(contains_expected(out["answer"], case["expected"]))
    result = {
        "release": cfg.release,
        "dataset": DATASET.name,
        "n": len(cases),
        "score": round(statistics.mean(scores), 3),
        "p50_latency_s": round(statistics.median(latencies), 2),
    }
    Path("evals/baseline.json").write_text(json.dumps(result, indent=2))
    return result


if __name__ == "__main__":
    print(run_baseline())`,
      explanation:
        'The yardstick is the dataset **plus** the baseline it produced. Store `baseline.json` in the repo next to the dataset version; M10.3 moves these results into MLflow and M10.4 turns them into thresholds in CI.',
      output: "{'release': 'rag-api@2026.12.16-1', 'dataset': 'rag_v5.jsonl', 'n': 60, 'score': 0.85, 'p50_latency_s': 1.42}",
    },
  ],
  gotchas: [
    { title: 'Secrets in the config file', body: 'Config files are committed and baked into images. API keys belong in environment variables or a secret manager loaded at runtime (M10.6, M10.8).' },
    { title: 'Mixing embedding models in one index', body: 'Changing the embedder in config without re-embedding the collection makes old and new vectors incomparable. Tie the collection name to the embedder and rebuild into a new collection.' },
    { title: '`uv sync` without `--frozen` in CI', body: 'Without it the resolver may update the lock or install something different from what you tested. Use `--frozen` (or `--locked` to fail on drift).' },
    { title: 'Request ids that stop at your service', body: 'Pass the id to downstream calls (headers, span context) and include it in error responses, or the trail goes cold at the first hop.' },
    { title: 'Editing eval cases in place', body: 'Changing an old case silently changes the baseline. Add new cases and bump the dataset version instead.' },
  ],
  productionReality:
    '**Symptoms of an unprepared app:** "it worked on my laptop" because the laptop had a newer SDK; a model deprecation email that nobody can act on because the model name appears in eleven files; a user complaint about a bad answer that cannot be matched to any log; a "small" chunk-size change that nobody can say helped or hurt.\n\n**Diagnosis aids that pay off immediately:** a `/version` endpoint returning the release manifest, a startup log line printing the validated config (minus secrets), and request ids in both logs and response headers.',
  tradeoffs: [
    { option: 'YAML file per environment', pros: 'Readable, reviewable in PRs, versioned with code', cons: 'Needs a deploy to change', useWhen: 'Retrieval params, tool lists, model ids' },
    { option: 'Environment variables only', pros: '12-factor, easy per-deployment overrides', cons: 'Hard to review, flat structure, typos go unnoticed', useWhen: 'Secrets and a few deployment-specific overrides' },
    { option: 'Remote registry (Langfuse prompts, feature flags)', pros: 'Change without deploy, labels and rollback', cons: 'Network dependency; needs cache + fallback', useWhen: 'Prompts and parameters you tune often (M10.3)' },
  ],
  interview: [
    { level: 'basic', q: 'Why separate configuration from code in an LLM app?', a: 'Because the things you tune most (model, prompts, top-k, chunk size, tools) are exactly the things that change behaviour. As config they can be changed, reviewed and versioned without rewriting code, compared in experiments, and rolled back. A typed config object also validates values at startup so a typo fails the deploy instead of quietly degrading answers.' },
    { level: 'basic', q: 'What does pinning versions mean, and what do you pin?', a: 'Locking every behaviour-relevant version so a rebuild produces the same system: the Python version, every dependency (exact versions + hashes in `uv.lock`, installed with `--frozen`), the dated model snapshot for both chat and embedding models, and container base images by tag or digest.' },
    { level: 'basic', q: 'What is a request id and why add it on day one?', a: 'A unique id assigned at ingress, propagated through logs, spans and downstream calls and returned in the response header. It turns "the bot gave me a weird answer at 3pm" into one trace you can open. Adding it later means all historical data is unlinkable.' },
    { level: 'intermediate', q: 'How do you propagate a request id through async FastAPI code?', a: 'Middleware reads `X-Request-ID` or creates a UUID and sets a `contextvars.ContextVar`. Context vars are per-task in asyncio, so concurrent requests do not clash. A logging filter reads the var for every record; spans get it as an attribute; outbound HTTP clients add it as a header. Reset the var in a `finally` block.' },
    { level: 'intermediate', q: 'Someone changes the embedding model in config. What can go wrong?', a: 'Queries are embedded with the new model but stored vectors came from the old one, so similarity scores become meaningless and retrieval quality collapses without any error. Treat embedder changes as an index migration: build a new collection, evaluate it, then switch an alias. Store the embedder name in collection metadata and assert it matches config at startup.' },
    { level: 'intermediate', q: 'Why carry the Level 7 eval set forward instead of building a new one?', a: 'Its value is comparability. A fixed, versioned dataset with a recorded baseline lets you say "this change moved faithfulness from 0.88 to 0.91" across months of changes. New cases are added (from production failures, synthetic generation) under a new dataset version, but the core set stays stable.' },
    { level: 'advanced', q: 'Design the config system for a team that runs the same RAG service for three customers with different models and prompts.', a: 'A base YAML plus per-tenant overlays validated into one Pydantic model, selected by tenant id at request time and cached. Prompts referenced by name + label from a registry so tenants can be promoted independently. Each tenant config has its own release id in traces, and the eval gate runs per tenant with its own dataset. Secrets per tenant live in a secret manager, never in the overlays.' },
    { level: 'advanced', q: 'Your rebuild from the same commit gives different answers than last month. List possible causes.', a: 'Unpinned dependencies (lock not used, `pip install` without hashes), a floating base image tag, a floating model alias, a changed prompt label in the registry, an index rebuilt from newer data, or tokenizer/embedding library changes. Fix by building with `--frozen`, pinning image digests and dated models, recording prompt versions and index fingerprints in the release manifest.' },
  ],
  quiz: [
    { q: 'Which belongs in the versioned config file rather than in environment secrets?', options: ['OPENAI_API_KEY', 'Database password', 'top_k and chunk_size', 'Registry token'], answer: 2, explain: 'Tunable behaviour goes in config; credentials come from the runtime environment.' },
    { q: 'What does `uv sync --frozen` do?', options: ['Upgrades all packages', 'Installs exactly what uv.lock specifies without re-resolving', 'Freezes the Python interpreter', 'Creates a Docker image'], answer: 1, explain: 'It installs from the lockfile as-is, guaranteeing a reproducible environment.' },
    { q: 'Why use a ContextVar for the request id in FastAPI?', options: ['It is faster than a dict', 'Each async task gets its own value so concurrent requests do not mix', 'It persists across restarts', 'FastAPI requires it'], answer: 1, explain: 'Context variables are isolated per asyncio task.' },
    { q: 'You switch embedders from model A to model B in config. What else must happen?', options: ['Nothing', 'Restart the server', 'Re-embed into a new collection and evaluate before switching', 'Lower top_k'], answer: 2, explain: 'Vectors from different embedders are not comparable.' },
    { q: 'What makes an eval set a useful yardstick?', options: ['It is regenerated every week', 'It is fixed, versioned and has a recorded baseline', 'It contains only easy questions', 'It is stored in the prompt'], answer: 1, explain: 'Comparability over time requires stability and a baseline.' },
  ],
  cheatsheet: [
    { k: 'Config vs code', v: 'tunable behaviour = config (YAML + Pydantic); logic = code; keys = runtime env' },
    { k: 'Validate at startup', v: 'AppConfig.model_validate(yaml.safe_load(...)) → crash early on bad values' },
    { k: 'Pin Python', v: 'uv python pin 3.12 + requires-python' },
    { k: 'Pin deps', v: 'uv lock → uv.lock; build with uv sync --frozen --no-dev' },
    { k: 'Pin models', v: 'dated snapshot ids for chat AND embedding models' },
    { k: 'Request id', v: 'middleware + ContextVar + logging filter + X-Request-ID response header' },
    { k: 'Span attributes', v: 'service.version, gen_ai.request.model, prompt name/version, top_k' },
    { k: 'Embedder change', v: '= index migration: new collection + eval + alias swap' },
    { k: 'Eval set', v: 'versioned JSONL, never edited in place, baseline.json per release' },
    { k: '/version endpoint', v: 'returns release manifest for quick diagnosis' },
  ],
  commonWrongAnswers: [
    { wrong: '"Put the API key in config.yaml but add it to .gitignore."', right: 'Keys come from the runtime environment or a secret manager; config files get committed and baked into images.' },
    { wrong: '"requirements.txt with package names is pinning."', right: 'Pinning means exact versions (and ideally hashes) for transitive deps too, i.e. a lockfile.' },
  ],
  topicNotes: {
    'Reuse your Level 4 and 5 apps':
      'Operate the RAG app from Level 4 and the agent from Level 5 rather than building new ones. Refactor each into a package with one entry function (`answer(question)` / `run_agent(task)`) so the API, eval suite and CI can all call the same code path.',
    'Configuration, not code':
      'Move model, prompts, retrieval parameters and tool lists into a typed config object loaded from a per-environment YAML file and validated with Pydantic. Changing chunk size or model becomes a config diff, reviewed in a PR, with no code change:\n\n```python\ncfg = AppConfig.model_validate(yaml.safe_load(open("config/prod.yaml")))\nhits = store.search(q, limit=cfg.retrieval.top_k)\n```',
    'Pinned model & dependency versions':
      'Pin the Python version, lock every dependency with hashes (`uv lock`, install with `uv sync --frozen`), and use dated model snapshots for both chat and embedding models. Upgrades become deliberate PRs that pass the eval gate.',
    'Traceable from the first request':
      'Create or accept a request id in middleware, keep it in a ContextVar, stamp it on every log line and span, and return it as `X-Request-ID`. Attach release id, prompt version and model id too, so any answer can be traced to exactly what produced it.',
    'The Level 7 eval set as yardstick':
      'Freeze the Level 7 dataset as a versioned file and record the current release\'s scores as the baseline. Every experiment, gate and incident fix in this level is measured against it; add cases under a new version rather than editing old ones.',
  },
  videos: [
    { id: '0I0ZrmyoTpM', topic: 'Traceable from the first request', note: 'Introduction to OpenTelemetry and why LLM apps need traces from the start.' },
    { id: 'jUccjjOzG7w', topic: 'Traceable from the first request', note: 'Types of LLM instrumentation (auto vs manual) and how to add them.' },
  ],
  practice: {
    title: 'Make the RAG app configuration-driven',
    steps: [
      'Create `config/dev.yaml` and `config/staging.yaml` and an `AppConfig` Pydantic model.',
      'Replace every hard-coded model id, top-k, chunk size and prompt string with config lookups.',
      'Pin Python and dependencies with uv; rebuild with `uv sync --frozen` in a fresh venv.',
      'Add request-id middleware and a logging filter; confirm ids appear in logs and response headers.',
      'Change chunk size and model in `staging.yaml` only, re-run the baseline script and compare scores.',
    ],
    stretch: ['Add a `/version` endpoint that returns the release manifest and the served model id from the last call.'],
  },
};
