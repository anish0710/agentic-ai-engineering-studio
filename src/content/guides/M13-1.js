export default {
  summary:
    'Fine-tuning is the most expensive rung on the ladder of fixes for an LLM system. Learn to climb prompt → retrieval → tools → stronger model first, and only tune when a named, measured failure survives all of them and the cost of owning the tune is written down.',
  difficulty: 'intermediate',
  estMinutes: 60,
  whyInterviewersAsk: [
    '"Fine-tuning vs RAG vs prompting" is one of the most common LLM system-design questions, and weak candidates reach for fine-tuning first.',
    'It tests whether you think in terms of measured failures and evaluation numbers rather than hype.',
    'Teams have been burned by tunes that were obsolete when the next base model shipped; interviewers want to know you understand total cost of ownership.',
    'It reveals whether you know what fine-tuning actually changes (behaviour and format) versus what it is bad at (fresh facts).',
  ],
  keyTerms: [
    { term: 'Fine-tuning', definition: 'Continuing to train a pretrained model on your own examples so its weights (or a small adapter) shift toward the behaviour you want.' },
    { term: 'Prompt engineering', definition: 'Changing only the input text (instructions, few-shot examples, output schema) to steer a frozen model. Cheapest and fastest to iterate.' },
    { term: 'RAG', definition: 'Retrieval-augmented generation: fetch relevant documents at request time and put them in the prompt, so the model answers from fresh, citable data.' },
    { term: 'Failure mode', definition: 'A specific, named way the system goes wrong (e.g. "invalid JSON in 7% of tickets"), measured on a fixed test set.' },
    { term: 'Held-out test set', definition: 'Examples never used for prompt tweaking or training, used only to score candidates honestly.' },
    { term: 'Total cost of ownership (TCO)', definition: 'Data creation + training + evaluation + serving + retraining whenever the base model, data or requirements change.' },
    { term: 'Base model lock-in', definition: 'A tune (or adapter) only works on the exact base checkpoint it was trained on; a new base model means redoing the work.' },
    { term: 'Distillation', definition: 'Training a small model on a large model\'s outputs so the small one can do one narrow job cheaply.' },
  ],
  concept: {
    analogy:
      'Think of a new employee who keeps getting a task wrong. First you **rewrite the instructions** (prompt). Then you **give them the manual** (retrieval). Then you **give them a calculator or database access** (tools). Then you consider **hiring someone more senior** (a stronger base model). Only if all of that fails do you **send them on a three-month training course** (fine-tuning): expensive, slow, and if they leave for another job (a new base model ships) you pay for the course again.',
    plain:
      'Fine-tuning changes the model itself, while the other fixes change what you send to the model. Changing inputs is reversible in seconds and works with any future model; changing weights takes data, GPUs, evaluation, a serving story and a retraining plan. So you only fine-tune when you can point to a failure you measured, show that cheaper fixes did not close it, and say what number the tune must hit to be worth it.',
    precise:
      'Fine-tuning optimises model parameters θ (or adapter parameters) on a dataset D of input/target pairs by minimising a loss such as next-token cross-entropy on the target tokens (SFT), a preference loss (DPO) or an expected reward (RFT). It is well suited to shifting the **conditional output distribution**: style, format, task-specific decision boundaries, and compressing long prompts into weights. It is poorly suited to **injecting volatile knowledge**, because facts learned in weights cannot be updated, cited or access-controlled the way retrieved documents can, and small tunes on new facts can raise hallucination rates.',
    internals: [
      {
        heading: '1. The ladder of fixes',
        body:
          '| Rung | What changes | Time to try | Cost | Survives a base-model upgrade? |\n|---|---|---|---|---|\n| Better prompt / few-shot | Input text | Minutes | ~0 | Yes |\n| Structured outputs / validators | Decoding + code | Hours | Low | Yes |\n| Retrieval (RAG) | Context | Days | Medium | Yes |\n| Tools / agents | Capabilities | Days | Medium | Yes |\n| Stronger base model | Model name | Minutes | Higher per-token | Yes (it *is* the upgrade) |\n| **Fine-tune** | **Weights** | **Weeks** | **High + ongoing** | **No, redo it** |\n\nClimb one rung only when the rung below has **measurably** failed on your eval set.',
      },
      {
        heading: '2. Good reasons vs bad reasons',
        body:
          '**Good:** the model must hold a strict output format a prompt cannot keep at scale; a consistent brand voice across millions of replies; a narrow classification/extraction task where a small tuned model can replace a big prompted one (cost/latency); a 3,000-token system prompt you want to "bake in"; on-prem or edge deployment of a small open model.\n\n**Bad:** "the model does not know our product docs" (use RAG); "the model is wrong about prices" (facts change; retrieve them); "we have not defined what good looks like" (you cannot train or evaluate an undefined target); "fine-tuning sounds more impressive".',
      },
      {
        heading: '3. A worked cost estimate',
        body:
          'Task: triage 2M support tickets/month into JSON.\n\n- **Data:** 1,500 labelled examples × 2 min each by a support lead ≈ 50 hours of expert time.\n- **Training:** QLoRA on a 1.5–8B model, a few runs on one rented 24–80 GB GPU: tens of dollars of compute, plus engineer days.\n- **Evaluation:** baselines + tuned candidates on a held-out set, regression suite, judge costs.\n- **Serving:** a GPU you keep warm (or a serverless adapter host) vs paying per token for a hosted model.\n- **Retraining:** every new base model, label-schema change or drift event repeats data refresh + train + eval.\n\nThe tune pays off only if the per-request saving × volume, or the quality gain, beats this recurring bill.',
      },
      {
        heading: '4. Writing the go/no-go statement',
        body:
          'Before any training, write three sentences:\n\n1. **Failure:** "The best prompted gpt-4.1-mini pipeline returns schema-invalid JSON on 6.8% and wrong priority on 14% of the 400-ticket held-out set."\n2. **Metric & threshold:** "A tuned 1.5B model must reach ≥ 99.5% valid JSON and ≤ 8% priority error, at p95 latency < 300 ms."\n3. **Cost to own:** "~US$X to build, ~US$Y/month to serve, retrain on each base upgrade (expected twice a year)."\n\nIf you cannot fill these in, you are not ready to fine-tune.',
      },
    ],
  },
  animations: [
    {
      title: 'Climbing the ladder: when does fine-tuning win?',
      nodes: [
        { id: 'eval', label: 'Eval set', sub: '400 held-out tickets', icon: 'chart' },
        { id: 'prompt', label: 'Prompt + few-shot', icon: 'doc' },
        { id: 'rag', label: 'Retrieval / tools', icon: 'vector' },
        { id: 'model', label: 'Stronger model', icon: 'llm' },
        { id: 'tune', label: 'Fine-tune', sub: 'last resort', icon: 'brain' },
      ],
      steps: [
        { from: 'eval', to: 'eval', label: 'Name the failure', detail: 'Score the current system on a fixed held-out set: 6.8% invalid JSON, 14% wrong priority. Without this number there is nothing to improve against.' },
        { from: 'eval', to: 'prompt', label: 'Rung 1: rewrite prompt', detail: 'Add a schema, 5 few-shot examples and structured-output mode. Invalid JSON drops to 0.3%, priority error to 11%. Most of the gap closed in an hour.' },
        { from: 'prompt', to: 'rag', label: 'Rung 2: add context', detail: 'Retrieve the priority policy and similar past tickets. Priority error falls to 9%, still above the 8% target.' },
        { from: 'rag', to: 'model', label: 'Rung 3: bigger model', detail: 'Swap to a frontier model: 6% error, target met, but 4× the cost per ticket at 2M tickets a month.' },
        { from: 'model', to: 'tune', label: 'Rung 4: consider a tune', detail: 'Now the question is economic: can a tuned small model match 6% error at a fraction of the cost and latency? That is a legitimate reason to fine-tune.' },
        { from: 'tune', to: 'eval', label: 'Prove it on the same set', detail: 'The tune is only accepted if it beats the best prompted baseline on the same held-out set and its total cost of ownership is lower.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Measure the prompted baseline before you think about training',
      language: 'python',
      code: `# uv add openai pydantic
import json
from openai import OpenAI
from pydantic import BaseModel, ValidationError
from typing import Literal

client = OpenAI()  # reads OPENAI_API_KEY

class Triage(BaseModel):
    category: Literal["billing", "bug", "how_to", "account", "other"]
    priority: Literal["p1", "p2", "p3"]
    needs_human: bool

SYSTEM = (
    "You triage SaaS support tickets. Reply with JSON only: "
    '{"category": ..., "priority": ..., "needs_human": ...}. '
    "p1 = outage or data loss, p2 = blocked user, p3 = everything else."
)

def predict(ticket: str, model: str = "gpt-4.1-mini") -> str:
    resp = client.chat.completions.create(
        model=model,
        temperature=0,
        messages=[{"role": "system", "content": SYSTEM},
                  {"role": "user", "content": ticket}],
    )
    return resp.choices[0].message.content

def score(rows: list[dict], model: str) -> dict:
    valid = correct = 0
    for row in rows:
        raw = predict(row["ticket"], model)
        try:
            pred = Triage.model_validate_json(raw)
        except ValidationError:
            continue
        valid += 1
        correct += pred.priority == row["label"]["priority"]
    n = len(rows)
    return {"model": model, "n": n, "valid_json": valid / n, "priority_acc": correct / n}

test = [json.loads(line) for line in open("data/test.jsonl")]
print(score(test, "gpt-4.1-mini"))`,
      explanation:
        'Every fine-tuning conversation starts here: a **fixed held-out file** and a scoring function you will reuse for every candidate (better prompt, bigger model, tuned model). If you cannot write `score()`, the task is not defined well enough to tune.',
      output: "{'model': 'gpt-4.1-mini', 'n': 400, 'valid_json': 0.932, 'priority_acc': 0.86}",
    },
    {
      title: 'A back-of-the-envelope TCO calculator',
      language: 'python',
      code: `def monthly_cost_prompted(requests, in_tok, out_tok, usd_in_per_m, usd_out_per_m):
    return requests * (in_tok * usd_in_per_m + out_tok * usd_out_per_m) / 1_000_000

def monthly_cost_tuned(gpu_usd_per_hour, gpus, hours=730, retrains_per_year=2,
                       cost_per_retrain=3000):
    serving = gpu_usd_per_hour * gpus * hours
    retraining = retrains_per_year * cost_per_retrain / 12
    return serving + retraining

# Illustrative numbers only: plug in your own provider and GPU prices.
prompted = monthly_cost_prompted(2_000_000, in_tok=1800, out_tok=40,
                                 usd_in_per_m=0.40, usd_out_per_m=1.60)
tuned = monthly_cost_tuned(gpu_usd_per_hour=1.20, gpus=1)
one_off_build = 8000  # labelling + engineer time + experiments

print(f"prompted: \${prompted:,.0f}/mo  tuned: \${tuned:,.0f}/mo")
saving = prompted - tuned
print("break-even months:", round(one_off_build / saving, 1) if saving > 0 else "never")`,
      explanation:
        'Notice that the long system prompt (1,800 input tokens) dominates the prompted bill. Fine-tuning can "bake in" that prompt, which is one of its best economic arguments. If the saving is negative or the break-even is longer than the expected life of the base model, do not tune.',
      output: 'prompted: $1,568/mo  tuned: $1,376/mo\nbreak-even months: 41.7',
    },
    {
      title: 'The decision record you write before training',
      language: 'yaml',
      code: `# decisions/ft-0001-ticket-triage.yaml
task: support-ticket triage to JSON
failure:
  description: wrong priority on escalations; occasional invalid JSON
  measured_on: data/test.jsonl (400 tickets, frozen 2026-11-02)
  best_prompted_baseline:
    model: gpt-4.1-mini, 5-shot, structured outputs
    valid_json: 0.997
    priority_acc: 0.89
cheaper_fixes_tried: [prompt rewrite, few-shot, policy retrieval, gpt-4.1]
target:
  metric: priority_acc
  threshold: ">= 0.92 with valid_json >= 0.995, p95 latency < 300ms"
cost_to_own:
  build_once_usd: 8000
  serve_monthly_usd: 900
  retrain_trigger: [new base model, label schema change, priority_acc drop > 2pts]
base_model_lock_in: Qwen/Qwen2.5-1.5B-Instruct (adapter only valid on this checkpoint)
decision: proceed to data curation (M13.2)`,
      explanation:
        'One page that forces you to name the failure, the metric, the threshold and the cost of ownership. Interviewers love hearing that you write this *before* renting a GPU.',
    },
  ],
  gotchas: [
    { title: 'Fine-tuning to add knowledge', body: 'Facts in weights cannot be updated, cited or permission-checked, and small tunes on unfamiliar facts can increase hallucinations. If the problem is "the model does not know X", use retrieval.' },
    { title: 'Comparing against a weak baseline', body: 'Beating a zero-shot one-line prompt proves nothing. The tune must beat the **best** prompted system (few-shot, structured outputs, retrieval) on the same held-out set.' },
    { title: 'Undefined target', body: 'If two experts would label the same example differently, the model cannot learn a consistent behaviour. Write a specification and check agreement first.' },
    { title: 'Ignoring the upgrade treadmill', body: 'Frontier and open models improve every few months. Your tune is tied to one checkpoint; budget for redoing it or accept falling behind.' },
    { title: 'Counting only GPU hours', body: 'Training compute is often the smallest line item. Labelling, evaluation, serving and on-call ownership dominate.' },
  ],
  productionReality:
    '**What actually happens:** most teams that start a fine-tuning project discover that a better prompt plus structured outputs closes most of the gap. The projects that succeed are narrow, high-volume tasks (classification, extraction, routing, a fixed voice) where a small tuned model replaces an expensive prompted call.\n\n**Failure modes:** a tune that beats the baseline offline but loses after the provider ships a better base model; a tune nobody can retrain because the data was never versioned; savings eaten by an always-on GPU at low traffic.\n\n**Diagnose by** keeping the prompted baseline running in shadow mode and re-scoring both on the frozen test set every month.',
  tradeoffs: [
    { option: 'Better prompt + structured outputs', pros: 'Minutes to iterate, model-agnostic, zero infra', cons: 'Long prompts cost tokens on every call; limited consistency', useWhen: 'Always first' },
    { option: 'RAG', pros: 'Fresh, citable, permission-aware knowledge', cons: 'Retrieval quality becomes a new failure point', useWhen: 'Failure is missing or changing knowledge' },
    { option: 'Stronger base model', pros: 'One-line change, often the biggest jump', cons: 'Higher per-token cost and latency', useWhen: 'Reasoning or capability is the bottleneck' },
    { option: 'Fine-tune (LoRA/QLoRA)', pros: 'Consistent format/voice, shorter prompts, small cheap model', cons: 'Data, GPUs, eval, serving, retraining; base-model lock-in', useWhen: 'Narrow, high-volume task with a measured gap cheaper fixes did not close' },
  ],
  interview: [
    { level: 'basic', q: 'When would you choose fine-tuning over RAG?', a: 'They solve different problems. **RAG** supplies knowledge at request time, so it wins when the failure is missing, changing or permissioned facts. **Fine-tuning** changes behaviour: format, tone, task-specific decisions, or compressing a long prompt into a small model. I fine-tune when the model *has* the information but behaves wrongly in a measured way that prompting could not fix, and often I combine both: a tuned model that is good at using retrieved context.' },
    { level: 'basic', q: 'What is fine-tuning good for, and what is it bad for?', a: 'Good for: consistent style and voice, strict output formats, narrow structured tasks like classification or extraction, shortening prompts, and specialising a smaller, cheaper model. Bad for: teaching facts that change (retrieval does that and stays fresh), and fixing tasks nobody has defined well enough to evaluate.' },
    { level: 'basic', q: 'Why is fine-tuning called the costliest option?', a: 'Because the cost is not just GPU time. You pay for labelled data, multiple training runs, evaluation against baselines and regressions, serving a custom model (often a dedicated GPU), and retraining every time the base model, data or schema changes. Every other fix (prompt, retrieval, tools, bigger model) is cheaper to try and survives model upgrades.' },
    { level: 'intermediate', q: 'A PM says "the model does not know our product, let\'s fine-tune it on our docs." How do you respond?', a: 'I would push back gently. Product docs change, need citations and sometimes access control, which are all strengths of RAG. Fine-tuning on docs tends to produce a model that sounds confident but cannot be updated without retraining, and research shows tuning on new facts can increase hallucination. I would build a RAG baseline, measure answer accuracy on a test set, and only consider tuning for behaviour (tone, format) if that measurement shows a gap.' },
    { level: 'intermediate', q: 'What does "start from a measured failure" mean in practice?', a: 'It means a fixed held-out set and a number: "the best prompted system gets 86% priority accuracy and 6.8% invalid JSON on these 400 tickets". Then I spend reasonable effort on prompt and retrieval fixes and re-measure. If the failure persists, I write down the target threshold the tune must hit. Without that, there is no way to know whether the tune helped.' },
    { level: 'intermediate', q: 'What happens to your fine-tune when a better base model is released?', a: 'Nothing good automatically. A LoRA adapter or full tune is tied to the exact base checkpoint; it cannot be moved to a new model. To benefit you re-run training on the new base with your versioned dataset and config, then re-evaluate. That is why I keep data, config and eval suite versioned, and why I re-check whether the new base model *prompted* already beats my old tune.' },
    { level: 'intermediate', q: 'How do you estimate the total cost of a fine-tune?', a: 'Five buckets: data creation (expert hours × examples), training (GPU hours × runs, including failed ones), evaluation (baselines, regression suites, judge calls), serving (dedicated GPU or serverless adapter pricing vs per-token cost of the prompted system), and retraining frequency. Then compare the monthly saving or quality gain against it and compute a break-even.' },
    { level: 'advanced', q: 'Design the decision process for a team that keeps asking to fine-tune.', a: 'A lightweight gate: (1) a frozen eval set and scorer for the task, (2) a documented best prompted baseline including few-shot, structured outputs and retrieval, (3) a stronger-model check, (4) a written target threshold and a TCO estimate, (5) a decision record reviewed by someone outside the project. Only then a time-boxed tuning spike with a pre-registered success metric. This prevents sunk-cost tunes and keeps the prompted baseline as a permanent comparison.' },
    { level: 'advanced', q: 'Your tuned 1.5B model matches GPT-4.1 on your task at 1/10th the cost. What risks remain?', a: 'Regressions outside the task (users send off-topic or adversarial inputs), brittleness to distribution drift, safety behaviour the base model had and the tune weakened, operational risk of self-hosting (GPU capacity, on-call), template/tokenizer mismatches at serving time, and opportunity cost when a cheaper frontier model ships next quarter. I would keep the prompted path as a fallback behind the gateway and monitor both.' },
    { level: 'advanced', q: 'When does fine-tuning make sense even though prompting works?', a: 'When prompting works but is too expensive or slow at scale: e.g. a 2,000-token system prompt plus few-shot on millions of requests. A small tuned model can internalise the instructions, cut input tokens by 90% and run with lower latency on your own hardware. That is a cost/latency justification, and it still has to be proven on the same eval set with the full TCO.' },
  ],
  quiz: [
    { q: 'Which problem is RAG better suited to than fine-tuning?', options: ['Enforcing a consistent brand voice', 'Answering questions about prices that change weekly', 'Shortening a very long system prompt', 'Making a small model do one classification task'], answer: 1, explain: 'Changing facts belong in retrieval, where they stay fresh and citable.' },
    { q: 'What should exist before you start a fine-tune?', options: ['A larger GPU', 'A measured failure on a held-out set and a target threshold', 'At least 100,000 examples', 'A merged model'], answer: 1, explain: 'Without a measured failure and threshold you cannot tell whether the tune helped.' },
    { q: 'A LoRA adapter trained on base model v1 is...', options: ['Portable to any model of the same size', 'Only valid on the base checkpoint it was trained on', 'Automatically upgraded by the provider', 'Independent of the tokenizer'], answer: 1, explain: 'Adapters encode deltas relative to specific base weights; a new base means retraining.' },
    { q: 'Which cost is most often underestimated?', options: ['GPU hours for a single training run', 'Data labelling, evaluation, serving and retraining', 'Storing the adapter file', 'Tokenizer licensing'], answer: 1, explain: 'Training compute is often the smallest line item compared to ongoing ownership.' },
    { q: 'What is the correct order of the ladder of fixes?', options: ['Fine-tune → prompt → RAG', 'Stronger model → fine-tune → prompt', 'Prompt → retrieval/tools → stronger model → fine-tune', 'RAG → fine-tune → prompt'], answer: 2, explain: 'Climb from cheapest and most reversible to most expensive and least reversible.' },
    { q: 'Which is a GOOD reason to fine-tune?', options: ['"We have not defined good outputs yet"', '"The model must learn our new pricing"', '"A small model must emit our strict JSON schema at 2M requests/month cheaply"', '"Fine-tuning looks good on the roadmap"'], answer: 2, explain: 'Narrow, high-volume, format-sensitive tasks are the classic win.' },
  ],
  cheatsheet: [
    { k: 'Ladder', v: 'prompt → structured outputs → RAG/tools → stronger model → fine-tune' },
    { k: 'FT is for', v: 'behaviour, style, format, narrow tasks, shorter prompts, smaller models' },
    { k: 'FT is not for', v: 'fresh/changing facts, undefined tasks' },
    { k: 'Precondition', v: 'named failure + frozen held-out set + target threshold' },
    { k: 'Baseline', v: 'beat the BEST prompted system, not a zero-shot strawman' },
    { k: 'TCO', v: 'data + training + eval + serving + retraining' },
    { k: 'Lock-in', v: 'tune/adapter tied to one base checkpoint; new base = redo' },
    { k: 'Economic win', v: 'bake a long prompt into a small model at high volume' },
    { k: 'Artefact', v: 'one-page decision record before any GPU is rented' },
  ],
  commonWrongAnswers: [
    { wrong: '"Fine-tune the model on our documentation so it knows our product."', right: 'Use RAG for knowledge; fine-tune for behaviour and format.' },
    { wrong: '"Fine-tuning is cheap now with LoRA."', right: 'LoRA makes training cheap; data, evaluation, serving and retraining still cost the most.' },
    { wrong: '"Once tuned, we are done."', right: 'Every base-model upgrade, schema change or drift event triggers retraining and re-evaluation.' },
  ],
  topicNotes: {
    'Fine-tuning as the costliest option':
      'Line up the options: better prompt, retrieval, tool use, a stronger base model, fine-tuning, or a combination. Fine-tuning is the only one that changes weights, needs a dataset, GPUs and a serving story, and must be repeated when the base model changes, so it is the **last** rung you climb and only after the cheaper rungs have measurably failed.',
    'What fine-tuning is good for':
      'Consistent behaviour and style (a fixed voice across millions of replies), output formats a prompt cannot hold reliably, narrow structured tasks (classification, extraction, routing), **shorter prompts** by baking instructions into weights, and **specialising a smaller model** so it can replace an expensive large one on one job.',
    'What it is not good for':
      'Teaching facts that change: retrieval supplies them fresh, with citations and access control. Also fixing a task nobody has defined well enough to evaluate: if experts disagree on the label, the model learns noise. Tuning on unfamiliar facts can even increase hallucination.',
    'Start from a measured failure':
      'Name the failure mode on a frozen held-out set ("priority wrong on 14% of tickets"), then spend reasonable effort on prompt and retrieval fixes and re-measure. Only a failure that **persists** after that work is a candidate for tuning, and its number becomes the baseline the tune must beat.',
    'The full cost of a tune':
      'Estimate data creation (expert hours), training runs (including failed ones), evaluation (baselines, regressions, judge calls), serving the tuned model (GPU or adapter hosting) and retraining whenever the base model is replaced. Compare against the per-request cost of the prompted system and compute a break-even.',
    'Tied to one base model':
      'A fine-tune or LoRA adapter is a delta on one specific base checkpoint. When a better base model ships next quarter you cannot just change a model name; you rerun training on the new base with your versioned data and config, and re-evaluate, often discovering the new base prompted already beats your old tune.',
  },
  videos: [
    { id: '-bsa3fCNGg4', topic: 'What fine-tuning is good for', note: 'Vizuara: pretraining vs fine-tuning, and what each stage contributes.' },
    { id: 'z9fgKz1Drlc', topic: 'Fine-tuning as the costliest option', note: 'Stages of building an LLM: where fine-tuning sits after pretraining.' },
    { id: 'WWcgHjuKVqA', topic: 'What fine-tuning is good for', note: 'CampusX: transfer learning, fine-tuning vs feature extraction, the classical roots of the idea.' },
  ],
  practice: {
    title: 'Run the ladder on one task',
    steps: [
      'Pick a narrow task (ticket triage, entity extraction, tone rewrite) and label 100 held-out examples.',
      'Write a scorer and measure a zero-shot prompt.',
      'Spend one hour on prompt work: schema, few-shot, structured outputs. Re-measure.',
      'Try a stronger model with the same prompt. Re-measure and note the cost per 1,000 requests.',
      'Fill in the decision record: failure, threshold, TCO, base-model lock-in, go/no-go.',
    ],
    stretch: ['Add retrieval of a policy document and measure whether it closes the remaining gap.'],
  },
};
