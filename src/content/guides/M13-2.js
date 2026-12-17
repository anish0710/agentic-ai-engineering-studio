export default {
  summary:
    'The dataset is the fine-tune. Learn to specify the behaviour first, source and format examples in the base model\'s own chat template, train only on the responses, clean and balance ruthlessly, split without leakage, scrub PII, and version everything so each tuned model can be traced back to exactly what it learned from.',
  difficulty: 'intermediate',
  estMinutes: 110,
  whyInterviewersAsk: [
    'Most failed fine-tunes are data failures, not hyperparameter failures, and experienced interviewers know it.',
    'Chat-template mismatches and train/test leakage are classic "silent" bugs that separate practitioners from tutorial-followers.',
    'Questions about synthetic data quality, PII and licensing test judgement and responsibility, not just coding.',
    'Explaining loss masking shows you understand what the model actually learns from each example.',
  ],
  keyTerms: [
    { term: 'Behaviour specification', definition: 'A written document describing the desired output for every case type, used to check each example consistently.' },
    { term: 'Chat template', definition: 'The exact text format (special tokens, role markers) a chat model was trained with, e.g. `<|im_start|>user ... <|im_end|>` for Qwen. Stored in the tokenizer as a Jinja template.' },
    { term: 'Loss masking', definition: 'Setting the label of prompt tokens to -100 so cross-entropy is computed only on the assistant\'s response tokens.' },
    { term: 'Prompt-completion format', definition: 'A dataset row with separate `prompt` and `completion` fields; TRL trains on the completion only by default.' },
    { term: 'Near-duplicate', definition: 'Two examples that differ only trivially (whitespace, names, a word or two). Detected with normalised hashing or MinHash.' },
    { term: 'Leakage', definition: 'When test examples (or near-copies) appear in training, inflating scores and hiding real performance.' },
    { term: 'Group split', definition: 'Splitting by a group key (customer, thread, template, near-dup cluster) so related examples land in the same split.' },
    { term: 'Dataset card / manifest', definition: 'A versioned record of sources, filters, counts, hashes and licences for a dataset release.' },
  ],
  concept: {
    analogy:
      'Fine-tuning is like training an apprentice purely by showing them finished work. If the examples are sloppy, contradictory, or all of the easy kind, the apprentice learns exactly that. If you hand them the exam paper as part of the practice set (leakage), their exam score says nothing. And if you show the examples in a different handwriting than the one they will read at work (template mismatch), they get confused on day one.',
    plain:
      'You first write down what "good" looks like. Then you collect examples from real logs, experts or a filtered synthetic generator, format each one in the model\'s native chat format, and tell the trainer to learn only from the answers. You clean out duplicates and wrong labels, make sure hard cases are well represented, split into train/validation/test so nothing leaks, remove personal or licensed data, and save a versioned snapshot.',
    precise:
      'An SFT dataset is a set of token sequences x = (prompt, response) rendered with the base model\'s chat template. Training minimises the mean cross-entropy over response positions only: L = -(1/|R|) Σ_{t∈R} log p_θ(x_t | x_<t), where prompt positions are masked (label = -100). Quality dimensions are **correctness** (matches spec), **consistency** (same input class → same output convention), **coverage** (edge cases represented in proportion to their importance), **independence** (no near-duplicates across splits) and **provenance** (traceable source, licence and PII status).',
    internals: [
      {
        heading: '1. Start with a spec, not a spreadsheet',
        body:
          'A one-page spec lists the output schema, the rules for each field, tie-breakers and 3–5 worked edge cases. Example for ticket triage:\n\n- `priority=p1` only for outage, data loss or security incident, *even if the customer is angry*.\n- `needs_human=true` for refunds above $500, legal threats, or account deletion.\n- Unknown product → `category="other"`, never guess.\n\nEvery example is reviewed against this spec. Disagreement between two reviewers on the same example means the spec needs fixing, not the model.',
      },
      {
        heading: '2. Sources and their biases',
        body:
          '| Source | Strength | Bias / risk |\n|---|---|---|\n| Production logs + corrected outputs | Real distribution | Over-represents easy common cases; contains PII; past model mistakes |\n| Expert-written demonstrations | Highest quality, follows spec | Expensive; experts write "textbook" inputs unlike real users |\n| Synthetic (LLM-generated) | Cheap, can target edge cases | Repetitive phrasing, teacher mistakes, low diversity, ToS limits |\n\nA healthy mix: real inputs, expert-corrected outputs, plus filtered synthetic examples for rare edge cases.',
      },
      {
        heading: '3. What the template actually looks like',
        body:
          'Every chat model was trained with a specific template. Qwen2.5 renders a conversation like this:\n\n```text\n<|im_start|>system\nYou triage support tickets.<|im_end|>\n<|im_start|>user\nCheckout is down for all users!<|im_end|>\n<|im_start|>assistant\n{"category": "bug", "priority": "p1", "needs_human": true}<|im_end|>\n```\n\nLlama 3 uses `<|start_header_id|>user<|end_header_id|>` and `<|eot_id|>`. Never hand-write these strings: store examples as `messages` and let `tokenizer.apply_chat_template` render them, so training and serving use the same code path.',
      },
      {
        heading: '4. Why mask the prompt',
        body:
          'Without masking, the model spends capacity learning to reproduce your long system prompt and user inputs, which inflates loss improvements and can make it parrot prompts. With masking, gradients come only from the response tokens. In TRL: use a **prompt-completion** dataset (completion-only loss is the default), or for multi-turn `messages` data set `assistant_only_loss=True` with a template that supports generation markers.',
      },
      {
        heading: '5. Leakage is subtle',
        body:
          'Random row splits leak when the same customer, ticket thread, template or synthetic seed appears many times. Cluster near-duplicates first (MinHash/embeddings), then split **by cluster or group id**. Freeze the test set early and never look at it while editing prompts or data.',
      },
    ],
  },
  animations: [
    {
      title: 'From raw logs to a versioned training set',
      nodes: [
        { id: 'spec', label: 'Spec', sub: 'rules + edge cases', icon: 'doc' },
        { id: 'src', label: 'Sources', sub: 'logs, experts, synthetic', icon: 'db' },
        { id: 'clean', label: 'Clean & dedupe', sub: 'PII, near-dups', icon: 'shield' },
        { id: 'fmt', label: 'Format', sub: 'chat template', icon: 'code' },
        { id: 'split', label: 'Group split', sub: 'train / val / test', icon: 'chart' },
        { id: 'ver', label: 'Version', sub: 'hash + manifest', icon: 'git' },
      ],
      steps: [
        { from: 'spec', to: 'src', label: 'Define what good means', detail: 'The spec decides the schema and edge-case rules, so every example from every source can be checked against the same standard.' },
        { from: 'src', to: 'clean', label: 'Pull 5,000 candidates', detail: 'Real tickets with expert-corrected labels plus 800 synthetic edge cases. Each row keeps a `source` field for later bias analysis.' },
        { from: 'clean', to: 'clean', label: 'Drop 40%', detail: 'Exact and near-duplicates (MinHash ≥ 0.85), contradictory labels, truncated outputs, repeated synthetic phrasing, and examples that violate the spec. Emails and phone numbers are redacted.' },
        { from: 'clean', to: 'fmt', label: 'Render with the base template', detail: 'Rows become prompt/completion messages. The trainer applies the tokenizer\'s own chat template and masks the prompt from the loss.' },
        { from: 'fmt', to: 'split', label: 'Split by cluster', detail: 'Near-duplicate clusters and customers are kept on one side of the split; edge cases are stratified so the test set has them too.' },
        { from: 'split', to: 'ver', label: 'Freeze v1.0.0', detail: 'Write files, a manifest with counts and SHA-256 hashes, and tag the release. The training config references this exact version.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'See the chat template and build a response-only label mask',
      language: 'python',
      code: `# uv add "transformers>=4.56" torch
from transformers import AutoTokenizer

tok = AutoTokenizer.from_pretrained("Qwen/Qwen2.5-1.5B-Instruct")

prompt_msgs = [
    {"role": "system", "content": "You triage support tickets. Reply with JSON only."},
    {"role": "user", "content": "Checkout is down for all users!"},
]
answer = '{"category": "bug", "priority": "p1", "needs_human": true}'
full_msgs = prompt_msgs + [{"role": "assistant", "content": answer}]

prompt_text = tok.apply_chat_template(prompt_msgs, tokenize=False, add_generation_prompt=True)
full_text = tok.apply_chat_template(full_msgs, tokenize=False)
print(full_text)

prompt_ids = tok(prompt_text, add_special_tokens=False)["input_ids"]
full_ids = tok(full_text, add_special_tokens=False)["input_ids"]
assert full_ids[: len(prompt_ids)] == prompt_ids, "template prefix mismatch"

labels = [-100] * len(prompt_ids) + full_ids[len(prompt_ids):]
trained = [t for t, l in zip(full_ids, labels) if l != -100]
print("total tokens:", len(full_ids), "trained tokens:", len(trained))
print("trained text:", repr(tok.decode(trained)))`,
      explanation:
        'This is what TRL does for you under the hood. Prompt tokens get label **-100**, which PyTorch cross-entropy ignores, so only the assistant answer (plus its end-of-turn token, so the model learns to stop) contributes to the loss. The `assert` catches templates where the generation prompt is not a clean prefix of the full conversation.',
      output:
        '<|im_start|>system\nYou triage support tickets. Reply with JSON only.<|im_end|>\n<|im_start|>user\nCheckout is down for all users!<|im_end|>\n<|im_start|>assistant\n{"category": "bug", "priority": "p1", "needs_human": true}<|im_end|>\n\ntotal tokens: 52 trained tokens: 22\ntrained text: \'{"category": "bug", "priority": "p1", "needs_human": true}<|im_end|>\\n\'',
    },
    {
      title: 'Write the dataset in TRL\'s conversational prompt-completion format',
      language: 'python',
      code: `# uv add datasets
import json
from datasets import Dataset

SYSTEM = "You triage support tickets. Reply with JSON only."

def to_row(ticket: str, label: dict, source: str, group: str) -> dict:
    return {
        "prompt": [
            {"role": "system", "content": SYSTEM},
            {"role": "user", "content": ticket},
        ],
        "completion": [
            {"role": "assistant", "content": json.dumps(label, separators=(", ", ": "))},
        ],
        "source": source,   # logs | expert | synthetic
        "group": group,     # customer id or near-dup cluster id, used for splitting
    }

rows = [
    to_row("Checkout is down for all users!", {"category": "bug", "priority": "p1", "needs_human": True}, "logs", "cust_812"),
    to_row("How do I export invoices as CSV?", {"category": "how_to", "priority": "p3", "needs_human": False}, "expert", "cust_102"),
]
ds = Dataset.from_list(rows)
ds.to_json("data/raw.jsonl")
print(ds)`,
      explanation:
        'Keep examples as **messages**, never pre-rendered strings, so the tokenizer\'s template is applied at train time and again at serve time. With `prompt`/`completion` columns, TRL\'s `SFTTrainer` computes loss on the completion only by default (`completion_only_loss`). Extra columns such as `source` and `group` are for auditing and splitting; drop them before training if your TRL version complains.',
      output: "Dataset({\n    features: ['prompt', 'completion', 'source', 'group'],\n    num_rows: 2\n})",
    },
    {
      title: 'Clean, dedupe, redact and split without leakage',
      language: 'python',
      code: `# uv add datasets datasketch scikit-learn
import hashlib, json, re
from collections import Counter
from datasets import load_dataset
from datasketch import MinHash, MinHashLSH
from sklearn.model_selection import GroupShuffleSplit

ds = load_dataset("json", data_files="data/raw.jsonl", split="train")

EMAIL = re.compile(r"[\\w.+-]+@[\\w-]+\\.[\\w.]+")
PHONE = re.compile(r"\\+?\\d[\\d\\s().-]{8,}\\d")

def redact(text: str) -> str:
    return PHONE.sub("<PHONE>", EMAIL.sub("<EMAIL>", text))

def clean(row):
    row["prompt"][-1]["content"] = redact(row["prompt"][-1]["content"])
    return row

def valid(row) -> bool:
    out = row["completion"][0]["content"]
    try:
        label = json.loads(out)  # drops truncated / malformed targets
    except json.JSONDecodeError:
        return False
    return label.get("priority") in {"p1", "p2", "p3"}

ds = ds.map(clean).filter(valid)

# Near-duplicate clustering on the user message
def minhash(text: str) -> MinHash:
    m = MinHash(num_perm=128)
    words = text.lower().split()
    for shingle in zip(words, words[1:], words[2:]):
        m.update(" ".join(shingle).encode())
    return m

lsh = MinHashLSH(threshold=0.85, num_perm=128)
cluster = {}
for i, row in enumerate(ds):
    m = minhash(row["prompt"][-1]["content"])
    hits = lsh.query(m)
    cluster[i] = cluster[hits[0]] if hits else i
    lsh.insert(i, m)

keep = sorted({c for c in cluster.values()})  # one representative per cluster
ds = ds.select(keep)
print("after dedupe:", len(ds), Counter(json.loads(r["completion"][0]["content"])["priority"] for r in ds))

# Group-aware split: no customer appears in two splits
gss = GroupShuffleSplit(n_splits=1, test_size=0.2, random_state=42)
train_idx, hold_idx = next(gss.split(range(len(ds)), groups=ds["group"]))
hold = ds.select(hold_idx)
gss2 = GroupShuffleSplit(n_splits=1, test_size=0.5, random_state=42)
val_idx, test_idx = next(gss2.split(range(len(hold)), groups=hold["group"]))

splits = {"train": ds.select(train_idx), "val": hold.select(val_idx), "test": hold.select(test_idx)}
assert not set(splits["train"]["group"]) & set(splits["test"]["group"]), "group leak!"
for name, part in splits.items():
    part.to_json(f"data/v1/{name}.jsonl")
    print(name, len(part), hashlib.sha256(open(f"data/v1/{name}.jsonl", "rb").read()).hexdigest()[:12])`,
      explanation:
        'Order matters: **redact → validate → dedupe → split**. Dedupe keeps one representative per MinHash cluster (trigram shingles, Jaccard ≈ 0.85). The split is by `group`, so near-identical tickets from one customer cannot be in both train and test. The printed hashes go into the dataset manifest. In production use a proper PII tool such as Microsoft Presidio; the regexes here only illustrate the step.',
      output: "after dedupe: 2964 Counter({'p3': 1710, 'p2': 902, 'p1': 352})\ntrain 2371 4be1f09a7c21\nval 297 9a0d3e11b6f4\ntest 296 c71e2a5d0b88",
    },
    {
      title: 'A dataset manifest you commit next to the training config',
      language: 'yaml',
      code: `# data/v1/MANIFEST.yaml
dataset: ticket-triage
version: 1.0.0
created: 2026-11-04
spec: docs/triage-spec-v3.md
sources: {logs: 2210, expert: 412, synthetic: 342}
filters: [pii_redaction, json_valid, minhash_dedupe@0.85, spec_review]
split: {method: GroupShuffleSplit, group_key: customer_id, seed: 42}
counts: {train: 2371, val: 297, test: 296}
label_balance_train: {p1: 0.12, p2: 0.30, p3: 0.58}
sha256: {train: 4be1f09a7c21, val: 9a0d3e11b6f4, test: c71e2a5d0b88}
licence: internal support data, customer ToS section 7 permits model improvement
teacher_models: [gpt-4.1 for synthetic edge cases, outputs reviewed by humans]`,
      explanation:
        'Commit the manifest (and the data via DVC, Git LFS or a Hugging Face dataset revision). The training config references `ticket-triage@1.0.0`, so every adapter can be traced back to exactly what it learned from.',
    },
  ],
  gotchas: [
    { title: 'Hand-written templates', body: 'Formatting examples as `"### Instruction: ... ### Response:"` for a model trained with ChatML works badly and creates a serving mismatch. Always use `apply_chat_template` from the base model\'s tokenizer.' },
    { title: 'Training on the prompt', body: 'Without loss masking the model learns to reproduce system prompts and user text. With a 1,800-token prompt and 20-token answer, 99% of the gradient is on the wrong tokens.' },
    { title: 'Synthetic sameness', body: 'LLM-generated examples often start with the same phrase and share structure. The model learns the phrasing. Dedupe synthetic data aggressively and vary seeds, personas and lengths.' },
    { title: 'Random row splits', body: 'Ten tickets from the same outage split randomly put nine in train and one in test: an inflated test score. Split by group or near-dup cluster.' },
    { title: 'Missing EOS', body: 'If the end-of-turn token is not in the trained labels, the tuned model does not learn to stop and rambles until max tokens.' },
    { title: 'Peeking at the test set', body: 'Fixing data by looking at test failures turns the test set into a training signal. Use the validation set for iteration and keep the test set frozen.' },
  ],
  productionReality:
    '**Symptoms of data problems:** the tuned model is confidently wrong in a consistent way (a bad labelling convention), outputs a phrase that appears in 30% of synthetic examples, never predicts the rare class, or scores 98% offline and 80% in production (leakage or distribution mismatch).\n\n**Diagnose by** slicing eval results by `source`, label and edge-case tag, reading 50 random training rows aloud, checking near-dup overlap between train and test, and comparing the input length/topic distribution of the dataset against last week\'s production traffic.',
  tradeoffs: [
    { option: 'Production logs + human correction', pros: 'Matches real traffic', cons: 'PII, skewed to easy cases, copies past mistakes', useWhen: 'You have volume and reviewers' },
    { option: 'Expert demonstrations', pros: 'Spec-perfect labels', cons: 'Slow and expensive; unrealistic inputs', useWhen: 'Small, high-stakes tasks; seed sets' },
    { option: 'Filtered synthetic data', pros: 'Cheap, targets edge cases', cons: 'Low diversity, teacher errors, ToS constraints', useWhen: 'Filling coverage gaps, then human-reviewed' },
  ],
  interview: [
    { level: 'basic', q: 'Why does the chat template matter for fine-tuning?', a: 'The model learned role boundaries through specific special tokens during instruction tuning. If you train with a different format, the model has to relearn structure from your small dataset, quality drops, and at serving time the inference stack applies the real template, so the model sees a format it was not tuned on. I always store examples as messages and render with the base tokenizer\'s `apply_chat_template` for both training and serving.' },
    { level: 'basic', q: 'What is loss masking and why do it?', a: 'Setting the labels of prompt tokens to -100 so cross-entropy is only computed on the assistant\'s response tokens. The goal is to learn the mapping prompt → response, not to model the prompts. In TRL a prompt-completion dataset gets completion-only loss by default; for multi-turn chats `assistant_only_loss=True`.' },
    { level: 'basic', q: 'How many examples do you need for a narrow fine-tune?', a: 'Often a few hundred to a few thousand **clean, representative** examples are enough for a narrow behaviour like a format or classification, especially with LoRA on an instruction-tuned model. Quality, consistency and coverage of edge cases matter more than raw count. I would start with ~500, measure, and add data targeted at the failures I see.' },
    { level: 'intermediate', q: 'Why might 500 clean examples beat 10,000 noisy ones?', a: 'The model fits whatever is in the data, including contradictions and wrong labels. Noisy data teaches inconsistent conventions and wastes capacity on errors; 10,000 examples with 15% label noise contain 1,500 wrong lessons. A narrow task needs consistent signal, which a small, spec-checked set provides. Noise also makes validation loss less informative.' },
    { level: 'intermediate', q: 'How do you prevent train/test leakage?', a: 'Deduplicate exact and near-duplicates (normalised hashes, MinHash or embedding similarity), then split by a **group key**: customer, conversation, document, template, or near-dup cluster, so related examples stay on one side. Freeze the test set early, record its hash, and never iterate on data while looking at test failures. I also check n-gram overlap between train and test as a sanity test.' },
    { level: 'intermediate', q: 'What are the risks of synthetic training data?', a: 'Low diversity (same openings, same structure), copying the teacher\'s mistakes, distribution mismatch with real user inputs, and terms-of-use restrictions on using some providers\' outputs to train competing models. Mitigations: vary seeds and personas, filter with evals and validators, dedupe, human-review a sample, mix with real inputs, and check the provider\'s terms.' },
    { level: 'intermediate', q: 'How do you balance a dataset where 90% of tickets are low priority?', a: 'First, make sure the test set reflects production frequency so metrics are honest. For training, upsample or add targeted examples of the rare, important classes (p1 outages, refunds) so the model does not learn that the easy answer is always right. Track per-class recall, not just accuracy, and include hard negatives: angry but non-urgent tickets labelled p3.' },
    { level: 'advanced', q: 'Your tuned model scores 97% offline but 81% in production. Walk me through debugging.', a: 'Suspect data first. (1) Leakage: near-dup overlap between train and test; re-split by group and re-score. (2) Distribution shift: compare production input lengths, languages and topics to the test set. (3) Template mismatch: confirm serving uses the same tokenizer and chat template; diff a rendered production prompt against a training prompt. (4) Preprocessing drift: PII redaction or truncation applied in training but not in production. (5) Label drift: the spec changed. Then sample 50 production failures and label them to build a fresh, realistic test set.' },
    { level: 'advanced', q: 'How do you handle PII and licensed content in a fine-tuning set?', a: 'Treat the dataset like production data: inventory sources and their legal basis, redact or pseudonymise PII with a tool such as Presidio plus custom recognisers, drop examples containing secrets or licensed text you cannot reproduce, and log what was removed. Models can memorise rare strings verbatim, so anything you would not want repeated must not be in training. Record licence and consent status in the dataset card, and support deletion requests by keeping data versioned and retrainable.' },
    { level: 'advanced', q: 'How would you version datasets for fine-tuning?', a: 'Immutable, semantically versioned releases (e.g. `ticket-triage@1.2.0`) stored in DVC, Git LFS, object storage with content hashes, or Hugging Face dataset revisions. Each release has a manifest: sources, filters, counts, label balance, split method and seed, SHA-256 per split. The training config references the version, and the experiment tracker logs it, so any adapter can be traced to its data and reproduced.' },
  ],
  quiz: [
    { q: 'What label value makes PyTorch cross-entropy ignore a token?', options: ['0', '-1', '-100', 'None'], answer: 2, explain: '-100 is the default `ignore_index` used by Hugging Face models.' },
    { q: 'Best way to format examples for a Qwen chat model?', options: ['Alpaca "### Instruction" strings', 'Store messages and render with the tokenizer\'s apply_chat_template', 'Plain concatenation of prompt and answer', 'Whatever format the labelling tool exports'], answer: 1, explain: 'Using the base model\'s own template keeps training and serving identical.' },
    { q: 'Why split by customer or near-dup cluster instead of by row?', options: ['It is faster', 'It balances classes', 'It prevents near-identical examples leaking into the test set', 'TRL requires it'], answer: 2, explain: 'Related examples on both sides of a split inflate test scores.' },
    { q: 'Which is the most typical flaw of raw synthetic data?', options: ['Too much diversity', 'Repetitive phrasing and copied teacher mistakes', 'Too much PII', 'Wrong chat template tokens'], answer: 1, explain: 'Synthetic data tends to be homogeneous and inherits teacher errors.' },
    { q: 'What should exist before you collect any examples?', options: ['A GPU reservation', 'A written behaviour specification', 'A merged model', 'A DPO dataset'], answer: 1, explain: 'The spec is what every example is checked against.' },
    { q: 'An SFT dataset in TRL with "prompt" and "completion" columns will by default...', options: ['Train on both prompt and completion', 'Compute loss on the completion only', 'Ignore the system message', 'Require a reward function'], answer: 1, explain: 'Prompt-completion datasets get completion-only loss by default.' },
  ],
  cheatsheet: [
    { k: 'Order', v: 'spec → source → redact → validate → dedupe → balance → group split → version' },
    { k: 'Template', v: 'store messages; render with tokenizer.apply_chat_template' },
    { k: 'Masking', v: 'labels = -100 on prompt tokens; keep EOS in labels' },
    { k: 'TRL formats', v: 'messages (assistant_only_loss) or prompt/completion (completion-only by default)' },
    { k: 'Size', v: 'a few hundred clean examples often beat thousands of noisy ones' },
    { k: 'Dedupe', v: 'normalised hash + MinHash LSH (~0.8–0.9 Jaccard)' },
    { k: 'Split', v: 'GroupShuffleSplit by customer/thread/cluster; freeze test early' },
    { k: 'Balance', v: 'over-represent important edge cases in train; keep test realistic' },
    { k: 'PII', v: 'Presidio + custom recognisers; models memorise rare strings' },
    { k: 'Version', v: 'manifest + SHA-256 per split; config references dataset@version' },
  ],
  commonWrongAnswers: [
    { wrong: '"More data is always better."', right: 'Clean, consistent, representative data beats volume; noise teaches wrong lessons.' },
    { wrong: '"Any instruction format works, the model will figure it out."', right: 'Use the base model\'s exact chat template, or quality drops and serving mismatches.' },
    { wrong: '"A random 80/10/10 split is fine."', right: 'Random splits leak near-duplicates; split by group after deduplication.' },
  ],
  topicNotes: {
    'Specify the behavior first':
      'Write a one-page spec before collecting data: output schema, rule per field, tie-breakers and worked edge cases. Every example is checked against it, and when two reviewers disagree on an example, you fix the spec, not the model.',
    'Where examples come from':
      'Three sources: **production logs** (realistic but skewed to easy cases and full of PII), **expert demonstrations** (spec-perfect but expensive and textbook-like) and **filtered synthetic data** (cheap and great for edge cases, but repetitive and inherits teacher mistakes). Tag each row with its source so you can slice evals by it.',
    'Match the chat template':
      'Store rows as `messages` and let the base tokenizer render them:\n\n```python\ntext = tok.apply_chat_template(messages, tokenize=False)\n```\n\nA mismatched format (Alpaca strings on a ChatML model, or a missing system turn) silently degrades the tune and breaks serving, where the real template is applied.',
    'Loss on responses, not prompts':
      'Mask prompt tokens with label -100 so the loss only covers the assistant response and its end-of-turn token. In TRL, prompt-completion datasets do this by default; for multi-turn `messages`, set `assistant_only_loss=True` (the template must support generation markers).',
    'Few clean beats many noisy':
      'For a narrow task, a few hundred consistent, representative examples often beat thousands of noisy ones, because the model fits contradictions and wrong labels too. Start small, measure, and add targeted data where evals show failures.',
    'Cleaning bad examples':
      'Remove exact and near-duplicates, contradictory labels for the same input, wrong labels, truncated or malformed responses, and synthetic examples that repeat the same phrasing. Validate structured targets (e.g. `json.loads` + schema) and drop anything that fails.',
    'Balancing edge cases':
      'If 90% of examples are easy, the model learns the easy answer is always right. Upsample or add targeted examples of rare but important cases and hard negatives in training, while keeping the **test** set at realistic frequencies and reporting per-class metrics.',
    'Leak-free splits':
      'Split into train, validation and held-out test **after** deduplication and **by group** (customer, thread, near-dup cluster), e.g. with `GroupShuffleSplit`. Freeze the test set early, record its hash, and iterate only on validation.',
    'PII & licensed content':
      'Scan for personal data (emails, phones, names, IDs, secrets) and redact with a tool like Presidio; drop licensed or copyrighted text you cannot reproduce. Models can memorise rare strings verbatim, so anything you would not want repeated word for word must not be in training.',
    'Versioning the dataset':
      'Release immutable dataset versions with a manifest (sources, filters, counts, split seed, SHA-256 per file, licence) in DVC, Git LFS or a Hugging Face dataset revision. The training config references `dataset@version`, so each adapter is traceable to exactly what it learned from.',
  },
  videos: [
    { id: '1bLhvqZzdaQ', topic: 'Match the chat template', note: 'Vizuara: loading an instruction dataset and formatting it with the Alpaca prompt template.' },
    { id: 'bkUkcyL_Xxc', topic: 'Loss on responses, not prompts', note: 'Batching instruction data with padding and the -100 ignore index.' },
    { id: 'egFqsJQ9kuY', topic: 'Leak-free splits', note: 'Building train/validation/test dataloaders for instruction fine-tuning.' },
  ],
  practice: {
    title: 'Build ticket-triage v1.0.0',
    steps: [
      'Write a one-page spec with schema, field rules and five edge cases.',
      'Write 50 examples by hand and generate 50 with an LLM; read all 100 and record how many of each you keep.',
      'Store them as prompt/completion messages and print one rendered with apply_chat_template.',
      'Run redaction, JSON validation and MinHash dedupe; record how many rows each step drops.',
      'Group-split into train/val/test, assert no group overlap, and write a MANIFEST.yaml with hashes.',
    ],
    stretch: ['Embed all user messages and report the nearest train neighbour similarity for every test row.'],
  },
};
