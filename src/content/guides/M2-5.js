export default {
  summary:
    'Let the model call your code: define tools with names, descriptions and JSON-Schema parameters, run the full loop (model requests a tool → your app executes it → result goes back with the right tool-call id → model answers), handle parallel and dependent calls, and survive tool failures and malformed arguments, with raw OpenAI/Anthropic APIs and with LangChain.',
  difficulty: 'intermediate',
  estMinutes: 120,
  whyInterviewersAsk: [
    'Tool calling is the mechanism behind agents, MCP, RAG-as-a-tool and every "AI that does things" product.',
    '"Does the model execute the function?" instantly separates people who have built this from people who have only read about it.',
    'Getting tool-call ids and message ordering wrong causes the most common 400 errors in agent code.',
    'Failure handling (bad arguments, timeouts, tool exceptions) shows production maturity.',
  ],
  keyTerms: [
    { term: 'Tool / function', definition: 'A capability you describe to the model with a name, a description and a parameter schema. The model can ask for it; your code runs it.' },
    { term: 'Tool call', definition: 'A structured request from the model: tool name, JSON arguments and a unique id.' },
    { term: 'Tool-call id', definition: 'Identifier (`call_...` in OpenAI, `toolu_...` in Anthropic) that links each result back to the exact request.' },
    { term: 'Tool result', definition: 'The output of executing the tool, sent back as a `role: "tool"` message (OpenAI) or a `tool_result` content block (Anthropic).' },
    { term: 'tool_choice', definition: 'Controls whether the model may (`auto`), must (`required` / `any`), must use a specific tool, or must not (`none`) call tools.' },
    { term: 'Parallel tool calls', definition: 'Several tool calls in one model response, e.g. weather for three cities. You may execute them concurrently and must return a result for each.' },
    { term: 'Tool loop', definition: 'Repeat: call model → if it requested tools, execute and append results → call model again, until it produces a final answer or hits a step limit.' },
    { term: 'bind_tools', definition: 'LangChain method that attaches tool schemas to a chat model so its `AIMessage.tool_calls` can be populated.' },
  ],
  concept: {
    analogy:
      'A head chef (the model) and kitchen staff (your code). The chef cannot leave the pass, so they shout orders on tickets: "Ticket #7: fetch 2 kg tomatoes from storage." Staff do the work and pin the result to **the same ticket number**: "#7: only 1 kg left." The chef reads it and decides what to cook. The chef **chooses** the action and fills in the details; the staff **execute** it, and they should refuse an order like "throw all the knives out of the window."',
    plain:
      'You tell the model which tools exist and what arguments they take. When a question needs one ("weather in Pune?"), the model replies not with text but with a structured request: call `get_weather` with `{"city": "Pune"}`. Your program runs the real function, sends the result back tagged with the request\'s id, and calls the model again. Now it can answer using real data. The model never runs code or touches your systems directly.',
    precise:
      'Tool definitions are serialised into the model\'s context (name, description, JSON Schema). A tool-capable model is trained to emit special tokens that the provider parses into structured tool calls; the response then has `finish_reason: "tool_calls"` (OpenAI) or `stop_reason: "tool_use"` (Anthropic). The client must append the assistant message containing the calls **unchanged**, then one result per call referencing its id (`tool_call_id` / `tool_use_id`), and call the model again with the same tools. The loop continues until a turn has no tool calls. Because the model is stateless, the whole sequence (assistant tool calls + tool results) must remain in the message history for later turns to be valid.',
    internals: [
      {
        heading: '1. The same loop in both APIs',
        body: `| Step | OpenAI Chat Completions | Anthropic Messages |
|---|---|---|
| Define | \`tools=[{"type":"function","function":{name, description, parameters}}]\` | \`tools=[{name, description, input_schema}]\` |
| Model asks | \`message.tool_calls[i].function.name / .arguments\` (JSON **string**) | content block \`{"type":"tool_use", id, name, input}\` (dict) |
| Signal | \`finish_reason == "tool_calls"\` | \`stop_reason == "tool_use"\` |
| Return result | \`{"role":"tool","tool_call_id": id, "content": "..."}\` per call | one user message with \`[{"type":"tool_result","tool_use_id": id, "content": "...", "is_error": bool}]\` |
| Force/disable | \`tool_choice="auto" / "required" / "none" / {"type":"function", ...}\` | \`tool_choice={"type":"auto" / "any" / "tool" / "none"}\` |`,
      },
      {
        heading: '2. Message ordering rules (the source of most 400 errors)',
        body: `\`\`\`text
user:       "Weather in Pune and Delhi?"
assistant:  tool_calls=[call_A get_weather(Pune), call_B get_weather(Delhi)]
tool:       tool_call_id=call_A  "31°C sunny"
tool:       tool_call_id=call_B  "24°C haze"
assistant:  "Pune is 31°C and sunny; Delhi is 24°C with haze."
\`\`\`

- The assistant message with tool calls must be appended **before** the results.
- **Every** tool call needs exactly one result, even if the tool failed (return the error as the result).
- Anthropic: all \`tool_result\` blocks for a turn go in **one** user message, before any extra text.`,
      },
      {
        heading: '3. Sequential, parallel and dependent calls',
        body: `- **Parallel**: several calls in one turn; independent, so run them concurrently (\`asyncio.gather\`) and return all results together. OpenAI \`parallel_tool_calls=False\` or Anthropic \`disable_parallel_tool_use\` turns it off.
- **Repeated**: the same tool several times with different args (three cities). Ids keep them apart.
- **Dependent/sequential**: result of call 1 decides call 2 (\`find_order\` → \`get_shipment(order_id)\`). This happens naturally across loop iterations; the model sees result 1 before choosing call 2.
- **Step limit**: always cap iterations (e.g. 8) so a confused model cannot loop forever.`,
      },
      {
        heading: '4. Failure handling inside the loop',
        body: `| Failure | Handle by |
|---|---|
| Unknown tool name | Return an error result: "Unknown tool X. Available: ..." |
| Malformed / invalid JSON args | Validate with Pydantic; return the validation error as the result so the model can fix it |
| Tool raises / times out | Catch, return a short error (\`is_error: true\` in Anthropic), maybe retry transient errors in code |
| Dangerous action | Do not execute; require confirmation or deny (M2.6) |
| Loop never ends | Max-steps guard, then a graceful final answer |`,
      },
    ],
  },
  animations: [
    {
      title: 'The full tool-calling loop',
      nodes: [
        { id: 'user', label: 'User', icon: 'user' },
        { id: 'app', label: 'Your app', sub: 'loop + executor', icon: 'code' },
        { id: 'llm', label: 'LLM', sub: 'chooses tools', icon: 'llm' },
        { id: 'tool', label: 'Tools', sub: 'real functions/APIs', icon: 'tool' },
      ],
      steps: [
        { from: 'user', to: 'app', label: '"Weather in Pune and Delhi?"', detail: 'The app builds messages and attaches tool definitions (name, description, JSON Schema).' },
        { from: 'app', to: 'llm', label: 'messages + tools', detail: 'The model sees the tool descriptions as part of its context.' },
        { from: 'llm', to: 'app', label: 'tool_calls: call_A(Pune), call_B(Delhi)', detail: 'No text answer yet. finish_reason is "tool_calls". The model only chose tools and generated arguments.' },
        { from: 'app', to: 'app', label: 'Validate args', detail: 'Parse the JSON arguments, validate types and permissions. Bad args become an error result, not a crash.' },
        { from: 'app', to: 'tool', label: 'Execute both (parallel)', detail: 'YOUR code calls the weather API twice, concurrently. The model never touches the API.' },
        { from: 'tool', to: 'app', label: '31°C sunny · 24°C haze', detail: 'Results come back; failures are captured as error strings.' },
        { from: 'app', to: 'llm', label: 'assistant msg + tool results (ids A, B)', detail: 'Append the assistant tool-call message unchanged, then one result per id. Call the model again with the same tools.' },
        { from: 'llm', to: 'app', label: 'Final text answer', detail: 'No more tool calls, so the loop ends. A step limit would have stopped a runaway loop.' },
        { from: 'app', to: 'user', label: '"Pune 31°C sunny, Delhi 24°C haze"', detail: 'The answer is grounded in real tool output. Log each tool call, its latency and outcome.' },
      ],
    },
    {
      title: 'Dependent calls across loop iterations',
      nodes: [
        { id: 'app', label: 'App loop', icon: 'code' },
        { id: 'llm', label: 'LLM', icon: 'llm' },
        { id: 'orders', label: 'find_order', icon: 'db' },
        { id: 'ship', label: 'get_shipment', icon: 'api' },
      ],
      steps: [
        { from: 'app', to: 'llm', label: '"Where is my order for the blue kettle?"', detail: 'The model cannot call get_shipment yet because it needs an order id it does not have.' },
        { from: 'llm', to: 'app', label: 'find_order(query="blue kettle")', detail: 'Iteration 1: the model asks for the order lookup first.' },
        { from: 'app', to: 'orders', label: 'Execute', detail: 'Your code queries the orders DB scoped to the logged-in user.' },
        { from: 'orders', to: 'app', label: '{"order_id": "A-981"}', detail: 'The result is appended as a tool message with the matching id.' },
        { from: 'app', to: 'llm', label: 'History + result', detail: 'Iteration 2: the model now knows the order id.' },
        { from: 'llm', to: 'app', label: 'get_shipment(order_id="A-981")', detail: 'The second call depends on the first result. This is why the loop must be iterative.' },
        { from: 'app', to: 'ship', label: 'Execute', detail: 'Carrier API returns status "out for delivery".' },
        { from: 'app', to: 'llm', label: 'Result → final answer', detail: 'Iteration 3: the model answers in plain text and the loop exits.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Raw OpenAI tool loop with parallel calls, ids and error handling',
      language: 'python',
      code: `# uv add openai pydantic python-dotenv
import json
from concurrent.futures import ThreadPoolExecutor
from dotenv import load_dotenv
from openai import OpenAI
from pydantic import BaseModel, ValidationError

load_dotenv()
client = OpenAI()

# ---- real functions (fake data for the demo) ----
class WeatherArgs(BaseModel):
    city: str
    unit: str = "celsius"

def get_weather(city: str, unit: str = "celsius") -> dict:
    data = {"pune": 31, "delhi": 24}
    if city.lower() not in data:
        raise LookupError(f"no weather data for {city}")
    return {"city": city, "temp": data[city.lower()], "unit": unit}

REGISTRY = {"get_weather": (get_weather, WeatherArgs)}

TOOLS = [{
    "type": "function",
    "function": {
        "name": "get_weather",
        "description": "Get the current temperature for a city. Use for any weather question.",
        "parameters": {
            "type": "object",
            "properties": {
                "city": {"type": "string", "description": "City name, e.g. Pune"},
                "unit": {"type": "string", "enum": ["celsius", "fahrenheit"]},
            },
            "required": ["city", "unit"],
            "additionalProperties": False,
        },
        "strict": True,
    },
}]

def run_tool(call) -> str:
    """Execute one tool call; ALWAYS return a string, never raise."""
    name = call.function.name
    if name not in REGISTRY:
        return json.dumps({"error": f"unknown tool {name}"})
    fn, schema = REGISTRY[name]
    try:
        args = schema.model_validate_json(call.function.arguments)   # malformed args -> ValidationError
        return json.dumps(fn(**args.model_dump()))
    except ValidationError as e:
        return json.dumps({"error": "invalid arguments", "details": e.errors()[:3]}, default=str)
    except Exception as e:                                           # tool failure
        return json.dumps({"error": f"{type(e).__name__}: {e}"})

def chat(question: str, max_steps: int = 6) -> str:
    messages = [{"role": "user", "content": question}]
    for step in range(max_steps):
        resp = client.chat.completions.create(model="gpt-4.1-mini", messages=messages, tools=TOOLS)
        msg = resp.choices[0].message
        if not msg.tool_calls:                       # final answer
            return msg.content
        messages.append(msg.model_dump(exclude_none=True))   # assistant tool-call message, unchanged
        with ThreadPoolExecutor() as pool:           # parallel calls run concurrently
            results = list(pool.map(run_tool, msg.tool_calls))
        for call, result in zip(msg.tool_calls, results):
            print(f"step {step}: {call.function.name}({call.function.arguments}) -> {result}")
            messages.append({"role": "tool", "tool_call_id": call.id, "content": result})
    return "Sorry, I could not finish that within the step limit."

print(chat("What's the weather in Pune, Delhi and Atlantis?"))`,
      explanation:
        'Key details: the assistant message with `tool_calls` is appended **before** the results; every call gets exactly one `role: "tool"` message with its `tool_call_id`; tool exceptions and bad arguments are returned **as results** so the model can recover ("I don\'t have data for Atlantis"); and `max_steps` stops runaway loops. `strict: True` makes the arguments match the schema, but validating again in code is cheap insurance.',
      output: `step 0: get_weather({"city":"Pune","unit":"celsius"}) -> {"city": "Pune", "temp": 31, "unit": "celsius"}
step 0: get_weather({"city":"Delhi","unit":"celsius"}) -> {"city": "Delhi", "temp": 24, "unit": "celsius"}
step 0: get_weather({"city":"Atlantis","unit":"celsius"}) -> {"error": "LookupError: no weather data for Atlantis"}
Pune is 31°C and Delhi is 24°C. I couldn't find weather data for Atlantis.`,
    },
    {
      title: 'Raw Anthropic tool loop (tool_use / tool_result / is_error)',
      language: 'python',
      code: `from dotenv import load_dotenv
from anthropic import Anthropic

load_dotenv()
client = Anthropic()

ORDERS = {"blue kettle": "A-981"}
SHIPMENTS = {"A-981": "out for delivery, ETA today 6pm"}

def find_order(query: str) -> str:
    oid = ORDERS.get(query.lower())
    if not oid:
        raise LookupError("no matching order")
    return oid

def get_shipment(order_id: str) -> str:
    return SHIPMENTS[order_id]

FUNCS = {"find_order": find_order, "get_shipment": get_shipment}
TOOLS = [
    {"name": "find_order", "description": "Find the order id for a product the user bought.",
     "input_schema": {"type": "object", "properties": {"query": {"type": "string"}}, "required": ["query"]}},
    {"name": "get_shipment", "description": "Get shipping status for an order id like A-123.",
     "input_schema": {"type": "object", "properties": {"order_id": {"type": "string"}}, "required": ["order_id"]}},
]

messages = [{"role": "user", "content": "Where is my blue kettle order?"}]
for step in range(6):
    resp = client.messages.create(model="claude-sonnet-4-5", max_tokens=800, tools=TOOLS, messages=messages)
    messages.append({"role": "assistant", "content": resp.content})   # keep tool_use blocks as-is
    if resp.stop_reason != "tool_use":
        print("".join(b.text for b in resp.content if b.type == "text"))
        break
    results = []
    for block in resp.content:
        if block.type != "tool_use":
            continue
        try:
            out, err = FUNCS[block.name](**block.input), False
        except Exception as e:
            out, err = f"{type(e).__name__}: {e}", True
        print(f"step {step}: {block.name}({block.input}) -> {out}")
        results.append({"type": "tool_result", "tool_use_id": block.id, "content": str(out), "is_error": err})
    messages.append({"role": "user", "content": results})              # ALL results in ONE user message`,
      explanation:
        'Anthropic returns tool requests as `tool_use` content blocks (with `input` already a dict) and expects the results as `tool_result` blocks in the **next user message**, each with the matching `tool_use_id`. `is_error: True` tells Claude the tool failed so it can apologise, retry with different input or ask the user. Notice the dependent sequence: the model only calls `get_shipment` after it has seen the `find_order` result.',
      output: `step 0: find_order({'query': 'blue kettle'}) -> A-981
step 1: get_shipment({'order_id': 'A-981'}) -> out for delivery, ETA today 6pm
Your blue kettle (order A-981) is out for delivery and should arrive today by 6pm.`,
    },
    {
      title: 'The same loop in LangChain: @tool, bind_tools, ToolMessage',
      language: 'python',
      code: `# uv add langchain langchain-openai langchain-anthropic
from dotenv import load_dotenv
from langchain.chat_models import init_chat_model
from langchain_core.messages import HumanMessage, ToolMessage
from langchain_core.tools import tool

load_dotenv()

@tool
def get_weather(city: str) -> str:
    """Get the current temperature in Celsius for a city."""
    return {"pune": "31°C", "delhi": "24°C"}.get(city.lower(), "unknown city")

@tool
def convert_c_to_f(celsius: float) -> float:
    """Convert a Celsius temperature to Fahrenheit."""
    return round(celsius * 9 / 5 + 32, 1)

tools = {t.name: t for t in [get_weather, convert_c_to_f]}
print(get_weather.name, get_weather.args)       # schema inferred from signature + docstring

model = init_chat_model("openai:gpt-4.1-mini").bind_tools(list(tools.values()))
messages = [HumanMessage("What's the weather in Pune in Fahrenheit?")]

for _ in range(6):
    ai = model.invoke(messages)
    messages.append(ai)
    if not ai.tool_calls:
        break
    for call in ai.tool_calls:                  # [{'name', 'args', 'id', 'type': 'tool_call'}]
        try:
            result = tools[call["name"]].invoke(call)          # returns a ToolMessage with the right id
        except Exception as e:
            result = ToolMessage(content=f"error: {e}", tool_call_id=call["id"], status="error")
        print(call["name"], call["args"], "->", result.content)
        messages.append(result)

print(messages[-1].content)`,
      explanation:
        '`@tool` builds the name, description (docstring) and JSON Schema (type hints) for you. `bind_tools` converts them into each provider\'s tool format, and `AIMessage.tool_calls` normalises the response into `{name, args, id}` dicts for **any** provider; swap the model string to `anthropic:claude-sonnet-4-5` and the loop is unchanged. Invoking a tool with the whole tool-call dict returns a `ToolMessage` already linked by `tool_call_id`. In Level 7 LangGraph\'s prebuilt `ToolNode` / `create_agent` run this loop for you.',
      output: `get_weather {'city': {'title': 'City', 'type': 'string'}}
get_weather {'city': 'Pune'} -> 31°C
convert_c_to_f {'celsius': 31} -> 87.8
It's currently 31°C in Pune, which is about 87.8°F.`,
    },
  ],
  gotchas: [
    { title: '"The model called my API"', body: 'It did not. It produced a request. If nothing happened, check that your loop actually executes tool calls and sends results back. This is also why you control security: nothing runs unless your code runs it.' },
    { title: 'Missing or mismatched tool-call ids', body: 'Every tool call must get one result with the exact id, and the assistant tool-call message must precede it. Dropping a result for a failed call, or reordering messages, produces 400 errors like "tool_call_id ... did not have response messages".' },
    { title: 'Arguments are a JSON string in OpenAI', body: '`call.function.arguments` is a **string** that may be malformed (especially without strict mode). Parse and validate; do not `eval` it. Anthropic and LangChain give you a dict, but values still need validation.' },
    { title: 'Raising instead of returning errors', body: 'If a tool exception crashes your loop, the user gets a 500. Return the error as the tool result so the model can recover or explain.' },
    { title: 'No step limit', body: 'A model that keeps calling a failing tool can loop indefinitely and burn tokens. Cap iterations and detect repeated identical calls.' },
    { title: 'Trimming history mid-loop', body: 'If your history trimming cuts off an assistant tool-call message but keeps its tool results (or vice versa), the next request is invalid. Trim in whole "turn groups".' },
  ],
  productionReality: `**Typical failures:** 400s from orphaned tool results after history trimming, the model inventing arguments (wrong ids, dates in the wrong format), slow tools blowing the latency budget, repeated identical tool calls in a loop, and tool outputs so large they flood the context window.

**How to diagnose:** trace every iteration as a span: model latency, which tools were requested, arguments (redacted), validation outcome, tool latency, result size and errors. Track per-tool error rates and "steps per conversation". Truncate or summarise large tool outputs before returning them, and set per-tool timeouts.`,
  tradeoffs: [
    { option: 'Raw provider tool APIs', pros: 'Full control over ids, ordering, parallelism and errors; newest features', cons: 'Provider-specific formats; you write the loop', useWhen: 'Learning, single provider, custom control flow' },
    { option: 'LangChain bind_tools + manual loop', pros: 'Provider-neutral tool_calls and ToolMessage, @tool schema inference', cons: 'Abstraction hides some provider details', useWhen: 'Multi-provider apps that want control of the loop' },
    { option: 'Prebuilt agent loop (create_agent / LangGraph ToolNode)', pros: 'Least code, persistence, streaming, interrupts', cons: 'Less visible control flow; easy to over-agent simple tasks', useWhen: 'Multi-step agents (Level 7) once you understand the raw loop' },
  ],
  interview: [
    { level: 'basic', q: 'In function calling, who executes the function?', a: 'My application. The model only decides which tool to call and generates the arguments as structured JSON. My code validates them, executes the real function or API, and sends the result back so the model can continue. That split is what makes it controllable and secure.' },
    { level: 'basic', q: 'What goes into a tool definition?', a: 'A unique name, a clear description of what it does and when to use it, and a JSON Schema for its parameters: types, descriptions, enums and required fields. In OpenAI strict mode also `additionalProperties: false` with all properties required. The model sees all of this as context.' },
    { level: 'basic', q: 'Walk me through the tool-calling loop.', a: 'Send messages + tool definitions. If the response contains tool calls, append that assistant message, execute each call, append one result per call referencing its id, and call the model again with the same tools. Repeat until the model returns a normal text answer, with a max-steps guard.' },
    { level: 'intermediate', q: 'Why do tool-call ids matter?', a: 'A single response can contain several calls, possibly to the same tool. The id links each result to the exact request, so the model knows which output belongs to which call. Providers validate that every call has a matching result; a missing or wrong id is a 400 error.' },
    { level: 'intermediate', q: 'How do you handle parallel tool calls?', a: 'The model may return several independent calls in one turn. I validate each, execute them concurrently (thread pool or asyncio.gather) with per-tool timeouts, then return all results, one per id, before the next model call. If tools have side effects that must be ordered, I disable parallel calls for that request or serialise execution.' },
    { level: 'intermediate', q: 'What do you do when a tool fails or the arguments are malformed?', a: 'Never crash the loop. Validate args with Pydantic; on failure, return a concise error result describing what was wrong so the model can retry with corrected args. Catch tool exceptions and return them as error results (`is_error` for Anthropic). Retry transient errors (timeouts, 503) in code with backoff. Track per-tool error rates.' },
    { level: 'intermediate', q: 'How does LangChain represent tool calls?', a: '`@tool` or `StructuredTool` produce tool objects with name, description and args schema. `model.bind_tools(tools)` converts them for the provider. The response `AIMessage.tool_calls` is a provider-neutral list of `{name, args, id}`. Results go back as `ToolMessage(content, tool_call_id)`; calling `tool.invoke(tool_call)` builds that for you.' },
    { level: 'advanced', q: 'You get a 400 "tool_call_id … did not have response messages" in production, only for long conversations. What is happening?', a: 'History trimming is splitting a tool-call group: it kept the assistant message with tool calls but dropped some tool results, or dropped the assistant message and kept orphan results. Fix by trimming in atomic groups (assistant tool-call message plus all its results), or summarise older groups into plain text.' },
    { level: 'advanced', q: 'How do you stop a tool loop from running forever or getting expensive?', a: 'Max-step limit, detection of repeated identical calls, per-tool and overall timeouts, token budget per conversation, truncating large tool outputs, and a graceful final message when limits are hit. Also improve tool descriptions and error messages so the model does not keep retrying the same failing call.' },
    { level: 'advanced', q: 'When would you force a tool with tool_choice, and when would you avoid tools entirely?', a: 'Force a specific tool when the step is deterministic: extraction into a schema, a routing classifier, or the first step of a fixed workflow. Use `required`/`any` when the model must act but may choose which tool. Avoid tools when plain code can make the decision (if the user clicked "track order", just call the API), because every model-driven decision adds latency, cost and a chance of being wrong.' },
  ],
  quiz: [
    { q: 'An OpenAI response has finish_reason "tool_calls". What should your code do next?', options: ['Show message.content to the user', 'Append the assistant message, execute each call, append tool results with ids, call the model again', 'Retry the same request', 'Call the tool and return its result directly to the user'], answer: 1, explain: 'That is the loop: execute, return results linked by id, and let the model write the answer.' },
    { q: 'In Anthropic, where do tool results go?', options: ['A message with role "tool"', 'The system prompt', 'tool_result blocks inside the next user message', 'A separate endpoint'], answer: 2, explain: 'Anthropic uses tool_result content blocks with tool_use_id in a user message.' },
    { q: 'A tool raises an exception. Best practice?', options: ['Let the request fail with 500', 'Skip sending a result for that call', 'Return the error as that call\'s result so the model can recover', 'Remove the tool from the list'], answer: 2, explain: 'Every call needs a result, and an error result lets the model adapt.' },
    { q: 'What type is `call.function.arguments` in the OpenAI SDK?', options: ['A JSON string', 'A dict', 'A Pydantic model', 'A list'], answer: 0, explain: 'It is a JSON string you must parse and validate.' },
    { q: 'The model needs an order id before it can check shipping. How does this happen?', options: ['Parallel tool calls in one turn', 'A dependent call in a later loop iteration after seeing the first result', 'It guesses the id', 'You must hard-code the order'], answer: 1, explain: 'Each loop iteration lets the model use previous tool results to choose the next call.' },
    { q: 'What does `tools[name].invoke(tool_call)` return in LangChain when passed a full tool-call dict?', options: ['A string', 'An AIMessage', 'A ToolMessage with the matching tool_call_id', 'None'], answer: 2, explain: 'Passing the ToolCall dict returns a ToolMessage ready to append to history.' },
  ],
  cheatsheet: [
    { k: 'Core idea', v: 'Model chooses tool + args; your code executes' },
    { k: 'OpenAI define', v: 'tools=[{"type":"function","function":{name, description, parameters, strict}}]' },
    { k: 'OpenAI result', v: '{"role":"tool","tool_call_id": call.id, "content": "..."}' },
    { k: 'Anthropic define', v: 'tools=[{name, description, input_schema}]' },
    { k: 'Anthropic result', v: 'user msg: [{"type":"tool_result","tool_use_id": id, "content", "is_error"}]' },
    { k: 'Signals', v: 'finish_reason "tool_calls" · stop_reason "tool_use"' },
    { k: 'tool_choice', v: 'auto · required/any · specific tool · none' },
    { k: 'LangChain', v: '@tool → model.bind_tools(tools) → ai.tool_calls → ToolMessage' },
    { k: 'Ordering', v: 'assistant tool-call msg first, then one result per id' },
    { k: 'Safety net', v: 'validate args, catch errors → results, max_steps, timeouts' },
  ],
  commonWrongAnswers: [
    { wrong: '"The LLM executes the function on the provider\'s servers."', right: 'For custom function tools, your application executes it; the model only requests it. (Hosted built-in tools are the provider\'s code, still not the model running code itself.)' },
    { wrong: '"If a tool fails, just don\'t send a result."', right: 'Every call needs a result; send the error as the result.' },
    { wrong: '"Strict mode means I don\'t need to validate."', right: 'Strict guarantees shape, not that values are allowed or safe.' },
  ],
  topicNotes: {
    'Who chooses and who executes':
      'The model **chooses** whether to call a tool and **generates the arguments**; your application **executes** the real function and returns the result. The model never runs code or accesses your systems directly, which is exactly why you can validate, authorise and log every action before it happens.',
    'Defining a tool': `A tool has a unique **name**, a **description** saying what it does and when to use it, and a **JSON Schema** for parameters (types, enums, descriptions, required fields). Pydantic or LangChain's \`@tool\` can generate the schema from type hints.

\`\`\`python
{"type": "function", "function": {
  "name": "get_weather",
  "description": "Current temperature for a city.",
  "parameters": {"type": "object",
     "properties": {"city": {"type": "string"}},
     "required": ["city"], "additionalProperties": False},
  "strict": True}}
\`\`\``,
    'The full tool-calling loop':
      'user → LLM (with tools) → tool request → **your code** validates and executes → result appended → LLM again → final answer. Repeat while the response contains tool calls, with a max-steps guard. The assistant tool-call message and the results must stay in history so later turns remain valid.',
    'Tool-call IDs & returning results':
      'Each tool call has an id (`call_...`, `toolu_...`). Return exactly one result per id: OpenAI `{"role": "tool", "tool_call_id": id}` messages after the assistant message, Anthropic `tool_result` blocks with `tool_use_id` in the next user message. Missing, extra or reordered results cause 400 errors.',
    'Provider APIs vs LangChain tools':
      'Raw APIs expose provider-specific formats (OpenAI JSON-string arguments, Anthropic `tool_use` blocks). LangChain normalises them: `@tool` defines, `bind_tools` attaches, `AIMessage.tool_calls` lists `{name, args, id}`, and `ToolMessage` returns results. Learn the raw loop first so you can debug what LangChain sends.',
    'Sequential, repeated & parallel calls':
      'A single turn can contain several calls (parallel, possibly to the same tool with different args): execute them concurrently and return all results. When one result determines the next call, it happens across loop iterations. Disable parallel calls when side effects must be ordered, and cap total steps.',
    'Tool failures & malformed arguments':
      'Assume any requested call may be unexecutable: unknown tool, invalid JSON, wrong types, missing permissions, timeouts or exceptions. Validate with Pydantic and catch errors, then return a clear error **as the tool result** (`is_error` in Anthropic) so the model can correct itself or explain. Retry transient failures in code, not by hoping the model retries.',
  },
  videos: [
    { id: 'etnLX7m2MiA', topic: 'Defining a tool', note: 'Built-in and custom tools in LangChain with @tool and StructuredTool.' },
    { id: 'EzYaFF7ahKw', topic: 'The full tool-calling loop', note: 'Tool binding, tool calling and tool execution in LangChain, step by step.' },
    { id: 'gm_lQG8fYjI', topic: 'Sequential, repeated & parallel calls', note: 'An end-to-end agent where one tool result feeds the next call.' },
    { id: 'tzJ7a4-85yM', topic: 'Who chooses and who executes', note: 'Tracing function calls to see what the model requested and what ran.' },
    { id: '_UuUigoM9MA', topic: 'Provider APIs vs LangChain tools', note: 'Tools and the tool loop inside LangGraph.' },
  ],
  practice: {
    title: 'Three-tool assistant, built twice',
    steps: [
      'Implement `get_weather(city)`, `convert_currency(amount, from, to)` and `find_order(query)` with fake data.',
      'Write the raw OpenAI loop with strict schemas, parallel execution, Pydantic validation and error results.',
      'Write the same assistant with LangChain `@tool` + `bind_tools`, and run it on two providers.',
      'Test: parallel ("weather in 3 cities"), dependent ("order status for the kettle"), failure ("weather in Atlantis"), malformed args (temporarily remove strict).',
      'Log per call: step, tool, args, latency, success; print a summary table at the end.',
    ],
    stretch: ['Add a per-conversation token budget and a repeated-call detector.', 'Stream the final answer while tool calls are shown as status lines.'],
  },
};
