export default {
  summary:
    'When a clear zero-shot instruction is enough, when to add examples, how to design few-shot examples that teach behaviour and format (quality, diversity, order, balance), and how few-shot differs from fine-tuning.',
  difficulty: 'beginner',
  estMinutes: 65,
  whyInterviewersAsk: [
    '"Zero-shot vs few-shot vs fine-tuning" is a staple screening question and a good proxy for whether you think about cost and data.',
    'Badly chosen examples are a top cause of biased or copy-paste outputs in real classifiers and extractors.',
    'It shows whether you reach for the cheapest tool first (better instructions) before expensive ones (fine-tuning).',
    'Dynamic few-shot (retrieving examples per request) is a common production pattern that bridges into RAG.',
  ],
  keyTerms: [
    { term: 'Zero-shot', definition: 'Asking the model to do a task with instructions only, no worked examples.' },
    { term: 'Few-shot', definition: 'Including a handful (typically 2–8) of input → output examples in the prompt so the model imitates the pattern.' },
    { term: 'In-context learning', definition: 'The model adapting its behaviour from examples in the prompt, without any weight updates.' },
    { term: 'Shot', definition: 'One worked example: an input paired with the ideal output.' },
    { term: 'Label bias', definition: 'The model over-predicting the label that appears most often (or last) in the examples.' },
    { term: 'Dynamic few-shot', definition: 'Selecting examples per request, usually by embedding similarity to the current input, from a larger example bank.' },
    { term: 'Fine-tuning', definition: 'Updating model weights on hundreds or thousands of examples so the behaviour is built in, not shown on every call.' },
  ],
  concept: {
    analogy:
      'Onboarding a new support agent. For "reply politely to this email", a sentence of instructions is enough (**zero-shot**). For "tag tickets with our weird internal taxonomy", you show them five tagged tickets first (**few-shot**). If they will tag ten thousand tickets a day for a year, you send them on a training course so they never need the cheat sheet again (**fine-tuning**).',
    plain:
      'Start with a clear instruction. Add examples only when the model gets the **format**, the **edge cases** or the **style** wrong and words alone cannot fix it. Examples are powerful because the model copies them closely, which is exactly why bad, repetitive or unbalanced examples are dangerous.',
    precise:
      '**In-context learning** (popularised by the GPT-3 paper "Language Models are Few-Shot Learners") lets a frozen model condition on demonstrations in its context window. The demonstrations shift the output distribution towards their format, label space and style. Research (Min et al., 2022) showed that much of the gain comes from showing the **label space, input distribution and format**, not just from the correctness of every label, which explains why format consistency matters so much. Few-shot costs tokens on every call; fine-tuning moves that cost into training.',
    internals: [
      {
        heading: '1. A decision ladder',
        body:
          '1. **Zero-shot, well specified.** Clear task, allowed outputs, edge-case rules, output format. Works for summarising, rewriting, generic classification and extraction on modern models.\n2. **Few-shot.** Add 2–5 examples when you see consistent format errors, a custom taxonomy, a house style, or subtle boundaries between labels.\n3. **Dynamic few-shot.** Retrieve the most similar examples from a bank of 50–500 when one fixed set cannot cover the variety.\n4. **Structured outputs / tools.** If the issue is *format*, enforce a schema (M3.5) rather than adding more examples.\n5. **Fine-tuning.** When you have hundreds of good examples, high volume, and need lower latency/cost or behaviour that prompting cannot reach.',
      },
      {
        heading: '2. What makes a good shot',
        body:
          '- **Representative**: looks like real traffic (length, messiness, language).\n- **Correct and consistent**: every example follows the exact output format you want.\n- **Covers boundaries**: includes the hard cases ("refund request that is actually a bug report").\n- **Balanced**: labels appear roughly evenly, so no label is the "default".\n- **Diverse**: different phrasings, so the model learns the rule, not the surface words.\n- **Distinct from test data**: never reuse your evaluation cases as shots, or your eval lies.',
      },
      {
        heading: '3. Order and recency effects',
        body:
          'Models show **recency bias** (favouring the label of the last example) and **majority-label bias**. Mitigations: shuffle or interleave labels, end with a non-majority example, keep the number per label balanced, and evaluate a few orderings on your test set. With strong 2025-era models these effects are smaller than in GPT-3, but still measurable on borderline cases.',
      },
      {
        heading: '4. Where to put examples',
        body:
          'Three common layouts:\n\n- **Inline in the system prompt** inside `<examples><example>...</example></examples>` tags (Anthropic recommends this style).\n- **As fake conversation turns**: alternating `user` / `assistant` messages before the real input. Very effective for format.\n- **Retrieved per request** from a vector store of examples (dynamic few-shot).\n\nWhatever the layout, make the boundary between examples and the real input unmistakable.',
      },
    ],
  },
  animations: [
    {
      title: 'Dynamic few-shot: picking examples per request',
      nodes: [
        { id: 'user', label: 'Input', sub: 'new ticket', icon: 'user' },
        { id: 'emb', label: 'Embedder', sub: 'text → vector', icon: 'brain' },
        { id: 'bank', label: 'Example bank', sub: '200 labelled shots', icon: 'vector' },
        { id: 'builder', label: 'Prompt builder', icon: 'code' },
        { id: 'llm', label: 'LLM', icon: 'llm' },
      ],
      steps: [
        { from: 'user', to: 'emb', label: 'Embed the new input', detail: 'The incoming ticket is turned into a vector with the same embedding model used for the example bank.' },
        { from: 'emb', to: 'bank', label: 'Top-k similar examples', detail: 'Nearest-neighbour search returns the most similar labelled examples, for example k=4.' },
        { from: 'bank', to: 'builder', label: 'Balance labels & order', detail: 'The builder caps examples per label, shuffles them, and removes any that are in the evaluation set.' },
        { from: 'builder', to: 'builder', label: 'Render as user/assistant turns', detail: 'Each shot becomes an input turn and an ideal output turn in the exact final format.' },
        { from: 'builder', to: 'llm', label: 'Instructions + shots + real input', detail: 'Stable instructions first, then the shots, then the real input in tags.' },
        { from: 'llm', to: 'user', label: 'Answer in the demonstrated format', detail: 'The model imitates the label space and format of the shots. Log which shots were used for debugging.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Zero-shot vs few-shot on a custom taxonomy',
      language: 'python',
      code: `# uv add openai
import os
from openai import OpenAI

client = OpenAI()
MODEL = os.getenv("OPENAI_MODEL", "gpt-4.1-mini")

INSTRUCTIONS = """Classify the customer message into exactly one label:
- billing: charges, invoices, refunds, plan prices
- access: login, SSO, passwords, permissions
- defect: something in the product is broken or wrong
- howto: the user wants to know how to do something
Answer with the label only, lowercase."""

SHOTS = [
    ("I was billed for 12 seats but we only have 9.", "billing"),
    ("SSO login loops back to the sign-in page forever.", "access"),
    ("Export to CSV drops every row after 10,000.", "defect"),
    ("Can I schedule a report to go out every Monday?", "howto"),
    ("Refund the March invoice, the dashboard was down all week.", "billing"),
]


def classify(text: str, few_shot: bool) -> str:
    messages = [{"role": "system", "content": INSTRUCTIONS}]
    if few_shot:
        for example_in, example_out in SHOTS:
            messages.append({"role": "user", "content": example_in})
            messages.append({"role": "assistant", "content": example_out})
    messages.append({"role": "user", "content": text})
    resp = client.chat.completions.create(model=MODEL, messages=messages, temperature=0)
    return resp.choices[0].message.content.strip()


tests = [
    "My teammate can't see the project I shared with her.",
    "Charts show yesterday's data twice.",
    "Where do I change the invoice email address?",
]
for t in tests:
    print(f"{classify(t, False):8} | {classify(t, True):8} | {t}")`,
      explanation:
        'The shots are rendered as alternating **user/assistant turns**, which strongly anchors the format (a bare lowercase label). Note the tricky last example: "change the invoice email" could be billing or howto. Few-shot helps the model learn *your* boundary, but only if your shots include such boundary cases. Measure both variants on a test set (M3.6) rather than eyeballing three lines.',
      output: 'access   | access   | My teammate can\'t see the project I shared with her.\ndefect   | defect   | Charts show yesterday\'s data twice.\nbilling  | howto    | Where do I change the invoice email address?',
    },
    {
      title: 'Building a balanced, shuffled few-shot block (runs offline)',
      language: 'python',
      code: `import random
from collections import defaultdict


def pick_shots(bank: list[dict], per_label: int, exclude_ids: set[str], seed: int = 7) -> list[dict]:
    """bank items look like {"id": "t1", "text": "...", "label": "billing"}"""
    by_label = defaultdict(list)
    for ex in bank:
        if ex["id"] not in exclude_ids:          # never leak eval cases into the prompt
            by_label[ex["label"]].append(ex)
    rng = random.Random(seed)                    # fixed seed -> reproducible prompt
    chosen = [ex for exs in by_label.values() for ex in rng.sample(exs, min(per_label, len(exs)))]
    rng.shuffle(chosen)                          # avoid all-billing-then-all-access ordering
    return chosen


def render(shots: list[dict]) -> str:
    parts = ["<examples>"]
    for ex in shots:
        parts.append(f"<example>\\n<input>{ex['text']}</input>\\n<label>{ex['label']}</label>\\n</example>")
    parts.append("</examples>")
    return "\\n".join(parts)


bank = [
    {"id": "t1", "text": "Charged twice", "label": "billing"},
    {"id": "t2", "text": "Refund please", "label": "billing"},
    {"id": "t3", "text": "Cannot log in", "label": "access"},
    {"id": "t4", "text": "Button does nothing", "label": "defect"},
    {"id": "t5", "text": "How do I add a user?", "label": "howto"},
]
print(render(pick_shots(bank, per_label=1, exclude_ids={"t2"})))`,
      explanation:
        'Three production habits in 20 lines: **balance** labels with `per_label`, **shuffle** with a fixed seed so the prompt is reproducible (and cacheable), and **exclude** evaluation ids so your test results stay honest. The XML layout is the style Anthropic recommends for examples in a system prompt.',
      output: '<examples>\n<example>\n<input>How do I add a user?</input>\n<label>howto</label>\n</example>\n...\n</examples>',
    },
    {
      title: 'Dynamic few-shot with embeddings',
      language: 'python',
      code: `# uv add openai numpy
import numpy as np
from openai import OpenAI

client = OpenAI()
EMB = "text-embedding-3-small"

bank = [
    ("Charged twice for one order", "billing"),
    ("SSO redirect loop", "access"),
    ("PDF export is blank", "defect"),
    ("How do I invite a teammate?", "howto"),
    ("Need a VAT invoice", "billing"),
    ("2FA code never arrives", "access"),
]


def embed(texts: list[str]) -> np.ndarray:
    data = client.embeddings.create(model=EMB, input=texts).data
    vecs = np.array([d.embedding for d in data])
    return vecs / np.linalg.norm(vecs, axis=1, keepdims=True)


bank_vecs = embed([t for t, _ in bank])          # do this once and store it


def nearest_shots(query: str, k: int = 3):
    q = embed([query])[0]
    scores = bank_vecs @ q                       # cosine similarity (vectors are normalised)
    return [bank[i] for i in np.argsort(-scores)[:k]]


print(nearest_shots("my authenticator app codes are rejected"))`,
      explanation:
        'For large or varied label spaces, retrieve the *most relevant* examples per request instead of a fixed set. In production the bank lives in a vector store (pgvector/Qdrant), and you still apply the balance and exclusion rules from the previous example.',
      output: "[('2FA code never arrives', 'access'), ('SSO redirect loop', 'access'), ...]",
    },
  ],
  gotchas: [
    { title: 'The model copies your examples too literally', body: 'If every example output starts with "Sure! Here is...", so will every answer. If all examples are short, long inputs get short answers. Vary surface features you do not care about and keep consistent only what you do care about (format, labels).' },
    { title: 'Unbalanced labels', body: 'Four billing shots and one access shot teach "when in doubt, say billing". Balance per label or select dynamically.' },
    { title: 'Examples contradict the instructions', body: 'Instructions say "max 2 sentences" but one example has five. Models usually follow the examples. Audit every shot against every rule.' },
    { title: 'Leaking test cases into shots', body: 'If an evaluation case is also a shot, your accuracy is inflated. Keep the example bank and the test set disjoint.' },
    { title: 'Few-shot as a format fix', body: 'If you need strict JSON, use structured outputs (schema enforcement). Examples help but do not guarantee format.' },
    { title: 'Examples with reasoning models', body: 'OpenAI notes reasoning models often do well zero-shot and can be hurt by rigid examples. Start zero-shot, add examples only if tests show it helps.' },
  ],
  productionReality:
    '**Typical failures:** a classifier that suddenly over-predicts one label after someone added "just one more example", outputs that mimic quirks of the examples, and token bills dominated by a 3,000-token few-shot block sent on every call.\n\n**How to diagnose:** log which shots were used per request (especially for dynamic few-shot), compute the label distribution of predictions vs ground truth, and run ablations: zero-shot, 2 shots, 5 shots, shuffled order. Choose the cheapest variant that meets your quality bar.',
  tradeoffs: [
    { option: 'Zero-shot', pros: 'Cheapest, shortest prompt, no example maintenance', cons: 'Weaker on custom formats/taxonomies', useWhen: 'Generic tasks, strong models, reasoning models' },
    { option: 'Static few-shot', pros: 'Big gains on format and boundaries, easy to cache', cons: 'Tokens on every call, bias risk', useWhen: 'Custom labels, house style, consistent format' },
    { option: 'Dynamic few-shot', pros: 'Relevant examples per input, scales to many labels', cons: 'Needs embeddings + store, harder to cache', useWhen: 'Many labels or very varied inputs' },
    { option: 'Fine-tuning', pros: 'No examples per call, lower latency, behaviour baked in', cons: 'Needs hundreds+ of examples, training pipeline, retraining on change', useWhen: 'High volume, stable task, prompting has plateaued' },
  ],
  interview: [
    { level: 'basic', q: 'What is the difference between zero-shot and few-shot prompting?', a: 'Zero-shot gives only instructions; few-shot also includes a few worked input → output examples in the prompt. Few-shot relies on in-context learning: the model imitates the format, label space and style of the examples without any weight change.' },
    { level: 'basic', q: 'When would you add examples to a prompt?', a: 'When a well-written zero-shot prompt still fails in a consistent way: wrong format, a custom taxonomy, a house tone, or confusion at the boundary between two labels. I add examples that target those failures, then measure whether they actually help.' },
    { level: 'intermediate', q: 'How do you choose good few-shot examples?', a: 'Representative of real inputs, perfectly consistent with the output format and rules, covering boundary cases, balanced across labels, diverse in phrasing, and disjoint from the test set. Usually 2–5 is enough; more costs tokens and adds bias risk.' },
    { level: 'intermediate', q: 'What biases can few-shot examples introduce?', a: 'Majority-label bias (over-predicting the most common label in the shots), recency bias (favouring the last example\'s label), and surface copying (mimicking length, phrasing or preambles). I mitigate with balanced, shuffled shots and by testing a few orderings.' },
    { level: 'intermediate', q: 'Few-shot vs fine-tuning: how do you decide?', a: 'Few-shot is instant, cheap to change and needs a handful of examples, but costs tokens on every call. Fine-tuning needs hundreds to thousands of quality examples and a training/eval pipeline, but bakes behaviour in, shortens prompts and can let a smaller model match a bigger one. I fine-tune when the task is stable, volume is high, and prompting plus few-shot has plateaued on my eval.' },
    { level: 'intermediate', q: 'What is dynamic few-shot?', a: 'Instead of a fixed set, I keep a bank of labelled examples, embed them, and for each request retrieve the k most similar ones to include. It scales to many labels and varied inputs. I still cap per-label counts, exclude eval items, and log which examples were used.' },
    { level: 'advanced', q: 'You added three examples and accuracy dropped. Why might that be?', a: 'The examples may contradict the instructions, be unbalanced, be unrepresentative (too clean compared with real traffic), contain a labelling mistake the model now copies, or push a reasoning model into rigid imitation. I ablate: remove one example at a time, check label distribution of predictions, and compare on the full test set rather than a few samples.' },
    { level: 'advanced', q: 'Does the correctness of the labels in examples matter?', a: 'Research found that format, label space and input distribution explain a lot of the few-shot gain, so even randomly labelled shots help somewhat. But in practice wrong labels do hurt on borderline cases and models copy them, so for production I keep shots correct and reviewed.' },
    { level: 'advanced', q: 'How do few-shot examples interact with prompt caching?', a: 'Static, deterministically ordered shots sit in the stable prefix and get cached, which makes a large few-shot block cheap. Dynamic shots vary per request, so they break the cache from that point on; I place them after the cacheable instructions, or accept the cost if the quality gain justifies it.' },
  ],
  quiz: [
    { q: 'Which problem is few-shot prompting BEST suited to fix?', options: ['The model lacks up-to-date facts', 'The model misapplies a custom label taxonomy', 'Responses are too slow', 'The API returns 429'], answer: 1, explain: 'Examples teach format and boundaries; they do not add knowledge or speed.' },
    { q: 'Your shots contain 6 "billing" and 1 "access" example. The likely effect?', options: ['No effect', 'Over-prediction of billing', 'Over-prediction of access', 'Invalid JSON'], answer: 1, explain: 'Majority-label bias: the model treats billing as the default.' },
    { q: 'What changes model weights?', options: ['Zero-shot', 'Few-shot', 'Dynamic few-shot', 'Fine-tuning'], answer: 3, explain: 'Only fine-tuning updates weights; the others are in-context learning.' },
    { q: 'Why exclude evaluation cases from the example bank?', options: ['They are too long', 'It inflates measured accuracy', 'APIs reject duplicates', 'It breaks caching'], answer: 1, explain: 'Leakage makes the eval measure memorised answers, not generalisation.' },
    { q: 'For a modern reasoning model, the recommended starting point is usually...', options: ['20 examples', 'Zero-shot with clear instructions', 'Fine-tuning', 'Chain-of-thought examples'], answer: 1, explain: 'Reasoning models often perform well zero-shot; add examples only if tests show a gain.' },
  ],
  cheatsheet: [
    { k: 'Default', v: 'clear zero-shot first; add shots only for measured failures' },
    { k: 'How many', v: '2–5 shots usually; more = tokens + bias risk' },
    { k: 'Good shot', v: 'representative · correct · consistent format · covers boundaries' },
    { k: 'Balance', v: 'equal shots per label, shuffled with a fixed seed' },
    { k: 'Recency bias', v: 'last example\'s label is favoured; vary order' },
    { k: 'Layouts', v: '<examples> in system · user/assistant turns · retrieved per request' },
    { k: 'Dynamic', v: 'embed bank → top-k similar → balance → render' },
    { k: 'Never', v: 'reuse eval cases as shots' },
    { k: 'Fine-tune when', v: 'stable task, high volume, 100s+ examples, prompting plateaued' },
    { k: 'Format issues', v: 'use structured outputs, not more examples' },
  ],
  commonWrongAnswers: [
    { wrong: '"Few-shot prompting trains the model on the examples."', right: 'No weights change; the examples only condition this single call.' },
    { wrong: '"More examples is always better."', right: 'Returns diminish quickly; more shots add cost, latency and bias risk.' },
  ],
  topicNotes: {
    'When examples are needed':
      'Begin with a precise zero-shot prompt: task, allowed outputs, edge-case rules and format. Add examples only when testing shows consistent failures that words do not fix: custom taxonomies, a house style, tricky label boundaries or unusual formats. Reasoning models in particular often do best zero-shot.',
    'Designing few-shot examples':
      'Each shot should look like real input and show the exact ideal output, in exactly the final format. Include boundary cases, not just easy ones, and make every shot obey every rule in the instructions. Render shots as user/assistant turns or inside `<example>` tags so they are clearly separated from the real input.',
    'Example quality, diversity & order':
      'Models copy surface features, so vary phrasing and length while keeping format constant. Balance labels to avoid majority-label bias, shuffle (with a fixed seed for reproducibility) to reduce recency bias, and keep shots disjoint from test cases. Evaluate a few orderings on your test set if results are borderline.',
    'Few-shot vs fine-tuning':
      'Few-shot conditions one call via the context window: instant to change, needs a handful of examples, but costs tokens every request. Fine-tuning updates weights on hundreds or thousands of examples: behaviour is built in, prompts get shorter, smaller models can match bigger ones, but it needs a data and eval pipeline and retraining on change. Try instructions → few-shot → dynamic few-shot before fine-tuning.',
  },
  videos: [
    { id: 'xbaYCf2FHSY', topic: 'When examples are needed', note: 'How GPT-3 works, including in-context (zero/few-shot) learning.' },
    { id: '-bsa3fCNGg4', topic: 'Few-shot vs fine-tuning', note: 'Pretraining vs fine-tuning: what changes in the model.' },
    { id: 'yZpy_hsC1bE', topic: 'Few-shot vs fine-tuning', note: 'Hands-on intro to fine-tuning, for contrast with in-context learning.' },
  ],
  practice: {
    title: 'Zero-shot vs few-shot ablation',
    steps: [
      'Pick a classification task with 4–6 custom labels and write 30 labelled test messages.',
      'Write a strong zero-shot prompt and record accuracy on the 30 messages.',
      'Build an example bank of 20 separate messages and test 2, 4 and 8 balanced shots.',
      'Test two different orderings of the same shots and compare.',
      'Pick the cheapest variant within 1–2 points of the best accuracy and justify it.',
    ],
    stretch: ['Implement dynamic few-shot with embeddings and compare against the best static set.'],
  },
};
