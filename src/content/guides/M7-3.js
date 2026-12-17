export default {
  summary:
    'Two layers of evaluation: offline suites that gate releases and compare versions before users see them, and online evaluation that logs, samples, scores and alerts on live traffic, with production failures flowing back into the offline dataset.',
  difficulty: 'intermediate',
  estMinutes: 80,
  whyInterviewersAsk: [
    '"How do you monitor quality after launch?" follows every offline-eval answer, and "we log everything" is not enough.',
    'It tests whether you know the difference between system metrics (latency, tokens, errors) and quality metrics (hallucination, relevance).',
    'Drift and changing user behaviour are real production stories; interviewers want to hear how you would detect them.',
    'Closing the loop (production failure → offline test case) is a strong senior signal.',
  ],
  keyTerms: [
    { term: 'Offline evaluation', definition: 'Running a fixed, versioned dataset through the system before release to compare versions and catch regressions.' },
    { term: 'Online evaluation', definition: 'Scoring real production traffic (all or a sample) continuously after deployment.' },
    { term: 'Regression suite', definition: 'The subset of offline cases that must keep passing for a change to ship.' },
    { term: 'Trace / span', definition: 'A trace is the record of one request end to end; spans are its steps (retrieve, LLM call, tool call) with timings and attributes.' },
    { term: 'System metrics', definition: 'Automatically captured numbers: latency, time-to-first-token, tokens, cost, error and timeout rates.' },
    { term: 'Quality metrics', definition: 'Scores computed by judges or code about the content: hallucination, relevance, faithfulness, toxicity, task success.' },
    { term: 'Data drift', definition: 'The distribution of inputs (topics, languages, lengths) or source documents changes over time relative to what you tested.' },
    { term: 'Sampling', definition: 'Scoring a fraction of live traffic (random, stratified, or targeted at risky signals) to control judge cost.' },
    { term: 'Implicit feedback', definition: 'Signals from user behaviour: thumbs down, regenerate, copy, abandonment, escalation to a human.' },
  ],
  concept: {
    analogy:
      'A car maker runs **crash tests in the lab** before a model goes on sale (offline evals). Once cars are on the road, it collects **warranty claims and telematics** (online evals). When a new failure shows up on the road, engineers build a **new crash test** for it, so no future model can ship with the same flaw. That feedback arrow is what makes the system improve.',
    plain:
      'Offline evals answer "is this version good enough to ship, and is it better than the last one?" using a dataset you control. Online evals answer "is it still working for real users right now?" using live traffic you do not control. You need both: offline cannot predict every real input, and online cannot stop a bad version from reaching users.',
    precise:
      '**Offline**: deterministic replay of a versioned dataset against a candidate configuration, scored with the same metrics as the baseline, used for A/B comparison and as a CI quality gate. **Online**: production requests are traced (OpenTelemetry-style spans with inputs, outputs, retrieved context, tool calls, tokens and latency); system metrics are computed on 100% of traffic, while quality metrics are computed asynchronously by judges on a sample; aggregates feed dashboards and alerts on thresholds or drift. Failures found online are triaged, labelled and appended to the offline dataset.',
    internals: [
      {
        heading: '1. What offline suites are for',
        body:
          '- **Pre-release testing**: does the new prompt/model/retriever meet thresholds?\n- **Version comparison**: v1 vs v2 on the *same* cases, paired, per category.\n- **Experimentation**: try five chunk sizes or three models cheaply before any user sees them.\n- **Regression prevention**: cases that once failed must keep passing.\n\nOffline runs must be reproducible: pin model snapshot, prompt version, temperature, retriever config, index version and judge version.',
      },
      {
        heading: '2. Risks that only appear after deployment',
        body:
          '| Risk | Example | How you notice |\n|---|---|---|\n| Unexpected inputs | users paste 20-page contracts, write in Hinglish, upload screenshots | input length/language distribution, error rate |\n| Emergent systematic failures | a new product launch nobody indexed; bot says "I don\'t know" to 30% of questions | spike in refusals / low relevance scores on one topic |\n| Changing user behaviour | users learn the bot is good at X and start asking Y | topic clustering over time |\n| Data drift | policy docs updated, stale chunks still retrieved | faithfulness OK but correctness complaints rise |\n| Provider changes | silent model update changes refusal or formatting behaviour | sudden metric shift with no deploy on your side |',
      },
      {
        heading: '3. System metrics vs quality metrics',
        body:
          '**System metrics** are captured automatically on every request by instrumentation: latency (p50/p95/p99), time-to-first-token, input/output tokens, cost, error/timeout/rate-limit counts, tool-call counts. They are cheap and exact.\n\n**Quality metrics** require judgment: hallucination/faithfulness, answer relevance, toxicity, PII leakage, task success. They are computed by LLM judges or classifiers, cost money, and are usually run on a **sample** asynchronously so they never add user-facing latency. A healthy dashboard shows both side by side, because a fast, cheap system that hallucinates is not healthy.',
      },
      {
        heading: '4. The continuous online pipeline',
        body:
          '1. **Log/trace** every request with a request id, user/session id, config version, inputs, outputs, context, tool calls, tokens and latency.\n2. **Sample**: e.g. 5% random + 100% of thumbs-down + 100% of requests matching risk rules (refund, legal, PII).\n3. **Score** asynchronously with the same judges you use offline (same rubric, same version).\n4. **Dashboard** per day and per segment (topic, language, customer tier, config version).\n5. **Alert** on thresholds (faithfulness < 0.9 for an hour) and on drift (topic mix changes, refusals double).\n6. **Triage** flagged traces in an annotation queue; confirmed failures go to the offline dataset.',
      },
      {
        heading: '5. Feeding failures back offline',
        body:
          'Every confirmed production failure becomes a test case with: the (PII-scrubbed) input, the context it saw, the bad output, the correct expected behaviour, a failure-mode tag and a link to the trace. The fix PR must make that case pass, and from then on it is part of the regression suite. Over months this turns your offline dataset from "what we imagined users ask" into "what users actually ask, especially the hard parts".',
      },
    ],
  },
  animations: [
    {
      title: 'Dual-layer evaluation: offline gate + online monitoring',
      nodes: [
        { id: 'dev', label: 'Change', sub: 'prompt / model / index', icon: 'git' },
        { id: 'offline', label: 'Offline suite', sub: 'golden + regression', icon: 'db' },
        { id: 'prod', label: 'Production', sub: 'traced requests', icon: 'server' },
        { id: 'online', label: 'Online evals', sub: 'sample + judges', icon: 'eye' },
        { id: 'dash', label: 'Dashboard & alerts', icon: 'chart' },
      ],
      steps: [
        { from: 'dev', to: 'offline', label: 'Run suite on candidate', detail: 'The candidate config is scored on the versioned dataset and compared against the current production baseline, case by case.' },
        { from: 'offline', to: 'prod', label: 'Gate passes → deploy', detail: 'Only if critical metrics did not regress does the change ship, often first to a canary slice of traffic.' },
        { from: 'prod', to: 'online', label: 'Traces + sampled requests', detail: 'Every request emits system metrics. A sample (random + thumbs-down + risky topics) is sent for asynchronous quality scoring.' },
        { from: 'online', to: 'dash', label: 'Quality + system metrics', detail: 'Faithfulness, relevance and refusal rates appear next to latency, tokens and cost, sliced by topic and config version.' },
        { from: 'dash', to: 'dash', label: 'Alert on threshold / drift', detail: 'E.g. faithfulness below 0.9 for an hour, or "I don\'t know" rate doubles on one topic. On-call gets paged with example traces.' },
        { from: 'dash', to: 'offline', label: 'Failures become test cases', detail: 'Triaged failures are scrubbed, labelled with correct behaviour and added to the offline dataset, so the fix is tested forever.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Offline: compare two versions on the same dataset (paired)',
      language: 'python',
      code: `# uv add openai pydantic
import json
from collections import defaultdict
from openai import OpenAI

client = OpenAI()
PROMPTS = {
    "v1": "Answer the customer briefly.",
    "v2": "Answer ONLY from the policy below. If it is not covered, offer a human agent.\\nPOLICY: {policy}",
}
POLICY = "Refunds within 7 days of purchase. Bereavement fares must be requested before travel."


def run(version: str, question: str) -> str:
    system = PROMPTS[version].format(policy=POLICY)
    return client.chat.completions.create(
        model="gpt-4o-mini-2024-07-18", temperature=0,  # pinned snapshot
        messages=[{"role": "system", "content": system}, {"role": "user", "content": question}],
    ).choices[0].message.content


def passes(case: dict, output: str) -> bool:
    return all(term.lower() in output.lower() for term in case["must_include"])


cases = [json.loads(line) for line in open("evals/cases.jsonl")]
# each line: {"id": "...", "tag": "refunds", "input": "...", "must_include": ["7 days"]}
by_tag = defaultdict(lambda: {"v1": 0, "v2": 0, "n": 0})
flips = []
for c in cases:
    r1, r2 = passes(c, run("v1", c["input"])), passes(c, run("v2", c["input"]))
    t = by_tag[c["tag"]]
    t["v1"] += r1; t["v2"] += r2; t["n"] += 1
    if r1 and not r2:
        flips.append(c["id"])  # regressions: passed before, fail now

for tag, t in by_tag.items():
    print(f"{tag:<12} v1={t['v1']/t['n']:.0%} v2={t['v2']/t['n']:.0%} (n={t['n']})")
print("regressed cases:", flips)`,
      explanation:
        'A **paired** comparison on the same cases is far more informative than two aggregate numbers: you see exactly which cases regressed. Results are sliced by tag, and the model is a **dated snapshot** so the baseline does not move underneath you.',
      output: 'refunds      v1=60% v2=95% (n=20)\nbereavement  v1=40% v2=90% (n=10)\nsmalltalk    v1=100% v2=85% (n=13)\nregressed cases: [\'chit-03\', \'chit-07\']',
    },
    {
      title: 'Online: trace each request with system metrics (OpenTelemetry)',
      language: 'python',
      code: `# uv add openai opentelemetry-sdk
import time
from openai import OpenAI
from opentelemetry import trace
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor, ConsoleSpanExporter

provider = TracerProvider()
provider.add_span_processor(BatchSpanProcessor(ConsoleSpanExporter()))  # swap for OTLP exporter in prod
trace.set_tracer_provider(provider)
tracer = trace.get_tracer("support-bot")
client = OpenAI()
CONFIG_VERSION = "prompt-v2+gpt-4o-mini-2024-07-18"


def answer(question: str, user_id: str) -> str:
    with tracer.start_as_current_span("chat_request") as span:
        span.set_attribute("app.config_version", CONFIG_VERSION)
        span.set_attribute("app.user_id", user_id)
        span.set_attribute("input.value", question)
        t0 = time.perf_counter()
        try:
            resp = client.chat.completions.create(
                model="gpt-4o-mini-2024-07-18",
                messages=[{"role": "user", "content": question}],
            )
        except Exception as exc:
            span.record_exception(exc)
            span.set_attribute("app.error", type(exc).__name__)
            raise
        out = resp.choices[0].message.content
        span.set_attribute("output.value", out)
        span.set_attribute("llm.token_count.prompt", resp.usage.prompt_tokens)
        span.set_attribute("llm.token_count.completion", resp.usage.completion_tokens)
        span.set_attribute("app.latency_ms", round((time.perf_counter() - t0) * 1000))
        return out


print(answer("How long do I have to request a refund?", "u-123"))`,
      explanation:
        'Every request now carries **system metrics** (latency, tokens, errors) and the data needed for later **quality** scoring (input, output, config version). In production you export to an OTLP backend such as Arize Phoenix, Langfuse, Jaeger or Grafana Tempo. Tools like Phoenix\'s `phoenix.otel.register(auto_instrument=True)` with OpenInference instrumentors capture these attributes automatically.',
    },
    {
      title: 'Online: sample, judge asynchronously, alert, and feed failures back',
      language: 'python',
      code: `import json
import random
import statistics

SAMPLE_RATE = 0.05
RISKY = ("refund", "legal", "cancel", "bereavement")


def should_sample(rec: dict) -> bool:
    if rec.get("feedback") == "thumbs_down":
        return True
    if any(w in rec["input"].lower() for w in RISKY):
        return True
    return random.random() < SAMPLE_RATE


def nightly_job(records: list[dict], judge) -> None:
    sampled = [r for r in records if should_sample(r)]
    scores = []
    for r in sampled:
        verdict = judge(r["context"], r["output"])  # same judge + version as offline
        r["faithful"] = verdict.supported
        scores.append(1.0 if verdict.supported else 0.0)
    rate = statistics.mean(scores) if scores else 1.0
    print(f"sampled={len(sampled)} faithfulness={rate:.2%}")
    if rate < 0.90:
        print("ALERT: faithfulness below 90%, paging on-call")  # Slack/PagerDuty in prod

    # Close the loop: confirmed failures -> offline dataset (after PII scrub + human review)
    with open("evals/candidates_from_prod.jsonl", "a") as f:
        for r in sampled:
            if not r["faithful"]:
                f.write(json.dumps({
                    "id": f"prod-{r['trace_id']}", "tag": "from_prod",
                    "input": r["input"], "bad_output": r["output"],
                    "trace_id": r["trace_id"], "needs_label": True,
                }) + "\\n")`,
      explanation:
        'A practical sampling policy: **all** negative feedback, **all** risky topics, plus a small random slice for unbiased estimates. Scoring runs off the request path. Failures are written to a **candidates** file rather than straight into the golden set, because a human must confirm the failure and write the expected behaviour first.',
      output: 'sampled=412 faithfulness=87.62%\nALERT: faithfulness below 90%, paging on-call',
    },
  ],
  gotchas: [
    { title: 'Biased samples reported as averages', body: 'If you sample 100% of thumbs-down traffic, your quality average will look terrible. Report the random slice separately for unbiased estimates and use targeted samples for finding failures.' },
    { title: 'Judges on the hot path', body: 'Running a faithfulness judge synchronously doubles latency and cost. Score asynchronously unless the check is a blocking guardrail.' },
    { title: 'Logging PII', body: 'Traces contain user messages. Redact or hash PII before storage, set retention limits, and scrub before anything becomes an eval case.' },
    { title: 'Different metrics offline and online', body: 'If offline uses judge v3 and online uses judge v1, the numbers cannot be compared. Share one metric library and version it.' },
    { title: 'No config version on traces', body: 'Without the prompt/model/index version on each trace you cannot tell whether a dip came from your deploy or from users.' },
  ],
  productionReality:
    '**A typical incident:** latency and error dashboards are green, but support tickets rise. Online faithfulness on the "billing" topic dropped from 0.94 to 0.71 three days ago. Traces show the retriever returning last year\'s pricing page after a docs migration created duplicate URLs. Fix: re-index, add the 20 failing questions to the offline set with the new prices as references, and add an alert on per-topic faithfulness.\n\n**Diagnosis habits:** slice by config version first (did *we* change something?), then by topic/segment, then open 10 example traces and read them. Online metrics tell you *where*; traces tell you *why*.',
  tradeoffs: [
    { option: 'Offline only', pros: 'Cheap, reproducible, blocks bad releases', cons: 'Blind to new inputs, drift and provider changes', useWhen: 'Pre-launch, internal tools' },
    { option: 'Online system metrics only', pros: 'Free, exact, real-time', cons: 'Says nothing about hallucination or relevance', useWhen: 'Never alone for user-facing LLM features' },
    { option: 'Offline + sampled online quality + feedback loop', pros: 'Catches regressions and real-world failures; dataset improves', cons: 'Judge cost, tooling, PII handling', useWhen: 'Any production LLM application' },
  ],
  interview: [
    { level: 'basic', q: 'What is the difference between offline and online evaluation?', a: 'Offline evaluation runs a fixed, versioned dataset through a candidate system before release, so you can compare versions and block regressions reproducibly. Online evaluation scores real production traffic after release, continuously, to catch failures offline did not anticipate: new inputs, drift, provider changes. Offline protects releases; online protects users; the feedback loop between them improves the dataset.' },
    { level: 'basic', q: 'Give examples of system metrics and quality metrics.', a: 'System metrics are captured automatically: latency p50/p95, time-to-first-token, input/output tokens, cost per request, error, timeout and 429 rates. Quality metrics need judgment: faithfulness or hallucination rate, answer relevance, toxicity, PII leakage, task success. System metrics run on 100% of traffic; quality metrics usually on a sample via async judges.' },
    { level: 'intermediate', q: 'What can go wrong in production that your offline suite will not catch?', a: 'Unexpected inputs (very long pastes, other languages, images), systematic failures on topics you never tested (a new product), changing user behaviour as people learn what the bot can do, data drift when source documents change or go stale, and provider-side model updates that shift behaviour without a deploy on your side. All of these change the input or system distribution away from the dataset.' },
    { level: 'intermediate', q: 'Design an online evaluation pipeline for a RAG chatbot.', a: 'Instrument every request with OpenTelemetry-style traces: request id, config version, query, retrieved chunk ids, output, tokens, latency, errors. System metrics go straight to dashboards. A sampler picks 5% random plus all thumbs-down plus all risky-topic requests; an async worker runs the same faithfulness and relevance judges used offline. Dashboards slice by topic, language and config version. Alerts fire on threshold breaches and drift. Flagged traces land in an annotation queue; confirmed failures become offline test cases.' },
    { level: 'intermediate', q: 'How do you choose what to sample for online quality scoring?', a: 'Mix unbiased and targeted sampling. A **random** slice (say 1–5%) gives honest population estimates. **Targeted** samples (all negative feedback, regenerations, escalations, risky topics, long inputs, low retrieval scores) find failures efficiently. Keep them labelled separately so the targeted slice does not distort averages. Size the random slice so the confidence interval is tight enough for your alert thresholds.' },
    { level: 'intermediate', q: 'How do production failures get back into the offline suite?', a: 'Flagged traces go to an annotation queue. A reviewer confirms the failure, scrubs PII, writes the expected behaviour (reference answer or must-include facts), tags the failure mode and links the trace id. The case is added to the versioned dataset, the fix PR must make it pass, and from then on it is part of the regression gate.' },
    { level: 'advanced', q: 'Latency and errors are green but customers complain. Walk me through your debugging.', a: 'Green system metrics only mean the system answers quickly. I would check online quality metrics sliced by topic and config version to localise the drop, then open example traces from that slice. Typical causes: stale or duplicated documents after a docs migration, a new topic not indexed, or a silent provider update. I would reproduce offline with those inputs, fix, add them to the golden set, and add a per-topic quality alert so it pages next time.' },
    { level: 'advanced', q: 'How would you detect data drift in an LLM application?', a: 'Track input distributions: embedding-based topic clusters over time, language mix, input length, share of queries with low retrieval similarity scores, and refusal/"I don\'t know" rates. Compare a rolling window against the reference window used to build the offline set (e.g. with population stability or simple share-change thresholds on clusters). For document drift, track index freshness and the share of answers citing outdated sources. Drift alerts trigger a review of whether the offline dataset still represents traffic.' },
    { level: 'advanced', q: 'Should online judges block responses in real time?', a: 'Usually no: blocking judges add latency and cost on every request. Use cheap, fast guardrails synchronously (PII regex, moderation classifier, schema checks, maybe a small faithfulness classifier for high-risk flows) and run expensive LLM judges asynchronously for monitoring. For high-stakes domains I might gate only specific intents (refund promises, medical advice) with a synchronous check and a safe fallback.' },
  ],
  quiz: [
    { q: 'What is the main purpose of an offline eval suite?', options: ['Monitor live latency', 'Compare versions and block regressions before release', 'Collect user feedback', 'Detect DDoS attacks'], answer: 1, explain: 'Offline suites gate releases with a reproducible, versioned dataset.' },
    { q: 'Which is a QUALITY metric?', options: ['p95 latency', 'Tokens per request', 'Hallucination rate', '429 error rate'], answer: 2, explain: 'Hallucination requires judging content; the others are system metrics.' },
    { q: 'Why score quality on a sample rather than all traffic?', options: ['Sampling is more accurate', 'Judges cost money and latency; a well-chosen sample is enough to estimate and find failures', 'Regulations require it', 'OpenTelemetry cannot handle all traffic'], answer: 1, explain: 'Async judging of a sample controls cost while giving statistically useful estimates.' },
    { q: 'Your docs team updated the pricing page but the bot still quotes old prices. This is an example of...', options: ['Position bias', 'Data drift / stale source data', 'A 429 error', 'Overfitting'], answer: 1, explain: 'The underlying documents changed relative to the index.' },
    { q: 'What should happen to a confirmed production failure?', options: ['Delete the trace', 'Add it, scrubbed and labelled, to the offline dataset as a regression case', 'Retrain the base model immediately', 'Raise the temperature'], answer: 1, explain: 'Closing the loop ensures the fix is tested on every future release.' },
    { q: 'Which attribute is essential on every production trace for diagnosing regressions?', options: ['Browser colour scheme', 'Config/prompt/model version', 'User\'s timezone', 'Random seed of the UI'], answer: 1, explain: 'Without the config version you cannot tie metric changes to deploys.' },
  ],
  cheatsheet: [
    { k: 'Offline', v: 'versioned dataset, pinned config, paired vs baseline, CI gate' },
    { k: 'Online', v: 'trace all → sample → async judge → dashboard → alert' },
    { k: 'System metrics', v: 'latency, TTFT, tokens, cost, errors, 429s (100% of traffic)' },
    { k: 'Quality metrics', v: 'faithfulness, relevance, toxicity, PII, task success (sampled)' },
    { k: 'Sampling', v: 'random slice for estimates + targeted (👎, risky, escalations)' },
    { k: 'Prod risks', v: 'unexpected inputs, systematic failures, behaviour change, drift, provider updates' },
    { k: 'Trace attrs', v: 'request id, config version, input, context ids, output, tokens, latency' },
    { k: 'Alert on', v: 'thresholds per segment + drift (topic mix, refusal rate)' },
    { k: 'Loop', v: 'failure → triage → scrub → label → offline dataset → fix must pass' },
    { k: 'Same metrics', v: 'share and version judge code across offline and online' },
  ],
  commonWrongAnswers: [
    { wrong: '"We have dashboards for latency and errors, so we monitor quality."', right: 'System metrics do not measure hallucination or relevance; add sampled quality scoring.' },
    { wrong: '"Once the offline suite passes we are done."', right: 'Production brings new inputs, drift and provider changes; online evals and a feedback loop are required.' },
    { wrong: '"Run the judge on every request before responding."', right: 'Use fast guardrails synchronously and expensive judges asynchronously on a sample.' },
  ],
  topicNotes: {
    'Offline suites for pre-release testing':
      'An offline suite replays a versioned dataset against a candidate configuration with pinned model, prompt, retriever and judge versions. Use it for pre-release checks, paired version comparison, cheap experiments and regression prevention. Report per tag and list the exact cases that flipped from pass to fail.',
    'Post-deployment production risks':
      'After launch you meet inputs nobody imagined (long pastes, other languages), systematic failures on untested topics, users changing how they use the product, data drift as documents change, and silent provider model updates. None of these exist in a static offline dataset, which is why online evaluation is needed.',
    'System metrics vs quality metrics':
      '**System metrics** (latency, TTFT, tokens, cost, errors) are captured automatically on every request. **Quality metrics** (hallucination, relevance, faithfulness, toxicity) need LLM judges or classifiers and are usually computed on a sample asynchronously. Show both together: a fast system that hallucinates is not healthy.',
    'Continuous online evaluation pipeline':
      'Trace every request with config version, input, context, output, tokens and latency (OpenTelemetry). Sample a random slice plus targeted risky traffic, score it asynchronously with the same judges as offline, show results on dashboards sliced by topic and version, and alert on thresholds and drift.\n\n```python\nwith tracer.start_as_current_span("chat_request") as span:\n    span.set_attribute("app.config_version", "prompt-v2")\n```',
    'Feeding failures back offline':
      'Confirmed production failures are scrubbed of PII, labelled with the correct behaviour, tagged by failure mode, linked to their trace, and added to the versioned offline dataset. The fix must make the case pass, and the case then guards every future release. This is how the dataset comes to reflect real users.',
  },
  videos: [
    { id: '0I0ZrmyoTpM', topic: 'Continuous online evaluation pipeline', note: 'Intro to OpenTelemetry and LLM observability, the foundation of online evals.' },
    { id: 'yEmP16OG3Sg', topic: 'Continuous online evaluation pipeline', note: 'Getting started with LLM tracing.' },
    { id: '7XgNHzHXeaM', topic: 'System metrics vs quality metrics', note: 'Spans, traces and sessions: the data model behind production metrics.' },
    { id: 'mpifjVPXPdE', topic: 'System metrics vs quality metrics', note: 'Counting tokens, a core system metric for cost.' },
    { id: '20U6INQJyyU', topic: 'Feeding failures back offline', note: 'Annotating traces with human feedback, the triage step before failures join the dataset.' },
    { id: 'GPno92s9WFM', topic: 'Offline suites for pre-release testing', note: 'A/B testing LLM versions.' },
  ],
  practice: {
    title: 'Build a mini dual-layer eval',
    steps: [
      'Create a 30-case JSONL dataset with tags and must-include facts for any chatbot.',
      'Write an offline runner that compares two prompt versions pairwise and lists regressed cases.',
      'Instrument the chatbot with OpenTelemetry spans (config version, tokens, latency) exporting to the console or Phoenix.',
      'Simulate 200 "production" requests, sample 10% plus all risky ones, and score them with a faithfulness judge.',
      'Write failures to a candidates file, label three of them and add them to the offline dataset.',
    ],
    stretch: ['Add a per-topic drift alert: flag any topic whose share of traffic doubles week over week.'],
  },
};
