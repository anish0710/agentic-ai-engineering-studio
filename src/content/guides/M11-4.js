export default {
  summary:
    'Models exist in specific regions, and the region you are allowed to use often decides which models you can design around. Plan for data residency (including India\'s DPDP Act and sector rules from RBI, SEBI, IRDAI and CERT-In), get retention and training terms in writing, and know what to do when the model you want is not in your region.',
  difficulty: 'intermediate',
  estMinutes: 60,
  whyInterviewersAsk: [
    'Indian BFSI, healthcare and government-adjacent employers ask "where does the prompt go?" before anything else.',
    'Cross-region inference profiles and "global" deployments quietly move processing; interviewers check you know that.',
    'Being able to state retention and training terms precisely is a sign you have shipped in a regulated setting.',
    'It links engineering choices to the governance requirements from Level 8 (residency, deletion, third-party processing).',
  ],
  keyTerms: [
    { term: 'Data residency', definition: 'Where data is stored and processed geographically. A requirement might say "processed only in India" or "only in the EU".' },
    { term: 'Data localisation', definition: 'A legal or regulatory rule that some data must be stored (and sometimes processed) inside a country, e.g. RBI\'s rule for payment system data.' },
    { term: 'Cross-region inference', definition: 'Platform routing that sends your request to another region for capacity (Bedrock inference profiles, Azure Global/Data Zone deployments, Vertex global endpoint).' },
    { term: 'Data zone', definition: 'An Azure deployment type that keeps processing inside a geography (e.g. US or EU) rather than globally.' },
    { term: 'Retention', definition: 'How long the platform keeps prompts, outputs, files or logs, and for what purpose (abuse monitoring, caching, stateful features).' },
    { term: 'Training use', definition: 'Whether customer data may be used to train or improve models. The managed platforms commit not to by default; verify the current terms.' },
    { term: 'Sub-processor', definition: 'A third party the platform uses to process your data, e.g. a model vendor. Platforms typically run partner models on their own infrastructure so the vendor does not see the data.' },
    { term: 'Documented exception', definition: 'A signed, time-bound approval to deviate from a policy (e.g. process in another region) with stated compensating controls.' },
  ],
  concept: {
    analogy:
      'Think of a passport for your data. Each piece of data has a list of countries it may enter (**residency**), some data must never leave home (**localisation**), every border crossing must be stamped (**audit**), and hotels must tell you how long they keep your luggage and whether they look inside (**retention and training terms**). Booking the best hotel is pointless if your data\'s passport does not allow entry to that country.',
    plain:
      'Every model on a managed platform runs in particular regions. If your data must stay in India, your shortlist is the models available in Mumbai (ap-south-1 / asia-south1 / Central India) or Hyderabad/Delhi/Pune-equivalent regions, not the full catalog. Some convenient features silently route requests across regions. Before you design, write down where data is stored, where it is processed, how long anything is kept, and under whose terms, and get that confirmed in documents, not in blog posts.',
    precise:
      'For each data flow you need to state: **storage location** (vector store, logs, files, batch buckets), **processing location** (the region where inference runs, including any cross-region routing), **retention** (none, transient in memory, cached for N hours, abuse-monitoring logs for up to N days, stateful objects until deleted), **access** (who at the provider or vendor can see it, under which conditions) and **terms** (DPA/service terms, training-use commitments, sub-processor list). Routing features change processing location: Bedrock `us./eu./apac.` profiles stay within a geography and `global.` may go anywhere; Azure Global Standard may process in any Azure region, Data Zone within the zone, Standard/regional in the resource region; Vertex regional endpoints process in-region while the `global` endpoint does not guarantee a region.',
    internals: [
      {
        heading: '1. Models exist per region',
        body:
          'Catalogs are not uniform. A model may be on-demand in us-east-1, available only through a cross-region profile in eu-west-1, and absent in ap-south-1. Newer, larger models typically land in US regions first. So the workflow is: **fix the permitted regions first, then list the models available there, then evaluate**. Re-check periodically, because catalogs expand region by region.',
      },
      {
        heading: '2. India: the rules that sit above your architecture',
        body:
          '| Source | What it means for AI workloads (simplified; confirm with counsel) |\n|---|---|\n| **DPDP Act 2023 + DPDP Rules 2025** | Personal data processing needs a lawful basis, purpose limitation, security safeguards, breach notification and erasure. Cross-border transfer is allowed except to countries the government restricts, but sector rules can be stricter. Obligations phase in over the rules\' transition period. |\n| **RBI payment data storage (2018)** | Payment system data must be stored only in India; if processed abroad it must be brought back and deleted abroad within the stipulated time. Banks often apply "India only" to all customer data. |\n| **SEBI cloud framework** | Regulated entities must keep data within India and retain audit and access rights over cloud providers. |\n| **IRDAI** | Insurers must keep policyholder records in India. |\n| **CERT-In directions (2022)** | ICT system logs must be kept for 180 days within Indian jurisdiction and incidents reported quickly. Your model-call logs count. |\n\nPractical effect: for a bank or insurer, assume **processing in India** and **logs in India**, and treat any cross-region routing as an exception requiring sign-off.',
      },
      {
        heading: '3. Retention and training terms, in writing',
        body:
          'Read the platform\'s data-privacy page and service terms for your exact features, and record the answers:\n\n- **Bedrock:** states it does not store or log prompts and completions, does not use them to train models, and does not share them with model providers; data you *choose* to store (invocation logs, knowledge bases, agent memory, batch S3) is yours to govern.\n- **Azure OpenAI / Foundry:** prompts and outputs are not used to train models; abuse monitoring may retain data for up to 30 days unless you are approved for modified abuse monitoring; stateful features (stored completions, Assistants/threads, files, batch) store data until deleted.\n- **Vertex AI:** customer data is not used to train models without permission; some features cache data (e.g. Gemini in-memory caching for up to 24 hours, which can be disabled) and abuse-monitoring or grounding features have their own retention.\n\nThese statements change; quote the document and date in your decision record.',
      },
      {
        heading: '4. When your model is not in your region',
        body:
          'Options, in order of preference:\n\n1. **Use a different model** that is in-region and passes your evals (often a smaller or open-weight model).\n2. **Self-host open weights** in-region (vLLM on GPUs in your account) if no managed option fits.\n3. **Cross-region within an approved geography** (e.g. an APAC profile) if the rules allow processing abroad but not storage; record that nothing is stored outside the home region.\n4. **A documented exception**: which data classes, which region, which compensating controls (redaction/pseudonymisation before the call, no logging abroad), owner, expiry date.\n\nWhat you must not do: quietly switch to a `global.` profile because the quota is higher.',
      },
    ],
  },
  animations: [
    {
      title: 'Where does the prompt actually go?',
      nodes: [
        { id: 'app', label: 'App in ap-south-1', icon: 'server' },
        { id: 'client', label: 'Residency guard', sub: 'allow-listed ids', icon: 'shield' },
        { id: 'local', label: 'Model in ap-south-1', icon: 'llm' },
        { id: 'xregion', label: 'apac./global. profile', sub: 'other regions', icon: 'cloud' },
        { id: 'logs', label: 'Logs bucket', sub: 'ap-south-1, KMS', icon: 'db' },
      ],
      steps: [
        { from: 'app', to: 'client', label: 'Request with data class=PII', detail: 'The app tags each call with the data classification of its prompt.' },
        { from: 'client', to: 'client', label: 'Check allow-list', detail: 'The guard maps data class to permitted model ids and regions. PII is allowed only on in-region model ids; global. and apac. profiles are rejected.' },
        { from: 'client', to: 'local', label: 'In-region invoke', detail: 'The call goes to bedrock-runtime.ap-south-1 with a regional model id, so processing stays in Mumbai.' },
        { from: 'client', to: 'xregion', label: 'Blocked for PII', detail: 'Had the code used an apac. profile, Bedrock could process the request in Tokyo, Singapore or Sydney. The guard refuses unless a documented exception exists.' },
        { from: 'local', to: 'logs', label: 'Log in-country', detail: 'Invocation logs and app logs land in an ap-south-1 bucket with 180-day retention, satisfying CERT-In style log requirements.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Which models can I use in my permitted regions?',
      language: 'python',
      code: `# uv add boto3
import boto3

PERMITTED = ["ap-south-1", "ap-south-2"]   # Mumbai, Hyderabad

for region in PERMITTED:
    bedrock = boto3.client("bedrock", region_name=region)
    try:
        models = bedrock.list_foundation_models(byOutputModality="TEXT")["modelSummaries"]
    except Exception as exc:
        print(region, "-> error", type(exc).__name__)
        continue
    direct = [m["modelId"] for m in models if "ON_DEMAND" in m.get("inferenceTypesSupported", [])]
    print(f"{region}: {len(direct)} text models invocable on demand in-region")
    for mid in sorted(direct)[:8]:
        print("   ", mid)

    # Inference profiles: where could a request be processed?
    for p in bedrock.list_inference_profiles()["inferenceProfileSummaries"]:
        dest = sorted({m["modelArn"].split(":")[3] for m in p["models"]})
        outside = [r for r in dest if r not in PERMITTED]
        flag = "  <-- leaves permitted regions" if outside else ""
        print(f"    profile {p['inferenceProfileId']}: {dest}{flag}")`,
      explanation:
        'This turns "is model X available in India?" into a fact for **your account**. The second half reads each inference profile\'s destination model ARNs (the region is the 4th ARN field) and flags profiles that could process data outside the permitted list. Run it before design reviews and on a schedule, since catalogs change.',
      output: "ap-south-1: 14 text models invocable on demand in-region\n    amazon.titan-text-express-v1\n    anthropic.claude-3-haiku-20240307-v1:0\n    meta.llama3-8b-instruct-v1:0\n    ...\n    profile apac.anthropic.claude-3-5-sonnet-20241022-v2:0: ['ap-northeast-1', 'ap-south-1', 'ap-southeast-1', 'ap-southeast-2']  <-- leaves permitted regions",
    },
    {
      title: 'A residency guard in your model client',
      language: 'python',
      code: `from dataclasses import dataclass

import boto3

# Policy as data: data class -> allowed (region, model id) pairs
POLICY = {
    "public":   {("ap-south-1", "apac.anthropic.claude-3-5-sonnet-20241022-v2:0"),
                 ("ap-south-1", "anthropic.claude-3-haiku-20240307-v1:0")},
    "pii":      {("ap-south-1", "anthropic.claude-3-haiku-20240307-v1:0"),
                 ("ap-south-1", "meta.llama3-8b-instruct-v1:0")},
    "payments": {("ap-south-1", "meta.llama3-8b-instruct-v1:0")},
}
CROSS_REGION_PREFIXES = ("us.", "eu.", "apac.", "global.")

class ResidencyViolation(Exception):
    pass

@dataclass
class Call:
    data_class: str
    region: str
    model_id: str

def check(call: Call) -> None:
    allowed = POLICY.get(call.data_class, set())
    if (call.region, call.model_id) not in allowed:
        raise ResidencyViolation(f"{call.data_class} not allowed on {call.model_id} in {call.region}")
    if call.data_class != "public" and call.model_id.startswith(CROSS_REGION_PREFIXES):
        raise ResidencyViolation("cross-region profile used for restricted data")

def converse(call: Call, text: str) -> str:
    check(call)
    brt = boto3.client("bedrock-runtime", region_name=call.region)
    r = brt.converse(modelId=call.model_id,
                     messages=[{"role": "user", "content": [{"text": text}]}])
    return r["output"]["message"]["content"][0]["text"]

for c in [Call("pii", "ap-south-1", "anthropic.claude-3-haiku-20240307-v1:0"),
          Call("pii", "ap-south-1", "apac.anthropic.claude-3-5-sonnet-20241022-v2:0")]:
    try:
        check(c)
        print("OK      ", c.model_id)
    except ResidencyViolation as e:
        print("BLOCKED ", e)`,
      explanation:
        'Residency rules belong in **code and config**, not in a wiki page. The guard fails closed: unknown data classes have no allowed models. Pair it with an organisation-level control (an SCP that denies Bedrock outside permitted regions, or an Azure Policy restricting deployment types) so a bypass in code is still blocked by the cloud.',
      output: 'OK       anthropic.claude-3-haiku-20240307-v1:0\nBLOCKED  pii not allowed on apac.anthropic.claude-3-5-sonnet-20241022-v2:0 in ap-south-1',
    },
    {
      title: 'The data-handling record for one workload',
      language: 'yaml',
      code: `workload: loan-document-assistant
owner: lending-platform-team
data_classes: [pii, financial]
legal_basis: [DPDP Act 2023 - consent at onboarding, RBI outsourcing guidelines]
storage:
  documents: s3://lending-docs-aps1 (ap-south-1, SSE-KMS cmk/lending)
  vectors: aurora-postgres pgvector (ap-south-1)
  app_logs: cloudwatch ap-south-1, retention 180d
  invocation_logs: disabled (decision D-14: no prompt content stored)
processing:
  model: anthropic.claude-3-haiku-20240307-v1:0
  region: ap-south-1 (regional id, no cross-region profile)
  embeddings: amazon.titan-embed-text-v2:0 in ap-south-1
retention_at_provider:
  statement: "Bedrock does not store or log prompts/completions or use them for training"
  source: AWS Bedrock data protection docs, retrieved 2026-11-02
access: no model-provider access to prompts (runs in AWS-operated accounts)
deletion: customer erasure request -> delete S3 objects + vector rows by customer_id within 7 days
exceptions: none
review_by: 2027-05-01`,
      explanation:
        'This is the artefact an auditor asks for and the Level 8 governance work expects: **where data goes, where it is processed, how long it is kept, under whose terms**, with the source and date of every claim. Keep it in the repo next to the infrastructure code and update it in the same pull request as any routing change.',
    },
  ],
  gotchas: [
    { title: 'Cross-region profiles change processing location', body: 'Bedrock `apac.`/`eu.`/`us.` profiles route within a geography and `global.` can route anywhere. Azure Global Standard deployments can process in any region. Using them for "more quota" can silently break residency.' },
    { title: 'Storage-only thinking', body: 'Teams check that the vector DB is in India and forget that inference, batch outputs, evaluation jobs and logs may be elsewhere. Residency covers every copy and every processing step.' },
    { title: 'Stateful features retain data', body: 'Stored completions, Assistants threads, agent memory, prompt caches and batch buckets keep data beyond the request. Each needs its own retention and deletion story.' },
    { title: 'Terms quoted from memory', body: 'Retention and training terms change and differ per feature. Quote the document, URL and retrieval date in the record and review it periodically.' },
    { title: 'Forgetting logs are data', body: 'Error logs that include the prompt, tracing spans with full messages, and eval datasets built from production traffic all carry the same residency obligations as the source data.' },
  ],
  productionReality:
    '**Typical failures:** an engineer switches to a cross-region profile to fix throttling and data starts being processed abroad; an observability SaaS in the US receives full prompts via tracing; a new model is needed but only exists in US regions, so the project stalls; an auditor asks for retention terms and nobody can show a source.\n\n**How to prevent and detect:** enforce region and model allow-lists in code and with SCPs/Azure Policy/org policies; scan CloudTrail for model ids with cross-region prefixes; keep tracing exporters in-region or redact content; maintain the data-handling record in version control and require review on changes.',
  tradeoffs: [
    { option: 'Regional model only', pros: 'Simple, compliant by construction', cons: 'Smaller model choice, lower default quota', useWhen: 'Regulated data with in-country processing requirements' },
    { option: 'Cross-region within approved geography', pros: 'More models and capacity', cons: 'Processing abroad; needs legal sign-off and records', useWhen: 'Rules restrict storage location but allow processing in the geography' },
    { option: 'Self-host open weights in-region', pros: 'Any open model, full control, in-country', cons: 'GPU capacity and ops burden', useWhen: 'Required capability missing from regional catalog' },
    { option: 'Documented exception', pros: 'Unblocks a specific need', cons: 'Expires, needs compensating controls, audit attention', useWhen: 'Short-term, narrow data classes, with redaction' },
  ],
  interview: [
    { level: 'basic', q: 'Why does region decide model choice on a managed platform?', a: 'Each model is offered only in certain regions. If policy says data must be processed in India, the shortlist is whatever is invocable in the Indian regions, not the global catalog. So you fix the region first, list available models, then evaluate.' },
    { level: 'intermediate', q: 'What is the residency risk with Bedrock cross-region inference profiles?', a: 'A profile like `apac.` lets Bedrock process the request in any region in that geography, and `global.` anywhere, to get more throughput. Data is not stored there, but it is processed there. For data that must be processed in-country, you must use regional ids or get a documented exception. IAM and SCPs can enforce this.' },
    { level: 'intermediate', q: 'Summarise Indian regulatory expectations relevant to an LLM app at a bank.', a: 'The DPDP Act and Rules set consent, purpose limitation, safeguards, breach notification and erasure obligations, with cross-border transfer allowed except to restricted countries. Above that, RBI requires payment data to be stored in India, SEBI and IRDAI expect regulated data in India, and CERT-In requires logs for 180 days in Indian jurisdiction. Banks usually translate that into "store and process in India, logs in India", so I design for in-region models and in-region logging and treat anything else as an exception.' },
    { level: 'intermediate', q: 'What questions do you answer in a data-handling record?', a: 'Which data classes; where each copy is stored (documents, vectors, logs, batch, evals); where inference runs, including any routing; how long the platform and we retain each item and why; who can access it; whether it is used for training; how deletion requests propagate; the contractual sources with dates; and any exceptions with owner and expiry.' },
    { level: 'advanced', q: 'The model your product team wants is only available in US regions. Data must stay in India. What do you do?', a: 'First evaluate in-region alternatives (other closed models, or open weights on Bedrock or self-hosted vLLM in Mumbai) on our eval set; often a smaller model plus better retrieval closes the gap. If the gap is real, check whether some traffic carries no personal data and could use the US model under an exception with redaction. If neither works, document the trade-off and timeline, monitor the catalog for regional availability and keep the client abstraction ready to switch.' },
    { level: 'advanced', q: 'How do you make residency enforceable rather than a guideline?', a: 'Three layers: an allow-list in the model client mapping data class to permitted model ids and regions (fail closed); cloud-level policies (SCP denying Bedrock outside approved regions, Azure Policy restricting deployment types, GCP org policy on resource locations); and detection, scanning audit logs for disallowed model ids or regions and alerting. Plus the decision record reviewed in pull requests.' },
    { level: 'basic', q: 'Do Bedrock, Azure OpenAI and Vertex train on your prompts?', a: 'Their published terms say customer prompts and outputs are not used to train models by default. Azure may retain data for abuse monitoring for up to 30 days unless you get modified abuse monitoring; Vertex has some caching and feature-specific retention; Bedrock says it does not store prompts. I always quote the current document and date rather than relying on memory.' },
    { level: 'intermediate', q: 'Which places outside the model call often break residency?', a: 'Tracing and observability exporters sending full prompts to a SaaS in another region, error trackers capturing request bodies, eval datasets copied to a notebook environment, batch inference buckets, and prompt caches or stored conversation features. Each copy counts.' },
  ],
  quiz: [
    { q: 'An Azure deployment that keeps processing within the EU geography is:', options: ['Global Standard', 'Data Zone Standard (EU)', 'Developer', 'Any deployment in an EU resource'], answer: 1, explain: 'Data Zone deployments keep processing inside the zone; Global can process anywhere.' },
    { q: 'Which Bedrock model id is safest for "process only in ap-south-1"?', options: ['global.anthropic...', 'apac.anthropic...', 'A regional id invoked in ap-south-1', 'us.meta...'], answer: 2, explain: 'Regional ids invoked in that region are processed there; profiles route across regions.' },
    { q: 'CERT-In 2022 directions require logs to be kept:', options: ['30 days anywhere', '180 days within Indian jurisdiction', '7 years in the EU', 'Not at all'], answer: 1, explain: 'ICT logs for 180 days within India, which includes your model-call logs.' },
    { q: 'Which is NOT a residency concern?', options: ['Tracing exporter in another region', 'Batch inference output bucket', 'Temperature setting', 'Prompt caching'], answer: 2, explain: 'Temperature has nothing to do with where data goes.' },
    { q: 'Best first option when your desired model is not in your required region:', options: ['Silently use a global profile', 'Evaluate an in-region alternative model', 'Store data abroad', 'Wait indefinitely'], answer: 1, explain: 'An in-region model that passes evals avoids exceptions entirely.' },
  ],
  cheatsheet: [
    { k: 'Order of work', v: 'permitted regions → available models → evals' },
    { k: 'Bedrock routing', v: 'regional id = in-region · us./eu./apac. = geography · global. = anywhere' },
    { k: 'Azure routing', v: 'Standard = region · Data Zone = US/EU zone · Global = any region' },
    { k: 'Vertex routing', v: 'regional endpoint = in-region · global endpoint = no region guarantee' },
    { k: 'India', v: 'DPDP Act/Rules · RBI payment data in India · SEBI/IRDAI · CERT-In 180-day logs' },
    { k: 'Record', v: 'storage, processing, retention, access, training use, deletion, sources+dates' },
    { k: 'Hidden copies', v: 'traces, error logs, batch buckets, caches, eval sets, stored threads' },
    { k: 'Enforce', v: 'client allow-list + SCP/Azure Policy/org policy + audit-log alerts' },
    { k: 'Not in region?', v: 'other model → self-host in-region → approved geography → documented exception' },
  ],
  commonWrongAnswers: [
    { wrong: '"Our vector DB is in Mumbai, so we are compliant."', right: 'Residency covers processing and every copy: inference location, logs, traces, batch and caches.' },
    { wrong: '"Cross-region inference only affects latency."', right: 'It changes where data is processed, which is a residency decision.' },
    { wrong: '"DPDP forbids sending any data abroad."', right: 'DPDP allows transfer except to restricted countries; sector regulators (RBI, SEBI, IRDAI) impose stricter localisation.' },
  ],
  topicNotes: {
    'Models exist per region':
      'Each catalog entry is available only in some regions, sometimes only through cross-region profiles. Fix the permitted regions first and list what is invocable there from the API (`list_foundation_models` per region), then evaluate. Re-check periodically as catalogs expand.',
    'Data residency & localization':
      'Residency is where data is stored and processed; localisation is a rule that it must stay in a country. In India, the DPDP Act and Rules set baseline personal-data duties, while RBI (payment data), SEBI, IRDAI and CERT-In (180-day logs in India) impose stricter location requirements. For BFSI, assume in-country processing and logging unless legal says otherwise.',
    'Retention & training terms in writing':
      'Record what the platform logs, for how long, who can see it and whether it trains on your data, with the source document and date. Bedrock states it does not store prompts or train on them; Azure may keep abuse-monitoring data up to 30 days; Vertex has feature-specific caching. Stateful features you enable (threads, caches, invocation logs, batch) are additional retention.',
    'Connecting back to governance':
      'Level 8 named residency, deletion and third-party processing as requirements; this module turns them into concrete settings: regional model ids, in-region log buckets with retention, CMKs, deletion workflows and a data-handling record in version control. Each governance requirement should map to a control you can show.',
    'When your model is not in your region':
      'Prefer an in-region alternative that passes evals, then self-hosted open weights in-region, then cross-region within an approved geography, and only then a documented, time-bound exception with redaction. Never quietly switch to a global profile to get capacity.',
  },
  videos: [],
  practice: {
    title: 'Write the data-handling record for your app',
    steps: [
      'Run the region scan for your permitted regions and list the models you may design around.',
      'Trace every copy of a prompt in your app: request, logs, traces, caches, eval datasets, batch outputs.',
      'Fill in the YAML record with sources and dates for each retention claim.',
      'Add the residency guard to your model client and a test that a cross-region profile is rejected for PII.',
    ],
    stretch: ['Write an SCP or Azure Policy that blocks model invocation outside permitted regions and test it in a sandbox account.'],
  },
};
