export default {
  summary:
    'What actually makes a system an "agent": a model that decides the next step in a loop (decide → act → observe → repeat → finish), how that differs from single calls, chains and workflows, and how to tell whether a problem genuinely needs one.',
  difficulty: 'intermediate',
  estMinutes: 60,
  whyInterviewersAsk: [
    '"Agent" is the most over-used word on AI resumes; interviewers probe whether you can define it precisely (who decides the next step?).',
    'Choosing a deterministic workflow over an agent is often the right call, and saying so shows production judgement.',
    'Every later topic (ReAct, tools, MCP, memory, LangGraph, multi-agent) builds on the basic loop and its components.',
    'Cost, latency and reliability of agents are frequent system-design follow-ups.',
  ],
  keyTerms: [
    { term: 'Agent', definition: 'A system where an LLM decides, step by step, which action to take next (call a tool, ask the user, finish) based on what it has observed so far.' },
    { term: 'Agent loop', definition: 'The control cycle goal → decide → act → observe → repeat, which ends when the model says it is done or a stopping condition fires.' },
    { term: 'Chain', definition: 'A fixed sequence of LLM calls and transforms where step N always feeds step N+1. The code decides the path, not the model.' },
    { term: 'Workflow', definition: 'A predefined graph of steps, possibly with branches and loops, whose routes are written by a developer. LLMs fill in steps; they do not invent the path.' },
    { term: 'Tool', definition: 'A function the agent can request (search, SQL query, send email) described by a name, description and JSON schema.' },
    { term: 'Observation', definition: 'The result of an action (tool output or error) fed back into the model context so it can decide the next step.' },
    { term: 'Stopping condition', definition: 'A rule that ends the loop: final answer produced, max steps, max cost/time, repeated action detected, or human interrupt.' },
    { term: 'State', definition: 'Everything the loop carries between steps: messages, intermediate results, plan, counters. In frameworks like LangGraph it is an explicit typed object.' },
    { term: 'Autonomy', definition: 'How much of the path the model controls. It is a dial, not a switch: from a router choosing one branch to a fully open-ended loop.' },
  ],
  concept: {
    analogy:
      'A **recipe** is a workflow: step 1 chop, step 2 fry, step 3 serve. Anyone following it does the same thing every time. A **chef asked to "make dinner from whatever is in the fridge"** is an agent: they open the fridge (observe), decide what to cook (decide), start cooking (act), taste (observe), add salt (act) and stop when it is good enough. The chef chooses the steps; the recipe does not exist in advance.',
    plain:
      'An LLM call answers once. A chain runs several calls in an order you wrote. A workflow adds branches you wrote. An **agent** hands the steering wheel to the model: in a loop, the model looks at the goal and everything that has happened, then picks the next action from a toolbox. Your code just executes the action, feeds the result back, and enforces limits.',
    precise:
      'An agent is a control loop in which an LLM policy maps the current state (goal, history, observations) to an action from a defined action space (tool calls or a final answer); the runtime executes the action, appends the observation to state, and repeats until a termination condition holds. The defining property is **who decides the next step**: in workflows the developer encodes control flow; in agents the model produces it at run time. Anthropic\'s "Building effective agents" guidance draws exactly this line: workflows are LLMs orchestrated through predefined code paths; agents dynamically direct their own process and tool usage.',
    internals: [
      {
        heading: '1. The loop in six lines of pseudocode',
        body:
          '```text\nstate = [system_prompt, user_goal]\nfor step in range(MAX_STEPS):\n    action = llm(state, tools)          # decide\n    if action.is_final: return action    # finish\n    result = execute(action)             # act\n    state.append(action, result)         # observe\nraise StepLimitExceeded\n```\n\nEverything else (ReAct prompts, LangGraph, CrewAI, OpenAI Agents SDK) is a more structured version of this loop.',
      },
      {
        heading: '2. The autonomy spectrum',
        body:
          '| Pattern | Who picks the next step | Example |\n|---|---|---|\n| Single LLM call | Nobody, one shot | Summarise this email |\n| Chain | Developer, fixed order | Extract → translate → format |\n| Workflow (router, parallel, evaluator loop) | Developer writes branches; LLM may choose among them | Classify ticket → route to billing or tech prompt |\n| Agent | Model, at run time | "Find why checkout errors spiked and draft a fix" |\n\nMost production systems sit in the middle: workflows with one or two agentic steps.',
      },
      {
        heading: '3. Components of an agent',
        body:
          '- **Model**: the reasoning engine; must support tool calling reliably.\n- **Instructions**: system prompt with role, goal, rules, when to stop, when to ask a human.\n- **Tools**: the action space, each with a schema and clear description.\n- **State / memory**: messages plus any structured data (plan, findings, counters).\n- **Control loop**: the runtime that calls the model, executes tools, handles errors.\n- **Stopping conditions & guardrails**: max steps, budgets, approvals for risky actions, output validation.',
      },
      {
        heading: '4. Why agents are expensive and fragile',
        body:
          'Each step resends the growing context, so tokens grow roughly quadratically with steps. Errors compound: if each step is 95% reliable, a 10-step run succeeds only about 60% of the time (0.95^10). That is why the rule of thumb is: **use the simplest pattern that works, and add autonomy only where the path genuinely cannot be predetermined.**',
      },
    ],
  },
  animations: [
    {
      title: 'One run of the agent loop',
      nodes: [
        { id: 'user', label: 'User', sub: 'goal', icon: 'user' },
        { id: 'runtime', label: 'Agent runtime', sub: 'loop + limits', icon: 'agent' },
        { id: 'llm', label: 'LLM', sub: 'decides next step', icon: 'llm' },
        { id: 'tool', label: 'Tools', sub: 'search, db, APIs', icon: 'tool' },
      ],
      steps: [
        { from: 'user', to: 'runtime', label: '"What is the weather in Pune in °F?"', detail: 'The runtime builds initial state: system instructions, the goal, and the list of available tool schemas.' },
        { from: 'runtime', to: 'llm', label: 'Decide (step 1)', detail: 'The model sees the goal and tools and returns a tool call: get_weather(city="Pune"). It has not answered yet.' },
        { from: 'llm', to: 'runtime', label: 'tool_call: get_weather', detail: 'The runtime, not the model, validates arguments and checks permissions before running anything.' },
        { from: 'runtime', to: 'tool', label: 'Act', detail: 'The weather API is called with city="Pune".' },
        { from: 'tool', to: 'runtime', label: 'Observe: 31 °C', detail: 'The result is appended to state as a tool message. Step counter = 1.' },
        { from: 'runtime', to: 'llm', label: 'Decide (step 2)', detail: 'With the observation in context, the model decides it needs a conversion and calls convert_c_to_f(31), or does it itself.' },
        { from: 'llm', to: 'runtime', label: 'Final answer', detail: 'The model returns plain text instead of a tool call. That is the natural stopping condition.' },
        { from: 'runtime', to: 'user', label: '"About 88 °F"', detail: 'The runtime returns the answer and logs steps, tokens and latency for observability.' },
      ],
    },
    {
      title: 'Workflow vs agent: who chooses the path?',
      nodes: [
        { id: 'input', label: 'Support ticket', icon: 'doc' },
        { id: 'router', label: 'Classifier', sub: 'workflow step', icon: 'code' },
        { id: 'agent', label: 'Agent', sub: 'open-ended', icon: 'agent' },
        { id: 'out', label: 'Resolution', icon: 'server' },
      ],
      steps: [
        { from: 'input', to: 'router', label: 'Known category?', detail: 'A cheap LLM call classifies the ticket into refund, password reset, shipping, or other.' },
        { from: 'router', to: 'out', label: 'Refund → fixed workflow', detail: 'Known paths run deterministic code: look up order, check policy, issue refund template. Predictable, cheap, testable.' },
        { from: 'router', to: 'agent', label: '"Other" → agent', detail: 'Only unusual tickets go to an agent that can search docs, query logs and ask follow-ups in any order.' },
        { from: 'agent', to: 'agent', label: 'Loop with limits', detail: 'The agent decides steps itself, bounded by max steps and a human approval before any refund over a threshold.' },
        { from: 'agent', to: 'out', label: 'Answer or escalate', detail: 'The agent either resolves the ticket or hands off to a human with a summary of what it tried.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'A minimal agent loop from scratch (OpenAI tool calling)',
      language: 'python',
      code: `# uv add openai   |   export OPENAI_API_KEY=...
import json
from openai import OpenAI

client = OpenAI()
MODEL = "gpt-4.1-mini"
MAX_STEPS = 6

def get_weather(city: str) -> dict:
    fake = {"pune": 31, "london": 12}
    if city.lower() not in fake:
        return {"error": f"unknown city {city!r}; try a major city name"}
    return {"city": city, "temp_c": fake[city.lower()]}

def c_to_f(celsius: float) -> dict:
    return {"fahrenheit": round(celsius * 9 / 5 + 32, 1)}

TOOLS = {"get_weather": get_weather, "c_to_f": c_to_f}
SCHEMAS = [
    {"type": "function", "function": {
        "name": "get_weather",
        "description": "Current temperature in Celsius for a city.",
        "parameters": {"type": "object",
                       "properties": {"city": {"type": "string"}},
                       "required": ["city"]}}},
    {"type": "function", "function": {
        "name": "c_to_f",
        "description": "Convert Celsius to Fahrenheit exactly.",
        "parameters": {"type": "object",
                       "properties": {"celsius": {"type": "number"}},
                       "required": ["celsius"]}}},
]

def run_agent(goal: str) -> str:
    messages = [
        {"role": "system", "content": "You are a helpful assistant. Use tools for facts and maths. Answer briefly when done."},
        {"role": "user", "content": goal},
    ]
    for step in range(1, MAX_STEPS + 1):
        resp = client.chat.completions.create(model=MODEL, messages=messages, tools=SCHEMAS)
        msg = resp.choices[0].message
        if not msg.tool_calls:                      # finish: model chose to answer
            return msg.content
        messages.append(msg)                        # keep the assistant tool-call turn
        for call in msg.tool_calls:                 # act + observe
            args = json.loads(call.function.arguments)
            print(f"step {step}: {call.function.name}({args})")
            try:
                result = TOOLS[call.function.name](**args)
            except Exception as exc:                # errors become observations
                result = {"error": str(exc)}
            messages.append({"role": "tool", "tool_call_id": call.id,
                             "content": json.dumps(result)})
    return "Stopped: step limit reached without a final answer."

if __name__ == "__main__":
    print(run_agent("What is the temperature in Pune in Fahrenheit?"))`,
      explanation:
        'This is the whole idea of an agent in ~50 lines:\n\n1. **Decide**: the model either returns `tool_calls` or a final message.\n2. **Act**: *your* code runs the tool; the model never executes anything itself.\n3. **Observe**: the result goes back as a `role: "tool"` message linked by `tool_call_id`.\n4. **Stop**: either no tool calls (natural finish) or `MAX_STEPS` (safety net).\n\nNote that tool errors are returned as data, so the model can recover instead of the program crashing.',
      output: 'step 1: get_weather({\'city\': \'Pune\'})\nstep 2: c_to_f({\'celsius\': 31})\nThe temperature in Pune is about 87.8 °F (31 °C).',
    },
    {
      title: 'The same task as a deterministic workflow',
      language: 'python',
      code: `# When the path is known, do not pay for an agent.
from openai import OpenAI
from pydantic import BaseModel

client = OpenAI()

class CityQuery(BaseModel):
    city: str
    unit: str  # "C" or "F"

def weather_workflow(question: str) -> str:
    # Step 1: one structured-output call extracts parameters
    parsed = client.beta.chat.completions.parse(
        model="gpt-4.1-mini",
        messages=[{"role": "user", "content": question}],
        response_format=CityQuery,
    ).choices[0].message.parsed
    # Step 2-3: plain code, no LLM decisions
    temp_c = {"pune": 31, "london": 12}[parsed.city.lower()]
    temp = temp_c * 9 / 5 + 32 if parsed.unit.upper() == "F" else temp_c
    return f"{parsed.city}: {temp:.1f} °{parsed.unit.upper()}"

print(weather_workflow("How hot is it in Pune in Fahrenheit?"))`,
      explanation:
        'One LLM call plus ordinary code: **1 request instead of 3**, deterministic, unit-testable and roughly 3× cheaper. If every user question has the same shape, this beats the agent. Reach for the agent only when the sequence of steps genuinely varies per request.',
      output: 'Pune: 87.8 °F',
    },
    {
      title: 'A quick "do I need an agent?" checklist',
      language: 'text',
      code: `Q1  Can I draw the steps as a fixed flowchart?           yes -> workflow
Q2  Does the number/order of steps depend on what is found? yes -> agent candidate
Q3  Is a wrong step cheap and reversible?                 no  -> add approvals or stay workflow
Q4  Is latency budget > ~10 s and cost per task acceptable? no  -> workflow
Q5  Can I evaluate success automatically?                 no  -> build evals before autonomy
Q6  Do I have good tools with clear schemas?              no  -> build tools first

Typical answer: a workflow with ONE agentic step where the path is genuinely open.`,
      explanation:
        'Use this in design interviews. Saying "I would start with a workflow and only make the open-ended part agentic" is usually the strongest answer.',
    },
  ],
  gotchas: [
    { title: 'Calling a chain an agent', body: 'If your code decides every step, it is a chain or workflow, even if it uses LangChain "AgentExecutor"-style naming. The test is: **can the model choose a different next step at run time?**' },
    { title: 'No stopping condition', body: 'Without `max_steps`, a confused model can loop forever calling the same tool. Always cap steps, tokens and wall-clock time.' },
    { title: 'Letting the model execute', body: 'The model only *requests* actions. Your runtime must validate arguments, check permissions and run the tool. Never `eval` model output.' },
    { title: 'Swallowing tool errors', body: 'Raising an exception kills the run; silently returning nothing confuses the model. Return a structured error message so the model can retry or pick another tool.' },
    { title: 'Agents for everything', body: 'Agents add latency, cost and non-determinism. If the steps are known, a workflow is simpler, cheaper and easier to test.' },
  ],
  productionReality:
    '**Typical failures:** infinite or repetitive loops, wrong tool chosen, hallucinated tool arguments, context overflow after many steps, cost blow-ups on a few pathological inputs, and "confidently done" answers that skipped a step.\n\n**How to diagnose:** trace every step (model input, tool call, tool result, tokens, latency) with LangSmith, Langfuse or OpenTelemetry; track steps-per-task and cost-per-task distributions; build a small eval set of tasks with known correct outcomes and re-run it on every prompt or tool change.',
  tradeoffs: [
    { option: 'Single LLM call', pros: 'Cheapest, fastest, easiest to evaluate', cons: 'No actions or multi-step reasoning with external data', useWhen: 'Summarise, classify, extract, rewrite' },
    { option: 'Workflow (chain/router/parallel)', pros: 'Predictable, testable, bounded cost', cons: 'Cannot adapt to unforeseen paths', useWhen: 'Steps are known in advance, even with branches' },
    { option: 'Agent', pros: 'Handles open-ended, multi-step tasks; adapts to findings', cons: 'Higher latency/cost, compounding errors, harder evals', useWhen: 'The path depends on what is discovered along the way' },
  ],
  interview: [
    { level: 'basic', q: 'What is an AI agent, in one sentence?', a: 'A system where an LLM, running in a loop, decides which action to take next (call a tool, ask for input or finish) based on the goal and the observations so far, while the runtime executes those actions and enforces limits.' },
    { level: 'basic', q: 'What is the difference between a chain, a workflow and an agent?', a: 'The key is **who decides the next step**. In a chain the developer fixes a linear order. In a workflow the developer writes the graph, including branches and loops, and the LLM may pick among predefined branches. In an agent the model chooses the next action at run time from a toolset, so the path is not known in advance.' },
    { level: 'basic', q: 'List the components of an agent.', a: 'Model (with tool calling), instructions (system prompt with goal, rules and stop criteria), tools (action space with schemas), state/memory (messages plus structured data), the control loop (calls model, executes tools, handles errors) and stopping conditions/guardrails (max steps, budgets, approvals).' },
    { level: 'intermediate', q: 'When would you NOT use an agent?', a: 'When the steps can be drawn as a fixed flowchart, when latency must be low (sub-second), when the cost per request must be predictable, when errors are expensive and irreversible, or when there is no way to evaluate success. In those cases a workflow, or a single structured-output call plus code, is cheaper, faster and more reliable.' },
    { level: 'intermediate', q: 'Why do agents get less reliable as tasks get longer?', a: 'Errors compound. If each step is 95% correct, ten steps succeed only ~60% of the time. Context also grows each step, so the model has more noise to attend to and costs grow. Mitigations: fewer, better tools; plans with checkpoints; validation of intermediate results; shorter, summarised state; and stopping or escalating when confidence is low.' },
    { level: 'intermediate', q: 'Does the LLM execute the tools?', a: 'No. The model emits a structured request (tool name + JSON arguments). The application validates those arguments, checks permissions, runs the function, and sends the result back as a tool message. That separation is where you put security and approvals.' },
    { level: 'intermediate', q: 'How does an agent know it is done?', a: 'Naturally, when the model replies with a final answer instead of a tool call. Defensively, through runtime limits: max steps, max tokens/cost, timeouts, detecting repeated identical calls, or a "finish" tool with a required output schema so completion is explicit and validated.' },
    { level: 'advanced', q: 'Design: a company wants an "AI agent" that answers HR policy questions. Would you build an agent?', a: 'Probably not a full agent. HR Q&A is a retrieval problem with a fixed path: retrieve policy chunks → answer with citations → refuse if not found. I would build a RAG workflow, maybe with a router for "needs a human" cases. I would add agentic behaviour only for multi-step actions such as checking leave balance via an API and filing a request, and even then put a human approval before submitting.' },
    { level: 'advanced', q: 'Your agent sometimes runs 40 steps and costs 20× the median. How do you debug and fix it?', a: 'Pull traces of the outliers and look for patterns: repeated identical tool calls (loop), tools returning huge outputs (context bloat), vague tool errors the model cannot act on, or ambiguous goals. Fixes: hard max-steps and cost budgets, repeated-call detection, truncating/summarising tool results, better error messages that suggest the next action, and clearer stop instructions. Then add those cases to an eval set to prevent regressions.' },
    { level: 'advanced', q: 'Explain the autonomy spectrum and where most production systems sit.', a: 'From single calls, to chains, to routers/parallel/evaluator-optimizer workflows, to fully autonomous agents. Most production systems are workflows with bounded agentic steps: deterministic scaffolding for known parts, a model-driven loop only where the path is genuinely open, plus human checkpoints for consequential actions.' },
  ],
  quiz: [
    { q: 'What most clearly distinguishes an agent from a workflow?', options: ['The model decides the next step at run time', 'It uses more than one LLM call', 'It uses LangGraph', 'It has a vector database'], answer: 0, explain: 'Workflows can also make many calls. The defining trait is that the model, not the developer, chooses the path.' },
    { q: 'In a tool-calling agent, who runs the tool function?', options: ['The LLM provider', 'The model itself', 'Your application runtime', 'The vector store'], answer: 2, explain: 'The model only returns a tool name and arguments; your code executes it.' },
    { q: 'Each agent step is 90% reliable. Roughly what is the success rate of a 5-step task?', options: ['90%', '75%', '59%', '45%'], answer: 2, explain: '0.9^5 ≈ 0.59. Errors compound across steps.' },
    { q: 'Which task is best served by a deterministic workflow?', options: ['Investigating an unknown production incident', 'Extracting invoice fields and saving them to a database', 'Open-ended web research on a new topic', 'Debugging failing code in an unknown repo'], answer: 1, explain: 'Invoice extraction has a fixed path: extract → validate → save.' },
    { q: 'Which is NOT a stopping condition?', options: ['Max steps reached', 'Model returns a final answer', 'Cost budget exceeded', 'A tool returns an error'], answer: 3, explain: 'A tool error is an observation; the agent should usually try to recover, not stop.' },
    { q: 'Why should tool errors be returned to the model as messages?', options: ['To reduce tokens', 'So the model can retry or choose an alternative', 'Because providers require it', 'To hide errors from logs'], answer: 1, explain: 'An error observation lets the model self-correct instead of crashing the run.' },
  ],
  cheatsheet: [
    { k: 'Agent loop', v: 'goal → decide → act → observe → repeat → finish' },
    { k: 'Defining test', v: 'Who picks the next step? Developer = workflow, model = agent' },
    { k: 'Spectrum', v: 'call → chain → workflow (router/parallel/loop) → agent' },
    { k: 'Components', v: 'model · instructions · tools · state/memory · loop · stop conditions' },
    { k: 'Natural stop', v: 'Model replies with no tool_calls' },
    { k: 'Safety stops', v: 'max_steps, token/cost budget, timeout, repeat detection, human interrupt' },
    { k: 'Compounding', v: 'p^n: 0.95^10 ≈ 0.60' },
    { k: 'Tool errors', v: 'Return as structured observation, do not crash' },
    { k: 'Default stance', v: 'Simplest pattern that works; add autonomy only where needed' },
    { k: 'Observability', v: 'Trace every step: input, tool call, result, tokens, latency' },
  ],
  commonWrongAnswers: [
    { wrong: '"An agent is any app that uses an LLM."', right: 'An agent specifically lets the model choose actions in a loop; a single call or fixed chain is not an agent.' },
    { wrong: '"More autonomy is always better."', right: 'Autonomy trades predictability, cost and latency for flexibility. Use it only where the path is genuinely unknown.' },
    { wrong: '"The model calls the API directly."', right: 'The model emits a structured request; the application executes it and controls permissions.' },
  ],
  topicNotes: {
    'The agent loop':
      'Every agent is a loop: give the model the **goal** and state, let it **decide** an action, **act** by executing the tool, **observe** the result by appending it to state, and **repeat** until it produces a final answer or a limit fires. Frameworks add structure (graphs, checkpoints) but not a different idea.\n\n```python\nfor step in range(MAX_STEPS):\n    msg = llm(messages, tools)\n    if not msg.tool_calls: return msg.content\n    messages += [msg, *run_tools(msg.tool_calls)]\n```',
    'Call vs chain vs workflow vs agent':
      'A **call** is one request/response. A **chain** is a fixed sequence of calls. A **workflow** is a developer-written graph with branches/loops where an LLM may pick among predefined routes. An **agent** lets the model choose the next action at run time. The deciding question is always *who decides what happens next*.',
    'Where agents are useful':
      'Agents earn their cost on open-ended, multi-step tasks where the path depends on what is discovered: research across sources, debugging, incident investigation, coding tasks, data exploration, or customer issues that do not fit a known category. They also shine when the number of steps varies a lot between inputs.',
    'When a workflow is better':
      'If you can draw the steps as a flowchart, write the flowchart. Workflows are cheaper (fewer calls), faster, deterministic, unit-testable and easier to audit. Common examples: extraction pipelines, RAG Q&A, classification and routing, report generation with a fixed template.',
    'The components of an agent':
      'An agent = **model** (with reliable tool calling) + **instructions** (role, goal, rules, when to stop/escalate) + **tools** (typed, well-described actions) + **state/memory** (messages and structured data) + **control loop** (calls the model, executes tools, handles errors) + **stopping conditions** (final answer, max steps, budgets, approvals).',
  },
  videos: [
    { id: 'xdA0pGDiUPE', topic: 'Call vs chain vs workflow vs agent', note: 'Generative AI vs Agentic AI: what changes when the model can act.' },
    { id: 'GWnSsjT4V68', topic: 'The components of an agent', note: 'What agentic AI is and the building blocks behind it.' },
    { id: 'gm_lQG8fYjI', topic: 'The agent loop', note: 'Builds an end-to-end tool-using agent in LangChain.' },
    { id: 'wKr4s4hb8KA', topic: 'The agent loop', note: 'Euron project: implementing an AI agent with LangChain.' },
    { id: 'bAWujyAl1Kk', topic: 'When a workflow is better', note: 'Sequential workflows in LangGraph, the deterministic alternative to an agent.' },
  ],
  practice: {
    title: 'Agent or workflow? Build both',
    steps: [
      'Run the minimal agent loop above and print every step, token count and latency.',
      'Add a third tool (e.g. a calculator) and ask a question needing all three tools.',
      'Rewrite the same task as a workflow with one structured-output call plus code.',
      'Compare calls, tokens, latency and correctness over 10 sample questions.',
      'Write a one-paragraph decision: which design would you ship and why?',
    ],
    stretch: ['Add repeated-call detection: stop if the same tool is called with identical arguments twice in a row.'],
  },
};
