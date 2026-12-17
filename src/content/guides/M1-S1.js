export default {
  summary:
    'The linear algebra behind modern AI, explained visually and in NumPy: vectors and embeddings, dot products and cosine similarity, matrices as transformations (and why every layer is a matmul), norms and high-dimensional geometry, and eigenvectors/SVD as the idea behind PCA and LoRA.',
  difficulty: 'intermediate',
  estMinutes: 120,
  whyInterviewersAsk: [
    'Embeddings, vector search and attention are all dot products; interviewers check you understand what the similarity score means.',
    'Shape errors are the #1 bug in model code, and reasoning about (batch, seq, dim) shapes is pure linear algebra.',
    'LoRA, PCA and model compression questions ("why does a rank-8 adapter work?") require low-rank intuition.',
    'Choosing cosine vs dot product vs L2 distance for a vector index is a real design decision with retrieval-quality consequences.',
  ],
  keyTerms: [
    { term: 'Vector', definition: 'An ordered list of numbers, e.g. [0.2, -1.3, 0.7]. Geometrically an arrow from the origin; in AI, an embedding that represents meaning.' },
    { term: 'Dot product', definition: 'Multiply matching entries and add them up: a·b = Σ aᵢbᵢ. Large when the vectors point the same way and are long.' },
    { term: 'Cosine similarity', definition: 'The dot product of two vectors divided by their lengths: the cosine of the angle between them, from -1 (opposite) to 1 (same direction).' },
    { term: 'Matrix', definition: 'A grid of numbers with shape (rows, cols). Multiplying a vector by it applies a linear transformation (rotate, scale, project, mix).' },
    { term: 'Norm', definition: 'A vector\'s length. L2 norm = √(Σ xᵢ²) (straight-line length); L1 norm = Σ |xᵢ| (city-block length).' },
    { term: 'Projection', definition: 'The "shadow" of one vector on another direction or subspace: the component of a that lies along b.' },
    { term: 'Rank', definition: 'The number of independent directions a matrix actually uses. A 4096×4096 matrix of rank 8 can be written as a (4096×8)(8×4096) product.' },
    { term: 'Eigenvector', definition: 'A direction a matrix only stretches (by its eigenvalue λ) and does not rotate: Av = λv.' },
    { term: 'SVD', definition: 'Singular Value Decomposition: any matrix A = UΣVᵀ, i.e. rotate, scale along axes, rotate. Keeping the largest singular values gives the best low-rank approximation.' },
  ],
  concept: {
    analogy:
      'Imagine a huge **map of meaning**. Every word, sentence or image gets a pin on the map: its **vector**. Things with similar meaning get pins in a similar **direction** from the centre. A **dot product / cosine similarity** is a compass that measures how aligned two pins are. A **matrix** is a machine that warps the whole map: stretching, rotating, squashing it, which is what each neural-network layer does to its inputs. **SVD** discovers that most warps only really move the map along a few main directions, which is why a tiny LoRA adapter can steer a giant model.',
    plain:
      'Models cannot read text; they read numbers. An embedding model turns text into a vector of, say, 768 or 1536 numbers so that similar texts end up with similar vectors. To compare two vectors you take their dot product, usually after normalising them to length 1, which gives cosine similarity. A neural-network layer is "multiply by a matrix, add a bias, apply a non-linearity". Attention compares every token\'s query vector with every other token\'s key vector using dot products. And because big weight matrices tend to have most of their "energy" in a few directions, you can approximate updates with low-rank matrices (LoRA).',
    precise:
      'Vectors live in ℝⁿ, a vector space closed under addition and scalar multiplication. The dot product a·b = Σᵢ aᵢbᵢ = ‖a‖‖b‖cos θ, so cos θ = a·b / (‖a‖‖b‖). A matrix A ∈ ℝᵐˣⁿ is a linear map ℝⁿ → ℝᵐ; the product AB composes maps and requires inner dimensions to match: (m×n)(n×p) → (m×p). A dense layer computes y = xWᵀ + b (PyTorch stores W as (out, in)). The L2 norm is ‖x‖₂ = √(x·x); the projection of a onto b is (a·b / b·b) b. Every matrix factors as A = UΣVᵀ with orthonormal U, V and non-negative singular values σ₁ ≥ σ₂ ≥ …; by the Eckart–Young theorem, truncating to the top k singular values gives the best rank-k approximation in Frobenius and spectral norms. For symmetric matrices (e.g. covariance), eigenvectors are orthogonal and PCA = eigen-decomposition of the covariance = SVD of the centred data.',
    internals: [
      {
        heading: '1. Why embeddings are vectors',
        body:
          'An embedding model is trained (often contrastively) so that related pairs (question, answer) get a high dot product and unrelated pairs get a low one. The result is a space where **direction encodes meaning**. Individual dimensions are usually not human-interpretable; what matters is relative geometry. Famous illustration: vec("king") - vec("man") + vec("woman") ≈ vec("queen"), meaning that some directions correspond to concepts like gender.',
      },
      {
        heading: '2. Dot product vs cosine vs L2 distance',
        body:
          '| Metric | Formula | Sensitive to length? | Notes |\n|---|---|---|---|\n| Dot product | a·b | Yes | Fastest; used in attention and in "maximum inner product search" |\n| Cosine similarity | a·b / (‖a‖‖b‖) | No | Default for text embeddings |\n| L2 (Euclidean) distance | ‖a - b‖ | Yes | Smaller = closer |\n\nFor **unit-length** vectors they are equivalent rankings: ‖a - b‖² = 2 - 2 cos θ, and a·b = cos θ. That is why many providers return normalised embeddings and vector databases let you pick "cosine" or "inner product". Mismatch the metric your embedding model was trained with and recall drops.',
      },
      {
        heading: '3. Shapes: the linear algebra you use every day',
        body:
          '| Operation | Shapes | Result |\n|---|---|---|\n| Linear layer | x (batch, in) @ Wᵀ (in, out) | (batch, out) |\n| Token embeddings | ids (B, T) → table (vocab, d) | (B, T, d) |\n| Attention scores | Q (B, T, d) @ Kᵀ (B, d, T) | (B, T, T) |\n| Weighted values | softmax(scores) (B, T, T) @ V (B, T, d) | (B, T, d) |\n| Similarity search | docs (N, d) @ q (d,) | (N,) |\n\nIf you can write the shape of every tensor in a forward pass, you can debug almost any model.',
      },
      {
        heading: '4. High dimensions are weird',
        body:
          'In 1000+ dimensions, random vectors are almost always nearly **orthogonal** (cosine ≈ 0, with spread about 1/√d), and distances between random points concentrate around the same value. That is good news for embeddings (lots of room for distinct meanings) but means exact nearest-neighbour search is expensive and "close" is relative. Vector databases therefore use **approximate nearest neighbour** indexes such as HNSW or IVF, and dimensionality reduction (PCA, Matryoshka embeddings that can be truncated) trades a little accuracy for speed and memory.',
      },
      {
        heading: '5. SVD, PCA and LoRA in one picture',
        body:
          'SVD says A = UΣVᵀ: rotate (Vᵀ), stretch along axes (Σ), rotate (U). If σ values drop off quickly, keeping the top k gives Aₖ = UₖΣₖVₖᵀ, using k(m + n) numbers instead of mn.\n\n- **PCA** applies this to centred data: the top right-singular vectors are the directions of greatest variance.\n- **LoRA** assumes the *fine-tuning update* ΔW of a big layer is low-rank, so it learns ΔW = BA with B ∈ ℝᵈˣʳ, A ∈ ℝʳˣᵏ and r ≈ 8–64. For d = k = 4096 and r = 8 that is 65,536 trainable numbers instead of 16.8M (about 0.4%).',
      },
    ],
  },
  animations: [
    {
      title: 'Semantic search as linear algebra',
      nodes: [
        { id: 'text', label: 'Query text', sub: '"cheap flights"', icon: 'user' },
        { id: 'embed', label: 'Embedding model', sub: 'text → ℝ⁷⁶⁸', icon: 'brain' },
        { id: 'norm', label: 'Normalise', sub: 'q / ‖q‖', icon: 'tool' },
        { id: 'matrix', label: 'Doc matrix', sub: 'E (N × 768), unit rows', icon: 'vector' },
        { id: 'topk', label: 'Top-k', sub: 'argsort(scores)', icon: 'chart' },
      ],
      steps: [
        { from: 'text', to: 'embed', label: 'Encode', detail: 'The model maps the query to a 768-dimensional vector whose direction captures its meaning.' },
        { from: 'embed', to: 'norm', label: 'Divide by L2 norm', detail: 'Scaling to length 1 removes the effect of vector length, so the dot product becomes cosine similarity.' },
        { from: 'norm', to: 'matrix', label: 'scores = E @ q', detail: 'One matrix-vector product computes N dot products at once: (N, 768) @ (768,) → (N,). Each score is cos θ between the query and a document.' },
        { from: 'matrix', to: 'matrix', label: 'Geometry check', detail: 'Score ≈ 1 means same direction (very similar), ≈ 0 means orthogonal (unrelated), negative means opposite. For unit vectors, ranking by cosine = ranking by L2 distance.' },
        { from: 'matrix', to: 'topk', label: 'Pick the best k', detail: '`np.argpartition` or a heap finds the top-k in O(N). At millions of docs, an ANN index (HNSW) avoids scoring every row.' },
        { from: 'topk', to: 'text', label: 'Return documents', detail: 'The top-scoring chunks are returned, often to be placed into an LLM prompt (RAG).' },
      ],
    },
    {
      title: 'A linear layer and its LoRA adapter',
      nodes: [
        { id: 'x', label: 'Input x', sub: '(batch, 4096)', icon: 'doc' },
        { id: 'w', label: 'Frozen W', sub: '4096 × 4096', icon: 'db' },
        { id: 'a', label: 'LoRA A', sub: 'r × 4096 (r = 8)', icon: 'code' },
        { id: 'b', label: 'LoRA B', sub: '4096 × r', icon: 'code' },
        { id: 'y', label: 'Output y', sub: '(batch, 4096)', icon: 'chart' },
      ],
      steps: [
        { from: 'x', to: 'w', label: 'xWᵀ', detail: 'The pre-trained layer multiplies the input by its 16.8M-parameter weight matrix. These weights are frozen during LoRA fine-tuning.' },
        { from: 'x', to: 'a', label: 'Down-project to r = 8', detail: 'In parallel, A squeezes the 4096-dim input down to just 8 numbers: (batch, 4096) → (batch, 8).' },
        { from: 'a', to: 'b', label: 'Up-project back', detail: 'B maps the 8 numbers back to 4096 dims. Together BA is a rank-8 matrix: a low-rank update ΔW.' },
        { from: 'b', to: 'y', label: 'Add scaled update', detail: 'y = xWᵀ + (α/r)·x(BA)ᵀ. B starts at zero so the model initially behaves exactly like the base model.' },
        { from: 'w', to: 'y', label: 'Base output', detail: 'The frozen path and the adapter path are summed. After training you can merge W + (α/r)BA into one matrix for zero extra inference cost.' },
        { from: 'y', to: 'y', label: 'Why it works', detail: 'Fine-tuning updates tend to have low intrinsic rank, so 65K trainable numbers per layer (0.4%) can capture most of the adaptation.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Vectors, dot products and cosine similarity in NumPy',
      language: 'python',
      code: `# uv add numpy
import numpy as np

a = np.array([1.0, 2.0, 3.0])
b = np.array([4.0, 5.0, 6.0])
print(a + b, 2 * a)                       # addition and scaling
print(a @ b)                              # dot product: 1*4 + 2*5 + 3*6
print(round(np.linalg.norm(a), 3))        # L2 length sqrt(14)


def cosine(u: np.ndarray, v: np.ndarray) -> float:
    return float(u @ v / (np.linalg.norm(u) * np.linalg.norm(v)))


print(round(cosine(a, b), 4))

# Toy 3-d "embeddings": dims loosely = [animal, pet, vehicle]
words = {
    "cat": np.array([0.8, 0.6, 0.0]),
    "dog": np.array([0.7, 0.7, 0.1]),
    "car": np.array([0.0, 0.2, 0.98]),
}
print("cat~dog", round(cosine(words["cat"], words["dog"]), 3))
print("cat~car", round(cosine(words["cat"], words["car"]), 3))

# Batch cosine similarity: normalise once, then one matrix product
E = np.stack(list(words.values()))                       # (3, 3)
E = E / np.linalg.norm(E, axis=1, keepdims=True)
q = np.array([0.7, 0.7, 0.05])
q = q / np.linalg.norm(q)
scores = E @ q
print([list(words)[i] for i in np.argsort(-scores)])     # ranked`,
      explanation:
        'The cosine formula is just "dot product of the directions". In production you **normalise all document vectors once** at index time, so a query needs only a single matrix-vector product. Note `cat~dog` is close to 1 (same direction) and `cat~car` close to 0 (nearly orthogonal).',
      output: '[5. 7. 9.] [2. 4. 6.]\n32.0\n3.742\n0.9746\ncat~dog 0.985\ncat~car 0.12\n[\'dog\', \'cat\', \'car\']',
    },
    {
      title: 'Matrices as transformations, layers and attention scores',
      language: 'python',
      code: `# uv add numpy torch
import numpy as np
import torch

v = np.array([1.0, 1.0])
S = np.array([[2.0, 0.0],      # stretch x by 2
              [0.0, 1.0]])
R = np.array([[0.0, -1.0],     # rotate 90 degrees counter-clockwise
              [1.0,  0.0]])
print(S @ v, R @ v)
print(R @ S @ v, S @ R @ v)    # order matters: matmul is not commutative

# A neural-network layer is a matrix multiply + bias
torch.manual_seed(0)
x = torch.randn(4, 3)                      # batch of 4 inputs, 3 features each
layer = torch.nn.Linear(in_features=3, out_features=2)
print(layer.weight.shape, layer(x).shape)  # W stored as (out, in); y = x @ W.T + b
manual = x @ layer.weight.T + layer.bias
print(torch.allclose(manual, layer(x)))

# Attention scores are a matrix of dot products between queries and keys
T, d = 5, 8                                # 5 tokens, 8 dims
Q, K = torch.randn(T, d), torch.randn(T, d)
scores = Q @ K.T / d ** 0.5                # (5, 8) @ (8, 5) -> (5, 5)
print(scores.shape)`,
      explanation:
        '- A 2×2 matrix moves every point of the plane: `S` stretches, `R` rotates. `R @ S` means "first S, then R", so it differs from `S @ R`.\n- `torch.nn.Linear` stores its weight as **(out_features, in_features)** and computes `x @ W.T + b`. Knowing that avoids many shape bugs.\n- Attention is "compare every query with every key", i.e. a (T, T) matrix of dot products, scaled by √d to keep values in a range where softmax is not saturated.',
      output: '[2. 1.] [-1.  1.]\n[-1.  2.] [-2.  1.]\ntorch.Size([2, 3]) torch.Size([4, 2])\nTrue\ntorch.Size([5, 5])',
    },
    {
      title: 'Norms, projections and the curse of dimensionality',
      language: 'python',
      code: `import numpy as np

v = np.array([3.0, 4.0])
print(np.linalg.norm(v, 1), np.linalg.norm(v))   # L1 = 7, L2 = 5
print(v / np.linalg.norm(v))                    # unit vector


def project(a: np.ndarray, b: np.ndarray) -> np.ndarray:
    """Component of a along b: (a.b / b.b) * b."""
    return (a @ b) / (b @ b) * b


a = np.array([2.0, 3.0])
print(project(a, np.array([1.0, 0.0])), project(a, np.array([1.0, 1.0])))

# Random vectors become nearly orthogonal as dimension grows
rng = np.random.default_rng(0)
for d in (2, 50, 1000):
    X = rng.normal(size=(2000, d))
    X /= np.linalg.norm(X, axis=1, keepdims=True)
    cos = (X[:1000] * X[1000:]).sum(axis=1)       # 1000 random pairs
    print(f"d={d:5d}  mean|cos|={np.abs(cos).mean():.3f}  ~1/sqrt(d)={1/np.sqrt(d):.3f}")`,
      explanation:
        '- **L2 normalisation** keeps direction and sets length to 1, which is what makes dot product = cosine.\n- **Projection** answers "how much of a points along b?". Gram–Schmidt, PCA and attention (weighted mixing of values) all build on it.\n- The loop shows concentration of measure: in 1000 dimensions two random unit vectors have cosine ≈ 0. A cosine of 0.3 between real embeddings is therefore far from random; always compare scores **relative** to a baseline for your model.',
      output: '7.0 5.0\n[0.6 0.8]\n[2. 0.] [2.5 2.5]\nd=    2  mean|cos|≈0.64  ~1/sqrt(d)=0.707\nd=   50  mean|cos|≈0.11  ~1/sqrt(d)=0.141\nd= 1000  mean|cos|≈0.025 ~1/sqrt(d)=0.032\n(exact values depend on the random draw; the trend is what matters)',
    },
    {
      title: 'Eigenvectors, SVD low-rank approximation and a LoRA layer',
      language: 'python',
      code: `import numpy as np
import torch

# Eigenvectors: directions a matrix only stretches
A = np.array([[2.0, 1.0],
              [1.0, 2.0]])
vals, vecs = np.linalg.eigh(A)          # eigh: for symmetric matrices, ascending order
print(vals)                              # [1. 3.]
print(np.allclose(A @ vecs[:, 1], vals[1] * vecs[:, 1]))

# SVD: best rank-k approximation of a matrix that is "secretly" rank 5
rng = np.random.default_rng(0)
M = rng.normal(size=(200, 5)) @ rng.normal(size=(5, 100)) + 0.01 * rng.normal(size=(200, 100))
U, s, Vt = np.linalg.svd(M, full_matrices=False)
print(np.round(s[:7], 1))                # 5 big singular values, then ~noise
for k in (1, 5, 20):
    Mk = U[:, :k] * s[:k] @ Vt[:k]
    err = np.linalg.norm(M - Mk) / np.linalg.norm(M)
    print(f"rank {k:2d}: relative error {err:.3f}, numbers stored {k * (200 + 100)}")


# LoRA: frozen base layer + trainable low-rank update B @ A
class LoRALinear(torch.nn.Module):
    def __init__(self, base: torch.nn.Linear, r: int = 8, alpha: int = 16):
        super().__init__()
        self.base = base.requires_grad_(False)                 # freeze W and b
        self.A = torch.nn.Parameter(torch.randn(r, base.in_features) * 0.01)
        self.B = torch.nn.Parameter(torch.zeros(base.out_features, r))   # zero init
        self.scale = alpha / r

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        return self.base(x) + self.scale * (x @ self.A.T @ self.B.T)


base = torch.nn.Linear(512, 512)
lora = LoRALinear(base, r=8)
x = torch.randn(2, 512)
print(torch.allclose(lora(x), base(x)))                       # identical at init
trainable = sum(p.numel() for p in lora.parameters() if p.requires_grad)
print(trainable, sum(p.numel() for p in base.parameters()))`,
      explanation:
        '- `eigh` returns eigenvalues 1 and 3; eigenvector [1, 1]/√2 is stretched by 3, [1, -1]/√2 by 1.\n- The singular values show the structure: five large values, then tiny noise. Rank-5 reconstruction is nearly perfect while storing 1,500 numbers instead of 20,000.\n- `LoRALinear` is the core idea of the PEFT library: freeze W, learn B·A, initialise B to zero so training starts from the base model. Here 8,192 trainable parameters adapt a 262,656-parameter layer (3%); on 4096-wide LLM layers the ratio is about 0.4%. In practice use `peft.LoraConfig` + `get_peft_model` rather than hand-rolling.',
      output: '[1. 3.]\nTrue\n[s1 … s5 large (≈100+), then s6, s7 ≈ 0.2]\nrank  1: relative error ≈0.8, numbers stored 300\nrank  5: relative error ≈0.004, numbers stored 1500\nrank 20: relative error ≈0.004, numbers stored 6000\nTrue\n8192 262656\n(singular values and errors vary with the random draw)',
    },
  ],
  gotchas: [
    { title: 'Using dot product on un-normalised vectors', body: 'Raw dot product rewards long vectors, so longer or more "generic" texts can dominate results. Normalise, or use the metric your embedding model documents (most text models expect cosine).' },
    { title: 'Mixing embedding models', body: 'Vectors from different models (or different versions of the same model) live in different spaces. Comparing them is meaningless; re-embed the whole corpus when you change models.' },
    { title: 'Matmul order and shapes', body: '`A @ B` ≠ `B @ A`, and `*` in NumPy/PyTorch is **element-wise**, not matrix multiply. Print `.shape` at every step when debugging, and remember `nn.Linear.weight` is (out, in).' },
    { title: 'Reading absolute cosine scores', body: 'A cosine of 0.75 might be "very similar" for one model and "barely related" for another, because each model has a different score distribution. Calibrate thresholds on labelled pairs from your own data.' },
    { title: 'Using `eig` on symmetric matrices', body: 'For symmetric matrices (covariances, Gram matrices) use `np.linalg.eigh`: it is faster, numerically stable and returns real, sorted eigenvalues. `eig` can return complex numbers from rounding noise.' },
  ],
  productionReality:
    '**Where linear algebra bites in production:** an index built with L2 distance on un-normalised embeddings ranks poorly; a model upgrade silently changes the embedding space and old vectors no longer match new queries; float16 overflow in dot products of long vectors; memory: 10M × 1536 float32 vectors = 61 GB, so teams use float16/int8 quantisation, binary embeddings or PCA/Matryoshka truncation to 256–512 dims.\n\n**How to diagnose:** check vector norms (`np.linalg.norm(E, axis=1)` should be ≈1 if you expect normalised vectors), plot the distribution of similarity scores for known-relevant vs random pairs, and measure recall@k against exact (brute-force) search when tuning an ANN index.',
  tradeoffs: [
    { option: 'Cosine similarity', pros: 'Ignores length, robust default for text embeddings', cons: 'Needs normalisation (cheap if done at index time)', useWhen: 'Almost all text-embedding search' },
    { option: 'Dot product (inner product)', pros: 'Fastest, can encode confidence/popularity in vector length', cons: 'Long vectors dominate if not intended', useWhen: 'Models trained for MIPS, recommendation, or pre-normalised vectors' },
    { option: 'L2 distance', pros: 'Intuitive geometric distance', cons: 'Sensitive to length and scale', useWhen: 'Image/feature vectors trained with L2 losses; equivalent to cosine for unit vectors' },
    { option: 'Dimensionality reduction (PCA / Matryoshka)', pros: '2–6× less memory and faster search', cons: 'Some loss of recall', useWhen: 'Very large corpora or edge devices' },
  ],
  interview: [
    { level: 'basic', q: 'What is cosine similarity and why is it used for embeddings?', a: 'It is the dot product of two vectors divided by the product of their lengths, which equals the cosine of the angle between them, ranging from -1 to 1. Embedding models encode meaning in **direction**, and cosine ignores length, so two texts about the same thing score high even if one is longer. For unit-normalised vectors cosine is just the dot product, which is fast to compute in bulk as a matrix product.' },
    { level: 'basic', q: 'What does a matrix multiplication do geometrically?', a: 'It applies a **linear transformation**: rotations, scalings, shears, projections, or mixtures of them, and it maps the origin to itself and straight lines to straight lines. Multiplying two matrices composes the transformations, which is why order matters. In a neural network each layer\'s weight matrix transforms the representation into a new space where the next step is easier, and the non-linearity between layers stops the whole stack from collapsing into one matrix.' },
    { level: 'basic', q: 'What are the shapes in y = xWᵀ + b for a batch of 32 inputs with 768 features going into a 3072-unit layer?', a: 'x is (32, 768). In PyTorch W is stored as (out, in) = (3072, 768), so Wᵀ is (768, 3072). xWᵀ is (32, 3072), and b is (3072,), broadcast across the batch. The layer has 768 × 3072 + 3072 ≈ 2.36M parameters.' },
    { level: 'intermediate', q: 'When are cosine similarity, dot product and Euclidean distance equivalent?', a: 'When all vectors are normalised to unit length. Then a·b = cos θ and ‖a - b‖² = ‖a‖² + ‖b‖² - 2a·b = 2 - 2cos θ, so all three produce the same ranking. That is why many embedding APIs return normalised vectors and why vector DBs often treat "cosine" as "normalise then inner product". If vectors are not normalised, dot product also rewards length, which changes the ranking.' },
    { level: 'intermediate', q: 'Why is the attention score divided by √d?', a: 'If query and key entries are roughly independent with variance 1, their dot product over d dimensions has variance d, so scores grow with dimension. Large scores push softmax into a near one-hot, saturated regime where gradients are tiny. Dividing by √d keeps the variance around 1 regardless of head size, so training is stable. That is the "scaled" in scaled dot-product attention.' },
    { level: 'intermediate', q: 'What does "rank" mean, and why does LoRA work?', a: 'Rank is the number of linearly independent directions a matrix uses; a rank-r m×n matrix can be written as an (m×r)(r×n) product. LoRA freezes the pre-trained W and learns ΔW = BA with small r (8–64). It works because empirical studies found fine-tuning updates have low **intrinsic rank**: adapting a model to a task mostly moves it along a few directions. Parameters drop from d·k to r(d + k), e.g. 16.8M → 65K for a 4096×4096 layer, cutting optimizer memory dramatically; the update can be merged back into W after training.' },
    { level: 'intermediate', q: 'Explain SVD and how it relates to PCA.', a: 'SVD factors any matrix as A = UΣVᵀ: an orthonormal rotation, a diagonal scaling by singular values, another rotation. Keeping the top k singular values gives the best rank-k approximation (Eckart–Young). PCA centres the data matrix X and takes its SVD; the rows of Vᵀ are the principal directions (eigenvectors of the covariance XᵀX/(n-1)), and σᵢ²/(n-1) are the variances along them. So PCA is "SVD of centred data".' },
    { level: 'advanced', q: 'Your RAG system returns similarity scores all between 0.75 and 0.85, whether relevant or not. What is happening?', a: 'Many embedding models have an **anisotropic** space: all vectors share a common direction, so even unrelated texts have fairly high cosine. The absolute value is not meaningful; the **ranking** and the gap between relevant and random pairs are. I would check I am using the metric and query/document prefixes the model expects, calibrate thresholds on labelled pairs, consider mean-centring the embeddings, and add a cross-encoder reranker which produces better-separated relevance scores. I would not hard-code a 0.8 threshold from another model.' },
    { level: 'advanced', q: 'You need to store 50M 1536-dim embeddings. Estimate memory and propose ways to reduce it.', a: 'float32: 50M × 1536 × 4 bytes ≈ 307 GB, plus index overhead (HNSW adds graph links). Options: float16 halves it; int8 scalar quantisation gives ~4× reduction; product quantisation (IVF-PQ) or binary quantisation gives 16–32× with a rescoring step on full-precision vectors for the top candidates; Matryoshka-trained models can be truncated to 256–512 dims; PCA can project to fewer dims. I would measure recall@k against exact search after each change.' },
    { level: 'advanced', q: 'Why do we need non-linear activations if layers are matrices?', a: 'A composition of linear maps is linear: W₃(W₂(W₁x)) = (W₃W₂W₁)x, a single matrix. Without non-linearities, a 100-layer network could only represent linear functions. Activations like ReLU or GELU bend the space between layers so the network can represent complex, non-linear decision boundaries. Linear algebra describes each layer; non-linearity gives depth its power.' },
  ],
  quiz: [
    { q: 'What is the cosine similarity of [1, 0] and [0, 1]?', options: ['1', '-1', '0.5', '0'], answer: 3, explain: 'Their dot product is 0, so they are orthogonal: cosine 0.' },
    { q: 'Shapes (32, 768) @ (768, 10) produce:', options: ['(768, 10)', '(32, 10)', '(10, 32)', 'An error'], answer: 1, explain: 'Inner dimensions (768) match and disappear; the result takes the outer dimensions.' },
    { q: 'For unit-length vectors, ‖a − b‖² equals:', options: ['cos θ', '1 − cos θ', '2 − 2cos θ', 'a·b + 1'], answer: 2, explain: '‖a‖² + ‖b‖² − 2a·b = 1 + 1 − 2cos θ.' },
    { q: 'A LoRA adapter with r = 8 on a 4096×4096 layer has how many trainable parameters?', options: ['16,777,216', '4,096', '32,768', '65,536'], answer: 3, explain: 'B (4096×8) + A (8×4096) = 2 × 32,768 = 65,536.' },
    { q: 'An eigenvector v of matrix A satisfies:', options: ['Av = λv', 'Av = 0', 'AᵀA = I', 'v·v = 0'], answer: 0, explain: 'The matrix only scales v by λ without changing its direction.' },
    { q: 'In NumPy, `A * B` for two 2-D arrays computes:', options: ['Matrix product', 'Element-wise product', 'Dot product of flattened arrays', 'Kronecker product'], answer: 1, explain: '`*` is element-wise. Use `@` or `np.matmul` for matrix multiplication.' },
  ],
  cheatsheet: [
    { k: 'Dot product', v: 'a·b = Σ aᵢbᵢ = ‖a‖‖b‖cos θ · NumPy: a @ b' },
    { k: 'Cosine', v: 'a·b / (‖a‖‖b‖) · range [-1, 1] · normalise once, then E @ q' },
    { k: 'Unit vectors', v: 'cosine = dot · ‖a−b‖² = 2 − 2cos θ' },
    { k: 'Norms', v: 'L2 = √Σx² (np.linalg.norm) · L1 = Σ|x| (ord=1)' },
    { k: 'Projection', v: 'proj_b(a) = (a·b / b·b) b' },
    { k: 'Matmul shapes', v: '(m, n) @ (n, p) → (m, p) · `*` is element-wise' },
    { k: 'nn.Linear', v: 'weight (out, in) · y = x @ W.T + b · params = in·out + out' },
    { k: 'Attention', v: 'softmax(QKᵀ / √d) V · scores shape (T, T)' },
    { k: 'Eigen', v: 'Av = λv · use np.linalg.eigh for symmetric matrices' },
    { k: 'SVD', v: 'A = UΣVᵀ · top-k = best rank-k approx · PCA = SVD of centred data' },
    { k: 'LoRA', v: 'W + (α/r)·BA · B zero-init · params r(d + k) instead of d·k' },
    { k: 'Memory', v: 'N × d × 4 bytes (float32) · 1M × 1536 ≈ 6.1 GB' },
  ],
  commonWrongAnswers: [
    { wrong: '"Cosine similarity of 0.8 always means very similar."', right: 'Score scales differ per model; compare to a baseline and calibrate thresholds on your data.' },
    { wrong: '"Each embedding dimension represents one concept."', right: 'Meaning is distributed across dimensions; directions (combinations) matter, not individual coordinates.' },
    { wrong: '"LoRA reduces the size of the model at inference."', right: 'The base model is unchanged; LoRA reduces trainable parameters and optimizer memory. Merged adapters add zero inference cost but no savings.' },
  ],
  topicNotes: {
    'Vectors & vector spaces':
      'A vector is a list of numbers you can add and scale; geometrically an arrow, and in AI an embedding whose direction encodes meaning. A vector space is any set closed under those operations, with a **basis** of independent directions that can build every vector. Embedding models place text in ℝ⁷⁶⁸ or ℝ¹⁵³⁶ so that related texts point in similar directions.',
    'Dot product & cosine similarity':
      'The dot product multiplies matching entries and sums them; it equals ‖a‖‖b‖cos θ, so dividing by the lengths gives cosine similarity, the standard measure of semantic closeness. Normalise vectors once and cosine becomes a cheap dot product.\n\n```python\nE = E / np.linalg.norm(E, axis=1, keepdims=True)\nscores = E @ (q / np.linalg.norm(q))\n```',
    'Matrices & matrix multiplication':
      'A matrix is a linear transformation; multiplying composes transformations, inner dimensions must match, and order matters. Every dense layer is `x @ W.T + b`, embeddings are a lookup into a (vocab, d) matrix, and attention scores are `Q @ K.T`. Tracking shapes like (batch, seq, dim) is the most practical linear algebra skill in ML.',
    'Norms, projections & dimensionality':
      'Norms measure length (L2 = straight line, L1 = sum of absolute values); dividing by the L2 norm gives a unit vector. A projection extracts the component of one vector along another. In high dimensions random vectors are nearly orthogonal and distances concentrate, which is why vector search uses approximate indexes and why similarity scores must be judged relative to a baseline.',
    'Eigenvectors, SVD & low-rank ideas':
      'Eigenvectors are directions a matrix only stretches (Av = λv). SVD decomposes any matrix into rotate–scale–rotate (UΣVᵀ); keeping the largest singular values gives the best low-rank approximation. PCA is SVD of centred data, and LoRA learns a low-rank update BA to a frozen weight, training ~0.1–1% of the parameters.',
  },
  videos: [
    { id: 'fNk_zzaMoSs', topic: 'Vectors & vector spaces', note: '3Blue1Brown: what vectors are, visually.' },
    { id: 'k7RM-ot2NWY', topic: 'Vectors & vector spaces', note: 'Linear combinations, span and basis vectors.' },
    { id: 'ghCSGRgVB_o', topic: 'Vectors & vector spaces', note: 'Token embeddings: why words become vectors in LLMs.' },
    { id: 'LyGKycYT2v0', topic: 'Dot product & cosine similarity', note: 'Dot products and duality, the geometric meaning.' },
    { id: 'kYB8IZa5AuE', topic: 'Matrices & matrix multiplication', note: 'Linear transformations and matrices.' },
    { id: 'XkY2DOUCWMU', topic: 'Matrices & matrix multiplication', note: 'Matrix multiplication as composition.' },
    { id: 'eMlx5fFNoYc', topic: 'Matrices & matrix multiplication', note: 'Attention step by step: queries, keys and dot products.' },
    { id: 'v8VSDg_WQlA', topic: 'Norms, projections & dimensionality', note: 'Non-square matrices as maps between dimensions.' },
    { id: 'uQhTuRlWMxw', topic: 'Eigenvectors, SVD & low-rank ideas', note: 'Column space, null space and rank.' },
    { id: 'PFDu9oVAE-g', topic: 'Eigenvectors, SVD & low-rank ideas', note: 'Eigenvectors and eigenvalues, visually.' },
    { id: 'P2LTAUO1TdA', topic: 'Eigenvectors, SVD & low-rank ideas', note: 'Change of basis, the idea behind diagonalisation and SVD.' },
  ],
  practice: {
    title: 'Linear algebra for a mini semantic search engine',
    steps: [
      'Embed 200 short sentences with an open model (e.g. sentence-transformers all-MiniLM-L6-v2) or an embeddings API, and store them as an (N, d) NumPy array.',
      'Implement cosine top-k search with normalisation and a single matrix product; compare results with dot product on un-normalised vectors.',
      'Plot the histogram of similarity scores for 50 known-related pairs vs 50 random pairs and choose a threshold.',
      'Run PCA via np.linalg.svd to 2 dimensions and scatter-plot the sentences coloured by topic.',
      'Reduce to 64 dims with PCA and measure how recall@5 changes vs the full vectors.',
    ],
    stretch: [
      'Implement the LoRALinear class above, wrap one layer of a small MLP and train only the adapter on a toy regression task.',
      'Compare your brute-force search with an HNSW index (e.g. hnswlib or FAISS) on 100K random vectors: speed and recall@10.',
    ],
  },
};
