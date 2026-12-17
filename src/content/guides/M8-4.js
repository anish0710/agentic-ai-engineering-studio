export default {
  summary:
    'Agents turn model decisions into real actions, so security means limiting what a manipulated or mistaken agent can do: least-privilege tools, a hard split between read-only and consequential actions, validation and authorization outside the LLM, human approval for irreversible steps, step and cost budgets, and sandboxes for anything the model generates.',
  difficulty: 'advanced',
  estMinutes: 110,
  whyInterviewersAsk: [
    'Excessive agency (OWASP LLM06) is the risk that turns a wrong answer into a deleted database or a wrong payment.',
    'Agent design questions ("how would you let an agent manage tickets safely?") are now common in AI engineering loops.',
    'It shows you can apply classic security (least privilege, authz, sandboxing) to a new kind of client.',
    'Runaway loops and cost blow-ups are real production incidents; interviewers want to hear how you bound them.',
  ],
  keyTerms: [
    { term: 'Least privilege', definition: 'Give an agent only the tools, scopes and data needed for the current task, for the shortest time.' },
    { term: 'Consequential action', definition: 'An action with side effects that matter: sending, modifying, deleting, paying, deploying, executing code. Opposite of read-only.' },
    { term: 'Policy engine / tool gateway', definition: 'Deterministic code between the model and tools that validates the tool name, arguments, permissions, budgets and approval requirements.' },
    { term: 'Human-in-the-loop (HITL)', definition: 'Pausing the agent so a person approves, edits or rejects a proposed action before it executes.' },
    { term: 'Scoped credential', definition: 'A short-lived token that carries the end user\'s identity and only the permissions this tool call needs (e.g. OAuth scope `calendar.readonly`).' },
    { term: 'Budget', definition: 'Hard caps on steps, wall-clock time, tokens, money and tool calls per run, enforced outside the model.' },
    { term: 'Sandbox', definition: 'An isolated environment (container, microVM, WASM) with no secrets, limited CPU/memory, restricted filesystem and network, for running untrusted code.' },
    { term: 'Dry run', definition: 'Executing an action in preview mode to show exactly what would change, used to give approvers concrete information.' },
  ],
  concept: {
    analogy:
      'A new employee on day one gets a badge that opens **only the rooms they need**, can **look up** customer records but must get a **manager\'s signature** to issue a refund over a limit, has an **expense cap**, and tests new scripts on a **staging laptop**, not the production server. None of this says the employee is bad. It says the company does not need to rely on them being perfect. An agent deserves exactly the same treatment.',
    plain:
      'The model decides which tool to call and with what arguments, but your code decides whether that call actually happens. Give the agent a small set of tools for the job, keep "look" tools separate from "change" tools, check every call in normal code (is it allowed, are the arguments sane, does this user own this record), stop for a human before anything irreversible, cap how long and how expensive a run can be, and run any code or SQL the model writes in a locked-down box.',
    precise:
      'Agent security applies the principle of **complete mediation**: every model-proposed action passes through a reference monitor (tool gateway) that is independent of the LLM. The monitor enforces an allow-list of tools for the task, argument schemas and semantic constraints, authorization using the **end-user principal** and scoped, short-lived credentials, risk-tiered approval (auto for read-only, confirm for reversible writes, human approval with dry-run preview for irreversible or high-value actions), and resource budgets (steps, time, tokens, cost, per-tool rate). Model-generated code, SQL, shell commands, URLs and API payloads are treated as untrusted programs and executed only in sandboxes with least privilege and constrained egress.',
    internals: [
      {
        heading: '1. Least privilege along four dimensions',
        body:
          '| Dimension | Too much | Least privilege |\n|---|---|---|\n| **Functionality** | Generic `run_sql`, `http_request`, `shell` | Narrow tools: `get_order(order_id)`, `list_open_tickets()` |\n| **Permissions** | One service account with admin rights | User\'s own OAuth token, scoped per tool, read-only by default |\n| **Data** | Agent can query every tenant | Tools filter by `tenant_id` and ownership in code |\n| **Autonomy / time** | Unlimited loop, long-lived token | Step and cost budget, token expires after the run |\n\nAlso select tools **per task**: a "summarise my tickets" run does not need `close_ticket` loaded at all. Fewer tools also means fewer confusions and better accuracy.',
      },
      {
        heading: '2. Risk tiers for actions',
        body:
          '| Tier | Examples | Default control |\n|---|---|---|\n| Read-only | search docs, get order, list calendar | Auto-allow, still authorized and logged |\n| Reversible write | draft email, create ticket, add label | Allow with undo, or lightweight confirm |\n| Consequential | send email/message, modify records, external API POST | Confirm with full preview |\n| Irreversible / high value | delete data, payment, refund over limit, deploy, grant access | Human approval + dry run + second factor; sometimes not allowed for agents at all |\n\nTiering is a property of the **tool**, declared in code, never something the model decides.',
      },
      {
        heading: '3. What the tool gateway validates (outside the LLM)',
        body:
          '1. **Tool selection**: is this tool allowed for this task, user role and session state (e.g. tainted)?\n2. **Arguments**: schema (types, ranges, regex, enums), plus semantic rules (recipient domain allow-list, amount <= limit, path inside workspace).\n3. **Authorization**: does the end user own this resource? Use the user\'s token so downstream APIs enforce it too.\n4. **Budget**: steps, cost, per-tool call counts, rate limits.\n5. **Approval**: does the tier require a human? Pause and persist state.\n6. **Output**: validate and size-limit tool results before they re-enter the context; they are untrusted too.\n7. **Audit**: log who, what, arguments, decision, approver, result.',
      },
      {
        heading: '4. Human approval that actually works',
        body:
          'Approval only helps if the human can make an informed decision. Show the **exact** action (tool, all arguments, recipients, amounts), a **dry-run diff** of what will change, why the agent wants to do it, and highlight anomalies (external domain, unusually large count). Let approvers **edit or reject**, not only approve. Avoid approval fatigue: auto-allow safe tiers so humans see few, meaningful prompts. Frameworks support this natively: LangGraph `interrupt()` with a checkpointer, OpenAI Agents SDK tool approval flows, and MCP clients that ask before tool execution.',
      },
      {
        heading: '5. Sandboxing generated code and commands',
        body:
          '- Run in an **ephemeral** container or microVM (Docker with gVisor, Firecracker, or hosted sandboxes such as E2B, Modal, or a provider code-interpreter tool).\n- **No secrets** in the environment; mount only the needed input files, read-only.\n- `--network none` or an egress allow-list; CPU, memory, PID and time limits; non-root user; dropped capabilities; read-only root filesystem.\n- For **SQL**: a read-only DB role, parse and allow only `SELECT`, enforce row-level security and `LIMIT`, set `statement_timeout`.\n- For **URLs**: allow-list schemes and hosts, block private IP ranges (SSRF), resolve and re-check after redirects.\n- For **shell**: prefer structured tools over raw shell; if needed, allow-list commands and require approval for network or install operations.',
      },
    ],
  },
  animations: [
    {
      title: 'Every tool call goes through a gateway',
      nodes: [
        { id: 'llm', label: 'Agent LLM', sub: 'proposes tool call', icon: 'agent' },
        { id: 'gw', label: 'Tool gateway', sub: 'schema + authz + budget', icon: 'shield' },
        { id: 'human', label: 'Approver', sub: 'sees dry-run diff', icon: 'user' },
        { id: 'tool', label: 'Tool / API', sub: 'user-scoped token', icon: 'tool' },
        { id: 'audit', label: 'Audit log', icon: 'db' },
      ],
      steps: [
        { from: 'llm', to: 'gw', label: 'delete_tickets(status="closed")', detail: 'The model proposes an action. It may be correct, mistaken, or the result of an injection; the gateway does not care which.' },
        { from: 'gw', to: 'gw', label: 'Allowed? Valid? Authorized?', detail: 'Is the tool in this task\'s allow-list? Do the arguments match the schema and limits? Does this user have delete permission in this project?' },
        { from: 'gw', to: 'gw', label: 'Budget and tier', detail: 'Step 7 of 15, cost $0.08 of $0.50: fine. Tool tier = irreversible, so a human must approve.' },
        { from: 'gw', to: 'human', label: 'Pause with dry run', detail: 'State is checkpointed. The approver sees "will delete 1,204 tickets in project ACME" with a sample, and can approve, edit or reject.' },
        { from: 'human', to: 'gw', label: 'Edit: only older than 1 year', detail: 'The human narrows the action. The edited arguments are re-validated by the gateway.' },
        { from: 'gw', to: 'tool', label: 'Execute with scoped token', detail: 'The call runs with a short-lived token carrying the user\'s identity and only the delete scope for this project.' },
        { from: 'tool', to: 'audit', label: 'Record everything', detail: 'Who asked, what the model proposed, what the human changed, who approved, and the result.' },
        { from: 'tool', to: 'llm', label: 'Result (size-limited)', detail: 'The tool result is truncated and marked as untrusted data before it re-enters the context.' },
      ],
    },
    {
      title: 'Running model-generated code in a sandbox',
      nodes: [
        { id: 'agent', label: 'Agent', sub: 'writes Python', icon: 'agent' },
        { id: 'check', label: 'Pre-checks', sub: 'size, static scan', icon: 'eye' },
        { id: 'box', label: 'Sandbox', sub: 'no net, no secrets', icon: 'container' },
        { id: 'res', label: 'Result filter', sub: 'truncate + scan', icon: 'shield' },
      ],
      steps: [
        { from: 'agent', to: 'check', label: 'Code to analyse a CSV', detail: 'Generated code is untrusted, even when the user is trusted, because the context may contain injected instructions.' },
        { from: 'check', to: 'box', label: 'Launch ephemeral container', detail: 'Fresh container, non-root, read-only filesystem, only the CSV mounted, --network none, memory/CPU/PID limits.' },
        { from: 'box', to: 'box', label: 'Run with timeout', detail: 'Hard wall-clock limit (e.g. 20 s). Infinite loops and fork bombs hit limits instead of your host.' },
        { from: 'box', to: 'res', label: 'stdout / files', detail: 'Output is size-limited and scanned for secrets before returning to the agent. The container is destroyed.' },
        { from: 'res', to: 'agent', label: 'Untrusted result', detail: 'The agent receives the output as data and continues. Nothing persisted outside the sandbox.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'A tool gateway: allow-list, schema, authorization and risk tiers',
      language: 'python',
      code: `# uv add "pydantic[email]"
from enum import Enum
from typing import Callable

from pydantic import BaseModel, EmailStr, Field, ValidationError


class Tier(str, Enum):
    READ = "read"
    WRITE = "write"
    IRREVERSIBLE = "irreversible"


class GetOrder(BaseModel):
    order_id: str = Field(pattern=r"^ORD-\\d{6}$")


class SendEmail(BaseModel):
    to: EmailStr
    subject: str = Field(max_length=120)
    body: str = Field(max_length=4000)


class RefundOrder(BaseModel):
    order_id: str = Field(pattern=r"^ORD-\\d{6}$")
    amount_inr: int = Field(gt=0, le=50_000)


TOOLS: dict[str, tuple[type[BaseModel], Tier]] = {
    "get_order": (GetOrder, Tier.READ),
    "send_email": (SendEmail, Tier.WRITE),
    "refund_order": (RefundOrder, Tier.IRREVERSIBLE),
}
TASK_TOOLS = {"order_status": {"get_order"}, "support": {"get_order", "send_email", "refund_order"}}
ALLOWED_EMAIL_DOMAINS = {"mycompany.com"}


class User(BaseModel):
    id: str
    orders: set[str]
    can_refund: bool = False


def gateway(user: User, task: str, tool: str, raw_args: dict, check_owner: Callable[[User, str], bool]) -> str:
    if tool not in TASK_TOOLS.get(task, set()):
        return f"DENY: {tool} not allowed for task {task}"
    schema, tier = TOOLS[tool]
    try:
        args = schema.model_validate(raw_args)
    except ValidationError as e:
        return f"DENY: bad args ({e.errors()[0]['msg']})"
    if hasattr(args, "order_id") and not check_owner(user, args.order_id):
        return "DENY: order not owned by user"
    if isinstance(args, SendEmail) and args.to.split("@")[1] not in ALLOWED_EMAIL_DOMAINS:
        return "APPROVAL: external recipient"
    if tier is Tier.IRREVERSIBLE:
        if not user.can_refund:
            return "DENY: user lacks refund permission"
        return "APPROVAL: irreversible action"
    return f"ALLOW: {tool}"


owns = lambda u, oid: oid in u.orders
u = User(id="u1", orders={"ORD-100001"})
print(gateway(u, "order_status", "get_order", {"order_id": "ORD-100001"}, owns))
print(gateway(u, "order_status", "refund_order", {"order_id": "ORD-100001", "amount_inr": 500}, owns))
print(gateway(u, "support", "get_order", {"order_id": "ORD-999999"}, owns))
print(gateway(u, "support", "send_email", {"to": "x@evil.example", "subject": "hi", "body": "..."}, owns))
print(gateway(u, "support", "refund_order", {"order_id": "ORD-100001", "amount_inr": 900000}, owns))`,
      explanation:
        'Everything here runs **outside** the model: the task decides which tools exist, Pydantic bounds the arguments, ownership is checked against the real user, and risk tier (declared by the developer) decides whether a human is needed. `EmailStr` needs the `pydantic[email]` extra. In production the gateway also checks budgets and writes an audit record for every decision.',
      output:
        'ALLOW: get_order\nDENY: refund_order not allowed for task order_status\nDENY: order not owned by user\nAPPROVAL: external recipient\nDENY: bad args (Input should be less than or equal to 50000)',
    },
    {
      title: 'Human approval for irreversible actions with LangGraph interrupt',
      language: 'python',
      code: `# uv add langgraph
from typing import Literal, TypedDict

from langgraph.checkpoint.memory import InMemorySaver
from langgraph.graph import END, START, StateGraph
from langgraph.types import Command, interrupt


class State(TypedDict, total=False):
    action: dict
    result: str


def propose(state: State) -> State:
    # In a real agent this comes from the LLM's tool call, already validated by the gateway.
    return {"action": {"tool": "delete_tickets", "project": "ACME", "filter": "status=closed", "dry_run_count": 1204}}


def approval(state: State) -> Command[Literal["execute", "__end__"]]:
    decision = interrupt({"question": "Approve this irreversible action?", "action": state["action"]})
    if decision.get("approved"):
        action = {**state["action"], **decision.get("edits", {})}
        return Command(goto="execute", update={"action": action})
    return Command(goto=END, update={"result": f"rejected by {decision.get('by', 'human')}"})


def execute(state: State) -> State:
    a = state["action"]
    return {"result": f"deleted tickets in {a['project']} where {a['filter']}"}


builder = StateGraph(State)
builder.add_node("propose", propose)
builder.add_node("approval", approval)
builder.add_node("execute", execute)
builder.add_edge(START, "propose")
builder.add_edge("propose", "approval")
builder.add_edge("execute", END)
graph = builder.compile(checkpointer=InMemorySaver())  # use a Postgres/SQLite saver in production

config = {"configurable": {"thread_id": "run-42"}}
paused = graph.invoke({"action": {}}, config)
print("PAUSED:", paused["__interrupt__"][0].value)

final = graph.invoke(
    Command(resume={"approved": True, "by": "asha", "edits": {"filter": "status=closed AND age>365d"}}),
    config,
)
print("FINAL:", final["result"])`,
      explanation:
        '`interrupt()` pauses the graph and persists state through the checkpointer, so approval can take minutes or days and survive restarts. The approver can **edit** the action (narrowing the filter) before it runs. Note the node re-runs from the top on resume, so keep side effects after the `interrupt()` call, not before it.',
      output:
        "PAUSED: {'question': 'Approve this irreversible action?', 'action': {'tool': 'delete_tickets', 'project': 'ACME', 'filter': 'status=closed', 'dry_run_count': 1204}}\nFINAL: deleted tickets in ACME where status=closed AND age>365d",
    },
    {
      title: 'Step, runtime, cost and loop limits enforced outside the model',
      language: 'python',
      code: `import json
import time
from collections import Counter
from dataclasses import dataclass, field


class BudgetExceeded(Exception):
    pass


@dataclass
class RunBudget:
    max_steps: int = 15
    max_seconds: float = 60.0
    max_cost_usd: float = 0.50
    max_calls_per_tool: dict[str, int] = field(default_factory=lambda: {"web_search": 5, "send_email": 1})
    max_identical_calls: int = 2

    steps: int = 0
    cost_usd: float = 0.0
    started: float = field(default_factory=time.monotonic)
    tool_counts: Counter = field(default_factory=Counter)
    call_counts: Counter = field(default_factory=Counter)

    def charge_llm(self, input_tokens: int, output_tokens: int, in_price=0.40, out_price=1.60) -> None:
        self.cost_usd += input_tokens / 1e6 * in_price + output_tokens / 1e6 * out_price
        self._check()

    def before_tool(self, tool: str, args: dict) -> None:
        self.steps += 1
        self.tool_counts[tool] += 1
        sig = tool + json.dumps(args, sort_keys=True)
        self.call_counts[sig] += 1
        if self.call_counts[sig] > self.max_identical_calls:
            raise BudgetExceeded(f"loop detected: {tool} called repeatedly with the same args")
        if self.tool_counts[tool] > self.max_calls_per_tool.get(tool, 10):
            raise BudgetExceeded(f"too many {tool} calls")
        self._check()

    def _check(self) -> None:
        if self.steps > self.max_steps:
            raise BudgetExceeded("step limit")
        if time.monotonic() - self.started > self.max_seconds:
            raise BudgetExceeded("time limit")
        if self.cost_usd > self.max_cost_usd:
            raise BudgetExceeded(f"cost limit (\${self.cost_usd:.2f})")


b = RunBudget()
try:
    for i in range(10):
        b.charge_llm(input_tokens=8_000, output_tokens=500)
        b.before_tool("web_search", {"q": "latest refund policy"})  # the agent keeps retrying the same search
except BudgetExceeded as e:
    print("stopped:", e, "| steps:", b.steps, "| cost: $%.4f" % b.cost_usd)`,
      explanation:
        'Budgets live in the orchestrator, not the prompt. This one catches the most common runaway pattern: an agent repeating the same failing call. Frameworks have built-in equivalents you should also set: LangGraph `recursion_limit` in the run config, `max_turns` in the OpenAI Agents SDK, plus provider-side spend limits and per-user rate limits at your API gateway.',
      output: 'stopped: loop detected: web_search called repeatedly with the same args | steps: 3 | cost: $0.0120',
    },
    {
      title: 'Run model-generated Python in a locked-down container',
      language: 'python',
      code: `import pathlib
import subprocess
import tempfile


def run_untrusted_python(code: str, data_dir: str, timeout_s: int = 20) -> str:
    with tempfile.TemporaryDirectory() as work:
        script = pathlib.Path(work, "main.py")
        script.write_text(code)
        cmd = [
            "docker", "run", "--rm",
            "--network", "none",                 # no exfiltration, no downloads
            "--memory", "256m", "--cpus", "0.5", "--pids-limit", "64",
            "--read-only", "--tmpfs", "/tmp:size=16m",
            "--cap-drop", "ALL", "--security-opt", "no-new-privileges",
            "--user", "65534:65534",             # nobody
            "-v", f"{work}:/code:ro",
            "-v", f"{data_dir}:/data:ro",
            "--env", "HOME=/tmp",                # note: no API keys or cloud credentials passed in
            "python:3.12-slim", "python", "/code/main.py",
        ]
        try:
            p = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout_s)
        except subprocess.TimeoutExpired:
            return "error: timed out"
        out = (p.stdout + p.stderr)[-4000:]      # size-limit what goes back to the model
        return out if p.returncode == 0 else f"error (exit {p.returncode}): {out}"


print(run_untrusted_python("print(sum(range(10)))", data_dir="./data"))
print(run_untrusted_python("import urllib.request as u; u.urlopen('https://example.com')", data_dir="./data")[:80])
print(run_untrusted_python("import os; print(os.environ.get('OPENAI_API_KEY'))", data_dir="./data"))`,
      explanation:
        'Each flag removes a capability: no network, no writable root filesystem, no Linux capabilities, no privilege escalation, a non-root user, resource limits and a host-side timeout. Secrets are simply not present, so there is nothing to steal. For stronger isolation use gVisor (`--runtime runsc`), Firecracker microVMs, or a managed sandbox service. Note: on timeout, also `docker kill` the container (name it with `--name`) since killing the CLI does not always stop it.',
      output: "45\nerror (exit 1): Traceback (most recent call last):\n  ...urllib.error.URLError: <urlopen error [Errno -3] ...\nNone",
    },
  ],
  gotchas: [
    { title: 'Generic super-tools', body: '`run_sql(query)`, `http_request(url)` or `shell(cmd)` give the model unbounded functionality. Prefer narrow, purpose-built tools; if you must expose a generic one, put it behind a sandbox, a read-only role and approval.' },
    { title: 'Agent-wide service accounts', body: 'If tools use one admin key, every user effectively has admin rights through the agent. Pass the end user\'s scoped, short-lived token to each tool.' },
    { title: 'Letting the model choose the risk tier', body: 'Asking the LLM "is this action safe?" puts the decision back inside the thing you are guarding. Tiers are static properties of tools, declared in code.' },
    { title: 'Side effects before interrupt()', body: 'In LangGraph the interrupted node re-executes from the start on resume. Anything before `interrupt()` that has side effects (sending, writing) will run twice.' },
    { title: 'Approval fatigue', body: 'If every read needs a click, people approve everything without reading. Auto-allow safe tiers and make the few approvals specific and informative.' },
    { title: 'Forgetting tool output limits', body: 'A tool returning 2 MB of HTML floods the context, costs money and carries injection. Truncate, summarise or extract fields before returning results.' },
  ],
  productionReality:
    '**Typical failures:** an agent retries a failing API in a loop and spends hundreds of dollars overnight; a "cleanup" agent deletes records matching an over-broad filter; a coding agent runs a command from a README; an MCP server tool with a vague description gets called for the wrong job; approvals pile up and someone bulk-approves.\n\n**How to diagnose:** trace every run (OpenTelemetry spans per LLM call and tool call with arguments, gateway decision and approver). Alert on budget-exceeded events, denial spikes, new tool/argument patterns and cost per run percentiles. Keep a kill switch per tool and per tenant so you can disable a capability instantly without a redeploy.',
  tradeoffs: [
    { option: 'Narrow purpose-built tools', pros: 'Easy to validate and authorize, higher tool-selection accuracy', cons: 'More tools to build and maintain', useWhen: 'Default for production agents' },
    { option: 'Generic tools in a sandbox (code interpreter, SQL)', pros: 'Very flexible, handles long-tail tasks', cons: 'Harder to reason about; needs strong isolation', useWhen: 'Analytics and exploratory tasks on non-sensitive data' },
    { option: 'Human approval for consequential actions', pros: 'Strong safety, clear accountability', cons: 'Latency, approval fatigue, does not scale to high volume', useWhen: 'Irreversible, high-value or external-facing actions' },
    { option: 'Fully autonomous with undo', pros: 'Fast UX', cons: 'Only safe if actions are truly reversible and monitored', useWhen: 'Reversible low-impact writes (labels, drafts)' },
  ],
  interview: [
    { level: 'basic', q: 'What does least privilege mean for an AI agent?', a: 'The agent gets only the tools, permissions and data needed for the current task, for as short a time as possible. Concretely: load only the tools this task needs, use narrow tools instead of generic ones, run tools with the end user\'s scoped short-lived credentials instead of an admin key, filter data by tenant and ownership in code, and cap autonomy with budgets.' },
    { level: 'basic', q: 'Why separate read-only and consequential tools?', a: 'Because the risk is completely different. A read tool can leak data at worst (and is authorized like any read); a consequential tool can send, modify, delete, pay or execute. Separating them lets you auto-allow reads while applying confirmation or human approval to writes, use different OAuth scopes, and disable write tools when the session has read untrusted content.' },
    { level: 'basic', q: 'Why validate tool calls outside the LLM?', a: 'The model\'s choices can be wrong or attacker-influenced, and you cannot prove a prompt will be obeyed. A deterministic gateway checks tool allow-list, argument schema and ranges, authorization against the real user, budgets and approval rules. It behaves the same no matter what text is in the context, which is the property a security control needs.' },
    { level: 'intermediate', q: 'How would you implement human approval in an agent framework?', a: 'Pause before the consequential tool runs, persist the run state, show the approver the exact action with a dry-run preview, and resume with approve, edit or reject. In LangGraph I use `interrupt()` with a durable checkpointer (Postgres) and resume with `Command(resume=...)`, re-validating any edited arguments. I keep side effects after the interrupt because the node re-runs on resume, and log the approver identity for audit.' },
    { level: 'intermediate', q: 'An agent ran 400 iterations overnight and spent $900. What safeguards were missing and what do you add?', a: 'Missing: step limit, wall-clock limit, per-run cost cap, loop detection and alerting. I add a run budget in the orchestrator (max steps, seconds, tokens/cost), detection of repeated identical calls, per-tool call caps, framework limits (LangGraph `recursion_limit`, Agents SDK `max_turns`), per-user and per-tenant rate limits, provider spend limits, and alerts on cost-per-run outliers. Then I find the root cause, usually a tool error the agent kept retrying, and return clearer error messages that tell it to stop.' },
    { level: 'intermediate', q: 'The model generates SQL for analytics. How do you make that safe?', a: 'Treat the SQL as untrusted code. Connect with a **read-only role** that can only see approved views, enable row-level security for tenant isolation, parse the statement (e.g. with sqlglot) and allow a single SELECT only, check tables against an allow-list, enforce a LIMIT and `statement_timeout`, and never string-concatenate user values. Return size-limited results and log the query.' },
    { level: 'intermediate', q: 'What does a good sandbox for model-generated code look like?', a: 'Ephemeral, isolated and boring: a fresh container or microVM per run, non-root, read-only filesystem except a small tmpfs, only the needed inputs mounted read-only, no secrets or cloud credentials in the environment, no network or an egress allow-list, CPU/memory/PID/time limits, dropped capabilities. For stronger isolation, gVisor or Firecracker or a managed sandbox. Output is size-limited and treated as untrusted when it returns.' },
    { level: 'advanced', q: 'Design permissions for an agent that manages a user\'s calendar and email.', a: 'Separate tools: `list_events`, `read_email` (read scopes), `create_draft`, `propose_event` (reversible), `send_email`, `accept_invite`, `delete_event` (consequential). OAuth tokens per user with minimal scopes, requested incrementally. Gateway rules: sending needs confirmation with full preview; external recipients highlighted; at most N sends per hour; deletes need approval. Session taint: after reading inbound email, sending requires approval even to internal recipients. Everything audited, with a per-user kill switch.' },
    { level: 'advanced', q: 'How do you secure an agent that connects to third-party MCP servers?', a: 'Treat each server as untrusted supply chain: pin versions, review tool descriptions (they enter the context and can carry instructions), run local servers in containers with minimal filesystem and network, use OAuth with narrow scopes for remote servers, never forward the user\'s broad tokens, and route all MCP tool calls through the same gateway (allow-list per task, argument validation, tiers, approval, budgets). Watch for tool description changes between versions and namespace tools to avoid shadowing.' },
    { level: 'advanced', q: 'Why is "ask the model if the action is safe before executing" a weak control?', a: 'It asks the same component that may already be compromised or confused to judge itself; an injection that convinced it to act can also convince it the action is fine. It is also non-deterministic and hard to test. Use it at most as extra signal; the real decision should come from static tool tiers, deterministic validation, authorization and humans.' },
  ],
  quiz: [
    { q: 'Which tool design best follows least privilege?', options: ['run_sql(query: str)', 'http_request(method, url, body)', 'get_invoice(invoice_id) scoped to the current user', 'shell(cmd: str)'], answer: 2, explain: 'Narrow, purpose-built and user-scoped tools limit what a manipulated agent can do.' },
    { q: 'Who should decide that refund_order requires human approval?', options: ['The developer, as a static tier on the tool', 'The LLM, per request', 'The end user in the chat', 'The retrieved policy document'], answer: 0, explain: 'Risk tiers are properties of tools enforced in code, not runtime model decisions.' },
    { q: 'In LangGraph, what happens to code before interrupt() when the run resumes?', options: ['It is skipped', 'It runs again because the node restarts', 'It is cached forever', 'It raises an error'], answer: 1, explain: 'The interrupted node re-executes from the start, so side effects there would repeat.' },
    { q: 'Which flag stops model-generated code from exfiltrating data in Docker?', options: ['--rm', '--cpus 0.5', '--pids-limit 64', '--network none'], answer: 3, explain: 'Without network access the code cannot send data anywhere.' },
    { q: 'An agent keeps calling the same failing search. The best immediate safeguard is…', options: ['A longer system prompt', 'Higher temperature', 'Loop detection and step/cost budgets in the orchestrator', 'A bigger model'], answer: 2, explain: 'Budgets and repeated-call detection stop runaway execution deterministically.' },
    { q: 'For model-generated SQL, which is the most important control?', options: ['A read-only DB role with row-level security', 'Asking the model to write safe SQL', 'Formatting the SQL nicely', 'Caching results'], answer: 0, explain: 'Even malicious SQL cannot write or see other tenants\' data if the role and RLS forbid it.' },
  ],
  cheatsheet: [
    { k: 'Least privilege', v: 'functionality + permissions + data + autonomy; tools per task' },
    { k: 'Tiers', v: 'read (auto) · reversible write (confirm/undo) · consequential (preview) · irreversible (human approval)' },
    { k: 'Gateway checks', v: 'allow-list, schema, semantic rules, authz as user, budget, approval, output limits, audit' },
    { k: 'Credentials', v: 'end user\'s scoped short-lived token; never a shared admin key' },
    { k: 'LangGraph HITL', v: 'interrupt(payload) + checkpointer; resume with Command(resume=...)' },
    { k: 'Budgets', v: 'max steps, seconds, cost, per-tool calls, identical-call loop detection' },
    { k: 'Framework limits', v: 'LangGraph recursion_limit · Agents SDK max_turns' },
    { k: 'Docker sandbox', v: '--network none --read-only --cap-drop ALL --user 65534 --memory --pids-limit + timeout' },
    { k: 'SQL', v: 'read-only role + RLS + single SELECT (sqlglot) + LIMIT + statement_timeout' },
    { k: 'URLs', v: 'scheme/host allow-list, block private IPs (SSRF), re-check redirects' },
    { k: 'Kill switch', v: 'disable a tool per tenant instantly without redeploy' },
  ],
  commonWrongAnswers: [
    { wrong: '"The agent only does what the user asks, so it can use the user\'s full permissions."', right: 'Injected content can steer it; scope permissions to the task, not to everything the user can do.' },
    { wrong: '"We run generated code in a container, so it is sandboxed."', right: 'A default container still has network, may run as root, and may inherit secrets; restrict each capability explicitly.' },
    { wrong: '"Human approval makes any action safe."', right: 'Only if the approver sees precise details and is not fatigued; approvals are one layer, not a blanket fix.' },
  ],
  topicNotes: {
    'Least privilege for agents':
      'Give each run only the tools its task needs, prefer narrow tools over generic ones, and execute them with the end user\'s scoped, short-lived credentials. Filter data by tenant and ownership in code and expire tokens when the run ends. Fewer tools also improves tool-selection accuracy.',
    'Read-only vs consequential actions':
      'Classify every tool by side-effect tier: read-only, reversible write, consequential (send, modify, external POST) and irreversible (delete, pay, deploy, execute code). The tier is declared in code and drives the control: auto-allow, confirm, or human approval with a dry-run preview.',
    'Validating tool use outside the LLM':
      'A deterministic gateway checks the tool is allowed for this task, arguments pass schema and semantic rules, the user is authorized for the specific resource, budgets are not exceeded, and approval rules are met. Tool **outputs** are validated and size-limited too, because they re-enter the context as untrusted data.',
    'Human approval for irreversible actions':
      'Pause before execution, persist state, and show the approver the exact action plus a dry-run diff; allow approve, edit or reject, and re-validate edits. In LangGraph, use `interrupt()` with a durable checkpointer and resume with `Command(resume=...)`.\n\n```python\ndecision = interrupt({"action": state["action"]})\nif not decision["approved"]:\n    return Command(goto=END)\n```',
    'Step, runtime & cost limits':
      'Enforce max steps, wall-clock time, token/cost budget and per-tool call caps in the orchestrator, and detect identical repeated calls as loops. Also set framework limits (LangGraph `recursion_limit`, Agents SDK `max_turns`), per-user rate limits and provider spend caps, and alert on cost-per-run outliers.',
    'Sandboxing generated code':
      'Run model-written code in ephemeral, non-root containers or microVMs with no secrets, no network, read-only filesystems and resource limits. Treat generated SQL, shell commands, URLs and API payloads as untrusted too:\n\n```python\nimport sqlglot\nfrom sqlglot import exp\nstmts = sqlglot.parse(sql, read="postgres")\nassert len(stmts) == 1 and isinstance(stmts[0], exp.Select)\n```\n\nand execute with a read-only role, row-level security and a statement timeout.',
  },
  videos: [
    { id: 'xxqZzVZ4gE0', topic: 'Human approval for irreversible actions', note: 'Implements human-in-the-loop approval in LangGraph with interrupts.' },
    { id: 'Rsu-UZ1ZVZU', topic: 'Validating tool use outside the LLM', note: 'Evaluating whether function calls and their arguments are correct, a useful complement to runtime validation.' },
  ],
  practice: {
    title: 'Put a gateway in front of your agent\'s tools',
    steps: [
      'List every tool your agent from Level 6 can call and assign each a risk tier.',
      'Write Pydantic schemas for each tool and a gateway that validates, authorizes and tiers every call.',
      'Add a LangGraph interrupt before irreversible tools with a dry-run preview and edit support.',
      'Add a run budget with step, time, cost and repeated-call limits, and test it with a tool that always fails.',
      'Move any code execution into a Docker sandbox with no network and no secrets.',
    ],
    stretch: ['Add per-tenant kill switches stored in Redis so a tool can be disabled instantly in production.'],
  },
};
