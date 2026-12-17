export default {
  summary:
    'Supervised fine-tuning (SFT) nudges a pretrained or instruction-tuned model toward your labelled examples by minimising cross-entropy on the target responses. Learn the hyperparameters that matter, run a first job with TRL\'s SFTTrainer, read the loss curves, spot catastrophic forgetting, read outputs at every checkpoint, and pick a checkpoint you can defend.',
  difficulty: 'intermediate',
  estMinutes: 120,
  whyInterviewersAsk: [
    'SFT is the workhorse of every fine-tuning stack (and the first stage before DPO or RL), so it is the baseline concept interviewers probe.',
    'Reading train vs validation curves is a fundamental ML skill that many LLM engineers skipped.',
    '"Lower loss but worse answers" and catastrophic forgetting are realistic debugging scenarios.',
    'Knowing sensible defaults for learning rate, epochs and effective batch size signals hands-on experience.',
  ],
  keyTerms: [
    { term: 'SFT', definition: 'Supervised fine-tuning: training on (prompt, ideal response) pairs with next-token cross-entropy on the response tokens.' },
    { term: 'Cross-entropy loss', definition: 'The average negative log-probability the model assigns to each correct target token. Lower means the model finds the targets more likely.' },
    { term: 'Learning rate (LR)', definition: 'How big each weight update is. Too high: loss spikes or diverges; too low: nothing changes.' },
    { term: 'Epoch', definition: 'One full pass over the training set. Narrow SFT usually needs 1–3.' },
    { term: 'Effective batch size', definition: 'per-device batch × gradient accumulation steps × number of GPUs: the number of examples per optimiser step.' },
    { term: 'Gradient accumulation', definition: 'Summing gradients over several small batches before one optimiser step, to simulate a larger batch on limited memory.' },
    { term: 'Catastrophic forgetting', definition: 'The model gains the narrow skill but loses general abilities (instruction following, reasoning, safety) it had before.' },
    { term: 'Checkpoint', definition: 'A saved snapshot of weights (or adapter) at a training step; you choose which one to ship.' },
  ],
  concept: {
    analogy:
      'SFT is like a pianist practising one piece by copying a recording note by note. Each time they play a wrong note, the teacher nudges their fingers. A few careful passes and they play the piece well. Practise it 50 times at full volume and they start forgetting other pieces they knew (catastrophic forgetting), or they memorise this exact recording, including its mistakes (overfitting).',
    plain:
      'The model already knows language. You show it your examples, measure how surprised it is by each correct answer token, and adjust the weights a little so next time it is less surprised. You watch the score on examples it never trains on (validation) to know when to stop, and you read real outputs because the score alone can lie.',
    precise:
      'Given dataset D of (x, y) with y the response tokens, SFT minimises L(θ) = −E_{(x,y)∼D} [ (1/|y|) Σ_t log p_θ(y_t | x, y_<t) ] using teacher forcing (the model always conditions on the *true* previous tokens). Optimisation is AdamW with a warmup + decay schedule. With full fine-tuning all θ update; with parameter-efficient methods (LoRA) only a small set Δθ updates while θ is frozen. Validation loss on held-out (x, y) estimates generalisation; perplexity = exp(loss).',
    internals: [
      {
        heading: '1. One training step',
        body:
          '1. Batch of tokenised conversations (padded) with labels = input ids, prompt positions set to -100.\n2. Forward pass → logits for every position.\n3. Shift by one: logits at position t predict token t+1.\n4. Cross-entropy averaged over non-masked positions.\n5. Backward pass → gradients; accumulate over `gradient_accumulation_steps` micro-batches.\n6. Clip gradients (max norm 1.0), AdamW update, LR scheduler step.',
      },
      {
        heading: '2. Hyperparameters that matter first',
        body:
          '| Knob | Typical start (narrow task) | Notes |\n|---|---|---|\n| Learning rate | **1e-5 to 2e-5 full FT · 1e-4 to 2e-4 LoRA** | The single most important knob |\n| Epochs | 1–3 | More epochs on small data = memorisation |\n| Effective batch | 16–64 examples | per-device × grad-accum × GPUs |\n| Max length | Cover p99 of your examples | Truncation silently cuts targets |\n| Warmup | ~3–5% of steps | Prevents early spikes |\n| Schedule | cosine or linear decay | |\n\nChange one thing at a time and log every run.',
      },
      {
        heading: '3. Full vs parameter-efficient',
        body:
          'Full fine-tuning updates every weight: best ceiling, but for a 7B model with AdamW in mixed precision you need ~16 bytes/parameter (weights, gradients, two optimiser moments, master copy) ≈ 112 GB before activations, and every checkpoint is a full model copy. **LoRA** freezes the base and trains < 1% of parameters: a 24 GB GPU suffices, checkpoints are tens of MB, and forgetting is milder. For narrow tasks LoRA usually matches full FT; full FT wins mainly for large domain shifts or new languages.',
      },
      {
        heading: '4. Reading the curves',
        body:
          '| Pattern | Diagnosis | Action |\n|---|---|---|\n| Train ↓, val ↓, both flattening | Healthy | Pick best val checkpoint |\n| Train ↓↓, val ↓ then ↑ | Overfitting | Fewer epochs, more/cleaner data, earlier checkpoint |\n| Both flat and high | Underfitting / masking bug | Raise LR, check labels are not all -100 |\n| Spikes, NaN, loss jumps | Unstable | Lower LR, more warmup, check bf16, clip grads |\n| Val ≪ train | Leakage or easy val set | Re-check splits |\n\nNote the "staircase" pattern: with multiple epochs, train loss drops sharply at each epoch boundary as the model re-sees memorised examples.',
      },
      {
        heading: '5. Why loss is not quality',
        body:
          'Loss is measured with **teacher forcing**, but at inference the model generates freely and errors compound. Loss also weighs every token equally: getting a JSON brace right counts as much as getting the priority right. So two checkpoints with similar loss can differ a lot in task accuracy. Always pair val loss with a task metric (exact match, JSON validity, judge score) on generated outputs.',
      },
    ],
  },
  animations: [
    {
      title: 'One SFT training step',
      nodes: [
        { id: 'data', label: 'Batch', sub: 'prompt + response', icon: 'doc' },
        { id: 'model', label: 'Model', sub: 'forward pass', icon: 'brain' },
        { id: 'loss', label: 'Loss', sub: 'CE on response', icon: 'chart' },
        { id: 'opt', label: 'AdamW', sub: 'update weights', icon: 'tool' },
        { id: 'val', label: 'Validation', sub: 'every N steps', icon: 'eye' },
      ],
      steps: [
        { from: 'data', to: 'model', label: 'Tokens in, labels masked', detail: 'Eight tokenised conversations go in. Labels equal the input ids, except prompt tokens which are -100.' },
        { from: 'model', to: 'loss', label: 'Logits for every position', detail: 'Teacher forcing: at each position the model predicts the next token given the true previous tokens.' },
        { from: 'loss', to: 'loss', label: 'Average over response tokens', detail: 'Cross-entropy is computed only where labels are not -100, so only the assistant answer drives learning.' },
        { from: 'loss', to: 'opt', label: 'Backprop + accumulate', detail: 'Gradients are summed over gradient_accumulation_steps micro-batches, clipped to norm 1.0, then one AdamW step is taken at the scheduled learning rate.' },
        { from: 'opt', to: 'model', label: 'Small weight update', detail: 'With LoRA only the adapter matrices change; the base stays frozen. Repeat for every batch.' },
        { from: 'model', to: 'val', label: 'Every 50 steps: evaluate', detail: 'Compute val loss on held-out data, generate answers for a few fixed prompts, and save a checkpoint.' },
        { from: 'val', to: 'val', label: 'Keep the best checkpoint', detail: 'The checkpoint with the best validation behaviour, not the last one, is what you ship.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'A first SFT run with TRL (LoRA, validation, checkpoints)',
      language: 'python',
      code: `# uv add "trl>=0.24" "transformers>=4.56" "peft>=0.17" datasets accelerate torch
import torch
from datasets import load_dataset
from peft import LoraConfig
from transformers import AutoModelForCausalLM, AutoTokenizer
from trl import SFTConfig, SFTTrainer

MODEL = "Qwen/Qwen2.5-0.5B-Instruct"  # small enough for a free Colab T4 / laptop GPU

data = load_dataset("json", data_files={"train": "data/v1/train.jsonl",
                                        "validation": "data/v1/val.jsonl"})
data = data.remove_columns(["source", "group"])  # keep only prompt / completion

tok = AutoTokenizer.from_pretrained(MODEL)
model = AutoModelForCausalLM.from_pretrained(
    MODEL, dtype=torch.bfloat16 if torch.cuda.is_bf16_supported() else torch.float16
)

config = SFTConfig(
    output_dir="runs/triage-sft-r16",
    num_train_epochs=3,
    per_device_train_batch_size=8,
    gradient_accumulation_steps=2,        # effective batch 16
    learning_rate=2e-4,                   # LoRA range; use ~1e-5 for full FT
    lr_scheduler_type="cosine",
    warmup_steps=20,
    max_length=1024,
    logging_steps=10,
    eval_strategy="steps",
    eval_steps=50,
    save_strategy="steps",
    save_steps=50,
    save_total_limit=6,
    load_best_model_at_end=True,
    metric_for_best_model="eval_loss",
    greater_is_better=False,
    bf16=torch.cuda.is_bf16_supported(),
    fp16=not torch.cuda.is_bf16_supported(),
    report_to="none",                     # or "wandb" / "mlflow"
    seed=42,
)

peft_config = LoraConfig(r=16, lora_alpha=32, lora_dropout=0.05,
                         target_modules="all-linear", task_type="CAUSAL_LM")

trainer = SFTTrainer(
    model=model,
    args=config,
    train_dataset=data["train"],
    eval_dataset=data["validation"],
    processing_class=tok,
    peft_config=peft_config,
)
trainer.model.print_trainable_parameters()
trainer.train()
print("best checkpoint:", trainer.state.best_model_checkpoint)
trainer.save_model("runs/triage-sft-r16/best")`,
      explanation:
        'Because the dataset has `prompt`/`completion` columns, TRL applies the tokenizer\'s chat template and computes loss on the completion only. `load_best_model_at_end=True` with `metric_for_best_model="eval_loss"` restores the best validation checkpoint instead of the last one (it requires `save_steps` to be a multiple of `eval_steps`). For full fine-tuning, drop `peft_config` and lower the LR to ~1e-5.',
      output:
        "trainable params: 8,798,208 || all params: 502,830,976 || trainable%: 1.7497\n{'loss': 1.912, 'grad_norm': 2.41, 'learning_rate': 0.0002, 'epoch': 0.07}\n...\n{'eval_loss': 0.2214, 'epoch': 1.35}\n...\nbest checkpoint: runs/triage-sft-r16/checkpoint-300",
    },
    {
      title: 'Plot training vs validation loss from the trainer log',
      language: 'python',
      code: `# uv add matplotlib
import json
import matplotlib.pyplot as plt

state = json.load(open("runs/triage-sft-r16/checkpoint-450/trainer_state.json"))
train = [(h["step"], h["loss"]) for h in state["log_history"] if "loss" in h]
val = [(h["step"], h["eval_loss"]) for h in state["log_history"] if "eval_loss" in h]

plt.plot(*zip(*train), label="train loss", alpha=0.6)
plt.plot(*zip(*val), "o-", label="val loss")
best = min(val, key=lambda p: p[1])
plt.axvline(best[0], ls="--", c="gray", label=f"best val @ step {best[0]}")
plt.xlabel("step"); plt.ylabel("cross-entropy"); plt.legend(); plt.grid(alpha=0.3)
plt.savefig("runs/triage-sft-r16/loss.png", dpi=150)
print("best val:", best)`,
      explanation:
        '`trainer_state.json` in every checkpoint folder contains the full `log_history`. If val loss turns upward while train loss keeps falling, you are overfitting and an earlier checkpoint is better. Plot this for every run; it takes ten seconds and catches most problems.',
      output: 'best val: (300, 0.2014)',
    },
    {
      title: 'Read real outputs at every evaluation with a callback',
      language: 'python',
      code: `from transformers import TrainerCallback

PROBES = [
    [{"role": "system", "content": "You triage support tickets. Reply with JSON only."},
     {"role": "user", "content": "I am FURIOUS, the dark mode toggle is slightly misaligned"}],
    [{"role": "system", "content": "You triage support tickets. Reply with JSON only."},
     {"role": "user", "content": "All our invoices from yesterday disappeared"}],
    # off-task probe: does the model still follow ordinary instructions?
    [{"role": "user", "content": "Write a haiku about autumn."}],
]

class SampleOutputs(TrainerCallback):
    def __init__(self, tokenizer, probes):
        self.tok, self.probes = tokenizer, probes

    def on_evaluate(self, args, state, control, model=None, **kwargs):
        model.eval()
        print(f"--- step {state.global_step} ---")
        for msgs in self.probes:
            text = self.tok.apply_chat_template(msgs, tokenize=False, add_generation_prompt=True)
            enc = self.tok(text, return_tensors="pt", add_special_tokens=False).to(model.device)
            out = model.generate(**enc, max_new_tokens=60, do_sample=False)
            print(">>", self.tok.decode(out[0][enc["input_ids"].shape[1]:], skip_special_tokens=True))
        model.train()

# trainer.add_callback(SampleOutputs(tok, PROBES))  before trainer.train()`,
      explanation:
        'Fixed probes, greedy decoding, printed at every eval. Include a tricky in-task example (angry but trivial → should be p3) **and** an off-task prompt. If the haiku turns into JSON at step 400, you are watching catastrophic forgetting happen.',
      output:
        '--- step 300 ---\n>> {"category": "bug", "priority": "p3", "needs_human": false}\n>> {"category": "bug", "priority": "p1", "needs_human": true}\n>> Crisp leaves drift and fall / ...\n--- step 450 ---\n>> {"category": "bug", "priority": "p3", "needs_human": false}\n>> {"category": "bug", "priority": "p1", "needs_human": true}\n>> {"category": "other", "priority": "p3", "needs_human": false}',
    },
    {
      title: 'Check for forgetting with lm-evaluation-harness',
      language: 'bash',
      code: `# uv add "lm-eval[hf]"
# Base model, general instruction-following and knowledge
lm_eval --model hf \\
  --model_args pretrained=Qwen/Qwen2.5-0.5B-Instruct,dtype=bfloat16 \\
  --tasks ifeval,mmlu --batch_size 8 --output_path evals/base

# Same model + your LoRA adapter (checkpoint you plan to ship)
lm_eval --model hf \\
  --model_args pretrained=Qwen/Qwen2.5-0.5B-Instruct,peft=runs/triage-sft-r16/checkpoint-300,dtype=bfloat16 \\
  --tasks ifeval,mmlu --batch_size 8 --output_path evals/sft-ckpt300`,
      explanation:
        'A cheap regression check: compare general benchmarks before and after tuning. A drop of a point or two may be acceptable for a narrow production model; a 10-point IFEval drop means the tune overwrote general instruction-following and you should use fewer epochs, a lower LR, a smaller rank, or mix some general instruction data back in.',
    },
  ],
  gotchas: [
    { title: 'Shipping the last checkpoint', body: 'The final epoch is often overfit. Choose by validation behaviour (loss + task metric + probes) and set `load_best_model_at_end=True`.' },
    { title: 'Full-FT learning rate on LoRA (or vice versa)', body: 'LoRA needs ~10× higher LR than full fine-tuning. 2e-4 on a full fine-tune will wreck the model; 1e-5 on LoRA will barely move it.' },
    { title: 'Truncated targets', body: 'If `max_length` is shorter than some examples, responses are cut and the model learns to stop mid-JSON. Check the token length distribution first.' },
    { title: 'Loss flat from step 1', body: 'Often a masking bug (all labels -100), a frozen model with no trainable parameters, or a learning rate of zero after a misconfigured scheduler. Print trainable parameters and one batch of labels.' },
    { title: 'Comparing losses across tokenizers', body: 'Loss per token is not comparable across models with different tokenizers or across datasets. Compare runs only on the same model and val set.' },
  ],
  productionReality:
    '**Typical failures:** loss looks great but JSON validity drops (EOS not trained, model rambles); the tune answers every prompt in the trained format (forgetting); loss spikes to NaN halfway (fp16 overflow or LR too high); great offline metrics that vanish after deployment (template mismatch, see M13.9).\n\n**Diagnose by** logging grad norm and LR alongside loss, saving frequent checkpoints, running a fixed probe set at each eval, and re-running the exact same config with a different seed to see how much of a difference is just noise.',
  tradeoffs: [
    { option: 'Full fine-tuning', pros: 'Highest ceiling; big domain shifts', cons: '~16 bytes/param memory, full-size checkpoints, more forgetting', useWhen: 'Large data, new language/domain, multi-GPU budget' },
    { option: 'LoRA', pros: 'Fits one GPU, tiny checkpoints, milder forgetting', cons: 'Slightly lower ceiling on big shifts', useWhen: 'Default for narrow tasks' },
    { option: 'QLoRA', pros: 'Fits 7–8B on a 16–24 GB GPU', cons: 'Slower steps; quantisation noise', useWhen: 'GPU memory is the constraint' },
  ],
  interview: [
    { level: 'basic', q: 'What does supervised fine-tuning actually optimise?', a: 'Next-token cross-entropy on the target response tokens: the average negative log-likelihood of each correct token given the prompt and the previous correct tokens (teacher forcing). Prompt tokens are masked with -100. Minimising it makes the model\'s output distribution put more probability on responses like your examples.' },
    { level: 'basic', q: 'Which hyperparameters do you tune first?', a: 'Learning rate first (1e-5–2e-5 for full FT, 1e-4–2e-4 for LoRA), then epochs (1–3), then effective batch size (via per-device batch and gradient accumulation), and max sequence length so nothing gets truncated. Warmup and a cosine schedule are sensible defaults. One change per run, every run logged.' },
    { level: 'basic', q: 'What is gradient accumulation?', a: 'Running several small forward/backward passes and summing the gradients before one optimiser step. With batch 4 and accumulation 8 you get an effective batch of 32 while only holding 4 examples in memory. It trades speed for memory and keeps optimisation behaviour similar to a large batch.' },
    { level: 'intermediate', q: 'Your training loss keeps dropping but validation loss started rising after epoch 1. What do you do?', a: 'That is overfitting: the model is memorising training examples. Pick the checkpoint at the validation minimum, reduce epochs, lower LR or LoRA rank, add dropout, and most importantly add more diverse, clean data or dedupe what is there. I would also confirm on task metrics and probes that the earlier checkpoint is actually better, since loss is a proxy.' },
    { level: 'intermediate', q: 'When is full fine-tuning worth it over LoRA?', a: 'When the shift is large (new language, very different domain, continued pretraining), when you have lots of data and multi-GPU budget, or when LoRA has measurably plateaued below target. For narrow behaviour tasks LoRA usually matches full FT at a fraction of memory and storage, with less forgetting, so it is my default.' },
    { level: 'intermediate', q: 'What is catastrophic forgetting and how do you detect and reduce it?', a: 'The tuned model gains the narrow skill but loses general abilities: it answers everything in the trained format, follows instructions worse, or loses safety behaviour. Detect it with off-task probes during training and general benchmarks (IFEval, MMLU) before/after. Reduce it with fewer epochs, lower LR, LoRA with modest rank, and mixing a small share of general instruction data into the training set.' },
    { level: 'intermediate', q: 'Why read outputs if you have a loss curve?', a: 'Loss is teacher-forced and weights every token equally. At inference the model generates freely and small errors compound; a checkpoint can have lower loss but get the key field wrong more often, or never emit EOS. I generate answers for fixed probes at each eval and compute a task metric on the val set.' },
    { level: 'advanced', q: 'Your loss spikes to NaN halfway through training. Debug it.', a: 'Check (1) precision: fp16 overflow is common; switch to bf16 if the GPU supports it; (2) learning rate: too high or no warmup; lower it and add warmup; (3) grad norm logs: a growing grad norm before the spike suggests instability; ensure clipping at 1.0; (4) data: a malformed example (extremely long, empty labels, weird tokens) at that step; log the batch indices; (5) for QLoRA, mismatched compute dtype. Resume from the last good checkpoint after the fix.' },
    { level: 'advanced', q: 'How do you choose which checkpoint to ship?', a: 'From validation behaviour, never from "whichever finished last". I shortlist checkpoints near the val-loss minimum, run the task metric (e.g. exact-match on JSON fields) and probes on each, check a quick regression suite, and pick the best trade-off. Ties go to the earlier checkpoint because it has drifted less from the base. The chosen step is recorded in the run log with its dataset and config versions.' },
    { level: 'advanced', q: 'Two runs differ by 1.5 points on your metric. Is the second one better?', a: 'Not necessarily. With a few hundred test examples, 1.5 points can be noise, and seeds alone move results. I would rerun both with 2–3 seeds, compute a confidence interval or a paired bootstrap on the same test items, and look at per-example disagreements. Only a consistent, significant difference justifies switching.' },
  ],
  quiz: [
    { q: 'A reasonable starting learning rate for LoRA SFT is...', options: ['1e-7', '2e-4', '1e-1', '5.0'], answer: 1, explain: 'LoRA typically uses 1e-4 to 2e-4; full fine-tuning about 10× lower.' },
    { q: 'per_device_train_batch_size=4, gradient_accumulation_steps=8, 2 GPUs. Effective batch?', options: ['8', '16', '32', '64'], answer: 3, explain: '4 × 8 × 2 = 64 examples per optimiser step.' },
    { q: 'Train loss falls, validation loss rises. This is...', options: ['Underfitting', 'Overfitting', 'Healthy convergence', 'A tokenizer bug'], answer: 1, explain: 'The model memorises training data and generalises worse.' },
    { q: 'Which is the best evidence of catastrophic forgetting?', options: ['Val loss decreasing', 'The tuned model answers a haiku request with triage JSON', 'Grad norm near 1.0', 'Adapter file is small'], answer: 1, explain: 'Off-task prompts collapsing into the trained format show lost general behaviour.' },
    { q: 'Why can a lower-loss checkpoint give worse answers?', options: ['Loss is computed with teacher forcing and weights all tokens equally', 'Loss is always random', 'Checkpoints are not saved correctly', 'Generation uses a different model'], answer: 0, explain: 'Free generation compounds errors and key tokens matter more than average tokens.' },
    { q: 'Roughly how many bytes per parameter does full fine-tuning with AdamW in mixed precision need (before activations)?', options: ['0.5', '2', '16', '128'], answer: 2, explain: 'Weights, gradients, two Adam moments and an fp32 master copy add up to about 16 bytes/param.' },
  ],
  cheatsheet: [
    { k: 'Objective', v: 'cross-entropy on response tokens (prompt labels = -100)' },
    { k: 'LR', v: 'full FT 1e-5–2e-5 · LoRA 1e-4–2e-4' },
    { k: 'Epochs', v: '1–3 for narrow tasks' },
    { k: 'Effective batch', v: 'per_device × grad_accum × n_gpus' },
    { k: 'TRL', v: 'SFTTrainer(model, args=SFTConfig(...), train_dataset, eval_dataset, processing_class, peft_config)' },
    { k: 'Best ckpt', v: 'load_best_model_at_end=True, metric_for_best_model="eval_loss"' },
    { k: 'Overfit sign', v: 'train ↓ val ↑ → earlier checkpoint, fewer epochs, more data' },
    { k: 'Unstable', v: 'spikes/NaN → lower LR, warmup, bf16, grad clip 1.0' },
    { k: 'Forgetting', v: 'off-task probes + IFEval/MMLU before vs after' },
    { k: 'Logs', v: 'trainer_state.json → log_history has loss & eval_loss' },
  ],
  commonWrongAnswers: [
    { wrong: '"Train until the training loss is near zero."', right: 'Near-zero train loss on a small set means memorisation; stop at the best validation checkpoint.' },
    { wrong: '"Lower validation loss always means a better model."', right: 'Confirm with task metrics and read outputs; loss is a teacher-forced proxy.' },
    { wrong: '"More epochs make the model learn the task better."', right: 'Beyond 1–3 epochs narrow SFT mostly memorises and forgets general skills.' },
  ],
  topicNotes: {
    'What SFT changes':
      'SFT nudges a pretrained or instruction-tuned model toward your labelled examples by minimising cross-entropy on the target response tokens. It mostly shifts **behaviour and format** (what kind of answer, in what shape) rather than adding broad new knowledge, and starting from an instruction-tuned model means far less data is needed.',
    'Hyperparameters that matter':
      'Learning rate (the big one: ~1e-5 full FT, ~2e-4 LoRA), epochs (1–3), effective batch size (per-device batch × gradient accumulation × GPUs), max sequence length (cover your longest examples so targets are not truncated), plus warmup and a cosine/linear schedule. Change one at a time.',
    'Full vs parameter-efficient':
      'Full fine-tuning updates every weight and needs roughly 16 bytes/parameter for training state plus activations; each checkpoint is a full model. Parameter-efficient methods like LoRA freeze the base and train <1–2% of parameters, fit on one GPU, produce MB-sized checkpoints and forget less, which is why updating every weight is rarely necessary for a narrow task.',
    'A first SFT run with TRL':
      'With TRL you pass a model, an `SFTConfig`, train/eval datasets in `messages` or `prompt`/`completion` format, the tokenizer as `processing_class`, and optionally a `peft_config`. Set `eval_strategy="steps"` so you can confirm loss falls on **both** train and validation data.\n\n```python\ntrainer = SFTTrainer(model=model, args=SFTConfig(output_dir="runs/x", eval_strategy="steps"),\n                     train_dataset=train, eval_dataset=val, processing_class=tok, peft_config=lora)\n```',
    'Reading the loss curves':
      'Both falling and flattening = healthy. Train falling while val rises = overfitting. Both flat and high = underfitting or a masking/LR bug. Spikes or NaN = unstable, so lower the LR, add warmup, use bf16. Read them from `trainer_state.json` → `log_history`.',
    'Catastrophic forgetting':
      'The model gains the narrow skill and loses general ones: off-task prompts get answered in the trained format, instruction following or safety degrades. Detect with off-task probes and before/after benchmarks (IFEval, MMLU via lm-eval-harness); reduce with fewer epochs, lower LR, LoRA and a small mix of general instruction data.',
    'Read outputs, not just loss':
      'Loss is teacher-forced and averages all tokens equally, so lower loss does not guarantee better generated answers. Generate from a fixed set of probes at every evaluation (a `TrainerCallback.on_evaluate` works) and compute a task metric on validation outputs.',
    'Choosing a checkpoint':
      'Save checkpoints regularly and pick the one with the best **validation behaviour** (val loss, task metric, probes, quick regression check), not the last epoch. `load_best_model_at_end=True` automates the val-loss part; record the chosen step with the dataset and config versions.',
  },
  videos: [
    { id: 'r7unILsP0Es', topic: 'What SFT changes', note: 'Vizuara: the fine-tuning training loop coded from scratch in PyTorch.' },
    { id: '7TKCrt--bWI', topic: 'What SFT changes', note: 'How the LLM cross-entropy loss is measured, token by token.' },
    { id: '__OiQznq4ao', topic: 'A first SFT run with TRL', note: 'Loading pretrained weights before instruction fine-tuning (the from-scratch version of what TRL automates).' },
    { id: '0PpxZ3kNPWo', topic: 'Full vs parameter-efficient', note: 'Classification fine-tuning that freezes most layers and trains only the last blocks.' },
    { id: 'N5AynalXD9g', topic: 'Hyperparameters that matter', note: 'CampusX: the Adam optimizer, the basis of AdamW used in SFT.' },
    { id: '7z6yXpYk7sw', topic: 'Hyperparameters that matter', note: 'Batch vs mini-batch gradient descent and why batch size matters.' },
    { id: 'Ygvskt5HadI', topic: 'Choosing a checkpoint', note: 'Early stopping on validation loss, the classical version of best-checkpoint selection.' },
    { id: '7xTGNNLPyMI', topic: 'What SFT changes', note: 'Karpathy: where SFT sits between pretraining and RL in building ChatGPT-like models.' },
  ],
  practice: {
    title: 'Epoch sweep: 1 vs 3 vs 8',
    steps: [
      'Run the TRL script on your v1 dataset for 1, 3 and 8 epochs (same seed, same LR).',
      'Plot train and val loss for all three on one chart.',
      'Attach the SampleOutputs callback with two tricky in-task probes and one off-task probe.',
      'Score each best checkpoint on the val set with your task metric.',
      'Run IFEval for the base and the 8-epoch model and write down the forgetting you observe.',
    ],
    stretch: ['Repeat the 3-epoch run with two more seeds and report the spread of your task metric.'],
  },
};
