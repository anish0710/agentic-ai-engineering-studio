export default {
  summary:
    'Find where an AI request actually spends its time (network, retrieval, TTFT, generation, tool calls), then apply the right fix: streaming for perceived latency, parallelism for independent work, smaller models where quality allows, fewer tokens, batching and inference-server tuning, all while reasoning about throughput and utilization at scale.',
  difficulty: 'advanced',
  estMinutes: 90,
  whyInterviewersAsk: [
    '"The assistant takes 9 seconds, make it faster" is a standard scenario question; strong candidates decompose latency before proposing fixes.',
    'Knowing that output tokens dominate generation time, and that TTFT dominates perceived latency, separates practitioners from theorists.',
    'Interviewers probe whether you would parallelise retrieval and guardrails, or remove LLM calls, before buying bigger GPUs.',
    'Self-hosting questions (vLLM, continuous batching, KV cache) test whether you understand the latency-vs-throughput trade-off.',
  ],
  keyTerms: [
    { term: 'TTFT', definition: 'Time to first token: queueing + network + prompt processing (prefill). What the user feels as "is it working?".' },
    { term: 'TPOT / ITL', definition: 'Time per output token (inter-token latency) during decoding. Total generation ≈ TTFT + output_tokens × TPOT.' },
    { term: 'Prefill vs decode', definition: 'Prefill processes all input tokens in parallel (compute-bound); decode generates one token at a time per sequence (memory-bandwidth-bound).' },
    { term: 'Critical path', definition: 'The longest chain of dependent steps. Only shortening it reduces end-to-end latency.' },
    { term: 'Continuous batching', definition: 'An inference-server technique (vLLM, TGI, SGLang, TensorRT-LLM) that adds and removes sequences from the running batch every step, keeping the GPU busy.' },
    { term: 'KV cache', definition: 'Stored attention keys/values for tokens already processed, so each new token does not recompute the whole prefix. Its memory size limits concurrency.' },
    { term: 'Prefix (prompt) caching', definition: 'Reusing the KV cache of an identical prompt prefix across requests, cutting TTFT and cost. Offered by providers and by vLLM.' },
    { term: 'Speculative decoding', definition: 'A small draft model proposes several tokens; the large model verifies them in one pass, speeding up decoding without changing outputs.' },
    { term: 'Utilization', definition: 'How busy the hardware is. Higher utilization raises throughput and lowers cost per token but increases queueing latency.' },
  ],
  concept: {
    analogy:
      'A slow restaurant is not fixed by buying a bigger oven before you know why it is slow. Maybe the waiter walks to the kitchen five times per order (**sequential calls**), maybe the chef starts cooking only after the salad is plated (**no parallelism**), maybe they write a three-page receipt (**too many output tokens**), or maybe the oven is idle between orders (**poor batching**). Bringing bread to the table immediately makes the wait feel shorter (**streaming**). You time each step first, then fix the biggest one.',
    plain:
      'End-to-end latency is the sum of the steps on the critical path: network, auth, retrieval, reranking, the model\'s time to first token, the model\'s generation time (roughly proportional to how many tokens it writes), tool calls, and post-processing. Measure each one with tracing. Then: stream so users see progress, run independent steps at the same time, cut unnecessary LLM calls and tokens, use smaller models where they are good enough, and if you serve models yourself, tune batching so GPUs stay busy without making queues long.',
    precise:
      'For a single LLM call, latency ≈ queue_wait + network + prefill(input_tokens) + output_tokens × TPOT. Prefill scales with input length and is parallel; decode is sequential per sequence and bound by memory bandwidth, so **output tokens are typically 10–50× more expensive in time than input tokens**. System latency is the critical path over a DAG of steps; agents add one model round trip per step. At scale, an inference server trades per-request latency for aggregate throughput via batch size; queueing theory says latency grows sharply as utilization approaches 100%.',
    internals: [
      {
        heading: '1. A latency budget for a RAG request',
        body:
          '| Component | Typical | What drives it | Main fixes |\n|---|---|---|---|\n| Client ↔ API network | 20–150 ms | Geography, TLS, cold connections | Regional deploys, keep-alive |\n| Auth / guardrails (input) | 10–300 ms | Extra model calls | Run in parallel, small classifiers |\n| Query rewrite (LLM) | 300–800 ms | An extra sequential LLM call | Skip when not a follow-up, small model |\n| Retrieval | 20–200 ms | Index type, filters, network | HNSW, co-locate, cache embeddings |\n| Rerank | 50–300 ms | Candidates × model size | Fewer candidates, smaller reranker |\n| LLM TTFT | 200 ms–3 s | Queueing, prompt length, model size, reasoning | Shorter/cached prefix, smaller model |\n| LLM generation | 1–20 s | Output tokens × TPOT | Fewer tokens, smaller/faster model |\n| Tool calls | 100 ms–minutes | External APIs | Parallel calls, timeouts, async jobs |\n\nAlways instrument with spans (OpenTelemetry) so you see the real numbers per request, and report **p50 and p95**.',
      },
      {
        heading: '2. Streaming: perceived latency vs total latency',
        body:
          'Streaming (SSE / WebSockets) does not make generation faster, but users judge speed mostly by **time to first visible output**. A 6 s answer that starts at 600 ms feels faster than a 3 s answer that appears all at once.\n\nDesign notes:\n- Stream through every hop (provider → gateway → API → browser). One buffering proxy (nginx `proxy_buffering on`, some load balancers) destroys it.\n- Output guardrails become harder: you either check chunks incrementally, delay by a sentence, or validate at the end and retract.\n- Structured JSON can be streamed with partial parsing, but most UIs stream prose and fetch structured data separately.\n- Show progress for non-token work too ("Searching 3 sources…") in agent flows.',
      },
      {
        heading: '3. Parallelism and removing sequential LLM calls',
        body:
          'Draw the dependency graph. Anything without an arrow between them can run concurrently with `asyncio.gather`:\n- Input moderation **in parallel** with retrieval (or even with the main LLM call, cancelling it if moderation flags).\n- Vector search, keyword search and user-profile lookup together.\n- Independent tool calls in an agent step (models support parallel tool calls).\n\nThen remove calls: merge "classify intent" and "rewrite query" into one structured-output call, skip the rewrite when there is no chat history, replace an LLM router with rules or a small classifier, and avoid agent loops for fixed pipelines. **Each removed sequential LLM call usually saves more than any infrastructure change.**',
      },
      {
        heading: '4. Fewer tokens, smaller models, and caching',
        body:
          '- **Output tokens** dominate: ask for concise answers, set `max_output_tokens`, avoid "explain your reasoning" in user-facing output, and choose a lower reasoning-effort setting for reasoning models when the task allows.\n- **Input tokens** drive TTFT and cost: rerank and keep fewer chunks, summarise long chat history, remove boilerplate from the system prompt.\n- **Prefix caching**: put the stable part (system prompt, tool schemas, few-shot examples) first and variable parts last so provider prompt caching or vLLM prefix caching can reuse it.\n- **Smaller models** for classification, extraction, routing, rewriting and many FAQ answers; validate with evals per task category.\n- **Distillation / fine-tuning** can let a small model match a large one on a narrow task.\n- **Speculative decoding** and quantization (FP8, AWQ/GPTQ int4) speed up self-hosted models.',
      },
      {
        heading: '5. Throughput, batching and utilization at scale',
        body:
          'On a GPU, decoding one sequence at a time leaves most compute idle. **Continuous batching** packs many sequences into each forward pass: aggregate tokens/s rises a lot while each sequence\'s TPOT rises a little. The limit is KV-cache memory (context length × concurrent sequences), which PagedAttention in vLLM manages efficiently.\n\nCapacity planning: required output tokens/s = peak RPS × output tokens; measure the tokens/s one replica sustains **at your p95 latency target**; divide, and leave headroom (target ~60–75% utilization) because queueing delay explodes near 100%. Separate pools for interactive (latency-optimised, small batches) and offline/batch jobs (throughput-optimised, or provider batch APIs at a discount).',
      },
    ],
  },
  animations: [
    {
      title: 'Where the time goes in one RAG request (and the fixes)',
      nodes: [
        { id: 'user', label: 'Browser', sub: 'SSE stream', icon: 'browser' },
        { id: 'api', label: 'API', sub: 'orchestrator', icon: 'server' },
        { id: 'guard', label: 'Input guardrail', sub: 'classifier', icon: 'shield' },
        { id: 'ret', label: 'Retriever', sub: 'vector + BM25', icon: 'vector' },
        { id: 'llm', label: 'LLM', sub: 'prefill + decode', icon: 'llm' },
      ],
      steps: [
        { from: 'user', to: 'api', label: 'Question (t = 0 ms)', detail: 'Before optimisation this request took 7.8 s with nothing on screen until the end. Tracing showed: rewrite 700 ms, moderation 250 ms, retrieval 180 ms, rerank 220 ms, TTFT 1.1 s, generation 5.3 s (420 output tokens).' },
        { from: 'api', to: 'guard', label: 'Moderation (parallel)', detail: 'Fix 1: moderation now runs concurrently with retrieval instead of before it, removing 250 ms from the critical path.' },
        { from: 'api', to: 'ret', label: 'Retrieve (parallel)', detail: 'Fix 2: vector and keyword searches run with asyncio.gather. The query-rewrite LLM call is skipped when there is no chat history (60% of requests).' },
        { from: 'ret', to: 'api', label: 'Top 5 chunks (t ≈ 250 ms)', detail: 'Fix 3: reranking 20 instead of 100 candidates, and 5 chunks instead of 12, cuts the prompt from 9k to 3k tokens, which also lowers TTFT.' },
        { from: 'api', to: 'llm', label: 'Stable prefix first', detail: 'Fix 4: system prompt and tool schemas are placed first so provider prompt caching reuses them; only the question and chunks change.' },
        { from: 'llm', to: 'user', label: 'First token (t ≈ 800 ms)', detail: 'Fix 5: streaming end to end. The user sees text in under a second; nginx proxy buffering was disabled so chunks are not held back.' },
        { from: 'llm', to: 'llm', label: 'Shorter answers', detail: 'Fix 6: "answer in ≤ 120 words" plus max_output_tokens=250 cut generation from 5.3 s to about 2.4 s.' },
        { from: 'llm', to: 'user', label: 'Done (t ≈ 3.2 s)', detail: 'Total latency fell from 7.8 s to 3.2 s and perceived latency from 7.8 s to 0.8 s, with no new hardware.' },
      ],
    },
    {
      title: 'Continuous batching inside a self-hosted inference server',
      nodes: [
        { id: 'clients', label: 'Requests', sub: 'many users', icon: 'user' },
        { id: 'q', label: 'Waiting queue', sub: 'admission control', icon: 'queue' },
        { id: 'sched', label: 'Scheduler', sub: 'vLLM engine', icon: 'server' },
        { id: 'gpu', label: 'GPU', sub: 'KV cache (paged)', icon: 'container' },
        { id: 'out', label: 'Token streams', sub: 'per request', icon: 'api' },
      ],
      steps: [
        { from: 'clients', to: 'q', label: 'Requests arrive', detail: 'Requests with different prompt and output lengths arrive continuously; each waits until the scheduler has KV-cache space for it.' },
        { from: 'q', to: 'sched', label: 'Admit when memory allows', detail: 'The scheduler admits new sequences each iteration if free KV blocks exist. Too many admitted sequences means pre-emption, so max_num_seqs and max_model_len bound concurrency.' },
        { from: 'sched', to: 'gpu', label: 'Prefill new + decode running', detail: 'One forward pass mixes prefill chunks for new requests with one decode step for all running sequences (chunked prefill keeps decodes from stalling).' },
        { from: 'gpu', to: 'out', label: 'Emit one token per sequence', detail: 'Each running sequence gets its next token, streamed to its client. Aggregate throughput is high even though each user sees normal speed.' },
        { from: 'sched', to: 'sched', label: 'Evict finished sequences', detail: 'Sequences that hit a stop token free their KV blocks immediately, and waiting requests take their place on the next step, with no waiting for the whole batch.' },
        { from: 'sched', to: 'sched', label: 'Watch utilization', detail: 'As utilization nears 100%, queue wait (and so TTFT) climbs steeply. Scale replicas on queue depth / TTFT, not on GPU utilization alone.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Measure the critical path: sequential vs parallel (runs offline)',
      language: 'python',
      code: `import asyncio
import time


async def step(name: str, seconds: float, log: list) -> None:
    t0 = time.perf_counter()
    await asyncio.sleep(seconds)            # stand-in for a network/model call
    log.append((name, round(time.perf_counter() - t0, 2)))


async def sequential() -> tuple[float, float]:
    log, t0 = [], time.perf_counter()
    await step("moderation", 0.15, log)
    await step("vector_search", 0.12, log)
    await step("keyword_search", 0.08, log)
    await step("user_profile", 0.10, log)
    await step("llm_ttft", 0.60, log)
    ttft = time.perf_counter() - t0
    await step("llm_generation", 1.20, log)
    return ttft, time.perf_counter() - t0


async def parallel() -> tuple[float, float]:
    log, t0 = [], time.perf_counter()
    await asyncio.gather(                    # independent work runs concurrently
        step("moderation", 0.15, log),
        step("vector_search", 0.12, log),
        step("keyword_search", 0.08, log),
        step("user_profile", 0.10, log),
    )
    await step("llm_ttft", 0.60, log)
    ttft = time.perf_counter() - t0
    await step("llm_generation", 1.20, log)
    return ttft, time.perf_counter() - t0


for name, fn in [("sequential", sequential), ("parallel", parallel)]:
    ttft, total = asyncio.run(fn())
    print(f"{name:10s} TTFT={ttft:.2f}s total={total:.2f}s")`,
      explanation:
        'The pre-LLM steps only cost as much as the **slowest** of them once they run concurrently (0.15 s instead of 0.45 s). Notice the generation phase is still the biggest chunk: parallelism fixes the front of the request, while shorter outputs and faster models fix the back. In a real service, wrap each step in an OpenTelemetry span so this breakdown appears per request in your tracing tool.',
      output: 'sequential TTFT=1.05s total=2.25s\nparallel   TTFT=0.75s total=1.95s\n(timings vary by a few milliseconds)',
    },
    {
      title: 'Streaming with measured TTFT, served as Server-Sent Events',
      language: 'python',
      code: `# uv add openai fastapi uvicorn
import time

from fastapi import FastAPI
from fastapi.responses import StreamingResponse
from openai import OpenAI

client = OpenAI(timeout=30.0)
app = FastAPI()


def token_stream(question: str):
    t0 = time.perf_counter()
    first = True
    stream = client.responses.create(
        model="gpt-4.1-mini",
        instructions="Answer in at most 120 words.",
        input=question,
        max_output_tokens=250,           # caps the slowest phase: decoding
        stream=True,
    )
    for event in stream:
        if event.type == "response.output_text.delta":
            if first:
                print(f"TTFT {time.perf_counter() - t0:.2f}s")
                first = False
            yield f"data: {event.delta}\\n\\n"   # SSE frame
        elif event.type == "response.completed":
            u = event.response.usage
            print(f"total {time.perf_counter() - t0:.2f}s, out_tokens={u.output_tokens}")
    yield "data: [DONE]\\n\\n"


@app.get("/stream")
def stream(q: str):
    return StreamingResponse(
        token_stream(q),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},  # stop nginx buffering
    )`,
      explanation:
        'Log **TTFT** and **total time** separately; they are fixed by different things. `X-Accel-Buffering: no` tells nginx not to buffer the stream (a very common reason streaming "doesn\'t work" in production). `max_output_tokens` plus a length instruction bounds the decode phase, which is usually the largest component of total latency.',
      output: 'TTFT 0.48s\ntotal 2.31s, out_tokens=142',
    },
    {
      title: 'Self-hosting: vLLM with prefix caching, then benchmark it',
      language: 'bash',
      code: `# uv pip install vllm   (Linux + NVIDIA GPU)
vllm serve Qwen/Qwen2.5-7B-Instruct \\
  --max-model-len 8192 \\
  --gpu-memory-utilization 0.90 \\
  --max-num-seqs 128 \\
  --enable-prefix-caching \\
  --port 8000
# Exposes an OpenAI-compatible API at http://localhost:8000/v1

# In another shell: load-test at a fixed request rate and read TTFT / TPOT / throughput
vllm bench serve \\
  --model Qwen/Qwen2.5-7B-Instruct \\
  --dataset-name random \\
  --random-input-len 2000 --random-output-len 300 \\
  --num-prompts 300 --request-rate 8`,
      explanation:
        '`--max-num-seqs` and `--max-model-len` bound concurrency and KV-cache use; `--enable-prefix-caching` reuses shared system-prompt prefixes. Run the benchmark at several request rates and plot **p95 TTFT and TPOT vs throughput**: the knee of the curve is your safe operating point per replica.',
      output: '============ Serving Benchmark Result ============\nRequest throughput (req/s):        7.6\nOutput token throughput (tok/s):   2280\nMean TTFT (ms):                    210\nP99 TTFT (ms):                     640\nMean TPOT (ms):                    31\n(illustrative numbers; yours depend on GPU and model)',
    },
    {
      title: 'Capacity planning: how many replicas for the peak?',
      language: 'python',
      code: `import math

peak_rps = 12            # from traffic estimates
out_tokens = 300         # average output tokens per request
in_tokens = 2_000        # average prompt tokens
replica_out_tps = 2_280  # measured with vllm bench at acceptable p95 TTFT/TPOT
target_util = 0.70       # headroom: queueing delay explodes near 100%

need_out_tps = peak_rps * out_tokens
replicas = math.ceil(need_out_tps / (replica_out_tps * target_util))
print(f"needed output throughput: {need_out_tps} tok/s")
print(f"prefill load: {peak_rps * in_tokens} tok/s")
print(f"replicas at {target_util:.0%} utilisation: {replicas}")

# Per-request latency estimate at that operating point
ttft_s, tpot_s = 0.25, 0.031
print(f"expected latency ~ {ttft_s + out_tokens * tpot_s:.2f}s (first token at {ttft_s}s)")`,
      explanation:
        'Size on **measured** per-replica throughput at your latency target, not on a vendor peak number, and keep headroom. The latency line shows why output length matters: 300 tokens × 31 ms ≈ 9.3 s of decoding, which is exactly why streaming and concise outputs matter more than shaving 20 ms off retrieval.',
      output: 'needed output throughput: 3600 tok/s\nprefill load: 24000 tok/s\nreplicas at 70% utilisation: 3\nexpected latency ~ 9.55s (first token at 0.25s)',
    },
  ],
  gotchas: [
    { title: 'Optimising the wrong component', body: 'Teams spend weeks tuning a 40 ms vector search while a 5 s generation phase and two extra sequential LLM calls dominate. Trace first, then fix the biggest span on the critical path.' },
    { title: 'Streaming broken by a proxy', body: 'nginx, API gateways and some load balancers buffer responses by default, so chunks arrive all at once. Disable buffering and test streaming through the full production path.' },
    { title: 'Reasoning models on the hot path', body: 'Reasoning models think before answering; TTFT can be many seconds. Use them where the quality matters and latency allows, and lower reasoning effort or use a fast model for interactive steps.' },
    { title: 'Prompt order defeats caching', body: 'Prefix caching only works for an identical prefix. Putting a timestamp, user name or retrieved chunks at the top of the prompt makes every request a cache miss.' },
    { title: 'Scaling on GPU utilization', body: 'GPU utilization can look fine while queues grow and TTFT explodes. Autoscale on queue depth, TTFT or pending requests.' },
    { title: 'Averages hide the tail', body: 'A p50 of 2 s with a p95 of 14 s is a bad product. Long outputs, tool retries and cold caches live in the tail; set SLOs on p95.' },
  ],
  productionReality:
    '**Typical failures:** latency creeps up as the prompt grows with every feature; an agent that "sometimes" takes 40 s because it loops through tools; a provider\'s TTFT degrades during peak hours; a self-hosted model is fast in the benchmark but slow in production because real prompts are 4× longer.\n\n**How to diagnose:** OpenTelemetry spans for every step with attributes for input/output tokens and model; dashboards of p50/p95 TTFT, total latency, output tokens and number of LLM calls per request; alerts on p95 regressions after deploys. For self-hosted serving, watch queue depth, KV-cache usage, pre-emptions, TTFT and TPOT per replica.',
  tradeoffs: [
    { option: 'Streaming', pros: 'Huge perceived-latency win, cheap to add', cons: 'Harder output guardrails and JSON handling', useWhen: 'Any user-facing text generation' },
    { option: 'Smaller / faster model', pros: 'Lower TTFT, TPOT and cost', cons: 'Quality drop on hard tasks', useWhen: 'Evals show parity on that task category' },
    { option: 'Fewer / shorter tokens', pros: 'Faster and cheaper, often better answers', cons: 'Risk of cutting useful context or detail', useWhen: 'Almost always worth trying first' },
    { option: 'Bigger GPU / more replicas', pros: 'More throughput, less queueing', cons: 'Cost; does not fix sequential design', useWhen: 'Queueing is measured as the bottleneck' },
    { option: 'Larger batches (self-hosted)', pros: 'Higher throughput, lower cost per token', cons: 'Higher per-request TPOT and TTFT', useWhen: 'Offline/batch workloads or under-utilised GPUs' },
  ],
  interview: [
    { level: 'basic', q: 'Why is streaming so important for LLM products?', a: 'Because generation takes seconds and users judge speed by when they first see output. Streaming tokens as they are generated brings perceived latency down to TTFT, often under a second, even if the full answer takes 5 s. It does not reduce total latency or cost, and it must work through every hop, so proxies must not buffer.' },
    { level: 'basic', q: 'What is TTFT and what affects it?', a: 'Time to first token: queueing at the provider or server, network, and prefill of the input tokens, plus thinking time for reasoning models. It grows with prompt length and model size and during provider load. Shorter prompts, prefix caching, smaller models and regional endpoints all reduce it.' },
    { level: 'intermediate', q: 'A RAG assistant takes 8 seconds. How do you make it faster?', a: 'First trace one request end to end and break latency into network, guardrails, query rewrite, retrieval, rerank, TTFT and generation. Typical findings and fixes: run moderation and retrieval in parallel; skip or merge the rewrite call; rerank fewer candidates and send fewer chunks; put a stable prefix first for prompt caching; cap output length since decode time is proportional to output tokens; stream to the client; and route simple questions to a smaller model. Then verify p95, not just p50, and check evals for quality regressions.' },
    { level: 'intermediate', q: 'Why are output tokens slower than input tokens?', a: 'Input tokens are processed in one parallel prefill pass. Output tokens are generated one at a time per sequence, and each step must read the model weights and KV cache from GPU memory, so decode is memory-bandwidth bound. That makes each output token far more expensive in time, which is why shorter answers are such an effective latency lever.' },
    { level: 'intermediate', q: 'When can a smaller model replace a larger one?', a: 'For narrow, well-defined tasks: classification, extraction, routing, query rewriting, short FAQ answers grounded in retrieved context, and formatting. I verify on the eval set per task category, not on average, because the small model may match on easy categories and fail on reasoning-heavy ones. Fine-tuning or distillation can close the gap for a high-volume task.' },
    { level: 'intermediate', q: 'How would you parallelise an agent that calls three tools?', a: 'If the calls are independent, let the model emit parallel tool calls in one turn and execute them concurrently with asyncio, each with its own timeout, then return all results in the next turn. That replaces three model round trips with one. If one tool depends on another\'s output, only that pair stays sequential. I also cap total steps and wall-clock time.' },
    { level: 'advanced', q: 'Explain the latency vs throughput trade-off on a self-hosted inference server.', a: 'With continuous batching, more concurrent sequences per forward pass increase aggregate tokens/s and lower cost per token, but each sequence gets a slightly slower TPOT, and as utilization approaches 100% queueing makes TTFT spike. KV-cache memory bounds how many sequences fit. I benchmark at several request rates, pick the knee where p95 TTFT/TPOT still meet the SLO, run at ~70% of that, separate interactive and batch pools, and autoscale on queue depth or TTFT.' },
    { level: 'advanced', q: 'What is prefix caching and how do you design prompts to benefit from it?', a: 'The server or provider stores the KV cache for a prompt prefix and reuses it when a later request starts with the identical tokens, skipping that prefill. It cuts TTFT and often input cost substantially. To benefit, place stable content first (system prompt, tool definitions, few-shot examples, long shared documents) and variable content last (retrieved chunks, user question). Avoid timestamps or user ids in the prefix.' },
    { level: 'advanced', q: 'p50 latency is 2 s but p95 is 15 s. How do you investigate?', a: 'Pull traces for the slowest 5% and compare them with typical ones. Common causes: long outputs, agent loops with many tool calls, tool timeouts and retries, provider rate-limit backoffs, cold caches or cold starts, very long prompts from long chat histories, or particular routes to slower models. Fix per cause: cap steps and output tokens, set tight tool timeouts, summarise history, and route or warm accordingly.' },
    { level: 'advanced', q: 'What is speculative decoding and when does it help?', a: 'A small draft model proposes several next tokens and the large model verifies them in a single forward pass, accepting the matching prefix. Outputs are identical in distribution to the large model, but decoding can be 1.5–3× faster when the draft is often right. It helps latency-bound, self-hosted workloads with predictable text; it helps less at very high batch sizes where the GPU is already compute-saturated.' },
  ],
  quiz: [
    { q: 'Which change most improves perceived latency for a chat answer?', options: ['A faster vector index', 'Streaming tokens to the client', 'More retrieved chunks', 'A larger model'], answer: 1, explain: 'Streaming brings perceived latency down to TTFT.' },
    { q: 'Total generation time is roughly...', options: ['input_tokens × TPOT', 'TTFT + output_tokens × TPOT', 'retrieval + rerank', 'constant per model'], answer: 1, explain: 'Decoding cost scales with output length.' },
    { q: 'Moderation, vector search and profile lookup are independent. Best execution?', options: ['Sequentially, in order', 'Concurrently with asyncio.gather', 'In a nightly batch', 'Inside the LLM prompt'], answer: 1, explain: 'Independent steps should run concurrently; the slowest one sets the time.' },
    { q: 'Where should the stable system prompt go to benefit from prefix caching?', options: ['At the end', 'At the start, before variable content', 'Repeated twice', 'In a separate request'], answer: 1, explain: 'Caching reuses an identical prefix, so stable content must come first.' },
    { q: 'What is the main downside of very large batch sizes on a self-hosted server?', options: ['Lower throughput', 'Higher per-request latency', 'Lower GPU utilization', 'Incorrect outputs'], answer: 1, explain: 'Batching trades per-request latency for aggregate throughput.' },
    { q: 'What should you autoscale an inference fleet on?', options: ['CPU usage', 'GPU utilization alone', 'Queue depth / TTFT', 'Number of models'], answer: 2, explain: 'Queue depth and TTFT reflect user-facing latency; GPU utilization can look fine while queues grow.' },
  ],
  cheatsheet: [
    { k: 'Latency formula', v: 'queue + network + prefill(in) + out × TPOT (+ tools)' },
    { k: 'Perceived latency', v: '= TTFT → stream end to end, disable proxy buffering' },
    { k: 'Biggest lever', v: 'remove sequential LLM calls; cap output tokens' },
    { k: 'Parallelise', v: 'guardrails ∥ retrieval ∥ lookups; parallel tool calls' },
    { k: 'Prefix caching', v: 'stable content first, variable content last' },
    { k: 'Small model for', v: 'classify, extract, route, rewrite, grounded FAQ' },
    { k: 'Decode', v: 'memory-bandwidth bound, one token per step per sequence' },
    { k: 'vLLM knobs', v: '--max-num-seqs, --max-model-len, --gpu-memory-utilization, --enable-prefix-caching' },
    { k: 'Capacity', v: 'replicas = peak_rps × out_tok / (measured tok/s × ~0.7)' },
    { k: 'Measure', v: 'OTel spans, p50/p95 TTFT + total, LLM calls per request' },
  ],
  commonWrongAnswers: [
    { wrong: '"Streaming makes the model generate faster."', right: 'Streaming lowers perceived latency; total latency is unchanged.' },
    { wrong: '"To reduce latency, upgrade to bigger GPUs."', right: 'Decompose first; removing calls, parallelising and cutting output tokens usually win more.' },
    { wrong: '"Input and output tokens cost the same time."', right: 'Prefill is parallel; decode is sequential and much slower per token.' },
  ],
  topicNotes: {
    'Breaking latency into components':
      'Decompose every request into network, auth/guardrails, query rewrite, retrieval, rerank, TTFT, generation, tool calls and post-processing, and measure each with tracing spans. Only steps on the critical path matter. Report p50 and p95, since tail latency is driven by long outputs, retries and agent loops.',
    'Streaming for perceived latency':
      'Stream tokens (SSE/WebSockets) through every hop so users see output at TTFT instead of at completion. It does not change total latency or cost. Disable buffering in proxies, and plan how output guardrails work on partial text.\n\n```python\nfor event in client.responses.create(model=m, input=q, stream=True):\n    if event.type == "response.output_text.delta":\n        yield event.delta\n```',
    'Parallelising independent work':
      'Draw the dependency graph and run independent steps concurrently (moderation, multiple retrievers, profile lookups, independent tool calls) with `asyncio.gather` and per-call timeouts. Then remove or merge sequential LLM calls, which usually saves more than any infrastructure change.',
    'When a smaller model will do':
      'Small models are often good enough for classification, extraction, routing, rewriting and grounded short answers. Verify per task category on the eval set, route the rest to larger models, and consider fine-tuning or distillation for high-volume narrow tasks.',
    'Context reduction & batching':
      'Fewer input tokens lower TTFT and cost: rerank and send fewer chunks, summarise history, trim the system prompt, and keep a stable prefix for prompt caching. Cap output tokens. Batch offline work with provider batch APIs, and on self-hosted servers rely on continuous batching, prefix caching, quantization and speculative decoding.',
    'Throughput & utilization at scale':
      'Throughput (tokens/s across users) and latency (per user) trade off through batch size and utilization. Benchmark replicas at several request rates, choose the point that still meets p95 TTFT/TPOT, run with headroom (~70%), separate interactive and batch pools, and autoscale on queue depth or TTFT rather than GPU utilization.',
  },
  videos: [
    { id: 'D1PcZaeQ2eg', topic: 'Streaming for perceived latency', note: 'Streaming tokens from a LangGraph app to the UI.' },
    { id: 'O6ryuSpqdOw', topic: 'Parallelising independent work', note: 'Parallel workflows: running independent nodes concurrently in LangGraph.' },
    { id: 'mpifjVPXPdE', topic: 'Context reduction & batching', note: 'Counting tokens to understand and reduce prompt size.' },
    { id: '7XgNHzHXeaM', topic: 'Breaking latency into components', note: 'Spans and traces: the building blocks for a latency breakdown.' },
  ],
  practice: {
    title: 'Halve the latency of a slow RAG endpoint',
    steps: [
      'Instrument an existing RAG endpoint with OpenTelemetry spans for each step and record p50/p95 over 50 requests.',
      'Run independent steps concurrently and remove or merge one sequential LLM call.',
      'Reorder the prompt so the stable prefix comes first; cap output tokens and ask for concise answers.',
      'Add end-to-end SSE streaming and verify TTFT in the browser network tab.',
      'Re-measure p50/p95 TTFT and total latency, and re-run evals to confirm quality did not drop.',
    ],
    stretch: ['Serve a 7B model with vLLM, benchmark at three request rates and pick a safe operating point.'],
  },
};
