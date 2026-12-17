export default {
  summary:
    'What LLMOps is, how it differs from classic MLOps, and why an LLM application is harder to operate than ordinary software: behaviour can change without a code change, so a release must version code, prompts, model, retrieval config, index and tools together.',
  difficulty: 'intermediate',
  estMinutes: 60,
  whyInterviewersAsk: [
    'It separates people who have shipped an LLM feature to real users from people who have only built demos in a notebook.',
    'The "what can change behaviour without a code change?" question quickly reveals whether a candidate understands prompts, provider model updates and index drift.',
    'Teams hiring for AI engineer / forward deployed engineer roles expect you to own the system after launch: cost, quality and incidents.',
    'It frames every later question in this level (eval gates, guardrails, CI/CD, monitoring, rollbacks), so interviewers often open with it.',
  ],
  keyTerms: [
    { term: 'LLMOps', definition: 'The practice of shipping, operating and continuously improving applications built on large language models: versioning, evaluating, guarding, deploying, monitoring and fixing them.' },
    { term: 'MLOps', definition: 'The older practice of training, deploying and monitoring your own ML models: data pipelines, feature stores, training runs, model registries and drift detection.' },
    { term: 'Application LLMOps', definition: 'Operating a product built on top of someone else\'s model (OpenAI, Anthropic, Gemini, a hosted open model). Most teams do this.' },
    { term: 'Model LLMOps', definition: 'Training, fine-tuning and hosting the model yourself: GPUs, training pipelines, serving engines like vLLM, model registries.' },
    { term: 'Release', definition: 'The full set of things that determine behaviour: code + prompts + model version + retrieval config + index contents + tool definitions, versioned together.' },
    { term: 'Silent change', definition: 'A behaviour change nobody deployed: a provider updates the model behind an alias, someone edits a prompt in a UI, or the index is re-ingested.' },
    { term: 'Non-determinism', definition: 'The same input can produce different outputs because of sampling, provider-side batching and model updates, so exact-match tests do not work.' },
    { term: 'Unit economics', definition: 'Cost per request (tokens × price + infrastructure). In LLM apps every request has a direct marginal cost, unlike most web traffic.' },
  ],
  concept: {
    analogy:
      'Running an LLM application is like running a restaurant where **the head chef is a contractor who can be swapped overnight without telling you**. The recipes (prompts) are on sticky notes anyone can edit, the pantry (your vector index) is restocked by a night shift, and every plate you serve costs you real money in ingredients (tokens). A normal restaurant only worries about the kitchen staff it hired (your code). You have to write down which chef, which recipe version and which pantry delivery produced every plate, taste-test before changing any of them, and watch the bill.',
    plain:
      'Classic software only changes when someone deploys new code. An LLM application changes whenever **any** of its ingredients change: the prompt text, the model behind the API, the retrieval settings, the documents in the index, or the tools an agent can call. LLMOps is the discipline of treating all of those as one versioned release, testing a release with evaluations (not just unit tests), putting safety checks around the model at runtime, deploying it reliably, and watching quality, latency and cost once real users arrive.',
    precise:
      'LLMOps is the set of practices and tooling for the lifecycle of LLM-powered systems: **track** (experiments and prompt versions), **evaluate** (offline eval suites as release gates), **guard** (runtime input/output/agent checks), **serve** (APIs with streaming, timeouts, health checks), **ship** (CI/CD producing immutable, tagged artifacts), **deploy** (cloud infrastructure with safe rollouts and scaling), **monitor** (metrics, traces, online evals, cost) and **improve** (feed production failures back into the eval suite). It overlaps with MLOps in its emphasis on reproducibility, monitoring and automation, but it departs in what is versioned (prompts and configs rather than weights), how quality is measured (LLM-as-judge and task metrics rather than accuracy on a labelled test set), and in the dominant operational risks (provider dependency, prompt regressions, token cost, agent loops).',
    internals: [
      {
        heading: '1. LLMOps vs MLOps side by side',
        body:
          '| Concern | Classic MLOps | Application LLMOps |\n|---|---|---|\n| What you own | Training data, features, weights | Prompts, retrieval, tools, orchestration code |\n| Main artifact | A trained model file | A release manifest (code + prompts + model id + config + index + tools) |\n| Quality check | Accuracy/F1/AUC on a labelled test set | Eval suite: faithfulness, relevance, task completion, LLM-as-judge, human review |\n| Typical drift | Input data distribution shifts | Provider model updates, prompt edits, stale index, user behaviour shifts |\n| Cost driver | Training compute, batch inference | Per-request tokens, every single call |\n| Failure shape | Wrong prediction | Confident hallucination, injection, runaway agent, cost spike |\n| Rollback | Redeploy previous weights | Move a prompt label, redeploy previous image, switch model, rebuild index |\n\nThe tooling overlaps (MLflow, Docker, CI/CD, Prometheus), but the questions you ask of it change.',
      },
      {
        heading: '2. Application vs model LLMOps',
        body:
          '**Application LLMOps** (this level): you call a hosted model and own everything around it. Your hard problems are prompt/version management, evaluation, guardrails, latency, provider limits and cost.\n\n**Model LLMOps**: you also fine-tune or host the model. Add GPU capacity planning, training pipelines (PEFT/TRL), model registries, serving engines (vLLM, TGI), quantisation and throughput tuning.\n\nMost product teams are 90% application LLMOps. Even teams that fine-tune usually wrap the fine-tuned model in the same application lifecycle.',
      },
      {
        heading: '3. Why LLM systems are hard to operate',
        body:
          '- **Non-deterministic outputs**: you cannot assert `output == expected`; you need graded metrics, tolerance bands and repeated runs.\n- **Prompts change behaviour without a code change**: a one-word edit can halve faithfulness, and it may not go through code review at all.\n- **Provider-side updates**: an alias like `gpt-4o` or `claude-sonnet-4-5` can point to a new snapshot; deprecations force migrations on the provider\'s schedule.\n- **Cost on every request**: a long context or an agent that loops ten times is a direct bill. A bug can cost thousands overnight.\n- **Hidden dependencies**: the answer depends on what is in the index today, which tools are reachable, and on rate limits you do not control.',
      },
      {
        heading: '4. A release is a manifest, not a commit',
        body:
          'Write the release down as data, and attach its id to every trace:\n\n```yaml\nrelease: rag-api@2026.12.16-3\ncode: git:9f3c2ab\nimage: ghcr.io/acme/rag-api:9f3c2ab\nmodel: {provider: openai, id: gpt-4.1-mini-2025-04-14, temperature: 0.1}\nprompts: {rag-system: v7, query-rewrite: v3}\nretrieval: {embedder: text-embedding-3-small, chunk_size: 800, overlap: 120, top_k: 5, reranker: on}\nindex: {collection: docs_v12, built_from: s3://acme-docs@2026-12-15, doc_count: 18422}\ntools: {search_orders: v2, refund: v1}\neval: {suite: rag-eval@v5, faithfulness: 0.91, answer_relevancy: 0.88}\n```\n\nIf any line changes, it is a new release and goes through the same gate.',
      },
      {
        heading: '5. Operating RAG vs operating agents',
        body:
          '| | RAG application | Agent |\n|---|---|---|\n| Typical incident | Stale or partial index, retrieval drift, chunking change | Runaway loop, wrong tool, tool outage, bad arguments |\n| Cost profile | Predictable: ~1–2 model calls per request | Variable: N steps × context that grows each step |\n| Key metrics | Faithfulness, context precision/recall, "no answer" rate | Task completion, tool-selection accuracy, steps per task, spend per task |\n| Key guards | Grounding checks, citation checks | Step caps, spend caps, tool-argument validation, human approval for side effects |\n| Rollback lever | Prompt rollback, index rebuild/alias swap | Prompt rollback, disable a tool, lower step cap |',
      },
      {
        heading: '6. The lifecycle this level follows',
        body:
          '**track → evaluate → guard → serve → ship → deploy → monitor → improve**\n\n1. Track experiments and prompt versions (MLflow, Langfuse) — M10.3\n2. Turn the eval set into a release gate (DeepEval in CI) — M10.4\n3. Wrap the model with runtime guardrails — M10.5\n4. Serve via FastAPI with streaming in Docker — M10.6\n5. Ship through GitHub Actions to a registry — M10.7\n6. Deploy on AWS with CodeDeploy, ALB and Auto Scaling — M10.8\n7. Monitor with Prometheus, Grafana and tracing (OpenTelemetry/Langfuse) — M10.9\n8. Improve: incidents, rollbacks, failures back into the suite — M10.10',
      },
    ],
  },
  animations: [
    {
      title: 'The LLMOps lifecycle: one change from idea to production and back',
      nodes: [
        { id: 'dev', label: 'Track', sub: 'MLflow + prompt registry', icon: 'chart' },
        { id: 'gate', label: 'Evaluate', sub: 'eval suite in CI', icon: 'shield' },
        { id: 'ship', label: 'Ship', sub: 'tagged image', icon: 'container' },
        { id: 'prod', label: 'Serve & deploy', sub: 'AWS, guarded API', icon: 'cloud' },
        { id: 'mon', label: 'Monitor', sub: 'metrics + traces', icon: 'eye' },
      ],
      steps: [
        { from: 'dev', to: 'dev', label: 'Try a change', detail: 'An engineer lowers top_k from 8 to 5 and edits the system prompt. Both are logged as a run in MLflow with params, eval scores and sample outputs.' },
        { from: 'dev', to: 'gate', label: 'Open a pull request', detail: 'The prompt version and config change go through the same PR as code, so they trigger the same pipeline.' },
        { from: 'gate', to: 'gate', label: 'Run eval suite', detail: 'Unit tests pass, then DeepEval scores faithfulness and relevance against the baseline. A metric below threshold fails the build.' },
        { from: 'gate', to: 'ship', label: 'Build & tag image', detail: 'Only a passing commit is built into an image tagged with its commit SHA and pushed to the registry.' },
        { from: 'ship', to: 'prod', label: 'Deploy with health checks', detail: 'Staging deploys automatically, production after approval. Guardrails run on every request in front of and behind the model.' },
        { from: 'prod', to: 'mon', label: 'Emit metrics and traces', detail: 'Every request carries release id, prompt version and model id into Prometheus metrics and Langfuse/OpenTelemetry traces.' },
        { from: 'mon', to: 'mon', label: 'Spot a failure', detail: 'An online eval flags low faithfulness on refund questions; user thumbs-down confirm it.' },
        { from: 'mon', to: 'dev', label: 'Feed it back', detail: 'The failing traces become new eval cases, so the next release is measured against them. The loop closes.' },
      ],
    },
    {
      title: 'A silent change: the model alias moves',
      nodes: [
        { id: 'provider', label: 'Provider', sub: 'model alias', icon: 'llm' },
        { id: 'app', label: 'Your app', sub: 'unchanged code', icon: 'server' },
        { id: 'users', label: 'Users', icon: 'user' },
        { id: 'obs', label: 'Monitoring', sub: 'traces + online evals', icon: 'chart' },
      ],
      steps: [
        { from: 'provider', to: 'provider', label: 'Alias points to new snapshot', detail: 'The unpinned alias your app uses now resolves to a newer model. No email, no deploy on your side.' },
        { from: 'app', to: 'provider', label: 'Same prompt, same code', detail: 'Your app sends exactly what it sent yesterday.' },
        { from: 'provider', to: 'app', label: 'Different style of answer', detail: 'The new snapshot is more verbose and ignores your "answer only from context" instruction more often.' },
        { from: 'app', to: 'users', label: 'Users see the regression', detail: 'Answers include facts not in the documents. No error is raised: the HTTP status is still 200.' },
        { from: 'app', to: 'obs', label: 'response.model changes in traces', detail: 'If you log the model id returned by the API, a dashboard shows the new snapshot name appearing.' },
        { from: 'obs', to: 'obs', label: 'Online faithfulness drops', detail: 'Sampled judge scores fall from 0.91 to 0.78. Fix: pin dated model ids and re-run the eval suite before any model change.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'A release manifest with a stable fingerprint',
      language: 'python',
      code: `# uv add pydantic
import hashlib
import json

from pydantic import BaseModel, Field


class ModelCfg(BaseModel):
    provider: str
    id: str = Field(description="Pinned, dated snapshot - never a floating alias")
    temperature: float = 0.1


class RetrievalCfg(BaseModel):
    embedder: str
    chunk_size: int
    overlap: int
    top_k: int
    reranker: bool


class Release(BaseModel):
    code_sha: str
    model: ModelCfg
    prompts: dict[str, int]          # prompt name -> registry version
    retrieval: RetrievalCfg
    index_collection: str
    tools: dict[str, str]            # tool name -> schema version

    def fingerprint(self) -> str:
        """Same inputs -> same id. Any behaviour-changing edit -> new id."""
        canonical = json.dumps(self.model_dump(), sort_keys=True)
        return hashlib.sha256(canonical.encode()).hexdigest()[:12]


base = Release(
    code_sha="9f3c2ab",
    model=ModelCfg(provider="openai", id="gpt-4.1-mini-2025-04-14"),
    prompts={"rag-system": 7, "query-rewrite": 3},
    retrieval=RetrievalCfg(embedder="text-embedding-3-small", chunk_size=800, overlap=120, top_k=5, reranker=True),
    index_collection="docs_v12",
    tools={},
)
candidate = base.model_copy(update={"prompts": {"rag-system": 8, "query-rewrite": 3}})

print("baseline :", base.fingerprint())
print("candidate:", candidate.fingerprint())
print("same release?", base.fingerprint() == candidate.fingerprint())`,
      explanation:
        'The point is not the hashing, it is the habit: **everything that can change behaviour lives in one object**. A prompt bump with no code change still produces a new release id. Attach this id to every log line, trace and MLflow run so "which release produced this answer?" has an exact answer.',
      output: 'baseline : 3c9e41d07a2b   (your hash values will differ)\ncandidate: 81f0b6c2e94d\nsame release? False',
    },
    {
      title: 'Detect silent changes: model snapshot and index drift',
      language: 'python',
      code: `# uv add openai qdrant-client
import os

from openai import OpenAI
from qdrant_client import QdrantClient

PINNED_MODEL = "gpt-4.1-mini-2025-04-14"
EXPECTED_INDEX = {"collection": "docs_v12", "points": 18422}

client = OpenAI()  # reads OPENAI_API_KEY from the environment
resp = client.chat.completions.create(
    model=PINNED_MODEL,
    messages=[{"role": "user", "content": "ping"}],
    max_tokens=1,
)
# The API echoes the snapshot that actually served the call.
if resp.model != PINNED_MODEL:
    print(f"WARNING model drift: asked {PINNED_MODEL}, served {resp.model}")
else:
    print("model ok:", resp.model)

qdrant = QdrantClient(url=os.getenv("QDRANT_URL", "http://localhost:6333"))
count = qdrant.count(EXPECTED_INDEX["collection"], exact=True).count
drift = abs(count - EXPECTED_INDEX["points"]) / EXPECTED_INDEX["points"]
print(f"index points={count} drift={drift:.1%}")
if drift > 0.05:
    print("WARNING index changed by more than 5% since the release was evaluated")`,
      explanation:
        'Two cheap checks you can run on a schedule (or at startup): compare the model id the provider says it used with the one you pinned, and compare the index size with the size recorded at release time. Neither proves quality is fine, but both tell you **something changed that your eval gate never saw**.',
      output: 'model ok: gpt-4.1-mini-2025-04-14\nindex points=18422 drift=0.0%',
    },
    {
      title: 'An inventory of behaviour-changing inputs (the M10.1 "try it")',
      language: 'text',
      code: `Change                               | Needs code edit? | Detected today?   | Detector to add
-------------------------------------|------------------|-------------------|------------------------------------
Provider updates model behind alias  | no               | no                | pin dated id, log response.model
Someone edits prompt in registry UI  | no               | no                | prompt version on every trace
Nightly re-ingest drops 30% of docs  | no               | no                | index count/fingerprint check
Embedding model changed for new docs | no               | no                | embedder name stored per chunk
Tool API returns new error format    | no               | partly (5xx logs) | tool error-rate metric
Provider rate limit lowered          | no               | yes (429s)        | alert on 429 rate
Traffic shifts to a new topic        | no               | no                | online evals + topic clustering
Dependency upgrade (langchain minor) | lockfile only    | no                | pinned lockfile + eval gate`,
      explanation:
        'Do this exercise for your own RAG app. Almost every row is "no code edit" and most are "not detected today". That gap is exactly what the rest of Level 10 closes.',
    },
  ],
  gotchas: [
    { title: 'Using floating model aliases', body: '`gpt-4o`, `claude-sonnet-4-5` or `gemini-2.5-flash` without a dated snapshot can change under you. Pin the dated id in config, and treat moving to a new snapshot as a release that must pass the eval gate.' },
    { title: 'Thinking "no code changed" means "nothing changed"', body: 'Prompt edits in a registry UI, an index rebuild and a provider update all change answers with zero commits. If they are not versioned and traced, you cannot explain a regression.' },
    { title: 'Copying MLOps blindly', body: 'Feature stores and retraining schedules are rarely the bottleneck in application LLMOps. Prompt versioning, eval gates, guardrails and cost monitoring are.' },
    { title: 'Treating HTTP 200 as success', body: 'A hallucinated or off-topic answer still returns 200. Quality needs its own signals: online evals, groundedness checks and user feedback.' },
    { title: 'Ignoring cost until the invoice', body: 'Every request costs money and agents multiply it. Track tokens and spend per request from day one, and cap them.' },
  ],
  productionReality:
    '**What actually goes wrong in the first months:** a prompt tweak made for one customer breaks another use case; a provider deprecates the model you use and the replacement behaves differently; the ingestion job fails halfway and nobody notices the index is half-empty; an agent loops on a tool that started returning errors and burns a day\'s budget in an hour; rate limits hit during a launch.\n\n**How mature teams diagnose:** every trace carries release id, prompt version and model id; dashboards show latency, error rate, tokens and spend per release; online evals sample live traffic; and each incident ends with a new eval case so it cannot silently return.',
  tradeoffs: [
    { option: 'Hosted frontier model (application LLMOps)', pros: 'Best quality, no GPUs to run, fast to ship', cons: 'Provider updates, rate limits, data leaves your network, per-token cost', useWhen: 'Default for most products and for proving value fast' },
    { option: 'Self-hosted open model (model LLMOps)', pros: 'Control over versions, data residency, predictable cost at high volume', cons: 'GPU ops, serving tuning, you own quality and safety', useWhen: 'High steady volume, strict data rules, or a fine-tuned model is the product' },
    { option: 'Gateway with multiple providers', pros: 'Fallback during outages, price/latency routing', cons: 'Every model must pass your eval suite; behaviour differs per provider', useWhen: 'Uptime matters more than a single model\'s quirks' },
  ],
  interview: [
    { level: 'basic', q: 'What is LLMOps and how is it different from MLOps?', a: 'LLMOps is the practice of shipping, operating and improving LLM applications. It shares MLOps ideas (reproducibility, automated pipelines, monitoring), but most teams do not train models, so the artifact is not a weights file: it is a **release** made of code, prompts, a pinned model id, retrieval configuration, index contents and tool definitions. Quality is measured with eval suites and LLM-as-judge rather than accuracy on a labelled test set, and the big operational risks are prompt regressions, provider changes, cost per request and agent loops rather than data drift alone.' },
    { level: 'basic', q: 'What is the difference between application LLMOps and model LLMOps?', a: 'Application LLMOps operates a product built on an existing model: prompts, retrieval, tools, guardrails, serving, monitoring. Model LLMOps also trains/fine-tunes and hosts the model: GPUs, training pipelines, model registry, vLLM-style serving. Most teams practise the first; even teams that fine-tune wrap the model in the same application lifecycle.' },
    { level: 'basic', q: 'Name things that can change your RAG app\'s answers tomorrow without anyone changing code.', a: 'A provider updating the model behind an alias, someone editing a prompt in the registry, the nightly ingestion adding or dropping documents, an embedding model change for new chunks, a dependency minor upgrade if the lockfile is not pinned, a reranker or tool API change, and a shift in what users ask. Each needs to be versioned or detected: pinned ids, prompt versions on traces, index fingerprints, online evals.' },
    { level: 'intermediate', q: 'What exactly would you version as a "release" of an LLM application?', a: 'Code commit and image tag; prompt names and registry versions; provider and dated model id with sampling params; retrieval config (embedder, chunk size, overlap, top-k, reranker); the index collection/alias and the data snapshot it was built from; tool names and schema versions; and the eval suite version with the scores it achieved. I store it as one manifest and attach its id to every trace and MLflow run.' },
    { level: 'intermediate', q: 'Why is non-determinism an operational problem and not just a testing annoyance?', a: 'Because you cannot tell a regression from noise with a single run. It affects gates (a metric can dip by chance and block a good release), debugging (you cannot always reproduce a bad answer) and monitoring (you need distributions, not single values). The mitigations are low temperature where the task allows, fixed seeds where supported, repeated runs with tolerance bands, and logging the full input, context and output of every request so you can replay it.' },
    { level: 'intermediate', q: 'How does operating an agent differ from operating a RAG app?', a: 'RAG is a mostly fixed pipeline with 1–2 model calls; its incidents are stale indexes, retrieval drift and hallucination, and it is watched with faithfulness and context metrics. An agent decides its own path; cost and latency vary with step count, it can loop, choose the wrong tool or pass bad arguments, and it may perform side effects. So agents need step caps, spend caps, tool-argument validation, human approval for risky actions, and metrics like task completion, tool-selection accuracy and steps per task.' },
    { level: 'advanced', q: 'Your app\'s faithfulness dropped 10 points last week and nobody deployed. How do you investigate?', a: 'First, pin down *when* using online-eval scores and feedback over time. Then diff every release input around that time: did `response.model` in traces change (silent provider update)? Did the prompt version on traces change (registry edit)? Did the index count/fingerprint change (ingestion)? Did traffic mix shift to a new topic? Replay a sample of failing traces against the previous model/prompt/index to isolate the variable. Fix with the matching lever (pin the old snapshot, roll back the label, rebuild the index), then add the failing cases to the eval suite and make that input observable if it was not.' },
    { level: 'advanced', q: 'What would you put on a one-page LLMOps plan for a newly launched internal assistant?', a: 'Pinned model ids and a lockfile; prompts in a registry with staging/production labels; a baseline eval run and a CI gate with per-metric thresholds; input/output guardrails and agent caps; a FastAPI service with streaming, timeouts and health checks in Docker; CI/CD producing commit-tagged images with manual approval for prod; dashboards for latency, errors, tokens and spend; traces with release and prompt version; online evals on a sample plus thumbs up/down; runbooks for provider outage, prompt regression, stale index, runaway agent and cost spike.' },
    { level: 'advanced', q: 'A product manager wants to edit prompts directly in production because deploys are slow. What do you say?', a: 'Yes to editing prompts without a code deploy, no to editing them in place without a gate. Put prompts in a registry so they deploy independently, but require that a new version is created with a staging label, passes the same eval suite, and is promoted by moving the production label. That gives the PM speed while keeping every change versioned, evaluated, traceable and one-click reversible.' },
  ],
  quiz: [
    { q: 'Which of these is part of an LLM application release but usually NOT part of a classic software release?', options: ['The git commit', 'The Docker image', 'The prompt version and index snapshot', 'The unit tests'], answer: 2, explain: 'Prompts and index contents change behaviour without code changes, so they must be versioned with the release.' },
    { q: 'Most product teams practise which kind of LLMOps?', options: ['Model LLMOps', 'Application LLMOps', 'Data-centric MLOps', 'Edge MLOps'], answer: 1, explain: 'They build on hosted models and own prompts, retrieval, tools and serving.' },
    { q: 'Your code calls the alias `gpt-4o`. What risk does this create?', options: ['Higher latency', 'The provider can move the alias to a new snapshot and change behaviour', 'Requests are not encrypted', 'Streaming stops working'], answer: 1, explain: 'Pin a dated snapshot and gate any model change through evals.' },
    { q: 'Which incident is most specific to agents rather than RAG?', options: ['Stale index', 'Retrieval drift', 'A runaway tool-calling loop', 'Chunk size misconfiguration'], answer: 2, explain: 'Agents choose their own steps; without caps they can loop and burn budget.' },
    { q: 'What is the correct order of this level\'s lifecycle?', options: ['serve → track → guard → evaluate', 'track → evaluate → guard → serve → ship → deploy → monitor → improve', 'deploy → monitor → track → evaluate', 'evaluate → deploy → track → guard'], answer: 1, explain: 'You track and evaluate before guarding, serving, shipping and deploying, then monitor and feed results back.' },
    { q: 'Why is HTTP 200 a weak success signal for an LLM app?', options: ['Because 200 is cached', 'Because a hallucinated answer also returns 200', 'Because LLM APIs only return 201', 'Because 200 hides latency'], answer: 1, explain: 'Quality needs its own signals: evals, groundedness checks, feedback.' },
  ],
  cheatsheet: [
    { k: 'LLMOps', v: 'ship + operate + improve LLM apps: track → evaluate → guard → serve → ship → deploy → monitor → improve' },
    { k: 'Release =', v: 'code + prompts + pinned model id + retrieval config + index snapshot + tool schemas' },
    { k: 'vs MLOps', v: 'version prompts/configs not weights; eval suites not accuracy; cost per request; provider risk' },
    { k: 'Application vs model', v: 'build on hosted models (most teams) vs train + host your own (GPUs, vLLM)' },
    { k: 'Hard because', v: 'non-determinism, prompt edits w/o code, provider updates, per-request cost' },
    { k: 'Pin models', v: 'use dated snapshots; log response.model on every call' },
    { k: 'RAG ops', v: 'stale index, retrieval drift → faithfulness/context metrics, index fingerprints' },
    { k: 'Agent ops', v: 'loops, wrong tools, spend → step caps, spend caps, arg validation, task completion' },
    { k: 'Traceability', v: 'release id + prompt version + model id on every trace and log line' },
    { k: 'Close the loop', v: 'every production failure becomes an eval case' },
  ],
  commonWrongAnswers: [
    { wrong: '"LLMOps is just MLOps with a bigger model."', right: 'Most teams never train; the versioned artifacts are prompts, configs, indexes and tools, and the risks are provider changes, cost and regressions.' },
    { wrong: '"If CI is green the release is safe."', right: 'Only if CI includes an eval gate and the release covers prompts, model id and index, not just code.' },
    { wrong: '"Set temperature to 0 and the model becomes deterministic."', right: 'It reduces variance but providers still show run-to-run differences and snapshots change; use tolerance bands and repeated runs.' },
  ],
  topicNotes: {
    'LLMOps vs MLOps':
      'Both care about reproducibility, automation and monitoring. MLOps centres on data, training and a weights artifact; application LLMOps centres on **prompts, retrieval, tools and a pinned external model**, measured with eval suites and LLM-as-judge rather than a single accuracy number. Cost per request and provider dependency are new first-class concerns.',
    'Application vs model LLMOps':
      'Application LLMOps runs products on top of existing models (you own prompts, RAG, agents, guardrails, serving). Model LLMOps also trains, fine-tunes and hosts the model (GPUs, vLLM, model registry). Most teams practise the first, and that is what this level focuses on.',
    'Why LLM systems are hard to operate':
      'Outputs are non-deterministic, prompts change behaviour without code changes, providers update models on their own schedule, and every request costs money. Failures are usually *quiet* (a plausible but wrong 200 response), so you need evals and traces, not only error logs.',
    'What a release consists of':
      'Code, prompts, model version, retrieval configuration, index contents and tool definitions, versioned together as one manifest. Any change to any part is a new release that goes through the same gate:\n\n```python\nrelease = {"code": "9f3c2ab", "model": "gpt-4.1-mini-2025-04-14",\n           "prompts": {"rag-system": 7}, "top_k": 5, "index": "docs_v12"}\n```',
    'Operating RAG vs agents':
      'RAG incidents look like stale indexes, retrieval drift and ungrounded answers; you watch faithfulness and context metrics. Agent incidents look like runaway loops, wrong tool choices and tool outages; you cap steps and spend, validate tool arguments and watch task completion and steps per task.',
    'The lifecycle of this level':
      '**track → evaluate → guard → serve → ship → deploy → monitor → improve.** Each module of Level 10 adds one stage, and the last stage feeds production failures back into the eval suite so the loop keeps tightening.',
  },
  videos: [
    { id: 'Q9tw9gCPOag', topic: 'The lifecycle of this level', note: 'How teams improve LLM applications iteratively once they are live (Arize).' },
    { id: 'l7aRTiko4fU', topic: 'Operating RAG vs agents', note: 'Where agents fit alongside traditional deterministic software.' },
    { id: 'SOU28VT-Ns4', topic: 'Application vs model LLMOps', note: 'Forward Deployed Engineer roadmap: the role that ships and operates LLM apps for real customers.' },
  ],
  practice: {
    title: 'Audit your RAG app for silent changes',
    steps: [
      'List every input that can change answers: code, prompts, model id, retrieval params, index, tools, dependencies.',
      'For each, write whether it is versioned today and whether a change would be detected.',
      'Replace any floating model alias with a dated snapshot in config.',
      'Write a release manifest (YAML or a Pydantic model) and compute its fingerprint.',
      'Add the release id, prompt version and `response.model` to your request logs.',
    ],
    stretch: ['Schedule a daily job that checks index size and the served model id, and prints a warning on drift.'],
  },
};
