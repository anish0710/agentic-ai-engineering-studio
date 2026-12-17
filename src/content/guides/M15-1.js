export default {
  summary:
    'How modern GenAI / AI Engineer interviews actually work in 2026, how to decode a job description into the few roadmap areas that will be tested, how to position yourself between AI Engineer, GenAI Data Scientist and Data Scientist roles, and how to build a preparation plan that targets your real weaknesses.',
  difficulty: 'intermediate',
  estMinutes: 60,
  whyInterviewersAsk: [
    'Opening "tell me about yourself / why this role" questions are really testing whether you understand what the role does day to day.',
    'Recruiters and hiring managers screen for role fit first: an AI Engineer loop and a GenAI Data Scientist loop weight different skills.',
    '"API model or self-hosted?" is one of the most common warm-up trade-off questions because it touches cost, latency, privacy and operations at once.',
    'Candidates who prepare "every tool in the JD" run out of time; interviewers notice shallow breadth versus deep, defensible judgement.',
  ],
  keyTerms: [
    { term: 'Interview loop', definition: 'The full sequence of rounds for one role: recruiter screen, coding, AI system design, project deep-dive, debugging/production scenario, behavioural, sometimes a take-home.' },
    { term: 'AI Engineer', definition: 'Builds and operates LLM-powered products: APIs, RAG, agents, evals, inference, deployment and observability. Software engineering first, modelling second.' },
    { term: 'GenAI Data Scientist', definition: 'Owns model quality: evaluation design, data curation, prompt/fine-tune experiments, metrics and analysis. Modelling and measurement first, engineering second.' },
    { term: 'Forward Deployed Engineer (FDE)', definition: 'An engineer embedded with customers who adapts an AI platform to their data and workflows. Heavy on integration, communication and shipping under ambiguity.' },
    { term: 'Engineering layer', definition: 'Everything around the model: APIs, queues, caches, inference servers, LLMOps, networking, IAM, cloud, reliability and cost control.' },
    { term: 'Open-weight model', definition: 'A model whose weights you can download and serve yourself (Llama, Qwen, Mistral, Gemma, gpt-oss) as opposed to an API-only proprietary model.' },
    { term: 'Signal', definition: 'Evidence an interviewer writes down: "clarified requirements", "quantified trade-off", "debugged systematically". Your job is to make signals easy to record.' },
    { term: 'Gap analysis', definition: 'Scoring yourself against what the target role tests, then spending prep time where (weight × weakness) is largest.' },
  ],
  concept: {
    analogy:
      'Preparing for a GenAI interview is like preparing for a driving test, not a theory exam. Nobody asks you to recite how the engine works; the examiner watches you **drive in traffic**: merge, react to a cyclist, park under pressure. Interviewers now hand you a messy situation ("RAG quality dropped", "design a support assistant for 50k employees") and watch how you drive.',
    plain:
      'Two or three years ago GenAI interviews asked "what is attention?" and "explain RAG". Today almost every candidate can recite those, so the questions moved to **applied judgement**: system design, debugging production failures, trade-offs, cost and reliability. Your preparation should mirror that: fewer definitions, more scenarios, and a clear story about which role you are targeting and why your experience fits.',
    precise:
      'A modern AI-engineering loop typically scores five dimensions: **(1) coding** (Python, sometimes DSA-style problems), **(2) AI system design** (requirements → architecture → scale → reliability → evals), **(3) production/debugging scenarios** (incidents, regressions, cost), **(4) project depth** (defend decisions in your portfolio) and **(5) communication/behavioural** (assumptions, trade-offs, collaboration). Role variants re-weight these: AI Engineer and FDE weight (2)(3) heavily; GenAI DS weights evaluation design, data and experimentation; classic DS weights statistics, ML fundamentals and business analysis.',
    internals: [
      {
        heading: '1. How the question style has shifted',
        body:
          '| 2023 style | 2026 style |\n|---|---|\n| "What is RAG?" | "Your RAG bot worked for a week then quality dropped. Investigate." |\n| "Explain LoRA." | "Would you fine-tune for this brief? What does it cost to serve?" |\n| "What is an agent?" | "This agent loops and burns $40 per task. Fix it." |\n| "List vector DBs." | "Design retrieval for 20M docs and 2k concurrent users." |\n| "What is temperature?" | "Outputs differ between staging and prod. Why?" |\n\nDefinitions are now the *entry ticket*, assumed in the first two minutes. The score comes from what you do with them.',
      },
      {
        heading: '2. Reading a job description like an engineer',
        body:
          'JDs are wish lists written by several people. Extract signal in three passes:\n\n1. **Verbs** tell you the job: "build, deploy, operate, scale" = AI Engineer; "evaluate, experiment, analyse" = GenAI DS; "work with customers, integrate" = FDE.\n2. **Repeated nouns** tell you the tested areas: if "evaluation" appears four times, expect an eval-design round.\n3. **Specific tools** are mostly *examples*: "LangChain/LlamaIndex, Pinecone/Qdrant" means "can you build retrieval", not "have you used all four".\n\nMap each signal to a roadmap level (RAG = L6-7, agents = L8-9, LLMOps = L10-11, fine-tuning = L12, inference = L13) and prepare the top three deeply.',
      },
      {
        heading: '3. Role emphasis, not separate disciplines',
        body:
          '| Skill | AI Engineer | GenAI DS | Data Scientist |\n|---|---|---|---|\n| APIs, services, deployment | ●●● | ●○○ | ●○○ |\n| RAG / agents architecture | ●●● | ●●○ | ○○○ |\n| Evals & metrics design | ●●○ | ●●● | ●●○ |\n| Fine-tuning experiments | ●○○ | ●●● | ●○○ |\n| Statistics / A-B testing | ●○○ | ●●○ | ●●● |\n| Inference, GPUs, cost | ●●● | ●○○ | ○○○ |\n| Stakeholder / business framing | ●●○ | ●●○ | ●●● |\n\nThe overlap is large. Position yourself by **emphasis**: "I am an engineer who measures" or "I am a scientist who ships".',
      },
      {
        heading: '4. Why the engineering layer dominates',
        body:
          'Foundation models are a commodity you rent; the hard, differentiating work is around them: getting the right context in under 2 seconds, keeping cost per query under budget, surviving provider outages, protecting PII, proving quality with evals and rolling out safely. That is why loops spend more time on **APIs, inference, LLMOps, observability, networking, cloud, reliability and deployment** than on model internals. A candidate who can say "p95 latency is 3.1s, 70% of it is the reranker, here is how I cut it" beats one who can derive softmax.',
      },
      {
        heading: '5. API-hosted vs self-hosted: the answer framework',
        body:
          'Compare on six axes, then decide from the constraints:\n\n| Axis | API-hosted (OpenAI, Anthropic, Gemini, Bedrock, Azure OpenAI) | Self-hosted open-weight (vLLM/SGLang/TGI on GPUs) |\n|---|---|---|\n| Capability | Frontier quality, multimodal, long context | Strong but usually behind frontier on hard reasoning |\n| Cost | Pay per token; cheap at low volume | Pay per GPU-hour; cheaper only at high, steady utilisation |\n| Latency | Network + provider queueing; variable | Controllable; can co-locate; you own tail latency |\n| Control | Limited (no weights, versions retire) | Full: pin version, fine-tune, custom decoding |\n| Privacy | Contracts, zero-retention, regional endpoints | Data never leaves your VPC |\n| Ops burden | Near zero | High: GPUs, autoscaling, upgrades, on-call |\n\nDefault answer: **start with an API behind a gateway abstraction**, measure, and move specific high-volume or high-privacy workloads to self-hosting when the numbers justify it.',
      },
    ],
  },
  animations: [
    {
      title: 'A typical 2026 AI-engineering interview loop',
      nodes: [
        { id: 'cand', label: 'Candidate', sub: 'you', icon: 'user' },
        { id: 'screen', label: 'Recruiter / HM screen', sub: 'role fit', icon: 'eye' },
        { id: 'code', label: 'Coding round', sub: 'Python / DSA', icon: 'code' },
        { id: 'design', label: 'AI system design', sub: 'whiteboard', icon: 'brain' },
        { id: 'prod', label: 'Production scenario', sub: 'debug / incident', icon: 'chart' },
        { id: 'proj', label: 'Project deep-dive', sub: '+ behavioural', icon: 'doc' },
      ],
      steps: [
        { from: 'cand', to: 'screen', label: '"Why this role?"', detail: 'A 30-minute call. They check you understand the role (AI Eng vs GenAI DS vs FDE) and that your two best projects match the JD. Have a 60-second pitch ready.' },
        { from: 'screen', to: 'code', label: 'Pass: coding round', detail: 'Usually practical Python (parse, aggregate, call an API, write a retry wrapper) and sometimes a LeetCode-medium. Narrate complexity: brute force first, then optimise.' },
        { from: 'code', to: 'design', label: 'Ambiguous brief', detail: '"Design an internal support assistant." You clarify users, traffic, latency, privacy and quality bar before drawing anything, then start with the simplest viable architecture.' },
        { from: 'design', to: 'design', label: 'Scale & failure modes', detail: 'The interviewer pushes: 100x traffic, provider outage, PII, cost cap. You add queues, caches, fallbacks, evals and monitoring and explain each trade-off.' },
        { from: 'design', to: 'prod', label: 'Incident scenario', detail: '"Latency doubled overnight" or "RAG accuracy dropped". They score whether you isolate the failing stage with data instead of guessing.' },
        { from: 'prod', to: 'proj', label: 'Defend your project', detail: 'Deep follow-ups: why this model, why not fine-tune, what breaks first, how you measured quality, what you would change.' },
        { from: 'proj', to: 'cand', label: 'Debrief scores', detail: 'Each interviewer writes signals per dimension. Hiring decisions weigh consistency: one brilliant round rarely rescues two weak ones.' },
      ],
    },
    {
      title: 'Turning a job description into a prep plan',
      nodes: [
        { id: 'jd', label: 'Job description', icon: 'doc' },
        { id: 'extract', label: 'Extract signals', sub: 'verbs, nouns, tools', icon: 'eye' },
        { id: 'map', label: 'Map to roadmap', sub: 'L6–L13', icon: 'chart' },
        { id: 'self', label: 'Self-score', sub: '0–5 per area', icon: 'user' },
        { id: 'plan', label: 'Weekly plan', sub: 'weight × gap', icon: 'tool' },
      ],
      steps: [
        { from: 'jd', to: 'extract', label: 'Three passes', detail: 'Underline verbs (build/operate vs evaluate/analyse), count repeated nouns (RAG, evals, latency), and treat named tools as examples of a capability.' },
        { from: 'extract', to: 'map', label: 'Signals → areas', detail: '"Production RAG, vector search" → Levels 6–7. "Agents, tool use, MCP" → Levels 8–9. "Monitoring, CI/CD" → Levels 10–11. "Serving, vLLM, GPUs" → Level 13.' },
        { from: 'map', to: 'self', label: 'Honest scoring', detail: 'Score each area 0–5 by evidence: can you whiteboard it, have you built it, can you debug it? Ask a peer to mock-interview you on your top two.' },
        { from: 'self', to: 'plan', label: 'Priority = weight × (5 − score)', detail: 'A heavily weighted area where you score 2 beats a lightly weighted area where you score 1. This stops you polishing strengths.' },
        { from: 'plan', to: 'plan', label: 'Practise in interview format', detail: 'Each block ends with a timed mock: 45-minute design, 20-minute incident, 10-minute project pitch. Record yourself and review.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Decode a job description into tested areas',
      language: 'python',
      code: `# uv run jd_decoder.py   (standard library only)
import re
from collections import Counter

AREAS = {
    "RAG & retrieval (L6-7)": ["rag", "retrieval", "vector", "embedding", "rerank", "search", "chunk"],
    "Agents & tools (L8-9)": ["agent", "agentic", "tool", "mcp", "langgraph", "workflow", "multi-agent"],
    "LLMOps & observability (L10-11)": ["monitor", "observability", "eval", "ci/cd", "tracing", "mlops", "llmops"],
    "Fine-tuning (L12)": ["fine-tun", "lora", "qlora", "peft", "rlhf", "dpo", "sft"],
    "Inference & serving (L13)": ["vllm", "inference", "gpu", "latency", "throughput", "quantiz", "serving"],
    "Cloud & backend": ["aws", "gcp", "azure", "kubernetes", "docker", "fastapi", "api", "microservice"],
    "Data science & stats": ["statistic", "a/b", "experiment", "hypothesis", "analysis", "sql"],
}
ROLE_VERBS = {
    "AI Engineer": ["build", "deploy", "ship", "scale", "operate", "productionize"],
    "GenAI Data Scientist": ["evaluate", "experiment", "analyze", "analyse", "measure", "research"],
    "Forward Deployed Engineer": ["customer", "client", "integrate", "onsite", "stakeholder"],
}


def decode(jd: str) -> None:
    text = jd.lower()
    area_hits = Counter({a: sum(len(re.findall(re.escape(k), text)) for k in kws) for a, kws in AREAS.items()})
    role_hits = Counter({r: sum(text.count(v) for v in vs) for r, vs in ROLE_VERBS.items()})
    print("Likely role emphasis:", role_hits.most_common(1)[0][0])
    print("Areas to prepare deeply:")
    for area, n in area_hits.most_common(3):
        print(f"  {area:<34} {n} mentions")


if __name__ == "__main__":
    decode("""We are hiring an AI Engineer to build and deploy production RAG and agentic
    workflows. You will design retrieval and reranking, build tool-using agents with MCP,
    set up evals and observability, and scale inference with low latency on AWS.
    Experience with LangGraph, vector databases and FastAPI is a plus.""")`,
      explanation:
        'Crude keyword counting is not the point; the **habit** is. Before preparing, convert the JD into 2–3 roadmap areas and a role emphasis. In the real interview you will then say: "I read the JD as an AI Engineer role centred on production RAG and agents, so I brought two projects that show exactly that."',
      output: 'Likely role emphasis: AI Engineer\nAreas to prepare deeply:\n  Agents & tools (L8-9)              7 mentions\n  RAG & retrieval (L6-7)             4 mentions\n  LLMOps & observability (L10-11)    3 mentions',
    },
    {
      title: 'A weighted gap analysis that produces a prep schedule',
      language: 'python',
      code: `# uv run prep_plan.py
from dataclasses import dataclass


@dataclass
class Area:
    name: str
    weight: int  # how much the target role tests it (1-5)
    score: int   # your honest ability today (0-5): 5 = can whiteboard, build and debug it

    @property
    def priority(self) -> int:
        return self.weight * (5 - self.score)


areas = [
    Area("AI system design", 5, 2),
    Area("Production RAG debugging", 5, 3),
    Area("Agents: failure modes & HITL", 4, 2),
    Area("Inference & cost (vLLM, batching)", 3, 1),
    Area("Fine-tuning trade-offs", 2, 3),
    Area("Python / DSA coding round", 4, 3),
    Area("Project defence + behavioural", 5, 3),
]

HOURS_PER_WEEK = 12
total = sum(a.priority for a in areas)
print(f"{'area':<36}{'prio':>5}{'h/week':>8}")
for a in sorted(areas, key=lambda a: a.priority, reverse=True):
    hours = HOURS_PER_WEEK * a.priority / total
    print(f"{a.name:<36}{a.priority:>5}{hours:>8.1f}")`,
      explanation:
        'Priority = **weight × gap**. This stops the most common prep mistake: re-reading what you already know. Re-score every week after a mock interview; the plan rebalances itself.',
      output: 'area                                 prio  h/week\nAI system design                       15     2.5\nAgents: failure modes & HITL           12     2.0\nInference & cost (vLLM, batching)      12     2.0\nProduction RAG debugging               10     1.7\nProject defence + behavioural          10     1.7\nPython / DSA coding round               8     1.4\nFine-tuning trade-offs                  4     0.7',
    },
    {
      title: 'Back-of-envelope: when does self-hosting beat an API?',
      language: 'python',
      code: `# uv run breakeven.py  -- illustrative numbers; plug in current prices
API_PRICE_IN = 0.40 / 1_000_000   # $ per input token (small/mid API model)
API_PRICE_OUT = 1.60 / 1_000_000  # $ per output token
GPU_HOUR = 2.50                   # $ per hour for one serving GPU (e.g. an L40S/A100 class card)
GPU_TOKENS_PER_SEC = 1_500        # sustained output tok/s with continuous batching (measure with your model!)
UTILISATION = 0.5                 # real traffic is bursty; you pay for idle GPUs too
OPS_OVERHEAD = 1.4                # engineers, monitoring, redundancy

def monthly_api(requests: int, tin: int, tout: int) -> float:
    return requests * (tin * API_PRICE_IN + tout * API_PRICE_OUT)

def monthly_self_host(requests: int, tout: int, min_gpus: int = 2) -> float:
    needed_tok_s = requests * tout / (30 * 24 * 3600)
    gpus = max(min_gpus, -(-needed_tok_s // (GPU_TOKENS_PER_SEC * UTILISATION)))  # ceil, keep 2 for HA
    return gpus * GPU_HOUR * 24 * 30 * OPS_OVERHEAD

for reqs in (100_000, 1_000_000, 10_000_000, 100_000_000):
    api = monthly_api(reqs, tin=1_500, tout=300)
    sh = monthly_self_host(reqs, tout=300)
    print(f"{reqs:>12,} req/mo  API \${api:>10,.0f}  self-host \${sh:>10,.0f}  -> {'API' if api < sh else 'self-host'}")`,
      explanation:
        'Interviewers love this reasoning: self-hosting has a **fixed floor** (at least two GPUs for availability, plus people), while APIs scale linearly. At low volume the API wins easily; self-hosting wins only at high, steady volume *or* when privacy/control forces it. Always say the numbers are illustrative and that you would benchmark tokens/sec for your own model and prompt shape.',
      output: '     100,000 req/mo  API $       108  self-host $     5,040  -> API\n   1,000,000 req/mo  API $     1,080  self-host $     5,040  -> API\n  10,000,000 req/mo  API $    10,800  self-host $     5,040  -> self-host\n 100,000,000 req/mo  API $   108,000  self-host $    40,320  -> self-host',
    },
  ],
  gotchas: [
    { title: 'Preparing every tool in the JD', body: 'Tools are examples of capabilities. "Pinecone, Weaviate, Qdrant, pgvector" means "can you design vector retrieval". Prepare the capability deeply with one tool you can defend, and say how the others differ.' },
    { title: 'Leading with definitions', body: 'Opening a design answer with "RAG stands for..." wastes your best minutes. Assume the definition is known and start with requirements and constraints.' },
    { title: 'Mis-positioning your role', body: 'Pitching yourself as a researcher for an AI Engineer role (or vice versa) creates doubt before the technical rounds. Mirror the JD\'s verbs in your pitch.' },
    { title: 'Ignoring the coding round', body: 'Many AI loops still include a Python/DSA round. Strong system designers fail it from lack of practice. Keep 15–20% of prep time for timed coding.' },
    { title: '"Self-hosting is always cheaper"', body: 'Only at high, steady utilisation. GPUs bill while idle, you need redundancy, and someone is on call. Show the break-even reasoning.' },
  ],
  productionReality:
    '**What actually decides offers:** consistency across rounds, clear reasoning under ambiguity, and evidence you have operated something real. Interviewers write down *signals*: "asked about traffic and latency before designing", "quantified cost", "isolated the failing stage", "admitted uncertainty and proposed a measurement".\n\n**How to self-diagnose your prep:** record a 45-minute mock design and a 20-minute incident drill. If you spent more than 3 minutes on definitions, drew boxes before stating assumptions, or never mentioned evals, latency or cost, that is your gap.',
  tradeoffs: [
    { option: 'API-hosted models', pros: 'Frontier quality, zero ops, fast to start, pay-per-use', cons: 'Variable latency, vendor lock-in, model retirement, data-governance reviews', useWhen: 'Default; low-to-medium volume; hard reasoning tasks; small teams' },
    { option: 'Self-hosted open-weight', pros: 'Data stays in VPC, pinned versions, fine-tuning, cheap at scale', cons: 'GPU cost floor, capacity planning, on-call, upgrades', useWhen: 'High steady volume, strict residency/privacy, need for custom models' },
    { option: 'Managed open-weight (Bedrock, Vertex, Azure AI Foundry, Together, Fireworks)', pros: 'Open models without running GPUs; enterprise IAM and regions', cons: 'Less control than self-hosting, still per-token pricing', useWhen: 'Enterprise wants open models and cloud-native governance without an inference team' },
  ],
  interview: [
    { level: 'basic', q: 'Tell me about yourself, for an AI Engineer role.', a: 'Use a 60–90 second **present → past → future** shape tied to the JD. *"I am an engineer who builds and operates LLM products. Most recently I built a production RAG assistant over 40k internal documents: hybrid retrieval with reranking, an eval suite in CI, and tracing with OpenTelemetry; it runs at p95 2.4s and about $0.004 per query. Before that I was a backend engineer, so APIs, queues and deployment are home ground. I am looking for a role where I own the system end to end, which is why this team\'s focus on production agents fits."* It names the role, two proof points with numbers, and why this job.' },
    { level: 'basic', q: 'How do you think GenAI interviews have changed in the last two years?', a: 'They moved from **theory recall** to **applied judgement**. Definitions of attention, RAG or LoRA are now assumed; the score comes from system design, debugging production failures, cost/latency trade-offs and defending real decisions. So I prepare scenarios ("RAG quality dropped after a week", "agent loops expensively") and practise explaining trade-offs, not memorising glossaries.' },
    { level: 'basic', q: 'What is the difference between an AI Engineer, a GenAI Data Scientist and a Data Scientist?', a: 'They overlap heavily; the difference is **emphasis**. An **AI Engineer** builds and operates the system: APIs, RAG, agents, inference, deployment, observability. A **GenAI Data Scientist** owns quality: evaluation design, datasets, prompt and fine-tuning experiments, analysis. A **Data Scientist** focuses on statistics, classical ML, experimentation and business insight. I position myself as an engineer who measures: I ship the system and I build the evals that prove it works.' },
    { level: 'intermediate', q: 'Here is our JD. Which three areas do you think we will test most, and why?', a: 'I read it in three passes. The **verbs** are "build, deploy, scale, operate", so it is an engineering role. The **repeated nouns** are retrieval, evaluation and latency. The **tools** (LangGraph, Qdrant, vLLM) are examples. So I expect (1) a production RAG design with scale and failure modes, (2) an LLMOps/debugging round around evals and monitoring, and (3) inference and cost trade-offs. I would ask the recruiter to confirm whether there is a separate coding round.' },
    { level: 'intermediate', q: 'Why do you think AI interviews spend so much time on non-model topics like networking, queues and IAM?', a: 'Because the model is rented and the system is what you own. Production failures are rarely "the transformer is wrong"; they are timeouts, rate limits, stale indexes, leaked PII, runaway cost or a bad rollout. Teams need engineers who can keep a p95 SLO, survive a provider outage and pass a security review. The engineering layer is where most incidents and most of the cost live, so that is where interviewers look for judgement.' },
    { level: 'intermediate', q: 'API-hosted or self-hosted model: how do you decide?', a: 'I compare six axes: **capability, cost, latency, control, privacy, ops burden**. Default is an API behind a gateway abstraction because it is the fastest path to quality with no ops. I move a workload to self-hosting when one of three things is true: (1) volume is high and steady enough that GPU cost per token beats API pricing including redundancy and people; (2) data residency or contract rules forbid sending data out; (3) I need control: a pinned version, a fine-tuned model or custom decoding. Often the answer is hybrid: frontier API for hard reasoning, a self-hosted small model for high-volume classification.' },
    { level: 'intermediate', q: 'Walk me through a back-of-envelope cost comparison for API vs self-hosting.', a: 'API cost ≈ requests × (input tokens × input price + output tokens × output price), linear in volume. Self-hosting ≈ GPUs × hourly price × hours × overhead, where GPUs = max(2 for availability, peak output tok/s ÷ (measured tok/s per GPU × realistic utilisation)). The self-host curve has a **fixed floor**, so at 100k requests/month the API wins by orders of magnitude, while at tens of millions of steady requests self-hosting can win. I would state assumptions, then benchmark real tok/s with vLLM on my prompt shape before committing.' },
    { level: 'intermediate', q: 'You have two weeks to prepare for our loop. How do you spend it?', a: 'I decode the JD into tested areas, score myself 0–5 on each, and allocate time by **weight × gap**. Concretely: daily 45-minute timed design mocks (support assistant, document intelligence, research agent), every second day a 20-minute incident drill, two polished project stories with numbers and failures, and 30 minutes of Python/DSA practice daily so the coding round is not a surprise. Every few days I re-score after a mock and rebalance.' },
    { level: 'advanced', q: 'Our data cannot leave our VPC, but the team wants frontier-level quality. What do you propose?', a: 'First I clarify what "cannot leave" means: no third-party processing at all, or no processing outside our cloud tenancy and region? If the latter, **managed models inside the cloud boundary** (Azure OpenAI, Bedrock, Vertex with private endpoints, no training on data, regional residency) often satisfy legal and give near-frontier quality. If truly nothing external is allowed, I self-host the strongest open-weight model that fits our GPUs, close the quality gap with RAG, better prompts and possibly fine-tuning on our tasks, and measure the gap with a task-specific eval set instead of public benchmarks. I would present both options with cost and risk.' },
    { level: 'advanced', q: 'How would you position yourself for an FDE role compared with a core AI Engineer role?', a: 'An FDE is judged on **shipping for a specific customer under ambiguity**: integrating messy data sources, adapting the platform, demoing, and translating between business stakeholders and engineering. So I would lead with stories where I scoped a fuzzy problem with a non-technical user, integrated with their systems (SSO, SharePoint, a legacy database), and delivered something measurable in weeks. For a core AI Engineer role I would lead with depth: architecture, scaling, evals and reliability of a system I owned long term.' },
    { level: 'advanced', q: 'Which skill from the JD are you weakest in, and what have you done about it?', a: 'Be honest and specific, then show a plan with evidence. *"Inference optimisation is my weakest area. I have used hosted APIs mostly. Over the last month I served Qwen with vLLM on a single GPU, measured throughput with and without continuous batching and AWQ quantisation, and wrote up the latency/cost curves. I can now reason about KV-cache memory and batching, but I have not run it at multi-node scale, and I would lean on the platform team there."* Interviewers reward self-awareness plus action.' },
    { level: 'advanced', q: 'A candidate lists 25 tools on their CV. As an interviewer, how would you probe whether they are real?', a: 'Pick one or two and go deep with "why" and "what broke": *Why Qdrant over pgvector? What was your recall@10? What happened when you re-embedded? How did you version the index?* Real users describe trade-offs, numbers and failures; tourists describe features. That is also why, as a candidate, I list fewer tools and prepare to be grilled on each.' },
    { level: 'intermediate', q: 'Is DSA still relevant for AI Engineer interviews?', a: 'Often yes, but in a lighter, practical form. Many companies keep a Python coding round with hash maps, two pointers, sliding windows, heaps or simple graph traversal, plus practical tasks like parsing logs, writing a rate limiter or a retry wrapper. It tests whether you write correct, efficient code under time pressure. I keep a steady practice habit and always narrate brute force → complexity → optimisation.' },
  ],
  quiz: [
    { q: 'Which question best reflects the 2026 GenAI interview style?', options: ['Define attention.', 'List five vector databases.', 'RAG quality dropped after a week. How do you investigate?', 'What does LLM stand for?'], answer: 2, explain: 'Modern loops test applied judgement through scenarios; definitions are assumed.' },
    { q: 'A JD repeats "evaluate, experiment, analyse" and mentions "statistical rigour". The role most likely emphasises:', options: ['Inference infrastructure', 'GenAI Data Science', 'Frontend engineering', 'Forward deployment'], answer: 1, explain: 'Evaluation and experimentation verbs signal a GenAI DS emphasis.' },
    { q: 'Why does self-hosting usually lose at low traffic?', options: ['GPUs have a fixed cost floor (redundancy, idle time, people) regardless of volume', 'Open-weight models cannot answer questions', 'APIs are always faster', 'Self-hosted models cannot use RAG'], answer: 0, explain: 'You pay for at least a couple of GPUs and on-call even when traffic is tiny.' },
    { q: 'Your prep priority formula should be closest to:', options: ['Topics you enjoy most', 'Number of tools in the JD', 'Newest papers first', 'Weight in the role × your gap'], answer: 3, explain: 'Spend time where the role tests heavily and you are weakest.' },
    { q: 'Which is the strongest reason to pick a managed in-cloud model (e.g. Bedrock/Azure OpenAI) over a public API?', options: ['It is always cheaper', 'It never has rate limits', 'Enterprise IAM, private networking and data residency within your cloud boundary', 'It removes the need for evals'], answer: 2, explain: 'Managed in-cloud offerings mainly solve governance, identity and residency constraints.' },
    { q: 'A JD lists "LangChain, LlamaIndex, Haystack". The best interpretation is:', options: ['You must be an expert in all three', 'They want someone who can build retrieval/orchestration pipelines; tools are examples', 'They will only test Haystack', 'Ignore it entirely'], answer: 1, explain: 'Named tools are usually examples of a capability; prepare the capability with one tool you can defend.' },
  ],
  cheatsheet: [
    { k: 'Interview shift', v: 'definitions → system design, debugging, trade-offs, production scenarios' },
    { k: 'Loop dimensions', v: 'coding · AI system design · production scenario · project deep-dive · behavioural' },
    { k: 'JD decoding', v: 'verbs = role, repeated nouns = tested areas, tools = examples' },
    { k: 'AI Eng vs GenAI DS', v: 'build & operate vs measure & experiment (big overlap)' },
    { k: 'FDE', v: 'ship for a customer: integration + communication + ambiguity' },
    { k: 'Engineering layer', v: 'APIs, inference, LLMOps, observability, networking, cloud, reliability, deployment' },
    { k: 'API vs self-host axes', v: 'capability · cost · latency · control · privacy · ops burden' },
    { k: 'Self-host cost floor', v: '≥2 GPUs for HA + idle time + people; wins only at high steady volume' },
    { k: 'Prep priority', v: 'weight × (5 − self-score); re-score weekly after mocks' },
    { k: 'Pitch shape', v: 'present → past → future, two numbers, tie to the JD' },
  ],
  commonWrongAnswers: [
    { wrong: '"I know all of these tools."', right: '"I know this capability deeply with tool X, and here is how Y and Z differ."' },
    { wrong: '"Self-hosting is cheaper because there is no per-token fee."', right: 'Self-hosting has a fixed GPU and people floor; it wins only at high, steady utilisation or when privacy forces it.' },
    { wrong: '"AI Engineer and Data Scientist are completely different jobs."', right: 'They overlap; the difference is emphasis on building/operating versus measuring/analysing.' },
  ],
  topicNotes: {
    'How GenAI interviews have shifted':
      'Loops have moved from theory recall ("explain attention") to applied scenarios: system design, production debugging, architecture and cost/latency trade-offs. Definitions are now assumed in the first minutes. Prepare by practising timed scenarios and incident drills rather than memorising glossaries.',
    'Reading a job description':
      'Read a JD in three passes: **verbs** reveal the role (build/operate vs evaluate/analyse vs integrate with customers), **repeated nouns** reveal the tested areas, and **named tools** are examples of capabilities. Map the top signals to roadmap levels and prepare two or three areas deeply instead of every listed tool.',
    'AI Engineer vs GenAI DS vs DS':
      'All three share Python, ML intuition and evaluation. AI Engineers emphasise building and operating systems (APIs, RAG, agents, inference, deployment); GenAI Data Scientists emphasise evaluation, data and experiments; Data Scientists emphasise statistics, classical ML and business analysis. Position yourself by emphasis and mirror the JD\'s language.',
    'Why the engineering layer dominates':
      'Foundation models are rented commodities; differentiation and failure live around them: latency, cost, reliability, security, evals and rollout. Most incidents are timeouts, rate limits, stale indexes or bad deployments, not model maths. That is why interviews probe APIs, inference, LLMOps, observability, networking, cloud and deployment.',
    'API-hosted vs self-hosted models':
      'Compare capability, cost, latency, control, privacy and operational burden. APIs win on quality and zero ops at low-to-medium volume; self-hosting wins at high steady volume, strict residency, or when you need pinned or fine-tuned models. A common strong answer is "API behind a gateway first, self-host specific workloads when the numbers justify it".',
    'A personalized preparation plan':
      'Score yourself 0–5 on each area the target role tests, compute priority = weight × (5 − score), and allocate weekly hours proportionally. Practise in interview format (timed design, incident drill, project pitch) and re-score after each mock. Reserve some time for the Python/DSA coding round.',
  },
  videos: [
    { id: 'SOU28VT-Ns4', topic: 'AI Engineer vs GenAI DS vs DS', note: 'What a Forward Deployed Engineer does and the skills roadmap for the role; useful for positioning against AI Engineer roles.' },
    { id: 'pSVk-5WemQ0', topic: 'Reading a job description', note: 'A GenAI roadmap you can use to map JD signals to concrete skill areas.' },
    { id: 'miHREcaScRY', topic: 'Why the engineering layer dominates', note: 'A real-time FDE project: shows how much of the work is deployment and infrastructure around the app.' },
    { id: 'OtYEY2htIjM', topic: 'A personalized preparation plan', note: 'Start of a DSA-with-Python course; use it to schedule coding-round practice.' },
    { id: 'bLm0wgPU-6A', topic: 'A personalized preparation plan', note: 'Time and space complexity, the vocabulary every coding round expects you to narrate.' },
  ],
  practice: {
    title: 'Build your personal interview dossier',
    steps: [
      'Collect three real JDs for the role you want and run them through the decoder (or decode them by hand).',
      'Write down the role emphasis and top three tested areas for each; note what repeats across all three.',
      'Score yourself 0–5 per area with evidence and generate a weekly plan with the gap-analysis script.',
      'Write and time your 60–90 second "tell me about yourself" pitch with two numbers from your projects.',
      'Prepare a one-page API vs self-hosted comparison with a break-even estimate for one of your projects.',
    ],
    stretch: ['Do a mock screen with a peer playing a recruiter, and ask them which role they think you are targeting from your pitch alone.'],
  },
};
