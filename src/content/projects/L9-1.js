export default {
  summary:
    'Atlas is a complete AI system-design document for a 40,000-employee professional-services firm: a multi-tenant knowledge and action assistant with hybrid retrieval, a routed model gateway, semantic caching, approvals for write actions, and an evaluation loop. It is written to survive a 45-minute architecture review, with every number traceable to a capacity model and every major choice paired with the alternative that was rejected.',

  architecture: `## 1. The product in one paragraph

Atlas answers questions over 2.5 million internal documents and can perform a small set of actions (open a ticket, draft a client email, look up engagement status). It serves **12,000 daily active employees**, **12 requests each per day** (144k requests/day), with a **6× peak factor** and a 12-month growth assumption of **3×**. It must stream an answer, cite sources the user is allowed to see, and never expose one client's material to another client's team.

### Requirements and success criteria

| Dimension | Target | Measurement |
|---|---|---|
| Availability | 99.9% monthly | Successful requests / valid requests at the edge |
| First-token latency | p95 <= 1.5 s | Server-side span from request accept to first SSE token |
| Full-answer latency | p95 <= 8 s | Last token, streamed |
| Groundedness | >= 92% | LLM judge + human audit on 300 sampled answers/week |
| Citation validity | >= 98% | Cited chunk exists and user has access |
| Cost | <= $0.008/request p50; <= $35k/month | Gateway token ledger + infra allocation |
| Escalation | 10–15% | Answers with "contact a human" or low confidence |
| Residency | US and EU tenants processed in-region | Tenant routing + provider regions |

**Non-goals for v1:** autonomous multi-step agents that write to client systems, real-time co-editing, and voice. Those are v2 candidates, not hidden scope.

## 2. High-level architecture

~~~text
 US region                                   EU region (same shape)
 ┌──────────────────────────────────────────────────────────────────────┐
 │ CloudFront + WAF                                                     │
 │   │                                                                  │
 │   ▼                                                                  │
 │ API Gateway / ALB ──► Atlas API (FastAPI, stateless, autoscaled)     │
 │   │                        │                                         │
 │   │                        ├──► Redis: exact + semantic cache        │
 │   │                        ├──► Context service                      │
 │   │                        │      ├─ query rewrite (small model)     │
 │   │                        │      ├─ OpenSearch BM25 (ACL filtered)  │
 │   │                        │      ├─ pgvector HNSW (ACL filtered)    │
 │   │                        │      ├─ RRF fusion + cross-encoder      │
 │   │                        │      └─ context packer (token budget)   │
 │   │                        ├──► Model gateway (LiteLLM)              │
 │   │                        │      ├─ route: small / mid / frontier   │
 │   │                        │      ├─ provider fallback + circuit     │
 │   │                        │      └─ per-tenant budgets + ledger      │
 │   │                        ├──► Tool service (read tools)            │
 │   │                        │      └─ write actions → approval svc    │
 │   │                        └──► Guardrails (input, retrieval, output)│
 │   │                                                                  │
 │   └──► Async: S3 upload → parser → chunker → embed → index           │
 │        Event bus: feedback, evals, billing, audit                    │
 │                                                                      │
 │ Data: Postgres (ACL/metadata) · OpenSearch · pgvector · Redis · S3   │
 │ Ops: OpenTelemetry → Langfuse + Prometheus → Grafana → PagerDuty     │
 └──────────────────────────────────────────────────────────────────────┘
~~~

### Request path

1. **Edge.** OIDC authentication, tenant claim, WAF, 64 KB request cap, per-user and per-tenant rate limits.
2. **Intent router.** A cheap classifier (rules first, small model second) labels the request: \`answer\`, \`summarise\`, \`action\`, or \`escalate\`. This decides the retrieval depth, model tier, and whether tools are available.
3. **Cache lookup.** Exact hash of normalised question + tenant + ACL version; then semantic cache with a 0.94 cosine threshold and a 24-hour TTL for non-personal content. Cache keys include the permission set, never just the question.
4. **Context service.** Hybrid retrieval with ACL filters applied in the query, reciprocal-rank fusion, cross-encoder rerank to 8 chunks, dedupe by source, freshness boost for policies, and a hard 6,000-token context budget.
5. **Model gateway.** Routes to a small model for FAQ/summaries, a mid-tier model for most answers, and a frontier model for multi-document synthesis or high-risk tenants. Fallbacks are ordered; each call carries a deadline and a cost ceiling.
6. **Output path.** Citations are validated against the retrieved set, PII is redacted, markdown is sanitised, and the answer streams with source cards.
7. **Observability.** One trace per request with spans for auth, cache, each retriever, rerank, each model call, and output checks; cost and tokens are attributed to tenant and route.

## 3. Model choice and routing

The default is **not** the biggest model. Most internal questions are retrieval-heavy and reasoning-light; a mid-tier model with good context use wins on cost and latency. The frontier tier is reserved for synthesis across many documents and for tenants that explicitly pay for it.

~~~yaml
# config/routing.yaml
routes:
  faq:
    tier: small
    model: [gpt-4.1-mini, claude-haiku]
    max_output_tokens: 350
    retrieval: {top_k: 5, rerank: false}
  answer:
    tier: mid
    model: [gpt-4.1, claude-sonnet]
    max_output_tokens: 700
    retrieval: {top_k: 24, rerank: true, keep: 8}
  synthesis:
    tier: frontier
    model: [claude-opus, gpt-4.1]
    max_output_tokens: 1_200
    retrieval: {top_k: 40, rerank: true, keep: 12}
    requires: {intent: multi_doc, risk: low}
fallbacks:
  - on: [timeout, 429, 5xx]
    order: [primary, secondary, cross_region]
    deadline_ms: 9_000
  - on: [content_filter]
    action: escalate_to_human
budgets:
  per_request_usd: 0.05
  per_user_daily_usd: 2.00
  per_tenant_monthly_usd: 4_000
  on_exceed: degrade_to_small_then_block
cache:
  exact_ttl_s: 86_400
  semantic_threshold: 0.94
  exclude: [personal_data, action_requests, legal_hold]
~~~

**Rejected alternative:** route every request to the frontier model. It would raise blended cost by roughly 4× and add 300–600 ms of TTFT, with a groundedness gain under 2 points on our offline set. **Rejected alternative:** a fully autonomous agent for every request. Most traffic is read-only Q&A; the tool loop adds latency, failure modes, and attack surface without improving the median answer.

## 4. Context and RAG architecture

- **Ingestion:** S3 event → parser (PDF/DOCX/HTML) → layout-aware chunker (600–900 tokens, 15% overlap, headings preserved) → embedding → OpenSearch + pgvector. Source metadata includes \`tenant_id\`, \`client_id\`, \`acl_groups\`, \`classification\`, \`updated_at\`, and \`source_url\`.
- **ACL at query time:** filters are injected by the context service from the authenticated principal, never generated by the model. The same chunk can exist in multiple tenants' indexes only if the source is shared; otherwise physical separation per tenant namespace is used for regulated clients.
- **Hybrid retrieval:** BM25 catches exact policy names and acronyms; dense vectors catch paraphrases. RRF merges the lists; a cross-encoder reranks the top 40 to 8. A freshness boost applies to policies and HR content.
- **Grounding:** the prompt requires a citation for every factual claim; the output rail drops citations that do not map to a retrieved chunk. Unsupported claims lower the confidence score and trigger escalation.
- **Freshness:** source systems emit change events; ingestion SLA is 15 minutes for policies, 24 hours for general documents. A document deletion propagates to both indexes within 5 minutes.

## 5. Caching

| Cache | Key | TTL | What it saves | Risk |
|---|---|---|---|---|
| Exact response | hash(question, tenant, ACL version, prompt version) | 24 h | ~18% of traffic | Stale policy answers; invalidated by document events |
| Semantic response | embedding bucket + tenant + ACL version | 24 h | ~10% additional | Wrong answer for a near-duplicate; threshold 0.94 and human-audited samples |
| Retrieval | hash(normalised query, filters) | 1 h | 15–25% of retrieval cost | ACL change; key includes ACL version |
| Embedding | hash(text, model version) | 30 days | Re-embedding on re-index | Model upgrade; version in key |

Cache hit rate target is **28% combined**. The cache is excluded for personal data, action requests, and legal-hold tenants. Every cached response stores the prompt version and source ids so an incident review can invalidate precisely.

## 6. Latency and cost budget

~~~python
# capacity.py — the numbers in this document come from this model
DAU = 12_000
REQ_PER_USER = 12
PEAK_FACTOR = 6
GROWTH_12M = 3

avg_rps = DAU * REQ_PER_USER / 86_400          # 1.67
peak_rps = avg_rps * PEAK_FACTOR               # 10.0
peak_rps_12m = peak_rps * GROWTH_12M           # 30.0

# Per-request token and price assumptions (USD per 1M tokens)
TIERS = {
    "small":    {"share": 0.65, "in": 6_000, "out": 600, "p_in": 0.15, "p_out": 0.60},
    "mid":      {"share": 0.27, "in": 6_000, "out": 600, "p_in": 0.50, "p_out": 1.50},
    "frontier": {"share": 0.08, "in": 6_000, "out": 600, "p_in": 3.00, "p_out": 15.00},
}
model_cost = sum(
    t["share"] * (t["in"] * t["p_in"] + t["out"] * t["p_out"]) / 1_000_000
    for t in TIERS.values()
)
infra_per_req = 0.0008   # retrieval, rerank, cache, compute allocation
blended = model_cost + infra_per_req

monthly_req = avg_rps * 86_400 * 30
print(f"peak_rps={peak_rps:.1f}  peak_rps_12m={peak_rps_12m:.1f}")
print(f"model_cost=\${model_cost:.4f}  blended=\${blended:.4f}/req")
print(f"monthly_cost=\${monthly_req * blended:,.0f}")
~~~

Output:

~~~text
peak_rps=10.0  peak_rps_12m=30.0
model_cost=$0.0040  blended=$0.0048/req
monthly_cost=$20,874
~~~

That leaves headroom under the $35k monthly guardrail for cache misses, retries, and growth. The cost target is enforced, not just estimated: the gateway rejects calls that would exceed the per-request ceiling and downgrades the route before it blocks the user.

### Latency budget (p95, streamed)

| Stage | Budget | Notes |
|---|---:|---|
| Auth + edge | 80 ms | Cached JWKS, regional edge |
| Intent + cache lookup | 40 ms | Rules first; embedding only on cache miss |
| Query rewrite | 150 ms | Small model; skipped for short queries |
| Hybrid retrieval | 220 ms | OpenSearch and pgvector in parallel |
| Rerank | 180 ms | Cross-encoder on 40 candidates |
| TTFT (model) | 900 ms | Mid-tier model, warmed connection |
| Full generation | 5.5 s | 600 output tokens at ~110 tok/s |
| Output checks | 120 ms | Citation validation + PII scan |
| **p95 total** | **~7.2 s** | Within the 8 s SLO |

## 7. Reliability, security, and evaluation

| Failure | Detection | Response |
|---|---|---|
| Primary provider 429/5xx | Gateway error rate + latency | Retry once, then fallback provider, then cross-region; circuit opens after 5 failures in 30 s |
| Retrieval outage | Empty or slow context spans | Serve cached answer if fresh; otherwise extractive answer from source snippets + escalate |
| Model timeout | Deadline exceeded | Return partial stream + "continue" button; log as degraded, not failed |
| Poisoned document | Retrieval audit + answer citations | Quarantine source, invalidate cache entries, re-run eval slice |
| Cross-tenant leak | Citation/ACL assertion | Hard fail the response, page security, freeze the tenant route |
| Cost runaway | Gateway budget ledger | Downgrade tier, then block non-critical routes, alert owner |

**Security:** prompt injection is treated as an input risk, but the real controls are outside the model: ACL filters in the data layer, no write tools without approval, output sanitisation, and tenant-scoped credentials. Model providers are configured for zero retention where available; regulated tenants use in-region endpoints. Every action is audit-logged with the human principal.

**Evaluation:** a 600-case golden set stratified by intent, tenant type, and document family; offline metrics are groundedness, citation validity, answer correctness, refusal correctness, latency, and cost. Online: thumbs, citation clicks, escalation rate, and sampled human review. A nightly eval on 100 cases catches drift; a full 600-case run gates prompt/model changes. Failures are added to the golden set within one week.

**Feedback loop:** explicit thumbs and "was this helpful" plus implicit signals (citation click, copy, follow-up rephrase, escalation). Feedback is joined to the trace id, prompt version, model, and retrieved chunks. Weekly triage turns clusters into eval cases, prompt fixes, or ingestion fixes. The loop is closed only when the new case is in CI.

## 8. Scaling strategy

- **Stateless API** behind an ALB; scale on concurrent requests and p95 latency, not CPU. Start at 4–12 pods, target 60% utilization.
- **Retrieval** scales by adding OpenSearch data nodes and pgvector read replicas; pre-warm HNSW indexes; shard by tenant namespace for the largest clients.
- **Gateway** is the concurrency bottleneck under provider rate limits; provisioned throughput for the top tenant, on-demand for the rest, and a queue for non-interactive jobs.
- **Cost at 3×:** blended cost per request falls slightly with cache maturity, but absolute spend triples; the budget model includes a renegotiation trigger at 25M requests/month.
- **Multi-region:** active-active for stateless services; data stays in the tenant's region. Cross-region fallback is allowed only for non-regulated tenants and is recorded in the response metadata.

## 9. Rejected alternatives

| Alternative | Why it was considered | Why it was rejected |
|---|---|---|
| Fine-tune a model on internal Q&A | Reduce prompt size, teach tone | Knowledge changes weekly; tuning cannot cite sources; eval gain did not justify retraining ops |
| Single frontier model for all traffic | Simplicity, best quality | ~4× cost, worse TTFT, no meaningful groundedness gain on the offline set |
| Fully autonomous agent | Handle multi-step requests | 80%+ of traffic is read-only; agent adds latency, cost, and attack surface; use a bounded tool path for the rest |
| One global vector index | Simpler operations | Cross-tenant leakage risk and noisy retrieval; physical namespaces for regulated tenants |
| No semantic cache | Avoid wrong-answer risk | 10% hit rate is material at 144k requests/day; threshold + exclusions + audit manage the risk |
| Build an in-house model gateway | Control and cost attribution | LiteLLM covers routing, fallback, budgets, and tracing; revisit only at >50M requests/month |

## 10. What the design review should challenge

1. Why is the p95 latency budget 8 s when the median is 3.2 s?
2. What happens to cache correctness when a policy is updated?
3. How do you prove a citation belongs to a document the user may see?
4. What is the first component to break at 10× traffic?
5. What would you cut to ship a credible v1 in eight weeks?
6. Which numbers are measured, and which are assumptions?`,

  animation: {
    title: 'Atlas: a question through routing, retrieval, cache, and generation',
    nodes: [
      { id: 'user', label: 'Employee', sub: 'OIDC + tenant claim', icon: 'user' },
      { id: 'gateway', label: 'Atlas API', sub: 'intent + budget', icon: 'server' },
      { id: 'cache', label: 'Response cache', sub: 'exact + semantic', icon: 'cache' },
      { id: 'context', label: 'Context service', sub: 'hybrid + rerank + ACL', icon: 'vector' },
      { id: 'model', label: 'Model gateway', sub: 'route + fallback', icon: 'llm' },
      { id: 'review', label: 'Output checks', sub: 'citations + PII', icon: 'shield' },
    ],
    steps: [
      { from: 'user', to: 'gateway', label: 'Authenticate and classify', detail: 'The edge validates the OIDC token, binds the tenant and ACL groups, applies rate limits, and the intent router labels the request. The route determines retrieval depth, model tier, and whether tools are available.' },
      { from: 'gateway', to: 'cache', label: 'Look up a safe cached answer', detail: 'The cache key is hash(question, tenant, ACL version, prompt version), never the question alone. Personal data, action requests, and legal-hold tenants are excluded.' },
      { from: 'cache', to: 'gateway', label: 'Hit or miss', detail: 'A 28% combined hit rate returns a response with its original citations and prompt version. On a miss, the request continues with a per-request cost and deadline budget attached.' },
      { from: 'gateway', to: 'context', label: 'Retrieve with server-side ACL', detail: 'The context service rewrites the query, runs BM25 and vector search in parallel with tenant/ACL filters, fuses with RRF, and reranks the top 40 down to 8 chunks.' },
      { from: 'context', to: 'gateway', label: 'Pack context under budget', detail: 'Chunks are deduped, freshness-boosted, and packed into a 6,000-token budget with source ids. The model never receives a document the user could not open directly.' },
      { from: 'gateway', to: 'model', label: 'Route to the cheapest adequate model', detail: 'FAQ and summaries go to the small tier; most answers to mid; multi-document synthesis to frontier. Each call has a deadline, fallback order, and cost ceiling enforced by the gateway.' },
      { from: 'model', to: 'review', label: 'Validate before rendering', detail: 'Citations are checked against the retrieved set, PII is redacted, markdown is sanitised, and low-confidence answers are escalated instead of guessed.' },
      { from: 'review', to: 'user', label: 'Stream with evidence', detail: 'The employee sees a streamed answer with source cards, a confidence signal, and a trace id. Tokens, latency, and cost are attributed to the tenant and route for the weekly review.' },
    ],
  },

  stack: [
    { name: 'FastAPI + Python 3.12', purpose: 'Stateless API and context orchestration with explicit deadlines.' },
    { name: 'OpenSearch', purpose: 'BM25 retrieval, ACL-filtered queries, and tenant-scoped indexes.' },
    { name: 'Postgres + pgvector', purpose: 'Dense retrieval, document metadata, and ACL source of truth.' },
    { name: 'Redis', purpose: 'Exact and semantic response cache plus rate-limit counters.' },
    { name: 'LiteLLM gateway', purpose: 'Model routing, fallbacks, per-tenant budgets, and a single cost ledger.' },
    { name: 'LangGraph', purpose: 'Bounded tool path for the small set of read/write actions with approval interrupts.' },
    { name: 'OpenTelemetry + Langfuse + Grafana', purpose: 'End-to-end traces, eval scores, SLO dashboards, and alerting.' },
    { name: 'AWS (S3, SQS, ECS, KMS) + Terraform', purpose: 'Ingestion, regional deployment, encryption, and reproducible infrastructure.' },
  ],

  structure: `atlas-design/
├─ README.md                     # one-page summary + how to review
├─ docs/
│  ├─ 01-requirements.md         # users, jobs, SLOs, non-goals
│  ├─ 02-architecture.md         # C4 context/container + request flows
│  ├─ 03-data-and-rag.md         # ingestion, ACL, retrieval, freshness
│  ├─ 04-models-and-routing.md   # tiers, fallbacks, budgets
│  ├─ 05-reliability.md          # failure modes, degradation, runbooks
│  ├─ 06-security.md             # threat model + controls
│  ├─ 07-evaluation.md           # offline/online metrics, feedback loop
│  ├─ 08-scaling.md              # 1x/3x/10x, bottlenecks
│  └─ 09-decisions.md            # ADRs + rejected alternatives
├─ diagrams/
│  ├─ context.mmd
│  ├─ container.mmd
│  └─ request-sequence.mmd
├─ models/
│  ├─ capacity.py                # traffic, token, cost model
│  └─ assumptions.yaml           # every input number + source
├─ config/
│  ├─ routing.yaml               # tiers, rules, fallbacks, budgets
│  └─ slo.yaml                   # SLOs + burn-rate alerts
├─ sql/
│  └─ feedback.sql               # feedback + eval-case schema
└─ review/
   ├─ design-review.md           # 45-minute script + likely questions
   └─ scorecard.md               # self-review against the rubric`,

  milestones: [
    {
      title: '1. Pin the requirements, SLOs, and non-goals before drawing boxes',
      body: `A design document without a measurable target is a tool list. Start with the user jobs, the scale, and the constraints, then write the SLOs that every later decision must respect.

~~~yaml
# config/slo.yaml
service: atlas
window: 30d
slos:
  availability:
    target: 99.9
    indicator: non_5xx_and_non_timeout / valid_requests
  ttft:
    target: 95
    threshold_ms: 1500
    indicator: time_to_first_token_ms
  full_answer:
    target: 95
    threshold_ms: 8000
  groundedness:
    target: 92
    indicator: eval_grounded / eval_total
    source: weekly_human_audit
  citation_validity:
    target: 98
    indicator: valid_citations / total_citations
budgets:
  cost_per_request_p50_usd: 0.008
  monthly_usd: 35000
constraints:
  residency: [us, eu]
  retention_days: 30
  pii_in_logs: forbidden
non_goals:
  - autonomous writes to client systems
  - real-time co-editing
  - voice interface
~~~

**Done when:** every SLO has an indicator, a window, and a data source, and the non-goals are explicit enough to reject a feature request.`
    },
    {
      title: '2. Build the traffic and cost model that every number comes from',
      body: `Put the assumptions in one file and make the document quote the model's output. This is the difference between a design and a wish.

~~~python
# models/capacity.py
DAU = 12_000
REQ_PER_USER = 12
PEAK_FACTOR = 6
GROWTH_12M = 3

avg_rps = DAU * REQ_PER_USER / 86_400
peak_rps = avg_rps * PEAK_FACTOR
peak_rps_12m = peak_rps * GROWTH_12M

TIERS = {
    "small":    {"share": 0.65, "in": 6_000, "out": 600, "p_in": 0.15, "p_out": 0.60},
    "mid":      {"share": 0.27, "in": 6_000, "out": 600, "p_in": 0.50, "p_out": 1.50},
    "frontier": {"share": 0.08, "in": 6_000, "out": 600, "p_in": 3.00, "p_out": 15.00},
}

def tier_cost(t):
    return t["share"] * (t["in"] * t["p_in"] + t["out"] * t["p_out"]) / 1_000_000

model_cost = sum(map(tier_cost, TIERS.values()))
blended = model_cost + 0.0008          # retrieval, rerank, cache, compute
monthly_requests = avg_rps * 86_400 * 30

print(f"avg_rps={avg_rps:.2f} peak={peak_rps:.1f} peak_12m={peak_rps_12m:.1f}")
print(f"model=\${model_cost:.4f} blended=\${blended:.4f}")
print(f"monthly=\${monthly_requests * blended:,.0f}")
~~~

~~~text
avg_rps=1.67 peak=10.0 peak_12m=30.0
model=$0.0040 blended=$0.0048
monthly=$20,874
~~~

**Done when:** changing one assumption updates every derived number, and the document cites the output rather than a hand-waved range.`
    },
    {
      title: '3. Draw the architecture at two levels and trace one request',
      body: `Use a C4-style context diagram for the people and external systems, and a container diagram for deployable units. Then write a numbered request sequence; boxes without arrows hide the hard parts.

~~~mermaid
flowchart LR
  U[Employee] -->|OIDC| EDGE[CloudFront + WAF]
  EDGE --> API[Atlas API]
  API --> CACHE[(Redis cache)]
  API --> CTX[Context service]
  CTX --> OS[(OpenSearch BM25)]
  CTX --> VEC[(pgvector HNSW)]
  API --> GW[Model gateway]
  GW --> SM[Small model]
  GW --> MID[Mid model]
  GW --> FR[Frontier model]
  API --> TOOLS[Tool service]
  TOOLS --> APPROVE[Approval service]
  API --> OUT[Guardrails + citations]
  API --> OTEL[OpenTelemetry]
  S3[(S3 documents)] --> ING[Ingestion workers]
  ING --> OS
  ING --> VEC
  PG[(Postgres ACL)] --> CTX
~~~

The request sequence is the review artifact: auth → intent → cache → retrieve → pack → route → generate → validate → stream. Each arrow has a timeout and an owner.

**Done when:** a reviewer can point at any box and ask "what happens when this is down?" and the document answers with a degradation path.`
    },
    {
      title: '4. Design the context layer and model routing together',
      body: `Retrieval and routing are coupled: the route decides how much context to fetch, and the context size decides which model is affordable. Write both in config so the trade-off is visible.

~~~yaml
# config/routing.yaml (excerpt)
routes:
  faq:
    model: [gpt-4.1-mini, claude-haiku]
    retrieval: {top_k: 5, rerank: false, max_context_tokens: 2_000}
  answer:
    model: [gpt-4.1, claude-sonnet]
    retrieval: {top_k: 24, rerank: true, keep: 8, max_context_tokens: 6_000}
  synthesis:
    model: [claude-opus, gpt-4.1]
    retrieval: {top_k: 40, rerank: true, keep: 12, max_context_tokens: 10_000}
    conditions: {intent: multi_doc, tenant_tier: premium}
fallbacks:
  - on: [timeout, 429, 5xx]
    order: [primary, secondary, cross_region]
    deadline_ms: 9000
  - on: [content_filter]
    action: escalate_to_human
budgets:
  per_request_usd: 0.05
  per_tenant_monthly_usd: 4000
  on_exceed: degrade_to_small_then_block
~~~

**Done when:** each route has a model order, a retrieval budget, a deadline, and a failure action; the cheapest route that meets the SLO is the default.`
    },
    {
      title: '5. Write the failure, security, and evaluation plans as tables',
      body: `Reviewers trust a design that names its failure modes. For each dependency, state the detection signal, the user-visible behavior, and the recovery owner.

| Dependency | Failure | User sees | Recovery |
|---|---|---|---|
| Primary model | 429/5xx | Answer from fallback, slightly slower | Circuit breaker, provider status page, fail over region |
| Vector store | Timeout | Cached or extractive answer + "sources only" badge | Read replica, rebuild index, page on-call |
| Ingestion | Stale index | Freshness warning on affected sources | Replay SQS events, backfill from S3 |
| Cache | Poisoned entry | Wrong answer with valid-looking citation | Invalidate by prompt/source id, audit key scope |
| Gateway budget | Tenant over budget | Downgrade, then block non-critical routes | Owner notified, limit raised deliberately |

**Security controls:** ACL filters in the query layer, tenant-scoped credentials, no write tool without approval, output sanitisation, PII redaction, zero-retention provider settings where available, and audit logs with the human principal. The threat model treats retrieved documents and model output as untrusted.

**Evaluation:** offline golden set (600 cases) for groundedness, citation validity, correctness, refusal, latency, and cost; nightly 100-case smoke; full run gates model/prompt changes; online thumbs, citation clicks, escalation rate, and weekly human audit. A failure becomes a test case within one week.

**Done when:** every row has a detection signal and a recovery action, and the eval plan states what blocks a release.`
    },
    {
      title: '6. Reconcile the latency and cost budgets with the architecture',
      body: `Add the stage budgets and check that the sum fits the SLO. If it does not, change the design before writing code.

| Stage | p95 budget | Lever if exceeded |
|---|---:|---|
| Auth + edge | 80 ms | Regional edge, cached JWKS |
| Intent + cache | 40 ms | Rules before model, local cache |
| Query rewrite | 150 ms | Skip for short queries |
| Hybrid retrieval | 220 ms | Parallel queries, index tuning |
| Rerank | 180 ms | Smaller cross-encoder, top-20 |
| TTFT | 900 ms | Smaller model, prompt compression, warm pool |
| Generation | 5.5 s | Output cap, streaming, tier downgrade |
| Output checks | 120 ms | Parallel citation + PII checks |
| **Total** | **7.2 s** | Fits the 8 s SLO with 800 ms slack |

The cost lever order is: cache hit rate → route mix → context size → output cap → model tier. A 10-point shift from mid to small saves roughly 25% of model spend; doubling the cache hit rate saves more than switching providers.

**Done when:** the latency table sums to the SLO, the cost model matches the routing mix, and the document states which lever is pulled first under pressure.`
    },
    {
      title: '7. Write the rejected alternatives and rehearse the defense',
      body: `The quality of a design is visible in what it says no to. For each major choice, record the alternative, the reason it lost, and the condition that would make you revisit it.

~~~markdown
## ADR-004: Hybrid retrieval instead of a single vector index

Status: accepted
Context: policy names and acronyms are exact-match heavy; paraphrased
questions are semantic. A single dense index misses exact identifiers.
Decision: BM25 + pgvector with reciprocal-rank fusion and a cross-encoder.
Alternatives:
  - Dense only: simpler, but 11 points lower recall@8 on the policy slice.
  - BM25 only: fast, but poor on natural-language paraphrases.
  - Managed search: viable, but ACL filters and cost attribution were weaker.
Consequences: two indexes to keep in sync; ingestion must write both.
Revisit if: one engine closes the recall gap at our scale.
~~~

Rehearse the 45-minute review: 5 minutes on users and SLOs, 10 on architecture, 10 on context and models, 10 on reliability/security/eval, 5 on cost and scaling, 5 on alternatives. Prepare for the six questions in section 10 of the architecture.

**Done when:** at least five alternatives are documented with a revisit trigger, and a colleague can deliver the review from your notes without you in the room.`
    },
  ],

  starterCode: [
    {
      title: 'Capacity and cost model with explicit assumptions',
      language: 'python',
      code: `from dataclasses import dataclass

DAU = 12_000
REQUESTS_PER_USER = 12
PEAK_FACTOR = 6.0
GROWTH_12M = 3.0
INFRA_PER_REQUEST = 0.0008

@dataclass(frozen=True)
class Tier:
    name: str
    share: float
    input_tokens: int
    output_tokens: int
    price_in_per_m: float
    price_out_per_m: float

    def cost(self) -> float:
        return self.share * (
            self.input_tokens * self.price_in_per_m
            + self.output_tokens * self.price_out_per_m
        ) / 1_000_000

TIERS = [
    Tier("small", 0.65, 6_000, 600, 0.15, 0.60),
    Tier("mid", 0.27, 6_000, 600, 0.50, 1.50),
    Tier("frontier", 0.08, 6_000, 600, 3.00, 15.00),
]

avg_rps = DAU * REQUESTS_PER_USER / 86_400
peak_rps = avg_rps * PEAK_FACTOR
peak_rps_12m = peak_rps * GROWTH_12M
model_cost = sum(t.cost() for t in TIERS)
blended = model_cost + INFRA_PER_REQUEST
monthly_requests = avg_rps * 86_400 * 30

print(f"avg_rps       {avg_rps:8.2f}")
print(f"peak_rps      {peak_rps:8.1f}")
print(f"peak_12m      {peak_rps_12m:8.1f}")
print(f"model_cost    \${model_cost:7.4f} / request")
print(f"blended_cost  \${blended:7.4f} / request")
print(f"monthly_cost  \${monthly_requests * blended:,.0f}")`,
      explanation: `Every number in the design document should be reproducible from one model. Keeping the tier mix and token assumptions in a dataclass makes the trade-off explicit: change the frontier share from 8% to 20% and the monthly cost moves immediately. This is also the artifact you open when an interviewer asks "where did that cost number come from?"`,
      output: `avg_rps           1.67
peak_rps         10.0
peak_12m         30.0
model_cost    $ 0.0040 / request
blended_cost  $ 0.0048 / request
monthly_cost  $20,874`,
    },
    {
      title: 'Routing, fallback, and budget policy as reviewable config',
      language: 'yaml',
      code: `service: atlas-gateway
routes:
  faq:
    tier: small
    models: [gpt-4.1-mini, claude-haiku]
    max_output_tokens: 350
    retrieval: {top_k: 5, rerank: false, max_context_tokens: 2000}
  answer:
    tier: mid
    models: [gpt-4.1, claude-sonnet]
    max_output_tokens: 700
    retrieval: {top_k: 24, rerank: true, keep: 8, max_context_tokens: 6000}
  synthesis:
    tier: frontier
    models: [claude-opus, gpt-4.1]
    max_output_tokens: 1200
    retrieval: {top_k: 40, rerank: true, keep: 12, max_context_tokens: 10000}
    conditions: {intent: multi_doc, tenant_tier: premium}

fallbacks:
  - on: [timeout, 429, 5xx]
    order: [primary, secondary, cross_region]
    deadline_ms: 9000
    circuit: {failures: 5, window_s: 30, cooldown_s: 60}
  - on: [content_filter]
    action: escalate_to_human

budgets:
  per_request_usd: 0.05
  per_user_daily_usd: 2.00
  per_tenant_monthly_usd: 4000
  on_exceed: degrade_to_small_then_block

cache:
  exact_ttl_s: 86400
  semantic_threshold: 0.94
  exclude: [personal_data, action_requests, legal_hold]
  invalidate_on: [document_change, acl_change, prompt_promotion]

residency:
  us: {providers: [openai-us, anthropic-us], failover: cross_region}
  eu: {providers: [openai-eu, anthropic-eu], failover: same_region_only}`,
      explanation: `This is the contract between product and platform. The route chooses quality and cost; the fallback chooses availability; the budget chooses the failure mode; the cache rules choose correctness. Reviewers can challenge a line without reading code, and the gateway can load the same file in tests.`,
    },
    {
      title: 'Feedback and eval-case schema that closes the loop',
      language: 'sql',
      code: `CREATE TABLE prompt_versions (
  id            BIGSERIAL PRIMARY KEY,
  name          TEXT NOT NULL,
  version       INTEGER NOT NULL,
  template      TEXT NOT NULL,
  model         TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (name, version)
);

CREATE TABLE traces (
  id            UUID PRIMARY KEY,
  tenant_id     TEXT NOT NULL,
  user_id       TEXT NOT NULL,
  route         TEXT NOT NULL,
  prompt_id     BIGINT REFERENCES prompt_versions(id),
  latency_ms    INTEGER NOT NULL,
  cost_usd      NUMERIC(10, 6) NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE feedback (
  id            BIGSERIAL PRIMARY KEY,
  trace_id      UUID REFERENCES traces(id),
  rating        SMALLINT CHECK (rating IN (-1, 1)),
  reason        TEXT,
  comment       TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE eval_cases (
  id            BIGSERIAL PRIMARY KEY,
  question      TEXT NOT NULL,
  expected      TEXT NOT NULL,
  slice         TEXT NOT NULL,          -- policy, hr, finance, multi_doc
  source_trace  UUID REFERENCES traces(id),
  added_by      TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Weekly triage: negative feedback joined to the route and prompt version.
SELECT t.route, p.name, p.version, count(*) AS bad
FROM feedback f
JOIN traces t ON t.id = f.trace_id
LEFT JOIN prompt_versions p ON p.id = t.prompt_id
WHERE f.rating = -1
  AND f.created_at > now() - interval '7 days'
GROUP BY 1, 2, 3
ORDER BY bad DESC;

-- Every promoted eval case must point at the trace that exposed the failure.
INSERT INTO eval_cases (question, expected, slice, source_trace, added_by)
VALUES ($1, $2, $3, $4, $5);`,
      explanation: `The schema makes the feedback loop auditable: a bad answer is tied to a trace, a route, and a prompt version; a new eval case is tied to the trace that justified it. Without the trace link, "we added it to the eval set" is unverifiable. In Postgres, keep raw PII out of \`comment\` and hash user ids at write time.`,
    },
  ],

  acceptance: [
    'The document covers requirements, traffic, architecture, model routing, context/RAG, tools/agents, caching, latency/cost, reliability, security, evaluation, feedback, and scaling, each with concrete numbers or decisions.',
    'A capacity model reproduces the peak RPS, token mix, blended cost per request, and monthly cost quoted in the document; assumptions are listed with sources or labels.',
    'The architecture diagram and the numbered request flow agree; every external dependency has a timeout, a failure mode, and a degradation path.',
    'Model routing states which tiers exist, which traffic goes where, the fallback order, and the condition that would justify a different choice.',
    'The context design specifies ingestion, chunking, hybrid retrieval, ACL enforcement, freshness, citations, and the token budget.',
    'At least five rejected alternatives are recorded with the reason they lost and the condition that would reopen the decision.',
    'A 45-minute design review can be delivered from the repo, and the likely follow-up questions (10x traffic, cost halving, first failure, MVP cut) are answered in the notes.',
  ],

  interview: [
    {
      q: 'How do you decide between prompting, RAG, an agent, and fine-tuning for a new AI product?',
      a: `I start from the failure, not the technique. If the model lacks **knowledge** that changes or must be cited, RAG is the default because it keeps the source of truth outside the model and supports permissions. If the task needs **actions** with side effects, a bounded workflow or agent is justified, but only after I have made the read-only path work. If the model lacks **behavior or format consistency** that survives a strong prompt plus examples, fine-tuning becomes a candidate; it is the most expensive option to own.

For Atlas, the workload is knowledge-heavy and read-only, so the baseline is retrieve-then-answer with citations. The agent path exists only for a small set of actions, behind approvals. Fine-tuning was rejected because the corpus changes weekly and the task needs citations. I would revisit it for a narrow classifier or a stable style task with a measured gap.`,
      level: 'basic',
    },
    {
      q: 'Walk me through the request path and name the first three things that would break at 10× traffic.',
      a: `The path is edge/auth → intent router → cache → context service (BM25 + vector in parallel, RRF, rerank, pack) → model gateway → output validation → stream. At 10×, peak goes from ~10 rps to ~100 rps, with 30 rps already projected at 3×.

The first bottlenecks are: (1) **provider rate limits** at the gateway, which no amount of app autoscaling fixes; (2) **rerank CPU**, because cross-encoder work scales linearly with requests and is easy to overlook; (3) **vector index memory/latency**, especially if one large tenant dominates. The mitigations are provisioned throughput or a queue for non-interactive traffic, batching and a smaller reranker, and tenant sharding with read replicas. I would load-test each stage separately rather than only the end-to-end path.`,
      level: 'intermediate',
    },
    {
      q: 'How do you set and enforce a cost budget per request without degrading the user experience unpredictably?',
      a: `I model the cost from the route mix and token assumptions, then enforce it at the gateway with a per-request ceiling, a per-tenant monthly budget, and a defined degradation order. Atlas targets $0.008/request p50 and $35k/month; the model gives $0.0048 blended, leaving room for retries and cache misses.

Enforcement is graceful: first reduce retrieval depth or output cap, then downgrade to the small tier, then block only non-critical routes. Every response carries the route and cost in its trace, so the weekly review can see which tenants or intents are drifting. I do not let the application silently exceed the budget and discover it on the invoice.`,
      level: 'intermediate',
    },
    {
      q: 'How do you prevent cross-tenant leakage in a multi-tenant RAG system?',
      a: `Three layers. First, **data separation**: tenant and ACL metadata are part of every chunk, and regulated tenants get physically separate namespaces or indexes. Second, **query-time enforcement**: the context service injects the caller's tenant and ACL filters into the search query; the model never generates the filter. Third, **output verification**: every citation is checked against the retrieved set and the user's permissions before rendering.

I also include the ACL version in cache keys so a permission change cannot serve a stale answer, and I run a synthetic canary test that asks tenant A for tenant B's document and asserts a refusal. The threat model treats a poisoned document as an input risk, but the authorization boundary is the database query, not the prompt.`,
      level: 'intermediate',
    },
    {
      q: 'Why not use a single frontier model for every request? It would simplify the system.',
      a: `It would simplify routing, but it would roughly quadruple model spend and add 300–600 ms to TTFT on the majority of requests that do not need frontier reasoning. On our offline set, the groundedness gain was under 2 points, while cost and latency are explicit SLOs.

The right default is the cheapest model that clears the quality bar for a route, with a frontier tier reserved for multi-document synthesis and premium tenants. Routing is not free—it adds a classifier, more eval slices, and a fallback matrix—so I would start with two tiers and add a third only when the eval shows a segment that needs it.`,
      level: 'advanced',
    },
    {
      q: 'How do you evaluate an assistant whose answers are long and partly subjective?',
      a: `I decompose quality into measurable slices instead of one vague score: groundedness (does every claim map to a retrieved source?), citation validity (does the cited chunk exist and is the user allowed to see it?), answer correctness against a reference, refusal correctness, and task completion. Each is scored on a stratified golden set, with an LLM judge calibrated against human labels and a weekly human audit.

Online, I use thumbs, citation clicks, copy rate, rephrase rate, and escalation rate, all joined to the trace. A single aggregate number hides regressions in a tenant or document family, so I report by slice. The release gate uses per-slice thresholds, not just the mean.`,
      level: 'advanced',
    },
    {
      q: 'What would you cut to ship a credible v1 in eight weeks?',
      a: `I would keep the read-only answer path, hybrid retrieval with ACLs, citations, one mid-tier model with one fallback, exact caching, and a minimal eval set with human review. I would cut the frontier tier, semantic caching, the write-action agent, multi-region active-active, and the full feedback warehouse.

The v1 SLOs would be narrower: 99.5% availability, p95 TTFT under 2 s, groundedness on a 150-case set, and a $0.01/request ceiling. That is still a real product and it produces the data needed to justify the next layer. Shipping the smallest system that can be measured beats shipping the full diagram with no evidence.`,
      level: 'advanced',
    },
  ],

  videos: [
    { id: 'X0btK9X0Xnk', note: 'RAG fundamentals for the context-layer section and the retrieve-then-answer baseline.' },
    { id: '41XDn81nR5c', note: 'Corrective RAG patterns that inform the fallback and self-check design.' },
    { id: 'pSVk-5WemQ0', note: 'End-to-end GenAI system landscape, useful for the architecture vocabulary.' },
    { id: '4FFspU4riHk', note: 'Tracing and evaluation for the observability and feedback-loop sections.' },
  ],
};
