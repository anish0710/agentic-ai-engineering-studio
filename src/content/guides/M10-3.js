export default {
  summary:
    'Record every experiment in MLflow (parameters, eval scores, prompts and sample outputs) so you can compare runs against a baseline, and manage prompts in a Langfuse registry with staging/production labels, cached runtime fetch with a pinned fallback, label-based rollback and traces linked to the prompt version that produced them.',
  difficulty: 'intermediate',
  estMinutes: 110,
  whyInterviewersAsk: [
    '"How did you know your change helped?" is the follow-up to every RAG or agent project claim; tracked runs are the answer.',
    'Prompt versioning and rollback without a code deploy is a standard LLMOps design question.',
    'It shows you can make prompt engineering reproducible instead of a pile of edits in a notebook.',
    'Interviewers probe resilience: what happens to your app if the prompt registry is down?',
  ],
  keyTerms: [
    { term: 'Experiment (MLflow)', definition: 'A named group of runs, e.g. "rag-chunking". Each run is one configuration evaluated once.' },
    { term: 'Run', definition: 'One recorded attempt: params (inputs you chose), metrics (scores you measured), tags and artifacts (files).' },
    { term: 'Params vs metrics', definition: 'Params are the knobs (top_k=5, model id); metrics are numbers you measured (faithfulness=0.91, p95 latency, cost).' },
    { term: 'Artifact', definition: 'A file stored with a run: the prompt text, the config YAML, a CSV of sample outputs, an eval report.' },
    { term: 'Prompt registry', definition: 'A service (Langfuse, MLflow Prompt Registry, PromptLayer) that stores prompts as immutable numbered versions with labels.' },
    { term: 'Label', definition: 'A movable pointer such as `production` or `staging` attached to one prompt version. Promotion and rollback = moving the label.' },
    { term: 'Fallback prompt', definition: 'A pinned copy of the prompt shipped with the code, used if the registry cannot be reached and nothing is cached.' },
    { term: 'Prompt-linked trace', definition: 'A trace whose generation records the prompt name and version, so quality can be broken down by prompt version.' },
  ],
  concept: {
    analogy:
      'MLflow is a **lab notebook** that writes itself: every time you try a recipe change it records the ingredients (params), the taste scores (metrics) and a photo of the dish (artifacts), so next week you can line up ten attempts and see which change actually mattered. The prompt registry is the **recipe binder at the pass**: each recipe revision gets a page number that never changes, and a sticky tab marked "tonight\'s menu" (the `production` label). Changing the menu means moving the tab, and going back means moving it back.',
    plain:
      'Two problems, two tools. **Experiment tracking** answers "which configuration is better and by how much?" You log each attempt as an MLflow run with its settings and eval scores, record a baseline first, then compare. **Prompt versioning** answers "which prompt is live, who changed it, and how do I undo it?" Prompts live in a registry as numbered versions; your app fetches the version with the `production` label at runtime (with a cache and a fallback), and every trace records which version answered.',
    precise:
      'MLflow Tracking stores runs under experiments with `log_params`, `log_metrics`, `set_tags` and artifact APIs (`log_text`, `log_dict`, `log_artifact`, `log_table`); `mlflow.search_runs` returns a DataFrame for comparison, and the UI offers parallel-coordinates and scatter comparisons. Langfuse Prompt Management stores prompts (text or chat) as immutable versions with labels and an optional `config` JSON (model, temperature); `get_prompt(name, label=...)` is served from an SDK-side cache (default TTL 60 s, stale-while-revalidate), accepts a `fallback`, and the returned prompt object can be attached to a generation so the trace stores name and version. Label changes take effect for clients when their cache refreshes, which makes promotion and rollback a metadata operation rather than a deployment.',
    internals: [
      {
        heading: '1. What to log in each run',
        body:
          '| Kind | Examples | MLflow API |\n|---|---|---|\n| Params | model id, temperature, chunk_size, overlap, top_k, reranker, prompt name+version, tool set, dataset version | `mlflow.log_params({...})` |\n| Metrics | faithfulness, answer_relevancy, contextual_precision, task_completion, p50/p95 latency, mean tokens, cost per request | `mlflow.log_metrics({...})` |\n| Tags | git sha, release id, author, "baseline" | `mlflow.set_tags({...})` |\n| Artifacts | prompt text, resolved config, per-case outputs table, judge reasons | `log_text`, `log_dict`, `log_table` |\n\nLog **cost and latency next to quality**. A config that gains 1 point of faithfulness but doubles cost is not obviously better.',
      },
      {
        heading: '2. Baseline first, one change at a time',
        body:
          'Run the current production configuration on the fixed eval set and tag it `baseline`. Then change **one** variable per run (top_k 5 → 8, then reranker on, then a new prompt). Repeat each run 2–3 times if the metrics are noisy. Without a baseline, a score of 0.86 means nothing; with it, you can say "+0.04 faithfulness for +18% tokens".',
      },
      {
        heading: '3. How a prompt registry works',
        body:
          '```text\nrag-system  v5  "Answer using the context..."             \nrag-system  v6  "You are a support assistant..."          <- production\nrag-system  v7  "You are a support assistant. Cite [n]..." <- staging, latest\n```\n\n- Versions are **immutable**; editing creates v8.\n- Labels are **pointers**; `production` can move from v6 to v7 (promote) or back to v6 (rollback).\n- `latest` is maintained automatically; never serve `latest` in production.\n- Each version can carry `config` (model, temperature) so a prompt and its sampling settings travel together.',
      },
      {
        heading: '4. Runtime fetch, caching and fallbacks',
        body:
          'Fetching on every request would add latency and make the registry a single point of failure. The Langfuse SDK caches prompts in memory per process (`cache_ttl_seconds`, default 60). After the TTL it serves the stale copy and refreshes in the background, so a registry blip is invisible. On a **cold start** with the registry down there is nothing cached, which is why you pass a `fallback`: a pinned copy shipped in the image. Log whenever the fallback is used (`prompt.is_fallback`) so you notice.',
      },
      {
        heading: '5. Linking traces to prompt versions',
        body:
          'When the generation span records `prompt.name` and `prompt.version`, the tracing UI can chart latency, cost, scores and user feedback **per prompt version**. A regression that starts at 14:05 can then be pinned to "production moved to v7 at 14:04" in one query, and rollback is moving the label back to v6.',
      },
    ],
  },
  animations: [
    {
      title: 'Promote, serve and roll back a prompt by moving a label',
      nodes: [
        { id: 'eng', label: 'Engineer', icon: 'user' },
        { id: 'reg', label: 'Prompt registry', sub: 'Langfuse', icon: 'db' },
        { id: 'mlflow', label: 'MLflow', sub: 'eval runs', icon: 'chart' },
        { id: 'app', label: 'App', sub: 'SDK cache', icon: 'server' },
        { id: 'trace', label: 'Traces', icon: 'eye' },
      ],
      steps: [
        { from: 'eng', to: 'reg', label: 'Create v7 with label staging', detail: 'The new prompt is a new immutable version. Production still points at v6, so users are unaffected.' },
        { from: 'eng', to: 'mlflow', label: 'Evaluate v6 vs v7', detail: 'The eval suite runs once per version on the same dataset; both runs are logged with prompt_version as a param.' },
        { from: 'mlflow', to: 'eng', label: 'v7: +0.05 faithfulness', detail: 'Side-by-side comparison shows v7 wins on faithfulness with similar latency and cost.' },
        { from: 'eng', to: 'reg', label: 'Move production → v7', detail: 'Promotion is a label move. No code change and no image build.' },
        { from: 'app', to: 'reg', label: 'Cache refresh picks up v7', detail: 'Within the cache TTL each instance fetches the new production version in the background.' },
        { from: 'app', to: 'trace', label: 'Generations tagged v7', detail: 'Every trace records prompt name and version, so dashboards split metrics by version.' },
        { from: 'trace', to: 'eng', label: 'Refund answers regress', detail: 'Negative feedback on refund questions starts at the moment v7 went live.' },
        { from: 'eng', to: 'reg', label: 'Move production → v6', detail: 'Rollback is moving the label back. Instances serve v6 again after their next refresh; the failing cases join the eval set.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Log an experiment run in MLflow (params, metrics, prompt and outputs)',
      language: 'python',
      code: `# uv add mlflow pandas
# Start a local server in another terminal:  uv run mlflow server --host 127.0.0.1 --port 5000
import json
import statistics
import time

import mlflow
import pandas as pd

from app.config import get_config
from app.rag import answer          # answer(question, cfg=...) -> {"answer", "contexts", "usage"}
from evals.scoring import score_case  # returns {"faithfulness": float, "answer_relevancy": float}

mlflow.set_tracking_uri("http://127.0.0.1:5000")
mlflow.set_experiment("rag-retrieval")


def run_experiment(run_name: str, overrides: dict, baseline: bool = False) -> str:
    cfg = get_config().model_copy(deep=True)
    for key, value in overrides.items():          # e.g. {"top_k": 8}
        setattr(cfg.retrieval, key, value)
    cases = [json.loads(l) for l in open("evals/rag_v5.jsonl") if l.strip()]

    with mlflow.start_run(run_name=run_name) as run:
        mlflow.set_tags({"release": cfg.release, "baseline": str(baseline), "dataset": "rag_v5"})
        mlflow.log_params({
            "model": cfg.model.id,
            "temperature": cfg.model.temperature,
            "chunk_size": cfg.retrieval.chunk_size,
            "top_k": cfg.retrieval.top_k,
            "prompt": f"{cfg.prompts['system'].name}:{cfg.prompts['system'].label}",
        })
        rows, latencies, tokens = [], [], []
        for case in cases:
            t0 = time.perf_counter()
            out = answer(case["question"], cfg=cfg)
            latencies.append(time.perf_counter() - t0)
            tokens.append(out["usage"]["total_tokens"])
            rows.append({"id": case["id"], "question": case["question"], "answer": out["answer"],
                         **score_case(case, out)})
        df = pd.DataFrame(rows)
        mlflow.log_metrics({
            "faithfulness": df["faithfulness"].mean(),
            "answer_relevancy": df["answer_relevancy"].mean(),
            "p95_latency_s": float(pd.Series(latencies).quantile(0.95)),
            "mean_tokens": statistics.mean(tokens),
        })
        mlflow.log_dict(cfg.model_dump(), "config.json")    # exact config of this run
        mlflow.log_table(df, "outputs.json")                 # per-case outputs for review
        return run.info.run_id


if __name__ == "__main__":
    print(run_experiment("baseline", {}, baseline=True))
    print(run_experiment("top_k=8", {"top_k": 8}))`,
      explanation:
        'One function, one change per call. The **config artifact** makes each run reproducible; the **outputs table** lets you read what actually changed instead of trusting an average. Open `http://127.0.0.1:5000`, select both runs and click *Compare* to see params and metrics side by side.',
      output: '3f1c0d6e9a8b4c2d...\n9a7e5b3c1d0f4e6a...',
    },
    {
      title: 'Compare runs programmatically against the baseline',
      language: 'python',
      code: `import mlflow

mlflow.set_tracking_uri("http://127.0.0.1:5000")
runs = mlflow.search_runs(
    experiment_names=["rag-retrieval"],
    order_by=["attributes.start_time DESC"],
    max_results=20,
)
cols = ["tags.mlflow.runName", "params.top_k", "params.prompt",
        "metrics.faithfulness", "metrics.answer_relevancy", "metrics.p95_latency_s", "metrics.mean_tokens"]
table = runs[cols].rename(columns=lambda c: c.split(".")[-1])

base = table[runs["tags.baseline"] == "True"].iloc[0]
for metric in ["faithfulness", "answer_relevancy", "p95_latency_s", "mean_tokens"]:
    table[f"d_{metric}"] = (table[metric] - base[metric]).round(3)

print(table[["runName", "top_k", "faithfulness", "d_faithfulness", "d_mean_tokens"]].to_string(index=False))`,
      explanation:
        '`search_runs` returns a pandas DataFrame with `params.*`, `metrics.*` and `tags.*` columns. Computing deltas against the tagged baseline turns "the numbers look better" into "+0.03 faithfulness for +410 tokens per request", which is the sentence you want in a PR description.',
      output: ' runName top_k  faithfulness  d_faithfulness  d_mean_tokens\n top_k=8     8         0.900           0.030          410.0\nbaseline     5         0.870           0.000            0.0',
    },
    {
      title: 'Create, promote and roll back prompts in Langfuse',
      language: 'python',
      code: `# uv add langfuse
# env: LANGFUSE_PUBLIC_KEY, LANGFUSE_SECRET_KEY, LANGFUSE_HOST (e.g. https://cloud.langfuse.com)
from langfuse import get_client

langfuse = get_client()

# 1) Create a new version. It gets the next version number and only the staging label.
new = langfuse.create_prompt(
    name="rag-system",
    type="text",
    prompt=(
        "You are a support assistant. Answer ONLY from the context.\\n"
        "If the answer is not in the context, say you don't know.\\n"
        "Cite sources as [n].\\n\\nContext:\\n{{context}}\\n\\nQuestion: {{question}}"
    ),
    labels=["staging"],
    config={"model": "gpt-4.1-mini-2025-04-14", "temperature": 0.1},
    commit_message="Require citations",
)
print("created version", new.version)

# 2) After the eval run on staging wins: promote by moving the production label.
langfuse.update_prompt(name="rag-system", version=new.version, new_labels=["production"])

# 3) Rollback: move production back to the previous known-good version.
langfuse.update_prompt(name="rag-system", version=new.version - 1, new_labels=["production"])

prod = langfuse.get_prompt("rag-system", label="production", cache_ttl_seconds=0)
print("production is now version", prod.version)`,
      explanation:
        'Versions never change; **labels move**. Promotion and rollback are both one metadata call, they do not touch code or images, and the registry keeps an audit trail of who moved what. In the UI you can do the same by editing labels on a version.',
      output: 'created version 7\nproduction is now version 6',
    },
    {
      title: 'Runtime fetch with cache + pinned fallback, linked to the trace',
      language: 'python',
      code: `# uv add langfuse openai
import logging

from langfuse import get_client, observe
from langfuse.openai import OpenAI   # drop-in OpenAI client that records generations in Langfuse

log = logging.getLogger("prompts")
langfuse = get_client()
client = OpenAI()

# Shipped inside the image; used only if the registry is unreachable on a cold start.
FALLBACK_RAG_SYSTEM = (
    "Answer only from the context. If unsure, say you don't know.\\n\\n"
    "Context:\\n{{context}}\\n\\nQuestion: {{question}}"
)


def load_prompt():
    prompt = langfuse.get_prompt(
        "rag-system",
        label="production",
        cache_ttl_seconds=300,          # serve from memory, refresh in the background
        fallback=FALLBACK_RAG_SYSTEM,
        max_retries=1,
        fetch_timeout_seconds=2,
    )
    if prompt.is_fallback:
        log.warning("prompt registry unavailable, serving pinned fallback")
    return prompt


@observe()  # creates the trace for this request
def answer(question: str, context: str) -> str:
    prompt = load_prompt()
    resp = client.chat.completions.create(
        model=prompt.config.get("model", "gpt-4.1-mini-2025-04-14"),
        temperature=prompt.config.get("temperature", 0.1),
        messages=[{"role": "user", "content": prompt.compile(context=context, question=question)}],
        langfuse_prompt=prompt,          # links this generation to prompt name + version
    )
    return resp.choices[0].message.content


if __name__ == "__main__":
    print(answer("How long do refunds take?", "[1] Refunds are processed in 5-7 business days."))
    langfuse.flush()`,
      explanation:
        'Three layers of resilience: an in-process cache (no network call on the hot path), stale-while-revalidate after the TTL, and a pinned fallback for cold starts. Passing `langfuse_prompt=prompt` records the prompt version on the generation, so in Langfuse you can filter traces and scores by `rag-system` v6 vs v7. Fallback prompts are not linked to a version, which is another reason to alert when `is_fallback` is true.',
      output: 'Refunds are processed in 5-7 business days [1].',
    },
  ],
  gotchas: [
    { title: 'Serving the `latest` version', body: '`latest` moves every time someone saves a draft. Production code must fetch by the `production` label (or a pinned version), never latest.' },
    { title: 'No fallback on cold start', body: 'The cache only helps after the first successful fetch. A deploy during a registry outage with no fallback means every request fails. Ship a pinned copy in the image.' },
    { title: 'Changing several things per run', body: 'If a run changes top_k, prompt and model together you cannot attribute the gain. Change one variable per run, or use a proper grid and log every param.' },
    { title: 'Logging only averages', body: 'A mean can hide that 5 important cases got much worse. Log per-case outputs as a table artifact and look at the biggest negative deltas.' },
    { title: 'Prompt and config drifting apart', body: 'A prompt tuned for temperature 0.1 may misbehave at 0.7. Store sampling settings in the prompt version\'s `config` so they move together.' },
    { title: 'Expecting instant rollback', body: 'Label moves reach instances when their cache refreshes. Know your TTL (and keep it short in production, e.g. 60–300 s) so you can state the rollback time.' },
  ],
  productionReality:
    '**Common failures:** a prompt edited directly in production during a demo; a winning experiment that cannot be reproduced because its config was not logged; a regression nobody can attribute because traces did not record the prompt version; a registry outage at deploy time with no fallback; experiment results that do not hold in production because the eval set does not match real traffic.\n\n**How to diagnose:** filter traces by prompt version and compare scores/feedback before vs after the label move; open the MLflow runs for both versions and diff their config artifacts and per-case outputs; check application logs for `is_fallback` warnings.',
  tradeoffs: [
    { option: 'Langfuse prompt registry', pros: 'Labels, versions, UI for non-engineers, linked to traces and scores, self-hostable', cons: 'Another service to run or pay for', useWhen: 'You also use Langfuse for tracing (M10.9)' },
    { option: 'MLflow Prompt Registry', pros: 'Same tool as experiments, aliases for promotion', cons: 'Less tied to production tracing UI', useWhen: 'Your team already centres on MLflow' },
    { option: 'Prompts as files in git', pros: 'Code review, simple, no runtime dependency', cons: 'Every change needs a deploy; no instant label rollback', useWhen: 'Small teams, prompts change rarely' },
  ],
  interview: [
    { level: 'basic', q: 'What do you log for each experiment run in an LLM app?', a: 'Params: model id, temperature, chunk size, overlap, top-k, reranker, prompt name/version, tool set, dataset version. Metrics: quality scores (faithfulness, relevance, task completion), latency percentiles, tokens and cost. Artifacts: the resolved config, prompt text, and a per-case outputs table with judge reasons. Tags: git sha, release id and whether it is the baseline.' },
    { level: 'basic', q: 'Why record a baseline before changing anything?', a: 'Because scores are only meaningful relative to something. The baseline is the current production configuration on the same eval set; every run is reported as a delta from it. It also captures the noise level if you repeat it a few times.' },
    { level: 'basic', q: 'What is a prompt label and why use labels instead of editing text?', a: 'A label is a movable pointer to an immutable version. Editing text in place destroys history and makes rollback guesswork. With labels, promotion is "move production to v7" and rollback is "move it back to v6", both auditable and instant from the code\'s point of view.' },
    { level: 'intermediate', q: 'How does your app keep working if the prompt registry goes down?', a: 'The SDK caches each prompt in memory with a TTL and serves the cached copy while it refreshes in the background, so a short outage is invisible. For cold starts I pass a pinned fallback prompt shipped in the image, and log/alert when the fallback is used so we know the registry was unreachable.' },
    { level: 'intermediate', q: 'How would you compare two prompt versions fairly?', a: 'Same eval dataset, same model and sampling settings, logged as separate MLflow runs with the prompt version as a param. Repeat each 2–3 times to see noise, compare per-metric deltas and cost/latency, and read the cases where scores dropped most. If they are within noise, prefer the cheaper or simpler one.' },
    { level: 'intermediate', q: 'How do you connect a production regression to the prompt change that caused it?', a: 'Every generation in the trace records prompt name and version. I chart online eval scores and user feedback grouped by prompt version and overlay the label-change timestamps from the registry\'s audit log. If the drop starts with v7, I roll back to v6 and add the failing traces to the eval set.' },
    { level: 'advanced', q: 'A stakeholder says "the new prompt scored 0.89 vs 0.87, ship it." What do you check first?', a: 'Whether 0.02 is outside run-to-run noise (repeat runs or a bootstrap confidence interval), whether any subgroup or critical case got worse, whether cost or latency moved, whether the judge model is the same as for the baseline, and whether the eval set still represents production traffic. Only then promote via staging → production label.' },
    { level: 'advanced', q: 'How would you design prompt versioning for a multi-tenant SaaS with per-customer prompts?', a: 'Names like `rag-system/<tenant>` or a shared base prompt plus tenant-specific variables. Labels per tenant (`production`, `staging`) so tenants promote independently. Traces carry tenant id and prompt version; evals run per tenant dataset. Fallbacks are the base prompt. Access control on who can move a tenant\'s production label, with an audit trail.' },
    { level: 'advanced', q: 'How short should the prompt cache TTL be?', a: 'It is a trade-off between registry load/latency and rollback speed. With stale-while-revalidate the hot path never waits, so 60–300 s is typical: it bounds rollback time to a few minutes. If you need instant rollback, add a webhook or admin endpoint that clears the cache, but keep the fallback regardless.' },
  ],
  quiz: [
    { q: 'In MLflow, `top_k=5` should be logged as a…', options: ['metric', 'param', 'artifact', 'model'], answer: 1, explain: 'Params are inputs you choose; metrics are measured outcomes.' },
    { q: 'Rolling back a bad prompt in a label-based registry means…', options: ['Editing the prompt text back', 'Deleting the new version', 'Moving the production label to the previous version', 'Redeploying the image'], answer: 2, explain: 'Versions are immutable; labels point at them.' },
    { q: 'Why pass a `fallback` to `get_prompt`?', options: ['To speed up every request', 'So a cold start during a registry outage still has a prompt', 'To create a new version', 'To disable caching'], answer: 1, explain: 'The cache only helps after one successful fetch.' },
    { q: 'Which label should production code fetch?', options: ['latest', 'production', 'the highest version number', 'draft'], answer: 1, explain: '`latest` moves with every save.' },
    { q: 'What is the main benefit of linking traces to prompt versions?', options: ['Cheaper tokens', 'Quality and cost can be broken down by version to locate regressions', 'Faster cache refresh', 'Required by OpenAI'], answer: 1, explain: 'It lets you attribute regressions to the change that caused them.' },
    { q: 'Run B beats the baseline by +0.01 faithfulness but uses 2× tokens. What is the right conclusion?', options: ['Ship B immediately', 'Not obviously better; check noise and weigh quality against cost', 'Delete the baseline', 'Increase temperature'], answer: 1, explain: 'Log and weigh cost and latency next to quality.' },
  ],
  cheatsheet: [
    { k: 'Experiment', v: 'mlflow.set_experiment("rag-retrieval")' },
    { k: 'Run', v: 'with mlflow.start_run(run_name=...): log_params / log_metrics / set_tags' },
    { k: 'Artifacts', v: 'log_dict(cfg, "config.json") · log_text(prompt, "prompt.txt") · log_table(df, "outputs.json")' },
    { k: 'Compare', v: 'mlflow.search_runs(experiment_names=[...]) → params.* / metrics.* columns' },
    { k: 'Baseline', v: 'tag baseline=True, run first, report deltas' },
    { k: 'Create prompt', v: 'langfuse.create_prompt(name, prompt, labels=["staging"], config={...})' },
    { k: 'Fetch', v: 'get_prompt(name, label="production", cache_ttl_seconds=300, fallback=PINNED)' },
    { k: 'Promote/rollback', v: 'update_prompt(name=..., version=N, new_labels=["production"])' },
    { k: 'Link to trace', v: 'langfuse.openai client: create(..., langfuse_prompt=prompt)' },
    { k: 'Never serve', v: 'the `latest` label in production' },
  ],
  commonWrongAnswers: [
    { wrong: '"We version prompts by keeping them in a Python constants file."', right: 'That versions them with code, but every change needs a deploy and there is no label-based instant rollback or per-version trace analytics.' },
    { wrong: '"The registry is our source of truth, so we don\'t need a fallback."', right: 'A runtime dependency without a fallback is a single point of failure on cold start.' },
  ],
  topicNotes: {
    'Experiments in MLflow':
      'Group related attempts under an experiment and record each as a run with its parameters: chunk size, top-k, model, temperature, prompt version and tool set.\n\n```python\nmlflow.set_experiment("rag-retrieval")\nwith mlflow.start_run(run_name="top_k=8"):\n    mlflow.log_params({"top_k": 8, "chunk_size": 800, "model": "gpt-4.1-mini-2025-04-14"})\n```',
    'Scores, prompts & outputs per run':
      'Log eval scores, latency and tokens with `log_metrics`, and keep the resolved config, prompt text and per-case outputs as artifacts (`log_dict`, `log_text`, `log_table`). Artifacts make a run reproducible and let you read *why* a score moved.',
    'Comparing runs':
      'Use the MLflow UI *Compare* view or `mlflow.search_runs()` to line up params and metrics. Report deltas against the baseline for quality, latency **and** cost, and inspect the per-case rows with the largest drops.',
    'A baseline before changes':
      'Before tuning anything, run the current production configuration of both apps on the fixed eval set and tag it as the baseline. Repeat it a couple of times to learn the noise level, so later deltas can be judged honestly.',
    'A prompt registry':
      'Store prompts in a registry such as Langfuse as immutable, numbered versions with commit messages and optional config (model, temperature). Prompts can then be reviewed, compared and deployed independently of code.',
    'Staging & production labels':
      'Attach `staging` to a candidate version and `production` to the live one. Promotion means moving the `production` label after the candidate passes evaluation, never editing text in place.',
    'Runtime fetch with a fallback':
      'Fetch by label at runtime with an in-memory cache (`cache_ttl_seconds`) that refreshes in the background, and pass a pinned `fallback` shipped with the code. Log when `prompt.is_fallback` is true so a registry outage is visible.',
    'Rollback by moving a label':
      'To undo a bad prompt, move `production` back to the previous version (`update_prompt(name=..., version=6, new_labels=["production"])`). Instances pick it up on their next cache refresh, so rollback time ≈ the cache TTL.',
    'Traces linked to prompt versions':
      'Attach the prompt object to each generation (`langfuse_prompt=prompt` with the Langfuse OpenAI wrapper) so traces record name and version. Dashboards can then split scores, cost and feedback by version and pinpoint the change behind a regression.',
  },
  videos: [
    { id: 'GPno92s9WFM', topic: 'Comparing runs', note: 'A/B testing LLM variants: comparing prompts or models on the same traffic or dataset.' },
    { id: '4FFspU4riHk', topic: 'Traces linked to prompt versions', note: 'LangSmith crash course: tracing runs and comparing prompt versions (same ideas as Langfuse).' },
  ],
  practice: {
    title: 'Ship a prompt behind a staging label',
    steps: [
      'Start a local MLflow server and log a baseline run for the RAG app.',
      'Move the RAG system prompt into Langfuse and label the current text `production`.',
      'Create v2 with the `staging` label and run the eval suite for both versions as separate MLflow runs.',
      'Compare deltas; promote v2 by moving the `production` label, or reject it.',
      'Make the app fetch by label with a cache and a pinned fallback; verify traces show the prompt version.',
    ],
    stretch: ['Stop the Langfuse container and restart the app to confirm the fallback path works and logs a warning.'],
  },
};
