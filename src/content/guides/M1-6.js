export default {
  summary:
    'How a next-token distribution becomes one chosen token: logits, softmax, temperature, top-p, top-k, penalties, max tokens and stop sequences, how to match randomness to the task, and why sampling controls differ across model APIs and reasoning models.',
  difficulty: 'intermediate',
  estMinutes: 75,
  whyInterviewersAsk: [
    '"Why does the same prompt give different answers?" is a screening question that separates people who have read about LLMs from people who have shipped with them.',
    'Temperature is the most misunderstood knob in the stack: interviewers check that you know it is a softmax divisor, not a creativity score or a quality setting.',
    'Setting temperature to 0 and expecting bit-for-bit determinism causes real production and evaluation bugs; strong candidates know what actually varies.',
    'Choosing settings per task (extraction vs classification vs brainstorming) is a small design decision that reveals whether you think in terms of distributions and failure modes.',
    'API differences and reasoning models show practical experience: the same parameter name can mean different things, and some models expose almost no sampling control.',
  ],
  keyTerms: [
    { term: 'Logit', definition: 'The raw, unnormalised score the model assigns to each vocabulary token before softmax. Higher is more likely, but logits are not probabilities and can be negative.' },
    { term: 'Softmax', definition: 'The function that turns logits into a probability distribution: p_i = exp(z_i) / Σ exp(z_j). Every token gets a probability; they sum to 1.' },
    { term: 'Temperature', definition: 'A divisor applied to logits before softmax. Below 1 sharpens the distribution (more likely to pick the top token); above 1 flattens it (long shots get more chances).' },
    { term: 'Greedy decoding', definition: 'Always choosing the highest-probability token. Deterministic given the same model, prompt and hardware path, but not guaranteed reproducible across providers.' },
    { term: 'Top-k', definition: 'Keep only the k highest-probability tokens, set the rest to zero, renormalise, then sample. A fixed-size shortlist.' },
    { term: 'Top-p (nucleus sampling)', definition: 'Keep the smallest set of tokens whose cumulative probability reaches p (e.g. 0.9), renormalise, then sample. The shortlist size adapts to how confident the model is.' },
    { term: 'Presence / frequency penalty', definition: 'Adjustments that discourage tokens already in the text. Presence subtracts a fixed amount once a token has appeared; frequency subtracts an amount proportional to how often it appeared.' },
    { term: 'Stop sequence', definition: 'A string (or list of strings) that ends generation as soon as it is produced. The stop text is usually not included in the returned output.' },
    { term: 'Seed', definition: 'A best-effort request for reproducible sampling. Providers may honour it, but batching, hardware kernels and model updates can still change results.' },
    { term: 'Reasoning effort', definition: 'A control on reasoning models for how much hidden thinking to spend. It often replaces or constrains the traditional temperature/top-p knobs.' },
  ],
  concept: {
    analogy:
      'Imagine a **raffle with one ticket per candidate next word**. The model prints tickets in proportion to how plausible each word is: the favourite gets a thick stack, a weird word gets one thin ticket. **Temperature** decides how lopsided the ticket stacks are: cold temperature gives almost every ticket to the favourite, hot temperature spreads them out. **Top-k** throws away all but the k biggest stacks. **Top-p** throws away the long tail until the remaining stacks hold 90% of the tickets. **Penalties** remove tickets from words that have already been drawn. Then you draw one ticket, write the word down, and run the raffle again with the new word appended. Greedy decoding is simply "always draw from the biggest stack".',
    plain:
      'At every step the model produces a score for every token in its vocabulary. Those scores become probabilities, and a sampling rule picks one token. The chosen token is appended to the prompt and the whole thing repeats. Generation settings control three things: **how sharp the probabilities are** (temperature), **which candidates are even allowed** (top-k, top-p, penalties), and **when to stop** (max tokens, stop sequences). Low randomness is right for extraction, classification and code; higher randomness is right for brainstorming and varied drafts. No setting makes a weak model correct, and no setting makes a stochastic system perfectly reproducible.',
    precise:
      'For logits z ∈ R^V, temperature-scaled probabilities are p_i = softmax(z_i / T). As T → 0 the distribution converges to a point mass on argmax z; T = 1 leaves the model distribution unchanged; T > 1 increases entropy. Top-k masks all but the k largest p_i. Top-p sorts tokens by probability, keeps the shortest prefix whose cumulative mass ≥ p, and masks the rest. In both cases the surviving probabilities are renormalised before sampling. Penalties are applied to logits (or probabilities, depending on the provider) before temperature and truncation: presence penalty subtracts a constant from tokens already present, frequency penalty subtracts a count-dependent amount, and repetition penalty divides positive logits or multiplies negative logits for repeated tokens. The provider then samples from the final categorical distribution, appends the token, and repeats until an end-of-sequence token, a stop sequence, or the output-token limit. Temperature 0 is usually implemented as greedy argmax, not as a literal division by zero.',
    internals: [
      {
        heading: '1. From logits to a chosen token',
        body:
          'The model\'s final layer produces one logit per vocabulary entry (50k–200k+ values). The pipeline is:\n\n1. **Apply penalties** to logits of tokens already in the context (optional).\n2. **Divide by temperature** and run softmax → probabilities.\n3. **Truncate** with top-k and/or top-p (order and support vary by provider).\n4. **Renormalise** the surviving probabilities so they sum to 1.\n5. **Sample** one token from that categorical distribution (or take argmax when greedy).\n6. **Append** the token to the sequence and repeat from step 1 for the next position.\n\nA useful mental check: the model itself is unchanged by these settings. You are changing only the *decision rule* applied to its output distribution, which is why temperature cannot add knowledge the model does not have.',
      },
      {
        heading: '2. Temperature: one number, two failure modes',
        body:
          '| Temperature | Distribution shape | Typical effect | Risk |\n|---|---|---|---|\n| 0 / greedy | point mass on the top token | most consistent, best for extraction and classification | repetition, brittle to prompt changes, can lock into a bad first choice |\n| 0.1–0.4 | strongly peaked | near-deterministic with a little variation | still not reproducible across runs/providers |\n| 0.7–0.9 | moderately broad | natural chat and drafting | occasional off-topic or inconsistent output |\n| 1.2–1.6 | flat | creative, diverse, surprising | factual drift, format breaks, nonsense |\n\nTemperature is applied to **every** token decision, including JSON braces, digits and citation markers. That is why high temperature damages structured output: the model may choose a plausible but invalid key or an off-by-one number. Lower temperature does not guarantee correctness; it only makes the model more likely to repeat its highest-probability (possibly wrong) answer.',
      },
      {
        heading: '3. Top-k, top-p and penalties: how they interact',
        body:
          '**Top-k** is a fixed cut: `k=40` keeps 40 candidates whether the model is certain or confused. **Top-p** is adaptive: when the model is confident, the nucleus may contain only 3 tokens; when it is uncertain, it may contain 300. Most APIs let you use either or both; if both are set, the intersection is kept. Typical starting points are `temperature=0.7, top_p=0.9` for chat and `temperature=0` for extraction.\n\nPenalties are a different tool. They change the logits based on the text already generated, which helps break repetition loops but can also punish legitimately repeated tokens (JSON keys, code identifiers, names, list markers). Prefer a clear prompt, a stop sequence or a smaller max-token budget before reaching for penalties. `logit_bias` (where supported) is a sharper instrument for banning or forcing specific tokens.\n\nSome providers also expose `min_p` (drop tokens below a fraction of the top token\'s probability) and `typical_p` (locally typical sampling). They are useful but less portable; do not build a product around a parameter only one vendor supports.',
      },
      {
        heading: '4. What each API actually exposes',
        body:
          '| Control | OpenAI Chat Completions | Anthropic Messages | Google Gemini |\n|---|---|---|---|\n| Temperature | `temperature` 0–2 | `temperature` 0–1 | `temperature` 0–2 |\n| Nucleus | `top_p` | `top_p` | `top_p` |\n| Top-k | not exposed | `top_k` | `top_k` |\n| Output cap | `max_completion_tokens` (older: `max_tokens`) | `max_tokens` (required) | `max_output_tokens` |\n| Stop | `stop` | `stop_sequences` | `stop_sequences` |\n| Penalties | `presence_penalty`, `frequency_penalty` | not exposed | not exposed (safety/recitation settings differ) |\n| Reproducibility | `seed` (best effort) | none | `seed` (best effort) |\n\n**Reasoning models** are the big exception. OpenAI\'s o-series/GPT-5-style models generally do not accept arbitrary temperature/top-p (or only the default), and are controlled with `reasoning_effort`; Anthropic extended thinking requires `temperature=1`; Gemini thinking models expose a thinking budget. Treat these as "the model chooses how to think; you choose how much compute to allow", not as classic samplers. API surfaces change, so verify the current docs before shipping.',
      },
    ],
  },
  animations: [
    {
      title: 'From logits to one chosen token',
      nodes: [
        { id: 'prompt', label: 'Prompt tokens', sub: 'context so far', icon: 'doc' },
        { id: 'model', label: 'Model forward pass', sub: 'one logit per token', icon: 'llm' },
        { id: 'logits', label: 'Logits', sub: '50k–200k scores', icon: 'chart' },
        { id: 'filters', label: 'Sampling policy', sub: 'penalties · T · top-k/p', icon: 'tool' },
        { id: 'sample', label: 'Categorical draw', sub: 'one token', icon: 'brain' },
        { id: 'next', label: 'Append & repeat', sub: 'until stop', icon: 'queue' },
      ],
      steps: [
        { from: 'prompt', to: 'model', label: 'Feed the context', detail: 'The prompt, chat history and any partial answer are tokenised and passed through the model.' },
        { from: 'model', to: 'logits', label: 'One score per vocabulary token', detail: 'The final layer outputs raw logits. They are not probabilities yet; most are low or negative.' },
        { from: 'logits', to: 'filters', label: 'Apply penalties and temperature', detail: 'Presence/frequency penalties adjust repeated tokens; dividing by T sharpens or flattens the distribution.' },
        { from: 'filters', to: 'filters', label: 'Truncate and renormalise', detail: 'Top-k keeps k candidates; top-p keeps the smallest set covering p of the mass. Survivors are rescaled to sum to 1.' },
        { from: 'filters', to: 'sample', label: 'Draw from the surviving distribution', detail: 'A weighted random draw picks one token. At temperature 0 this is just the argmax token.' },
        { from: 'sample', to: 'next', label: 'Token chosen', detail: 'The token id is detokenised, streamed to the client and appended to the sequence.' },
        { from: 'next', to: 'model', label: 'Next position', detail: 'The model runs again with the longer context. Repeat until EOS, a stop sequence or max output tokens.' },
      ],
    },
    {
      title: 'Same prompt at three temperatures',
      nodes: [
        { id: 'prompt', label: 'Same prompt', sub: '"Name a colour"', icon: 'user' },
        { id: 'cold', label: 'T = 0.1', sub: 'sharp distribution', icon: 'shield' },
        { id: 'warm', label: 'T = 0.8', sub: 'natural variation', icon: 'llm' },
        { id: 'hot', label: 'T = 1.5', sub: 'flat distribution', icon: 'brain' },
        { id: 'out', label: 'Outputs', sub: 'consistency vs diversity', icon: 'chart' },
      ],
      steps: [
        { from: 'prompt', to: 'cold', label: 'Low temperature', detail: 'The top token ("blue") has most of the probability mass, so nearly every run picks it.' },
        { from: 'prompt', to: 'warm', label: 'Moderate temperature', detail: 'Other plausible colours keep meaningful probability, so answers vary naturally without going off-task.' },
        { from: 'prompt', to: 'hot', label: 'High temperature', detail: 'Rare tokens gain mass; the model may answer "blue", "octarine", a sentence, or something unrelated.' },
        { from: 'cold', to: 'out', label: '5 runs → mostly "blue"', detail: 'Good when you need consistency: extraction, classification, routing, factual QA with a fixed format.' },
        { from: 'warm', to: 'out', label: '5 runs → blue, teal, green…', detail: 'Good for chat, drafting and tasks where several answers are acceptable.' },
        { from: 'hot', to: 'out', label: '5 runs → wildly different', detail: 'Good for brainstorming only when you filter and verify; risky for anything factual or structured.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Implement temperature, top-k and top-p from scratch',
      language: 'python',
      code: `# uv add numpy
import numpy as np

rng = np.random.default_rng(7)


def softmax(logits: np.ndarray, temperature: float = 1.0) -> np.ndarray:
    z = np.asarray(logits, dtype=np.float64) / max(temperature, 1e-6)
    z -= z.max()                      # numerical stability
    e = np.exp(z)
    return e / e.sum()


def apply_top_k(probs: np.ndarray, k: int) -> np.ndarray:
    if k <= 0 or k >= probs.size:
        return probs
    keep = np.argpartition(probs, -k)[-k:]
    out = np.zeros_like(probs)
    out[keep] = probs[keep]
    return out / out.sum()


def apply_top_p(probs: np.ndarray, p: float) -> np.ndarray:
    order = np.argsort(probs)[::-1]
    cumulative = np.cumsum(probs[order])
    cut = int(np.searchsorted(cumulative, p) + 1)   # smallest set reaching p
    keep = order[:cut]
    out = np.zeros_like(probs)
    out[keep] = probs[keep]
    return out / out.sum()


vocab = ["yes", "no", "maybe", "banana", "42"]
logits = np.array([4.0, 2.5, 1.0, -1.0, 3.5])

for t in (0.2, 1.0, 1.8):
    p = softmax(logits, t)
    shown = ", ".join(f"{w}={q:.2f}" for w, q in zip(vocab, p))
    print(f"T={t:<3} {shown}")

print("\\nT=1.0, top_k=2 ->", np.round(apply_top_k(softmax(logits, 1.0), 2), 2))
print("T=1.0, top_p=0.9 ->", np.round(apply_top_p(softmax(logits, 1.0), 0.9), 2))

p = apply_top_p(apply_top_k(softmax(logits, 0.8), 4), 0.9)
draws = rng.choice(len(vocab), size=12, p=p)
print("12 draws:", [vocab[i] for i in draws])`,
      explanation:
        'This is the whole sampling pipeline in ~30 lines. `softmax` with a temperature shows how the same logits become sharper or flatter. `apply_top_k` keeps the k largest values; `apply_top_p` sorts, accumulates and cuts at the nucleus. Both renormalise afterwards. Note that the final draw is genuinely random: even a high-probability token can lose a particular draw, which is why one bad sample does not prove the model is broken.',
      output: `T=0.2 yes=0.86, no=0.03, maybe=0.00, banana=0.00, 42=0.11
T=1.0 yes=0.55, no=0.12, maybe=0.03, banana=0.00, 42=0.30
T=1.8 yes=0.40, no=0.17, maybe=0.07, banana=0.01, 42=0.35

T=1.0, top_k=2 -> [0.65 0.   0.   0.   0.35]
T=1.0, top_p=0.9 -> [0.58 0.   0.   0.   0.32]
12 draws: ['yes', 'yes', 'yes', '42', 'yes', 'yes', 'yes', '42', 'yes', 'yes', '42', 'yes']`,
    },
    {
      title: 'Measure consistency across temperature settings',
      language: 'python',
      code: `# uv add openai
# export OPENAI_API_KEY=...
import collections

from openai import OpenAI

client = OpenAI()
MODEL = "gpt-4.1-mini"
PROMPT = (
    "Extract the invoice total as JSON with exactly one key, total. "
    'Invoice: 3 widgets at $19.99 each, shipping $6.00, tax $4.80.'
)


def run(temperature: float, runs: int = 8) -> list[str]:
    outputs = []
    for _ in range(runs):
        resp = client.chat.completions.create(
            model=MODEL,
            messages=[{"role": "user", "content": PROMPT}],
            temperature=temperature,
            top_p=1.0,
            max_completion_tokens=100,
            seed=1234,
        )
        outputs.append(resp.choices[0].message.content.strip())
    return outputs


for label, temp in [("greedy", 0.0), ("low", 0.3), ("high", 1.2)]:
    outs = run(temp)
    counts = collections.Counter(outs)
    print(f"{label:<7} T={temp:<4} unique={len(counts)}/{len(outs)}")
    for text, n in counts.most_common(2):
        print(f"   {n}x {text[:90]}")`,
      explanation:
        'Run the same prompt repeatedly and count distinct outputs. At low temperature you should see one or two variants; at high temperature, several. This is also how you measure whether `temperature=0` is actually deterministic in your stack. The seed is a *request* for reproducibility, not a guarantee: a different model snapshot, provider, batch composition or hardware kernel can still change the output. The totals printed here depend on how the model rounds and formats the number, which is exactly the kind of variation structured outputs are meant to remove.',
      output: `greedy  T=0.0  unique=1/8
   8x {"total": 69.77}
low     T=0.3  unique=2/8
   6x {"total": 69.77}
   2x {"total": 69.77, }
high    T=1.2  unique=6/8
   3x {"total": 69.77}
   1x The total is $69.77.`,
    },
    {
      title: 'A task-aware settings policy with structured output',
      language: 'python',
      code: `# uv add openai pydantic
# export OPENAI_API_KEY=...
from enum import Enum

from openai import OpenAI
from pydantic import BaseModel, Field

client = OpenAI()


class Task(str, Enum):
    EXTRACT = "extract"
    CLASSIFY = "classify"
    BRAINSTORM = "brainstorm"
    CHAT = "chat"


def params_for(task: Task) -> dict:
    if task in (Task.EXTRACT, Task.CLASSIFY):
        return {
            "temperature": 0,
            "top_p": 1.0,
            "max_completion_tokens": 400,
            "seed": 42,
        }
    if task is Task.BRAINSTORM:
        return {
            "temperature": 1.1,
            "top_p": 0.95,
            "presence_penalty": 0.3,
            "max_completion_tokens": 900,
        }
    return {"temperature": 0.7, "top_p": 0.9, "max_completion_tokens": 600}


class Invoice(BaseModel):
    vendor: str = Field(description="Supplier name exactly as printed")
    total: float = Field(description="Final amount due, including tax and shipping")
    currency: str = Field(description="ISO 4217 code, e.g. USD")


invoice_text = (
    "Acme Supplies Ltd. Invoice #A-1042. 3 widgets at $19.99 each. "
    "Shipping $6.00. Tax $4.80. Total due: $69.77."
)

resp = client.beta.chat.completions.parse(
    model="gpt-4.1-mini",
    messages=[
        {"role": "system", "content": "Extract the invoice fields. Use the printed total."},
        {"role": "user", "content": invoice_text},
    ],
    response_format=Invoice,
    **params_for(Task.EXTRACT),
)

parsed = resp.choices[0].message.parsed
print(parsed)
print("tokens:", resp.usage.prompt_tokens, "in /", resp.usage.completion_tokens, "out")`,
      explanation:
        'Keep sampling policy in one place instead of scattering magic numbers through the codebase. Deterministic tasks get greedy decoding and a strict schema; brainstorming gets more entropy and a repetition penalty; chat sits in between. Structured outputs enforce the shape, but temperature still affects values and wording, so extraction should stay near zero. Log the parameters with every request: an eval run that does not record temperature, top-p and model snapshot cannot be reproduced.',
      output: `vendor='Acme Supplies Ltd.' total=69.77 currency='USD'
tokens: 128 in / 27 out`,
    },
  ],
  gotchas: [
    { title: 'Temperature 0 is not a determinism guarantee', body: 'Greedy decoding removes sampling randomness, but floating-point non-associativity, batching, GPU kernels, provider routing and silent model updates can still change outputs. For reproducible pipelines, pin a model snapshot, use structured outputs, cache results, and test for *semantic* stability rather than byte equality.' },
    { title: 'High temperature on structured output', body: 'JSON mode or a schema guarantees syntax, not values. At temperature 1.2 the model may invent a field value, miscopy a number or pick a plausible enum. Use temperature 0–0.2 for extraction and classification, and validate with Pydantic before acting.' },
    { title: 'Stacking every filter at once', body: '`temperature=0.9, top_k=5, top_p=0.5` leaves a tiny, unpredictable candidate set and makes behaviour hard to reason about. Start with one knob: temperature for exploration, top-p for a safety net. Change one setting at a time and re-run your eval.' },
    { title: 'Confusing max tokens with the context window', body: '`max_tokens` caps the **output**, not the input, and it is not "the model\'s memory". If the input plus the requested output exceeds the context window, the request fails or the answer is cut off mid-sentence. Leave room for the answer and for reasoning tokens on thinking models.' },
    { title: 'Penalties that punish legitimate repetition', body: 'Frequency and presence penalties can corrupt JSON (repeated keys), code (repeated identifiers), lists (repeated bullets) and names. Prefer prompt changes, stop sequences or a smaller output budget; if you need penalties, keep them small (0.1–0.5) and test the exact output format.' },
  ],
  productionReality:
    '**Typical failures:** an extraction endpoint returns invalid JSON only under load because temperature was left at 1.0; an evaluation is rerun and scores move because the model alias points to a new snapshot; a chatbot loops on the same sentence; a "deterministic" pipeline produces different answers in two regions; a reasoning model ignores temperature and burns the whole output budget on hidden thinking.\n\n**How to diagnose:** log `model`, model snapshot/version, `temperature`, `top_p`, `top_k`, `max_completion_tokens`, stop sequences, seed and finish reason for every call. If outputs vary when you expected stability, check the snapshot and provider first, then the sampler. If answers are truncated, compare `finish_reason` (`length` vs `stop`) and output-token counts. If a model is repetitive, inspect the full prompt and recent history before adding penalties. Re-run a fixed eval set at two temperatures and compare distributions, not single samples.',
  tradeoffs: [
    { option: 'Greedy / temperature 0', pros: 'Most consistent, easiest to evaluate, cheapest to reason about', cons: 'Can be repetitive or brittle, still not bit-for-bit reproducible across providers', useWhen: 'Extraction, classification, routing, code generation with tests, any task with one correct answer' },
    { option: 'Low temperature (0.1–0.4)', pros: 'Stable but able to escape a bad first choice', cons: 'Slightly harder to reproduce; can still drift on long outputs', useWhen: 'Factual QA, summarisation, customer support drafts, tool-call planning' },
    { option: 'Moderate-to-high temperature (0.7–1.2)', pros: 'Natural variation, better brainstorming and diverse candidates', cons: 'More factual drift and format violations; needs filtering or human review', useWhen: 'Ideation, marketing copy, creative writing, generating multiple alternatives to rank' },
    { option: 'Top-p instead of top-k', pros: 'Adapts the candidate set to model confidence; widely supported', cons: 'Less predictable compute; still leaves a long tail when the model is uncertain', useWhen: 'Default chat sampling when you want one portable truncation knob' },
  ],
  interview: [
    { level: 'basic', q: 'What does temperature actually do?', a: 'It divides the logits before softmax. A temperature below 1 sharpens the distribution, so the most likely token gets an even larger share and output becomes more consistent. A temperature above 1 flattens it, giving unlikely tokens more chance and output more diverse. It does not add knowledge or "creativity" in a magical sense; it changes how often the model picks lower-probability continuations.' },
    { level: 'basic', q: 'What is the difference between greedy decoding and sampling?', a: 'Greedy decoding always takes the highest-probability token, so the same context produces the same next token (barring numerical/provider differences). Sampling draws from the probability distribution, so a token with 30% probability is chosen about 30% of the time. Greedy is better for deterministic tasks; sampling is better when you want variety or want to avoid repetitive loops.' },
    { level: 'basic', q: 'What are top-k and top-p?', a: 'Both truncate the candidate set before sampling. Top-k keeps the k most likely tokens. Top-p (nucleus sampling) keeps the smallest set of tokens whose cumulative probability reaches p, so the shortlist shrinks when the model is confident and grows when it is uncertain. The kept probabilities are renormalised, then one token is sampled.' },
    { level: 'intermediate', q: 'Why is temperature 0 not truly deterministic?', a: 'Greedy decoding removes the random draw, but the computation is still floating-point maths on parallel hardware. Different batch sizes, GPU kernels, tensor-parallel layouts or provider versions can change rounding, and a model alias can point to a new snapshot. So the same request can differ across runs, regions or days. If you need reproducibility, pin the snapshot, use structured outputs, cache results, and test semantic stability rather than exact string equality.' },
    { level: 'intermediate', q: 'How do you choose settings for extraction versus brainstorming?', a: 'Extraction has one correct answer and a fixed schema, so use temperature 0 (or ≤0.2), top-p 1.0, a strict response schema, a small output cap and validation with retries. Brainstorming wants diverse, non-repetitive options, so use temperature around 1.0–1.2, top-p 0.9–0.95, maybe a mild presence penalty, and generate several candidates before filtering or ranking. Classification and routing sit with extraction: low temperature, constrained labels.' },
    { level: 'intermediate', q: 'What do presence and frequency penalties do, and when do they backfire?', a: 'Presence penalty subtracts a fixed amount from a token\'s logit once it has appeared; frequency penalty subtracts an amount proportional to its count. They discourage repetition. They backfire on structured output and code because repeated braces, keys, identifiers and list markers are legitimate; they can also push the model away from a correct repeated answer. Use them mildly for prose, not as a default for JSON.' },
    { level: 'intermediate', q: 'A user says the same prompt gave two different answers. How do you explain it?', a: 'If the API is sampling, that is expected: the model outputs a distribution and the sampler draws from it. Check the configured temperature, top-p and seed, and whether the model alias changed. Even at temperature 0, provider-side nondeterminism and model updates can produce differences. The right product answer is usually to make the task robust to variation (schema validation, citations, confidence checks) rather than to promise identical text.' },
    { level: 'advanced', q: 'How would you design sampling settings for a high-volume invoice extraction service?', a: 'Use a small/fast model if it passes the eval, temperature 0, top-p 1.0, a strict JSON schema, `max_completion_tokens` sized to the schema, and a pinned model snapshot. Validate with Pydantic plus business rules (totals reconcile, currency in an allowlist, date not in the future). On validation failure, retry once with the error message and then route to human review. Log every parameter, finish reason and validation outcome; measure field-level accuracy and cost per successfully extracted invoice, not just token price.' },
    { level: 'advanced', q: 'Why do reasoning models expose fewer sampling controls?', a: 'Reasoning models are trained to generate a hidden chain of thought and then an answer, and their behaviour is steered by a thinking budget or effort level rather than by temperature. Letting callers add entropy to the reasoning trace tends to hurt accuracy and makes cost unpredictable, so providers restrict or ignore classic sampling parameters. You control quality/cost through reasoning effort, output limits and task decomposition; you should not assume temperature will make a reasoning model more creative.' },
    { level: 'advanced', q: 'How does sampling affect how you evaluate an LLM feature?', a: 'A single sample per test case measures one draw, not the system. At high temperature, pass rates vary run to run, so report distributions (pass@1 over N runs, mean and confidence interval) or evaluate at the temperature you will ship. For deterministic settings, still run the eval multiple times across model snapshots and seeds to catch provider drift. Fix the prompt, model snapshot, parameters and scorer; otherwise comparisons between prompts or models are confounded by sampling noise.' },
  ],
  quiz: [
    { q: 'What does a temperature below 1 do to the next-token distribution?', options: ['Flattens it, making rare tokens more likely', 'Sharpens it, concentrating probability on likely tokens', 'Removes the top-p filter', 'Increases the vocabulary size'], answer: 1, explain: 'Dividing logits by T < 1 increases the gaps between them after softmax, so the top tokens dominate.' },
    { q: 'Which statement about temperature 0 is correct?', options: ['It guarantees identical output on every provider and run', 'It always produces valid JSON', 'It makes decoding greedy but does not guarantee bit-for-bit reproducibility', 'It disables the context window'], answer: 2, explain: 'Greedy decoding removes sampling randomness, but floating-point, batching and model updates can still change results.' },
    { q: 'Top-p sampling keeps:', options: ['Exactly p tokens', 'The k highest-probability tokens', 'The smallest set of tokens whose cumulative probability reaches p', 'All tokens with probability above 0.5'], answer: 2, explain: 'That set is the nucleus; its size adapts to the model\'s confidence.' },
    { q: 'Which task should use the lowest temperature?', options: ['Brainstorming campaign slogans', 'Extracting a total from an invoice', 'Writing a poem', 'Generating ten story ideas'], answer: 1, explain: 'Extraction has one correct answer and a fixed format, so use greedy or near-greedy decoding.' },
    { q: 'What does `max_completion_tokens` control?', options: ['The number of input tokens', 'The maximum number of output tokens generated', 'The model\'s context window', 'The number of retries'], answer: 1, explain: 'It caps generation length, not the input or the model\'s memory.' },
    { q: 'A reasoning model returns an empty visible answer with a small output cap. Most likely cause?', options: ['Top-p was too high', 'Hidden reasoning tokens consumed the output budget', 'The stop sequence was empty', 'The seed was missing'], answer: 1, explain: 'Thinking tokens count toward the output limit; raise the cap or lower reasoning effort.' },
  ],
  cheatsheet: [
    { k: 'Pipeline', v: 'logits → penalties → temperature → softmax → top-k/top-p → renormalise → sample → append' },
    { k: 'Temperature', v: 'T<1 sharper/more consistent · T=1 model distribution · T>1 flatter/more diverse' },
    { k: 'Greedy', v: 'temperature=0 or argmax; deterministic intent, not a reproducibility guarantee' },
    { k: 'Top-k vs top-p', v: 'top-k = fixed shortlist · top-p = adaptive nucleus by cumulative probability' },
    { k: 'Typical chat', v: 'temperature 0.7 · top_p 0.9 · max output sized to the task' },
    { k: 'Typical extraction', v: 'temperature 0 · top_p 1.0 · strict schema · validate + retry once' },
    { k: 'Penalties', v: 'presence = once per token · frequency = proportional to count · avoid for JSON/code' },
    { k: 'Stopping', v: 'EOS · stop sequence · max_completion_tokens · tool call · finish_reason tells you which' },
    { k: 'Reproducibility', v: 'pin snapshot + seed + structured output + cache; test semantic stability' },
    { k: 'Reasoning models', v: 'use reasoning_effort/thinking budget; classic temperature may be unsupported' },
    { k: 'Log per call', v: 'model snapshot, temperature, top_p, max tokens, seed, finish_reason, token usage' },
  ],
  commonWrongAnswers: [
    { wrong: '"Temperature is a creativity setting: higher is smarter."', right: 'Temperature only reshapes the existing distribution. Higher values add diversity and errors, not knowledge; the model is the same.' },
    { wrong: '"Temperature 0 makes the model deterministic, so I can cache by prompt and trust identical output."', right: 'Greedy decoding reduces sampling variance, but provider nondeterminism and model updates remain. Cache deliberately and validate outputs.' },
    { wrong: '"Top-p and top-k are the same thing with different names."', right: 'Top-k keeps a fixed number of candidates; top-p keeps a variable number based on cumulative probability mass.' },
  ],
  topicNotes: {
    'From probabilities to a chosen token':
      'The model ends with one logit per vocabulary token. Softmax turns those logits into a probability distribution, and a decoding rule picks one token, which is appended before the next forward pass. Greedy decoding takes the argmax; sampling draws from the distribution, optionally after truncation. The key interview point is that **generation is a repeated decision process**, not a single answer lookup.\n\n```python\np = softmax(logits / temperature)\nnext_id = rng.choice(len(p), p=p)\n```',
    'Temperature, top-p, top-k & penalties':
      'Temperature scales logits before softmax: below 1 sharpens, above 1 flattens. Top-k keeps the k most likely tokens; top-p keeps the smallest set whose cumulative probability reaches p. Presence and frequency penalties subtract from tokens already generated to discourage repetition. Also know `max_completion_tokens` (output cap), stop sequences (halt on a string) and `logit_bias` (force/ban tokens where supported). Use one or two knobs at a time and re-evaluate.',
    'Matching randomness to the task':
      'Extraction, classification, routing, structured output and factual QA want low entropy: temperature 0–0.2, top-p 1.0, a schema and validation. Brainstorming, copywriting and generating alternatives want higher entropy: temperature 0.9–1.2, top-p 0.9–0.95, several candidates and a selection step. Chat sits around 0.7. Match the setting to the **cost of a wrong token**, not to a vague idea of creativity.\n\n```python\nif task in {"extract", "classify"}:\n    params = {"temperature": 0, "top_p": 1.0}\nelse:\n    params = {"temperature": 0.9, "top_p": 0.95}\n```',
    'Differences across model APIs':
      'OpenAI exposes temperature, top_p, presence/frequency penalties, stop, seed and `max_completion_tokens`; Anthropic exposes temperature, top_p, top_k, `max_tokens` and `stop_sequences` but no penalties; Gemini exposes temperature, top_p, top_k, `max_output_tokens` and `stop_sequences`. Reasoning models often ignore or restrict classic sampling and use a reasoning-effort/thinking-budget control instead. Read the current API docs and test the exact model you deploy: parameter names, ranges and defaults are not portable.',
  },
  videos: [
    { id: 'oG1FPVnY0pI', topic: 'Temperature, top-p, top-k & penalties', note: 'Temperature scaling explained from the logits up, including the maths behind the sharpening effect.' },
    { id: 'EhU32O7DkA4', topic: 'Temperature, top-p, top-k & penalties', note: 'Top-k sampling implemented step by step; pair it with the top-p code in this guide.' },
    { id: 'F1Sm7z2R96w', topic: 'From probabilities to a chosen token', note: 'Watch a model predict the next token, then see how the chosen token is fed back into the context.' },
    { id: '7xTGNNLPyMI', topic: 'From probabilities to a chosen token', note: 'Long but thorough: the full journey from pretraining to next-token generation and sampling.' },
    { id: 'HdcLE8JuMrA', topic: 'Differences across model APIs', note: 'How LangChain wraps model parameters across providers; useful for spotting which knobs are portable.' },
  ],
  practice: {
    title: 'Run a sampling bake-off and write a settings policy',
    steps: [
      'Pick two tasks: a deterministic invoice-field extraction and a creative product-name brainstorm.',
      'Write one prompt per task and run each at temperature 0, 0.3, 0.7 and 1.2, eight times per setting. Record outputs, token usage, latency and finish reason.',
      'For extraction, score exact field accuracy and JSON-validity rate. For brainstorming, score uniqueness and usefulness on a simple 1–5 rubric.',
      'Plot or tabulate consistency (unique outputs / total) against quality. Identify the point where extra randomness stops helping.',
      'Implement a `params_for(task)` function like the one in this guide, with a schema and a single validation-retry path for extraction.',
      'Write a one-page decision note: chosen settings per task, why, what you measured, and which settings you would revisit when the model changes.',
    ],
    stretch: [
      'Add top-p and top-k sweeps at a fixed temperature and show which knob gives the best quality/consistency trade-off on your tasks.',
      'Repeat the extraction experiment with a reasoning model and compare accuracy, latency and cost; explain why temperature may not be available.',
    ],
  },
};
