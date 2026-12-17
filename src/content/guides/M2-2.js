export default {
  summary:
    'Stream tokens from OpenAI and Anthropic as they are generated, measure time-to-first-token (TTFT) and throughput, forward the stream to a browser with Server-Sent Events, and correctly accumulate, cancel and recover from interrupted streams.',
  difficulty: 'intermediate',
  estMinutes: 60,
  whyInterviewersAsk: [
    'Streaming is the default UX for chat products; interviewers check you know how it works beyond `stream=True`.',
    'TTFT vs total latency is a standard performance question in system-design rounds for LLM apps.',
    'Handling disconnects, cancellations and partial output separates demo code from production code.',
    'Streaming interacts with tool calls, structured output and usage accounting in non-obvious ways.',
  ],
  keyTerms: [
    { term: 'Streaming', definition: 'Receiving the response as many small events (chunks/deltas) while the model is still generating, instead of one JSON at the end.' },
    { term: 'Delta / chunk', definition: 'One incremental piece of the response, usually a few characters or tokens of text, or a fragment of tool-call arguments.' },
    { term: 'SSE (Server-Sent Events)', definition: 'A simple HTTP streaming format (`Content-Type: text/event-stream`) of `data: ...` lines separated by blank lines. Used by OpenAI, Anthropic and most chat UIs.' },
    { term: 'TTFT', definition: 'Time to first token: from sending the request to receiving the first content token. Dominated by queueing, network and prompt processing (prefill).' },
    { term: 'TPOT / tokens per second', definition: 'Time per output token (or its inverse, generation speed) once streaming has started. Set by the decode phase.' },
    { term: 'Total latency', definition: 'TTFT + (output tokens × TPOT). Streaming does not reduce it; it reduces *perceived* latency.' },
    { term: 'Accumulator', definition: 'Code that merges deltas into the final complete message (text, tool calls, usage, stop reason).' },
    { term: 'Backpressure / cancellation', definition: 'Stopping or slowing generation when the consumer (user, browser) goes away or asks to stop.' },
  ],
  concept: {
    analogy:
      'Ordering at a restaurant: without streaming, the kitchen cooks all five courses and brings them at once after 40 minutes. With streaming, the starter arrives in 3 minutes and dishes keep coming. Dinner still takes 40 minutes in total, but you started eating almost immediately. If you leave halfway, a good restaurant **stops cooking** the remaining courses instead of plating food for an empty table.',
    plain:
      'LLMs generate one token at a time, so the provider can send you each piece as soon as it exists. You set `stream=True` (or use a stream helper), loop over events, print or forward each text delta, and at the end you assemble the full message yourself. The first word arriving quickly (low TTFT) is what makes an app feel fast.',
    precise:
      'With streaming enabled the provider responds with `text/event-stream` and emits typed events. OpenAI Chat Completions sends `chat.completion.chunk` objects whose `choices[0].delta` contains `content` or partial `tool_calls`, with `finish_reason` only on the last content chunk; usage arrives in a final chunk if `stream_options={"include_usage": True}`. Anthropic emits `message_start` → (`content_block_start` → `content_block_delta`* → `content_block_stop`)* → `message_delta` (stop_reason, output usage) → `message_stop`. Your client must concatenate deltas per content block / tool-call index and treat a stream without a terminal event as **incomplete**.',
    internals: [
      {
        heading: '1. Where the time goes',
        body: `| Phase | What happens | Drives |
|---|---|---|
| Network + queue | TLS, routing, waiting for GPU capacity | TTFT |
| Prefill | Model processes all input tokens in parallel | TTFT (grows with prompt length; cut by prompt caching) |
| Decode | One token at a time, each needs a forward pass | Tokens/sec, total latency |
| Your pipeline | Parsing, re-rendering markdown, proxies buffering | Perceived latency |

Rule of thumb: **long prompt → high TTFT; long answer → high total latency.** Reasoning models add hidden thinking time before the first visible token.`,
      },
      {
        heading: '2. What the raw SSE looks like',
        body: `\`\`\`text
data: {"choices":[{"index":0,"delta":{"role":"assistant","content":""}}]}

data: {"choices":[{"index":0,"delta":{"content":"Stream"}}]}

data: {"choices":[{"index":0,"delta":{"content":"ing is"}}]}

data: {"choices":[{"index":0,"delta":{},"finish_reason":"stop"}]}

data: {"choices":[],"usage":{"prompt_tokens":12,"completion_tokens":40}}

data: [DONE]
\`\`\`

Each event is a \`data:\` line followed by a blank line. The SDK parses these into Python objects for you.`,
      },
      {
        heading: '3. Interrupted vs complete',
        body: `A stream is **complete** only if you saw the terminal signal: a \`finish_reason\` (OpenAI) or \`message_stop\` (Anthropic). If the connection drops, you have *partial text with no stop reason*. Decide explicitly: show it marked as incomplete, retry from scratch (non-deterministic, so the text may differ), or ask the model to continue from the partial text. Never parse partial output as if it were final JSON.`,
      },
      {
        heading: '4. Cancellation actually saves money',
        body: `If the user clicks **Stop** or closes the tab, close the upstream stream (\`stream.close()\` or cancel the asyncio task). Providers stop generating when the connection closes, so you stop paying for tokens nobody reads. In a FastAPI proxy, check \`await request.is_disconnected()\` or rely on the generator being cancelled and close the upstream in \`finally\`.`,
      },
    ],
  },
  animations: [
    {
      title: 'Streaming from model to browser',
      nodes: [
        { id: 'ui', label: 'Browser UI', sub: 'EventSource / fetch', icon: 'browser' },
        { id: 'api', label: 'FastAPI proxy', sub: 'StreamingResponse', icon: 'server' },
        { id: 'llm', label: 'LLM API', sub: 'stream=True', icon: 'llm' },
        { id: 'log', label: 'Metrics', sub: 'TTFT, tokens', icon: 'chart' },
      ],
      steps: [
        { from: 'ui', to: 'api', label: 'POST /chat (stream)', detail: 'The browser opens a streaming request. Nothing is rendered yet; a typing indicator is shown.' },
        { from: 'api', to: 'llm', label: 'create(..., stream=True)', detail: 'The backend starts a timer and opens an SSE connection to the provider.' },
        { from: 'llm', to: 'llm', label: 'Prefill prompt', detail: 'The model processes all input tokens. This is most of TTFT and grows with prompt length.' },
        { from: 'llm', to: 'api', label: 'First delta "Stream"', detail: 'First content token arrives. The backend records TTFT (e.g. 450 ms).' },
        { from: 'api', to: 'ui', label: 'data: "Stream"', detail: 'Forwarded immediately as an SSE event. Proxies must not buffer (disable gzip/buffering for this route).' },
        { from: 'llm', to: 'api', label: 'More deltas…', detail: 'Decode phase: tokens arrive at a steady rate (e.g. 60–150 tokens/s). Each is appended to an accumulator and forwarded.' },
        { from: 'llm', to: 'api', label: 'finish_reason + usage', detail: 'The terminal chunk tells you why it stopped and, with include_usage, how many tokens were used.' },
        { from: 'api', to: 'log', label: 'Record TTFT, total, tokens', detail: 'The accumulated full text is saved to history; latency and usage go to metrics.' },
        { from: 'api', to: 'ui', label: 'event: done', detail: 'The UI stops the indicator and renders final markdown. If the user had clicked Stop, the backend would have closed the upstream stream instead.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Stream in the terminal and measure TTFT (OpenAI)',
      language: 'python',
      code: `import time
from dotenv import load_dotenv
from openai import OpenAI

load_dotenv()
client = OpenAI()

start = time.perf_counter()
ttft = None
parts: list[str] = []
finish_reason = None
usage = None

stream = client.chat.completions.create(
    model="gpt-4.1-mini",
    messages=[{"role": "user", "content": "Explain streaming APIs in 5 short bullet points."}],
    stream=True,
    stream_options={"include_usage": True},  # final chunk carries usage
)

for chunk in stream:
    if chunk.usage:                      # last chunk: choices == [], usage set
        usage = chunk.usage
    if not chunk.choices:
        continue
    choice = chunk.choices[0]
    if choice.delta.content:
        if ttft is None:
            ttft = time.perf_counter() - start
        parts.append(choice.delta.content)
        print(choice.delta.content, end="", flush=True)
    if choice.finish_reason:
        finish_reason = choice.finish_reason

total = time.perf_counter() - start
text = "".join(parts)
gen_time = total - (ttft or 0)
print(f"\\n\\nTTFT={ttft:.2f}s total={total:.2f}s finish={finish_reason}")
print(f"output_tokens={usage.completion_tokens} speed={usage.completion_tokens / gen_time:.0f} tok/s")`,
      explanation:
        'Three things are happening: **render** each delta with `flush=True`, **accumulate** the parts into the final text, and **measure** TTFT, total time and tokens/sec. Without `include_usage`, streamed responses do not report token counts.',
      output: `- Streaming sends output as it is generated...
- ...

TTFT=0.41s total=2.87s finish=stop
output_tokens=112 speed=46 tok/s`,
    },
    {
      title: 'Anthropic stream helper with a final accumulated message',
      language: 'python',
      code: `from dotenv import load_dotenv
from anthropic import Anthropic

load_dotenv()
client = Anthropic()

with client.messages.stream(
    model="claude-sonnet-4-5",
    max_tokens=300,
    messages=[{"role": "user", "content": "Write a haiku about latency."}],
) as stream:
    for text in stream.text_stream:      # just the text deltas
        print(text, end="", flush=True)
    final = stream.get_final_message()   # SDK accumulated everything for you

print()
print("stop_reason:", final.stop_reason)
print("usage:", final.usage.input_tokens, "in /", final.usage.output_tokens, "out")`,
      explanation:
        'The Anthropic SDK\'s `messages.stream()` context manager handles the event types (`message_start`, `content_block_delta`, `message_delta`, `message_stop`) and gives you `text_stream` for rendering plus `get_final_message()` for the fully accumulated `Message`, including stop reason and usage. Leaving the `with` block early closes the connection.',
      output: `Packets cross the sea
first token blooms in the dark
the rest follows fast
stop_reason: end_turn
usage: 14 in / 24 out`,
    },
    {
      title: 'FastAPI SSE proxy with disconnect handling and timeout',
      language: 'python',
      code: `# uv add fastapi uvicorn openai python-dotenv
import json
import time
from dotenv import load_dotenv
from fastapi import FastAPI, Request
from fastapi.responses import StreamingResponse
from openai import AsyncOpenAI
from pydantic import BaseModel

load_dotenv()
client = AsyncOpenAI(timeout=60.0, max_retries=2)
app = FastAPI()


class ChatIn(BaseModel):
    message: str


def sse(event: str, data: dict) -> str:
    return f"event: {event}\\ndata: {json.dumps(data)}\\n\\n"


@app.post("/chat")
async def chat(body: ChatIn, request: Request):
    async def gen():
        start, ttft, parts, finish = time.perf_counter(), None, [], None
        stream = await client.chat.completions.create(
            model="gpt-4.1-mini",
            messages=[{"role": "user", "content": body.message}],
            stream=True,
        )
        try:
            async for chunk in stream:
                if await request.is_disconnected():
                    finish = "client_disconnected"
                    break                       # stop paying for unread tokens
                if not chunk.choices:
                    continue
                c = chunk.choices[0]
                if c.delta.content:
                    ttft = ttft or time.perf_counter() - start
                    parts.append(c.delta.content)
                    yield sse("delta", {"text": c.delta.content})
                finish = c.finish_reason or finish
            yield sse("done", {"finish_reason": finish, "ttft": ttft})
        except Exception as exc:  # network drop, upstream 5xx mid-stream
            yield sse("error", {"message": type(exc).__name__, "partial": True})
        finally:
            await stream.close()
            complete = finish not in (None, "client_disconnected")
            print({"ttft": ttft, "chars": len("".join(parts)), "complete": complete})

    return StreamingResponse(
        gen(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )

# run: uv run uvicorn app:app --reload
# test: curl -N -X POST localhost:8000/chat -H "Content-Type: application/json" -d '{"message":"hi"}'`,
      explanation:
        'The proxy keeps the key server-side and forwards deltas as named SSE events (`delta`, `done`, `error`) so the UI can tell a clean finish from a failure. `finally` always closes the upstream stream, whether the client left, an error occurred or generation finished. `X-Accel-Buffering: no` stops nginx from buffering the stream; `curl -N` disables curl buffering when testing.',
      output: `event: delta
data: {"text": "Hi"}

event: delta
data: {"text": " there!"}

event: done
data: {"finish_reason": "stop", "ttft": 0.38}`,
    },
    {
      title: 'Cancelling a stream after a deadline (asyncio)',
      language: 'python',
      code: `import asyncio
from dotenv import load_dotenv
from openai import AsyncOpenAI

load_dotenv()
client = AsyncOpenAI()


async def stream_answer(prompt: str, parts: list[str]) -> str:
    stream = await client.chat.completions.create(
        model="gpt-4.1-mini", messages=[{"role": "user", "content": prompt}], stream=True
    )
    try:
        async for chunk in stream:
            if chunk.choices and chunk.choices[0].delta.content:
                parts.append(chunk.choices[0].delta.content)
            if chunk.choices and chunk.choices[0].finish_reason:
                return chunk.choices[0].finish_reason
        return "no_finish_reason"   # connection ended without a terminal chunk
    finally:
        await stream.close()


async def main():
    parts: list[str] = []
    try:
        reason = await asyncio.wait_for(stream_answer("Write a 2000-word essay on caching.", parts), timeout=3)
        print("complete:", reason)
    except asyncio.TimeoutError:
        print(f"cancelled after 3s with {len(''.join(parts))} chars of PARTIAL output")

asyncio.run(main())`,
      explanation:
        '`asyncio.wait_for` cancels the task at the deadline; the `finally` block closes the HTTP stream so the provider stops generating. Because `parts` lives outside the task, you still have the partial text and can label it as incomplete. A stream that ends without a `finish_reason` is also treated as incomplete.',
      output: 'cancelled after 3s with 1184 chars of PARTIAL output',
    },
  ],
  gotchas: [
    { title: 'Buffering proxies', body: 'nginx, some load balancers, gzip middleware and serverless platforms may buffer the response, so the user sees everything at once at the end. Disable buffering/compression for the streaming route and test through the real infrastructure.' },
    { title: 'No usage in streams by default', body: 'OpenAI Chat Completions only sends token usage in streams if you set `stream_options={"include_usage": True}`. Without it your cost dashboards silently undercount.' },
    { title: 'Treating partial output as final', body: 'If the connection drops you have text but no stop reason. Saving it to history or parsing it as JSON as if it were complete causes confusing follow-up turns and parse errors.' },
    { title: 'Streaming tool-call arguments', body: 'Tool-call arguments stream as JSON *fragments* keyed by index. Concatenate per index and parse only after the call is complete.' },
    { title: 'Re-rendering markdown on every token', body: 'Re-parsing the whole message on each delta is O(n²) and makes long answers janky in the browser. Throttle renders (e.g. every 50 ms) or append incrementally.' },
  ],
  productionReality: `**Typical failures:** streams that "hang" because a proxy buffers; TTFT spikes when prompts grow or the provider is congested; mid-stream disconnects on mobile networks; orphaned upstream generations still billing after users leave; missing usage data for streamed calls.

**How to diagnose:** record TTFT, total latency, output tokens, tokens/sec and completion status per request, and graph p50/p95 separately. A rising TTFT with flat tokens/sec points at prompt size or queueing; falling tokens/sec points at the provider or model choice. Count streams that ended without a finish reason as their own error class.`,
  tradeoffs: [
    { option: 'Non-streaming', pros: 'Simplest code; easy to validate full output before showing it', cons: 'User stares at a spinner for the full latency', useWhen: 'Background jobs, structured extraction, short answers' },
    { option: 'SSE streaming', pros: 'Great perceived latency, plain HTTP, works with fetch/EventSource', cons: 'One-way; proxies may buffer; harder error handling', useWhen: 'Default for chat UIs' },
    { option: 'WebSockets / Realtime APIs', pros: 'Bi-directional, low latency, voice/audio', cons: 'Stateful connections, harder to scale and load-balance', useWhen: 'Voice agents, interactive multi-event sessions' },
  ],
  interview: [
    { level: 'basic', q: 'Why stream LLM responses?', a: 'Generation is token-by-token and can take many seconds. Streaming shows the first words after the TTFT instead of after the full generation, so perceived latency drops dramatically. It also lets the user stop early, which saves tokens.' },
    { level: 'basic', q: 'Define TTFT and total latency. Which does streaming improve?', a: 'TTFT is the time from request to first output token; total latency is until the last token, roughly TTFT + output_tokens × time-per-token. Streaming improves perceived latency (users read from TTFT) but does not make total latency shorter.' },
    { level: 'intermediate', q: 'TTFT has doubled over the last week while tokens/sec is unchanged. What do you investigate?', a: 'TTFT is driven by queueing and prefill, so look at prompt size first: growing chat history, larger retrieved context or a bigger system prompt. Check prompt-cache hit rates (`cached_tokens`), whether a reasoning model or higher reasoning effort was introduced, provider status/region, and our own pre-processing before the call (retrieval, auth). Compare p50 vs p95 by route.' },
    { level: 'intermediate', q: 'How do you accumulate a streamed response that may include tool calls?', a: 'Keep a text buffer per content block and a dict of tool calls keyed by `index`. Append `delta.content` to text; for tool-call deltas set id/name when they appear and concatenate `function.arguments` fragments. Only after the terminal `finish_reason` (or Anthropic `content_block_stop`) parse the arguments JSON. SDK helpers like Anthropic `get_final_message()` or LangChain chunk addition do this for you.' },
    { level: 'intermediate', q: 'How would you implement a Stop button?', a: 'The UI aborts its fetch (AbortController). The backend notices the disconnect (`request.is_disconnected()` or generator cancellation) and closes the upstream provider stream so generation stops. Save the partial answer to history marked as interrupted so the next turn has consistent context, and record usage for what was generated.' },
    { level: 'intermediate', q: 'Users say the answer appears all at once even though you stream. Why?', a: 'Something between the provider and the browser is buffering: nginx proxy buffering, gzip middleware, a CDN or serverless runtime, or the frontend reading `response.text()` instead of a stream reader. Test with `curl -N` at each hop, add `X-Accel-Buffering: no` and `Cache-Control: no-cache`, and disable compression on that route.' },
    { level: 'advanced', q: 'A stream dies halfway through due to a network error. What are your options?', a: 'Detect it as incomplete (no finish reason). Options: (1) show the partial text with a retry button, (2) automatically retry the whole request, accepting a different answer and double cost, (3) send a continuation request with the partial text as an assistant prefix so the model continues (supported well by Anthropic prefill). Pick based on UX and whether output is structured; for JSON, discard and retry.' },
    { level: 'advanced', q: 'How do you stream structured output or JSON safely?', a: 'Either stream for UX but validate only the final accumulated object, or use a partial-JSON parser to render fields progressively while treating them as provisional. Never trigger side effects from partially streamed JSON. OpenAI and LangChain support streaming structured outputs with partial objects; the final validated object is the only one that drives logic.' },
    { level: 'advanced', q: 'How does streaming affect your observability and cost accounting?', a: 'Usage arrives at the end (or only with `include_usage`), so cancelled or failed streams may have no usage record; estimate from tokenised output in that case. Spans must stay open for the full stream duration, and you should record TTFT, total, tokens/sec and completion status as separate attributes. Otherwise latency dashboards show only time-to-headers.' },
  ],
  quiz: [
    { q: 'Which change mostly reduces TTFT, not generation speed?', options: ['Shorter output', 'Shorter prompt / prompt caching', 'Lower temperature', 'Asking for bullet points'], answer: 1, explain: 'TTFT is dominated by queueing and prefill of input tokens; caching or shrinking the prompt reduces it.' },
    { q: 'In OpenAI Chat Completions streaming, how do you get token usage?', options: ['It is always on the first chunk', 'Set stream_options={"include_usage": True} and read the final chunk', 'Call a separate usage endpoint per request', 'It is not possible'], answer: 1, explain: 'With include_usage the last chunk has empty choices and a usage object.' },
    { q: 'A stream ends without any finish_reason. What should you assume?', options: ['The answer is complete', 'The model refused', 'The output is incomplete/interrupted', 'A tool call happened'], answer: 2, explain: 'Completion is signalled by a terminal event; without it the response is partial.' },
    { q: 'What is the main reason to close the upstream stream when the user disconnects?', options: ['To free browser memory', 'So the provider stops generating and billing unread tokens', 'Because SSE requires it', 'To reset the API key'], answer: 1, explain: 'Generation continues (and costs money) while the connection is open.' },
    { q: 'Which content type do Server-Sent Events use?', options: ['application/json', 'text/event-stream', 'application/x-ndjson', 'multipart/form-data'], answer: 1, explain: 'SSE uses text/event-stream with data: lines separated by blank lines.' },
    { q: 'Total latency is roughly:', options: ['TTFT only', 'TTFT + output_tokens × time per output token', 'input_tokens × time per token', 'Network RTT × 2'], answer: 1, explain: 'After the first token, each output token takes roughly constant decode time.' },
  ],
  cheatsheet: [
    { k: 'OpenAI stream', v: 'create(..., stream=True) → for chunk: chunk.choices[0].delta.content' },
    { k: 'Usage in stream', v: 'stream_options={"include_usage": True} → last chunk.usage' },
    { k: 'Anthropic stream', v: 'with client.messages.stream(...) as s: s.text_stream; s.get_final_message()' },
    { k: 'Anthropic events', v: 'message_start → content_block_* → message_delta → message_stop' },
    { k: 'Latency', v: 'total ≈ TTFT + out_tokens × TPOT; streaming cuts perceived latency only' },
    { k: 'TTFT drivers', v: 'queueing, prompt length (prefill), reasoning, cache misses' },
    { k: 'Complete?', v: 'Only if finish_reason / message_stop was received' },
    { k: 'Cancel', v: 'stream.close() / cancel task; check request.is_disconnected()' },
    { k: 'SSE headers', v: 'text/event-stream, Cache-Control: no-cache, X-Accel-Buffering: no' },
    { k: 'Test', v: 'curl -N to disable client buffering' },
  ],
  commonWrongAnswers: [
    { wrong: '"Streaming makes the model faster."', right: 'It makes the app feel faster; total generation time is the same.' },
    { wrong: '"If the stream stops, the text so far is the answer."', right: 'Without a finish reason it is partial and must be labelled or retried.' },
    { wrong: '"Closing the browser tab stops generation automatically."', right: 'Only if your backend notices the disconnect and closes the upstream stream.' },
  ],
  topicNotes: {
    'Rendering output incrementally': `Set \`stream=True\` (or use the SDK stream helper), loop over events and print or forward each text delta immediately. In terminals use \`print(delta, end="", flush=True)\`; in web apps forward deltas via SSE and append them in the UI, throttling expensive markdown re-renders.

\`\`\`python
for chunk in client.chat.completions.create(model="gpt-4.1-mini", messages=msgs, stream=True):
    if chunk.choices and chunk.choices[0].delta.content:
        print(chunk.choices[0].delta.content, end="", flush=True)
\`\`\``,
    'TTFT & perceived latency':
      '**TTFT** (time to first token) is driven by queueing and prefill of the prompt; **generation speed** (tokens/sec) by decode; **total latency** ≈ TTFT + output tokens × time per token. Streaming shrinks *perceived* latency because users start reading at TTFT. Measure all three separately, at p50 and p95.',
    'Accumulating and interrupting streams':
      'Concatenate deltas into the final message (text per block, tool-call arguments per index) and only trust it after a terminal `finish_reason` / `message_stop`. Handle user cancellation and timeouts by closing the upstream stream so generation stops, and treat streams that end without a terminal event as incomplete: label, retry or continue them, but never parse them as final.',
  },
  videos: [
    { id: 'D1PcZaeQ2eg', topic: 'Rendering output incrementally', note: 'Token-by-token streaming of a chatbot response into a UI.' },
  ],
  practice: {
    title: 'Streaming chat endpoint with latency metrics',
    steps: [
      'Build the FastAPI SSE proxy above and a tiny HTML page that reads it with `fetch` and a stream reader.',
      'Log TTFT, total latency, output tokens and tokens/sec for each request.',
      'Add a Stop button using `AbortController`; verify in logs that the upstream stream was closed.',
      'Simulate a network drop (kill the server mid-stream) and make the UI show "interrupted" instead of a silent truncation.',
      'Compare TTFT for a 100-token prompt vs a 10,000-token prompt and explain the difference.',
    ],
    stretch: ['Add the same endpoint for Anthropic and compare TTFT and tokens/sec across providers.', 'Throttle UI renders to every 50 ms and measure the difference on a long answer.'],
  },
};
