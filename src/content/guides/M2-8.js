export default {
  summary:
    'LLM calls spend almost all their time waiting on the network, so running independent requests concurrently can cut wall-clock time by 10x or more. This guide covers async vs sync calls, asyncio.gather, bounded concurrency with semaphores, rate limits, LangChain batch/abatch, provider Batch APIs, and the trade-off between throughput, latency and cost.',
  difficulty: 'intermediate',
  estMinutes: 80,
  whyInterviewersAsk: [
    'Processing 10,000 documents with an LLM is a standard take-home or system-design prompt, and a for-loop answer is a red flag.',
    'It tests whether you understand I/O-bound vs CPU-bound work and Python\'s asyncio model.',
    'Naive concurrency immediately hits 429 rate limits; interviewers want to hear "bounded concurrency + backoff".',
    'Choosing between real-time concurrency and a 50%-cheaper Batch API shows cost awareness.',
  ],
  keyTerms: [
    { term: 'I/O-bound', definition: 'Work that mostly waits on the network or disk. An LLM API call is ~99% waiting for the provider, so it is I/O-bound.' },
    { term: 'Concurrency', definition: 'Having many tasks in progress at once, interleaving while they wait. In Python, `asyncio` gives concurrency on one thread.' },
    { term: 'Coroutine', definition: 'An `async def` function. Calling it creates an awaitable; nothing runs until it is awaited or scheduled as a task.' },
    { term: 'asyncio.gather', definition: 'Runs several awaitables concurrently and returns their results in the same order as the inputs.' },
    { term: 'Semaphore', definition: 'A counter that lets at most N tasks enter a block at once. The standard way to bound concurrency.' },
    { term: 'RPM / TPM', definition: 'Requests per minute and tokens per minute: the two main provider rate limits. You can hit either one first.' },
    { term: 'Throughput', definition: 'Work completed per unit time (requests/min). Different from latency, which is the time for one request.' },
    { term: 'Batch API', definition: 'An offline endpoint (OpenAI, Anthropic, Gemini) where you upload many requests and get results within ~24h at roughly half the price.' },
  ],
  concept: {
    analogy:
      'Imagine a **coffee shop with one barista** who takes orders. A slow barista takes one order, waits by the machine until it is done, then takes the next. A smart barista takes an order, starts the machine, and **while it brews** takes the next order. The machine time is the LLM provider working; the barista is your Python thread. But the shop has only so many machines (the **rate limit**): start 200 drinks at once and most get rejected.',
    plain:
      'When you call an LLM, your program sends a request and then just waits 1–20 seconds. Calling 100 prompts one after another means waiting 100 times in a row. With async code you fire off many requests and wait for all of them together, so the total time is close to the slowest single request. You must still limit how many are in flight at once, otherwise the provider starts answering with "429 Too Many Requests".',
    precise:
      'Python\'s `asyncio` runs coroutines cooperatively on a single-threaded **event loop**: each `await` on network I/O yields control so other coroutines progress. For N independent requests of latency L, sequential time ≈ N·L, while concurrent time with concurrency C ≈ ⌈N/C⌉·L (bounded by rate limits). By **Little\'s law**, sustained throughput ≈ concurrency / latency, so the useful concurrency is roughly `rate_limit_per_second × average_latency`. Above that, extra concurrency only produces 429s.',
    internals: [
      {
        heading: '1. Sync vs async vs threads vs batch',
        body:
          '| Approach | How | Good for |\n|---|---|---|\n| **Sync loop** | `for p in prompts: client.responses.create(...)` | Scripts with a handful of calls; easiest to debug |\n| **Threads** | `ThreadPoolExecutor(max_workers=8)` with the sync client | Existing sync codebases, quick wins |\n| **asyncio** | `AsyncOpenAI` + `asyncio.gather` + `Semaphore` | Web servers (FastAPI), high fan-out, thousands of calls |\n| **Framework batch** | `chain.batch(inputs, config={"max_concurrency": 8})` | LangChain pipelines; same semantics, less code |\n| **Provider Batch API** | Upload JSONL, poll, download results | Offline jobs: evals, labelling, backfills; ~50% cheaper, up to 24h |\n\nThe GIL does not matter here, because the work is waiting, not computing.',
      },
      {
        heading: '2. When concurrency does NOT help',
        body:
          '- **Dependent steps**: step B needs A\'s output, so they must be sequential.\n- **You are already at the rate limit**: more in-flight requests just become 429s and retries.\n- **CPU-bound work** (local tokenisation of huge corpora, running a local model on one GPU): asyncio cannot speed up computation; use processes or a proper inference server (vLLM handles batching itself).\n- **Single user-facing request**: the user waits for *their* latency; concurrency improves total throughput, not one call\'s time (except via fan-out of that request\'s sub-tasks).',
      },
      {
        heading: '3. Sizing concurrency against rate limits',
        body:
          'Say your tier allows **500 RPM** and **200,000 TPM**, average latency is **4 s**, and each request uses ~1,500 tokens (input + max output).\n\n- RPM bound: 500/60 ≈ 8.3 req/s × 4 s ≈ **33 in flight**.\n- TPM bound: 200,000 / 1,500 ≈ 133 req/min ≈ 2.2 req/s × 4 s ≈ **9 in flight**.\n\nThe tighter limit wins: start around **8**, watch `x-ratelimit-remaining-*` response headers and 429 rates, then tune. Note that providers count `max_tokens`/`max_output_tokens` towards TPM estimates, so an oversized cap reduces throughput.',
      },
      {
        heading: '4. Latency, throughput and cost',
        body:
          'Concurrency raises **throughput** without changing the price per token: 1,000 calls cost the same whether they run sequentially or 20 at a time. What changes is **burst load** (rate limits, memory for open connections, downstream DB/tool pressure). The **Batch API** trades latency (minutes to 24h) for ~50% lower cost and separate, higher limits. Prompt caching (repeated prefixes) lowers cost and latency for both. So: interactive → async with bounded concurrency; offline → Batch API.',
      },
    ],
  },
  animations: [
    {
      title: 'Sequential vs bounded-concurrent requests',
      nodes: [
        { id: 'app', label: 'Your script', sub: '100 prompts', icon: 'code' },
        { id: 'sem', label: 'Semaphore(8)', sub: 'max in flight', icon: 'queue' },
        { id: 'loop', label: 'Event loop', sub: 'one thread', icon: 'server' },
        { id: 'llm', label: 'LLM API', sub: 'RPM / TPM limits', icon: 'llm' },
      ],
      steps: [
        { from: 'app', to: 'app', label: 'Sequential: 100 × 3 s = 300 s', detail: 'A for-loop waits for each response before sending the next. The CPU is idle almost the entire time.' },
        { from: 'app', to: 'sem', label: 'Create 100 tasks', detail: 'asyncio.gather schedules 100 coroutines; each must acquire the semaphore before calling the API.' },
        { from: 'sem', to: 'loop', label: '8 acquire, 92 wait', detail: 'Only 8 requests are in flight at once, keeping us under the provider\'s limits.' },
        { from: 'loop', to: 'llm', label: '8 concurrent HTTP requests', detail: 'Each await on the network yields control, so the single thread keeps all 8 connections busy.' },
        { from: 'llm', to: 'loop', label: 'Responses arrive', detail: 'As each finishes, its task releases the semaphore and a waiting task starts immediately.' },
        { from: 'loop', to: 'app', label: '⌈100/8⌉ × 3 s ≈ 39 s', detail: 'Results come back in input order from gather. Roughly 8x faster, at exactly the same token cost.' },
      ],
    },
    {
      title: 'Offline job through a provider Batch API',
      nodes: [
        { id: 'job', label: 'Batch job', sub: 'Python', icon: 'code' },
        { id: 'file', label: 'requests.jsonl', sub: 'custom_id per line', icon: 'doc' },
        { id: 'api', label: 'Batch API', sub: 'async queue', icon: 'cloud' },
        { id: 'out', label: 'results.jsonl', icon: 'db' },
      ],
      steps: [
        { from: 'job', to: 'file', label: 'Write 10k requests', detail: 'One JSON line per request, each with a unique custom_id so you can match results later.' },
        { from: 'file', to: 'api', label: 'Upload + create batch', detail: 'files.create(purpose="batch") then batches.create(..., completion_window="24h").' },
        { from: 'api', to: 'api', label: 'Provider schedules work', detail: 'Runs when capacity is available: ~50% cheaper, separate quota, no 429 handling on your side.' },
        { from: 'job', to: 'api', label: 'Poll status', detail: 'validating → in_progress → completed (or failed/expired). Usually minutes to hours.' },
        { from: 'api', to: 'out', label: 'Download output', detail: 'Results may be out of order: join on custom_id. Failed lines appear in a separate error file.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Sequential vs concurrent vs bounded-concurrent (AsyncOpenAI)',
      language: 'python',
      code: `# uv add openai
import asyncio
import time

from openai import AsyncOpenAI

client = AsyncOpenAI()  # reads OPENAI_API_KEY
MODEL = "gpt-4.1-mini"
PROMPTS = [f"Give one fun fact about the number {i}. One sentence." for i in range(40)]


async def ask(prompt: str) -> str:
    resp = await client.responses.create(model=MODEL, input=prompt, max_output_tokens=60)
    return resp.output_text


async def sequential() -> list[str]:
    return [await ask(p) for p in PROMPTS]          # one at a time


async def bounded(limit: int = 8) -> list[str]:
    sem = asyncio.Semaphore(limit)

    async def worker(p: str) -> str:
        async with sem:                              # at most \`limit\` in flight
            return await ask(p)

    return await asyncio.gather(*(worker(p) for p in PROMPTS))


async def main() -> None:
    for fn in (sequential, bounded):
        t0 = time.perf_counter()
        results = await fn()
        print(f"{fn.__name__:<10} {len(results)} results in {time.perf_counter() - t0:5.1f}s")


asyncio.run(main())`,
      explanation:
        '`asyncio.gather` returns results **in input order**, even though they finish in any order. The semaphore is the whole trick: without it, all 40 (or 4,000) requests launch at once. Note the SDK already retries 429/5xx twice by default (`max_retries=2`), which hides light rate limiting but not sustained overload.',
      output: 'sequential 40 results in  38.6s\nbounded    40 results in   5.9s',
    },
    {
      title: 'Production-style runner: semaphore + retries + per-item errors',
      language: 'python',
      code: `# uv add openai tenacity
import asyncio

import openai
from openai import AsyncOpenAI
from tenacity import AsyncRetrying, retry_if_exception_type, stop_after_attempt, wait_random_exponential

client = AsyncOpenAI(max_retries=0, timeout=30.0)  # we own retries here
RETRYABLE = (openai.RateLimitError, openai.APITimeoutError, openai.APIConnectionError, openai.InternalServerError)


async def ask(prompt: str) -> str:
    async for attempt in AsyncRetrying(
        retry=retry_if_exception_type(RETRYABLE),
        wait=wait_random_exponential(multiplier=1, max=30),  # backoff + jitter
        stop=stop_after_attempt(5),
        reraise=True,
    ):
        with attempt:
            resp = await client.responses.create(model="gpt-4.1-mini", input=prompt)
            return resp.output_text


async def run_all(prompts: list[str], limit: int = 8) -> list[str | Exception]:
    sem = asyncio.Semaphore(limit)

    async def worker(p: str) -> str:
        async with sem:
            return await ask(p)

    # return_exceptions=True: one bad item does not cancel the other 999
    return await asyncio.gather(*(worker(p) for p in prompts), return_exceptions=True)


if __name__ == "__main__":
    out = asyncio.run(run_all([f"Translate to French: item {i}" for i in range(20)]))
    ok = [r for r in out if not isinstance(r, Exception)]
    failed = [(i, r) for i, r in enumerate(out) if isinstance(r, Exception)]
    print(f"{len(ok)} ok, {len(failed)} failed", failed[:3])`,
      explanation:
        'Three production habits: **bound** concurrency, **retry only transient errors** with jittered exponential backoff, and **collect per-item failures** instead of letting one exception cancel the batch. We set the SDK\'s `max_retries=0` so retries are not stacked (SDK retries × tenacity retries). For huge jobs, write results incrementally (JSONL/DB) so a crash does not lose finished work.',
      output: '20 ok, 0 failed []',
    },
    {
      title: 'LangChain: batch, abatch and max_concurrency',
      language: 'python',
      code: `# uv add langchain langchain-openai
import asyncio

from langchain.chat_models import init_chat_model
from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate

chain = (
    ChatPromptTemplate.from_template("Summarise in 10 words: {text}")
    | init_chat_model("openai:gpt-4.1-mini", temperature=0)
    | StrOutputParser()
)
inputs = [{"text": f"Document number {i} about cloud costs..."} for i in range(30)]

# Sync API: thread pool under the hood, capped at 5 in flight
results = chain.batch(inputs, config={"max_concurrency": 5})

# Async API: same semantics on the event loop
async def main():
    return await chain.abatch(inputs, config={"max_concurrency": 5}, return_exceptions=True)

async_results = asyncio.run(main())

# Stream results as they finish (out of order) with their index
for idx, out in chain.batch_as_completed(inputs[:5], config={"max_concurrency": 5}):
    print(idx, out)`,
      explanation:
        'Every LangChain runnable has `batch`/`abatch`/`batch_as_completed`. `max_concurrency` in the config is the semaphore. `return_exceptions=True` mirrors `asyncio.gather`. Note this is **client-side** concurrency at normal price, not the provider\'s discounted Batch API.',
      output: "0 Cloud cost overview highlighting key savings opportunities.\n3 ...\n1 ...",
    },
    {
      title: 'OpenAI Batch API for offline jobs (~50% cheaper)',
      language: 'python',
      code: `import json
import time

from openai import OpenAI

client = OpenAI()
texts = ["The service was great", "Terrible delay", "Okay I guess"]

with open("requests.jsonl", "w") as f:
    for i, t in enumerate(texts):
        f.write(json.dumps({
            "custom_id": f"review-{i}",
            "method": "POST",
            "url": "/v1/chat/completions",
            "body": {
                "model": "gpt-4.1-mini",
                "messages": [{"role": "user", "content": f"Sentiment (pos/neg/neu) of: {t}"}],
                "max_tokens": 5,
            },
        }) + "\\n")

batch_file = client.files.create(file=open("requests.jsonl", "rb"), purpose="batch")
batch = client.batches.create(
    input_file_id=batch_file.id, endpoint="/v1/chat/completions", completion_window="24h"
)

while (batch := client.batches.retrieve(batch.id)).status not in ("completed", "failed", "expired", "cancelled"):
    print("status:", batch.status, batch.request_counts)
    time.sleep(30)

if batch.output_file_id:
    for line in client.files.content(batch.output_file_id).text.splitlines():
        row = json.loads(line)
        print(row["custom_id"], row["response"]["body"]["choices"][0]["message"]["content"])`,
      explanation:
        'Use this for evals, labelling and backfills where nobody is waiting. Results can come back **in any order**, so always match on `custom_id`. Anthropic (Message Batches) and Gemini offer equivalent batch modes with similar discounts.',
      output: 'status: in_progress ...\nreview-0 pos\nreview-1 neg\nreview-2 neu',
    },
  ],
  gotchas: [
    { title: 'Forgetting to await', body: 'Calling `ask(p)` without `await` just creates a coroutine object; nothing is sent. Python warns `coroutine was never awaited`. Use `gather`, `TaskGroup` or `await` every coroutine.' },
    { title: 'Blocking the event loop', body: 'Using the **sync** `OpenAI` client, `requests` or `time.sleep` inside `async def` freezes every other task. Use `AsyncOpenAI`, `httpx.AsyncClient`, `asyncio.sleep`, or `asyncio.to_thread` for unavoidable sync code.' },
    { title: 'Unbounded gather', body: '`gather(*[ask(p) for p in 10_000_prompts])` opens thousands of connections, trips rate limits instantly and may exhaust memory/file descriptors. Always bound it.' },
    { title: 'Stacked retries', body: 'SDK default retries (2) × your retry decorator (5) × LangChain `.with_retry` (3) = up to 30+ attempts per item. Own retries in exactly one layer.' },
    { title: 'One failure cancels everything', body: 'Without `return_exceptions=True`, the first exception propagates from `gather` (other tasks keep running but their results are lost to you). With `TaskGroup`, one failure cancels the siblings. Pick deliberately.' },
    { title: 'Batch results are unordered', body: 'Provider Batch API output files are not guaranteed to match input order. Join on `custom_id`.' },
  ],
  productionReality:
    '**Typical failures:** 429 storms when a job starts (all workers fire at once), throughput that plateaus because TPM (not RPM) is the real limit, a FastAPI endpoint that got slow because someone used the sync client inside `async def`, and a 6-hour job that crashed at 90% and saved nothing.\n\n**How to diagnose:** log per-request latency, status and attempt count; graph in-flight requests vs 429 rate; read `x-ratelimit-remaining-requests/tokens` headers; checkpoint results to disk/DB as they complete and make the job resumable by skipping finished ids.',
  tradeoffs: [
    { option: 'Sequential loop', pros: 'Simplest, easy to debug, never rate-limited', cons: 'Slow: total = sum of latencies', useWhen: 'Few calls or dependent steps' },
    { option: 'asyncio + Semaphore', pros: 'Huge speed-up, fine-grained control, fits FastAPI', cons: 'Async discipline required, must handle 429s', useWhen: 'Interactive or near-real-time bulk work' },
    { option: 'LangChain batch/abatch', pros: 'One line, works on whole chains, max_concurrency built in', cons: 'Framework dependency, less control over retries per item', useWhen: 'Already using LangChain chains' },
    { option: 'Provider Batch API', pros: '~50% cheaper, separate higher limits, no retry logic', cons: 'Results in minutes to 24h; extra file plumbing', useWhen: 'Offline evals, labelling, backfills' },
  ],
  interview: [
    { level: 'basic', q: 'Why does async help LLM API calls when Python has a GIL?', a: 'The GIL limits parallel **CPU** execution, but an API call is I/O-bound: the thread just waits for the network. With asyncio, each `await` yields to the event loop so one thread can keep many requests in flight. The provider does the computation; we only need to overlap the waiting.' },
    { level: 'basic', q: 'What does `asyncio.gather` do and in what order are results returned?', a: 'It schedules the awaitables concurrently and returns a list of results **in the same order as the arguments**, regardless of completion order. With `return_exceptions=True`, exceptions are returned in place instead of raised.' },
    { level: 'intermediate', q: 'You need to classify 50,000 support tickets. Walk me through your approach.', a: 'If not urgent, use the provider **Batch API**: JSONL with a `custom_id` per ticket, ~50% cheaper, no rate-limit handling. If needed today: `AsyncOpenAI` with a semaphore sized from RPM/TPM limits (start ~10–20), retries with jittered backoff on 429/5xx, structured output for labels, `return_exceptions=True`, results written incrementally to a DB so the job is resumable, and a small labelled sample to check accuracy before running all 50k.' },
    { level: 'intermediate', q: 'How do you choose the concurrency limit?', a: 'Little\'s law: in-flight ≈ throughput × latency. Compute the request rate allowed by both RPM and TPM (tokens per request including the max output cap), multiply by average latency, take the smaller, and leave headroom. Then tune empirically using 429 rates and rate-limit headers. Also consider downstream limits like DB connections or tool APIs.' },
    { level: 'intermediate', q: 'What is the difference between LangChain `.batch()` and OpenAI\'s Batch API?', a: '`.batch()` is **client-side** concurrency: it sends normal real-time requests in parallel (capped by `max_concurrency`) at normal price. The **Batch API** is a provider-side asynchronous job: upload a file, results within 24h, about half the cost, separate limits. Same word, very different latency and cost profile.' },
    { level: 'intermediate', q: 'Does making calls concurrent change the cost?', a: 'Not per token: the same 1,000 calls cost the same. It changes wall-clock time, burst load and failure modes (429s, retries, which *can* add cost if failed attempts consumed tokens, e.g. timeouts after generation started). Cost actually drops with the Batch API, prompt caching, smaller models or fewer/shorter calls.' },
    { level: 'advanced', q: 'Your FastAPI endpoint calling an LLM became slow under load even though the provider is fast. What do you check?', a: 'First, whether a **blocking** call is in an `async def` route: the sync OpenAI client, `requests`, `time.sleep` or heavy CPU work. That blocks the event loop so all requests queue. Fix with `AsyncOpenAI`, or declare the route `def` so FastAPI runs it in a threadpool, or `asyncio.to_thread`. Also check client reuse (creating a new client per request loses connection pooling) and the HTTP connection pool size.' },
    { level: 'advanced', q: '`gather` vs `TaskGroup`: which do you use for a fan-out of LLM calls?', a: '`TaskGroup` (3.11+) gives structured concurrency: if one task fails, siblings are cancelled and you get an `ExceptionGroup`. That suits all-or-nothing fan-outs where partial results are useless. For bulk jobs where each item is independent, `gather(..., return_exceptions=True)` is better because one bad item should not cancel the rest.' },
    { level: 'advanced', q: 'Throughput plateaus at ~3 req/s no matter how high you set concurrency. Why?', a: 'You are likely hitting **TPM**, not RPM: large prompts or a large `max_output_tokens` reserve tokens per request. Check 429 bodies and rate-limit headers. Fixes: trim prompts, cap output tokens realistically, use prompt caching, a smaller model, request a higher tier, split traffic across deployments/regions, or move offline work to the Batch API.' },
  ],
  quiz: [
    { q: 'An LLM call takes 2 s. How long do 20 independent calls take with concurrency 5 (no rate limiting)?', options: ['2 s', '40 s', '8 s', '10 s'], answer: 2, explain: '⌈20/5⌉ = 4 waves × 2 s = 8 s.' },
    { q: 'Which primitive is the standard way to cap in-flight requests in asyncio?', options: ['asyncio.Semaphore', 'asyncio.Queue only', 'threading.Lock', 'time.sleep'], answer: 0, explain: 'async with sem: ... lets at most N coroutines into the block at once.' },
    { q: 'What happens if you use the sync OpenAI client inside an async FastAPI route?', options: ['It is automatically converted to async', 'It blocks the event loop, stalling other requests', 'It raises a TypeError', 'Nothing; the GIL handles it'], answer: 1, explain: 'A blocking call inside async def prevents the loop from running anything else until it returns.' },
    { q: 'Which option is cheapest for 100k non-urgent classifications?', options: ['chain.batch with max_concurrency=50', 'A sequential loop', 'Threads with 100 workers', 'The provider Batch API'], answer: 3, explain: 'Batch APIs are roughly 50% cheaper and results arrive within ~24h.' },
    { q: 'In LangChain, how do you limit parallelism for chain.batch?', options: ['chain.batch(inputs, config={"max_concurrency": 5})', 'chain.batch(inputs, threads=5)', 'chain.with_limit(5)', 'It cannot be limited'], answer: 0, explain: 'max_concurrency is part of RunnableConfig.' },
    { q: 'Raising concurrency from 10 to 50 gives no speed-up and more 429s. The most likely cause is:', options: ['The GIL', 'asyncio overhead', 'A provider rate limit (RPM or TPM) is already saturated', 'JSON parsing'], answer: 2, explain: 'Beyond the rate limit, extra concurrency only produces rejections and retries.' },
  ],
  cheatsheet: [
    { k: 'Rule', v: 'LLM calls are I/O-bound → concurrency helps, the GIL does not matter' },
    { k: 'Concurrent time', v: '≈ ⌈N / C⌉ × latency (until rate limits bite)' },
    { k: 'Little\'s law', v: 'in-flight ≈ allowed req/s × avg latency' },
    { k: 'Bound it', v: 'sem = asyncio.Semaphore(8); async with sem: ...' },
    { k: 'Fan-out', v: 'await asyncio.gather(*tasks, return_exceptions=True)' },
    { k: 'Async clients', v: 'AsyncOpenAI · AsyncAnthropic · httpx.AsyncClient' },
    { k: 'LangChain', v: 'chain.batch / abatch / batch_as_completed, config={"max_concurrency": N}' },
    { k: 'Offline', v: 'Batch API: JSONL + custom_id, ≤24h, ~50% off' },
    { k: 'Limits', v: 'watch RPM and TPM; max_output_tokens counts toward TPM' },
    { k: 'Never in async def', v: 'sync SDK, requests, time.sleep → use async versions or to_thread' },
    { k: 'Retries', v: 'one layer only; jittered exponential backoff on 429/5xx' },
  ],
  commonWrongAnswers: [
    { wrong: '"Use multiprocessing to speed up API calls."', right: 'Processes help CPU-bound work. API calls are I/O-bound; asyncio or threads are simpler and lighter.' },
    { wrong: '"Concurrency makes each request faster."', right: 'It improves total throughput; a single request\'s latency is unchanged (or slightly worse under load).' },
    { wrong: '"Just set concurrency as high as possible."', right: 'Above the rate limit you only add 429s, retries and load; size it from RPM/TPM and latency.' },
  ],
  topicNotes: {
    'When concurrency helps':
      'Concurrency helps when you have many **independent, I/O-bound** requests: bulk classification, fan-out sub-tasks, evals. It does not help dependent steps, CPU-bound work, or when you are already at the provider\'s rate limit. A sync loop is fine for a handful of calls and is easier to debug.',
    'Running requests concurrently':
      'Use the async client and `asyncio.gather` (or `TaskGroup`) so requests overlap their waiting time. Results from `gather` come back in input order.\n\n```python\nresults = await asyncio.gather(*(client.responses.create(model=m, input=p) for p in prompts))\n```',
    'Bounded concurrency & rate limits':
      'Cap in-flight requests with `asyncio.Semaphore(N)` (or `max_concurrency` in LangChain). Size N from your RPM **and** TPM limits times average latency, then tune with 429 rates and `x-ratelimit-remaining-*` headers. Combine with jittered exponential backoff so bursts recover gracefully.',
    'Async and batch execution':
      'Provider SDKs offer async clients (`AsyncOpenAI`, `AsyncAnthropic`) and offline **Batch APIs** (JSONL upload, results within 24h, ~50% cheaper). LangChain runnables expose `ainvoke`, `abatch`, `batch` and `batch_as_completed` with `config={"max_concurrency": N}`; this is client-side concurrency at normal price.',
    'The throughput / cost trade-off':
      'Concurrency raises throughput but not cost per token; it increases burst load, rate-limit pressure and resource use (connections, memory, downstream DBs). Latency-tolerant work should go to the Batch API for lower cost; interactive work needs bounded concurrency. Retries of timed-out calls can add cost, so log attempts.',
  },
  videos: [
    { id: 'u3b-W1NgYa4', topic: 'Async and batch execution', note: 'The Runnable interface that gives every LangChain component invoke, batch and stream.' },
    { id: 'O6ryuSpqdOw', topic: 'Running requests concurrently', note: 'Independent branches executing in parallel inside a workflow.' },
  ],
  practice: {
    title: 'Benchmark four ways to run 200 prompts',
    steps: [
      'Create 200 short prompts (e.g. "classify sentiment of review i").',
      'Time a sequential loop on the first 20 and extrapolate.',
      'Time asyncio with Semaphore at 4, 8, 16 and 32. Record wall-clock time and number of 429s/retries.',
      'Run the same through LangChain `abatch` with `max_concurrency`.',
      'Submit the 200 prompts to the Batch API and record turnaround time and cost.',
      'Plot concurrency vs time and write down the point where extra concurrency stopped helping.',
    ],
    stretch: ['Make the async job resumable: write each result to SQLite and skip finished ids on restart.', 'Add a token-bucket limiter based on estimated tokens instead of a plain semaphore.'],
  },
};
