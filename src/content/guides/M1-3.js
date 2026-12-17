export default {
  summary:
    'What happens between a token id entering the model and next-token probabilities coming out: embeddings turn ids into vectors, stacked transformer layers refine them with attention and feed-forward networks, and a final projection scores every vocabulary token. Also: what parameter counts mean, and how Mixture-of-Experts models separate total size from per-token compute.',
  difficulty: 'intermediate',
  estMinutes: 120,
  whyInterviewersAsk: [
    '"Explain attention" and "walk me through a transformer forward pass" are staple ML/AI engineering questions.',
    'Choosing and hosting models requires reading parameter counts, MoE "total vs active" numbers and estimating GPU memory.',
    'Understanding causal attention explains why prompts are processed in parallel but outputs are generated one token at a time (and why KV caching exists).',
    'Interviewers probe whether you can explain trade-offs: bigger vs smaller, dense vs MoE, quality vs latency vs cost.',
  ],
  keyTerms: [
    { term: 'Embedding', definition: 'A learned vector (list of numbers, e.g. 4,096 of them) that represents a token. Similar meanings end up as nearby vectors.' },
    { term: 'Hidden state', definition: 'The vector for a token position after some layers. It starts as the embedding and gets enriched with context at each layer.' },
    { term: 'Attention', definition: 'A mechanism that lets each token gather information from other relevant tokens in the context, weighted by relevance.' },
    { term: 'Query / Key / Value', definition: 'Three projections of each token: the query says what it is looking for, the key says what it offers, the value is the information passed along.' },
    { term: 'Causal mask', definition: 'A rule that a token may only attend to itself and earlier tokens, never future ones, so the model cannot "peek" at the answer.' },
    { term: 'Feed-forward network (FFN / MLP)', definition: 'A per-token two-layer neural network inside each transformer block; holds most of the parameters and much of the "knowledge".' },
    { term: 'Parameters', definition: 'The learned numbers (weights) of the network. "70B" means about 70 billion of them.' },
    { term: 'Mixture-of-Experts (MoE)', definition: 'An architecture where each block has many FFN "experts" and a router sends each token to only a few of them.' },
    { term: 'Active parameters', definition: 'The parameters actually used to compute one token. In a dense model, all of them; in an MoE, only the shared layers plus the selected experts.' },
  ],
  concept: {
    analogy:
      'Picture a **meeting of experts reading a sentence together**, layer by layer. Each word starts with a name tag describing its general meaning (the **embedding**). In each round (a **layer**), every word looks around the room and asks "who here helps me understand what I mean in *this* sentence?" (that is **attention**), then thinks privately about what it heard (the **feed-forward network**). After dozens of rounds, the last word\'s understanding is rich enough to guess what comes next. In a **Mixture-of-Experts** model, the "think privately" step is handed to just two specialists out of a large panel, chosen by a receptionist (the **router**), so the panel can be huge while each word only consults a few.',
    plain:
      'Token ids are looked up in a big table to get vectors. Those vectors pass through a stack of identical **transformer blocks**. Each block has two parts: **attention**, which mixes in information from other relevant tokens (so "bank" near "river" means something different from "bank" near "loan"), and a **feed-forward network**, which transforms each token\'s vector on its own. At the end, the final vector at the last position is compared against every token in the vocabulary to produce next-token probabilities. Parameters are all the numbers in these tables and networks; more of them means more capacity, but not automatically better results.',
    precise:
      'A decoder-only transformer computes h⁰ = E[x] (+ positional information, today usually **RoPE** applied inside attention). For each of L blocks: hˡ = hˡ⁻¹ + Attn(Norm(hˡ⁻¹)); hˡ = hˡ + FFN(Norm(hˡ)) (pre-norm with residual connections). Attention per head is softmax(QKᵀ/√dₖ + M)V, where Q = hW_Q, K = hW_K, V = hW_V and M is the causal mask (−∞ above the diagonal). Multiple heads run in parallel and are concatenated. Final logits = Norm(hᴸ)·W_out, softmax gives P(next token). In an **MoE** layer, the FFN is replaced by N experts and a router g(h) = top-k(softmax(hW_r)); the output is the gate-weighted sum of the k selected experts.',
    internals: [
      {
        heading: '1. From token ids to embeddings',
        body:
          'The **embedding matrix** has one row per vocabulary token (e.g. 128k rows × 4,096 columns for Llama 3 8B). Token id 9822 just selects row 9822. Training shapes these vectors so that related concepts are close: "king" and "queen" share many directions; "Paris" sits near other capitals.\n\nThe initial embedding is context-free: "bank" has one vector regardless of the sentence. As the vector flows through layers, attention mixes in context, and by the middle layers the hidden state for "bank" in "river bank" is very different from "bank" in "bank loan". Early layers tend to capture syntax and local patterns, middle layers meaning and relationships, and late layers specialise toward predicting the next token.',
      },
      {
        heading: '2. Attention intuition and Q/K/V without matrix maths',
        body:
          'Sentence: *"The animal didn\'t cross the street because **it** was tired."*\n\n1. "it" creates a **query**: roughly "I am a pronoun; which noun do I refer to?"\n2. Every earlier token offers a **key**: "animal" says "I am an animate noun"; "street" says "I am a place".\n3. Query·key similarity gives **attention scores**; softmax turns them into weights that sum to 1 (say animal 0.62, street 0.18, others small).\n4. "it" receives a weighted blend of the **values** (the information payloads), mostly from "animal".\n\nChange "tired" to "wide" and the weights shift toward "street". **Multi-head** attention runs many of these lookups in parallel, each head learning a different kind of relationship (coreference, syntax, previous token, etc.).',
      },
      {
        heading: '3. Causal attention and the transformer stack',
        body:
          '| | The | cat | sat | on |\n|---|---|---|---|---|\n| **The** | ✓ | ✗ | ✗ | ✗ |\n| **cat** | ✓ | ✓ | ✗ | ✗ |\n| **sat** | ✓ | ✓ | ✓ | ✗ |\n| **on** | ✓ | ✓ | ✓ | ✓ |\n\nEach row may only look at itself and earlier columns. During training this lets the model learn *all* next-token predictions in a sequence in one parallel pass without cheating. During inference it means earlier tokens\' keys and values never change, which is what makes the **KV cache** possible (M1.5).\n\nA model stacks 24–120+ such blocks (attention + FFN, each with residual connections and normalisation). Residual connections mean each layer *adds* a refinement to the running vector rather than replacing it.',
      },
      {
        heading: '4. What parameter counts mean (and memory maths)',
        body:
          'Most parameters live in the attention projections (W_Q, W_K, W_V, W_O) and especially the FFN (often ~2/3 of the total), plus the embedding/output tables.\n\n**Memory to just hold the weights ≈ parameters × bytes per parameter:**\n\n| Model | FP16/BF16 (2 B) | 8-bit (1 B) | 4-bit (0.5 B) |\n|---|---|---|---|\n| 8B | ~16 GB | ~8 GB | ~4–5 GB |\n| 70B | ~140 GB | ~70 GB | ~35–40 GB |\n| 405B | ~810 GB | ~405 GB | ~200+ GB |\n\nAdd memory for the KV cache and activations on top. This is why a 70B model at BF16 needs at least two 80 GB GPUs, while an 8B model fits on a single consumer GPU when quantised.',
      },
      {
        heading: '5. Why bigger is not automatically better',
        body:
          '- **Under-trained giants lose to well-trained smaller models**: Chinchilla (70B) beat Gopher (280B) by training on more tokens; Llama 3 8B was trained on ~15T tokens and beats much older, larger models.\n- **Data quality and post-training** often matter more than size for a given task.\n- **Cost and latency** scale with active parameters: a bigger model is slower and pricier per token.\n- **Distillation** lets small models inherit much of a large model\'s ability.\n- For narrow tasks (classification, extraction) a small fine-tuned model can match a frontier model at a fraction of the cost. Choose by evals on *your* task, not by parameter count.',
      },
      {
        heading: '6. Dense vs Mixture-of-Experts',
        body:
          '**Dense:** every parameter participates in every token (Llama 3 70B uses all 70B per token).\n\n**MoE:** each block\'s FFN is split into many experts; a small **router** scores them per token and picks the top-k (often 2 of 8, or 8 of 256 plus a shared expert). Attention layers are usually still dense.\n\n| Model | Total params | Active per token | Experts (routed) |\n|---|---|---|---|\n| Mixtral 8x7B | ~46.7B | ~12.9B | 8, top-2 |\n| DeepSeek-V3 | 671B | ~37B | 256 + 1 shared, top-8 |\n| Llama 4 Maverick | ~400B | ~17B | 128 + shared |\n| Qwen3-235B-A22B | 235B | 22B | 128, top-8 |\n| gpt-oss-120b | ~117B | ~5.1B | 128, top-4 |\n\n**What changes in practice:** compute (FLOPs) per token tracks *active* params, so speed and cost per token are closer to a small model; but **memory tracks total params**, because any token might route to any expert, so all experts must be loaded. "8x7B" does *not* mean 56B: attention and embeddings are shared, so the total is ~46.7B, and "A22B" in a name means 22B active.',
      },
    ],
  },
  animations: [
    {
      title: 'One forward pass: text → next-token probabilities',
      nodes: [
        { id: 'tok', label: 'Token ids', sub: '[The, animal, ..., it]', icon: 'code' },
        { id: 'emb', label: 'Embeddings', sub: 'id → vector', icon: 'vector' },
        { id: 'attn', label: 'Attention', sub: 'mix in context', icon: 'eye' },
        { id: 'ffn', label: 'Feed-forward', sub: 'per-token transform', icon: 'brain' },
        { id: 'head', label: 'Output head', sub: 'vector → logits', icon: 'chart' },
        { id: 'probs', label: 'Probabilities', sub: 'softmax over vocab', icon: 'llm' },
      ],
      steps: [
        { from: 'tok', to: 'emb', label: 'Look up rows', detail: 'Each token id selects its row of the embedding matrix, giving one vector (e.g. 4,096 numbers) per token. Position is encoded too, usually with RoPE inside attention.' },
        { from: 'emb', to: 'attn', label: 'Queries meet keys', detail: '"it" asks which earlier tokens matter. Its query is compared with every earlier key; softmax turns scores into weights (animal 0.62, street 0.18, ...). The causal mask hides future tokens.' },
        { from: 'attn', to: 'attn', label: 'Blend values', detail: 'Each token receives a weighted sum of value vectors and adds it to its own vector (residual connection). "it" now carries "animal"-ish information.' },
        { from: 'attn', to: 'ffn', label: 'Think per token', detail: 'A feed-forward network transforms each vector independently. This is where much factual and pattern knowledge is stored.' },
        { from: 'ffn', to: 'attn', label: 'Repeat for L layers', detail: 'The attention + FFN block is stacked dozens of times. Each layer refines the representation; meanings become context-specific.' },
        { from: 'ffn', to: 'head', label: 'Take the last position', detail: 'After the final layer and norm, the vector at the last position is multiplied by the output matrix, giving one score (logit) per vocabulary token.' },
        { from: 'head', to: 'probs', label: 'Softmax', detail: 'Logits become a probability distribution. The sampler (M1.6) picks one token, and the whole pass repeats for the next one.' },
      ],
    },
    {
      title: 'Mixture-of-Experts routing for one token',
      nodes: [
        { id: 'h', label: 'Token vector', sub: 'after attention', icon: 'vector' },
        { id: 'router', label: 'Router', sub: 'scores all experts', icon: 'tool' },
        { id: 'e1', label: 'Expert 3', sub: 'selected', icon: 'brain' },
        { id: 'e2', label: 'Expert 7', sub: 'selected', icon: 'brain' },
        { id: 'idle', label: 'Other experts', sub: 'in memory, idle', icon: 'db' },
        { id: 'out', label: 'Combined output', sub: 'gate-weighted sum', icon: 'chart' },
      ],
      steps: [
        { from: 'h', to: 'router', label: 'Score experts', detail: 'A tiny linear layer produces one score per expert (e.g. 8 or 128 scores) for this token.' },
        { from: 'router', to: 'router', label: 'Pick top-k', detail: 'Only the k highest-scoring experts are kept (k = 2 in Mixtral). Their scores are renormalised into gate weights, e.g. 0.7 and 0.3.' },
        { from: 'router', to: 'e1', label: 'Send to expert 3', detail: 'The token is processed by expert 3\'s feed-forward network.' },
        { from: 'router', to: 'e2', label: 'Send to expert 7', detail: 'In parallel, expert 7 processes the same token. Compute used ≈ 2 expert FFNs, not 8.' },
        { from: 'idle', to: 'idle', label: 'Unused but loaded', detail: 'The other experts do no work for this token, yet must stay in GPU memory because the next token may need them.' },
        { from: 'e1', to: 'out', label: 'Weighted combine', detail: 'Output = 0.7 × expert3(h) + 0.3 × expert7(h), added back to the residual stream.' },
        { from: 'e2', to: 'out', label: 'Continue to next layer', detail: 'Every MoE layer routes independently, so one token may visit different experts in different layers.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Embeddings: look up vectors and compare meanings',
      language: 'python',
      code:
        '# uv add torch transformers\nimport torch\nimport torch.nn.functional as F\nfrom transformers import AutoModel, AutoTokenizer\n\ntok = AutoTokenizer.from_pretrained("gpt2")\nmodel = AutoModel.from_pretrained("gpt2", output_hidden_states=True)\n\nE = model.wte.weight                      # token embedding table\nprint("embedding table:", tuple(E.shape))  # (vocab_size, hidden_dim)\n\ndef vec(word: str) -> torch.Tensor:\n    ids = tok.encode(" " + word)           # leading space = how words appear mid-sentence\n    return E[ids].mean(0)                  # average if the word is several tokens\n\nfor a, b in [("king", "queen"), ("king", "banana"), ("Paris", "London")]:\n    print(f"{a:>6} vs {b:<7} cos = {F.cosine_similarity(vec(a), vec(b), dim=0):.2f}")\n\n# Context changes the representation as it moves through layers\ndef hidden(sentence: str, word: str, layer: int) -> torch.Tensor:\n    enc = tok(sentence, return_tensors="pt")\n    idx = enc.input_ids[0].tolist().index(tok.encode(" " + word)[0])\n    with torch.no_grad():\n        hs = model(**enc).hidden_states        # tuple: embeddings + one per layer\n    return hs[layer][0, idx]\n\nfor layer in (0, 6, 12):\n    s = F.cosine_similarity(hidden("I sat on the river bank", "bank", layer),\n                            hidden("I took a loan from the bank", "bank", layer), dim=0)\n    print(f"layer {layer:>2}: \'bank\' (river) vs \'bank\' (loan) cos = {s:.2f}")',
      explanation:
        'At layer 0 (before attention has mixed in context, apart from position) the two "bank" vectors are nearly identical; deeper layers pull them apart as context is absorbed. That is the core idea of **contextual representations**. Exact numbers vary; the trend is the lesson.',
      output:
        'embedding table: (50257, 768)\n  king vs queen   cos = 0.6x\n  king vs banana  cos = 0.2x\n Paris vs London  cos = 0.6x\nlayer  0: \'bank\' (river) vs \'bank\' (loan) cos = 0.9x\nlayer  6: \'bank\' (river) vs \'bank\' (loan) cos = 0.6x\nlayer 12: \'bank\' (river) vs \'bank\' (loan) cos = 0.5x',
    },
    {
      title: 'Causal self-attention from scratch (NumPy)',
      language: 'python',
      code:
        '# uv add numpy\nimport numpy as np\n\nrng = np.random.default_rng(0)\ntokens = ["The", "animal", "was", "tired", "so", "it"]\nT, d_model, d_k = len(tokens), 16, 8\n\nX = rng.normal(size=(T, d_model))          # stand-in for embeddings\nW_q, W_k, W_v = (rng.normal(size=(d_model, d_k)) / np.sqrt(d_model) for _ in range(3))\n\nQ, K, V = X @ W_q, X @ W_k, X @ W_v       # what I seek / what I offer / what I pass on\nscores = Q @ K.T / np.sqrt(d_k)            # relevance of every token to every token\n\nmask = np.triu(np.ones((T, T), dtype=bool), k=1)\nscores[mask] = -np.inf                     # causal: no looking at future tokens\n\nweights = np.exp(scores - scores.max(axis=1, keepdims=True))\nweights /= weights.sum(axis=1, keepdims=True)   # softmax per row\nout = weights @ V                          # each token = weighted blend of values\n\nnp.set_printoptions(precision=2, suppress=True)\nprint("attention weights for \'it\':")\nfor t, w in zip(tokens, weights[-1]):\n    print(f"  {t:>7}: {w:.2f}")\nprint("row sums:", weights.sum(axis=1))\nprint("output shape:", out.shape)',
      explanation:
        'This is one attention head. With random weights the pattern is arbitrary; in a trained model "it" would put most weight on "animal". Note the upper triangle is masked so row *i* only sees tokens 0..i, every row sums to 1, and the output has one new vector per token. Real models use many heads per layer and learned W matrices.',
      output:
        "attention weights for 'it':\n      The: 0.1x\n   animal: 0.xx\n      ...\nrow sums: [1. 1. 1. 1. 1. 1.]\noutput shape: (6, 8)",
    },
    {
      title: 'Parameter counts, memory and MoE active compute',
      language: 'python',
      code:
        '# uv add torch transformers\nfrom transformers import AutoModelForCausalLM\n\nmodel = AutoModelForCausalLM.from_pretrained("gpt2")\nn = sum(p.numel() for p in model.parameters())\nprint(f"GPT-2 small: {n/1e6:.0f}M parameters")\n\nBYTES = {"bf16": 2, "int8": 1, "int4": 0.5}\n\ndef weight_memory_gb(params_b: float, dtype: str) -> float:\n    return params_b * 1e9 * BYTES[dtype] / 1e9\n\nmodels = {\n    # name: (total params in B, active params in B)\n    "Llama-3-70B (dense)": (70, 70),\n    "Mixtral-8x7B (MoE)": (46.7, 12.9),\n    "DeepSeek-V3 (MoE)": (671, 37),\n}\nprint(f"{\'model\':<22}{\'bf16 GB\':>9}{\'int4 GB\':>9}{\'GFLOPs/token\':>14}")\nfor name, (total, active) in models.items():\n    flops = 2 * active  # ~2 FLOPs per active parameter per token (forward pass)\n    print(f"{name:<22}{weight_memory_gb(total, \'bf16\'):>9.0f}"\n          f"{weight_memory_gb(total, \'int4\'):>9.0f}{flops:>14.0f}")',
      explanation:
        'Two rules of thumb worth memorising: **weight memory ≈ total params × bytes/param**, and **forward compute ≈ 2 × active params FLOPs per token**. Mixtral needs memory like a ~47B model but computes like a ~13B one; DeepSeek-V3 needs a multi-GPU node to hold, yet each token costs about half of a dense 70B. KV cache and activations come on top.',
      output:
        'GPT-2 small: 124M parameters\nmodel                   bf16 GB  int4 GB  GFLOPs/token\nLlama-3-70B (dense)         140       35           140\nMixtral-8x7B (MoE)           93       23            26\nDeepSeek-V3 (MoE)          1342      336            74',
    },
    {
      title: 'A toy top-2 MoE layer in PyTorch',
      language: 'python',
      code:
        '# uv add torch\nimport torch\nimport torch.nn as nn\nimport torch.nn.functional as F\n\nclass MoE(nn.Module):\n    def __init__(self, d: int = 32, n_experts: int = 8, k: int = 2):\n        super().__init__()\n        self.k = k\n        self.router = nn.Linear(d, n_experts, bias=False)\n        self.experts = nn.ModuleList(\n            nn.Sequential(nn.Linear(d, 4 * d), nn.GELU(), nn.Linear(4 * d, d))\n            for _ in range(n_experts)\n        )\n\n    def forward(self, x: torch.Tensor) -> torch.Tensor:   # x: [tokens, d]\n        logits = self.router(x)                            # [tokens, n_experts]\n        top_w, top_i = logits.topk(self.k, dim=-1)         # choose k experts per token\n        top_w = F.softmax(top_w, dim=-1)                   # gate weights sum to 1\n        out = torch.zeros_like(x)\n        for slot in range(self.k):\n            for e in top_i[:, slot].unique().tolist():\n                rows = top_i[:, slot] == e\n                out[rows] += top_w[rows, slot, None] * self.experts[e](x[rows])\n        return out, top_i\n\ntorch.manual_seed(0)\nmoe = MoE()\nx = torch.randn(5, 32)\ny, chosen = moe(x)\ntotal = sum(p.numel() for p in moe.parameters())\nper_expert = sum(p.numel() for p in moe.experts[0].parameters())\nactive = moe.router.weight.numel() + moe.k * per_expert\nprint("experts chosen per token:", chosen.tolist())\nprint(f"total params {total:,} | active per token {active:,}")',
      explanation:
        'Each token only runs through 2 of the 8 expert networks, so per-token compute is ~¼ of the expert parameters, yet all 8 must exist in memory. Production MoE kernels batch tokens per expert efficiently and add a **load-balancing loss** so the router does not send everything to one popular expert.',
      output: 'experts chosen per token: [[x, y], [x, y], ...]  (2 ids per token)\ntotal params 67,072 | active per token 16,960',
    },
  ],
  gotchas: [
    { title: '"8x7B" is not 56B', body: 'Only the FFN is replicated per expert; attention and embeddings are shared. Mixtral 8x7B has ~46.7B total and ~12.9B active parameters.' },
    { title: 'MoE does not save memory', body: 'All experts must be resident (or very quickly swappable), so VRAM tracks **total** parameters. MoE saves compute per token, not memory.' },
    { title: 'Embedding similarity ≠ the embeddings API', body: 'The input embedding table of a chat model is not the same as a dedicated embedding model (e.g. text-embedding-3, voyage, bge) trained for retrieval. Use purpose-built embedding models for search.' },
    { title: 'Attention weights are not explanations', body: 'Attention maps are suggestive but not faithful explanations of a model\'s decision. Many heads, layers and the FFNs all contribute.' },
    { title: 'Parameter count is not a quality score', body: 'A well-trained 8B model can beat an older 70B model. Compare on benchmarks and your own evals, and factor in latency and cost.' },
    { title: 'Forgetting KV cache memory', body: 'Weights are not the only memory cost. Long contexts and many concurrent users can make the KV cache rival the weights in size.' },
  ],
  productionReality:
    '**Typical failures:** out-of-memory errors when self-hosting because only weight size was budgeted, MoE models that run slower than expected on a single GPU because experts are offloaded to CPU, and choosing the biggest model when a smaller one was faster and equally accurate.\n\n**How to diagnose:** compute weight memory (total params × bytes) plus KV cache (grows with context × concurrency), check GPU utilisation and tokens/s under realistic load, and run your task-specific eval on 2–3 model sizes before committing.',
  tradeoffs: [
    { option: 'Small dense model (1–14B)', pros: 'Cheap, fast, fits on one GPU, easy to fine-tune', cons: 'Weaker broad reasoning and knowledge', useWhen: 'Narrow tasks, edge/on-prem, high volume, latency-critical' },
    { option: 'Large dense model (70B+)', pros: 'Strong general capability, predictable behaviour', cons: 'Every token uses all parameters: expensive and slower', useWhen: 'Quality-critical workloads with moderate volume' },
    { option: 'MoE model (e.g. 100B–1T total, 5–40B active)', pros: 'Large-model quality at small-model compute per token', cons: 'Huge memory footprint, harder to serve and fine-tune, routing quirks', useWhen: 'High-throughput serving on multi-GPU nodes, or via a hosted API' },
  ],
  interview: [
    { level: 'basic', q: 'What is an embedding?', a: 'A learned vector representing a token (or a sentence, for embedding models). The model looks up a row in its embedding table for each token id. Training arranges the space so tokens used in similar ways have similar vectors, which lets the network generalise between related words.' },
    { level: 'basic', q: 'Explain attention to a non-specialist.', a: 'Each word looks at the other words in the sentence and decides which ones help it understand its own meaning, then blends in information from them. In "the animal didn\'t cross the street because it was tired", the word "it" pays most attention to "animal". Doing this for every word, in many layers and many parallel "heads", builds a context-aware understanding of the text.' },
    { level: 'intermediate', q: 'What are queries, keys and values?', a: 'Three learned projections of each token\'s vector. The **query** encodes what this token is looking for, the **key** encodes what each token offers, and the **value** is the content that gets passed along. Scores are query·key similarities, scaled by √dₖ and softmaxed into weights; the output is the weighted sum of values. Using separate Q/K/V lets "what I match on" differ from "what I transmit".' },
    { level: 'intermediate', q: 'What is causal attention and why do decoder-only LLMs need it?', a: 'A mask that lets each position attend only to itself and earlier positions. During training it lets the model learn every next-token prediction in a sequence in parallel without seeing the answer. At inference it guarantees earlier tokens\' representations do not depend on later ones, which is exactly what makes KV caching valid.' },
    { level: 'intermediate', q: 'Walk me through a forward pass from token ids to probabilities.', a: 'Ids → embedding lookup → for each of L blocks: normalise, multi-head causal self-attention (with RoPE positions), add residual; normalise, feed-forward network (or MoE), add residual → final norm → multiply the last position\'s vector by the output (unembedding) matrix to get logits over the vocabulary → softmax → sample the next token.' },
    { level: 'intermediate', q: 'How much GPU memory do you need to serve a 70B model?', a: 'Weights alone: ~140 GB in BF16, ~70 GB in 8-bit, ~35–40 GB in 4-bit. Then add KV cache, which grows with context length, batch size and layers, plus activations and framework overhead. In practice BF16 70B needs 2× 80 GB GPUs (more for long contexts and concurrency); 4-bit fits on one 48–80 GB card for modest loads.' },
    { level: 'intermediate', q: 'Why is a bigger model not automatically better?', a: 'Capability depends on training tokens, data quality and post-training, not just size; under-trained big models lose to well-trained smaller ones (Chinchilla vs Gopher). Bigger models are slower and more expensive per token, and for narrow tasks a small fine-tuned or distilled model often matches a frontier model. I would pick by evals on the actual task, then by latency and cost.' },
    { level: 'advanced', q: 'Explain total vs active parameters in an MoE model, and what it means for hosting.', a: 'Total parameters are everything stored, including every expert. Active parameters are those used for one token: shared attention/embeddings plus the top-k experts chosen by the router. Compute and therefore latency per token and price scale with active params; memory scales with total params because any token might route to any expert. So DeepSeek-V3 (671B total, 37B active) needs a multi-GPU node to load but generates tokens at roughly the compute of a ~37B dense model.' },
    { level: 'advanced', q: 'A model card says "Qwen3-235B-A22B". What can you infer?', a: 'It is an MoE with ~235B total parameters and ~22B active per token. Expect per-token compute and throughput similar to a ~22B dense model on adequate hardware, but memory like a 235B model: ~470 GB in BF16, ~120 GB+ at 4-bit, so multiple GPUs. It will likely be cheaper per token from API providers than a dense model of similar quality.' },
    { level: 'advanced', q: 'What can go wrong with MoE routing?', a: '**Load imbalance**: the router favours a few experts, which then become bottlenecks while others are under-trained; mitigated with auxiliary load-balancing losses or bias-based balancing (DeepSeek-V3) and expert capacity limits. **Token dropping** when an expert exceeds capacity. **Communication overhead** with expert parallelism across GPUs. And **fine-tuning instability**, since small data can upset routing.' },
    { level: 'advanced', q: 'Why do we scale attention scores by √dₖ?', a: 'Dot products of random d-dimensional vectors grow in magnitude roughly with √d. Without scaling, large scores push softmax into a nearly one-hot regime with tiny gradients, which hurts training. Dividing by √dₖ keeps the variance around 1 so softmax stays in a useful range.' },
  ],
  quiz: [
    { q: 'In the sentence "The animal didn\'t cross the street because it was tired", a trained model\'s "it" token attends most to:', options: ['street', 'cross', 'animal', 'because'], answer: 2, explain: 'Being tired applies to the animal, so coreference attention points there.' },
    { q: 'What does the causal mask prevent?', options: ['Attending to earlier tokens', 'Attending to future tokens', 'Using more than one head', 'Using positional information'], answer: 1, explain: 'Each position can only see itself and earlier positions.' },
    { q: 'Approximate BF16 weight memory for an 8B dense model?', options: ['~4 GB', '~8 GB', '~16 GB', '~64 GB'], answer: 2, explain: '8B parameters × 2 bytes ≈ 16 GB, before KV cache.' },
    { q: 'For an MoE model, which scales with ACTIVE (not total) parameters?', options: ['GPU memory for weights', 'Compute per generated token', 'Disk size of the checkpoint', 'Number of experts stored'], answer: 1, explain: 'Only selected experts run per token; all must still be stored.' },
    { q: 'Why is Mixtral "8x7B" about 46.7B total parameters rather than 56B?', options: ['It is quantised', 'Attention and embeddings are shared; only FFNs are per-expert', 'Two experts are removed at inference', 'The name is marketing only'], answer: 1, explain: 'Shared non-expert layers are counted once.' },
    { q: 'Which part of a transformer block usually holds the majority of parameters?', options: ['Feed-forward network (or experts)', 'Layer norm', 'Softmax', 'Positional encoding'], answer: 0, explain: 'FFNs are typically ~2/3 of parameters in dense models, and far more in MoE.' },
  ],
  cheatsheet: [
    { k: 'Pipeline', v: 'text → tokens → embeddings → [attention + FFN] × L → logits → softmax' },
    { k: 'Attention', v: 'softmax(Q·Kᵀ / √dₖ + causal mask) · V' },
    { k: 'Q / K / V', v: 'what I seek / what I offer / what I pass on' },
    { k: 'Causal', v: 'token i sees tokens 0..i only; enables parallel training and KV cache' },
    { k: 'Weight memory', v: 'params × bytes: BF16 2, INT8 1, INT4 0.5 (70B BF16 ≈ 140 GB)' },
    { k: 'Compute/token', v: '≈ 2 × active params FLOPs (forward)' },
    { k: 'Dense', v: 'all params used for every token' },
    { k: 'MoE', v: 'router picks top-k experts per token per layer' },
    { k: 'MoE rule', v: 'memory ∝ total params · speed/cost ∝ active params' },
    { k: 'Read names', v: '8x7B ≈ 46.7B total/12.9B active · "A22B" = 22B active' },
    { k: 'Bigger?', v: 'not automatically better: data, training and evals decide' },
  ],
  commonWrongAnswers: [
    { wrong: '"An MoE with 37B active params only needs memory for 37B."', right: 'All experts must be loaded; memory follows total params (671B for DeepSeek-V3).' },
    { wrong: '"Each word has one fixed meaning vector."', right: 'Only the input embedding is fixed; hidden states become context-specific through attention in each layer.' },
    { wrong: '"Attention means the model is conscious of what matters."', right: 'Attention is a learned weighted average over value vectors, nothing more mystical.' },
  ],
  topicNotes: {
    'From token IDs to embeddings':
      'Each token id selects a row of the embedding matrix, giving a vector of a few thousand numbers. Vectors encode concepts as directions in space, so related meanings sit close together and the network can generalise. As vectors pass through transformer layers, attention mixes in context, turning a context-free "bank" into "river bank" or "bank loan" representations.',
    'What parameter counts mean':
      'Parameters are the learned weights: embedding tables, attention projections and feed-forward layers. "8B", "70B" and "400B+" count them in billions. A quick sizing rule: **weight memory ≈ params × bytes per param** (BF16 = 2 bytes, so 70B ≈ 140 GB), and forward compute ≈ 2 FLOPs per active parameter per token.',
    'Why bigger is not automatically better':
      'More parameters add capacity, but quality also depends on how many and how good the training tokens were, and on post-training. Well-trained smaller models (Chinchilla, Llama 3 8B, distilled models) often beat larger older ones, and they are faster and cheaper. Choose sizes using evals on your task plus latency and cost budgets.',
    'The intuition behind attention':
      'Attention lets each token look at the other tokens in the context and pull in information from the relevant ones. In "The animal didn\'t cross the street because it was tired", "it" attends mainly to "animal"; change "tired" to "wide" and it shifts to "street". This is how the model resolves references and builds context-aware meaning.',
    'Queries, keys, values & causal attention':
      'Each token produces a **query** (what it is looking for), a **key** (what it offers) and a **value** (what it passes on). Query–key similarity gives attention scores; softmax turns them into weights for blending values. Many heads run in parallel inside each of many layers, and the **causal** mask ensures tokens only look backwards, which matches left-to-right generation.',
    'Dense models':
      'In a dense model every parameter participates in producing every token: Llama 3 70B performs ~140 GFLOPs of work per token using all 70B weights. Behaviour and serving are simple and predictable, but cost per token rises directly with model size.',
    'Mixture-of-Experts & routing':
      'An MoE model replaces each feed-forward layer with many expert FFNs plus a small router. For each token at each layer, the router scores the experts and sends the token to the top-k (e.g. 2 of 8, or 8 of 256), combining their outputs with gate weights. Load-balancing objectives keep experts evenly used.',
    'Total vs active parameters':
      'Total parameters count every expert; active parameters count what one token actually uses (shared layers + selected experts). Mixtral 8x7B: ~46.7B total, ~12.9B active; DeepSeek-V3: 671B total, ~37B active. Since compute tracks active params, a huge MoE can cost far less per token than a dense model of the same total size.',
    'What MoE changes in practice':
      'Every expert must still be held in memory, so hardware requirements follow **total** parameters, while compute, latency and price per token follow **active** parameters. MoE therefore favours big multi-GPU servers with high throughput and API providers; on a single small GPU, offloading experts can make it slow.',
    'Reading MoE model cards':
      '"8x7B" means 8 experts built on a 7B-class design (shared parts counted once, so not 56B). Names like "Qwen3-235B-A22B" or cards listing "total 400B / active 17B" tell you: memory ≈ total × bytes/param, speed ≈ a dense model of the active size. Also check the number of experts, top-k, context length and recommended GPU setup.',
  },
  videos: [
    { id: 'wjZofJX0v4M', topic: 'From token IDs to embeddings', note: '3Blue1Brown: transformers and embeddings visualised.' },
    { id: 'eMlx5fFNoYc', topic: 'The intuition behind attention', note: '3Blue1Brown: attention step by step with beautiful visuals.' },
    { id: 'ghCSGRgVB_o', topic: 'From token IDs to embeddings', note: 'Vizuara: what token embeddings are, with code.' },
    { id: 'UjdRN80c6p8', topic: 'Queries, keys, values & causal attention', note: 'Vizuara: coding self-attention with key, query and value matrices.' },
    { id: 'h94TQOK7NRA', topic: 'Queries, keys, values & causal attention', note: 'Vizuara: causal self-attention coded from scratch.' },
    { id: 'XnGGmvpDLA0', topic: 'The intuition behind attention', note: 'CampusX: what self-attention is, explained simply.' },
    { id: 'm6onaKFzF94', topic: 'Queries, keys, values & causal attention', note: 'CampusX: masked self-attention in the transformer decoder.' },
    { id: '9-Jl0dxWQs8', topic: 'What parameter counts mean', note: '3Blue1Brown: how MLP/feed-forward layers might store facts, and where parameters live.' },
    { id: 'G3-JgHckzjw', topic: 'What parameter counts mean', note: 'Vizuara: coding the 124M-parameter GPT-2 and counting its parameters.' },
  ],
  practice: {
    title: 'Trace a sentence through a transformer',
    steps: [
      'Run the NumPy attention example and verify each row of weights sums to 1 and the upper triangle is zero.',
      'Use an attention visualiser (e.g. BertViz with GPT-2) on "The animal didn\'t cross the street because it was tired" and find a head where "it" attends to "animal". Then try "...because it was wide".',
      'Run the embedding script and record how similarity between the two "bank" vectors changes across layers.',
      'Pick three open models from Hugging Face (one dense, two MoE). From their cards, write down total/active params and compute BF16 and 4-bit weight memory.',
      'Write a one-paragraph recommendation: which would you self-host on a single 80 GB GPU and why?',
    ],
    stretch: ['Add a load-balancing auxiliary loss to the toy MoE and show that expert usage becomes more even during a short training run.'],
  },
};
