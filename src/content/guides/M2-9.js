export default {
  summary:
    'LLM APIs fail in many ways: bad keys, invalid requests, rate limits, 5xx errors, network drops, timeouts, context overflows and malformed outputs. Learn to classify failures, retry only the transient ones with exponential backoff and jitter, enforce timeouts, fall back to other models or providers, handle tool failures, and decide which layer owns each piece of reliability logic.',
  difficulty: 'intermediate',
  estMinutes: 110,
  whyInterviewersAsk: [
    'Production LLM apps fail constantly at the edges; "what happens when the API is down?" is asked in almost every system-design round.',
    'Knowing what NOT to retry (401, 400, context-length) separates engineers who have run real systems from those who have not.',
    'Fallback models behave differently; interviewers probe whether you understand the quality and prompt-compatibility risks.',
    'Tool failures inside a tool-calling loop are a common scenario question for Level 2 and agent roles.',
  ],
  keyTerms: [
    { term: 'Transient error', definition: 'A failure likely to succeed if you try again soon: 429, 500/502/503/504, connection reset, timeout.' },
    { term: 'Permanent error', definition: 'A failure that will repeat with the same input: 400 bad request, 401 bad key, 403 forbidden, 404 unknown model, context-length exceeded.' },
    { term: 'Exponential backoff', definition: 'Wait longer after each failure: 1 s, 2 s, 4 s, 8 s… capped at a maximum.' },
    { term: 'Jitter', definition: 'Randomness added to the wait so thousands of clients do not retry at the same instant (thundering herd).' },
    { term: 'Timeout', definition: 'A maximum time you will wait for a call (connect, read, or total). Without one, a hung call can block forever.' },
    { term: 'Fallback', definition: 'An alternative model, provider or behaviour used when the primary fails after retries.' },
    { term: 'Graceful degradation', definition: 'Returning a reduced but useful result (cached answer, simpler model, "try again later" message) instead of a crash.' },
    { term: 'Circuit breaker', definition: 'After many consecutive failures, stop calling a dependency for a cool-down period and fail fast or fall back immediately.' },
  ],
  concept: {
    analogy:
      'Think of **calling a busy restaurant to book a table**. If the line is busy (429), you wait a bit and call again, waiting longer each time, and not exactly on the minute like everyone else (jitter). If they say "we don\'t take bookings for 40 people" (400), calling again is pointless. If you dialled the wrong number (401), redialling won\'t help either. If nobody answers after 30 rings you hang up (timeout). If they are closed, you call your second-favourite restaurant (fallback), knowing the food will be a bit different.',
    plain:
      'Every call to an LLM or a tool can fail. Your job is to sort failures into "try again" and "stop now", retry the first kind a few times with growing waits, never wait forever, and have a plan B. Plan B might be another model, another provider, a cached answer, or a polite message. The model\'s output can also "fail" by being invalid JSON or missing fields, and that needs its own small retry.',
    precise:
      'A robust LLM client implements: (1) **error classification** by exception type / HTTP status / error code; (2) **bounded retries** for transient classes using capped exponential backoff with jitter, honouring `Retry-After`; (3) **timeouts** at connect, read and whole-operation (deadline) levels; (4) **fallback chains** across models/providers for retry-exhausted or provider-specific failures; (5) **output validation** with schema-based repair retries; (6) **tool-level isolation**: per-tool timeouts and errors returned to the model as structured tool results rather than crashing the loop. Retries must be safe: LLM generation is effectively idempotent, but tools with side effects need idempotency keys.',
    internals: [
      {
        heading: '1. The failure catalogue (OpenAI SDK names; Anthropic is nearly identical)',
        body:
          '| Failure | HTTP / exception | Retry? | Action |\n|---|---|---|---|\n| Bad / missing API key | 401 `AuthenticationError` | **No** | Fail fast, alert, check secret rotation |\n| No access to model | 403 `PermissionDeniedError` | No | Fix config / tier |\n| Unknown model / endpoint | 404 `NotFoundError` | No | Fix model name |\n| Invalid request (bad params, schema) | 400 `BadRequestError` / 422 | No | Fix code; log payload |\n| Context length exceeded | 400 with code `context_length_exceeded` | **Not as-is** | Trim history, summarise, or switch to a longer-context model |\n| Content policy refusal | 400 or a normal response with refusal | No | Handle in UX |\n| Rate limit / quota | 429 `RateLimitError` | **Yes** (rate) / no (quota exhausted `insufficient_quota`) | Backoff + honour Retry-After |\n| Server error / overloaded | 500/502/503/504, Anthropic 529 `overloaded_error` | Yes | Backoff, then fallback |\n| Network failure | `APIConnectionError` | Yes | Backoff |\n| Timeout | `APITimeoutError` | Yes (carefully) | Retry with deadline; may already have cost tokens |\n| Malformed output | Pydantic `ValidationError`, JSON error | Yes, **with feedback** | Re-ask including the validation error, or use structured outputs |',
      },
      {
        heading: '2. Backoff, jitter and deadlines',
        body:
          '"Full jitter" backoff: `sleep = random.uniform(0, min(cap, base * 2 ** attempt))`. It spreads retries out so a recovering service is not hit by a synchronised wave.\n\n- **Max attempts**: typically 3–5 for interactive calls.\n- **Retry-After**: if the server says wait 7 s, wait 7 s (at least).\n- **Per-attempt timeout** (e.g. 30 s) *and* an **overall deadline** (e.g. 60 s for a chat turn). Retries must stop when the deadline is near, otherwise retries turn a 30 s timeout into a 3-minute hang.\n- **Streaming**: set a time-to-first-token timeout and an idle timeout between chunks, not just a total.',
      },
      {
        heading: '3. Fallbacks are not free',
        body:
          'A fallback model can differ in **quality, tone, tool-calling reliability, JSON adherence, context window, price and latency**. Prompts tuned for one model may underperform on another. Practical rules:\n\n- Fall back only on availability failures (429/5xx/timeout after retries), **not** on 400s, which will fail everywhere.\n- Keep provider-specific prompt variants if needed, and run your eval set against the fallback path too.\n- Log which model actually answered (it matters for debugging and cost).\n- Order: same model in another region/deployment → sibling model same provider → other provider → cached/degraded answer.',
      },
      {
        heading: '4. Where reliability logic belongs',
        body:
          '| Layer | Owns | Example |\n|---|---|---|\n| **Provider SDK** | Low-level transport retries and timeouts | `OpenAI(max_retries=2, timeout=30)` (both on by default) |\n| **Orchestration layer** | Step-level retries, model fallbacks, output-parsing retries | LangChain `.with_retry()`, `.with_fallbacks()` |\n| **Application code** | Business decisions: deadlines per user request, degradation UX, circuit breakers, idempotency for side-effecting tools, alerting | "If the summary fails, show the raw text with a banner" |\n| **Gateway / proxy** (optional) | Cross-service routing, quotas, provider failover | LiteLLM proxy, cloud API gateways |\n\nThe key rule: **retry in exactly one layer per failure type**, or attempts multiply (2 SDK × 3 LangChain × 3 app = 18 calls).',
      },
    ],
  },
  animations: [
    {
      title: 'Retry, backoff and provider fallback',
      nodes: [
        { id: 'app', label: 'App', sub: 'deadline 45 s', icon: 'code' },
        { id: 'policy', label: 'Retry policy', sub: 'classify + backoff', icon: 'shield' },
        { id: 'primary', label: 'Primary model', sub: 'OpenAI', icon: 'llm' },
        { id: 'fallback', label: 'Fallback model', sub: 'Anthropic', icon: 'llm' },
        { id: 'user', label: 'User', icon: 'user' },
      ],
      steps: [
        { from: 'app', to: 'policy', label: 'call(prompt)', detail: 'The app hands the request to a policy that knows which errors are retryable and how long the overall deadline is.' },
        { from: 'policy', to: 'primary', label: 'Attempt 1', detail: 'Per-attempt timeout 20 s.' },
        { from: 'primary', to: 'policy', label: '503 Service Unavailable', detail: 'Transient: classified as retryable.' },
        { from: 'policy', to: 'policy', label: 'Sleep rand(0, 2 s)', detail: 'Exponential backoff with full jitter. If a Retry-After header was present, it would be honoured.' },
        { from: 'policy', to: 'primary', label: 'Attempt 2', detail: 'Still within the deadline, so try again.' },
        { from: 'primary', to: 'policy', label: '503 again (retries exhausted)', detail: 'Max attempts for this provider reached. A 401 or 400 would have stopped at attempt 1 without any fallback.' },
        { from: 'policy', to: 'fallback', label: 'Fallback call', detail: 'Same messages, possibly a provider-specific prompt variant. The trace records model=claude-haiku-4-5.' },
        { from: 'fallback', to: 'app', label: '200 OK', detail: 'Answer returned with metadata: fallback_used=true, attempts=3, total latency.' },
        { from: 'app', to: 'user', label: 'Answer (or degraded message)', detail: 'If everything failed, the user sees a friendly "temporarily unavailable" message, not a stack trace.' },
      ],
    },
    {
      title: 'A tool fails inside a tool-calling turn',
      nodes: [
        { id: 'llm', label: 'LLM', sub: 'decides tool call', icon: 'llm' },
        { id: 'app', label: 'App loop', sub: 'executes tools', icon: 'code' },
        { id: 'tool', label: 'Weather API', sub: 'timeout 5 s', icon: 'tool' },
      ],
      steps: [
        { from: 'llm', to: 'app', label: 'get_weather(city="Pune")', detail: 'The model emits a tool call. The app validates the arguments with Pydantic first; invalid args become an error result, not an exception.' },
        { from: 'app', to: 'tool', label: 'HTTP GET (5 s timeout)', detail: 'Every tool call gets its own timeout and a small retry budget for transient errors.' },
        { from: 'tool', to: 'app', label: 'Timeout after retries', detail: 'The tool is down. The loop must not crash.' },
        { from: 'app', to: 'llm', label: 'tool result: {"error":"weather service unavailable"}', detail: 'The failure is returned as a structured tool result so the model can respond honestly or try another tool.' },
        { from: 'llm', to: 'app', label: '"I can\'t fetch live weather right now..."', detail: 'Graceful degradation at the tool level. The trace shows exactly which tool failed and why.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Classify errors and retry only transient ones (raw OpenAI SDK)',
      language: 'python',
      code: `# uv add openai
import random
import time

import openai
from openai import OpenAI

client = OpenAI(max_retries=0, timeout=openai.Timeout(20.0, connect=5.0))  # we own retries

RETRYABLE = (openai.RateLimitError, openai.APIConnectionError, openai.InternalServerError)  # APITimeoutError subclasses APIConnectionError
FATAL = (openai.AuthenticationError, openai.PermissionDeniedError, openai.NotFoundError, openai.BadRequestError)


def retry_after_seconds(exc: Exception) -> float | None:
    resp = getattr(exc, "response", None)
    value = resp.headers.get("retry-after") if resp is not None else None
    try:
        return float(value) if value else None
    except ValueError:
        return None


def call_llm(prompt: str, *, max_attempts: int = 4, deadline_s: float = 45.0, base: float = 1.0, cap: float = 20.0) -> str:
    start = time.monotonic()
    for attempt in range(max_attempts):
        try:
            resp = client.responses.create(model="gpt-4.1-mini", input=prompt)
            return resp.output_text
        except FATAL as exc:
            # 400 context_length_exceeded lands here too: retrying the same input cannot work
            raise RuntimeError(f"non-retryable: {type(exc).__name__}: {exc}") from exc
        except RETRYABLE as exc:
            if isinstance(exc, openai.RateLimitError) and getattr(exc, "code", None) == "insufficient_quota":
                raise  # billing problem, not congestion
            wait = retry_after_seconds(exc) or random.uniform(0, min(cap, base * 2 ** attempt))  # full jitter
            elapsed = time.monotonic() - start
            if attempt == max_attempts - 1 or elapsed + wait > deadline_s:
                raise
            print(f"attempt {attempt + 1} failed with {type(exc).__name__}; sleeping {wait:.1f}s")
            time.sleep(wait)
    raise AssertionError("unreachable")


print(call_llm("Say hi in five words."))`,
      explanation:
        'The structure matters more than the numbers: **fatal errors raise immediately**, transient ones back off with full jitter, `Retry-After` wins when present, and an **overall deadline** caps total time. `insufficient_quota` is a 429 that will never succeed by waiting. In real code you would log each attempt with a request id instead of printing.',
      output: 'attempt 1 failed with InternalServerError; sleeping 0.7s\nHi there, how are you?',
    },
    {
      title: 'Malformed output: validate and re-ask with the error',
      language: 'python',
      code: `import json

from openai import OpenAI
from pydantic import BaseModel, Field, ValidationError

client = OpenAI()


class Invoice(BaseModel):
    vendor: str
    total: float = Field(ge=0)
    currency: str = Field(pattern="^[A-Z]{3}$")


def extract(text: str, attempts: int = 3) -> Invoice:
    messages = [
        {"role": "system", "content": "Return ONLY JSON with keys vendor, total, currency (ISO 4217)."},
        {"role": "user", "content": text},
    ]
    for _ in range(attempts):
        raw = client.responses.create(model="gpt-4.1-mini", input=messages).output_text
        try:
            return Invoice.model_validate_json(raw)
        except (ValidationError, json.JSONDecodeError) as err:
            messages += [
                {"role": "assistant", "content": raw},
                {"role": "user", "content": f"That was invalid: {err}. Return corrected JSON only."},
            ]
    raise ValueError("model never produced a valid Invoice")


print(extract("ACME Corp invoice, amount due: 1,240.50 euros"))
# Better first line of defence: client.responses.parse(..., text_format=Invoice) (structured outputs)`,
      explanation:
        'Output failures are a separate class from transport failures. **Structured outputs** (`responses.parse` / `with_structured_output`) prevent most JSON-shape errors, but business validation (pattern, ranges) can still fail. Feeding the validation error back usually fixes it in one retry. Cap attempts.',
      output: "vendor='ACME Corp' total=1240.5 currency='EUR'",
    },
    {
      title: 'LangChain: timeouts, with_retry and with_fallbacks',
      language: 'python',
      code: `# uv add langchain langchain-openai langchain-anthropic
import anthropic
import openai
from langchain_anthropic import ChatAnthropic
from langchain_core.prompts import ChatPromptTemplate
from langchain_openai import ChatOpenAI

# 1) Transport: timeouts at the SDK layer; disable SDK retries so we own them in one place
primary = ChatOpenAI(model="gpt-4.1-mini", timeout=20, max_retries=0)
backup = ChatAnthropic(model="claude-haiku-4-5", timeout=20, max_retries=0)

TRANSIENT = (
    openai.RateLimitError, openai.APIConnectionError, openai.InternalServerError,
    anthropic.RateLimitError, anthropic.APIConnectionError, anthropic.InternalServerError,
)

# 2) Orchestration: retry transient errors with exponential backoff + jitter
primary_r = primary.with_retry(
    retry_if_exception_type=TRANSIENT, wait_exponential_jitter=True, stop_after_attempt=3
)
backup_r = backup.with_retry(
    retry_if_exception_type=TRANSIENT, wait_exponential_jitter=True, stop_after_attempt=2
)

# 3) Fallback only on availability errors, never on 400/401
model = primary_r.with_fallbacks([backup_r], exceptions_to_handle=TRANSIENT)

chain = ChatPromptTemplate.from_template("Explain {topic} in one sentence.") | model
msg = chain.invoke({"topic": "exponential backoff"})
print(msg.response_metadata.get("model_name") or msg.response_metadata.get("model"), "->", msg.content)`,
      explanation:
        '**Order matters**: retries wrap each model, then fallbacks wrap the retried models, so the backup is used only after the primary\'s retries are exhausted. `exceptions_to_handle` stops a 400 (bad request) from silently being sent to a second provider. Logging the answering model is essential because quality and cost differ.',
      output: 'gpt-4.1-mini-2025-04-14 -> Exponential backoff is a retry strategy that waits progressively longer...',
    },
    {
      title: 'Tool-level robustness: validation, timeout, retry, error-as-result',
      language: 'python',
      code: `# uv add httpx pydantic tenacity
import httpx
from pydantic import BaseModel, ValidationError
from tenacity import retry, retry_if_exception_type, stop_after_attempt, wait_random_exponential


class WeatherArgs(BaseModel):
    city: str


@retry(
    retry=retry_if_exception_type((httpx.TransportError, httpx.HTTPStatusError)),
    wait=wait_random_exponential(max=4),
    stop=stop_after_attempt(3),
    reraise=True,
)
def _fetch_weather(city: str) -> dict:
    with httpx.Client(timeout=5.0) as http:
        geo = http.get("https://geocoding-api.open-meteo.com/v1/search", params={"name": city, "count": 1})
        geo.raise_for_status()
        results = geo.json().get("results")
        if not results:
            raise LookupError(f"unknown city {city!r}")  # not retried: permanent
        lat, lon = results[0]["latitude"], results[0]["longitude"]
        r = http.get("https://api.open-meteo.com/v1/forecast",
                     params={"latitude": lat, "longitude": lon, "current": "temperature_2m"})
        r.raise_for_status()
        return {"city": city, "temp_c": r.json()["current"]["temperature_2m"]}


def run_tool(raw_args: str) -> dict:
    """Never raises: every failure becomes a structured result the LLM can read."""
    try:
        args = WeatherArgs.model_validate_json(raw_args)
        return {"ok": True, "data": _fetch_weather(args.city)}
    except ValidationError as e:
        return {"ok": False, "error": "invalid_arguments", "detail": e.errors()[0]["msg"]}
    except LookupError as e:
        return {"ok": False, "error": "not_found", "detail": str(e)}
    except (httpx.HTTPError, httpx.TransportError):
        return {"ok": False, "error": "weather_service_unavailable"}


print(run_tool('{"city": "Pune"}'))
print(run_tool('{"town": "Pune"}'))`,
      explanation:
        'A tool executor in an LLM loop should **never crash the loop**. Validate model-generated arguments, give each external call a timeout and a small retry budget, distinguish permanent (unknown city) from transient (network) errors, and return a JSON error the model can reason about. Note that `HTTPStatusError` for a 4xx should arguably not be retried; refine the predicate in real code.',
      output: "{'ok': True, 'data': {'city': 'Pune', 'temp_c': 27.4}}\n{'ok': False, 'error': 'invalid_arguments', 'detail': 'Field required'}",
    },
  ],
  gotchas: [
    { title: 'Retrying 400s and 401s', body: 'The same bad request or bad key fails every time; retrying just adds latency and noise. Context-length errors also need a **changed** input (trim or summarise), not a retry.' },
    { title: 'No timeout, or only a per-attempt timeout', body: 'Default timeouts can be long (the OpenAI SDK defaults to 10 minutes). Set explicit per-attempt timeouts **and** an overall deadline so 4 retries × 60 s does not become a 4-minute spinner.' },
    { title: 'Stacked retries across layers', body: 'SDK `max_retries` (2 by default) × LangChain `.with_retry` × your own loop multiplies attempts and cost. Turn off the layers you do not own.' },
    { title: 'Fallback on every exception', body: '`with_fallbacks` defaults to handling `Exception`, so a bug in your prompt variables silently sends traffic to a second provider. Pass `exceptions_to_handle`.' },
    { title: 'Retrying side-effecting tools', body: 'Retrying `send_email` or `create_order` after a timeout can double the action. Use idempotency keys or check-before-write before enabling retries on tools.' },
    { title: 'Timeouts still cost money', body: 'If you time out while the model is generating, the provider may still bill those tokens. Log attempts and estimate wasted spend.' },
  ],
  productionReality:
    '**Typical failures:** a provider incident causes a 503 storm and synchronised retries make it worse; a key rotation produces a wall of 401s that retry logic hides for minutes; long conversations start failing with context-length errors after a feature launch; a fallback model quietly answers 20% of traffic with worse JSON adherence; a third-party tool hangs and blocks the whole chat turn.\n\n**How to diagnose:** log error class, HTTP status, provider error code, attempt number, answering model and fallback flag per request; alert on rates (5xx %, 401 count > 0, fallback ratio); add a circuit breaker so a dead dependency fails fast; keep a replay script that re-runs a failed request id with the same inputs.',
  tradeoffs: [
    { option: 'SDK built-in retries only', pros: 'Zero code, sensible defaults', cons: 'No fallbacks, no deadline, limited visibility', useWhen: 'Prototypes and scripts' },
    { option: 'tenacity / custom retry wrapper', pros: 'Full control of classification, jitter, deadline, logging', cons: 'You maintain it', useWhen: 'Raw-SDK apps and tool calls' },
    { option: 'LangChain with_retry + with_fallbacks', pros: 'Composable per step, works across providers, visible in traces', cons: 'Must configure exceptions carefully; easy to stack retries', useWhen: 'LangChain pipelines' },
    { option: 'Gateway (e.g. LiteLLM proxy)', pros: 'Central failover, quotas, keys and logging for all services', cons: 'Extra hop and infrastructure', useWhen: 'Many services or teams sharing providers' },
  ],
  interview: [
    { level: 'basic', q: 'Which LLM API errors should you retry and which should fail fast?', a: 'Retry transient ones: 429 rate limits (unless it is a quota/billing error), 500/502/503/504 and Anthropic 529 overloads, connection errors and timeouts. Fail fast on 400 invalid request, 401 auth, 403 permission, 404 unknown model and context-length errors, because the same request will fail again. Context-length needs input changes, not retries.' },
    { level: 'basic', q: 'What are exponential backoff and jitter, and why both?', a: 'Backoff increases the wait after each failure (1, 2, 4, 8 s, capped) so you stop hammering a struggling service. Jitter randomises the wait so many clients that failed at the same moment do not retry at the same moment, the "thundering herd" that can keep a service down.' },
    { level: 'intermediate', q: 'How do you set timeouts for an LLM call in a chat product?', a: 'Separate connect timeout (a few seconds), per-attempt read timeout sized to expected generation length, and an overall deadline for the user turn that retries respect. For streaming, a time-to-first-token timeout and an idle-between-chunks timeout. When the deadline hits, degrade gracefully with a clear message.' },
    { level: 'intermediate', q: 'What are the risks of falling back to a different model or provider?', a: 'Different quality, style, tool-calling and JSON reliability, context window, safety behaviour, price and latency. Prompts tuned for one model may not transfer. I only fall back on availability errors, keep prompt variants where needed, run evals against the fallback path, and log which model answered so I can monitor quality and cost per path.' },
    { level: 'intermediate', q: 'The model returns JSON that fails validation. What do you do?', a: 'First prevent it: use structured outputs / `with_structured_output` with a Pydantic schema. If business validation still fails, re-ask once or twice including the validation error message, with a cap on attempts. If it keeps failing, return a typed error and log the raw output for prompt or schema fixes.' },
    { level: 'intermediate', q: 'A tool your assistant calls is timing out. How should the system behave?', a: 'The tool executor applies its own timeout and a small retry for transient errors, then returns a structured error result like `{"ok": false, "error": "service_unavailable"}` to the model instead of raising. The model can then explain the problem or use another tool. Side-effecting tools need idempotency keys before they are retried. A circuit breaker stops calling a tool that is consistently down.' },
    { level: 'advanced', q: 'Where should retry logic live: SDK, LangChain or your app?', a: 'Choose one owner per failure type. Transport-level retries can live in the SDK; step-level retries, output-repair retries and model fallbacks fit the orchestration layer; deadlines, degradation UX, circuit breakers, idempotency and alerting are application concerns. If I use LangChain `.with_retry`, I set the SDK\'s `max_retries=0` to avoid multiplying attempts.' },
    { level: 'advanced', q: 'During a provider incident, your retries seem to make things worse. Why, and how do you fix it?', a: 'Retries multiply load: every client sends 3–5x the requests exactly when capacity is lowest, especially without jitter. Fixes: full-jitter backoff, honour `Retry-After`, cap attempts, add a **retry budget** (e.g. retries ≤ 10% of traffic), a circuit breaker that fails over to the fallback immediately once error rate crosses a threshold, and shed or queue low-priority work.' },
    { level: 'advanced', q: 'Long conversations started failing with 400 errors. Walk me through it.', a: 'Check the error code; likely `context_length_exceeded` as history grows. Retrying is useless. Fix by counting tokens before sending (tokenizer or provider token-count endpoint), trimming old turns, summarising history, truncating large tool outputs, or routing to a longer-context model. Add a metric for prompt tokens per request so growth is visible before it fails.' },
    { level: 'intermediate', q: 'Is it safe to retry an LLM call that timed out?', a: 'For pure generation, yes in terms of state (it has no side effects), but it costs tokens again and may have already been billed. For calls that trigger tools with side effects, only with idempotency keys or a check-before-write. Always count retries against an overall deadline.' },
  ],
  quiz: [
    { q: 'Which error should you NOT retry?', options: ['503 Service Unavailable', '401 Unauthorized', '429 Too Many Requests', 'APIConnectionError'], answer: 1, explain: 'A bad key stays bad. Fail fast and alert.' },
    { q: 'What does jitter prevent?', options: ['Clients retrying in synchronised waves', 'Timeouts', 'Invalid JSON', 'Context overflows'], answer: 0, explain: 'Randomised waits spread retries out, avoiding the thundering herd.' },
    { q: 'A 400 with code context_length_exceeded. Best response?', options: ['Retry with backoff', 'Fall back to the same model in another region', 'Trim or summarise the input, or use a longer-context model', 'Increase the timeout'], answer: 2, explain: 'The same input will always exceed the limit; change the input or the model.' },
    { q: 'In LangChain, what should you pass to with_fallbacks to avoid masking bugs?', options: ['max_concurrency', 'exceptions_to_handle', 'stop_after_attempt', 'timeout'], answer: 1, explain: 'By default any Exception triggers the fallback, including programming errors.' },
    { q: 'SDK max_retries=2, LangChain with_retry(stop_after_attempt=3). Worst-case HTTP calls per invoke?', options: ['3', '5', '6', '9'], answer: 3, explain: 'Each of 3 LangChain attempts can make up to 3 SDK calls (1 + 2 retries) = 9.' },
    { q: 'A tool call fails inside a tool-calling loop. Best default behaviour?', options: ['Raise and end the conversation', 'Retry forever', 'Return a structured error result to the model', 'Silently return an empty string'], answer: 2, explain: 'The model can then explain or choose another tool; the loop stays alive and the failure is visible.' },
  ],
  cheatsheet: [
    { k: 'Retry', v: '429 (rate), 5xx, 529 overloaded, connection errors, timeouts' },
    { k: 'Fail fast', v: '400, 401, 403, 404, context_length_exceeded, insufficient_quota' },
    { k: 'Full jitter', v: 'sleep = uniform(0, min(cap, base · 2^attempt))' },
    { k: 'Honour', v: 'Retry-After header when present' },
    { k: 'Timeouts', v: 'connect + per-attempt read + overall deadline (+ TTFT for streams)' },
    { k: 'OpenAI SDK', v: 'OpenAI(max_retries=0, timeout=20) when you own retries' },
    { k: 'LangChain', v: 'm.with_retry(...).with_fallbacks([b], exceptions_to_handle=(...))' },
    { k: 'Bad JSON', v: 'structured outputs first; re-ask with the ValidationError, cap attempts' },
    { k: 'Tools', v: 'validate args, timeout, retry transient, return error as result' },
    { k: 'Side effects', v: 'idempotency key before retrying a tool' },
    { k: 'One owner', v: 'retry in exactly one layer per failure type' },
  ],
  commonWrongAnswers: [
    { wrong: '"Wrap everything in retry(5)."', right: 'Classify first: permanent errors must fail fast, and blind retries amplify outages and cost.' },
    { wrong: '"A fallback model is a drop-in replacement."', right: 'It behaves differently; evaluate the fallback path and log which model answered.' },
    { wrong: '"A tool error should raise so we notice it."', right: 'Notice it via logs/traces; inside the loop return a structured error so the assistant can degrade gracefully.' },
  ],
  topicNotes: {
    'Common API failures':
      'Expect authentication (401), permission (403), invalid request (400/422), unknown model (404), rate limits (429), server errors and overloads (5xx, Anthropic 529), network failures, timeouts, context-length errors and malformed model outputs. SDKs map these to typed exceptions such as `openai.RateLimitError` or `anthropic.APIStatusError`, so branch on types and status codes, not on message strings.',
    'What to retry and what to fail fast':
      'Retry transient failures: 429 (but not `insufficient_quota`), 5xx, connection errors, timeouts. Fail fast on 400, 401, 403, 404 and context-length errors because the same request will fail again. Malformed output is retryable only **with feedback** (send the validation error back).',
    'Backoff, jitter, timeouts & degradation':
      'Use capped exponential backoff with full jitter, honour `Retry-After`, cap attempts (3–5), and enforce both per-attempt timeouts and an overall deadline. When everything fails, degrade: cached answer, simpler model, partial result or a clear "try again" message.\n\n```python\nwait = random.uniform(0, min(20, 1 * 2 ** attempt))\n```',
    'Model and provider fallbacks':
      'After retries are exhausted on availability errors, try a backup model or provider, e.g. `primary.with_fallbacks([backup], exceptions_to_handle=(...))`. Fallbacks can differ in quality, tool-calling, JSON adherence, context window and price, so evaluate them and log which model answered. Never fall back on 400s; they fail everywhere.',
    'Failures at the LLM and tool levels':
      'LLM-level failures come from the model API; tool-level failures come from your functions and third-party APIs the model calls. Tools need their own argument validation, timeouts and retries, and should return structured error results to the model instead of crashing the loop. Side-effecting tools need idempotency before retries.',
    'Where reliability logic belongs':
      'SDK: transport retries and timeouts. Orchestration layer (LangChain): step retries, output-repair retries, fallbacks. Application: deadlines, degradation UX, circuit breakers, idempotency, alerting. Pick one owner per failure type so retries do not multiply.',
  },
  videos: [
    { id: 'Q9tw9gCPOag', note: 'Broader view of making LLM applications reliable in production.' },
  ],
  practice: {
    title: 'Chaos-test your LLM client',
    steps: [
      'Wrap your LLM call in the classify-and-retry function from the first example.',
      'Simulate failures: wrong API key (401), wrong model name (404), a 1 ms timeout, and a mock that raises RateLimitError twice then succeeds.',
      'Assert which cases retry, how many times, and that the overall deadline is respected.',
      'Add a LangChain fallback to a second provider and verify a 400 does NOT trigger it.',
      'Build a weather tool that returns structured errors for invalid args, unknown cities and network failures.',
    ],
    stretch: ['Implement a simple circuit breaker (open after 5 consecutive failures, half-open after 30 s).', 'Add a retry budget that caps retries at 10% of total requests per minute.'],
  },
};
