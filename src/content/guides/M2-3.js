export default {
  summary:
    'Learn what LangChain actually is (an orchestration layer over provider SDKs), use its chat models, messages, prompt templates and output parsers, swap providers with one line, compose pipelines with LCEL runnables, and compare it honestly with raw SDK code.',
  difficulty: 'intermediate',
  estMinutes: 100,
  whyInterviewersAsk: [
    'LangChain/LangGraph is the most common orchestration stack in job descriptions, so they check you can use it fluently.',
    'They also check that you understand what it hides: "what HTTP call does `model.invoke` make?" is a favourite.',
    '"When would you NOT use LangChain?" tests engineering judgement rather than framework loyalty.',
    'Runnables (invoke/stream/batch, fallbacks, retries) are the foundation for LangGraph agents later in the course.',
  ],
  keyTerms: [
    { term: 'Orchestration library', definition: 'Code that sits between your app and model providers, giving one interface for models, prompts, tools, retrieval and control flow.' },
    { term: 'Chat model', definition: 'A LangChain wrapper (`ChatOpenAI`, `ChatAnthropic`, `ChatGoogleGenerativeAI`...) with a common `invoke/stream/batch` API that returns an `AIMessage`.' },
    { term: 'Message classes', definition: '`SystemMessage`, `HumanMessage`, `AIMessage`, `ToolMessage`: provider-neutral versions of roles.' },
    { term: 'Prompt template', definition: 'A reusable prompt with placeholders (`{topic}`) that produces messages when you fill in variables. `ChatPromptTemplate` is the main one.' },
    { term: 'Output parser', definition: 'A step that turns the model output into something useful: `StrOutputParser` (text), `JsonOutputParser`, `PydanticOutputParser`.' },
    { term: 'Runnable', definition: 'Anything with the standard interface `invoke`, `ainvoke`, `stream`, `batch`. Prompts, models, parsers, retrievers and plain functions can all be runnables.' },
    { term: 'LCEL', definition: 'LangChain Expression Language: composing runnables with the pipe operator, `prompt | model | parser`, into a new runnable.' },
    { term: 'init_chat_model', definition: 'Factory that builds a chat model from a provider + model string, making provider switching a config change.' },
  ],
  concept: {
    analogy:
      'Think of travel adapters. Every country (provider) has a different socket shape: OpenAI wants `messages` with a system role, Anthropic wants a separate `system` field and a required `max_tokens`, Gemini has its own format. LangChain is a **universal adapter plus a power strip**: one plug for your app, sockets for many providers, and the ability to chain devices together. But the electricity still comes from the wall. LangChain does not generate a single token; the provider\'s model does.',
    plain:
      'LangChain gives you a standard way to talk to many models and to snap steps together. You write a prompt template, pick a model, choose a parser, and join them with `|`. The resulting chain can be invoked, streamed, batched, retried, or given a fallback model, all with the same methods. Under the hood each model call is still an ordinary HTTPS request to the provider\'s API.',
    precise:
      'LangChain is split into `langchain-core` (base abstractions: messages, `Runnable`, prompts, parsers, tools), provider packages (`langchain-openai`, `langchain-anthropic`, `langchain-google-genai`...) that implement `BaseChatModel` by calling each official SDK, and `langchain` (higher-level helpers such as `init_chat_model` and `create_agent`, which is built on LangGraph). Every component implements the `Runnable` protocol; `a | b` produces a `RunnableSequence` whose `invoke` passes the output of `a` into `b`, whose `stream` streams through the last streaming-capable step, and whose `batch` runs inputs concurrently. Chat models convert `BaseMessage` lists to the provider\'s wire format and convert responses back into an `AIMessage` with `content`, `tool_calls`, `usage_metadata` and `response_metadata`.',
    internals: [
      {
        heading: '1. The package layout (and why imports look the way they do)',
        body: `| Package | What it contains | Example import |
|---|---|---|
| \`langchain-core\` | Messages, Runnable, prompts, parsers, tools | \`from langchain_core.prompts import ChatPromptTemplate\` |
| \`langchain-openai\` | \`ChatOpenAI\`, \`OpenAIEmbeddings\` (wraps \`openai\` SDK) | \`from langchain_openai import ChatOpenAI\` |
| \`langchain-anthropic\` | \`ChatAnthropic\` (wraps \`anthropic\` SDK) | \`from langchain_anthropic import ChatAnthropic\` |
| \`langchain\` | \`init_chat_model\`, agents, middleware | \`from langchain.chat_models import init_chat_model\` |
| \`langgraph\` | Stateful graphs, checkpointing (Level 7) | \`from langgraph.graph import StateGraph\` |

Install only what you use. Old tutorials importing from \`langchain.llms\` or using \`LLMChain\` are pre-LCEL and deprecated.`,
      },
      {
        heading: '2. What happens on `chain.invoke({"topic": "SSE"})`',
        body: `1. \`ChatPromptTemplate\` fills \`{topic}\` and returns a \`ChatPromptValue\` (a list of messages).
2. \`ChatAnthropic\` converts \`SystemMessage\` → top-level \`system\`, \`HumanMessage\` → \`{"role": "user"}\`, adds \`max_tokens\`, then calls \`anthropic.messages.create(...)\`.
3. The SDK sends \`POST https://api.anthropic.com/v1/messages\`.
4. The JSON response is mapped to an \`AIMessage\`: text in \`content\`, tokens in \`usage_metadata\`, stop reason and model in \`response_metadata\`.
5. \`StrOutputParser\` returns \`message.content\` as a plain string.

Callbacks fire at each step, which is how LangSmith/OpenTelemetry tracing sees the whole chain.`,
      },
      {
        heading: '3. The Runnable interface',
        body: `| Method | Use |
|---|---|
| \`invoke(x)\` / \`ainvoke(x)\` | One input → one output |
| \`stream(x)\` / \`astream(x)\` | Yield chunks as they arrive |
| \`batch([x1, x2])\` | Many inputs concurrently (\`max_concurrency\` in config) |
| \`.with_retry()\` | Retry on exceptions with backoff |
| \`.with_fallbacks([b])\` | Try another runnable if this one fails |
| \`.with_config(tags=..., run_name=...)\` | Attach metadata for tracing |
| \`RunnableParallel\` / \`RunnablePassthrough\` / \`RunnableLambda\` | Fan-out, pass-through, wrap any function |`,
      },
      {
        heading: '4. Convenience vs abstraction cost',
        body: `You gain: provider portability, uniform streaming/batching, retries and fallbacks, tracing hooks, and integrations (retrievers, tools, vector stores). You pay: another dependency with fast-moving APIs, extra layers in stack traces, provider-specific features that arrive later or need \`model_kwargs\`/\`extra_body\`, and the temptation to stop understanding the raw call. The healthy stance: **use LangChain for composition, but always know the HTTP request it makes.**`,
      },
    ],
  },
  animations: [
    {
      title: 'What `prompt | model | parser` does on invoke',
      nodes: [
        { id: 'app', label: 'Your code', sub: 'chain.invoke()', icon: 'code' },
        { id: 'prompt', label: 'ChatPromptTemplate', sub: 'fills {vars}', icon: 'doc' },
        { id: 'model', label: 'ChatAnthropic', sub: 'LangChain wrapper', icon: 'tool' },
        { id: 'sdk', label: 'anthropic SDK', sub: 'POST /v1/messages', icon: 'api' },
        { id: 'llm', label: 'Claude', sub: 'the actual model', icon: 'llm' },
        { id: 'parser', label: 'StrOutputParser', sub: 'AIMessage → str', icon: 'code' },
      ],
      steps: [
        { from: 'app', to: 'prompt', label: '{"topic": "SSE"}', detail: 'The chain receives a dict. The first runnable is the prompt template.' },
        { from: 'prompt', to: 'model', label: '[SystemMessage, HumanMessage]', detail: 'Variables are filled in, producing provider-neutral message objects.' },
        { from: 'model', to: 'sdk', label: 'Convert to Anthropic format', detail: 'The wrapper moves the system message to `system=`, maps HumanMessage to role "user" and adds max_tokens and other settings.' },
        { from: 'sdk', to: 'llm', label: 'HTTPS request', detail: 'A normal API call with your ANTHROPIC_API_KEY. This is the only place tokens are generated.' },
        { from: 'llm', to: 'model', label: 'JSON response', detail: 'Content blocks, stop_reason and usage come back and are mapped into an AIMessage (content, usage_metadata, response_metadata).' },
        { from: 'model', to: 'parser', label: 'AIMessage', detail: 'The output of one runnable becomes the input of the next.' },
        { from: 'parser', to: 'app', label: '"SSE is a simple…"', detail: 'StrOutputParser extracts the text. Swap the model for ChatOpenAI and steps 1, 2, 6, 7 stay identical.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Setup and a first chat model call',
      language: 'python',
      code: `# uv add langchain langchain-openai langchain-anthropic python-dotenv
from dotenv import load_dotenv
from langchain.chat_models import init_chat_model
from langchain_core.messages import HumanMessage, SystemMessage

load_dotenv()  # OPENAI_API_KEY / ANTHROPIC_API_KEY

model = init_chat_model("gpt-4.1-mini", model_provider="openai", temperature=0)
# or: from langchain_openai import ChatOpenAI; model = ChatOpenAI(model="gpt-4.1-mini")

msg = model.invoke([
    SystemMessage("You are a terse networking tutor."),
    HumanMessage("What is SSE in one sentence?"),
])
print(type(msg).__name__)
print(msg.content)
print(msg.usage_metadata)
print(msg.response_metadata.get("finish_reason"), msg.response_metadata.get("model_name"))`,
      explanation:
        '`invoke` returns an `AIMessage`, not a string. `usage_metadata` is normalised across providers (`input_tokens`, `output_tokens`, `total_tokens`), while `response_metadata` keeps provider-specific details such as finish reason and model snapshot. You can also pass plain tuples like `("system", "...")` or a string.',
      output: `AIMessage
SSE is a one-way HTTP streaming format where the server pushes text events to the client.
{'input_tokens': 25, 'output_tokens': 19, 'total_tokens': 44, ...}
stop gpt-4.1-mini-2025-04-14`,
    },
    {
      title: 'Prompt template + model + parser with LCEL (invoke, stream, batch)',
      language: 'python',
      code: `from dotenv import load_dotenv
from langchain.chat_models import init_chat_model
from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate

load_dotenv()

prompt = ChatPromptTemplate.from_messages([
    ("system", "You explain {domain} concepts to beginners in {n} bullet points."),
    ("human", "Explain: {topic}"),
])
model = init_chat_model("claude-sonnet-4-5", model_provider="anthropic", max_tokens=300)
chain = prompt | model | StrOutputParser()

# 1) one call
print(chain.invoke({"domain": "web", "n": 3, "topic": "HTTP caching"}))

# 2) streaming: same chain, chunks of text
for piece in chain.stream({"domain": "web", "n": 3, "topic": "CORS"}):
    print(piece, end="", flush=True)
print()

# 3) batch: concurrent calls
answers = chain.batch(
    [{"domain": "databases", "n": 2, "topic": t} for t in ["indexes", "transactions"]],
    config={"max_concurrency": 2},
)
print(len(answers), "answers")`,
      explanation:
        'The pipe builds a `RunnableSequence`. Because every part implements the Runnable interface, the **same** chain supports `invoke`, `stream` (the parser streams text chunks through) and `batch` (concurrent requests with a concurrency cap). `print(prompt.invoke({...}).to_messages())` shows exactly what will be sent.',
      output: `- HTTP caching stores copies of responses...
- ...
- CORS is a browser rule...
2 answers`,
    },
    {
      title: 'Working across providers: config switch, fallbacks and retries',
      language: 'python',
      code: `import os
from dotenv import load_dotenv
from langchain.chat_models import init_chat_model
from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate

load_dotenv()

PRIMARY = os.getenv("PRIMARY_MODEL", "anthropic:claude-sonnet-4-5")
BACKUP = os.getenv("BACKUP_MODEL", "openai:gpt-4.1-mini")

primary = init_chat_model(PRIMARY, max_tokens=200, timeout=30).with_retry(stop_after_attempt=2)
backup = init_chat_model(BACKUP, max_tokens=200, timeout=30)
model = primary.with_fallbacks([backup])

chain = ChatPromptTemplate.from_template("Give one tip about {thing}.") | model | StrOutputParser()
print(chain.invoke({"thing": "API rate limits"}))

# Inspect what each provider returned
for m in (primary, backup):
    msg = m.invoke("Say hi in 3 words.")
    print(msg.response_metadata.get("model_name") or msg.response_metadata.get("model"), msg.usage_metadata)`,
      explanation:
        'The `"provider:model"` string makes the model a **config value**. `with_retry` retries transient errors; `with_fallbacks` switches to another provider if the primary still fails (outage, rate limit). Note the metadata keys differ per provider (`model_name` vs `model`), a reminder that the abstraction is not perfectly uniform. Prompts that are tuned for one model may need adjusting for another.',
      output: `Respect the Retry-After header and back off exponentially.
claude-sonnet-4-5-20250929 {'input_tokens': 12, 'output_tokens': 8, 'total_tokens': 20}
gpt-4.1-mini-2025-04-14 {'input_tokens': 12, 'output_tokens': 5, 'total_tokens': 17}`,
    },
    {
      title: 'Composing with runnables, and the same thing in raw SDK code',
      language: 'python',
      code: `from dotenv import load_dotenv
from langchain.chat_models import init_chat_model
from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.runnables import RunnableLambda, RunnableParallel, RunnablePassthrough

load_dotenv()
model = init_chat_model("openai:gpt-4.1-mini", temperature=0)
text = StrOutputParser()

summarise = ChatPromptTemplate.from_template("Summarise in one sentence:\\n{doc}") | model | text
keywords = ChatPromptTemplate.from_template("List 3 keywords, comma-separated:\\n{doc}") | model | text

pipeline = (
    {"doc": RunnableLambda(lambda d: d.strip()[:4000])}  # clean + truncate input
    | RunnableParallel(summary=summarise, keywords=keywords, doc=RunnablePassthrough())
    | RunnableLambda(lambda r: {"summary": r["summary"], "keywords": r["keywords"].split(", ")})
)
print(pipeline.invoke("  Server-Sent Events let servers push text updates over HTTP...  "))

# ---- Equivalent raw SDK version ----
from concurrent.futures import ThreadPoolExecutor
from openai import OpenAI
client = OpenAI()

def ask(p: str) -> str:
    r = client.chat.completions.create(model="gpt-4.1-mini", temperature=0,
                                       messages=[{"role": "user", "content": p}])
    return r.choices[0].message.content

doc = "  Server-Sent Events let servers push text updates over HTTP...  ".strip()[:4000]
with ThreadPoolExecutor() as pool:
    s = pool.submit(ask, f"Summarise in one sentence:\\n{doc}")
    k = pool.submit(ask, f"List 3 keywords, comma-separated:\\n{doc}")
print({"summary": s.result(), "keywords": k.result().split(", ")})`,
      explanation:
        'A dict at the start of a pipe is coerced to `RunnableParallel`; `RunnableParallel` runs branches concurrently and returns a dict; `RunnableLambda` wraps any function. The raw version is about the same length and has zero framework magic. LangChain wins once you want streaming, tracing, retries, fallbacks or provider swaps on every step; raw code wins for small, single-provider scripts and for full control.',
      output: `{'summary': 'Server-Sent Events let a server push text updates to clients over a normal HTTP connection.', 'keywords': ['Server-Sent Events', 'HTTP', 'push updates']}
{'summary': 'Server-Sent Events allow servers to push text updates to clients over HTTP.', 'keywords': ['SSE', 'HTTP', 'server push']}`,
    },
  ],
  gotchas: [
    { title: 'Following outdated tutorials', body: '`LLMChain`, `ConversationChain`, `from langchain.llms import OpenAI` and `initialize_agent` are legacy. Use LCEL (`prompt | model | parser`), `init_chat_model`, and LangGraph / `create_agent` for agents.' },
    { title: 'Curly braces in templates', body: 'Templates treat `{x}` as variables. Literal JSON examples in a prompt must be escaped as `{{` and `}}`, otherwise you get a "missing variables" error.' },
    { title: 'Assuming identical behaviour across providers', body: 'The interface is uniform; the models are not. Token limits, tool-calling quality, system prompt handling and metadata keys differ. Re-run your evals after switching.' },
    { title: 'Hidden calls and hidden cost', body: 'Higher-level helpers can make several model calls per invoke. Turn on tracing (LangSmith `LANGSMITH_TRACING=true`) or `set_debug(True)` and count requests and tokens.' },
    { title: 'Debugging through layers', body: 'Errors often surface as wrapped exceptions deep in the stack. Reproduce the same request with the raw SDK to see whether the problem is your prompt, the provider or the wrapper.' },
  ],
  productionReality: `**Typical failures:** version drift between \`langchain-core\` and provider packages (import errors after an upgrade), a provider-specific parameter silently ignored, fallbacks masking a broken primary model for weeks, and unexpected extra calls inside convenience chains.

**How to diagnose:** pin versions with a lockfile (\`uv.lock\`), enable tracing so every run shows its child calls, prompts, tokens and latency, log which model in a fallback chain actually served each request, and keep a raw-SDK reproduction script for any bug you report upstream.`,
  tradeoffs: [
    { option: 'Raw provider SDK', pros: 'Full control, newest features first, fewer dependencies, clear stack traces', cons: 'You hand-roll retries, streaming plumbing, provider switching, tracing', useWhen: 'Small services, single provider, performance-critical paths' },
    { option: 'LangChain (LCEL)', pros: 'Uniform interface, composition, streaming/batch/fallbacks, huge integration catalogue, tracing hooks', cons: 'Abstraction overhead, fast-moving API, lag on new provider features', useWhen: 'Multi-step pipelines, multiple providers, teams standardising on LangGraph' },
    { option: 'Lightweight gateway (e.g. LiteLLM) or Pydantic AI', pros: 'OpenAI-style interface to many models, or type-first agents with less magic', cons: 'Smaller ecosystem for complex orchestration', useWhen: 'You mainly need provider portability or typed outputs' },
  ],
  interview: [
    { level: 'basic', q: 'What problem does LangChain solve?', a: 'It provides a common interface over many model providers plus building blocks (prompts, parsers, tools, retrievers) and a composition model (runnables/LCEL) so you can build multi-step LLM pipelines without rewriting glue for each provider. It also gives streaming, batching, retries, fallbacks and tracing hooks uniformly.' },
    { level: 'basic', q: 'What is a Runnable?', a: 'The core LangChain interface: anything with `invoke`, `ainvoke`, `stream`, `batch` (and async variants). Prompts, chat models, parsers, retrievers, tools and wrapped functions are all runnables, so they can be piped together and every chain automatically supports the same methods.' },
    { level: 'basic', q: 'What does `model.invoke()` return and how do you get token usage?', a: 'An `AIMessage`. Text is in `.content`, tool calls in `.tool_calls`, normalised token counts in `.usage_metadata` (`input_tokens`, `output_tokens`, `total_tokens`) and provider-specific data like finish reason and model name in `.response_metadata`.' },
    { level: 'intermediate', q: 'Walk me through what actually happens when `prompt | ChatOpenAI() | StrOutputParser()` is invoked.', a: 'The prompt template formats variables into messages; `ChatOpenAI` converts them into OpenAI\'s message dicts and calls `client.chat.completions.create` via the official SDK, which makes an HTTPS POST with my key. The JSON response is mapped back into an `AIMessage`; the parser returns `.content`. Callbacks fire around each step, which is what tracing tools record. LangChain itself generates nothing.' },
    { level: 'intermediate', q: 'How do you switch from OpenAI to Anthropic in a LangChain app, and what could break?', a: 'Change the model in config: `init_chat_model("anthropic:claude-sonnet-4-5")` or swap `ChatOpenAI` for `ChatAnthropic`. Code that uses only the common interface keeps working. What can break: prompts tuned for one model, provider-specific params, metadata keys, token limits (Anthropic requires max_tokens, which the wrapper defaults), structured-output and tool-calling behaviour. Re-run evals and compare cost/latency.' },
    { level: 'intermediate', q: 'When would you not use LangChain?', a: 'For a small single-provider service where the raw SDK is just as short; when I need a brand-new provider feature on day one; on latency-critical hot paths where every layer matters; or when the team cannot keep up with version churn. I might still use langchain-core primitives selectively rather than all-or-nothing.' },
    { level: 'intermediate', q: 'How do you run two LLM calls in parallel on the same input in LCEL?', a: 'Use `RunnableParallel(summary=chain_a, keywords=chain_b)` (or a dict literal in the pipe). It runs both branches concurrently with the same input and returns a dict of results. `RunnablePassthrough` lets the original input flow through alongside them.' },
    { level: 'advanced', q: 'A chain using fallbacks has been "working" but quality dropped. What happened and how do you prevent it?', a: 'Likely the primary model has been failing (bad key, deprecated model, quota) and every request silently used the fallback. Log and trace which model served each call, alert when the fallback rate exceeds a threshold, and only fall back on specific transient errors rather than all exceptions (`exceptions_to_handle`).' },
    { level: 'advanced', q: 'Your LangChain app throws a confusing error after upgrading. How do you approach it?', a: 'Check that `langchain`, `langchain-core` and provider packages are on compatible versions (a lockfile prevents drift), read the migration notes, and reproduce the failing call with the raw provider SDK to isolate whether the issue is the wrapper, my code or the provider. Enable `set_debug(True)` or tracing to see the exact inputs at the failing step.' },
    { level: 'advanced', q: 'How does LangChain relate to LangGraph and LangSmith?', a: 'LangChain provides components and runnables; **LangGraph** is a lower-level orchestration runtime for stateful, cyclic workflows and agents (persistence, human-in-the-loop, streaming of steps), and LangChain\'s agent helpers are built on it. **LangSmith** is the tracing/evaluation platform that consumes the callback events from both. Each can be used without the others.' },
  ],
  quiz: [
    { q: 'What generates the tokens when you call `ChatAnthropic().invoke(...)`?', options: ['LangChain\'s internal model', 'Anthropic\'s API, called through the anthropic SDK', 'A local tokenizer', 'LangSmith'], answer: 1, explain: 'LangChain is a wrapper; the provider\'s model generates everything.' },
    { q: 'What does `prompt | model | StrOutputParser()` create?', options: ['A Python list', 'A RunnableSequence', 'An agent', 'A LangGraph graph'], answer: 1, explain: 'The pipe composes runnables into a RunnableSequence with invoke/stream/batch.' },
    { q: 'Where are normalised token counts on an AIMessage?', options: ['.content', '.usage_metadata', '.tool_calls', '.id'], answer: 1, explain: 'usage_metadata has input_tokens, output_tokens and total_tokens.' },
    { q: 'You need literal JSON braces in a ChatPromptTemplate. What do you do?', options: ['Nothing', 'Escape them as {{ and }}', 'Use triple quotes', 'Use a raw string'], answer: 1, explain: 'Single braces are treated as template variables.' },
    { q: 'Which runnable runs several branches concurrently on the same input?', options: ['RunnableLambda', 'RunnablePassthrough', 'RunnableParallel', 'StrOutputParser'], answer: 2, explain: 'RunnableParallel fans out and returns a dict of results.' },
    { q: 'Which is a legitimate downside of LangChain vs raw SDKs?', options: ['It cannot stream', 'It only supports OpenAI', 'Abstraction overhead and lag on new provider features', 'It requires LangSmith'], answer: 2, explain: 'Layers and version churn are the real costs; streaming and many providers are supported.' },
  ],
  cheatsheet: [
    { k: 'Install', v: 'uv add langchain langchain-openai langchain-anthropic' },
    { k: 'Model', v: 'init_chat_model("openai:gpt-4.1-mini") · ChatAnthropic(model=...)' },
    { k: 'Messages', v: 'SystemMessage · HumanMessage · AIMessage · ToolMessage' },
    { k: 'Prompt', v: 'ChatPromptTemplate.from_messages([("system", ...), ("human", "{q}")])' },
    { k: 'Chain', v: 'chain = prompt | model | StrOutputParser()' },
    { k: 'Run', v: 'invoke · stream · batch (+ ainvoke/astream/abatch)' },
    { k: 'Compose', v: 'RunnableParallel · RunnablePassthrough · RunnableLambda' },
    { k: 'Reliability', v: '.with_retry() · .with_fallbacks([backup])' },
    { k: 'Usage', v: 'AIMessage.usage_metadata / .response_metadata' },
    { k: 'Debug', v: 'set_debug(True) · LANGSMITH_TRACING=true' },
    { k: 'Mental model', v: 'LangChain orchestrates; the provider model generates' },
  ],
  commonWrongAnswers: [
    { wrong: '"LangChain is an LLM."', right: 'It is an orchestration library; models come from providers or local runtimes.' },
    { wrong: '"Switching providers in LangChain needs no testing."', right: 'The code may not change, but model behaviour does. Re-run evals.' },
    { wrong: '"Use LLMChain to build chains."', right: 'LLMChain is legacy; use LCEL pipes or LangGraph.' },
  ],
  topicNotes: {
    'Why orchestration libraries exist':
      'Real apps need more than one call: prompts, multiple providers, parsing, tools, retrieval, retries, streaming and tracing. Orchestration libraries give a common interface and reusable building blocks for all of these so you do not rewrite glue code per provider. LangChain abstracts message formats, model clients, prompt formatting, output parsing and composition over the raw SDKs.',
    'Models, templates & output parsers': `A **chat model** takes messages and returns an \`AIMessage\`; a **prompt template** turns variables into messages; an **output parser** turns the message into text, JSON or a typed object. Model configuration (temperature, max_tokens, timeout) is set on the model.

\`\`\`python
prompt = ChatPromptTemplate.from_messages([("system", "Be brief."), ("human", "{q}")])
chain = prompt | ChatOpenAI(model="gpt-4.1-mini", temperature=0) | StrOutputParser()
\`\`\``,
    'Working across providers':
      'Provider packages (`langchain-openai`, `langchain-anthropic`, `langchain-google-genai`) implement the same chat-model interface on top of each official SDK, and `init_chat_model("provider:model")` makes the choice a config value. Keep in mind what each wrapper really sends: Anthropic gets a top-level system and required max_tokens, OpenAI gets role-based messages. Behaviour, limits and metadata still differ, so evaluate per provider.',
    'Composing pipelines with runnables':
      'Every component is a Runnable with `invoke/stream/batch`. Compose them with `|` into a `RunnableSequence`, fan out with `RunnableParallel`, pass inputs along with `RunnablePassthrough` and wrap custom code with `RunnableLambda`. The composed chain automatically supports streaming, batching, retries and fallbacks.',
    'Raw SDK vs LangChain':
      'For a single call the raw SDK is just as short and has no hidden layers. LangChain pays off when you combine several steps, providers, streaming, retries, fallbacks and tracing. Write a feature both ways once: it shows exactly what the abstraction buys you and what it hides.',
    'LangChain is a layer, not the model':
      'LangChain never generates tokens; every `invoke` becomes an ordinary HTTPS call to a provider (or local runtime like Ollama). Quality, latency, cost and context limits are properties of the model, not the framework. When debugging, always be able to name the exact API request a chain step makes.',
  },
  videos: [
    { id: 'nlz9j-r0U9U', topic: 'Why orchestration libraries exist', note: 'Why LangChain exists and what problems it solves.' },
    { id: '-xSJA8-o6Eg', topic: 'Why orchestration libraries exist', note: 'Overview of LangChain components: models, prompts, chains, memory, indexes, agents.' },
    { id: 'HdcLE8JuMrA', topic: 'Working across providers', note: 'Using chat models from several providers through the same LangChain interface.' },
    { id: '3TGqlQxpuU0', topic: 'Models, templates & output parsers', note: 'Prompt templates and message types in LangChain.' },
    { id: 'Op6PbJZ5b2Q', topic: 'Models, templates & output parsers', note: 'String, JSON, structured and Pydantic output parsers.' },
    { id: '5hjrPILA3-8', topic: 'Composing pipelines with runnables', note: 'Sequential, parallel and conditional chains.' },
    { id: 'u3b-W1NgYa4', topic: 'Composing pipelines with runnables', note: 'Why runnables exist and how the common interface works.' },
    { id: '47nc0n-e4_w', topic: 'Composing pipelines with runnables', note: 'RunnableSequence, Parallel, Passthrough, Lambda and Branch.' },
  ],
  practice: {
    title: 'One pipeline, two providers, two implementations',
    steps: [
      'Build `prompt | model | StrOutputParser()` that turns a product description into a tagline.',
      'Run it on OpenAI and Anthropic via `init_chat_model` by changing only an env var; log `usage_metadata` and model names.',
      'Extend it with `RunnableParallel` to produce a tagline, three keywords and a one-line summary at once.',
      'Add `.with_retry()` and a fallback model, and log which model served each request.',
      'Re-implement the same pipeline with the raw OpenAI SDK and write down three things LangChain gave you and one thing it hid.',
    ],
    stretch: ['Enable LangSmith tracing and inspect the child runs, latency and tokens of the parallel chain.'],
  },
};
