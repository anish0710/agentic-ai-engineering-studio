export default {
  summary:
    'The calculus, probability and statistics that make LLMs train and evaluate: gradients and the chain rule, gradient descent and Adam, probability distributions and Bayes, softmax with temperature/top-k/top-p, cross-entropy and perplexity, and statistically sound model comparisons.',
  difficulty: 'intermediate',
  estMinutes: 130,
  whyInterviewersAsk: [
    '"Why does temperature 0 make output deterministic?" and "what is perplexity?" are standard LLM interview questions.',
    'Understanding gradients and learning rates is required to debug fine-tuning runs that diverge or plateau.',
    'Teams make ship/no-ship decisions from eval scores; engineers who ignore sample size and variance ship regressions.',
    'Bayes-style reasoning (base rates, false positives) is essential when you build guardrails and LLM-as-judge classifiers.',
  ],
  keyTerms: [
    { term: 'Derivative', definition: 'The slope of a function at a point: how much the output changes per tiny change in the input.' },
    { term: 'Gradient', definition: 'The vector of partial derivatives of a function with respect to each parameter. It points in the direction of steepest increase.' },
    { term: 'Chain rule', definition: 'The derivative of a composition is the product of the derivatives: d/dx f(g(x)) = f\'(g(x))·g\'(x). Backpropagation is the chain rule applied layer by layer.' },
    { term: 'Learning rate', definition: 'The step size of gradient descent. Too large diverges; too small crawls.' },
    { term: 'Adam', definition: 'An optimiser that keeps running averages of gradients (momentum) and squared gradients to give each parameter its own adaptive step size. AdamW adds decoupled weight decay and is the LLM default.' },
    { term: 'Logits', definition: 'The raw, unnormalised scores a model outputs for each class or token before softmax.' },
    { term: 'Softmax', definition: 'Turns logits into a probability distribution: exp each score and divide by the sum.' },
    { term: 'Temperature', definition: 'A divisor applied to logits before softmax. Below 1 sharpens the distribution (more deterministic), above 1 flattens it (more random).' },
    { term: 'Cross-entropy', definition: 'The average negative log-probability the model assigned to the correct answer. The training loss of every LLM.' },
    { term: 'Perplexity', definition: 'exp(cross-entropy): roughly "how many tokens the model is choosing between" on average. Lower is better.' },
    { term: 'Confidence interval', definition: 'A range that, under repeated sampling, contains the true value a stated percentage of the time (e.g. 95%).' },
  ],
  concept: {
    analogy:
      'Training a model is like **walking down a foggy mountain** to the lowest valley. You cannot see the whole landscape (the loss surface), but you can feel the slope under your feet (the **gradient**) and step downhill (**gradient descent**). The step length is the **learning rate**; Adam is a hiker with good shoes who remembers recent slopes and takes smaller steps on rocky ground. Generating text is like **rolling a weighted die** whose faces are tokens: **softmax** sets the weights, **temperature** makes the die fairer or more loaded, and **top-k/top-p** remove the silly faces before you roll. **Statistics** is how you tell whether the new hiker really reached a lower valley or just got lucky with the fog.',
    plain:
      'A model makes predictions with its parameters, a **loss** function scores how wrong they are, and calculus tells us which direction to nudge every parameter to reduce the loss. Repeating "compute loss → compute gradient → step" millions of times is training. LLMs output a score (logit) for every token in their vocabulary; softmax turns those into probabilities and the loss is −log(probability of the actual next token), which is cross-entropy. At inference we sample from those probabilities, shaped by temperature, top-k and top-p. When we compare two prompts or models on an eval set, each score is an estimate from a sample, so we need error bars before claiming one is better.',
    precise:
      'For a loss L(θ) the gradient ∇θL gives the direction of steepest ascent; gradient descent updates θ ← θ − η∇θL. Stochastic/mini-batch GD estimates the gradient on a batch. Adam maintains mₜ = β₁mₜ₋₁ + (1−β₁)gₜ and vₜ = β₂vₜ₋₁ + (1−β₂)gₜ², bias-corrects them, and updates θ ← θ − η·m̂ₜ/(√v̂ₜ + ε). For logits z ∈ ℝⱽ, softmax(z/T)ᵢ = exp(zᵢ/T)/Σⱼexp(zⱼ/T). Cross-entropy for target y is −log softmax(z)ᵧ, and its gradient w.r.t. the logits is simply **softmax(z) − onehot(y)**. Averaged over N tokens, H = −(1/N)Σ log p(xₜ | x<ₜ) (in nats), and perplexity = exp(H). For an accuracy estimate p̂ on n independent items, the standard error is √(p̂(1−p̂)/n); a 95% interval is roughly p̂ ± 1.96·SE (Wilson intervals behave better near 0 or 1). Paired comparisons on the same items should use paired tests (McNemar, paired bootstrap).',
    internals: [
      {
        heading: '1. From derivative to backpropagation',
        body:
          'For y = f(g(h(x))), the chain rule gives dy/dx = f\'(g(h(x))) · g\'(h(x)) · h\'(x). A neural network is exactly such a composition, with millions of parameters. **Backpropagation** computes the loss, then walks the computation graph backwards multiplying local derivatives, reusing intermediate results so all gradients cost about the same as one extra forward pass. PyTorch\'s autograd records operations during the forward pass and does this for you when you call `loss.backward()`.',
      },
      {
        heading: '2. Learning rate and optimisers',
        body:
          '| Optimiser | Update idea | When |\n|---|---|---|\n| SGD | θ −= η·g | Simple, well-understood; vision models with momentum |\n| SGD + momentum | Accumulate a velocity to smooth noisy gradients | Faster through ravines |\n| Adam | Momentum + per-parameter scaling by √(avg g²) | Default for most deep learning |\n| AdamW | Adam with weight decay applied directly to weights | Default for Transformers / LLM fine-tuning |\n\nTypical LLM fine-tuning learning rates: ~1e-5 to 5e-5 for full fine-tuning, ~1e-4 to 2e-4 for LoRA, with warmup and cosine or linear decay. Loss spiking to NaN usually means the LR is too high (or fp16 overflow); a flat loss means too low or a bug (frozen weights, wrong labels).',
      },
      {
        heading: '3. Softmax, temperature, top-k and top-p',
        body:
          '| Setting | Effect on the distribution |\n|---|---|\n| T → 0 | Approaches argmax (greedy): always the top token |\n| T = 1 | The model\'s raw distribution |\n| T > 1 | Flatter: rarer tokens become likelier, more creative and more errors |\n| top-k = 40 | Keep only the 40 most likely tokens, renormalise |\n| top-p = 0.9 | Keep the smallest set whose cumulative probability ≥ 0.9 (nucleus), renormalise |\n\nTemperature changes the **shape**, top-k/top-p **truncate** the tail. Even at T = 0, provider APIs are not perfectly deterministic because of batching and floating-point non-associativity on GPUs.',
      },
      {
        heading: '4. Why cross-entropy is the LLM loss',
        body:
          'A language model assigns a probability to the actual next token. Maximising the likelihood of the training text = maximising Σ log p(token) = minimising the average **negative log-likelihood**, which is cross-entropy against one-hot targets. It heavily punishes confident mistakes (−log 0.01 = 4.6) and barely rewards over-confidence on correct answers (−log 0.99 = 0.01). Perplexity exp(loss) is easier to interpret: a uniform guess over 50,000 tokens has perplexity 50,000; good LLMs reach single-digit perplexity on ordinary text. Perplexities are only comparable with the **same tokenizer and dataset**.',
      },
      {
        heading: '5. Statistics for comparing models',
        body:
          'With n = 100 eval items and accuracy 80%, the 95% margin of error is about ±8 points; at n = 1000 it is about ±2.5. So "prompt B scored 82% vs prompt A 79% on 100 items" is noise. Because both variants run on the **same items**, use a paired method: count items where only A is right (b) and only B is right (c) and run McNemar\'s test, or bootstrap the per-item difference. Also: fix seeds and temperatures, run LLM outputs multiple times if sampling, report confidence intervals and the number of items, and correct for multiple comparisons if you try 20 prompts.',
      },
    ],
  },
  animations: [
    {
      title: 'One training step: loss → gradient → update',
      nodes: [
        { id: 'batch', label: 'Batch', sub: 'inputs + targets', icon: 'doc' },
        { id: 'model', label: 'Model', sub: 'parameters θ', icon: 'brain' },
        { id: 'loss', label: 'Loss', sub: 'cross-entropy', icon: 'chart' },
        { id: 'grad', label: 'Autograd', sub: 'chain rule backwards', icon: 'code' },
        { id: 'opt', label: 'Optimiser', sub: 'AdamW', icon: 'tool' },
      ],
      steps: [
        { from: 'batch', to: 'model', label: 'Forward pass', detail: 'The model computes logits for every target position using the current parameters θ.' },
        { from: 'model', to: 'loss', label: 'Score predictions', detail: 'Softmax turns logits into probabilities; loss = average −log p(correct token). Uniform guessing over V tokens gives log V.' },
        { from: 'loss', to: 'grad', label: 'loss.backward()', detail: 'Autograd walks the graph in reverse, multiplying local derivatives (chain rule). For the output layer the gradient is simply softmax − onehot.' },
        { from: 'grad', to: 'opt', label: 'Gradients ∇θL', detail: 'Every parameter now has a gradient: the direction that would increase the loss fastest. Gradient clipping caps its norm to avoid spikes.' },
        { from: 'opt', to: 'opt', label: 'Adaptive step', detail: 'AdamW updates momentum and squared-gradient averages, then moves each parameter by roughly η·m̂/√v̂ against its gradient, plus weight decay.' },
        { from: 'opt', to: 'model', label: 'θ updated', detail: 'Parameters shift a little downhill. zero_grad() clears gradients, and the loop repeats with the next batch.' },
      ],
    },
    {
      title: 'Choosing the next token: logits → sampled token',
      nodes: [
        { id: 'llm', label: 'LLM', sub: 'final layer', icon: 'llm' },
        { id: 'temp', label: 'Temperature', sub: 'z / T', icon: 'tool' },
        { id: 'softmax', label: 'Softmax', sub: 'probabilities', icon: 'chart' },
        { id: 'filter', label: 'top-k / top-p', sub: 'truncate tail', icon: 'shield' },
        { id: 'token', label: 'Sampled token', sub: '"Paris"', icon: 'doc' },
      ],
      steps: [
        { from: 'llm', to: 'temp', label: 'Logits for 100K+ tokens', detail: 'For the prompt "The capital of France is", the model outputs a raw score per vocabulary token, e.g. Paris 5.0, Lyon 3.0, London 2.5.' },
        { from: 'temp', to: 'softmax', label: 'Divide by T', detail: 'T = 0.5 doubles the gaps between scores (sharper), T = 2 halves them (flatter). T = 0 is treated as greedy argmax.' },
        { from: 'softmax', to: 'filter', label: 'exp and normalise', detail: 'Paris ≈ 0.81, Lyon ≈ 0.11, London ≈ 0.07, everything else tiny. Probabilities sum to 1.' },
        { from: 'filter', to: 'filter', label: 'Nucleus p = 0.9', detail: 'Sort by probability and keep the smallest prefix reaching 0.9 cumulative: {Paris, Lyon}. The long tail of nonsense tokens is removed, then renormalised.' },
        { from: 'filter', to: 'token', label: 'Sample', detail: 'Draw from the truncated distribution. Most of the time "Paris"; occasionally "Lyon". The token is appended and the loop repeats.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Derivatives and gradient descent from scratch (NumPy)',
      language: 'python',
      code: `# uv add numpy
import numpy as np


# 1) A derivative is a slope; check an analytic derivative numerically
def f(w):
    return w ** 2


def numerical_grad(fn, w, h=1e-5):
    return (fn(w + h) - fn(w - h)) / (2 * h)   # central difference


print(round(numerical_grad(f, 3.0), 3), "vs analytic", 2 * 3.0)

# 2) Fit y = w*x + b by gradient descent on mean squared error
x = np.linspace(0, 1, 50)
y = 3 * x + 2                                   # true w=3, b=2

w, b, lr = 0.0, 0.0, 0.5
for step in range(1000):
    pred = w * x + b
    err = pred - y
    loss = np.mean(err ** 2)
    # Chain rule: dL/dw = mean(2 * err * x), dL/db = mean(2 * err)
    dw = np.mean(2 * err * x)
    db = np.mean(2 * err)
    w -= lr * dw
    b -= lr * db
    if step == 0:
        print(f"step 0 loss {loss:.2f}")
print(f"w={w:.3f} b={b:.3f}")

# 3) Learning rate too large: the same problem diverges
w, b = 0.0, 0.0
for _ in range(20):
    err = w * x + b - y
    w, b = w - 1.5 * np.mean(2 * err * x), b - 1.5 * np.mean(2 * err)
print("lr=1.5 ->", "diverged" if abs(w) > 100 else f"w={w:.2f}")`,
      explanation:
        '- The **central difference** is how you unit-test a hand-written gradient ("gradient checking").\n- The update rule is the whole of gradient descent: compute the loss, its derivative for each parameter via the chain rule, and step against it.\n- With `lr=1.5` each step overshoots the valley by more than it corrects, so parameters explode. This is what a loss going to NaN in a real training run usually means.',
      output: '6.0 vs analytic 6.0\nstep 0 loss 13.06\nw=3.000 b=2.000\nlr=1.5 -> diverged',
    },
    {
      title: 'Autograd, the chain rule and optimisers in PyTorch',
      language: 'python',
      code: `# uv add torch
import math

import torch

# Chain rule: y = sin(x^2)  =>  dy/dx = cos(x^2) * 2x
x = torch.tensor(1.0, requires_grad=True)
y = torch.sin(x ** 2)
y.backward()
print(round(x.grad.item(), 4), round(math.cos(1.0) * 2, 4))

# Minimise f(p) = (p - 3)^2 with SGD and with Adam
for name, opt_cls in [("SGD", torch.optim.SGD), ("Adam", torch.optim.Adam)]:
    p = torch.tensor(0.0, requires_grad=True)
    opt = opt_cls([p], lr=0.1)
    for _ in range(200):
        opt.zero_grad()                 # gradients accumulate unless cleared
        loss = (p - 3) ** 2
        loss.backward()                 # dloss/dp = 2(p - 3)
        opt.step()
    print(name, round(p.item(), 2))

# The real-world recipe for Transformer fine-tuning
model = torch.nn.Linear(16, 4)
optimizer = torch.optim.AdamW(model.parameters(), lr=2e-4, weight_decay=0.01)
scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=1000)
xb, yb = torch.randn(8, 16), torch.randint(0, 4, (8,))
loss = torch.nn.functional.cross_entropy(model(xb), yb)
loss.backward()
torch.nn.utils.clip_grad_norm_(model.parameters(), max_norm=1.0)   # avoid spikes
optimizer.step(); scheduler.step(); optimizer.zero_grad()
print("one AdamW step done, lr now", f"{scheduler.get_last_lr()[0]:.6f}")`,
      explanation:
        '- `backward()` applies the chain rule through every recorded operation; the result matches the hand-derived derivative.\n- The `zero_grad → forward → loss → backward → step` loop is identical for a one-parameter toy and a 70B-parameter model.\n- Real fine-tuning adds **AdamW** (decoupled weight decay), a **learning-rate schedule**, and **gradient clipping** for stability.',
      output: '1.0806 1.0806\nSGD 3.0\nAdam 3.0\none AdamW step done, lr now 0.000200',
    },
    {
      title: 'Bayes, softmax with temperature, top-k and top-p sampling',
      language: 'python',
      code: `import numpy as np

# Bayes' rule: a guardrail flags 99% of jailbreaks, but also 5% of normal prompts.
# Only 1% of traffic is a jailbreak. If it flags a prompt, how likely is it a jailbreak?
p_attack, tpr, fpr = 0.01, 0.99, 0.05
p_flag = tpr * p_attack + fpr * (1 - p_attack)
print("P(attack | flag) =", round(tpr * p_attack / p_flag, 3))


def softmax(logits: np.ndarray, temperature: float = 1.0) -> np.ndarray:
    z = logits / temperature
    z = z - z.max()                      # numerical stability: avoids overflow in exp
    e = np.exp(z)
    return e / e.sum()


logits = np.array([2.0, 1.0, 0.1])
for t in (0.5, 1.0, 2.0):
    print(f"T={t}", np.round(softmax(logits, t), 3))

vocab = np.array(["Paris", "Lyon", "London", "banana", "the"])
logits = np.array([5.0, 3.0, 2.5, 0.5, 0.0])
p = softmax(logits)
print(np.round(p, 3))


def top_k_filter(p: np.ndarray, k: int) -> np.ndarray:
    keep = np.argsort(-p)[:k]
    out = np.zeros_like(p)
    out[keep] = p[keep]
    return out / out.sum()


def top_p_filter(p: np.ndarray, top_p: float) -> np.ndarray:
    order = np.argsort(-p)
    cum = np.cumsum(p[order])
    cutoff = np.searchsorted(cum, top_p) + 1      # smallest prefix with cum >= top_p
    out = np.zeros_like(p)
    out[order[:cutoff]] = p[order[:cutoff]]
    return out / out.sum()


print("top-k=3:", vocab[top_k_filter(p, 3) > 0])
print("top-p=0.9:", vocab[top_p_filter(p, 0.9) > 0])

rng = np.random.default_rng(0)
samples = rng.choice(vocab, size=1000, p=top_p_filter(p, 0.9))
print({str(w): int((samples == w).sum()) for w in vocab if (samples == w).any()})`,
      explanation:
        '- **Bayes**: despite a 99% detection rate, only ~17% of flagged prompts are real attacks because attacks are rare (base-rate fallacy). The same maths applies to LLM-as-judge and PII detectors.\n- Subtracting the max logit before `exp` does not change softmax but prevents overflow; every framework does it.\n- Lower temperature sharpens (0.864 for the top token at T=0.5), higher flattens (0.502 at T=2).\n- Top-p adapts to the model\'s confidence: when one token dominates, it keeps few tokens; when the model is unsure, it keeps many. Top-k always keeps exactly k.',
      output: 'P(attack | flag) = 0.167\nT=0.5 [0.864 0.117 0.019]\nT=1.0 [0.659 0.242 0.099]\nT=2.0 [0.502 0.304 0.194]\n[0.81  0.11  0.066 0.009 0.005]\ntop-k=3: [\'Paris\' \'Lyon\' \'London\']\ntop-p=0.9: [\'Paris\' \'Lyon\']\n{\'Paris\': ~880, \'Lyon\': ~120}   (counts vary with the seed)',
    },
    {
      title: 'Cross-entropy, perplexity and a statistically sound A/B comparison',
      language: 'python',
      code: `# uv add torch numpy scipy
import math

import numpy as np
import torch
import torch.nn.functional as F
from scipy.stats import binomtest

# Cross-entropy over a vocabulary of 4 tokens, 3 target positions
targets = torch.tensor([0, 1, 2])
uniform = torch.zeros(3, 4)                       # model has no idea
confident = torch.zeros(3, 4)
confident[torch.arange(3), targets] = 3.0         # correct token gets logit 3
for name, logits in [("uniform", uniform), ("confident", confident)]:
    loss = F.cross_entropy(logits, targets)       # = mean(-log softmax[target])
    print(f"{name:9s} loss={loss.item():.4f}  perplexity={math.exp(loss.item()):.3f}")

# Gradient of cross-entropy w.r.t. logits is softmax - onehot
z = torch.tensor([[2.0, 1.0, 0.1]], requires_grad=True)
F.cross_entropy(z, torch.tensor([0])).backward()
print(z.grad.numpy().round(3))

# --- Comparing two prompts on the SAME 500 eval items ---
rng = np.random.default_rng(42)
n = 500
a = rng.random(n) < 0.78                          # prompt A correct?
b = np.where(rng.random(n) < 0.85, a, ~a)         # B mostly agrees with A
b[rng.choice(n, 20, replace=False)] = True        # ...and fixes some items

acc_a, acc_b = a.mean(), b.mean()
se = math.sqrt(acc_a * (1 - acc_a) / n)
print(f"A={acc_a:.3f} ±{1.96 * se:.3f} (95% CI)   B={acc_b:.3f}")

# McNemar exact test: only the items where the prompts disagree matter
only_a, only_b = int((a & ~b).sum()), int((~a & b).sum())
p_value = binomtest(only_b, only_a + only_b, 0.5).pvalue
print(f"only A right={only_a}, only B right={only_b}, p={p_value:.3f}")

# Paired bootstrap CI for the accuracy difference
diffs = [(b[idx].mean() - a[idx].mean()) for idx in (rng.integers(0, n, n) for _ in range(2000))]
lo, hi = np.percentile(diffs, [2.5, 97.5])
print(f"B - A = {acc_b - acc_a:+.3f}, 95% CI [{lo:+.3f}, {hi:+.3f}]")`,
      explanation:
        '- A uniform model over 4 tokens has loss ln 4 = 1.386 and perplexity exactly 4: "choosing among 4 options". A confident, correct model approaches perplexity 1.\n- The gradient `[-0.341, 0.242, 0.099]` is `softmax - onehot`: push the correct logit up, push the others down in proportion to their probability.\n- For A/B on the same items, **McNemar** ignores items both got right or wrong and tests whether disagreements are lopsided. The paired bootstrap gives an interval for the difference. If the interval includes 0, do not claim B is better.',
      output: 'uniform   loss=1.3863  perplexity=4.000\nconfident loss=0.1392  perplexity=1.149\n[[-0.341  0.242  0.099]]\nA≈0.78 ±0.036 (95% CI)   B≈0.80\nonly A right≈30, only B right≈40, p≈0.2–0.3\nB - A ≈ +0.02, 95% CI roughly [−0.01, +0.05]\n(the A/B numbers depend on the random draw; the method is the point)',
    },
  ],
  gotchas: [
    { title: 'Forgetting `zero_grad()`', body: 'PyTorch **accumulates** gradients across `backward()` calls. Without clearing them each step, updates grow and training becomes erratic. (Accumulating on purpose is how gradient accumulation simulates larger batches.)' },
    { title: 'Applying softmax before `cross_entropy`', body: '`F.cross_entropy` / `nn.CrossEntropyLoss` expects **raw logits** and applies log-softmax internally, in a numerically stable way. Passing probabilities double-softmaxes and silently hurts training.' },
    { title: 'Comparing perplexity across tokenizers', body: 'Perplexity is per token. A model with a bigger vocabulary has fewer, longer tokens, so its per-token perplexity is not comparable. Compare bits-per-byte or use the same tokenizer and dataset.' },
    { title: 'Temperature 0 is not a determinism guarantee', body: 'Hosted APIs can still return different outputs at T = 0 due to batching, mixed-precision maths and model updates. Use `seed` parameters where offered, pin model versions, and design evals to tolerate variation.' },
    { title: 'Declaring a winner on 50 examples', body: 'With 50 items the 95% margin on an 80% accuracy is ±11 points. Compute intervals, use paired tests, and grow the eval set before making decisions on small deltas.' },
    { title: 'Ignoring base rates', body: 'A 95%-accurate classifier for a 1%-prevalence problem produces mostly false positives. Always reason with Bayes and report precision and recall, not just accuracy.' },
  ],
  productionReality:
    '**Training failure modes:** loss NaN (LR too high, fp16 overflow, bad data such as empty sequences), loss flat (LR too low, frozen params, labels masked incorrectly), validation loss rising while training loss falls (overfitting), and loss spikes (bad batches; use gradient clipping and warmup).\n\n**Evaluation failure modes:** non-deterministic generations making scores jump between runs, tiny eval sets, and repeated peeking at the eval set while tuning prompts (overfitting to the eval). Fix seeds and decoding params, run each variant several times when sampling, report CIs and n, keep a held-out test set you touch rarely, and track metrics over time in an experiment tracker.',
  tradeoffs: [
    { option: 'Greedy / T = 0', pros: 'Most consistent, best for extraction, classification and code', cons: 'Can be repetitive; not truly deterministic on hosted APIs', useWhen: 'Structured outputs, tool calls, evals' },
    { option: 'T ≈ 0.7 + top-p 0.9–0.95', pros: 'Natural, varied text with tail removed', cons: 'Less reproducible', useWhen: 'Chat, writing, brainstorming' },
    { option: 'High T (>1)', pros: 'Diverse samples', cons: 'More factual errors and incoherence', useWhen: 'Generating many candidates for later filtering or self-consistency' },
    { option: 'SGD + momentum', pros: 'Less memory, good generalisation in vision', cons: 'Sensitive to LR, slower on Transformers', useWhen: 'CNNs, simple models' },
    { option: 'AdamW', pros: 'Robust default, adaptive per-parameter steps', cons: '2 extra states per parameter (memory)', useWhen: 'Transformers, LLM fine-tuning' },
  ],
  interview: [
    { level: 'basic', q: 'What is a gradient and how does gradient descent use it?', a: 'The gradient is the vector of partial derivatives of the loss with respect to each parameter; it points in the direction the loss increases fastest. Gradient descent moves the parameters a small step in the opposite direction, θ ← θ − η∇L, and repeats. With mini-batches the gradient is an estimate from a sample of data, which is cheaper and adds helpful noise.' },
    { level: 'basic', q: 'What does temperature do in LLM sampling?', a: 'It divides the logits before softmax. T < 1 widens the gaps between scores so the top tokens get even more probability (more focused, more deterministic); T > 1 shrinks the gaps so unlikely tokens become more likely (more diverse, more mistakes). As T → 0 sampling becomes greedy argmax. I use low temperature for extraction, classification and code, and moderate temperature with top-p for creative text.' },
    { level: 'basic', q: 'What is the difference between top-k and top-p sampling?', a: 'Top-k keeps a fixed number k of the most likely tokens and renormalises. Top-p (nucleus) keeps the smallest set of tokens whose cumulative probability reaches p, so the set size adapts: when the model is confident it may keep one or two tokens, when it is unsure it keeps many. Both cut off the long tail of nonsense tokens; top-p is usually preferred because it adapts to confidence.' },
    { level: 'intermediate', q: 'Why is cross-entropy the loss for language models, and what is perplexity?', a: 'Training maximises the likelihood of the real next token. Taking the log turns the product of probabilities into a sum, and minimising the average negative log-probability of the correct token is exactly cross-entropy with one-hot targets. Its gradient w.r.t. logits is the clean softmax − onehot. Perplexity is exp(cross-entropy), the effective number of choices the model is uncertain between per token; uniform over V tokens gives perplexity V. It is only comparable across models with the same tokenizer and dataset.' },
    { level: 'intermediate', q: 'Explain the chain rule and how backpropagation uses it.', a: 'For a composition y = f(g(x)), dy/dx = f\'(g(x))·g\'(x). A network is a long composition of layers, so the derivative of the loss with respect to an early weight is the product of local derivatives along the path. Backprop computes the forward pass, stores intermediates, then goes backwards once, multiplying and accumulating local gradients at each node. That makes computing all gradients about as cheap as a couple of forward passes, instead of perturbing each parameter separately.' },
    { level: 'intermediate', q: 'Why is Adam usually preferred over plain SGD for Transformers?', a: 'Transformer gradients vary hugely in scale across parameters (embeddings, attention, layer norms). Adam keeps a running mean of gradients (momentum, smooths noise) and of squared gradients, dividing by their square root so each parameter gets an adaptive step size. That makes it far less sensitive to the learning rate and much faster to converge. AdamW decouples weight decay from that adaptive scaling, which regularises properly; it is the standard for LLM training and fine-tuning, usually with warmup and cosine decay.' },
    { level: 'intermediate', q: 'A guardrail classifier is 98% accurate. Is that good?', a: 'It depends on the base rate. If 1% of inputs are harmful, a model that says "safe" for everything is 99% accurate. Using Bayes: with 95% recall and a 2% false positive rate on a 1% base rate, precision is 0.0095 / (0.0095 + 0.0198) ≈ 32%, so two-thirds of flags are false alarms. I would ask for precision, recall and the confusion matrix at the expected prevalence, and choose a threshold based on the cost of each error type.' },
    { level: 'advanced', q: 'Prompt B scored 84% and prompt A 81% on a 200-item eval. Your PM wants to ship B. What do you say?', a: 'A 3-point gain on 200 items is within noise: the standard error of each is about √(0.82·0.18/200) ≈ 2.7 points. Because both ran on the same items I would use a **paired** test: count items only A got right vs only B got right and run McNemar, or bootstrap the per-item difference for a confidence interval. If the CI includes zero, I would expand the eval set (or run several samples per item if decoding is stochastic), check per-category slices for regressions, and also compare cost and latency before shipping.' },
    { level: 'advanced', q: 'Your fine-tuning loss suddenly becomes NaN at step 3,000. How do you debug it?', a: 'Check: (1) learning rate and schedule, spikes often happen right after warmup ends; (2) mixed precision overflow, switch fp16 → bf16 or enable loss scaling; (3) gradient norms, log them and add `clip_grad_norm_(…, 1.0)`; (4) the data at that step, e.g. an empty sequence or all-masked labels giving 0/0, or extreme values; (5) operations like log(0) or division by zero in a custom loss. I would resume from the last good checkpoint with a lower LR and clipping, with anomaly detection (`torch.autograd.set_detect_anomaly(True)`) enabled while reproducing.' },
    { level: 'advanced', q: 'How many eval examples do you need to detect a 2-point accuracy improvement?', a: 'For unpaired comparisons at ~80% accuracy, detecting a 2-point difference with 95% confidence and 80% power needs on the order of 6,000 items per variant (n ≈ (1.96 + 0.84)²·2p(1−p)/δ² ≈ 7.84·0.32/0.0004 ≈ 6,300). Paired designs on the same items need far fewer because shared difficulty cancels out; what matters is how often the variants disagree. In practice I estimate disagreement rate from a pilot, use paired tests, and accept that small deltas need large eval sets or should be backed by online A/B tests.' },
  ],
  quiz: [
    { q: 'Logits [2, 1, 0.1] at temperature 0.5 compared with temperature 1 give:', options: ['A flatter distribution', 'The same distribution', 'A sharper distribution with more mass on the top token', 'Negative probabilities'], answer: 2, explain: 'Dividing by 0.5 doubles the gaps between logits, so softmax concentrates on the largest one (0.66 → 0.86).' },
    { q: 'A model that assigns uniform probability over 1,000 tokens has perplexity:', options: ['1', 'ln 1000', '1,000', '0.001'], answer: 2, explain: 'Loss = ln 1000, perplexity = exp(ln 1000) = 1000.' },
    { q: 'What is the gradient of cross-entropy with respect to the logits?', options: ['softmax(z) − onehot(y)', 'onehot(y)', '−log softmax(z)', 'z − y'], answer: 0, explain: 'This clean result is why softmax and cross-entropy are always paired (and fused in frameworks).' },
    { q: 'Your loss explodes to NaN early in training. The most likely first fix is:', options: ['Increase the learning rate', 'Lower the learning rate and add gradient clipping', 'Remove the optimiser', 'Add more layers'], answer: 1, explain: 'Divergence usually comes from steps that are too large; clipping limits spikes.' },
    { q: 'Two prompts were evaluated on the same 300 items. Which test fits best?', options: ['Unpaired t-test on means', 'McNemar\'s test on disagreeing items', 'Chi-square on total word counts', 'No test is needed'], answer: 1, explain: 'Paired binary outcomes on the same items are exactly what McNemar\'s test is designed for.' },
    { q: 'top-p = 0.9 means:', options: ['Keep the 90 most likely tokens', 'Keep tokens with probability ≥ 0.9', 'Keep the smallest set of top tokens whose probabilities sum to ≥ 0.9', 'Sample 90% of the time and use greedy otherwise'], answer: 2, explain: 'Nucleus sampling keeps a variable-size set covering 90% of the probability mass.' },
  ],
  cheatsheet: [
    { k: 'Gradient descent', v: 'θ ← θ − η·∇θL · loop: zero_grad → forward → loss → backward → step' },
    { k: 'Chain rule', v: 'd/dx f(g(x)) = f\'(g(x))·g\'(x) · backprop = chain rule in reverse' },
    { k: 'AdamW defaults', v: 'β=(0.9, 0.999), eps=1e-8, wd≈0.01 · LoRA lr ~1e-4–2e-4, full FT ~1e-5–5e-5' },
    { k: 'Softmax', v: 'exp(zᵢ/T) / Σ exp(zⱼ/T) · subtract max(z) for stability' },
    { k: 'Temperature', v: 'T<1 sharper · T=1 raw · T>1 flatter · T→0 greedy' },
    { k: 'top-k / top-p', v: 'k = fixed count · p = smallest set with cumulative prob ≥ p' },
    { k: 'Cross-entropy', v: '−mean log p(correct) · grad = softmax − onehot · pass logits, not probs' },
    { k: 'Perplexity', v: 'exp(loss) · uniform over V → V · compare only with same tokenizer' },
    { k: 'Bayes', v: 'P(A|B) = P(B|A)·P(A) / P(B) · mind the base rate' },
    { k: 'Accuracy CI', v: 'p̂ ± 1.96·√(p̂(1−p̂)/n) · n=100 → ±8pts, n=1000 → ±2.5pts at 80%' },
    { k: 'Paired comparison', v: 'McNemar on disagreements · paired bootstrap for CI of difference' },
  ],
  commonWrongAnswers: [
    { wrong: '"Temperature 0 makes the API fully deterministic."', right: 'It selects the argmax token, but GPU non-determinism, batching and model updates can still change outputs.' },
    { wrong: '"Lower perplexity always means a better model."', right: 'Only on the same data and tokenizer, and low perplexity does not guarantee helpfulness or truthfulness.' },
    { wrong: '"B scored higher on the eval, so it is better."', right: 'Without a confidence interval or paired test, small differences are often noise.' },
  ],
  topicNotes: {
    'Derivatives, gradients & the chain rule':
      'A derivative is the slope of a function; a gradient collects the partial derivatives for every parameter and points uphill. The chain rule multiplies local derivatives through a composition, which is exactly what backpropagation does through a network.\n\n```python\nx = torch.tensor(1.0, requires_grad=True)\ntorch.sin(x**2).backward()\nprint(x.grad)   # cos(1) * 2 = 1.0806\n```',
    'Gradient descent & optimisers':
      'Gradient descent repeats θ ← θ − η∇L; the learning rate η controls step size (too high diverges, too low crawls). SGD uses mini-batch gradients, momentum smooths them, and Adam/AdamW adapt the step for each parameter using running averages of gradients and squared gradients. AdamW with warmup, cosine decay and gradient clipping is the standard recipe for Transformers.',
    'Probability distributions':
      'A random variable maps outcomes to numbers; a discrete distribution (Bernoulli, binomial, categorical) assigns probabilities that sum to 1. An LLM\'s next-token output is a categorical distribution over the vocabulary. Conditional probability and **Bayes\' rule**, P(A|B) = P(B|A)P(A)/P(B), explain why rare events (attacks, fraud) produce many false positives even with accurate detectors.',
    'Softmax, temperature & sampling':
      'Softmax turns logits into probabilities with exp-and-normalise; dividing logits by temperature first sharpens (T < 1) or flattens (T > 1) the distribution. Top-k keeps the k best tokens and top-p keeps the smallest set covering probability p, both before sampling.\n\n```python\np = np.exp((z - z.max()) / T); p /= p.sum()\n```',
    'Cross-entropy, log-likelihood & perplexity':
      'LLMs are trained to maximise the log-likelihood of real text, which equals minimising cross-entropy: the average −log p(correct next token). Perplexity = exp(cross-entropy) is the effective branching factor; uniform guessing over V tokens gives perplexity V. In PyTorch use `F.cross_entropy(logits, targets)` with raw logits.',
    'Statistics for evaluation':
      'An eval score is an estimate with uncertainty: report mean, n and a confidence interval (≈ p̂ ± 1.96√(p̂(1−p̂)/n) for accuracy). When two models are scored on the same items, use paired methods such as McNemar\'s test or a paired bootstrap, and beware of small eval sets, repeated tuning on the test set and multiple comparisons.',
  },
  videos: [
    { id: 'IHZwWFHWa-w', topic: 'Gradient descent & optimisers', note: '3Blue1Brown: gradient descent, how neural networks learn.' },
    { id: '7z6yXpYk7sw', topic: 'Gradient descent & optimisers', note: 'Batch vs stochastic vs mini-batch gradient descent.' },
    { id: 'vVS4csXRlcQ', topic: 'Gradient descent & optimisers', note: 'SGD with momentum, animated.' },
    { id: 'N5AynalXD9g', topic: 'Gradient descent & optimisers', note: 'Adam optimiser explained in detail.' },
    { id: 'tIeHLnjs5U8', topic: 'Derivatives, gradients & the chain rule', note: '3Blue1Brown: backpropagation calculus and the chain rule.' },
    { id: 'Ilg3gGewQ5U', topic: 'Derivatives, gradients & the chain rule', note: 'Backpropagation, intuitively.' },
    { id: 'HZGCoVF3YvM', topic: 'Probability distributions', note: 'Bayes theorem, the geometry of changing beliefs.' },
    { id: '8idr1WZ1A7Q', topic: 'Statistics for evaluation', note: 'Binomial distributions and judging success rates from small samples.' },
    { id: 'ZA4JkHKZM50', topic: 'Statistics for evaluation', note: 'Probabilities of probabilities: uncertainty about a rate.' },
    { id: 'oG1FPVnY0pI', topic: 'Softmax, temperature & sampling', note: 'Temperature scaling in LLMs, coded.' },
    { id: 'EhU32O7DkA4', topic: 'Softmax, temperature & sampling', note: 'Top-k sampling in LLMs.' },
    { id: '7TKCrt--bWI', topic: 'Cross-entropy, log-likelihood & perplexity', note: 'Measuring the LLM loss function: cross-entropy and perplexity.' },
    { id: 'gb5nm_3jBIo', topic: 'Cross-entropy, log-likelihood & perplexity', note: 'Loss functions in deep learning, including cross-entropy.' },
  ],
  practice: {
    title: 'From gradients to a rigorous prompt A/B test',
    steps: [
      'Implement gradient descent for linear regression in NumPy, verify gradients with central differences, and plot loss for learning rates 0.01, 0.1, 0.5 and 1.5.',
      'Reimplement the same fit in PyTorch with autograd, then swap SGD for AdamW and compare convergence.',
      'Write softmax, temperature, top-k and top-p functions and visualise the distribution for 5 temperatures on a real model\'s logits (e.g. GPT-2 via transformers).',
      'Compute the perplexity of GPT-2 on two short paragraphs (one ordinary, one random words) and explain the difference.',
      'Run two prompts on a 200-item labelled set, then report accuracies with 95% CIs, McNemar\'s p-value and a paired bootstrap CI for the difference.',
    ],
    stretch: [
      'Implement Adam from scratch in NumPy (with bias correction) and check it matches torch.optim.Adam on a toy problem.',
      'Estimate how many eval items you need to detect a 3-point improvement given your measured disagreement rate.',
    ],
  },
};
