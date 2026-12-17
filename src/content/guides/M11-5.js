export default {
  summary:
    'Capacity on a managed platform is a quota you negotiate, not a dial you turn. Read RPM/TPM quotas per model and region, choose on-demand or provisioned throughput, absorb bursts with queues and batch endpoints, model cost per request end to end, attribute spend per team or tenant, and catch runaway agents with budgets before the invoice does.',
  difficulty: 'advanced',
  estMinutes: 100,
  whyInterviewersAsk: [
    'Throttling (429 / ThrottlingException) is the most common production incident on managed platforms.',
    '"How much will this cost per month?" is a standard system-design follow-up; they want a formula, not a guess.',
    'Provisioned throughput vs on-demand vs self-hosting is a classic break-even question.',
    'Runaway agent loops burning thousands of dollars overnight are a real story; interviewers ask how you would have caught it.',
  ],
  keyTerms: [
    { term: 'RPM / TPM', definition: 'Requests per minute and tokens per minute: the two quota dimensions almost every platform enforces, per model, per region, per account or deployment.' },
    { term: 'On-demand', definition: 'Pay per token with shared capacity and default quotas; no commitment, but you can be throttled when the region is busy.' },
    { term: 'Provisioned throughput', definition: 'Reserved model capacity billed per hour (Bedrock model units, Vertex GSUs, Azure PTUs), usually with a term commitment, giving predictable throughput and latency.' },
    { term: 'Batch inference', definition: 'Submit a file of requests and get results within hours, typically at about half the on-demand price, without consuming real-time quota.' },
    { term: 'Backpressure', definition: 'Signalling upstream to slow down (queue, reject with 429, shed load) instead of passing an overload straight to the model provider.' },
    { term: 'Application inference profile', definition: 'A Bedrock profile you create from a model with your own tags, so usage is attributable per team, feature or tenant in Cost Explorer.' },
    { term: 'Cost per request', definition: 'Everything one user request costs: LLM input and output tokens (all calls, including retries and agent steps), embeddings, reranking, vector search, guardrails and other managed calls.' },
    { term: 'Break-even volume', definition: 'The monthly volume at which a committed or self-hosted option becomes cheaper than paying per token.' },
  ],
  concept: {
    analogy:
      'A taxi app vs a leased car vs owning a fleet. Taxis (**on-demand**) cost per kilometre, are always available until it rains and everyone wants one (**throttling**). A lease (**provisioned throughput**) costs the same every month whether you drive or not, but is always in your driveway. Owning a fleet (**self-hosting**) is cheapest per kilometre only if the cars are on the road most of the day. And whichever you choose, the city caps how many cars you may have (**quotas**) and you must apply to get more.',
    plain:
      'Every platform limits how much you can send per minute. Default limits are often low for new accounts and newer models, and they differ by region. If your traffic spikes, the platform will not absorb it; it will reject requests. So you smooth traffic with queues, send non-urgent work to batch endpoints, and ask for higher quotas with evidence. On cost, you add up every token and every managed call one user request triggers, label it by team, and set alerts that fire within hours, not at month end.',
    precise:
      'Quotas are enforced per (account/project/resource, region, model) on dimensions such as RPM, TPM (sometimes counting `max_tokens` reservation, not just actual output), concurrent requests and, for batch, jobs and records. On-demand capacity is shared and can return throttling even below your quota during regional contention. **Provisioned** capacity reserves throughput units for a term (Bedrock: model units, 1- or 6-month commitments or no-commitment for some custom models; Vertex: generative scale units with dynamic shared quota for overflow; Azure: PTUs as hourly, monthly or yearly reservations) and is billed per hour regardless of use. Cost per request = Σ over model calls (input_tokens × p_in + cached_tokens × p_cache + output_tokens × p_out) + embeddings + retrieval + reranking + guardrail units + other managed components, × (1 + retry rate).',
    internals: [
      {
        heading: '1. Reading the quota model',
        body:
          '| Platform | Where to look | Dimensions | Notes |\n|---|---|---|---|\n| Bedrock | Service Quotas console / API (`servicequotas`) | RPM and TPM per model per region, separate for cross-region profiles; batch job limits | Many quotas are adjustable by request; new accounts start lower |\n| Vertex AI | Quotas page; Gemini uses dynamic shared quota | Per-model per-region RPM/TPM for partner models; DSQ for Gemini; Provisioned Throughput in GSUs | 429 `RESOURCE_EXHAUSTED` when shared capacity is busy |\n| Azure AI Foundry | Quota per subscription per region per model, assigned to deployments | TPM assigned to a deployment; RPM derived (about 6 RPM per 1,000 TPM) | Rate limit counts estimated tokens including `max_tokens` |\n\nPractical rule: set `max_tokens` close to what you actually need, because some platforms reserve it against TPM at request time.',
      },
      {
        heading: '2. On-demand vs provisioned throughput',
        body:
          '**On-demand:** no commitment, linear cost, best for variable or low traffic, exposed to throttling. **Provisioned:** fixed hourly cost for guaranteed throughput, needed for some custom/fine-tuned models, wins when utilisation is high and steady, and gives a different (dedicated) rate-limit envelope. The decision is a utilisation question: if provisioned capacity would sit idle at night and weekends, on-demand plus queues may be cheaper even at high daytime peaks.',
      },
      {
        heading: '3. Planning for burst traffic',
        body:
          '1. **Classify traffic:** interactive (seconds), near-real-time (minutes), offline (hours).\n2. **Interactive:** client-side rate limiter sized below quota, bounded concurrency, retries with jittered backoff, graceful degradation (smaller model, cached answer, "busy, try again").\n3. **Near-real-time:** a queue (SQS, Pub/Sub, Service Bus) with workers whose concurrency is the throttle; the queue absorbs the spike.\n4. **Offline:** batch endpoints (Bedrock batch inference, Vertex batch prediction, Azure Global Batch) at roughly half price and outside real-time quota.\n5. **Spread load:** cross-region profiles or multiple deployments/regions behind a gateway, where residency allows.',
      },
      {
        heading: '4. Defending a quota increase',
        body:
          'A quota increase is an approval process. Bring evidence: current p50/p95 RPM and TPM from your own metrics, observed throttling rate, expected growth with dates (launch, onboarding a customer), average input/output tokens per request, the business impact, and what you have already done (caching, batching, right-sized `max_tokens`). Request per model and per region, early, because approvals can take days, and for large jumps the account team will point you toward provisioned throughput.',
      },
      {
        heading: '5. Attributing spend and catching runaways',
        body:
          'A shared API key gives one number. Platforms give you better: Bedrock **application inference profiles** with cost-allocation tags, Vertex **request labels** in billing export, Azure **separate deployments/resources with tags**. Billing data lags by hours, so add an **in-app meter**: compute cost per call from the usage block, emit it as a metric with team/tenant/feature dimensions, enforce per-run budgets for agents, and alert on rate of spend. Then cloud budgets (AWS Budgets, GCP budgets with Pub/Sub, Azure Cost Management) act as a second net.',
      },
    ],
  },
  animations: [
    {
      title: 'Absorbing a traffic burst without 429s reaching users',
      nodes: [
        { id: 'users', label: 'Traffic spike', sub: '10x normal', icon: 'user' },
        { id: 'api', label: 'API', sub: 'rate limiter', icon: 'server' },
        { id: 'queue', label: 'Queue', sub: 'SQS', icon: 'queue' },
        { id: 'workers', label: 'Workers', sub: 'bounded concurrency', icon: 'container' },
        { id: 'model', label: 'Bedrock', sub: 'TPM quota', icon: 'llm' },
        { id: 'batch', label: 'Batch job', sub: '~50% price', icon: 'doc' },
      ],
      steps: [
        { from: 'users', to: 'api', label: 'Burst of requests', detail: 'A marketing email lands and traffic jumps 10x in five minutes.' },
        { from: 'api', to: 'api', label: 'Classify & limit', detail: 'Interactive chat goes through a token bucket sized at about 80% of quota; non-urgent summarisation is accepted but queued.' },
        { from: 'api', to: 'queue', label: 'Enqueue near-real-time work', detail: 'The queue absorbs the spike; users see "processing" instead of an error.' },
        { from: 'queue', to: 'workers', label: 'Pull at a steady rate', detail: 'Worker concurrency is the throttle. Doubling workers would only produce more ThrottlingExceptions.' },
        { from: 'workers', to: 'model', label: 'Converse with backoff', detail: 'On ThrottlingException workers back off with jitter; adaptive retry mode in botocore also slows the client down.' },
        { from: 'api', to: 'batch', label: 'Offline work to batch', detail: 'Nightly re-summarisation of documents is submitted as a batch job, outside real-time quota and at about half the price.' },
        { from: 'model', to: 'api', label: 'Metrics feed capacity plan', detail: 'Observed TPM, throttle rate and queue depth become the evidence for a quota increase or provisioned throughput.' },
      ],
    },
    {
      title: 'Catching a runaway agent loop',
      nodes: [
        { id: 'agent', label: 'Agent run', icon: 'agent' },
        { id: 'meter', label: 'Cost meter', sub: 'per run & tenant', icon: 'chart' },
        { id: 'model', label: 'Model', icon: 'llm' },
        { id: 'alert', label: 'Alert / kill', icon: 'shield' },
      ],
      steps: [
        { from: 'agent', to: 'model', label: 'Step N tool call', detail: 'A bug makes the agent retry the same failing tool forever, each step re-sending a growing context.' },
        { from: 'model', to: 'meter', label: 'usage tokens', detail: 'Every response\'s usage is converted to dollars and added to the run total and the tenant\'s hourly total.' },
        { from: 'meter', to: 'meter', label: 'Run budget exceeded', detail: 'The run passes its $0.50 budget or its 25-step limit.' },
        { from: 'meter', to: 'agent', label: 'Stop the run', detail: 'The meter raises an exception; the agent returns a graceful failure and logs the trace for debugging.' },
        { from: 'meter', to: 'alert', label: 'Spend-rate alarm', detail: 'Tenant spend per hour crosses 3x baseline: page the on-call within minutes, long before the cloud budget email arrives.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Stay under quota: rate limiter, bounded concurrency, adaptive retries',
      language: 'python',
      code: `# uv add boto3
import asyncio
import time

import boto3
from botocore.config import Config

# Adaptive mode adds client-side rate limiting on top of exponential backoff
brt = boto3.client(
    "bedrock-runtime",
    region_name="us-east-1",
    config=Config(retries={"max_attempts": 6, "mode": "adaptive"}, read_timeout=60),
)
MODEL = "us.anthropic.claude-3-5-haiku-20241022-v1:0"

class TokenBucket:
    """Allow ~tpm tokens per minute across all workers in this process."""
    def __init__(self, tpm: int):
        self.capacity = tpm
        self.tokens = tpm
        self.rate = tpm / 60.0
        self.updated = time.monotonic()
        self.lock = asyncio.Lock()

    async def take(self, n: int) -> None:
        async with self.lock:
            while True:
                now = time.monotonic()
                self.tokens = min(self.capacity, self.tokens + (now - self.updated) * self.rate)
                self.updated = now
                if self.tokens >= n:
                    self.tokens -= n
                    return
                await asyncio.sleep((n - self.tokens) / self.rate)

bucket = TokenBucket(tpm=int(200_000 * 0.8))   # 80% of the account quota
sem = asyncio.Semaphore(8)                      # max in-flight requests

async def ask(q: str, max_tokens: int = 300) -> dict:
    est = len(q) // 4 + max_tokens               # rough estimate incl. reserved output
    await bucket.take(est)
    async with sem:
        r = await asyncio.to_thread(
            brt.converse, modelId=MODEL,
            messages=[{"role": "user", "content": [{"text": q}]}],
            inferenceConfig={"maxTokens": max_tokens},
        )
    return r["usage"]

async def main():
    usages = await asyncio.gather(*(ask(f"Summarise ticket #{i} in one line.") for i in range(50)))
    print("calls:", len(usages), "tokens:", sum(u["totalTokens"] for u in usages))

asyncio.run(main())`,
      explanation:
        'Three layers: a **token bucket** keeps you below about 80% of TPM, a **semaphore** bounds concurrency, and botocore **adaptive retries** back off on `ThrottlingException`. The estimate includes `max_tokens` because some platforms count reserved output against TPM. With several replicas, move the bucket to Redis or a gateway so the limit is global, not per process.',
      output: 'calls: 50 tokens: 7350',
    },
    {
      title: 'Cost per request end to end, and which pricing model wins',
      language: 'python',
      code: `# Illustrative prices; replace with your region's pricing pages.
PRICE = {
    "llm_in": 0.80 / 1e6, "llm_out": 4.00 / 1e6,       # per token, on-demand
    "embed": 0.02 / 1e6,                                # per token
    "rerank": 1.00 / 1000,                              # per query
    "guardrail": 0.15 / 1000,                           # per 1k text units (approx per call)
}

def cost_per_request(calls, embed_tokens=30, rerank=True, guardrail_calls=2, retry_rate=0.03):
    llm = sum(c["in"] * PRICE["llm_in"] + c["out"] * PRICE["llm_out"] for c in calls)
    other = embed_tokens * PRICE["embed"] + (PRICE["rerank"] if rerank else 0) \\
        + guardrail_calls * PRICE["guardrail"]
    return (llm + other) * (1 + retry_rate)

# A RAG request: 1 query-rewrite call + 1 answer call with 6 chunks of context
rag = [{"in": 250, "out": 40}, {"in": 3200, "out": 350}]
c = cost_per_request(rag)
print(f"cost/request = \${c:.5f}  ->  \${c * 1000:.2f} per 1k requests")

def monthly(requests_per_month, c_req, provisioned_per_hour=None, gpu_per_hour=None, gpus=0):
    on_demand = requests_per_month * c_req
    prov = provisioned_per_hour * 730 if provisioned_per_hour else None
    self_host = gpu_per_hour * 730 * gpus if gpu_per_hour else None
    return on_demand, prov, self_host

for volume in [100_000, 1_000_000, 10_000_000]:
    od, prov, sh = monthly(volume, c, provisioned_per_hour=40.0, gpu_per_hour=4.0, gpus=4)
    best = min([("on-demand", od), ("provisioned", prov), ("self-host", sh)], key=lambda x: x[1])
    print(f"{volume:>10,} req/mo  on-demand \${od:>9,.0f}  provisioned \${prov:>7,.0f}  "
          f"self-host \${sh:>7,.0f}  -> {best[0]}")`,
      explanation:
        'Two lessons. First, **one user request is several billable events**: two LLM calls, an embedding, a rerank, guardrail checks and retries. Second, the winner depends on volume: on-demand is linear, provisioned and self-hosted are flat (until you need more units). Self-hosting also needs the capacity to actually serve 10M requests, plus engineers, so treat the flat line as a floor. Always run this with **your** traffic, not the pricing page example.',
      output: 'cost/request = $0.00579  ->  $5.79 per 1k requests\n   100,000 req/mo  on-demand $      579  provisioned $ 29,200  self-host $ 11,680  -> on-demand\n 1,000,000 req/mo  on-demand $    5,789  provisioned $ 29,200  self-host $ 11,680  -> on-demand\n10,000,000 req/mo  on-demand $   57,892  provisioned $ 29,200  self-host $ 11,680  -> self-host',
    },
    {
      title: 'Attribute spend per team with an application inference profile',
      language: 'python',
      code: `import boto3

bedrock = boto3.client("bedrock", region_name="us-east-1")
brt = boto3.client("bedrock-runtime", region_name="us-east-1")

profile = bedrock.create_inference_profile(
    inferenceProfileName="support-bot-haiku",
    modelSource={"copyFrom": "arn:aws:bedrock:us-east-1::foundation-model/anthropic.claude-3-haiku-20240307-v1:0"},
    tags=[{"key": "team", "value": "support"}, {"key": "feature", "value": "faq-bot"}],
)
arn = profile["inferenceProfileArn"]

# Invoke through the profile: usage is billed and tagged under it
r = brt.converse(modelId=arn, messages=[{"role": "user", "content": [{"text": "Hi"}]}])
print(arn.split("/")[-1], r["usage"])`,
      explanation:
        'Create one application inference profile per team, feature or tenant and give each workload IAM permission only on its own profile ARN. After activating the tags as **cost allocation tags** in Billing, Cost Explorer groups Bedrock spend by `team` and `feature`. On Vertex, pass `labels` on requests; on Azure, give each team its own deployment or resource and tag it.',
      output: "abc123exampleprofile {'inputTokens': 8, 'outputTokens': 12, 'totalTokens': 20}",
    },
    {
      title: 'Budget alerts: in-app run budget plus a cloud budget',
      language: 'bash',
      code: `# 1) Cloud budget on tagged spend (second safety net; billing data lags by hours)
cat > budget.json <<'EOF'
{
  "BudgetName": "support-genai-monthly",
  "BudgetLimit": {"Amount": "800", "Unit": "USD"},
  "TimeUnit": "MONTHLY",
  "BudgetType": "COST",
  "CostFilters": {"TagKeyValue": ["user:team$support"]}
}
EOF
cat > notify.json <<'EOF'
[
  {"Notification": {"NotificationType": "ACTUAL", "ComparisonOperator": "GREATER_THAN",
                    "Threshold": 50, "ThresholdType": "PERCENTAGE"},
   "Subscribers": [{"SubscriptionType": "EMAIL", "Address": "genai-oncall@example.com"}]},
  {"Notification": {"NotificationType": "FORECASTED", "ComparisonOperator": "GREATER_THAN",
                    "Threshold": 100, "ThresholdType": "PERCENTAGE"},
   "Subscribers": [{"SubscriptionType": "EMAIL", "Address": "genai-oncall@example.com"}]}
]
EOF
aws budgets create-budget --account-id 123456789012 \\
  --budget file://budget.json --notifications-with-subscribers file://notify.json

# 2) The fast net lives in your code: per-run budgets for agents (pseudo-config)
#    MAX_RUN_USD=0.50  MAX_STEPS=25  ALERT_IF_TENANT_USD_PER_HOUR > 3x 7-day baseline`,
      explanation:
        'Cloud budgets catch slow drift and forecast overruns, but billing data can lag by many hours, which is too slow for an agent looping overnight. The **fast net** is your own meter: convert each response\'s usage to cost, stop a run when it exceeds its budget or step limit, and alarm on spend *rate* per tenant. Use both. Also enable AWS Cost Anomaly Detection (or the GCP/Azure equivalents) for unexpected patterns.',
    },
  ],
  gotchas: [
    { title: 'Scaling workers to fix throttling', body: 'More workers send more requests into the same quota and increase throttling. Throughput is bounded by quota; fix it with rate limiting, batching, caching or a quota increase.' },
    { title: 'max_tokens counts against TPM', body: 'Some platforms (Azure explicitly, and others in estimation) reserve `max_tokens` at request time. Setting `max_tokens=4096` for 200-token answers can cut effective throughput many times over.' },
    { title: 'Third-party model billing lines', body: 'On AWS, some partner models appear in billing under Marketplace product names rather than only "Amazon Bedrock". A budget filtered by service name can miss them; filter by cost-allocation tags or check the line items.' },
    { title: 'Provisioned capacity is billed while idle', body: 'Provisioned throughput costs the same at 3 a.m. Calculate on real utilisation across the week, not the daytime peak.' },
    { title: 'Forgetting non-LLM costs', body: 'Embeddings, reranking, knowledge-base storage (e.g. a vector store that bills per hour even when idle), guardrail text units and endpoint hours can rival token spend at small scale.' },
  ],
  productionReality:
    '**Typical failures:** a launch day where default quotas throttle 30% of requests; a fine-tuned model that needs provisioned throughput nobody budgeted; a managed vector store billing a minimum even while empty; an agent retry loop spending a month\'s budget overnight; cost dashboards that cannot tell which team caused a spike because everyone shared one deployment.\n\n**How to diagnose:** graph RPM, TPM, throttle rate, queue depth and p95 latency per model and region; compare with quotas from Service Quotas / quota pages; emit cost per request with team, tenant and feature dimensions; set alarms on spend rate and on throttle rate above a few percent.',
  tradeoffs: [
    { option: 'On-demand', pros: 'No commitment, linear cost, instant start', cons: 'Throttling under contention, low defaults, quota requests', useWhen: 'Variable or growing traffic, early stages' },
    { option: 'Provisioned throughput', pros: 'Predictable throughput and latency, required for some custom models', cons: 'Hourly cost even when idle, term commitments', useWhen: 'High steady utilisation or strict latency SLOs' },
    { option: 'Batch endpoints', pros: 'About half price, outside real-time quota', cons: 'Hours of latency, job management', useWhen: 'Offline enrichment, evals, backfills' },
    { option: 'Self-hosted open weights', pros: 'Lowest marginal cost at high utilisation', cons: 'Capacity planning, ops, idle GPUs', useWhen: 'Very high steady volume with an open model that passes evals' },
  ],
  interview: [
    { level: 'basic', q: 'What are RPM and TPM quotas and why do both exist?', a: 'Requests per minute caps call rate; tokens per minute caps the compute you consume. A few huge prompts can exhaust TPM while RPM is low, and many tiny calls can hit RPM first. Platforms enforce both per model and region (and per deployment in Azure).' },
    { level: 'intermediate', q: 'Your app gets ThrottlingException at 40% of the documented quota. Why?', a: 'Possible reasons: on-demand shared capacity is contended in that region (throttling can happen below quota); `max_tokens` reservation counting against TPM; bursts within the minute exceeding the per-second smoothing; quota differing between the regional model and the cross-region profile; or retries amplifying load. Check metrics at second granularity, right-size `max_tokens`, add a rate limiter and jittered backoff, and consider cross-region profiles or provisioned capacity.' },
    { level: 'intermediate', q: 'How do you handle a 10x traffic spike on a managed model?', a: 'Separate traffic classes. Interactive requests go through a rate limiter below quota with graceful degradation (smaller model, cached answers, a "busy" response). Near-real-time work goes onto a queue whose worker concurrency is the throttle. Offline work goes to batch endpoints. Where residency allows, spread load across regions or deployments behind a gateway. And alert on queue depth so humans know.' },
    { level: 'intermediate', q: 'How would you request a quota increase?', a: 'With evidence: current p95 RPM/TPM per model and region, throttle rate, average tokens per request, growth forecast tied to dates, business impact, and the optimisations already done. Ask early, per model and region, and be ready for the account team to suggest provisioned throughput for large jumps.' },
    { level: 'advanced', q: 'Estimate the monthly cost of a RAG assistant with 500k requests per month.', a: 'Per request: a query rewrite (~250 in/40 out) plus an answer call (~3,200 in/350 out) at, say, $0.80/$4 per million tokens is about $0.0043; add an embedding, a rerank and two guardrail checks for roughly $0.0013, plus ~3% retries: about $0.0058 per request, so roughly $2,900 per month in model-related spend. Then add fixed costs: vector store, endpoints, logging. I would validate the token assumptions from real traces and recompute.' },
    { level: 'advanced', q: 'When does provisioned throughput beat on-demand?', a: 'When your sustained utilisation of the provisioned units is high enough that hourly cost × hours < tokens × per-token price at your real traffic shape, or when you need guaranteed throughput/latency or a custom model that requires it. I compute it over a full week of traffic including nights and weekends; spiky daytime-only traffic often stays cheaper on-demand with queues.' },
    { level: 'intermediate', q: 'How do you attribute model spend per team on Bedrock?', a: 'Create an application inference profile per team or feature with tags, activate those as cost-allocation tags, and give each workload IAM access only to its profile. Cost Explorer then splits Bedrock spend by tag. In parallel, emit per-request cost metrics from usage with team/tenant/feature dimensions for real-time views. Equivalent: Vertex request labels, Azure per-team deployments or resources with tags.' },
    { level: 'advanced', q: 'An agent loop spent $4,000 overnight. What controls would have caught it in minutes?', a: 'Per-run limits on steps and dollars computed from usage after each call; per-tenant and per-key spend-rate alarms (e.g. 3x the 7-day baseline per hour); a gateway virtual key with a hard budget for that feature; loop detection (same tool and arguments repeated); and cloud budgets plus anomaly detection as a slower backstop. Billing alerts alone are too slow because billing data lags.' },
    { level: 'basic', q: 'What are batch endpoints good for?', a: 'Offline work such as document enrichment, backfills, classification of large datasets and eval runs. You submit a file and get results within hours, typically at about half the on-demand price, without consuming real-time quota.' },
  ],
  quiz: [
    { q: 'Adding more workers when you are being throttled usually:', options: ['Fixes throttling', 'Increases throttling', 'Raises your quota automatically', 'Lowers cost'], answer: 1, explain: 'Throughput is bounded by quota; more concurrent callers produce more rejected requests.' },
    { q: 'Which is typically about half the price of on-demand?', options: ['Provisioned throughput', 'Batch inference', 'Cross-region inference', 'Streaming'], answer: 1, explain: 'Bedrock batch, Vertex batch prediction and Azure Global Batch are discounted around 50%.' },
    { q: 'On Bedrock, the tool for per-team cost attribution is:', options: ['A shared API key', 'Application inference profiles with tags', 'CloudTrail', 'VPC endpoints'], answer: 1, explain: 'Tagged application inference profiles appear in Cost Explorer by tag.' },
    { q: 'Why are cloud budgets alone insufficient for runaway agents?', options: ['They cannot filter by service', 'Billing data lags by hours', 'They cost extra', 'They only work monthly'], answer: 1, explain: 'You need in-app metering for minute-level detection.' },
    { q: 'Setting max_tokens much higher than needed can:', options: ['Improve quality', 'Reduce effective TPM throughput', 'Lower cost per token', 'Disable streaming'], answer: 1, explain: 'Some platforms reserve max_tokens against TPM when admitting a request.' },
    { q: 'Provisioned throughput is billed:', options: ['Per token used', 'Per hour regardless of usage', 'Only when throttled', 'Per request'], answer: 1, explain: 'You pay for reserved capacity whether or not you use it.' },
  ],
  cheatsheet: [
    { k: 'Quota dimensions', v: 'RPM · TPM · concurrency · per model · per region (per deployment on Azure)' },
    { k: 'Azure rule', v: '~6 RPM per 1,000 TPM; max_tokens counts in the estimate' },
    { k: 'Committed units', v: 'Bedrock model units · Vertex GSUs · Azure PTUs' },
    { k: 'Burst plan', v: 'rate limiter < quota · queue + bounded workers · batch for offline · degrade gracefully' },
    { k: 'botocore', v: 'Config(retries={"mode": "adaptive", "max_attempts": 6})' },
    { k: 'Cost/request', v: 'Σ LLM in/out (+cache) + embed + rerank + guardrail + managed calls, × (1+retries)' },
    { k: 'Attribution', v: 'Bedrock app inference profiles + tags · Vertex labels · Azure per-team deployments' },
    { k: 'Fast net', v: 'per-run $ and step caps, spend-rate alarms per tenant/key' },
    { k: 'Slow net', v: 'AWS Budgets / GCP budgets / Azure Cost Management + anomaly detection' },
    { k: 'Break-even', v: 'compare at your volume over a full week, include idle hours and ops cost' },
  ],
  commonWrongAnswers: [
    { wrong: '"The cloud scales automatically, so spikes are fine."', right: 'Model capacity is quota-bound; spikes are rejected unless you queue, batch or have provisioned capacity.' },
    { wrong: '"Cost = output tokens × price."', right: 'Input tokens usually dominate RAG; plus embeddings, reranking, guardrails, retries and multiple calls per request.' },
    { wrong: '"Provisioned is always cheaper at scale."', right: 'Only at high sustained utilisation; idle hours are paid for.' },
  ],
  topicNotes: {
    'On-demand vs provisioned throughput':
      'On-demand is pay-per-token on shared capacity with default quotas and possible throttling. Provisioned (Bedrock model units, Vertex GSUs, Azure PTUs) reserves capacity per hour, often with a term, giving predictable throughput and a separate rate envelope. Choose by sustained utilisation and latency requirements.',
    'Reading the quota model':
      'Find quotas per model and region: Service Quotas on AWS, the Quotas page on GCP (Gemini uses dynamic shared quota), and per-deployment TPM on Azure (about 6 RPM per 1,000 TPM). Watch for `max_tokens` reservation and separate quotas for cross-region profiles. Throttling can occur below quota on shared on-demand capacity.',
    'Planning for burst traffic':
      'Classify traffic as interactive, near-real-time or offline. Protect interactive paths with a rate limiter below quota and graceful degradation, put near-real-time work on a queue with bounded workers, and send offline work to batch endpoints. Never assume the platform will absorb a spike.',
    'Defending a quota increase':
      'Present p95 RPM/TPM, throttle rates, tokens per request, growth forecast with dates, business impact and optimisations already made. Request per model and region, early. Large increases often become a provisioned-throughput conversation.',
    'Cost per request, end to end':
      'Add every billable step one user request triggers: all LLM calls (including rewrites, agent steps and retries) with input, cached and output tokens; embeddings; reranking; vector search; guardrails; other managed calls. Measure tokens from real traces, not estimates.\n\n```python\ncost = u["inputTokens"]*p_in + u["outputTokens"]*p_out\n```',
    'Attributing spend per team or tenant':
      'Use Bedrock application inference profiles with cost-allocation tags, Vertex request labels, or Azure per-team deployments/resources with tags, so the bill itself splits by team. Complement with per-request cost metrics tagged by tenant and feature for real-time views. A shared key cannot do this.',
    'Budgets & runaway-cost alerts':
      'Cloud budgets and anomaly detection are a slow net because billing lags. The fast net is in-app: per-run dollar and step limits for agents, per-key budgets at the gateway, and spend-rate alarms per tenant. Use both.',
    'Which pricing model wins at your volume':
      'On-demand cost grows linearly; provisioned and self-hosted are roughly flat per unit of capacity plus ops cost. Compute all three with a real week of traffic, including idle nights and weekends, and state the break-even volume explicitly.',
  },
  videos: [],
  practice: {
    title: 'Price a week of traffic three ways',
    steps: [
      'Export a week of request logs with input/output tokens per call (or generate a realistic synthetic week).',
      'Compute cost per request end to end with the script above, including embeddings and guardrails.',
      'Price the week on-demand, with provisioned capacity sized for p95, and self-hosted on rented GPUs.',
      'Add the rate limiter and adaptive retries to your client and load-test until you see throttling.',
      'Create a tagged application inference profile and a budget alert for your team.',
    ],
    stretch: ['Write a one-paragraph quota increase request using your load-test data as evidence.'],
  },
};
