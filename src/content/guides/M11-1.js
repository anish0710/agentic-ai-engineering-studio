export default {
  summary:
    'Every model reaches your application by one of three paths: a provider\'s public API, a managed platform inside your own cloud account (Bedrock, Vertex AI, Azure AI Foundry), or open weights served by you or an inference provider. Picking the path is an architecture decision driven by identity, data handling and region long before model quality.',
  difficulty: 'intermediate',
  estMinutes: 50,
  whyInterviewersAsk: [
    'Enterprise and IT-services interviews often open with "we cannot send data to a public API, how would you build this?"',
    'It tests whether you can separate the model from the way it is consumed: the same Claude or Llama can arrive by three different paths.',
    'Strong candidates justify a path with constraints (identity, residency, capacity, cost) rather than "I have used OpenAI before".',
    'It sets up every later topic in the level: IAM, private networking, quotas, routers and lock-in.',
  ],
  keyTerms: [
    { term: 'Public API', definition: 'Calling the model vendor directly over the internet (api.openai.com, api.anthropic.com, Gemini API) with a vendor API key and a vendor contract.' },
    { term: 'Managed platform', definition: 'A cloud provider service (Amazon Bedrock, Google Vertex AI, Azure AI Foundry) that serves many vendors\' models inside your cloud account, using your cloud identity, network and bill.' },
    { term: 'Open weights', definition: 'Model parameters you can download and run yourself (Llama, Qwen, Mistral, Gemma, DeepSeek, gpt-oss), subject to the model licence.' },
    { term: 'Inference provider', definition: 'A company (Together, Fireworks, Groq, Baseten, Replicate) that serves open-weight models behind an API so you get open weights without operating GPUs.' },
    { term: 'Consumption path', definition: 'The route a request takes from your app to a model, which decides who authenticates it, where it is processed, who bills it and under whose terms.' },
    { term: 'Model gateway', definition: 'A proxy in front of one or more model endpoints that centralises credentials, routing, failover, budgets and logging (LiteLLM, Portkey, OpenRouter, or a platform\'s own endpoint).' },
    { term: 'Data processing terms', definition: 'The contractual promises about retention, training use, sub-processors and region; the thing a compliance team actually reads.' },
    { term: 'Catalog lag', definition: 'The delay between a vendor releasing a model on its own API and that model appearing (in your region) on a managed platform.' },
  ],
  concept: {
    analogy:
      'Think about getting electricity. You can buy from the **public grid** (fast to connect, the utility runs everything, but you accept their terms), use the **building\'s own supply room** that the landlord manages inside your premises (same electricity, but it flows through your meters, your locks and your bill), or install **your own generator**, or rent one from a company that maintains it for you. The power is identical; what differs is who holds the keys, where the wires run and who you pay.',
    plain:
      'The model is only half of the decision. The other half is **how you reach it**. The same model family can often be reached three ways: straight from the vendor, through your cloud provider\'s AI platform, or as open weights on hardware you or a provider run. Each path changes how you authenticate, which network the data crosses, which region processes it, how much capacity you can get, what it costs and how quickly new models show up. Regulated teams usually discover that identity and data handling rule out options before anyone compares quality.',
    precise:
      'A **consumption path** is the tuple *(endpoint owner, identity mechanism, network boundary, processing region, billing relationship, contractual terms, catalog)*. **Path 1, public API:** vendor endpoint, vendor API key, public internet, vendor-chosen or selectable region, separate vendor bill. **Path 2, managed platform:** cloud endpoint inside your account, IAM roles or service accounts, optional private connectivity (VPC endpoint / Private Service Connect / Private Endpoint), explicit region, consolidated cloud bill under your existing cloud agreement. **Path 3, open weights:** an OpenAI-compatible endpoint you or an inference provider operate, any identity you choose, any network you build, any region you can get GPUs in, billed per token or per GPU-hour.',
    internals: [
      {
        heading: '1. The three paths side by side',
        body:
          '| | Public API | Managed platform | Open weights (provider or self-hosted) |\n|---|---|---|---|\n| Example | api.openai.com, api.anthropic.com | Bedrock, Vertex AI, Azure AI Foundry | Together, Fireworks, Groq, vLLM on your GPUs |\n| Identity | Vendor API key | Cloud IAM role / service account / Entra ID | Provider key, or your own auth |\n| Network | Public internet | Can be fully private | Provider: public; self-hosted: anything |\n| Region | Vendor-controlled (some region options) | You pick, per model availability | Provider regions or wherever your GPUs are |\n| Capacity | Vendor tiers | Cloud quotas, provisioned throughput | Provider limits, or your own GPU count |\n| Price | List per token | Similar per token, plus committed options | Per token, or per GPU-hour |\n| New models | Day 0 | Days to months, region by region | When weights ship and someone serves them |\n| Ops effort | Lowest | Low, plus cloud setup | Low (provider) to high (self-hosted) |',
      },
      {
        heading: '2. Open weights no longer mean operating GPUs',
        body:
          'In 2023 "open weights" implied a GPU cluster and an MLOps team. Today the same Llama, Qwen, Mistral or gpt-oss checkpoint is available **per token** from serverless providers and from the managed platforms themselves (Bedrock, Vertex Model Garden and Azure AI Foundry all list open-weight models). So the choice "open vs closed" is now separate from the choice "operate hardware or not". You can pick open weights for licensing, portability or fine-tuning freedom and still never see a GPU.',
      },
      {
        heading: '3. Why regulated teams cannot use a public API',
        body:
          'Banks, insurers, hospitals and government suppliers usually have rules that say: data leaves only through approved processors, under signed terms, in approved regions, with every access tied to an auditable identity. A new vendor API key means a new third-party processor review, a new contract, a new egress rule through the firewall and a shared secret that is hard to attribute. The cloud provider is usually **already approved**, so a model served inside that account inherits the existing contract, IAM, logging and network controls. That is why the constraint decides the architecture before anyone runs a benchmark.',
      },
      {
        heading: '4. Platform, gateway, or both',
        body:
          'A managed platform already behaves like a gateway for its own catalog: one endpoint, one identity, many models. You can (a) **use the platform as your gateway**, (b) put a **gateway in front of the platform** to add budgets, caching and failover, or (c) treat the platform as **one provider among several** behind a gateway such as LiteLLM. Option (a) is simplest; (c) is what you choose when you need several clouds or vendors.\n\n```text\n(a) app -> Bedrock (many models)\n(b) app -> LiteLLM -> Bedrock\n(c) app -> LiteLLM -> { Bedrock | Azure AI Foundry | Groq | vLLM }\n```',
      },
    ],
  },
  animations: [
    {
      title: 'One request, three consumption paths',
      nodes: [
        { id: 'app', label: 'Your app', sub: 'same code & prompt', icon: 'code' },
        { id: 'gw', label: 'Client / gateway', sub: 'picks the path', icon: 'api' },
        { id: 'public', label: 'Public API', sub: 'vendor endpoint', icon: 'cloud' },
        { id: 'platform', label: 'Managed platform', sub: 'inside your account', icon: 'shield' },
        { id: 'open', label: 'Open weights', sub: 'provider or vLLM', icon: 'server' },
        { id: 'llm', label: 'Model', sub: 'generates tokens', icon: 'llm' },
      ],
      steps: [
        { from: 'app', to: 'gw', label: 'chat(messages)', detail: 'The application builds the same prompt regardless of path. Keeping this layer path-agnostic is what makes later migration cheap.' },
        { from: 'gw', to: 'public', label: 'Path 1: API key over internet', detail: 'The request carries a vendor API key, leaves your network through public egress and is processed under the vendor\'s own terms.' },
        { from: 'gw', to: 'platform', label: 'Path 2: IAM-signed, private', detail: 'The request is signed with a cloud role (SigV4, OAuth token, Entra ID), can travel over a private endpoint, and is logged in your cloud audit trail.' },
        { from: 'gw', to: 'open', label: 'Path 3: OpenAI-compatible', detail: 'An inference provider or your own vLLM server exposes /v1/chat/completions for an open-weight checkpoint you chose and can pin forever.' },
        { from: 'platform', to: 'llm', label: 'Region-pinned inference', detail: 'Whichever path you took, the model runs somewhere specific. The path decides which region, which tenant and which contract apply.' },
        { from: 'llm', to: 'app', label: 'Text + usage + cost', detail: 'Every path returns text and token usage, but billing lands in different places: a vendor invoice, your cloud bill, or a GPU bill.' },
      ],
    },
    {
      title: 'How a regulated team eliminates paths',
      nodes: [
        { id: 'req', label: 'Workload', sub: 'loan-document Q&A', icon: 'doc' },
        { id: 'sec', label: 'Security & legal', sub: 'constraints', icon: 'shield' },
        { id: 'paths', label: 'Candidate paths', icon: 'chart' },
        { id: 'eval', label: 'Eval suite', sub: 'quality check', icon: 'eye' },
        { id: 'pick', label: 'Decision record', icon: 'git' },
      ],
      steps: [
        { from: 'req', to: 'sec', label: 'Data: PII, India region', detail: 'The workload processes customer PII that must be processed in India and handled only by approved processors.' },
        { from: 'sec', to: 'paths', label: 'Public API ruled out', detail: 'A new vendor would need a fresh third-party review and a public egress exception, which takes months. The cloud provider is already approved.' },
        { from: 'paths', to: 'paths', label: 'Filter by region & identity', detail: 'Remaining: managed platform models available in the required region, and open weights self-hosted in that region. Both use existing IAM and network.' },
        { from: 'paths', to: 'eval', label: 'Now compare quality', detail: 'Only the surviving options go through the eval suite. Quality decides between legal options, not before them.' },
        { from: 'eval', to: 'pick', label: 'Write it down', detail: 'Record the constraint, the path, what was ruled out and why, plus an exit plan. This is what an auditor and your future self ask for.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'The same prompt over all three paths',
      language: 'python',
      code: `# uv add openai boto3
import os

import boto3
from openai import OpenAI

PROMPT = "In one sentence, what is data residency?"

# Path 1: public API (vendor key, public internet)
def public_api() -> str:
    client = OpenAI()  # reads OPENAI_API_KEY
    r = client.chat.completions.create(
        model="gpt-4o-mini",
        messages=[{"role": "user", "content": PROMPT}],
    )
    return r.choices[0].message.content

# Path 2: managed platform (IAM role, your account, your region)
def managed_platform() -> str:
    brt = boto3.client("bedrock-runtime", region_name="us-east-1")  # no API key: uses the IAM role
    r = brt.converse(
        modelId="us.anthropic.claude-3-5-haiku-20241022-v1:0",  # cross-region inference profile id
        messages=[{"role": "user", "content": [{"text": PROMPT}]}],
        inferenceConfig={"maxTokens": 200, "temperature": 0.2},
    )
    return r["output"]["message"]["content"][0]["text"]

# Path 3: open weights via an inference provider (OpenAI-compatible)
def open_weights() -> str:
    client = OpenAI(
        base_url="https://api.together.xyz/v1",
        api_key=os.environ["TOGETHER_API_KEY"],
    )
    r = client.chat.completions.create(
        model="meta-llama/Llama-3.3-70B-Instruct-Turbo",
        messages=[{"role": "user", "content": PROMPT}],
    )
    return r.choices[0].message.content

if __name__ == "__main__":
    for name, fn in [("public", public_api), ("platform", managed_platform), ("open", open_weights)]:
        try:
            print(f"{name:9} -> {fn()}")
        except Exception as exc:  # missing credentials, model access not granted, etc.
            print(f"{name:9} -> skipped ({type(exc).__name__})")`,
      explanation:
        'Read the three functions as a diff. The **prompt and message shape barely change**; what changes is the client constructor: an API key for path 1, *no key at all* for path 2 (boto3 picks up the IAM role from the environment), and a different `base_url` for path 3. That is the whole point of the module: the consumption path is mostly plumbing, and the plumbing is where compliance lives. Model ids are examples; check your own catalog and region.',
      output: 'public    -> Data residency means data is stored and processed within a specific geographic location...\nplatform  -> Data residency is the requirement that data be stored and processed in a defined jurisdiction...\nopen      -> skipped (KeyError)',
    },
    {
      title: 'Score a workload against the three paths',
      language: 'python',
      code: `from dataclasses import dataclass

@dataclass
class Workload:
    has_regulated_data: bool
    required_region: str | None      # e.g. "ap-south-1"
    cloud_already_approved: bool
    needs_frontier_day0: bool
    monthly_tokens_m: float          # millions of tokens per month
    needs_weight_control: bool       # pin versions forever, fine-tune freely

def candidate_paths(w: Workload) -> dict[str, list[str]]:
    reasons = {"public_api": [], "managed_platform": [], "open_weights": []}
    if w.has_regulated_data and w.cloud_already_approved:
        reasons["public_api"].append("BLOCKER: new third-party processor review")
    if w.required_region:
        reasons["public_api"].append(f"check vendor can guarantee {w.required_region}")
        reasons["managed_platform"].append(f"check catalog in {w.required_region}")
    if w.needs_frontier_day0:
        reasons["managed_platform"].append("catalog lag: new models arrive later")
    if w.needs_weight_control:
        reasons["public_api"].append("cannot pin weights forever")
        reasons["managed_platform"].append("closed models retire on vendor schedule")
    if w.monthly_tokens_m > 5_000:
        reasons["open_weights"].append("volume may justify dedicated GPUs: price it")
    else:
        reasons["open_weights"].append("self-hosting likely idle: prefer serverless provider")
    return reasons

w = Workload(True, "ap-south-1", True, False, 800, False)
for path, notes in candidate_paths(w).items():
    status = "ruled out" if any(n.startswith("BLOCKER") for n in notes) else "candidate"
    print(f"{path:17} {status:10} {notes}")`,
      explanation:
        'This is not a real decision engine; it is a way to make the *reasons* explicit and reviewable. In an interview, talking through these checks in this order (blockers first, then region, then capacity and cost, then quality) is exactly what "defend the choice with reasons other than familiarity" means.',
      output: "public_api        ruled out  ['BLOCKER: new third-party processor review', 'check vendor can guarantee ap-south-1']\nmanaged_platform  candidate  ['check catalog in ap-south-1']\nopen_weights      candidate  ['self-hosting likely idle: prefer serverless provider']",
    },
    {
      title: 'Inventory: what changes when the app moves into a cloud account',
      language: 'yaml',
      code: `# Fill this in for an app you already built against a public API
app: support-assistant
changes_when_moving_to_managed_platform:
  identity:
    before: OPENAI_API_KEY in .env
    after: IAM role attached to the ECS task / GKE workload identity / managed identity
  network:
    before: public egress to api.openai.com
    after: VPC interface endpoint for bedrock-runtime, no internet egress
  region:
    before: vendor default
    after: ap-south-1 (catalog checked for chosen model)
  sdk:
    before: openai.chat.completions.create
    after: bedrock-runtime converse (or a gateway that hides it)
  logging:
    before: app logs only
    after: CloudTrail (who/when/which model) + invocation logging to S3 with KMS
  billing:
    before: vendor credit card
    after: cloud bill, tagged per team via application inference profiles
  unchanged:
    - prompts and templates
    - retrieval code and vector store
    - eval suite (but re-run it!)`,
      explanation:
        'Doing this inventory before a migration surfaces most of the work. Notice what stays the same: prompts, retrieval and evals. That is also a preview of M11.9: those are the portable parts.',
    },
  ],
  gotchas: [
    { title: '"Same model" is not always the same behaviour', body: 'A model on a managed platform can differ from the vendor API in version, default parameters, max output tokens, supported features (tool use, structured outputs, prompt caching) and safety filters. Always re-run evals when you switch paths.' },
    { title: 'Assuming open weights means hiring an MLOps team', body: 'Serverless providers and managed platforms serve open models per token. Decide "open vs closed" and "operate GPUs or not" as two separate questions.' },
    { title: 'Leading with quality in a regulated setting', body: 'If the first thing you present is a benchmark table, you will be asked about data handling and lose the room. Lead with constraints, then compare quality among the options that survive.' },
    { title: 'Forgetting catalog lag', body: 'The newest model may reach the vendor API on day 0, the managed platform weeks later and your required region later still. Design so a model upgrade is a config change, not a dependency.' },
    { title: 'Treating the platform and the gateway as competitors', body: 'They compose. A platform can be your gateway, sit behind one, or be one of several providers a gateway routes to.' },
  ],
  productionReality:
    '**What actually happens:** a team prototypes on a public API, gets a great demo, then security blocks production because the vendor is not an approved processor and the app needs internet egress. The project stalls for a quarter or is re-platformed onto Bedrock, Vertex or Azure in a hurry, often discovering the chosen model is not available in the required region.\n\n**How to avoid it:** ask the three questions on day one: *which identities may call a model, which regions may process the data, and which processors are already approved?* Build behind a thin client abstraction so the path is a config value, and keep an eval suite that can be pointed at any path.',
  tradeoffs: [
    { option: 'Public API', pros: 'Newest models first, simplest setup, best docs and features', cons: 'New processor review, API keys, public egress, separate bill', useWhen: 'Startups, prototypes, non-regulated data, or when the vendor is already approved' },
    { option: 'Managed platform', pros: 'Cloud IAM, private networking, region choice, existing contract and bill, many vendors in one catalog', cons: 'Catalog lag, platform-specific APIs, regional gaps, quotas need approval', useWhen: 'Enterprises already standardised on a cloud, regulated data' },
    { option: 'Open weights via provider', pros: 'Cheap per token, fast hardware (Groq, Cerebras), pinnable versions, no GPUs', cons: 'Another vendor to approve, usually public internet', useWhen: 'Cost-sensitive or latency-sensitive workloads with non-regulated data' },
    { option: 'Open weights self-hosted', pros: 'Data never leaves your boundary, full version control, predictable cost at high utilisation', cons: 'GPU capacity, serving expertise, on-call, idle cost', useWhen: 'High steady volume, strict isolation, or custom fine-tunes' },
  ],
  interview: [
    { level: 'basic', q: 'What are the three ways an organisation can consume an LLM?', a: 'A vendor\'s **public API** (OpenAI, Anthropic, Gemini API) with an API key; a **managed platform** inside the organisation\'s own cloud account (Bedrock, Vertex AI, Azure AI Foundry) using cloud identity, networking and billing; or **open weights**, either served by an inference provider such as Together, Fireworks or Groq, or self-hosted with vLLM. The model may be the same; identity, network, region, capacity, cost and terms differ.' },
    { level: 'basic', q: 'Does using an open-weight model mean you have to run GPUs?', a: 'No. Serverless inference providers and the managed platforms themselves serve open-weight models per token. You choose open weights for licensing, version pinning, portability or fine-tuning freedom; whether you operate hardware is a separate decision driven by volume, isolation and team skills.' },
    { level: 'intermediate', q: 'Why do many banks refuse to let teams call a public LLM API even if it has a zero-retention option?', a: 'Retention is only one control. They also need an approved third-party processor under a signed agreement, processing in approved regions, no new internet egress paths, credentials tied to auditable identities rather than shared keys, and logs in their own SIEM. The cloud provider already satisfies those through existing contracts and IAM; a new vendor means a lengthy review. So the constraint picks the path before quality is even discussed.' },
    { level: 'intermediate', q: 'Compare the three paths on how quickly new models reach you.', a: 'Public APIs get models on day 0. Managed platforms usually add major closed models quickly but often only in some regions first, with features (tool use, caching, batch) arriving later. Open weights arrive when the checkpoint is published and a provider serves it, often within days. If your product needs frontier features immediately, a managed platform\'s **catalog lag** is a real cost; if you need stability, it barely matters.' },
    { level: 'intermediate', q: 'Where does a managed platform sit relative to a model gateway?', a: 'It can be the gateway (one endpoint and identity for its whole catalog), sit behind a gateway that adds budgets, caching, failover and unified logging, or be one provider among several that a gateway routes to. I pick the simplest option that meets the requirements: one platform alone if one cloud covers everything, a gateway when several teams, clouds or vendors are involved.' },
    { level: 'advanced', q: 'A product team has a great prototype on the OpenAI API. Security says production must stay inside AWS in ap-south-1. Walk me through your plan.', a: '1) Inventory what changes: identity (API key to IAM role), network (egress to a VPC endpoint), SDK calls, logging and billing. 2) Check the Bedrock catalog in ap-south-1 (or an APAC inference profile, if cross-border processing within APAC is acceptable, which needs a written decision). 3) Put the model call behind a small client interface or LiteLLM so the swap is config. 4) Shortlist two or three available models and re-run the eval suite, because the prompt was tuned for a different model. 5) Fix the regressions in prompts, not in the platform. 6) Record the decision, residency and retention terms, and an exit plan.' },
    { level: 'advanced', q: 'When would you choose self-hosted open weights over a managed platform?', a: 'When volume is high and steady enough to keep GPUs busy (per-GPU-hour beats per-token), when data must not leave a boundary that even the cloud AI service is outside of (air-gapped, on-prem), when you need a fine-tuned or exotic model the catalog does not offer, or when you must pin a version forever. The price is serving expertise, capacity planning, on-call and idle cost, so I want numbers before choosing it.' },
    { level: 'intermediate', q: 'What is the first question you ask when someone says "let\'s use model X"?', a: '"Through which path, under which constraints?" Specifically: which data classes go in the prompt, which region must process it, which identities may call it, which processors are approved, and what volume we expect. Those answers often reduce the options to one or two before model quality matters.' },
    { level: 'advanced', q: 'Your team switched from Claude via Anthropic\'s API to Claude via Bedrock and answers got worse. What could be going on?', a: 'Check the model version and id (an older snapshot or a different inference profile), default and max output tokens, temperature, system prompt handling in the Converse API, tool-use and structured-output differences, prompt caching not enabled, and any guardrail attached to the call. Then run the eval suite on both paths with identical parameters to isolate whether it is the model, the parameters or the prompt plumbing.' },
  ],
  quiz: [
    { q: 'Which path lets you call a model with no API key in application code?', options: ['Public vendor API', 'Managed platform using a cloud IAM role', 'Any OpenAI-compatible endpoint', 'None; every model needs an API key'], answer: 1, explain: 'Managed platforms authenticate with cloud identity (IAM roles, service accounts, managed identities), so there is no shared secret in the app.' },
    { q: 'What usually rules out the public API for regulated teams first?', options: ['Model quality', 'Latency', 'Processor approval, region and identity requirements', 'Token price'], answer: 2, explain: 'Data handling, approved processors and auditable identity are hard constraints; quality is compared only among options that survive.' },
    { q: 'Which statement about open weights is true today?', options: ['They require your own GPUs', 'They are always lower quality than closed models', 'They can be consumed per token from providers and managed platforms', 'They cannot be fine-tuned'], answer: 2, explain: 'Serverless providers and Bedrock/Vertex/Foundry serve open-weight models per token.' },
    { q: '"Catalog lag" refers to:', options: ['Slow model responses', 'The delay before a new model reaches a managed platform or region', 'Delays in billing data', 'Model deprecation'], answer: 1, explain: 'Managed catalogs trail vendor APIs and roll out region by region.' },
    { q: 'A gateway like LiteLLM in front of Bedrock and Azure AI Foundry is an example of:', options: ['The platform as the gateway', 'The platform as one provider among several', 'Self-hosting open weights', 'A public API'], answer: 1, explain: 'The gateway routes across several providers, each platform being one of them.' },
  ],
  cheatsheet: [
    { k: 'Three paths', v: 'public API · managed platform in your cloud · open weights (provider or self-hosted)' },
    { k: 'Path decides', v: 'identity, network, region, capacity, price, ops effort, model freshness' },
    { k: 'Regulated rule', v: 'constraints eliminate paths first; quality chooses among survivors' },
    { k: 'Open ≠ GPUs', v: 'Together / Fireworks / Groq / Bedrock / Vertex serve open weights per token' },
    { k: 'Managed platforms', v: 'Amazon Bedrock · Google Vertex AI · Azure AI Foundry' },
    { k: 'Identity', v: 'API key (public) vs IAM role / service account / Entra ID (platform)' },
    { k: 'Catalog lag', v: 'new models arrive later on platforms, and later still in some regions' },
    { k: 'Gateway options', v: 'platform as gateway · gateway in front · platform as one provider' },
    { k: 'Portable parts', v: 'prompts, evals, app code; keep the path a config value' },
    { k: 'First question', v: 'which data, which region, which identity, which approved processor?' },
  ],
  commonWrongAnswers: [
    { wrong: '"We will use open weights, so we need a GPU cluster."', right: 'Open weights can be consumed per token from providers or managed platforms; operating GPUs is a separate choice.' },
    { wrong: '"Bedrock Claude is identical to Anthropic API Claude."', right: 'Same family, but versions, features, limits and defaults can differ. Re-run evals when changing path.' },
    { wrong: '"We pick the best model, then figure out compliance."', right: 'In regulated environments compliance decides the path first; you pick the best model among compliant options.' },
  ],
  topicNotes: {
    'Three ways to consume a model':
      'A model reaches your app through a **public API** (vendor endpoint and key), a **managed platform** inside your cloud account (Bedrock, Vertex AI, Azure AI Foundry), or **open weights** served by you or an inference provider. The same model family may be available on all three. The path decides who authenticates, where data is processed, who bills you and under which terms.',
    'Open weights without running GPUs':
      'Open-weight checkpoints (Llama, Qwen, Mistral, Gemma, gpt-oss, DeepSeek) are served per token by Together, Fireworks, Groq and others, and by the managed platforms themselves. Most expose an OpenAI-compatible API, so switching is often just a `base_url` and model name:\n\n```python\nOpenAI(base_url="https://api.groq.com/openai/v1", api_key=GROQ_KEY)\n```',
    'Why regulated teams cannot use a public API':
      'Regulated organisations need approved processors, signed data terms, specific regions, no new internet egress and auditable identities. A new vendor API key fails several of those at once, while the cloud provider is usually already approved. This constraint picks the architecture long before anyone compares model quality.',
    'Comparing the three paths':
      'Compare on **identity** (key vs IAM), **data handling** (retention, training use), **region**, **capacity** (tiers, quotas, provisioned throughput), **price per token** (or per GPU-hour), **operational effort** and **model freshness** (catalog lag). Public APIs win on freshness and simplicity, platforms on governance, open weights on control and cost at volume.',
    'Platform, gateway, or both':
      'A managed platform already acts as a gateway for its own catalog. You can use it directly, put a gateway (LiteLLM, Portkey) in front of it for budgets, caching and failover, or make it one provider among several behind a gateway. Choose the simplest layout that meets your multi-team, multi-cloud and failover needs.',
  },
  videos: [],
  practice: {
    title: 'Re-plan an app for a regulated employer',
    steps: [
      'Pick an app you built in an earlier level against a public API.',
      'Fill in the YAML inventory above: identity, network, region, SDK, logging, billing and what stays unchanged.',
      'Write down the data classes the prompt contains and the region they must be processed in.',
      'List which of the three paths survive those constraints and why the others do not.',
      'Run the three-path script with whatever credentials you have and note differences in output, latency and reported usage.',
    ],
    stretch: ['Write a half-page decision record recommending one path, including what would make you change your mind.'],
  },
};
