export default {
  summary:
    'A map of the model landscape: closed API models, open-weight models, and the managed-platform middle path (Bedrock, Vertex AI, Azure AI Foundry, hosted inference providers), plus the distinctions that actually matter: size, dense vs. MoE, reasoning, modality, knowledge cutoffs, version pinning and licences.',
  difficulty: 'beginner',
  estMinutes: 70,
  whyInterviewersAsk: [
    '"Why not just self-host Llama?" and "why not just use GPT?" are both common challenges; you need trade-offs, not loyalty.',
    'Enterprise clients care about privacy, data residency and vendor lock-in, which pushes many designs towards managed platforms.',
    'Silent model updates and deprecations break production apps; interviewers want to hear "pin the snapshot and re-run evals".',
    'Shipping on an open-weight model with the wrong licence is a legal risk that strong engineers check up front.',
  ],
  keyTerms: [
    { term: 'Closed / API model', definition: 'A model whose weights are not released; you access it only through the vendor\'s API (e.g. OpenAI GPT, Anthropic Claude, Google Gemini).' },
    { term: 'Open-weight model', definition: 'A model whose trained weights you can download and run yourself (e.g. Llama, Mistral, Qwen, DeepSeek, Gemma, gpt-oss). Training data and code are usually not released, so "open-weight" is more accurate than "open-source".' },
    { term: 'Managed platform', definition: 'A cloud service (AWS Bedrock, Google Vertex AI, Azure AI Foundry) that serves closed and open models inside your own cloud account with its IAM, networking and billing.' },
    { term: 'Inference provider', definition: 'A company that hosts open-weight models behind an API so you need no GPUs (e.g. Together AI, Fireworks, Groq, DeepInfra, Hugging Face Inference Providers).' },
    { term: 'Mixture of Experts (MoE)', definition: 'An architecture with many expert sub-networks where a router activates only a few per token, so total parameters are large but active parameters (compute per token) are small.' },
    { term: 'Knowledge cutoff', definition: 'The date after which the model saw no training data. Newer facts must come from context, retrieval or tools.' },
    { term: 'Snapshot', definition: 'A dated, fixed model version (e.g. `gpt-4o-2024-08-06`, `claude-sonnet-4-5-20250929`), as opposed to an alias that can move to a newer version.' },
    { term: 'Deprecation', definition: 'A vendor announcement that a model will be retired on a date, after which calls fail.' },
    { term: 'Model licence', definition: 'The legal terms for using open weights: permissive (Apache 2.0, MIT), custom/restricted-use (Llama, Gemma), or non-commercial.' },
  ],
  concept: {
    analogy:
      'Getting a model is like getting a car. **Closed APIs** are a taxi: the best cars, zero maintenance, pay per ride, but you go where the company allows and they can change the car. **Self-hosted open weights** are buying your own car: full control and privacy, but you handle fuel, insurance and repairs (GPUs, scaling, ops). **Managed platforms and inference providers** are leasing: someone else maintains it, but it is parked in your garage (your cloud account) or rented by the mile without owning a garage.',
    plain:
      'There is no single "best" model. There are families of models with different strengths, prices and deployment options. Your job is to match a workload to a model: how hard is the task, how fast must it be, how much can each call cost, where is the data allowed to go, and what licence and version guarantees do you need. Leaderboard rank is only one input among many.',
    precise:
      'The landscape varies along several independent axes: **access** (closed API, managed platform, inference provider, self-hosted), **scale** (parameter count, and for MoE total vs. active parameters), **architecture** (dense vs. MoE), **specialisation** (general vs. code/maths/embedding/domain), **inference mode** (reasoning vs. non-reasoning, or hybrid with a toggle), **modality** (text-only vs. vision/audio/video in or out), **knowledge cutoff**, **versioning policy** (aliases, dated snapshots, deprecation schedule) and **licence**. A sound comparison specifies all of these for the workload in question.',
    internals: [
      {
        heading: '1. Three ways to get a model',
        body:
          '| | Closed API | Managed platform / inference provider | Self-hosted open weights |\n|---|---|---|---|\n| Examples | OpenAI, Anthropic, Google AI Studio | Bedrock, Vertex AI, Azure AI Foundry; Together, Fireworks, Groq | vLLM / SGLang / TGI on your GPUs; Ollama / llama.cpp locally |\n| Capability | Frontier | Frontier closed + strong open | Best open models only |\n| Setup | API key | Cloud account / API key | GPUs, serving stack, autoscaling |\n| Privacy | Vendor terms (no training on API data by default for major vendors) | Stays in your cloud tenancy / provider terms | Data never leaves your infra |\n| Cost model | Per token | Per token or provisioned throughput | GPU hours (cheap at high steady volume) |\n| Control | Low (vendor can change/retire) | Medium | Full (weights, fine-tuning, version) |\n| Ops burden | Minimal | Low | High |',
      },
      {
        heading: '2. Other distinctions that matter',
        body:
          '- **Small vs. large**: small models (1-15B) are fast, cheap and can run on a laptop or edge device; large models handle harder, broader tasks. Many production workloads are fine on small models.\n- **Dense vs. MoE**: a dense 70B model uses all 70B parameters per token. An MoE model like DeepSeek-V3 has ~671B total but ~37B active per token: big-model knowledge with mid-size compute, though it still needs memory for all weights.\n- **General vs. specialised**: code models, embedding models, rerankers, speech models, domain-tuned models.\n- **Reasoning vs. non-reasoning**: see M1.7; some models offer both via a toggle.\n- **Text-only vs. multimodal**: input images/audio/video/PDF; output images or speech.',
      },
      {
        heading: '3. Cutoffs, aliases and snapshots',
        body:
          'A model knows nothing after its **knowledge cutoff**, and it may not even know its own cutoff precisely. Anything newer must arrive via context, retrieval or tools (e.g. web search).\n\nVendors expose **aliases** (`gpt-4o`, `claude-sonnet-4-5`) that may be pointed at newer snapshots, and **dated snapshots** (`gpt-4o-2024-08-06`, `claude-sonnet-4-5-20250929`) that stay fixed until deprecated. Production rule: **pin a snapshot, track the deprecation page, and re-run your eval suite before moving**. Open weights give you the strongest version guarantee: the file never changes unless you change it.',
      },
      {
        heading: '4. Licences at a glance',
        body:
          '| Licence type | Examples | What to check |\n|---|---|---|\n| Permissive | Apache 2.0 (Mistral 7B, Qwen 2.5 most sizes, gpt-oss), MIT (DeepSeek-R1, DeepSeek-V3 weights) | Attribution; generally commercial use allowed |\n| Custom community / restricted-use | Llama community licence, Gemma terms | Acceptable-use policy, naming/attribution, user-count thresholds (Llama: 700M MAU), restrictions on using outputs to train other models |\n| Non-commercial / research | Some research releases (e.g. CC-BY-NC) | Cannot ship commercially |\n\nAlways read the licence on the exact model card; it can differ between sizes and versions of the same family. Not legal advice: involve your legal team for commercial products.',
      },
    ],
  },
  animations: [
    {
      title: 'Same prompt, three deployment paths',
      nodes: [
        { id: 'app', label: 'Your app', sub: 'OpenAI-compatible client', icon: 'code' },
        { id: 'vendor', label: 'Closed API', sub: 'OpenAI / Anthropic / Gemini', icon: 'api' },
        { id: 'cloud', label: 'Managed platform', sub: 'Bedrock / Vertex / Foundry', icon: 'cloud' },
        { id: 'gpu', label: 'Self-hosted', sub: 'vLLM on your GPUs', icon: 'container' },
      ],
      steps: [
        { from: 'app', to: 'vendor', label: 'HTTPS + API key', detail: 'Fastest to start and access to frontier models. Data goes to the vendor under its terms; the vendor controls versions and retirement.' },
        { from: 'vendor', to: 'app', label: 'Answer, billed per token', detail: 'Zero infrastructure. Watch rate limits, pricing changes and deprecation notices.' },
        { from: 'app', to: 'cloud', label: 'IAM-authenticated call in your account', detail: 'Same or similar models (Claude on Bedrock/Vertex, GPT on Azure, Llama/Mistral everywhere) inside your VPC, region and billing.' },
        { from: 'cloud', to: 'app', label: 'Answer, logged in your cloud', detail: 'Satisfies many data-residency and procurement requirements without running GPUs. Model catalogue and features can lag the vendor API.' },
        { from: 'app', to: 'gpu', label: 'POST /v1/chat/completions', detail: 'vLLM exposes an OpenAI-compatible endpoint, so client code barely changes.' },
        { from: 'gpu', to: 'gpu', label: 'You run the model', detail: 'Full control over weights, fine-tunes and version; you own GPU capacity, autoscaling, monitoring and security patches.' },
        { from: 'gpu', to: 'app', label: 'Answer, data never left', detail: 'Cheapest at high steady volume, most expensive when idle or spiky. Capability limited to open models.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'One client, two worlds: OpenAI API vs. a local open-weight model (Ollama)',
      language: 'python',
      code:
        '# Local model:  install Ollama, then:  ollama pull qwen2.5:7b\n# uv add openai\nimport os\nimport time\n\nfrom openai import OpenAI\n\nTARGETS = {\n    "closed: gpt-4.1-mini": (OpenAI(), "gpt-4.1-mini"),\n    "open: qwen2.5:7b (local)": (OpenAI(base_url="http://localhost:11434/v1", api_key="ollama"), "qwen2.5:7b"),\n}\n\nPROMPT = "Extract the city and date from: \'Meet me in Pune on 3 March.\' Reply as JSON."\n\nfor name, (client, model) in TARGETS.items():\n    t0 = time.perf_counter()\n    r = client.chat.completions.create(\n        model=model,\n        messages=[{"role": "user", "content": PROMPT}],\n        temperature=0,\n    )\n    print(f"{name:<26} {time.perf_counter() - t0:4.1f}s  {r.choices[0].message.content.strip()}")',
      explanation:
        'Ollama (and vLLM) expose an **OpenAI-compatible API**, so switching between a closed model and an open-weight model is often just `base_url` + `model`. That makes it cheap to compare them on *your* task. A 7B local model handles simple extraction well; try a harder task and watch the gap open.',
      output:
        'closed: gpt-4.1-mini        0.9s  {"city": "Pune", "date": "3 March"}\nopen: qwen2.5:7b (local)    2.3s  ```json\n{"city": "Pune", "date": "3 March"}\n```',
    },
    {
      title: 'A managed platform: calling a model on AWS Bedrock (Converse API)',
      language: 'python',
      code:
        '# uv add boto3   (AWS credentials via env/SSO; enable model access in the Bedrock console)\nimport boto3\n\nbedrock = boto3.client("bedrock-runtime", region_name="us-east-1")\n\n# Model ids differ per model and region; copy them from the Bedrock console.\n# Some models require a cross-region inference profile id such as "us.anthropic..."\nMODEL_ID = "meta.llama3-1-8b-instruct-v1:0"\n\nresp = bedrock.converse(\n    modelId=MODEL_ID,\n    messages=[{"role": "user", "content": [{"text": "In one sentence, what is a knowledge cutoff?"}]}],\n    inferenceConfig={"maxTokens": 200, "temperature": 0},\n)\n\nprint(resp["output"]["message"]["content"][0]["text"])\nprint(resp["usage"])   # inputTokens / outputTokens / totalTokens',
      explanation:
        'The **Converse API** gives one request shape across Bedrock models (Claude, Llama, Mistral, Amazon Nova, ...). Calls are authenticated with your AWS IAM identity, stay in your account and region, and appear on your AWS bill: the main reasons enterprises choose this path.',
      output: 'A knowledge cutoff is the date after which a language model has no training data, so it is unaware of later events.\n{\'inputTokens\': 22, \'outputTokens\': 27, \'totalTokens\': 49}',
    },
    {
      title: 'Check an open-weight model\'s licence and size before you build on it',
      language: 'python',
      code:
        '# uv add huggingface_hub\nfrom huggingface_hub import model_info\n\nfor repo in ["Qwen/Qwen2.5-7B-Instruct", "mistralai/Mistral-7B-Instruct-v0.3", "google/gemma-2-2b-it"]:\n    info = model_info(repo)\n    licence = [t.split(":", 1)[1] for t in info.tags if t.startswith("license:")]\n    params = info.safetensors.total if info.safetensors else None\n    print(f"{repo:<40} licence={licence} params={params:,}" if params else f"{repo:<40} licence={licence}")',
      explanation:
        'Licence tags come from the model card metadata. Treat them as a pointer, then **read the actual LICENSE file**: custom licences (Llama, Gemma: note the gemma tag above) add acceptable-use rules and thresholds that a tag cannot express. Gated repos (e.g. Llama) need you to accept terms and use a token.',
      output:
        'Qwen/Qwen2.5-7B-Instruct                 licence=[\'apache-2.0\'] params=7,615,616,512\nmistralai/Mistral-7B-Instruct-v0.3       licence=[\'apache-2.0\'] params=7,248,023,552\ngoogle/gemma-2-2b-it                     licence=[\'gemma\'] params=2,614,341,888',
    },
    {
      title: 'Pin model versions in config, not in code',
      language: 'yaml',
      code:
        '# models.yaml: one place to change, review and roll back\nsummarizer:\n  provider: openai\n  model: gpt-4o-2024-08-06        # dated snapshot, NOT the moving alias "gpt-4o"\n  eval_suite: evals/summarizer.jsonl\n  last_validated: 2025-11-02\nsupport_agent:\n  provider: anthropic\n  model: claude-sonnet-4-5-20250929\n  fallback: claude-haiku-4-5-20251001\nlocal_extractor:\n  provider: vllm\n  model: Qwen/Qwen2.5-7B-Instruct\n  revision: a09a35458c702b33eeacc393d103063234e8bc28   # exact HF commit\n  licence: apache-2.0',
      explanation:
        'Treat a model like a dependency: pin it, record when it was last validated, and change it through a reviewed PR that re-runs the eval suite. Track vendor deprecation pages so a retirement date never surprises you. (The HF revision shown is illustrative; use the real commit hash of the version you tested.)',
    },
  ],
  gotchas: [
    { title: '"Open-source" usually means open-weight', body: 'Most popular open models release weights but not training data or full training code, and many use custom licences. Say "open-weight" and check the terms.' },
    { title: 'Aliases move', body: 'Calling `gpt-4o` or `claude-sonnet-4-5` (alias) can silently switch to a newer snapshot with different behaviour. Pin dated snapshots in production.' },
    { title: 'MoE still needs memory for all experts', body: 'An MoE model with 37B active / 671B total parameters computes like a ~37B model but must hold all 671B parameters in GPU memory. Do not size hardware by active parameters.' },
    { title: 'Self-hosting is not automatically cheaper', body: 'GPUs cost money while idle. At low or spiky volume, per-token APIs or inference providers usually win; self-hosting pays off at high, steady utilisation or when privacy requires it.' },
    { title: 'Same model, different platform, different features', body: 'Claude on Bedrock or GPT on Azure may lag the vendor API on new features, model versions or regions. Check feature parity before committing.' },
    { title: 'The model may not know it is outdated', body: 'Ask a model about "the latest version" of anything and it answers from its cutoff with full confidence. Provide dates and fresh facts via context or tools.' },
  ],
  productionReality:
    '**Typical failures:** a vendor retires a snapshot and requests start failing on the deprecation date; an alias update changes output format and breaks a parser; a self-hosted model falls over under a traffic spike because autoscaling GPUs takes minutes; legal blocks a launch because the chosen open model\'s licence prohibits the use case; a managed platform region lacks the model you prototyped with.\n\n**How to diagnose / prevent:** keep model ids in config with owners and validation dates; subscribe to deprecation notices; run evals on every model change; load-test self-hosted endpoints; document licence and data-handling terms per model; design an abstraction (OpenAI-compatible client, LiteLLM, or a gateway) so switching providers is a config change.',
  tradeoffs: [
    { option: 'Closed API (direct)', pros: 'Frontier quality, newest features first, no ops', cons: 'Vendor dependence, data leaves your infra, versions retired on their schedule', useWhen: 'Prototyping, hardest tasks, small teams, no strict residency rules' },
    { option: 'Managed platform (Bedrock / Vertex / Foundry)', pros: 'Your cloud account, IAM, VPC, region and billing; closed + open models', cons: 'Feature/model lag, cloud-specific APIs, quotas', useWhen: 'Enterprise compliance, existing cloud commitment' },
    { option: 'Inference provider for open weights', pros: 'Open models without GPUs, often fast and cheap', cons: 'Another vendor, varying quality/quantisation across providers', useWhen: 'You want open models\' price/control without running hardware' },
    { option: 'Self-hosted open weights', pros: 'Maximum privacy and control, fine-tuning, fixed versions, cheap at scale', cons: 'GPU cost, MLOps burden, capability below frontier', useWhen: 'Strict data rules, high steady volume, heavy customisation, offline/edge' },
  ],
  interview: [
    { level: 'basic', q: 'What is the difference between a closed model and an open-weight model?', a: 'A closed model is only available through the vendor\'s API; you never see the weights, and the vendor controls versions, pricing and retirement. An open-weight model\'s weights are downloadable, so you can run, fine-tune and pin it yourself, at the cost of providing the infrastructure. "Open-weight" is more accurate than "open-source" because training data and code are usually not released.' },
    { level: 'basic', q: 'What is a knowledge cutoff and how do you handle it?', a: 'The date after which the model saw no training data. It cannot know later events and may present outdated facts as current. Handle it by supplying fresh information through context: retrieval over your documents, web search tools, database tools, and passing the current date in the prompt.' },
    { level: 'intermediate', q: 'When would you choose AWS Bedrock or Vertex AI over calling Anthropic or OpenAI directly?', a: 'When the organisation needs requests to stay inside its own cloud account and region, authenticated with existing IAM, private networking, consolidated billing and existing compliance approvals, or wants one place to access both closed (Claude, Gemini, GPT on Azure) and open models. The trade-off is that new features and model versions can arrive later than on the vendor API, and quotas and model ids differ.' },
    { level: 'intermediate', q: 'Explain dense vs. Mixture-of-Experts models and why it matters to an engineer.', a: 'A dense model uses all parameters for every token. An MoE model has many expert feed-forward blocks and a router that sends each token to a few of them, so compute per token tracks active parameters while knowledge capacity tracks total parameters. Practically: MoE models can be fast and cheap per token for their quality, but they need enough memory for all weights, and serving them efficiently needs suitable infrastructure (expert parallelism).' },
    { level: 'intermediate', q: 'Why pin a dated snapshot instead of using a model alias?', a: 'Aliases can be repointed to newer snapshots, which can change output style, formatting, refusals or quality on your edge cases, breaking parsers and evals without any code change. Pinning gives reproducibility. You then upgrade deliberately: run the eval suite on the new snapshot, compare, and roll out behind a flag, well before the old one\'s deprecation date.' },
    { level: 'intermediate', q: 'What should you check in an open-weight model\'s licence?', a: 'Whether commercial use is allowed, acceptable-use restrictions, attribution and naming requirements, user-count thresholds (e.g. Llama\'s 700M monthly active user clause), whether outputs may be used to train other models, and whether terms differ between sizes or versions. Apache 2.0 and MIT are permissive; custom licences need legal review; non-commercial licences rule out products.' },
    { level: 'advanced', q: 'A healthcare client says "no patient data may leave our infrastructure". What are your options?', a: 'Option 1: self-host an open-weight model (vLLM on their GPUs or private cloud), accepting capability below frontier and ops cost; compensate with RAG, fine-tuning and narrower tasks. Option 2: if "our infrastructure" includes their cloud tenancy, a managed platform (Bedrock/Vertex/Azure) in their account and region with private networking, BAA/compliance coverage and no data retention can give frontier models. Clarify the exact requirement (tenancy, region, retention, sub-processors) before choosing, and add de-identification where possible.' },
    { level: 'advanced', q: 'Your app suddenly returns malformed JSON in 5% of requests; no code changed. What do you suspect?', a: 'A model change behind an alias or a provider-side update (or a switch of provider/quantisation on an inference service). Check the model id returned in responses and the vendor changelog, compare against the last known-good snapshot with the eval suite, and pin the snapshot. Longer term: use structured outputs/strict schemas, validate and retry, and treat model ids as versioned config.' },
    { level: 'advanced', q: 'At what point does self-hosting become cheaper than an API?', a: 'Compute the API cost at your token volume versus the fully loaded GPU cost (instances running 24/7 or autoscaled, plus engineering time, monitoring and redundancy) divided by achievable throughput. Self-hosting wins with high, steady utilisation and a model small enough to serve efficiently; APIs win for low or spiky traffic and frontier-quality needs. Inference providers are a middle option. Also count non-cost drivers: privacy, latency control, fine-tuning.' },
  ],
  quiz: [
    { q: 'Which statement about "open-weight" models is most accurate?', options: ['Training data and code are always public', 'Weights are downloadable; licence terms vary', 'They are always free for any commercial use', 'They cannot be fine-tuned'], answer: 1, explain: 'Weights are released, but data/code often are not, and licences range from permissive to restricted.' },
    { q: 'An MoE model has 400B total and 17B active parameters. Compute per token is closest to:', options: ['A 400B dense model', 'A ~17B dense model', 'A 1B model', 'It depends only on context length'], answer: 1, explain: 'Only the routed experts run for each token, so compute tracks active parameters (memory still needs all weights).' },
    { q: 'You need Claude, but data must stay in your AWS account. Best fit?', options: ['Self-host Claude weights', 'AWS Bedrock', 'A local Ollama model', 'Use the alias "claude-latest"'], answer: 1, explain: 'Claude weights are not released; Bedrock serves Claude inside your AWS account.' },
    { q: 'Why pin `gpt-4o-2024-08-06` rather than `gpt-4o`?', options: ['It is always cheaper', 'The alias can move to a different snapshot', 'Aliases are not allowed in production', 'Snapshots never get deprecated'], answer: 1, explain: 'Aliases can change underneath you; snapshots are fixed until deprecated.' },
    { q: 'A user asks about an event after the model\'s cutoff. The right engineering fix is:', options: ['Fine-tune every week', 'Raise temperature', 'Provide the information via retrieval or a search tool', 'Use a larger model'], answer: 2, explain: 'Post-cutoff knowledge must arrive through context, retrieval or tools.' },
    { q: 'Which licence is permissive for commercial use?', options: ['CC-BY-NC', 'Apache 2.0', 'Research-only licence', 'None of them'], answer: 1, explain: 'Apache 2.0 allows commercial use with attribution; NC and research-only licences do not.' },
  ],
  cheatsheet: [
    { k: 'Three paths', v: 'closed API · managed platform / inference provider · self-hosted open weights' },
    { k: 'Managed platforms', v: 'AWS Bedrock · Google Vertex AI · Azure AI Foundry (your cloud account)' },
    { k: 'Inference providers', v: 'Together, Fireworks, Groq, DeepInfra, HF Inference Providers: open weights, no GPUs' },
    { k: 'Self-host stack', v: 'vLLM / SGLang / TGI on GPUs; Ollama / llama.cpp locally (OpenAI-compatible APIs)' },
    { k: 'MoE', v: 'compute ∝ active params; memory ∝ total params' },
    { k: 'Axes', v: 'size · dense/MoE · general/specialised · reasoning/non · text/multimodal' },
    { k: 'Cutoff', v: 'newer facts only via context, retrieval or tools' },
    { k: 'Versions', v: 'pin dated snapshots; watch deprecation pages; re-run evals before upgrading' },
    { k: 'Licences', v: 'Apache/MIT permissive · Llama/Gemma custom · NC = no commercial use' },
    { k: 'Principle', v: 'no universally best LLM; best = best for this workload' },
  ],
  commonWrongAnswers: [
    { wrong: '"Open-source models are always free to use commercially."', right: 'Licences vary: some are permissive, some restricted, some non-commercial. Read the licence.' },
    { wrong: '"Self-hosting is always cheaper than APIs."', right: 'Only at high, steady utilisation; idle GPUs and ops time are expensive.' },
    { wrong: '"The best model is whichever tops the leaderboard."', right: 'The best model depends on the workload: quality on your task, latency, cost, privacy and features.' },
  ],
  topicNotes: {
    'Closed and API models':
      'Closed models (GPT, Claude, Gemini) are accessed only via the vendor API. You get frontier capability and zero infrastructure, in exchange for sending data to the vendor under its terms, depending on its pricing and rate limits, and accepting its schedule for changes and retirement. Ideal for prototyping and the hardest tasks.',
    'Open-weight models':
      'Open-weight models (Llama, Qwen, Mistral, DeepSeek, Gemma, gpt-oss) can be downloaded and run on your own hardware with vLLM, SGLang, TGI, Ollama or llama.cpp. You gain privacy, fixed versions and customisation (fine-tuning, quantisation), and take on GPUs, scaling, monitoring and security.\n\n```bash\nollama pull qwen2.5:7b && ollama run qwen2.5:7b "hello"\n```',
    'Managed platforms & hosted open weights':
      'The third path: **AWS Bedrock, Google Vertex AI and Azure AI Foundry** serve closed and open-weight models inside your own cloud account (IAM, VPC, region, billing). **Inference providers** (Together, Fireworks, Groq, DeepInfra, Hugging Face Inference Providers) host open weights behind an API so you need no hardware. Check feature parity, quotas and model ids per platform.',
    'Other useful distinctions':
      'Compare models on **small vs. large** (speed/cost vs. breadth), **dense vs. Mixture-of-Experts** (MoE computes with few active parameters but stores all of them), **general vs. specialised** (code, embeddings, speech), **reasoning vs. non-reasoning**, and **text-only vs. multimodal** (image/audio/video in or out).',
    'There is no universally best LLM':
      'Every model sits somewhere on quality, speed, cost, context, modality, privacy and features. A model that is best for agentic coding can be overkill for tagging support tickets, and a tiny local model can be the best choice for offline redaction. Define the workload first, then pick.',
    'Knowledge cutoffs':
      'A model\'s knowledge stops at its training cutoff, and it will confidently describe the world as of that date. Anything newer (prices, versions, news, your company data) must reach it through context, retrieval or tools such as web search. Pass the current date in the system prompt when time matters.',
    'Versions, snapshots & deprecations':
      'Aliases like `gpt-4o` can move to new snapshots; dated snapshots like `gpt-4o-2024-08-06` stay fixed until retired. Pin the snapshot in config, watch the vendor deprecation page, and re-run your evals before upgrading. For open weights, pin the exact repository revision.',
    'Open-weight licensing':
      'Check the licence before building: **permissive** (Apache 2.0, MIT) usually allows commercial use; **restricted-use/custom** (Llama, Gemma) adds acceptable-use rules and thresholds; **non-commercial** forbids shipping a product. Read the licence on the exact model version, and involve legal for commercial launches.',
  },
  videos: [
    { id: 'HdcLE8JuMrA', topic: 'Open-weight models', note: 'Uses both closed (OpenAI, Anthropic, Gemini) and open-source models from LangChain, including local Hugging Face models.' },
    { id: 'YcAYmIFtA0o', topic: 'Open-weight models', note: 'Full course on running open-weight models locally with Ollama.' },
    { id: 'RxzTtf_kF4A', topic: 'Managed platforms & hosted open weights', note: 'Builds a chatbot on AWS Bedrock, a managed platform inside your AWS account.' },
    { id: '7xTGNNLPyMI', topic: 'Knowledge cutoffs', note: 'Karpathy on how pretraining data defines what a model knows, and using tools/search for fresher information.' },
  ],
  practice: {
    title: 'Model landscape comparison card',
    steps: [
      'Pick one closed model, one model on a managed platform and one open-weight model you can run locally.',
      'For each, record: access path, snapshot/version id, knowledge cutoff, context window, modalities, pricing, licence and data-handling terms.',
      'Run the same 5 prompts from your domain through all three using an OpenAI-compatible client where possible.',
      'Write a one-page recommendation for two different workloads (e.g. internal ticket tagging vs. customer-facing legal Q&A).',
    ],
    stretch: ['Serve an open model with vLLM (`vllm serve Qwen/Qwen2.5-7B-Instruct`) on a cloud GPU and compare its latency and cost per 1k requests with an API.'],
  },
};
