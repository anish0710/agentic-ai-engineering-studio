export default {
  summary:
    'Make your first real calls to the OpenAI and Anthropic APIs, learn the message/role format, read the full response object (stop reasons, token usage, ids), keep conversation history yourself because the API forgets everything, and handle API keys safely.',
  difficulty: 'beginner',
  estMinutes: 90,
  whyInterviewersAsk: [
    'Every LLM feature starts with a correct API call; interviewers check you know messages, roles and response fields rather than "prompt in, string out".',
    '"How does ChatGPT remember what I said?" is a classic probe for whether you understand that the model API is stateless.',
    'Token usage drives cost and latency, so reading `usage` is a basic production skill.',
    'Leaked provider keys in front-end code or git are among the most common real-world security incidents in AI apps.',
  ],
  keyTerms: [
    { term: 'Message', definition: 'One turn in a conversation: a `role` (system/developer, user, assistant, tool) plus `content`.' },
    { term: 'System / developer instruction', definition: 'High-priority text that sets behaviour for the whole conversation ("You are a terse SQL tutor"). OpenAI calls the newest form "developer" or `instructions`; Anthropic uses a top-level `system` parameter.' },
    { term: 'Stateless API', definition: 'The server keeps no memory between requests. Each call must contain everything the model should see.' },
    { term: 'Context window', definition: 'The maximum number of tokens (input + output) a model can handle in a single request.' },
    { term: 'Stop reason / finish reason', definition: 'Why generation ended: natural end (`stop` / `end_turn`), hit the token limit (`length` / `max_tokens`), a stop sequence, or a tool call.' },
    { term: 'Usage metadata', definition: 'Token counts returned with every response (input, output, sometimes cached and reasoning tokens). This is what you are billed for.' },
    { term: 'Application state', definition: 'Everything your app stores: users, full chat logs, preferences, database rows. Only part of it is ever sent to the model.' },
    { term: 'Secret manager', definition: 'A service (AWS Secrets Manager, GCP Secret Manager, Vault, Doppler) that stores credentials encrypted and injects them at runtime.' },
  ],
  concept: {
    analogy:
      'Imagine phoning a brilliant consultant who has **total amnesia**. Every call, they remember nothing. So before each question you read them the whole case file: who they are supposed to be (system instruction), everything said so far (history), and the new question. They answer, and you write that answer into your file for next time. The consultant charges per word read **and** per word spoken (tokens), and hands you a receipt (usage) with every answer.',
    plain:
      'An LLM API call is just an HTTPS POST. You send a model name, a list of messages and some settings. You get back a JSON object containing the generated message, **why** it stopped, and **how many tokens** it used. The API does not remember the previous call, so "chat" is something *your code* builds by appending every turn to a list and sending the list again.',
    precise:
      'A chat-style request is `f(model, messages[], params) → response`. `messages` is an ordered list of `{role, content}` items; the provider renders them into one token sequence using the model\'s chat template, and the model generates continuation tokens until it emits an end-of-turn token, hits `max_tokens`, matches a stop sequence, or decides to call a tool. The response includes an `id`, the `model` actually used, the output message(s), a stop/finish reason and `usage` token counts. Server-side conversation features (OpenAI Responses `previous_response_id`, Conversations API) are conveniences that store history *for* you; the model itself is still stateless.',
    internals: [
      {
        heading: '1. The same call in two SDKs',
        body: `| Concept | OpenAI (Chat Completions) | OpenAI (Responses) | Anthropic (Messages) |
|---|---|---|---|
| Endpoint | \`client.chat.completions.create\` | \`client.responses.create\` | \`client.messages.create\` |
| System prompt | \`{"role": "system"}\` / \`"developer"\` message | \`instructions=\` | top-level \`system=\` |
| Input | \`messages=[...]\` | \`input=\` (string or list) | \`messages=[...]\` (user/assistant only) |
| Text out | \`choices[0].message.content\` | \`output_text\` | \`content[0].text\` |
| Stop reason | \`choices[0].finish_reason\` | \`status\` / \`incomplete_details\` | \`stop_reason\` |
| Usage | \`usage.prompt_tokens\`, \`completion_tokens\` | \`usage.input_tokens\`, \`output_tokens\` | \`usage.input_tokens\`, \`output_tokens\` |
| Max output | \`max_completion_tokens\` (optional) | \`max_output_tokens\` (optional) | \`max_tokens\` (**required**) |`,
      },
      {
        heading: '2. What "the model sees" is one long token sequence',
        body: `The provider flattens your messages into something like:

\`\`\`text
<|system|>You are a terse SQL tutor.<|end|>
<|user|>What is a JOIN?<|end|>
<|assistant|>It combines rows from two tables...<|end|>
<|user|>Give an example.<|end|>
<|assistant|>
\`\`\`

The model predicts tokens after the last \`<|assistant|>\` marker. Roles are just structure inside that sequence, which is why the whole history counts as **input tokens on every call**: turn 20 re-sends turns 1–19.`,
      },
      {
        heading: '3. Stop reasons you must handle',
        body: `| Meaning | OpenAI chat | Anthropic | What to do |
|---|---|---|---|
| Finished normally | \`stop\` | \`end_turn\` | Use the answer |
| Ran out of output budget | \`length\` | \`max_tokens\` | Answer is **truncated**: raise the limit, ask for shorter output, or continue |
| Hit a stop sequence | \`stop\` | \`stop_sequence\` | Expected if you set one |
| Wants a tool | \`tool_calls\` | \`tool_use\` | Run the tool loop (M2.5) |
| Blocked | \`content_filter\` | \`refusal\` | Show a safe fallback, log it |`,
      },
      {
        heading: '4. Keys: where they live',
        body: `Locally: a \`.env\` file listed in \`.gitignore\`, loaded with \`python-dotenv\`. In CI and production: environment variables injected from a **secret manager**, never baked into Docker images. Browsers and mobile apps must **never** hold a provider key; they call *your* backend, which authenticates the user, applies rate limits and then calls the provider. Both SDKs read \`OPENAI_API_KEY\` / \`ANTHROPIC_API_KEY\` from the environment automatically.`,
      },
    ],
  },
  animations: [
    {
      title: 'A multi-turn chat with a stateless API',
      nodes: [
        { id: 'user', label: 'User', icon: 'user' },
        { id: 'app', label: 'Your backend', sub: 'holds the key', icon: 'server' },
        { id: 'store', label: 'History store', sub: 'DB / memory', icon: 'db' },
        { id: 'llm', label: 'LLM API', sub: 'stateless', icon: 'llm' },
      ],
      steps: [
        { from: 'user', to: 'app', label: '"Give an example."', detail: 'The user sends only the new message. On its own it is meaningless: an example of what?' },
        { from: 'app', to: 'store', label: 'Load conversation 42', detail: 'The backend loads the stored turns for this conversation: system prompt, "What is a JOIN?", and the earlier answer.' },
        { from: 'app', to: 'app', label: 'Build messages[]', detail: 'Append the new user message to the history. Optionally trim old turns so it fits the context window and budget.' },
        { from: 'app', to: 'llm', label: 'POST model + messages + max_tokens', detail: 'The FULL list is sent. The API key goes in a header from an environment variable; the browser never sees it.' },
        { from: 'llm', to: 'llm', label: 'Render & generate', detail: 'The provider renders messages into one token sequence and generates until end-of-turn or the token limit.' },
        { from: 'llm', to: 'app', label: 'message + stop_reason + usage', detail: 'Response: the assistant text, why it stopped (end_turn / max_tokens), input/output token counts and a request id.' },
        { from: 'app', to: 'store', label: 'Save assistant turn + usage', detail: 'Append the reply so the next call includes it, and record tokens/cost/latency for monitoring.' },
        { from: 'app', to: 'user', label: 'Show answer', detail: 'Only the text goes back to the user; metadata stays server-side.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Setup: project, SDKs and a safe .env',
      language: 'bash',
      code: `uv init llm-basics && cd llm-basics
uv add openai anthropic python-dotenv

# .env  (never commit this file)
echo 'OPENAI_API_KEY=sk-...' >> .env
echo 'ANTHROPIC_API_KEY=sk-ant-...' >> .env
echo '.env' >> .gitignore

# Optional: scan the repo for accidentally committed secrets
gitleaks detect --source .`,
      explanation:
        'Keys live in `.env` locally, which is git-ignored. Both SDKs read `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` from the environment, so your code never contains the literal key. In production the same variables are injected by your platform or secret manager.',
    },
    {
      title: 'First call with both SDKs, inspecting the full response',
      language: 'python',
      code: `import os
from dotenv import load_dotenv
from openai import OpenAI
from anthropic import Anthropic

load_dotenv()  # puts .env values into os.environ

OPENAI_MODEL = os.getenv("OPENAI_MODEL", "gpt-4.1-mini")
CLAUDE_MODEL = os.getenv("CLAUDE_MODEL", "claude-sonnet-4-5")

# ---- OpenAI Chat Completions ----
oai = OpenAI()  # reads OPENAI_API_KEY
r = oai.chat.completions.create(
    model=OPENAI_MODEL,
    messages=[
        {"role": "system", "content": "You are a terse SQL tutor."},
        {"role": "user", "content": "What is a JOIN? One sentence."},
    ],
    max_completion_tokens=100,
)
choice = r.choices[0]
print("id:", r.id, "| model:", r.model)
print("text:", choice.message.content)
print("finish_reason:", choice.finish_reason)
print("usage:", r.usage.prompt_tokens, "in /", r.usage.completion_tokens, "out")

# ---- Anthropic Messages ----
claude = Anthropic()  # reads ANTHROPIC_API_KEY
m = claude.messages.create(
    model=CLAUDE_MODEL,
    max_tokens=100,                       # required by Anthropic
    system="You are a terse SQL tutor.",  # system is top-level, not a message
    messages=[{"role": "user", "content": "What is a JOIN? One sentence."}],
)
print("id:", m.id, "| model:", m.model)
print("text:", m.content[0].text)
print("stop_reason:", m.stop_reason)
print("usage:", m.usage.input_tokens, "in /", m.usage.output_tokens, "out")

# Dump everything once to see what you are ignoring
print(r.model_dump_json(indent=2)[:600])`,
      explanation:
        'Both SDKs return **Pydantic objects**, not strings. Get used to reading `id` (quote it in support tickets), `model` (the exact snapshot that served you), the stop reason and `usage`. `model_dump_json()` prints the whole object, including fields such as `usage.prompt_tokens_details.cached_tokens` and `system_fingerprint`.',
      output: `id: chatcmpl-B9x... | model: gpt-4.1-mini-2025-04-14
text: A JOIN combines rows from two or more tables based on a related column.
finish_reason: stop
usage: 27 in / 16 out
id: msg_01H... | model: claude-sonnet-4-5-20250929
text: A JOIN combines rows from two tables based on a matching column.
stop_reason: end_turn
usage: 22 in / 17 out`,
    },
    {
      title: 'A terminal chatbot that keeps history explicitly',
      language: 'python',
      code: `from dotenv import load_dotenv
from anthropic import Anthropic

load_dotenv()
client = Anthropic()
SYSTEM = "You are a friendly Python tutor. Keep answers under 80 words."
MAX_TURNS = 20  # keep the last N messages so input tokens do not grow forever

history: list[dict] = []
total_in = total_out = 0

while True:
    user = input("you> ").strip()
    if user in {"exit", "quit"}:
        break
    history.append({"role": "user", "content": user})

    resp = client.messages.create(
        model="claude-sonnet-4-5",
        max_tokens=400,
        system=SYSTEM,
        messages=history[-MAX_TURNS:],  # the model only sees what we send
    )
    text = "".join(b.text for b in resp.content if b.type == "text")
    history.append({"role": "assistant", "content": text})

    total_in += resp.usage.input_tokens
    total_out += resp.usage.output_tokens
    note = " [TRUNCATED]" if resp.stop_reason == "max_tokens" else ""
    print(f"bot> {text}{note}")
    print(f"     (turn in={resp.usage.input_tokens}, session in={total_in} out={total_out})")`,
      explanation:
        'The "memory" is the `history` list. Delete it and the bot forgets everything. Watch `input_tokens` climb each turn: you are re-sending the whole conversation. `history[-MAX_TURNS:]` is the simplest trimming strategy (make sure the window starts on a `user` message for Anthropic); later modules cover summarisation and retrieval-based memory.',
      output: `you> My name is Asha.
bot> Nice to meet you, Asha! What would you like to learn in Python today?
     (turn in=38, session in=38 out=19)
you> What is my name?
bot> Your name is Asha.
     (turn in=66, session in=104 out=26)`,
    },
    {
      title: 'Proving statelessness (and the Responses API shortcut)',
      language: 'python',
      code: `from dotenv import load_dotenv
from openai import OpenAI

load_dotenv()
client = OpenAI()

a = client.responses.create(model="gpt-4.1-mini", input="Remember: my code word is PELICAN.")
b = client.responses.create(model="gpt-4.1-mini", input="What is my code word?")
print("independent call:", b.output_text)

# Server-side convenience: OpenAI stores the prior turn and prepends it for you.
c = client.responses.create(
    model="gpt-4.1-mini",
    input="What is my code word?",
    previous_response_id=a.id,
)
print("chained call:", c.output_text)
print("input tokens still include history:", c.usage.input_tokens)`,
      explanation:
        'Call **b** has no idea about call **a**. Call **c** works only because OpenAI stored response `a` and re-inserted it. You are still billed for those history tokens, and the model is still stateless; the *platform* is doing the bookkeeping you would otherwise do in your own database.',
      output: `independent call: I don't have any record of a code word. Could you tell me?
chained call: Your code word is PELICAN.
input tokens still include history: 41`,
    },
  ],
  gotchas: [
    { title: 'Ignoring the stop reason', body: 'A `length` / `max_tokens` stop means the answer was cut off mid-sentence (or mid-JSON). If you never check it, users see truncated answers and parsers fail randomly.' },
    { title: 'Assuming the model remembers', body: 'If a follow-up "forgets" earlier facts, check what you actually sent. Trimming, a missing `append`, or a new conversation id are the usual culprits, not the model.' },
    { title: 'Provider message-format differences', body: 'Anthropic rejects a `system` role inside `messages` (use the top-level `system=`) and requires `max_tokens`. OpenAI reasoning models ignore or reject some params such as `temperature`. Read the error message: these are 400s, not outages.' },
    { title: 'Keys in front-end code', body: 'Anything shipped to a browser (including `NEXT_PUBLIC_*` / `VITE_*` env vars) is public. Keep provider keys server-side and give the browser a short-lived session with your own backend.' },
    { title: 'Unbounded history', body: 'Re-sending the whole conversation makes each turn slower and pricier, and eventually exceeds the context window with a 400 error. Cap, trim or summarise.' },
  ],
  productionReality: `**Typical failures:** 401 after a key rotation, 400 "context length exceeded" on long chats, truncated answers from a low \`max_tokens\`, surprise bills because history grows quadratically in total tokens, and a leaked key found by a scanner minutes after a public git push.

**How to diagnose:** log for every call the request id, model, input/output tokens, stop reason, latency and conversation id (not the raw key, and be careful with user content/PII). Alert on spikes in \`max_tokens\` stops and on per-user token spend. Set spend limits and per-project keys in the provider console so one leaked key has a small blast radius.`,
  tradeoffs: [
    { option: 'Client-side history (you send messages[])', pros: 'Portable across providers, full control over trimming and privacy', cons: 'You store and re-send everything', useWhen: 'Default; required for multi-provider apps' },
    { option: 'Provider-stored state (Responses previous_response_id / Conversations)', pros: 'Less code, works with hosted tools and reasoning items', cons: 'Vendor lock-in, data retention on provider side, still billed for history', useWhen: 'OpenAI-only apps that want built-in tools quickly' },
    { option: 'Framework memory (LangGraph checkpointer)', pros: 'Persistence per thread, resumable flows', cons: 'Another abstraction to learn and debug', useWhen: 'Multi-step agents and workflows (Level 7)' },
  ],
  interview: [
    { level: 'basic', q: 'What does a chat completion request contain and what comes back?', a: 'Request: model name, an ordered list of messages with roles (system/developer, user, assistant, tool), and parameters such as max output tokens, temperature and tools. Response: an id, the model snapshot used, the assistant message, a finish/stop reason, and token usage. I treat it as a structured object, not a string.' },
    { level: 'basic', q: 'How does a chatbot "remember" earlier messages if the API is stateless?', a: 'The application stores the conversation and re-sends the relevant history with every request. The model only knows what is in the current request. Server-side features like OpenAI `previous_response_id` just do that bookkeeping on the provider side; tokens for the history are still processed and billed.' },
    { level: 'basic', q: 'What is the difference between the system message and a user message?', a: 'The system (or developer) instruction sets persistent behaviour and has higher priority in the model\'s instruction hierarchy; user messages are the end-user\'s turns. In Anthropic it is a separate `system` parameter; in OpenAI it is a system/developer message or `instructions`. It is still just tokens in the context, so it is guidance, not a security boundary.' },
    { level: 'intermediate', q: 'Your users report answers that end mid-sentence. How do you debug it?', a: 'Check the stop reason in logs. If it is `length` / `max_tokens`, the output budget is too small for the requested format, so raise the limit, ask for more concise output, or continue generation in another call. For reasoning models, hidden reasoning tokens count against the output budget too. If the stop reason is normal, look at streaming/rendering code dropping the last chunk.' },
    { level: 'intermediate', q: 'Explain application state vs model context with an example.', a: 'Application state is everything the app knows: the user profile, all 300 past messages, their orders in Postgres. Model context is what is in *this* request: maybe the system prompt, the last 10 turns, and the one order they are asking about. Deciding what to move from state into context, under a token budget, is a core design job, and it is also a privacy control.' },
    { level: 'intermediate', q: 'How do you manage API keys across local dev, CI and production?', a: 'Local: `.env` that is git-ignored, loaded by python-dotenv. CI: encrypted repository/environment secrets. Production: a secret manager injects env vars at runtime; keys are never baked into images or front-end bundles. Use separate keys per environment and service, least-privilege project keys, spend limits, rotation, and secret scanning (gitleaks / GitHub push protection).' },
    { level: 'intermediate', q: 'Why does the cost of a long conversation grow faster than linearly?', a: 'Every turn re-sends all previous turns as input. If each turn adds k tokens, turn n costs about n·k input tokens, so total input over n turns is about k·n²/2. Mitigations: trimming, summarising older turns, prompt caching of the stable prefix, and moving facts into retrieval instead of raw history.' },
    { level: 'advanced', q: 'A front-end developer wants to call OpenAI directly from React to save a backend hop. What do you say?', a: 'No for a long-lived key: it would be visible in the bundle or network tab and anyone could spend on our account. Put a thin backend in front that authenticates users, enforces rate limits and quotas, logs usage and holds the key. If ultra-low latency is required (e.g. realtime voice), use provider-issued **ephemeral** client tokens minted by our backend, scoped and short-lived.' },
    { level: 'advanced', q: 'What would you log for every LLM call, and what would you avoid logging?', a: 'Log request id, conversation/user id, model snapshot, parameters, input/output/cached token counts, stop reason, latency (TTFT and total), retries, estimated cost and error type. Avoid logging keys and be deliberate about prompts/outputs because they may contain PII; redact or sample them and respect retention policies.' },
    { level: 'advanced', q: 'You switch from one model snapshot to a newer one and the same prompt behaves differently. How do you manage that?', a: 'Pin explicit snapshot names in config instead of moving aliases, record `response.model` in logs, and run a regression eval set before switching. Roll out gradually behind a flag and compare quality, latency, token usage and cost. Treat a model upgrade like a dependency upgrade.' },
  ],
  quiz: [
    { q: 'Where does the system prompt go in an Anthropic Messages API call?', options: ['A message with role "system"', 'The top-level `system` parameter', 'The first assistant message', 'An HTTP header'], answer: 1, explain: 'Anthropic takes `system=` as a separate parameter; `messages` contains only user and assistant turns.' },
    { q: 'An OpenAI response has finish_reason "length". What happened?', options: ['The model finished normally', 'A tool call was requested', 'Output hit the max token limit and is truncated', 'The content was filtered'], answer: 2, explain: '"length" means the output budget ran out, so the text is incomplete.' },
    { q: 'You send turn 10 of a chat. What do input tokens include?', options: ['Only the new user message', 'The new message plus everything you included from earlier turns', 'Only the system prompt', 'Whatever the model remembers from earlier calls'], answer: 1, explain: 'The model sees exactly what you send, so the re-sent history is counted (and billed) as input.' },
    { q: 'Which is the safest place for a production OpenAI key?', options: ['A VITE_ environment variable in the React app', 'Hard-coded in a private repo', 'A secret manager injecting env vars into the backend', 'The URL query string'], answer: 2, explain: 'Front-end env vars are public and hard-coded keys leak via git. Inject from a secret manager at runtime.' },
    { q: 'What is the best description of "application state" vs "model context"?', options: ['They are the same thing', 'Context is what is sent in this request; state is everything the app stores', 'State lives inside the model weights', 'Context is stored by the provider forever'], answer: 1, explain: 'Your app decides which parts of its state go into each request\'s context.' },
    { q: 'Why log `response.model` rather than just the model you requested?', options: ['It is required by the API', 'Aliases resolve to specific snapshots, which you need for debugging behaviour changes', 'It reduces token usage', 'It contains the API key'], answer: 1, explain: 'An alias like gpt-4.1-mini resolves to a dated snapshot; knowing which one served a request explains drift.' },
  ],
  cheatsheet: [
    { k: 'OpenAI chat', v: 'client.chat.completions.create(model, messages) → choices[0].message.content' },
    { k: 'OpenAI Responses', v: 'client.responses.create(model, input, instructions) → output_text' },
    { k: 'Anthropic', v: 'client.messages.create(model, max_tokens, system, messages) → content[0].text' },
    { k: 'Roles', v: 'system/developer · user · assistant · tool' },
    { k: 'Stop reasons', v: 'stop/end_turn ok · length/max_tokens truncated · tool_calls/tool_use' },
    { k: 'Usage', v: 'OpenAI chat: prompt_tokens/completion_tokens · Anthropic & Responses: input_tokens/output_tokens' },
    { k: 'Stateless', v: 'Re-send history every call; total input grows ~n² over a chat' },
    { k: 'Keys', v: '.env + .gitignore locally, secret manager in prod, never in the browser' },
    { k: 'Debug dump', v: 'print(resp.model_dump_json(indent=2))' },
    { k: 'Pin models', v: 'Use dated snapshots in config; log resp.model and resp.id' },
  ],
  commonWrongAnswers: [
    { wrong: '"The API remembers the conversation through a session."', right: 'The model is stateless; your app (or an optional provider feature) re-sends history each call.' },
    { wrong: '"The system prompt is a secure place for secrets."', right: 'It is just context and can be leaked by prompt injection. Never put secrets there.' },
    { wrong: '"Cost depends only on the length of the answer."', right: 'Input tokens (including re-sent history and system prompt) are billed too, and often dominate.' },
  ],
  topicNotes: {
    'Messages, roles & usage metadata': `A request is a list of messages with roles: **system/developer** (behaviour), **user** (end-user input), **assistant** (previous model replies) and **tool** (tool results). The response returns the new assistant message plus a stop reason and \`usage\` token counts.

\`\`\`python
r = client.chat.completions.create(model="gpt-4.1-mini", messages=[
    {"role": "system", "content": "Be terse."},
    {"role": "user", "content": "Define latency."}])
print(r.choices[0].message.content, r.choices[0].finish_reason, r.usage.total_tokens)
\`\`\``,
    'APIs are stateless':
      'Each request is independent: the model only sees the messages in that request. To build a chat, append every user and assistant turn to a list and send the list each time. Provider features like OpenAI `previous_response_id` store the history for you, but the tokens are still processed and billed.',
    'Application state vs model context':
      '**Application state** is everything your app keeps (users, full chat logs, database rows). **Model context** is the subset you put into this specific request. Choosing what goes into context, under a token budget and with privacy in mind, is a deliberate design decision, not something the model does for you.',
    'Managing API keys safely': `Load keys from environment variables (\`.env\` + python-dotenv locally, a secret manager in production). Never commit them, never put them in URLs or system prompts, and never ship them to browsers or mobile apps: route calls through your backend. Use per-environment keys, spend limits and secret scanning.

\`\`\`python
from dotenv import load_dotenv; load_dotenv()
from openai import OpenAI
client = OpenAI()  # reads OPENAI_API_KEY from the environment
\`\`\``,
    'Inspecting the full response object':
      'Responses are typed objects with an `id`, the resolved `model` snapshot, the output, a stop reason and detailed `usage` (including cached and reasoning tokens where supported). Print `resp.model_dump_json(indent=2)` once for each provider and log the important fields on every call; they are your main debugging and cost signals.',
  },
  videos: [
    { id: 'HdcLE8JuMrA', topic: 'Messages, roles & usage metadata', note: 'Calling chat models from several providers with API keys loaded from a .env file.' },
    { id: 'DcPKJrOF9Wo', topic: 'APIs are stateless', note: 'Why LLMs have no memory and how applications make them appear to remember.' },
    { id: 'mpifjVPXPdE', topic: 'Inspecting the full response object', note: 'How tokens are counted and why usage metadata matters for cost.' },
  ],
  practice: {
    title: 'Two-provider terminal chat with a usage meter',
    steps: [
      'Create a uv project with `openai`, `anthropic` and `python-dotenv`; put keys in a git-ignored `.env`.',
      'Write a `chat(provider, history)` function that calls either SDK and returns `(text, stop_reason, input_tokens, output_tokens)`.',
      'Build a REPL that keeps history in a list, prints per-turn and session token counts, and flags truncated answers.',
      'Add a `/forget` command that clears history and show the bot no longer knows your name.',
      'Add a `/budget` cap: trim old turns once session input exceeds N tokens.',
    ],
    stretch: ['Persist conversations to SQLite keyed by conversation id so the chat survives restarts.', 'Estimate cost per turn from a small price table in config.'],
  },
};
