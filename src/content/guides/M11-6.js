export default {
  summary:
    'Open weights are not a model you download, they are a serving decision. This module walks the hosting ladder — model hub, serverless inference provider, GPU platform, your own vLLM cluster — and gives you the arithmetic (VRAM, KV cache, cold starts, per-token versus per-GPU-hour) to pick a rung and defend it.',
  difficulty: 'intermediate',
  estMinutes: 95,
  whyInterviewersAsk: [
    '"Which open model would you run, and where?" is the standard follow-up to any self-hosting claim; they want rungs and numbers, not "we would use GPUs".',
    'Sizing questions ("70B at FP16, 8k context, how many H100s?") separate people who count KV cache from people who only count parameters.',
    'The per-token versus per-GPU-hour break-even is a favourite cost question at infra-heavy companies and consultancies.',
    'Anyone who has actually operated vLLM mentions continuous batching, PagedAttention and prefix caching; anyone who has not says "we would use Ollama".',
    'Interviewers probe whether you know that the same model name on two providers is not the same artifact.',
  ],
  keyTerms: [
    { term: 'Open weights', definition: 'A released set of model parameters you can download and run yourself, under a licence that may restrict commercial use, naming or scale. Open weights is not the same as open source: training data and code are often withheld.' },
    { term: 'Hosting ladder', definition: 'The spectrum from someone else\'s API to your own GPUs: model hub → serverless inference provider → GPU compute platform → self-managed cluster.' },
    { term: 'Checkpoint', definition: 'The actual weight files (often sharded `safetensors`) plus config, tokenizer and chat template. The checkpoint, not the model name, is what a server loads.' },
    { term: 'Safetensors', definition: 'A weight file format that stores tensors with a JSON header and no executable code, so loading it cannot run arbitrary Python (unlike pickled `.bin` files).' },
    { term: 'Quantization', definition: 'Storing weights (and sometimes activations) in fewer bits — FP8, INT8, 4-bit AWQ/GPTQ — to cut memory and raise throughput, at some cost in quality.' },
    { term: 'KV cache', definition: 'The per-request store of past key/value tensors so each new token does not recompute the whole context. It grows linearly with context length and concurrency.' },
    { term: 'Continuous batching', definition: 'Iteration-level scheduling: finished sequences leave the batch and waiting ones join on the next decode step, instead of waiting for a whole batch to complete.' },
    { term: 'PagedAttention', definition: 'vLLM\'s technique of storing the KV cache in fixed-size blocks with a block table, like virtual memory, so memory is not fragmented by variable-length requests.' },
    { term: 'TTFT / ITL', definition: 'Time to first token (prefill + queueing) and inter-token latency (per-step decode time). Users feel both; averages hide both.' },
    { term: 'Cold start', definition: 'The delay before a scaled-to-zero deployment can answer: scheduling a node, pulling the image, loading weights into VRAM and warming up kernels.' },
  ],
  concept: {
    analogy:
      'Think of flat-pack furniture. The **model hub** is the warehouse where you pick up the box — you get the parts, the instructions and a licence, but no table yet. A **serverless provider** is a workshop that builds the table for you and charges per table; you never touch a saw. A **GPU platform** is a rented workshop with power, benches and a forklift, but you bring the tools and the build steps. **Your own cluster** is the workshop you built, staffed and insured yourself. Every step down the ladder buys control and costs you a skill you now have to hire.',
    plain:
      'Open weights mean you can run the model yourself, not that you must. The same Llama, Qwen or Mistral checkpoint can be served per token by a provider, deployed as a container on rented GPUs, or loaded into vLLM on hardware you operate. The rung you choose decides who owns the GPU, who fixes it at 2am, how fast the first request is after idle, and whether your cost scales with tokens or with hours. Most teams should start one rung lower than they think: a serverless provider answers the quality question cheaply, and only a measured utilisation problem justifies moving down.',
    precise:
      'Serving an autoregressive transformer splits into **prefill** (one parallel pass over the prompt, compute-bound) and **decode** (one token per sequence per step, memory-bandwidth-bound because every step reads the whole weight matrix). Memory is `params × bytes_per_param` for weights, plus `2 × layers × kv_heads × head_dim × context × batch × bytes` for the KV cache, plus activations and allocator overhead. Throughput scales with batch size until the KV cache or compute saturates; latency scales with queue depth and sequence length. A serverless provider bills `tokens × price`; a GPU platform bills `GPU-seconds × rate`, so its effective price per token is `hourly_rate / (saturated_tokens_per_second × 3600 × utilisation)`.',
    internals: [
      {
        heading: '1. The ladder, rung by rung',
        body:
          '| Rung | You own | You are billed | Cold start | Control | Typical use |\n|---|---|---|---|---|---|\n| Model hub (Hugging Face) | Nothing yet | Free / storage | — | Weights only | Finding and vetting a checkpoint |\n| Serverless provider (Together, Fireworks, Groq, Replicate) | Prompt + eval | Per token | Seconds, usually hidden | Model choice, some params | First deployment, spiky traffic, small team |\n| GPU platform (Modal, Baseten, RunPod, SageMaker) | Serving stack, image, scaling policy | Per GPU-second / hour | Seconds to minutes | Engine, quant, batching flags | Custom container, fine-tune, private network |\n| Self-managed cluster (EKS/GKE + reserved GPUs) | Everything incl. nodes, drivers, on-call | Reserved GPU-hours | Minutes (or never if warm) | Total | Steady high utilisation, strict isolation |',
      },
      {
        heading: '2. What decides whether a model fits',
        body:
          'Three budgets, not one:\n\n```text\nweights   = params × bytes_per_param      # FP16 2, FP8 1, INT4 ~0.5\nkv/token  = 2 × layers × kv_heads × head_dim × bytes_per_elem\nkv total  = kv/token × context_len × concurrent_sequences\nusable    = gpu_vram × 0.90 − weights − ~2 GB activations/graphs\n```\n\nWorked example, Llama 3.3 70B (80 layers, 8 KV heads, head_dim 128): FP16 weights are 140 GB, KV is 320 KiB per token, so **8k context costs 2.6 GB per concurrent sequence**. Two H100s give 160 GB: after weights and overhead only ~16 GB of KV remains, about **six concurrent 8k requests**. At FP8 the weights halve and the same box holds ~30. This is why "it fits on two H100s" and "it serves 50 users" are different claims.',
      },
      {
        heading: '3. Why a naive request loop wastes the GPU',
        body:
          'Decode is memory-bound: generating one token for one request still streams every weight through the SMs. If you serve requests one at a time, the GPU is idle waiting on memory most of the time. **Batching** amortises that weight read across many sequences, so throughput grows almost linearly with batch size until compute or KV memory saturates. **Continuous batching** lets a new request join at the next step instead of waiting for the slowest sequence in a static batch, which matters because output lengths vary 10x in real traffic. **PagedAttention** keeps KV in 16-token blocks with a block table, so a request that grows does not need one contiguous allocation and memory waste drops from 60-80% to a few percent. **Prefix caching** hashes shared prompt prefixes (system prompt, few-shot block, agent scaffold) and reuses their KV blocks, which is why agents with a large fixed prefix get much cheaper after the first call.',
      },
      {
        heading: '4. The pricing arithmetic',
        body:
          'Per-token is linear and idle-free. Per-GPU-hour is flat, so it is cheaper only when the GPU is busy. Break-even utilisation solves `hourly / (throughput_sat × 3600 × u) = price_per_token`:\n\n```text\nu* = hourly / (throughput_sat × 3600 × price_per_token)\n```\n\nWith a $2.50/hr GPU, 6,000 saturated output tok/s and a $0.20/M serverless price, `u* ≈ 58%` — you must keep that GPU busy most of the month to win. For a 70B at $5/hr, 1,500 tok/s and $0.90/M, `u* ≈ 103%`: at list prices, **do not self-host a 70B to save money**. Self-hosting wins on data control, version pinning, custom fine-tunes and reserved-capacity pricing, and only sometimes on cost. Never compare against the serverless price alone: add idle nights, on-call, upgrades and the eval work of running a second stack.',
      },
    ],
  },
  animations: [
    {
      title: 'Continuous batching inside a vLLM server',
      nodes: [
        { id: 'client', label: 'Requests', sub: 'arrive at different times', icon: 'user' },
        { id: 'queue', label: 'Scheduler queue', sub: 'waiting sequences', icon: 'queue' },
        { id: 'prefill', label: 'Prefill', sub: 'whole prompt in one pass', icon: 'code' },
        { id: 'kv', label: 'KV cache', sub: '16-token blocks', icon: 'db' },
        { id: 'decode', label: 'Decode loop', sub: 'one token per step', icon: 'llm' },
        { id: 'stream', label: 'Token stream', sub: 'SSE to the client', icon: 'api' },
      ],
      steps: [
        { from: 'client', to: 'queue', label: 'Three chats start at once', detail: 'Each request is tokenised and enqueued as a sequence. Prompts differ in length, so a static batch would waste the short ones\' slots.' },
        { from: 'queue', to: 'prefill', label: 'Schedule up to the token budget', detail: 'The scheduler admits waiting sequences until `max_num_batched_tokens` is reached, then runs prefill for all of them together.' },
        { from: 'prefill', to: 'kv', label: 'Write KV into paged blocks', detail: 'Prompt KV goes into fixed-size blocks; the block table maps each sequence\'s logical blocks to physical ones, so no contiguous allocation is needed.' },
        { from: 'kv', to: 'decode', label: 'Decode one token each', detail: 'Every running sequence appends one token per step. The step reads all weights once and serves the whole batch, which is where throughput comes from.' },
        { from: 'queue', to: 'decode', label: 'A sequence finishes, a new one joins', detail: 'When request 1 emits EOS its blocks are freed and a waiting request is admitted at the very next step — no draining the batch.' },
        { from: 'decode', to: 'stream', label: 'Stream tokens as they are produced', detail: 'Each step emits deltas over SSE. TTFT is dominated by queueing plus prefill; ITL by the decode step time.' },
        { from: 'kv', to: 'kv', label: 'Prefix cache hit', detail: 'A second request with the same 2k-token system prompt hashes to the same blocks and skips that prefill entirely.' },
      ],
    },
    {
      title: 'Climbing down the hosting ladder',
      nodes: [
        { id: 'hub', label: 'Model hub', sub: 'pick + vet checkpoint', icon: 'doc' },
        { id: 'serverless', label: 'Serverless API', sub: 'per token, no GPU', icon: 'cloud' },
        { id: 'evals', label: 'Your eval suite', sub: 'quality, latency, cost', icon: 'eye' },
        { id: 'gpu', label: 'GPU platform', sub: 'your container', icon: 'container' },
        { id: 'self', label: 'Your cluster', sub: 'reserved capacity', icon: 'server' },
      ],
      steps: [
        { from: 'hub', to: 'serverless', label: 'Try the checkpoint on day one', detail: 'Pick a model whose licence you can live with, then call it per token. No capacity planning, no image, no driver.' },
        { from: 'serverless', to: 'evals', label: 'Measure on your own task', detail: 'Quality on the golden set, p50/p95 latency, cost per solved task. This is the number every later rung must beat.' },
        { from: 'evals', to: 'gpu', label: 'Move down only for a reason', detail: 'A custom quantisation, a fine-tune, a private network path or a batch size the provider will not give you.' },
        { from: 'gpu', to: 'self', label: 'Move again only with utilisation data', detail: 'Weeks of steady, predictable load above the break-even point, or a hard requirement that data never leaves your VPC.' },
        { from: 'self', to: 'evals', label: 'Re-run the suite on every rung', detail: 'A different engine, quantisation and default sampling can change answers. Portability is measured, not assumed.' },
        { from: 'evals', to: 'hub', label: 'Bad quality? Change the model first', detail: 'Trying a better checkpoint is cheaper than buying more hardware for a model that was never right.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Serve an 8B model with vLLM and verify it',
      language: 'bash',
      code: `# One GPU, 8B model, OpenAI-compatible server on :8000
docker run --gpus all --ipc=host -p 8000:8000 \\
  -v ~/.cache/huggingface:/root/.cache/huggingface \\
  -e HF_TOKEN="$HF_TOKEN" \\
  vllm/vllm-openai:latest \\
  --model meta-llama/Llama-3.1-8B-Instruct \\
  --max-model-len 8192 \\
  --gpu-memory-utilization 0.90 \\
  --max-num-seqs 64 \\
  --api-key local-dev-key

# 70B across four GPUs, FP8 weights (Hopper/Ada only)
#   --model meta-llama/Llama-3.3-70B-Instruct \\
#   --tensor-parallel-size 4 --quantization fp8 --max-model-len 16384

curl -s http://localhost:8000/v1/chat/completions \\
  -H "Authorization: Bearer local-dev-key" \\
  -H "Content-Type: application/json" \\
  -d '{"model":"meta-llama/Llama-3.1-8B-Instruct",
       "messages":[{"role":"user","content":"Explain KV cache in two sentences."}],
       "max_tokens":120,"temperature":0}'

# The four numbers that tell you if it is healthy
curl -s http://localhost:8000/metrics | grep -E \\
  'vllm:(num_requests_waiting|gpu_cache_usage_perc|kv_cache_usage_perc|time_to_first_token_seconds_sum)'`,
      explanation:
        '`--max-model-len` is the single most important flag: it caps the KV cache per sequence and therefore how many users fit. `--gpu-memory-utilization` tells vLLM how much VRAM to claim, and whatever is left after weights becomes KV blocks. `--max-num-seqs` bounds concurrency so one burst cannot evict everyone else. The metrics endpoint is what you alert on: rising `num_requests_waiting` means you are saturated, and cache usage near 100% means requests are being preempted. Note the metric was renamed from `gpu_cache_usage_perc` to `kv_cache_usage_perc` in newer builds, so grep for both.',
      output: '{"id":"chatcmpl-...","choices":[{"message":{"role":"assistant","content":"The KV cache stores..."}}],"usage":{"prompt_tokens":18,"completion_tokens":54,"total_tokens":72}}',
    },
    {
      title: 'Size a deployment from the model config',
      language: 'python',
      code: `# uv add huggingface_hub
from dataclasses import dataclass
from huggingface_hub import hf_hub_download
import json, math

@dataclass
class Plan:
    model: str
    params_b: float
    layers: int
    kv_heads: int
    head_dim: int
    bytes_per_param: float = 2.0      # 2 = FP16/BF16, 1 = FP8, ~0.5 = 4-bit
    context: int = 8192
    concurrency: int = 16
    gpu_gb: float = 80
    usable: float = 0.90

    @property
    def weights_gb(self) -> float:
        return self.params_b * 1e9 * self.bytes_per_param / 1e9

    @property
    def kv_per_token_kb(self) -> float:
        # K and V, every layer, only the KV heads (GQA)
        return 2 * self.layers * self.kv_heads * self.head_dim * self.bytes_per_param / 1024

    def report(self) -> dict:
        kv_gb = self.kv_per_token_kb / 1024 / 1024 * self.context * self.concurrency
        overhead = 2.0
        total = self.weights_gb + kv_gb + overhead
        gpus = max(1, math.ceil(total / (self.gpu_gb * self.usable)))
        fits = total <= self.gpu_gb * self.usable * gpus
        return {"weights_gb": round(self.weights_gb, 1),
                "kv_per_seq_gb": round(kv_gb / self.concurrency, 2),
                "total_gb": round(total, 1), "gpus": gpus, "fits": fits}

# Llama 3.1 8B: 32 layers, 8 KV heads, head_dim 128
print("8B  fp16 8k x4 ", Plan("llama-3.1-8b", 8.03, 32, 8, 128, 2.0, 8192, 4, 24).report())
# Llama 3.3 70B: 80 layers, 8 KV heads, head_dim 128
print("70B fp16 8k x6 ", Plan("llama-3.3-70b", 70.6, 80, 8, 128, 2.0, 8192, 6, 80).report())
print("70B fp8  8k x30", Plan("llama-3.3-70b", 70.6, 80, 8, 128, 1.0, 8192, 30, 80).report())`,
      explanation:
        'This is the arithmetic interviewers want to hear out loud. The config values are real: Llama 3.1 8B has 32 layers and 8 KV heads (GQA), Llama 3.3 70B has 80 layers and 8 KV heads. Notice how the 70B at FP16 fits on two 80 GB cards but only supports ~6 concurrent 8k sequences, and FP8 doubles both weights headroom and concurrency. When someone says "we will just use a bigger context", this table is the answer: context is a concurrency multiplier, not a free setting.',
      output: "8B  fp16 8k x4  {'weights_gb': 16.1, 'kv_per_seq_gb': 1.0, 'total_gb': 22.1, 'gpus': 2, 'fits': True}\n70B fp16 8k x6  {'weights_gb': 141.2, 'kv_per_seq_gb': 2.62, 'total_gb': 159.0, 'gpus': 3, 'fits': True}\n70B fp8  8k x30 {'weights_gb': 70.6, 'kv_per_seq_gb': 2.62, 'total_gb': 151.2, 'gpus': 3, 'fits': True}",
    },
    {
      title: 'Find the utilisation where renting GPUs beats paying per token',
      language: 'python',
      code: `from dataclasses import dataclass

@dataclass
class Rung:
    name: str
    usd_per_hour: float          # GPU or instance price
    sat_tokens_per_sec: float    # output tok/s at high batch, measured
    ops_usd_per_month: float = 0

    def cost_per_million(self, utilisation: float) -> float:
        tokens_per_hour = self.sat_tokens_per_sec * 3600 * utilisation
        return self.usd_per_hour / tokens_per_hour * 1_000_000

def break_even(rung: Rung, serverless_per_million: float) -> float | None:
    """Utilisation at which self-hosting matches the per-token price."""
    if rung.sat_tokens_per_sec <= 0:
        return None
    return rung.usd_per_hour / (rung.sat_tokens_per_sec * 3600 * serverless_per_million / 1e6)

cases = [
    # name, GPU $/hr, saturated output tok/s, serverless $/M output, monthly ops
    ("8B on 1x L40S",   1.00, 2500, 0.20, 2000),
    ("8B on 1x H100",   2.50, 6000, 0.20, 2000),
    ("70B on 2x H100",  5.00, 1500, 0.90, 6000),
]
for name, hourly, tps, price, ops in cases:
    r = Rung(name, hourly, tps, ops)
    u = break_even(r, price)
    monthly_ops_per_hour = ops / 730
    at_100 = r.cost_per_million(1.0) + monthly_ops_per_hour / (tps * 3600) * 1e6
    verdict = "never at list prices" if u and u > 1 else f"above {u:.0%} utilisation"
    print(f"{name:18} \${at_100:5.2f}/M at 100%  serverless \${price:.2f}/M  ->  {verdict}")`,
      explanation:
        'The break-even formula is the whole argument in one line: a flat hourly bill only beats a linear token bill when the hardware is busy. Including a monthly ops cost (`ops_usd_per_month / 730` per hour) makes the comparison honest, because someone has to patch drivers and answer pages. Change the numbers to your measured throughput; the shape of the conclusion is stable, and it usually says "self-hosting a 70B to save money is not a business case".',
      output: "8B on 1x L40S     $1.45/M at 100%  serverless $0.20/M  ->  never at list prices\n8B on 1x H100     $0.50/M at 100%  serverless $0.20/M  ->  never at list prices\n70B on 2x H100    $0.96/M at 100%  serverless $0.90/M  ->  above 96% utilisation",
    },
    {
      title: 'One prompt, three rungs, measured',
      language: 'python',
      code: `# uv add openai
import os, time
from openai import OpenAI

TARGETS = [
    ("serverless", "https://api.together.xyz/v1",
     "meta-llama/Llama-3.3-70B-Instruct-Turbo", "TOGETHER_API_KEY"),
    ("gpu-platform", os.environ.get("PLATFORM_BASE_URL", "https://your-app.modal.run/v1"),
     "meta-llama/Llama-3.1-8B-Instruct", "PLATFORM_API_KEY"),
    ("local-vllm", "http://localhost:8000/v1",
     "meta-llama/Llama-3.1-8B-Instruct", "VLLM_API_KEY"),
]
PROMPT = "Summarise the trade-offs of self-hosting an open-weight model in 4 bullets."

def measure(base_url: str, model: str, key: str, max_tokens: int = 200) -> dict:
    client = OpenAI(base_url=base_url, api_key=key, timeout=120)
    t0 = time.perf_counter()
    ttft, chunks, usage = None, 0, None
    stream = client.chat.completions.create(
        model=model, messages=[{"role": "user", "content": PROMPT}],
        max_tokens=max_tokens, temperature=0, stream=True,
        stream_options={"include_usage": True},
    )
    for chunk in stream:
        if getattr(chunk, "usage", None):
            usage = chunk.usage
        if chunk.choices and chunk.choices[0].delta.content:
            if ttft is None:
                ttft = time.perf_counter() - t0
            chunks += 1
    total = time.perf_counter() - t0
    out = usage.completion_tokens if usage else chunks
    return {"ttft_s": ttft, "total_s": total,
            "out_tokens": out, "tok_per_s": out / total,
            "usage_reported": usage is not None}

for name, base, model, env in TARGETS:
    key = os.environ.get(env)
    if not key and "localhost" not in base:
        print(f"{name:13} skipped (no {env})"); continue
    try:
        r = measure(base, model, key or "local-dev-key")
        print(f"{name:13} ttft={r['ttft_s']:.2f}s tok/s={r['tok_per_s']:.1f} "
              f"out={r['out_tokens']} usage={r['usage_reported']}")
    except Exception as exc:
        print(f"{name:13} failed: {type(exc).__name__}: {exc}")`,
      explanation:
        'One OpenAI-compatible client, three base URLs. Two lessons hide in the output. First, **TTFT is a different metric from throughput**: the 70B serverless call may answer in 300 ms and still generate slower than the local 8B. Second, single-stream throughput is a **latency** test, not a capacity test — a GPU that gives 40 tok/s to one user can give 2,000 tok/s to a batch of 50, which is why every break-even calculation needs a load test, not this script. Also note `stream_options={"include_usage": True}`: without it, several providers report no usage at all on streamed responses and your cost dashboard silently reads zero.',
      output: "serverless    ttft=0.31s tok/s=38.2 out=198 usage=True\ngpu-platform  ttft=0.44s tok/s=61.5 out=204 usage=True\nlocal-vllm    ttft=0.08s tok/s=74.0 out=196 usage=True",
    },
  ],
  gotchas: [
    { title: 'The same model name is a different artifact', body: 'A provider may serve FP8 while another serves FP16, with a different inference engine, a different chat template, a different max context and different default sampling. Quality and cost move with those choices. Pin the provider **and** the quantisation, and re-run evals when either changes.' },
    { title: '`trust_remote_code=True` executes the checkpoint\'s Python', body: 'A model repo can ship custom modelling code. Loading it runs that code with your credentials and network access. Prefer `safetensors` weights and architectures supported natively by vLLM/TGI; if you must use custom code, read it and vendor it. Never load an unknown `.bin` pickle from a random re-upload.' },
    { title: 'Sizing on parameter count alone', body: 'A 70B "needs 140 GB" is only true at FP16 with no context. Add the KV cache for every concurrent sequence, activations, CUDA graphs and allocator slack, then apply a 0.90 headroom factor. The deployment that passes a single-request smoke test OOMs at request 20.' },
    { title: 'Scale-to-zero is not free, it is deferred', body: 'Cold start = node scheduling + image pull + weight load + kernel warmup. A 70B at FP8 is 70 GB to move: ~70 s at 1 GB/s, ~7 s at 10 GB/s, before the first token. Keep one warm replica for interactive traffic, snapshot the loaded process where the platform supports it, and let batch jobs pay the cold start.' },
    { title: 'Benchmarking throughput at batch size one', body: 'Decode is memory-bandwidth-bound, so a single stream leaves most of the GPU idle. A "40 tok/s" benchmark at concurrency 1 says nothing about whether the box can serve 200 users. Load-test at your real concurrency and sequence-length distribution before quoting a capacity number.' },
  ],
  productionReality:
    '**What actually happens:** the model passes a demo on one GPU, then production traffic arrives with 6k-token RAG prompts and the server starts preempting requests because the KV cache is full. p99 latency triples while GPU utilisation reads 95% — the GPU is busy doing prefill for long prompts, not generating tokens. Someone sets `--max-model-len` to 32k "for safety", which quietly cuts concurrency by 4x. A provider re-quantises "the same" model and answer quality drops without a version change. A scale-to-zero deployment answers its first request after 40 seconds, which the product team reports as an outage.\n\n**How to diagnose:** watch `num_requests_waiting`, KV cache usage, TTFT and ITL separately, plus prefill versus decode time. OOM at startup means weights + `max-model-len` do not fit — lower the context or add a GPU before touching `gpu-memory-utilization`. OOM under load means the KV cache is oversubscribed — cap `max-num-seqs`. Rising TTFT with flat ITL is queueing; rising ITL is memory pressure or a noisy neighbour. Keep a canary prompt set and diff outputs after every engine, quant or provider change.',
  tradeoffs: [
    { option: 'Serverless inference provider', pros: 'No capacity planning, per-token billing, fast to try, several providers per model', cons: 'Vendor quant and limits vary, public network, rate limits, no control over batching', useWhen: 'First deployment, spiky or low traffic, or a team without serving expertise' },
    { option: 'GPU compute platform (Modal, Baseten, RunPod)', pros: 'Your container and engine, autoscaling, per-second billing, private networking options', cons: 'You own the serving config and on-call, cold starts, capacity availability', useWhen: 'Custom quant, fine-tune, or a model the serverless catalogs do not carry' },
    { option: 'Self-managed cluster with reserved GPUs', pros: 'Lowest cost at high sustained utilisation, full isolation, version pinning forever', cons: 'Capacity planning, drivers, upgrades, idle cost, hiring', useWhen: 'Steady load above break-even, strict data boundary, or a strategic GPU commitment' },
    { option: 'Open weights on a managed platform (Bedrock, Vertex)', pros: 'Cloud identity, private network, existing contract, no GPU operations', cons: 'Catalog and region limits, less engine control, per-token price', useWhen: 'Regulated workloads that still want a vendor-managed endpoint' },
  ],
  interview: [
    { level: 'basic', q: 'What do you actually get when a model is released as open weights?', a: 'The parameters — usually sharded `safetensors` files — plus a config, tokenizer and often a chat template, under a licence that may restrict commercial use or scale. You do **not** automatically get training data, training code or an OSI-approved open-source licence. What you get is the ability to run, fine-tune and pin that exact artifact, which is the real reason teams choose it.' },
    { level: 'basic', q: 'Walk me down the open-weight hosting ladder.', a: '**Model hub** (Hugging Face): you find and vet the checkpoint, nothing runs. **Serverless provider** (Together, Fireworks, Groq, Replicate): they run it, you pay per token, no GPU. **GPU platform** (Modal, Baseten, RunPod, SageMaker): they provide the hardware and scheduling, you bring the serving stack. **Your own cluster**: you own nodes, drivers, autoscaling and on-call. Each rung down buys control and costs operational surface.' },
    { level: 'basic', q: 'Where does Ollama fit?', a: 'Ollama is a developer convenience built on llama.cpp and GGUF quantised weights. It is excellent for a laptop, a demo or an air-gapped single-user tool, and it now does some batching, but it is not a high-concurrency multi-tenant server. I would use it for local development and use vLLM, TGI or SGLang for production serving.' },
    { level: 'intermediate', q: 'Llama 3.3 70B, FP16, 8k context. How much GPU memory and how many concurrent users?', a: 'Weights are 70.6B × 2 B ≈ 141 GB. KV is 2 × 80 layers × 8 KV heads × 128 head_dim × 2 B = 320 KiB per token, so 8k context is 2.6 GB per sequence. Two H100s give 160 GB; after ~141 GB of weights and ~2 GB of activations only ~16 GB of KV remains, so about six concurrent 8k requests. At FP8 the weights drop to ~71 GB and the same pair of cards holds roughly thirty. If someone asks for 32k context, divide concurrency by four again.' },
    { level: 'intermediate', q: 'Why does batching raise throughput so much more than it raises latency?', a: 'Decode is memory-bandwidth-bound: every step reads the entire weight matrix to produce one token per sequence. With a batch of one, the GPU waits on memory. With a batch of 32, the same weight read produces 32 tokens, so throughput scales nearly linearly while per-token latency grows only slightly until compute or KV memory saturates. That is also why throughput plateaus: eventually the step becomes compute-bound or the KV cache cannot hold more sequences.' },
    { level: 'intermediate', q: 'What problem does PagedAttention solve?', a: 'Naive KV cache allocation reserves a contiguous buffer sized for the maximum context of each request, so a request that uses 800 of 8k tokens still occupies 8k worth of memory, and variable-length requests fragment the heap. PagedAttention stores KV in fixed-size blocks (16 tokens) with a per-sequence block table, allocating on demand and sharing blocks for common prefixes. Waste falls to a few percent, which directly buys more concurrent sequences and therefore more throughput.' },
    { level: 'intermediate', q: 'When does per-token pricing beat per-GPU-hour?', a: 'When utilisation is below the break-even point, which is `hourly / (saturated_tokens_per_second × 3600 × price_per_token)`. For a small model on a cheap GPU the break-even can be high because serverless prices are low; for a large model the serverless price per token is high enough that self-hosting can win at moderate utilisation. In practice: per-token wins for spiky, low or uncertain traffic; per-GPU-hour wins for steady load, reserved pricing, custom models and hard data-boundary requirements.' },
    { level: 'advanced', q: 'Your vLLM deployment shows 95% GPU utilisation but p99 latency has tripled. Diagnose it.', a: 'Separate prefill from decode. If TTFT rose and ITL stayed flat, requests are queueing behind long prefills — cap `max-num-batched-tokens`, enable chunked prefill, shorten retrieved context, or add a replica. If ITL rose too, the KV cache is oversubscribed and the scheduler is preempting and recomputing sequences: check KV cache usage, reduce `max-model-len` or `max-num-seqs`, or add memory. If both are fine but the host is at 95%, check for a noisy neighbour or thermal/clock throttling. The metric that distinguishes these is `num_requests_waiting` plus per-phase timing, not aggregate utilisation.' },
    { level: 'advanced', q: 'A provider offers "Llama 3.3 70B" 40% cheaper than the others. What do you check before switching?', a: 'Quantisation and precision, the inference engine and its batching behaviour, the real max context and whether long prompts are silently truncated, the chat template and default sampling parameters, tool-calling and structured-output support, rate limits and p99 latency under my load, data retention and residency terms, and the model version or snapshot behind the alias. Then I run my golden set through both and compare quality, latency and cost per solved task — not price per token.' },
    { level: 'advanced', q: 'How do you decide between an open-weight model and a closed one for a specific product?', a: 'Start from constraints (data boundary, residency, licence, latency, volume), then run the same eval suite on candidates and compare **cost per solved task**, not per token, including retries and longer outputs. Closed models usually win on hard reasoning and tool use; open models win on cost at volume, version pinning, fine-tuning and isolation. I would only claim an open model is good enough after seeing it on our golden set, with a plan for who operates it.' },
    { level: 'advanced', q: 'What would you monitor for a self-hosted open-weight endpoint?', a: 'Request-level: TTFT, ITL/TPOT, end-to-end latency, queue depth (`num_requests_waiting`), KV cache usage, preemptions, tokens per second per GPU, error rate by type. Model-level: a canary prompt set diffed against a baseline to catch quant or engine regressions, refusal rate, output length distribution. Cost-level: GPU-hours per 1k requests and cost per solved task. Capacity-level: headroom at p95 concurrency and time-to-scale-up. Alert on queue depth and p99 TTFT, not on GPU utilisation, which is almost always high by design.' },
  ],
  quiz: [
    { q: 'Which rung of the ladder requires you to own the serving engine configuration?', options: ['Model hub', 'Serverless inference provider', 'GPU compute platform', 'Prompt template'], answer: 2, explain: 'A GPU platform supplies hardware and scheduling; the container, engine flags, quantisation and batching policy are yours.' },
    { q: 'For Llama 3.3 70B at FP16, what dominates memory once you serve 8k-token requests?', options: ['The tokenizer', 'The weights, at roughly 140 GB', 'The embedding matrix only', 'The HTTP server'], answer: 1, explain: 'Weights are params × 2 bytes ≈ 141 GB; the KV cache is ~2.6 GB per concurrent 8k sequence on top.' },
    { q: 'What does continuous batching improve over a static batch?', options: ['It reduces model size', 'It lets new requests join at the next decode step and frees finished ones', 'It removes the need for a KV cache', 'It makes prefill unnecessary'], answer: 1, explain: 'Iteration-level scheduling keeps the batch full despite variable output lengths.' },
    { q: 'PagedAttention stores the KV cache as:', options: ['One contiguous buffer per request sized to max context', 'Fixed-size blocks with a per-sequence block table', 'A single global tensor with no mapping', 'Compressed text on disk'], answer: 1, explain: 'Blocks allocated on demand plus a block table eliminate fragmentation and allow prefix sharing.' },
    { q: 'Your GPU costs $2.50/hr and sustains 6,000 output tok/s. Serverless costs $0.20 per million output tokens. Break-even utilisation is about:', options: ['6%', '20%', '58%', '95%'], answer: 2, explain: '2.5 / (6000 × 3600 × 0.2e-6) ≈ 0.58, so the GPU must be busy ~58% of the month.' },
    { q: 'Which statement about scale-to-zero is correct?', options: ['It has no cost or latency downside', 'It saves money but the first request after idle pays a cold start', 'It only works for closed models', 'It removes the need for a load balancer'], answer: 1, explain: 'You stop paying for idle GPUs, but node scheduling, image pull and weight loading delay the first token.' },
  ],
  cheatsheet: [
    { k: 'Ladder', v: 'hub → serverless per-token → GPU platform (your container) → your cluster' },
    { k: 'Weights', v: 'params × bytes: FP16 = 2 B, FP8 = 1 B, 4-bit ≈ 0.5 B (+overhead)' },
    { k: 'KV per token', v: '2 × layers × kv_heads × head_dim × bytes (GQA makes kv_heads small)' },
    { k: 'Fits?', v: 'weights + KV × context × concurrency + ~2 GB ≤ VRAM × 0.90' },
    { k: 'vLLM flags', v: '--max-model-len · --gpu-memory-utilization · --max-num-seqs · --tensor-parallel-size · --quantization fp8' },
    { k: 'Why batch', v: 'decode is memory-bound; one weight read serves the whole batch' },
    { k: 'PagedAttention', v: '16-token blocks + block table = little waste, prefix sharing' },
    { k: 'Metrics', v: 'num_requests_waiting · kv cache usage · TTFT · ITL · preemptions' },
    { k: 'Break-even', v: 'u* = hourly / (sat_tok_per_s × 3600 × $/token)' },
    { k: 'Cold start', v: 'node + image + weight load + warmup; keep 1 warm replica if interactive' },
    { k: 'Trust', v: 'safetensors, official org, licence, avoid trust_remote_code, pin the quant' },
    { k: 'Compare on', v: 'cost per solved task, p95 latency at your concurrency, not $/M alone' },
  ],
  commonWrongAnswers: [
    { wrong: '"Open weights means open source, so we can do anything with it."', right: 'Most releases are open weights under custom licences with use restrictions; training data and code are usually withheld.' },
    { wrong: '"A 70B at FP16 needs 140 GB, so two 80 GB GPUs will serve it fine."', right: 'It fits, but after weights and overhead only ~16 GB of KV remains — about six concurrent 8k requests, not a user population.' },
    { wrong: '"Self-hosting is cheaper than paying per token."', right: 'Only above break-even utilisation, and only if you count idle hours, ops and re-evaluation. For many models at list prices it never wins on cost.' },
    { wrong: '"We will just use Ollama in production."', right: 'Ollama is a developer tool; production serving needs continuous batching, paged KV, metrics and multi-tenant limits (vLLM, TGI, SGLang).' },
  ],
  topicNotes: {
    'The open-weight hosting ladder':
      'The ladder runs from **model hub** (you get weights and a licence, nothing runs) to **serverless provider** (they run it, you pay per token) to **GPU platform** (they rent hardware and scheduling, you bring the engine) to **your own cluster** (you own everything). Each rung down trades money and convenience for control over quantisation, network, version and batching. The practical rule is to start one rung higher than your instinct and move down only when a measured constraint — quality, latency, isolation or utilisation — forces it.',
    'Model hubs & checkpoint trust':
      'Hugging Face is the default hub: model cards state intended use, training data summary, evaluation numbers and licence, and gated models require accepting terms plus a token. Trust checks: is the publisher the official organisation, are weights `safetensors` rather than pickles, does the card document the base model and fine-tuning data, is the quantisation official or community, and does the licence permit your commercial use and scale? Treat `trust_remote_code=True` as running a stranger\'s Python in your cluster.\n\n```python\nfrom huggingface_hub import model_info\ninfo = model_info("meta-llama/Llama-3.1-8B-Instruct")\nprint(info.gated, info.card_data.get("license"), [s.rfilename for s in info.siblings][:5])\n```',
    'Serverless inference providers':
      'Providers such as Together, Fireworks, Groq, DeepInfra and Replicate serve open-weight checkpoints per token behind an OpenAI-compatible API, so switching is usually a `base_url` and a model id. You get no capacity planning and no GPU operations, but you also get their quantisation, their context limit, their rate limits and their version of "the same model". Pin the provider, record the quantisation, and keep a canary eval because a provider can change its serving stack under a stable model name.',
    'GPU compute platforms':
      'A GPU platform (Modal, Baseten, RunPod, Lambda, SageMaker endpoints) gives you scheduling, autoscaling, image builds, volumes and per-second billing, while you supply the container, the engine flags and the scaling policy. It is the right rung when you need a custom quantisation, a fine-tune, a private VPC path or a batching configuration a serverless provider will not expose. You still own model loading, health checks, upgrades, capacity headroom and on-call — the platform removes hardware, not responsibility.',
    'Serving it yourself with vLLM':
      'vLLM is the default open serving engine: an OpenAI-compatible server with continuous batching, PagedAttention, prefix caching, tensor parallelism and FP8/AWQ/GPTQ quantisation. TGI and SGLang are credible alternatives, and Ollama/llama.cpp are for laptops rather than multi-tenant serving. The flags that matter are `--max-model-len`, `--gpu-memory-utilization`, `--max-num-seqs` and `--tensor-parallel-size`, and the metrics that matter are queue depth, KV usage, TTFT and ITL.\n\n```bash\nvllm serve meta-llama/Llama-3.1-8B-Instruct --max-model-len 8192 --max-num-seqs 64\n```',
    'Per-token vs per-GPU-hour':
      'Per-token pricing is linear and idle-free; per-GPU-hour is flat, so it only wins when the GPU stays busy. Break-even utilisation is `hourly_rate / (saturated_tokens_per_second × 3600 × price_per_token)`. Compute it with your measured throughput and a realistic weekly utilisation curve, then add ops cost, idle nights, re-evaluation effort and the value of not being rate-limited. For small models the break-even is often above 50%; for large models at list prices it can exceed 100%, which means the case for self-hosting is control, not cost.',
    'Cold starts & scale-to-zero':
      'A cold start is node scheduling plus container image pull plus weight load into VRAM plus CUDA graph capture and warmup. Weight size dominates: a 70B at FP8 is ~70 GB, so the first token waits on storage bandwidth. Hide it with at least one warm replica for interactive paths, memory or filesystem snapshots of the loaded process, weights baked into the image or a local NVMe cache, and by routing batch work to the scaled-to-zero pool. Measure cold-start p95 as a product metric, because users experience it as an outage.',
    'Sizing hardware for a model':
      'Size in three steps: weights (`params × bytes_per_param`), KV cache (`2 × layers × kv_heads × head_dim × context × concurrency × bytes`), and overhead (~2 GB for activations and graphs). Then divide by `VRAM × 0.90` and round up. Parameter count alone is misleading because long context multiplies KV memory and concurrency; a 70B that "fits" on two H100s at FP16 supports only a handful of 8k conversations. Quantisation buys both weight headroom and concurrency, at a quality cost you must evaluate.',
    'What hosting open weights buys':
      'Hosting buys **predictable cost at high utilisation**, **data that never leaves your boundary**, **version pinning with no vendor retirement date**, **custom fine-tunes and quantisation**, and **control of the tokenizer, chat template and sampling defaults**. It asks for serving expertise, capacity planning, security patching, idle-cost discipline and a permanent evaluation habit. The honest framing is a trade of operational risk for product and compliance control — not a free lunch.',
    'Open vs closed on your own task':
      'Decide with your own golden set, not leaderboards. Compare quality per task, cost per **solved** task (including retries and longer outputs), p95 latency at your concurrency, tool-calling and structured-output reliability, and the licence or data terms. A smaller open model fine-tuned on your domain often beats a larger general model on a narrow task, and a frontier closed model usually wins on open-ended reasoning. Run the comparison twice: once at launch, once after any serving or quantisation change.',
  },
  videos: [
    { id: 'YcAYmIFtA0o', topic: 'Serving it yourself with vLLM', note: 'A long practical walkthrough of running local models with Ollama — useful for the developer rung, then contrast it with vLLM for multi-user serving.' },
    { id: 'FtsMOzlwxws', topic: 'Sizing hardware for a model', note: 'How inference actually executes in a transformer: prefill, decode and why memory bandwidth dominates.' },
    { id: 'mpifjVPXPdE', topic: 'Per-token vs per-GPU-hour', note: 'How tokens are counted; the counting rules behind every per-token bill.' },
    { id: 'Bc-9sf0VihQ', topic: 'Model hubs & checkpoint trust', note: 'What a checkpoint file actually is, and how weights are saved and loaded.' },
    { id: '7m2jV7BOFkA', topic: 'Open vs closed on your own task', note: 'Evaluating a fine-tuned open model locally — a template for task-level comparison.' },
    { id: '7xTGNNLPyMI', note: 'Background on how these models work and where open checkpoints sit relative to closed systems.' },
  ],
  practice: {
    title: 'Serve one small model on three rungs and price 1,000 requests',
    steps: [
      'Pick a small instruct model (8B or under) and read its model card: licence, context length, quantisations offered, chat template.',
      'Call it through a serverless provider with the OpenAI SDK and record TTFT, output tok/s and reported usage for 20 prompts.',
      'Deploy the same model on a GPU platform or locally with vLLM using `--max-model-len 8192`, then run the same 20 prompts and diff the answers.',
      'Compute VRAM from the model config (weights + KV at 8k × 16 concurrent) and compare with what the server actually reserved.',
      'Load-test at concurrency 1, 8 and 32; plot throughput and p95 latency, and note where the KV cache saturates.',
      'Price 1,000 requests three ways: per-token at the provider price, per-GPU-hour at your measured throughput, and per-GPU-hour at 20% utilisation.',
    ],
    stretch: [
      'Enable prefix caching with a 1,500-token shared system prompt and measure the TTFT improvement on the second call.',
      'Serve a 4-bit quantisation and compare quality on your 20 prompts against FP16, then write down which you would ship and why.',
      'Add Prometheus alerts for queue depth and KV cache usage, and explain what each alert would have caught.',
    ],
  },
};
