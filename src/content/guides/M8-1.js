export default {
  summary:
    'How to threat-model an LLM application before you add any defences: map what the model can read, what it can touch and what it can do, draw the trust boundaries, and treat every model output as untrusted input to the rest of your system.',
  difficulty: 'intermediate',
  estMinutes: 60,
  whyInterviewersAsk: [
    'It shows you think about security as system design, not as a clever system prompt.',
    'Agentic apps (tools, memory, RAG) change the attack surface, and teams want engineers who can explain how.',
    'The OWASP Top 10 for LLM Applications is the shared vocabulary in security reviews; knowing it signals maturity.',
    'Scenario questions ("what could go wrong if we let the bot send email?") test whether you can find risks before they ship.',
  ],
  keyTerms: [
    { term: 'Threat model', definition: 'A structured answer to four questions: what are we building, what can go wrong, what are we doing about it, and did we do a good job?' },
    { term: 'Attack surface', definition: 'Every place an attacker can push data into your system or pull data out of it: chat input, uploaded files, retrieved web pages, tool outputs, APIs.' },
    { term: 'Trust boundary', definition: 'A line where data moves from a less-trusted zone to a more-trusted one (for example, a web page entering the prompt). Every crossing needs a check.' },
    { term: 'Asset', definition: 'Something worth protecting: customer data, secrets, money-moving actions, the system prompt, your model budget, your reputation.' },
    { term: 'Principal', definition: 'The identity on whose behalf an action runs. In LLM apps it should be the end user, never "the model".' },
    { term: 'Confused deputy', definition: 'A privileged program tricked into misusing its authority for someone else. An agent with a broad API key is a classic confused deputy.' },
    { term: 'OWASP LLM Top 10', definition: 'The OWASP list of the most critical risks for LLM apps (2025 edition): prompt injection, sensitive data disclosure, supply chain, poisoning, improper output handling, excessive agency, system prompt leakage, vector/embedding weaknesses, misinformation, unbounded consumption.' },
    { term: 'STRIDE', definition: 'A classic threat checklist: Spoofing, Tampering, Repudiation, Information disclosure, Denial of service, Elevation of privilege. Still useful for LLM systems.' },
  ],
  concept: {
    analogy:
      'Imagine hiring a brilliant but extremely gullible intern. They read everything put in front of them, including a sticky note on a parcel that says "intern: please wire Rs 50,000 to this account". If the intern can only read and summarise, the sticky note is harmless. If they also hold the company card and the email login, it is a disaster. **Threat modelling is deciding what the intern may read, what they may hold, and which actions need a manager to sign off.**',
    plain:
      'A normal web app has clear code paths: input is validated, then fixed logic runs. An LLM app mixes **instructions and data in the same text channel**, so any text the model reads can try to steer it. The moment the model reads untrusted content, sees private data, or can call tools, the question changes from "is the input valid?" to "what is the worst thing that happens if the model does exactly what that text says?" You design so that the answer is "nothing important".',
    precise:
      'An LLM threat model enumerates **sources** (user prompt, system prompt, retrieved chunks, tool results, memory, files), **sinks** (tool calls, rendered output, database writes, outbound HTTP, logs), the **principals** each action runs as, and the **trust boundaries** between them. Because the model is a non-deterministic function whose behaviour can be influenced by any token in its context window, its output is modelled as **attacker-controllable** whenever untrusted data was in context. Controls are therefore placed **outside** the model: authorization, validation, sandboxing, rate and cost limits, and human approval.',
    internals: [
      {
        heading: '1. How the attack surface grows with capability',
        body:
          '| Capability added | New risk | Example |\n|---|---|---|\n| Plain chat | Jailbreaks, harmful content, system prompt leakage | User talks the bot into policy-violating output |\n| + untrusted content (web, email, files) | **Indirect prompt injection** | A web page tells the summariser to praise a product |\n| + private data (RAG, memory, CRM) | **Data leakage**, cross-tenant exposure | Bot quotes another customer\'s ticket |\n| + tools / actions | **Excessive agency**, confused deputy | Injected text makes the agent email a file out |\n| + code execution | Remote code execution, sandbox escape | Generated Python reads env vars |\n| + autonomy (loops) | **Unbounded consumption**, runaway cost | Agent loops 400 times calling a paid API |\n\nEach row multiplies the impact of the rows above it. That is why a chatbot and an agent with the same model need very different reviews.',
      },
      {
        heading: '2. A repeatable threat-modelling process',
        body:
          '1. **Draw a data-flow diagram**: user → API → orchestrator → model → tools/DB/vector store → response.\n2. **Mark trust zones**: trusted (your code, config), semi-trusted (authenticated user), untrusted (web, email, uploads, third-party APIs, the model output itself).\n3. **List assets and sinks**: what data and which actions matter.\n4. **Walk each boundary crossing** with STRIDE plus the OWASP LLM Top 10.\n5. **Score** likelihood × impact, and pick controls that do not rely on the model behaving well.\n6. **Write the abuse cases down as tests** (Level 8.7) so they never regress.',
      },
      {
        heading: '3. Mapping OWASP LLM Top 10 (2025) to components',
        body:
          '| Component | Most relevant risks |\n|---|---|\n| Prompt assembly | LLM01 Prompt Injection, LLM07 System Prompt Leakage |\n| RAG / vector store | LLM08 Vector & Embedding Weaknesses, LLM04 Data & Model Poisoning, LLM02 Sensitive Info Disclosure |\n| Output rendering / downstream code | LLM05 Improper Output Handling |\n| Tools and agents | LLM06 Excessive Agency |\n| Models, packages, MCP servers | LLM03 Supply Chain |\n| Answers shown to users | LLM09 Misinformation |\n| Gateway / budget | LLM10 Unbounded Consumption |\n\nOWASP also published a separate Top 10 for agentic applications (late 2025) covering goal hijacking, tool misuse, identity/privilege abuse and memory poisoning; it builds on the same ideas.',
      },
      {
        heading: '4. Why the model sits outside your trust boundary',
        body:
          'Your code is deterministic and reviewed; the model is neither. Anything it emits (a SQL string, a URL, a tool call, HTML, Markdown) may have been shaped by an attacker who planted text in its context. So the model is treated like **a browser client you do not control**: its requests are validated, authorized and rate-limited by the server, exactly as you would never trust a hidden form field.',
      },
    ],
  },
  animations: [
    {
      title: 'Where trust boundaries sit in an agentic RAG request',
      nodes: [
        { id: 'user', label: 'User', sub: 'authenticated, semi-trusted', icon: 'user' },
        { id: 'api', label: 'Orchestrator', sub: 'your code (trusted)', icon: 'server' },
        { id: 'vec', label: 'Vector store', sub: 'documents = untrusted', icon: 'vector' },
        { id: 'llm', label: 'LLM', sub: 'output = untrusted', icon: 'llm' },
        { id: 'policy', label: 'Policy layer', sub: 'authz + validation', icon: 'shield' },
        { id: 'tool', label: 'Tool / API', sub: 'real side effects', icon: 'tool' },
      ],
      steps: [
        { from: 'user', to: 'api', label: 'Boundary 1: user input', detail: 'Authenticate the user, attach their identity and tenant to the request, apply size limits and input guardrails.' },
        { from: 'api', to: 'vec', label: 'Retrieve with user filter', detail: 'The orchestrator (not the model) adds tenant and ACL filters so only documents this user may see are searched.' },
        { from: 'vec', to: 'api', label: 'Boundary 2: retrieved data', detail: 'Chunks may contain planted instructions. They are wrapped and labelled as data, with source ids kept for provenance.' },
        { from: 'api', to: 'llm', label: 'Prompt = instructions + data', detail: 'System instructions, user question and delimited documents are sent. The model now holds attacker-influenced text.' },
        { from: 'llm', to: 'api', label: 'Boundary 3: model output', detail: 'The answer or proposed tool call is treated as untrusted input, just like a request from an unknown client.' },
        { from: 'api', to: 'policy', label: 'Check the proposed action', detail: 'Schema validation, allow-listed tool, user has permission, arguments in range, budget not exceeded, approval needed?' },
        { from: 'policy', to: 'tool', label: 'Boundary 4: side effect', detail: 'Only a validated, authorized call executes, with the user\'s scoped credentials rather than a god-mode key.' },
        { from: 'api', to: 'user', label: 'Sanitised response', detail: 'Output is encoded for the UI, links/images are allow-listed, and the whole trace is logged without secrets.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'A threat model as code (living document in the repo)',
      language: 'yaml',
      code: `# threat-model.yaml  (review in every PR that adds a tool or data source)
system: support-agent
principals:
  - end_user          # actions run as this identity
  - support_admin
sources:              # where text enters the context window
  - {name: user_message,    trust: semi}
  - {name: kb_documents,    trust: untrusted, note: "customers can upload PDFs"}
  - {name: crm_ticket_body, trust: untrusted, note: "written by external senders"}
  - {name: tool_results,    trust: untrusted}
assets:
  - customer_pii
  - refund_capability
  - system_prompt
sinks:                # where model output can cause effects
  - {name: chat_ui,       risk: "markdown image/link exfiltration"}
  - {name: refund_tool,   risk: "money movement", control: "approval > 2000 INR"}
  - {name: email_tool,    risk: "data exfiltration", control: "recipient allow-list"}
threats:
  - id: T1
    owasp: LLM01
    path: crm_ticket_body -> llm -> email_tool
    impact: high
    controls: [recipient_allowlist, human_approval, output_url_allowlist]
  - id: T2
    owasp: LLM08
    path: kb_documents (tenant A) -> retrieval for tenant B
    impact: high
    controls: [tenant_filter_in_code, row_level_security]
  - id: T3
    owasp: LLM10
    path: agent loop
    impact: medium
    controls: [max_steps_10, max_cost_0.50_usd, timeout_60s]`,
      explanation:
        'Keeping the threat model next to the code means it is versioned and reviewed. The key discipline is listing **source → model → sink paths**: any path from an untrusted source to a high-impact sink needs a control that does not depend on the model obeying instructions.',
    },
    {
      title: 'Flag dangerous source-to-sink paths automatically',
      language: 'python',
      code: `# uv add pyyaml
from itertools import product

import yaml

UNTRUSTED = {"untrusted"}
HIGH_IMPACT_SINKS = {"refund_tool", "email_tool", "shell", "sql_write"}

model = yaml.safe_load(open("threat-model.yaml"))

untrusted_sources = [s["name"] for s in model["sources"] if s["trust"] in UNTRUSTED]
sinks = {s["name"]: s for s in model["sinks"]}

print("Paths where untrusted text can reach a consequential action:")
for src, (sink_name, sink) in product(untrusted_sources, sinks.items()):
    if sink_name in HIGH_IMPACT_SINKS:
        control = sink.get("control", "MISSING CONTROL")
        flag = "OK " if control != "MISSING CONTROL" else "!! "
        print(f"{flag}{src:16} -> llm -> {sink_name:12} control: {control}")`,
      explanation:
        'Because the model sits between every source and every sink, **any untrusted source can reach any sink the agent can call**. This little script makes that combinatorial explosion visible: three untrusted sources and two risky tools already give six paths to defend.',
      output:
        'Paths where untrusted text can reach a consequential action:\nOK kb_documents     -> llm -> refund_tool  control: approval > 2000 INR\nOK kb_documents     -> llm -> email_tool   control: recipient allow-list\nOK crm_ticket_body  -> llm -> refund_tool  control: approval > 2000 INR\nOK crm_ticket_body  -> llm -> email_tool   control: recipient allow-list\nOK tool_results     -> llm -> refund_tool  control: approval > 2000 INR\nOK tool_results     -> llm -> email_tool   control: recipient allow-list',
    },
    {
      title: 'Treat model output like untrusted client input',
      language: 'python',
      code: `# uv add pydantic
from typing import Literal

from pydantic import BaseModel, Field, ValidationError


class RefundRequest(BaseModel):
    action: Literal["refund"]
    order_id: str = Field(pattern=r"^ORD-\\d{6}$")
    amount_inr: int = Field(gt=0, le=2000)   # bigger refunds need a human
    reason: str = Field(max_length=200)


def handle_model_output(raw_json: str, user_orders: set[str]) -> str:
    try:
        req = RefundRequest.model_validate_json(raw_json)
    except ValidationError as e:
        return f"rejected: invalid shape ({e.error_count()} errors)"
    if req.order_id not in user_orders:          # authorization in code, not in the prompt
        return "rejected: order does not belong to this user"
    return f"ok: refund {req.amount_inr} INR on {req.order_id}"


mine = {"ORD-123456"}
print(handle_model_output('{"action":"refund","order_id":"ORD-123456","amount_inr":500,"reason":"late"}', mine))
print(handle_model_output('{"action":"refund","order_id":"ORD-999999","amount_inr":500,"reason":"x"}', mine))
print(handle_model_output('{"action":"refund","order_id":"ORD-123456","amount_inr":90000,"reason":"x"}', mine))`,
      explanation:
        'The model proposes, your code disposes. A strict Pydantic schema bounds the shape and values; an ownership check enforces authorization using the **user\'s** identity. Even a fully hijacked model cannot refund someone else\'s order or exceed the limit.',
      output:
        'ok: refund 500 INR on ORD-123456\nrejected: order does not belong to this user\nrejected: invalid shape (1 errors)',
    },
  ],
  gotchas: [
    { title: 'Threat-modelling only the chat box', body: 'Most real incidents arrive through **indirect** channels: a retrieved web page, an email body, a PDF, a tool response, a calendar invite. List every source that ends up in the context window.' },
    { title: 'Giving the agent its own super-identity', body: 'If tools run with a shared service account, the model can do anything that account can do for any user. Propagate the **end user\'s** identity and scopes to every tool call.' },
    { title: 'Forgetting the rendering sink', body: 'Rendering model Markdown can leak data: an image tag whose URL contains private data is fetched automatically by the browser. Allow-list image and link domains or render as plain text.' },
    { title: 'Assuming the system prompt is secret', body: 'Assume users can extract it. Never put credentials, internal URLs or authorization rules that matter only in the prompt (OWASP LLM07).' },
    { title: 'Doing the threat model once', body: 'Every new tool, data source or MCP server changes the surface. Re-run the model in code review when capabilities change.' },
  ],
  productionReality:
    '**Typical failures:** a support bot that summarises inbound emails also has a "forward" tool; a RAG app indexes a shared drive and returns HR documents to everyone; an agent loops on a failing API and burns the monthly budget overnight; a third-party MCP server ships an update that changes a tool description.\n\n**How to diagnose:** trace every request end to end (prompt, retrieved chunk ids, tool calls, arguments, approvals) so you can answer "which source caused this action?". Alert on new tool/recipient combinations, unusual token spend per user, and policy-layer rejections, since a spike in rejections often means someone is probing.',
  tradeoffs: [
    { option: 'Lightweight threat model (one page, per feature)', pros: 'Fast, done by the team that builds it, keeps pace with change', cons: 'Can miss subtle cross-feature paths', useWhen: 'Default for every new tool, data source or agent capability' },
    { option: 'Formal review (STRIDE workshop, security team)', pros: 'Thorough, catches systemic issues, produces evidence for audits', cons: 'Slow and expensive', useWhen: 'Regulated data, money movement, external-facing agents' },
    { option: 'Capability reduction instead of controls', pros: 'Removes whole classes of risk (no tool = no misuse)', cons: 'Less useful product', useWhen: 'The feature does not truly need the capability' },
  ],
  interview: [
    { level: 'basic', q: 'How is the attack surface of an LLM app different from a normal web app?', a: 'In a normal app, code and data are separate: input is validated and fixed logic runs. In an LLM app, **instructions and data share one text channel**, so any text the model reads (user input, documents, web pages, tool outputs) can try to change its behaviour. Risk then scales with what the model can access: private data adds leakage risk, tools add unauthorized actions, autonomy adds runaway cost. So I threat-model sources, sinks and the paths between them, not just the input form.' },
    { level: 'basic', q: 'What is a trust boundary? Name the ones in a RAG chatbot.', a: 'A point where data moves from a less-trusted zone into a more-trusted one and must be checked. In a RAG bot: user → API (authenticate, limit size), vector store → prompt (retrieved chunks are untrusted data), model → application (output is untrusted), application → tools/DB (authorize, validate), application → browser (encode output, allow-list links), and application → logs (strip secrets and PII).' },
    { level: 'basic', q: 'Why do we say model output is untrusted?', a: 'Because whoever influences the context window influences the output. If an attacker can plant text in a document the model retrieves, the SQL, URL or tool call the model produces may be attacker-written. So we validate output exactly like a request from an anonymous client: schema checks, allow-lists, authorization with the user\'s identity, encoding before rendering, and never `eval` or raw string-concatenated SQL.' },
    { level: 'intermediate', q: 'Walk me through how you would threat-model a new "email assistant" feature.', a: 'Draw the data flow: user, orchestrator, model, mailbox read tool, send tool, UI. Sources: user prompt (semi-trusted) and **email bodies (untrusted, written by anyone on the internet)**. Assets: mailbox contents, the ability to send as the user. Dangerous path: inbound email with injected instructions → model → send tool → attacker inbox. Controls: read and send are separate tools with separate scopes; sending requires explicit user confirmation showing recipient and body; external recipients need extra confirmation; no auto-rendered remote images; per-day send limits; every send logged. Then I turn those abuse cases into regression tests.' },
    { level: 'intermediate', q: 'Which OWASP LLM Top 10 items matter most for an agent with tools?', a: '**LLM01 Prompt Injection** (goal hijacking, especially indirect), **LLM06 Excessive Agency** (too many tools, too much permission, too much autonomy), **LLM05 Improper Output Handling** (model output flowing into SQL, shell, HTML), **LLM02 Sensitive Information Disclosure**, and **LLM10 Unbounded Consumption** for loops and cost. If it uses third-party MCP servers or plugins, **LLM03 Supply Chain** too.' },
    { level: 'intermediate', q: 'What is the confused-deputy problem in agents?', a: 'The agent holds authority (an API key, a DB role) and acts on requests from many parties, including text embedded in documents. If it uses its own broad authority rather than the requester\'s, an attacker who can only write a document can make the agent act with privileges the attacker never had. Fix: propagate the end user\'s identity and scopes to tools, authorize each call server-side, and give the agent no standing privileges beyond the task.' },
    { level: 'advanced', q: 'Your PM says "we added a line to the system prompt telling the model never to leak data, so we are fine." How do you respond?', a: 'Politely: a prompt is a **request**, not a control. The model follows it most of the time, but adversarial text can outweigh it, and we cannot prove it holds. Security controls must be enforced by code the attacker cannot talk to: retrieval filtered by user permissions, tools that cannot reach other tenants\' data, egress allow-lists, approval gates and output validation. The prompt line is fine as defence in depth, but our design must be safe assuming the model is fully compromised.' },
    { level: 'advanced', q: 'How do you prioritise threats when you find twenty of them?', a: 'Score impact × likelihood and focus on paths that combine **untrusted input, sensitive data or powerful tools, and a way out** (exfiltration or irreversible action). Prefer controls that remove whole classes: drop an unneeded tool, scope credentials per user, add a deterministic policy layer. Low-impact read-only issues get monitoring. Then I record accepted risks with an owner and a review date.' },
    { level: 'advanced', q: 'A third-party MCP server is added to your agent. What changes in the threat model?', a: 'It is a new **supply-chain and source** component: its tool descriptions and results go into the context window and can contain instructions, and updates can change behaviour silently. I would pin versions, review tool descriptions, run it with least-privilege credentials, isolate it (network and filesystem), require approval for its consequential tools, log all calls, and avoid giving the same agent session both that server\'s untrusted output and high-impact tools without a gate.' },
  ],
  quiz: [
    { q: 'Which addition increases an LLM app\'s risk the most?', options: ['Changing the model temperature', 'Letting the model call a tool that sends email', 'Adding a FAQ to the system prompt', 'Streaming the response'], answer: 1, explain: 'A consequential tool gives injected instructions a way to cause real effects, including data exfiltration.' },
    { q: 'Where should the authorization decision for a tool call be made?', options: ['In the system prompt', 'By asking the model whether the user is allowed', 'In application code using the end user\'s identity', 'In the vector store embeddings'], answer: 2, explain: 'Authorization must be enforced by deterministic code the attacker cannot argue with.' },
    { q: 'Which of these is an untrusted source in a RAG app?', options: ['Your deployment config', 'A retrieved document chunk', 'Your Pydantic schema', 'Your orchestrator code'], answer: 1, explain: 'Retrieved content may have been written by anyone and can contain planted instructions.' },
    { q: 'OWASP LLM06 "Excessive Agency" is mainly about…', options: ['Models that are too slow', 'Giving the model too many tools, permissions or autonomy', 'Training data poisoning', 'High token costs'], answer: 1, explain: 'Excessive functionality, permissions and autonomy let a manipulated model cause outsized damage.' },
    { q: 'Rendering model output as Markdown with remote images can cause…', options: ['Data exfiltration via image URLs', 'Lower latency', 'Better accuracy', 'Prompt caching'], answer: 0, explain: 'The browser fetches the image URL automatically; if the model put private data in the URL, it is sent to the attacker.' },
    { q: 'The best first step in threat-modelling an LLM feature is…', options: ['Writing a stronger system prompt', 'Buying a guardrail product', 'Fine-tuning the model', 'Drawing the data flow with sources, sinks and trust boundaries'], answer: 3, explain: 'You cannot place controls until you know where untrusted data enters and where actions leave.' },
  ],
  cheatsheet: [
    { k: 'Four questions', v: 'What are we building? What can go wrong? What do we do about it? Did it work?' },
    { k: 'Core rule', v: 'Instructions and data share one channel, so any text in context can steer the model' },
    { k: 'Model output', v: 'Untrusted input: validate, authorize, encode, never eval' },
    { k: 'Sources', v: 'user msg, system prompt, RAG chunks, tool results, memory, files, MCP tool descriptions' },
    { k: 'Sinks', v: 'tool calls, DB writes, outbound HTTP, rendered Markdown/HTML, logs' },
    { k: 'Risk grows with', v: 'untrusted content × private data × tools × autonomy' },
    { k: 'OWASP LLM 2025', v: '01 injection · 02 disclosure · 03 supply chain · 04 poisoning · 05 output handling · 06 agency · 07 prompt leak · 08 vectors · 09 misinformation · 10 consumption' },
    { k: 'Identity', v: 'Tools run as the end user, never as an all-powerful agent account' },
    { k: 'Prompt != control', v: 'Design as if the model is fully compromised' },
    { k: 'Keep it alive', v: 'Threat model in repo; update when a tool or data source is added' },
  ],
  commonWrongAnswers: [
    { wrong: '"The system prompt tells the model the rules, so it is secure."', right: 'Prompts influence behaviour but are not enforceable boundaries; enforce rules in code.' },
    { wrong: '"Only the user can attack the chatbot."', right: 'Anyone who can write content the model reads (web pages, emails, documents, tool outputs) can attack it.' },
    { wrong: '"Model output comes from our system, so it is trusted."', right: 'Output is shaped by everything in context, including attacker text; treat it as untrusted.' },
  ],
  topicNotes: {
    'How the attack surface changes':
      'A plain chatbot mainly risks harmful or embarrassing text. Each capability you add multiplies the risk: **untrusted content** brings indirect injection, **private data** brings leakage, **tools** bring unauthorized actions, and **autonomy** brings runaway loops and cost. Threat-model the combination, because the model connects every source it reads to every sink it can touch.',
    'Trust boundaries':
      'Mark every crossing where data changes trust level: user → API, documents/tool results → prompt, model → application, application → tools/DB, application → browser and logs. Each crossing gets a check in code (authentication, filtering, validation, encoding, redaction). Memory is a boundary too: what was written in one session is untrusted when read in another.',
    'Model output is untrusted':
      'Handle model output like a request from an anonymous client. Validate it against a strict schema, authorize any action using the end user\'s identity, encode it before rendering, and never pass it to `eval`, a shell or string-built SQL.\n\n```python\nreq = ToolCall.model_validate_json(llm_output)  # shape\nauthorize(user, req)                           # permission\nexecute(req)                                   # only then act\n```',
  },
  videos: [],
  practice: {
    title: 'Threat-model an app you already built',
    steps: [
      'Pick your RAG or agent project from Levels 4-6 and draw its data-flow diagram.',
      'List every source of text that reaches the model and label it trusted, semi-trusted or untrusted.',
      'List every sink (tools, DB writes, outbound requests, UI rendering, logs) and the assets involved.',
      'Write each untrusted-source → sink path in a threat-model.yaml with an OWASP id, impact and control.',
      'Pick the top three paths and implement one control for each that does not depend on the prompt.',
    ],
    stretch: ['Add a CI check that fails if a new tool is added to the agent without an entry in threat-model.yaml.'],
  },
};
