export default {
  summary:
    'Get typed, schema-valid data out of LLMs instead of "please return JSON": define schemas with Pydantic v2, use provider-native structured outputs and LangChain `with_structured_output`, validate before use, check semantic correctness, and build a generate → validate → repair/retry/reject loop.',
  difficulty: 'intermediate',
  estMinutes: 90,
  whyInterviewersAsk: [
    'Almost every production LLM feature (extraction, classification, routing, tool arguments) depends on reliable structured output.',
    'They want to hear "schema-constrained decoding + validation", not "I asked nicely for JSON and used json.loads".',
    'The difference between valid JSON and *correct* data is a classic senior-level probe.',
    'Retry/repair design shows how you think about failure, cost and latency together.',
  ],
  keyTerms: [
    { term: 'Structured output', definition: 'Model output that conforms to a predefined schema (fields, types, enums) so code can consume it directly.' },
    { term: 'JSON Schema', definition: 'A standard vocabulary for describing JSON shape: `type`, `properties`, `required`, `enum`, `items`, `additionalProperties`.' },
    { term: 'Pydantic model', definition: 'A Python class with typed fields that validates data and can emit JSON Schema (`model_json_schema()`). The lingua franca of Python LLM tooling.' },
    { term: 'Constrained decoding', definition: 'The provider restricts which tokens the model may emit at each step so the output must match the schema (OpenAI `strict` structured outputs).' },
    { term: 'JSON mode', definition: 'Older weaker guarantee: output is valid JSON, but not necessarily your schema.' },
    { term: 'Syntactic validity', definition: 'The output parses and matches types/required fields.' },
    { term: 'Semantic correctness', definition: 'The values are actually true and consistent: right person, totals add up, date exists in the source.' },
    { term: 'Repair loop', definition: 'On validation failure, re-prompt the model with the error messages (or fix deterministically), then re-validate; give up after N attempts.' },
  ],
  concept: {
    analogy:
      'Compare asking a new colleague "send me the invoice details" (you get an email in any format) with handing them a **paper form** with labelled boxes, tick-boxes for currency, and a rule that the form is rejected if a box is empty. Schema-constrained generation is the form. Validation is the clerk who checks it. But a perfectly filled-in form can still contain the **wrong number**, so the clerk also checks that the line items add up to the total.',
    plain:
      'Instead of hoping the model returns parseable JSON, you give the API a schema (usually from a Pydantic class). The provider forces the output to fit that schema, the SDK parses it into a Python object, and your code validates it again, including business rules. If something is wrong, you retry with the error message, fix it in code, or reject it.',
    precise:
      'Native structured outputs (OpenAI `response_format` / `text_format` with `strict: true`, Gemini `response_schema`, Anthropic structured outputs or a forced tool call) compile a supported subset of JSON Schema into a grammar and mask invalid tokens during decoding, guaranteeing syntactic conformance unless the response is truncated or refused. The model still chooses the *values*, so you must validate semantics: Pydantic field constraints and `model_validator` for cross-field rules, plus checks against source data or business logic. A robust pipeline is: generate → parse → validate (syntax + semantics) → accept / repair / retry / reject, with bounded attempts and logging of each failure class.',
    internals: [
      {
        heading: '1. Three levels of "JSON from an LLM"',
        body: `| Approach | Guarantee | Failure modes |
|---|---|---|
| Prompting ("return JSON like...") | None | Markdown fences, trailing prose, missing fields, wrong types |
| JSON mode | Valid JSON | Wrong keys, missing fields, extra fields |
| Structured outputs (strict schema) | Matches schema | Truncation (\`length\`), refusals, **wrong values** |

Always prefer the strongest guarantee your provider offers, then validate anyway.`,
      },
      {
        heading: '2. How constrained decoding works',
        body: `The schema is turned into a grammar (a state machine). At each generation step the provider computes which tokens can legally come next, e.g. after \`{"currency": "\` only tokens that start \`USD\`, \`EUR\` or \`INR\` are allowed. Disallowed tokens get probability zero. This is why output is always parseable, and also why the first request with a new schema can be slightly slower (grammar compilation is cached afterwards).`,
      },
      {
        heading: '3. Strict-mode schema rules (OpenAI)',
        body: `- Every property must be listed in \`required\`; model "optional" as **nullable** (\`str | None\`) instead of omitted.
- \`additionalProperties: false\` on every object (the SDK adds it for Pydantic models).
- Only a subset of JSON Schema is supported; some keywords and very deep or huge schemas are rejected with a 400.
- Field names and \`description\`s are part of the prompt: \`Field(description="ISO 4217 code")\` measurably improves accuracy.`,
      },
      {
        heading: '4. Validation layers',
        body: `1. **Transport**: did generation finish? (\`finish_reason == "length"\` → truncated; refusal → handle separately)
2. **Syntax/types**: Pydantic parsing (types, enums, required)
3. **Field rules**: \`Field(ge=0)\`, regex patterns, string lengths
4. **Cross-field rules**: \`@model_validator\` (line items sum to total, end date after start date)
5. **Grounding/business rules**: value appears in the source document, customer id exists in the DB, amount within limits
Only after all layers pass does the object reach application logic.`,
      },
    ],
  },
  animations: [
    {
      title: 'Generate → validate → accept / repair / reject',
      nodes: [
        { id: 'app', label: 'App', sub: 'invoice text', icon: 'code' },
        { id: 'llm', label: 'LLM', sub: 'strict schema', icon: 'llm' },
        { id: 'val', label: 'Validator', sub: 'Pydantic + rules', icon: 'shield' },
        { id: 'db', label: 'Database', sub: 'accepted rows', icon: 'db' },
        { id: 'dlq', label: 'Review queue', sub: 'rejected', icon: 'queue' },
      ],
      steps: [
        { from: 'app', to: 'llm', label: 'Extract with schema Invoice', detail: 'The request includes the document and the JSON Schema generated from the Pydantic model.' },
        { from: 'llm', to: 'llm', label: 'Constrained decoding', detail: 'Invalid tokens are masked so the output must match the schema shape: required keys, enum values, types.' },
        { from: 'llm', to: 'val', label: '{"total": 120, "items": [...]}', detail: 'Parsed into an Invoice object. Check finish_reason / refusal first: truncated output is a failure.' },
        { from: 'val', to: 'val', label: 'Semantic check fails', detail: 'Items sum to 100 but total says 120. The JSON is valid but the data is wrong.' },
        { from: 'val', to: 'llm', label: 'Repair: "items sum to 100, total is 120…"', detail: 'Re-prompt with the original input, the previous output and the precise validation error. Attempt 2 of max 3.' },
        { from: 'llm', to: 'val', label: 'Corrected object', detail: 'The model re-reads the source and fixes the total (or an item).' },
        { from: 'val', to: 'db', label: 'Accept', detail: 'All layers pass: types, field rules, cross-field rules, grounding. Only now does application logic use it.' },
        { from: 'val', to: 'dlq', label: 'Reject after N attempts', detail: 'If it still fails, do not guess: send it to a human review queue with the errors attached and count it in metrics.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Defining schemas with Pydantic v2',
      language: 'python',
      code: `# uv add pydantic openai langchain langchain-openai python-dotenv
import json
from datetime import date
from enum import Enum
from pydantic import BaseModel, Field, model_validator


class Currency(str, Enum):
    USD = "USD"
    EUR = "EUR"
    INR = "INR"


class LineItem(BaseModel):
    description: str
    quantity: int = Field(ge=1)
    unit_price: float = Field(ge=0, description="Price per unit, no currency symbol")


class Invoice(BaseModel):
    invoice_number: str = Field(description="Exactly as printed on the invoice")
    vendor: str
    issue_date: date
    due_date: date | None = Field(description="null if not stated")   # optional = nullable
    currency: Currency
    items: list[LineItem]
    total: float = Field(ge=0)

    @model_validator(mode="after")
    def check_totals(self):
        s = round(sum(i.quantity * i.unit_price for i in self.items), 2)
        if abs(s - self.total) > 0.01:
            raise ValueError(f"line items sum to {s} but total is {self.total}")
        if self.due_date and self.due_date < self.issue_date:
            raise ValueError("due_date is before issue_date")
        return self


print(json.dumps(Invoice.model_json_schema(), indent=1)[:500])`,
      explanation:
        'One class covers required fields, a nullable optional field, an enum, a list of nested objects, numeric constraints and a cross-field rule. `model_json_schema()` produces the JSON Schema sent to the provider. Note the `model_validator` runs **only in your code**: providers enforce shape, not arithmetic.',
      output: `{
 "$defs": {
  "Currency": {"enum": ["USD", "EUR", "INR"], ...},
  "LineItem": {...}
 },
 "properties": {
  "invoice_number": {"description": "Exactly as printed on the invoice", ...`,
    },
    {
      title: 'Provider-native structured outputs (OpenAI and Anthropic)',
      language: 'python',
      code: `from dotenv import load_dotenv
from openai import OpenAI
from anthropic import Anthropic
from pydantic import BaseModel, Field
from typing import Literal

load_dotenv()


class Ticket(BaseModel):
    category: Literal["billing", "bug", "feature_request", "other"]
    priority: Literal["low", "medium", "high"]
    summary: str = Field(description="One sentence, max 20 words")
    customer_email: str | None


TEXT = "Hi, I was charged twice for March!! Please fix ASAP. - priya@example.com"

# ---- OpenAI: Responses API with a Pydantic schema (strict) ----
oai = OpenAI()
resp = oai.responses.parse(
    model="gpt-4.1-mini",
    input=[{"role": "system", "content": "Classify the support ticket."},
           {"role": "user", "content": TEXT}],
    text_format=Ticket,
)
ticket = resp.output_parsed          # a Ticket instance (None on refusal)
print("openai:", ticket)

# ---- Anthropic: force a single tool whose input_schema is our schema ----
claude = Anthropic()
msg = claude.messages.create(
    model="claude-sonnet-4-5",
    max_tokens=500,
    tools=[{"name": "record_ticket", "description": "Record the classified ticket.",
            "input_schema": Ticket.model_json_schema()}],
    tool_choice={"type": "tool", "name": "record_ticket"},
    messages=[{"role": "user", "content": f"Classify this support ticket:\\n{TEXT}"}],
)
raw = next(b.input for b in msg.content if b.type == "tool_use")
print("anthropic:", Ticket.model_validate(raw))   # still validate!`,
      explanation:
        'OpenAI\'s `responses.parse` (or `chat.completions.parse` with `response_format=Ticket`) converts the Pydantic model to a strict JSON Schema and returns a parsed object. With Anthropic, forcing a tool call with `tool_choice` is the long-standing, portable way to get schema-shaped JSON (Anthropic now also offers native structured outputs). Either way, run `model_validate` yourself before trusting it.',
      output: `openai: category='billing' priority='high' summary='Customer was charged twice for March and wants a fix.' customer_email='priya@example.com'
anthropic: category='billing' priority='high' summary='Customer double-charged for March subscription.' customer_email='priya@example.com'`,
    },
    {
      title: 'LangChain: with_structured_output (and include_raw for debugging)',
      language: 'python',
      code: `from dotenv import load_dotenv
from langchain.chat_models import init_chat_model
from langchain_core.prompts import ChatPromptTemplate
from pydantic import BaseModel, Field
from typing import Literal

load_dotenv()


class Sentiment(BaseModel):
    label: Literal["positive", "neutral", "negative"]
    confidence: float = Field(ge=0, le=1)
    aspects: list[str] = Field(description="Product aspects mentioned, e.g. battery, price")


model = init_chat_model("openai:gpt-4.1-mini", temperature=0)
structured = model.with_structured_output(Sentiment)          # provider-native under the hood
prompt = ChatPromptTemplate.from_template("Analyse this review:\\n{review}")
chain = prompt | structured

print(chain.invoke({"review": "Battery is amazing, but it is way overpriced."}))

# Same thing on Claude: only the model line changes
claude_chain = prompt | init_chat_model("anthropic:claude-sonnet-4-5").with_structured_output(Sentiment)
print(claude_chain.invoke({"review": "Arrived broken. Support never replied."}))

# Debug mode: get the raw AIMessage and any parsing error instead of an exception
debug = model.with_structured_output(Sentiment, include_raw=True)
out = debug.invoke("Review: it's fine I guess")
print(out["parsed"], out["parsing_error"], out["raw"].usage_metadata)`,
      explanation:
        '`with_structured_output` picks the best mechanism per provider (native JSON schema or tool calling; choose explicitly with `method="json_schema"` or `method="function_calling"`) and returns Pydantic objects. `include_raw=True` returns `{"raw", "parsed", "parsing_error"}`, which is ideal for logging failures and token usage without crashing.',
      output: `label='neutral' confidence=0.8 aspects=['battery', 'price']
label='negative' confidence=0.95 aspects=['delivery condition', 'customer support']
label='neutral' confidence=0.7 aspects=[] None {'input_tokens': 96, 'output_tokens': 18, 'total_tokens': 114}`,
    },
    {
      title: 'Generate → validate → repair → reject loop',
      language: 'python',
      code: `from dotenv import load_dotenv
from openai import LengthFinishReasonError, OpenAI
from pydantic import ValidationError
# from schemas import Invoice   (the Invoice model from the first example)

load_dotenv()
client = OpenAI()
MAX_ATTEMPTS = 3


class Rejected(Exception):
    pass


def extract_invoice(document: str) -> Invoice:
    messages = [
        {"role": "system", "content": "Extract the invoice. Use only values present in the document."},
        {"role": "user", "content": document},
    ]
    for attempt in range(1, MAX_ATTEMPTS + 1):
        try:
            # parse() validates the JSON against Invoice, including our model_validator
            resp = client.chat.completions.parse(
                model="gpt-4.1-mini", messages=messages, response_format=Invoice, max_completion_tokens=1500,
            )
        except LengthFinishReasonError:
            raise Rejected("truncated output; raise max tokens or split the document")
        except ValidationError as err:          # schema-valid JSON that broke a business rule
            problem = str(err)
        else:
            msg = resp.choices[0].message
            if msg.refusal:
                raise Rejected(f"model refused: {msg.refusal}")
            inv = msg.parsed
            if inv.invoice_number in document:  # grounding check
                return inv                      # ACCEPT
            problem = f"invoice_number {inv.invoice_number!r} does not appear in the document"
        print(f"attempt {attempt} invalid: {problem[:120]}")
        messages = messages[:2] + [             # REPAIR: original input + the exact error
            {"role": "user", "content": f"Your previous extraction failed validation: {problem}. "
                                        "Re-read the document and return corrected values."},
        ]
    raise Rejected(f"invalid after {MAX_ATTEMPTS} attempts")  # REJECT -> human review


doc = """INVOICE INV-2041  Acme Tools  Issued 2026-03-02
2 x Hammer @ 15.00
1 x Drill @ 90.00
TOTAL: 120.00 USD"""
try:
    print(extract_invoice(doc))
except Rejected as e:
    print("send to review queue:", e)`,
      explanation:
        'Each failure class gets a different response: truncation (`LengthFinishReasonError`) and refusals are not retried blindly; Pydantic or grounding errors are fed back so the model can **repair**; after `MAX_ATTEMPTS` the item is **rejected** to a human queue instead of guessed. This document is consistent (items sum to 120), so it is accepted first time. Change the total to 130 and the `model_validator` fails on every attempt, because the source itself is wrong, and the loop correctly rejects it. Some errors are better fixed deterministically in code (trimming whitespace, normalising dates) than with another LLM call.',
      output: `invoice_number='INV-2041' vendor='Acme Tools' issue_date=datetime.date(2026, 3, 2) due_date=None currency=<Currency.USD: 'USD'> items=[...] total=120.0`,
    },
  ],
  gotchas: [
    { title: 'Valid JSON, wrong facts', body: 'Constrained decoding guarantees shape, not truth. A model can confidently fill `invoice_number` with a plausible value that is not in the document. Add grounding and business-rule checks.' },
    { title: 'Forcing a value that does not exist', body: 'If every field is required and non-nullable, the model must invent something when the source lacks it. Make genuinely optional fields nullable and describe when to use null.' },
    { title: 'Truncation breaks structure', body: 'With `finish_reason == "length"` the JSON is cut off and parsing fails. Check the stop reason first and size `max_tokens` for the largest expected object.' },
    { title: 'Unsupported schema features', body: 'Strict modes support a subset of JSON Schema. Very large unions, deep recursion or some keywords cause 400 errors or get ignored. Keep schemas flat and simple; enforce extra constraints in Pydantic.' },
    { title: 'Retrying forever', body: 'Each repair attempt costs a full call and adds latency. Cap attempts (2–3), track repair rates per schema, and fix the prompt/schema when rates climb.' },
    { title: 'Bad field names', body: 'Names like `val1` or `dt` give the model no hint. Field names and descriptions are part of the prompt; make them self-explanatory.' },
  ],
  productionReality: `**Typical failures:** a silent rise in nulls after a prompt change, hallucinated ids that pass type checks, 400 errors after someone adds an unsupported schema feature, truncation on long documents, and repair loops that quietly double cost.

**How to diagnose:** log per-schema metrics: parse failures, validation failures by rule, repair attempts, rejections, refusals and token usage. Keep a labelled eval set (inputs + expected objects) and measure **field-level accuracy**, not just "did it parse". Version schemas like APIs, since downstream code depends on them.`,
  tradeoffs: [
    { option: 'Provider-native strict structured outputs', pros: 'Strongest guarantee, no parsing errors, simple code', cons: 'Schema subset only, provider-specific details', useWhen: 'Default whenever the provider supports it' },
    { option: 'Tool/function calling as a schema carrier', pros: 'Works on most providers and models, portable', cons: 'Weaker guarantee on some models; must still validate', useWhen: 'Providers or models without native structured outputs' },
    { option: 'Prompting + parser (JsonOutputParser / PydanticOutputParser)', pros: 'Works with any model including small local ones', cons: 'Frequent format failures, needs retries', useWhen: 'Local/open models without grammar support (or use a grammar-constrained server like vLLM/llama.cpp)' },
  ],
  interview: [
    { level: 'basic', q: 'Why not just ask the model to "respond in JSON"?', a: 'Prompting gives no guarantee: you get markdown fences, commentary, missing or renamed fields, wrong types. Native structured outputs constrain decoding to a schema so output always parses and matches required fields and enums. You still validate, but you stop fighting the format.' },
    { level: 'basic', q: 'How do you represent an optional field in a strict OpenAI schema?', a: 'In strict mode every key must be present, so optional means nullable: `due_date: date | None` with a description saying when to use null. The model always emits the key, with null when the information is absent.' },
    { level: 'intermediate', q: 'Explain the difference between syntactic validity and semantic correctness with an example.', a: 'Syntactic: `{"total": 120, "currency": "USD"}` parses and matches the schema. Semantic: is 120 actually the total on the invoice, and do the line items add up to it? A model can produce perfectly valid JSON with a hallucinated invoice number or wrong sum. Semantic checks need business rules, cross-field validators, grounding against the source or a database, and evaluation against labelled data.' },
    { level: 'intermediate', q: 'How does `with_structured_output` work in LangChain?', a: 'It wraps the chat model so the output is parsed into a Pydantic model (or dict for JSON Schema/TypedDict). Under the hood it uses the provider\'s native JSON-schema mode or a forced tool call, selectable with `method`. `include_raw=True` returns the raw message, parsed result and any parsing error so you can log and handle failures.' },
    { level: 'intermediate', q: 'Design a retry policy for invalid structured outputs.', a: 'Classify the failure. Truncation: increase the budget or chunk input, do not resend as-is. Refusal: do not retry; route to fallback. Validation error: re-prompt once or twice with the exact error and previous output (repair). Deterministic issues (whitespace, date formats) are fixed in code. Cap attempts, then reject to a review queue. Record attempts and costs per schema.' },
    { level: 'intermediate', q: 'How do field names and descriptions affect extraction quality?', a: 'The schema is serialised into the model\'s context, so names and descriptions act as instructions. `issue_date` with "ISO date as printed; null if absent" beats `d1`. Enums constrain choices; descriptions disambiguate edge cases. Changing a description is a prompt change and should be evaluated.' },
    { level: 'advanced', q: 'Your extraction pipeline passes 99.8% schema validation but finance says numbers are often wrong. What do you do?', a: 'Schema validity is the wrong metric. Build a labelled eval set and measure field-level accuracy. Add semantic validators (sums, ranges, date ordering), grounding checks (values appear in the source text, ids exist in the DB), and confidence/uncertainty routing to human review. Inspect failure examples: OCR quality, multi-page totals, currency confusion. Consider extracting with citations (source spans) so values can be verified.' },
    { level: 'advanced', q: 'How does constrained decoding guarantee schema conformance, and what can still go wrong?', a: 'The provider compiles the schema into a grammar and, at every step, masks tokens that would violate it, so the produced text must match. It can still go wrong through truncation at max tokens, refusals (OpenAI returns a `refusal` field instead), unsupported schema features rejected at request time, and wrong values, because the grammar only limits shape. Heavy constraints can also slightly hurt reasoning quality, so a "reasoning" field before the answer sometimes helps.' },
    { level: 'advanced', q: 'How would you get structured output from an open-weights model served locally?', a: 'Use a server with grammar-constrained decoding (vLLM guided decoding / structured outputs, llama.cpp grammars, Ollama `format` with a JSON schema), or libraries like Outlines. Otherwise fall back to prompting plus a parser with retries. Validate with Pydantic in every case.' },
  ],
  quiz: [
    { q: 'What does strict structured output guarantee?', options: ['The values are factually correct', 'The output matches the schema shape (unless truncated or refused)', 'The model never refuses', 'Zero extra latency'], answer: 1, explain: 'It constrains shape, not truth.' },
    { q: 'In OpenAI strict mode, how should an optional field be modelled?', options: ['Omit it from required', 'Make it nullable and keep it required', 'Use a default value only', 'Use additionalProperties: true'], answer: 1, explain: 'All keys must be required; optional becomes nullable.' },
    { q: 'Which check catches "line items sum to 100 but total is 120"?', options: ['JSON parsing', 'Type checking', 'A cross-field validator (model_validator)', 'Constrained decoding'], answer: 2, explain: 'That is a semantic rule spanning fields; only your validator knows it.' },
    { q: 'A structured response has finish_reason "length". Best action?', options: ['Parse it anyway', 'Retry identical request immediately', 'Treat as failure; raise token budget or split input', 'Switch to JSON mode'], answer: 2, explain: 'Truncated output is incomplete; resending the same request will likely truncate again.' },
    { q: 'What does `with_structured_output(Model, include_raw=True)` return?', options: ['Only the Pydantic object', 'A dict with raw, parsed and parsing_error', 'A JSON string', 'A ToolMessage'], answer: 1, explain: 'It exposes the raw AIMessage and any parsing error alongside the parsed object.' },
    { q: 'What portable technique gets schema-shaped JSON from Claude without native structured outputs?', options: ['Set temperature to 0', 'Force a tool call whose input_schema is your schema', 'Add "JSON ONLY" to the system prompt', 'Use stop sequences'], answer: 1, explain: 'tool_choice forcing a specific tool makes Claude emit arguments matching the input_schema.' },
  ],
  cheatsheet: [
    { k: 'OpenAI (Responses)', v: 'client.responses.parse(model, input, text_format=Model).output_parsed' },
    { k: 'OpenAI (Chat)', v: 'client.chat.completions.parse(..., response_format=Model) → message.parsed / .refusal' },
    { k: 'Anthropic portable', v: 'tools=[{name, input_schema}], tool_choice={"type":"tool","name":...}' },
    { k: 'LangChain', v: 'model.with_structured_output(Model, include_raw=True)' },
    { k: 'Optional in strict', v: 'field: T | None (required but nullable)' },
    { k: 'Enums', v: 'Literal["a","b"] or Enum subclass' },
    { k: 'Cross-field rules', v: '@model_validator(mode="after")' },
    { k: 'Schema out', v: 'Model.model_json_schema() · Model.model_validate(data)' },
    { k: 'Check first', v: 'finish_reason == "length"? refusal? then validate' },
    { k: 'Loop', v: 'generate → validate → accept | repair (≤2–3) | reject to review' },
    { k: 'Metric', v: 'Field-level accuracy on a labelled set, not parse rate' },
  ],
  commonWrongAnswers: [
    { wrong: '"Structured outputs means the data is correct."', right: 'It means the shape is correct; values still need semantic validation.' },
    { wrong: '"Just retry until it parses."', right: 'Classify failures, feed errors back, cap attempts and reject to review.' },
    { wrong: '"JSON mode and structured outputs are the same."', right: 'JSON mode only guarantees valid JSON; structured outputs guarantee your schema.' },
  ],
  topicNotes: {
    'Schema-constrained generation':
      'Rather than asking for JSON in the prompt, pass a schema to the API so the provider constrains decoding: tokens that would break the schema are masked out. The output always parses and has the required keys and allowed enum values (unless truncated or refused). This removes a whole class of format bugs, leaving you to focus on whether the values are right.',
    'Defining schemas': `Use Pydantic v2 models: typed fields are required, \`T | None\` is nullable/optional, \`Literal\` or \`Enum\` restrict values, \`list[Item]\` and nested models express structure, and \`Field(description=...)\` guides the model. \`model_json_schema()\` exports JSON Schema for any provider.

\`\`\`python
class Task(BaseModel):
    title: str
    priority: Literal["low", "high"]
    tags: list[str]
    due: date | None = Field(description="null if not mentioned")
\`\`\``,
    'Provider-native vs framework support':
      'Natively: OpenAI `responses.parse(text_format=...)` / `chat.completions.parse(response_format=...)`, Gemini `response_schema`, Anthropic structured outputs or a forced tool call. In LangChain, `model.with_structured_output(Model)` chooses a native method per provider and returns Pydantic objects. Know both: the framework is convenient, and the native call is what you debug.',
    'Validating before use':
      'Treat model output as untrusted input. Check the stop reason and refusals, parse with Pydantic, enforce field constraints and cross-field rules, and only then pass it to business logic. Never let an unvalidated object trigger database writes, payments or emails.',
    'Syntactic validity vs semantic correctness':
      'Valid JSON that matches the schema can still be wrong: hallucinated ids, totals that do not add up, dates not present in the source. Add semantic checks (`model_validator`, grounding against the source text, lookups in your DB) and measure field-level accuracy against labelled examples.',
    'Generate → validate → repair':
      'Wrap generation in a bounded loop: generate, validate, then **accept**, **repair** (re-prompt with the exact validation error, or fix deterministically in code), **retry**, or **reject** to a review queue after N attempts. Treat truncation and refusals as separate failure classes, and log attempts and cost per schema.',
  },
  videos: [
    { id: 'y5EmRr1O1h4', topic: 'Provider-native vs framework support', note: 'with_structured_output using TypedDict, Pydantic and JSON Schema in LangChain.' },
    { id: 'Op6PbJZ5b2Q', topic: 'Generate → validate → repair', note: 'Output parsers (JSON, Pydantic, structured) for models without native support.' },
  ],
  practice: {
    title: 'Reliable support-ticket extractor',
    steps: [
      'Define a `Ticket` Pydantic model with an enum category, priority, nullable email and a list of mentioned products.',
      'Implement extraction three ways: OpenAI native, Anthropic forced tool call, and LangChain `with_structured_output`.',
      'Add semantic checks: email must appear in the input, priority "high" requires an urgency cue.',
      'Wrap it in a generate → validate → repair loop with max 2 repairs and a reject queue (a JSONL file).',
      'Create 20 labelled tickets and report field-level accuracy, repair rate and average tokens per provider.',
    ],
    stretch: ['Stream the structured output and render partial fields in the terminal while only acting on the final validated object.'],
  },
};
