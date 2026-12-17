export default {
  summary:
    'When to ask a model to reason (maths, planning, code, constraint-heavy tasks), when reasoning is wasted tokens (extraction, classification, rewriting), how to decompose hard tasks into steps or chained calls, and how to prompt modern reasoning models without "think step by step" cargo cult.',
  difficulty: 'intermediate',
  estMinutes: 60,
  whyInterviewersAsk: [
    'Chain-of-thought is the most famous prompting technique; interviewers check you know when it helps and when it just burns tokens.',
    'Reasoning models (OpenAI o-series/GPT-5 reasoning, Claude extended thinking, Gemini thinking) changed best practice, and outdated advice is a red flag.',
    'Decomposition into chained calls is the bridge from prompting to workflows and agents.',
    'Cost/latency trade-offs of reasoning tokens are a real production concern.',
  ],
  keyTerms: [
    { term: 'Chain-of-thought (CoT)', definition: 'Prompting the model to write intermediate reasoning before the final answer, which improves multi-step problems.' },
    { term: 'Reasoning model', definition: 'A model trained (often with reinforcement learning) to produce an internal chain of thought before answering, e.g. OpenAI o3/o4-mini/GPT-5, Claude with extended thinking, Gemini 2.5 thinking.' },
    { term: 'Reasoning effort / thinking budget', definition: 'A parameter controlling how many hidden reasoning tokens the model may spend (OpenAI `reasoning.effort`, Anthropic `thinking.budget_tokens`, Gemini `thinking_budget`).' },
    { term: 'Decomposition', definition: 'Splitting a complex task into smaller sub-tasks, either inside one prompt (numbered steps) or across several calls.' },
    { term: 'Prompt chaining', definition: 'Running a sequence of LLM calls where each output feeds the next, with code checks in between.' },
    { term: 'Self-consistency', definition: 'Sampling several reasoning paths and taking the majority answer to reduce single-sample errors.' },
    { term: 'Scratchpad', definition: 'A designated place (e.g. `<thinking>` tags) where the model writes working that your code strips before showing the answer.' },
  ],
  concept: {
    analogy:
      'A maths exam. For "what is 7 × 8" you write the answer. For a word problem with four steps, the teacher says "show your working", because people who write the steps make fewer mistakes. Some students (reasoning models) now always do the working silently on scrap paper, so telling them "show your working" just slows them down; you tell them **what a correct answer must satisfy** instead.',
    plain:
      'An LLM generates one token at a time and each token gets a fixed amount of computation. Writing out intermediate steps gives the model more "thinking space" and lets later steps condition on earlier results. That helps problems with several dependent steps. For tasks that are basically lookup or pattern matching (pull the date out of this email), extra reasoning adds cost and latency and can even introduce overthinking errors.',
    precise:
      'CoT (Wei et al., 2022) and zero-shot CoT ("Let\'s think step by step", Kojima et al., 2022) improve accuracy on arithmetic, symbolic and multi-hop tasks for sufficiently large models by making intermediate computation explicit in the context. **Reasoning models** internalise this: they are trained to produce long hidden reasoning before answering, and expose controls such as `reasoning.effort` (OpenAI) or `thinking.budget_tokens` (Anthropic). Reasoning tokens are billed as output tokens even when hidden. Decomposition can be **intra-prompt** (ordered steps in one call) or **inter-prompt** (a chain or workflow of calls with programmatic validation).',
    internals: [
      {
        heading: '1. Reason or not? A quick decision table',
        body:
          '| Task | Reasoning helps? | Why |\n|---|---|---|\n| Multi-step maths, pricing rules, scheduling | **Yes** | Dependent steps; errors compound |\n| Code generation and debugging | **Yes** | Needs planning and checking |\n| Policy/constraint checking with many rules | **Yes** | Must hold many conditions at once |\n| Multi-hop questions over documents | **Often** | Needs combining facts |\n| Extraction (dates, names, ids) | **No** | Direct lookup; reasoning adds cost |\n| Simple classification | **Rarely** | Pattern match; try zero-shot first |\n| Rewriting, translation, tone change | **No** | Surface transformation |\n\nAlways confirm with your test set: measure accuracy *and* latency/tokens with and without reasoning.',
      },
      {
        heading: '2. Prompting non-reasoning models for reasoning',
        body:
          'With standard chat models (e.g. GPT-4.1, Claude without thinking):\n\n- Ask for reasoning **before** the answer, never after (reasoning written after the answer is just a justification).\n- Give the model a place to think and a place to answer: `<thinking>...</thinking>` then `<answer>...</answer>`, and parse only the answer.\n- Provide *guided* steps for domain tasks ("1. List the applicable rules. 2. Check each. 3. Decide.") rather than a bare "think step by step".\n- Optionally sample several times and majority-vote (self-consistency) for high-stakes answers.',
      },
      {
        heading: '3. Prompting reasoning models',
        body:
          'Provider guidance (OpenAI reasoning best practices, Anthropic extended-thinking tips) converges on:\n\n- **Do not** add "think step by step"; they already do. Over-specifying the steps can make results worse.\n- **Do** state the goal, constraints and success criteria clearly, and give high-level guidance rather than a rigid procedure.\n- Start **zero-shot**; add examples only if needed.\n- Use delimiters for inputs, and ask for a concise final answer.\n- Tune **effort/budget**: low for simple tasks, high for hard ones. Reasoning tokens cost money and latency.\n- Do not try to parse or rely on the hidden reasoning; OpenAI only returns summaries, and Anthropic returns (possibly summarised) thinking blocks.',
      },
      {
        heading: '4. Decomposition patterns',
        body:
          '- **Ordered steps in one prompt**: good when steps are short and tightly coupled.\n- **Prompt chaining**: extract → transform → verify → format, each a separate call with code checks in between. Easier to debug, test and cache; each step can use a cheaper model.\n- **Plan then execute**: one call produces a plan (list of sub-questions), code runs each sub-question, a final call synthesises.\n- **Generate then verify**: a second call (or code, or tests) checks the first answer against the constraints.\n\nRule of thumb: if you cannot tell *which* part of a long prompt failed, split it.',
      },
    ],
  },
  animations: [
    {
      title: 'Prompt chaining: decompose, check, combine',
      nodes: [
        { id: 'in', label: 'Contract PDF', sub: 'raw text', icon: 'doc' },
        { id: 'extract', label: 'Step 1: Extract', sub: 'cheap model', icon: 'llm' },
        { id: 'code', label: 'Code checks', sub: 'Pydantic + rules', icon: 'code' },
        { id: 'reason', label: 'Step 2: Analyse', sub: 'reasoning model', icon: 'brain' },
        { id: 'out', label: 'Report', icon: 'chart' },
      ],
      steps: [
        { from: 'in', to: 'extract', label: 'Pull clauses as JSON', detail: 'A fast, non-reasoning call extracts parties, dates, payment terms and termination clauses. No reasoning needed: it is lookup.' },
        { from: 'extract', to: 'code', label: 'Validate fields', detail: 'Code validates the JSON with Pydantic, checks dates parse and totals add up. Failures are retried or flagged, not passed on.' },
        { from: 'code', to: 'reason', label: 'Clean facts only', detail: 'Only validated facts go to the expensive step, so the reasoning model works on a short, clean input.' },
        { from: 'reason', to: 'reason', label: 'Apply 12 policy rules', detail: 'Constraint-heavy checking is where reasoning pays off. Effort is set to medium; the prompt states rules and success criteria, not "think step by step".' },
        { from: 'reason', to: 'out', label: 'Findings + risk level', detail: 'The final answer is concise and structured. Each step\'s inputs and outputs are logged, so a failure can be traced to one step.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Guided chain-of-thought with a parsable answer (non-reasoning model)',
      language: 'python',
      code: `# uv add openai
import os
import re
from openai import OpenAI

client = OpenAI()
MODEL = os.getenv("OPENAI_MODEL", "gpt-4.1-mini")

SYSTEM = """You calculate shipping fees.
Rules:
1. Base fee is 5.00 EUR per order.
2. Add 1.50 EUR per kg above 2 kg (round weight UP to the next whole kg).
3. Orders over 100 EUR subtotal get free base fee (weight surcharge still applies).
4. Express doubles the final fee.

First reason inside <thinking> tags: list each rule and whether it applies.
Then give only the final fee inside <answer> tags, like <answer>7.50</answer>."""

order = "Subtotal 120 EUR, weight 4.2 kg, express shipping."
resp = client.chat.completions.create(
    model=MODEL,
    messages=[{"role": "system", "content": SYSTEM},
              {"role": "user", "content": f"<order>{order}</order>"}],
    temperature=0,
)
text = resp.choices[0].message.content
match = re.search(r"<answer>\\s*([\\d.]+)\\s*</answer>", text)
fee = float(match.group(1)) if match else None
print("fee:", fee, "| output tokens:", resp.usage.completion_tokens)`,
      explanation:
        'The working goes **before** the answer, in a tagged scratchpad, and code extracts only `<answer>`. The steps are guided by the actual rules, which beats a bare "think step by step". Expected: weight 4.2 → 5 kg → 3 kg over → 4.50; base waived (subtotal > 100) → 4.50; express → **9.00**. Verify this against a deterministic Python implementation in your tests.',
      output: 'fee: 9.0 | output tokens: 143',
    },
    {
      title: 'Reasoning models: set effort, state the goal, skip "step by step"',
      language: 'python',
      code: `# uv add openai anthropic
import os
from anthropic import Anthropic
from openai import OpenAI

TASK = """<goal>Find a 60-minute slot next week for all four people.</goal>
<constraints>
- Ana: busy Mon-Tue all day; free after 13:00 other days.
- Ben: only 09:00-15:00 (his time zone is UTC+1, others are UTC).
- Chen: no Fridays.
- Dee: busy Wed 13:00-16:00 UTC.
</constraints>
<success>Return one slot in UTC as "Day HH:MM-HH:MM" and one sentence on why it works.</success>"""

# OpenAI reasoning model: control hidden reasoning with effort
oa = OpenAI()
r = oa.responses.create(
    model=os.getenv("OPENAI_REASONING_MODEL", "o4-mini"),
    reasoning={"effort": "medium"},
    input=TASK,
)
print("openai :", r.output_text)
print("reasoning tokens:", r.usage.output_tokens_details.reasoning_tokens)

# Anthropic extended thinking: max_tokens must exceed budget_tokens
an = Anthropic()
m = an.messages.create(
    model=os.getenv("ANTHROPIC_MODEL", "claude-sonnet-4-5"),
    max_tokens=4000,
    thinking={"type": "enabled", "budget_tokens": 2000},
    messages=[{"role": "user", "content": TASK}],
)
answer = "".join(b.text for b in m.content if b.type == "text")  # skip thinking blocks
print("claude :", answer)`,
      explanation:
        'Note what is **missing**: no "think step by step", no prescribed procedure. The prompt states the goal, constraints and success criteria in tags, and the API parameter controls how much thinking happens. Hidden reasoning tokens are billed as output, so log them. When extended thinking is on, Anthropic returns `thinking` blocks before the `text` block; filter by type.',
      output: 'openai : Thu 13:00-14:00 UTC (Ana free after 13:00, Ben 14:00-15:00 local, Chen not Friday, Dee only busy Wed).\nreasoning tokens: 1344\nclaude : Thu 13:00-14:00 UTC: ...',
    },
    {
      title: 'Decomposing into a chain: plan, solve sub-questions, synthesise',
      language: 'python',
      code: `# uv add openai pydantic
import os
from openai import OpenAI
from pydantic import BaseModel

client = OpenAI()
MODEL = os.getenv("OPENAI_MODEL", "gpt-4.1-mini")


class Plan(BaseModel):
    sub_questions: list[str]


def plan(question: str) -> Plan:
    r = client.responses.parse(
        model=MODEL,
        instructions="Break the question into 2-4 independent sub-questions that together answer it.",
        input=question,
        text_format=Plan,
    )
    return r.output_parsed


def ask(q: str) -> str:
    r = client.responses.create(model=MODEL, instructions="Answer briefly and factually.", input=q)
    return r.output_text


def answer(question: str) -> str:
    steps = plan(question).sub_questions
    notes = "\\n".join(f"<sub q='{q}'>{ask(q)}</sub>" for q in steps)  # could run in parallel
    r = client.responses.create(
        model=MODEL,
        instructions="Combine the sub-answers into one concise answer. Do not add new facts.",
        input=f"<question>{question}</question>\\n{notes}",
    )
    return r.output_text


print(answer("Should a 5-person startup self-host an open model or use a hosted API for a support bot?"))`,
      explanation:
        'Each step is small, testable and replaceable: the planner returns a validated `Plan` (structured outputs via `responses.parse`), sub-questions can run in parallel or on cheaper models, and the synthesiser is told not to add facts. When something goes wrong, the logs show exactly which step failed.',
    },
  ],
  gotchas: [
    { title: 'Reasoning after the answer', body: '"Answer, then explain" does not improve the answer; the answer is already committed. Put reasoning first, or use a reasoning model.' },
    { title: 'Showing raw CoT to users', body: 'Scratchpad text can be wrong, verbose or leak internal rules. Parse only the `<answer>` and keep the reasoning in logs if you need it.' },
    { title: '"Think step by step" on reasoning models', body: 'It is redundant at best and can degrade results or bloat cost. Give goals and constraints; tune effort instead.' },
    { title: 'Reasoning on extraction tasks', body: 'Adding CoT to "extract the invoice number" multiplies tokens and latency for no gain, and can cause the model to "reason" its way to a wrong but plausible value.' },
    { title: 'Budget too small', body: 'With Anthropic, `max_tokens` must exceed `budget_tokens`; with OpenAI, a low `max_output_tokens` can be consumed entirely by reasoning, leaving an empty answer. Check `status`/`incomplete_details`.' },
    { title: 'One mega-prompt for a 7-step task', body: 'When it fails you cannot tell which step broke. Chain the steps and validate in between.' },
  ],
  productionReality:
    '**Typical failures:** latency spikes after switching a simple classifier to a reasoning model, empty answers because reasoning consumed the output limit, and plausible-but-wrong arithmetic from a non-reasoning model asked for the answer directly.\n\n**How to diagnose:** log reasoning tokens and latency per request (OpenAI `usage.output_tokens_details.reasoning_tokens`), compare accuracy and p95 latency across effort levels on your test set, and verify numeric outputs with code wherever a deterministic check exists. Often the best design is: deterministic code for the maths, LLM for understanding the input.',
  tradeoffs: [
    { option: 'Direct answer', pros: 'Fastest, cheapest', cons: 'Errors on multi-step problems', useWhen: 'Extraction, classification, rewriting' },
    { option: 'CoT on a standard model', pros: 'Big gains on multi-step tasks, visible working', cons: 'More output tokens, must parse answer', useWhen: 'Moderate reasoning, cost-sensitive' },
    { option: 'Reasoning model', pros: 'Best on hard logic, code, planning', cons: 'Higher latency and cost, hidden tokens', useWhen: 'Complex constraint-heavy or agentic tasks' },
    { option: 'Prompt chain', pros: 'Debuggable, testable, mix cheap/expensive models', cons: 'More calls, orchestration code', useWhen: 'Multi-stage pipelines with checkable intermediate outputs' },
  ],
  interview: [
    { level: 'basic', q: 'What is chain-of-thought prompting and why does it work?', a: 'Asking the model to write intermediate steps before the final answer. Each token gets limited computation, so writing steps gives the model more working space and lets later steps condition on earlier results. It helps most on multi-step maths, logic and planning, for sufficiently capable models.' },
    { level: 'basic', q: 'When would you NOT use chain-of-thought?', a: 'For extraction, simple classification, rewriting and translation. These are lookup or surface transformations, so reasoning just adds tokens and latency and can even introduce errors. I confirm with a quick A/B on my test set.' },
    { level: 'intermediate', q: 'How do you prompt a reasoning model differently from a chat model?', a: 'I drop "think step by step" and rigid step lists, and instead state the goal, constraints and success criteria clearly with delimited inputs. I start zero-shot, tune the effort or thinking budget per task, ask for a concise final answer, and do not rely on the hidden reasoning.' },
    { level: 'intermediate', q: 'How do you make CoT output usable by code?', a: 'Separate reasoning and answer: `<thinking>` then `<answer>`, or reasoning followed by a JSON field. Parse only the answer, validate it, and keep the reasoning in logs. With reasoning models the reasoning is hidden anyway, so I just request a structured final answer.' },
    { level: 'intermediate', q: 'What is prompt chaining and why use it over one big prompt?', a: 'Splitting a task into sequential calls, such as extract → validate → analyse → format, with code between steps. Each step is simpler, testable in isolation, can use a cheaper model, can be cached, and failures are localised. The cost is more calls and some orchestration code.' },
    { level: 'intermediate', q: 'What is self-consistency?', a: 'Sampling several reasoning paths at non-zero temperature and taking the majority final answer. It reduces random reasoning errors on tasks with a single correct answer, at N times the cost. I use it for high-stakes, low-volume decisions.' },
    { level: 'advanced', q: 'After switching to a reasoning model, some responses come back empty. What happened?', a: 'Likely the output token limit was consumed by reasoning tokens before any visible text was produced. On OpenAI the response is marked incomplete with reason max_output_tokens; on Anthropic max_tokens must exceed the thinking budget. I raise the limit, lower effort for that task, and alert on incomplete responses.' },
    { level: 'advanced', q: 'A pricing assistant sometimes gets totals wrong. How would you fix it?', a: 'Do not ask the LLM to do arithmetic you can do in code. Use the LLM to extract structured inputs (items, quantities, discounts) and validate them, then compute the total deterministically. If the logic must stay in the model, use a reasoning model or guided CoT and verify the result with a code check.' },
    { level: 'advanced', q: 'How would you decide the reasoning effort level for a production endpoint?', a: 'Run the test set at low, medium and high effort, and plot accuracy against p50/p95 latency and cost per request. Pick the lowest effort that meets the quality bar, and consider routing: easy requests at low effort, hard ones (detected by a classifier or by failure of a first attempt) at high.' },
  ],
  quiz: [
    { q: 'Which task benefits LEAST from chain-of-thought?', options: ['A 4-step scheduling puzzle', 'Debugging a failing unit test', 'Extracting the invoice number from an email', 'Checking a form against 10 policy rules'], answer: 2, explain: 'Extraction is a lookup; reasoning adds cost without accuracy gains.' },
    { q: 'Where should reasoning appear relative to the final answer?', options: ['After it', 'Before it', 'It does not matter', 'In a separate API call only'], answer: 1, explain: 'Reasoning must precede the answer to influence it.' },
    { q: 'Best practice for prompting OpenAI o-series / Claude extended thinking?', options: ['Always add "think step by step"', 'Give a rigid 10-step procedure', 'State goal, constraints and success criteria; tune effort/budget', 'Use 20 few-shot CoT examples'], answer: 2, explain: 'Reasoning models plan internally; give clear goals and control the budget.' },
    { q: 'With Anthropic extended thinking, which must hold?', options: ['budget_tokens > max_tokens', 'max_tokens > budget_tokens', 'temperature = 0', 'system prompt must be empty'], answer: 1, explain: 'The thinking budget is part of max_tokens, so max_tokens must be larger.' },
    { q: 'Main benefit of splitting a task into a prompt chain?', options: ['Fewer API calls', 'Each step is testable and failures are localised', 'No need for validation', 'Guaranteed lower latency'], answer: 1, explain: 'Chains trade more calls for debuggability, testability and model mixing.' },
    { q: 'Hidden reasoning tokens are...', options: ['Free', 'Billed as input tokens', 'Billed as output tokens', 'Only billed on errors'], answer: 2, explain: 'Providers bill reasoning/thinking tokens as output tokens.' },
  ],
  cheatsheet: [
    { k: 'Reason for', v: 'maths · planning · code · multi-rule checks · multi-hop QA' },
    { k: 'Skip for', v: 'extraction · simple classification · rewriting · translation' },
    { k: 'CoT format', v: '<thinking>...</thinking><answer>...</answer>, parse answer only' },
    { k: 'Order', v: 'reasoning BEFORE answer' },
    { k: 'OpenAI', v: 'responses.create(model="o4-mini", reasoning={"effort": "low|medium|high"})' },
    { k: 'Anthropic', v: 'thinking={"type":"enabled","budget_tokens":N}, max_tokens > N' },
    { k: 'Reasoning models', v: 'goal + constraints + success criteria; no "step by step"' },
    { k: 'Chain', v: 'extract → validate (code) → reason → format' },
    { k: 'Self-consistency', v: 'sample N, majority vote; N× cost' },
    { k: 'Maths', v: 'let code compute; LLM extracts inputs' },
  ],
  commonWrongAnswers: [
    { wrong: '"Always add let\'s think step by step."', right: 'Only for multi-step tasks on non-reasoning models; it wastes tokens elsewhere and is redundant for reasoning models.' },
    { wrong: '"The reasoning text proves how the model got the answer."', right: 'CoT is generated text, not a faithful trace; it can be post-hoc. Validate answers, not explanations.' },
  ],
  topicNotes: {
    'When to prompt for reasoning':
      'Use reasoning for tasks with several dependent steps: maths, scheduling, planning, code, multi-hop questions and checks against many constraints. Ask for working **before** the answer and keep it in a tagged scratchpad that code strips out. Guided steps based on your domain rules beat a bare "think step by step".',
    'When reasoning is unnecessary':
      'Extraction, simple classification, rewriting, translation and formatting do not need reasoning: they are lookups or surface transformations. Adding CoT multiplies output tokens and latency and can cause overthinking errors. Verify with an A/B on your test set, measuring accuracy and tokens.',
    'Decomposing complex tasks':
      'Break hard tasks into sub-problems, either as ordered steps in one prompt or as a chain of calls (extract → validate → analyse → format) with code checks between them. Chains are easier to test and debug, let you use cheaper models for easy steps, and localise failures. Plan-then-execute and generate-then-verify are common patterns.',
    'Prompting reasoning models':
      'Reasoning models (OpenAI o-series/GPT-5, Claude extended thinking, Gemini thinking) already reason internally, so skip "think step by step" and rigid procedures. State the goal, constraints and success criteria, start zero-shot, and control depth with an API parameter:\n\n```python\nclient.responses.create(model="o4-mini", reasoning={"effort": "low"}, input=task)\n```\n\nReasoning tokens are billed as output, so measure effort levels against accuracy and latency.',
  },
  videos: [
    { id: '7xTGNNLPyMI', topic: 'Prompting reasoning models', note: 'Karpathy explains why models need tokens to think and how RL-trained reasoning models work.' },
    { id: 'yz-7Oczvg34', topic: 'Decomposing complex tasks', note: 'Plan mode in Claude Code: planning before executing as a decomposition pattern.' },
  ],
  practice: {
    title: 'Reasoning A/B on two task types',
    steps: [
      'Write 15 multi-step word problems with known answers and 15 extraction cases.',
      'Run each with: direct answer, guided CoT on a chat model, and a reasoning model at low and medium effort.',
      'Record accuracy, output tokens (incl. reasoning) and latency in a table.',
      'Confirm reasoning helps the word problems and not the extraction cases.',
      'Rewrite one multi-step task as a 3-call chain and compare debuggability.',
    ],
    stretch: ['Add self-consistency (5 samples, majority vote) and measure the accuracy gain per extra dollar.'],
  },
};
