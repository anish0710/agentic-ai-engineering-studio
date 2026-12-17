export default {
  summary:
    'Make every LLM request inspectable: record model, tokens, latency, retries, errors, tool calls and estimated cost, and connect multi-step workflows into a single trace so you can find the failing, slowest or most expensive step. Covers structured logging, LangChain callbacks, LangSmith and OpenTelemetry-based tracing (Phoenix/Langfuse-style).',
  difficulty: 'intermediate',
  estMinutes: 85,
  whyInterviewersAsk: [
    '"How much does this feature cost per user?" and "why is it slow?" are the first questions any LLM feature gets in production.',
    'Debugging a multi-step chain without traces is guesswork; interviewers want to hear "trace, span, parent id, token usage per span".',
    'Observability tooling (LangSmith, Langfuse, Phoenix, OpenTelemetry) appears in most AI engineer job descriptions.',
    'It shows production maturity: you can detect regressions, cost blow-ups and silent fallbacks before users complain.',
  ],
  keyTerms: [
    { term: 'Usage', definition: 'Token counts the provider returns with each response: input, output, and often cached-input and reasoning tokens.' },
    { term: 'Trace', definition: 'The full record of one end-to-end operation (e.g. one user message), made of nested spans that share a trace id.' },
    { term: 'Span', definition: 'One timed unit of work inside a trace: an LLM call, a tool call, a retrieval, a parser. Has a start, end, attributes and a parent.' },
    { term: 'Run (LangChain/LangSmith)', definition: 'LangChain\'s name for a span. Each runnable invocation gets a `run_id` and a `parent_run_id`.' },
    { term: 'Callback handler', definition: 'An object LangChain calls on lifecycle events (`on_chat_model_start`, `on_llm_end`, `on_tool_start`, `on_chain_error` ...). Tracing is built on these.' },
    { term: 'Structured logging', definition: 'Logs as JSON key/value records (request_id, model, tokens, latency_ms) that can be queried, rather than free-text prints.' },
    { term: 'OpenTelemetry (OTel)', definition: 'The vendor-neutral standard for traces, metrics and logs. It has GenAI semantic conventions like `gen_ai.usage.input_tokens`.' },
    { term: 'Unit economics', definition: 'Cost per request / per user / per task, computed from tokens × price. The number product and finance ask for.' },
  ],
  concept: {
    analogy:
      'Think of a **parcel tracking page**. You do not just see "delivered" or "lost". You see every hop: picked up 09:02, sorted at hub 11:40, delayed at customs 2 days, out for delivery. A trace is the same for an AI request: every LLM call, tool call and parser step with timestamps, inputs, outputs and cost, all under one tracking number.',
    plain:
      'For each LLM call, write down what model you used, how many tokens went in and out, how long it took, whether it was retried or failed, and what it probably cost. Then group all the calls that belong to one user request under the same id, nested like folders. When something goes wrong you open that one request and immediately see which step failed, which one was slow and which one ate the tokens.',
    precise:
      'LLM observability = **per-call telemetry** (model, provider, request params, usage tokens incl. cached/reasoning, latency incl. time-to-first-token, status/error class, retry count, fallback flag, tool name + arguments + result status, cost estimate) **organised as distributed traces**: a tree of spans linked by `trace_id` and `parent_span_id`, propagated through async code and across services. In LangChain the callback system emits run events with `run_id`/`parent_run_id`, which LangSmith (or OpenTelemetry instrumentors such as OpenInference → Phoenix, Langfuse) turn into traces. Aggregated, the same data gives metrics: p50/p95 latency, error rate, cost per request, tokens per step.',
    internals: [
      {
        heading: '1. What to record per request',
        body:
          '| Field | Why | Source |\n|---|---|---|\n| `trace_id`, `span_id`, `parent_id` | Join steps into one request | Your code / tracer |\n| `model` (requested **and** returned) | Fallbacks and snapshots change behaviour | Request + response |\n| `input_tokens`, `output_tokens`, `cached_tokens`, `reasoning_tokens` | Cost, context growth | `response.usage` |\n| `latency_ms`, `ttft_ms` (streaming) | Where time goes | Timers |\n| `attempts`, `fallback_used` | Hidden reliability cost | Retry layer |\n| `status` / `error_type` | Failure rates by class | Exceptions |\n| `tool_name`, `tool_ok`, `tool_latency_ms` | Which tool was chosen and whether it worked | Tool executor |\n| `cost_usd` | Unit economics | tokens × price table |\n| `user_id`/`tenant`, `feature`, `prompt_version` | Slice dashboards | App context |\n\nRedact or hash PII and secrets; store full prompts/outputs only where policy allows, often sampled.',
      },
      {
        heading: '2. Estimating cost',
        body:
          '`cost = input_tokens × in_price + cached_tokens × cached_price + output_tokens × out_price` (prices per 1M tokens, so divide by 1e6). Reasoning tokens are billed as output tokens. Keep the price table in config with a date, because prices change, and compute cost from **returned** usage, not from your own pre-call estimate. Batch API and cached input are discounted; add a `pricing_tier` field so the estimate is honest.',
      },
      {
        heading: '3. From calls to traces',
        body:
          'A single chat turn may be: `chat_turn` → `route` (LLM) → `get_weather` (tool) → `get_calendar` (tool) → `answer` (LLM) → `parse` (parser). Recorded as isolated log lines, you cannot tell which belongs to which user message. Recorded as a **trace**, you get a waterfall:\n\n```text\nchat_turn                 4.2 s   $0.0031\n├─ route  gpt-4.1-mini    0.6 s   210 in / 8 out\n├─ get_weather            1.9 s   ok (1 retry)\n├─ get_calendar           0.3 s   ok\n└─ answer gpt-4.1         1.4 s   1,850 in / 160 out\n```\n\nNow "why was this slow?" (the weather tool, with a retry) and "what cost the most?" (the answer step) are one glance.',
      },
      {
        heading: '4. Tooling landscape (late 2025)',
        body:
          '- **LangSmith**: first-party for LangChain/LangGraph; set `LANGSMITH_TRACING=true` and every runnable is traced. `@traceable` for your own functions.\n- **OpenTelemetry + OpenInference/OpenLLMetry instrumentors**: vendor-neutral spans for OpenAI, Anthropic, LangChain, LlamaIndex; export to **Arize Phoenix** (open source, self-hostable), **Langfuse**, Datadog, Honeycomb, Grafana Tempo.\n- **Provider dashboards**: usage and cost per key/project, good for totals, useless for per-step debugging.\n- **Plain structured logs**: always useful as a baseline and for metrics, even with a tracing tool.',
      },
    ],
  },
  animations: [
    {
      title: 'One chat turn becomes one trace',
      nodes: [
        { id: 'user', label: 'User', icon: 'user' },
        { id: 'app', label: 'App', sub: 'root span', icon: 'code' },
        { id: 'llm', label: 'LLM calls', sub: 'child spans', icon: 'llm' },
        { id: 'tool', label: 'Tools', sub: 'child spans', icon: 'tool' },
        { id: 'collector', label: 'Trace backend', sub: 'LangSmith / Phoenix', icon: 'eye' },
      ],
      steps: [
        { from: 'user', to: 'app', label: '"Do I need an umbrella for my 3pm?"', detail: 'The app starts a root span with a new trace_id and attaches user_id, feature and prompt_version as attributes.' },
        { from: 'app', to: 'llm', label: 'Span: plan (gpt-4.1-mini)', detail: 'Child span records model, 320 input / 40 output tokens, 0.7 s, and the two tool calls the model requested.' },
        { from: 'llm', to: 'tool', label: 'Spans: get_calendar, get_weather', detail: 'Two parallel child spans. Weather records attempts=2 after a timeout; calendar records ok in 0.2 s.' },
        { from: 'tool', to: 'llm', label: 'Span: answer', detail: 'Final LLM span: 1,400 input / 90 output tokens, 1.1 s, cost computed from returned usage.' },
        { from: 'app', to: 'collector', label: 'Export spans', detail: 'Spans are batched and exported asynchronously (BatchSpanProcessor) so tracing does not add request latency.' },
        { from: 'collector', to: 'collector', label: 'Waterfall + rollups', detail: 'The backend shows the tree, total latency 3.4 s (weather retry = 1.5 s of it), total tokens and $ for the turn.' },
        { from: 'app', to: 'user', label: 'Answer + trace_id in logs', detail: 'If the user reports a bad answer, support finds this exact trace by id and sees every step.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Per-request usage, latency and cost record (raw SDK + structured logs)',
      language: 'python',
      code: `# uv add openai
import json
import logging
import time
import uuid
from dataclasses import asdict, dataclass, field

from openai import OpenAI

logging.basicConfig(level=logging.INFO, format="%(message)s")
log = logging.getLogger("llm")
client = OpenAI()

# USD per 1M tokens: illustrative, keep in config and check the provider pricing page
PRICES = {
    "gpt-4.1-mini": {"in": 0.40, "cached": 0.10, "out": 1.60},
    "gpt-4.1": {"in": 2.00, "cached": 0.50, "out": 8.00},
}


@dataclass
class LLMCallRecord:
    trace_id: str
    step: str
    model: str
    input_tokens: int = 0
    cached_tokens: int = 0
    output_tokens: int = 0
    latency_ms: float = 0.0
    attempts: int = 1
    status: str = "ok"
    error_type: str | None = None
    cost_usd: float = 0.0
    meta: dict = field(default_factory=dict)


def estimate_cost(model: str, inp: int, cached: int, out: int) -> float:
    key = next((k for k in sorted(PRICES, key=len, reverse=True) if model.startswith(k)), None)
    if key is None:
        return 0.0
    p = PRICES[key]
    return ((inp - cached) * p["in"] + cached * p["cached"] + out * p["out"]) / 1_000_000


def traced_call(trace_id: str, step: str, model: str, prompt: str) -> str:
    rec = LLMCallRecord(trace_id=trace_id, step=step, model=model)
    t0 = time.perf_counter()
    try:
        resp = client.responses.create(model=model, input=prompt)
        u = resp.usage
        rec.model = resp.model  # the snapshot that actually answered
        rec.input_tokens, rec.output_tokens = u.input_tokens, u.output_tokens
        rec.cached_tokens = getattr(u.input_tokens_details, "cached_tokens", 0) or 0
        rec.cost_usd = round(estimate_cost(rec.model, rec.input_tokens, rec.cached_tokens, rec.output_tokens), 6)
        return resp.output_text
    except Exception as exc:
        rec.status, rec.error_type = "error", type(exc).__name__
        raise
    finally:
        rec.latency_ms = round((time.perf_counter() - t0) * 1000, 1)
        log.info(json.dumps(asdict(rec)))


trace_id = uuid.uuid4().hex
outline = traced_call(trace_id, "outline", "gpt-4.1-mini", "Outline a 3-point post on HTTP retries.")
traced_call(trace_id, "draft", "gpt-4.1", f"Write the post from this outline:\\n{outline}")`,
      explanation:
        'Every call emits **one JSON line** with the same `trace_id`, so you can `grep`, load into DuckDB, or ship to any log platform and group by step. The `finally` block guarantees a record even on failure. Cost uses **returned** usage and the **returned** model name (e.g. `gpt-4.1-mini-2025-04-14`), which is why the price lookup matches by prefix.',
      output: '{"trace_id": "9f2c...", "step": "outline", "model": "gpt-4.1-mini-2025-04-14", "input_tokens": 19, "cached_tokens": 0, "output_tokens": 142, "latency_ms": 2210.4, "attempts": 1, "status": "ok", "error_type": null, "cost_usd": 0.000235, "meta": {}}\n{"trace_id": "9f2c...", "step": "draft", "model": "gpt-4.1-2025-04-14", ... "cost_usd": 0.00512}',
    },
    {
      title: 'A LangChain callback handler that builds a run tree with tokens and timings',
      language: 'python',
      code: `# uv add langchain langchain-openai
import time
from uuid import UUID

from langchain.chat_models import init_chat_model
from langchain_core.callbacks import BaseCallbackHandler
from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate


class RunTreeRecorder(BaseCallbackHandler):
    def __init__(self):
        self.runs: dict[UUID, dict] = {}

    def _start(self, run_id, parent_run_id, kind, name):
        self.runs[run_id] = {"kind": kind, "name": name, "parent": parent_run_id, "t0": time.perf_counter()}

    def _end(self, run_id, **extra):
        r = self.runs[run_id]
        r["ms"] = round((time.perf_counter() - r["t0"]) * 1000)
        r.update(extra)

    def on_chain_start(self, serialized, inputs, *, run_id, parent_run_id=None, **kw):
        self._start(run_id, parent_run_id, "chain", kw.get("name") or (serialized or {}).get("name", "chain"))

    def on_chain_end(self, outputs, *, run_id, **kw):
        self._end(run_id)

    def on_chain_error(self, error, *, run_id, **kw):
        self._end(run_id, error=type(error).__name__)

    def on_chat_model_start(self, serialized, messages, *, run_id, parent_run_id=None, **kw):
        model = (kw.get("invocation_params") or {}).get("model_name") or kw.get("name") or "chat_model"
        self._start(run_id, parent_run_id, "llm", model)

    def on_llm_end(self, response, *, run_id, **kw):
        msg = getattr(response.generations[0][0], "message", None)
        usage = getattr(msg, "usage_metadata", None) or {}
        self._end(run_id, tokens=(usage.get("input_tokens"), usage.get("output_tokens")))

    def on_llm_error(self, error, *, run_id, **kw):
        self._end(run_id, error=type(error).__name__)

    def on_tool_start(self, serialized, input_str, *, run_id, parent_run_id=None, **kw):
        self._start(run_id, parent_run_id, "tool", (serialized or {}).get("name", "tool"))

    def on_tool_end(self, output, *, run_id, **kw):
        self._end(run_id)

    def print_tree(self, parent=None, depth=0):
        for rid, r in self.runs.items():
            if r["parent"] == parent:
                extra = f" tokens={r['tokens']}" if "tokens" in r else ""
                extra += f" ERROR={r['error']}" if "error" in r else ""
                print(f"{'  ' * depth}{r['kind']:<5} {r['name']:<28} {r.get('ms', '?')} ms{extra}")
                self.print_tree(rid, depth + 1)


chain = (
    ChatPromptTemplate.from_template("Give 3 bullet tips about {topic}.")
    | init_chat_model("openai:gpt-4.1-mini")
    | StrOutputParser()
).with_config(run_name="tips_chain")

rec = RunTreeRecorder()
chain.invoke({"topic": "LLM tracing"}, config={"callbacks": [rec], "tags": ["demo"], "metadata": {"user_id": "u-42"}})
rec.print_tree()`,
      explanation:
        'This is what tracing tools do under the hood: every runnable invocation fires start/end/error callbacks with a `run_id` and `parent_run_id`, and the handler reconstructs the tree. Passing callbacks via `config` propagates them to **all child runs**. `AIMessage.usage_metadata` is LangChain\'s provider-neutral token usage. For quick totals there is also `langchain_core.callbacks.get_usage_metadata_callback()`.',
      output: 'chain tips_chain                   1834 ms\n  chain ChatPromptTemplate           1 ms\n  llm   gpt-4.1-mini                 1820 ms tokens=(17, 96)\n  chain StrOutputParser              0 ms',
    },
    {
      title: 'LangSmith: zero-code tracing for chains, plus @traceable for your own code',
      language: 'python',
      code: `# uv add langsmith langchain langchain-openai
# export LANGSMITH_TRACING=true
# export LANGSMITH_API_KEY=lsv2_...
# export LANGSMITH_PROJECT=level2-assistant
from langchain.chat_models import init_chat_model
from langsmith import traceable

llm = init_chat_model("openai:gpt-4.1-mini")


@traceable(run_type="tool", name="lookup_order")
def lookup_order(order_id: str) -> dict:
    return {"order_id": order_id, "status": "shipped"}  # pretend DB call


@traceable(name="support_turn")  # root span for the whole user turn
def support_turn(question: str, order_id: str) -> str:
    order = lookup_order(order_id)  # nested child span
    msg = llm.invoke(
        f"Order data: {order}\\nAnswer the customer: {question}",
        config={"run_name": "answer", "metadata": {"prompt_version": "v3"}},
    )
    return msg.content


print(support_turn("Where is my order?", "A-1001"))`,
      explanation:
        'With the env vars set, every LangChain runnable is traced automatically. `@traceable` adds your own functions to the same tree, and nesting follows the call stack (including async). In the LangSmith UI you see `support_turn` → `lookup_order` + `answer` with tokens, latency and cost, and can filter by `metadata` or tags.',
      output: 'Your order A-1001 has shipped and is on its way!',
    },
    {
      title: 'Vendor-neutral spans with OpenTelemetry GenAI attributes',
      language: 'python',
      code: `# uv add openai opentelemetry-sdk
from openai import OpenAI
from opentelemetry import trace
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import ConsoleSpanExporter, SimpleSpanProcessor

provider = TracerProvider()
provider.add_span_processor(SimpleSpanProcessor(ConsoleSpanExporter()))  # use BatchSpanProcessor + OTLP in prod
trace.set_tracer_provider(provider)
tracer = trace.get_tracer("assistant")
client = OpenAI()


def chat(model: str, prompt: str) -> str:
    with tracer.start_as_current_span(f"chat {model}") as span:
        span.set_attribute("gen_ai.operation.name", "chat")
        span.set_attribute("gen_ai.request.model", model)
        resp = client.responses.create(model=model, input=prompt)
        span.set_attribute("gen_ai.response.model", resp.model)
        span.set_attribute("gen_ai.usage.input_tokens", resp.usage.input_tokens)
        span.set_attribute("gen_ai.usage.output_tokens", resp.usage.output_tokens)
        return resp.output_text


with tracer.start_as_current_span("chat_turn") as root:
    root.set_attribute("app.user_id", "u-42")
    chat("gpt-4.1-mini", "One-line definition of a span?")

# Auto-instrumentation alternative (Arize Phoenix, open source):
#   uv add arize-phoenix-otel openinference-instrumentation-langchain openinference-instrumentation-openai
#   from phoenix.otel import register
#   register(project_name="level2-assistant", auto_instrument=True)`,
      explanation:
        'OpenTelemetry keeps you vendor-neutral: the same spans can go to Phoenix, Langfuse, Datadog or Grafana by swapping the exporter. The `gen_ai.*` attribute names follow the (still evolving) OTel GenAI semantic conventions. Context propagation makes the `chat` span a child of `chat_turn` automatically.',
      output: '{\n  "name": "chat gpt-4.1-mini",\n  "context": {"trace_id": "0x5b8a...", ...},\n  "parent_id": "0x9c1e...",\n  "attributes": {"gen_ai.request.model": "gpt-4.1-mini", "gen_ai.usage.input_tokens": 15, ...}\n}\n{ "name": "chat_turn", ... }',
    },
  ],
  gotchas: [
    { title: 'Estimating tokens instead of reading usage', body: 'Client-side token counts drift from what the provider bills (system prompts, tool schemas, images, reasoning tokens). Use `response.usage` / `usage_metadata` for cost; use tokenizers only for pre-flight checks.' },
    { title: 'Streaming hides usage', body: 'Streamed responses report usage only at the end (and for Chat Completions only with `stream_options={"include_usage": True}`). If you stop reading early, you may log zero tokens.' },
    { title: 'Logging secrets and PII', body: 'Full prompts can contain user data, API keys pasted by users, or tool outputs with personal info. Redact, sample, set retention, and keep raw payload logging behind a flag.' },
    { title: 'Lost context in async code', body: 'Spawning work with raw threads or `run_in_executor` can lose the current trace context, producing orphan spans. Use framework-supported propagation (LangChain config, `contextvars`, OTel context).' },
    { title: 'Only logging the final answer', body: 'If you log only the top-level result, you cannot tell whether the router, the tool or the writer caused a bad answer. Instrument every step.' },
    { title: 'Synchronous exporting', body: '`SimpleSpanProcessor` exports inline and adds latency; use batched, async exporters in production.' },
  ],
  productionReality:
    '**Typical failures:** cost per request doubles after a prompt change that added a long system prompt; p95 latency rises because one tool started retrying; a silent fallback answers 30% of traffic; one tenant sends huge documents and dominates spend; a bug makes the evaluator loop run 5 times instead of once.\n\n**How to diagnose:** dashboards for p50/p95 latency, error rate, tokens and cost **per step and per feature**, fallback ratio and attempts per request; alerts on cost-per-request and error-rate changes; drill from a dashboard spike into individual traces; tag every trace with `prompt_version` so regressions map to deployments.',
  tradeoffs: [
    { option: 'Structured JSON logs only', pros: 'No vendor, works everywhere, cheap', cons: 'No waterfall view; you build joins yourself', useWhen: 'Early stage, or as a baseline under any tool' },
    { option: 'LangSmith', pros: 'Zero-config for LangChain/LangGraph, great UI, datasets and evals', cons: 'Commercial SaaS (self-host on enterprise), LangChain-centric', useWhen: 'LangChain/LangGraph stacks' },
    { option: 'OpenTelemetry + Phoenix / Langfuse', pros: 'Vendor-neutral, open source, self-hostable, works across frameworks', cons: 'More setup; conventions still evolving', useWhen: 'Mixed stacks, data-residency needs, existing OTel infra' },
    { option: 'Provider dashboards', pros: 'Accurate billing totals', cons: 'No per-step or per-user detail', useWhen: 'Reconciling spend, quota planning' },
  ],
  interview: [
    { level: 'basic', q: 'What would you log for every LLM call?', a: 'Trace/span ids, step name, requested and returned model, input/output/cached/reasoning tokens from the response usage, latency (and time-to-first-token if streaming), status and error class, retry count and fallback flag, tool calls with status and latency, estimated cost, and context like user/tenant, feature and prompt version. Prompts and outputs only with redaction and sampling.' },
    { level: 'basic', q: 'What is the difference between a trace and a span?', a: 'A **trace** represents one end-to-end operation, like a user\'s chat turn. It is made of **spans**, each a timed unit of work (an LLM call, a tool call, a parser) with attributes and a parent span. Spans share the trace id, which is how a backend draws the waterfall.' },
    { level: 'intermediate', q: 'How do you compute the cost of a request?', a: 'From the provider\'s returned usage: (uncached input × input price + cached input × cached price + output tokens × output price) / 1M, with reasoning tokens counted as output. Use the returned model name, keep prices versioned in config, account for Batch API discounts, and sum spans to get cost per trace, per user and per feature.' },
    { level: 'intermediate', q: 'How does LangChain tracing work under the hood?', a: 'Every runnable invocation emits callback events (`on_chain_start/end/error`, `on_chat_model_start`, `on_llm_end`, `on_tool_start/end`) with a `run_id` and `parent_run_id`. Callbacks passed in `config` propagate to child runs. LangSmith\'s tracer is just a callback handler that sends these runs to the backend; OpenInference instruments the same events into OpenTelemetry spans.' },
    { level: 'intermediate', q: 'A user says the assistant gave a wrong answer yesterday. How do you investigate?', a: 'Find the trace via user id/time or the trace id we log and return. Walk the spans: did the router pick the right branch, which tool was called with what arguments, did the tool error or retry, did a fallback model answer, what exactly went into the final prompt? Then reproduce that span\'s input in isolation and add the case to the eval set.' },
    { level: 'intermediate', q: 'Why are print statements not enough?', a: 'They have no structure, no correlation id, no timing, no hierarchy and disappear in concurrent code where lines from many requests interleave. Structured logs with trace ids can be queried and aggregated; traces show causality. Both can be sampled, redacted and retained deliberately.' },
    { level: 'advanced', q: 'Cost per request jumped 2x after a deploy, but traffic is flat. How do you find the cause?', a: 'Compare cost and tokens **per step** before/after by `prompt_version`. Typical causes: a longer system prompt or more few-shot examples (input tokens up), larger tool schemas, conversation history no longer trimmed, a loop running extra iterations, prompt caching broken by a changed prefix (cached tokens down), retries or fallbacks to a pricier model. The per-step breakdown points to it within minutes.' },
    { level: 'advanced', q: 'How would you keep tracing from hurting latency and privacy?', a: 'Export asynchronously in batches (BatchSpanProcessor or the SDK\'s background queue), sample full payloads while always keeping metadata and token counts, redact PII and secrets before export, set retention limits, and self-host (Phoenix/Langfuse) where data residency requires. Make tracing failures non-fatal.' },
    { level: 'advanced', q: 'LangSmith vs OpenTelemetry-based tools: how do you choose?', a: 'LangSmith if the stack is LangChain/LangGraph and a SaaS is acceptable: zero setup and strong eval/dataset features. OpenTelemetry with Phoenix or Langfuse if the stack is mixed (raw SDKs, LlamaIndex, multiple services), you need vendor neutrality or self-hosting, or the company already runs OTel. They can coexist; OTel export is increasingly supported by LangSmith too.' },
  ],
  quiz: [
    { q: 'Where should token counts for cost come from?', options: ['A tokenizer run on the prompt', 'The provider\'s usage field in the response', 'Characters ÷ 4', 'The provider dashboard once a month'], answer: 1, explain: 'Returned usage reflects exactly what was billed, including system prompts, tool schemas and reasoning tokens.' },
    { q: 'What links child spans to their parent?', options: ['The model name', 'The timestamp', 'parent span id within a shared trace id', 'The log level'], answer: 2, explain: 'Spans carry trace_id and parent_span_id (LangChain: run_id and parent_run_id).' },
    { q: 'How do you make a custom callback handler see every step of a LangChain chain?', options: ['Pass it in config={"callbacks": [handler]} on invoke', 'Subclass ChatOpenAI', 'Call handler.start() before invoke', 'Add it to the prompt'], answer: 0, explain: 'Callbacks passed via config propagate to all child runs.' },
    { q: 'Which env var turns on LangSmith tracing?', options: ['LANGCHAIN_DEBUG=1', 'OPENAI_TRACE=true', 'OTEL_ENABLED=1', 'LANGSMITH_TRACING=true'], answer: 3, explain: 'Plus LANGSMITH_API_KEY and optionally LANGSMITH_PROJECT.' },
    { q: 'A trace shows total 6 s: router 0.5 s, tool 4.8 s (2 attempts), answer 0.7 s. First fix?', options: ['Switch the answer model', 'Investigate the tool\'s timeouts and retries', 'Shorten the system prompt', 'Increase max_tokens'], answer: 1, explain: 'The trace pinpoints the tool as the latency bottleneck, including a retry.' },
  ],
  cheatsheet: [
    { k: 'Per call', v: 'model · tokens (in/out/cached/reasoning) · latency · attempts · status · tools · cost' },
    { k: 'Cost', v: '(uncached_in·p_in + cached·p_cached + out·p_out) / 1e6' },
    { k: 'OpenAI usage', v: 'resp.usage.input_tokens / output_tokens / input_tokens_details.cached_tokens' },
    { k: 'LangChain usage', v: 'AIMessage.usage_metadata · get_usage_metadata_callback()' },
    { k: 'Trace vs span', v: 'trace = whole request · span = one step with parent id' },
    { k: 'Callbacks', v: 'on_chain_start/end/error · on_chat_model_start · on_llm_end · on_tool_start/end' },
    { k: 'Propagate', v: 'chain.invoke(x, config={"callbacks": [...], "tags": [...], "metadata": {...}})' },
    { k: 'LangSmith', v: 'LANGSMITH_TRACING=true · @traceable for own functions' },
    { k: 'OTel GenAI', v: 'gen_ai.request.model · gen_ai.usage.input_tokens / output_tokens' },
    { k: 'Phoenix', v: 'phoenix.otel.register(project_name=..., auto_instrument=True)' },
    { k: 'Hygiene', v: 'redact PII, sample payloads, batch exports, tag prompt_version' },
  ],
  commonWrongAnswers: [
    { wrong: '"The provider dashboard tells us everything about cost."', right: 'It gives totals per key; you need per-step, per-feature and per-user cost from your own telemetry.' },
    { wrong: '"Tracing is only for agents."', right: 'Any multi-step workflow, even a 3-step chain, benefits from traces.' },
    { wrong: '"Log full prompts and outputs for everything, forever."', right: 'Redact, sample and set retention; always keep metadata and usage.' },
  ],
  topicNotes: {
    'What to record per request':
      'Record model (requested and returned), input/output/cached/reasoning tokens from the response usage, latency (and TTFT for streams), retries, fallback flag, error class, tool calls with status, and estimated cost, plus trace id, user/feature and prompt version. Emit it as one structured JSON record per call so it can be queried and aggregated.',
    'Interactions as traces':
      'A user turn is many calls: router, tools, writer, parser. Model it as a **trace** (one id) made of nested **spans** (each step, with parent id, timing and attributes). This turns scattered log lines into a waterfall that shows causality.',
    'Finding the failing step':
      'With spans per step you can sort by latency to find where time accumulated, by tokens to find the expensive call, filter by error to find the failing step, and read tool spans to see which tool the model chose and with what arguments. Per-step breakdowns also make cost and latency regressions obvious after a deploy.',
    'Tracing a full workflow':
      'LangChain emits callback events for every runnable with `run_id`/`parent_run_id`; pass handlers via `config={"callbacks": [...]}` and they propagate to children. Set `LANGSMITH_TRACING=true` for LangSmith, or use OpenInference instrumentors to send OpenTelemetry spans to Phoenix/Langfuse. Use `@traceable` or manual spans so your own code and tools join the same trace.',
    'Logging you can actually debug with':
      'Replace `print()` with structured JSON logs carrying trace id, step, model, tokens, latency and status, and with traces for hierarchy. Redact PII, sample full payloads, export asynchronously, and include `prompt_version` so issues map to deploys.\n\n```python\nlog.info(json.dumps({"trace_id": tid, "step": "route", "model": m, "in": u.input_tokens, "out": u.output_tokens, "ms": ms}))\n```',
  },
  videos: [
    { id: '4FFspU4riHk', topic: 'Tracing a full workflow', note: 'LangSmith crash course: tracing chains, runs and projects.' },
    { id: '7XgNHzHXeaM', topic: 'Interactions as traces', note: 'Span, trace and session concepts for AI apps.' },
    { id: 'mpifjVPXPdE', topic: 'What to record per request', note: 'How token counting works for LLM calls.' },
    { id: 'tzJ7a4-85yM', topic: 'Finding the failing step', note: 'Tracing function/tool calls to see which tool was chosen.' },
    { id: 'jUccjjOzG7w', topic: 'Logging you can actually debug with', note: 'Types of LLM instrumentation and how to use them.' },
    { id: 'fHGSxOhWO-g', topic: 'Tracing a full workflow', note: 'OpenTelemetry guide for tracing AI applications.' },
    { id: 'yEmP16OG3Sg', topic: 'Interactions as traces', note: 'Getting started with LLM tracing.' },
  ],
  practice: {
    title: 'Instrument your M2.7 workflow',
    steps: [
      'Add the `traced_call` record (or a callback handler) to every LLM and tool step of your multi-step workflow.',
      'Run 20 inputs and load the JSON logs into pandas or DuckDB; compute p50/p95 latency, tokens and cost per step.',
      'Enable LangSmith (or Phoenix locally) and compare the waterfall view with your own logs.',
      'Inject a failure (bad tool URL) and find it from the trace alone.',
      'Write a one-line "cost per request" and "slowest step" summary you could give a product manager.',
    ],
    stretch: ['Add cached-token tracking and show the effect of a stable system-prompt prefix on cost.', 'Export the same spans to two backends via OTLP.'],
  },
};
