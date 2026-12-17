export default {
  summary:
    'LoRA freezes the base model and trains small low-rank adapter matrices added to selected layers; QLoRA does the same on a 4-bit quantised base so a 7–8B tune fits on one consumer GPU. Learn how adapters work, which knobs matter (rank, alpha, target modules, dropout, precision, quant type), how to estimate GPU memory, run reproducible tunes with TRL/PEFT, Unsloth or Axolotl, track runs, and when a managed service is the better choice.',
  difficulty: 'advanced',
  estMinutes: 120,
  whyInterviewersAsk: [
    '"Explain LoRA" is the single most common fine-tuning interview question.',
    'Memory estimation shows whether you can plan a training job before renting hardware.',
    'Rank, alpha and target modules are concrete knobs that reveal real experience versus buzzwords.',
    'DIY vs managed fine-tuning is a practical build-vs-buy decision with cost, portability and compliance angles.',
  ],
  keyTerms: [
    { term: 'LoRA', definition: 'Low-Rank Adaptation: keep W frozen and learn ΔW = B·A with B (d×r) and A (r×k), r ≪ d, k. Output becomes Wx + (α/r)·BAx.' },
    { term: 'Rank (r)', definition: 'Inner dimension of the adapter. Controls capacity and parameter count (typically 8–64).' },
    { term: 'Alpha (α)', definition: 'Scaling factor; the update is multiplied by α/r. Common choices: α = r or α = 2r.' },
    { term: 'Target modules', definition: 'Which linear layers get adapters: attention projections (q/k/v/o) and often MLP projections (gate/up/down). "all-linear" targets them all.' },
    { term: 'QLoRA', definition: 'LoRA on a base loaded in 4-bit NF4 with double quantisation; adapters and computation stay in bf16, plus paged optimisers.' },
    { term: 'NF4', definition: '4-bit NormalFloat: a 4-bit data type whose levels are spaced for normally distributed weights.' },
    { term: 'PEFT', definition: 'Hugging Face library for parameter-efficient fine-tuning (LoRA, DoRA, IA3 ...), integrated with transformers and TRL.' },
    { term: 'Gradient checkpointing', definition: 'Recompute activations during the backward pass instead of storing them: less memory, ~20–30% slower.' },
  ],
  concept: {
    analogy:
      'Imagine a huge, expensive encyclopedia (the base model) that you are not allowed to edit. Instead of reprinting it, you stick a thin set of sticky notes (the adapter) onto certain pages that say "when you read this, also add this small correction". The encyclopedia stays the same; the sticky notes change how it reads. QLoRA goes one step further: it photocopies the encyclopedia in a compact, slightly blurry print (4-bit) so it fits on a smaller desk, and the sticky notes stay in full colour.',
    plain:
      'Instead of updating billions of weights, LoRA adds two tiny matrices next to selected layers and trains only those. Because the change you need for a narrow task is "simple", a low-rank update is enough. You save memory (no gradients or optimiser state for the base), training is faster, and the result is a file of a few dozen megabytes you can swap in and out. QLoRA stores the frozen base in 4-bit to cut memory again by about 4×.',
    precise:
      'For a frozen linear layer h = W₀x with W₀ ∈ ℝ^{d×k}, LoRA learns h = W₀x + (α/r)·B A x with A ∈ ℝ^{r×k} (random init), B ∈ ℝ^{d×r} (zero init, so training starts exactly at the base model). Trainable parameters per layer: r(d+k) instead of dk. After training, ΔW = (α/r)BA can be merged into W₀ for zero-overhead inference. **QLoRA** (Dettmers et al., 2023) quantises W₀ to NF4 with block-wise scales (double-quantised), dequantises on the fly to the bf16 compute dtype in each forward pass, back-propagates through the frozen quantised weights into the bf16 adapters, and uses paged AdamW to survive memory spikes.',
    internals: [
      {
        heading: '1. The parameter arithmetic',
        body:
          'One 4096×4096 projection has 16.8M weights. LoRA with r=16 adds 16×(4096+4096) = **131k** trainable parameters (0.78%). Across all linear layers of a Llama-3.1-8B model, r=16 is ~42M trainable parameters, about 0.5% of the model. The adapter file in bf16 is ~84 MB instead of a 16 GB checkpoint.',
      },
      {
        heading: '2. Rank, alpha, targets, dropout',
        body:
          '| Knob | Typical | Effect |\n|---|---|---|\n| `r` | 8–32 (narrow), 64+ (harder) | Capacity; higher r costs memory, can overfit small data |\n| `lora_alpha` | r or 2r | Effective LR multiplier α/r; if you double r keep α/r constant or retune LR |\n| `target_modules` | `"all-linear"` | Attention + MLP usually beats attention-only |\n| `lora_dropout` | 0–0.1 | Regularisation for small datasets |\n| `use_rslora` | optional | Scales by α/√r so high ranks train stably |\n| Precision | bf16 compute | fp16 needs loss scaling; avoid fp32 (slow) |\n| Quant type | `nf4` + double quant | Default QLoRA recipe |',
      },
      {
        heading: '3. Where the memory goes',
        body:
          '| Component | Full FT | LoRA (bf16 base) | QLoRA (4-bit base) |\n|---|---|---|---|\n| Base weights | 2 B/param | 2 B/param | ~0.5–0.55 B/param |\n| Grads + Adam + master | ~14 B/param | ~16 B × *trainable* only | same |\n| Activations | batch × seq × hidden × layers | same | same |\n| **8B model, seq 2048, batch 4, grad ckpt** | **~125 GB** | **~22 GB** | **~11 GB** |\n\nActivations and the fp32 logits tensor (batch × seq × vocab) often dominate once weights are 4-bit, so sequence length and batch size are your main levers.',
      },
      {
        heading: '4. Adapters vs full fine-tuning',
        body:
          'LoRA matches full fine-tuning on most narrow instruction/format tasks, trains on one GPU, and "forgets less" because the base is untouched. Full FT still wins when the shift is large (new language, continued pretraining on a big domain corpus) or when you have abundant data and compute. Adapters also enable **multi-tenant serving**: one base model on a GPU, many customer-specific adapters swapped per request (M13.9).',
      },
      {
        heading: '5. Variants you may hear about',
        body:
          '**DoRA** decomposes weights into magnitude and direction and adapts the direction with LoRA (`use_dora=True` in PEFT). **rsLoRA** changes the scaling to α/√r. **LoftQ/PiSSA** initialise adapters smarter for quantised bases. They are incremental: get a plain LoRA/QLoRA baseline first.',
      },
    ],
  },
  animations: [
    {
      title: 'A forward pass through a LoRA layer',
      nodes: [
        { id: 'x', label: 'Input x', sub: 'hidden state (4096)', icon: 'code' },
        { id: 'w', label: 'Frozen W₀', sub: '4096×4096, 4-bit in QLoRA', icon: 'shield' },
        { id: 'a', label: 'A (r×4096)', sub: 'trainable', icon: 'tool' },
        { id: 'b', label: 'B (4096×r)', sub: 'trainable, init 0', icon: 'tool' },
        { id: 'sum', label: 'h = W₀x + (α/r)BAx', icon: 'brain' },
      ],
      steps: [
        { from: 'x', to: 'w', label: 'Main path', detail: 'x goes through the frozen base weight. In QLoRA the 4-bit NF4 block is dequantised to bf16 on the fly for this matmul.' },
        { from: 'x', to: 'a', label: 'Side path: project down', detail: 'A squeezes the 4096-dim input to r (e.g. 16) dimensions. Dropout is applied to x on this path only.' },
        { from: 'a', to: 'b', label: 'Project back up', detail: 'B maps the r-dim vector back to 4096 dims. Because B starts at zero, the side path outputs exactly 0 at step 0: training begins from the base model.' },
        { from: 'b', to: 'sum', label: 'Scale by α/r and add', detail: 'The low-rank correction is scaled and added to the base output. Only A and B receive gradients.' },
        { from: 'w', to: 'sum', label: 'Base output', detail: 'W₀x has no gradient wrt W₀, so there is no optimiser state for 8B parameters: that is where the memory saving comes from.' },
        { from: 'sum', to: 'sum', label: 'After training: merge', detail: 'W = W₀ + (α/r)BA can be folded into the base for zero-latency serving, or kept separate to swap adapters.' },
      ],
    },
    {
      title: 'Planning a QLoRA run on one GPU',
      nodes: [
        { id: 'model', label: 'Pick base', sub: 'e.g. 7–8B instruct', icon: 'llm' },
        { id: 'mem', label: 'Estimate memory', icon: 'chart' },
        { id: 'cfg', label: 'Config file', sub: 'TRL / Axolotl YAML', icon: 'doc' },
        { id: 'gpu', label: 'One GPU', sub: '24 GB', icon: 'server' },
        { id: 'track', label: 'Tracker', sub: 'W&B / MLflow', icon: 'eye' },
      ],
      steps: [
        { from: 'model', to: 'mem', label: '8B params × 0.55 B', detail: '4-bit weights ≈ 4 GB. Adapters + Adam state for 42M params ≈ 0.6 GB. Activations + logits at seq 2048, batch 4 ≈ 6 GB.' },
        { from: 'mem', to: 'cfg', label: '~11 GB → fits 24 GB', detail: 'Leave headroom for CUDA context and fragmentation. If tight: shorter sequences, smaller micro-batch with more accumulation, gradient checkpointing.' },
        { from: 'cfg', to: 'gpu', label: 'Launch the exact config', detail: 'Model id + revision, dataset@version, LoRA r/α/targets, LR, epochs, seed, all in one committed file.' },
        { from: 'gpu', to: 'track', label: 'Log metrics + config', detail: 'Loss curves, peak memory, tokens/sec, dataset version and git commit go to the tracker.' },
        { from: 'track', to: 'cfg', label: 'Compare, change one knob', detail: 'Sweep rank (8 vs 32) or LR, compare held-out scores in the tracker, not from memory.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'LoRA from scratch in 20 lines of PyTorch',
      language: 'python',
      code: `# uv add torch
import torch
from torch import nn

class LoRALinear(nn.Module):
    def __init__(self, base: nn.Linear, r: int = 16, alpha: int = 32, dropout: float = 0.05):
        super().__init__()
        self.base = base
        self.base.weight.requires_grad_(False)
        if self.base.bias is not None:
            self.base.bias.requires_grad_(False)
        self.A = nn.Parameter(torch.empty(r, base.in_features))
        nn.init.kaiming_uniform_(self.A, a=5 ** 0.5)
        self.B = nn.Parameter(torch.zeros(base.out_features, r))  # zero => starts as the base
        self.scale = alpha / r
        self.drop = nn.Dropout(dropout)

    def forward(self, x):
        return self.base(x) + (self.drop(x) @ self.A.T @ self.B.T) * self.scale

    @torch.no_grad()
    def merge(self) -> nn.Linear:
        self.base.weight += (self.B @ self.A) * self.scale
        return self.base

base = nn.Linear(4096, 4096)
lora = LoRALinear(base, r=16, alpha=32).eval()
x = torch.randn(2, 4096)
print("max diff at init:", (lora(x) - base(x)).abs().max().item())

total = sum(p.numel() for p in lora.parameters())
trainable = sum(p.numel() for p in lora.parameters() if p.requires_grad)
print(f"total {total:,} trainable {trainable:,} ({100 * trainable / total:.2f}%)")`,
      explanation:
        'This is the whole idea. `B` is zero-initialised so the model is unchanged at step 0; only `A` and `B` get gradients; and `merge()` folds the update into the base weight for serving. PEFT does exactly this for every targeted layer, plus bookkeeping for saving, loading and multiple adapters.',
      output: 'max diff at init: 0.0\ntotal 16,912,384 trainable 131,072 (0.78%)',
    },
    {
      title: 'Estimate GPU memory before renting hardware',
      language: 'python',
      code: `GB = 1024 ** 3

def estimate(n_params, mode, trainable=41_943_040, layers=32, hidden=4096,
             vocab=128_256, seq=2048, batch=4, grad_ckpt=True):
    if mode == "full":
        weights = n_params * 2                 # bf16
        state = n_params * 14                  # grads 2 + Adam m,v 8 + fp32 master 4
    else:
        weights = n_params * (2 if mode == "lora" else 0.55)   # qlora: NF4 + scales
        state = trainable * 16                 # only adapters get grads/optimizer state
    acts = layers * seq * batch * hidden * (2 if grad_ckpt else 34)
    logits = batch * seq * vocab * 4           # fp32 logits for the loss
    parts = [weights, state, acts + logits]
    return [round(p / GB, 1) for p in parts] + [round(sum(parts) / GB, 1)]

for mode in ["full", "lora", "qlora"]:
    w, s, a, total = estimate(8.03e9, mode)   # Llama-3.1-8B shape
    print(f"{mode:5}  weights {w:5} GB  train-state {s:5} GB  acts {a} GB  -> ~{total} GB")`,
      explanation:
        'A rough model is enough to choose hardware: full FT of an 8B model needs a multi-GPU node; LoRA fits an 80 GB card comfortably and a 24 GB card if you shrink sequence/batch; QLoRA fits a 16–24 GB card. Then verify with `torch.cuda.max_memory_allocated()` on a few real steps, because kernels, fragmentation and the CUDA context add overhead.',
      output:
        'full   weights  15.0 GB  train-state 104.7 GB  acts 5.9 GB  -> ~125.6 GB\nlora   weights  15.0 GB  train-state   0.6 GB  acts 5.9 GB  -> ~21.5 GB\nqlora  weights   4.1 GB  train-state   0.6 GB  acts 5.9 GB  -> ~10.7 GB',
    },
    {
      title: 'QLoRA with transformers + bitsandbytes + PEFT + TRL',
      language: 'python',
      code: `# uv add "trl>=0.24" "transformers>=4.56" "peft>=0.17" bitsandbytes datasets accelerate torch
import torch
from datasets import load_dataset
from peft import LoraConfig, get_peft_model, prepare_model_for_kbit_training
from transformers import AutoModelForCausalLM, AutoTokenizer, BitsAndBytesConfig
from trl import SFTConfig, SFTTrainer

MODEL = "Qwen/Qwen2.5-7B-Instruct"

bnb = BitsAndBytesConfig(
    load_in_4bit=True,
    bnb_4bit_quant_type="nf4",
    bnb_4bit_use_double_quant=True,
    bnb_4bit_compute_dtype=torch.bfloat16,
)
tok = AutoTokenizer.from_pretrained(MODEL)
model = AutoModelForCausalLM.from_pretrained(MODEL, quantization_config=bnb,
                                             device_map={"": 0}, dtype=torch.bfloat16)
model = prepare_model_for_kbit_training(model, use_gradient_checkpointing=True)
model = get_peft_model(model, LoraConfig(
    r=16, lora_alpha=32, lora_dropout=0.05, target_modules="all-linear",
    task_type="CAUSAL_LM",
))
model.print_trainable_parameters()

data = load_dataset("json", data_files={"train": "data/v1/train.jsonl",
                                        "validation": "data/v1/val.jsonl"})
data = data.remove_columns(["source", "group"])

args = SFTConfig(
    output_dir="runs/triage-qlora-r16",
    num_train_epochs=2,
    per_device_train_batch_size=4,
    gradient_accumulation_steps=4,
    learning_rate=2e-4,
    lr_scheduler_type="cosine",
    warmup_steps=20,
    max_length=1024,
    optim="paged_adamw_8bit",
    gradient_checkpointing=True,
    bf16=True,
    eval_strategy="steps", eval_steps=50,
    save_strategy="steps", save_steps=50,
    load_best_model_at_end=True, metric_for_best_model="eval_loss", greater_is_better=False,
    logging_steps=10,
    report_to="none",
    seed=42,
)
trainer = SFTTrainer(model=model, args=args, train_dataset=data["train"],
                     eval_dataset=data["validation"], processing_class=tok)
trainer.train()
trainer.save_model("adapters/triage-qlora-r16")
print(f"peak GPU memory: {torch.cuda.max_memory_allocated() / 1024**3:.1f} GB")`,
      explanation:
        'The four QLoRA ingredients are all visible: **NF4**, **double quantisation**, **bf16 compute dtype**, and a **paged 8-bit optimiser**. `prepare_model_for_kbit_training` enables gradient checkpointing and casts norms to fp32 for stability. The saved folder contains only `adapter_config.json` and `adapter_model.safetensors` (tens of MB).',
      output: 'trainable params: 40,370,176 || all params: 7,655,986,688 || trainable%: 0.5273\n...\npeak GPU memory: 13.8 GB',
    },
    {
      title: 'The same tune as a rerunnable Axolotl config',
      language: 'yaml',
      code: `# configs/triage-qlora-r16.yml   run with: axolotl train configs/triage-qlora-r16.yml
base_model: Qwen/Qwen2.5-7B-Instruct
load_in_4bit: true
adapter: qlora
lora_r: 16
lora_alpha: 32
lora_dropout: 0.05
lora_target_linear: true

chat_template: tokenizer_default
datasets:
  - path: data/v1/train_messages.jsonl     # {"messages": [...]} rows
    type: chat_template
    field_messages: messages
    roles_to_train: ["assistant"]          # loss on assistant turns only
val_set_size: 0.0
test_datasets:
  - path: data/v1/val_messages.jsonl
    type: chat_template
    field_messages: messages
    split: train

sequence_len: 1024
sample_packing: true
micro_batch_size: 4
gradient_accumulation_steps: 4
num_epochs: 2
learning_rate: 0.0002
lr_scheduler: cosine
warmup_steps: 20
optimizer: paged_adamw_8bit
bf16: auto
gradient_checkpointing: true
evals_per_epoch: 4
saves_per_epoch: 4

output_dir: ./outputs/triage-qlora-r16
wandb_project: ticket-triage
wandb_name: qlora-r16-lr2e-4-data1.0.0
seed: 42`,
      explanation:
        'A config file is the reproducibility contract: anyone can rerun `axolotl train` and get the same run. Axolotl and **Unsloth** wrap the same PEFT/TRL ideas; Unsloth adds hand-written kernels that make single-GPU LoRA/QLoRA noticeably faster and lighter. Pin the base model revision and library versions alongside the config.',
    },
    {
      title: 'Managed fine-tuning (OpenAI) for comparison',
      language: 'python',
      code: `# uv add openai   |  each line of train.jsonl: {"messages": [{"role": ...}, ...]}
from openai import OpenAI

client = OpenAI()
train = client.files.create(file=open("data/v1/train_openai.jsonl", "rb"), purpose="fine-tune")
val = client.files.create(file=open("data/v1/val_openai.jsonl", "rb"), purpose="fine-tune")

job = client.fine_tuning.jobs.create(
    model="gpt-4.1-mini-2025-04-14",
    training_file=train.id,
    validation_file=val.id,
    suffix="triage-v1",
    method={"type": "supervised", "supervised": {"hyperparameters": {"n_epochs": 2}}},
)
print(job.id, job.status)
# later: client.fine_tuning.jobs.retrieve(job.id).fine_tuned_model -> "ft:gpt-4.1-mini-...:triage-v1:..."`,
      explanation:
        'Managed services remove GPU and serving work, but you choose from the provider\'s list of base models, pay their per-token pricing for the tuned model, and **cannot download the weights**. DIY LoRA on an open-weight model gives you portable weights, self-hosting and full control, at the cost of owning the infrastructure.',
      output: 'ftjob-abc123 validating_files',
    },
  ],
  gotchas: [
    { title: 'Changing r without touching alpha/LR', body: 'The update is scaled by α/r. Doubling r with fixed α halves the effective step size. Keep α/r fixed (e.g. α = 2r) or retune the learning rate.' },
    { title: 'Attention-only targets', body: 'Older tutorials target only `q_proj`/`v_proj`. Targeting all linear layers (incl. MLP) usually gives clearly better results for a small extra cost.' },
    { title: 'Merging into a 4-bit base', body: 'Merging a QLoRA adapter into quantised weights loses precision. Load the base in bf16, merge there, then quantise the merged model for serving if needed.' },
    { title: 'fp16 on newer models', body: 'Many modern models were trained in bf16 and overflow in fp16. Use bf16 compute where the GPU supports it (Ampere and newer).' },
    { title: 'Estimating only weights', body: 'At long sequence lengths, activations and the fp32 logits tensor (batch × seq × vocab) can exceed the 4-bit weights. Use gradient checkpointing and moderate micro-batches.' },
    { title: 'Un-pinned versions', body: 'A rerun six months later with newer transformers/TRL/PEFT can behave differently. Pin library versions and the model revision hash in the config.' },
  ],
  productionReality:
    '**Typical failures:** OOM at the first eval because eval batch size defaults higher; a run that "trains" but the adapter has no effect (wrong `target_modules` names for that architecture, check `print_trainable_parameters()`); QLoRA runs that are slower than expected (dequantisation overhead; Unsloth helps); results that cannot be reproduced because the base model on the Hub was updated.\n\n**Diagnose by** logging peak memory and tokens/sec per run, printing trainable modules, pinning `revision=` for the base, and comparing every run in a tracker against the same held-out score.',
  tradeoffs: [
    { option: 'LoRA (bf16 base)', pros: 'Fast steps, simple, best quality per GPU-hour', cons: 'Needs ~2 B/param for the base', useWhen: 'Model fits in bf16 on your GPU' },
    { option: 'QLoRA (4-bit base)', pros: '~4× less base memory, 7–8B on 16–24 GB', cons: 'Slower steps, slight quality risk, merge needs care', useWhen: 'GPU memory is the constraint' },
    { option: 'Full fine-tuning', pros: 'Highest ceiling, big domain shifts', cons: '~16 B/param + activations, full-size checkpoints', useWhen: 'Large data and multi-GPU budget' },
    { option: 'Managed fine-tuning', pros: 'No infra, quick start, hosted serving', cons: 'Limited base models, no weights, vendor pricing/lock-in', useWhen: 'You already use that provider and do not need weights' },
  ],
  interview: [
    { level: 'basic', q: 'Explain LoRA in one minute.', a: 'LoRA freezes the pretrained weights and, for selected linear layers, learns a low-rank update ΔW = B·A where A is r×k and B is d×r with r small (say 16). The layer computes W₀x + (α/r)·BAx. B starts at zero so training starts from the base model. You train well under 1–2% of the parameters, need no optimiser state for the base, get adapter files of tens of MB, and can merge ΔW into W₀ after training for zero inference overhead.' },
    { level: 'basic', q: 'What does QLoRA add on top of LoRA?', a: 'It stores the frozen base model in 4-bit NF4 with double-quantised scales, dequantises on the fly to a bf16 compute dtype, trains bf16 LoRA adapters through those frozen weights, and uses paged optimisers to absorb memory spikes. The result is roughly 4× less memory for the base, so a 7–8B model can be tuned on a single 16–24 GB GPU with little quality loss.' },
    { level: 'basic', q: 'What are rank and alpha?', a: 'Rank r is the inner dimension of the adapter: its capacity and parameter count. Alpha is a scaling factor; the update is multiplied by α/r, which acts like a learning-rate multiplier. Common settings are r=8–32 with α=r or 2r. If you change r, keep α/r constant or retune LR. rsLoRA scales by α/√r for stability at higher ranks.' },
    { level: 'intermediate', q: 'Which modules would you target, and why?', a: 'By default all linear layers: q, k, v, o in attention and gate, up, down in the MLP (`target_modules="all-linear"` in PEFT). Research and practice show MLP layers matter for many tasks, and the extra parameter cost is small. Attention-only is a legacy default that usually underperforms. I verify the module names for the architecture with `print_trainable_parameters()`.' },
    { level: 'intermediate', q: 'Estimate the GPU memory to QLoRA-tune an 8B model.', a: 'Weights: 8B × ~0.55 bytes ≈ 4.5 GB in NF4. Adapters at r=16 on all linear layers ≈ 42M params; with grads and Adam ≈ 16 bytes each ≈ 0.7 GB. Activations with gradient checkpointing scale with batch × seq × hidden × layers, plus the fp32 logits tensor batch × seq × vocab × 4 bytes: at seq 2048, batch 4, roughly 6 GB. Total ~11–14 GB, so a 24 GB GPU is comfortable; full fine-tuning would need ~125 GB+.' },
    { level: 'intermediate', q: 'LoRA or full fine-tuning for a narrow JSON-extraction task on a 7B model?', a: 'LoRA (or QLoRA if memory-bound). For narrow behaviour tasks it typically matches full FT, trains on one GPU, forgets less, produces a small swappable artefact and allows multi-adapter serving. I would only try full FT if a well-tuned LoRA plateaued below the target on the held-out set.' },
    { level: 'intermediate', q: 'How do you make a fine-tuning run reproducible?', a: 'A committed config file (TRL script args or Axolotl YAML) with the base model id **and revision**, dataset version and hash, all hyperparameters and the seed; pinned library versions (lockfile or container image); the git commit; and a tracker run (W&B/MLflow) that stores config, curves, peak memory and eval results. Another engineer should be able to rerun it and get the same numbers within seed noise.' },
    { level: 'advanced', q: 'Your LoRA run finishes but the tuned model behaves exactly like the base. What happened?', a: 'Likely causes: (1) wrong `target_modules` names so no adapters were inserted (trainable params ~0); (2) evaluating the base model instead of loading the adapter (forgot `PeftModel.from_pretrained` or loaded the wrong path); (3) learning rate far too low or α/r tiny; (4) all labels masked so the loss was zero; (5) the adapter was saved before training or a merge was done into a throwaway copy. Check trainable params, loss curve, and diff outputs with `model.disable_adapter()`.' },
    { level: 'advanced', q: 'When would you choose a managed fine-tuning service over DIY LoRA?', a: 'When the team already relies on that provider, the base models offered are good enough, data can leave your environment under its terms, and you do not need the weights. You trade control and portability for speed and zero infrastructure. I choose DIY when I need an open-weight model I can self-host (cost at volume, latency, data residency), multi-adapter serving, or the ability to move providers.' },
    { level: 'advanced', q: 'How does QLoRA back-propagate through 4-bit weights if they are frozen?', a: 'Gradients do not need to update the base weights, but they must flow *through* them to reach earlier layers\' adapters. In each forward pass the NF4 blocks are dequantised to bf16 and used in the matmul; in the backward pass the same dequantised weights compute the gradient with respect to the layer input. Only the bf16 adapter parameters accumulate gradients and optimiser state.' },
  ],
  quiz: [
    { q: 'LoRA with r=8 on a 4096×4096 layer adds how many trainable parameters?', options: ['8', '32,768', '65,536', '16,777,216'], answer: 2, explain: 'r(d + k) = 8 × (4096 + 4096) = 65,536.' },
    { q: 'Why is B initialised to zero?', options: ['To save memory', 'So the adapted model equals the base model at the start of training', 'Because A is frozen', 'To enable 4-bit quantisation'], answer: 1, explain: 'BA = 0 at step 0, so training starts from the exact base behaviour.' },
    { q: 'Which is NOT part of the QLoRA recipe?', options: ['NF4 quantisation', 'Double quantisation of scales', 'Paged optimisers', 'Training the base weights in 4-bit'], answer: 3, explain: 'The 4-bit base stays frozen; only bf16 adapters are trained.' },
    { q: 'You double r from 16 to 32 and keep lora_alpha=32. What happens to the update scale?', options: ['Doubles', 'Halves', 'Unchanged', 'Becomes zero'], answer: 1, explain: 'α/r goes from 2 to 1.' },
    { q: 'A key limitation of most managed fine-tuning services?', options: ['They cannot train on JSONL', 'You usually cannot download the tuned weights', 'They only support full fine-tuning', 'They require your own GPU'], answer: 1, explain: 'The model stays on the provider; you call it by ID.' },
    { q: 'At long sequence lengths with a 4-bit base, what often dominates memory?', options: ['Adapter weights', 'Activations and logits', 'Tokenizer', 'Optimizer state for the base'], answer: 1, explain: 'Activations scale with batch × seq and logits with batch × seq × vocab.' },
  ],
  cheatsheet: [
    { k: 'LoRA', v: 'h = W₀x + (α/r)·B·A·x, W₀ frozen, B init 0' },
    { k: 'Params', v: 'r × (d_in + d_out) per targeted layer' },
    { k: 'Defaults', v: 'r 16, α 32, dropout 0.05, target_modules="all-linear", LR 2e-4' },
    { k: 'QLoRA', v: 'nf4 + double quant + bf16 compute + paged_adamw_8bit' },
    { k: 'Memory', v: 'full ~16 B/param · LoRA ~2 B/param · QLoRA ~0.55 B/param (+ activations)' },
    { k: 'Activations', v: 'scale with batch × seq; logits = batch × seq × vocab × 4 B' },
    { k: 'PEFT', v: 'get_peft_model(model, LoraConfig(...)); print_trainable_parameters()' },
    { k: 'Tooling', v: 'TRL SFTTrainer · Unsloth (fast kernels) · Axolotl (YAML) · `axolotl train cfg.yml`' },
    { k: 'Repro', v: 'config + model revision + dataset@version + pinned libs + seed + tracker' },
    { k: 'Managed', v: 'no infra, limited bases, no weights; DIY = portable weights' },
  ],
  commonWrongAnswers: [
    { wrong: '"QLoRA trains a 4-bit model."', right: 'The 4-bit base is frozen; trainable adapters and compute are in bf16.' },
    { wrong: '"Higher rank is always better."', right: 'Higher rank adds capacity and overfitting risk; narrow tasks often work at r=8–32.' },
    { wrong: '"LoRA adds inference latency forever."', right: 'Merged adapters add zero overhead; unmerged adapters add a small cost but allow swapping.' },
  ],
  topicNotes: {
    'LoRA adapters':
      'LoRA freezes the base model and adds trainable low-rank matrices B·A to selected linear layers, so the layer output becomes W₀x + (α/r)·BAx. Only A and B (well under 2% of parameters) are trained; B starts at zero so training begins at the base model, and the update can later be merged into W₀.',
    'QLoRA on a quantized base':
      'QLoRA loads the frozen base in 4-bit NF4 with double quantisation, computes in bf16, and trains bf16 LoRA adapters with a paged optimiser. The same tune fits on a much smaller GPU (7–8B on 16–24 GB) with little quality loss.\n\n```python\nBitsAndBytesConfig(load_in_4bit=True, bnb_4bit_quant_type="nf4",\n                   bnb_4bit_use_double_quant=True, bnb_4bit_compute_dtype=torch.bfloat16)\n```',
    'Rank, alpha & target modules':
      'Rank sets capacity (8–32 for narrow tasks), alpha sets the α/r scale (keep α ≈ r–2r), target modules decide where adapters go (`"all-linear"` usually beats attention-only), dropout regularises small datasets, precision should be bf16, and quantisation type is NF4 with double quant for QLoRA.',
    'Adapters vs full fine-tuning':
      'Adapters: one GPU, MB-sized artefacts, less forgetting, multi-adapter serving, near-full quality on narrow tasks. Full fine-tuning: ~16 bytes/parameter plus activations, full-size checkpoints, but the highest ceiling for large domain shifts. Default to adapters unless they measurably plateau.',
    'PEFT with Unsloth or Axolotl':
      'Both build on PEFT/TRL. **Axolotl** drives the whole run from a YAML file (`axolotl train config.yml`); **Unsloth** offers faster, lighter kernels from Python:\n\n```python\nfrom unsloth import FastLanguageModel\nmodel, tok = FastLanguageModel.from_pretrained("unsloth/Qwen2.5-7B-Instruct-bnb-4bit",\n                                               max_seq_length=2048, load_in_4bit=True)\nmodel = FastLanguageModel.get_peft_model(model, r=16, lora_alpha=16, lora_dropout=0,\n    target_modules=["q_proj","k_proj","v_proj","o_proj","gate_proj","up_proj","down_proj"],\n    use_gradient_checkpointing="unsloth", random_state=3407)\n```\nEither way, commit the config so the run can be repeated exactly.',
    'Estimating GPU memory':
      'Weights = params × bytes (2 for bf16, ~0.55 for NF4). Training state ≈ 16 bytes × trainable params (all params for full FT). Activations grow with batch × seq × hidden × layers, plus fp32 logits batch × seq × vocab × 4 bytes. An 8B model needs ~125 GB for full FT, ~22 GB for LoRA, ~11 GB for QLoRA at seq 2048, batch 4 with gradient checkpointing.',
    'Tracking runs':
      'Log every run with its dataset version, config, base model revision, git commit, curves, peak memory and held-out scores to a tracker (W&B, MLflow), e.g. `SFTConfig(report_to="wandb", run_name="qlora-r16-data1.0.0")`. Then you compare experiments in a table rather than from memory.',
    'DIY vs managed fine-tuning':
      'Managed services (OpenAI, Vertex AI, Bedrock, Together, Fireworks) remove GPU and serving work but limit you to their base models and, for closed models, never give you the weights. DIY LoRA on open weights gives portable adapters, self-hosting and data control at the cost of owning infrastructure. Check which base models are offered and whether you can export the result.',
  },
  videos: [
    { id: 'WWcgHjuKVqA', topic: 'Adapters vs full fine-tuning', note: 'CampusX: transfer learning, freezing layers vs fine-tuning all of them: the intuition behind adapters.' },
    { id: '0PpxZ3kNPWo', topic: 'Adapters vs full fine-tuning', note: 'Vizuara: fine-tuning an LLM by training only selected layers.' },
  ],
  practice: {
    title: 'Rank and quantisation sweep',
    steps: [
      'Run the same SFT task as LoRA r=8, LoRA r=32 and QLoRA r=16 with a fixed seed and dataset version.',
      'Log peak GPU memory (`torch.cuda.max_memory_allocated`), tokens/sec and wall time for each.',
      'Record adapter size on disk and held-out task score.',
      'Compare against your memory estimate and explain any gap.',
      'Commit the winning config as YAML and have a teammate rerun it.',
    ],
    stretch: ['Try `use_dora=True` or `use_rslora=True` on the best config and see whether it moves the held-out score beyond seed noise.'],
  },
};
