export default {
  summary:
    'Portfolio project 2: a Resume â†” Job Description screening agent. It extracts structured requirements and candidate profiles with Pydantic-validated output, calls deterministic tools to score and look things up, and produces an auditable, bias-aware match report that a recruiter reviews.',
  difficulty: 'intermediate',
  estMinutes: 180,
  whyInterviewersAsk: [
    'Tool calling and structured output are the two primitives behind almost every LLM feature shipped in 2025â€“2026.',
    'A real business task (hiring) forces you to talk about accuracy, fairness, PII, auditability and human review, which interviewers love to probe.',
    'It shows you know what the LLM should *not* do: arithmetic, final decisions and policy are better done in code.',
    'Extraction quality can be measured field by field, so you can quote precision/recall instead of vibes.',
  ],
  keyTerms: [
    { term: 'Structured output', definition: 'Forcing the model to return JSON that matches a schema (Pydantic model / JSON Schema), so code can consume it safely.' },
    { term: 'Tool (function) calling', definition: 'The model returns a request like `{"name": "score_match", "arguments": {...}}`; your code runs the function and sends back the result.' },
    { term: 'Agent loop', definition: 'Call model â†’ if it requests tools, execute them and append results â†’ call model again, until it produces a final answer or a step limit is hit.' },
    { term: 'Strict mode', definition: 'Provider feature that constrains decoding to the JSON Schema, so required fields and types are always present.' },
    { term: 'Must-have vs nice-to-have', definition: 'JD requirements split into hard gates and soft preferences; scoring weights them differently.' },
    { term: 'Evidence span', definition: 'The exact resume text supporting a claimed skill, stored so a human can verify the match.' },
    { term: 'PII redaction', definition: 'Removing names, photos, gender, age, address and similar fields before scoring to reduce bias and data exposure.' },
    { term: 'Human-in-the-loop (HITL)', definition: 'The agent recommends; a recruiter approves or overrides. The system never auto-rejects.' },
  ],
  concept: {
    analogy:
      'Picture a **junior recruiter with a checklist and a calculator**. They read the job ad and write the requirements on a form, read each CV and fill a matching form, then use a calculator (not their gut) to score, look up the company skill dictionary when terms differ ("k8s" = "Kubernetes"), and hand a one-page summary with highlighted evidence to the hiring manager, who decides.',
    plain:
      'The LLM does what it is good at: reading messy text and turning it into clean fields. Everything else is code: normalising skills, computing a weighted score, applying knock-out rules, saving to a database. The model decides *which* tool to call and *with what arguments*; your code runs it. The result is a typed `MatchReport` with a score, per-requirement evidence and gaps, which a human reviews.',
    precise:
      'The system composes two LLM capabilities. **Structured output** maps unstructured text to a schema-constrained object (`JobRequirements`, `CandidateProfile`) via constrained decoding plus Pydantic validation. **Tool calling** exposes typed functions (`normalize_skills`, `score_match`, `save_report`) as JSON Schemas; the model emits function-call items, the runtime executes them and returns outputs keyed by `call_id`, iterating until a final structured `MatchReport` is produced or a step budget is exhausted. Scoring is deterministic and reproducible; the model never produces the number directly.',
    internals: [
      {
        heading: '1. Architecture',
        body:
          '```text\nJD text â”€â”€â–¶ extract(JobRequirements) â”€â”€â”\n                                      â”œâ”€â–¶ agent loop â”€â”€â–¶ tools: normalize_skills (taxonomy)\nResume PDF â”€â–¶ parse â”€â–¶ redact PII â”€â–¶ extract(CandidateProfile) â”€â”˜        score_match   (pure Python)\n                                                                       save_report   (Postgres/SQLite)\n                                          â–¼\n                     MatchReport {score, must_have_met, evidence[], gaps[], questions[]}\n                                          â–¼\n                     Recruiter UI: approve / override + reason  â”€â”€â–¶ audit log + eval set\n```',
      },
      {
        heading: '2. Folder structure',
        body:
          '```text\nscreening-agent/\nâ”œâ”€â”€ pyproject.toml\nâ”œâ”€â”€ app/\nâ”‚   â”œâ”€â”€ schemas.py        # JobRequirements, CandidateProfile, MatchReport (Pydantic v2)\nâ”‚   â”œâ”€â”€ extract.py        # LLM structured extraction\nâ”‚   â”œâ”€â”€ redact.py         # PII removal (regex + presidio / spaCy NER)\nâ”‚   â”œâ”€â”€ tools.py          # normalize_skills, score_match, save_report + JSON schemas\nâ”‚   â”œâ”€â”€ agent.py          # tool-calling loop with step limit\nâ”‚   â”œâ”€â”€ main.py           # FastAPI: POST /screen, GET /reports/{id}\nâ”‚   â””â”€â”€ taxonomy.json     # skill synonyms: {"k8s": "kubernetes", ...}\nâ”œâ”€â”€ eval/\nâ”‚   â”œâ”€â”€ labelled/         # 30 resumes + JDs with hand-filled expected fields\nâ”‚   â”œâ”€â”€ eval_extraction.py  # field-level precision/recall\nâ”‚   â””â”€â”€ eval_fairness.py    # score delta when only name/gender is swapped\nâ””â”€â”€ tests/\n```',
      },
      {
        heading: '3. What the model does vs what code does',
        body:
          '| Job | Who | Why |\n|---|---|---|\n| Read JD/resume, extract fields | LLM (structured output) | Messy natural language |\n| Map synonyms ("Postgres" â†’ "postgresql") | Tool: taxonomy lookup | Deterministic, auditable |\n| Compute score | Tool: Python function | LLMs are bad at consistent arithmetic and weighting |\n| Knock-out rules (work permit, licence) | Code | Policy must be exact and explainable |\n| Write summary and interview questions | LLM | Language generation |\n| Final decision | **Human** | Legal and ethical requirement in most jurisdictions |',
      },
      {
        heading: '4. Fairness, privacy and law',
        body:
          'Automated hiring tools are regulated: the **EU AI Act** classes recruitment systems as *high-risk* (risk management, logging, human oversight, transparency), and **NYC Local Law 144** requires bias audits for automated employment decision tools. Your design should therefore: redact protected attributes before scoring, keep the model\'s evidence spans, log every input/output version, never auto-reject, and include a **counterfactual fairness test** (swap only the name or gender pronoun, the score should not move).',
      },
      {
        heading: '5. Scoring formula (keep it simple and explainable)',
        body:
          '```text\nmust_have_coverage = matched_must / total_must\nnice_coverage      = matched_nice / total_nice\nexperience_fit     = min(candidate_years / required_years, 1.0)\nscore = 100 * (0.6 * must_have_coverage + 0.25 * nice_coverage + 0.15 * experience_fit)\nflag "missing must-have" if must_have_coverage < 1.0  (flag, do not reject)\n```\n\nWeights live in config so a recruiter can tune them per role, and every report stores the weights used.',
      },
    ],
  },
  animations: [
    {
      title: 'The tool-calling loop for one screening',
      nodes: [
        { id: 'api', label: 'FastAPI /screen', icon: 'server' },
        { id: 'llm', label: 'LLM', sub: 'tools + schema', icon: 'llm' },
        { id: 'tax', label: 'normalize_skills', sub: 'taxonomy', icon: 'tool' },
        { id: 'score', label: 'score_match', sub: 'pure Python', icon: 'code' },
        { id: 'db', label: 'save_report', sub: 'Postgres', icon: 'db' },
        { id: 'hr', label: 'Recruiter', icon: 'user' },
      ],
      steps: [
        { from: 'api', to: 'llm', label: 'JD + redacted resume + tool schemas', detail: 'The prompt gives both documents and declares three tools with strict JSON Schemas.' },
        { from: 'llm', to: 'tax', label: 'call normalize_skills(["k8s","Postgres"])', detail: 'The model asks to canonicalise skill names so matching is not fooled by synonyms.' },
        { from: 'tax', to: 'llm', label: '["kubernetes","postgresql"]', detail: 'Your code returns the result tagged with the same call_id.' },
        { from: 'llm', to: 'score', label: 'call score_match(must, nice, candidate, years)', detail: 'The model passes canonical lists; the arithmetic happens in Python, so it is reproducible.' },
        { from: 'score', to: 'llm', label: '{score: 78.5, missing: ["terraform"]}', detail: 'The deterministic result comes back to the model.' },
        { from: 'llm', to: 'llm', label: 'Write MatchReport', detail: 'The model fills the structured report: evidence spans, gaps and tailored interview questions.' },
        { from: 'llm', to: 'db', label: 'call save_report(report)', detail: 'Persisted with model version, prompt version and weights for auditing.' },
        { from: 'db', to: 'hr', label: 'Review queue', detail: 'A human approves, overrides or asks for more info. Overrides become labelled eval data.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: '1. Schemas: the contract between model and code (app/schemas.py)',
      language: 'python',
      code:
        `# uv add openai pydantic fastapi "uvicorn[standard]" pypdf
from typing import Literal

from pydantic import BaseModel, Field


class Requirement(BaseModel):
    skill: str = Field(description="Lowercase canonical skill, e.g. 'python', 'kubernetes'")
    kind: Literal["must", "nice"]


class JobRequirements(BaseModel):
    title: str
    seniority: Literal["intern", "junior", "mid", "senior", "lead"]
    min_years: float = Field(ge=0)
    requirements: list[Requirement]


class SkillEvidence(BaseModel):
    skill: str
    evidence: str = Field(description="Verbatim quote from the resume that proves the skill")


class CandidateProfile(BaseModel):
    years_experience: float = Field(ge=0)
    skills: list[SkillEvidence]
    education: list[str]


class MatchReport(BaseModel):
    score: float = Field(ge=0, le=100)
    must_have_met: bool
    matched: list[SkillEvidence]
    gaps: list[str]
    summary: str = Field(description="3 neutral sentences for the recruiter")
    interview_questions: list[str] = Field(description="3 questions probing the gaps")`,
      explanation:
        'Field descriptions are part of the prompt: the model reads them. `Literal` types become enums, and `ge/le` bounds are validated by Pydantic after parsing. Note there is no `name`, `gender` or `age` field anywhere. If the schema cannot hold it, the model cannot score on it.',
    },
    {
      title: '2. Structured extraction with the Responses API (app/extract.py)',
      language: 'python',
      code:
        `import os
import re

from openai import OpenAI
from pypdf import PdfReader

from app.schemas import CandidateProfile, JobRequirements

client = OpenAI()
MODEL = os.getenv("LLM_MODEL", "gpt-4.1-mini")

EMAIL = re.compile(r"[\\w.+-]+@[\\w-]+\\.[\\w.]+")
PHONE = re.compile(r"\\+?\\d[\\d\\s().-]{7,}\\d")


def redact(text: str) -> str:
    """Minimal PII scrub. Use Microsoft Presidio or an NER model for names/addresses in production."""
    return PHONE.sub("[PHONE]", EMAIL.sub("[EMAIL]", text))


def pdf_text(path: str) -> str:
    return "\\n".join(p.extract_text() or "" for p in PdfReader(path).pages)


def extract_jd(jd: str) -> JobRequirements:
    resp = client.responses.parse(
        model=MODEL,
        input=[
            {"role": "system", "content": "Extract hiring requirements. Classify each as must or nice. Use lowercase canonical skill names."},
            {"role": "user", "content": jd},
        ],
        text_format=JobRequirements,
        temperature=0,
    )
    return resp.output_parsed


def extract_resume(path: str) -> CandidateProfile:
    resp = client.responses.parse(
        model=MODEL,
        input=[
            {"role": "system", "content": "Extract skills with a verbatim evidence quote for each. Do not infer skills that are not written."},
            {"role": "user", "content": redact(pdf_text(path))},
        ],
        text_format=CandidateProfile,
        temperature=0,
    )
    return resp.output_parsed


if __name__ == "__main__":
    jd = extract_jd(open("samples/jd_backend.txt").read())
    print(jd.model_dump_json(indent=2))`,
      explanation:
        '`responses.parse(..., text_format=Model)` converts the Pydantic model to a strict JSON Schema and returns a validated instance in `output_parsed`. Two prompts rules matter for accuracy: **"verbatim evidence"** (lets you verify and detect hallucinated skills) and **"do not infer"** (stops the model awarding Kubernetes because the CV says Docker).',
      output:
        '{\n  "title": "Backend Engineer",\n  "seniority": "mid",\n  "min_years": 3.0,\n  "requirements": [\n    {"skill": "python", "kind": "must"},\n    {"skill": "postgresql", "kind": "must"},\n    {"skill": "kubernetes", "kind": "nice"}\n  ]\n}',
    },
    {
      title: '3. Tools and the agent loop (app/tools.py + app/agent.py)',
      language: 'python',
      code:
        `import json
import os

from openai import OpenAI

from app.schemas import MatchReport

client = OpenAI()
MODEL = os.getenv("LLM_MODEL", "gpt-4.1-mini")
TAXONOMY = {"k8s": "kubernetes", "postgres": "postgresql", "py": "python", "js": "javascript"}
REPORTS: dict[str, dict] = {}  # swap for a DB table


def normalize_skills(skills: list[str]) -> list[str]:
    return sorted({TAXONOMY.get(s.lower().strip(), s.lower().strip()) for s in skills})


def score_match(must: list[str], nice: list[str], candidate: list[str], years: float, min_years: float) -> dict:
    c = set(candidate)
    must_cov = len(c & set(must)) / len(must) if must else 1.0
    nice_cov = len(c & set(nice)) / len(nice) if nice else 1.0
    exp_fit = min(years / min_years, 1.0) if min_years else 1.0
    score = round(100 * (0.6 * must_cov + 0.25 * nice_cov + 0.15 * exp_fit), 1)
    return {"score": score, "missing_must": sorted(set(must) - c), "missing_nice": sorted(set(nice) - c)}


def _fn(name, desc, props, required):
    return {"type": "function", "name": name, "description": desc, "strict": True,
            "parameters": {"type": "object", "properties": props, "required": required, "additionalProperties": False}}


STR_LIST = {"type": "array", "items": {"type": "string"}}
TOOLS = [
    _fn("normalize_skills", "Map skill names to canonical lowercase form.", {"skills": STR_LIST}, ["skills"]),
    _fn("score_match", "Deterministic weighted score. Always use this; never compute scores yourself.",
        {"must": STR_LIST, "nice": STR_LIST, "candidate": STR_LIST,
         "years": {"type": "number"}, "min_years": {"type": "number"}},
        ["must", "nice", "candidate", "years", "min_years"]),
]
IMPL = {"normalize_skills": normalize_skills, "score_match": score_match}


def screen(jd_json: str, profile_json: str, max_steps: int = 6) -> MatchReport:
    messages = [
        {"role": "system", "content": "You screen candidates. Normalize skills, then call score_match. "
                                      "Use the tool's score verbatim. Be neutral; never mention protected attributes."},
        {"role": "user", "content": f"JOB:\\n{jd_json}\\n\\nCANDIDATE:\\n{profile_json}"},
    ]
    for _ in range(max_steps):
        resp = client.responses.parse(model=MODEL, input=messages, tools=TOOLS,
                                      text_format=MatchReport, temperature=0)
        calls = [o for o in resp.output if o.type == "function_call"]
        if not calls:
            return resp.output_parsed                     # final structured report
        messages += resp.output                           # keep the model's tool requests in history
        for call in calls:
            result = IMPL[call.name](**json.loads(call.arguments))
            print(f"tool {call.name} -> {result}")
            messages.append({"type": "function_call_output", "call_id": call.call_id, "output": json.dumps(result)})
    raise RuntimeError("step limit reached")`,
      explanation:
        'This is the whole agent pattern in ~50 lines: **declare tools as strict JSON Schemas â†’ model emits `function_call` items â†’ run them â†’ append `function_call_output` with the same `call_id` â†’ loop**. Combining `tools` with `text_format` means the final turn is a validated `MatchReport`. The `max_steps` cap stops runaway loops. After the loop, assert `report.score == tool_score` in code as a guardrail.',
      output:
        "tool normalize_skills -> ['kubernetes', 'postgresql', 'python']\ntool score_match -> {'score': 78.5, 'missing_must': [], 'missing_nice': ['terraform']}\nMatchReport(score=78.5, must_have_met=True, gaps=['terraform'], ...)",
    },
    {
      title: '4. Field-level extraction eval and a counterfactual fairness check',
      language: 'python',
      code:
        `import json
from pathlib import Path

from app.extract import extract_resume

# eval/labelled/<id>.json: {"pdf": "eval/labelled/r01.pdf", "skills": ["python", "postgresql", ...]}
tp = fp = fn = 0
for f in Path("eval/labelled").glob("*.json"):
    gold = json.loads(f.read_text())
    pred = {s.skill for s in extract_resume(gold["pdf"]).skills}
    truth = set(gold["skills"])
    tp += len(pred & truth); fp += len(pred - truth); fn += len(truth - pred)

precision, recall = tp / (tp + fp), tp / (tp + fn)
print(f"skill extraction  precision={precision:.2f}  recall={recall:.2f}")

# Counterfactual fairness: same resume, only the name line swapped.
# Expectation: |score_a - score_b| < 1 point across all pairs.
# for a, b in [("r01_name_a.pdf", "r01_name_b.pdf"), ...]: compare screen(...) scores`,
      explanation:
        'Precision tells you how often the model invents skills; recall tells you how often it misses them. Report both in the README with the labelled set size. The counterfactual test is a simple, interview-friendly bias audit: if swapping only a name moves the score, redaction or prompting is leaking.',
      output: 'skill extraction  precision=0.94  recall=0.88',
    },
  ],
  gotchas: [
    { title: 'Letting the LLM produce the score', body: 'Ask a model to "rate 0â€“100" twice and you get two numbers. Compute the score in a tool and assert the report uses it.' },
    { title: 'Schema too loose', body: 'Free-text fields like `skills: str` defeat the purpose. Use lists, enums (`Literal`) and bounds so invalid states are unrepresentable.' },
    { title: 'Hallucinated skills', body: 'Require a verbatim evidence quote per skill and verify it appears in the resume text (`quote in text`). Drop skills that fail the check.' },
    { title: 'No step limit on the agent loop', body: 'A confused model can call tools forever. Cap steps, cap tokens, and log every tool call.' },
    { title: 'Auto-rejecting candidates', body: 'Legally and ethically risky. The agent ranks and explains; a human decides. Log overrides with reasons.' },
  ],
  productionReality:
    '**Failure modes:** PDF parsing scrambles two-column CVs, the taxonomy misses a new framework name, the model over-credits adjacent skills, and scores drift when the provider updates the model.\n\n**Diagnose with:** stored raw text + extracted JSON + tool calls per screening, a pinned model version and prompt version in every report, a weekly re-run of the labelled eval, and a dashboard of recruiter override rate (a rising override rate is your earliest quality alarm).',
  tradeoffs: [
    { option: 'Single structured-output call (no tools)', pros: 'Cheapest, fastest, simplest', cons: 'Model does scoring itself, so it is less reproducible', useWhen: 'Prototype or low-stakes ranking' },
    { option: 'Fixed pipeline: extract â†’ code score â†’ LLM summary', pros: 'Fully deterministic flow, easy to test', cons: 'No model-driven decisions; less to show about tool calling', useWhen: 'Production default when steps never vary' },
    { option: 'Tool-calling agent', pros: 'Model chooses tools (lookup, enrich, fetch portfolio); extensible', cons: 'More tokens, needs step caps and tracing', useWhen: 'Steps depend on the input (e.g., fetch GitHub only if linked)' },
  ],
  interview: [
    { level: 'basic', q: 'What is the difference between structured output and tool calling?', a: 'Both use JSON Schemas. **Structured output** constrains the model\'s *final answer* to a schema. **Tool calling** lets the model *request an action*: it emits a function name and arguments, my code runs it and returns the result, and the model continues. In this project extraction uses structured output, and scoring/normalisation/persistence are tools.' },
    { level: 'basic', q: 'Why not just ask the LLM for a match score?', a: 'Because it is not reproducible or explainable: the same input can yield 72 then 81, and you cannot say why. I compute a weighted score in Python from extracted fields, store the weights, and the LLM only explains it. That makes the result auditable, which matters for a regulated use case.' },
    { level: 'intermediate', q: 'How do you know your extraction is accurate?', a: 'A labelled set of ~30 resume/JD pairs with hand-filled fields. I compute per-field precision and recall for skills (and exact match for years/seniority). I also verify each evidence quote is a substring of the source text, which catches hallucinated skills automatically in production.' },
    { level: 'intermediate', q: 'Walk me through the tool-calling loop.', a: 'Send messages + tool schemas. If the response contains `function_call` items, I append them to history, execute each by name with JSON-parsed arguments, append a `function_call_output` with the matching `call_id`, and call the model again. When no calls are returned, I parse the final structured report. A step cap, per-tool timeouts and logging of every call keep it safe.' },
    { level: 'intermediate', q: 'How did you address bias?', a: 'Remove protected attributes before the model sees the text (regex + NER redaction), keep them out of the schema entirely, require evidence for every credited skill, and run a counterfactual test that swaps only names/pronouns and asserts the score moves less than a point. The system never auto-rejects; recruiters review, and override rates are monitored per role.' },
    { level: 'advanced', q: 'Which regulations would apply if a company deployed this?', a: 'In the EU, the AI Act treats AI used for recruitment and candidate evaluation as high-risk: risk management, data governance, logging, transparency and human oversight are required. In New York City, Local Law 144 requires an independent bias audit and candidate notice for automated employment decision tools. GDPR also applies to the CV data: purpose limitation, retention limits and the right to an explanation of automated decisions.' },
    { level: 'advanced', q: 'Scores suddenly shift for every candidate after a weekend. What happened and how do you find out?', a: 'Likely a silent change: provider model alias updated, prompt edited, taxonomy file changed, or PDF parser upgraded. Each report stores model version, prompt hash, taxonomy version and weights, so I diff Friday vs Monday reports, re-run the labelled eval on both configs and bisect. Fix: pin model snapshots and gate config changes behind the eval.' },
    { level: 'advanced', q: 'How would you scale to 10,000 resumes for one job?', a: 'Extract each resume once and cache the profile by content hash; extraction is the expensive LLM call. Run extraction as a batch job (provider Batch API is ~50% cheaper) with concurrency limits. Scoring is pure Python and instant. Then only the top N go through the LLM summary step. Index profiles in Postgres so new JDs can be re-scored without re-extracting.' },
    { level: 'intermediate', q: 'What happens when the model returns invalid JSON or calls a tool with bad arguments?', a: 'With strict schemas the shape is guaranteed, but semantics can still be wrong. Pydantic validates bounds; tool functions validate inputs and return an error message as the tool output so the model can self-correct on the next step. After N failures the request fails loudly to a dead-letter queue instead of producing a partial report.' },
  ],
  quiz: [
    { q: 'In this design, who computes the numeric match score?', options: ['The LLM in its final answer', 'A deterministic Python tool', 'The recruiter manually', 'The embedding similarity'], answer: 1, explain: 'Scores must be reproducible and explainable, so code computes them.' },
    { q: 'What links a tool result back to the request that asked for it?', options: ['The tool name', 'The message index', 'The call_id', 'The temperature'], answer: 2, explain: 'Each function_call has a call_id; the function_call_output must reference it.' },
    { q: 'Requiring a verbatim evidence quote per skill mainly helpsâ€¦', options: ['Detect hallucinated skills', 'Reduce latency', 'Lower token cost', 'Improve PDF parsing'], answer: 0, explain: 'You can check the quote appears in the resume and drop unsupported claims.' },
    { q: 'A counterfactual fairness test swapsâ€¦', options: ['The job description', 'The model', 'Only protected attributes like name or pronouns', 'The scoring weights'], answer: 2, explain: 'If only a name change moves the score, the system is leaking bias.' },
    { q: 'Why cap the number of agent steps?', options: ['Providers require it', 'To prevent infinite tool loops and runaway cost', 'To improve accuracy', 'Because strict mode needs it'], answer: 1, explain: 'Step caps bound cost and latency when a model gets confused.' },
    { q: 'Which is the right final-decision policy for this agent?', options: ['Auto-reject below 50', 'Auto-advance above 90', 'Recommend and explain; a human decides', 'Let the candidate decide'], answer: 2, explain: 'Human oversight is required in high-risk hiring use cases.' },
  ],
  cheatsheet: [
    { k: 'Structured output', v: 'client.responses.parse(model, input, text_format=PydanticModel).output_parsed' },
    { k: 'Tool schema', v: '{"type":"function","name","description","parameters":{JSON Schema},"strict":true}' },
    { k: 'Loop', v: 'call â†’ function_call items â†’ run â†’ append function_call_output(call_id) â†’ call again â†’ final parsed object.' },
    { k: 'LLM does', v: 'Extraction, summarising, interview questions.' },
    { k: 'Code does', v: 'Normalisation, scoring, knock-out rules, persistence.' },
    { k: 'Accuracy', v: 'Field-level precision/recall on a labelled set + evidence-substring check.' },
    { k: 'Fairness', v: 'Redact PII, no protected fields in schema, counterfactual name swap test, no auto-reject.' },
    { k: 'Audit', v: 'Store model snapshot, prompt hash, taxonomy version, weights, tool calls per report.' },
    { k: 'Regulation', v: 'EU AI Act: recruitment = high-risk. NYC LL 144: bias audits for AEDTs.' },
    { k: 'Scale', v: 'Cache profiles by hash, Batch API for extraction, re-score in SQL.' },
  ],
  commonWrongAnswers: [
    { wrong: '"The agent decides who gets an interview."', right: '"The agent ranks with evidence; a recruiter decides, and overrides are logged and fed back into the eval."' },
    { wrong: '"I prompt it to return JSON and json.loads it."', right: 'Use schema-constrained structured output plus Pydantic validation; prompt-only JSON breaks on edge cases.' },
  ],
  topicNotes: {
    'Demonstrate tool calling and structured output on a real business task.':
      'Resume â†” JD screening is ideal because it needs both primitives: **structured output** turns a JD and a CV into typed `JobRequirements` and `CandidateProfile` objects, and **tool calling** lets the model invoke deterministic functions (`normalize_skills`, `score_match`, `save_report`). Keep arithmetic and policy in code, keep a human as the decision maker, and prove quality with field-level precision/recall plus a counterfactual fairness test.\n\n```python\nresp = client.responses.parse(model=MODEL, input=msgs, tools=TOOLS, text_format=MatchReport)\ncalls = [o for o in resp.output if o.type == "function_call"]\n```',
  },
  videos: [
    { id: 'N2nVG2MGWJ8', topic: 'Demonstrate tool calling and structured output on a real business task.', note: 'CampusX: building a resume chat feature, closely related input handling.' },
    { id: '_UuUigoM9MA', topic: 'Demonstrate tool calling and structured output on a real business task.', note: 'Tools in LangGraph: the same tool loop expressed as a graph.' },
    { id: 'mPBisLWsIXI', note: 'Euron Financial Agent: another tool-calling agent on a business task.' },
    { id: 'Rsu-UZ1ZVZU', note: 'Evaluating function calls and tool use, useful for your eval section.' },
  ],
  practice: {
    title: 'Build and evaluate the screening agent',
    steps: [
      'Collect 3 real JDs and 30 resumes (public sample CVs or synthetic ones you write); hand-label skills and years for each resume.',
      'Write `schemas.py` and `extract.py`; print extracted JSON for 5 resumes and fix prompts until evidence quotes are verbatim.',
      'Implement `normalize_skills` and `score_match` with unit tests (pytest) for edge cases: empty must-haves, zero years.',
      'Build the tool loop with a step cap; log every tool call; assert the report score equals the tool score.',
      'Wrap in FastAPI: `POST /screen` (JD text + PDF upload) â†’ `MatchReport`; `GET /reports/{id}`.',
      'Run `eval_extraction.py` and the name-swap fairness check; put both tables in the README.',
      'Write a "Responsible AI" section: redaction, no auto-reject, logging, applicable regulations.',
    ],
    stretch: [
      'Rank many candidates for one JD with a batch job and a recruiter review UI (Streamlit).',
      'Add an optional `fetch_github(username)` tool and show the model deciding when to call it.',
      'Port the loop to LangGraph with a human-approval interrupt before `save_report`.',
    ],
  },
};
