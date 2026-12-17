export default {
  summary:
    'A model router is one endpoint in front of many providers: it holds the credentials, translates request formats, fails over when a provider throttles, meters spend per team and gives you one log. It is also a new service on your critical path. This module covers routing rules, virtual keys and budgets, caching, failover semantics, and the differences a gateway cannot hide.',
  difficulty: 'intermediate',
  estMinutes: 90,
  whyInterviewersAsk: [
    'Every "how do you survive a provider outage or avoid lock-in?" answer ends in a gateway; interviewers want to know you have actually operated one.',
    'Failover questions test a precise distinction: which HTTP errors are retryable, and why a stream cannot be transparently retried.',
    'Per-team spend control is a real enterprise requirement, and "virtual keys with budgets" is the expected design.',
    'Strong candidates volunteer the failure mode they just introduced: the gateway is now a single point of failure on the critical path.',
    '"We use OpenRouter" invites follow-ups about what a router normalises, what it hides, and what it cannot hide.',
  ],
  keyTerms: [
    { term: 'LLM gateway', definition: 'A reverse proxy in front of model providers that centralises credentials, request translation, routing, retries, budgets, caching and logging.' },
    { term: 'Router', definition: 'The policy inside a gateway that decides which provider or model serves a request, based on rules, health, cost, latency or metadata.' },
    { term: 'Virtual key', definition: 'A gateway-issued credential that maps to real provider keys but carries its own model allowlist, rate limits and budget, so a team never holds the raw provider key.' },
    { term: 'Fallback', definition: 'Sending the same request to a second model or provider when the first fails, ideally with a cheaper or different model that can still do the job.' },
    { term: 'Circuit breaker', definition: 'A state machine (closed → open → half-open) that stops sending traffic to an unhealthy provider for a cooldown period instead of retrying into a failing dependency.' },
    { term: 'Retry amplification', definition: 'The multiplication of load when each layer retries: three retries at the client, gateway and SDK turn one user request into many provider calls and can deepen an outage.' },
    { term: 'Semantic cache', definition: 'A cache keyed by embedding similarity rather than exact text, so a rephrased question can hit an existing answer. Higher hit rate, higher risk of a wrong answer.' },
    { term: 'Hedged request', definition: 'Sending a duplicate request to a second provider after a latency threshold and taking whichever answers first, trading extra spend for a shorter tail.' },
    { term: 'Pass-through', definition: 'A gateway mode that forwards a provider-native payload untouched, preserving features the unified schema does not model.' },
  ],
  concept: {
    analogy:
      'A company receptionist. Everyone dials **one number** (one endpoint), the receptionist knows which department handles what (routing), keeps the direct lines private (credentials), logs every call (observability), and says "let me try accounts instead" when sales does not pick up (failover). The receptionist can also cap how many calls each team makes this month (budgets). But if the receptionist goes home, nobody gets through — which is exactly why you staff the desk with two people and publish a direct line for emergencies.',
    plain:
      'Instead of every service holding five provider SDKs and five API keys, they call one endpoint with one key. The gateway translates the request into each provider\'s format, decides who should answer, retries somewhere else when the first choice fails, and writes one log line with model, tokens, cost and latency. That gives you failover, spend control and a single dashboard. The price is another service to run, another hop of latency, and a new way for the whole AI feature to go down at once.',
    precise:
      'A gateway is a reverse proxy plus a policy engine plus a metering plane. On each request it (1) authenticates a virtual key, (2) checks model allowlist, rate limits and budget, (3) optionally serves from an exact or semantic cache, (4) selects a deployment from a routing strategy over a health-aware pool, (5) translates the OpenAI-shaped request into the provider\'s native call, (6) applies timeouts and retries with backoff, (7) normalises the response and usage, and (8) emits a log/span with cost. It normalises the **shape** of requests and responses, not the **behaviour** of the models behind them.',
    internals: [
      {
        heading: '1. The request lifecycle',
        body:
          '```text\nclient -> auth (virtual key) -> policy (model allowlist, rpm/tpm, budget)\n       -> cache lookup -> route (strategy over healthy deployments)\n       -> translate (OpenAI schema -> provider schema) -> call with timeout\n       -> on retryable failure: cooldown that deployment, try the next\n       -> normalise response + usage -> meter cost -> log/span -> client\n```\n\nEvery step is a place to add latency or lose a request. Auth and policy are in-memory and cheap; cache is a network hop; translation is CPU; the provider call dominates. A well-run gateway adds single-digit to low-tens of milliseconds, and its own p99 matters because it is added to every request.',
      },
      {
        heading: '2. Routing strategies and how they fail',
        body:
          '| Strategy | Picks | Fails when |\n|---|---|---|\n| Priority / ordered | First healthy in a list | The list goes stale and the "primary" is degraded but not failing |\n| Weighted / shuffle | Random by weight | Weights are set once and never revisited |\n| Least busy | Fewest in-flight requests | Counts are per gateway replica, so a multi-replica gateway load-balances badly |\n| Latency-based | Lowest EWMA latency | Herds traffic onto one provider, which then becomes slow |\n| Cost-based | Cheapest model that fits | Cheap model silently fails your quality bar |\n| Rule / metadata | Task type, tenant, region, context length | Rule sprawl nobody can reason about |\n| Semantic | Classifier picks a model per intent | Misroutes silently, adds a model call of its own |\n\nRules should be few, named, versioned in git and covered by tests. A routing table is production code.',
      },
      {
        heading: '3. Failover: what is actually retryable',
        body:
          'Retry **408, 409, 425, 429, 500, 502, 503, 504**, timeouts and connection errors. Never retry **400, 401, 403, 404, 422** — the request is wrong, and retrying multiplies latency and spend while hiding the bug. After N consecutive failures, open a **circuit breaker** for that deployment for a cooldown (30-120 s) and send traffic elsewhere; half-open with a single probe. Cap total attempts (2-3) and add jitter. Two traps: **streaming** cannot be transparently retried once tokens reached the client, so either buffer the first N tokens or fail the message and let the UI retry; and **hedging** cuts p99 at the cost of paying twice on the slow tail.',
      },
      {
        heading: '4. Spend control and caching semantics',
        body:
          'A **virtual key** per team or feature carries a model allowlist, `rpm`/`tpm` limits, `max_parallel_requests` and a `max_budget` with a duration. Enforcement is necessarily approximate: spend is computed from responses and written asynchronously, so a burst can overshoot before the budget check sees it. Keep a hard provider-side limit as the backstop. For caching, the key must include **tenant, model, full message array, tools, temperature and any seed**; excluding the tenant is a data-leak bug, and caching non-zero temperature is a correctness bug. Semantic caching only for stable FAQ-style content with a high similarity threshold, never for account data, numbers, prices or anything personalised.',
      },
    ],
  },
  animations: [
    {
      title: 'A request through a gateway with failover',
      nodes: [
        { id: 'client', label: 'App', sub: 'one base_url', icon: 'code' },
        { id: 'gw', label: 'Gateway', sub: 'auth + policy', icon: 'shield' },
        { id: 'router', label: 'Router', sub: 'health-aware pool', icon: 'queue' },
        { id: 'a', label: 'Provider A', sub: '429 throttled', icon: 'cloud' },
        { id: 'b', label: 'Provider B', sub: 'healthy', icon: 'cloud' },
        { id: 'log', label: 'Meter + log', sub: 'tokens, cost, retries', icon: 'chart' },
      ],
      steps: [
        { from: 'client', to: 'gw', label: 'POST /v1/chat/completions', detail: 'The app sends an OpenAI-shaped request with a virtual key. It has no provider credentials and no provider SDK.' },
        { from: 'gw', to: 'gw', label: 'Authenticate and check policy', detail: 'The key maps to a team, an allowlist of models, rpm/tpm limits and a remaining budget. A denied request never reaches a provider.' },
        { from: 'gw', to: 'router', label: 'Pick a deployment', detail: 'The router filters to healthy deployments that support the model and fit the context length, then applies its strategy.' },
        { from: 'router', to: 'a', label: 'Attempt 1', detail: 'The request is translated to provider A\'s schema and sent with a 20 s timeout. A 429 is retryable, so it counts as a failure but not a fatal one.' },
        { from: 'a', to: 'router', label: '429 + Retry-After', detail: 'The router marks A with a cooldown, so subsequent requests skip it for the next 60 s instead of hammering it.' },
        { from: 'router', to: 'b', label: 'Attempt 2 with jitter', detail: 'The same logical request is sent to provider B after a short jittered backoff. Total added latency is one timeout, not three.' },
        { from: 'b', to: 'log', label: '200 + usage', detail: 'The response is normalised to the OpenAI schema, usage is converted to dollars, and one log line records both attempts.' },
        { from: 'log', to: 'client', label: 'Answer + model id header', detail: 'The client receives the text and a header naming the model that actually answered, which the app logs for debugging and evals.' },
      ],
    },
    {
      title: 'When the gateway itself is the failure',
      nodes: [
        { id: 'users', label: 'All AI traffic', icon: 'user' },
        { id: 'lb', label: 'Load balancer', sub: 'health checks', icon: 'api' },
        { id: 'gw1', label: 'Gateway replica 1', icon: 'container' },
        { id: 'gw2', label: 'Gateway replica 2', sub: 'another AZ', icon: 'container' },
        { id: 'direct', label: 'Bypass path', sub: 'direct SDK + flag', icon: 'code' },
        { id: 'prov', label: 'Providers', icon: 'cloud' },
      ],
      steps: [
        { from: 'users', to: 'lb', label: 'Every AI feature depends on this hop', detail: 'Chat, summarisation, extraction and the agent runner all call the gateway, so its availability is now the product\'s availability.' },
        { from: 'lb', to: 'gw1', label: 'Replica 1 fails health check', detail: 'The health endpoint checks the database and Redis, so a broken dependency removes the replica instead of letting it serve errors.' },
        { from: 'lb', to: 'gw2', label: 'Traffic shifts to replica 2', detail: 'At least two replicas across availability zones, with no in-memory-only state that would be lost on failover.' },
        { from: 'gw2', to: 'gw2', label: 'Timeouts must nest', detail: 'Client timeout 60 s > gateway 30 s > single provider attempt 20 s. If the order inverts, clients retry while the gateway is still waiting, and spend doubles.' },
        { from: 'gw2', to: 'direct', label: 'Config or quota incident', detail: 'A bad routing rule or an exhausted database takes down the gateway, not the providers. A documented env-flag bypass calls one provider directly.' },
        { from: 'direct', to: 'prov', label: 'Degraded but alive', detail: 'The bypass loses budgets, caching and multi-provider failover, so it is a break-glass path — tested monthly, never the default.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'A LiteLLM proxy with two providers, cooldown and fallback',
      language: 'yaml',
      code: `# config.yaml  ->  litellm --config config.yaml --port 4000
model_list:
  # Two deployments share one alias: the router load-balances and fails over
  - model_name: chat-default
    litellm_params:
      model: openai/gpt-4o-mini
      api_key: os.environ/OPENAI_API_KEY
      rpm: 600
      tpm: 200000
  - model_name: chat-default
    litellm_params:
      model: anthropic/claude-3-5-haiku-20241022
      api_key: os.environ/ANTHROPIC_API_KEY
      rpm: 300
  # Deliberately dead deployment, used to prove failover works
  - model_name: chat-broken
    litellm_params:
      model: openai/gpt-4o-mini
      api_base: http://127.0.0.1:9/v1
      api_key: sk-does-not-matter

  - model_name: chat-cheap
    litellm_params:
      model: openai/gpt-4o-mini
      api_key: os.environ/OPENAI_API_KEY

router_settings:
  routing_strategy: latency-based-routing
  num_retries: 2
  timeout: 30
  allowed_fails: 2
  cooldown_time: 60
  fallbacks:
    - chat-broken: [chat-default]
    - chat-default: [chat-cheap]

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
  database_url: os.environ/DATABASE_URL   # spend logs, keys, budgets

litellm_settings:
  cache: true
  cache_params:
    type: redis
    host: localhost
    port: 6379
    ttl: 600`,
      explanation:
        'Two `model_list` entries with the same `model_name` form a load-balanced pool; `fallbacks` maps an alias to the aliases to try when it fails. `allowed_fails` + `cooldown_time` is the circuit breaker: after two failures the deployment is skipped for 60 s. `timeout` applies per attempt, and `num_retries` must stay small or you create retry amplification. The database is not optional if you want virtual keys, budgets and spend logs — without it the proxy is stateless and cannot meter anything. The `chat-broken` entry pointing at a closed port is how you test failover on purpose instead of discovering it during an incident.',
      output: 'INFO: Uvicorn running on http://0.0.0.0:4000\nINFO: Router: 4 deployments, 3 model groups, cooldown 60s',
    },
    {
      title: 'Call the gateway and prove the fallback happened',
      language: 'python',
      code: `# uv add openai
import os, time
from openai import OpenAI

client = OpenAI(
    base_url=os.environ.get("GATEWAY_URL", "http://localhost:4000"),
    api_key=os.environ["LITELLM_KEY"],   # a virtual key, not a provider key
    timeout=60,
)

def ask(model: str, prompt: str) -> dict:
    t0 = time.perf_counter()
    raw = client.chat.completions.with_raw_response.create(
        model=model,
        messages=[{"role": "user", "content": prompt}],
        max_tokens=120,
        temperature=0,
    )
    resp = raw.parse()
    return {
        "served_by": raw.headers.get("x-litellm-model-id", "unknown"),
        "model_field": resp.model,
        "text": resp.choices[0].message.content[:60],
        "tokens": resp.usage.total_tokens if resp.usage else None,
        "ms": round((time.perf_counter() - t0) * 1000),
    }

print("primary  ->", ask("chat-default", "Name one risk of retrying a 401."))
print("broken   ->", ask("chat-broken", "Name one risk of retrying a 401."))

# Budget and policy are enforced before the provider is called
try:
    ask("not-in-my-allowlist", "hello")
except Exception as exc:
    print("denied   ->", type(exc).__name__, getattr(exc, "status_code", None))`,
      explanation:
        'The application speaks only the OpenAI schema and holds only a virtual key. The `x-litellm-model-id` response header (and the `model` field) tell you which deployment actually served the request, which is exactly what you need when a fallback silently changes answer quality. The third call demonstrates that the allowlist rejects an unknown model before any provider is billed. Run the `chat-broken` call with the proxy logs open and you will see the connection error, the cooldown, and the successful retry on `chat-default`.',
      output: "primary  -> {'served_by': 'openai/gpt-4o-mini', 'model_field': 'gpt-4o-mini', 'text': 'A 401 means the request is unauthenticated...', 'tokens': 96, 'ms': 812}\nbroken   -> {'served_by': 'openai/gpt-4o-mini', 'model_field': 'gpt-4o-mini', 'text': 'A 401 means the request is unauthenticated...', 'tokens': 96, 'ms': 1904}\ndenied   -> BadRequestError 400",
    },
    {
      title: 'Virtual keys, budgets and spend, from the CLI',
      language: 'bash',
      code: `export GATEWAY=http://localhost:4000
export MASTER=$LITELLM_MASTER_KEY

# A key for the support team: one model family, 60 rpm, $50 per 30 days
curl -s -X POST "$GATEWAY/key/generate" \\
  -H "Authorization: Bearer $MASTER" \\
  -H "Content-Type: application/json" \\
  -d '{"key_alias":"support-prod","team_id":"support",
       "models":["chat-default","chat-cheap"],
       "rpm_limit":60,"max_parallel_requests":8,
       "max_budget":50,"budget_duration":"30d"}' | jq '{key, max_budget, budget_duration}'

# What has this key spent, and is it still allowed to call chat-default?
curl -s "$GATEWAY/key/info?key=$SUPPORT_KEY" \\
  -H "Authorization: Bearer $MASTER" | jq '.info | {spend, max_budget, models, rpm_limit}'

# Per-request ledger: model, tokens, cost, latency, status
curl -s "$GATEWAY/spend/logs?api_key=$SUPPORT_KEY" \\
  -H "Authorization: Bearer $MASTER" \\
  | jq '.[-3:] | map({model, spend, total_tokens, request_duration_ms})'

# Cache: exact hit for the same request, then flush it
curl -s -X POST "$GATEWAY/cache/flush" -H "Authorization: Bearer $MASTER"`,
      explanation:
        'The team gets a key that cannot exceed its model list, its concurrency, or its monthly budget, and every call is attributed to `team_id` without the team ever seeing a provider key. `budget_duration` resets the counter; `max_parallel_requests` stops one client from occupying the whole pool. Treat these numbers as **soft** limits: spend is written after the response, so a burst of in-flight requests can overshoot by a few calls. Put a hard provider-level quota behind the gateway for the true backstop.',
      output: '{\n  "key": "sk-...7f2a",\n  "max_budget": 50,\n  "budget_duration": "30d"\n}\n{\n  "spend": 12.41,\n  "max_budget": 50,\n  "models": ["chat-default", "chat-cheap"],\n  "rpm_limit": 60\n}',
    },
    {
      title: 'What you would otherwise build: failover with a circuit breaker',
      language: 'python',
      code: `# uv add openai
import random, time
from dataclasses import dataclass, field
from openai import APIConnectionError, APIStatusError, APITimeoutError, OpenAI

RETRYABLE = {408, 409, 425, 429, 500, 502, 503, 504}

@dataclass
class Breaker:
    failures: int = 0
    opened_at: float | None = None
    threshold: int = 2
    cooldown: float = 60.0

    def available(self) -> bool:
        if self.opened_at is None:
            return True
        if time.monotonic() - self.opened_at >= self.cooldown:
            self.opened_at = None          # half-open: allow one probe
            self.failures = 0
            return True
        return False

    def record(self, ok: bool) -> None:
        if ok:
            self.failures, self.opened_at = 0, None
        else:
            self.failures += 1
            if self.failures >= self.threshold:
                self.opened_at = time.monotonic()

@dataclass
class Target:
    name: str
    base_url: str
    api_key: str
    model: str
    breaker: Breaker = field(default_factory=Breaker)

TARGETS = [
    Target("primary", "https://api.openai.com/v1", "sk-...", "gpt-4o-mini"),
    Target("backup", "https://api.together.xyz/v1", "tog-...",
           "meta-llama/Llama-3.3-70B-Instruct-Turbo"),
]

def call(messages, max_attempts: int = 3):
    last = None
    for attempt in range(max_attempts):
        target = next((t for t in TARGETS if t.breaker.available()), None)
        if target is None:
            raise RuntimeError("all providers cooling down")
        try:
            client = OpenAI(base_url=target.base_url, api_key=target.api_key, timeout=20)
            resp = client.chat.completions.create(
                model=target.model, messages=messages, max_tokens=200, temperature=0)
            target.breaker.record(True)
            return {"by": target.name, "text": resp.choices[0].message.content}
        except (APITimeoutError, APIConnectionError) as exc:
            target.breaker.record(False); last = exc
        except APIStatusError as exc:
            target.breaker.record(exc.status_code in RETRYABLE)
            if exc.status_code not in RETRYABLE:
                raise                       # 400/401/404 will never succeed
            last = exc
        time.sleep(min(2 ** attempt, 8) * (0.5 + random.random()))
    raise RuntimeError(f"all attempts failed: {last}")`,
      explanation:
        'This is the honest baseline: a ~60-line client wrapper gives you retry classification, per-provider breakers and ordered failover. What it does **not** give you is shared state across replicas (each process has its own breaker), budgets, virtual keys, a unified log or a cache. That list is the actual value of a gateway, and it is also the list you should quote when someone asks why you are adding another service. Note the non-retryable branch re-raises immediately: retrying a 401 or a malformed request only wastes time and money.',
    },
  ],
  gotchas: [
    { title: 'Retrying errors that can never succeed', body: 'A 400 (bad schema), 401/403 (auth), 404 (model retired) or 422 (validation) is deterministic. Retrying it multiplies latency and can double-bill partial work while hiding the real bug. Classify errors explicitly; only 408/409/425/429/5xx, timeouts and connection failures deserve another attempt.' },
    { title: 'Assuming a stream can fail over mid-answer', body: 'Once the first tokens are in the user\'s browser, switching providers means either restarting the message (visible duplication) or stitching two different models\' text (incoherent). Use a first-token timeout to fail over **before** any output, buffer a short prefix, or surface a retry to the UI. Test this path; it is the one everyone forgets.' },
    { title: 'A cache key that omits the tenant', body: 'A semantic or exact cache keyed only on the prompt will happily serve one customer\'s account summary to another. Include tenant, user scope, model, full messages, tools, temperature and seed in the key, and disable caching for personalised or authorisation-dependent answers.' },
    { title: 'Budgets that are enforced after the fact', body: 'Spend is computed from responses and written asynchronously, so in-flight requests can overshoot a `max_budget`. Enforce a concurrency cap as well, alert at 80% of budget, and keep a provider-side hard quota so the gateway is not the only line of defence.' },
    { title: 'Timeouts that invert', body: 'If the client timeout is 30 s, the gateway 60 s and the provider 90 s, the client gives up while the gateway keeps retrying — the user sees an error and you still pay for two completions. Nest them: client > gateway total > per-attempt, with total attempts bounded.' },
    { title: 'A routing change nobody evaluated', body: 'Changing a weight or a fallback order changes which model answers your users, with no application diff. Treat router config as code: review it, version it, and run the eval suite against the resulting traffic mix before rollout.' },
  ],
  productionReality:
    '**What actually happens:** a provider has a partial outage and every client retries immediately, tripling load and turning a degradation into a full outage. A semantic cache returns last quarter\'s refund policy to a customer asking about this quarter. A gateway upgrade changes a default timeout and p99 doubles without any error rate movement. Someone adds a cheap model as a fallback and CSAT drops because 8% of answers now come from a model that fails the rubric. The gateway\'s Redis goes down and every request fails closed even though the providers are healthy.\n\n**How to diagnose:** log one record per **attempt**, not per request, with provider, model, status, latency, retry count and fallback flag; alert on fallback rate and on 429 rate per provider, not just overall errors. Track p95/p99 of the gateway hop separately from provider latency. Watch cache hit rate and sample cached answers for correctness weekly. Load-test the gateway itself. Keep a runbook for "gateway down": enable the direct-provider bypass, and know which features lose budgets and failover when you do.',
  tradeoffs: [
    { option: 'Hosted aggregator (OpenRouter, Portkey cloud)', pros: 'Minutes to set up, hundreds of models, provider routing and fallbacks included, no infrastructure', cons: 'Another vendor in the data path, per-token fee or credit spread, less control over policy and logs', useWhen: 'Small teams, prototypes, or access to many models without procurement for each' },
    { option: 'Self-hosted proxy (LiteLLM, Kong AI Gateway)', pros: 'Full control of keys, budgets, caching, logs and network placement; can sit inside your VPC', cons: 'You operate it: HA, database, Redis, upgrades, config review, on-call', useWhen: 'Multiple teams and providers, regulated data, spend governance, existing platform team' },
    { option: 'Cloud-native gateway (Azure APIM, AWS, Cloudflare AI Gateway)', pros: 'Inherits existing IAM, WAF, logging and support contract; no new vendor', cons: 'Fewer LLM-specific features, slower to add new providers, config in a proprietary policy language', useWhen: 'Enterprise already standardised on that cloud and wants AI traffic under the same controls' },
    { option: 'Client-side library only (LiteLLM SDK, LangChain fallbacks)', pros: 'No new service, no extra hop, trivial to start', cons: 'Credentials spread across services, no shared budgets or logs, breaker state per process', useWhen: 'One team, one or two providers, low spend, no governance requirement' },
  ],
  interview: [
    { level: 'basic', q: 'What is an LLM gateway and why would you put one in front of providers?', a: 'It is a reverse proxy that holds provider credentials and accepts one request format, then routes, retries, meters and logs. It gives you four things: **failover** across providers, **spend control** through virtual keys and budgets, **one view** of usage, latency and cost, and **one place to change models** without touching every service. The cost is an extra hop and a new service to keep available.' },
    { level: 'basic', q: 'What is a virtual key?', a: 'A credential issued by the gateway that maps to real provider keys but carries its own policy: which models it may call, rpm/tpm limits, max parallel requests, and a budget with a reset period. Teams get a key that cannot exceed their allowance, and the platform team can revoke or re-budget it without rotating the underlying provider keys.' },
    { level: 'basic', q: 'Name three hosted routers and one self-hosted proxy.', a: 'Hosted: **OpenRouter** (aggregator with hundreds of models), **Portkey** (gateway with configs, guardrails and observability), and cloud gateways such as **Cloudflare AI Gateway** or **Azure API Management**. Self-hosted: **LiteLLM proxy**. The concepts are the same; the difference is who operates it and where the data path runs.' },
    { level: 'intermediate', q: 'Which errors should trigger a fallback, and which should not?', a: 'Retryable: 408, 409, 425, 429, 500, 502, 503, 504, plus timeouts and connection errors — these can succeed on another provider. Terminal: 400, 401, 403, 404, 422 — the request, credentials or model id is wrong, so another provider either fails identically or hides the bug. I also cap attempts at two or three with jittered backoff, and open a circuit breaker after repeated failures so I stop sending traffic into a sick dependency.' },
    { level: 'intermediate', q: 'Why is failover hard for streaming responses?', a: 'The user has already received tokens. If the provider dies mid-stream you cannot silently switch, because the second model would continue from a different state and produce incoherent text. Options: fail over only before the first token (a first-token timeout), buffer a small prefix and restart with an explicit UI signal, or ask the client to retry the whole message. I test the mid-stream failure path deliberately because it is the one that looks fine in staging.' },
    { level: 'intermediate', q: 'How would you set budgets for five teams sharing one provider contract?', a: 'One virtual key per team (or per environment within a team), each with a model allowlist, rpm/tpm and concurrency caps, a monthly budget, and tags that flow into logs. Alert at 80% of budget, not 100%. Add per-run caps in the application for agents, because a single run can burn a team\'s budget in minutes. Then reconcile the gateway ledger against the provider invoice monthly — if they diverge, your token accounting is wrong.' },
    { level: 'intermediate', q: 'What can a router not hide?', a: 'Model behaviour and provider semantics. Tool-calling schemas and parallel-call support differ, structured output can mean JSON mode on one provider and a grammar on another, max context and output limits differ, tokenizers differ so token counts and cost estimates differ, system-prompt placement and refusal behaviour differ, and prompt caching is provider-specific. A router normalises the **shape** of the call, not the quality of the answer. That is why routing changes must go through evals.' },
    { level: 'advanced', q: 'Design the failure handling for a gateway that serves all AI features in a bank.', a: 'Two replicas minimum across AZs behind an internal load balancer, stateless request handling with Postgres and Redis as managed dependencies, health checks that fail fast when dependencies are down, and nested timeouts (client 60 s > gateway 30 s > attempt 20 s). Per-provider circuit breakers with cooldown, capped retries with jitter, and a fallback chain that is evaluated for quality. Budgets enforced with concurrency caps and provider-side hard quotas. A documented, feature-flagged bypass to a single approved provider for break-glass, tested monthly. Runbooks for gateway-down, Redis-down and provider-outage, plus alerts on fallback rate, 429 rate and gateway p99.' },
    { level: 'advanced', q: 'When does a router not earn its place?', a: 'When there is one provider, one team and modest spend: a thin client wrapper with a model name in config gives you most of the portability with none of the operational surface. I would add a gateway when there are at least two providers or two teams, when spend needs attribution and budgets, when failover is a requirement, or when a migration is in progress. "We might need it later" is not enough reason to put a new service on the critical path.' },
    { level: 'advanced', q: 'How do you cache at the gateway without serving wrong answers?', a: 'Exact-match first, keyed on tenant, model, full messages, tools and sampling parameters, with a short TTL and temperature 0 only. Semantic caching only for stable, non-personal content such as product FAQs, with a high similarity threshold and a sampled review of hits. Never cache authorisation-dependent answers, prices, account data or tool-call results with side effects. Invalidate by prompt version, and expose the cache hit as a response header so the app can log it.' },
    { level: 'advanced', q: 'Your fallback rate jumped from 1% to 15% overnight and users are complaining. What do you do?', a: 'First check whether it is a real provider incident: 429/5xx rate per provider, latency, status codes, and whether the primary is in cooldown. Then check for a config or credential change — an expired key or a new routing rule produces 401/404s that look like failover. Compare quality metrics between primary and fallback traffic, because the complaint may be about the fallback model rather than availability. In the short term, pin traffic to the healthy provider if it can carry the load; afterwards, fix the retry policy and add an alert on fallback rate with a quality canary per provider.' },
  ],
  quiz: [
    { q: 'Which status code should NOT be retried on another provider?', options: ['429', '503', '401', '504'], answer: 2, explain: '401 means the credential is wrong; another attempt fails identically and hides the configuration bug.' },
    { q: 'A virtual key primarily provides:', options: ['Faster inference', 'Scoped models, limits and budget without exposing provider keys', 'A larger context window', 'Automatic prompt optimisation'], answer: 1, explain: 'It is an authorisation and metering object, not a performance feature.' },
    { q: 'The circuit breaker "cooldown" exists to:', options: ['Reduce model latency', 'Stop sending traffic to an unhealthy provider for a period', 'Compress the prompt', 'Encrypt the request'], answer: 1, explain: 'It prevents retry storms and gives the dependency time to recover.' },
    { q: 'Why is mid-stream failover not transparent?', options: ['Providers forbid it', 'Tokens already reached the client, so a second model would continue a different answer', 'Streams cannot be retried for legal reasons', 'It always doubles the token count'], answer: 1, explain: 'You can only switch before output starts, or restart and tell the user.' },
    { q: 'A safe gateway cache key must include:', options: ['Only the prompt text', 'Tenant, model, messages, tools and sampling parameters', 'The user\'s browser', 'The provider API key'], answer: 1, explain: 'Omitting tenant or parameters risks cross-tenant leaks and wrong answers.' },
    { q: 'The main new failure mode introduced by a gateway is:', options: ['Higher model temperature', 'A single point of failure on the critical path', 'Loss of tokenizer support', 'Inability to stream'], answer: 1, explain: 'Every AI call now depends on it, so it needs HA, nested timeouts and a bypass plan.' },
  ],
  cheatsheet: [
    { k: 'Gateway =', v: 'reverse proxy + policy engine + metering plane' },
    { k: 'Lifecycle', v: 'auth → allowlist/limits → cache → route → translate → call → normalise → meter → log' },
    { k: 'Retry', v: '408, 409, 425, 429, 5xx, timeout, connection — max 2-3 attempts with jitter' },
    { k: 'Never retry', v: '400, 401, 403, 404, 422' },
    { k: 'Breaker', v: 'N failures → open for 30-120 s → half-open probe' },
    { k: 'Timeouts', v: 'client > gateway total > single attempt; cap total attempts' },
    { k: 'Streaming', v: 'fail over only before the first token, or restart with a visible retry' },
    { k: 'Virtual key', v: 'models + rpm/tpm + max_parallel + max_budget + budget_duration' },
    { k: 'Cache key', v: 'tenant + model + messages + tools + temperature + seed' },
    { k: 'Semantic cache', v: 'stable FAQ only, high threshold, sampled review, never personalised data' },
    { k: 'Observe', v: 'per-attempt logs, fallback rate, 429 rate, gateway p99, cost per team' },
    { k: 'Bypass', v: 'env-flagged direct SDK path, documented, tested monthly' },
  ],
  commonWrongAnswers: [
    { wrong: '"The router makes providers interchangeable."', right: 'It normalises request shape; tool schemas, limits, tokenizers, caching and model behaviour still differ and must be evaluated.' },
    { wrong: '"Retry every failure a few times to be safe."', right: 'Only retryable errors deserve retries; retrying 400/401/404 adds latency and hides bugs, and unbounded retries cause amplification.' },
    { wrong: '"Budgets are hard limits."', right: 'Gateway budgets are computed after responses and enforced approximately; pair them with concurrency caps and provider-side quotas.' },
    { wrong: '"A gateway is just an optimisation, we can add it later."', right: 'It changes credential handling, cost attribution and failure modes; adding it later means rewriting every service\'s model calls.' },
  ],
  topicNotes: {
    'One endpoint, many providers':
      'The gateway exposes one OpenAI-compatible endpoint and one credential to your services, while holding the real provider keys and translating each call. Applications stop depending on a specific SDK, base URL or model id, and the platform team can add or retire a provider without a code change in every service. The abstraction is deliberately shallow: same request shape, same response shape, but not the same model behaviour.',
    'Hosted routers vs self-hosted proxies':
      'Hosted routers (OpenRouter, Portkey cloud, Cloudflare AI Gateway) give you a working endpoint in minutes, with many models and provider preferences built in, at the cost of another vendor in the data path. Self-hosted proxies (LiteLLM, Kong AI Gateway) run inside your VPC and give you full control of keys, budgets, caching, logs and upgrades, at the cost of operating a stateful service. Cloud-native gateways (APIM, Bedrock endpoints) win when the organisation already has IAM, WAF and audit around them.',
    'Routing rules & automatic failover':
      'Routing chooses among healthy deployments by priority, weight, least-busy, latency, cost or metadata rules. Failover handles the failure case: retry only retryable errors, cap attempts, add jitter, and open a circuit breaker with a cooldown so a sick provider stops receiving traffic. Test failover deliberately with a dead deployment in the pool, because an untested fallback is a hypothesis, not a control.\n\n```yaml\nfallbacks: [{ chat-primary: [chat-backup] }]\ncooldown_time: 60\nnum_retries: 2\n```',
    'Virtual keys, budgets & quotas':
      'Virtual keys decouple access from provider credentials: each team or feature gets a key with a model allowlist, rpm/tpm limits, a concurrency cap and a budget that resets on a schedule. That gives attribution and blast-radius control without handing out a shared provider key. Enforcement is approximate because spend is recorded after responses, so combine budgets with concurrency caps, alerts at 80%, and a hard provider-side quota as the backstop.',
    'One view of usage and cost':
      'The gateway is the only place that sees every provider call, so it is where you compute one cost and latency view: request id, tenant, model alias, provider that served it, input/cached/output tokens, retries, status and duration. Export it as logs plus OpenTelemetry spans, and reconcile the totals against provider invoices monthly. Without that reconciliation, a stale price table quietly makes every dashboard wrong.',
    'The router is on the critical path':
      'Every AI feature now depends on the gateway, so its availability is the product\'s availability. Run at least two replicas across zones, keep request handling stateless, health-check dependencies, nest timeouts so clients do not retry into a still-waiting gateway, and cap retries. Keep a documented bypass to a single provider behind a feature flag for break-glass, and test it on a schedule so it is not discovered broken during an incident.',
    'Differences a router cannot hide':
      'Tool-calling schemas, parallel tool calls, structured-output dialects, context and output limits, tokenizers, system-prompt placement, prompt caching, reasoning-token accounting and refusal behaviour all differ by provider. A gateway can translate the envelope, not the semantics. The practical consequence is that every routing change needs the eval suite, and every provider needs its own prompt variant when behaviour diverges.',
    'Caching at the gateway':
      'Exact-match caching keyed on tenant, model, messages, tools and sampling parameters is safe for deterministic requests and cuts both cost and latency. Semantic caching raises the hit rate but can return a plausible wrong answer, so restrict it to stable FAQ content with a high threshold and sampled review. Never cache personalised, authorisation-dependent or time-sensitive data, and invalidate when the prompt version changes.',
    'When a router earns its place':
      'A router earns its keep with two or more providers, two or more teams, a real failover requirement, spend that needs attribution, or a migration in progress. With one provider and one team, a thin client wrapper and a model name in config is the honest architecture. The question is not whether routing is good, but whether the operational surface it adds is paid for by a requirement you actually have.',
    'Routing changes who answers':
      'A weight, a fallback or a cooldown decision changes which model produces user-visible text without a single application diff. That makes routing config production code: review it, version it, canary it, and gate it on the eval suite. Log the serving model per request and segment quality metrics by it, otherwise a quality regression caused by routing looks like a mysterious product problem.',
  },
  videos: [
    { id: 'Q9tw9gCPOag', topic: 'Routing rules & automatic failover', note: 'Reliability patterns for LLM applications: retries, fallbacks and graceful degradation.' },
    { id: 'fHGSxOhWO-g', topic: 'One view of usage and cost', note: 'End-to-end tracing with OpenTelemetry for AI apps — the shape of the spans a gateway should emit.' },
    { id: '0I0ZrmyoTpM', topic: 'The router is on the critical path', note: 'Observability for the hop you just added: traces, spans and what to instrument.' },
    { id: 'jUccjjOzG7w', topic: 'One view of usage and cost', note: 'Instrumentation types and how to choose what to log per request.' },
    { id: 'mpifjVPXPdE', topic: 'Virtual keys, budgets & quotas', note: 'How token counting works, which is what budget enforcement is built on.' },
    { id: '9hNrosMqirQ', topic: 'Hosted routers vs self-hosted proxies', note: 'What self-hosting the observability layer involves when you keep everything in your own network.' },
  ],
  practice: {
    title: 'Put a router in front of two providers and break it on purpose',
    steps: [
      'Run LiteLLM with Postgres and Redis, and define two aliases: `chat-primary` and `chat-backup`, backed by two different providers.',
      'Create a virtual key with a model allowlist, `rpm_limit` and a small `max_budget`; confirm a disallowed model is rejected before any provider call.',
      'Add a deliberately dead deployment and a fallback to it, then call it and capture the per-attempt log, the cooldown and the final serving model.',
      'Load-test at the key\'s rpm limit and watch 429s, fallback rate and gateway p99; tune retries and concurrency until the client sees no errors.',
      'Enable exact-match caching, send the same request twice, and verify the second is a hit; then add the tenant to the key and prove two tenants cannot share an entry.',
      'Write the bypass: an env flag that calls one provider directly, and time how long it takes to switch over.',
    ],
    stretch: [
      'Add a semantic cache with a 0.95 threshold and build a 20-question set that proves it does not answer a near-miss question wrongly.',
      'Compare p99 latency with and without the gateway hop, and break it down by auth, cache, routing and provider time.',
      'Change the fallback model and run your eval suite against fallback-only traffic; report the quality delta.',
    ],
  },
};
