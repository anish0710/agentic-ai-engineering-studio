export default {
  summary:
    'The core reasoning patterns behind agents: ReAct (reason → act → observe), plan-first execution, dynamic re-planning, reflection/self-correction, and the stopping conditions that keep loops from running away, plus what all that extra thinking costs.',
  difficulty: 'intermediate',
  estMinutes: 100,
  whyInterviewersAsk: [
    'ReAct is the default mental model for tool-using agents; you are expected to explain it and write the loop without a framework.',
    'Plan-and-execute vs step-by-step is a classic design trade-off question (quality vs latency vs cost).',
    'Runaway loops and repeated tool calls are the most common agent bug in production; interviewers want concrete protections.',
    'Reflection sounds magical; strong candidates know when it helps (verifiable signals) and when it just burns tokens.',
  ],
  keyTerms: [
    { term: 'ReAct', definition: 'Reason + Act (Yao et al., 2022). The model interleaves a thought about what to do, an action (tool call), and the observation from that action, repeating until done.' },
    { term: 'Thought / Action / Observation', definition: 'The three parts of a ReAct step. With native tool calling the "action" is a structured tool call and the "observation" is the tool message.' },
    { term: 'Plan-and-execute', definition: 'A planner call first writes an ordered list of subtasks; an executor runs them; a re-planner can revise the remaining plan using results.' },
    { term: 'Re-planning', definition: 'Updating the remaining plan when a step fails or reveals new information, instead of blindly following the original plan.' },
    { term: 'Reflection', definition: 'A step where the model (or a second "critic" call) reviews an output or failure and produces feedback used for a retry.' },
    { term: 'Evaluator-optimizer', definition: 'A loop where one call generates and another evaluates against criteria, iterating until the evaluator passes it or a limit is reached.' },
    { term: 'Recursion / step limit', definition: 'A hard cap on loop iterations (e.g. LangGraph `recursion_limit`) that converts a runaway loop into a clean error.' },
    { term: 'Loop detection', definition: 'Detecting repeated identical actions (same tool + same args) or no progress, then nudging, re-planning or stopping.' },
  ],
  concept: {
    analogy:
      'A detective (ReAct) works one clue at a time: "I think the butler lied (thought), let me check the train ticket (action), it is dated Tuesday (observation), so now I will check..." A wedding planner (plan-and-execute) writes the full checklist first, books things in order and rewrites the checklist when the venue cancels. A good writer (reflection) drafts, re-reads with a critical eye, then revises. Each style is useful, and each costs more time than just answering.',
    plain:
      'ReAct means the model thinks a little, does one thing, looks at the result, and decides again. Planning means the model first writes the steps, then follows them, updating the plan when reality disagrees. Reflection means the model checks its own work (ideally against something objective, like a test result) and tries again. All three need hard limits so the loop always ends.',
    precise:
      'ReAct prompts a policy to emit interleaved reasoning traces and actions; observations from the environment are appended to context, grounding subsequent reasoning in real data and reducing hallucination relative to reasoning-only chain-of-thought. Plan-and-execute separates a planner (produces a task list, often with a stronger model) from an executor (often a cheaper ReAct agent per step) and a re-planner. Reflection (e.g. Reflexion, Shinn et al., 2023) adds a self-critique step whose verbal feedback is stored and conditions the next attempt. Termination is enforced by explicit stop criteria: a final-answer action, step/time/token budgets and progress checks.',
    internals: [
      {
        heading: '1. ReAct: text protocol vs native tool calling',
        body:
          'The original paper used a text format the code parsed:\n\n```text\nThought: I need the population of France.\nAction: search[France population 2024]\nObservation: About 68.4 million.\nThought: I have the answer.\nAction: finish[68.4 million]\n```\n\nToday you use **native tool calling** instead: the "Action" is a structured `tool_calls` entry and the "Observation" is a `role: "tool"` message. The idea is identical; parsing is far more reliable. Reasoning models (o-series, Claude extended thinking, Gemini thinking) do the "Thought" part internally.',
      },
      {
        heading: '2. Step-by-step vs plan-first',
        body:
          '| | Step-by-step (ReAct) | Plan-first (plan-and-execute) |\n|---|---|---|\n| Decides | One action at a time | Whole plan, then executes |\n| Good at | Exploration, unknown terrain | Long tasks with clear subgoals |\n| Weakness | Myopic, may wander or loop | Plan can be wrong; needs re-planning |\n| Cost | Big model on every step | Big model plans, small model executes |\n| Visibility | Hard to show progress | Plan doubles as a progress bar and approval point |',
      },
      {
        heading: '3. Reflection that works vs reflection that does not',
        body:
          'Reflection helps most when there is an **external signal**: a failing unit test, a SQL error, a schema validation error, a grader rubric, a citation that does not match the source. "Look at your answer and improve it" with no new information often just rephrases the answer (or talks the model out of a correct one). Prefer: run → check with code → reflect on the concrete error → retry, with a cap of 1–3 retries.',
      },
      {
        heading: '4. Loop protection toolkit',
        body:
          '- **Max steps / recursion limit** (always).\n- **Budgets**: tokens, dollars, wall-clock seconds.\n- **Repeat detection**: hash `(tool, sorted args)`; if seen N times, inject "You already tried this; try something else or finish" or stop.\n- **Progress check**: every K steps ask "is the goal closer?"; if not, re-plan or escalate.\n- **Explicit finish tool** with a schema, so "done" is validated, not guessed.\n- **Graceful exit**: return partial results and what was tried, not just an exception.',
      },
      {
        heading: '5. What planning costs',
        body:
          'Every planning, re-planning or reflection call adds a full LLM round-trip (often 1–10 s) and re-sends the context. A ReAct run of 6 steps might be 6 calls; plan-and-execute with re-planning after each step could be 1 + 6 + 6 = 13 calls. Measure quality gains on an eval set before keeping the extra steps; use small models for execution and critique where possible.',
      },
    ],
  },
  animations: [
    {
      title: 'ReAct loop with a self-correction',
      nodes: [
        { id: 'goal', label: 'Goal', sub: 'user task', icon: 'user' },
        { id: 'llm', label: 'Reason', sub: 'LLM thought', icon: 'brain' },
        { id: 'tool', label: 'Act', sub: 'SQL tool', icon: 'db' },
        { id: 'guard', label: 'Guard', sub: 'limits & repeats', icon: 'shield' },
      ],
      steps: [
        { from: 'goal', to: 'llm', label: '"Top 3 customers by revenue in 2025"', detail: 'The agent receives the goal plus tool schemas: list_tables, describe_table, run_sql.' },
        { from: 'llm', to: 'tool', label: 'Thought → run_sql(...)', detail: 'Thought: "I will guess the table is orders." It calls run_sql with a query on a table that may not exist.' },
        { from: 'tool', to: 'llm', label: 'Observation: no such table: orders', detail: 'The error is returned as an observation, not raised. This is the signal reflection needs.' },
        { from: 'llm', to: 'tool', label: 'Reflect → list_tables()', detail: 'Thought: "My assumption was wrong; inspect the schema first." The model changes strategy.' },
        { from: 'tool', to: 'llm', label: 'Observation: sales, customers', detail: 'Grounded in real data, the next query uses the correct table names.' },
        { from: 'llm', to: 'guard', label: 'Step 4 of 8', detail: 'Before each step the runtime checks step count, budget and whether the same call was already made.' },
        { from: 'guard', to: 'tool', label: 'Allowed: run_sql(JOIN ...)', detail: 'The corrected query runs and returns three rows.' },
        { from: 'llm', to: 'goal', label: 'Final answer + query used', detail: 'No more tool calls, so the loop stops naturally. The answer includes the SQL for transparency.' },
      ],
    },
    {
      title: 'Plan → execute → re-plan',
      nodes: [
        { id: 'planner', label: 'Planner', sub: 'strong model', icon: 'brain' },
        { id: 'plan', label: 'Plan state', sub: 'ordered subtasks', icon: 'doc' },
        { id: 'executor', label: 'Executor', sub: 'small ReAct agent', icon: 'agent' },
        { id: 'tools', label: 'Tools', icon: 'tool' },
        { id: 'out', label: 'Final report', icon: 'chart' },
      ],
      steps: [
        { from: 'planner', to: 'plan', label: 'Write 4 subtasks', detail: 'For "compare 3 vector DBs": 1) find pricing, 2) find benchmarks, 3) find features, 4) write comparison.' },
        { from: 'plan', to: 'executor', label: 'Run subtask 1', detail: 'The executor gets only the current subtask and relevant results, keeping its context small and cheap.' },
        { from: 'executor', to: 'tools', label: 'search + fetch', detail: 'The executor loops ReAct-style within the subtask, bounded by its own step limit.' },
        { from: 'executor', to: 'plan', label: 'Store result', detail: 'Results are written to structured state (past_steps), not just chat history.' },
        { from: 'plan', to: 'planner', label: 'Re-plan?', detail: 'The planner sees results so far. Benchmarks were not found for one DB, so it adds "check GitHub repo for benchmarks" and drops nothing else.' },
        { from: 'planner', to: 'out', label: 'All done → respond', detail: 'When the remaining plan is empty, the planner writes the final answer from accumulated results.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Hand-written ReAct agent with loop protection',
      language: 'python',
      code: `# uv add openai
import hashlib, json, time
from openai import OpenAI

client = OpenAI()
MODEL = "gpt-4.1-mini"

DB = {"customers": ["id", "name"], "sales": ["customer_id", "amount", "year"]}

def list_tables() -> dict:
    return {"tables": list(DB)}

def run_sql(query: str) -> dict:
    for name in ("orders", "invoices"):
        if name in query.lower():
            return {"error": f"no such table: {name}. Call list_tables first."}
    return {"rows": [["Acme", 9200], ["Globex", 7100], ["Initech", 5300]]}

TOOLS = {"list_tables": list_tables, "run_sql": run_sql}
SCHEMAS = [
    {"type": "function", "function": {"name": "list_tables",
        "description": "List table names in the analytics DB.",
        "parameters": {"type": "object", "properties": {}}}},
    {"type": "function", "function": {"name": "run_sql",
        "description": "Run a read-only SQL SELECT. Returns rows or an error.",
        "parameters": {"type": "object",
                       "properties": {"query": {"type": "string"}},
                       "required": ["query"]}}},
]

SYSTEM = ("You are a data analyst agent. Think briefly, then use tools. "
          "If a tool returns an error, reflect on why and change approach. "
          "When you have the answer, reply without calling tools.")

def react(goal: str, max_steps=8, max_seconds=60, max_repeats=2) -> str:
    messages = [{"role": "system", "content": SYSTEM},
                {"role": "user", "content": goal}]
    seen: dict[str, int] = {}
    start = time.monotonic()
    for step in range(1, max_steps + 1):
        if time.monotonic() - start > max_seconds:
            return "Stopped: time budget exceeded."
        msg = client.chat.completions.create(
            model=MODEL, messages=messages, tools=SCHEMAS).choices[0].message
        if not msg.tool_calls:
            return msg.content
        messages.append(msg)
        for call in msg.tool_calls:
            name, args = call.function.name, json.loads(call.function.arguments or "{}")
            key = hashlib.sha1(f"{name}{sorted(args.items())}".encode()).hexdigest()
            seen[key] = seen.get(key, 0) + 1
            if seen[key] > max_repeats:
                result = {"error": "You already made this exact call. Try a different action or finish."}
            else:
                result = TOOLS[name](**args)
            print(f"[{step}] {name}{args} -> {str(result)[:70]}")
            messages.append({"role": "tool", "tool_call_id": call.id,
                             "content": json.dumps(result)})
    return "Stopped: step limit reached. Partial progress is in the trace."

print(react("Who were our top 3 customers by revenue in 2025?"))`,
      explanation:
        'This is ReAct with native tool calling plus three layers of protection:\n\n- **max_steps** bounds iterations.\n- **max_seconds** bounds wall-clock time.\n- **repeat detection** hashes `(tool, args)` and turns a third identical call into a corrective observation.\n\nThe instructive error from `run_sql` ("Call list_tables first") is what makes the self-correction work: good error messages are part of the agent design.',
      output: '[1] run_sql{\'query\': \'SELECT ... FROM orders ...\'} -> {\'error\': \'no such table: orders. Call list_tables first.\'}\n[2] list_tables{} -> {\'tables\': [\'customers\', \'sales\']}\n[3] run_sql{\'query\': \'SELECT c.name, SUM(s.amount) ...\'} -> {\'rows\': [[\'Acme\', 9200], ...\nTop 3 customers in 2025: Acme (9,200), Globex (7,100), Initech (5,300).',
    },
    {
      title: 'Plan-and-execute with structured plans and re-planning',
      language: 'python',
      code: `# uv add openai pydantic
from openai import OpenAI
from pydantic import BaseModel, Field

client = OpenAI()

class Plan(BaseModel):
    steps: list[str] = Field(description="Remaining subtasks, in order")

class Replan(BaseModel):
    done: bool
    final_answer: str | None = None
    steps: list[str] = []

def llm_parse(prompt: str, schema, model="gpt-4.1"):
    return client.beta.chat.completions.parse(
        model=model, messages=[{"role": "user", "content": prompt}],
        response_format=schema).choices[0].message.parsed

def execute(step: str) -> str:
    # In a real system this is a small ReAct agent with tools.
    r = client.chat.completions.create(model="gpt-4.1-mini",
        messages=[{"role": "user", "content": f"Do this subtask concisely: {step}"}])
    return r.choices[0].message.content

def plan_and_execute(goal: str, max_rounds: int = 6) -> str:
    plan = llm_parse(f"Break this goal into 2-5 concrete subtasks.\\nGoal: {goal}", Plan)
    past: list[tuple[str, str]] = []
    for _ in range(max_rounds):
        if not plan.steps:
            break
        step = plan.steps[0]
        past.append((step, execute(step)))
        print("done:", step)
        history = "\\n".join(f"- {s}: {r[:300]}" for s, r in past)
        decision = llm_parse(
            f"Goal: {goal}\\nCompleted steps and results:\\n{history}\\n"
            f"Remaining plan: {plan.steps[1:]}\\n"
            "If the goal is achieved set done=true and write final_answer. "
            "Otherwise return the updated remaining steps (add, drop or reorder).",
            Replan)
        if decision.done:
            return decision.final_answer
        plan = Plan(steps=decision.steps)
    return "Stopped: round limit. Results so far: " + "; ".join(s for s, _ in past)

print(plan_and_execute("Explain the trade-offs between pgvector and Qdrant for a 10M-vector RAG app"))`,
      explanation:
        'The plan is **structured state** (a Pydantic list), not prose buried in chat history. After each step the re-planner either finishes or rewrites the *remaining* steps, which is how the agent adapts to new information. Note the model split: a stronger model plans and re-plans, a cheaper one executes.',
      output: 'done: Summarise pgvector architecture and scaling limits\ndone: Summarise Qdrant architecture and scaling features\ndone: Compare cost, ops burden and filtering for 10M vectors\npgvector keeps everything in Postgres (simpler ops, transactional joins) ...',
    },
    {
      title: 'Reflection against an objective signal (generate → test → fix)',
      language: 'python',
      code: `# uv add openai
import subprocess, sys, textwrap
from openai import OpenAI

client = OpenAI()

TESTS = textwrap.dedent("""
    from solution import slugify
    assert slugify("Hello World") == "hello-world"
    assert slugify("  AI  Engineering! ") == "ai-engineering"
    assert slugify("a--b") == "a-b"
    print("all tests passed")
""")

def ask(messages):
    return client.chat.completions.create(model="gpt-4.1-mini", messages=messages).choices[0].message.content

def strip_fences(code: str) -> str:
    fence = "\\x60" * 3  # three backticks
    lines = [l for l in code.strip().splitlines() if not l.strip().startswith(fence)]
    return "\\n".join(lines)

messages = [{"role": "user", "content":
    "Write a Python function slugify(text) -> str that lowercases, keeps a-z0-9, "
    "joins words with single hyphens and trims hyphens. Return only code."}]

for attempt in range(1, 4):
    code = strip_fences(ask(messages))
    open("solution.py", "w").write(code)
    open("test_solution.py", "w").write(TESTS)
    run = subprocess.run([sys.executable, "test_solution.py"], capture_output=True, text=True, timeout=20)
    if run.returncode == 0:
        print(f"attempt {attempt}: {run.stdout.strip()}")
        break
    print(f"attempt {attempt}: failed")
    messages += [{"role": "assistant", "content": code},
                 {"role": "user", "content": "Tests failed with:\\n" + run.stderr[-1500:] +
                  "\\nExplain the bug in one sentence, then return only the corrected code."}]
else:
    print("giving up after 3 attempts; escalate to a human")`,
      explanation:
        'Reflection is grounded in a **real error message** from running tests, which is what makes it effective. The retry cap (3) bounds cost. In production you would run generated code in a sandbox (container, E2B, Modal) rather than on your own machine.',
      output: 'attempt 1: failed\nattempt 2: all tests passed',
    },
    {
      title: 'Same ReAct agent with LangChain v1 / LangGraph (with a recursion limit)',
      language: 'python',
      code: `# uv add "langchain>=1.0" langchain-openai
from langchain.agents import create_agent
from langchain.tools import tool

@tool
def list_tables() -> list[str]:
    """List table names in the analytics DB."""
    return ["customers", "sales"]

@tool
def run_sql(query: str) -> str:
    """Run a read-only SQL SELECT and return rows as text."""
    return "Acme 9200 | Globex 7100 | Initech 5300"

agent = create_agent(
    model="openai:gpt-4.1-mini",
    tools=[list_tables, run_sql],
    system_prompt="You are a careful data analyst. Inspect tables before querying.",
)

result = agent.invoke(
    {"messages": [{"role": "user", "content": "Top 3 customers by 2025 revenue?"}]},
    config={"recursion_limit": 12},   # hard stop: raises GraphRecursionError
)
print(result["messages"][-1].content)`,
      explanation:
        '`create_agent` builds the same model → tools → model graph on top of LangGraph (it supersedes `langgraph.prebuilt.create_react_agent`). `recursion_limit` caps graph super-steps; catch `GraphRecursionError` to return a graceful message. Write the loop by hand first so you know exactly what this hides.',
      output: 'The top 3 customers by 2025 revenue are Acme (9,200), Globex (7,100) and Initech (5,300).',
    },
  ],
  gotchas: [
    { title: 'Reflection without a signal', body: '"Critique and improve your answer" with no new evidence often changes correct answers to wrong ones. Reflect on **test failures, validation errors, tool errors or rubric scores**.' },
    { title: 'Plans that never change', body: 'A plan written before any observation is a guess. If the executor never feeds results back to a re-planner, one bad assumption dooms the whole run.' },
    { title: 'Step limit as the only guard', body: 'A max-step limit stops infinite loops but still lets the agent burn 25 identical calls first. Add repeat detection and progress checks.' },
    { title: 'Raising instead of returning partial results', body: 'When a limit fires, return what was found and what was tried. A bare exception wastes all the work and gives users nothing.' },
    { title: 'Showing chain-of-thought to users', body: 'Raw thoughts can be wrong, leak system prompts or confuse users. Log them for debugging; show users a clean summary or the plan instead.' },
  ],
  productionReality:
    '**Typical failures:** the agent repeats the same failing call, a plan is followed after it became invalid, reflection loops that never converge, latency of 30–90 s from too many planning calls, and "finished" answers that skipped subtasks.\n\n**How to diagnose:** trace each step with LangSmith/Langfuse/OpenTelemetry spans, chart steps-per-run and retries-per-run, flag runs that hit limits, and replay them. Compare variants (ReAct vs plan-and-execute, with vs without reflection) on the same eval set and look at quality *and* p95 latency and cost.',
  tradeoffs: [
    { option: 'ReAct (step-by-step)', pros: 'Simple, adaptive, great for exploration', cons: 'Myopic, can wander, big model on every step', useWhen: 'Short tasks (< ~10 steps) with unknown paths' },
    { option: 'Plan-and-execute', pros: 'Better on long tasks, cheaper executors, visible progress, approval point', cons: 'Extra planning calls, bad plans need re-planning', useWhen: 'Long multi-part tasks with identifiable subgoals' },
    { option: 'Reflection / evaluator loop', pros: 'Fixes errors when there is a verifiable signal', cons: 'Adds 1+ calls per iteration, can over-correct', useWhen: 'Code, SQL, structured output, rubric-graded writing' },
  ],
  interview: [
    { level: 'basic', q: 'Explain the ReAct pattern.', a: 'ReAct interleaves **reasoning** and **acting**. At each step the model thinks about what to do, takes an action such as a tool call, receives the observation, and uses it to decide the next step, until it can answer. Grounding each thought in real observations reduces hallucination compared with pure chain-of-thought, and acting in small steps lets it adapt.' },
    { level: 'basic', q: 'How is modern ReAct different from the original paper?', a: 'The paper used a text protocol ("Thought:", "Action: search[...]", "Observation:") that code had to parse. Today providers support native tool calling, so actions are structured JSON tool calls and observations are tool messages. Reasoning models also do the "thought" internally. The loop is the same; it is just more reliable.' },
    { level: 'intermediate', q: 'Why write the agent loop by hand before using a framework?', a: 'Because frameworks hide the parts that break: message ordering with tool_call_ids, error handling, step limits, retries and context growth. Having written the loop, I can debug a LangGraph or OpenAI Agents SDK run, know what `recursion_limit` really bounds, and decide whether I need a framework at all.' },
    { level: 'intermediate', q: 'Compare step-by-step (ReAct) with plan-and-execute.', a: 'ReAct decides one action at a time: adaptive and simple, but myopic on long tasks and it uses the big model every step. Plan-and-execute writes a plan first, executes subtasks (often with a cheaper model), and re-plans with results. It handles long tasks better, gives visible progress and a natural human-approval point, but costs extra planning calls and depends on re-planning to recover from a bad plan.' },
    { level: 'intermediate', q: 'When does reflection actually improve results?', a: 'When there is an external, verifiable signal: failing tests, compiler or SQL errors, schema validation, a rubric-based grader or a citation check. Then the model reflects on concrete evidence and fixes it. Self-critique with no new information often just rephrases or even degrades correct answers. I cap reflection at 1–3 rounds and measure the gain on evals.' },
    { level: 'intermediate', q: 'What stopping conditions do you put on an agent?', a: 'Natural finish (no tool calls, or an explicit finish tool with a validated schema), a max-step/recursion limit, token/cost and wall-clock budgets, repeat detection for identical calls, a no-progress check, and human interrupts for consequential actions. When any limit fires I return partial results and a summary of what was tried.' },
    { level: 'advanced', q: 'Your agent keeps calling the same search tool with the same query. How do you fix it?', a: 'First read traces to see why: often the tool result is empty or unhelpful and the error does not suggest an alternative. Fixes: make the tool return actionable messages ("0 results; try broader terms or use web_fetch"), detect repeated (tool, args) pairs and inject a corrective observation or force a re-plan, keep the step history visible to the model, and cap repeats. Then add the case to the eval set.' },
    { level: 'advanced', q: 'How do you decompose a complex goal and keep the plan up to date?', a: 'A planner produces a structured list of subtasks (Pydantic schema), each small enough for one executor run with clear done criteria. Results go into structured state. After each step a re-planner sees goal, completed steps with results and remaining steps, and may add, drop or reorder steps or declare completion. I bound rounds, and for consequential plans I show the plan to a human before execution.' },
    { level: 'advanced', q: 'Planning and reflection improved accuracy by 6% but tripled latency. What do you do?', a: 'Decide based on the product budget. Options: use reflection only when a cheap check fails (conditional reflection), use smaller models for executors and critics, cache plans for similar requests, parallelise independent subtasks, plan once without re-planning after every step (re-plan only on failure), or stream progress so the latency feels acceptable. Re-measure quality, p95 latency and cost per task on the eval set.' },
    { level: 'basic', q: 'What is Reflexion?', a: 'A technique (Shinn et al., 2023) where after a failed attempt the agent writes a verbal reflection on what went wrong, stores it in memory, and conditions the next attempt on it. It is a structured form of learning from feedback within a task, without updating model weights.' },
  ],
  quiz: [
    { q: 'In ReAct, what is the "observation"?', options: ['The result returned by the action/tool', 'The model\'s hidden reasoning', 'The user\'s original question', 'The system prompt'], answer: 0, explain: 'Observation = what the environment returned after the action, fed back into context.' },
    { q: 'Which reflection setup is most likely to help?', options: ['"Improve your answer" with no feedback', 'Asking the same question three times', 'Raising temperature to 1.5', 'Reflecting on a failing unit test output'], answer: 3, explain: 'Concrete external signals make self-correction effective.' },
    { q: 'What does LangGraph\'s recursion_limit protect against?', options: ['Prompt injection', 'Runaway loops of graph steps', 'Rate limits', 'Large tool outputs'], answer: 1, explain: 'It caps super-steps and raises GraphRecursionError when exceeded.' },
    { q: 'A key benefit of plan-and-execute over pure ReAct is:', options: ['Fewer total LLM calls always', 'Cheaper models can execute subtasks and progress is visible', 'No need for tools', 'It never needs re-planning'], answer: 1, explain: 'Planning separates strategy (strong model) from execution (cheaper model) and gives a visible plan.' },
    { q: 'Your agent repeats an identical tool call 10 times. Best first mitigation?', options: ['Increase max steps', 'Switch to a bigger vector DB', 'Detect repeated (tool, args) and inject a corrective observation', 'Remove the system prompt'], answer: 2, explain: 'Repeat detection plus actionable feedback breaks the loop early.' },
    { q: 'Which is a cost of adding planning and reflection?', options: ['Lower accuracy always', 'Extra LLM round-trips increase latency and tokens', 'Tools stop working', 'Context window shrinks'], answer: 1, explain: 'Each extra reasoning step is another model call with the growing context.' },
  ],
  cheatsheet: [
    { k: 'ReAct', v: 'Thought → Action → Observation → repeat → Final answer' },
    { k: 'Modern ReAct', v: 'native tool_calls = action, role:"tool" message = observation' },
    { k: 'Plan-and-execute', v: 'planner (strong) → executor (cheap) → re-planner → finish' },
    { k: 'Re-plan when', v: 'a step fails, reveals new info, or the plan becomes invalid' },
    { k: 'Reflection works when', v: 'there is a signal: tests, SQL/validation errors, rubric, citation check' },
    { k: 'Reflection cap', v: '1–3 retries, then escalate' },
    { k: 'Stop conditions', v: 'final answer · max steps · token/$ budget · timeout · repeats · no progress' },
    { k: 'Repeat detection', v: 'hash(tool, sorted args); on Nth repeat inject "try something else"' },
    { k: 'LangGraph limit', v: 'config={"recursion_limit": N} → GraphRecursionError' },
    { k: 'Cost rule', v: 'Every plan/reflect step = +1 round-trip; measure gain on evals' },
  ],
  commonWrongAnswers: [
    { wrong: '"ReAct is a library."', right: 'ReAct is a prompting/control pattern; LangChain, LangGraph and others implement it.' },
    { wrong: '"Reflection always improves quality."', right: 'Without new evidence it can degrade correct answers; it works best with verifiable feedback.' },
    { wrong: '"A max-step limit is enough loop protection."', right: 'Also add repeat detection, budgets, progress checks and graceful partial results.' },
  ],
  topicNotes: {
    'The ReAct pattern':
      'ReAct = **Re**ason + **Act**. The model alternates a short thought, an action (tool call) and an observation (tool result), and each new thought is grounded in what it just observed. With native tool calling, "action" is the structured `tool_calls` field and "observation" is the `role: "tool"` message.',
    'Writing the loop by hand first':
      'Before LangGraph or CrewAI, write the 30-line loop yourself: call the model with tools, execute any tool calls, append results with the matching `tool_call_id`, repeat until no tool calls or a limit. You will then understand exactly what frameworks automate and where they can fail.\n\n```python\nfor step in range(MAX_STEPS):\n    msg = chat(messages, tools)\n    if not msg.tool_calls: return msg.content\n    messages.append(msg)\n    for c in msg.tool_calls:\n        messages.append(tool_result(c))\n```',
    'Step-by-step vs plan-first':
      '**Step-by-step** (ReAct) picks one action at a time: adaptive, simple, but myopic on long tasks. **Plan-first** writes a list of subtasks up front, executes them (often with a cheaper model) and shows progress, but needs re-planning when the plan meets reality. Many systems combine them: plan at the top, ReAct inside each step.',
    'Decomposing and revising plans':
      'Ask the planner for a structured list of small, checkable subtasks (Pydantic model, 2–7 steps). Store results in state. After each step (or only on failure), a re-planner sees the goal, completed results and remaining steps, and can add, drop or reorder steps or declare the goal done.',
    'Reflection & self-correction':
      'When an action fails or a result is weak, have the model reflect on the **concrete evidence** (error message, failing test, validator output, grader feedback) and retry with a changed approach. Cap retries at 1–3. Reflection with no new information mostly burns tokens.',
    'Stopping conditions & loop protection':
      'Combine: natural finish (no tool calls or a validated finish tool), max steps / `recursion_limit`, token, cost and time budgets, repeat detection on `(tool, args)`, and a no-progress check. When a limit fires, return partial results and what was tried rather than a bare exception.',
    'What planning costs':
      'Each planning, re-planning or reflection pass is another full model call carrying the growing context, adding seconds of latency and tokens. Measure quality gains against p95 latency and cost per task on an eval set, and reduce cost with smaller executor/critic models, conditional reflection, and parallel independent subtasks.',
  },
  videos: [
    { id: '7CbSqrovcsE', topic: 'Reflection & self-correction', note: 'Iterative (generate → evaluate → improve) workflows in LangGraph.' },
    { id: 'I-dvZqTz-Wc', topic: 'Step-by-step vs plan-first', note: 'Conditional routing in LangGraph, the building block for dynamic control flow.' },
    { id: 'Ou_v9lk0rxg', topic: 'Decomposing and revising plans', note: 'An agent that plans, researches and writes blogs with LangGraph.' },
    { id: 'gm_lQG8fYjI', topic: 'The ReAct pattern', note: 'End-to-end ReAct-style tool-using agent in LangChain.' },
    { id: 'UXNtNAiEEf0', topic: 'Writing the loop by hand first', note: 'Euron: implementing AI agents using LangGraph.' },
  ],
  practice: {
    title: 'ReAct vs plan-and-execute on the same task',
    steps: [
      'Implement the hand-written ReAct agent with two or three tools (search, fetch, calculator).',
      'Add max_steps, a time budget and repeat detection; deliberately trigger each one.',
      'Implement plan-and-execute with a Pydantic plan and a re-planner.',
      'Run both on 10 multi-step questions; record accuracy, LLM calls, tokens and latency.',
      'Add test-grounded reflection to a code-generation task and measure attempts to pass.',
    ],
    stretch: ['Port the ReAct agent to LangGraph with a custom StateGraph and show the same limits working.'],
  },
};
