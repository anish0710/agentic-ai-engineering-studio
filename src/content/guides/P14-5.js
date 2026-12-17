export default {
  summary:
    'Portfolio project 5: a monitored production LLM API, a small gateway in front of several model providers with request routing, automatic fallback, per-user and global cost caps, OpenTelemetry tracing, Prometheus metrics and alerts, so you can tell a convincing "ops story" in interviews.',
  difficulty: 'advanced',
  estMinutes: 180,
  whyInterviewersAsk: [
    'Most LLM features fail in production on reliability and cost, not on prompt quality. Teams hire people who have dealt with that.',
    'Routing, fallback, budgets and tracing are the Level 10 (LLMOps) topics most often turned into system-design questions.',
    'A dashboard screenshot and a chaos test ("I killed the primary provider and p95 stayed under 3 s") are rare, memorable portfolio evidence.',
    'It shows you can reason in numbers: tokens, dollars, p95 latency, error rates, SLOs.',
  ],
  keyTerms: [
    { term: 'LLM gateway', definition: 'A service between your apps and model providers that centralises auth, routing, retries, fallback, budgets, caching and telemetry.' },
    { term: 'Routing', definition: 'Choosing a model per request (cheap vs strong, by task type, length, tenant tier or a classifier).' },
    { term: 'Fallback chain', definition: 'An ordered list of provider/model pairs tried when the previous one errors, times out or is rate-limited.' },
    { term: 'Circuit breaker', definition: 'After N consecutive failures a provider is skipped for a cool-down window, so you stop wasting time on a dead upstream.' },
    { term: 'Cost cap', definition: 'A hard spend limit per user/tenant/day and globally, enforced before calling the model.' },
    { term: 'Span / trace', definition: 'A span is one timed operation (an LLM call); a trace is the tree of spans for one request. OpenTelemetry is the standard API.' },
    { term: 'GenAI semantic conventions', definition: 'OpenTelemetry\'s standard attribute names for LLM calls, e.g. `gen_ai.request.model`, `gen_ai.usage.input_tokens`.' },
    { term: 'SLO', definition: 'Service Level Objective, a target such as "99% of requests succeed and p95 latency < 4 s over 30 days".' },
  ],
  concept: {
    analogy:
      'Think of an **airline operations centre**. Flights (requests) are assigned to the right aircraft (routing: small plane for a short hop, wide-body for long-haul). If an aircraft is grounded, passengers are rebooked on the next one (fallback). Fuel budgets are fixed per route (cost caps). Every flight has a black box and radar track (traces), and the big wall screen shows delays and cancellations in real time (metrics and alerts).',
    plain:
      'Your apps never call OpenAI or Anthropic directly. They call your gateway\'s `/v1/chat`. The gateway checks the caller\'s budget, picks a model, tries it with a timeout, and if that fails moves to the next provider. It records tokens, cost and latency for every call, emits a trace you can open when something looks wrong, and exposes metrics so a dashboard and alerts tell you about problems before users do.',
    precise:
      'The gateway is a stateless FastAPI service with a policy pipeline: **authenticate → budget pre-check (Redis) → route (rules/classifier → model tier) → execute with per-attempt timeout, bounded retries on retryable errors (429/5xx/timeouts), circuit breakers and an ordered cross-provider fallback → record usage (actual tokens × price) → emit telemetry**. Telemetry uses OpenTelemetry traces with GenAI semantic-convention attributes exported over OTLP (to Jaeger, Grafana Tempo, Phoenix, Langfuse or a vendor), and Prometheus metrics (request count, error rate, latency histograms, tokens, spend) driving SLO-based alerts.',
    internals: [
      {
        heading: '1. Architecture',
        body:
          '```text\nclient apps ──▶ FastAPI gateway /v1/chat\n                 │ 1 auth (API key → tenant)\n                 │ 2 budget pre-check ───────────▶ Redis  (spend:{tenant}:{date})\n                 │ 3 route: tier = classify(request)\n                 │ 4 execute chain[tier]:\n                 │      openai:gpt-4.1-mini ──✗ 429/timeout\n                 │      anthropic:claude-haiku-4-5 ──✓\n                 │    (circuit breaker skips providers that keep failing)\n                 │ 5 record actual cost ─────────▶ Redis INCRBYFLOAT\n                 │ 6 telemetry\n                 ├──▶ OTel spans ──OTLP──▶ Jaeger / Tempo / Phoenix / Langfuse\n                 └──▶ /metrics ──scrape──▶ Prometheus ──▶ Grafana dashboard + alerts\n```',
      },
      {
        heading: '2. Folder structure',
        body:
          '```text\nllm-gateway/\n├── pyproject.toml\n├── docker-compose.yml        # gateway, redis, jaeger, prometheus, grafana\n├── prometheus.yml\n├── app/\n│   ├── main.py               # FastAPI app, /v1/chat, /healthz, /metrics\n│   ├── config.py             # chains per tier, prices, budgets (pydantic-settings)\n│   ├── providers.py          # openai + anthropic adapters → normalised Result\n│   ├── router.py             # tier selection rules\n│   ├── resilience.py         # timeouts, retries, circuit breaker, fallback loop\n│   ├── budget.py             # Redis cost caps\n│   └── telemetry.py          # OTel tracer + Prometheus metrics\n├── tests/\n│   ├── test_fallback.py      # primary fails → secondary serves\n│   └── test_budget.py        # over-budget → 429\n├── load/locustfile.py        # load + chaos scenarios\n└── dashboards/gateway.json   # exported Grafana dashboard\n```',
      },
      {
        heading: '3. The ops story (what you say in the interview)',
        body:
          '1. **Routing:** "70% of traffic is short classification/extraction, so it goes to a mini model; long or reasoning-heavy requests go to a stronger model. That cut cost per request by about X% with no drop on our eval set."\n2. **Fallback:** "Each tier has a cross-provider chain. In a chaos test I made the primary return 503; success rate stayed at 99.8% and p95 went from 1.9 s to 2.6 s."\n3. **Cost caps:** "Per-tenant daily budgets in Redis with a pre-check and post-charge; a global cap returns 429 with a clear error rather than a surprise bill."\n4. **Tracing:** "Every request is a trace with model, tokens, cost and attempt number, so when someone says \'it was slow at 3pm\' I open the trace and see a 429 retry on the primary."\n\nReplace X and the numbers with your own measurements.',
      },
      {
        heading: '4. What to measure',
        body:
          '| Signal | Metric | Alert idea |\n|---|---|---|\n| Traffic | `llm_requests_total{tier,model,status}` | sudden drop to 0 |\n| Errors | ratio of `status!="ok"` | > 2% for 10 min |\n| Latency | `llm_latency_seconds` histogram (p50/p95/p99), TTFT for streaming | p95 > 4 s |\n| Fallbacks | `llm_fallbacks_total{from,to}` | spike = primary degraded |\n| Tokens | `llm_tokens_total{direction}` | unusual growth per tenant |\n| Spend | `llm_cost_usd_total{tenant}` | 80% of daily budget |\n\nKeep label cardinality low: never put user ids or prompts in metric labels; those belong in traces.',
      },
      {
        heading: '5. Build vs buy',
        body:
          'Open-source and managed gateways exist (LiteLLM proxy, Portkey, Kong AI Gateway, Cloudflare AI Gateway, cloud-native options), and in a job you may well use one. For the portfolio, build the core yourself (~300 lines) so you can explain every policy, then mention that you would evaluate an off-the-shelf gateway for features like virtual keys and admin UI.',
      },
    ],
  },
  animations: [
    {
      title: 'One request with a provider outage',
      nodes: [
        { id: 'app', label: 'Client app', icon: 'user' },
        { id: 'gw', label: 'Gateway', sub: 'FastAPI', icon: 'server' },
        { id: 'redis', label: 'Redis', sub: 'budgets + breaker', icon: 'cache' },
        { id: 'p1', label: 'Primary', sub: 'OpenAI', icon: 'llm' },
        { id: 'p2', label: 'Fallback', sub: 'Anthropic', icon: 'llm' },
        { id: 'otel', label: 'Telemetry', sub: 'traces + metrics', icon: 'chart' },
      ],
      steps: [
        { from: 'app', to: 'gw', label: 'POST /v1/chat (X-API-Key)', detail: 'The key maps to a tenant. A root span "chat" starts with tenant and request id attributes.' },
        { from: 'gw', to: 'redis', label: 'spend today < cap?', detail: 'Pre-check with a conservative estimate (input tokens + max_output_tokens). Over budget → 429 immediately, no model call.' },
        { from: 'gw', to: 'gw', label: 'route → tier "fast"', detail: 'Short prompt, no reasoning flag → chain [openai:gpt-4.1-mini, anthropic:claude-haiku-4-5].' },
        { from: 'gw', to: 'p1', label: 'attempt 1 (timeout 8 s)', detail: 'Child span gen_ai.request.model=gpt-4.1-mini.' },
        { from: 'p1', to: 'gw', label: '503 Service Unavailable', detail: 'Retryable error. The breaker counts the failure; after 5 in a row it opens and skips OpenAI for 30 s.' },
        { from: 'gw', to: 'p2', label: 'fallback attempt', detail: 'Next provider in the chain. llm_fallbacks_total{from=openai,to=anthropic} increments.' },
        { from: 'p2', to: 'gw', label: '200 + usage (412 in / 96 out)', detail: 'The adapter normalises text and token usage into one Result shape.' },
        { from: 'gw', to: 'redis', label: 'INCRBYFLOAT actual cost', detail: 'Charge the real cost (tokens × price table) to the tenant\'s daily key.' },
        { from: 'gw', to: 'otel', label: 'spans + metrics', detail: 'Trace shows both attempts; metrics record latency, tokens, cost, status=ok, fallback=true.' },
        { from: 'gw', to: 'app', label: '200 {text, model, cost_usd}', detail: 'The client sees a normal response plus which model served it.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: '1. Setup and the local observability stack',
      language: 'yaml',
      code:
        `# uv add fastapi "uvicorn[standard]" openai anthropic "redis>=5" prometheus-client \\
#   opentelemetry-sdk opentelemetry-exporter-otlp-proto-http opentelemetry-instrumentation-fastapi
# docker-compose.yml
services:
  gateway:
    build: .
    ports: ["8000:8000"]
    env_file: .env
    environment:
      REDIS_URL: redis://redis:6379/0
      OTEL_EXPORTER_OTLP_ENDPOINT: http://jaeger:4318
      OTEL_SERVICE_NAME: llm-gateway
    depends_on: [redis, jaeger]
  redis:
    image: redis:7
  jaeger:                      # traces UI on http://localhost:16686
    image: jaegertracing/all-in-one:latest
    ports: ["16686:16686", "4318:4318"]
  prometheus:                  # scrapes gateway:8000/metrics
    image: prom/prometheus
    volumes: ["./prometheus.yml:/etc/prometheus/prometheus.yml"]
    ports: ["9090:9090"]
  grafana:
    image: grafana/grafana
    ports: ["3000:3000"]`,
      explanation:
        '`docker compose up` gives you the full ops stack locally: Redis for budgets and breaker state, Jaeger for traces (OTLP over HTTP on 4318), Prometheus + Grafana for metrics. `prometheus.yml` needs one scrape job targeting `gateway:8000`.',
    },
    {
      title: '2. Provider adapters with a normalised result (app/providers.py)',
      language: 'python',
      code:
        `import os
from dataclasses import dataclass

from anthropic import AsyncAnthropic
from openai import AsyncOpenAI

oai = AsyncOpenAI(max_retries=0)         # the gateway owns retries, not the SDK
ant = AsyncAnthropic(max_retries=0)

# USD per 1M tokens (input, output). Illustrative: load real prices from config.
PRICES = {
    "gpt-4.1-mini": (0.40, 1.60),
    "gpt-4.1": (2.00, 8.00),
    "claude-haiku-4-5": (1.00, 5.00),
    "claude-sonnet-4-5": (3.00, 15.00),
}


@dataclass
class Result:
    text: str
    model: str
    provider: str
    input_tokens: int
    output_tokens: int

    @property
    def cost_usd(self) -> float:
        pin, pout = PRICES[self.model]
        return (self.input_tokens * pin + self.output_tokens * pout) / 1_000_000


async def call_openai(model: str, system: str, user: str, max_tokens: int, timeout: float) -> Result:
    r = await oai.responses.create(model=model, instructions=system, input=user,
                                   max_output_tokens=max_tokens, timeout=timeout)
    return Result(r.output_text, model, "openai", r.usage.input_tokens, r.usage.output_tokens)


async def call_anthropic(model: str, system: str, user: str, max_tokens: int, timeout: float) -> Result:
    r = await ant.messages.create(model=model, system=system, max_tokens=max_tokens, timeout=timeout,
                                  messages=[{"role": "user", "content": user}])
    text = "".join(b.text for b in r.content if b.type == "text")
    return Result(text, model, "anthropic", r.usage.input_tokens, r.usage.output_tokens)


ADAPTERS = {"openai": call_openai, "anthropic": call_anthropic}`,
      explanation:
        'The adapter pattern hides provider differences (`responses.create` vs `messages.create`, different usage fields) behind one `Result`. Two production details: **disable SDK auto-retries** so retries are not multiplied across layers, and compute cost from **actual usage**, not estimates.',
    },
    {
      title: '3. Routing, fallback, circuit breaker and cost caps (app/main.py)',
      language: 'python',
      code:
        `import os
import time

import redis.asyncio as redis
from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, Field

from app.providers import ADAPTERS, PRICES
from app.telemetry import FALLBACKS, LATENCY, REQUESTS, TOKENS, COST, setup, tracer

app = FastAPI(title="LLM gateway")
setup(app)
r = redis.from_url(os.getenv("REDIS_URL", "redis://localhost:6379/0"), decode_responses=True)

CHAINS = {
    "fast":   [("openai", "gpt-4.1-mini"), ("anthropic", "claude-haiku-4-5")],
    "strong": [("anthropic", "claude-sonnet-4-5"), ("openai", "gpt-4.1")],
}
TENANTS = {"key-demo": ("demo", 1.00)}          # api key -> (tenant, daily USD cap); use a DB
GLOBAL_DAILY_CAP = 25.0
BREAKER_FAILS, BREAKER_COOLDOWN = 5, 30


class ChatIn(BaseModel):
    message: str = Field(min_length=1, max_length=20_000)
    system: str = "You are a helpful assistant."
    max_tokens: int = Field(default=512, ge=1, le=4096)
    quality: str | None = Field(default=None, pattern="^(fast|strong)$")


def route(body: ChatIn) -> str:
    if body.quality:
        return body.quality
    hard = len(body.message) > 4000 or any(w in body.message.lower() for w in ("prove", "step by step", "analyse"))
    return "strong" if hard else "fast"


async def breaker_open(provider: str) -> bool:
    return await r.exists(f"breaker:{provider}") == 1


async def record_failure(provider: str) -> None:
    fails = await r.incr(f"fails:{provider}")
    await r.expire(f"fails:{provider}", 60)
    if fails >= BREAKER_FAILS:
        await r.set(f"breaker:{provider}", 1, ex=BREAKER_COOLDOWN)


@app.post("/v1/chat")
async def chat(body: ChatIn, x_api_key: str = Header()):
    if x_api_key not in TENANTS:
        raise HTTPException(401, "invalid api key")
    tenant, cap = TENANTS[x_api_key]
    day = time.strftime("%Y-%m-%d")
    tier = route(body)

    with tracer.start_as_current_span("chat") as span:
        span.set_attributes({"tenant": tenant, "route.tier": tier})
        worst_case = (len(body.message) / 4 * PRICES[CHAINS[tier][0][1]][0]
                      + body.max_tokens * PRICES[CHAINS[tier][0][1]][1]) / 1_000_000
        spent = float(await r.get(f"spend:{tenant}:{day}") or 0)
        total = float(await r.get(f"spend:_global:{day}") or 0)
        if spent + worst_case > cap or total + worst_case > GLOBAL_DAILY_CAP:
            REQUESTS.labels(tier, "none", "budget_exceeded").inc()
            raise HTTPException(429, {"error": "budget_exceeded", "spent_usd": round(spent, 4), "cap_usd": cap})

        errors = []
        for attempt, (provider, model) in enumerate(CHAINS[tier], start=1):
            if await breaker_open(provider):
                errors.append(f"{provider}: circuit open")
                continue
            t0 = time.perf_counter()
            with tracer.start_as_current_span(f"chat {model}") as s:
                s.set_attributes({"gen_ai.system": provider, "gen_ai.request.model": model, "attempt": attempt})
                try:
                    res = await ADAPTERS[provider](model, body.system, body.message, body.max_tokens, timeout=8.0)
                except Exception as exc:                       # timeouts, 429, 5xx, connection errors
                    s.record_exception(exc)
                    await record_failure(provider)
                    errors.append(f"{provider}: {type(exc).__name__}")
                    if attempt < len(CHAINS[tier]):
                        FALLBACKS.labels(provider, CHAINS[tier][attempt][0]).inc()
                    continue
                s.set_attributes({"gen_ai.usage.input_tokens": res.input_tokens,
                                  "gen_ai.usage.output_tokens": res.output_tokens, "cost_usd": res.cost_usd})
            await r.delete(f"fails:{provider}")
            for key in (f"spend:{tenant}:{day}", f"spend:_global:{day}"):
                await r.incrbyfloat(key, res.cost_usd)
                await r.expire(key, 172800)
            LATENCY.labels(tier, model).observe(time.perf_counter() - t0)
            REQUESTS.labels(tier, model, "ok").inc()
            TOKENS.labels("input").inc(res.input_tokens)
            TOKENS.labels("output").inc(res.output_tokens)
            COST.labels(tenant).inc(res.cost_usd)
            return {"text": res.text, "model": model, "provider": provider,
                    "attempts": attempt, "cost_usd": round(res.cost_usd, 6)}

        REQUESTS.labels(tier, "none", "all_failed").inc()
        raise HTTPException(503, {"error": "all_providers_failed", "details": errors})


@app.get("/healthz")
async def healthz():
    return {"ok": await r.ping()}`,
      explanation:
        'Read it as the policy pipeline: **auth → budget pre-check → route → for each provider in chain: skip if breaker open, try with timeout, on failure record + fall back → charge actual cost → metrics → respond**. Breaker and budget state live in Redis so every replica shares them. The pre-check uses a worst-case estimate (input chars/4 + max output tokens) so a single request cannot blow through the cap. For brevity this treats every exception as retryable; in production, do **not** fall back on 400-class errors such as an invalid request (they will fail everywhere).',
      output:
        '$ curl -s localhost:8000/v1/chat -H "X-API-Key: key-demo" -H "Content-Type: application/json" -d \'{"message":"Classify: refund request"}\'\n{"text": "Category: refund", "model": "gpt-4.1-mini", "provider": "openai", "attempts": 1, "cost_usd": 0.000041}',
    },
    {
      title: '4. Telemetry: OpenTelemetry traces + Prometheus metrics (app/telemetry.py)',
      language: 'python',
      code:
        `from opentelemetry import trace
from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter
from opentelemetry.instrumentation.fastapi import FastAPIInstrumentor
from opentelemetry.sdk.resources import Resource
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor
from prometheus_client import Counter, Histogram, make_asgi_app

REQUESTS = Counter("llm_requests_total", "LLM requests", ["tier", "model", "status"])
FALLBACKS = Counter("llm_fallbacks_total", "Fallbacks between providers", ["from_provider", "to_provider"])
LATENCY = Histogram("llm_latency_seconds", "Model call latency", ["tier", "model"],
                    buckets=(0.25, 0.5, 1, 2, 4, 8, 16))
TOKENS = Counter("llm_tokens_total", "Tokens", ["direction"])
COST = Counter("llm_cost_usd_total", "Spend in USD", ["tenant"])

tracer = trace.get_tracer("llm-gateway")


def setup(app) -> None:
    provider = TracerProvider(resource=Resource.create({"service.name": "llm-gateway"}))
    # endpoint comes from OTEL_EXPORTER_OTLP_ENDPOINT (e.g. http://jaeger:4318)
    provider.add_span_processor(BatchSpanProcessor(OTLPSpanExporter()))
    trace.set_tracer_provider(provider)
    FastAPIInstrumentor.instrument_app(app)      # automatic server span per HTTP request
    app.mount("/metrics", make_asgi_app())

# Useful PromQL for the dashboard:
#   error rate : sum(rate(llm_requests_total{status!="ok"}[5m])) / sum(rate(llm_requests_total[5m]))
#   p95        : histogram_quantile(0.95, sum(rate(llm_latency_seconds_bucket[5m])) by (le, model))
#   spend/hour : sum(increase(llm_cost_usd_total[1h])) by (tenant)
#   fallbacks  : sum(rate(llm_fallbacks_total[5m])) by (from_provider, to_provider)`,
      explanation:
        'Traces answer "what happened to *this* request" (both attempts, tokens, cost, the exception). Metrics answer "how is the *system* doing" (error rate, p95, spend per tenant). Attribute names follow the OpenTelemetry GenAI conventions, so tools such as Phoenix, Langfuse, Datadog or Grafana understand them. Tenant appears in the cost metric because there are few tenants; never label metrics with user ids or prompts.',
    },
    {
      title: '5. Prove it: fallback and budget tests',
      language: 'python',
      code:
        `# tests/test_fallback.py   (uv add --dev pytest fakeredis httpx)
import fakeredis.aioredis
from fastapi.testclient import TestClient

import app.main as gw
from app.providers import Result


def test_falls_back_when_primary_fails(monkeypatch):
    monkeypatch.setattr(gw, "r", fakeredis.aioredis.FakeRedis(decode_responses=True))

    async def boom(*a, **k):
        raise TimeoutError("primary down")

    async def ok(model, *a, **k):
        return Result("hi", model, "anthropic", 10, 5)

    monkeypatch.setitem(gw.ADAPTERS, "openai", boom)
    monkeypatch.setitem(gw.ADAPTERS, "anthropic", ok)
    resp = TestClient(gw.app).post("/v1/chat", headers={"X-API-Key": "key-demo"}, json={"message": "hello"})
    assert resp.status_code == 200
    assert resp.json()["provider"] == "anthropic" and resp.json()["attempts"] == 2


def test_budget_exceeded_returns_429(monkeypatch):
    fake = fakeredis.aioredis.FakeRedis(decode_responses=True)
    monkeypatch.setattr(gw, "r", fake)
    import asyncio, time
    asyncio.run(fake.set(f"spend:demo:{time.strftime('%Y-%m-%d')}", 0.9999))
    resp = TestClient(gw.app).post("/v1/chat", headers={"X-API-Key": "key-demo"},
                                   json={"message": "x", "max_tokens": 4096})
    assert resp.status_code == 429`,
      explanation:
        'These two tests turn your ops claims into evidence. Pair them with a load test (Locust or k6) where you flip the primary to fail mid-run and screenshot the Grafana panel showing the fallback spike and stable success rate. That screenshot belongs in the README.',
      output: '..                                                    [100%]\n2 passed in 0.41s',
    },
  ],
  gotchas: [
    { title: 'Retry storms', body: 'SDK retries × gateway retries × client retries can multiply one failure into 27 calls. Retry in exactly one layer, with backoff, jitter and a cap.' },
    { title: 'Falling back on 4xx', body: 'A 400 (bad request, context too long) fails on every provider. Only fall back on timeouts, 429 and 5xx; return 4xx to the caller.' },
    { title: 'Budget checked only after the call', body: 'Post-charging alone lets a burst of concurrent requests overshoot the cap. Pre-check with a worst-case estimate, then charge actual.' },
    { title: 'High-cardinality metric labels', body: 'Labelling by user id or prompt explodes Prometheus memory. Put those in trace attributes or logs.' },
    { title: 'Logging full prompts by default', body: 'Prompts contain PII and secrets. Log hashes or sampled, redacted content; make content capture an explicit opt-in.' },
    { title: 'Fallback models that behave differently', body: 'Different models format output differently. Run your eval set on every model in a chain before adding it.' },
  ],
  productionReality:
    '**What actually happens:** a provider has a partial outage (elevated 5xx for one model), a batch job from one tenant eats the global budget, latency doubles because responses got longer after a prompt change, or a model alias silently updates.\n\n**How you find out:** alerts on error-rate and fallback-rate SLOs, spend-per-tenant panels, tokens-per-request trends, and traces filtered by model. Run a weekly game day: disable the primary in staging and verify the dashboards and alerts behave as you expect.',
  tradeoffs: [
    { option: 'Build your own gateway', pros: 'Full control, easy to explain, no new vendor', cons: 'You own maintenance, admin UI, key management', useWhen: 'Portfolio, small teams, or very custom policies' },
    { option: 'LiteLLM proxy / Portkey / Kong AI Gateway', pros: 'Many providers, virtual keys, budgets, logging out of the box', cons: 'Another system to operate; less control over edge cases', useWhen: 'Many teams and providers; you need features quickly' },
    { option: 'Cloud-native (Bedrock, Vertex, Azure AI Foundry)', pros: 'IAM, quotas, regional compliance, single bill', cons: 'Model choice tied to the cloud; cross-cloud fallback is harder', useWhen: 'Enterprise already standardised on one cloud' },
  ],
  interview: [
    { level: 'basic', q: 'Why put a gateway in front of LLM providers?', a: 'To centralise concerns every app would otherwise reimplement: auth and per-tenant keys, routing to the right model, retries and fallback across providers, budgets, caching, and consistent telemetry. Apps get one stable API; we can swap models or providers without touching them.' },
    { level: 'intermediate', q: 'Tell me the ops story of this project.', a: 'Routing sends short tasks to a mini model and long or reasoning tasks to a stronger one, which cut average cost noticeably at equal eval scores. Each tier has a cross-provider fallback chain with circuit breakers; in a chaos test with the primary at 100% 503 the success rate stayed above 99% and p95 rose by under a second. Per-tenant and global daily caps in Redis return 429 instead of surprise bills. Everything is traced with OpenTelemetry GenAI attributes and graphed in Grafana with SLO alerts on error rate, p95 and fallback rate. (Use your own numbers.)' },
    { level: 'intermediate', q: 'How do you decide which model serves a request?', a: 'Start with explicit rules: a caller-provided quality hint, input length, task type. Validate with an eval set per tier: if the mini model matches the strong model on a task type, route it down. Later, a lightweight classifier or the cheap model\'s confidence can drive escalation. Every routing decision is a trace attribute so I can audit it.' },
    { level: 'intermediate', q: 'How does your circuit breaker work?', a: 'Consecutive failures per provider are counted in Redis with a short TTL. At five, a `breaker:{provider}` key is set with a 30-second expiry; while it exists, requests skip that provider and go straight to the fallback, saving the timeout cost. When it expires, the next request acts as a probe; success resets the counter.' },
    { level: 'advanced', q: 'Concurrent requests can overshoot a budget. How do you make the cap strict?', a: 'Reserve then settle: atomically add the worst-case estimate before the call (INCRBYFLOAT or a Lua script that checks and increments in one step), then after the call adjust by actual − estimate. That makes the check-and-reserve atomic across replicas. Also cap `max_tokens` per request so the worst case is bounded.' },
    { level: 'advanced', q: 'Users report the API "felt slow yesterday afternoon". Walk me through debugging.', a: 'Grafana first: p95 by model and the fallback rate around that time. If fallbacks spiked, the primary degraded; traces show attempt 1 timing out at 8 s then success on the fallback, so the fix is a lower first-attempt timeout or tripping the breaker sooner. If no fallbacks, check tokens per request: longer outputs after a prompt change raise latency linearly. Also check time-to-first-token if streaming.' },
    { level: 'intermediate', q: 'What do you put in traces vs metrics vs logs?', a: 'Metrics: low-cardinality aggregates (requests, errors, latency histograms, tokens, spend by tenant) for dashboards and alerts. Traces: per-request detail (model, attempt, tokens, cost, routing decision, exceptions), sampled if volume is high. Logs: structured events with the trace id; prompt/response content only redacted and opt-in.' },
    { level: 'advanced', q: 'What SLOs and alerts would you set?', a: 'Availability: 99.5% of requests return 2xx over 30 days. Latency: p95 < 4 s for the fast tier. Alert on burn rate (e.g. error budget burning 10× faster than allowed over 1 h) rather than raw thresholds, plus a fallback-rate alert as an early warning and a spend alert at 80% of the daily cap.' },
    { level: 'basic', q: 'Why disable retries in the provider SDKs?', a: 'So that retries happen in one place with one policy. Otherwise SDK retries multiply with gateway retries and client retries, causing retry storms and hiding the true failure rate from your metrics.' },
    { level: 'advanced', q: 'How would you add caching?', a: 'Exact-match cache keyed by hash(model, system, message, params) in Redis for deterministic requests (temperature 0), with TTL. Provider prompt caching for long static prefixes. A semantic cache only for FAQ-like traffic, with a high similarity threshold and per-tenant isolation, evaluated for wrong-answer rate before enabling. Cache hits get their own metric.' },
  ],
  quiz: [
    { q: 'Which error should NOT trigger a cross-provider fallback?', options: ['503 Service Unavailable', '429 Too Many Requests', '400 Bad Request (context too long)', 'Read timeout'], answer: 2, explain: 'A malformed or oversized request fails everywhere; fall back only on transient errors.' },
    { q: 'Where should circuit-breaker state live when you run 4 gateway replicas?', options: ['In each process\'s memory', 'In a shared store such as Redis', 'In the client', 'In Prometheus'], answer: 1, explain: 'Shared state lets all replicas skip a failing provider together.' },
    { q: 'Which is a good Prometheus label?', options: ['user_id', 'prompt text', 'model', 'request_id'], answer: 2, explain: 'Labels must be low-cardinality; per-user and per-request detail goes in traces.' },
    { q: 'Why pre-check a budget with a worst-case estimate?', options: ['To stop concurrent requests overshooting the cap before actual costs are known', 'Providers require it', 'It improves latency', 'To compute tokens exactly'], answer: 0, explain: 'Post-charging alone allows bursts to exceed the limit.' },
    { q: '`gen_ai.usage.input_tokens` is an example of…', options: ['A Prometheus metric name', 'An OpenTelemetry GenAI semantic-convention attribute', 'A Redis key', 'An OpenAI SDK parameter'], answer: 1, explain: 'Standard attribute names make traces portable across observability tools.' },
    { q: 'You see a spike in llm_fallbacks_total{from_provider="openai"}. What does it most likely mean?', options: ['Your routing rules changed', 'Budgets were exceeded', 'Prometheus is down', 'The primary provider is degraded or rate-limiting'], answer: 3, explain: 'Fallbacks are an early-warning signal of upstream trouble.' },
  ],
  cheatsheet: [
    { k: 'Pipeline', v: 'auth → budget pre-check → route → try chain (timeout, breaker) → charge actual → telemetry → respond.' },
    { k: 'Fallback on', v: 'timeouts, 429, 5xx, connection errors. Never on 400/401/422.' },
    { k: 'Retries', v: 'One layer only, exponential backoff + jitter, capped; SDK max_retries=0.' },
    { k: 'Breaker', v: 'N consecutive failures → skip provider for cool-down; shared in Redis.' },
    { k: 'Budget', v: 'Reserve worst case atomically, settle actual; per-tenant + global daily caps → 429.' },
    { k: 'Cost', v: '(in_tokens × in_price + out_tokens × out_price) / 1M, from actual usage.' },
    { k: 'OTel', v: 'TracerProvider + BatchSpanProcessor(OTLPSpanExporter) + FastAPIInstrumentor; gen_ai.* attributes.' },
    { k: 'Metrics', v: 'requests{status}, latency histogram, fallbacks{from,to}, tokens, cost{tenant}.' },
    { k: 'PromQL p95', v: 'histogram_quantile(0.95, sum(rate(llm_latency_seconds_bucket[5m])) by (le, model))' },
    { k: 'SLO alerts', v: 'Burn-rate on error budget, p95 latency, fallback rate, 80% spend.' },
  ],
  commonWrongAnswers: [
    { wrong: '"I add retries everywhere for reliability."', right: 'Retries belong in one layer with backoff and caps; stacked retries cause storms and hide failure rates.' },
    { wrong: '"We monitor with print statements and the provider dashboard."', right: 'Own your telemetry: traces per request, low-cardinality metrics, SLO alerts; the provider dashboard cannot see your routing, fallbacks or tenants.' },
  ],
  topicNotes: {
    'Tell the ops story':
      'This project exists so you can narrate Level 10 with evidence: **routing** (cheap vs strong model per request, validated by an eval), **fallback** (cross-provider chains with timeouts and circuit breakers, proven by a chaos test), **cost caps** (per-tenant and global budgets in Redis with reserve-then-settle), and **tracing** (OpenTelemetry spans with `gen_ai.*` attributes plus Prometheus metrics and SLO alerts). Practise a 2-minute version with your real numbers: cost per request before/after routing, success rate and p95 during a simulated outage, and a trace screenshot that explains a slow request.\n\n```text\n"Primary at 100% 503 for 10 min → success 99.8%, p95 1.9 s → 2.6 s, 0 budget overruns."\n```',
  },
  videos: [
    { id: 'fHGSxOhWO-g', topic: 'Tell the ops story', note: 'OpenTelemetry guide for tracing AI applications.' },
    { id: '7XgNHzHXeaM', topic: 'Tell the ops story', note: 'Spans, traces and sessions for AI apps.' },
    { id: 'mpifjVPXPdE', note: 'Token counting, the basis of cost accounting.' },
    { id: 'Q9tw9gCPOag', note: 'Improving reliability of LLM applications.' },
    { id: '9hNrosMqirQ', note: 'Self-hosting LLM observability and tracing.' },
    { id: 'yKE7ui1A1UE', note: 'CI/CD for AI applications: gate deploys on evals.' },
  ],
  practice: {
    title: 'Ship the gateway and capture the evidence',
    steps: [
      'Bring up the compose stack (gateway, Redis, Jaeger, Prometheus, Grafana).',
      'Implement adapters for two providers and the `/v1/chat` pipeline with routing, fallback, breaker and budgets.',
      'Add OTel + Prometheus; build a Grafana dashboard with request rate, error rate, p95 by model, fallbacks and spend by tenant.',
      'Write the fallback and budget tests; make them run in GitHub Actions.',
      'Run a Locust load test; mid-run, force the primary adapter to fail and screenshot the dashboard.',
      'Measure cost per request with and without routing on a 50-prompt eval set and check quality did not drop.',
      'Write the README "Ops story" section with the numbers, screenshots and one annotated trace.',
    ],
    stretch: [
      'Atomic reserve-then-settle budgets with a Redis Lua script.',
      'Streaming responses with time-to-first-token metrics.',
      'Exact-match response cache with a hit-rate panel.',
      'Alertmanager burn-rate alerts for availability and latency SLOs.',
    ],
  },
};
