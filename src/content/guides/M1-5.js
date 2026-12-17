export default {
  summary:
    'What happens after you hit send: the prompt is tokenised and processed in one parallel prefill pass, then output tokens are generated one at a time in the decode loop, reusing a KV cache. These mechanics explain time-to-first-token, tokens per second, total latency, and why long outputs and reasoning models cost so much.',
  difficulty: 'intermediate',
  estMinutes: 70,
  whyInterviewersAsk: [
    'Latency and cost budgets for any LLM feature come straight from prefill/decode mechanics.',
    '"Why is my response slow?" is a daily debugging question; you need to separate TTFT from generation speed.',
    'KV caching, prompt caching and batching are core ideas behind vLLM, SGLang and every hosted API\'s pricing.',
    'Reasoning models change the latency/cost picture dramatically, and interviewers check you understand hidden reasoning tokens.',
  ],
  keyTerms: [
    { term: 'Inference', definition: 'Running a trained model to produce output (as opposed to training it).' },
    { term: 'Prefill', definition: 'The first phase: process all input tokens in parallel, build the KV cache, and produce the first output token\'s probabilities.' },
    { term: 'Decode', definition: 'The second phase: generate output tokens one by one, each requiring a forward pass over just the new token plus the cached context.' },
    { term: 'TTFT', definition: 'Time To First Token: delay from sending the request to receiving the first output token. Dominated by queueing, network and prefill.' },
    { term: 'TPOT / ITL', definition: 'Time Per Output Token (inter-token latency): how long each additional token takes during decode. Its inverse is tokens per second.' },
    { term: 'KV cache', definition: 'Stored attention keys and values for every past token in every layer, so they do not have to be recomputed at each decode step.' },
    { term: 'Prompt (prefix) caching', definition: 'Provider/server feature that reuses the KV cache for a repeated prompt prefix across requests, cutting TTFT and input cost.' },
    { term: 'Reasoning tokens', definition: 'Hidden "thinking" tokens produced by reasoning models before the visible answer. Billed as output tokens and add decode time.' },
  ],
  concept: {
    analogy:
      'Think of a **court stenographer reading a case file and then dictating a verdict**. First they skim the whole file at once, fast, because all the pages are in front of them (**prefill**). Then they dictate the verdict word by word, and each new word depends on the words already said (**decode**). Their notebook of key points from the file (**KV cache**) means they never re-read the whole file before each word. A 50-word verdict is quick; a 2,000-word verdict takes ~40× longer, no matter how fast they read.',
    plain:
      'When you call an LLM API, your request waits in a queue, gets tokenised, and the model processes all your input tokens together in one big parallel step. That produces the first output token, which you see as the start of the stream. After that, every additional token needs its own step through the whole model, and these steps cannot run in parallel because each depends on the previous token. Caching the attention data for earlier tokens keeps each step cheap. So **input length mostly affects the wait before the first token; output length mostly affects how long the whole answer takes.**',
    precise:
      'Prefill runs a forward pass over the full prompt of n tokens; it is **compute-bound** (large matrix multiplications that keep GPUs busy) and its cost grows roughly linearly in n for the MLP and quadratically for attention. It writes K and V tensors for every layer and head into the KV cache. Decode then runs one forward pass per new token: the query for the new position attends over all cached keys/values. Decode is **memory-bandwidth-bound**: each step must read all (active) weights plus the KV cache from GPU memory to produce a single token, so servers batch many users\' decode steps together (continuous batching) to amortise that cost. Total latency ≈ queue + network + TTFT + (output_tokens − 1) × TPOT.',
    internals: [
      {
        heading: '1. The request lifecycle',
        body:
          '1. **Client → API gateway**: auth, rate limits, routing to a model replica.\n2. **Queue/scheduler**: waits for GPU capacity; under load this can dominate TTFT.\n3. **Tokenise** the system prompt, messages, tool definitions and images.\n4. **Prefill**: one parallel pass over all input tokens; fills the KV cache; yields logits for the first output token.\n5. **Decode loop**: sample a token → stream it → feed it back → repeat.\n6. **Stop** on an end-of-sequence token, a stop sequence, `max_tokens`, or a tool call.\n7. **Usage** (input, cached, output, reasoning tokens) is recorded for billing and returned to you.',
      },
      {
        heading: '2. Prefill vs decode',
        body:
          '| | Prefill | Decode |\n|---|---|---|\n| Processes | all input tokens at once | one new token per step |\n| Parallelism | high (across tokens) | none across steps (sequential) |\n| Bottleneck | GPU compute (FLOPs) | memory bandwidth (reading weights + KV cache) |\n| Shows up as | TTFT | tokens/s, total time |\n| Grows with | input length | output length (and context length a little) |\n| Typical speed | thousands of tokens/s | ~30–200 tokens/s per stream on hosted APIs |\n\nThis is why a 10,000-token prompt with a 50-token answer can return faster than a 200-token prompt with a 2,000-token answer.',
      },
      {
        heading: '3. KV caching',
        body:
          'In attention, each new token needs the keys and values of every earlier token. Because of the causal mask, those never change once computed. So the server stores them:\n\n- **Without cache**: step t recomputes K and V for all t tokens → total work grows ~quadratically with output length.\n- **With cache**: step t computes K, V only for the new token and appends them → each step does a constant amount of new projection work (attention still reads all cached entries).\n\n**Cost of the cache:** memory. Per token it stores 2 (K and V) × layers × kv_heads × head_dim × bytes. For Llama 3 8B (32 layers, 8 KV heads via GQA, head_dim 128, BF16) that is 2×32×8×128×2 ≈ **128 KB per token**: a 128k-token context is ~16 GB for one user. Grouped-query attention, multi-head latent attention (DeepSeek), KV quantisation and PagedAttention (vLLM) exist to manage this.',
      },
      {
        heading: '4. Prompt caching across requests',
        body:
          'If many requests share the same prefix (a long system prompt, tool schemas, a document), servers can keep that prefix\'s KV cache and skip its prefill. Providers expose this as **prompt caching**: OpenAI applies it automatically to long repeated prefixes; Anthropic uses explicit `cache_control` breakpoints; Gemini offers implicit and explicit context caching. Cached input tokens are billed at a large discount and cut TTFT. To benefit, put **static content first** (system prompt, tools, documents) and variable content (the user question) last.',
      },
      {
        heading: '5. Why inference mechanics drive cost',
        body:
          '- **Long prompts**: more prefill compute, higher TTFT, higher input bill (mitigate with caching, trimming history, better retrieval).\n- **Long outputs**: each token is a sequential, bandwidth-heavy step that ties up GPU memory (KV cache) for longer, hence output tokens cost 3–8× more than input tokens.\n- **Reasoning models**: may generate hundreds to tens of thousands of hidden reasoning tokens before answering; you pay for them as output tokens and wait for them. Control via `reasoning_effort` / thinking budgets.\n- **Concurrency**: KV cache memory per active request limits how many users a GPU can serve, which is what providers ultimately price.\n- **Quick estimate**: total ≈ TTFT + output_tokens / tokens_per_second. 2,000 tokens at 80 tok/s ≈ 25 s; 50 tokens ≈ 0.6 s.',
      },
    ],
  },
  animations: [
    {
      title: 'Life of an API request: prefill then decode',
      nodes: [
        { id: 'app', label: 'Your app', sub: 'stream=True', icon: 'code' },
        { id: 'gw', label: 'API gateway', sub: 'auth · rate limit · queue', icon: 'server' },
        { id: 'pre', label: 'Prefill', sub: 'all input tokens, parallel', icon: 'llm' },
        { id: 'kv', label: 'KV cache', sub: 'keys/values per layer', icon: 'cache' },
        { id: 'dec', label: 'Decode loop', sub: '1 token per step', icon: 'brain' },
      ],
      steps: [
        { from: 'app', to: 'gw', label: 'POST messages', detail: 'System prompt, history, tools and the user message are sent. Clock starts for TTFT.' },
        { from: 'gw', to: 'pre', label: 'Tokenise & schedule', detail: 'Auth, rate-limit checks and queueing. Under heavy load the queue can add seconds before any compute starts.' },
        { from: 'pre', to: 'kv', label: 'Write K/V for 3,000 input tokens', detail: 'One big parallel forward pass. Compute-bound. Longer prompts mean longer prefill, unless a cached prefix is reused.' },
        { from: 'pre', to: 'app', label: 'First token streamed', detail: 'The last position\'s logits give the first output token. This moment is TTFT.' },
        { from: 'dec', to: 'kv', label: 'Read cache, append 1 entry', detail: 'Each step processes only the newest token, attends over all cached keys/values and appends its own K/V. No recomputation of the past.' },
        { from: 'dec', to: 'app', label: 'Stream token after token', detail: 'Steady rate, e.g. 60–150 tokens/s. Memory-bandwidth-bound; the server batches many users\' steps together.' },
        { from: 'dec', to: 'dec', label: 'Repeat until stop', detail: 'Stops at end-of-sequence, a stop sequence, max_tokens or a tool call. Total time ≈ TTFT + output_tokens × time per token.' },
        { from: 'gw', to: 'app', label: 'Usage reported', detail: 'Input, cached input, output and reasoning token counts are returned for billing and should be logged.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Measure TTFT, tokens/s and total latency with streaming',
      language: 'python',
      code:
        '# uv add openai   and   export OPENAI_API_KEY=...\nimport time\nfrom openai import OpenAI\n\nclient = OpenAI()\n\ndef measure(prompt: str, max_tokens: int) -> None:\n    start = time.perf_counter()\n    first = None\n    chunks = 0\n    usage = None\n    stream = client.chat.completions.create(\n        model="gpt-4.1-mini",\n        messages=[{"role": "user", "content": prompt}],\n        max_tokens=max_tokens,\n        stream=True,\n        stream_options={"include_usage": True},   # final chunk carries token usage\n    )\n    for chunk in stream:\n        if chunk.usage:\n            usage = chunk.usage\n        if chunk.choices and chunk.choices[0].delta.content:\n            if first is None:\n                first = time.perf_counter()\n            chunks += 1\n    end = time.perf_counter()\n    out = usage.completion_tokens\n    decode_s = end - first\n    print(f"in={usage.prompt_tokens:>5} out={out:>5} | TTFT={first - start:.2f}s "\n          f"| decode={decode_s:.2f}s ({out / decode_s:.0f} tok/s) | total={end - start:.2f}s")\n\nmeasure("Say hi in five words.", 50)\nmeasure("Write a detailed 1,500-word essay on the history of tea.", 2000)',
      explanation:
        'Same model, same endpoint: TTFT is similar for both because the inputs are short, but total time scales with output tokens. Always measure **TTFT** (perceived responsiveness) and **total latency** separately, and use streaming in UIs so users see progress after TTFT instead of waiting for the whole answer.',
      output:
        'in=   13 out=    7 | TTFT=0.45s | decode=0.08s (88 tok/s) | total=0.53s\nin=   21 out= 1987 | TTFT=0.48s | decode=21.30s (93 tok/s) | total=21.78s',
    },
    {
      title: 'See the KV cache speed-up locally',
      language: 'python',
      code:
        '# uv add torch transformers\nimport time\nimport torch\nfrom transformers import AutoModelForCausalLM, AutoTokenizer\n\ntok = AutoTokenizer.from_pretrained("gpt2")\nmodel = AutoModelForCausalLM.from_pretrained("gpt2").eval()\ninputs = tok("Once upon a time", return_tensors="pt")\n\nfor use_cache in (True, False):\n    start = time.perf_counter()\n    with torch.no_grad():\n        model.generate(**inputs, max_new_tokens=300, do_sample=False,\n                       use_cache=use_cache, pad_token_id=tok.eos_token_id)\n    print(f"use_cache={use_cache!s:<5}  {time.perf_counter() - start:.1f}s")',
      explanation:
        'Without the cache, every step re-runs the model over the *entire* growing sequence, so work grows roughly quadratically with output length. With the cache, each step only processes the newest token. The gap widens as `max_new_tokens` grows. (Timings depend on your CPU/GPU.)',
      output: 'use_cache=True   3.2s\nuse_cache=False  11.8s',
    },
    {
      title: 'A manual prefill + decode loop with past_key_values',
      language: 'python',
      code:
        '# uv add torch transformers\nimport torch\nfrom transformers import AutoModelForCausalLM, AutoTokenizer\n\ntok = AutoTokenizer.from_pretrained("gpt2")\nmodel = AutoModelForCausalLM.from_pretrained("gpt2").eval()\n\nids = tok("The three primary colours are", return_tensors="pt").input_ids\n\nwith torch.no_grad():\n    # PREFILL: whole prompt in one pass, returns the KV cache\n    out = model(input_ids=ids, use_cache=True)\n    past = out.past_key_values\n    next_id = out.logits[:, -1].argmax(-1, keepdim=True)\n    generated = [next_id.item()]\n\n    # DECODE: feed only the newest token + the cache\n    for _ in range(15):\n        out = model(input_ids=next_id, past_key_values=past, use_cache=True)\n        past = out.past_key_values\n        next_id = out.logits[:, -1].argmax(-1, keepdim=True)\n        generated.append(next_id.item())\n\nprint("prompt tokens:", ids.shape[1])\nprint(tok.decode(ids[0]) + tok.decode(generated))',
      explanation:
        'This is what `generate()` and inference servers do internally. Prefill takes the full prompt (`ids`, shape `[1, n]`); each decode step passes a single token (`next_id`, shape `[1, 1]`) plus `past_key_values`. Production servers (vLLM, SGLang, TensorRT-LLM) add continuous batching and paged KV memory on top of exactly this loop.',
      output: 'prompt tokens: 6\nThe three primary colours are red, green and blue. The ...',
    },
    {
      title: 'Back-of-envelope latency and cost estimator',
      language: 'python',
      code:
        'from dataclasses import dataclass\n\n@dataclass\nclass ModelProfile:\n    name: str\n    ttft_s: float            # measured median at your prompt size\n    tok_per_s: float         # measured decode speed\n    in_price: float          # USD per 1M input tokens\n    out_price: float         # USD per 1M output tokens\n    cached_discount: float = 0.1   # cached input billed at 10% (varies by provider)\n\ndef estimate(m: ModelProfile, in_tok: int, out_tok: int, cached_tok: int = 0, reasoning_tok: int = 0):\n    billed_out = out_tok + reasoning_tok          # reasoning tokens are billed as output\n    latency = m.ttft_s + billed_out / m.tok_per_s\n    cost = ((in_tok - cached_tok) * m.in_price + cached_tok * m.in_price * m.cached_discount\n            + billed_out * m.out_price) / 1e6\n    return latency, cost\n\nfast = ModelProfile("small-model", ttft_s=0.4, tok_per_s=120, in_price=0.40, out_price=1.60)\nthink = ModelProfile("reasoning-model", ttft_s=0.8, tok_per_s=90, in_price=2.00, out_price=8.00)\n\nfor label, m, args in [\n    ("short answer", fast, (3000, 50)),\n    ("long answer", fast, (3000, 2000)),\n    ("long answer, cached prompt", fast, (3000, 2000, 2500)),\n    ("reasoning, 3k hidden tokens", think, (3000, 200, 0, 3000)),\n]:\n    lat, cost = estimate(m, *args)\n    print(f"{label:<30} {lat:6.1f}s  ${cost:.5f}")',
      explanation:
        'Plug in numbers you have **measured** (TTFT and tokens/s vary by provider, region, load and prompt size) and prices from the provider\'s pricing page (the ones here are placeholders). The pattern is what matters: output and reasoning tokens drive both latency and cost; caching mainly reduces input cost and TTFT.',
      output:
        'short answer                      0.8s  $0.00128\nlong answer                      17.1s  $0.00440\nlong answer, cached prompt       17.1s  $0.00350\nreasoning, 3k hidden tokens      36.4s  $0.03160',
    },
  ],
  gotchas: [
    { title: 'Optimising the prompt when the output is the problem', body: 'If total latency is high but TTFT is fine, the cause is output length. Cap `max_tokens`, ask for concise or structured output, and stream.' },
    { title: 'Breaking prompt caching', body: 'Putting a timestamp, user id or shuffled tool list at the *start* of the prompt changes the prefix every time and disables cache hits. Keep static content first and byte-identical.' },
    { title: 'Forgetting reasoning tokens', body: 'Reasoning models can spend thousands of hidden tokens. They count toward `max_tokens`/output limits and billing; a low limit can produce an empty visible answer.' },
    { title: 'Measuring only averages', body: 'LLM latency has long tails from queueing and long outputs. Track p50/p95/p99 TTFT and total latency, plus tokens/s.' },
    { title: 'Assuming context is free once it fits', body: 'A 200k-token prompt fits, but prefill takes seconds, costs real money each call, and the KV cache limits concurrency when self-hosting.' },
  ],
  productionReality:
    '**Typical failures:** p95 latency spikes during peak hours (queueing, not your code), timeouts on long generations, surprise bills from reasoning tokens, and GPU OOM on self-hosted servers when many long-context requests overlap.\n\n**How to diagnose:** log per request: model, input/cached/output/reasoning tokens, TTFT, total time and tokens/s (OpenTelemetry GenAI spans make this standard). If TTFT is high, look at prompt size, cache hit rate and provider load; if decode is slow, look at output length and model size; if self-hosting, watch KV cache utilisation in vLLM metrics.',
  tradeoffs: [
    { option: 'Streaming responses', pros: 'Perceived latency ≈ TTFT; users see progress', cons: 'More complex client code; harder to validate structured output mid-stream', useWhen: 'Any user-facing chat or long-form generation' },
    { option: 'Smaller/faster model', pros: 'Higher tokens/s, lower cost', cons: 'Lower quality on hard tasks', useWhen: 'High-volume, latency-sensitive or simple tasks; route hard ones to bigger models' },
    { option: 'Reasoning model / high effort', pros: 'Much better on complex maths, code and planning', cons: 'Seconds to minutes of hidden thinking; many billed tokens', useWhen: 'Accuracy matters more than latency, offline or async workflows' },
    { option: 'Prompt caching', pros: 'Lower TTFT and input cost for repeated prefixes', cons: 'Requires stable prefix ordering; cache entries expire', useWhen: 'Long system prompts, tool schemas, shared documents, multi-turn chats' },
  ],
  interview: [
    { level: 'basic', q: 'What happens after you send a prompt to an LLM API?', a: 'The request is authenticated, rate-limited and queued, then tokenised. The model runs **prefill**, processing all input tokens in parallel and building the KV cache, which yields the first output token. It then runs the **decode** loop, generating one token per forward pass and streaming it, until a stop token, stop sequence, max_tokens or tool call. Finally usage is reported.' },
    { level: 'basic', q: 'What is TTFT and what affects it?', a: 'Time to first token: the delay before the first output token arrives. It is driven by network, queueing on the provider, prompt length (prefill work), and whether a cached prefix can be reused. For reasoning models, hidden thinking also delays the first visible token.' },
    { level: 'intermediate', q: 'Why does generating 2,000 tokens take much longer than 50, even with the same input?', a: 'Output tokens are generated sequentially; each one needs its own forward pass that depends on the previous token, so time grows roughly linearly with output length. At ~80 tokens/s, 50 tokens ≈ 0.6 s but 2,000 ≈ 25 s, on top of the same TTFT. Input tokens, by contrast, are processed in parallel during prefill.' },
    { level: 'intermediate', q: 'Explain prefill vs decode, and why one is compute-bound and the other memory-bound.', a: 'Prefill processes many tokens at once, so the GPU does large matrix-matrix multiplies with high arithmetic intensity: compute-bound. Decode processes one token per sequence per step, so the GPU must read all weights and the KV cache from memory to do relatively little maths: memory-bandwidth-bound. That is why servers batch many concurrent requests\' decode steps together.' },
    { level: 'intermediate', q: 'What is the KV cache and why does it matter?', a: 'During attention each token needs keys and values for all earlier tokens. Because of causal masking these never change, so we store them per layer and reuse them; each decode step computes K/V only for the new token. Without it, each step would recompute the whole sequence. The trade-off is memory: it grows with context length × batch size, and often limits concurrency more than the weights do.' },
    { level: 'intermediate', q: 'How would you reduce latency for a chatbot whose answers feel slow?', a: 'First measure TTFT vs total time. If TTFT is high: shorten or cache the prompt (static prefix first), trim history, reduce retrieved chunks, pick a closer region or faster model. If decode dominates: cap max_tokens, ask for concise answers, use a smaller/faster model or route simple queries to it, and always stream. For reasoning models, lower reasoning effort. Then track p95, not just averages.' },
    { level: 'advanced', q: 'Estimate the KV cache size for a 128k-token context on Llama 3 8B.', a: 'Per token: 2 (K and V) × 32 layers × 8 KV heads × 128 head dim × 2 bytes (BF16) = 131,072 bytes ≈ 128 KB. × 128k tokens ≈ 16 GB per sequence, on top of ~16 GB of weights. That is why long-context serving uses GQA, KV quantisation, paged allocation and why concurrency per GPU drops sharply as context grows.' },
    { level: 'advanced', q: 'How do reasoning models change your cost and latency planning?', a: 'They emit hidden reasoning tokens before the answer, often 10–100× the visible output. Those are billed as output tokens, consume the output limit, and add decode time, so TTFT for the visible answer can be many seconds. I would use them selectively (routing hard requests), set reasoning effort or thinking budgets, set max output tokens high enough to avoid empty answers, log reasoning token usage, and run them asynchronously where users do not need instant replies.' },
    { level: 'advanced', q: 'How does prompt caching work and how do you design prompts to benefit?', a: 'The server keeps the KV cache for a prompt prefix it has recently seen and reuses it if a new request starts with the identical tokens, skipping that part of prefill. Providers bill cached tokens at a discount (and Anthropic needs explicit `cache_control` markers). Design: static content first (system prompt, tool definitions, long documents, few-shot examples), variable content last; keep the prefix byte-identical (no timestamps); and monitor cached-token counts in usage.' },
    { level: 'advanced', q: 'What is continuous batching and why do inference servers use it?', a: 'Instead of waiting for a whole batch of requests to finish, the scheduler adds new requests and removes finished ones at every decode step. Since decode is memory-bound, processing many sequences per step costs little more than one, so throughput rises dramatically. vLLM pairs it with PagedAttention, which allocates KV cache in blocks to avoid fragmentation.' },
  ],
  quiz: [
    { q: 'Which phase processes all input tokens in parallel?', options: ['Decode', 'Prefill', 'Sampling', 'Detokenisation'], answer: 1, explain: 'Prefill runs one parallel forward pass over the prompt.' },
    { q: 'A response has TTFT 0.5 s and decodes at 100 tokens/s. Roughly how long for 1,000 output tokens?', options: ['~1.5 s', '~5 s', '~10.5 s', '~100 s'], answer: 2, explain: '0.5 s + 1,000 / 100 = 10.5 s.' },
    { q: 'What does the KV cache store?', options: ['Final answers for repeated prompts', 'Attention keys and values for previous tokens', 'The model weights in compressed form', 'Token ids of the vocabulary'], answer: 1, explain: 'It keeps per-layer K/V tensors so past tokens are not recomputed.' },
    { q: 'Decode is usually bottlenecked by:', options: ['Memory bandwidth', 'Tokenizer speed', 'Network DNS', 'Disk I/O'], answer: 0, explain: 'Each step reads all weights and the KV cache to produce one token.' },
    { q: 'Which change most improves prompt-cache hit rate?', options: ['Put the current timestamp at the top of the system prompt', 'Shuffle tool definitions for variety', 'Place static instructions and documents before the user question', 'Increase temperature'], answer: 2, explain: 'Caching needs an identical prefix; keep static content first.' },
    { q: 'A reasoning model returns an empty answer with max_tokens=300. Most likely cause?', options: ['The prompt was cached', 'Hidden reasoning tokens used up the output budget', 'Prefill failed', 'The KV cache was disabled'], answer: 1, explain: 'Reasoning tokens count toward the output limit; raise it or lower reasoning effort.' },
  ],
  cheatsheet: [
    { k: 'Flow', v: 'queue → tokenise → prefill (parallel) → decode loop (1 token/step) → stop' },
    { k: 'Total latency', v: '≈ TTFT + output_tokens / tokens_per_second' },
    { k: 'TTFT driven by', v: 'queue, network, input length, cache hits, hidden reasoning' },
    { k: 'Prefill', v: 'compute-bound, scales with input tokens' },
    { k: 'Decode', v: 'memory-bandwidth-bound, scales with output tokens' },
    { k: 'KV cache / token', v: '2 × layers × kv_heads × head_dim × bytes (Llama 3 8B ≈ 128 KB)' },
    { k: 'Prompt caching', v: 'static prefix first; cached input billed at a discount' },
    { k: 'Reasoning tokens', v: 'hidden, billed as output, count toward max output tokens' },
    { k: 'Output vs input price', v: 'output typically 3–8× more per token' },
    { k: 'Measure', v: 'TTFT, tokens/s, total, p95, input/cached/output/reasoning tokens' },
    { k: 'Serving tricks', v: 'continuous batching, PagedAttention (vLLM), GQA, KV quantisation' },
  ],
  commonWrongAnswers: [
    { wrong: '"The model reads the prompt token by token like it writes."', right: 'Input is processed in parallel during prefill; only output is sequential.' },
    { wrong: '"KV cache stores previous answers so repeated questions are free."', right: 'It stores attention keys/values for tokens within a sequence (and, with prompt caching, shared prefixes), not answers.' },
    { wrong: '"A longer prompt is the main reason responses are slow."', right: 'Usually output length dominates total time; long prompts mainly increase TTFT.' },
  ],
  topicNotes: {
    'What happens after you send a prompt':
      'The API authenticates and queues the request, tokenises everything (system prompt, history, tools), processes the input, predicts the next token, samples it, streams it and repeats until a stop condition. Finally it reports token usage. Each stage adds latency you can measure.',
    'Prefill vs decode':
      '**Prefill** processes all input tokens in one parallel pass and builds the KV cache; it is compute-bound and determines TTFT. **Decode** generates tokens one at a time, each needing a forward pass over the new token plus the cache; it is memory-bandwidth-bound and determines how long the answer takes.',
    'Tokens, TTFT & total latency':
      'Input tokens drive prefill time and input cost; output tokens drive decode time and output cost. **TTFT** is the wait until the first token, **tokens per second** is the decode speed, and total latency ≈ TTFT + output_tokens / tokens_per_second. Stream responses so users perceive TTFT, not total time.',
    'KV caching':
      'Attention needs keys and values for all previous tokens, and thanks to the causal mask they never change, so the server caches them per layer. Each decode step then computes K/V only for the new token instead of recomputing the whole conversation. The price is GPU memory that grows with context length and concurrency.\n\n```python\nout = model(input_ids=next_id, past_key_values=past, use_cache=True)\n```',
    'Why inference mechanics drive cost':
      'Long prompts raise prefill compute and input bills; long outputs occupy GPUs for many sequential steps and are priced higher; reasoning models add hidden output tokens. Prompt caching, shorter outputs, model routing and reasoning-effort controls are the main levers.',
  },
  videos: [
    { id: 'FtsMOzlwxws', topic: 'What happens after you send a prompt', note: 'CampusX: how inference works in a transformer, token by token.' },
    { id: 'F1Sm7z2R96w', topic: 'Prefill vs decode', note: 'Vizuara: coding GPT-2 to predict the next token in a generation loop.' },
    { id: '7xTGNNLPyMI', topic: 'Why inference mechanics drive cost', note: 'Karpathy: inference, sampling and why reasoning models think longer.' },
    { id: 'mpifjVPXPdE', topic: 'Tokens, TTFT & total latency', note: 'Arize: counting tokens for cost and latency tracking.' },
  ],
  practice: {
    title: 'Profile an LLM endpoint',
    steps: [
      'Run the streaming script with output caps of 50, 500 and 2,000 tokens; record TTFT, tokens/s and total time.',
      'Repeat with a 5,000-token prompt (paste a long document) and observe how TTFT changes but tokens/s does not much.',
      'Send the same long prompt twice in a row and check `usage.prompt_tokens_details.cached_tokens` for cache hits.',
      'Run the local KV-cache comparison with 100, 300 and 600 new tokens and chart the gap.',
      'Write a one-paragraph latency budget for a chat feature (target p95 < 3 s to first token, < 10 s total) and how you would meet it.',
    ],
    stretch: ['Serve a small model with vLLM and read its metrics endpoint for KV cache usage and time-per-output-token under 10 concurrent requests.'],
  },
};
