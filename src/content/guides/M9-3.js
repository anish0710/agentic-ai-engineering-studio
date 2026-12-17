export default {
  summary:
    'Stop hard-coding one model: put a model gateway between your application and providers, route each request by task, cost, latency, context length, modality and risk, use cascades so cheap models handle easy work, and add fallbacks while managing the quality risk of switching models.',
  difficulty: 'advanced',
  estMinutes: 85,
  whyInterviewersAsk: [
    'Provider outages, rate limits and price changes are routine; a design tied to one hard-coded model is a reliability and cost risk.',
    'Routing and cascades are the main levers for cutting LLM cost by 3–10× without hurting quality on hard cases.',
    'Interviewers check that you know fallbacks are not free: a different model can change output format, tone and accuracy.',
    'Gateways are where auth, budgets, rate limits, logging and PII policies are centralised, which is a common platform-team design question.',
  ],
  keyTerms: [
    { term: 'Model gateway', definition: 'A service (or library) between your app and LLM providers exposing one API, handling routing, retries, fallbacks, keys, rate limits, logging and cost tracking. Examples: LiteLLM, Portkey, OpenRouter, cloud AI gateways, Envoy-based gateways.' },
    { term: 'Router', definition: 'The logic that picks a model for a request based on rules (task, size, risk) or a learned classifier.' },
    { term: 'Cascade', definition: 'Try a cheap/fast model first; escalate to a stronger model only if a check fails (low confidence, invalid output, hard query).' },
    { term: 'Fallback', definition: 'An alternative model or provider used when the primary errors, times out, is rate-limited or exceeds context length.' },
    { term: 'Virtual key', definition: 'A gateway-issued key per team/app that maps to real provider keys, with its own budget, rate limit and allowed models.' },
    { term: 'Model alias', definition: 'A stable name like `support-fast` that the app uses; the gateway maps it to a concrete model version that can change without code changes.' },
    { term: 'Semantic drift on fallback', definition: 'Quality, format or behaviour differences when a request is served by a different model than the one the prompt was tuned on.' },
    { term: 'Learned router', definition: 'A small classifier (or embedding model) trained on preference/eval data to predict whether the cheap model is good enough, e.g. RouteLLM-style.' },
  ],
  concept: {
    analogy:
      'A model gateway is like a hospital triage desk plus a switchboard. Triage (the **router**) sends a sprained ankle to the nurse and a chest pain to the cardiologist (**cost vs capability**). If the cardiologist is in surgery, the switchboard pages the on-call one (**fallback**). The desk also checks your insurance card (**auth**), limits how many walk-ins each clinic can take (**rate limits**) and records every visit for billing (**usage tracking**). Doctors never talk to insurers directly; the desk handles it.',
    plain:
      'Instead of every service calling `gpt-x` directly with its own key, all LLM traffic goes through one layer. The app asks for a capability ("fast chat", "long-context summarise", "high-stakes reasoning"); the gateway decides which concrete model serves it, retries or falls back when something breaks, and records tokens and cost per team. Because the app depends on an alias, not a model, you can swap models, run A/B tests and survive outages without redeploying every service.',
    precise:
      'A gateway exposes a provider-neutral API (usually OpenAI-compatible chat/responses), maintains a **model registry** (aliases → provider, model version, context window, price, capabilities, region), applies **policies** per key (allowed models, budgets, RPM/TPM limits, PII redaction, logging), executes a **routing function** `f(request, policy, live health) → model`, and wraps calls with **timeouts, retries with backoff, fallbacks and circuit breakers**. It emits per-request telemetry (latency, TTFT, tokens, cost, model, fallback taken) for observability and chargeback.',
    internals: [
      {
        heading: '1. What a gateway centralises',
        body:
          '| Concern | Without gateway | With gateway |\n|---|---|---|\n| Provider SDKs | Each service integrates each SDK | One OpenAI-compatible API |\n| Keys | Real provider keys in many services | Virtual keys per team; real keys in one vault |\n| Model changes | Code change + redeploy everywhere | Change alias mapping in config |\n| Retries / fallbacks | Re-implemented inconsistently | One policy, one place |\n| Rate limits / budgets | Discovered via provider 429s and invoices | Enforced per team before the provider |\n| Cost tracking | Monthly invoice, no attribution | Per request, per team, per feature |\n| Governance | Hard to audit | Central logging, PII redaction, allow-listed models and regions |\n\nTrade-off: one more network hop (~5–20 ms) and a critical dependency that must itself be highly available (run multiple replicas, keep it stateless, store limits in Redis).',
      },
      {
        heading: '2. Routing signals',
        body:
          '- **Task type**: classification/extraction → small model; complex reasoning, code, planning → large/reasoning model.\n- **Capability**: tool calling, JSON schema support, vision/audio modality.\n- **Context length**: route 300k-token requests to a long-context model (or reject/summarise).\n- **Latency SLO**: interactive chat vs offline batch (batch APIs are ~50% cheaper but take hours).\n- **Cost / budget**: team over budget → cheaper tier.\n- **Risk**: legal, medical, financial or irreversible actions → strongest model + extra checks.\n- **Data policy**: PII or EU tenant → only models in approved regions or self-hosted.\n\nStart with **rules** (transparent, easy to debug). Move to a **learned router** once you have labelled data showing which queries the cheap model handles well.',
      },
      {
        heading: '3. Cascades and the escalation check',
        body:
          'A cascade only saves money if most requests stop at the cheap tier **and** the escalation check is reliable. Useful checks:\n\n1. **Hard validators**: output parses against the JSON schema, required fields present, cited ids exist.\n2. **Task-specific checks**: SQL compiles, code passes tests, answer cites at least one source.\n3. **Verifier model / judge**: a small model grades "does the answer address the question using the sources?".\n4. **Signals**: token logprobs (where available), retrieval scores, query difficulty classifier.\n\nSelf-reported "confidence: 0.9" from the model is a weak signal on its own. Account for the **worst case**: an escalated request pays for both calls and both latencies, so keep the cheap tier fast.',
      },
      {
        heading: '4. Fallbacks and their quality risk',
        body:
          'Fallback triggers: timeouts, 5xx, 429 after retries, context-length errors (→ larger-context model), content-policy refusals (carefully), and open circuit breakers.\n\nRisks when switching models:\n- Prompts tuned for model A may produce different formats, verbosity or refusal behaviour on model B.\n- Tool-calling and structured-output support differ between providers.\n- Tokenizers differ, so a prompt that fits A\'s window may overflow B\'s.\n- Safety behaviour and data-handling terms differ (regions, retention).\n\nMitigations: keep **per-model prompt variants**, run the **eval set on every fallback model** in CI, validate outputs with the same schema, prefer same-family fallbacks (e.g. another region/deployment of the same model) first, and log `fallback_used` so you can see quality by served model.',
      },
      {
        heading: '5. Build vs buy',
        body:
          '- **Library in-process** (LiteLLM SDK, LangChain model abstractions): zero extra hop, but limits and budgets are per process.\n- **Self-hosted proxy** (LiteLLM Proxy, Portkey OSS, Envoy AI Gateway): central policies, virtual keys, Redis-backed limits; you operate it.\n- **Managed gateway** (cloud provider AI gateways, OpenRouter, Portkey cloud): fastest to adopt; check data residency, logging and latency.\n\nWhichever you pick, keep the app talking to an **OpenAI-compatible interface plus model aliases** so the gateway itself is replaceable.',
      },
    ],
  },
  animations: [
    {
      title: 'A request through the model gateway (with fallback)',
      nodes: [
        { id: 'app', label: 'App service', sub: 'alias: support-smart', icon: 'code' },
        { id: 'gw', label: 'Gateway', sub: 'auth, limits, policy', icon: 'shield' },
        { id: 'router', label: 'Router', sub: 'registry + health', icon: 'api' },
        { id: 'p1', label: 'Provider A', sub: 'primary', icon: 'llm' },
        { id: 'p2', label: 'Provider B', sub: 'fallback', icon: 'cloud' },
        { id: 'ledger', label: 'Usage ledger', sub: 'tokens, $, latency', icon: 'chart' },
      ],
      steps: [
        { from: 'app', to: 'gw', label: 'POST /v1/chat (virtual key)', detail: 'The app sends an OpenAI-compatible request with a team virtual key and the alias support-smart, never a raw provider key or hard-coded model.' },
        { from: 'gw', to: 'gw', label: 'Auth, budget, rate limit', detail: 'Key valid? Team under monthly budget? Under its RPM/TPM limit (checked in Redis)? PII redaction policy applied. Otherwise 401/402/429 immediately.' },
        { from: 'gw', to: 'router', label: 'Resolve alias', detail: 'support-smart → primary: Provider A model X (EU region); fallback: Provider B model Y. The circuit breaker for A is currently closed (healthy).' },
        { from: 'router', to: 'p1', label: 'Call with 20 s timeout', detail: 'The gateway calls Provider A. It returns 503 twice; the retry policy (2 retries with jittered backoff) is exhausted.' },
        { from: 'router', to: 'p2', label: 'Fallback', detail: 'The request is replayed against Provider B using its own prompt variant. The breaker for A records failures; after a threshold it opens and A is skipped for 30 s.' },
        { from: 'p2', to: 'gw', label: '200 + usage', detail: 'Provider B answers. The gateway validates the response schema so the app receives the same shape as from A.' },
        { from: 'gw', to: 'ledger', label: 'Record usage', detail: 'Logs team, alias, served model, fallback_used=true, tokens, cost, TTFT and latency. Dashboards show quality and cost per served model.' },
        { from: 'gw', to: 'app', label: 'Response', detail: 'The app gets a normal response plus headers like x-served-model so it can be traced end to end.' },
      ],
    },
    {
      title: 'Model cascade: cheap first, escalate when unsure',
      nodes: [
        { id: 'user', label: 'User', icon: 'user' },
        { id: 'router', label: 'Router', sub: 'rules / classifier', icon: 'api' },
        { id: 'small', label: 'Small model', sub: 'fast, cheap', icon: 'llm' },
        { id: 'check', label: 'Escalation check', sub: 'schema, verifier', icon: 'eye' },
        { id: 'large', label: 'Large model', sub: 'strong, slower', icon: 'brain' },
      ],
      steps: [
        { from: 'user', to: 'router', label: 'Question', detail: 'The router classifies the request. Clearly hard or high-risk requests skip straight to the large model.' },
        { from: 'router', to: 'small', label: 'Easy/medium → small', detail: 'About 70–85% of traffic in a typical support assistant goes to the small model first.' },
        { from: 'small', to: 'check', label: 'Draft answer', detail: 'Validators run: JSON schema valid, at least one citation, retrieval score above threshold, verifier says the question is addressed.' },
        { from: 'check', to: 'user', label: 'Pass → return', detail: 'Most requests stop here: low latency and low cost.' },
        { from: 'check', to: 'large', label: 'Fail → escalate', detail: 'Only failing drafts go to the large model, with the same context. This request pays for two calls, so the check must be accurate.' },
        { from: 'large', to: 'user', label: 'Stronger answer', detail: 'The answer is returned and the case is logged; frequent escalation patterns become routing rules or router training data.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'LiteLLM Router: aliases, retries, fallbacks and context-window fallbacks',
      language: 'python',
      code: `# uv add litellm
# export OPENAI_API_KEY=... ANTHROPIC_API_KEY=...
import os

from litellm import Router

router = Router(
    model_list=[
        # model_name = the alias your app uses; litellm_params = the concrete deployment
        {"model_name": "support-fast",
         "litellm_params": {"model": "openai/gpt-4.1-mini", "api_key": os.environ["OPENAI_API_KEY"]}},
        {"model_name": "support-smart",
         "litellm_params": {"model": "anthropic/claude-sonnet-4-5", "api_key": os.environ["ANTHROPIC_API_KEY"]}},
        {"model_name": "support-smart-backup",
         "litellm_params": {"model": "openai/gpt-4.1", "api_key": os.environ["OPENAI_API_KEY"]}},
    ],
    num_retries=2,      # retries on transient errors before falling back
    timeout=30,         # seconds per call
    fallbacks=[{"support-smart": ["support-smart-backup"]},
               {"support-fast": ["support-smart"]}],
    context_window_fallbacks=[{"support-fast": ["support-smart"]}],
)

resp = router.completion(
    model="support-smart",
    messages=[{"role": "user", "content": "Summarise our refund policy in one sentence."}],
)
print(resp.model)                      # which deployment actually served it
print(resp.choices[0].message.content)
print(resp.usage.prompt_tokens, resp.usage.completion_tokens)`,
      explanation:
        'Application code only knows the aliases `support-fast` and `support-smart`. Swapping a provider or model version is a config change. `fallbacks` handles errors after retries; `context_window_fallbacks` handles prompts too long for the cheap model. Always check **which model served** the request (`resp.model`) and log it, because quality may differ on fallback.',
      output: 'claude-sonnet-4-5\nRefunds are available within 30 days of delivery for unused items.\n24 19',
    },
    {
      title: 'Rule-based router + cascade with a real escalation check (runs offline)',
      language: 'python',
      code: `import json
from dataclasses import dataclass


@dataclass
class Route:
    model: str
    reason: str


def route(task: str, prompt_tokens: int, risk: str, has_image: bool = False) -> Route:
    if has_image:
        return Route("vision-model", "modality=image")
    if prompt_tokens > 120_000:
        return Route("long-context-model", f"context={prompt_tokens}")
    if risk == "high":
        return Route("frontier-model", "risk=high")
    if task in {"classify", "extract", "faq"}:
        return Route("small-model", f"task={task}")
    return Route("mid-model", "default")


for req in [("faq", 2_000, "low"), ("refund_decision", 3_000, "high"),
            ("summarise", 180_000, "low"), ("draft_email", 1_500, "low")]:
    print(req[0], "->", route(*req))


# ---- cascade: small model first, escalate if the output fails validation ----
def small_model(q: str) -> str:  # stand-ins for real API calls
    if "warranty" in q:
        return "Sure! The warranty is..."           # not JSON -> invalid
    if "refund" in q:
        return '{"answer": "Maybe?", "sources": []}'  # no citation -> invalid
    return '{"answer": "We open at 9am.", "sources": ["hours.md"]}'


def large_model(q: str) -> str:
    return json.dumps({"answer": f"Detailed answer to: {q}", "sources": ["policy.md"]})


def valid(raw: str) -> dict | None:
    try:
        data = json.loads(raw)
    except json.JSONDecodeError:
        return None
    return data if data.get("answer") and data.get("sources") else None


def cascade(q: str) -> tuple[str, str]:
    if out := valid(small_model(q)):
        return "small", out["answer"]
    if out := valid(large_model(q)):
        return "large", out["answer"]
    return "none", "I can't answer that reliably; connecting you to an agent."


for q in ["When do you open?", "Can I get a refund?", "What does the warranty cover?"]:
    print(cascade(q))`,
      explanation:
        'Two layers: **routing** picks a starting tier from cheap, transparent signals; the **cascade** escalates when a hard check fails. Here the check is "valid JSON with at least one source", which is objective and cheap. In production you would add a verifier model or retrieval-score threshold, log the escalation rate (if it exceeds ~30%, the small tier is not saving money), and use logged cases to train a learned router.',
      output:
        "faq -> Route(model='small-model', reason='task=faq')\nrefund_decision -> Route(model='frontier-model', reason='risk=high')\nsummarise -> Route(model='long-context-model', reason='context=180000')\ndraft_email -> Route(model='mid-model', reason='default')\n('small', 'We open at 9am.')\n('large', 'Detailed answer to: Can I get a refund?')\n('large', 'Detailed answer to: What does the warranty cover?')",
    },
    {
      title: 'A minimal gateway: virtual keys, rate limit, budget, fallback and usage ledger',
      language: 'python',
      code: `import time
from collections import defaultdict


class ProviderError(Exception):
    pass


def provider_a(model: str, prompt: str) -> dict:
    raise ProviderError("503 from provider A")   # simulate an outage


def provider_b(model: str, prompt: str) -> dict:
    return {"text": f"[{model}] answer", "in": len(prompt) // 4, "out": 20}


CHAIN = [("provider-a", provider_a, "gpt-4.1"), ("provider-b", provider_b, "claude-sonnet-4-5")]
KEYS = {"sk-team-support": {"team": "support", "rpm": 2, "budget_usd": 50.0}}
PRICE = {"gpt-4.1": (2.0, 8.0), "claude-sonnet-4-5": (3.0, 15.0)}  # example $/M tokens


class Gateway:
    def __init__(self) -> None:
        self.calls: dict[str, list[float]] = defaultdict(list)
        self.spend: dict[str, float] = defaultdict(float)

    def call(self, api_key: str, prompt: str) -> dict:
        cfg = KEYS.get(api_key)
        if cfg is None:
            return {"status": 401}
        now = time.monotonic()
        recent = [t for t in self.calls[api_key] if now - t < 60]
        if len(recent) >= cfg["rpm"]:
            return {"status": 429, "retry_after_s": 60}
        self.calls[api_key] = recent + [now]
        if self.spend[cfg["team"]] >= cfg["budget_usd"]:
            return {"status": 402, "error": "team budget exhausted"}
        for provider, fn, model in CHAIN:
            try:
                r = fn(model, prompt)
            except ProviderError as exc:
                print(f"  {provider} failed: {exc}; falling back")
                continue
            p_in, p_out = PRICE[model]
            cost = r["in"] * p_in / 1e6 + r["out"] * p_out / 1e6
            self.spend[cfg["team"]] += cost
            return {"status": 200, "served_by": f"{provider}/{model}", "usd": round(cost, 6)}
        return {"status": 503, "error": "all providers failed"}


gw = Gateway()
prompt = "Summarise ticket #123 " * 10
for key in ["sk-team-support", "sk-team-support", "sk-team-support", "sk-unknown"]:
    print(gw.call(key, prompt))
print({team: round(usd, 6) for team, usd in gw.spend.items()})`,
      explanation:
        'This is the core of every gateway in ~50 lines: **authenticate** a virtual key, enforce a **per-key rate limit** and **team budget** before spending money, walk a **fallback chain**, and write a **usage ledger** for chargeback. A production version stores counters in Redis (so all replicas share them), counts tokens per minute as well as requests, adds circuit breakers and emits OpenTelemetry spans.',
      output:
        "  provider-a failed: 503 from provider A; falling back\n{'status': 200, 'served_by': 'provider-b/claude-sonnet-4-5', 'usd': 0.000465}\n  provider-a failed: 503 from provider A; falling back\n{'status': 200, 'served_by': 'provider-b/claude-sonnet-4-5', 'usd': 0.000465}\n{'status': 429, 'retry_after_s': 60}\n{'status': 401}\n{'support': 0.00093}",
    },
    {
      title: 'LiteLLM Proxy config: one gateway for every team',
      language: 'yaml',
      code: `# config.yaml  ->  docker run -v ./config.yaml:/app/config.yaml -p 4000:4000 \\
#   ghcr.io/berriai/litellm:main-stable --config /app/config.yaml
model_list:
  - model_name: support-fast
    litellm_params:
      model: openai/gpt-4.1-mini
      api_key: os.environ/OPENAI_API_KEY
  - model_name: support-smart
    litellm_params:
      model: anthropic/claude-sonnet-4-5
      api_key: os.environ/ANTHROPIC_API_KEY
  - model_name: support-smart-backup
    litellm_params:
      model: openai/gpt-4.1
      api_key: os.environ/OPENAI_API_KEY

router_settings:
  num_retries: 2
  timeout: 30
  fallbacks: [{"support-smart": ["support-smart-backup"]}]

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY   # admin key used to mint virtual keys
  database_url: os.environ/DATABASE_URL       # stores keys, budgets, spend logs`,
      explanation:
        'Apps then use the normal OpenAI SDK pointed at the proxy: `OpenAI(base_url="http://gateway:4000", api_key=<team virtual key>)` with `model="support-fast"`. Virtual keys with budgets and rate limits are created through the proxy\'s key-management API, so provider keys live only in the gateway.',
    },
  ],
  gotchas: [
    { title: 'Fallback that silently changes behaviour', body: 'A fallback model may ignore your JSON format, refuse more often or answer more verbosely. Run the eval set against every model in the chain, keep per-model prompt variants and validate outputs with the same schema.' },
    { title: 'Cascades that cost more than they save', body: 'If 50% of requests escalate, you pay for two calls plus the added latency on half the traffic. Track the escalation rate and the end-to-end cost per request, not just the cheap tier\'s price.' },
    { title: 'Retry storms', body: 'Gateway retries × SDK retries × app retries can multiply load on an already struggling provider. Retry in **one** layer, with jittered backoff, and use circuit breakers.' },
    { title: 'Gateway as a single point of failure', body: 'Run multiple stateless replicas behind a load balancer, keep shared state (limits, keys) in a replicated store, and define what apps do if the gateway is down.' },
    { title: 'Routing on self-reported confidence', body: 'Models are often confidently wrong. Prefer objective checks (schema validation, tests, citations, retrieval scores) or a trained router.' },
    { title: 'Ignoring data policy in routing', body: 'A fallback to a provider in another region or with different retention terms can break compliance. Encode residency and allowed-provider rules in the routing policy.' },
  ],
  productionReality:
    '**Typical failures:** a provider has a regional outage and every service fails because each called it directly; the monthly bill doubles and no one knows which team caused it; a fallback model returns markdown instead of JSON and the UI crashes; a 429 storm caused by three layers of retries.\n\n**How to diagnose:** dashboards by served model, team and alias showing error rate, p95 latency, TTFT, tokens, cost and fallback rate; eval scores split by served model; trace ids propagated from app → gateway → provider. Alert on rising fallback rate and on spend velocity per team.',
  tradeoffs: [
    { option: 'Direct provider SDK calls', pros: 'Simplest, no extra hop', cons: 'Hard-coded models, scattered keys, no central limits or cost attribution', useWhen: 'Prototypes and single small services' },
    { option: 'In-process library (LiteLLM SDK)', pros: 'Provider abstraction and fallbacks, no extra hop', cons: 'Limits/budgets are per process; config spread across services', useWhen: 'One or two services, small team' },
    { option: 'Self-hosted gateway proxy', pros: 'Central keys, budgets, limits, logging, aliases', cons: 'You operate a critical service; +5–20 ms', useWhen: 'Several teams/services sharing LLM access' },
    { option: 'Managed gateway', pros: 'Fast adoption, many providers', cons: 'Data passes a third party; residency and latency checks needed', useWhen: 'Speed matters and data policy allows it' },
    { option: 'Learned router', pros: 'Better cost/quality frontier than rules', cons: 'Needs labelled data, retraining, harder to explain', useWhen: 'High volume with mixed difficulty and good eval data' },
  ],
  interview: [
    { level: 'basic', q: 'What is a model gateway and why would you add one?', a: 'A layer between applications and LLM providers that exposes one API and handles provider abstraction, routing, retries, fallbacks, auth via virtual keys, rate limits, budgets and logging. It means apps depend on model aliases instead of hard-coded models, so I can swap providers, survive outages and attribute cost per team without code changes. The cost is an extra hop and a critical service to operate.' },
    { level: 'basic', q: 'What signals would you route on?', a: 'Task type and difficulty, required capabilities (tools, JSON schema, vision), context length, latency SLO (interactive vs batch), cost/budget, risk of the action, and data policy such as region or PII. I start with explicit rules and move to a learned router once I have data showing which requests the cheap model handles.' },
    { level: 'intermediate', q: 'How does a model cascade work and when does it fail to save money?', a: 'Send the request to a cheap model, run an escalation check, and only call the strong model if the check fails. It saves money when most requests pass at the cheap tier and the check is cheap and accurate. It fails when escalation rates are high (you pay twice plus extra latency) or when the check is unreliable, so bad cheap answers leak through. I monitor escalation rate, end-to-end cost and quality per tier.' },
    { level: 'intermediate', q: 'What risks come with provider fallbacks?', a: 'Different models behave differently: output format, verbosity, refusal behaviour, tool-calling support, tokenizer and context window, plus different data-handling terms and regions. Mitigate with per-model prompt variants, running the eval suite on each fallback model in CI, the same output validation regardless of model, preferring same-model-different-region fallbacks first, and logging the served model so quality can be sliced by it.' },
    { level: 'intermediate', q: 'Where should retries live: app, gateway or SDK?', a: 'In one layer, normally the gateway, with exponential backoff and jitter, honouring Retry-After, and only for retryable errors (timeouts, 429, 5xx). Disable or minimise SDK retries behind it. Multiple layers of retries multiply load during incidents. Combine with circuit breakers so a failing provider is skipped quickly.' },
    { level: 'intermediate', q: 'How would you implement per-team budgets and rate limits?', a: 'Issue virtual keys per team or app mapped to policies: allowed models, RPM and TPM limits, monthly budget. The gateway checks limits in a shared store such as Redis (token bucket or sliding window) before calling the provider, estimates tokens up front and reconciles with actual usage after, and returns 429 or 402 with clear errors. Spend is logged per request for dashboards and alerts at 80% of budget.' },
    { level: 'advanced', q: 'Design routing for a product with 5M requests/day and a tight budget.', a: 'Rules first: obvious easy intents (FAQ, classification, extraction) go to a small model; high-risk or long-context requests go straight to the appropriate large model. Cache exact and safe semantic repeats before routing. For the middle, a cascade with objective checks (schema, citation presence, retrieval score) and a lightweight verifier. Offline work uses batch APIs. I would log every routing decision with outcome and build a learned router from it, and evaluate cost/quality per route weekly. Target: 70–80% handled by the small tier at equal eval quality on those intents.' },
    { level: 'advanced', q: 'Your primary provider degrades: latency doubles but no errors. What should the gateway do?', a: 'Timeouts alone will not catch it, so the gateway should track rolling p95 latency and TTFT per deployment and treat latency SLO breaches as health failures. Options: weight traffic away (latency-based routing), open a circuit for the slow deployment, or hedge requests (send a second request after a delay, use the first response) for latency-critical paths, with care for cost. Alert on it, because the provider status page may lag.' },
    { level: 'advanced', q: 'How do you safely upgrade the model behind an alias?', a: 'Run the new model on the offline eval set and compare quality, latency, cost and format adherence. Then shadow traffic (call both, serve old) or canary 5% with monitoring of online metrics and feedback. Keep per-model prompt variants. Promote by changing the alias mapping, keeping the old mapping for instant rollback, and record the model version in every trace so regressions can be attributed.' },
  ],
  quiz: [
    { q: 'What does the application code reference when using a gateway well?', options: ['A specific provider model version', 'A stable model alias', 'The provider API key', 'The provider\'s region endpoint'], answer: 1, explain: 'Aliases decouple apps from concrete models so they can be swapped centrally.' },
    { q: 'A cascade escalates 60% of requests. What is the likely effect?', options: ['Large cost savings', 'Higher cost and latency than calling the strong model directly for many requests', 'No effect on latency', 'Better quality on easy requests'], answer: 1, explain: 'Escalated requests pay for two calls and two latencies.' },
    { q: 'Which is the best escalation check?', options: ['The model\'s self-reported confidence alone', 'Output passes schema validation and includes valid citations', 'Response length > 200 characters', 'Random sampling'], answer: 1, explain: 'Objective, task-specific validators are the most reliable cheap checks.' },
    { q: 'Where should retries be implemented?', options: ['In every layer for safety', 'In one layer, with backoff and jitter', 'Nowhere; fail fast always', 'Only in the browser'], answer: 1, explain: 'Stacked retries multiply load during incidents.' },
    { q: 'A request exceeds the cheap model\'s context window. Best gateway behaviour?', options: ['Truncate silently', 'Return 500', 'Use a context-window fallback to a larger-context model', 'Retry the same model'], answer: 2, explain: 'Context-window fallbacks route oversized prompts to a model that can take them.' },
  ],
  cheatsheet: [
    { k: 'Gateway', v: 'one API · aliases · routing · retries · fallbacks · keys · limits · cost logs' },
    { k: 'Route on', v: 'task, capability, context length, latency, cost, modality, risk, region' },
    { k: 'Cascade', v: 'cheap → check → strong; watch escalation rate' },
    { k: 'Good checks', v: 'schema valid, citations exist, tests pass, retrieval score, verifier' },
    { k: 'Fallback triggers', v: 'timeout, 5xx, 429 after retries, context overflow, open breaker' },
    { k: 'Fallback risk', v: 'format/tone/refusal drift → per-model prompts + evals per model' },
    { k: 'Retries', v: 'one layer, exponential backoff + jitter, honour Retry-After' },
    { k: 'Virtual keys', v: 'per team: allowed models, RPM/TPM, budget' },
    { k: 'Log per request', v: 'alias, served model, fallback_used, tokens, cost, TTFT, latency' },
    { k: 'Upgrade', v: 'offline evals → shadow/canary → switch alias → keep rollback' },
  ],
  commonWrongAnswers: [
    { wrong: '"We\'ll just fall back to another provider if the main one fails; it\'s the same thing."', right: 'Different models change behaviour; evaluate each fallback and validate outputs.' },
    { wrong: '"Use the model\'s confidence score to decide when to escalate."', right: 'Prefer objective validators or a trained router; self-reported confidence is weak.' },
    { wrong: '"Add retries in the SDK, the gateway and the app to be safe."', right: 'Retry in one layer to avoid retry storms; use circuit breakers.' },
  ],
  topicNotes: {
    'What a model gateway does':
      'A gateway is the abstraction between application code and providers: one OpenAI-compatible API, model aliases, routing, retries, fallbacks, virtual keys, rate limits, budgets, logging and policy (PII, regions). Apps depend on capabilities, not concrete models, so models and providers can change without redeploys. It adds a hop and must be run as a highly available service.',
    'Routing on task, cost & risk':
      'Choose a model per request using task type and difficulty, capabilities (tools, JSON, vision), context length, latency SLO, cost or remaining budget, risk and data policy. Start with transparent rules; graduate to a learned router trained on logged outcomes when volume justifies it.\n\n```python\nif risk == "high": model = "frontier"\nelif tokens > 120_000: model = "long-context"\nelif task in {"faq", "classify"}: model = "small"\n```',
    'Model cascades':
      'Run a cheap, fast model first and escalate to a stronger one only when an objective check fails (schema, citations, tests, verifier, retrieval score). Savings depend on the escalation rate and check accuracy, since escalated requests pay twice. Monitor escalation rate, end-to-end cost and quality per tier.',
    'Provider fallbacks & quality risk':
      'Fall back on timeouts, 5xx, 429 after retries, context overflow or an open circuit breaker. Switching models changes formats, verbosity, refusals, tool support and tokenization, and may change data residency. Keep per-model prompt variants, run evals on every model in the chain, validate outputs uniformly and log the served model.',
    'Centralising auth, limits & tracking':
      'Put real provider keys in one vault behind the gateway and issue virtual keys per team with allowed models, RPM/TPM limits and budgets enforced in a shared store. Retries live in one layer with jittered backoff. Every request logs team, alias, served model, tokens, cost and latency for chargeback, dashboards and audits.',
  },
  videos: [
    { id: 'mpifjVPXPdE', topic: 'Centralising auth, limits & tracking', note: 'Counting tokens per request, the basis of usage tracking and cost attribution.' },
    { id: 'GPno92s9WFM', topic: 'Provider fallbacks & quality risk', note: 'A/B testing LLMs to compare models before switching traffic.' },
    { id: 'Q9tw9gCPOag', topic: 'Provider fallbacks & quality risk', note: 'Improving reliability of LLM applications.' },
  ],
  practice: {
    title: 'Run your own gateway with routing and fallbacks',
    steps: [
      'Start LiteLLM Proxy with the config above (or use the LiteLLM Router in-process).',
      'Point an OpenAI SDK client at it using model aliases only.',
      'Break the primary deployment (bad key) and confirm the fallback serves requests; log the served model.',
      'Implement the rule router + cascade and measure escalation rate on 50 sample questions.',
      'Run your eval set on both the primary and fallback models and write down the quality difference.',
    ],
    stretch: ['Add a Redis-backed per-team tokens-per-minute limit and a spend alert at 80% of budget.'],
  },
};
