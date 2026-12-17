// Theme packs: designing tools (M2.6) and prompt injection basics (M3.8).
export const TP_TOOLS = {
  tools: {
    label: 'Tool design',
    facts: [
      { term: 'Tool schema', def: 'A machine-readable contract for one callable function: name, natural-language description, typed parameters (JSON Schema), required fields and constraints.' },
      { term: 'Tool selection', def: 'The model\'s decision about WHICH tool (if any) to call. It is driven by names, descriptions, examples and the current context.' },
      { term: 'Argument accuracy', def: 'Whether generated arguments match the schema and business rules: right types, required fields present, valid enum values and in-range numbers.' },
      { term: 'Tool result contract', def: 'A predictable JSON shape returned to the model, such as {ok: true, data} or {ok: false, error: {code, message, retryable, hint}}, so it can recover or stop.' },
      { term: 'Idempotency key', def: 'A caller-derived key attached to a side-effecting call so a retry after a timeout does not repeat the action (charge, refund, email).' },
      { term: 'Tool description', def: 'The prose the model reads when choosing a tool. It is prompt context, so vague or overlapping wording directly causes wrong calls.' },
      { term: 'Tool allowlist', def: 'The set of tools enabled for a particular request, user or agent role. Fewer, well-differentiated tools improve selection accuracy.' },
      { term: 'Human approval gate', def: 'A deterministic checkpoint that pauses a consequential or irreversible tool call until a person confirms it.' },
    ],
    analogy:
      'Think of tools as a **counter with labelled service windows**. The model is a customer who can only read the sign above each window and fill in a form. If two signs both say "help with orders", the customer queues at the wrong one; if the form has twenty boxes, they fill some in wrong; and if the clerk acts on whatever is scribbled without checking, a typo becomes a real refund. Good tool design is clear signs, short forms, and a clerk who verifies authority before doing anything irreversible. In {module}, you are designing those signs, forms and checks.',
    plain:
      'A tool is a typed contract between a probabilistic model and deterministic code. The model chooses a tool and proposes arguments; your code validates those arguments, enforces permissions, executes the action and returns a structured result. Tool quality is therefore three separate properties: does the model pick the right tool, does it fill the arguments correctly, and is the resulting action safe? Clear names, narrow descriptions, few well-separated tools and informative errors improve the first two; schema validation, allowlists, approval gates and idempotency keys protect the third.',
    precise:
      'A tool definition is a tuple (name, description, input schema, executor). Selection is a conditional decision over the enabled tool set; argument generation is constrained decoding into the schema; execution is ordinary application code that must treat every argument as untrusted input. Correctness decomposes into **selection accuracy** (right tool for the intent, or no call), **argument fidelity** (valid, complete, semantically correct arguments) and **execution safety** (authorised, bounded, idempotent side effects). Descriptions and schemas are context, so they consume tokens and shape behaviour exactly like prompt text: ambiguous or overlapping definitions raise selection error, while too many tools dilute attention and increase confusion.',
    internals: [
      {
        heading: 'The lifecycle of one tool call',
        body:
          '1. Your code builds the enabled tool list for this request (the allowlist), with schemas and descriptions.\n2. The model reads the user message and tool definitions, then emits either text or one or more tool calls with JSON arguments.\n3. Your harness parses the arguments and validates them against the schema **and** business rules (range, ownership, permissions).\n4. If valid and low-risk, the executor makes the side effect idempotent with a caller-derived key; if high-risk, it stops at an approval gate.\n5. The result returns as data in the tool-result message: success payload, or an error object with code, message, retryable flag and hint.\n6. The model decides to answer, repair its arguments, retry within budget, or ask the user. The harness enforces step, time and token limits.',
      },
      {
        heading: 'Design rules that actually move accuracy',
        body:
          '- **One job per tool.** If two tools overlap, merge them or rename them so the difference is obvious from the name and first sentence of the description.\n- **Describe when, not just what.** Say when to use the tool, when NOT to use it, and what a valid id looks like. Add one short example argument for non-obvious formats.\n- **Minimal, strongly typed parameters.** Prefer enums, ISO formats and explicit units in field names (amount_cents, due_date). Make only genuinely required fields required.\n- **Return errors the model can act on.** `{code, message, retryable, hint}` lets it fix arguments, retry a transient failure, or stop on a permanent one. Never return stack traces.\n- **Validate and authorise in code.** Schema validation is not permission. Check the authenticated caller, scope every query to their tenant, and gate irreversible actions.',
      },
    ],
    gotchas: [
      { title: 'The description is prompt context', body: 'Tool descriptions are read on every call and cost tokens. A vague description is not "just documentation"; it is the instruction the model uses to decide when to call the tool. Write and version it like a prompt.' },
      { title: 'Schema-valid is not safe', body: 'A JSON-schema-valid refund can still be unauthorised, over the customer\'s balance, or destructive. Validation, authorisation and idempotency are three separate checks.' },
      { title: 'Too many tools', body: 'Dumping 40 internal endpoints into one request makes selection worse and burns context. Expose the smallest set that covers the workflow, ideally with a retrieval step for large catalogues.' },
    ],
    productionReality:
      '**Typical failures:** the model calls the wrong one of two similar tools; an invoice is created with the amount in dollars where cents were expected; a retried tool call issues a duplicate refund; a tool returns a raw exception and the model apologises but never recovers. **How to diagnose:** log the enabled tool names, the raw tool call, validation outcome, authorisation decision, latency and retry count per call. Measure selection accuracy and argument validity as separate metrics on a labelled set of intents. If selection is wrong, inspect the descriptions first; if arguments are wrong, tighten schema and field names; if side effects duplicate, add idempotency keys.',
    tradeoffs: [
      { option: 'Many small specialised tools', pros: 'Clear selection, narrow schemas, least privilege per action.', cons: 'More tools in context and more surface area to maintain.', useWhen: 'Actions are genuinely distinct and can be allowlisted separately.' },
      { option: 'One generic "run query" tool', pros: 'Small tool list and flexible.', cons: 'Huge parameter space, hard to validate, dangerous to expose.', useWhen: 'Never for untrusted models; only for internal read-only exploration behind a sandbox.' },
      { option: 'Strict schema rejection', pros: 'Deterministic, easy to test, prevents bad side effects.', cons: 'Can loop the model if the error lacks a useful hint.', useWhen: 'Default for side-effecting tools; pair each rejection with a specific, actionable error.' },
    ],
    qas: [
      { q: 'How do you design a tool that an LLM will call correctly?', a: 'Give it one clear job, a precise name and a description that says when to use it and when not to. Keep parameters minimal and strongly typed with enums and formats, return a predictable result or error object, and validate everything again in code. Then test selection accuracy and argument validity on realistic and adversarial intents.' },
      { q: 'A model calls the right tool with wrong arguments about 15% of the time. How do you debug it?', a: 'First bucket the failures by type: missing required field, wrong type, wrong unit, wrong id, or semantically valid but wrong value. Fix schema and naming first (for example amount_cents instead of amount, ISO date examples), improve descriptions, and add enum constraints. For remaining failures, return specific validation errors as data and allow one repair attempt within budget. If it persists, add labelled eval cases so the fix is measurable.' },
      { q: 'Why are model-generated arguments untrusted input?', a: 'The model can be wrong, confused by injected text, or manipulated by the user. It has no authority of its own. Treat every argument as coming from an untrusted client: validate types and ranges, scope by the authenticated user, enforce permissions and spending limits, require human approval for destructive actions, and make side effects idempotent.' },
      { q: 'Should tool results be JSON with an ok flag and structured errors?', a: 'Yes for anything the model must reason about response. A consistent envelope such as ok plus data or an error with code, message, retryable and hint lets the model decide whether to fix arguments, retry a transient failure, or stop. Plain exception text or HTML error pages invite hallucinated recoveries, and stack traces leak internals.' },
      { q: 'How do you decide how many tools to expose in one request?', a: 'Expose only the tools needed for the current workflow and user permissions, and keep them well differentiated. If the catalogue grows large, add a first-stage step that selects or retrieves relevant tool definitions, or group actions behind coarse tools with a strict action enum. Measure selection accuracy as the tool count grows; more tools usually reduce accuracy before they add capability.' },
    ],
    answerTails: [
      'In an interview, separate what the model controls (choosing the tool and proposing arguments) from what your code controls (validation, permission checks, idempotency and approval).',
      'The concrete failure to name is a plausible but wrong call: a valid-looking argument that violates a business rule or the caller\'s permissions. Schema validation alone does not prevent it.',
      'Good tool design is measurable: track selection accuracy, argument validity and side-effect safety separately on a labelled set of intents.',
      'The simplest fix is usually fewer, clearer, narrower tools with descriptions that state when not to use them, plus structured errors the model can recover from.',
      'Treat descriptions as versioned prompt context: changing a tool description can change behaviour as much as editing the system prompt, so evaluate it.',
    ],
    topicTails: [
      'Treat it as part of the prompt the model reads before every call, and keep it consistent with what the executor actually enforces.',
      'Test it on realistic intents plus adversarial ones, and add a labelled case whenever a production call goes wrong.',
      'In an interview, tie {topic} to a concrete failure mode and to the code-level check that would have caught it.',
      'Prefer the smallest mechanism that makes the behaviour observable: a schema constraint, a clear error object, or a log line on every call.',
      'Ask what the model can see and what your code must enforce - the answer is usually that authority belongs in code, not in the prompt.',
      'Document the decision next to the tool definition so the description, schema and executor do not drift apart.',
    ],
    topicGotchaTails: [
      'Teams often nail the definition and still ship the bug because nobody tests this with realistic failure inputs.',
      'The subtle failure is drift: the tool description, schema and executor are updated by different people and stop matching.',
      'Assume a competent adversary or a confused model will exercise this in the worst possible order.',
    ],
    animations: [
      {
        title: 'Inside one tool call: choice, validation, guarded execution',
        nodes: [
          { id: 'user', label: 'User request', sub: 'intent + context', icon: 'user' },
          { id: 'llm', label: 'Model', sub: 'picks tool + args', icon: 'llm' },
          { id: 'harness', label: 'Harness', sub: 'parse + schema check', icon: 'shield' },
          { id: 'policy', label: 'Authorisation', sub: 'caller, scope, approval', icon: 'shield' },
          { id: 'tool', label: 'Tool executor', sub: 'idempotent action', icon: 'tool' },
          { id: 'result', label: 'Result contract', sub: 'ok / structured error', icon: 'api' },
        ],
        steps: [
          { from: 'user', to: 'llm', label: 'Send intent with enabled tools', detail: 'Only the allowlisted tools for this request are included, along with their names, descriptions and typed schemas.' },
          { from: 'llm', to: 'harness', label: 'Model emits a tool call', detail: 'The model selects a tool and proposes JSON arguments. It may instead answer directly or call several tools.' },
          { from: 'harness', to: 'harness', label: 'Validate arguments', detail: 'Parse JSON, check required fields, types, enums and ranges. On failure, return a specific error as data instead of executing.' },
          { from: 'harness', to: 'policy', label: 'Check authority', detail: 'Use the authenticated caller, not model-supplied identity. Enforce collection-level scope, amount limits and approval gates for risky actions.' },
          { from: 'policy', to: 'tool', label: 'Execute with idempotency key', detail: 'The executor performs the action with a caller-derived key so a retry after a timeout does not duplicate the side effect.' },
          { from: 'tool', to: 'result', label: 'Return a typed result', detail: 'Success data or {code, message, retryable, hint}. Never return raw stack traces or internal SQL.' },
          { from: 'result', to: 'llm', label: 'Model reads the result', detail: 'It can now answer, repair arguments, retry a transient failure, or stop. Step, time and token limits bound the loop.' },
        ],
      },
    ],
    misconceptions: [
      { wrong: 'A detailed JSON schema is enough to make a tool safe.', right: 'Schema validation checks shape, not authority. Permissions, scope, limits and approval gates must be enforced in application code using the authenticated caller.' },
      { wrong: 'More tools always give the agent more capability, so expose everything.', right: 'Every extra tool adds context and confusion. Expose the smallest well-differentiated set and measure selection accuracy as the catalogue grows.' },
      { wrong: 'Tool descriptions are just documentation for developers.', right: 'Descriptions are prompt context the model reads on every call. Vague or overlapping descriptions directly cause wrong tool selection.' },
    ],
    lab: {
      title: 'Design and test a small, safe tool set',
      steps: [
        'Pick 3-4 tools for a support workflow (look up order, check refund eligibility, issue refund, update address). Write each schema and description, including when NOT to call it.',
        'Implement an executor wrapper that validates arguments, scopes by caller, enforces a limit and requires approval for refunds above a threshold. Return a structured error for every rejection.',
        'Create 12 labelled intents, including ambiguous and adversarial ones. Measure selection accuracy and argument validity, then simplify any overlapping tools and re-run.',
        'Add a repair path: on validation error, feed the structured error back for at most one retry, and verify with tests that retries cannot duplicate a refund.',
      ],
      stretch: [
        'Add a tool-catalogue retrieval step for 30 tools and measure whether it restores selection accuracy.',
        'Write an eval that counts tokens spent on tool descriptions per request and test trimming redundant prose.',
      ],
    },
    video: {
      playlists: ['Generative AI using LangChain', 'Agentic AI using LangGraph', 'Model Context Protocol'],
      keywords: ['tool', 'function call', 'langchain', 'mcp', 'agent'],
    },
  },
};
