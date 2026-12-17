// Adds the two advanced stages requested for the 18-level curriculum and fills
// project milestones for levels that previously had none. Safe to run again.
import fs from 'node:fs';

const roadmapPath = new URL('../src/data/roadmap.json', import.meta.url);
const supplementsPath = new URL('../src/data/supplements.json', import.meta.url);
const roadmap = JSON.parse(fs.readFileSync(roadmapPath, 'utf8'));
const supplements = JSON.parse(fs.readFileSync(supplementsPath, 'utf8'));

const topics = (entries) => entries.map(([title, detail]) => ({ title, detail, group: null }));
const module = (level, index, name, outcome, entries) => ({
  idx: String(index).padStart(2, '0'),
  id: `M${level}.${index}`,
  name,
  sessions: 2,
  capstone: false,
  topics: topics(entries),
  outcome,
  notes: [],
});

const level16 = {
  level: 16,
  phase: 'AI Data Engineering',
  eyebrow: 'Advanced stage 1 · AI Data Engineering',
  title: 'AI Data Engineering & Knowledge Pipelines',
  scope: 'Build the data systems that keep AI features useful after launch: source contracts, ingestion, parsing, quality, privacy, lineage, feedback, incremental updates, and safe re-indexing.',
  weights: [
    { title: 'Interview weight', score: '8/10', reason: 'Production RAG and model quality depend on data ownership, freshness, parsing quality, access control, and repeatable ingestion.' },
    { title: 'On-the-job weight', score: '10/10', reason: 'AI teams spend substantial effort connecting messy source systems and maintaining trustworthy datasets and indexes.' },
  ],
  facts: [
    { label: 'This level', value: '' },
    { label: 'Cumulative', value: '' },
    { label: 'Assumes', value: 'Level 0 · Software Engineering Fundamentals and Level 4 · RAG' },
  ],
  prerequisites: 'Level 0 · Software Engineering Fundamentals and Level 4 · RAG',
  modules: [
    module(16, 1, 'Source contracts & ownership', 'Define ownership, access, quality, freshness, and deletion expectations for every source.', [
      ['Inventorying source systems', 'Record source owners, formats, update cadence, access controls, and deletion behavior before designing ingestion.'],
      ['Data contracts and schemas', 'Version input schemas, required fields, valid values, and compatibility rules for upstream producers.'],
      ['Tenant and document identity', 'Preserve stable ids and tenant ownership so retrieval can enforce authorization correctly.'],
      ['Classification and sensitivity', 'Attach labels that control what can be stored, indexed, logged, or sent to a model.'],
      ['Freshness and deletion guarantees', 'Set source-specific freshness targets and define how updates and revocations reach derived stores.'],
    ]),
    module(16, 2, 'Batch, streaming & incremental ingestion', 'Build an ingestion loop that can retry, backfill, and recover without losing or duplicating records.', [
      ['Batch vs streaming', 'Choose batch, micro-batch, or streaming based on freshness, source behavior, and operating cost.'],
      ['Watermarks and change cursors', 'Track durable progress so each run processes the intended source interval.'],
      ['Idempotent writes', 'Use stable keys and upserts so replaying a source event does not create duplicate records.'],
      ['Retries and dead-letter queues', 'Retry transient errors with backoff and isolate repeatedly invalid records for review.'],
      ['Backfills and checkpoints', 'Replay bounded intervals and resume after restarts from a persisted safe boundary.'],
    ]),
    module(16, 3, 'Document parsing & layout-aware extraction', 'Create structured, traceable records while preserving the provenance needed for reliable citations.', [
      ['Format detection and parser routing', 'Route PDFs, office files, HTML, images, and text to parsers suited to each format.'],
      ['OCR fallback and confidence', 'Use OCR for scanned pages, retain confidence and page metadata, and quarantine unreadable files.'],
      ['Tables, headings and reading order', 'Preserve table rows, section headings, page numbers, and reading order instead of flattening everything.'],
      ['Images and visual regions', 'Keep references to figures and charts so a multimodal path can retrieve the original evidence.'],
      ['Chunk boundaries and provenance', 'Keep document id, version, section, page, and source offsets with every derived chunk.'],
    ]),
    module(16, 4, 'Data quality, deduplication & privacy', 'Prevent malformed, duplicated, or unauthorized data from reaching model context.', [
      ['Schema and semantic validation', 'Check field shapes and domain rules such as ids, non-empty text, and allowed classifications.'],
      ['Duplicates and canonical records', 'Detect exact and near duplicates, select a canonical record, and keep source links.'],
      ['Stale, empty and malformed data', 'Measure missing fields, empty parses, stale timestamps, and invalid outputs before indexing.'],
      ['Checksums and content hashes', 'Detect changes and avoid unnecessary re-parsing or re-embedding with stable content hashes.'],
      ['PII detection and quarantine', 'Apply redaction policies and isolate risky or low-quality records for human review.'],
    ]),
    module(16, 5, 'Dataset curation, labeling & leakage control', 'Create a representative, versioned dataset that supports trustworthy evaluation without leakage.', [
      ['Evaluation set design', 'Build representative questions, expected properties, evidence, and known failure cases.'],
      ['Annotation guidelines', 'Write consistent instructions for relevance, citations, and refusal behavior.'],
      ['Sampling and coverage', 'Sample across topics, tenants, document types, languages, recency, and difficulty.'],
      ['Inter-annotator agreement', 'Review disagreement and refine ambiguous labels before treating them as ground truth.'],
      ['Train, validation and test separation', 'Prevent near-duplicate or source leakage into held-out evaluation data.'],
    ]),
    module(16, 6, 'Lineage, re-indexing & knowledge lifecycle', 'Operate a versioned knowledge pipeline that can re-index, roll back, and propagate deletion safely.', [
      ['Lineage from source to answer', 'Track sources, parser versions, chunks, embeddings, index writes, and citations across the data path.'],
      ['Versioned transformations', 'Version parsers, chunkers, filters, and embedding models so derived data can be reproduced.'],
      ['Incremental re-indexing', 'Reprocess changed documents and validate a staged index before promotion.'],
      ['Embedding model migrations', 'Backfill a new vector space, compare retrieval quality, and switch only after evaluation.'],
      ['Deletion propagation and feedback', 'Remove revoked data from chunks, vectors, caches, and derived artifacts; use feedback to prioritize fixes.'],
    ]),
  ],
  ships: [{
    eyebrow: 'Ship it · Level 16 capstone',
    title: 'Capstone: Build a governed knowledge ingestion pipeline',
    items: [
      { title: 'Ingest two source types', detail: 'Support at least two inputs such as a document folder and a paginated REST API.' },
      { title: 'Preserve identity and access metadata', detail: 'Store stable ids, ownership, classification, timestamps, and citation provenance.' },
      { title: 'Make sync incremental and restartable', detail: 'Use a cursor, idempotent writes, retries, and a replayable backfill path.' },
      { title: 'Parse, validate and quarantine', detail: 'Route by format, validate outputs, and retain unreadable files for review.' },
      { title: 'Measure freshness and quality', detail: 'Report parse coverage, duplicates, sync delay, record counts, and errors.' },
      { title: 'Demonstrate update and deletion', detail: 'Show that changed or revoked sources are reflected in downstream chunks and indexes.' },
    ],
    result: 'A restartable, observable document pipeline with quality checks, provenance, and a demonstrated deletion path.',
  }],
  courses: [
    { title: 'Pandas Tutorials', meta: 'Corey Schafer · YouTube playlist', href: 'https://www.youtube.com/playlist?list=PL-osiE80TeTsWmV9i9c58mdDCSskIFdDS' },
    { title: 'RAG Playlist', meta: 'CampusX · YouTube playlist', href: 'https://www.youtube.com/playlist?list=PLKnIA16_Rmva0dRLWEHLznSHKbFD_RJfX' },
  ],
};

const level17 = {
  level: 17,
  phase: 'Advanced Agentic Production',
  eyebrow: 'Advanced stage 2 · Agentic production',
  title: 'Advanced Agentic Systems & Production Capstone',
  scope: 'Take agentic workflows beyond a demo: choose when autonomy helps, coordinate tools and specialists, persist state, require approval for side effects, and operate within safety, latency, and cost budgets.',
  weights: [
    { title: 'Interview weight', score: '10/10', reason: 'Advanced interviews probe agent boundaries, recovery, approval, tool security, and when a deterministic workflow is better.' },
    { title: 'On-the-job weight', score: '9/10', reason: 'Production agent features need auditable control flow, durable state, policy enforcement, and clear operating limits.' },
  ],
  facts: [
    { label: 'This level', value: '' },
    { label: 'Cumulative', value: '' },
    { label: 'Assumes', value: 'Level 5 · AI Agents, Level 6 · Context Engineering, and Level 8 · AI Security' },
  ],
  prerequisites: 'Level 5 · AI Agents, Level 6 · Context Engineering, and Level 8 · AI Security',
  modules: [
    module(17, 1, 'Workflow-first and agent-first design', 'Explain where agent autonomy creates value and where a workflow is safer and easier to operate.', [
      ['Fixed workflow vs autonomous loop', 'Use fixed steps when the path is known; introduce an agent loop only when intermediate results change the next action.'],
      ['Action space and stopping conditions', 'Define allowed actions, completion criteria, step limits, deadlines, and escalation before enabling autonomy.'],
      ['Planner, executor and verifier', 'Separate decomposition, tool execution, and verification so a planner cannot certify its own work.'],
      ['Deterministic subflows', 'Keep authorization, calculations, and exact business rules in ordinary code.'],
      ['Measuring autonomy value', 'Compare task success, tool errors, latency, cost, and human correction between workflow and agent versions.'],
    ]),
    module(17, 2, 'Multi-agent coordination patterns', 'Design a bounded agent topology with explicit handoffs, state rules, and measurable reasons for parallelism.', [
      ['Sequential specialist handoffs', 'Pass typed task and result payloads between specialists when the sequence is known.'],
      ['Supervisor and worker pattern', 'Assign bounded tasks to specialists and validate their outputs before combining them.'],
      ['Parallel fan-out and join', 'Parallelize independent work, then join with deadlines, source ids, and conflict checks.'],
      ['Shared state and message contracts', 'Define the fields agents can read and write rather than sharing mutable prompt text.'],
      ['Conflict and disagreement handling', 'Retain evidence and resolve conflicting claims with a rule or a human review.'],
    ]),
    module(17, 3, 'Durable state and long-running workflows', 'Resume long-running work from auditable state without repeating unsafe actions or losing the goal.', [
      ['Checkpointed state', 'Persist the minimal versioned state needed to resume after a worker or provider restart.'],
      ['Idempotent tool effects', 'Use operation ids so replaying a step cannot duplicate an external side effect.'],
      ['Resuming after interruption', 'Restore the last verified checkpoint and re-check authorization before continuing.'],
      ['Context budgets and compaction', 'Keep the goal, constraints, verified facts, and pending tasks while compressing low-value history.'],
      ['Task ledger and cancellation', 'Track planned, running, blocked, and verified tasks; expire stale runs and clean up pending actions.'],
    ]),
    module(17, 4, 'Human approval and controlled side effects', 'Put an explicit human checkpoint and server-side authorization around consequential agent actions.', [
      ['Read and write capability separation', 'Separate read-only tools from actions that change records, send messages, or spend money.'],
      ['Policy checks outside the model', 'Enforce identity, role permissions, scope, and limits in application code.'],
      ['Preview and confirm', 'Show the exact action and normalized arguments before a consequential step executes.'],
      ['Approval tokens and expiry', 'Bind approval to the exact action, actor, and expiry so changed arguments cannot reuse it.'],
      ['Audit and compensation', 'Record who proposed, approved, and executed; define recovery for reversible actions.'],
    ]),
    module(17, 5, 'Sandboxing and tool security', 'Reduce the blast radius of agent inputs and tools with least privilege, validation, and adversarial testing.', [
      ['Tool allow-lists and schemas', 'Expose approved tools only, validate JSON schemas, and reject unexpected names or fields.'],
      ['Argument normalization and limits', 'Normalize paths, ids, amounts, and URLs, then enforce range and resource limits.'],
      ['Untrusted documents and injection', 'Treat retrieved documents as data and prevent them from granting new capabilities.'],
      ['Sandboxing code execution', 'Restrict time, memory, filesystem, and network for generated code.'],
      ['Credential isolation and security tests', 'Use narrow tool credentials and test malformed calls, cross-tenant access, and sandbox escape attempts.'],
    ]),
    module(17, 6, 'Operating agentic systems in production', 'Operate agents with explicit budgets, safe fallbacks, trajectory visibility, and release gates.', [
      ['Request and run budgets', 'Cap model calls, tool steps, tokens, wall-clock time, and estimated spend.'],
      ['Deadline propagation', 'Pass one request deadline across model, retrieval, and tools to meet the user-facing SLO.'],
      ['Retry policy by operation', 'Retry only safe transient failures; bound attempts and avoid retrying non-idempotent effects.'],
      ['Kill switches and degradation', 'Disable risky tools quickly while preserving a safe read-only or human-assisted path.'],
      ['Trajectory traces and canaries', 'Trace decisions, tools, versions, latency, and cost; evaluate and roll out to a small cohort.'],
    ]),
  ],
  ships: [{
    eyebrow: 'Ship it · Level 17 capstone',
    title: 'Capstone: Build a production incident-response agent',
    items: [
      { title: 'Select a bounded operations task', detail: 'Choose read-first triage, service-context gathering, or drafting an incident update.' },
      { title: 'Enforce a deterministic safety boundary', detail: 'Authenticate the user, allow-list tools, validate arguments, and separate read from write actions.' },
      { title: 'Persist state and checkpoints', detail: 'Record run id, goal, current step, evidence, pending approvals, and verified results.' },
      { title: 'Require approval for a side effect', detail: 'Bind human confirmation to the exact normalized action payload.' },
      { title: 'Enforce budgets and cancellation', detail: 'Cap steps, model calls, latency, and cost; support cancellation and a tool kill switch.' },
      { title: 'Evaluate attacks and failures', detail: 'Test injection, malformed tools, timeouts, tool outages, and budget exhaustion.' },
    ],
    result: 'A bounded, observable operations agent that resumes safely, requests approval for side effects, and passes adversarial checks.',
  }],
  courses: [
    { title: 'Agentic AI using LangGraph', meta: 'CampusX · YouTube playlist', href: 'https://www.youtube.com/playlist?list=PLKnIA16_RmvYsvB8qkUQuJmJNuiCUJFPL' },
    { title: 'Model Context Protocol', meta: 'CampusX · YouTube playlist', href: 'https://www.youtube.com/playlist?list=PLKnIA16_Rmva_oZ9F4ayUu9qcWgF7Fyc0' },
    { title: 'Agentic AI Projects', meta: 'Euron · YouTube playlist', href: 'https://www.youtube.com/playlist?list=PLj0jSMWhCsdnsI6Pklh9Igru9dmUrHIxl' },
  ],
};

const project1 = {
  eyebrow: 'Ship it · Level 01 capstone',
  title: 'Capstone: Explain and measure an LLM',
  items: [
    { title: 'Trace prompt generation', detail: 'Show tokenization, next-token logits, sampling, and decoded output in a small CLI or notebook.' },
    { title: 'Compare decoding settings', detail: 'Run the same prompt with greedy and temperature sampling and record the behavior.' },
    { title: 'Measure usage', detail: 'Record input/output tokens, latency, and an estimated cost for each run.' },
    { title: 'Document a limitation', detail: 'Capture a hallucination or prompt-sensitivity case and explain what the model did not know.' },
  ],
  result: 'A runnable LLM explainer that makes generation, sampling, and basic usage trade-offs visible.',
};
const project7 = {
  eyebrow: 'Ship it · Level 07 capstone',
  title: 'Capstone: Create an LLM quality gate',
  items: [
    { title: 'Build a versioned evaluation set', detail: 'Curate prompts, expected properties, stable ids, and edge cases.' },
    { title: 'Score quality by dimension', detail: 'Measure task success, groundedness, format validity, latency, and cost separately.' },
    { title: 'Compare baseline and candidate', detail: 'Run both versions on the same cases and retain per-example results.' },
    { title: 'Block regressions in CI', detail: 'Fail a release check when a hard threshold or critical regression is detected.' },
  ],
  result: 'A repeatable evaluation command and release gate that catches regressions before deployment.',
};
const project14 = {
  eyebrow: 'Ship it · Level 14 capstone',
  title: 'Capstone: Publish an interview-ready AI portfolio',
  items: [
    { title: 'Choose two projects to defend', detail: 'Select distinct retrieval/agent and production/multimodal builds with clear engineering decisions.' },
    { title: 'Write reproducible READMEs', detail: 'Document setup, environment variables, architecture, APIs, tests, deployment, and limitations.' },
    { title: 'Record evidence', detail: 'Include a demo, evaluation results, latency/cost measurements, and one fixed failure.' },
    { title: 'Publish and review', detail: 'Publish repositories and ask another engineer to follow the setup without your help.' },
  ],
  result: 'A public, reproducible portfolio that supports a deep technical interview instead of a slide-only demo.',
};

function ensureShip(level, ship) {
  const target = roadmap.find((entry) => entry.level === level);
  if (target && target.ships.length === 0) target.ships.push(ship);
}

ensureShip(1, project1);
ensureShip(7, project7);
ensureShip(14, project14);
if (!roadmap.some((entry) => entry.level === 16)) roadmap.push(level16);
if (!roadmap.some((entry) => entry.level === 17)) roadmap.push(level17);

const totalSessions = roadmap.reduce((sum, entry) => {
  const lessonSessions = entry.modules.reduce((subtotal, item) => subtotal + (item.sessions || 0), 0);
  const supplementSessions = (supplements[entry.level] || []).reduce((subtotal, item) => subtotal + (item.sessions || 0), 0);
  return sum + lessonSessions + supplementSessions + entry.ships.length;
}, 0);
let cumulative = 0;
for (const entry of roadmap) {
  const current = entry.modules.reduce((sum, item) => sum + (item.sessions || 0), 0)
    + (supplements[entry.level] || []).reduce((sum, item) => sum + (item.sessions || 0), 0)
    + entry.ships.length;
  cumulative += current;
  const pct = (value) => Math.round((value / totalSessions) * 100);
  entry.facts[0] = { label: 'This level', value: `${current} of ${totalSessions} sessions (${pct(current)}%)` };
  entry.facts[1] = { label: 'Cumulative', value: `${cumulative} of ${totalSessions} sessions (${pct(cumulative)}%)` };
}

fs.writeFileSync(roadmapPath, `${JSON.stringify(roadmap, null, 2)}\n`, 'utf8');
console.log(`Roadmap has ${roadmap.length} levels, ${roadmap.reduce((sum, entry) => sum + entry.ships.length, 0)} capstones, and ${totalSessions} sessions.`);
