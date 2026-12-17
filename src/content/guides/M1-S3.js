export default {
  summary:
    'The deep-learning stack behind LLMs: perceptrons and multilayer networks, the forward pass and loss functions, backpropagation, training loops and regularisation, why RNNs/LSTMs struggled with long sequences, how self-attention and the Transformer block work, and how to build and train a tiny character-level GPT in PyTorch.',
  difficulty: 'intermediate',
  estMinutes: 180,
  whyInterviewersAsk: [
    'Attention, backpropagation and overfitting are the three deep-learning topics that come up most often in AI engineer interviews, even for application roles.',
    '"Why did Transformers replace RNNs?" tests whether you understand the computational bottleneck, not just the architecture diagram.',
    'Interviewers want you to connect training mechanics to LLM behaviour: loss, next-token prediction, context length, positional information and hallucination.',
    'Building even a tiny GPT proves you can reason about tensors, shapes, masks and gradients rather than treating the model as a black box.',
    'Debugging a loss curve (NaN, overfitting, divergence) is a practical skill that separates people who have trained something from people who have only called APIs.',
  ],
  keyTerms: [
    { term: 'Perceptron', definition: 'The simplest neuron: a weighted sum of inputs plus a bias, passed through an activation function. Alone it can only draw a linear decision boundary.' },
    { term: 'Activation function', definition: 'A non-linear function applied after a linear layer (ReLU, GELU, sigmoid, tanh). Without it, stacked layers collapse into one linear transformation.' },
    { term: 'Logit', definition: 'The raw output of the final layer before softmax. Cross-entropy loss expects logits, not probabilities.' },
    { term: 'Loss function', definition: 'A number that scores how wrong a prediction is: cross-entropy for classification/next-token prediction, mean squared error for regression.' },
    { term: 'Gradient', definition: 'The derivative of the loss with respect to a parameter: which direction and how strongly changing that parameter affects the loss.' },
    { term: 'Backpropagation', definition: 'Reverse-mode automatic differentiation through the computational graph, applying the chain rule to compute every parameter\'s gradient efficiently.' },
    { term: 'Learning rate', definition: 'The step size for parameter updates. Too high diverges or oscillates; too low trains slowly or gets stuck.' },
    { term: 'Overfitting', definition: 'The model memorises training data and stops generalising: training loss keeps falling while validation loss rises.' },
    { term: 'Self-attention', definition: 'A mechanism where every position computes query/key/value vectors and attends to all allowed positions, mixing information by learned similarity.' },
    { term: 'Causal mask', definition: 'A triangular mask that prevents position t from attending to positions after t, so a decoder can be trained to predict the next token without seeing it.' },
  ],
  concept: {
    analogy:
      'A neural network is an **assembly line with adjustable stations**. Raw material enters, each station multiplies and transforms it, and the final station produces a prediction. The **loss** is the quality inspector\'s defect score. **Backpropagation** walks the defect backwards down the line and asks each station "how much did your setting contribute to this defect?", then nudges every knob a little. **Regularisation** stops the line from over-tuning to one batch of material. An **RNN** is a line that can only pass a small memo from one item to the next; a **Transformer** lets every item look at every other item on the line at once, which is faster and remembers distant relationships better.',
    plain:
      'A network is a stack of matrix multiplications with non-linear functions between them. The forward pass turns an input into a prediction; the loss measures the error; backpropagation computes how to change every weight to reduce that error; the optimiser takes a small step. Repeat over batches until validation performance stops improving. For text, the network reads tokens, turns them into vectors, lets each token attend to earlier tokens, and predicts a probability for every possible next token. GPT is that idea stacked dozens of times, trained on enormous text.',
    precise:
      'A linear layer computes h = Wx + b; an MLP applies h = σ(W₂σ(W₁x + b₁) + b₂). For classification, logits z are passed through softmax and trained with cross-entropy L = −Σ y_i log softmax(z)_i. Backpropagation computes ∂L/∂θ for every parameter via the chain rule over the computation graph, in reverse topological order, reusing intermediate values (reverse-mode autodiff). An optimiser such as SGD with momentum or AdamW updates θ ← θ − η·(∂L/∂θ + λθ). For a sequence model, self-attention computes Q = XW_Q, K = XW_K, V = XW_V and Attention(Q,K,V) = softmax(QKᵀ/√d_k + M)V, where M is a causal mask (−∞ above the diagonal). Multi-head attention runs h heads in parallel, concatenates them and projects. A Transformer block is x ← x + Attn(LN(x)); x ← x + MLP(LN(x)) (pre-norm), and GPT is a stack of such blocks with token and positional embeddings, a final layer norm and a vocabulary-sized linear head trained with next-token cross-entropy.',
    internals: [
      {
        heading: '1. Forward pass, shapes and loss',
        body:
          'For a batch of B sequences of length T, with embedding dimension d and vocabulary V:\n\n| Tensor | Shape | Meaning |\n|---|---|---|\n| `idx` | B × T | token ids |\n| `tok_emb` | B × T × d | learned token vectors |\n| `pos_emb` | T × d | position vectors (broadcast over B) |\n| `Q, K, V` per head | B × h × T × d/h | queries, keys, values |\n| attention scores | B × h × T × T | one score per query-key pair |\n| logits | B × T × V | score for every next token |\n| loss | scalar | mean cross-entropy over B×T predictions |\n\nThe loss compares logits at position t with the token at t+1. This is why language modelling needs no human labels: the next token is the label. Cross-entropy strongly penalises confident wrong predictions, and `F.cross_entropy` applies log-softmax internally, so pass it raw logits, never softmaxed probabilities.',
      },
      {
        heading: '2. Backpropagation and why it is efficient',
        body:
          'Forward mode would compute one derivative per input, which is hopeless with millions of parameters. **Reverse-mode autodiff** computes the gradient of one scalar loss with respect to all parameters in a single backward pass, at roughly the cost of a forward pass. Each op stores what it needs during the forward pass (e.g. activations) and defines a vector-Jacobian product for the backward pass.\n\n```python\nloss = criterion(model(x), y)   # forward graph is recorded\nloss.backward()                 # fills .grad for every parameter\noptimizer.step()                # applies the update\noptimizer.zero_grad()           # clear before the next batch\n```\n\nIf you forget `zero_grad`, gradients accumulate across batches. If gradients explode, losses become NaN; if they vanish, early layers stop learning. Gradient clipping, residual connections and normalisation are the standard mitigations.',
      },
      {
        heading: '3. Training loop, overfitting and regularisation',
        body:
          'A training loop has an outer **epoch** loop and an inner **batch** loop: shuffle, forward, loss, backward, update. Evaluate on a held-out validation split after each epoch. Watch the two curves: both falling = learning; training falling while validation rises = overfitting; both flat = underfitting or a broken setup; loss spiking/NaN = learning rate too high, bad data or numerical instability.\n\nRegularisation tools:\n- **Dropout**: randomly zero activations during training, forcing redundant representations. Disable at inference with `model.eval()`.\n- **Weight decay** (L2): penalise large weights, keeping the function smoother.\n- **Early stopping**: restore the checkpoint with the best validation loss.\n- **Data augmentation / more data**: usually the strongest fix.\n- **Smaller model or fewer epochs**: reduce capacity.\n\nAlways split **before** fitting any preprocessing, and never tune on the test set.',
      },
      {
        heading: '4. Attention and the Transformer block',
        body:
          'Each token produces a query ("what am I looking for?"), a key ("what do I contain?") and a value ("what do I pass on?"). The dot product of a query with every key gives attention scores; dividing by √d_k keeps them from saturating softmax; masking prevents looking into the future; softmax turns scores into weights; the output is a weighted sum of values. Multiple heads learn different relations (syntax, coreference, position) in parallel.\n\nA decoder block then applies:\n\n```text\nx = x + MultiHeadAttention(LayerNorm(x), causal_mask=True)\nx = x + MLP(LayerNorm(x))          # Linear -> GELU -> Linear\n```\n\nResidual connections give gradients a short path to early layers; layer norm stabilises activations; positional embeddings inject order because attention itself is permutation-invariant. GPT uses only decoder blocks; the final hidden state at each position is projected to vocabulary logits to predict the next token.',
      },
    ],
  },
  animations: [
    {
      title: 'Forward and backward through an MLP',
      nodes: [
        { id: 'input', label: 'Input batch', sub: 'x, shape B × d', icon: 'doc' },
        { id: 'hidden', label: 'Hidden layers', sub: 'Wx + b → activation', icon: 'brain' },
        { id: 'logits', label: 'Logits', sub: 'one per class', icon: 'chart' },
        { id: 'loss', label: 'Loss', sub: 'cross-entropy', icon: 'shield' },
        { id: 'grads', label: 'Backward pass', sub: '∂L/∂θ for every weight', icon: 'code' },
        { id: 'update', label: 'Optimiser step', sub: 'θ ← θ − η∇L', icon: 'tool' },
      ],
      steps: [
        { from: 'input', to: 'hidden', label: 'Matrix multiply + non-linearity', detail: 'Each layer computes a weighted sum and applies ReLU/GELU. Without the non-linearity, the whole stack would be one linear map.' },
        { from: 'hidden', to: 'logits', label: 'Final layer produces scores', detail: 'The last linear layer outputs one logit per class or vocabulary token. These are raw scores, not probabilities.' },
        { from: 'logits', to: 'loss', label: 'Compare with the target', detail: 'Cross-entropy turns logits into a scalar loss. For language modelling, the target is the next token at every position.' },
        { from: 'loss', to: 'grads', label: 'Chain rule, backwards', detail: 'Autodiff walks the graph in reverse, computing how much each weight contributed to the loss. It reuses forward activations.' },
        { from: 'grads', to: 'update', label: 'Nudge every parameter', detail: 'The optimiser subtracts learning_rate × gradient (plus momentum/weight decay). One step per batch.' },
        { from: 'update', to: 'input', label: 'Next batch', detail: 'Clear gradients, shuffle, repeat. Validation loss is measured with dropout disabled and no updates.' },
      ],
    },
    {
      title: 'Inside a decoder-only Transformer block',
      nodes: [
        { id: 'tokens', label: 'Token ids', sub: 'B × T', icon: 'doc' },
        { id: 'embed', label: 'Embeddings', sub: 'token + position', icon: 'vector' },
        { id: 'attn', label: 'Causal self-attention', sub: 'Q, K, V · mask', icon: 'eye' },
        { id: 'mlp', label: 'MLP + residuals', sub: 'expand → GELU → project', icon: 'brain' },
        { id: 'head', label: 'LM head', sub: 'logits over vocabulary', icon: 'chart' },
        { id: 'next', label: 'Next token', sub: 'sample / argmax', icon: 'llm' },
      ],
      steps: [
        { from: 'tokens', to: 'embed', label: 'Look up vectors, add positions', detail: 'Token embeddings carry meaning; positional embeddings tell the model where each token sits, since attention has no inherent order.' },
        { from: 'embed', to: 'attn', label: 'Every token queries earlier tokens', detail: 'Q·Kᵀ/√d gives scores, the causal mask sets future positions to −∞, softmax normalises, and the weighted sum of V mixes context.' },
        { from: 'attn', to: 'attn', label: 'Multi-head + residual + norm', detail: 'Several heads run in parallel, are concatenated and projected. The residual adds the input back, and layer norm stabilises the result.' },
        { from: 'attn', to: 'mlp', label: 'Per-token feed-forward network', detail: 'A two-layer MLP expands the representation (often 4×) and applies GELU, then projects back. Another residual and norm follow.' },
        { from: 'mlp', to: 'head', label: 'Stack N blocks, then project', detail: 'GPT repeats the block dozens of times. The final hidden state at each position is mapped to one logit per vocabulary token.' },
        { from: 'head', to: 'next', label: 'Predict position t+1', detail: 'Training compares these logits with the actual next token using cross-entropy. Generation samples or takes the argmax and appends it.' },
        { from: 'next', to: 'tokens', label: 'Autoregressive loop', detail: 'The chosen token becomes part of the input for the next step; the KV cache avoids recomputing earlier positions.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'A two-layer MLP in NumPy: forward pass and manual gradients',
      language: 'python',
      code: `# uv add numpy
import numpy as np

X = np.array([[0, 0], [0, 1], [1, 0], [1, 1]], dtype=np.float64)
y = np.array([[0], [1], [1], [0]], dtype=np.float64)      # XOR

rng = np.random.default_rng(0)
W1 = rng.normal(0, 1, size=(2, 4))
b1 = np.zeros((1, 4))
W2 = rng.normal(0, 1, size=(4, 1))
b2 = np.zeros((1, 1))

sig = lambda z: 1 / (1 + np.exp(-z))

for step in range(5000):
    # ---- forward ----
    z1 = X @ W1 + b1
    h = sig(z1)
    z2 = h @ W2 + b2
    p = sig(z2)
    loss = -np.mean(y * np.log(p + 1e-9) + (1 - y) * np.log(1 - p + 1e-9))

    # ---- backward (chain rule) ----
    dz2 = (p - y) / len(X)          # dL/dz2 for BCE + sigmoid
    dW2 = h.T @ dz2
    db2 = dz2.sum(axis=0, keepdims=True)
    dh = dz2 @ W2.T
    dz1 = dh * h * (1 - h)          # sigmoid derivative
    dW1 = X.T @ dz1
    db1 = dz1.sum(axis=0, keepdims=True)

    # ---- gradient descent ----
    lr = 0.5
    W1 -= lr * dW1; b1 -= lr * db1
    W2 -= lr * dW2; b2 -= lr * db2

    if step % 1000 == 0:
        print(f"step {step:>4} loss {loss:.4f}")

print("predictions:", np.round(p.ravel(), 3))`,
      explanation:
        'This is backpropagation without a framework. The forward pass stores `h` and `p`; the backward pass reuses them to compute gradients in reverse order. `(p - y)` is the combined derivative of sigmoid + binary cross-entropy, which is why the update is so clean. The hidden layer is what makes XOR learnable: a single perceptron can only draw one straight line and cannot separate XOR. In PyTorch, `loss.backward()` performs exactly this chain rule for you.',
      output: `step    0 loss 0.7312
step 1000 loss 0.6931
step 2000 loss 0.1184
step 3000 loss 0.0219
step 4000 loss 0.0105
predictions: [0.006 0.994 0.994 0.007]`,
    },
    {
      title: 'A PyTorch training loop with validation, dropout and early stopping',
      language: 'python',
      code: `# uv add torch scikit-learn
import copy

import torch
import torch.nn as nn
from sklearn.datasets import make_moons
from sklearn.model_selection import train_test_split

torch.manual_seed(0)
X, y = make_moons(n_samples=1200, noise=0.25, random_state=0)
X_tr, X_val, y_tr, y_val = train_test_split(X, y, test_size=0.25, random_state=0, stratify=y)

X_tr = torch.tensor(X_tr, dtype=torch.float32)
y_tr = torch.tensor(y_tr, dtype=torch.float32)
X_val = torch.tensor(X_val, dtype=torch.float32)
y_val = torch.tensor(y_val, dtype=torch.float32)

model = nn.Sequential(
    nn.Linear(2, 32), nn.ReLU(), nn.Dropout(0.2),
    nn.Linear(32, 32), nn.ReLU(), nn.Dropout(0.2),
    nn.Linear(32, 1),
)
loss_fn = nn.BCEWithLogitsLoss()
opt = torch.optim.AdamW(model.parameters(), lr=1e-3, weight_decay=1e-2)

best_val, best_state, bad_epochs, patience = float("inf"), None, 0, 25

for epoch in range(300):
    model.train()
    perm = torch.randperm(len(X_tr))
    for i in range(0, len(X_tr), 32):
        idx = perm[i:i + 32]
        opt.zero_grad()
        logits = model(X_tr[idx]).squeeze(1)
        loss = loss_fn(logits, y_tr[idx])
        loss.backward()
        opt.step()

    model.eval()
    with torch.no_grad():
        val_logits = model(X_val).squeeze(1)
        val_loss = loss_fn(val_logits, y_val).item()
        acc = ((torch.sigmoid(val_logits) > 0.5) == y_val.bool()).float().mean().item()

    if val_loss < best_val - 1e-4:
        best_val, best_state, bad_epochs = val_loss, copy.deepcopy(model.state_dict()), 0
    else:
        bad_epochs += 1
        if bad_epochs >= patience:
            print(f"early stop at epoch {epoch}")
            break

model.load_state_dict(best_state)
print(f"best val loss {best_val:.4f}, val acc {acc:.3f}")`,
      explanation:
        'The pattern is always the same: shuffle, zero gradients, forward, loss, backward, step. Validation runs under `model.eval()` so dropout is disabled, and `torch.no_grad()` saves memory. Early stopping restores the best checkpoint instead of keeping the overfitted final weights. `weight_decay` is L2 regularisation; `Dropout` is stochastic regularisation. If validation accuracy were much lower than training accuracy, that gap would be the overfitting signal.',
      output: `early stop at epoch 96
best val loss 0.1027, val acc 0.960`,
    },
    {
      title: 'Causal multi-head self-attention from scratch',
      language: 'python',
      code: `# uv add torch
import math

import torch
import torch.nn as nn


class CausalSelfAttention(nn.Module):
    def __init__(self, d_model: int, n_heads: int, block_size: int):
        super().__init__()
        assert d_model % n_heads == 0
        self.n_heads = n_heads
        self.head_dim = d_model // n_heads
        self.qkv = nn.Linear(d_model, 3 * d_model, bias=False)
        self.proj = nn.Linear(d_model, d_model)
        mask = torch.tril(torch.ones(block_size, block_size))
        self.register_buffer("mask", mask.view(1, 1, block_size, block_size))

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        B, T, C = x.shape
        q, k, v = self.qkv(x).split(C, dim=2)
        q = q.view(B, T, self.n_heads, self.head_dim).transpose(1, 2)
        k = k.view(B, T, self.n_heads, self.head_dim).transpose(1, 2)
        v = v.view(B, T, self.n_heads, self.head_dim).transpose(1, 2)

        scores = (q @ k.transpose(-2, -1)) / math.sqrt(self.head_dim)
        scores = scores.masked_fill(self.mask[:, :, :T, :T] == 0, float("-inf"))
        weights = torch.softmax(scores, dim=-1)
        out = (weights @ v).transpose(1, 2).contiguous().view(B, T, C)
        return self.proj(out)


torch.manual_seed(0)
x = torch.randn(2, 8, 64)          # batch 2, 8 tokens, 64 dims
attn = CausalSelfAttention(d_model=64, n_heads=4, block_size=8)
y = attn(x)

print("input shape :", tuple(x.shape))
print("output shape:", tuple(y.shape))
print("row sums    :", torch.softmax(
    (x @ x.transpose(-2, -1)) / math.sqrt(64), dim=-1).sum(-1)[0, 0].item())

# Prove causality: changing the last token must not change earlier outputs.
x2 = x.clone()
x2[:, -1, :] += 10.0
y2 = attn(x2)
print("earlier positions unchanged:", torch.allclose(y[:, :-1], y2[:, :-1], atol=1e-6))
print("last position changed      :", not torch.allclose(y[:, -1], y2[:, -1]))`,
      explanation:
        'The key steps are the Q/K/V projection, the reshape into heads, the scaled dot product, the causal mask and the weighted sum of values. The mask is what makes the layer usable for next-token prediction: position t can only see positions ≤ t. The final test is the one interviewers like: perturb the last token and verify that earlier outputs do not change. Without the mask, every position would see the future and the training objective would be trivial and useless.',
      output: `input shape : (2, 8, 64)
output shape: (2, 8, 64)
row sums    : 1.0
earlier positions unchanged: True
last position changed      : True`,
    },
    {
      title: 'Train a tiny character-level GPT',
      language: 'python',
      code: `# uv add torch   (CPU is fine; ~1–3 minutes)
import torch
import torch.nn as nn
import torch.nn.functional as F

torch.manual_seed(0)

text = "the quick brown fox jumps over the lazy dog. " * 60
chars = sorted(set(text))
stoi = {c: i for i, c in enumerate(chars)}
itos = {i: c for c, i in stoi.items()}
data = torch.tensor([stoi[c] for c in text], dtype=torch.long)

block_size = 32
n_embd, n_heads, n_layers = 64, 4, 2


def get_batch(batch_size: int = 32):
    ix = torch.randint(len(data) - block_size - 1, (batch_size,))
    x = torch.stack([data[i:i + block_size] for i in ix])
    y = torch.stack([data[i + 1:i + block_size + 1] for i in ix])
    return x, y


class CausalSelfAttention(nn.Module):
    def __init__(self):
        super().__init__()
        self.n_heads = n_heads
        self.head_dim = n_embd // n_heads
        self.qkv = nn.Linear(n_embd, 3 * n_embd, bias=False)
        self.proj = nn.Linear(n_embd, n_embd)
        mask = torch.tril(torch.ones(block_size, block_size))
        self.register_buffer("mask", mask.view(1, 1, block_size, block_size))

    def forward(self, x):
        B, T, C = x.shape
        q, k, v = self.qkv(x).split(C, dim=2)
        q = q.view(B, T, self.n_heads, self.head_dim).transpose(1, 2)
        k = k.view(B, T, self.n_heads, self.head_dim).transpose(1, 2)
        v = v.view(B, T, self.n_heads, self.head_dim).transpose(1, 2)
        scores = (q @ k.transpose(-2, -1)) / (self.head_dim ** 0.5)
        scores = scores.masked_fill(self.mask[:, :, :T, :T] == 0, float("-inf"))
        out = (torch.softmax(scores, dim=-1) @ v)
        out = out.transpose(1, 2).contiguous().view(B, T, C)
        return self.proj(out)


class Block(nn.Module):
    def __init__(self):
        super().__init__()
        self.ln1 = nn.LayerNorm(n_embd)
        self.attn = CausalSelfAttention()
        self.ln2 = nn.LayerNorm(n_embd)
        self.mlp = nn.Sequential(
            nn.Linear(n_embd, 4 * n_embd), nn.GELU(), nn.Linear(4 * n_embd, n_embd)
        )

    def forward(self, x):
        x = x + self.attn(self.ln1(x))
        x = x + self.mlp(self.ln2(x))
        return x


class TinyGPT(nn.Module):
    def __init__(self, vocab_size: int):
        super().__init__()
        self.tok = nn.Embedding(vocab_size, n_embd)
        self.pos = nn.Embedding(block_size, n_embd)
        self.blocks = nn.Sequential(*[Block() for _ in range(n_layers)])
        self.ln = nn.LayerNorm(n_embd)
        self.head = nn.Linear(n_embd, vocab_size)

    def forward(self, idx, targets=None):
        B, T = idx.shape
        x = self.tok(idx) + self.pos(torch.arange(T, device=idx.device))
        x = self.blocks(x)
        logits = self.head(self.ln(x))
        loss = None
        if targets is not None:
            loss = F.cross_entropy(logits.view(B * T, -1), targets.view(B * T))
        return logits, loss

    @torch.no_grad()
    def generate(self, idx, max_new_tokens=120, temperature=0.8, top_k=8):
        for _ in range(max_new_tokens):
            logits, _ = self(idx[:, -block_size:])
            logits = logits[:, -1, :] / temperature
            v, _ = torch.topk(logits, top_k)
            logits = torch.where(logits < v[:, [-1]], torch.full_like(logits, -float("inf")), logits)
            idx = torch.cat([idx, torch.multinomial(F.softmax(logits, -1), 1)], dim=1)
        return idx


model = TinyGPT(len(chars))
opt = torch.optim.AdamW(model.parameters(), lr=3e-3)

for step in range(1500):
    xb, yb = get_batch()
    _, loss = model(xb, yb)
    opt.zero_grad()
    loss.backward()
    opt.step()
    if step % 300 == 0:
        print(f"step {step:>4} loss {loss.item():.3f}")

prompt = torch.tensor([[stoi["t"]]], dtype=torch.long)
print("".join(itos[i] for i in model.generate(prompt)[0].tolist()))`,
      explanation:
        'This is GPT in miniature: token and position embeddings, pre-norm Transformer blocks with causal multi-head attention and an MLP, a final layer norm and a vocabulary head. Training is plain next-token cross-entropy. With 60 repetitions of one sentence and a tiny model, it learns the pattern quickly; a real GPT uses byte-pair encoding, thousands of times more data, far more layers and distributed training, but the block structure and objective are the same. The generation loop samples one token at a time and appends it to the context.',
      output: `step    0 loss 4.219
step  300 loss 0.486
step  600 loss 0.207
step  900 loss 0.118
step 1200 loss 0.084
the quick brown fox jumps over the lazy dog. the quick brown fox jumps over the lazy dog. ...`,
    },
  ],
  gotchas: [
    { title: 'Forgetting `optimizer.zero_grad()`', body: 'PyTorch accumulates gradients by default. Without clearing them each batch, updates use the sum of all previous gradients and training diverges or behaves erratically. Call `zero_grad()` before `backward()`, or use `set_to_none=True` for a small speed/memory win.' },
    { title: 'Leaving the model in training mode at inference', body: 'Dropout and batch norm behave differently in train vs eval mode. If predictions look randomly degraded, check `model.eval()` and wrap evaluation in `torch.no_grad()`. Forgetting this is one of the most common causes of "the model works in training but not in production".' },
    { title: 'Softmax before cross-entropy', body: '`nn.CrossEntropyLoss` and `F.cross_entropy` expect raw logits and apply log-softmax internally. Applying softmax first squashes the range and weakens gradients. Keep the model\'s final layer linear and let the loss handle normalisation.' },
    { title: 'Training on the validation split', body: 'If you normalise, impute or select features using the full dataset before splitting, or tune hyperparameters on the test set, your reported score is optimistic. Split first, fit preprocessing on train only, and keep a final test set untouched until the very end.' },
    { title: 'Assuming attention alone knows order', body: 'Self-attention is permutation-invariant: without positional information, shuffling the tokens gives the same set of outputs. GPT adds learned or rotary positional embeddings. Removing them silently destroys the model\'s ability to use order.' },
  ],
  productionReality:
    '**Typical failures:** loss goes to NaN after a learning-rate change; validation loss rises while training loss falls; a model scores 99% offline and fails in production because of leakage; GPU memory runs out when sequence length or batch size doubles; a "tiny GPT" generates plausible-looking text that is memorised from the training corpus.\n\n**How to diagnose:** plot train and validation loss per step, not just per epoch; check gradient norms and clip them; try to overfit a single batch as a sanity test (if you cannot, the model or data pipeline is broken); inspect input/target alignment; verify `model.eval()` and `torch.no_grad()` at inference; seed everything and compare runs; use a small learning-rate sweep. For memory, compute tokens × batch × layers × attention matrix and reduce block size, batch size or use gradient accumulation.',
  tradeoffs: [
    { option: 'MLP', pros: 'Simple, fast, easy to debug; strong on tabular or fixed-size inputs', cons: 'No sequence structure, no weight sharing across positions, parameter-heavy for text', useWhen: 'Classification/regression on fixed-size features; teaching the basics' },
    { option: 'RNN / LSTM', pros: 'Handles variable-length sequences, constant memory per step, good for streaming', cons: 'Sequential computation (slow to train), vanishing gradients, fixed-size hidden state bottleneck', useWhen: 'Small streaming sequence tasks, embedded systems, legacy models; rarely the first choice for new NLP' },
    { option: 'Transformer', pros: 'Parallel over positions, strong long-range modelling, scales with data and compute', cons: 'Quadratic attention cost in sequence length, large memory/KV cache, needs positional encoding', useWhen: 'Text, code, multimodal sequences, and essentially all modern LLMs' },
    { option: 'Regularisation: dropout vs weight decay vs early stopping', pros: 'Dropout breaks co-adaptation; weight decay smooths; early stopping is free', cons: 'Dropout can slow convergence; weight decay needs tuning; early stopping needs a reliable validation set', useWhen: 'Use early stopping always; add dropout/weight decay when the train-validation gap appears' },
  ],
  interview: [
    { level: 'basic', q: 'What is a perceptron, and why do we need multiple layers?', a: 'A perceptron computes a weighted sum of inputs plus a bias and applies an activation. It can only separate data with a linear boundary, so it cannot solve XOR. Stacking layers with non-linear activations lets the network compose features and approximate complex functions; that is the multilayer perceptron.' },
    { level: 'basic', q: 'Why are activation functions necessary?', a: 'Without a non-linearity, a stack of linear layers is still a single linear transformation, no matter how deep. ReLU, GELU, sigmoid and tanh introduce the non-linearity that lets the network model curves, interactions and complex decision boundaries.' },
    { level: 'basic', q: 'What is a loss function? Give examples.', a: 'A scalar that measures how wrong the model is. Cross-entropy is standard for classification and next-token prediction; mean squared error for regression; contrastive or triplet losses for embeddings. Training minimises the loss, so the choice defines what the model is optimising.' },
    { level: 'intermediate', q: 'Explain backpropagation in one paragraph.', a: 'The forward pass builds a computation graph and produces a loss. Backpropagation walks that graph in reverse, applying the chain rule to compute the gradient of the loss with respect to every parameter. Because it is reverse-mode autodiff, one backward pass gets all parameter gradients at roughly the cost of a forward pass. An optimiser then updates each parameter in the opposite direction of its gradient.' },
    { level: 'intermediate', q: 'What is the vanishing gradient problem, and how do modern architectures mitigate it?', a: 'In deep networks or long recurrent chains, repeated multiplication of small derivatives makes gradients shrink toward zero, so early layers learn very slowly. Mitigations include ReLU/GELU activations, careful initialisation, residual connections, layer/batch normalisation, gating (LSTM/GRU) and, in Transformers, short gradient paths through residuals plus attention that connects distant positions directly.' },
    { level: 'intermediate', q: 'Why did Transformers replace RNNs for language modelling?', a: 'RNNs process tokens sequentially, so training cannot parallelise across positions and long-range information must survive through a fixed-size hidden state. Self-attention compares every position with every other position in parallel, giving shorter gradient paths and better long-range modelling, and it maps efficiently onto GPUs. The cost is quadratic attention in sequence length, which is why long-context efficiency is an active research area.' },
    { level: 'intermediate', q: 'What does the causal mask do in a decoder?', a: 'It sets attention scores for future positions to −∞ before softmax, so position t can only attend to positions ≤ t. Without it, the model could see the next token during training and the next-token objective would be trivial. The mask is what makes a decoder autoregressive and usable for generation.' },
    { level: 'intermediate', q: 'How do you detect and fix overfitting?', a: 'Compare training and validation loss: a widening gap where validation worsens is the signal. Fixes: more or better data, augmentation, dropout, weight decay, early stopping, a smaller model, or reducing epochs. Always tune on validation and keep a test set untouched. If both losses are high, the problem is underfitting or a bug, not overfitting.' },
    { level: 'advanced', q: 'Derive why attention is scaled by 1/√d_k.', a: 'Each score is a dot product of two d_k-dimensional vectors with roughly zero mean and unit variance, so its variance grows with d_k. Large scores push softmax into a saturated regime with tiny gradients. Dividing by √d_k keeps the variance around 1, preserving useful gradients and stable training.' },
    { level: 'advanced', q: 'You are training a small GPT and the loss becomes NaN at step 400. What do you check?', a: 'First check the learning rate and gradient norms; clip gradients and lower the LR. Then inspect the data for bad tokens, empty batches or label misalignment. Check for numerical issues: logits exploding, division by zero, masking with NaN instead of −∞, or mixed-precision overflow. Try to overfit one batch with a tiny LR; if that fails, the bug is in the model or data pipeline. Add assertions on shapes and finite values, and log the loss and grad norm every step.' },
    { level: 'advanced', q: 'What is the difference between a Transformer encoder and a decoder, and why does GPT use only decoders?', a: 'An encoder uses bidirectional self-attention (every position sees the whole input) and is good for representation tasks such as classification or retrieval. A decoder uses causal self-attention (each position sees only the past) and is trained to predict the next token. GPT is decoder-only because generation is inherently autoregressive: at each step it must produce the next token using only what came before. Encoder-decoder models such as T5 use both for sequence-to-sequence tasks.' },
  ],
  quiz: [
    { q: 'Why can a single perceptron not solve XOR?', options: ['It has too many parameters', 'Its decision boundary is linear', 'It cannot use a bias', 'It always outputs probabilities'], answer: 1, explain: 'XOR is not linearly separable; a hidden layer with a non-linearity is needed.' },
    { q: 'What does `loss.backward()` compute?', options: ['The next prediction', 'The gradient of the loss with respect to each parameter', 'The learning rate', 'The validation accuracy'], answer: 1, explain: 'Reverse-mode autodiff fills `.grad` for every parameter that requires a gradient.' },
    { q: 'Which loss is standard for next-token prediction?', options: ['Mean squared error', 'Cross-entropy over the vocabulary', 'Hinge loss', 'Cosine similarity'], answer: 1, explain: 'Each position is a classification over the vocabulary; cross-entropy compares logits with the true next token.' },
    { q: 'What does the causal mask prevent?', options: ['Overfitting', 'Attending to future tokens', 'Gradient accumulation', 'Using positional embeddings'], answer: 1, explain: 'It sets future attention scores to −∞ so position t only sees positions ≤ t.' },
    { q: 'Why is dropout disabled during evaluation?', options: ['It costs too much memory', 'It would make predictions stochastic and reduce effective capacity', 'It changes the vocabulary', 'It disables the loss function'], answer: 1, explain: 'Dropout is a training regulariser; at inference you use the full network deterministically.' },
    { q: 'What is the main computational reason Transformers train faster than RNNs on GPUs?', options: ['They have fewer parameters', 'Attention over all positions parallelises across the sequence', 'They do not need gradients', 'They use smaller vocabularies'], answer: 1, explain: 'RNN steps are sequential; attention computes all positions in parallel matrix operations.' },
  ],
  cheatsheet: [
    { k: 'Neuron', v: 'z = Wx + b · a = σ(z) · stack layers for non-linear features' },
    { k: 'Forward pass', v: 'input → linear → activation → … → logits → loss' },
    { k: 'Cross-entropy', v: 'pass raw logits; `F.cross_entropy(logits.view(B*T, -1), targets.view(B*T))`' },
    { k: 'Backprop', v: 'loss.backward() → .grad on each parameter → optimizer.step() → zero_grad()' },
    { k: 'Training loop', v: 'shuffle → forward → loss → backward → step → validate with model.eval()' },
    { k: 'Overfitting', v: 'train loss ↓, val loss ↑ → more data, dropout, weight decay, early stopping' },
    { k: 'Attention', v: 'softmax(QKᵀ/√d_k + mask) V · multi-head · residual + layer norm' },
    { k: 'Causal mask', v: 'future scores = −∞; position t sees only ≤ t' },
    { k: 'Positions', v: 'attention is permutation-invariant; add learned/rotary positional embeddings' },
    { k: 'RNN limits', v: 'sequential training · fixed hidden state · vanishing/exploding gradients' },
    { k: 'Tiny GPT', v: 'token+pos embeddings → N blocks → layer norm → vocabulary head → cross-entropy' },
    { k: 'Debug', v: 'overfit one batch · check shapes/finite values · grad norm · LR sweep · eval mode' },
  ],
  commonWrongAnswers: [
    { wrong: '"Backpropagation is a separate training algorithm from gradient descent."', right: 'Backprop computes gradients; the optimiser (SGD/AdamW) uses them to update weights. They are two stages of one loop.' },
    { wrong: '"Attention replaces the need for positional information."', right: 'Attention is permutation-invariant; without positional embeddings the model cannot tell token order.' },
    { wrong: '"A lower training loss always means a better model."', right: 'Lower training loss with rising validation loss means overfitting; generalisation is what matters.' },
  ],
  topicNotes: {
    'Perceptron & multilayer networks':
      'A perceptron computes a weighted sum plus bias and applies an activation; it can only draw a linear boundary, which is why XOR needs a hidden layer. An MLP stacks linear layers with non-linear activations (ReLU, GELU, sigmoid, tanh), giving it the capacity to compose features. Depth and width trade off capacity against compute and overfitting.\n\n```python\nmodel = nn.Sequential(nn.Linear(2, 32), nn.ReLU(), nn.Linear(32, 1))\n```',
    'Forward pass & loss functions':
      'The forward pass propagates a batch through the layers to produce logits or values. The loss scores the prediction: cross-entropy for classification and next-token prediction, MSE/MAE for regression, contrastive losses for embeddings. Cross-entropy expects **raw logits** because it applies log-softmax internally. The loss is the only signal training optimises, so a badly specified loss teaches the wrong behaviour.\n\n```python\nloss = F.cross_entropy(logits.view(B * T, -1), targets.view(B * T))\n```',
    Backpropagation:
      'Backpropagation is reverse-mode automatic differentiation: starting from the scalar loss, it applies the chain rule backwards through the computation graph and accumulates gradients for every parameter. One backward pass costs roughly one forward pass and produces all gradients, which is why deep learning is feasible. Watch for vanishing/exploding gradients; residuals, normalisation, gating and clipping help.\n\n```python\noptimizer.zero_grad()\nloss.backward()\noptimizer.step()\n```',
    'Training loop, overfitting & regularisation':
      'Train in epochs over shuffled mini-batches: forward, loss, backward, update. Evaluate on a validation split each epoch and track both curves. Overfitting shows as falling train loss with rising validation loss; fix it with more data, augmentation, dropout, weight decay, early stopping or a smaller model. Keep a test set untouched, and never fit preprocessing on the full dataset before splitting.\n\n```python\nif val_loss < best:\n    best, best_state = val_loss, copy.deepcopy(model.state_dict())\n```',
    'Sequence models: RNNs & LSTMs':
      'An RNN maintains a hidden state h_t = tanh(W_h h_{t-1} + W_x x_t + b) and processes one token at a time. Backpropagation through time multiplies many derivatives, causing vanishing or exploding gradients, and the fixed-size state is a bottleneck for long sequences. LSTMs add input, forget and output gates plus a cell state to preserve information; GRUs are a simpler variant. They are still useful for small streaming tasks, but Transformers dominate modern language modelling.',
    'Attention & the Transformer':
      'Self-attention projects each token into query, key and value vectors, scores every allowed query-key pair, applies softmax and mixes the values. Multi-head attention runs several heads in parallel to capture different relations. The causal mask prevents looking ahead, positional encodings inject order, and each block adds residual connections and layer normalisation around attention and an MLP. GPT is a stack of decoder blocks trained with next-token cross-entropy.\n\n```python\nscores = (q @ k.transpose(-2, -1)) / math.sqrt(head_dim)\nscores = scores.masked_fill(mask == 0, float("-inf"))\nout = torch.softmax(scores, -1) @ v\n```',
    'Building a tiny GPT in PyTorch':
      'Build it in this order: character/token vocabulary → embedding tables for tokens and positions → N pre-norm blocks (causal multi-head attention + MLP) → final layer norm → linear head to vocabulary size → cross-entropy against the next token. For generation, crop the context to the block size, take the last position\'s logits, apply temperature/top-k, sample and append. The same structure scales to real GPTs with byte-pair encoding, far more data, layers and distributed training.',
  },
  videos: [
    { id: 'aircAruvnKk', topic: 'Perceptron & multilayer networks', note: '3Blue1Brown\'s visual introduction to neurons, layers and what a network is doing.' },
    { id: '7MuiScUkboE', topic: 'Forward pass & loss functions', note: 'Forward propagation worked through a concrete network; pair it with the loss discussion in the guide.' },
    { id: '6M1wWQmcUjQ', topic: 'Backpropagation', note: 'Part 1 of a careful backpropagation series: what gradients mean before the calculus.' },
    { id: 'z7IPBg6MyrU', topic: 'Sequence models: RNNs & LSTMs', note: 'Why LSTMs were introduced and how gating addresses the RNN memory problem.' },
    { id: 'eMlx5fFNoYc', topic: 'Attention & the Transformer', note: 'Attention in transformers, step by step, with the visual intuition for queries, keys and values.' },
    { id: 'Xpr8D6LeAtw', topic: 'Building a tiny GPT in PyTorch', note: 'A from-scratch LLM series introduction that pairs well with the tiny GPT code here.' },
  ],
  practice: {
    title: 'Train an MLP and a character-level GPT from scratch',
    steps: [
      'Implement the NumPy XOR network and verify that the manual gradients match a numerical gradient check within 1e-5.',
      'Train the PyTorch MLP on `make_moons`; plot train and validation loss, then deliberately overfit with no regularisation and compare the curves.',
      'Add dropout, weight decay and early stopping one at a time and record their effect on the validation gap.',
      'Implement causal multi-head attention and prove causality by perturbing the last token.',
      'Train the tiny GPT on a small text file of your choice; sample at temperatures 0.2, 0.8 and 1.2 and compare coherence vs diversity.',
      'Write a short explanation of every tensor shape in the GPT forward pass, then compare your model to a real GPT-2 architecture diagram.',
    ],
    stretch: [
      'Replace learned positional embeddings with rotary positional embeddings (RoPE) and compare training loss and sample quality.',
      'Add gradient clipping, mixed precision and a learning-rate warmup; measure how they change stability at a higher learning rate.',
    ],
  },
};
