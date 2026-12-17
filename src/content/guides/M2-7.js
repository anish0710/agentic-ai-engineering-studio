export default {
  summary:
    'Move from a single prompt → model → answer call to workflows that chain several LLM calls, tools and plain code together: sequential pipelines, routers, conditional branches and fan-out/fan-in. Build them by hand first, then with LangChain runnables, and learn where workflows end and agents begin.',
  difficulty: 'intermediate',
  estMinutes: 90,
  whyInterviewersAsk: [
    'Most real LLM features are pipelines (classify → retrieve → draft → check), not one giant prompt, and interviewers want to see you decompose a problem.',
    'Knowing routing and fan-out patterns shows you can control cost and latency instead of throwing the biggest model at everything.',
    'The "workflow vs agent" distinction is a favourite question: it tests whether you reach for autonomy only when it is justified.',
    'Being able to rebuild a LangChain chain in plain Python proves you understand the framework rather than just copying snippets.',
  ],
  keyTerms: [
    { term: 'Workflow', definition: 'A system where **your code** decides the order of steps; the LLM fills in individual steps but does not choose the path.' },
    { term: 'Agent', definition: 'A system where the **LLM decides** the next action (which tool, whether to stop) in a loop. Covered in Level 4.' },
    { term: 'Prompt chaining (sequential)', definition: 'Output of step N becomes input of step N+1, often with a validation "gate" between steps.' },
    { term: 'Routing', definition: 'A cheap classifier (LLM or rules) picks which specialised prompt, model or handler runs next.' },
    { term: 'Fan-out / fan-in', definition: 'Run several independent calls in parallel (fan-out), then combine their results (fan-in), e.g. map-reduce summarisation.' },
    { term: 'Runnable', definition: 'LangChain\'s common interface: anything with `invoke`, `batch`, `stream` and their async versions. Prompts, models, parsers and functions are all runnables.' },
    { term: 'LCEL', definition: 'LangChain Expression Language: composing runnables with the `|` operator into a `RunnableSequence`.' },
    { term: 'Gate', definition: 'A programmatic check between steps (length, schema, keyword, score) that decides whether to continue, retry or stop.' },
  ],
  concept: {
    analogy:
      'Think of a **restaurant kitchen** rather than a single chef. An order comes in, the expediter reads it and **routes** it to the right station (grill, pastry). Some dishes go through stations in **sequence** (prep → cook → plate). A big table\'s order is **fanned out** to several cooks at once and **fanned in** at the pass before it leaves. The head chef (your code) owns the plan; each cook (an LLM call) is excellent at one job.',
    plain:
      'Instead of one enormous prompt that tries to do everything, you break the job into small, focused steps. Each step has one clear instruction, its own output format and maybe its own model. Ordinary Python glues them together: `if` statements for branches, loops for retries, `asyncio.gather` for parallel work. The result is easier to test, cheaper to run and much easier to debug, because you can see which step went wrong.',
    precise:
      'A multi-step LLM workflow is a **directed graph of steps whose control flow is defined in application code**. Nodes are LLM calls, tool/API calls or deterministic transforms; edges are fixed or chosen by deterministic logic (possibly using an LLM classification as input). Canonical patterns (Anthropic, *Building effective agents*, 2024): **prompt chaining, routing, parallelisation (sectioning and voting), orchestrator-workers and evaluator-optimizer**. An **agent** differs in that the model itself chooses the next step and the termination condition at runtime.',
    internals: [
      {
        heading: '1. The five building-block patterns',
        body:
          '| Pattern | Shape | Typical use |\n|---|---|---|\n| **Sequential (chain)** | A → B → C | outline → draft → polish; extract → validate → store |\n| **Routing** | classify → one of {B1, B2, B3} | support tickets to billing/tech/general; easy vs hard → small vs large model |\n| **Conditional branch / gate** | A → check → (B or stop/retry) | only translate if language ≠ English; retry if JSON invalid |\n| **Fan-out / fan-in** | A → {B1‖B2‖B3} → merge | summarise 20 chunks then combine; 3 reviewers then vote |\n| **Evaluator-optimizer** | generate → critique → revise (bounded loop) | code or copy that must pass a rubric |\n\nEverything you build in Levels 2–3 is a combination of these.',
      },
      {
        heading: '2. Why splitting helps (and when it does not)',
        body:
          'Each extra call adds latency and a little cost, so split only when it buys something:\n\n- **Quality**: models follow one focused instruction better than ten competing ones.\n- **Different models per step**: a cheap model routes, an expensive model only does the hard step.\n- **Testability**: you can unit-test and evaluate the classifier separately from the writer.\n- **Structured hand-offs**: each step returns validated JSON (Pydantic), so errors surface early.\n- **Parallelism**: independent sub-tasks run concurrently and wall-clock time drops.\n\nDo **not** split when the steps need the full shared context anyway, when the task is short, or when latency budgets are tight and one call already meets the quality bar.',
      },
      {
        heading: '3. Hand-written vs composed with LangChain',
        body:
          'By hand, a chain is just functions calling functions:\n\n```python\ndef pipeline(topic):\n    outline = llm(f"Outline a post about {topic}")\n    draft = llm(f"Write the post from this outline:\\n{outline}")\n    return llm(f"Tighten this to 150 words:\\n{draft}")\n```\n\nIn LangChain the same thing is `prompt | model | parser` pieces joined into a `RunnableSequence`. Routing becomes `RunnableBranch` or a `RunnableLambda` that returns a runnable; fan-out becomes `RunnableParallel` (a dict of runnables run concurrently). What the framework adds: uniform `invoke/batch/stream/ainvoke`, built-in concurrency for parallel branches, `.with_retry()` / `.with_fallbacks()`, and callbacks/tracing for every step. What it costs: another abstraction layer to learn and debug.',
      },
      {
        heading: '4. Workflow vs agent: a spectrum, not a binary',
        body:
          '| | Workflow | Agent |\n|---|---|---|\n| Who picks the next step | Your code | The LLM |\n| Number of steps | Known in advance (or bounded) | Decided at runtime |\n| Predictability / testability | High | Lower |\n| Cost & latency | Predictable | Variable, can run away |\n| Best for | Well-understood, repeatable tasks | Open-ended tasks where the path cannot be pre-planned |\n\nStart with the simplest thing that works: a single call, then a workflow, and only then an agent. Many production "agents" are really workflows with one LLM-chosen branch.',
      },
    ],
  },
  animations: [
    {
      title: 'A routed support-ticket workflow',
      nodes: [
        { id: 'user', label: 'Ticket', sub: 'free text', icon: 'user' },
        { id: 'router', label: 'Router', sub: 'small model → JSON label', icon: 'llm' },
        { id: 'app', label: 'App code', sub: 'if / else', icon: 'code' },
        { id: 'billing', label: 'Billing handler', sub: 'tool: invoice API', icon: 'tool' },
        { id: 'writer', label: 'Reply writer', sub: 'larger model', icon: 'llm' },
      ],
      steps: [
        { from: 'user', to: 'router', label: '"I was charged twice"', detail: 'The raw ticket goes to a cheap, fast model whose only job is classification into {billing, technical, general}.' },
        { from: 'router', to: 'app', label: '{"category":"billing"}', detail: 'Structured output (validated with Pydantic) instead of free text, so the code can branch on it reliably.' },
        { from: 'app', to: 'app', label: 'Branch on category', detail: 'Plain Python decides the path. Unknown or low-confidence labels go to a safe default (human queue).' },
        { from: 'app', to: 'billing', label: 'Fetch last invoices', detail: 'A deterministic tool call; no LLM needed to decide this, the route already told us.' },
        { from: 'billing', to: 'writer', label: 'Ticket + invoice data', detail: 'The writer prompt is specialised for billing tone and policy, and receives the facts it needs.' },
        { from: 'writer', to: 'app', label: 'Draft reply', detail: 'A gate checks length, forbidden promises (e.g. "refund guaranteed") and schema before sending.' },
        { from: 'app', to: 'user', label: 'Final answer', detail: 'Every step is logged separately, so a bad reply can be traced to the router, the tool or the writer.' },
      ],
    },
    {
      title: 'Fan-out / fan-in summarisation',
      nodes: [
        { id: 'doc', label: 'Long report', sub: '40 pages', icon: 'doc' },
        { id: 'split', label: 'Splitter', sub: 'code', icon: 'code' },
        { id: 'map', label: 'Map calls', sub: 'N parallel LLM calls', icon: 'llm' },
        { id: 'reduce', label: 'Reduce call', sub: 'combine summaries', icon: 'llm' },
        { id: 'out', label: 'Summary', icon: 'user' },
      ],
      steps: [
        { from: 'doc', to: 'split', label: 'Load text', detail: 'The document is larger than we want in one prompt (cost, "lost in the middle").' },
        { from: 'split', to: 'map', label: 'Fan-out 8 chunks', detail: 'Each chunk is summarised independently, so the calls run concurrently (asyncio.gather or RunnableParallel / .batch).' },
        { from: 'map', to: 'map', label: 'Bounded concurrency', detail: 'A semaphore / max_concurrency keeps us under the provider rate limit.' },
        { from: 'map', to: 'reduce', label: 'Fan-in 8 partials', detail: 'Partial summaries are concatenated in order and sent to one final call.' },
        { from: 'reduce', to: 'out', label: 'Final summary', detail: 'Wall-clock ≈ slowest map call + reduce call, instead of the sum of all calls.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Hand-built workflow: sequential chain with a gate, routing and fan-out (raw OpenAI SDK)',
      language: 'python',
      code: `# uv init wf && cd wf && uv add openai pydantic
# export OPENAI_API_KEY=sk-...
import asyncio
from typing import Literal

from openai import AsyncOpenAI
from pydantic import BaseModel

client = AsyncOpenAI()
SMALL, LARGE = "gpt-4.1-mini", "gpt-4.1"


async def ask(prompt: str, model: str = SMALL) -> str:
    resp = await client.responses.create(model=model, input=prompt)
    return resp.output_text.strip()


class Route(BaseModel):
    category: Literal["billing", "technical", "general"]


async def route(ticket: str) -> Route:
    resp = await client.responses.parse(
        model=SMALL,
        input=[
            {"role": "system", "content": "Classify the support ticket."},
            {"role": "user", "content": ticket},
        ],
        text_format=Route,
    )
    return resp.output_parsed


async def handle(ticket: str) -> str:
    # 1. ROUTING: code branches on a structured label
    r = await route(ticket)
    style = {
        "billing": "Be precise about amounts; never promise a refund.",
        "technical": "Give numbered troubleshooting steps.",
        "general": "Be brief and friendly.",
    }[r.category]

    # 2. FAN-OUT: two independent calls in parallel, then FAN-IN
    facts, tone = await asyncio.gather(
        ask(f"List the concrete facts in this ticket as bullets:\\n{ticket}"),
        ask(f"In 3 words, how does the customer feel?\\n{ticket}"),
    )

    # 3. SEQUENTIAL: draft -> gate -> revise
    draft = await ask(
        f"Write a reply. {style}\\nCustomer mood: {tone}\\nFacts:\\n{facts}", model=LARGE
    )
    if len(draft.split()) > 120 or "guarantee" in draft.lower():  # GATE
        draft = await ask(f"Rewrite under 120 words, remove any guarantees:\\n{draft}")
    return f"[{r.category}] {draft}"


if __name__ == "__main__":
    print(asyncio.run(handle("I was charged twice for my March invoice, please fix!")))`,
      explanation:
        'All five ideas in ~50 lines of plain Python: a **router** with structured output, a **branch** (dictionary lookup), a **fan-out/fan-in** with `asyncio.gather`, a **sequential** draft step and a **gate** that triggers a bounded revision. Because the control flow is ordinary code, you can unit-test `route()` alone, log each step, and swap models per step.',
      output: '[billing] Hi! Sorry about the double charge on your March invoice. I can see two payments... (≈90 words)',
    },
    {
      title: 'The same workflow composed with LangChain runnables',
      language: 'python',
      code: `# uv add langchain langchain-openai
from typing import Literal

from langchain.chat_models import init_chat_model
from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.runnables import RunnableLambda, RunnableParallel, RunnablePassthrough
from pydantic import BaseModel

small = init_chat_model("openai:gpt-4.1-mini", temperature=0)
large = init_chat_model("openai:gpt-4.1")
to_str = StrOutputParser()


class Route(BaseModel):
    category: Literal["billing", "technical", "general"]


router = (
    ChatPromptTemplate.from_messages([("system", "Classify the support ticket."), ("human", "{ticket}")])
    | small.with_structured_output(Route)
)

facts = ChatPromptTemplate.from_template("List the concrete facts as bullets:\\n{ticket}") | small | to_str
tone = ChatPromptTemplate.from_template("In 3 words, how does the customer feel?\\n{ticket}") | small | to_str

STYLES = {
    "billing": "Be precise about amounts; never promise a refund.",
    "technical": "Give numbered troubleshooting steps.",
    "general": "Be brief and friendly.",
}
writer = (
    ChatPromptTemplate.from_template("Write a reply. {style}\\nCustomer mood: {tone}\\nFacts:\\n{facts}")
    | large
    | to_str
)

chain = (
    RunnablePassthrough.assign(route=router)                    # sequential: add route
    | RunnablePassthrough.assign(facts=facts, tone=tone)        # fan-out: run in parallel
    | RunnablePassthrough.assign(style=RunnableLambda(lambda x: STYLES[x["route"].category]))
    | RunnableParallel(category=lambda x: x["route"].category, reply=writer)  # fan-in
)

print(chain.invoke({"ticket": "I was charged twice for my March invoice, please fix!"}))
print(chain.batch([{"ticket": "App crashes on login"}, {"ticket": "Do you ship to Canada?"}]))`,
      explanation:
        '`RunnablePassthrough.assign(...)` keeps the input dict and adds new keys, which is the idiomatic way to thread state through a chain. Passing **two** runnables to one `assign` runs them **concurrently** (it is a `RunnableParallel` under the hood). A plain lambda inside `RunnableParallel` is auto-wrapped in `RunnableLambda`. You get `.batch()`, `.stream()` and `.ainvoke()` for free, plus LangSmith traces of every step.',
      output: "{'category': 'billing', 'reply': 'Hi! Sorry about the double charge...'}\n[{'category': 'technical', ...}, {'category': 'general', ...}]",
    },
    {
      title: 'Routing with RunnableBranch (conditional edges)',
      language: 'python',
      code: `from langchain_core.runnables import RunnableBranch, RunnableLambda

# Each branch is (condition, runnable); the last arg is the default.
billing = RunnableLambda(lambda x: f"BILLING: {x['ticket']}")
technical = RunnableLambda(lambda x: f"TECH: {x['ticket']}")
general = RunnableLambda(lambda x: f"GENERAL: {x['ticket']}")

branch = RunnableBranch(
    (lambda x: x["route"].category == "billing", billing),
    (lambda x: x["route"].category == "technical", technical),
    general,
)

# In practice: RunnablePassthrough.assign(route=router) | branch
# A RunnableLambda that *returns a runnable* is an equally common router:
def pick(x):
    return {"billing": billing, "technical": technical}.get(x["route"].category, general)

dynamic_router = RunnableLambda(pick)  # the returned runnable is invoked automatically`,
      explanation:
        'Two ways to branch. `RunnableBranch` evaluates conditions in order and runs the first match. A `RunnableLambda` that returns a runnable is often cleaner when you have many routes, because a dict lookup scales better than a long chain of conditions. Either way the **decision is code**, which is what makes this a workflow, not an agent.',
    },
  ],
  gotchas: [
    { title: 'Routing on free text', body: 'Parsing "I think this is billing..." with string matching breaks constantly. Make the router return a **Literal/enum via structured output**, and always have a default branch for unexpected values.' },
    { title: 'Error compounding', body: 'If each of 5 steps is 95% correct, the chain is ~77% correct. Add gates and validation between steps, and evaluate each step separately, not just the final answer.' },
    { title: 'Unbounded loops', body: 'Evaluator-optimizer loops ("revise until good") must have a **max iteration count**. Otherwise one stubborn input can burn your budget.' },
    { title: 'Losing context between steps', body: 'Step 3 often needs the original user input, not just step 2\'s output. Thread a state dict through (`RunnablePassthrough.assign`) instead of piping only the previous output.' },
    { title: 'Sequential when it could be parallel', body: 'Independent calls written one after another add their latencies. If B does not need A\'s output, fan them out.' },
    { title: 'Calling it an agent', body: 'A fixed pipeline with an LLM-classified branch is a workflow. Over-claiming "agentic" in an interview invites follow-ups about tool loops and termination you may not have built.' },
  ],
  productionReality:
    '**Typical failures:** the router mislabels a class of inputs (silent quality drop in one branch), a middle step returns malformed JSON and the next step hallucinates around it, one slow fan-out call holds up the fan-in, and prompt changes in step 1 quietly break step 3.\n\n**How to diagnose:** log every step with its input, output, model, tokens and latency under a shared request id (see M2.10), keep a small labelled set per step (router accuracy is easy to measure), and replay failing inputs through each step in isolation.',
  tradeoffs: [
    { option: 'One big prompt', pros: 'Lowest latency, simplest code', cons: 'Hard to debug, instructions compete, one model for everything', useWhen: 'Short, well-defined tasks that already pass your evals' },
    { option: 'Hand-written workflow (raw SDK + asyncio)', pros: 'Full control, zero framework overhead, easy to read', cons: 'You write retries, batching, tracing yourself', useWhen: 'Small pipelines, strict latency, teams that dislike frameworks' },
    { option: 'LangChain runnables (LCEL)', pros: 'Uniform invoke/batch/stream, built-in parallelism, retries, fallbacks, tracing', cons: 'Abstraction to learn; stack traces get deeper', useWhen: 'Many chains sharing components, need for LangSmith tracing' },
    { option: 'Agent', pros: 'Handles open-ended tasks with unknown steps', cons: 'Less predictable cost/latency, harder to test', useWhen: 'The path genuinely cannot be pre-planned' },
  ],
  interview: [
    { level: 'basic', q: 'What is a multi-step LLM workflow and why not just use one big prompt?', a: 'It is a pipeline where application code orchestrates several focused LLM calls, tool calls and transforms. Splitting improves instruction-following (one job per prompt), lets you use a cheap model for easy steps and a strong one for hard steps, makes each step testable, and allows parallelism. The cost is extra latency per sequential hop, so I split only when quality, cost or debuggability clearly improves.' },
    { level: 'basic', q: 'Name the common orchestration patterns.', a: 'Sequential prompt chaining, routing (classify then dispatch), conditional branches/gates, parallelisation (fan-out/fan-in: sectioning or voting), orchestrator-workers, and evaluator-optimizer loops. Most real systems combine two or three of them.' },
    { level: 'basic', q: 'What is the difference between a workflow and an agent?', a: 'In a **workflow**, my code defines the control flow and the LLM performs individual steps. In an **agent**, the LLM decides the next action and when to stop, usually in a tool-calling loop. Workflows are more predictable, cheaper and easier to test; agents handle open-ended tasks. I default to workflows and add autonomy only where the path cannot be pre-planned.' },
    { level: 'intermediate', q: 'How would you implement a router reliably?', a: 'Use a small, fast model with **structured output** returning an enum (Pydantic `Literal`), temperature 0, a few labelled examples in the prompt, and a default/fallback route for anything unexpected or low-confidence. I would measure router accuracy on a labelled set and, where possible, short-circuit with rules (e.g. regex for invoice numbers) before calling the LLM.' },
    { level: 'intermediate', q: 'Explain `RunnablePassthrough.assign` and `RunnableParallel`.', a: '`RunnableParallel` takes a dict of runnables, invokes them all with the same input concurrently, and returns a dict of outputs. `RunnablePassthrough.assign(k=runnable)` is a parallel map that **keeps the original input keys** and adds new ones, so state accumulates through the chain instead of being replaced by each step\'s output.' },
    { level: 'intermediate', q: 'When would you split a task into multiple calls?', a: 'When sub-tasks need different instructions or output formats, when one part is much harder and deserves a better model, when parts are independent and can run in parallel, when I need a validation checkpoint mid-way, or when the input is too long for one call. I would not split if every step needs the entire context anyway or a single call already passes evals within the latency budget.' },
    { level: 'advanced', q: 'Your 4-step pipeline\'s final answers got worse after a prompt change. How do you debug it?', a: 'Look at traces for failing examples to see which step\'s output changed first. Run per-step evals: router accuracy, extraction schema validity, writer rubric scores. Diff the step-1 outputs before/after the change, because downstream prompts may rely on a format the change broke. Fix with a stricter schema at the hand-off and add a regression test for that step.' },
    { level: 'advanced', q: 'Fan-out of 50 summarisation calls is slow and sometimes hits 429s. What do you change?', a: 'Bound concurrency (semaphore or `max_concurrency` in the runnable config) to stay under RPM/TPM limits, add retry with exponential backoff and jitter on 429/5xx, use per-call timeouts so one straggler does not block the fan-in, and consider larger chunks (fewer calls), a smaller model for the map step, or the provider\'s Batch API if latency does not matter.' },
    { level: 'advanced', q: 'Rebuild `prompt | model | parser` without LangChain. What does LangChain actually give you?', a: 'By hand it is `parse(call_model(format_prompt(inputs)))`. LangChain adds a common `Runnable` interface so every piece supports `invoke/batch/stream` and async, automatic concurrency for parallel branches, composable `.with_retry()`/`.with_fallbacks()`/`.with_config()`, and callbacks that make each step visible in tracing. It does not make the model smarter; it standardises plumbing.' },
    { level: 'intermediate', q: 'How do you stop an evaluator-optimizer loop from running forever?', a: 'A hard max iteration count, a clear numeric or boolean pass criterion from the evaluator (structured output), and a fallback when the cap is hit: return the best attempt so far with a flag, or escalate to a human. Also log the number of iterations per request to spot inputs that never converge.' },
  ],
  quiz: [
    { q: 'In a workflow, who decides which step runs next?', options: ['The LLM, based on tool descriptions', 'The application code', 'The provider\'s API', 'The vector database'], answer: 1, explain: 'That is the defining property of a workflow. If the LLM chooses, it is an agent.' },
    { q: 'Which LangChain primitive runs several runnables concurrently on the same input and returns a dict?', options: ['RunnableSequence', 'RunnableBranch', 'RunnableLambda', 'RunnableParallel'], answer: 3, explain: 'RunnableParallel (also created implicitly from a dict literal in a chain) fans out and returns {key: output}.' },
    { q: 'Each of 4 sequential steps is 90% accurate and errors are independent. Roughly how accurate is the pipeline?', options: ['90%', '66%', '81%', '36%'], answer: 1, explain: '0.9^4 ≈ 0.66. Errors compound, which is why gates and per-step evals matter.' },
    { q: 'What is the best output format for an LLM router?', options: ['A structured enum/Literal value', 'Free-text explanation', 'A Markdown table', 'The full rewritten ticket'], answer: 0, explain: 'Code branches on it, so it must be machine-checkable with a default for unexpected values.' },
    { q: 'You have 3 independent sub-questions and one final synthesis. Which pattern fits?', options: ['Sequential chain', 'Evaluator-optimizer', 'Fan-out / fan-in', 'Agent loop'], answer: 2, explain: 'Run the 3 in parallel, then combine them in one final call.' },
    { q: 'What does `RunnablePassthrough.assign(x=chain)` return?', options: ['Only the output of chain', 'The original input dict plus key x', 'A list of all intermediate outputs', 'The prompt string'], answer: 1, explain: 'assign keeps existing keys and adds new ones, so later steps still see the original input.' },
  ],
  cheatsheet: [
    { k: 'Workflow vs agent', v: 'code picks the path vs LLM picks the path' },
    { k: '5 patterns', v: 'chain · route · gate/branch · fan-out/fan-in · evaluator-optimizer' },
    { k: 'Split when', v: 'different instructions/models, parallel parts, mid-way validation, long input' },
    { k: 'Don\'t split when', v: 'every step needs all context, one call already passes evals' },
    { k: 'Router', v: 'small model + structured Literal output + default route' },
    { k: 'Parallel by hand', v: 'await asyncio.gather(a(), b())' },
    { k: 'LCEL sequence', v: 'prompt | model | StrOutputParser()' },
    { k: 'Keep state', v: 'RunnablePassthrough.assign(new_key=runnable)' },
    { k: 'Branch', v: 'RunnableBranch((cond, r1), (cond, r2), default)' },
    { k: 'Every runnable', v: 'invoke · batch · stream · ainvoke · abatch · astream' },
    { k: 'Loops', v: 'always cap iterations; log iteration count' },
  ],
  commonWrongAnswers: [
    { wrong: '"Anything with more than one LLM call is an agent."', right: 'If your code fixes the control flow it is a workflow; agents let the model choose actions and termination.' },
    { wrong: '"More steps always means better quality."', right: 'Every hop adds latency and a chance of error; split only when evals show a gain.' },
    { wrong: '"LangChain is required to build chains."', right: 'Chains are just function composition; LangChain standardises the interface and adds tooling.' },
  ],
  topicNotes: {
    'Beyond prompt → model → answer':
      'Real features combine several LLM calls with tools, data transforms and business rules: classify, fetch data, draft, validate, format. Thinking in steps lets each prompt do one job well and lets your code own the plan. The question shifts from "what is the perfect prompt?" to "what is the right pipeline?".',
    'Sequential, routed & fan-out patterns':
      '**Sequential**: output of one step feeds the next (outline → draft → edit). **Routing**: a classifier picks a specialised handler or model. **Conditional branch**: code checks a result and continues, retries or stops. **Fan-out/fan-in**: independent calls run in parallel and are merged.\n\n```python\na, b = await asyncio.gather(step_a(x), step_b(x))  # fan-out\nresult = await combine(a, b)                       # fan-in\n```',
    'When to split a task':
      'Split when sub-tasks need different instructions, output formats or models, when parts can run in parallel, when you want a validation checkpoint, or when the input is too long for one call. Keep it as one call when all steps need the full context or a single prompt already meets quality and latency targets. Errors compound across steps, so every split should earn its place.',
    'Building by hand, then composing':
      'Write the workflow first as plain Python functions with `asyncio` so you understand the control flow. Then rebuild it with LangChain: `prompt | model | parser` for sequences, `RunnableParallel` / `RunnablePassthrough.assign` for fan-out, `RunnableBranch` or a router `RunnableLambda` for branching. If you cannot rewrite the chain by hand, you do not yet understand it.',
    'Workflows vs agents':
      'Workflows have code-defined control flow: predictable, testable, cost-bounded. Agents let the LLM choose the next tool and when to stop: flexible but less predictable. Prefer the simplest option (single call → workflow → agent) and move right only when the task demands it; Level 4 covers agents in depth.',
  },
  videos: [
    { id: '5hjrPILA3-8', topic: 'Building by hand, then composing', note: 'Sequential, parallel and conditional chains in LangChain.' },
    { id: 'u3b-W1NgYa4', topic: 'Building by hand, then composing', note: 'Why runnables exist: rebuilds the idea from scratch before using the library.' },
    { id: '47nc0n-e4_w', topic: 'Sequential, routed & fan-out patterns', note: 'RunnableSequence, RunnableParallel, RunnablePassthrough, RunnableLambda and RunnableBranch.' },
    { id: 'O6ryuSpqdOw', topic: 'Sequential, routed & fan-out patterns', note: 'Fan-out / fan-in expressed as a parallel graph workflow.' },
    { id: 'I-dvZqTz-Wc', topic: 'Sequential, routed & fan-out patterns', note: 'Conditional routing between branches.' },
    { id: 'xdA0pGDiUPE', topic: 'Workflows vs agents', note: 'Generative AI workflows vs agentic AI.' },
  ],
  practice: {
    title: 'Build a "blog post factory" twice',
    steps: [
      'By hand with the raw SDK: route the topic to {technical, lifestyle}, fan-out to generate 3 title ideas and an outline in parallel, then draft sequentially.',
      'Add a gate: if the draft exceeds 300 words or lacks a heading, run one bounded revision.',
      'Log each step\'s model, latency and output length.',
      'Rebuild the same workflow with LangChain runnables and compare code size and traces.',
      'Write a one-paragraph note: which version would you ship, and why?',
    ],
    stretch: ['Add an evaluator-optimizer loop with a rubric score and a max of 2 iterations.', 'Use `.batch()` to run 10 topics and compare wall-clock time with a for-loop.'],
  },
};
