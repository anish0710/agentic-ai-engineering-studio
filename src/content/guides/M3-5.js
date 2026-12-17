export default {
  summary:
    'How to control style, length and format (headings, labels, tables, JSON) with clear instructions and examples, when prompting stops being enough and schema-enforced structured outputs should take over, and why semantic instructions and format enforcement are two separate jobs.',
  difficulty: 'intermediate',
  estMinutes: 55,
  whyInterviewersAsk: [
    'Unparseable or inconsistent output is the most common reason LLM features break in production.',
    'They want to hear "use structured outputs for machine-read output" rather than "I tell it to return JSON and hope".',
    'Controlling length and tone is a daily product request ("make it shorter", "sound less robotic").',
    'Separating what to say from how to shape it shows clean engineering thinking.',
  ],
  keyTerms: [
    { term: 'Output contract', definition: 'The agreed shape of a response: fields, types, allowed values, length, format.' },
    { term: 'Format instruction', definition: 'Prompt text describing the shape ("return a markdown table with columns X, Y").' },
    { term: 'Structured outputs', definition: 'Provider features that constrain generation to a JSON Schema, e.g. OpenAI `text_format`/`response_format` with `strict`, Gemini `response_schema`, Anthropic tool input schemas.' },
    { term: 'JSON mode', definition: 'An older, weaker setting that guarantees syntactically valid JSON but not that it matches your schema.' },
    { term: 'Constrained decoding', definition: 'Masking tokens during generation so only outputs valid under a grammar/schema can be produced.' },
    { term: 'Prefill', definition: 'Starting the assistant turn yourself (e.g. with "{") so the model continues in that format. Supported by Anthropic for non-thinking requests.' },
    { term: 'Refusal field', definition: 'With OpenAI structured outputs, a safety refusal is returned separately instead of as schema-valid JSON; your code must handle it.' },
  ],
  concept: {
    analogy:
      'A newspaper editor tells a reporter **what** the story should say and in what voice (semantic instruction). The page layout software then forces it into **two columns, 400 words, headline at the top** (format enforcement). Asking the reporter nicely to "please keep exactly 400 words" works most of the time; the layout software works every time.',
    plain:
      'Use the prompt to describe content, tone and length, with an example if the style is subtle. When a program will read the output, do not rely on asking: turn on schema-enforced structured outputs, then validate in code anyway. Keep the meaning (what to extract, how to judge it) in the prompt and field descriptions, and let the API and your validator handle the shape.',
    precise:
      'Prompt-based formatting shapes the probability distribution but offers no guarantee; failure modes include markdown fences around JSON, trailing prose, missing keys, wrong enums and truncated output. **Structured outputs** apply constrained decoding against a JSON Schema (OpenAI `strict: true`, Gemini `response_schema`), so the output is syntactically valid and schema-conformant, barring truncation (max tokens) or refusals. Schema conformance says nothing about **semantic** correctness: a valid `{"sentiment": "positive"}` can still be wrong. Hence two layers: semantic instructions (prompt + field descriptions) and programmatic enforcement (schema + Pydantic validators + retries).',
    internals: [
      {
        heading: '1. Controlling style and length with words',
        body:
          '- **Be numeric:** "3 bullet points, each under 20 words" beats "be brief". Models are better at counting items and sentences than words or characters.\n- **Name the audience and voice:** "for a busy CFO, plain English, no hedging".\n- **Show, do not just tell:** one short example of the desired style beats a paragraph of adjectives.\n- **Positive framing:** "write flowing paragraphs" works better than "no markdown" (Anthropic guidance).\n- **Match your prompt style to the desired output:** a prompt full of markdown tends to produce markdown.\n- **Set `max_tokens` as a safety cap,** not as a length control: it truncates mid-sentence rather than writing shorter.',
      },
      {
        heading: '2. A reliability ladder for machine-read output',
        body:
          '| Level | Technique | Guarantees |\n|---|---|---|\n| 0 | "Return JSON" in the prompt | Nothing |\n| 1 | + example output, + "no prose, no code fences" | Usually valid |\n| 2 | JSON mode | Valid JSON syntax only |\n| 3 | **Structured outputs with a strict schema** | Valid + schema-conformant (unless refused/truncated) |\n| 4 | + Pydantic validation, business rules, retry on failure | Semantic checks you define |\n\nFor anything a program parses, start at level 3 and add level 4.',
      },
      {
        heading: '3. Semantic instruction vs format enforcement',
        body:
          'Think of two separate documents:\n\n- **Semantics** (prompt and field `description`s): what counts as `urgent`, how to pick `category`, what to do when the date is missing ("use null, do not guess").\n- **Format** (schema and code): field names, types, enums, required keys, max lengths, plus validators for cross-field rules.\n\nDo not waste prompt tokens restating the schema in prose when the API enforces it; spend them on the judgement rules. And do not expect the schema to encode judgement: an enum makes `priority` one of three values, it does not make it the *right* value.',
      },
      {
        heading: '4. Edge cases that still break enforced output',
        body:
          '- **Truncation:** hitting `max_output_tokens` yields incomplete JSON. Check `status`/`finish_reason` and size limits.\n- **Refusals:** OpenAI returns a `refusal` instead of parsed content; handle it.\n- **Schema subset limits:** strict mode supports a subset of JSON Schema (all fields required, `additionalProperties: false`; use `Optional`/nullable for optional data).\n- **Over-constrained schemas** can reduce answer quality; let the model add a short `reasoning` or `notes` field *before* the decision field if needed.\n- **Streaming partial JSON** needs a tolerant parser or wait for completion.',
      },
    ],
  },
  animations: [
    {
      title: 'Two layers: semantic instructions and format enforcement',
      nodes: [
        { id: 'prompt', label: 'Prompt', sub: 'what to extract & rules', icon: 'doc' },
        { id: 'schema', label: 'JSON Schema', sub: 'from Pydantic', icon: 'code' },
        { id: 'llm', label: 'LLM', sub: 'constrained decoding', icon: 'llm' },
        { id: 'val', label: 'Validator', sub: 'business rules', icon: 'shield' },
        { id: 'app', label: 'App', sub: 'typed object', icon: 'server' },
      ],
      steps: [
        { from: 'prompt', to: 'llm', label: 'Semantics: how to judge', detail: 'The prompt and field descriptions say what "urgent" means, what to do with missing dates and which evidence to use.' },
        { from: 'schema', to: 'llm', label: 'Format: strict schema', detail: 'Pydantic generates a JSON Schema; the API constrains decoding so only schema-valid tokens can be produced.' },
        { from: 'llm', to: 'llm', label: 'Generate field by field', detail: 'At each step invalid tokens (an unknown enum value, a missing brace) are masked out.' },
        { from: 'llm', to: 'val', label: 'Schema-valid JSON', detail: 'Output parses and matches types and enums, but may still be semantically wrong or refused/truncated.' },
        { from: 'val', to: 'val', label: 'Cross-field & business checks', detail: 'Pydantic validators check rules the schema cannot express, such as due_date not in the past.' },
        { from: 'val', to: 'llm', label: 'Retry with error (rare)', detail: 'If validation fails, retry once with the validation error appended, or route to a fallback.' },
        { from: 'val', to: 'app', label: 'Typed, trusted object', detail: 'The app receives a Python object, never a raw string it has to regex.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Style and length control with instructions + one example',
      language: 'python',
      code: `# uv add openai
import os
from openai import OpenAI

client = OpenAI()
MODEL = os.getenv("OPENAI_MODEL", "gpt-4.1-mini")

INSTRUCTIONS = """You write release notes for non-technical customers.
Format:
- A one-line headline in bold.
- Exactly 3 bullet points, each under 20 words, starting with a verb.
- No internal ticket ids, no jargon, no closing remarks.

Example of the style:
**Faster, friendlier invoices**
- Send invoices in one click from the customer page.
- See when a customer opens your invoice.
- Fix typos after sending without creating a new invoice."""

changes = """PR-4411 refactor invoice pdf renderer (perf 3x)
PR-4420 add read receipts via tracking pixel
PR-4432 allow editing sent invoices (creates revision)"""

r = client.responses.create(
    model=MODEL,
    instructions=INSTRUCTIONS,
    input=f"<changes>\\n{changes}\\n</changes>",
    temperature=0.3,
    max_output_tokens=200,  # safety cap, not the length control
)
print(r.output_text)`,
      explanation:
        'Length is controlled by **countable** units (3 bullets, under 20 words), tone by audience + example, and noise by explicit exclusions. `max_output_tokens` is only a guard; if you rely on it for brevity you get truncated sentences.',
      output: '**Invoices that load in a flash**\n- Open invoice PDFs up to three times faster.\n- Know the moment a customer reads your invoice.\n- Edit sent invoices and keep a clear revision history.',
    },
    {
      title: 'Schema-enforced extraction with Pydantic + OpenAI structured outputs',
      language: 'python',
      code: `# uv add openai pydantic
import os
from datetime import date
from typing import Literal

from openai import OpenAI
from pydantic import BaseModel, Field

client = OpenAI()
MODEL = os.getenv("OPENAI_MODEL", "gpt-4.1-mini")


class Ticket(BaseModel):
    category: Literal["billing", "access", "defect", "howto"]
    priority: Literal["low", "normal", "urgent"] = Field(
        description="urgent only if the customer cannot work or money is being lost now"
    )
    order_id: str | None = Field(description="exactly as written, e.g. A-991; null if absent")
    due_date: date | None = Field(description="only if the customer states a deadline; never guess")
    summary: str = Field(description="one sentence, under 25 words")


email = "Hi, since this morning nobody on our team can log in via SSO. Payroll runs Friday 2026-12-18!"

r = client.responses.parse(
    model=MODEL,
    instructions="Extract the ticket fields from the customer email in <email> tags.",
    input=f"<email>{email}</email>",
    text_format=Ticket,
)
ticket = r.output_parsed          # a Ticket instance (None if the model refused)
print(ticket.model_dump_json(indent=2))`,
      explanation:
        'The **schema** (types, `Literal` enums, nullable fields) is enforced by the API; the **semantics** live in the `Field(description=...)` text, such as when `urgent` applies and "never guess" for dates. Note there is no "return JSON" instruction: the API handles shape, the prompt handles judgement.',
      output: '{\n  "category": "access",\n  "priority": "urgent",\n  "order_id": null,\n  "due_date": "2026-12-18",\n  "summary": "Whole team cannot log in via SSO since this morning, payroll deadline Friday."\n}',
    },
    {
      title: 'Validate semantics in code and retry once with the error',
      language: 'python',
      code: `from datetime import date

from pydantic import ValidationError, model_validator

from extract import MODEL, Ticket, client  # from the previous example


class CheckedTicket(Ticket):
    @model_validator(mode="after")
    def business_rules(self):
        if self.due_date and self.due_date < date.today():
            raise ValueError("due_date is in the past; use null if no future deadline was stated")
        if self.priority == "urgent" and self.category == "howto":
            raise ValueError("how-to questions are never urgent")
        return self


def extract(email: str, max_attempts: int = 2) -> CheckedTicket:
    feedback = ""
    for _ in range(max_attempts):
        r = client.responses.parse(
            model=MODEL,
            instructions="Extract the ticket fields from the email in <email> tags." + feedback,
            input=f"<email>{email}</email>",
            text_format=Ticket,
        )
        if r.output_parsed is None:
            raise RuntimeError("model refused or returned no parsed output")
        try:
            return CheckedTicket.model_validate(r.output_parsed.model_dump())
        except ValidationError as e:
            feedback = f"\\nYour previous answer was invalid: {e.errors()[0]['msg']}. Fix it."
    raise RuntimeError("could not produce a valid ticket")`,
      explanation:
        'The schema guarantees shape; this validator enforces **meaning**: no past deadlines, no urgent how-tos. On failure you retry once with the specific error, which usually fixes it, and otherwise fail loudly (or route to a human) instead of storing bad data.',
    },
  ],
  gotchas: [
    { title: '"Return only JSON" in production', body: 'Works 98% of the time, which at 100k requests a day is 2,000 parse failures: code fences, a friendly preamble, a trailing comma. Use structured outputs.' },
    { title: 'Using max_tokens to make answers shorter', body: 'It cuts the answer off mid-sentence (or mid-JSON). Control length with instructions; use max tokens only as a ceiling.' },
    { title: 'Asking for exact word counts', body: 'Models count tokens, not words, and miss exact word targets. Ask for sentences, bullets or ranges ("40–60 words") and check in code if it matters.' },
    { title: 'JSON mode is not schema mode', body: 'JSON mode guarantees valid JSON syntax, not your keys or enums. Prefer strict schema-based structured outputs.' },
    { title: 'Forgetting refusals and truncation', body: 'Structured outputs can still return a refusal or be cut off by token limits. Check `output_parsed is None`, status and finish reasons.' },
    { title: 'Schema with no descriptions', body: 'A field called `priority` with enum low/normal/urgent leaves the judgement undefined. Put the decision rule in the field description or prompt.' },
  ],
  productionReality:
    '**Typical failures:** JSON parse errors after a model upgrade, a new enum value appearing in data, answers drifting longer over months of prompt edits, and schema-valid but wrong fields (correct shape, wrong priority).\n\n**How to diagnose:** track parse/validation failure rate and output length per prompt version, log the raw output whenever validation fails, and evaluate field-level accuracy separately from format adherence. A spike in failures right after a deploy points at a prompt or model change; a slow drift points at data changes.',
  tradeoffs: [
    { option: 'Prompt-only formatting', pros: 'Works everywhere, flexible prose formats', cons: 'No guarantees', useWhen: 'Human-read output: emails, summaries, chat' },
    { option: 'JSON mode', pros: 'Valid JSON syntax', cons: 'No schema conformance', useWhen: 'Legacy models without structured outputs' },
    { option: 'Strict structured outputs', pros: 'Schema-valid output, typed parsing', cons: 'Schema subset limits, refusals/truncation still possible', useWhen: 'Anything a program parses' },
    { option: 'Tool/function calling', pros: 'Schema-shaped arguments, natural for actions', cons: 'Model may choose not to call the tool unless forced', useWhen: 'Output triggers an action or provider lacks structured outputs' },
  ],
  interview: [
    { level: 'basic', q: 'How do you make a model\'s answers shorter?', a: 'Give a countable target ("3 bullets, under 20 words each" or "2 sentences"), name the audience, show a short example, and remove anything in the prompt that invites elaboration. I keep max tokens as a safety cap only, because it truncates instead of shortening.' },
    { level: 'basic', q: 'What is the difference between JSON mode and structured outputs?', a: 'JSON mode guarantees syntactically valid JSON. Structured outputs constrain generation to a specific JSON Schema, so keys, types and enums match. For machine-read output I use strict structured outputs and still validate in code.' },
    { level: 'intermediate', q: 'When is prompting enough for output format, and when is it not?', a: 'Prompting is enough for human-read output where small variations are fine: emails, summaries, chat. When a program parses the output, or the format must be exact at scale, I use schema enforcement, because even a 1% failure rate is thousands of errors per day.' },
    { level: 'intermediate', q: 'Your schema-valid extraction has wrong priority values. Why, and how do you fix it?', a: 'The schema enforces shape, not judgement. The priority rule is probably undefined or vague. I add a precise decision rule in the field description or prompt ("urgent only if the customer cannot work now"), add examples of borderline cases to the test set, and add code validators for rules that can be checked.' },
    { level: 'intermediate', q: 'What can still go wrong with structured outputs?', a: 'Refusals (returned separately), truncation when hitting max tokens, schema features that strict mode does not support, and semantically wrong values. I check for refusal and finish status, size token limits generously, and validate business rules in Pydantic.' },
    { level: 'intermediate', q: 'How do you get a table or specific markdown layout reliably?', a: 'Specify the exact columns and order, show one example row, and say what to do with missing values. If the table is consumed by code, I generate structured rows with a schema and render the markdown myself.' },
    { level: 'advanced', q: 'Does forcing a strict schema hurt answer quality?', a: 'It can if the schema leaves no room to think, for example a single boolean for a nuanced judgement. Mitigations: put a short `reasoning` field before the decision field, keep schemas focused, or do the reasoning in one call and the formatting in a second. I measure quality with and without the schema on my test set.' },
    { level: 'advanced', q: 'Explain semantic instructions vs format enforcement to a junior engineer.', a: 'Semantics is what the output should mean: which category to choose and how to treat missing data. That lives in the prompt and field descriptions. Format is the shape: keys, types, enums. That lives in the schema and validator code. Do not spend prompt tokens describing the JSON the API already enforces, and do not expect a schema to make the model\'s judgement right.' },
    { level: 'advanced', q: 'How would you handle a provider that lacks native structured outputs?', a: 'Use tool calling with the schema as the tool input and force the tool choice, or prefill the assistant turn with "{" (where supported) plus a schema description and example. Then parse with Pydantic, retry with the validation error, and fall back after N attempts. Libraries like Instructor wrap this pattern.' },
  ],
  quiz: [
    { q: 'Best way to guarantee keys and enums in machine-read output?', options: ['"Return only JSON"', 'JSON mode', 'Strict structured outputs + validation', 'Lower temperature'], answer: 2, explain: 'Schema-constrained decoding guarantees shape; validation checks meaning.' },
    { q: 'Setting max_output_tokens=50 to get shorter answers will most likely...', options: ['Make answers concise', 'Truncate answers mid-sentence', 'Improve accuracy', 'Reduce input cost'], answer: 1, explain: 'Token limits cut generation off; they do not change how the model plans length.' },
    { q: 'A schema-valid output says priority "urgent" for a how-to question. This is a failure of...', options: ['Format enforcement', 'Semantic instruction', 'JSON parsing', 'Tokenisation'], answer: 1, explain: 'Shape was correct; the judgement rule was missing or unclear.' },
    { q: 'Which length instruction is most reliable?', options: ['"Exactly 137 words"', '"Be brief"', '"3 bullets, each under 20 words"', '"Not too long"'], answer: 2, explain: 'Countable items and ranges are followed far better than exact word counts or vague words.' },
    { q: 'With OpenAI `responses.parse`, `output_parsed` is None. Most likely cause?', options: ['Network error', 'The model refused or output was incomplete', 'The schema had descriptions', 'Temperature was 0'], answer: 1, explain: 'Refusals and incomplete responses do not produce a parsed object; handle them.' },
  ],
  cheatsheet: [
    { k: 'Length', v: 'count bullets/sentences; ranges over exact word counts' },
    { k: 'Style', v: 'audience + voice + one example; positive framing' },
    { k: 'max_tokens', v: 'safety ceiling, not a length control' },
    { k: 'Ladder', v: 'prompt → JSON mode → strict schema → + validators/retry' },
    { k: 'OpenAI', v: 'responses.parse(..., text_format=PydanticModel).output_parsed' },
    { k: 'Gemini', v: 'response_mime_type="application/json" + response_schema' },
    { k: 'Anthropic', v: 'tool with input_schema + forced tool_choice (or prefill "{")' },
    { k: 'Semantics', v: 'decision rules in prompt + Field(description=...)' },
    { k: 'Enforcement', v: 'schema + Pydantic validators + 1 retry with error' },
    { k: 'Still check', v: 'refusals · truncation · semantic correctness' },
  ],
  commonWrongAnswers: [
    { wrong: '"Structured outputs mean the data is correct."', right: 'They guarantee shape, not truth; validate meaning and measure field accuracy.' },
    { wrong: '"Set temperature to 0 and the format will always be right."', right: 'Lower temperature reduces variance but does not enforce a schema.' },
  ],
  topicNotes: {
    'Controlling style, length & format':
      'Use countable targets ("3 bullets under 20 words"), name the audience and voice, show one short example and phrase instructions positively. For tables, specify columns, order and how to fill missing cells. Use `max_tokens` only as a ceiling: it truncates rather than shortens.',
    'When prompting is not enough':
      'If code parses the output or the format must hold at scale, prompting alone is too unreliable; even 1% failures become thousands per day. Switch to schema-enforced structured outputs (Level 2), and still handle refusals, truncation and validation errors:\n\n```python\nr = client.responses.parse(model=MODEL, input=text, text_format=Ticket)\nticket = r.output_parsed\n```',
    'Semantic instruction vs format enforcement':
      'Semantics (what to extract, how to judge, what to do when data is missing) lives in the prompt and field descriptions. Format (keys, types, enums, required fields) lives in the schema and validators. Do not restate the schema in prose when the API enforces it, and do not expect a schema to make judgements correct.',
  },
  videos: [
    { id: 'y5EmRr1O1h4', topic: 'When prompting is not enough', note: 'Structured output with schemas in LangChain.' },
    { id: 'Op6PbJZ5b2Q', topic: 'Semantic instruction vs format enforcement', note: 'Output parsers: turning model text into validated structures.' },
  ],
  practice: {
    title: 'From "return JSON" to enforced and validated',
    steps: [
      'Pick an extraction task and write 20 varied inputs, including ones with missing fields.',
      'Version A: prompt-only "return JSON". Count parse failures and missing keys.',
      'Version B: strict structured outputs with a Pydantic model. Count failures again.',
      'Add field descriptions with decision rules and measure field-level accuracy.',
      'Add one business-rule validator with a retry and record how often it fires.',
    ],
    stretch: ['Implement the same schema with Anthropic tool use (forced tool_choice) and compare.'],
  },
};
