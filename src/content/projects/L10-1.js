export default {
  summary:
    'PolicyPilot takes the Level 4 HR-and-finance RAG app through the full LLMOps lifecycle: versioned prompts in MLflow, a DeepEval gate that blocks a regressed prompt in CI, runtime guardrails with every block logged, a streaming FastAPI/Streamlit stack in Docker Compose, commit-tagged images deployed to EC2 with CodeDeploy behind an ALB and Auto Scaling, dashboards and alerts, end-to-end traces, and a rehearsed rollback with a runbook.',

  architecture: `## The release path and the request path

PolicyPilot is one application with two loops. The **inner loop** is a request: a Streamlit page calls the FastAPI backend, which applies input guardrails, resolves the production prompt, runs the RAG pipeline, enforces output guardrails, streams tokens back, and emits metrics and a trace. The **outer loop** is a change: a pull request runs tests and the evaluation suite, then builds a commit-tagged image and deploys it with CodeDeploy, with one alias move or one deployment revision able to undo it.

~~~text
 Developer ──PR──► GitHub Actions
                     │ 1. unit + guardrail tests
                     │ 2. DeepEval suite against golden set (gate)
                     │ 3. build image tagged with commit SHA → Amazon ECR
                     │ 4. upload bundle (appspec + revision file) → S3
                     │ 5. aws deploy create-deployment
                     ▼
              AWS CodeDeploy ──► Auto Scaling group (EC2, 2–6 instances)
                                      │  lifecycle hooks: pull image, start,
                                      │  validate /health/ready
                                      ▼
   Streamlit UI ──SSE──► ALB ──► FastAPI (streaming /chat)
                                    │
                                    ├─► Input guardrail (schema, PII, topical rail)
                                    ├─► Prompt resolver ──► MLflow registry
                                    │        └─ cached production@alias, local fallback
                                    ├─► RAG: pgvector retriever + reranker
                                    ├─► LLM provider (timeout + retry + fallback)
                                    ├─► Output guardrail (PII, citations, schema)
                                    └─► Telemetry: Prometheus metrics + Langfuse trace
                                              │
                         Grafana dashboards ◄─┤─► Alertmanager → email/Slack
                         MLflow experiments ◄─┘   (every eval run, params, artifacts)
~~~

### The moving parts

| Component | Responsibility | Failure behavior |
|---|---|---|
| **FastAPI backend** | SSE streaming, guardrails, RAG, timeouts, health and readiness | Returns a structured error event in-stream; readiness fails if the registry or DB is unreachable beyond the fallback window |
| **Streamlit UI** | Thin client for streamed answers, citations, errors, and feedback buttons | Shows a clear partial-answer or retry state; never hides a failed stream |
| **MLflow** | Prompt versions, \`staging\`/\`production\` aliases, experiments with params, metrics, and artifacts | Runtime falls back to the last cached or local prompt file and logs a warning metric |
| **DeepEval suite** | Faithfulness, relevancy, contextual precision, and citation checks with per-metric thresholds | CI job exits non-zero; no image is built and no deployment is created |
| **Guardrails** | Input topical/schema check, PII redaction, output citation and schema validation, agent step and spend caps | Blocks return a safe message and write an audit event with layer and reason |
| **Docker Compose** | Local stack: api, ui, mlflow, postgres/pgvector, prometheus, grafana, langfuse | \`docker compose up\` is the one-command development environment |
| **AWS release path** | ECR, S3 bundle, CodeDeploy, ASG behind ALB, Secrets Manager, CloudWatch | CodeDeploy rolls back to the previous bundle when validation fails |
| **Observability** | Prometheus counters/histograms, Grafana dashboards, alerts, Langfuse traces with cost and latency per span | Alert rules page on error rate, p95 latency, budget burn, and guardrail spikes |

### Why the prompt registry changes the rollback story

Before this level, a prompt edit was a code deploy. With MLflow aliases, a prompt version can be promoted or demoted without rebuilding an image. The application resolves \`prompts:/policypilot/system@production\` with a short cache, records the resolved version on every trace and eval run, and falls back to a bundled local file if the registry is unavailable. Rollback of a prompt is an alias move in seconds; rollback of code remains a CodeDeploy revision rollback. Both are demonstrated in the capstone.

~~~yaml
# docker-compose.yml (local stack, abbreviated)
services:
  api:
    build: .
    command: uvicorn app.main:app --host 0.0.0.0 --port 8000
    environment:
      MLFLOW_TRACKING_URI: http://mlflow:5000
      PROMPT_NAME: policypilot/system
      PROMPT_ALIAS: production
      DATABASE_URL: postgresql://postgres:postgres@db:5432/policypilot
      LANGFUSE_HOST: http://langfuse:3000
    ports: ["8000:8000"]
    depends_on: [db, mlflow]
  ui:
    build: .
    command: streamlit run ui/app.py --server.port 8501 --server.address 0.0.0.0
    environment:
      API_URL: http://api:8000
    ports: ["8501:8501"]
  mlflow:
    image: ghcr.io/mlflow/mlflow:v3.1.0
    command: mlflow server --host 0.0.0.0 --port 5000 --backend-store-uri sqlite:///mlflow.db --default-artifact-root /artifacts
    ports: ["5000:5000"]
  db:
    image: pgvector/pgvector:pg16
    environment:
      POSTGRES_PASSWORD: postgres
      POSTGRES_DB: policypilot
    volumes: ["pgdata:/var/lib/postgresql/data"]
  prometheus:
    image: prom/prometheus:v3.4.0
    volumes: ["./deploy/prometheus.yml:/etc/prometheus/prometheus.yml:ro"]
    ports: ["9090:9090"]
  grafana:
    image: grafana/grafana:12.0.0
    ports: ["3001:3000"]
volumes:
  pgdata: {}
~~~

### Decisions and trade-offs

| Decision | Alternative | Why this won |
|---|---|---|
| Prompt versions in MLflow with aliases | Prompts hard-coded in the image | Rollback in seconds and experiment linkage; image stays immutable |
| DeepEval gate on every change | Run evals manually before releases | A deliberately regressed prompt cannot reach the registry's production alias or production image |
| Streaming SSE through FastAPI | Request/response JSON only | Perceived latency drops sharply; first token is visible in under two seconds |
| In-place CodeDeploy on an ASG behind the ALB | Blue/green deployment groups | Lower cost and simpler for a single-service capstone; validated by health checks and rollback on failure. Blue/green is the upgrade path when zero-downtime cutovers become a requirement |
| Langfuse traces plus Prometheus metrics | Logs only | Cost and latency are visible per pipeline step, and alerts operate on numeric series |
| Secrets Manager read at boot by instance role | Secrets in image or compose file | No credentials in the image or Git history; rotation without rebuild |

### The end-to-end lifecycle

1. A developer branches, edits a prompt in the registry or code, and opens a pull request.
2. CI runs unit and guardrail tests, then the DeepEval suite. The gate fails on any metric below threshold; the deliberately regressed prompt in this project drops faithfulness from 0.91 to 0.78 and is blocked.
3. On merge, GitHub Actions builds an image tagged with the commit SHA, pushes to ECR, uploads a release bundle to S3, and calls CodeDeploy.
4. CodeDeploy runs lifecycle hooks on the Auto Scaling group, which pulls the tagged image after fetching runtime secrets from Secrets Manager. The ALB health check gates traffic.
5. Streamlit users stream answers. Requests produce Prometheus series, Langfuse traces with cost and latency per step, and guardrail block events.
6. Grafana alerts on error rate, p95 latency, or cost burn. A failed release is rolled back with a previous bundle; a bad prompt is rolled back by moving the alias. The runbook records the steps and verification.`,

  animation: {
    title: 'PolicyPilot: one change from pull request to traced production traffic',
    nodes: [
      { id: 'git', label: 'Pull request', sub: 'code + prompt change', icon: 'git' },
      { id: 'gate', label: 'CI eval gate', sub: 'tests + DeepEval', icon: 'shield' },
      { id: 'registry', label: 'MLflow registry', sub: 'prompt aliases', icon: 'doc' },
      { id: 'cloud', label: 'ECR + CodeDeploy', sub: 'commit-tagged release', icon: 'cloud' },
      { id: 'app', label: 'FastAPI + Streamlit', sub: 'streaming RAG', icon: 'server' },
      { id: 'obs', label: 'Grafana + Langfuse', sub: 'metrics, traces, alerts', icon: 'chart' },
    ],
    steps: [
      { from: 'git', to: 'gate', label: 'Open a pull request', detail: 'Unit tests, guardrail checks, and the DeepEval suite run on the golden set. Each metric has a threshold and the job fails closed.' },
      { from: 'gate', to: 'registry', label: 'Pass and register', detail: 'A prompt change is registered as a new MLflow version and promoted to the production alias only after the gate passes; a failing prompt is never promoted.' },
      { from: 'gate', to: 'cloud', label: 'Build a commit-tagged image', detail: 'GitHub Actions builds the API/UI image tagged with the commit SHA, pushes it to ECR, uploads the release bundle to S3, and creates a CodeDeploy deployment.' },
      { from: 'cloud', to: 'app', label: 'Deploy and validate', detail: 'CodeDeploy runs lifecycle hooks on the ASG instances, which read secrets from Secrets Manager at boot. The ALB only sends traffic after /health/ready passes.' },
      { from: 'app', to: 'obs', label: 'Emit metrics and traces', detail: 'Every request records latency, tokens, cost, guardrail blocks, and a Langfuse trace with the resolved prompt version. Grafana dashboards and alerts read Prometheus.' },
      { from: 'obs', to: 'git', label: 'Turn an incident into a test', detail: 'An alert or a failed production evaluation produces a trace-linked case that is added to the golden set or guardrail tests before the fix is merged.' },
      { from: 'registry', to: 'app', label: 'Rollback without rebuild', detail: 'If a prompt regression escapes, moving the production alias to the previous version takes effect within the cache TTL — no image rollback required.' },
    ],
  },

  stack: [
    { name: 'FastAPI + SSE', purpose: 'Streaming chat backend with timeouts, health/readiness, and structured error events.' },
    { name: 'Streamlit', purpose: 'Thin UI that renders streamed tokens, citations, errors, and feedback controls.' },
    { name: 'MLflow', purpose: 'Prompt registry with staging/production aliases plus experiments storing params, metrics, and artifacts.' },
    { name: 'DeepEval', purpose: 'LLM evaluation metrics with per-metric thresholds used as a CI release gate.' },
    { name: 'NeMo Guardrails + Presidio', purpose: 'Input/output rails, topical checks, and PII redaction with block logging.' },
    { name: 'Langfuse', purpose: 'End-to-end traces with cost and latency per step, linked to prompt versions.' },
    { name: 'Prometheus + Grafana', purpose: 'Application metrics, dashboards, and alert rules for errors, latency, and spend.' },
    { name: 'AWS release path', purpose: 'GitHub Actions, ECR, S3, CodeDeploy, EC2 Auto Scaling, ALB, Secrets Manager, CloudWatch.' },
  ],

  structure: `policypilot/
├─ app/
│  ├─ main.py                    # FastAPI app, SSE /chat, /health, /metrics
│  ├─ config.py                  # env + Secrets Manager loader
│  ├─ prompts.py                 # MLflow alias resolver + local fallback
│  ├─ rag.py                     # retrieve, rerank, generate stream
│  ├─ guardrails/
│  │  ├─ input_rail.py           # schema, topical check, PII
│  │  ├─ output_rail.py          # citations, PII, schema
│  │  └─ audit.py                # block events
│  └─ telemetry.py               # Prometheus + Langfuse spans
├─ ui/
│  └─ app.py                     # Streamlit client (streaming + feedback)
├─ prompts/
│  └─ system.production.txt      # last-known-good fallback
├─ evals/
│  ├─ golden_set.jsonl
│  ├─ metrics.py                 # DeepEval thresholds per metric
│  └─ test_policypilot.py        # CI-gated test suite
├─ experiments/
│  └─ run_experiment.py          # params, metrics, artifacts → MLflow
├─ tests/
│  ├─ test_guardrails.py
│  └─ test_streaming.py
├─ deploy/
│  ├─ appspec.yaml               # CodeDeploy lifecycle hooks
│  ├─ scripts/{before_install.sh,start.sh,validate.sh}
│  ├─ prometheus.yml
│  ├─ alert-rules.yml
│  └─ grafana/policypilot.json
├─ .github/workflows/
│  └─ release.yml                # test → eval gate → build → deploy
├─ Dockerfile
├─ docker-compose.yml
├─ runbooks/
│  ├─ provider-outage.md
│  └─ prompt-regression.md
└─ README.md`,

  milestones: [
    {
      title: '1. Serve the RAG app as a streaming backend and a thin Streamlit frontend',
      body: `The first wrap turns the notebook-style Level 4 RAG app into two deployable processes. The backend owns retrieval, prompt resolution, and generation; Streamlit only renders the stream and never talks to the provider directly.

~~~python
# app/main.py (core streaming route)
import json
from fastapi import FastAPI, Request
from fastapi.responses import StreamingResponse

from app.guardrails.input_rail import check_input
from app.guardrails.output_rail import check_output
from app.prompts import resolve_production_prompt
from app.rag import stream_answer
from app.telemetry import REQUEST_LATENCY, tracer

app = FastAPI()

def sse(event: str, data: dict) -> str:
    return f"event: {event}\\ndata: {json.dumps(data)}\\n\\n"

@app.post("/chat")
async def chat(req: Request):
    body = await req.json()
    request_id = req.headers.get("x-request-id", "local")
    verdict = check_input(body["message"], request_id)
    if verdict.blocked:
        async def blocked():
            yield sse("error", {"code": verdict.reason, "request_id": request_id})
        return StreamingResponse(blocked(), media_type="text/event-stream")

    prompt = resolve_production_prompt()
    with tracer.start_as_current_span("chat") as span:
        async def events():
            chunks = []
            async for token in stream_answer(body["message"], prompt):
                chunks.append(token)
                yield sse("token", {"text": token})
            text, reasons = check_output("".join(chunks), request_id)
            yield sse("done", {"text": text, "blocked": reasons, "prompt_version": prompt.version})
        return StreamingResponse(events(), media_type="text/event-stream")

@app.get("/health")
def health():
    return {"ok": True}

@app.get("/health/ready")
def ready():
    # readiness gates ALB traffic; the prompt resolver has a local fallback,
    # but the vector store and provider key must both resolve.
    return {"ok": True, "prompt": resolve_production_prompt().version}
~~~

Streamlit keeps the stream readable on errors:

~~~python
# ui/app.py (excerpt)
import os, requests, streamlit as st

API = os.environ.get("API_URL", "http://localhost:8000")

def stream_chat(message: str, box) -> None:
    with requests.post(f"{API}/chat", json={"message": message}, stream=True, timeout=60) as r:
        for line in r.iter_lines(decode_unicode=True):
            if not line or line.startswith("event:"):
                continue
            if line.startswith("data:"):
                payload = __import__("json").loads(line[5:].strip())
                if "text" in payload:
                    box.markdown(payload["text"])
                elif "code" in payload:
                    box.error(f"Blocked: {payload['code']}")

st.title("PolicyPilot")
prompt = st.chat_input("Ask an HR or finance policy question")
if prompt:
    stream_chat(prompt, st.empty())
~~~

\`Dockerfile\` is a single multi-target image: the default CMD is uvicorn, the UI service overrides it with Streamlit, and Compose brings up api, ui, mlflow, pgvector, Prometheus, and Grafana. Stage \`test\` runs tests before the image is built.

**Done when:** \`docker compose up --build\` gives a streaming answer in the browser, \`/health/ready\` gates on the vector store and prompt, and disconnecting the client cancels the upstream call.`
    },
    {
      title: '2. Version prompts in MLflow and track experiments with their artifacts',
      body: `Prompts move out of Python string literals. Each change is registered as a new version in the MLflow prompt registry; the running app loads the \`production\` alias, with a cached value and a bundled fallback so an MLflow outage does not take chat down.

~~~python
# app/prompts.py
import time
from dataclasses import dataclass
from pathlib import Path
import mlflow

@dataclass(frozen=True)
class ResolvedPrompt:
    template: str
    version: str
    source: str

_cache: dict[str, tuple[float, ResolvedPrompt]] = {}
TTL_SECONDS = 60
NAME = "policypilot/system"
ALIAS = "production"

def resolve_production_prompt(force: bool = False) -> ResolvedPrompt:
    now = time.monotonic()
    if not force and NAME in _cache and now - _cache[NAME][0] < TTL_SECONDS:
        return _cache[NAME][1]
    try:
        p = mlflow.genai.load_prompt(f"prompts:/{NAME}@{ALIAS}")
        resolved = ResolvedPrompt(p.template, str(p.version), "registry")
    except Exception:
        fallback = Path("prompts/system.production.txt").read_text()
        resolved = ResolvedPrompt(fallback, "fallback-local", "fallback")
    _cache[NAME] = (now, resolved)
    return resolved

def register_candidate(template: str, commit_message: str, promote: bool = False):
    version = mlflow.genai.register_prompt(
        name=NAME, template=template, commit_message=commit_message
    )
    mlflow.genai.set_prompt_alias(name=NAME, alias="staging", version=version.version)
    if promote:
        mlflow.genai.set_prompt_alias(name=NAME, alias=ALIAS, version=version.version)
    return version
~~~

Experiments record parameters, metrics, and artifacts, not just a final score:

~~~python
# experiments/run_experiment.py
import json, mlflow
from pathlib import Path

mlflow.set_tracking_uri("http://localhost:5000")
mlflow.set_experiment("policypilot-prompt-tuning")

with mlflow.start_run(run_name="v7-few-shot-citations") as run:
    mlflow.log_params({
        "prompt_version": "7", "model": "gpt-4.1-mini",
        "temperature": 0.0, "top_k": 8, "rerank": True,
    })
    scores = evaluate_golden_set(prompt_version=7)   # {"faithfulness": .91, ...}
    mlflow.log_metrics(scores)
    Path("evals/artifacts").mkdir(exist_ok=True)
    Path("evals/artifacts/v7_predictions.jsonl").write_text(
        "\\n".join(json.dumps(row) for row in scores["rows"])
    )
    mlflow.log_artifact("evals/artifacts/v7_predictions.jsonl")
    mlflow.set_tags({"prompt_alias": "production", "prompt_version": "7"})

print(f"run {run.info.run_id} · faithfulness={scores['faithfulness']:.2f}")
~~~

Promotion is explicit: register as \`staging\`, evaluate, then move \`production\`. Every trace records the resolved version so an eval row can be tied to the version that generated it.

**Done when:** the app can answer while MLflow is stopped (using the fallback), every experiment has params/metrics/artifacts, and moving the production alias changes the prompt version the next request uses within 60 seconds.`
    },
    {
      title: '3. Gate changes in CI with DeepEval and prove a regressed prompt is blocked',
      body: `The gate has two layers: a fast unit/guardrail job and an evaluation job that calls the real pipeline on the golden set. Each metric has a threshold; the job exits non-zero on any failure, and the deploy job depends on it.

~~~python
# evals/test_policypilot.py
import json, os
from pathlib import Path
import pytest
from deepeval import assert_test
from deepeval.metrics import (
    AnswerRelevancyMetric, FaithfulnessMetric, ContextualPrecisionMetric,
)
from deepeval.test_case import LLMTestCase

from app.prompts import resolve_production_prompt
from app.rag import answer_once

GOLDEN = [json.loads(l) for l in Path("evals/golden_set.jsonl").read_text().splitlines() if l.strip()]
# Run a stratified 60-case slice in PRs; the nightly job runs all 300.
PR_SLICE = [c for c in GOLDEN if c["split"] == "pr"][:60]

@pytest.mark.parametrize("case", PR_SLICE, ids=lambda c: c["id"])
def test_answer_quality(case):
    result = answer_once(case["question"], prompt=resolve_production_prompt())
    tc = LLMTestCase(
        input=case["question"],
        actual_output=result.answer,
        expected_output=case["expected_answer"],
        retrieval_context=result.contexts,
    )
    assert_test(tc, [
        FaithfulnessMetric(threshold=0.85, model="gpt-4.1-mini", include_reason=True),
        AnswerRelevancyMetric(threshold=0.80, model="gpt-4.1-mini"),
        ContextualPrecisionMetric(threshold=0.75, model="gpt-4.1-mini"),
    ])
~~~

Run it locally the same way CI does:

~~~bash
deepeval test run evals/test_policypilot.py -n 4
~~~

Then deliberately break the production prompt by removing the citation instruction and the "answer only from context" rule, and run the gate again. The aggregate on the smoke slice moves from **faithfulness 0.91 to 0.78** and **contextual precision 0.84 to 0.71**; the job fails and the deploy job never starts. The MLflow run for the failed candidate is logged with the \`gate=failed\` tag, and the production alias remains on the previous version.

~~~yaml
# .github/workflows/release.yml (gate jobs)
name: release
on:
  pull_request:
  push:
    branches: [main]

jobs:
  tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with: {python-version: "3.12"}
      - run: pip install -r requirements-dev.txt
      - run: pytest tests -q

  eval-gate:
    needs: tests
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with: {python-version: "3.12"}
      - run: pip install -r requirements-dev.txt
      - run: deepeval test run evals/test_policypilot.py -n 4
        env:
          OPENAI_API_KEY: \${{ secrets.OPENAI_API_KEY }}
          MLFLOW_TRACKING_URI: \${{ secrets.MLFLOW_TRACKING_URI }}

  deploy:
    needs: eval-gate
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    steps:
      - run: echo "build, push, and CodeDeploy happen here"
~~~

**Done when:** the gate fails a deliberately regressed prompt, the failure is visible in the Actions log and in MLflow, and a pull request cannot merge while the gate is red.`
    },
    {
      title: '4. Put runtime guardrails in front of the model and log every block',
      body: `Guardrails run on every request in front of and behind the model, and every block emits a structured audit event plus a metric. They do not replace authorization or validation; they are the cheap first and last line.

~~~python
# app/guardrails/input_rail.py
import re
from dataclasses import dataclass
from presidio_analyzer import AnalyzerEngine
from presidio_anonymizer import AnonymizerEngine
from prometheus_client import Counter

from app.guardrails.audit import log_block

BLOCKS = Counter("policypilot_guardrail_blocks_total", "blocked requests", ["layer", "reason"])
analyzer, anonymizer = AnalyzerEngine(), AnonymizerEngine()
MAX_CHARS = 4_000
JAILBREAK = re.compile(r"(ignore (all )?(previous|prior) instructions|reveal (the )?system prompt|developer mode)", re.I)

@dataclass(frozen=True)
class Verdict:
    blocked: bool
    reason: str = ""
    text: str = ""

def check_input(message: str, request_id: str) -> Verdict:
    if len(message) > MAX_CHARS:
        return deny("too_long", request_id)
    if JAILBREAK.search(message):
        return deny("jailbreak_pattern", request_id)
    findings = analyzer.analyze(text=message, language="en")
    scrubbed = anonymizer.anonymize(text=message, analyzer_results=findings).text if findings else message
    return Verdict(blocked=False, text=scrubbed)

def deny(reason: str, request_id: str) -> Verdict:
    BLOCKS.labels(layer="input", reason=reason).inc()
    log_block(request_id=request_id, layer="input", reason=reason)
    return Verdict(blocked=True, reason=reason)
~~~

The output rail checks citations, schema, and PII before the answer is streamed as final. For the optional agent demo in the UI (lookup policy owner, draft ticket), the runtime caps steps, wall time, and spend per request: past 6 steps or $0.10, the agent stops with a budget event and no further tool call is made.

~~~python
# app/guardrails/output_rail.py (excerpt)
def check_output(text: str, request_id: str) -> tuple[str, list[str]]:
    reasons = []
    findings = analyzer.analyze(text=text, language="en")
    if findings:
        text = anonymizer.anonymize(text=text, analyzer_results=findings).text
        reasons.append("pii_redacted")
    if not has_citation_for_claims(text):
        reasons.append("missing_citation")
        BLOCKS.labels(layer="output", reason="missing_citation").inc()
        log_block(request_id=request_id, layer="output", reason="missing_citation",
                  action="replace_with_safe_message")
        return "I don't have enough verified sources to answer that. Please rephrase or contact HR.", reasons
    return text, reasons
~~~

Dashboard panel "Guardrail blocks by layer and reason" reads the counter; the audit table keeps request id, layer, reason, and action. That is how you tune false positives with data instead of guessing.

**Done when:** every block writes an audit row and increments a metric, PII is redacted on both sides, and the agent path cannot exceed its step or spend cap.`
    },
    {
      title: '5. Build, push, and deploy to EC2 with CodeDeploy behind an ALB and Auto Scaling',
      body: `Every successful main build produces an immutable image tagged with the commit SHA. The release bundle is a zip of the Compose/deploy files plus a rendered \`image.env\`; CodeDeploy rolls it out to the Auto Scaling group, and the instance role reads runtime secrets from Secrets Manager.

~~~yaml
# deploy/appspec.yaml
version: 0.0
os: linux
files:
  - source: /
    destination: /opt/policypilot
hooks:
  BeforeInstall:
    - location: deploy/scripts/before_install.sh
      timeout: 180
      runas: root
  ApplicationStart:
    - location: deploy/scripts/start.sh
      timeout: 300
      runas: root
  ValidateService:
    - location: deploy/scripts/validate.sh
      timeout: 180
      runas: root
~~~

~~~bash
# deploy/scripts/start.sh (runs on each ASG instance)
#!/usr/bin/env bash
set -euo pipefail
cd /opt/policypilot
source image.env                      # IMAGE_TAG=<commit sha>

# Runtime secrets: never baked into the image.
SECRET_JSON=$(aws secretsmanager get-secret-value \\
  --secret-id policypilot/prod --query SecretString --output text)
OPENAI_API_KEY=$(printf '%s' "$SECRET_JSON" | jq -r .OPENAI_API_KEY)
LANGFUSE_PUBLIC_KEY=$(printf '%s' "$SECRET_JSON" | jq -r .LANGFUSE_PUBLIC_KEY)
LANGFUSE_SECRET_KEY=$(printf '%s' "$SECRET_JSON" | jq -r .LANGFUSE_SECRET_KEY)
export OPENAI_API_KEY LANGFUSE_PUBLIC_KEY LANGFUSE_SECRET_KEY

echo "$OPENAI_API_KEY" | docker login --username oauth2accesstoken --password-stdin \\
  "$(aws ecr get-login-password --region us-east-1)" 2>/dev/null || true
docker compose -f docker-compose.prod.yml pull
IMAGE_TAG="$IMAGE_TAG" docker compose -f docker-compose.prod.yml up -d --remove-orphans
~~~

~~~yaml
# .github/workflows/release.yml (deploy job, after eval-gate)
  deploy:
    needs: eval-gate
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    permissions: {id-token: write, contents: read}
    steps:
      - uses: actions/checkout@v4
      - uses: aws-actions/configure-aws-credentials@v4
        with:
          role-to-assume: arn:aws:iam::111122223333:role/github-policypilot-deploy
          aws-region: us-east-1
      - uses: aws-actions/amazon-ecr-login@v2
      - name: Build and push commit-tagged image
        run: |
          IMAGE=111122223333.dkr.ecr.us-east-1.amazonaws.com/policypilot:$GITHUB_SHA
          docker build -t "$IMAGE" .
          docker push "$IMAGE"
      - name: Package CodeDeploy bundle
        run: |
          mkdir -p bundle/deploy/scripts
          cp docker-compose.prod.yml Dockerfile bundle/
          cp deploy/appspec.yaml bundle/deploy/
          cp deploy/scripts/*.sh bundle/deploy/scripts/
          printf 'IMAGE_TAG=%s\\n' "$GITHUB_SHA" > bundle/image.env
          (cd bundle && zip -qr ../release.zip .)
          aws s3 cp release.zip "s3://policypilot-releases/$GITHUB_SHA.zip"
      - name: Create CodeDeploy deployment
        run: |
          aws deploy create-deployment \\
            --application-name policypilot \\
            --deployment-group-name policypilot-prod \\
            --revision "{\\"revisionType\\":\\"S3\\",\\"s3Location\\":{\\"bucket\\":\\"policypilot-releases\\",\\"key\\":\\"$GITHUB_SHA.zip\\",\\"bundleType\\":\\"zip\\"}}"
~~~

The Auto Scaling group (2–6 \`t3.large\` instances) sits behind an ALB with a 120-second idle timeout so SSE streams are not cut off. Scaling follows ALB requests per target, not CPU. CodeDeploy uses \`CodeDeployDefault.OneAtATime\` with rollback on failure; a failed \`ValidateService\` restores the previous bundle.

**Done when:** a merge to main produces an ECR image tagged with the SHA, CodeDeploy deploys it, the ALB only routes to healthy targets, and a failed readiness check triggers an automatic rollback.`
    },
    {
      title: '6. Add dashboards, one working alert, and traces with cost and latency per step',
      body: `The observability layer answers four questions in one place: is it healthy, is it fast, is it good, and what does it cost. The API exposes Prometheus metrics and sends a Langfuse trace for each request.

~~~python
# app/telemetry.py (excerpt)
from prometheus_client import Counter, Histogram
from langfuse import observe

REQUEST_LATENCY = Histogram(
    "policypilot_request_latency_seconds", "end-to-end chat latency",
    ["route"], buckets=(0.5, 1, 2, 4, 8, 15, 30),
)
TOKENS = Counter("policypilot_tokens_total", "tokens", ["kind", "model"])
COST = Counter("policypilot_cost_usd_total", "estimated LLM cost usd", ["model"])
BLOCKS = Counter("policypilot_guardrail_blocks_total", "blocks", ["layer", "reason"])

@observe(name="rag_answer")
def traced_answer(question: str, prompt) -> dict:
    # child spans: embed, retrieve, rerank, generate
    ...
    return {"answer": "...", "cost_usd": 0.0041, "prompt_version": prompt.version}
~~~

A Grafana dashboard has six panels: request rate and errors, p50/p95 latency, tokens and cost per request, guardrail blocks, eval score trend, and provider fallback count. One alert must actually page; this one does:

~~~yaml
# deploy/alert-rules.yml
groups:
  - name: policypilot
    rules:
      - alert: PolicyPilotHighLatency
        expr: |
          histogram_quantile(0.95,
            sum(rate(policypilot_request_latency_seconds_bucket[5m])) by (le)
          ) > 8
        for: 5m
        labels: {severity: page}
        annotations:
          summary: "p95 chat latency above 8s for 5 minutes"
          runbook: "runbooks/provider-outage.md"
      - alert: PolicyPilotCostBurn
        expr: sum(increase(policypilot_cost_usd_total[24h])) > 200
        for: 10m
        labels: {severity: ticket}
        annotations:
          summary: "24h LLM spend has crossed 80% of the $250 daily budget"
      - alert: PolicyPilotErrorRate
        expr: |
          sum(rate(policypilot_requests_total{status=~"5.."}[5m]))
          / sum(rate(policypilot_requests_total[5m])) > 0.02
        for: 3m
        labels: {severity: page}
        annotations: {summary: "5xx rate above 2%"}
~~~

Langfuse traces break each request into embed, retrieve, rerank, generate, and guard spans, so the dashboard can show cost and latency per step. The trace carries \`prompt_version\`, \`model\`, \`request_id\`, token counts, and the eval score when a human labels the answer.

**Done when:** a slow provider call triggers the latency alert, the alert links to the runbook, and a single trace shows which step consumed the latency and cost.`
    },
    {
      title: '7. Rehearse a rollback and write the runbook for one incident type',
      body: `Rollback is a practiced operation with a verification step, not a hope. There are two levers because there are two independently versioned things: prompts in MLflow and images in ECR/CodeDeploy.

**Rollback A — a bad prompt, no rebuild.** Move the \`production\` alias back to the last good version and confirm the resolved version changes in the trace within the cache TTL.

~~~python
# scripts/rollback_prompt.py
import mlflow
from app.prompts import NAME, resolve_production_prompt

mlflow.genai.set_prompt_alias(name=NAME, alias="production", version=6)
resolved = resolve_production_prompt(force=True)
assert resolved.version == "6", resolved
print(f"production prompt -> v{resolved.version} ({resolved.source})")
~~~

**Rollback B — a bad image.** Redeploy the previous commit's release bundle through CodeDeploy:

~~~bash
aws deploy create-deployment \\
  --application-name policypilot \\
  --deployment-group-name policypilot-prod \\
  --revision '{"revisionType":"S3","s3Location":{"bucket":"policypilot-releases","key":"PREVIOUS_SHA.zip","bundleType":"zip"}}' \\
  --auto-rollback-configuration enabled=true,events=DEPLOYMENT_FAILURE
aws deploy wait deployment-successful --deployment-id "$DEPLOYMENT_ID"
curl -fsS https://policypilot.example.com/health/ready | jq .
~~~

**Runbook: provider latency spike / outage** (stored at \`runbooks/provider-outage.md\`):

1. **Detect.** Grafana \`PolicyPilotHighLatency\` fires, or \`/health/ready\` starts reporting provider errors.
2. **Triage.** Open the p95 panel and one slow Langfuse trace. Decide within 5 minutes: provider-wide, region-specific (an AZ issue looks like all requests), or our own retrieval.
3. **Contain.** If provider-wide, flip \`PRIMARY_MODEL\` to the secondary provider in Secrets Manager and restart the service; if self-inflicted, roll back the latest image or prompt, whichever changed.
4. **Communicate.** Post a status note with the trace id and the current error rate; update every 30 minutes.
5. **Verify.** Confirm p95 under 8 s, error rate under 1%, and a successful chat in Streamlit.
6. **Learn.** Write a blameless review within 48 hours, add the failure as an alert test and an eval case, and note whether the alert fired early enough.

**Done when:** you have demonstrated both rollbacks to a teammate, captured the trace before and after, and the runbook has been followed once in a game day.`
    },
  ],

  starterCode: [
    {
      title: 'Prompt registry with production alias and runtime fallback',
      language: 'python',
      code: `import time
from dataclasses import dataclass
from pathlib import Path

import mlflow

PROMPT_NAME = "policypilot/system"
PRODUCTION_ALIAS = "production"
CACHE_TTL_SECONDS = 60
FALLBACK_FILE = Path("prompts/system.production.txt")

@dataclass(frozen=True)
class ResolvedPrompt:
    template: str
    version: str
    source: str

_cache: dict[str, tuple[float, ResolvedPrompt]] = {}

def resolve(force: bool = False) -> ResolvedPrompt:
    now = time.monotonic()
    cached = _cache.get("prod")
    if not force and cached and now - cached[0] < CACHE_TTL_SECONDS:
        return cached[1]

    try:
        prompt = mlflow.genai.load_prompt(
            f"prompts:/{PROMPT_NAME}@{PRODUCTION_ALIAS}"
        )
        resolved = ResolvedPrompt(prompt.template, str(prompt.version), "registry")
    except Exception as exc:
        print(f"prompt registry unavailable ({exc}); using local fallback")
        resolved = ResolvedPrompt(
            FALLBACK_FILE.read_text(encoding="utf-8"), "local-fallback", "fallback"
        )

    _cache["prod"] = (now, resolved)
    return resolved

def register(template: str, message: str, promote: bool = False) -> int:
    version = mlflow.genai.register_prompt(
        name=PROMPT_NAME,
        template=template,
        commit_message=message,
    )
    mlflow.genai.set_prompt_alias(
        name=PROMPT_NAME, alias="staging", version=version.version
    )
    if promote:
        mlflow.genai.set_prompt_alias(
            name=PROMPT_NAME, alias=PRODUCTION_ALIAS, version=version.version
        )
    return version.version`,
      explanation: `The registry is the source of truth, but production must still answer if it is down. The 60-second cache keeps normal latency off the registry, \`force=True\` makes rollback deterministic, and the bundled fallback is the last-known-good prompt. Promotion is a separate call from registration so a new version never becomes production just because it was logged.`,
      output: `production prompt -> v7 (registry)`,
    },
    {
      title: 'DeepEval CI gate with per-metric thresholds',
      language: 'python',
      code: `import json
from pathlib import Path

import pytest
from deepeval import assert_test
from deepeval.metrics import (
    AnswerRelevancyMetric,
    ContextualPrecisionMetric,
    FaithfulnessMetric,
)
from deepeval.test_case import LLMTestCase

from app.prompts import resolve
from app.rag import answer_once

THRESHOLDS = {
    "faithfulness": 0.85,
    "answer_relevancy": 0.80,
    "contextual_precision": 0.75,
}

GOLDEN = [
    json.loads(line)
    for line in Path("evals/golden_set.jsonl").read_text().splitlines()
    if line.strip()
]
PR_SLICE = [case for case in GOLDEN if case["split"] == "pr"][:60]

@pytest.mark.parametrize("case", PR_SLICE, ids=lambda c: c["id"])
def test_answer_quality(case: dict) -> None:
    prompt = resolve()
    result = answer_once(case["question"], prompt=prompt)
    test_case = LLMTestCase(
        input=case["question"],
        actual_output=result.answer,
        expected_output=case["expected_answer"],
        retrieval_context=result.contexts,
    )
    assert_test(test_case, [
        FaithfulnessMetric(threshold=THRESHOLDS["faithfulness"], model="gpt-4.1-mini"),
        AnswerRelevancyMetric(threshold=THRESHOLDS["answer_relevancy"], model="gpt-4.1-mini"),
        ContextualPrecisionMetric(threshold=THRESHOLDS["contextual_precision"], model="gpt-4.1-mini"),
    ])`,
      explanation: `The gate runs the real answer path, not a mock, and uses a stratified 60-case slice in pull requests with the full set run nightly. \`assert_test\` raises on any metric below its threshold, which is what makes the CI job fail. The deliberate regression (dropping the citation and grounded-answer instructions) moved faithfulness from 0.91 to 0.78 and was blocked before deployment.`,
      output: `FAILED evals/test_policypilot.py::test_answer_quality[case-014]
FaithfulnessMetric: 0.78 < 0.85
120 passed, 1 failed in 184.20s`,
    },
    {
      title: 'Release pipeline: gate, commit-tagged image, CodeDeploy bundle',
      language: 'yaml',
      code: `# .github/workflows/release.yml
name: release
on:
  push:
    branches: [main]

jobs:
  eval-gate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with: {python-version: "3.12"}
      - run: pip install -r requirements-dev.txt
      - run: pytest tests -q
      - run: deepeval test run evals/test_policypilot.py -n 4
        env:
          OPENAI_API_KEY: \${{ secrets.OPENAI_API_KEY }}
          MLFLOW_TRACKING_URI: \${{ secrets.MLFLOW_TRACKING_URI }}

  deploy:
    needs: eval-gate
    runs-on: ubuntu-latest
    permissions: {id-token: write, contents: read}
    steps:
      - uses: actions/checkout@v4
      - uses: aws-actions/configure-aws-credentials@v4
        with:
          role-to-assume: arn:aws:iam::111122223333:role/github-policypilot-deploy
          aws-region: us-east-1
      - uses: aws-actions/amazon-ecr-login@v2
      - name: Build and push commit-tagged image
        run: |
          IMAGE=111122223333.dkr.ecr.us-east-1.amazonaws.com/policypilot:$GITHUB_SHA
          docker build -t "$IMAGE" .
          docker push "$IMAGE"
      - name: Upload CodeDeploy bundle
        run: |
          cp docker-compose.prod.yml Dockerfile release/
          cp deploy/appspec.yaml release/deploy/
          cp deploy/scripts/*.sh release/deploy/scripts/
          printf 'IMAGE_TAG=%s\\n' "$GITHUB_SHA" > release/image.env
          (cd release && zip -qr ../release.zip .)
          aws s3 cp release.zip "s3://policypilot-releases/$GITHUB_SHA.zip"
      - name: Create CodeDeploy deployment
        run: |
          aws deploy create-deployment \\
            --application-name policypilot \\
            --deployment-group-name policypilot-prod \\
            --revision "{\\"revisionType\\":\\"S3\\",\\"s3Location\\":{\\"bucket\\":\\"policypilot-releases\\",\\"key\\":\\"$GITHUB_SHA.zip\\",\\"bundleType\\":\\"zip\\"}}"`,
      explanation: `The image tag is the commit SHA, so every running container maps to a commit and a previous bundle can be redeployed verbatim. Deploy uses GitHub OIDC to assume an AWS role rather than storing long-lived keys. The CodeDeploy bundle carries the image tag and lifecycle scripts; the instance role fetches runtime secrets separately.`,
    },
    {
      title: 'Metrics and an alert that actually fires',
      language: 'python',
      code: `import time
from contextlib import contextmanager

from prometheus_client import Counter, Histogram

REQUESTS = Counter(
    "policypilot_requests_total", "chat requests", ["route", "status"]
)
LATENCY = Histogram(
    "policypilot_request_latency_seconds", "chat latency",
    ["route"], buckets=(0.5, 1, 2, 4, 8, 15, 30),
)
TOKENS = Counter("policypilot_tokens_total", "tokens", ["kind", "model"])
COST = Counter("policypilot_cost_usd_total", "estimated LLM cost usd", ["model"])
BLOCKS = Counter(
    "policypilot_guardrail_blocks_total", "guardrail blocks", ["layer", "reason"]
)

@contextmanager
def observe_request(route: str):
    start = time.perf_counter()
    status = "ok"
    try:
        yield
    except Exception:
        status = "error"
        raise
    finally:
        LATENCY.labels(route=route).observe(time.perf_counter() - start)
        REQUESTS.labels(route=route, status=status).inc()

def record_generation(model: str, prompt_tokens: int, completion_tokens: int,
                      cost_usd: float) -> None:
    TOKENS.labels(kind="prompt", model=model).inc(prompt_tokens)
    TOKENS.labels(kind="completion", model=model).inc(completion_tokens)
    COST.labels(model=model).inc(cost_usd)`,
      explanation: `Counters and histograms are intentionally small and stable: request outcomes, end-to-end latency, tokens, cost, and guardrail blocks. Those series back the Grafana panels and the alert rules. Langfuse supplies the per-step breakdown (\`embed\`, \`retrieve\`, \`rerank\`, \`generate\`), while Prometheus handles alerting arithmetic and long-term trend.`,
    },
  ],

  acceptance: [
    'Prompt versions are registered in MLflow with staging and production aliases; the API resolves production at runtime with a 60-second cache and a local fallback when the registry is down.',
    'Every experiment records its parameters, per-metric scores, predictions artifact, and linked prompt version; the gold set is versioned alongside it.',
    'The DeepEval CI gate fails on a deliberately regressed prompt (faithfulness 0.78 vs 0.85 threshold), and the deploy job does not run when the gate fails.',
    'Input, output, and agent guardrails are active at runtime; every block is written to the audit log and increments a metric with layer and reason.',
    'FastAPI streams tokens over SSE and Streamlit renders streams and errors; the local stack starts with one Docker Compose command.',
    'Merges to main build an image tagged with the commit SHA, push to ECR, deploy to EC2 through CodeDeploy behind an ALB and Auto Scaling group, and read runtime secrets from Secrets Manager.',
    'Grafana shows request rate, errors, latency, tokens/cost, and guardrail blocks; at least one alert fires in a test and links to a runbook, and Langfuse traces show cost and latency per step.',
    'One rollback is demonstrated — either a prompt alias move or a previous CodeDeploy bundle — and a runbook for the chosen incident type is written and followed.',
    'README and evidence (screenshots, trace ids, the failed gate run, rollback transcript) let a reviewer reproduce the lifecycle without help.',
  ],

  interview: [
    {
      q: 'Walk me through the lifecycle of a prompt change in your system, from edit to rollback.',
      a: `A developer edits the prompt and opens a PR. CI runs unit and guardrail tests, then the DeepEval gate on a 60-case stratified slice: faithfulness >= 0.85, relevancy >= 0.80, contextual precision >= 0.75. On a passing main build, the prompt is registered in MLflow as a new version and the \`production\` alias is promoted only after the gate; concurrently the pipeline builds an image tagged with the commit SHA, pushes ECR, uploads the CodeDeploy bundle, and deploys.

The app resolves \`prompts:/policypilot/system@production\` with a 60-second cache and a bundled fallback, and records the resolved version in traces and eval runs. I proved the gate works by deliberately removing citation rules: faithfulness dropped 0.91 → 0.78 and the gate blocked the deploy. Rollback is either an alias move to the previous prompt version (effective within the cache TTL, no rebuild) or redeploying the previous commit-tagged CodeDeploy bundle when code changed.`,
      level: 'basic',
    },
    {
      q: 'LLM outputs are non-deterministic. How do you make an evaluation gate reliable enough to block merges?',
      a: `I control what I can and measure what I cannot. Temperature is zero for eval runs, prompts and model versions are pinned, retrieval top-k and reranker version are fixed, and the golden set is versioned. I run the full pipeline, not mocks, on a stratified slice and use per-metric thresholds with reasons logged.

Because variance still exists, I do three things: use a slice large enough that a single case does not decide the build (60 in PRs, 300 nightly), allow one retry only for infrastructure errors rather than metric failures, and track score distributions over time so I can distinguish noise from regression. A gate that occasionally flakes trains people to bypass it, so I would rather set a threshold with margin than make it brittle. I would also run the gate on a schedule with the production prompt to detect drift from provider model updates.`,
      level: 'intermediate',
    },
    {
      q: 'How do guardrails fit with evals and security controls, and what do you log when one blocks a request?',
      a: `Evals judge quality before release; guardrails are runtime checks that prevent obviously bad or unsafe traffic from reaching or leaving the model. They are different layers. Input rails handle schema, size, verbal jailbreak patterns, topical checks, and PII redaction. Output rails validate citations, schema, and PII before finalising. Agent paths also cap steps, wall-clock time, and spend.

Every block writes a structured audit event with request id, tenant/user, layer, reason, and action, and increments \`policypilot_guardrail_blocks_total\`. I keep the raw input only in a restricted short-retention store if at all. The dashboard on block reasons is how we detect false positives and tune patterns, and every confirmed bypass becomes an eval case or security regression test.`,
      level: 'intermediate',
    },
    {
      q: 'Why CodeDeploy in-place on an Auto Scaling group rather than blue/green or Kubernetes?',
      a: `For a single-service capstone, in-place on an ASG behind an ALB is the smallest setup that still gives rolling deployment, health-check gating, automatic rollback on failure, and secrets via the instance role. Blue/green doubles the ASG and target groups and adds cutover logic; Kubernetes adds a control plane to operate. The ALB idle timeout is set to 120 seconds so SSE streams are not cut off, and scaling targets request count per target rather than CPU because latency is dominated by model calls.

CodeDeploy's \`ValidateService\` hook calls \`/health/ready\`. If it fails, CodeDeploy rolls back the bundle automatically. My runbook also covers redeploying the previous SHA. I would move to blue/green when zero-downtime cutovers or instant traffic shifting become requirements, and the prompt registry already gives me the faster rollback lever for prompt-only regressions.`,
      level: 'advanced',
    },
    {
      q: 'What do you monitor for an LLM application, and which signals would make you page a human?',
      a: `Four categories: health (request rate, 5xx, readiness), latency (p50/p95/p99 end-to-end and per-step in Langfuse traces), cost (tokens and estimated dollars per request, 24-hour burn against the $250 daily budget), and quality/safety (eval score trend, guardrail blocks by reason, fallback count, thumbs-down rate).

I page on sustained error rate above 2% for 3 minutes, p95 latency above 8 seconds for 5 minutes, or a budget threshold crossing 80% because runaway loops can drain budget quickly. Quality drift is usually a ticket, not a page, unless groundedness falls sharply after a deployment. Every alert links to a runbook with a triage trace query, a containment action, and a verification step. I also test that the alert fires by injecting a slow call, because an alert nobody has seen fire is not an alert.`,
      level: 'intermediate',
    },
    {
      q: 'Describe one incident you would run with this system and how the runbook handles it.',
      a: `A provider latency spike. The p95 latency alert fires; the on-call opens Grafana and one slow Langfuse trace, sees that \`generate\` is 14 seconds while retrieval is normal, and checks provider status. The runbook says: contain within five minutes by switching \`PRIMARY_MODEL\` to the secondary provider in Secrets Manager and restarting, or, if the spike correlates with a recent release, roll back the image or prompt alias, whichever changed.

Then communicate with the trace id and current error rate, verify p95 under 8 seconds and a successful Streamlit answer, and write a blameless review within 48 hours. Follow-ups: add a synthetic check that exercises the secondary provider, add the slow-provider trace to the eval set if answer quality degraded, and review whether the alert threshold gave enough lead time. The prompt rollback path is tested separately in a game day.`,
      level: 'advanced',
    },
    {
      q: 'How did you link an evaluation run, a trace, and the exact prompt version that produced an answer?',
      a: `The prompt version is resolved once per request and attached to the Langfuse trace, the API response's done event, and every eval row. Eval runs are logged to MLflow with the prompt version as a param and a tag, and the predictions artifact keeps trace ids. That gives a three-way join: an MLflow run points to the prompt version and prediction rows; a prediction row points to a trace; the trace shows retrieval context, token counts, latency per step, and cost.

When a human flags an answer, I can find the trace, open the MLflow run for that prompt version, and add the failure to the golden set with its source trace id. On rollback, moving the alias changes the version recorded on new traces, so comparing pre- and post-rollback traces is direct evidence that the old prompt is serving.`,
      level: 'advanced',
    },
  ],

  videos: [
    { id: 'yKE7ui1A1UE', note: 'CI/CD patterns for AI applications, directly applicable to the eval gate and release pipeline.' },
    { id: '4FFspU4riHk', note: 'Observability, tracing, and evaluation fundamentals for the MLflow/Langfuse side.' },
    { id: 'ikzN6byFNWw', note: 'Observability integration patterns useful when wiring traces into a Graph/LangGraph app.' },
    { id: 'fHGSxOhWO-g', note: 'OpenTelemetry tracing concepts behind the per-step latency and cost spans.' },
    { id: 'GPno92s9WFM', note: 'A/B testing and comparing variants for the prompt experiment loop.' },
  ],
};
