export default {
  summary:
    'A tour of the agent-framework landscape by building the same small agent in LangGraph, Google ADK, CrewAI, Agno and the OpenAI Agents SDK, then comparing them on abstraction level, control, state, multi-agent support, tools, MCP/A2A, observability, deployment and vendor flexibility so you choose on architecture, not hype.',
  difficulty: 'intermediate',
  estMinutes: 120,
  whyInterviewersAsk: [
    'Job descriptions list specific frameworks; interviewers want to know you understand what they abstract, not just their syntax.',
    '"Why did you pick X over Y?" is a standard follow-up on any agent project on your resume.',
    'Frameworks change fast; being able to reason from the underlying agent loop shows you will not be stuck when APIs change.',
    'Teams worry about lock-in, debugging opacity and deployment, so trade-off answers matter more than feature lists.',
  ],
  keyTerms: [
    { term: 'Agent loop', definition: 'The core every framework wraps: call the model with tools → execute requested tools → feed results back → repeat until a final answer or a stop condition.' },
    { term: 'Abstraction level', definition: 'How much of the loop, prompts and coordination the framework decides for you. Low-level = you write the control flow; high-level = you declare roles and tasks.' },
    { term: 'Graph orchestration', definition: 'Expressing control flow as explicit nodes and edges over typed state (LangGraph, also workflow agents in ADK and Flows in CrewAI).' },
    { term: 'Role-based crew', definition: 'CrewAI\'s model: agents with a role, goal and backstory are assigned tasks and collaborate under a sequential or hierarchical process.' },
    { term: 'Handoff', definition: 'Transferring control of a conversation to another agent (first-class in the OpenAI Agents SDK; similar ideas in ADK transfers and Agno teams).' },
    { term: 'Session', definition: 'Framework-managed conversation history/state per user or thread (ADK SessionService, Agents SDK sessions, Agno storage, LangGraph checkpointer).' },
    { term: 'Guardrail', definition: 'A check that runs on inputs or outputs and can block a run, e.g. the Agents SDK `input_guardrail` with a tripwire.' },
    { term: 'Runtime / serving layer', definition: 'The part that exposes agents as services with APIs, sessions and monitoring: LangGraph Platform/server, ADK api_server and Agent Engine, Agno AgentOS.' },
  ],
  concept: {
    analogy:
      'Agent frameworks are like ways to build furniture. **LangGraph** is a well-equipped workshop: you design every joint yourself and the result is exactly what you want. **CrewAI** is hiring a small team with job titles and letting them organise the work. **Agno** is a modular kit with a showroom (AgentOS) included. **Google ADK** is a full workshop plus a delivery truck to Google Cloud. The **OpenAI Agents SDK** is a minimal, very good toolset: a few primitives that cover most jobs. All of them build the same thing underneath: a table with legs (the agent loop). Knowing how a table stands lets you use any kit.',
    plain:
      'Every framework runs the same loop: model decides, tools run, results go back, repeat. They differ in what they add around it: how you describe control flow (code, graph, roles), how state and memory persist, how multiple agents coordinate, how tools and MCP servers plug in, how you see what happened (tracing), and how you deploy. Pick the one whose defaults match your problem, and keep your tools and business logic framework-agnostic so you can switch.',
    precise:
      '| | LangGraph | Google ADK | CrewAI | Agno | OpenAI Agents SDK |\n|---|---|---|---|---|---|\n| **Abstraction** | Low (graph runtime) | Mid (agents + workflow agents) | High (roles/tasks) + Flows | Mid-high (agents/teams/workflows) | Low-mid (few primitives) |\n| **Control over execution** | Explicit nodes/edges | LLM transfer or Sequential/Parallel/Loop agents | Process (sequential/hierarchical); Flows for explicit | Workflows for deterministic steps | Code-first loop, handoffs |\n| **State & persistence** | Checkpointers (SQLite/Postgres), time travel | SessionService + state, memory services | Crew memory; Flow state (Pydantic) | Built-in DB storage, memory | Sessions (e.g. SQLite) |\n| **Multi-agent** | Subgraphs, supervisors, Send | `sub_agents`, workflow agents, AgentTool | Crews (native) | Teams (native) | Handoffs, agents-as-tools |\n| **Tools** | LangChain tools/any function | Functions, built-ins (Google Search), OpenAPI | Decorated tools, tool packages | Large toolkit library, functions | `@function_tool`, hosted tools |\n| **MCP / A2A** | MCP via adapters | MCP toolset; A2A support | MCP adapters | MCP tools | MCP servers built in |\n| **Observability** | LangSmith, OTel | Dev UI (`adk web`), Cloud Trace, OTel | Built-in tracing, integrations | AgentOS UI, monitoring | Built-in tracing dashboard, processors |\n| **Deployment** | LangGraph Platform / your FastAPI | Cloud Run, Vertex AI Agent Engine, any container | Your service or CrewAI platform | AgentOS (FastAPI) anywhere | Your service |\n| **Model flexibility** | Any provider | Gemini-first, others via LiteLLM | Any via LiteLLM | Many providers | OpenAI-first, others via LiteLLM/compatible APIs |\n\n(Ecosystems move quickly; verify current feature status in each project\'s docs before committing.)',
    internals: [
      {
        heading: '1. The common core you must be able to explain',
        body:
          '```python\nwhile steps < MAX_STEPS:\n    reply = model(messages, tools=tool_schemas)\n    if not reply.tool_calls:\n        return reply.content\n    for call in reply.tool_calls:\n        result = run_tool(call.name, call.args)   # validate, time out, catch errors\n        messages.append(tool_message(call.id, result))\n    steps += 1\n```\n\nEvery framework is this loop plus: tool schema generation from Python functions, session/state storage, multi-agent routing, guardrails, tracing and a serving layer. If you can explain this loop, you can debug any framework by asking "which part of the loop is it doing for me?"',
      },
      {
        heading: '2. Three orchestration philosophies',
        body:
          '- **Explicit graph** (LangGraph, CrewAI Flows, ADK workflow agents): you decide the control flow; the LLM fills in steps. Predictable, testable, great for long-running and approval-gated work.\n- **Role-based collaboration** (CrewAI Crews, Agno Teams): you describe who does what; the framework coordinates. Fast to prototype, less precise control.\n- **Lightweight loop + handoffs** (OpenAI Agents SDK): a minimal runner, tools and handoffs; you add structure in plain Python where needed.',
      },
      {
        heading: '3. How to keep your options open',
        body:
          '- Write tools as **plain typed Python functions** (or an MCP server) so every framework can use them.\n- Keep prompts, business rules and evals outside framework objects.\n- Use **OpenTelemetry**-compatible tracing so observability survives a migration.\n- Expose agents behind your own API contract (`POST /runs`, SSE events) so the UI does not care which framework runs underneath.',
      },
    ],
  },
  animations: [
    {
      title: 'What a framework wraps around the agent loop',
      nodes: [
        { id: 'user', label: 'User / API', icon: 'user' },
        { id: 'runner', label: 'Runner', sub: 'framework core', icon: 'agent' },
        { id: 'llm', label: 'Model', sub: 'any provider', icon: 'llm' },
        { id: 'tools', label: 'Tools / MCP', icon: 'tool' },
        { id: 'session', label: 'Session store', icon: 'db' },
        { id: 'trace', label: 'Tracing', icon: 'eye' },
      ],
      steps: [
        { from: 'user', to: 'runner', label: 'run(agent, input, session)', detail: 'Every framework exposes a "run this agent on this input" entry point: Runner.run, crew.kickoff, agent.run, graph.invoke, ADK Runner.' },
        { from: 'runner', to: 'session', label: 'Load history/state', detail: 'The framework restores prior messages and state for this user/thread: checkpointer, SessionService, Agno storage or Agents SDK session.' },
        { from: 'runner', to: 'llm', label: 'Prompt + tool schemas', detail: 'Tool schemas are generated from your function signatures and docstrings; instructions come from the agent definition.' },
        { from: 'llm', to: 'runner', label: 'tool_calls', detail: 'The model requests one or more tools, or a handoff/transfer to another agent.' },
        { from: 'runner', to: 'tools', label: 'Execute tools', detail: 'Local functions, built-in tools or remote MCP servers run; errors are turned into tool results.' },
        { from: 'tools', to: 'runner', label: 'Results', detail: 'Results are appended to context and the loop continues until a final answer or a limit (max turns/steps).' },
        { from: 'runner', to: 'trace', label: 'Spans for every step', detail: 'Model calls, tool calls, handoffs and guardrails are recorded so you can debug runs.' },
        { from: 'runner', to: 'user', label: 'Final output + new state saved', detail: 'The framework saves state to the session store and returns the result (often also a stream of events).' },
      ],
    },
    {
      title: 'Choosing a framework by architecture',
      nodes: [
        { id: 'need', label: 'Your requirements', icon: 'doc' },
        { id: 'control', label: 'Need explicit control?', sub: 'loops · HITL · durability', icon: 'code' },
        { id: 'roles', label: 'Role-based team?', icon: 'agent' },
        { id: 'cloud', label: 'Google Cloud / Gemini?', icon: 'cloud' },
        { id: 'pick', label: 'Decision', icon: 'chart' },
      ],
      steps: [
        { from: 'need', to: 'control', label: 'Long-running, approvals, resume?', detail: 'If yes, LangGraph (or CrewAI Flows / ADK workflow agents) gives explicit, checkpointed control flow.' },
        { from: 'need', to: 'roles', label: 'Content/research pipelines with clear roles?', detail: 'CrewAI Crews or Agno Teams get a collaborative prototype working fastest.' },
        { from: 'need', to: 'cloud', label: 'Deploying on GCP with Gemini?', detail: 'Google ADK integrates with Vertex AI Agent Engine, Cloud Run and A2A.' },
        { from: 'control', to: 'pick', label: 'Simple tools + handoffs?', detail: 'If control needs are light, the OpenAI Agents SDK (or a hand-written loop) keeps things minimal.' },
        { from: 'roles', to: 'pick', label: 'Validate with evals', detail: 'Prototype the same agent in two candidates and compare quality, latency, cost and debuggability.' },
        { from: 'cloud', to: 'pick', label: 'Check lock-in', detail: 'Keep tools as plain functions/MCP servers and tracing on OTel so switching later is cheap.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Google ADK: agent with a tool, run with the CLI and dev UI',
      language: 'python',
      code: `# uv add google-adk
# export GOOGLE_API_KEY=...        (Gemini API key from AI Studio)
#
# Folder layout ADK expects:
#   fx_agent/__init__.py   ->  from . import agent
#   fx_agent/agent.py      ->  this file
from google.adk.agents import Agent

RATES = {("USD", "INR"): 84.2, ("EUR", "INR"): 91.5, ("USD", "EUR"): 0.92}


def get_exchange_rate(base: str, target: str) -> dict:
    """Return the exchange rate from base currency to target currency (ISO codes)."""
    rate = RATES.get((base.upper(), target.upper()))
    if rate is None:
        return {"status": "error", "error_message": f"No rate for {base}->{target}"}
    return {"status": "success", "rate": rate}


root_agent = Agent(
    name="fx_agent",
    model="gemini-2.5-flash",
    description="Converts amounts between currencies.",
    instruction=(
        "Use get_exchange_rate to convert amounts. Show the rate used and the result. "
        "If the tool returns an error, say which pair is unsupported."
    ),
    tools=[get_exchange_rate],
)

# Run it:
#   adk run fx_agent          # terminal chat
#   adk web                   # dev UI with events, state and traces per step
#   adk api_server            # local HTTP API
#   adk deploy cloud_run ...  # or deploy to Vertex AI Agent Engine`,
      explanation:
        'ADK discovers `root_agent` in the package. Plain functions become tools (docstring and type hints build the schema); returning a dict with a `status` is the ADK convention for clear tool results. The **dev UI** (`adk web`) shows each event, tool call and state change, which reflects ADK\'s focus on building, debugging, evaluating (`adk eval`) and deploying agents. Multi-agent setups use `sub_agents=[...]` or workflow agents (`SequentialAgent`, `ParallelAgent`, `LoopAgent`).',
      output: `$ adk run fx_agent
[user]: convert 250 USD to INR
[fx_agent]: Using a rate of 84.2 INR per USD, 250 USD is 21,050 INR.`,
    },
    {
      title: 'CrewAI: a role-based Crew, then the same logic as a Flow',
      language: 'python',
      code: `# uv add crewai
# export OPENAI_API_KEY=sk-...
from crewai import Agent, Crew, Process, Task
from crewai.flow.flow import Flow, listen, start
from crewai.tools import tool
from pydantic import BaseModel

RATES = {("USD", "INR"): 84.2, ("EUR", "INR"): 91.5}


@tool("get_exchange_rate")
def get_exchange_rate(base: str, target: str) -> str:
    """Return the exchange rate from base to target currency (ISO codes)."""
    rate = RATES.get((base.upper(), target.upper()))
    return f"{rate}" if rate else f"No rate for {base}->{target}"


analyst = Agent(
    role="FX analyst",
    goal="Convert amounts accurately and show the rate used",
    backstory="You work on a treasury desk and never guess rates.",
    tools=[get_exchange_rate],
    llm="gpt-4o-mini",
)
writer = Agent(
    role="Customer writer",
    goal="Explain conversions to customers in one friendly sentence",
    backstory="You write clear, short customer messages.",
    llm="gpt-4o-mini",
)

convert = Task(
    description="Convert {amount} {base} to {target}.",
    expected_output="The rate and the converted amount.",
    agent=analyst,
)
explain = Task(
    description="Write a one-sentence customer message from the conversion.",
    expected_output="One sentence.",
    agent=writer,
)

crew = Crew(agents=[analyst, writer], tasks=[convert, explain], process=Process.sequential)
print(crew.kickoff(inputs={"amount": 250, "base": "USD", "target": "INR"}).raw)


# Flows: explicit, event-driven steps with typed state; crews can be called inside steps
class FxState(BaseModel):
    amount: float = 250
    rate: float = 0.0
    message: str = ""


class FxFlow(Flow[FxState]):
    @start()
    def fetch_rate(self):
        self.state.rate = RATES[("USD", "INR")]  # deterministic step, no LLM

    @listen(fetch_rate)
    def compose(self):
        self.state.message = f"{self.state.amount} USD = {self.state.amount * self.state.rate:,.0f} INR"
        return self.state.message


print(FxFlow().kickoff())`,
      explanation:
        'A **Crew** is declarative: agents have a role/goal/backstory, tasks have descriptions and expected outputs, and `Process.sequential` passes each task\'s output to the next (`Process.hierarchical` adds a manager agent). `{amount}` placeholders are filled from `kickoff(inputs=...)`. A **Flow** is the controlled counterpart: methods decorated with `@start`/`@listen` (and `@router`) form an explicit event-driven graph over typed Pydantic state, and individual steps can run a Crew when autonomy is useful.',
      output: `Good news! Your 250 USD converts to about 21,050 INR at today's rate of 84.2.
250 USD = 21,050 INR`,
    },
    {
      title: 'Agno: an Agent, a Team, and serving them with AgentOS',
      language: 'python',
      code: `# uv add agno openai fastapi uvicorn
# export OPENAI_API_KEY=sk-...
# Save as main.py, then: python main.py  (serves an API on http://localhost:7777)
from agno.agent import Agent
from agno.models.openai import OpenAIChat
from agno.os import AgentOS
from agno.team import Team

RATES = {("USD", "INR"): 84.2, ("EUR", "INR"): 91.5}


def get_exchange_rate(base: str, target: str) -> str:
    """Return the exchange rate from base to target currency (ISO codes)."""
    rate = RATES.get((base.upper(), target.upper()))
    return str(rate) if rate else f"No rate for {base}->{target}"


fx_agent = Agent(
    name="FX Agent",
    model=OpenAIChat(id="gpt-4o-mini"),
    tools=[get_exchange_rate],
    instructions="Convert currencies with the tool. Show the rate used.",
    markdown=True,
)

writer = Agent(
    name="Writer",
    model=OpenAIChat(id="gpt-4o-mini"),
    instructions="Turn results into a short, friendly customer message.",
)

support_team = Team(
    name="FX Support Team",
    model=OpenAIChat(id="gpt-4o-mini"),
    members=[fx_agent, writer],
    instructions="Use the FX Agent for numbers and the Writer for the final message.",
)

agent_os = AgentOS(agents=[fx_agent], teams=[support_team])
app = agent_os.get_app()  # a FastAPI app exposing agents/teams as endpoints

if __name__ == "__main__":
    fx_agent.print_response("Convert 250 USD to INR")
    agent_os.serve(app="main:app")`,
      explanation:
        'Agno keeps the agent definition compact: model, tools (plain functions), instructions. A **Team** coordinates member agents with a team leader model; **Workflows** (not shown) are for deterministic, step-by-step pipelines when you do not want the leader to decide. **AgentOS** is the production runtime layer: it wraps your agents and teams in a FastAPI app with endpoints for runs and sessions, and connects to Agno\'s control-plane UI for chatting, inspecting sessions and monitoring.',
      output: `┃ Using a rate of 84.2, 250 USD = 21,050 INR.
INFO  Starting AgentOS on http://localhost:7777`,
    },
    {
      title: 'OpenAI Agents SDK: tools, session memory, an input guardrail and tracing',
      language: 'python',
      code: `# uv add openai-agents
# export OPENAI_API_KEY=sk-...
from pydantic import BaseModel

from agents import (
    Agent, GuardrailFunctionOutput, InputGuardrailTripwireTriggered,
    Runner, SQLiteSession, function_tool, input_guardrail, trace,
)

RATES = {("USD", "INR"): 84.2, ("EUR", "INR"): 91.5}


@function_tool
def get_exchange_rate(base: str, target: str) -> str:
    """Return the exchange rate from base to target currency (ISO codes)."""
    rate = RATES.get((base.upper(), target.upper()))
    return str(rate) if rate else f"No rate for {base}->{target}"


class TopicCheck(BaseModel):
    is_currency_question: bool


checker = Agent(name="Topic checker", instructions="Is this about currency conversion?",
                output_type=TopicCheck, model="gpt-4o-mini")


@input_guardrail
async def only_fx(ctx, agent, user_input):
    res = await Runner.run(checker, user_input, context=ctx.context)
    return GuardrailFunctionOutput(output_info=res.final_output,
                                   tripwire_triggered=not res.final_output.is_currency_question)


fx_agent = Agent(
    name="FX agent",
    instructions="Convert currencies with the tool and show the rate used.",
    tools=[get_exchange_rate],
    input_guardrails=[only_fx],
    model="gpt-4o-mini",
)

session = SQLiteSession("user-123", "conversations.db")  # remembers prior turns

with trace("fx-demo"):  # groups both runs into one trace in the dashboard
    r1 = Runner.run_sync(fx_agent, "Convert 250 USD to INR", session=session)
    print(r1.final_output)
    r2 = Runner.run_sync(fx_agent, "And the same amount in EUR to INR?", session=session)
    print(r2.final_output)
    try:
        Runner.run_sync(fx_agent, "Write me a poem about cats", session=session)
    except InputGuardrailTripwireTriggered:
        print("Blocked by guardrail")`,
      explanation:
        'A handful of primitives: **Agent**, **Runner**, **function tools**, **handoffs** (see M5.6), **guardrails** and **sessions**. The session stores history so the second question ("the same amount") resolves correctly. The input guardrail runs a cheap classifier agent and trips before the main agent spends tokens. Tracing is on by default; `trace()` groups runs into one workflow you can inspect step by step. This is the "lightweight SDK" end of the spectrum: you add graph-like structure in Python only when you need it.',
      output: `At 84.2 INR per USD, 250 USD is 21,050 INR.
At 91.5 INR per EUR, 250 EUR is 22,875 INR.
Blocked by guardrail`,
    },
  ],
  gotchas: [
    { title: 'Choosing by GitHub stars', body: 'Popularity says little about fit. Decide on control-flow needs, persistence, deployment target and model vendor, then prototype two candidates on the same task with the same evals.' },
    { title: 'Business logic trapped in framework objects', body: 'If tools, prompts and rules only exist as CrewAI tasks or ADK agent definitions, migrating is a rewrite. Keep tools as plain functions or MCP servers and logic in your own modules.' },
    { title: 'High-level abstractions hiding prompts', body: 'Role/backstory frameworks build prompts for you. When quality drops you must find and inspect the real prompt in traces. Turn on verbose/tracing from day one.' },
    { title: 'Fast-moving APIs', body: 'Agent frameworks ship breaking changes often (renamed classes, new defaults). Pin versions, read changelogs, and keep a small smoke-test suite that runs your agent end to end.' },
    { title: 'Assuming framework = production', body: 'A framework does not give you auth, rate limits, budgets, idempotency or evals by default. Those are still your job, whichever framework you use.' },
  ],
  productionReality:
    '**What teams actually hit**\n\n- **Debugging opacity**: "the crew went off on a tangent." Fix: tracing (LangSmith, Agents SDK traces, ADK dev UI/Cloud Trace, AgentOS, or OpenTelemetry via OpenInference/OpenLLMetry) and inspecting the actual prompts sent.\n- **Upgrades**: minor version bumps change behaviour. Pin, run evals in CI, upgrade deliberately.\n- **State in production**: in-memory sessions are defaults in many quickstarts; switch to Postgres/SQLite/managed stores before launch.\n- **Vendor coupling**: Gemini-first (ADK) or OpenAI-first (Agents SDK) defaults are fine, but check how other models are supported (often via LiteLLM) if multi-provider matters.\n- **Hybrid stacks are normal**: e.g. LangGraph for orchestration, MCP servers for tools, A2A to talk to another team\'s ADK agent, OTel for tracing. Framework choice is per system, not per company.',
  tradeoffs: [
    { option: 'LangGraph', pros: 'Explicit control flow, checkpointing, HITL, time travel, provider-agnostic', cons: 'More concepts and code; you design everything', useWhen: 'Long-running, stateful, approval-gated agents' },
    { option: 'Google ADK', pros: 'Agents + workflow agents, dev UI, evals, GCP deployment, A2A', cons: 'Gemini/GCP-centric defaults; younger ecosystem', useWhen: 'Teams on Google Cloud or needing Agent Engine deployment' },
    { option: 'CrewAI', pros: 'Very fast role-based prototypes; Flows for control', cons: 'Less fine-grained control in Crews; prompts are generated', useWhen: 'Research/content pipelines with clear roles' },
    { option: 'Agno', pros: 'Compact API, teams, workflows, AgentOS runtime', cons: 'Smaller ecosystem than LangChain; API changed across major versions', useWhen: 'Teams wanting agents served as APIs quickly' },
    { option: 'OpenAI Agents SDK', pros: 'Minimal primitives, handoffs, guardrails, built-in tracing', cons: 'Fewer orchestration constructs; OpenAI-first', useWhen: 'Code-first agents with handoffs and light structure' },
  ],
  interview: [
    { level: 'basic', q: 'What do agent frameworks actually do for you?', a: 'They wrap the agent loop (model → tool calls → results → repeat) and add: tool schema generation from functions, session/state persistence, multi-agent routing (handoffs, teams, graphs), guardrails, tracing and a serving/deployment layer. None of them remove the need for budgets, idempotency, evals and security, which stay your responsibility.' },
    { level: 'basic', q: 'How is CrewAI different from LangGraph?', a: 'CrewAI is **role-based and high-level**: you declare agents (role, goal, backstory) and tasks, and the crew collaborates under a sequential or hierarchical process; Flows add explicit event-driven control. LangGraph is **low-level and explicit**: you write the graph of nodes and edges over typed state with checkpointing and interrupts. CrewAI is faster to prototype; LangGraph gives more precise control and durability.' },
    { level: 'intermediate', q: 'What is Google ADK and what does it emphasise?', a: 'Google\'s open-source Agent Development Kit. It provides LLM agents, workflow agents (Sequential, Parallel, Loop), sessions and state, tools (functions, built-ins, OpenAPI, MCP), multi-agent composition via sub_agents, a dev UI for step-by-step debugging, an eval tool and deployment to Cloud Run or Vertex AI Agent Engine, plus A2A support. The emphasis is the whole lifecycle: build, debug, evaluate, deploy.' },
    { level: 'intermediate', q: 'Agno Agents vs Teams vs Workflows?', a: 'An **Agent** is one model with tools and instructions acting autonomously. A **Team** is several agents coordinated by a leader model that delegates and combines results. A **Workflow** is deterministic, step-by-step orchestration you write explicitly, used when you want predictable execution rather than model-chosen coordination. AgentOS serves all of them as an API.' },
    { level: 'intermediate', q: 'What are handoffs and guardrails in the OpenAI Agents SDK?', a: 'A **handoff** lets one agent transfer the conversation to another specialist agent, which the model invokes like a tool. A **guardrail** is a check on input or output (often a cheap classifier agent) that runs alongside the main agent and raises a tripwire exception to block the run when triggered. Together with sessions and built-in tracing they cover most needs with very few concepts.' },
    { level: 'intermediate', q: 'How would you compare frameworks for a new project?', a: 'Score them on abstraction level, control over execution, state/persistence, multi-agent support, tool integrations, MCP/A2A support, debugging/observability, deployment, and vendor/model flexibility, weighted by what the project needs. Then build the same small agent in the top two, run the same eval set and compare quality, latency, cost and how easy failures were to debug.' },
    { level: 'advanced', q: 'You built a CrewAI prototype; now it needs approvals, resumable runs and strict step order. What do you do?', a: 'Those are explicit control-flow and durability requirements. Options: move orchestration into CrewAI Flows with persisted state and an approval step, or migrate orchestration to LangGraph with a Postgres checkpointer and `interrupt()`, keeping the same tools. Because the tools are plain functions/MCP servers, the migration only touches orchestration. I would decide by prototyping the approval and resume path in both.' },
    { level: 'advanced', q: 'How do you avoid lock-in to an agent framework?', a: 'Keep tools as typed Python functions or MCP servers, keep prompts and business rules in your own modules, put agents behind your own API contract (runs + event stream), use OpenTelemetry-compatible tracing, and maintain a framework-independent eval suite. Then the framework is just the orchestration layer, replaceable in days rather than months.' },
    { level: 'advanced', q: 'Explain the trade-off between a lightweight SDK loop and a graph framework.', a: 'A lightweight loop (Agents SDK, a hand-written loop) is quick, transparent and flexible: the model decides the next step and you add structure in code when needed. A graph framework makes control flow explicit and adds durable checkpoints, interrupts, parallel branches and step-level inspection, at the cost of more concepts and boilerplate. Short-lived assistants favour the loop; long-running, auditable or approval-heavy processes favour the graph.' },
  ],
  quiz: [
    { q: 'Which framework is built around explicit nodes, edges and checkpointed state?', options: ['CrewAI Crews', 'LangGraph', 'Agno Teams', 'OpenAI Agents SDK handoffs'], answer: 1, explain: 'LangGraph is a low-level graph/state runtime with checkpointers and interrupts.' },
    { q: 'In CrewAI, what offers more controlled, workflow-style orchestration than a Crew?', options: ['Backstories', 'Flows', 'Hierarchical process only', 'Tools'], answer: 1, explain: 'Flows use @start/@listen/@router over typed state for explicit control.' },
    { q: 'Which ADK construct runs sub-agents in a fixed order?', options: ['LoopAgent', 'ParallelAgent', 'SequentialAgent', 'AgentTool'], answer: 2, explain: 'SequentialAgent executes its sub-agents one after another.' },
    { q: 'What is Agno\'s AgentOS for?', options: ['Training models', 'Serving agents/teams as an API with sessions and monitoring', 'Vector search', 'Prompt compression'], answer: 1, explain: 'AgentOS is the runtime layer exposing agents as a FastAPI service.' },
    { q: 'In the OpenAI Agents SDK, how is a run blocked when input is off-topic?', options: ['A handoff', 'An input guardrail tripwire', 'max_turns', 'A session'], answer: 3 - 2, explain: 'Input guardrails raise InputGuardrailTripwireTriggered when the tripwire fires.' },
    { q: 'Best way to reduce framework lock-in?', options: ['Write tools inside framework classes', 'Keep tools as plain functions/MCP servers and agents behind your own API', 'Use the highest-level framework', 'Avoid tracing'], answer: 1, explain: 'Portable tools and contracts make the orchestration layer swappable.' },
  ],
  cheatsheet: [
    { k: 'Core loop', v: 'model → tool_calls → run tools → append results → repeat until answer or limit' },
    { k: 'LangGraph', v: 'StateGraph, checkpointer, interrupt(); explicit control, durability' },
    { k: 'Google ADK', v: 'Agent(name, model, instruction, tools) · sub_agents · Sequential/Parallel/Loop · adk web/run/deploy' },
    { k: 'CrewAI', v: 'Agent(role, goal, backstory) + Task + Crew(process) · Flow[@start/@listen]' },
    { k: 'Agno', v: 'Agent(model, tools) · Team(members) · Workflow · AgentOS(get_app/serve)' },
    { k: 'OpenAI Agents SDK', v: 'Agent · Runner · @function_tool · handoffs · guardrails · sessions · tracing' },
    { k: 'Compare on', v: 'abstraction · control · state · multi-agent · tools · MCP/A2A · observability · deploy · vendor' },
    { k: 'Explicit flow wins', v: 'approvals, resume, strict order, audit, long runs' },
    { k: 'Role-based wins', v: 'fast prototypes of collaborative content/research tasks' },
    { k: 'Anti lock-in', v: 'plain-function/MCP tools · own API contract · OTel tracing · framework-free evals' },
  ],
  commonWrongAnswers: [
    { wrong: '"Framework X is the best agent framework."', right: 'Each fits different architectures; choose by control, state, deployment and vendor needs, validated with evals.' },
    { wrong: '"Using a framework means I don\'t need to understand the agent loop."', right: 'Debugging any framework requires knowing which part of the loop it is doing for you.' },
    { wrong: '"Multi-agent frameworks are required for multi-step tasks."', right: 'A single agent or explicit workflow often handles multi-step tasks better and cheaper.' },
  ],
  topicNotes: {
    'One agent, several frameworks':
      'Build the same small agent (one or two tools, a short conversation) in each framework. You will see the identical loop underneath and notice what each adds: schema generation, sessions, routing, tracing, serving. Keep the tool code shared so differences come only from the framework.',
    'Graph-based, stateful orchestration':
      'LangGraph models execution as typed state plus nodes and edges, run in super-steps with checkpoints per thread. The prebuilt agent is a one-liner on top:\n\n```python\nfrom langgraph.prebuilt import create_react_agent\nagent = create_react_agent("openai:gpt-4o-mini", tools=[get_exchange_rate])\nagent.invoke({"messages": [("user", "250 USD to INR?")]})\n```',
    'Where explicit control flow wins':
      'Use LangGraph when you need mandatory steps, bounded loops, branch-specific logic, durable long runs, human approval via `interrupt()`, parallel fan-out with reducers, or step-by-step audit and time travel. These are hard to bolt onto a free-form loop later.',
    "Google's ADK":
      'ADK provides `Agent`/`LlmAgent` with tools, workflow agents (`SequentialAgent`, `ParallelAgent`, `LoopAgent`), sessions and state via a `SessionService`, multi-agent composition with `sub_agents` and `AgentTool`, MCP toolsets, and A2A support for exposing or consuming remote agents. It is Gemini-first but supports other models via LiteLLM.',
    'Building, debugging & deploying agents':
      'ADK emphasises the lifecycle: `adk web` shows every event, tool call and state change; `adk eval` runs evaluation sets; `adk api_server` serves locally; `adk deploy` targets Cloud Run or Vertex AI Agent Engine. It treats agents as software systems to test and operate, not just an LLM call.',
    'Crews and Flows':
      'A **Crew** groups agents (role, goal, backstory, tools) and tasks (description, expected_output) under a process: sequential or hierarchical with a manager. A **Flow** is an event-driven, typed-state workflow using `@start`, `@listen` and `@router`, where individual steps can kick off crews.',
    'Role-based vs graph orchestration':
      'Role-based orchestration lets the framework coordinate agents from natural-language roles: quick to set up, but control and reproducibility are weaker. Graph orchestration makes every transition explicit and testable but takes more design. Many teams prototype with roles and harden critical paths with explicit flows.',
    'Agents, Teams & Workflows':
      'In Agno, an **Agent** acts autonomously with tools; a **Team** has a leader that delegates to member agents and merges results; a **Workflow** is deterministic code-defined steps. The distinction maps to autonomy vs coordination vs predictability.',
    'The production runtime layer':
      'Agno\'s **AgentOS** wraps agents, teams and workflows in a FastAPI app (`AgentOS(...).get_app()`) with run and session endpoints, storage and a control-plane UI for testing and monitoring. It shows a general idea: an agent system ships as a service with APIs, persistence and observability.',
    'Code-first agents with handoffs':
      'The OpenAI Agents SDK centres on `Agent`, `Runner`, `@function_tool`, `handoffs`, `input/output guardrails`, `sessions` and built-in tracing. Specialists are separate agents reached by handoff or via `agent.as_tool()`, all in plain Python.',
    'Lightweight SDK vs graph frameworks':
      'An SDK-style loop keeps concepts minimal and lets the model choose the next step; you add structure in Python. Graph frameworks make structure the primary artefact and add durability and interrupts. Choose based on how much determinism, persistence and auditability the task needs.',
    'Abstraction level':
      'From lowest to highest: hand-written loop → LangGraph → OpenAI Agents SDK → ADK/Agno → CrewAI Crews. Higher abstraction means faster starts but more hidden prompts and behaviour; lower means more code but full visibility.',
    'Control over execution':
      'Ask who decides the next step: your code (graphs, Flows, workflow agents, Agno Workflows) or the model (free loops, crews, teams, handoffs). Production systems usually mix both: deterministic skeleton, model-driven steps inside.',
    'State & persistence':
      'Compare where history and state live and whether runs can resume: LangGraph checkpointers with time travel, ADK SessionService and memory services, Agents SDK sessions, Agno database storage, CrewAI memory and Flow state. Check that a durable backend exists before production.',
    'Multi-agent support':
      'Native constructs differ: LangGraph subgraphs and Send, ADK `sub_agents` and workflow agents, CrewAI crews and hierarchical process, Agno teams, Agents SDK handoffs and agents-as-tools. All can build supervisor and handoff patterns; the question is how explicit and debuggable they are.',
    'Tool integrations':
      'All turn typed Python functions into tools. Differences are in ecosystems (LangChain integrations, Agno toolkits, CrewAI tool packages, ADK built-ins like Google Search and OpenAPI tools, OpenAI hosted tools such as web and file search). Keep custom tools framework-neutral.',
    'MCP & A2A support':
      'MCP support is now common (Agents SDK MCP servers, ADK MCP toolset, LangChain MCP adapters for LangGraph, Agno and CrewAI MCP tools), so tools exposed as MCP servers are portable across frameworks. A2A support is strongest in ADK and growing elsewhere; it matters when agents built by different teams must interoperate.',
    'Debugging & observability':
      'Look for step-level traces of model calls, tool calls, handoffs and state: LangSmith for LangGraph, ADK dev UI and Cloud Trace, the Agents SDK trace dashboard, AgentOS UI, CrewAI tracing. Prefer frameworks that export OpenTelemetry so traces land in your existing stack.',
    'Deployment':
      'Options range from "it is just Python, wrap it in FastAPI" (all of them) to managed runtimes: LangGraph Platform, Vertex AI Agent Engine and Cloud Run via `adk deploy`, Agno AgentOS, CrewAI\'s hosted platform. Consider persistence, scaling, streaming and auth, not just "can it run".',
    'Vendor & model flexibility':
      'LangGraph, CrewAI and Agno are provider-agnostic; ADK is Gemini-first and the Agents SDK OpenAI-first, both reaching other models through LiteLLM or compatible APIs. If you need to switch providers for cost or compliance, test that path early.',
  },
  videos: [
    { id: '31qyMKNB2RA', topic: 'Graph-based, stateful orchestration', note: 'LangChain vs LangGraph: why graph-based orchestration exists.' },
    { id: '_IPP7_Bi8uA', topic: 'Where explicit control flow wins', note: 'Persistence and time travel, features that make explicit graphs worth it.' },
    { id: 'FRZJu3V0lE0', topic: 'Crews and Flows', note: 'Implementing AI agents with CrewAI.' },
    { id: 'GBaQ3LGkZns', topic: 'Agents, Teams & Workflows', note: 'Implementing AI agents with Phidata (the framework now called Agno).' },
    { id: 'o0IzfLWx3PY', topic: 'Multi-agent support', note: 'Multi-agent system with Phidata/Agno.' },
    { id: 'UXNtNAiEEf0', topic: 'One agent, several frameworks', note: 'Implementing AI agents with LangGraph, to compare with the CrewAI and Phidata versions.' },
    { id: 'wKr4s4hb8KA', topic: 'One agent, several frameworks', note: 'Implementing AI agents with LangChain.' },
    { id: 'yZGjVA4uDc4', topic: 'MCP & A2A support', note: 'Building an MCP client with LangGraph.' },
    { id: 'ikzN6byFNWw', topic: 'Debugging & observability', note: 'LangSmith observability for LangGraph.' },
  ],
  practice: {
    title: 'Framework bake-off',
    steps: [
      'Write two framework-neutral tools (exchange rate and a "send summary email" stub) in a shared module.',
      'Implement the same FX support agent in LangGraph, Google ADK, CrewAI, Agno and the OpenAI Agents SDK.',
      'Run the same 10 prompts through each; record correctness, latency, tokens and how easy the trace was to read.',
      'Add one requirement (human approval before sending the email) and note how hard it is in each.',
      'Fill in the comparison table for your own project and write a one-paragraph recommendation.',
    ],
    stretch: [
      'Expose the tools as an MCP server and plug that server into three of the frameworks.',
      'Expose the ADK version over A2A and call it from the Agents SDK version.',
    ],
  },
};
