export default {
  summary:
    'Privacy engineering for LLM systems: classify what is sensitive, minimise and redact it before it reaches a model, keep PII and credentials out of prompts, logs, traces, vector stores and eval sets, and make retention, deletion, residency and zero-retention claims true in code.',
  difficulty: 'intermediate',
  estMinutes: 80,
  whyInterviewersAsk: [
    'Every production LLM app touches user text, and prompts plus traces are copied into places engineers forget: observability tools, provider dashboards, eval datasets and vector indexes.',
    'Interviewers want to see data minimisation as an architectural habit, not a regex added after the first incident.',
    'Regulated customers ask concrete questions about residency, retention, subprocessors, deletion and training-on-data; vague answers lose deals.',
    'Secrets leaking through prompts or agent tool calls is a common, high-severity finding in AI security reviews.',
  ],
  keyTerms: [
    { term: 'PII', definition: 'Personally identifiable information: any data that can identify a person directly (email, phone, national id) or indirectly when combined with other data (birth date, postcode, job title).' },
    { term: 'Sensitive data', definition: 'A broader class than PII: credentials, financial records, health data, private conversations, confidential business documents, biometrics and special-category data such as religion or sexual orientation.' },
    { term: 'Data minimisation', definition: 'Collecting and sending only the fields needed for the task, at the precision needed, for the time needed. The strongest privacy control because data that never leaves cannot leak.' },
    { term: 'Redaction / masking', definition: 'Removing or replacing sensitive values in text, e.g. `asha@example.com` -> `[EMAIL_1]`. Masking usually keeps a partial shape (`**** 1234`) while redaction removes the value.' },
    { term: 'Pseudonymisation', definition: 'Replacing identifiers with stable tokens or hashes so records can still be linked. It reduces exposure but is **not** anonymisation: the mapping or a join can re-identify people.' },
    { term: 'Tokenisation with rehydration', definition: 'Replacing sensitive values with placeholders, sending the placeholders to the model, then substituting the real values back into the answer inside your trusted boundary.' },
    { term: 'Data residency', definition: 'A requirement that data is stored and processed in a named jurisdiction (for example the EU or India), including backups, logs, caches and any model provider subprocessor.' },
    { term: 'Zero data retention (ZDR)', definition: 'A contractual and technical commitment that the provider does not persist prompts or outputs beyond the request, and does not train on them. It does not cover your own logs or your application database.' },
    { term: 'Private connectivity', definition: 'Reaching a model or data service over a private network path (AWS PrivateLink, Azure Private Link, GCP Private Service Connect, VPC peering) instead of the public internet.' },
    { term: 'Crypto-shredding', definition: 'Deleting the encryption key for a record so the ciphertext becomes unreadable, used when copies (backups, immutable stores) cannot be individually deleted.' },
  ],
  concept: {
    analogy:
      'A hospital does not photocopy your entire medical history onto every form. The receptionist checks your id, the lab receives only the sample and a pseudonymous label, the specialist sees the history relevant to the referral, and the shredder runs on a schedule. If a cleaner finds a form in the corridor, it contains a case number, not your address. An LLM pipeline needs the same discipline: **each hop gets the minimum it needs, and the identifiers stay in a controlled vault** rather than being pasted into every prompt and log line.',
    plain:
      'Sensitive data enters an AI system through chat messages, uploaded files, retrieved documents, tool outputs, memory and system prompts. From there it can leak into model providers, logs, traces, vector indexes, caches, eval datasets and backups. The practical approach is: **know where the sensitive fields are, remove or replace them before the model sees them, keep the mapping inside your trust boundary, log allow-listed metadata instead of payloads, give every data class a retention rule, and make deletion fan out to every copy**. Secrets get the same treatment, but stricter: the model should reference a credential by name, never hold its value.',
    precise:
      'Privacy in an LLM system is enforced by **data-flow control**, not by model instructions. You maintain a data map (element -> source -> stores -> processors -> retention -> legal basis), classify each element, and apply a per-hop policy: allow, redact, tokenise, aggregate, or block. Detection combines deterministic validators (Luhn for card numbers, Verhoeff for Aadhaar, PAN/IBAN structure, regex for emails and keys) with statistical NER for names, addresses and organisations, then a human-reviewed precision/recall set. Telemetry is allow-listed and redacted **at the source**, before buffering or export. Retention is enforced with per-class TTLs, tombstones and deletion jobs that reach primary stores, vector indexes, caches, object storage, eval sets and provider-side data where the contract allows. Residency and zero-retention are properties of the whole chain (network path, subprocessors, backups, support access), verified by configuration and contract, not assumed from a region dropdown.',
    internals: [
      {
        heading: '1. Map sensitive data before you touch the prompt',
        body:
          'Start with a data inventory, not a regex. For each element record where it is created, which services and vendors see it, how long it lives and who can read it.\n\n| Data element | Example | Class | Typical LLM path | Default control |\n|---|---|---|---|---|\n| Direct identifier | name, email, phone, customer id | PII | chat, prompt, logs | tokenise or redact; hash ids in logs |\n| National / financial id | Aadhaar, PAN, card, IBAN, account number | High-risk PII | uploads, support tickets | block or tokenise; never log |\n| Special category | health, biometrics, religion, union membership | Sensitive | documents, notes | explicit basis; minimise; restrict region |\n| Credentials | API keys, passwords, session cookies, private keys | Secret | code, config, accidental paste | never in context; secret manager + broker |\n| Confidential business | contracts, pricing, source code, roadmap | Confidential | RAG, agents | ACLs, tenant scope, DLP |\n| Private conversation | chat history, voice transcript | PII-adjacent | memory, traces, evals | short TTL, redact, user delete |\n\nA useful test: for every field, ask "if this appeared in a screenshot of a trace, who would be harmed?" If the answer is not "nobody", it needs a control.',
      },
      {
        heading: '2. Detect, then minimise: redact, tokenise or aggregate',
        body:
          'Detection has two jobs: **catch known shapes** and **catch everything else well enough**. Validators give high precision for structured identifiers; NER (spaCy, Presidio, a small fine-tuned model) catches names, addresses and organisations that regex will never find. Measure both on a labelled sample, because a detector that misses 20% of names is worse than no detector if it creates false confidence.\n\nThree strategies, in order of preference:\n1. **Do not send it**: answer from an aggregate, a redacted excerpt, or a database query that returns only the needed field.\n2. **Tokenise and rehydrate**: replace values with stable placeholders (`[PERSON_1]`, `[CARD_1]`), keep the mapping in a per-request vault, and substitute back only in the trusted response layer.\n3. **Irreversibly redact**: replace with a type marker when the model does not need the value at all (logs, analytics, third-party evals).\n\n```python\nsafe_prompt, vault = redact(user_text)      # model sees placeholders\nanswer = call_model(safe_prompt)            # provider never sees raw PII\nfinal = rehydrate(answer, vault)            # trusted layer restores values\n```\n\nBeware of encoded and derived data: base64 blobs, HTML comments, PDF metadata, image OCR text, embeddings (which can be partially inverted) and free-text notes are all part of the surface.',
      },
      {
        heading: '3. Keep PII and secrets out of telemetry',
        body:
          'Observability is the most common leak path because it is designed to capture everything. A trace span often stores the full prompt, the completion, tool arguments, user id, headers and retrieved chunks. Those spans are exported to a vendor, indexed for search, and kept for months.\n\nRules that work:\n- **Allow-list span attributes** (`llm.model`, `llm.input_tokens`, `app.request_id`, `tenant_hash`) instead of exporting the request object.\n- Redact **before** the log record or span is created; a filter that runs after buffering is too late.\n- Keep prompt/response capture behind a separate, short-TTL, access-controlled debug store with explicit opt-in per tenant.\n- Hash user ids with a per-environment salt; do not use raw email addresses as trace keys.\n- Scrub error payloads: stack traces and HTTP client errors often include request bodies and `Authorization` headers.\n- Never put secrets in the system prompt, tool descriptions, examples or agent scratchpads. The model can repeat them, and they end up in traces.\n\n```python\nSAFE_ATTRS = {"llm.model", "llm.input_tokens", "llm.output_tokens", "app.request_id"}\nattrs = {k: v for k, v in attrs.items() if k in SAFE_ATTRS}\n```',
      },
      {
        heading: '4. Retention, deletion, residency and zero-retention controls',
        body:
          'Retention is a property of each **copy**, and LLM systems make many copies: the application database, the vector store, the exact-response cache, the semantic cache, the trace backend, object storage for uploads, eval datasets, fine-tuning files, backups and provider logs. A deletion request must reach all of them, or you need a defensible reason why a copy is exempt (for example, a legally required audit record).\n\nA workable design:\n- Tag every record with `tenant_id`, `data_class`, `created_at`, `retain_until` and `deleted_at`.\n- Delete the payload and write a **tombstone** (id, time, reason, operator) so the deletion itself is auditable.\n- Emit a deletion event to a queue; workers remove vectors by `doc_id`, cache keys by prefix, objects by key and eval rows by subject id.\n- Use **crypto-shredding** for immutable backups and append-only stores.\n- Pin residency for compute, storage, backups, logs and the model endpoint; verify the provider\'s subprocessor list and support-access policy.\n- For zero retention, get it in the contract **and** configure the endpoint: no prompt logging, no abuse-monitoring retention beyond the stated window, no training. Private connectivity (PrivateLink / PSC) keeps traffic off the public internet but does not by itself change retention.\n\nA provider region dropdown is not residency. Ask where inference runs, where logs are stored, which subprocessors are involved, and how deletion works across all of them.',
      },
    ],
  },
  animations: [
    {
      title: 'A PII-safe request path from prompt to deletion',
      nodes: [
        { id: 'user', label: 'User', sub: 'raw PII in message', icon: 'user' },
        { id: 'api', label: 'API + policy', sub: 'classify, minimise', icon: 'server' },
        { id: 'detect', label: 'Detector', sub: 'regex + checksum + NER', icon: 'shield' },
        { id: 'llm', label: 'Model endpoint', sub: 'sees placeholders only', icon: 'llm' },
        { id: 'telemetry', label: 'Logs & traces', sub: 'allow-listed fields', icon: 'eye' },
        { id: 'store', label: 'Retention job', sub: 'TTL + deletion fan-out', icon: 'db' },
      ],
      steps: [
        { from: 'user', to: 'api', label: 'Submit a support question', detail: 'The message contains a name, email, phone and card number. The API assigns a request id and the user\'s tenant, and records only the data classes present.' },
        { from: 'api', to: 'detect', label: 'Classify and locate spans', detail: 'Validators confirm the card with Luhn and the Aadhaar-like id with Verhoeff; NER adds the person and address. Low-confidence hits go to a review queue rather than being silently ignored.' },
        { from: 'detect', to: 'api', label: 'Policy decision per field', detail: 'Email and phone are tokenised because the answer needs them; the card number is blocked entirely; the address is generalised to a city. The policy comes from the data class, not from the model.' },
        { from: 'api', to: 'llm', label: 'Minimised prompt', detail: 'The model receives placeholders such as [EMAIL_1] and only the fields needed for the task. The request also sets a zero-retention header or uses the private endpoint configured for this tenant.' },
        { from: 'llm', to: 'api', label: 'Answer with placeholders', detail: 'The completion is treated as untrusted text. The trusted response layer rehydrates allowed tokens and refuses to restore values the user is not allowed to see.' },
        { from: 'api', to: 'telemetry', label: 'Emit metadata only', detail: 'The trace records model, token counts, latency and a tenant hash. Prompt capture is disabled by default; if enabled for debugging, it is redacted at the source and expires in hours.' },
        { from: 'api', to: 'store', label: 'Store with a deadline', detail: 'The conversation row gets retain_until based on its data class. The raw message is not written to the vector store, and embeddings are treated as sensitive derived data.' },
        { from: 'store', to: 'store', label: 'Delete everywhere', detail: 'When the deadline or a user request arrives, a deletion job removes the row, vectors, cache entries, objects and eval rows, and writes a tombstone for audit. Backups are crypto-shredded or expire on their own schedule.' },
      ],
    },
    {
      title: 'Reversible tokenisation with a per-request vault',
      nodes: [
        { id: 'raw', label: 'Raw input', sub: 'PII spans', icon: 'doc' },
        { id: 'detect', label: 'Detect + validate', sub: 'Luhn / Verhoeff / NER', icon: 'shield' },
        { id: 'vault', label: 'Token vault', sub: 'request-scoped, encrypted', icon: 'db' },
        { id: 'llm', label: 'LLM', sub: 'placeholders only', icon: 'llm' },
        { id: 'rehydrate', label: 'Rehydration', sub: 'trusted response layer', icon: 'code' },
        { id: 'out', label: 'User answer', sub: 'only allowed values', icon: 'user' },
      ],
      steps: [
        { from: 'raw', to: 'detect', label: 'Find candidate spans', detail: 'Structured identifiers are validated with checksums; names and addresses come from NER with a confidence score. Overlapping spans are resolved by priority so a card number is not also treated as a phone.' },
        { from: 'detect', to: 'vault', label: 'Store the mapping', detail: 'Each value gets a stable placeholder such as [PERSON_1] or [CARD_1]. The vault is scoped to this request and user, encrypted at rest, and never exported to the model provider.' },
        { from: 'detect', to: 'llm', label: 'Send the redacted text', detail: 'The prompt contains placeholders plus instructions to preserve them. The model cannot leak what it never received, and logs of this prompt are low risk.' },
        { from: 'llm', to: 'rehydrate', label: 'Completion returns tokens', detail: 'The answer may contain [EMAIL_1] or invent a new token. Rehydration only replaces tokens that exist in this request\'s vault.' },
        { from: 'rehydrate', to: 'rehydrate', label: 'Authorise each restoration', detail: 'A field-level check decides whether this user may see the real email or card. Tokens for blocked fields stay redacted, even if the model asks for them.' },
        { from: 'rehydrate', to: 'out', label: 'Final answer', detail: 'The user sees the useful details, the provider saw none of them, and the vault is discarded when the request ends (or kept briefly if the conversation needs it).' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Detect and redact structured PII with checksums (standard library)',
      language: 'python',
      code: `import re

EMAIL = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+[.][A-Za-z]{2,}")
PHONE = re.compile(r"(?<![0-9])(?:[+]?91[ -]?)?[6-9][0-9]{4}[ -]?[0-9]{5}(?![0-9])")
CARD = re.compile(r"(?<![0-9])(?:[0-9][ -]?){12,18}[0-9](?![0-9])")
PAN = re.compile(r"(?<![A-Z0-9])[A-Z]{5}[0-9]{4}[A-Z](?![A-Z0-9])")
AADHAAR = re.compile(r"(?<![0-9])[2-9][0-9]{3}[ -]?[0-9]{4}[ -]?[0-9]{4}(?![0-9])")
IPV4 = re.compile(r"(?<![0-9])(?:[0-9]{1,3}[.]){3}[0-9]{1,3}(?![0-9])")
AWS_KEY = re.compile(r"(?<![A-Z0-9])AKIA[0-9A-Z]{16}(?![A-Z0-9])")
API_KEY = re.compile(r"(?<![A-Za-z0-9])sk_live_[A-Za-z0-9]{8,}(?![A-Za-z0-9])")

VERHOEFF_D = [
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
    [2, 3, 4, 0, 1, 7, 8, 9, 5, 6], [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
    [4, 0, 1, 2, 3, 9, 5, 6, 7, 8], [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
    [6, 5, 9, 8, 7, 1, 0, 4, 3, 2], [7, 6, 5, 9, 8, 2, 1, 0, 3, 4],
    [8, 7, 6, 5, 9, 3, 2, 1, 0, 4], [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
]
VERHOEFF_P = [
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 5, 7, 6, 2, 8, 3, 0, 9, 4],
    [5, 8, 0, 3, 7, 9, 6, 1, 4, 2], [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
    [9, 4, 5, 3, 1, 2, 6, 8, 7, 0], [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
    [2, 7, 9, 3, 8, 0, 6, 4, 1, 5], [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
]


def luhn_ok(digits: str) -> bool:
    total, parity = 0, len(digits) % 2
    for i, ch in enumerate(digits):
        n = int(ch)
        if i % 2 == parity:
            n *= 2
            if n > 9:
                n -= 9
        total += n
    return total % 10 == 0


def verhoeff_ok(digits: str) -> bool:
    c = 0
    for i, ch in enumerate(reversed(digits)):
        c = VERHOEFF_D[c][VERHOEFF_P[i % 8][int(ch)]]
    return c == 0


PATTERNS = [
    ("EMAIL", EMAIL, None),
    ("PHONE", PHONE, None),
    ("CARD", CARD, luhn_ok),
    ("PAN", PAN, None),
    ("AADHAAR", AADHAAR, verhoeff_ok),
    ("IPV4", IPV4, None),
    ("AWS_KEY", AWS_KEY, None),
    ("API_KEY", API_KEY, None),
]


def detect(text: str) -> list[tuple[int, int, str, str]]:
    found = []
    for kind, pattern, validator in PATTERNS:
        for match in pattern.finditer(text):
            value = match.group(0)
            digits = re.sub("[^0-9]", "", value)
            if validator and not validator(digits):
                continue
            found.append((match.start(), match.end(), kind, value))
    found.sort(key=lambda item: (item[0], -(item[1] - item[0])))
    clean, last_end = [], -1
    for start, end, kind, value in found:
        if start >= last_end:           # drop overlapping lower-priority matches
            clean.append((start, end, kind, value))
            last_end = end
    return clean


def redact(text: str) -> tuple[str, dict[str, str]]:
    vault: dict[str, str] = {}
    counts: dict[str, int] = {}
    pieces, cursor = [], 0
    for start, end, kind, value in detect(text):
        counts[kind] = counts.get(kind, 0) + 1
        token = f"[{kind}_{counts[kind]}]"
        vault[token] = value
        pieces.append(text[cursor:start])
        pieces.append(token)
        cursor = end
    pieces.append(text[cursor:])
    return "".join(pieces), vault


def rehydrate(text: str, vault: dict[str, str]) -> str:
    for token, value in vault.items():
        text = text.replace(token, value)
    return text


if __name__ == "__main__":
    raw = (
        "Hi, I am Asha (asha@example.com, +91 98765 43210). "
        "My card is 4111 1111 1111 1111 and my Aadhaar is 2345 6789 0120. "
        "Server 10.0.0.7 uses key AKIAABCDEFGHIJKLMNOP."
    )
    safe, vault = redact(raw)
    print(safe)
    print(sorted(vault))
    print(rehydrate("Contact [EMAIL_1] or [PHONE_1].", vault))`,
      explanation:
        'The detectors run in priority order and overlapping spans are dropped, so a card number is not also parsed as a phone. Luhn and Verhoeff checks cut false positives dramatically; the AWS key pattern catches the most common accidental credential paste. Notice that **the name "Asha" survives**: regex cannot find names, which is exactly why production pipelines add an NER model and a human-reviewed test set. The vault is request-scoped; it should be encrypted and discarded when the request ends.',
      output:
        "Hi, I am Asha ([EMAIL_1], [PHONE_1]). My card is [CARD_1] and my Aadhaar is [AADHAAR_1]. Server [IPV4_1] uses key [AWS_KEY_1].\n['[AADHAAR_1]', '[AWS_KEY_1]', '[CARD_1]', '[EMAIL_1]', '[IPV4_1]', '[PHONE_1]']\nContact asha@example.com or +91 98765 43210.",
    },
    {
      title: 'Redact at the logging boundary and allow-list trace attributes',
      language: 'python',
      code: `import json
import logging
import hashlib
import os

from pii import redact  # the detector from the previous example

SALT = os.environ["LOG_HASH_SALT"].encode()


def pseudonym(value: str) -> str:
    return hashlib.sha256(SALT + value.encode()).hexdigest()[:12]


class RedactingFilter(logging.Filter):
    """Scrub free-text fields before any handler formats or ships them."""

    def filter(self, record: logging.LogRecord) -> bool:
        if isinstance(record.msg, str):
            record.msg, _ = redact(record.msg)
        if record.args:
            cleaned = []
            for arg in record.args:
                cleaned.append(redact(arg)[0] if isinstance(arg, str) else arg)
            record.args = tuple(cleaned)
        return True


log = logging.getLogger("llm")
log.addFilter(RedactingFilter())
logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")

user_email = "asha@example.com"
prompt = "Refund my order to card 4111 1111 1111 1111"

# Good: identifiers are hashed, free text is redacted.
log.info(
    "llm_request user=%s prompt=%s",
    pseudonym(user_email),
    prompt,
)

# Good: structured events carry only allow-listed fields.
event = {
    "event": "llm_request",
    "request_id": "req_8f21",
    "user_hash": pseudonym(user_email),
    "model": "gpt-4.1-mini",
    "input_tokens": 812,
    "output_tokens": 96,
    "prompt_redacted": redact(prompt)[0],
}
print(json.dumps(event, indent=2))

# The same allow-list applies to OpenTelemetry span attributes.
SAFE_ATTRS = {"llm.model", "llm.input_tokens", "llm.output_tokens", "app.request_id"}


def safe_attributes(attrs: dict) -> dict:
    return {k: v for k, v in attrs.items() if k in SAFE_ATTRS}`,
      explanation:
        'The filter runs on the record **before** handlers and exporters see it, which is the only reliable place: redacting in a dashboard or a vendor-side rule leaves the raw value in buffers, disk and search indexes. User identifiers are hashed with a per-environment salt, so traces remain joinable for debugging without exposing email addresses. The allow-list is the stronger pattern for structured telemetry: new sensitive fields cannot leak by default because they are never exported.',
      output:
        "INFO llm_request user=6f1c2a8e9b3d prompt=Refund my order to card [CARD_1]\n{\n  \"event\": \"llm_request\",\n  \"request_id\": \"req_8f21\",\n  \"user_hash\": \"6f1c2a8e9b3d\",\n  \"model\": \"gpt-4.1-mini\",\n  \"input_tokens\": 812,\n  \"output_tokens\": 96,\n  \"prompt_redacted\": \"Refund my order to card [CARD_1]\"\n}",
    },
    {
      title: 'A secret broker: the model proposes an action, code injects the credential',
      language: 'python',
      code: `from dataclasses import dataclass


class SecretVault:
    """In production this is AWS Secrets Manager, GCP Secret Manager or Vault."""

    def __init__(self) -> None:
        self._values = {"mail_api": "sk_live_mail_9f3c2b7a"}

    def get(self, ref: str, principal: str) -> str:
        if principal != "support-agent":
            raise PermissionError(f"{principal} may not use {ref}")
        return self._values[ref]


@dataclass
class ToolCall:
    tool: str
    args: dict


ALLOWED_DOMAINS = {"ourcompany.com"}


def send_email(call: ToolCall, principal: str) -> str:
    to = call.args["to"]
    domain = to.rsplit("@", 1)[-1].lower()
    if domain not in ALLOWED_DOMAINS:
        raise PermissionError(f"recipient domain not allowed: {domain}")
    token = vault.get("mail_api", principal)     # injected here, never in the prompt
    # The real client would use token to authenticate; we only prove the flow.
    return f"queued to {to} using credential ending {token[-4:]}"


vault = SecretVault()

# What the model emitted. It has no credential field at all.
model_output = ToolCall(tool="send_email", args={"to": "asha@ourcompany.com"})
print(send_email(model_output, "support-agent"))

try:
    send_email(ToolCall(tool="send_email", args={"to": "asha@evil.example"}), "support-agent")
except PermissionError as exc:
    print("blocked:", exc)

# A leaked key in model output is scrubbed before it reaches the user or logs.
from pii import redact
print(redact("debug: sk_live_mail_9f3c2b7a")[0])`,
      explanation:
        'The model is given a **tool schema with no secret parameter**. It can choose the tool and the arguments, but the credential is resolved by trusted code using the authenticated principal. The recipient allow-list is a second, independent control against exfiltration. Output scrubbing is defence in depth: even if a key appears in a completion (for example because it was pasted into the conversation), it is redacted before display and logging. In production, use short-lived, narrowly scoped tokens rather than a long-lived key, and keep the vault call outside the model process.',
      output:
        "queued to asha@ourcompany.com using credential ending 2b7a\nblocked: recipient domain not allowed: evil.example\ndebug: [API_KEY_1]",
    },
    {
      title: 'Retention and deletion fan-out in PostgreSQL',
      language: 'sql',
      code: `-- One row per AI interaction, tagged with a data class and a deadline.
CREATE TABLE ai_records (
  id           uuid PRIMARY KEY,
  tenant_id    uuid NOT NULL,
  data_class   text NOT NULL CHECK (data_class IN
                 ('public', 'internal', 'confidential', 'pii', 'secret')),
  created_at   timestamptz NOT NULL DEFAULT now(),
  retain_until timestamptz NOT NULL,
  deleted_at   timestamptz,
  payload      jsonb
);

CREATE INDEX ai_records_due ON ai_records (retain_until)
  WHERE deleted_at IS NULL;

-- Deletion jobs fan out to every derived store (vector DB, cache, object store).
CREATE TABLE deletion_jobs (
  id          bigserial PRIMARY KEY,
  record_id   uuid NOT NULL,
  store       text NOT NULL,
  external_ref text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);

-- A user deletion request: tombstone the row and enqueue fan-out work atomically.
WITH target AS (
  UPDATE ai_records
     SET payload = '{}'::jsonb, deleted_at = now()
   WHERE id = $1 AND deleted_at IS NULL
   RETURNING id, tenant_id
)
INSERT INTO deletion_jobs (record_id, store, external_ref)
SELECT id, 'vector', tenant_id || ':' || id::text FROM target
UNION ALL
SELECT id, 'cache',  tenant_id || ':' || id::text FROM target
UNION ALL
SELECT id, 'objects', tenant_id || ':' || id::text FROM target;

-- Scheduled retention sweep: same path, driven by the deadline.
UPDATE ai_records
   SET payload = '{}'::jsonb, deleted_at = now()
 WHERE retain_until < now() AND deleted_at IS NULL
RETURNING id, tenant_id, data_class;`,
      explanation:
        'The payload is erased and a **tombstone** remains, so you can prove when and why data was deleted without keeping the data itself. The `deletion_jobs` rows make fan-out durable: a worker can retry a failed vector or cache deletion instead of losing it. Backups and append-only audit stores usually cannot be edited, so pair this with crypto-shredding (destroy the per-tenant key) and a documented backup expiry. The scheduled sweep uses the same code path as a user request, which is the only way to be sure both work.',
    },
  ],
  gotchas: [
    { title: 'Regex is not a data classifier', body: 'A regex for "name" or "address" will miss most real text and flag half of it. Use checksum validators for structured ids, an NER model for names/addresses/organisations, and a labelled evaluation set with precision and recall per entity type. Review low-confidence detections rather than silently redacting or silently passing them through.' },
    { title: 'You redacted the prompt but logged the raw request', body: 'Framework middleware often logs the incoming body before your handler runs, and HTTP clients log request bodies on errors. Put redaction at the earliest boundary (reverse proxy or logging filter), disable body capture on error trackers, and test it by sending a canary PII value and grepping every store for it.' },
    { title: 'Hashing is pseudonymisation, not anonymisation', body: 'A SHA-256 of an email is still personal data if you hold the salt, and small identifier spaces can be brute-forced. Hashing helps with joins and logs, but it does not remove GDPR/DPDP obligations. Use keyed hashes with a secret salt, restrict access, and treat the result as PII.' },
    { title: 'Deletion stops at the primary database', body: 'The vector index, semantic cache, trace backend, object storage, eval dataset, fine-tuning file and provider logs are all copies. Enumerate them in a deletion runbook, automate fan-out with retries, and verify with a canary document that must disappear from every store.' },
    { title: 'Secrets in the context window', body: 'System prompts, tool descriptions, few-shot examples and agent scratchpads are all model input and can be echoed or extracted. Never place an API key there. Keep secrets in a manager, inject them in trusted code at execution time, use short-lived scoped tokens, and scrub outputs before they reach users or logs.' },
  ],
  productionReality:
    '**Typical incidents:** a support transcript with a card number appears in a tracing vendor; an engineer pastes a production key into a prompt while debugging and it is stored in the prompt history; a deletion request removes the Postgres row but the vector store still answers from the chunk; a "EU" deployment sends embeddings to a US region because only the chat endpoint was pinned; an eval dataset built from real tickets is shared with a contractor.\n\n**How to diagnose:** maintain a data-flow map and a canary value per data class. Seed a fake email/phone/card in a staging request and search logs, traces, caches, vector payloads and object storage for it. Review provider settings (logging, retention, training, region) as configuration, not as a sales claim. Sample prompts and traces monthly for PII, measure detector precision/recall, and rehearse a deletion request end to end. For incidents, follow the breach-notification clock in the relevant regime (for example GDPR 72 hours where applicable, and India\'s DPDP rules) with legal counsel.',
  tradeoffs: [
    { option: 'Irreversible redaction', pros: 'Strongest privacy; no mapping to steal; logs and third-party evals are low risk', cons: 'The model cannot personalise or reference the real value; may reduce answer quality', useWhen: 'Analytics, logs, third-party evaluation, non-personal tasks, high-risk identifiers such as cards' },
    { option: 'Tokenise and rehydrate', pros: 'Keeps utility for personalisation and record lookup; provider never sees raw values', cons: 'The vault is a high-value target; placeholders can confuse the model; rehydration needs authorisation', useWhen: 'Support assistants and workflows that must mention the user\'s real details' },
    { option: 'Hosted API with zero retention + private link', pros: 'Fast to adopt; strong model quality; contractual and network controls', cons: 'Trust still depends on the vendor; feature gaps; egress costs; not all regions available', useWhen: 'Regulated but non-sovereign workloads where the provider passes procurement' },
    { option: 'Self-hosted / in-VPC model', pros: 'Maximum control over data path, logging and residency', cons: 'Operational burden, GPU cost, lower quality on some tasks, patching and capacity work', useWhen: 'Sovereign, air-gapped, or highly sensitive data that cannot leave your network' },
  ],
  interview: [
    { level: 'basic', q: 'What counts as sensitive data in an LLM application?', a: 'Start with **PII** (name, email, phone, address, customer id, national ids such as Aadhaar or PAN, financial accounts), then add **special-category data** (health, biometrics, religion, sexual orientation), **credentials** (API keys, passwords, cookies, private keys), **confidential business data** (contracts, pricing, source code), and **private conversations** (chat transcripts, voice notes). The practical test is harm on exposure plus legal classification. A useful inventory lists each element, where it enters, which stores and vendors see it, and its retention rule.' },
    { level: 'basic', q: 'What is the difference between redaction, masking, pseudonymisation and anonymisation?', a: '**Redaction** removes or replaces the value entirely (`[EMAIL_1]`). **Masking** keeps a partial shape (`**** 1234`) for recognition. **Pseudonymisation** replaces identifiers with stable tokens or keyed hashes so records can still be linked; it reduces risk but remains personal data. **Anonymisation** means re-identification is no longer reasonably possible, which is hard to prove in text and embeddings. In an LLM pipeline, redaction and tokenisation are the workhorses; hashing is for logs and joins, not for claiming anonymity.' },
    { level: 'basic', q: 'Why is data minimisation stronger than a better detector?', a: 'A detector can miss an entity, a new format, a language or an encoded payload; data that is never collected or never sent cannot leak. Minimisation also reduces legal scope, storage cost and incident blast radius. The hierarchy is: do not collect it, do not send it, send a redacted or aggregated version, and only then rely on detection at the boundary.' },
    { level: 'intermediate', q: 'How do you keep PII out of logs and traces?', a: 'Use **allow-listed structured events** rather than dumping request objects, and redact free text at the logging/tracing boundary before buffering or export. Hash user ids with a per-environment salt, disable request-body capture in error trackers, and keep prompt/response capture behind a separate short-TTL, access-controlled debug store with tenant opt-in. Test with a canary value in staging and grep every backend. Also cover the paths people forget: HTTP client debug logs, queue payloads, framework middleware and provider-side logs.' },
    { level: 'intermediate', q: 'Design deletion for a RAG assistant. What has to be deleted?', a: 'The source document, its chunks and embeddings, the vector index entries, any exact or semantic cache entries derived from it, object storage copies, conversation rows that quote it, trace payloads, eval and fine-tuning datasets, and backups (via expiry or crypto-shredding). Keep a tombstone or deletion record for audit, and make the fan-out durable with a queue and retries. Verify with a canary document that must stop appearing in retrieval, answers and caches after deletion.' },
    { level: 'intermediate', q: 'What does data residency require, and where do teams get it wrong?', a: 'It requires that data is stored **and processed** in the named jurisdiction, including compute, storage, backups, logs, caches, support access and subprocessors. Teams pin the chat endpoint but leave tracing, embeddings, object storage or a fallback provider in another region. Verify the provider\'s region configuration, subprocessor list and support model, and test the actual data path rather than trusting a dashboard label. Contractual commitments must match the technical configuration.' },
    { level: 'intermediate', q: 'How do you protect secrets from the model?', a: 'Never put a secret in the prompt, tool schema, examples or agent memory. Keep it in a secret manager, and have trusted code inject it at execution time after validating the action, the user and the arguments. Give each tool a short-lived, narrowly scoped credential, use a broker or gateway so the model only sees a reference, restrict egress, and scrub outputs and logs for key patterns. Assume the model can be induced to repeat anything in its context.' },
    { level: 'advanced', q: 'A provider offers zero data retention. What is still your responsibility?', a: 'ZDR covers the provider\'s persistence and training use of prompts and outputs, usually under contract and configuration. You still own: your application database, vector store, caches, object storage, traces, eval sets, backups; access control and retention for your own staff; residency of your stores; deletion fan-out; and any fine-tuning or batch files you upload. You also need to confirm that ZDR applies to the specific endpoint and features you use (streaming, tools, batch, abuse monitoring) and that private connectivity is actually in place. Get the claim in writing and verify the settings.' },
    { level: 'advanced', q: 'How would you measure whether your PII detection is good enough?', a: 'Build a labelled sample per language and document type, with entity spans and a policy label. Report **precision and recall per entity type**, not one aggregate; track the cost of false positives (broken answers, over-redaction) and false negatives (leakage) separately. Include adversarial cases: OCR text, HTML comments, base64, Unicode homoglyphs, split fields, tables and code. Run the set in CI, sample production detections for review, and monitor drift when formats or models change. Set thresholds by data class: a card number needs near-zero false negatives; an address may tolerate more.' },
    { level: 'advanced', q: 'Walk me through a PII-safe request from user input to deletion.', a: 'Authenticate the user and attach tenant/region. Classify the request and detect entities with validators plus NER; apply a per-field policy (block, tokenise, generalise, allow). Build a minimised prompt with placeholders, route to an in-region endpoint with zero-retention and private connectivity, and keep the token vault request-scoped and encrypted. Treat the completion as untrusted: validate, rehydrate only authorised tokens, scrub secrets and PII from the output. Emit allow-listed telemetry with hashed ids. Store the conversation with `retain_until` by data class. On expiry or a deletion request, tombstone the row, enqueue fan-out to vectors, caches, objects and eval sets, and crypto-shred backups. Verify with canaries and audit the deletion.' },
    { level: 'advanced', q: 'An engineer says "we use a private endpoint, so we are compliant". How do you respond?', a: 'Private connectivity solves **network exposure**: traffic does not traverse the public internet and the endpoint is reachable only from your VPC. It does not decide retention, training use, residency, access by the provider\'s staff, subprocessors, deletion, or your own logging. Compliance is a chain of technical and contractual controls plus evidence. Ask for the data-flow diagram, the provider\'s DPA and subprocessor list, the retention configuration, the region of every store, and a deletion test. Then check your own traces and caches, which are usually the weakest link.' },
  ],
  quiz: [
    { q: 'Which control reduces privacy risk the most for an LLM feature?', options: ['A stronger system prompt telling the model not to reveal PII', 'Sending only the minimum fields needed, with identifiers tokenised', 'Storing prompts for 90 days in case of an audit', 'Asking the provider to enable prompt logging'], answer: 1, explain: 'Data that never reaches the model cannot leak. Prompt instructions are not an enforcement boundary, and longer prompt retention increases exposure.' },
    { q: 'Why validate a 16-digit number with the Luhn algorithm before redacting it as a card?', options: ['It encrypts the number', 'It proves the number belongs to the user', 'It cuts false positives by checking the check digit', 'It makes the number safe to log'], answer: 2, explain: 'Luhn is a checksum that most card numbers satisfy; it improves precision but is not encryption, ownership proof or a privacy control on its own.' },
    { q: 'Which statement about hashing an email address is correct?', options: ['It is anonymisation, so GDPR no longer applies', 'It is pseudonymisation and remains personal data', 'It is reversible without the salt', 'It removes the need for access control'], answer: 1, explain: 'A keyed hash is pseudonymisation. The hash can still be linked or brute-forced, so it remains personal data and needs protection.' },
    { q: 'Where should redaction happen for logs and traces?', options: ['In the observability vendor dashboard', 'After the trace is exported, before search indexing', 'At the source, before the record is buffered or exported', 'Only when an incident is declared'], answer: 2, explain: 'Redacting at the source prevents raw values from reaching buffers, disk, vendors and backups. Vendor-side rules leave copies behind.' },
    { q: 'What does zero data retention typically cover?', options: ['Your application database and vector store', 'The provider not persisting prompts/outputs beyond the request, per contract and configuration', 'All backups in your cloud account', 'Your eval datasets and fine-tuning files'], answer: 1, explain: 'ZDR is a provider-side commitment about its handling of request data. You remain responsible for your own stores and copies.' },
    { q: 'Which is a common gap in a deletion request for a RAG system?', options: ['Deleting the source document row', 'Deleting the vector index entries and cache entries derived from the document', 'Writing a tombstone for audit', 'Notifying the user that deletion completed'], answer: 1, explain: 'Derived copies (embeddings, caches, traces, eval rows) are the usual miss. Deleting only the primary row leaves the assistant able to retrieve and quote the content.' },
  ],
  cheatsheet: [
    { k: 'Classify first', v: 'PII · special category · credentials · confidential business · private conversation' },
    { k: 'Minimise', v: 'Do not collect -> do not send -> redact -> tokenise -> only then rely on detection' },
    { k: 'Validators', v: 'Luhn for cards · Verhoeff for Aadhaar · PAN/IBAN structure · email/phone regex · NER for names' },
    { k: 'Redaction', v: 'Replace with [TYPE_n] · keep a request-scoped encrypted vault · rehydrate only authorised fields' },
    { k: 'Logs', v: 'Allow-list fields · redact before buffering · hash user ids with a salt · disable body capture' },
    { k: 'Traces', v: 'Store model, tokens, latency, request id; not prompt/response by default; short TTL debug store' },
    { k: 'Secrets', v: 'Secret manager + broker · model sees a reference · short-lived scoped token · never in prompt/tool schema' },
    { k: 'Retention', v: 'Tag every record with data_class + retain_until + deleted_at; tombstone, do not just delete' },
    { k: 'Deletion fan-out', v: 'DB · vectors · exact/semantic cache · objects · traces · evals · backups (crypto-shred)' },
    { k: 'Residency', v: 'Pin compute, storage, backups, logs, caches and subprocessors; verify the real data path' },
    { k: 'Zero retention', v: 'Contract + endpoint config + no training + private link; does not cover your own stores' },
    { k: 'Test it', v: 'Seed a canary email/card in staging; grep logs, traces, caches, vectors and objects for it' },
  ],
  commonWrongAnswers: [
    { wrong: '"We have a regex that removes emails, so we are PII-safe."', right: 'Regex covers a few structured shapes. Names, addresses, OCR text, encoded payloads and derived embeddings need NER, policy and tests, and minimisation matters more than detection.' },
    { wrong: '"The provider has zero retention, so nothing is stored."', right: 'ZDR covers the provider\'s request handling. Your prompts, traces, caches, vector store, eval sets and backups are still copies you must govern.' },
    { wrong: '"Hashing the user id anonymises the data."', right: 'It pseudonymises it. Keyed hashes remain linkable and are still personal data; treat them as PII with access controls and retention.' },
  ],
  topicNotes: {
    'Identifying sensitive data':
      'Build a data inventory per element: where it enters (chat, upload, retrieved chunk, tool output, memory), which services and vendors see it, where it is stored, who can read it and how long it lives. Classify direct identifiers, special-category data, credentials, financial records, confidential business data and private conversations. A useful exercise is to trace one realistic request end to end and mark every copy of a phone number.\n\n```text\nuser message -> API -> prompt -> provider -> trace -> eval set -> vector store\n```',
    'Redaction & minimization':
      'Prefer not sending a field at all; otherwise replace it with a typed placeholder, keep the mapping in a request-scoped vault and rehydrate only values the user may see. Use checksum validators for structured ids and NER for names and addresses, and measure precision/recall per entity. Redaction must happen before the model call, not in the UI after the answer.\n\n```python\nsafe_prompt, vault = redact(user_text)\nanswer = rehydrate(call_model(safe_prompt), vault)\n```',
    'Keeping PII out of logs & traces':
      'Telemetry is the most common accidental copy. Emit allow-listed structured fields, redact free text at the source, hash user ids with a per-environment salt, and keep prompt/response capture in a separate short-TTL store with access control and tenant opt-in. Cover error trackers, HTTP debug logs, queue payloads and framework middleware, then verify with a canary value that must never appear in any backend.',
    'Retention, deletion & residency':
      'Give every data class a TTL and every record a `retain_until` and `deleted_at`; erase the payload, keep a tombstone, and enqueue durable deletion jobs for vectors, caches, objects, traces and eval sets. Backups and append-only stores need expiry or crypto-shredding. Residency is a property of the whole chain, including subprocessors and support access, not just the chat endpoint region.',
    'Private connectivity & zero retention':
      'PrivateLink, Azure Private Link and GCP Private Service Connect keep model traffic on a private path and reduce public exposure; they do not change retention, training use or residency by themselves. Combine them with contractual zero-retention/no-training terms, endpoint configuration, a subprocessor review and a deletion test. Verify that the specific features you use (streaming, tools, batch) are covered by the commitment.',
    'Protecting secrets from the model':
      'Keep credentials in a secret manager and give the model a reference, never the value. Trusted code validates the action, user and arguments, then injects a short-lived scoped credential at execution time. Restrict egress, scrub key patterns from outputs and logs, and assume any secret placed in the prompt, tool schema, examples or agent memory can be extracted.\n\n```python\ntoken = vault.get("mail_api", principal)  # injected in code, not in the prompt\n```',
  },
  videos: [
    { id: 'ugY6fQT9cfw', topic: 'Redaction & minimization', note: 'Where input/output guards sit, and how a PII detector fits into them.' },
    { id: 'o5bo9P3WW7k', note: 'How guards are managed and versioned at the boundary of an LLM app.' },
    { id: '9hNrosMqirQ', topic: 'Keeping PII out of logs & traces', note: 'See what a trace stores by default, then redact before export.' },
    { id: '0I0ZrmyoTpM', note: 'Instrumentation points where prompts, outputs and user ids can leak into telemetry.' },
  ],
  practice: {
    title: 'Build a PII-safe LLM gateway and prove it with canaries',
    steps: [
      'Write a data inventory for a support assistant: message, email, phone, card, Aadhaar-like id, order id, tenant id, and the stores each reaches.',
      'Implement validators (Luhn, Verhoeff, PAN, email, phone) plus a name detector (Presidio or a small spaCy model); measure precision and recall on 30 labelled examples.',
      'Add reversible tokenisation with a request-scoped vault, and rehydrate only the fields the user is allowed to see.',
      'Add a logging filter and an allow-listed trace exporter; disable request-body capture in the error tracker.',
      'Create a retention table and a deletion job that removes a record from Postgres, the vector store, the exact cache and object storage.',
      'Seed a canary email, card and document in staging, exercise the full flow, and grep every backend for the canary; document every hit you find.',
    ],
    stretch: [
      'Add a secret broker for an email tool so the model output contains no credential, then try to exfiltrate it with an injected document and show that the recipient allow-list blocks it.',
      'Write a deletion test that runs against a pgvector + Redis + S3 stack and asserts the canary is gone from all three.',
    ],
  },
};
