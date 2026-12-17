export default {
  summary:
    'Amazon Bedrock, Google Vertex AI and Azure AI Foundry share one shape: a catalog of closed and open-weight models behind one endpoint style, one identity system, one network boundary and one bill. Learn that shape once, call a hosted model on one platform, and read the other two as vocabulary changes.',
  difficulty: 'intermediate',
  estMinutes: 90,
  whyInterviewersAsk: [
    'Enterprise job descriptions list "Bedrock / Azure OpenAI / Vertex experience" as a hard filter; interviewers check you have actually called one.',
    'They want to know whether you can map concepts across clouds instead of memorising one console.',
    'Questions like "how does Converse differ from InvokeModel?" or "what is a deployment in Azure?" separate users from readers.',
    'Knowing what the platform does NOT give you (prompt quality, retrieval design, evals) shows engineering judgement.',
  ],
  keyTerms: [
    { term: 'Model catalog', definition: 'The list of models a platform serves: Bedrock model catalog, Vertex AI Model Garden, Azure AI Foundry model catalog. Each entry has providers, regions, versions and lifecycle status.' },
    { term: 'Model id / version', definition: 'The exact string you invoke, e.g. anthropic.claude-3-5-haiku-20241022-v1:0 or gemini-2.5-flash. Pinned versions retire on a published schedule.' },
    { term: 'Converse API', definition: 'Bedrock\'s unified chat API: one request shape (messages, system, inferenceConfig, toolConfig) for every chat model in the catalog.' },
    { term: 'InvokeModel', definition: 'Bedrock\'s provider-native passthrough: you send the model vendor\'s own JSON body (e.g. Anthropic Messages format).' },
    { term: 'Inference profile', definition: 'A Bedrock routing object: system-defined cross-region profiles (us., eu., apac., global. prefixes) spread load across regions; application profiles add cost tags.' },
    { term: 'Deployment (Azure)', definition: 'In Azure AI Foundry / Azure OpenAI you deploy a model into your resource under a name you choose, with a deployment type (Global, Data Zone, Regional, Provisioned) and quota. You call the deployment name.' },
    { term: 'Model Garden / MaaS', definition: 'Vertex AI\'s catalog. First-party Gemini, partner models (Claude, Llama, Mistral) as managed APIs ("model as a service"), and open models you can deploy to your own endpoint.' },
    { term: 'Usage metadata', definition: 'Token counts returned on every response (inputTokens/outputTokens, prompt_token_count/candidates_token_count, usage.prompt_tokens) that you multiply by price to get cost.' },
  ],
  concept: {
    analogy:
      'Three big supermarket chains. Each sells many brands (the **catalog**), you pay at one checkout (**one bill**), you show one membership card (**one identity**), and everything happens inside the store walls (**one network boundary**). The aisle names differ (Bedrock calls it "model access", Azure calls it "deployment", Vertex calls it "Model Garden"), but once you can shop in one chain you can shop in all three.',
    plain:
      'A managed platform wraps many model vendors behind your cloud\'s usual machinery. You do not sign up with Anthropic or Meta separately; you enable the model in your cloud account, give your application a role that may invoke it, and call one regional endpoint. The response comes back with token usage, and the cost lands on your normal cloud bill. Your prompts, retrieval, evaluation and product logic are still entirely your job.',
    precise:
      'All three platforms expose: (1) a **catalog** of first-party, partner (closed) and open-weight models with per-region availability and lifecycle states; (2) a **regional data-plane endpoint** (bedrock-runtime.<region>.amazonaws.com, <region>-aiplatform.googleapis.com, <resource>.openai.azure.com / services.ai.azure.com); (3) **cloud identity** for authorisation (IAM SigV4, Google OAuth via service accounts, Microsoft Entra ID); (4) a **network boundary** (VPC endpoints, Private Service Connect / VPC-SC, Private Endpoints); (5) **billing and quotas** in the cloud account. Invocation comes in two styles: a **unified API** (Bedrock Converse, Azure AI Model Inference / OpenAI-compatible chat completions, Vertex generateContent and its OpenAI-compatible endpoint) and **provider-native passthrough** (Bedrock InvokeModel, Vertex rawPredict for Claude, Azure OpenAI with the OpenAI SDK).',
    internals: [
      {
        heading: '1. Same ideas, different vocabulary',
        body:
          '| Idea | Amazon Bedrock | Google Vertex AI | Azure AI Foundry |\n|---|---|---|---|\n| Catalog | Model catalog / model access | Model Garden | Model catalog |\n| Get permission to a model | Enable model access (and accept EULA) | Enable API / accept partner terms in Model Garden | Create a **deployment** of the model |\n| Unified chat call | `Converse` / `ConverseStream` | `generateContent` (google-genai SDK) | Chat completions (OpenAI SDK / azure-ai-inference) |\n| Native passthrough | `InvokeModel` | `rawPredict` for partner models | OpenAI wire format is native |\n| Identity | IAM role, SigV4 | Service account, workload identity | Entra ID, managed identity |\n| Private network | VPC interface endpoint (PrivateLink) | Private Service Connect, VPC Service Controls | Private Endpoint, disable public access |\n| Spread across regions | Cross-region inference profiles | `global` endpoint / multi-region | Global / Data Zone deployment types |\n| Committed capacity | Provisioned Throughput (model units) | Provisioned Throughput (GSUs) | Provisioned (PTUs) |\n| Safety filters | Bedrock Guardrails | Safety settings, Model Armor | Azure AI Content Safety filters |\n| Managed RAG | Knowledge Bases | Vertex AI Search, RAG Engine | Azure AI Search, Foundry agents |',
      },
      {
        heading: '2. Reading a model catalog like a model card',
        body:
          'For each candidate, write down: **provider** (first-party, partner, open-weight), **exact id and version**, **regions** where it is offered and whether only via a cross-region profile, **inference types** (on-demand, provisioned, batch), **features** (tool use, streaming, vision, prompt caching, structured output), **context and max output tokens**, **lifecycle** (Active / Legacy / retirement date) and **price** in that region. The catalog page and the API can disagree with blog posts; trust the API for your account and region.',
      },
      {
        heading: '3. Unified API vs provider-native passthrough',
        body:
          'Bedrock **Converse** gives one message shape for Claude, Llama, Mistral, Nova and others, so swapping models is changing `modelId`. **InvokeModel** takes the vendor\'s own body, which you need for vendor-specific features the unified API has not mapped yet. Rule: default to the unified API for portability, drop to passthrough deliberately and isolate it behind your client wrapper.\n\n```python\n# InvokeModel: Anthropic\'s native body on Bedrock\nbody = {"anthropic_version": "bedrock-2023-05-31", "max_tokens": 200,\n        "messages": [{"role": "user", "content": "Hi"}]}\nbrt.invoke_model(modelId=MODEL, body=json.dumps(body))\n```',
      },
      {
        heading: '4. What the platform does not give you',
        body:
          'The platform gives you plumbing: access, identity, network, quotas, billing, sometimes managed RAG and guardrails. It does **not** give you a good prompt, a sound chunking strategy, a retrieval design that fits your documents, an eval suite that reflects your users, or product behaviour such as when to refuse or escalate. Teams that "moved to Bedrock" and expected quality to improve are confusing plumbing with product.',
      },
    ],
  },
  animations: [
    {
      title: 'A Bedrock Converse call end to end',
      nodes: [
        { id: 'app', label: 'App on ECS/Lambda', sub: 'boto3', icon: 'code' },
        { id: 'iam', label: 'IAM', sub: 'role credentials', icon: 'shield' },
        { id: 'ep', label: 'bedrock-runtime', sub: 'regional endpoint', icon: 'api' },
        { id: 'model', label: 'Model', sub: 'Claude / Llama / Nova', icon: 'llm' },
        { id: 'logs', label: 'CloudTrail & billing', icon: 'chart' },
      ],
      steps: [
        { from: 'app', to: 'iam', label: 'Get temporary credentials', detail: 'boto3 finds the task role automatically. No API key exists anywhere in the code or environment.' },
        { from: 'app', to: 'ep', label: 'Converse(modelId, messages)', detail: 'The request is SigV4-signed and sent to bedrock-runtime in the chosen region, using the unified message shape.' },
        { from: 'ep', to: 'ep', label: 'Authorise & check quota', detail: 'Bedrock checks the role may call bedrock:InvokeModel on that model ARN and that RPM/TPM quota remains; otherwise AccessDenied or ThrottlingException.' },
        { from: 'ep', to: 'model', label: 'Translate & run', detail: 'The unified request is translated to the model\'s native format and run on capacity managed by AWS (or routed across regions if you used an inference profile).' },
        { from: 'model', to: 'app', label: 'output + usage + metrics', detail: 'The response contains output.message, stopReason, usage.inputTokens/outputTokens and metrics.latencyMs. Multiply tokens by price for cost per call.' },
        { from: 'ep', to: 'logs', label: 'Audit & bill', detail: 'CloudTrail records who invoked which model; tokens appear on the AWS bill under Bedrock, attributable via tags on application inference profiles.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Read the Bedrock catalog for your region',
      language: 'python',
      code: `# uv add boto3   (credentials: aws configure sso / an IAM role)
import boto3

REGION = "us-east-1"
bedrock = boto3.client("bedrock", region_name=REGION)  # control plane, not runtime

models = bedrock.list_foundation_models(byOutputModality="TEXT")["modelSummaries"]
for m in sorted(models, key=lambda m: (m["providerName"], m["modelId"])):
    print(f'{m["providerName"]:10} {m["modelId"]:55} '
          f'{",".join(m.get("inferenceTypesSupported", [])):22} '
          f'{m.get("modelLifecycle", {}).get("status", "?")}')

print("\\nCross-region inference profiles:")
for p in bedrock.list_inference_profiles()["inferenceProfileSummaries"]:
    print(" ", p["inferenceProfileId"], "->", len(p["models"]), "regional models")`,
      explanation:
        'Two clients matter on Bedrock: **`bedrock`** (control plane: catalog, guardrails, provisioned throughput) and **`bedrock-runtime`** (data plane: Converse, InvokeModel). `inferenceTypesSupported` tells you whether a model can be called on demand directly, or only provisioned; many newer models are on-demand only **through an inference profile** (ids prefixed `us.`, `eu.`, `apac.`, `global.`). `LEGACY` means the version is on its way out.',
      output: 'Amazon     amazon.nova-lite-v1:0                                   ON_DEMAND              ACTIVE\nAnthropic  anthropic.claude-3-5-haiku-20241022-v1:0                INFERENCE_PROFILE      ACTIVE\nMeta       meta.llama3-1-8b-instruct-v1:0                          ON_DEMAND              ACTIVE\n...\nCross-region inference profiles:\n  us.anthropic.claude-3-5-haiku-20241022-v1:0 -> 3 regional models',
    },
    {
      title: 'Call two models in one catalog and report usage and cost',
      language: 'python',
      code: `import time

import boto3

brt = boto3.client("bedrock-runtime", region_name="us-east-1")

# Illustrative USD prices per 1M tokens (check the Bedrock pricing page for your region)
MODELS = {
    "us.anthropic.claude-3-5-haiku-20241022-v1:0": (0.80, 4.00),
    "us.meta.llama3-1-8b-instruct-v1:0": (0.22, 0.22),
}
SYSTEM = [{"text": "You are a concise assistant for a bank's support team."}]
PROMPT = "Explain what a chargeback is in two sentences."

for model_id, (p_in, p_out) in MODELS.items():
    t0 = time.perf_counter()
    r = brt.converse(
        modelId=model_id,
        system=SYSTEM,
        messages=[{"role": "user", "content": [{"text": PROMPT}]}],
        inferenceConfig={"maxTokens": 200, "temperature": 0.2},
    )
    wall_ms = (time.perf_counter() - t0) * 1000
    u = r["usage"]
    cost = u["inputTokens"] / 1e6 * p_in + u["outputTokens"] / 1e6 * p_out
    print(f"--- {model_id}")
    print(r["output"]["message"]["content"][0]["text"].strip())
    print(f"stop={r['stopReason']} in={u['inputTokens']} out={u['outputTokens']} "
          f"latency={r['metrics']['latencyMs']}ms wall={wall_ms:.0f}ms cost=\${cost:.6f}")`,
      explanation:
        'This is the **"swap models inside one catalog"** exercise. Authentication, endpoint, network and billing are identical for both calls; only `modelId` changes, because Converse normalises the request. Compare the outputs, `latencyMs` (server-side) vs wall time (includes network), and cost per call. Multiply cost per call by expected monthly volume before choosing.',
      output: '--- us.anthropic.claude-3-5-haiku-20241022-v1:0\nA chargeback is when a cardholder disputes a transaction and the bank reverses it...\nstop=end_turn in=31 out=58 latency=912ms wall=1040ms cost=$0.000257\n--- us.meta.llama3-1-8b-instruct-v1:0\nA chargeback is a reversal of a card payment initiated by the cardholder\'s bank...\nstop=end_turn in=44 out=61 latency=640ms wall=760ms cost=$0.000023',
    },
    {
      title: 'The same call on Vertex AI (Gemini via google-genai)',
      language: 'python',
      code: `# uv add google-genai
# auth: gcloud auth application-default login  (or a service account / workload identity)
from google import genai
from google.genai import types

client = genai.Client(vertexai=True, project="my-gcp-project", location="asia-south1")

resp = client.models.generate_content(
    model="gemini-2.5-flash",
    contents="Explain what a chargeback is in two sentences.",
    config=types.GenerateContentConfig(
        system_instruction="You are a concise assistant for a bank's support team.",
        temperature=0.2,
        max_output_tokens=200,
        labels={"team": "support", "feature": "faq"},  # flows to billing reports
    ),
)
print(resp.text)
u = resp.usage_metadata
print("in", u.prompt_token_count, "out", u.candidates_token_count, "total", u.total_token_count)`,
      explanation:
        'Same shape, different vocabulary: `vertexai=True` plus project and location replaces an API key, Application Default Credentials replace SigV4, and `labels` give per-team cost attribution in billing exports. Claude on Vertex uses `AnthropicVertex(region=..., project_id=...)` from the `anthropic` package; open models in Model Garden can be called as managed APIs or deployed to your own endpoint.',
      output: 'A chargeback is a forced reversal of a card transaction, initiated when a cardholder disputes a charge with their bank...\nin 24 out 49 total 73',
    },
    {
      title: 'The same call on Azure AI Foundry (Entra ID, no key)',
      language: 'python',
      code: `# uv add openai azure-identity
from azure.identity import DefaultAzureCredential, get_bearer_token_provider
from openai import AzureOpenAI

token_provider = get_bearer_token_provider(
    DefaultAzureCredential(), "https://cognitiveservices.azure.com/.default"
)
client = AzureOpenAI(
    azure_endpoint="https://my-foundry-resource.openai.azure.com",
    azure_ad_token_provider=token_provider,   # managed identity in prod, az login locally
    api_version="2024-10-21",
)
r = client.chat.completions.create(
    model="support-gpt4o-mini",  # the DEPLOYMENT name you chose, not the model name
    messages=[
        {"role": "system", "content": "You are a concise assistant for a bank's support team."},
        {"role": "user", "content": "Explain what a chargeback is in two sentences."},
    ],
    temperature=0.2,
    max_tokens=200,
)
print(r.choices[0].message.content)
print(r.usage.prompt_tokens, r.usage.completion_tokens, r.model)`,
      explanation:
        'Azure\'s twist is the **deployment**: you deploy a model into your resource under a name, pick a deployment type (Global Standard, Data Zone Standard, Standard regional, Provisioned) and assign TPM quota to it. Code calls the deployment name. `DefaultAzureCredential` resolves to a managed identity in Azure and to your `az login` locally, so there is no key to leak. Non-OpenAI models in the Foundry catalog are called through the Azure AI Model Inference endpoint with the `azure-ai-inference` package or OpenAI-compatible routes.',
      output: 'A chargeback is a reversal of a card payment that a cardholder requests through their bank...\n27 46 gpt-4o-mini-2024-07-18',
    },
  ],
  gotchas: [
    { title: 'Model access is not automatic', body: 'On Bedrock you must enable access to each model (and accept some vendor terms) per account and region; on Azure you must create a deployment with quota. "AccessDeniedException" or "DeploymentNotFound" on day one is almost always this.' },
    { title: 'Calling a base model id that needs an inference profile', body: 'Many newer Bedrock models are not invocable on demand by their raw id; you must use the `us.` / `eu.` / `apac.` / `global.` inference profile id. The error message says "on-demand throughput isn\'t supported". Remember the profile may process requests in other regions of that geography.' },
    { title: 'Azure model name vs deployment name', body: 'The `model=` argument in AzureOpenAI is the deployment name. Teams that name the deployment after the model get confused when they upgrade the model but keep the name, so record the underlying version in logs (`r.model`).' },
    { title: 'Assuming identical features across the catalog', body: 'Converse normalises messages, but tool use, image input, document blocks, prompt caching and structured output vary per model. Check the supported-features table before swapping.' },
    { title: 'Server latency vs user latency', body: 'Bedrock `metrics.latencyMs` excludes your network and client overhead. Measure wall time from the caller and time to first token with the streaming API for user-facing work.' },
  ],
  productionReality:
    '**Common failures:** `AccessDeniedException` (model access not enabled, IAM policy scoped to the wrong ARN, or an inference profile needing foundation-model ARNs in every destination region), `ThrottlingException` / HTTP 429 at modest traffic (default quotas are low and per model per region), `ValidationException` when parameters a model does not support are passed, and silent behaviour changes when a deployment is upgraded.\n\n**How to diagnose:** log model id, region, inference profile, request id, token usage, latency and stop reason for every call; check CloudTrail / Cloud Audit Logs / Azure activity logs for authorisation failures; check Service Quotas (AWS), Quotas page (GCP) or the deployment\'s TPM (Azure) for throttling.',
  tradeoffs: [
    { option: 'Unified API (Converse, chat completions)', pros: 'One request shape, model swaps are config, easier gateways', cons: 'Lags vendor-specific features, lowest common denominator', useWhen: 'Default for application code' },
    { option: 'Provider-native passthrough (InvokeModel, rawPredict)', pros: 'Full vendor feature set, vendor docs apply directly', cons: 'Per-vendor code paths, harder swaps', useWhen: 'You need a specific feature the unified API lacks; isolate it' },
    { option: 'Vendor SDK pointed at the platform (AnthropicBedrock, AnthropicVertex, AzureOpenAI)', pros: 'Familiar SDK ergonomics, near-native features', cons: 'Ties code to one vendor family', useWhen: 'Single-vendor apps moving from public API to platform with minimal changes' },
  ],
  interview: [
    { level: 'basic', q: 'What do Bedrock, Vertex AI and Azure AI Foundry have in common?', a: 'A catalog of first-party, partner and open-weight models; a regional endpoint style; the cloud\'s own identity system instead of vendor keys; a network boundary that can be made private; quotas and provisioned capacity; and billing on the cloud invoice. Most also bundle managed RAG, guardrails, evaluation and fine-tuning. Once you know that shape, each platform is mostly vocabulary.' },
    { level: 'basic', q: 'What is a "deployment" in Azure AI Foundry?', a: 'A named instance of a model in your resource with a deployment type (Global Standard, Data Zone, regional Standard, Provisioned) and a TPM quota. You call the deployment name, not the model name, which lets you upgrade the underlying model or split traffic per team by creating separate deployments.' },
    { level: 'intermediate', q: 'Explain Bedrock Converse vs InvokeModel.', a: '**Converse** is a unified chat API: messages with content blocks, a system field, inferenceConfig, toolConfig and guardrailConfig, the same for every supported model, returning output, stopReason, usage and metrics. **InvokeModel** passes the vendor\'s native JSON body and returns its native response. I default to Converse for portability and use InvokeModel only for features not yet mapped, wrapped behind my client interface.' },
    { level: 'intermediate', q: 'What is a Bedrock cross-region inference profile and what is the catch?', a: 'A profile id like `us.anthropic...` or `eu....` that lets Bedrock route your on-demand request to any region in that geography to get more throughput. Many newer models are only on-demand through a profile. The catch is residency: data may be processed in another region inside the geography (or anywhere for `global.`), so you need that written into the data-handling decision, and IAM must allow the model ARNs in all destination regions.' },
    { level: 'intermediate', q: 'How do you get cost per request out of a platform call?', a: 'Read the usage block (Bedrock `usage.inputTokens/outputTokens`, Vertex `usage_metadata`, Azure `usage.prompt_tokens/completion_tokens`), multiply by the regional per-token price, and add cached-token or image pricing where relevant. Log it per request with team and feature labels. For attribution in the bill itself use application inference profiles with tags (Bedrock), request labels (Vertex) or separate deployments/resources with tags (Azure).' },
    { level: 'intermediate', q: 'You want to compare Claude and Llama for a task on Bedrock. What changes in your code?', a: 'Only the `modelId` if I use Converse; auth, endpoint, network and billing are the same. I still check per-model support for tool use, system prompts and max tokens, run both on the same eval set at the same temperature, and compare quality, latency (server and wall) and cost per thousand requests.' },
    { level: 'advanced', q: 'Your first Bedrock call works locally but fails in ECS with AccessDeniedException. How do you debug it?', a: 'Locally I am probably using an admin SSO profile. In ECS the task role is used, so I check: the task role (not the execution role) has `bedrock:InvokeModel` on the right ARN; if I call an inference profile, the policy allows both the profile ARN and the foundation-model ARNs in every destination region; model access is enabled in that account and region; any SCP or permissions boundary allows Bedrock; and if there is a VPC endpoint policy, it allows the action. CloudTrail shows the exact denied principal and resource.' },
    { level: 'advanced', q: 'A stakeholder says "moving to Vertex AI will improve our RAG quality". How do you respond?', a: 'The platform changes plumbing: identity, network, region, billing, maybe a managed retriever. Quality comes from chunking, retrieval design, prompts and evaluation, which stay ours. If they mean adopting Vertex AI Search or RAG Engine, that is a separate build-or-buy decision we should evaluate on our own eval set against our current pipeline before claiming an improvement.' },
    { level: 'basic', q: 'Name the Bedrock equivalents of Vertex Model Garden and Azure Content Safety.', a: 'The Bedrock model catalog (with model access) corresponds to Model Garden, and Bedrock Guardrails corresponds to Azure AI Content Safety filters (Vertex has safety settings and Model Armor).' },
  ],
  quiz: [
    { q: 'In Bedrock, which client performs Converse calls?', options: ['bedrock', 'bedrock-runtime', 'bedrock-agent', 'sagemaker-runtime'], answer: 1, explain: 'bedrock-runtime is the data plane (Converse, InvokeModel); bedrock is the control plane (catalog, guardrails, provisioned throughput).' },
    { q: 'In the AzureOpenAI client, the `model` argument should be:', options: ['The OpenAI model name, e.g. gpt-4o-mini', 'The resource name', 'The deployment name you created', 'The API version'], answer: 2, explain: 'Azure routes by deployment name; the underlying model version is configured on the deployment.' },
    { q: 'Why use Converse rather than InvokeModel by default?', options: ['It is cheaper per token', 'One request shape across models makes swaps a config change', 'It bypasses quotas', 'It is the only API that supports streaming'], answer: 1, explain: 'Converse normalises request and response formats across chat models.' },
    { q: 'Which is NOT something the managed platform gives you?', options: ['Cloud identity for model access', 'Consolidated billing', 'A retrieval design that fits your documents', 'Regional endpoints'], answer: 2, explain: 'Prompt quality, retrieval design, evals and product behaviour remain yours.' },
    { q: 'How do you authenticate to Vertex AI with the google-genai SDK in production?', options: ['A Gemini API key in the code', 'genai.Client(vertexai=True, project, location) with a service account / workload identity', 'Basic auth', 'An OpenAI key'], answer: 1, explain: 'Vertex uses Google Cloud identity through Application Default Credentials.' },
    { q: 'A Bedrock model id starting with "eu." is:', options: ['A model only for EU customers', 'A cross-region inference profile routing within EU regions', 'A deprecated model', 'A fine-tuned custom model'], answer: 1, explain: 'Geographic prefixes mark system-defined cross-region inference profiles.' },
  ],
  cheatsheet: [
    { k: 'Shared shape', v: 'catalog · endpoint · identity · network boundary · one bill' },
    { k: 'Bedrock clients', v: 'bedrock (control plane) · bedrock-runtime (Converse / InvokeModel)' },
    { k: 'Converse response', v: 'output.message.content[0].text · stopReason · usage.inputTokens/outputTokens · metrics.latencyMs' },
    { k: 'Inference profiles', v: 'us. / eu. / apac. / global. prefixes = cross-region routing (residency!)' },
    { k: 'Vertex client', v: 'genai.Client(vertexai=True, project=..., location=...)' },
    { k: 'Vertex usage', v: 'usage_metadata.prompt_token_count / candidates_token_count' },
    { k: 'Azure', v: 'AzureOpenAI(azure_endpoint, azure_ad_token_provider, api_version); model = deployment name' },
    { k: 'Claude on clouds', v: 'anthropic.AnthropicBedrock / anthropic.AnthropicVertex' },
    { k: 'Swap models', v: 'unified API → change model id only; re-run evals anyway' },
    { k: 'Not included', v: 'prompt quality, retrieval design, eval depth, product behaviour' },
  ],
  commonWrongAnswers: [
    { wrong: '"Bedrock is a model."', right: 'Bedrock is a platform that serves many vendors\' models (Anthropic, Meta, Mistral, Amazon Nova, and more).' },
    { wrong: '"In Azure you call gpt-4o by name."', right: 'You call the deployment name you created; the deployment points at a specific model version.' },
    { wrong: '"Converse supports every feature of every model."', right: 'It covers the common surface; some vendor features need InvokeModel or a vendor SDK.' },
  ],
  topicNotes: {
    'The shape all three share':
      'Bedrock, Vertex AI and Azure AI Foundry each offer a **catalog** of closed and open-weight models, a **regional endpoint**, **cloud identity** (IAM, service accounts, Entra ID), a **network boundary** that can be private, and **one bill** with quotas. Learn that skeleton and each platform becomes a variation.',
    'Reading a model catalog':
      'For each model note the provider, exact id and version, regions (and whether only via a cross-region profile), inference types (on-demand, provisioned, batch), features, context limits, lifecycle status and regional price. On Bedrock, `bedrock.list_foundation_models()` returns `modelLifecycle.status` (`ACTIVE`/`LEGACY`) and `inferenceTypesSupported`; trust the API for your own account and region.',
    'Invoking through the platform':
      'Platforms offer a **unified API** (Bedrock Converse, Vertex generateContent, Azure chat completions) and a **provider-native passthrough** (Bedrock InvokeModel with the vendor\'s JSON body). Default to unified for portability; use passthrough for vendor-specific features and isolate it behind your client wrapper.',
    'Same ideas, different vocabulary':
      'Model access (Bedrock) ≈ accepting terms in Model Garden (Vertex) ≈ creating a deployment (Azure). VPC endpoint ≈ Private Service Connect ≈ Private Endpoint. Provisioned Throughput model units ≈ GSUs ≈ PTUs. Guardrails ≈ safety settings / Model Armor ≈ Content Safety. Keep a mapping table and new docs read as dialects.',
    'Calling a hosted model':
      'Authenticate with cloud identity, call the regional endpoint, and confirm three things in the response: the text, the **token usage**, and something that identifies the exact model version. Then compute cost per call:\n\n```python\nr = brt.converse(modelId=M, messages=[{"role":"user","content":[{"text":q}]}])\nprint(r["usage"], r["metrics"]["latencyMs"])\n```',
    'Swapping models inside one catalog':
      'With a unified API, comparing two models is a `modelId` change: auth, network and billing stay the same. Run both on the same eval set with the same parameters and compare quality, latency and cost per thousand requests, while checking per-model feature support (tools, system prompts, images).',
    'What the platform does not give you':
      'The platform supplies plumbing, not product. Prompt quality, chunking and retrieval design, evaluation depth, refusal and escalation behaviour all remain your work. Moving platforms without changing these will not change quality, except where the model itself changes, which your evals must catch.',
  },
  videos: [
    { id: 'RxzTtf_kF4A', topic: 'Calling a hosted model', note: 'Builds an end-to-end chatbot on AWS Bedrock.' },
    { id: 'LeXyVnYX0Ok', topic: 'Calling a hosted model', note: 'Builds a chatbot on GCP Vertex AI.' },
  ],
  practice: {
    title: 'One prompt, two models, one platform',
    steps: [
      'Enable access to one closed model and one open-weight model on Bedrock (or deploy two models in Azure AI Foundry, or use Gemini plus a Model Garden open model on Vertex).',
      'List the catalog from code and record id, region, inference types and lifecycle for both.',
      'Run the two-model Converse script on 20 prompts from an earlier project\'s eval set.',
      'Tabulate quality (by your existing metric), p50/p95 latency and cost per 1,000 requests.',
      'Write a mapping table of the concepts you used onto the other two platforms.',
    ],
    stretch: ['Repeat one call with InvokeModel using the vendor-native body and note which fields you had to change.'],
  },
};
