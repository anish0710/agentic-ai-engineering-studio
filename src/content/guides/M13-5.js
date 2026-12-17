export default {
  summary:
    'Preference tuning teaches a model that answer A is better than answer B, which is the right signal for qualities like tone, concision, helpfulness and refusal behaviour that have no single correct answer. Learn to build clean preference pairs, check rater agreement, avoid length bias, understand Direct Preference Optimization (DPO) without RL maths, run it on top of an SFT checkpoint with TRL, and know when SFT alone is enough.',
  difficulty: 'advanced',
  estMinutes: 110,
  whyInterviewersAsk: [
    '"What is DPO and how is it different from RLHF?" is a standard question for any role touching model training.',
    'It tests whether you understand that the data (pairs) matters more than the algorithm.',
    'Length bias and reward hacking are classic gotchas that show real-world experience.',
    'Knowing that DPO follows SFT, and when to skip it entirely, shows judgement about cost and value.',
  ],
  keyTerms: [
    { term: 'Demonstration data', definition: 'One ideal response per prompt; used by SFT.' },
    { term: 'Preference pair', definition: 'A prompt with a **chosen** (preferred) and a **rejected** response that differ in the quality you care about.' },
    { term: 'RLHF', definition: 'Reinforcement learning from human feedback: train a reward model on preferences, then optimise the policy with RL (e.g. PPO) against it.' },
    { term: 'DPO', definition: 'Direct Preference Optimization: a simple classification-style loss that raises the likelihood of chosen relative to rejected answers, measured against a frozen reference model. No reward model, no RL loop.' },
    { term: 'Reference model', definition: 'A frozen copy of the starting policy (usually the SFT model). DPO measures improvements relative to it, which keeps the model from drifting too far.' },
    { term: 'β (beta)', definition: 'DPO temperature: how strongly the policy may move away from the reference. Typical 0.05–0.5; 0.1 is a common default.' },
    { term: 'Inter-rater agreement', definition: 'How often independent raters pick the same winner (raw % or Cohen\'s κ). Low agreement means noisy labels.' },
    { term: 'Length bias', definition: 'When chosen answers are systematically longer, so the model learns "longer is better" instead of the intended quality.' },
  ],
  concept: {
    analogy:
      'SFT is like a cooking class where the chef shows you one perfect dish to copy. Preference tuning is like a taste test: you are given two versions of the same dish and told "this one is better". You learn the subtle things (seasoning, presentation) that are hard to write as a recipe. But if the better dish was always the bigger portion, you learn to serve huge portions, not better food.',
    plain:
      'For many qualities there is no single right answer: a reply can be polite in a hundred ways. It is much easier for people (or a judge model) to compare two answers than to write the perfect one. DPO takes those comparisons and nudges the model so it becomes more likely to produce answers like the winners and less likely to produce answers like the losers, while staying close to where it started.',
    precise:
      'Given pairs (x, y_w, y_l) and a frozen reference π_ref, DPO minimises L = −E[ log σ( β [ (log π_θ(y_w|x) − log π_ref(y_w|x)) − (log π_θ(y_l|x) − log π_ref(y_l|x)) ] ) ]. The term β·log(π_θ/π_ref) acts as an **implicit reward**; the loss is a logistic regression that the chosen answer has a higher implicit reward than the rejected one. It is derived from the same KL-regularised objective as RLHF, but solves it in closed form, so it needs no reward model and no on-policy sampling.',
    internals: [
      {
        heading: '1. Demonstrations vs preferences',
        body:
          '| | Demonstrations (SFT) | Preferences (DPO) |\n|---|---|---|\n| Row | prompt + ideal answer | prompt + chosen + rejected |\n| Signal | "say this" | "this is better than that" |\n| Easy to collect when | there is one correct answer | quality is relative (tone, helpfulness) |\n| Teaches | format, task, style basics | fine-grained trade-offs, what to avoid |\n| Risk | copies mistakes in demos | learns spurious differences (length) |',
      },
      {
        heading: '2. What a good pair looks like',
        body:
          'The two responses should be **as similar as possible except for the quality you target**.\n\n```json\n{"prompt": [{"role": "user", "content": "My order is late again. Ridiculous."}],\n "chosen": [{"role": "assistant", "content": "Sorry about that. Order #4821 is delayed at the depot; it will arrive Thursday. I have refunded the shipping fee."}],\n "rejected": [{"role": "assistant", "content": "We apologize for any inconvenience. Delays can happen due to various factors. Please check the tracking page."}]}\n```\n\nSimilar length, same facts available; the chosen one is specific and takes action. That is the lesson.',
      },
      {
        heading: '3. Reading DPO training logs',
        body:
          'TRL logs `rewards/chosen`, `rewards/rejected`, `rewards/margins` and `rewards/accuracies`. Healthy: margins grow, accuracy climbs from ~0.5 to 0.7–0.9 on validation. Warning signs: chosen reward *falls* while rejected falls faster (the model lowers likelihood of both, a known DPO failure that can degrade fluency); validation accuracy ≈ 1.0 very fast (pairs are trivially separable, often by length or format); outputs get longer every epoch (length exploitation).',
      },
      {
        heading: '4. Why DPO comes after SFT',
        body:
          'DPO only re-ranks behaviour the model can already produce. If the model cannot emit your format at all, preference pairs give a weak, noisy signal. The standard pipeline is **SFT (teach the task) → DPO (polish the trade-offs)**, with the SFT checkpoint as both the starting policy and the frozen reference. Pairs sampled *from the SFT model itself* (on-policy) usually work better than pairs written for another model.',
      },
      {
        heading: '5. Relatives you will hear about',
        body:
          '**IPO** adds regularisation against overfitting to deterministic preferences; **KTO** learns from thumbs-up/thumbs-down without pairs; **ORPO** and **SimPO** fold preference learning into a single stage without a reference model; **online DPO / RLHF with PPO or GRPO** sample fresh responses during training. TRL implements most of these; DPO remains the default first try.',
      },
    ],
  },
  animations: [
    {
      title: 'One DPO update',
      nodes: [
        { id: 'pair', label: 'Pair', sub: 'prompt, chosen, rejected', icon: 'doc' },
        { id: 'policy', label: 'Policy πθ', sub: 'SFT + trainable LoRA', icon: 'brain' },
        { id: 'ref', label: 'Reference', sub: 'frozen SFT', icon: 'shield' },
        { id: 'loss', label: 'DPO loss', sub: '−log σ(β·margin)', icon: 'chart' },
      ],
      steps: [
        { from: 'pair', to: 'policy', label: 'Score both answers', detail: 'The policy computes the total log-probability of the chosen and the rejected response given the prompt.' },
        { from: 'pair', to: 'ref', label: 'Same with the reference', detail: 'The frozen reference (the SFT model, or the policy with its adapter disabled) computes the same two log-probabilities.' },
        { from: 'policy', to: 'loss', label: 'Implicit rewards', detail: 'reward = β × (log πθ − log π_ref) for each answer: how much more likely the policy finds it than the reference does.' },
        { from: 'ref', to: 'loss', label: 'Margin', detail: 'margin = reward(chosen) − reward(rejected). Loss = −log σ(margin): small when chosen clearly beats rejected.' },
        { from: 'loss', to: 'policy', label: 'Gradient step', detail: 'Push chosen likelihood up and rejected likelihood down, relative to the reference. β limits how far the policy drifts.' },
        { from: 'policy', to: 'policy', label: 'Watch the logs', detail: 'Margins and pair accuracy should rise; chosen log-probs should not collapse; average output length should stay stable.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'The DPO loss in a few lines (numbers you can check by hand)',
      language: 'python',
      code: `import torch
import torch.nn.functional as F

def dpo_loss(pi_chosen, pi_rejected, ref_chosen, ref_rejected, beta=0.1):
    # inputs: summed log-probs of each full response given the prompt
    chosen_reward = beta * (pi_chosen - ref_chosen)
    rejected_reward = beta * (pi_rejected - ref_rejected)
    margin = chosen_reward - rejected_reward
    return -F.logsigmoid(margin).mean(), chosen_reward, rejected_reward

loss, rc, rr = dpo_loss(torch.tensor([-12.0]), torch.tensor([-15.0]),
                        torch.tensor([-13.0]), torch.tensor([-14.0]))
print(f"chosen reward {rc.item():.2f}  rejected reward {rr.item():.2f}  loss {loss.item():.4f}")

# Same pair before any training (policy == reference): margin 0, loss = log 2
loss0, *_ = dpo_loss(torch.tensor([-13.0]), torch.tensor([-14.0]),
                     torch.tensor([-13.0]), torch.tensor([-14.0]))
print(f"loss at init {loss0.item():.4f}")`,
      explanation:
        'At initialisation the policy equals the reference, every margin is 0 and the loss is log 2 ≈ 0.693, so DPO loss always starts there. Training increases the chosen answer\'s likelihood *relative to the reference* and decreases the rejected one\'s. Note the absolute likelihood of the chosen answer can still go down, which is why you monitor it.',
      output: 'chosen reward 0.10  rejected reward -0.10  loss 0.5981\nloss at init 0.6931',
    },
    {
      title: 'Audit preference pairs: length bias and rater agreement',
      language: 'python',
      code: `# uv add datasets scikit-learn
from datasets import load_dataset
from sklearn.metrics import cohen_kappa_score

pairs = load_dataset("json", data_files="data/prefs/v1.jsonl", split="train")

def n_words(msgs):
    return len(msgs[-1]["content"].split())

longer = sum(n_words(r["chosen"]) > n_words(r["rejected"]) for r in pairs)
ratio = sum(n_words(r["chosen"]) / max(1, n_words(r["rejected"])) for r in pairs) / len(pairs)
print(f"chosen longer in {longer / len(pairs):.0%} of pairs, mean length ratio {ratio:.2f}")

# Two raters labelled the same 200 pairs independently: 1 = A wins, 0 = B wins
overlap = load_dataset("json", data_files="data/prefs/overlap_200.jsonl", split="train")
kappa = cohen_kappa_score(overlap["rater_1"], overlap["rater_2"])
raw = sum(a == b for a, b in zip(overlap["rater_1"], overlap["rater_2"])) / len(overlap)
print(f"raw agreement {raw:.0%}, Cohen's kappa {kappa:.2f}")`,
      explanation:
        'If chosen answers are longer in ~80% of pairs, the cheapest lesson for the model is "be longer". Rebalance by adding pairs where the shorter answer wins, or length-match candidates. A κ below ~0.4 means raters disagree a lot: tighten the rubric or drop ambiguous pairs before training.',
      output: "chosen longer in 81% of pairs, mean length ratio 1.64\nraw agreement 74%, Cohen's kappa 0.47",
    },
    {
      title: 'Run DPO on top of the SFT checkpoint with TRL',
      language: 'python',
      code: `# uv add "trl>=0.24" "transformers>=4.56" "peft>=0.17" datasets accelerate torch
import torch
from datasets import load_dataset
from peft import LoraConfig, PeftModel
from transformers import AutoModelForCausalLM, AutoTokenizer
from trl import DPOConfig, DPOTrainer

BASE = "Qwen/Qwen2.5-1.5B-Instruct"
SFT_ADAPTER = "adapters/support-tone-sft"

tok = AutoTokenizer.from_pretrained(BASE)
base = AutoModelForCausalLM.from_pretrained(BASE, dtype=torch.bfloat16, device_map={"": 0})
# Merge the SFT adapter so the frozen reference IS the SFT model
sft = PeftModel.from_pretrained(base, SFT_ADAPTER).merge_and_unload()

# rows: {"prompt": [...messages], "chosen": [assistant msg], "rejected": [assistant msg]}
prefs = load_dataset("json", data_files={"train": "data/prefs/train.jsonl",
                                         "validation": "data/prefs/val.jsonl"})

args = DPOConfig(
    output_dir="runs/support-tone-dpo",
    beta=0.1,
    learning_rate=5e-6,
    num_train_epochs=1,
    per_device_train_batch_size=4,
    gradient_accumulation_steps=4,
    max_length=1024,
    max_prompt_length=512,
    bf16=True,
    eval_strategy="steps", eval_steps=25,
    logging_steps=5,
    report_to="none",
    seed=42,
)
trainer = DPOTrainer(
    model=sft,
    ref_model=None,  # with peft_config, TRL uses the model with the adapter disabled as reference
    args=args,
    train_dataset=prefs["train"],
    eval_dataset=prefs["validation"],
    processing_class=tok,
    peft_config=LoraConfig(r=16, lora_alpha=32, lora_dropout=0.05,
                           target_modules="all-linear", task_type="CAUSAL_LM"),
)
trainer.train()
trainer.save_model("adapters/support-tone-dpo")`,
      explanation:
        'Two subtle points. (1) The SFT adapter is **merged** first, so "policy with the new adapter disabled" equals the SFT model, which is the correct reference. If you instead kept training the SFT adapter, disabling it would give the *base* model as reference. (2) DPO learning rates are much lower than SFT (≈5e-7 to 5e-6 full, up to ~5e-5 for LoRA) and one epoch is usually enough; watch `rewards/margins` and `rewards/accuracies` in the logs.',
      output: "{'loss': 0.6931, 'rewards/chosen': 0.0, 'rewards/rejected': 0.0, 'rewards/accuracies': 0.0, 'rewards/margins': 0.0, 'epoch': 0.03}\n...\n{'eval_loss': 0.4122, 'eval_rewards/accuracies': 0.81, 'eval_rewards/margins': 0.94, 'epoch': 1.0}",
    },
    {
      title: 'Blind pairwise judge: SFT vs SFT+DPO',
      language: 'python',
      code: `# uv add openai
import json, random
from openai import OpenAI

client = OpenAI()
RUBRIC = ("You compare two customer-support replies. Prefer the one that is specific, "
          "takes action and is concise. Ignore length unless it hurts clarity. "
          'Answer with JSON: {"winner": "A" | "B" | "tie"}')

def judge(prompt: str, a: str, b: str) -> str:
    r = client.chat.completions.create(
        model="gpt-4.1", temperature=0,
        response_format={"type": "json_object"},
        messages=[{"role": "system", "content": RUBRIC},
                  {"role": "user", "content": f"Customer: {prompt}\\n\\nA: {a}\\n\\nB: {b}"}],
    )
    return json.loads(r.choices[0].message.content)["winner"]

def win_rate(rows):  # rows: {"prompt", "sft", "dpo"} generated on the held-out set
    wins = ties = 0
    for row in rows:
        flip = random.random() < 0.5            # randomise position to cancel position bias
        a, b = (row["dpo"], row["sft"]) if flip else (row["sft"], row["dpo"])
        w = judge(row["prompt"], a, b)
        if w == "tie":
            ties += 1
        elif (w == "A") == flip:
            wins += 1
    return wins / len(rows), ties / len(rows)

rows = [json.loads(line) for line in open("evals/tone_heldout_outputs.jsonl")]
print("DPO win rate %.2f, ties %.2f" % win_rate(rows))`,
      explanation:
        'Evaluate preference tuning with a **blind, position-randomised** comparison on held-out prompts, using a rubric that explicitly discounts length. Also report average output length for both models: a DPO win that comes with 60% longer answers is suspicious.',
      output: 'DPO win rate 0.58, ties 0.17',
    },
  ],
  gotchas: [
    { title: 'Length bias', body: 'Raters and LLM judges tend to prefer longer answers. If chosen is usually longer, DPO learns verbosity. Length-match pairs, add short-wins pairs and track mean output length.' },
    { title: 'Wrong reference model', body: 'If you continue training the SFT LoRA adapter, "adapter disabled" is the base model, not the SFT model. Merge SFT first or pass an explicit `ref_model`.' },
    { title: 'SFT learning rates', body: 'DPO with 2e-4 will destroy a model quickly. Use roughly 10–100× lower LRs and one epoch.' },
    { title: 'Off-policy pairs', body: 'Pairs written for (or by) a very different model give a weaker signal. Sample candidates from your SFT model and have raters or judges choose between them.' },
    { title: 'Trivially separable pairs', body: 'If validation pair accuracy hits 1.0 almost immediately, the pairs differ in something obvious (format, length, a phrase). The model learns that shortcut, not the quality.' },
  ],
  productionReality:
    '**Typical failures:** answers get longer and more hedged after DPO; the model becomes over-refusing because rejected answers were all "unsafe"; general fluency drops because chosen log-probs fell during training; win rate looks great with one judge and disappears with another.\n\n**Diagnose by** tracking length and refusal rate alongside win rate, plotting `logps/chosen` over training, evaluating with a different judge model and a small human sample, and keeping the SFT checkpoint as the baseline in every report.',
  tradeoffs: [
    { option: 'SFT only', pros: 'Simple, cheap, one dataset', cons: 'Cannot express "A is better than B"', useWhen: 'Task has clear correct answers (format, extraction)' },
    { option: 'SFT → DPO', pros: 'Polishes tone/helpfulness, offline, stable, no reward model', cons: 'Needs clean pairs; length and shortcut biases', useWhen: 'Quality is relative and SFT has plateaued' },
    { option: 'RLHF (reward model + PPO/GRPO)', pros: 'On-policy, flexible rewards', cons: 'Complex, unstable, expensive', useWhen: 'Large teams; rewards beyond static pairs' },
    { option: 'KTO / ORPO / SimPO', pros: 'Unpaired data or no reference model', cons: 'Less battle-tested defaults', useWhen: 'Only thumbs-up/down data, or single-stage budget' },
  ],
  interview: [
    { level: 'basic', q: 'What is the difference between demonstration data and preference data?', a: 'Demonstrations show one correct answer per prompt and train SFT: "say this". Preference data gives a prompt with a chosen and a rejected response: "this is better than that". Preferences are easier to collect when quality is relative (tone, helpfulness, concision), because comparing is easier than writing the ideal answer.' },
    { level: 'basic', q: 'Explain DPO without RL maths.', a: 'For each pair, DPO looks at how much more likely the model finds the chosen answer than a frozen reference model does, and the same for the rejected answer. It then nudges the model so the chosen answer gains likelihood relative to the rejected one. Beta controls how far it may drift from the reference. It is basically logistic regression on "chosen beats rejected", with no reward model and no RL loop.' },
    { level: 'basic', q: 'Why does DPO usually follow SFT?', a: 'DPO re-ranks behaviours the model can already produce. SFT first teaches the task and format; DPO then polishes trade-offs like tone or concision. The SFT checkpoint is also the natural reference model, and pairs sampled from it are on-policy, which makes the preference signal stronger.' },
    { level: 'intermediate', q: 'How do you build good preference pairs?', a: 'Sample two or more candidates from the SFT model per prompt (varying temperature), have raters or a calibrated judge choose the better one against a written rubric, and keep pairs where the difference is in the target quality. Discard ties and ambiguous pairs, measure inter-rater agreement on an overlap set, check length and formatting balance, and include hard cases (e.g. polite refusals vs over-refusals).' },
    { level: 'intermediate', q: 'What is length bias and how do you prevent it?', a: 'Humans and LLM judges often prefer longer answers, so chosen responses end up longer in most pairs and the model learns verbosity. Prevent it by length-matching candidates, including pairs where the shorter answer wins, using rubrics that penalise padding, auditing chosen/rejected length ratios before training, and tracking mean output length and length-controlled win rate after.' },
    { level: 'intermediate', q: 'What does beta do in DPO?', a: 'Beta scales the implicit reward β·log(πθ/π_ref). A higher beta keeps the policy closer to the reference (more conservative); lower beta lets it move further to satisfy the preferences, with more risk of drift and degraded fluency. 0.1 is a common default; tune it on validation win rate and regressions.' },
    { level: 'intermediate', q: 'How do you check that raters agree?', a: 'Have two or more raters label an overlap subset independently and compute raw agreement and Cohen\'s κ (or Krippendorff\'s α for more raters). Low agreement means the rubric is ambiguous or the pairs are too close. I fix the rubric, give examples, and drop pairs that remain contested. The same check applies to LLM judges against a human sample.' },
    { level: 'advanced', q: 'After DPO, your win rate rose but users say replies feel longer and more hedged. What happened and what do you do?', a: 'Classic length/hedging exploitation: the pairs or the judge rewarded longer, more cautious replies. I would audit chosen vs rejected length and hedge-phrase frequency, re-evaluate with a length-controlled metric and a different judge, then rebuild pairs with length matching and explicit "concise wins" examples, maybe raise beta. The SFT checkpoint stays in production until the fix is proven.' },
    { level: 'advanced', q: 'In TRL logs, rewards/margins grow but rewards/chosen goes negative and keeps falling. Is that a problem?', a: 'It can be. DPO only optimises the margin, so it can satisfy it by lowering both likelihoods, the rejected one faster. A steadily falling chosen log-prob often goes with degraded fluency or odd outputs. I would check generations, lower the LR, train for fewer steps, raise beta, or try variants that add an SFT term on chosen responses (TRL supports an `rpo_alpha` NLL term) or IPO.' },
    { level: 'advanced', q: 'When is SFT enough and DPO not worth it?', a: 'When the task has a clear correct answer (classification, extraction, strict formats), SFT on clean demonstrations captures it and preferences add little. DPO earns its place when SFT has plateaued on a relative quality (tone, helpfulness, refusals, concision) and a blind evaluation shows a gap. If the SFT model already wins most blind comparisons against the target, skip DPO and save the data cost.' },
  ],
  quiz: [
    { q: 'What does a DPO training row contain?', options: ['prompt + one ideal answer', 'prompt + chosen + rejected', 'prompt + reward score', 'only a chosen answer'], answer: 1, explain: 'DPO learns from pairwise comparisons.' },
    { q: 'At initialisation (policy = reference), the DPO loss equals...', options: ['0', 'log 2 ≈ 0.693', '1', 'infinity'], answer: 1, explain: 'Margin is 0, and −log σ(0) = log 2.' },
    { q: 'Raising beta generally makes the tuned model...', options: ['Drift further from the reference', 'Stay closer to the reference', 'Ignore the preferences', 'Longer'], answer: 1, explain: 'Beta scales the implicit reward, acting like a KL constraint strength.' },
    { q: 'Chosen answers are longer in 85% of pairs. The most likely learned lesson is...', options: ['Be more accurate', 'Be longer', 'Refuse more', 'Use JSON'], answer: 1, explain: 'Length is the easiest feature that separates the pairs.' },
    { q: 'Which quality is BEST suited to preference tuning?', options: ['Extracting an invoice number', 'Returning valid JSON', 'Empathetic but concise tone', 'Arithmetic correctness'], answer: 2, explain: 'Tone has many acceptable answers and is easier to judge comparatively.' },
    { q: 'You continue training your SFT LoRA adapter with DPOTrainer(peft model, ref_model=None). The reference is...', options: ['The SFT model', 'The base model without any adapter', 'A copy of the DPO model', 'A reward model'], answer: 1, explain: 'Disabling the adapter removes the SFT changes too; merge SFT first or pass ref_model.' },
  ],
  cheatsheet: [
    { k: 'Pipeline', v: 'SFT (teach task) → DPO (polish trade-offs)' },
    { k: 'Row', v: '{"prompt": [...], "chosen": [...], "rejected": [...]}' },
    { k: 'Loss', v: '−log σ(β[(logπ_w − logref_w) − (logπ_l − logref_l)])' },
    { k: 'Start loss', v: 'log 2 ≈ 0.693' },
    { k: 'β', v: '0.1 default; higher = stay closer to reference' },
    { k: 'LR', v: '~5e-7–5e-6 full, up to ~5e-5 LoRA; 1 epoch' },
    { k: 'TRL', v: 'DPOTrainer(model, ref_model=None, args=DPOConfig(beta=...), peft_config=...)' },
    { k: 'Logs', v: 'rewards/margins ↑, rewards/accuracies ↑, chosen logps not collapsing' },
    { k: 'Data checks', v: 'length ratio, Cohen\'s κ, on-policy candidates, no trivial shortcuts' },
    { k: 'Eval', v: 'blind, position-randomised win rate + length + regressions' },
  ],
  commonWrongAnswers: [
    { wrong: '"DPO replaces SFT."', right: 'DPO usually follows SFT and uses the SFT model as its reference.' },
    { wrong: '"DPO needs a reward model."', right: 'DPO uses an implicit reward from policy/reference log-ratios; no separate reward model.' },
    { wrong: '"More preference pairs always help."', right: 'Biased or noisy pairs (length, low agreement) teach the wrong lesson.' },
  ],
  topicNotes: {
    'Demonstrations vs preferences':
      'Demonstration data shows **one correct answer** per prompt (SFT). Preference data says **one answer is better than another** for the same prompt (DPO and friends). Preferences fit qualities that are easier to compare than to write down, like tone or helpfulness.',
    'Building preference pairs':
      'Each row has a prompt, a **chosen** and a **rejected** response that differ in the quality you care about and as little as possible otherwise. Sample candidates from your own SFT model, pick winners against a rubric, and store them in TRL\'s format:\n\n```json\n{"prompt": [{"role": "user", "content": "..."}], "chosen": [{"role": "assistant", "content": "..."}], "rejected": [{"role": "assistant", "content": "..."}]}\n```',
    'Sources & rater agreement':
      'Preferences can come from human raters, your own eval judges (LLM-as-judge with a rubric), or production feedback (thumbs, edits, regenerations). Measure agreement on an overlap set with raw agreement and Cohen\'s κ; low agreement means an ambiguous rubric or pairs that are too close to call.',
    'Avoiding length bias':
      'Pairs that differ in irrelevant ways, especially length, teach the wrong lesson ("longer wins"). Audit the chosen/rejected length ratio, length-match candidates, include short-wins pairs, and report average output length next to win rate.',
    'DPO intuition':
      'DPO raises the likelihood of preferred answers **relative to** rejected ones, measured against a frozen reference model so the policy does not drift far. It is a simple classification loss on "chosen beats rejected", with β controlling the strength, and needs no reward model or RL loop.',
    'DPO after SFT':
      'Run DPO on top of an SFT checkpoint: SFT teaches the task, DPO polishes trade-offs, and the SFT model serves as the reference. With PEFT, merge the SFT adapter first (or pass `ref_model`) so the reference really is the SFT model, then train a new LoRA with a much lower LR for about one epoch.',
    'What preference tuning is for':
      'Qualities that are hard to write as a single correct answer: tone, helpfulness, refusal behaviour (refuse the harmful, help with the benign), concision, and style. Not for strict formats or facts, which SFT and retrieval handle better.',
    'When SFT is enough':
      'If the task has a clear correct answer (classification, extraction, schemas), SFT on clean demonstrations usually captures it. Add DPO only when a blind evaluation shows SFT has plateaued on a relative quality and preference data can close that measured gap.',
  },
  videos: [
    { id: '7xTGNNLPyMI', topic: 'Demonstrations vs preferences', note: 'Karpathy: how post-training moves from SFT demonstrations to human-feedback (RLHF) style preference learning.' },
  ],
  practice: {
    title: 'Tone DPO on top of SFT',
    steps: [
      'Pick 100 support prompts and sample two replies each from your SFT model at temperature 0.9.',
      'Write a tone rubric and choose winners for 50 pairs yourself and 50 with an LLM judge; have a friend relabel 30 and compute κ.',
      'Audit length bias and rebalance until chosen is longer in roughly half the pairs.',
      'Merge the SFT adapter, run DPO (β = 0.1, LR 5e-6, 1 epoch) with a new LoRA.',
      'Run a blind, position-randomised judge comparison of SFT vs DPO on held-out prompts and report win rate and mean length.',
    ],
    stretch: ['Repeat with β = 0.05 and 0.5 and plot win rate against mean output length.'],
  },
};
