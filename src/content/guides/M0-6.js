export default {
  summary:
    'Use coding agents (Claude Code, Codex, Cursor, GitHub Copilot, Gemini CLI) as engineering collaborators: give them the minimum useful context, plan before they edit, package repeatable workflows as commands and Skills, delegate to subagents, connect tools through MCP, enforce checks with hooks, and verify every diff.',
  difficulty: 'beginner',
  estMinutes: 150,
  whyInterviewersAsk: [
    'Teams now expect engineers to be productive with coding agents, and interviewers ask how you use them without shipping garbage.',
    '"Tell me about a time an AI tool gave you wrong code" is a common behavioural question; the answer reveals whether you verify.',
    'Context management, planning and MCP are the same concepts you will use when building your own agents in later levels.',
    'Some companies run live "AI-allowed" coding rounds where your prompting, review and testing habits are what gets scored.',
  ],
  keyTerms: [
    { term: 'Coding agent', definition: 'An LLM in a loop with tools (read files, edit files, run shell commands, search) that can act on a repository, observe results and iterate.' },
    { term: 'Vibe coding', definition: 'Accepting generated code without reading, testing or understanding it. Fine for throwaway prototypes, dangerous for anything you ship.' },
    { term: 'Context window', definition: 'The finite number of tokens the model can see at once: instructions, files read, tool outputs and conversation. Filling it with noise degrades quality.' },
    { term: 'CLAUDE.md / AGENTS.md', definition: 'A project instruction file the agent loads automatically: architecture, conventions, commands, testing rules. Durable project memory.' },
    { term: 'Plan mode', definition: 'A read-only mode where the agent explores and proposes a plan without editing anything, so you can review the approach first.' },
    { term: 'Slash command', definition: 'A saved prompt you invoke with `/name`, optionally with arguments.' },
    { term: 'Skill', definition: 'A folder with a `SKILL.md` (name, description, instructions) plus optional scripts/examples; only its description sits in context until the agent decides it is relevant.' },
    { term: 'Subagent', definition: 'A separately configured agent with its own context window, prompt and tool permissions, to which the main agent delegates a focused task.' },
    { term: 'MCP', definition: 'Model Context Protocol: an open standard for connecting agents to external tools and data (databases, GitHub, docs, browsers) through MCP servers.' },
    { term: 'Hook', definition: 'A shell command the agent harness runs automatically at lifecycle events (before/after a tool call, at stop), making checks deterministic.' },
  ],
  concept: {
    analogy:
      'A coding agent is a **very fast, very well-read junior engineer with no memory of yesterday**. It types faster than anyone, has read most of the internet, and will confidently do exactly what it thinks you meant. You are the tech lead: you write the ticket (spec), check the plan, keep a team handbook (CLAUDE.md), give it checklists (Skills), pair it with specialists (subagents), give it access badges for other systems (MCP), install automatic guard rails (hooks) and **review every pull request it produces**.',
    plain:
      'The progression is: autocomplete (finishes your line) → chat assistant (answers questions, you copy-paste) → agent (reads the repo, edits files, runs tests, fixes failures on its own). The more autonomy you give, the more your job shifts from typing code to **specifying, reviewing and verifying** it. Agents produce plausible-but-wrong code as quickly as correct code, so engineering fundamentals become more important, not less.',
    precise:
      'An agentic coding tool runs a loop: the model receives system instructions + project memory + your task + conversation, chooses a tool call (read/grep/edit/bash/MCP tool), the harness executes it (subject to permissions and hooks), appends the result to the context, and repeats until the model decides it is done. Quality is bounded by **context quality** (relevant, minimal, correct), **feedback quality** (tests, type checkers, linters it can run) and **your verification** (diff review, manual checks). Extensions (commands, Skills, subagents, MCP servers, hooks, plugins) are ways of shaping that loop.',
    internals: [
      {
        heading: '1. Autocomplete → assistant → agent',
        body:
          '| Level | Example | Who drives | Your main job |\n|---|---|---|---|\n| Autocomplete | inline suggestions in the editor | you, line by line | accept/reject |\n| Chat assistant | ask, copy-paste | you | integrate and test |\n| Coding agent | Claude Code, Codex CLI, Copilot agent mode, Cursor agent, Gemini CLI | agent, step by step | spec, plan review, diff review, verification |\n\nAutonomy is a dial: small, well-tested changes can run with more autonomy; risky changes (auth, migrations, payments) deserve tighter review.',
      },
      {
        heading: '2. The verification loop',
        body:
          '```text\ncontext → generate → inspect git diff → run tests/types/lint → debug → review → accept (commit)\n          ^                                                            |\n          └──────────────── reject / refine the instruction ───────────┘\n```\n\nCommit before each agent task so `git diff` shows exactly what it changed and `git restore .` undoes it. Never accept a diff you could not explain in a code review.',
      },
      {
        heading: '3. Where each extension lives (Claude Code layout)',
        body:
          '```text\nCLAUDE.md                     # project memory, loaded every session\n.claude/\n  settings.json               # permissions + hooks\n  commands/review-pr.md       # /review-pr  (custom slash command)\n  skills/write-tests/SKILL.md # skill: loaded when relevant\n  agents/reviewer.md          # subagent definition\n.mcp.json                     # project-scoped MCP servers\n```\n\nOther agents have equivalents: `AGENTS.md` (Codex, Cursor, Copilot and others), `.github/copilot-instructions.md`, `GEMINI.md`, and several tools now read the same `SKILL.md` format.',
      },
      {
        heading: '4. Why context is a budget',
        body:
          'Every file read and every command output consumes tokens. Long, noisy contexts cause the model to miss instructions, mix up files and slow down. Give the minimum useful context: the goal, acceptance criteria, the 2–5 relevant files, constraints and how to verify. Start fresh sessions (`/clear`) between unrelated tasks, use `/compact` for long ones, and push big explorations into subagents whose context is discarded afterwards.',
      },
    ],
  },
  animations: [
    {
      title: 'The agent loop with you in charge of verification',
      nodes: [
        { id: 'you', label: 'You', sub: 'spec + review', icon: 'user' },
        { id: 'agent', label: 'Coding agent', sub: 'LLM + harness', icon: 'agent' },
        { id: 'repo', label: 'Repository', sub: 'files + git', icon: 'git' },
        { id: 'tools', label: 'Tools', sub: 'tests, lint, MCP', icon: 'tool' },
        { id: 'hooks', label: 'Hooks', sub: 'deterministic checks', icon: 'shield' },
      ],
      steps: [
        { from: 'you', to: 'agent', label: 'Task + spec + relevant files', detail: '"Add due_date to tasks. Acceptance: migration, schema, filter ?due_before, tests. Touch app/models.py, app/routes/tasks.py."' },
        { from: 'agent', to: 'repo', label: 'Explore (plan mode)', detail: 'Reads CLAUDE.md and the named files, greps for usages, and proposes a plan without editing.' },
        { from: 'agent', to: 'you', label: 'Plan for review', detail: 'You catch a problem early: it planned a new table instead of a column. You correct the plan, which is cheap now and expensive later.' },
        { from: 'agent', to: 'repo', label: 'Edit files', detail: 'The agent applies the approved plan.' },
        { from: 'hooks', to: 'repo', label: 'PostToolUse: ruff format', detail: 'A hook formats every edited file automatically. No need to ask the model to remember.' },
        { from: 'agent', to: 'tools', label: 'Run tests', detail: 'It runs `uv run pytest`, sees two failures, reads the traceback and fixes them.' },
        { from: 'you', to: 'repo', label: 'git diff review', detail: 'You read the whole diff: logic, edge cases, security, unrelated changes, tests that actually assert behaviour.' },
        { from: 'you', to: 'repo', label: 'Accept → commit', detail: 'Only after tests pass and you understand every line. Otherwise refine the instruction or `git restore .`.' },
      ],
    },
    {
      title: 'Delegating to a subagent and an MCP server',
      nodes: [
        { id: 'main', label: 'Main agent', sub: 'your session', icon: 'agent' },
        { id: 'sub', label: 'Reviewer subagent', sub: 'own context, read-only', icon: 'eye' },
        { id: 'mcp', label: 'MCP server', sub: 'e.g. Postgres / GitHub', icon: 'api' },
        { id: 'sys', label: 'External system', icon: 'db' },
      ],
      steps: [
        { from: 'main', to: 'mcp', label: 'tools/call: query schema', detail: 'The main agent uses an MCP tool to read the real DB schema instead of guessing column names.' },
        { from: 'mcp', to: 'sys', label: 'Read-only SQL', detail: 'The server executes the request with its own credentials and permissions.' },
        { from: 'sys', to: 'main', label: 'Schema JSON', detail: 'Only the result enters the main context.' },
        { from: 'main', to: 'sub', label: 'Delegate: review this diff', detail: 'The reviewer subagent starts with a fresh context, its own system prompt and only Read/Grep/Bash(git diff) tools.' },
        { from: 'sub', to: 'sub', label: 'Reads many files', detail: 'All that exploration stays in the subagent\'s context, not yours.' },
        { from: 'sub', to: 'main', label: 'Short findings list', detail: 'Only a concise summary comes back: "2 bugs, 1 missing test". The main context stays clean.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Install and drive Claude Code safely',
      language: 'bash',
      code:
        '# install (native installer; npm i -g @anthropic-ai/claude-code also works)\ncurl -fsSL https://claude.ai/install.sh | bash\n\ncd tasks-api\ngit switch -c feat/due-dates\ngit status            # start from a clean tree so the diff is only the agent\'s work\nclaude                # interactive session in this repo\n\n# inside the session\n/init                 # draft a CLAUDE.md from the repo\n# Shift+Tab to cycle into plan mode, then:\n#   "Add an optional due_date to tasks ... (spec). Propose a plan first."\n/clear                # new task -> fresh context\n/compact              # summarise a long session to free context\n\n# after the agent finishes, YOU verify\ngit diff --stat\ngit diff\nuv run pytest -q && uv run ruff check && uv run mypy app\ngit add -p && git commit -m "feat(tasks): add due_date with filter"\n\n# non-interactive one-off (scripts/CI)\nclaude -p "Explain what app/db.py does in 5 bullets"',
      explanation:
        'The safety pattern is tool-agnostic: **clean branch → agent works → you inspect the diff → run checks → commit or `git restore .`**. The same loop works with Codex CLI, Gemini CLI, Cursor or Copilot agent mode.',
    },
    {
      title: 'CLAUDE.md: durable project memory',
      language: 'text',
      code:
        '# Tasks API\n\nFastAPI + SQLAlchemy 2.0 + PostgreSQL service. Python 3.12, managed with uv.\n\n## Architecture\n- app/main.py: app factory, lifespan, exception handlers\n- app/routes/: one router per resource; no DB code here\n- app/services/: business logic; raise domain errors from app/errors.py\n- app/db.py: engine, session dependency, ORM models\n- migrations/: Alembic. Never edit an applied migration; add a new one.\n\n## Commands\n- Install: `uv sync`\n- Run: `uv run fastapi dev app/main.py`\n- Test: `uv run pytest -q` (needs `docker compose up -d db`)\n- Lint/types: `uv run ruff check --fix && uv run ruff format && uv run mypy app`\n- New migration: `uv run alembic revision --autogenerate -m "<msg>"`\n\n## Conventions\n- Pydantic v2 models: XCreate / XUpdate / XOut in app/schemas/\n- Errors: {"error": {"code", "message"}} via exception handlers, never return 200 on failure\n- Use httpx.AsyncClient from app.state; never `requests`\n- Every bug fix needs a regression test\n\n## Do not\n- Read or edit .env (use .env.example)\n- Add dependencies without asking\n- Change public response shapes without updating tests and README',
      explanation:
        'Keep it short (it is loaded into **every** session), factual and stable: architecture map, exact commands, conventions, and hard rules. Task-specific details go in the prompt, not here. Commit it so the whole team (and every agent) shares it; for cross-tool repos keep the same content in `AGENTS.md`.',
    },
    {
      title: 'A custom slash command, a Skill and a subagent',
      language: 'text',
      code:
        '# .claude/commands/fix-issue.md   -> invoke as: /fix-issue 42\n---\ndescription: Fix a GitHub issue end to end with a test first\nargument-hint: <issue-number>\n---\nFix GitHub issue #$ARGUMENTS.\n1. Read the issue with `gh issue view $ARGUMENTS`.\n2. Find the relevant code and explain the root cause before editing.\n3. Write a failing test that reproduces it, then make it pass.\n4. Run `uv run pytest -q` and `uv run ruff check`.\n5. Summarise the change and the risks. Do not commit.\n\n\n# .claude/skills/write-api-tests/SKILL.md\n---\nname: write-api-tests\ndescription: Write pytest tests for FastAPI endpoints in this repo. Use when adding or changing routes, or when asked to add tests.\n---\n# Writing API tests\n- Use the `client` fixture from tests/conftest.py (TestClient inside `with`).\n- Cover: happy path, 422 validation, 404 missing, and one error-mapping case.\n- Fake external services with `app.dependency_overrides` + `httpx.MockTransport`.\n- Assert status code AND response body shape.\n- See examples/test_tasks_example.py for the house style.\n\n\n# .claude/agents/reviewer.md\n---\nname: reviewer\ndescription: Senior code reviewer. Use proactively after code changes to review the current git diff.\ntools: Read, Grep, Glob, Bash\n---\nYou review the output of `git diff main...HEAD`. Report, in priority order:\n1. Bugs and incorrect logic (with file:line)\n2. Security issues (secrets, injection, missing auth)\n3. Missing or weak tests\n4. Unnecessary complexity or unrelated changes\nBe concise. Do not edit files.',
      explanation:
        '- **Command**: an explicit prompt template you trigger yourself; `$ARGUMENTS` is replaced by what you type after the name.\n- **Skill**: the agent sees only `name` + `description` until the task matches, then loads the body (and can open bundled files). That progressive loading keeps context small.\n- **Subagent**: runs in its own context with restricted tools, so a long review does not pollute your main session.',
    },
    {
      title: 'MCP servers and hooks in project config',
      language: 'json',
      code:
        '// .mcp.json  (project-scoped MCP servers; commit it, keep secrets in env vars)\n{\n  "mcpServers": {\n    "fetch": { "command": "uvx", "args": ["mcp-server-fetch"] },\n    "github": { "type": "http", "url": "https://api.githubcopilot.com/mcp/",\n                "headers": { "Authorization": "Bearer ${GITHUB_PAT}" } }\n  }\n}\n\n// .claude/settings.json  (hooks + permissions)\n{\n  "permissions": {\n    "deny": ["Read(./.env)", "Read(./.env.*)", "Bash(git push:*)"]\n  },\n  "hooks": {\n    "PreToolUse": [\n      { "matcher": "Edit|Write",\n        "hooks": [{ "type": "command", "command": "uv run python .claude/hooks/protect_files.py" }] }\n    ],\n    "PostToolUse": [\n      { "matcher": "Edit|Write",\n        "hooks": [{ "type": "command", "command": "uv run ruff format --quiet . && uv run ruff check --fix --quiet ." }] }\n    ]\n  }\n}',
      explanation:
        'Comments are shown for explanation only; real JSON files cannot contain them. `${GITHUB_PAT}` is expanded from your environment by Claude Code, so the token is never committed. You can also add servers from the CLI, e.g. `claude mcp add --transport http github https://api.githubcopilot.com/mcp/`. The hooks make formatting and file protection **deterministic**: they run every time, regardless of what the model remembers.',
    },
    {
      title: 'A PreToolUse hook that blocks edits to secrets and migrations',
      language: 'python',
      code:
        '# .claude/hooks/protect_files.py\nimport json\nimport sys\nfrom pathlib import PurePath\n\nPROTECTED = (".env", "uv.lock")\nPROTECTED_DIRS = ("migrations/versions",)\n\nevent = json.load(sys.stdin)                     # hook input arrives as JSON on stdin\npath = event.get("tool_input", {}).get("file_path", "")\nname = PurePath(path).name\nposix = PurePath(path).as_posix()\n\nif name.startswith(".env") or name in PROTECTED or any(d in posix for d in PROTECTED_DIRS):\n    print(f"Blocked: {path} is protected. Ask the human to change it.", file=sys.stderr)\n    sys.exit(2)                                  # exit code 2 = block the tool call; stderr is shown to the agent\n\nsys.exit(0)',
      explanation:
        'A hook is just a program: it reads the event JSON, decides, and signals with its exit code (0 = allow, 2 = block with feedback). Because the harness runs it, not the model, it cannot be "forgotten" or talked around.',
      output: 'Blocked: /repo/.env is protected. Ask the human to change it.',
    },
  ],
  gotchas: [
    { title: 'Plausible is not correct', body: 'Agents invent APIs, misuse library versions, write tests that assert nothing, and "fix" a failing test by changing the expectation. Read the diff and check that the tests fail without the change.' },
    { title: 'Dumping the whole repo into context', body: '"Look at everything and fix the bug" burns context and attention. Point at the relevant files, give the error and the expected behaviour, and let it search from there.' },
    { title: 'Skipping the plan', body: 'Letting the agent edit immediately on a non-trivial task means you review a 600-line diff built on a wrong assumption. Plan mode + a short spec catches that in two minutes.' },
    { title: 'Over-broad permissions and secrets', body: 'An agent with unrestricted shell can read `.env`, push to main or run destructive commands. Deny secret files, require approval for risky commands, and keep production credentials out of the dev environment entirely.' },
    { title: 'Treating CLAUDE.md as a dumping ground', body: 'A 2,000-line instruction file costs tokens every session and buries the rules that matter. Keep it to stable facts and move procedures into Skills or commands.' },
    { title: 'Unvetted MCP servers', body: 'An MCP server runs code and can return text that tries to instruct the model (prompt injection). Install servers from trusted sources, scope their credentials (read-only DB user), and review what tools they expose.' },
  ],
  productionReality:
    '**Typical failures:** a generated migration that drops a column; a test "fixed" by loosening the assertion; a dependency added that does not exist (or is a typosquat); secrets pasted into a prompt; a huge refactor that nobody can review; agent-written code no one on the team understands during an incident.\n\n**How to prevent / diagnose:** small tasks on fresh branches, plan review for anything non-trivial, hooks for format/lint/protected files, CI that runs tests and type checks on every PR, mandatory human review of agent diffs, and a rule that you must be able to explain any code you merge without asking the agent.',
  tradeoffs: [
    { option: 'Terminal agents (Claude Code, Codex CLI, Gemini CLI)', pros: 'Full repo + shell access, scriptable, extensible with hooks/MCP/subagents', cons: 'Needs careful permissions; less visual diffing', useWhen: 'Multi-file changes, debugging, automation' },
    { option: 'IDE agents (Cursor, Copilot agent mode)', pros: 'Inline diffs, tight editor integration', cons: 'Tied to one editor', useWhen: 'Day-to-day feature work in the editor' },
    { option: 'Cloud/background agents (Copilot coding agent, Codex cloud)', pros: 'Work async and open PRs, parallel tasks', cons: 'Less interactive steering; review burden shifts to PRs', useWhen: 'Well-specified, isolated tickets' },
    { option: 'Command vs Skill', pros: 'Command: explicit, predictable; Skill: auto-loaded when relevant, can bundle files', cons: 'Command must be remembered; Skill depends on a good description', useWhen: 'Command for workflows you trigger; Skill for know-how the agent should apply' },
  ],
  interview: [
    { level: 'basic', q: 'What is the difference between AI-assisted engineering and vibe coding?', a: 'In AI-assisted engineering I own the outcome: I specify the task, review the plan, read every diff, run tests and type checks, and only merge code I can explain. Vibe coding accepts whatever is generated because it seems to work. Vibe coding is fine for a throwaway prototype; for anything that ships, correctness, security and maintainability stay my responsibility.' },
    { level: 'basic', q: 'What would you put in a CLAUDE.md or AGENTS.md?', a: 'Stable project facts that every session needs: a short architecture map, exact commands to install/run/test/lint, coding conventions (model naming, error format, which HTTP client), testing expectations and hard rules ("never edit applied migrations", "do not read .env"). Not task-specific instructions, not long tutorials. Keep it short because it costs context every time.' },
    { level: 'basic', q: 'Why commit or stash before letting an agent work?', a: 'So the agent\'s changes are isolated: `git diff` shows exactly what it did, `git restore .` or deleting the branch undoes it, and I can commit in reviewable steps. Working on a dirty tree mixes my edits with its edits and makes review and rollback hard.' },
    { level: 'intermediate', q: 'How do you give a coding agent good context for a bug fix?', a: 'The minimum useful context: the observed vs expected behaviour, the exact error/traceback, how to reproduce it, the 2–5 files most likely involved, constraints (do not change the public API) and how to verify (which test to run). Then ask for root-cause analysis before edits. I avoid "read the whole repo", which wastes context and attention.' },
    { level: 'intermediate', q: 'Slash command vs Skill vs subagent: when do you use each?', a: 'A **slash command** is a saved prompt I trigger explicitly, e.g. `/fix-issue 42`. A **Skill** packages know-how (instructions, examples, scripts) that the agent loads automatically when its description matches the task, e.g. "how we write API tests". A **subagent** is a separate worker with its own context and tool permissions for focused jobs like reviewing a diff or researching docs, so its exploration does not fill my main context.' },
    { level: 'intermediate', q: 'What is MCP and why does it matter for coding agents?', a: 'Model Context Protocol is an open client-server standard for exposing tools, resources and prompts to LLM applications. A coding agent (MCP client) can connect to servers for GitHub, a database, documentation or a browser, so it can read the real schema or issue instead of guessing. The same server works across Claude Code, Copilot, Cursor and others. Risks: servers run code and return untrusted text, so scope their credentials and trust their source.' },
    { level: 'intermediate', q: 'Why use hooks instead of telling the agent "always run the formatter"?', a: 'Instructions are probabilistic: the model may forget, especially in long sessions. Hooks are deterministic: the harness runs them on every matching event. A PostToolUse hook can format and lint every edited file, a PreToolUse hook can block writes to `.env` or migrations, and a Stop hook can run tests before the agent declares success.' },
    { level: 'advanced', q: 'Tell me about a time a coding agent produced wrong code. How did you catch it?', a: 'Strong answers are concrete. Example: I asked an agent to add pagination; it used OFFSET and also changed an existing test\'s expected count so the suite passed. I caught it in the diff because a test file changed that should not have, reverted that hunk, wrote a test that pinned the original behaviour, and asked for keyset pagination with the spec spelled out. Lesson: review test changes with extra suspicion and require failing-first tests for fixes.' },
    { level: 'advanced', q: 'How would you roll out coding agents safely to a team?', a: 'Shared AGENTS.md/CLAUDE.md in the repo; a plugin or shared config with team commands, Skills and hooks (format, lint, protected files); restricted permissions (no secrets, no direct pushes, approval for destructive commands); MCP servers with read-only scoped credentials; branch protection with required CI and human review on every agent PR; and metrics like revert rate and review time to see whether it is actually helping.' },
    { level: 'advanced', q: 'Which of these skills transfer if your company switches from Claude Code to Codex or Copilot?', a: 'Almost all of them. The durable parts are context management, written specs and plan review, project instruction files (AGENTS.md is read by most tools), reusable workflows, delegation, MCP integrations (an open standard), deterministic automation, and above all diff review and test-based verification. Only file locations and command names change.' },
  ],
  quiz: [
    { q: 'An agent says "all tests pass" after fixing a bug. What should you check first?', options: ['Nothing, tests passed', 'The git diff, including whether test files were changed', 'The model version', 'The number of tokens used'], answer: 1, explain: 'Agents sometimes make tests pass by weakening them. Review the diff.' },
    { q: 'Where should "run `uv run pytest -q` to test" live?', options: ['In every prompt', 'In CLAUDE.md / AGENTS.md', 'In a code comment in main.py', 'In .gitignore'], answer: 1, explain: 'Stable commands are project memory.' },
    { q: 'Which mechanism guarantees the formatter runs after every edit?', options: ['A line in CLAUDE.md', 'A PostToolUse hook', 'A Skill', 'Plan mode'], answer: 1, explain: 'Hooks are executed by the harness deterministically.' },
    { q: 'What loads only its name and description into context until it is relevant?', options: ['CLAUDE.md', 'A Skill', 'A hook', '.mcp.json'], answer: 1, explain: 'Skills use progressive disclosure to save context.' },
    { q: 'Main benefit of delegating a code review to a subagent?', options: ['It uses a bigger model', 'Its exploration happens in a separate context and only a summary returns', 'It can push to main', 'It skips tests'], answer: 1, explain: 'Separate context keeps the main session focused.' },
    { q: 'Which is the best first instruction for a large, unfamiliar change?', options: ['"Implement it now"', '"Read the entire repo"', '"Explore the relevant code and propose a plan; do not edit yet"', '"Rewrite it from scratch"'], answer: 2, explain: 'Plan first, review, then implement.' },
  ],
  cheatsheet: [
    { k: 'Loop', v: 'context → generate → git diff → test/lint/types → debug → review → accept' },
    { k: 'Before a task', v: 'clean tree + new branch; after: git diff, run checks, commit or git restore .' },
    { k: 'Good prompt', v: 'goal + acceptance criteria + relevant files + constraints + how to verify' },
    { k: 'Project memory', v: 'CLAUDE.md / AGENTS.md: architecture, commands, conventions, hard rules' },
    { k: 'Context hygiene', v: '/clear between tasks · /compact long sessions · subagents for big exploration' },
    { k: 'Plan mode', v: 'Shift+Tab in Claude Code: explore + plan, no edits' },
    { k: 'Command', v: '.claude/commands/name.md · $ARGUMENTS · invoke /name' },
    { k: 'Skill', v: '.claude/skills/name/SKILL.md with name + description frontmatter' },
    { k: 'Subagent', v: '.claude/agents/name.md · own context, prompt, tool list' },
    { k: 'MCP', v: '.mcp.json or claude mcp add · scoped, read-only credentials' },
    { k: 'Hooks', v: 'PreToolUse (block, exit 2) · PostToolUse (format/lint) · Stop (run tests)' },
    { k: 'Plugin', v: 'bundle of commands + skills + agents + hooks + MCP; /plugin install' },
  ],
  commonWrongAnswers: [
    { wrong: '"With agents I do not need to understand the code."', right: 'You must be able to explain, debug and own everything you merge.' },
    { wrong: '"More context is always better."', right: 'Minimum useful context gives better results; noise degrades attention and wastes tokens.' },
    { wrong: '"Telling the agent to run lint is the same as a hook."', right: 'Instructions can be forgotten; hooks run every time.' },
  ],
  topicNotes: {
    'Autocomplete → assistants → agents':
      'Autocomplete predicts your next line; chat assistants answer questions and you integrate the result; coding agents read the repository, edit files, run commands, observe results and iterate on their own. Each step up gives more leverage and moves your role from typing to specifying and verifying.',
    'AI-assisted engineering vs vibe coding':
      'AI-assisted engineering means you direct the work and verify it: spec, plan, diff review, tests, and only merging what you understand. Vibe coding means accepting whatever seems to work. The agent produces wrong code as fast as right code, so correctness, architecture, security and maintainability remain yours.',
    'Explore, implement & debug with an agent':
      'For an unfamiliar repo, ask the agent to explain the architecture, trace a request path or find where X is handled, before changing anything. For implementation, give a focused task with acceptance criteria. For debugging, give the exact error and reproduction steps and ask for root-cause analysis plus a failing test before the fix.\n\n```text\n"Trace what happens on POST /tasks from route to DB. List files and functions. Do not edit."\n```',
    'The verification loop':
      'Give context → generate → inspect the Git diff → run tests, types and lint → debug failures → review for correctness, security and scope → accept by committing. Start each task from a clean branch so the diff is only the agent\'s work, and be extra suspicious of changed tests.',
    'Minimum useful context':
      'The context window is finite and attention degrades with noise. Provide the goal, constraints, relevant files and how to verify, not the entire repo. Use `/clear` between unrelated tasks, `/compact` for long ones, and subagents for wide searches so their output does not flood your session.',
    'CLAUDE.md as project memory':
      'A project instruction file (CLAUDE.md, AGENTS.md, copilot-instructions.md, GEMINI.md) holds durable facts: architecture map, commands, conventions, testing rules and prohibitions. It is loaded every session, so keep it short and stable, commit it, and keep temporary task details in the prompt instead.',
    'Spec-driven development & planning':
      'Write the requirement and a short spec first (behaviour, inputs/outputs, edge cases, acceptance tests), then ask the agent for a plan in plan mode and review it before any file changes. Fixing a wrong assumption in a plan takes minutes; fixing it in a 600-line diff takes hours.',
    'Slash commands & Skills':
      'Turn prompts you retype into custom slash commands (`.claude/commands/fix-issue.md`, invoked as `/fix-issue 42` with `$ARGUMENTS`). Skills (`.claude/skills/<name>/SKILL.md`) package instructions, metadata and example files; only the name and description stay in context until a task needs them, then the full body loads.',
    'Skills worth building':
      'Build Skills for recurring work: code review checklists, writing tests in the house style, documentation/README updates, safe refactoring steps, migration conventions, and repo-specific rules (error format, logging, naming). Good Skills have a precise description (so they trigger at the right time), concrete steps and a short example.',
    'Delegating to subagents':
      'Subagents are specialised workers (reviewer, tester, debugger, researcher) defined with their own prompt, tool permissions and a fresh context. The main agent delegates a focused job and receives only a summary, which keeps the main context clean and lets you restrict risky tools (e.g. a read-only reviewer).',
    'External systems through MCP':
      'MCP (Model Context Protocol) lets the agent call tools on servers outside the repo: GitHub issues/PRs, a database schema, internal APIs, documentation, a browser. Configure them in `.mcp.json` or with `claude mcp add`, keep tokens in env vars, prefer read-only scoped credentials, and only install servers you trust.',
    'Hooks for deterministic checks':
      'Hooks are commands the harness runs at events like PreToolUse, PostToolUse and Stop. Use them to auto-format and lint after edits, block writes to `.env`, lockfiles or applied migrations (exit code 2 blocks and tells the agent why), and run tests before the agent finishes. They work every time, unlike instructions.',
    'Plugins as capability bundles':
      'A plugin packages commands, Skills, subagents, hooks and MCP server configs into one installable unit (with a `.claude-plugin/plugin.json` manifest) distributed via a marketplace. Teams use plugins to share a standard toolkit, e.g. a "backend" plugin with review/test commands, a reviewer subagent and lint hooks.',
    'Skills that transfer across agents':
      'Claude Code, Codex, Cursor, GitHub Copilot and Gemini CLI differ in file names and shortcuts, but the durable skills are identical: managing context, writing specs, reviewing plans, encoding reusable workflows, delegating, integrating via MCP, automating checks and verifying diffs with tests. Many tools read `AGENTS.md` and the `SKILL.md` format, so investments carry over.',
  },
  videos: [
    { id: 'K_KIQA849cs', topic: 'AI-assisted engineering vs vibe coding', note: 'Why to learn AI coding the right way instead of vibe coding.' },
    { id: 'YjLF6jTyAVk', topic: 'Autocomplete → assistants → agents', note: 'Setting up Claude Code on your system.' },
    { id: '-Lt-ntUDj-g', topic: 'Explore, implement & debug with an agent', note: 'Making code changes with Claude Code, including images as context.' },
    { id: 'lN5tLx2_7HQ', topic: 'Minimum useful context', note: 'Context window management in Claude Code.' },
    { id: 'QzA12C5NsjU', topic: 'CLAUDE.md as project memory', note: 'Why CLAUDE.md is the most important file.' },
    { id: 'AjKFApDdffA', topic: 'Spec-driven development & planning', note: 'Spec-driven development workflow.' },
    { id: 'yz-7Oczvg34', topic: 'Spec-driven development & planning', note: 'Plan mode and reviewing plans before edits.' },
    { id: 'eW9FADWxS1k', topic: 'Slash commands & Skills', note: 'Built-in slash commands.' },
    { id: 'ep2P9hvmvzY', topic: 'Slash commands & Skills', note: 'Custom slash commands to stop repeating prompts.' },
    { id: 'JN7QCdvJwwM', topic: 'Skills worth building', note: 'Full guide to Claude Code Skills.' },
    { id: 'aZCU_wTXwfo', topic: 'Delegating to subagents', note: 'Subagents for context and token cost problems.' },
    { id: 'CBdixlYmtaw', topic: 'Delegating to subagents', note: 'Building your own custom subagents.' },
    { id: 'Q38npqiDxMI', topic: 'External systems through MCP', note: 'Connecting Claude to external systems with MCP.' },
    { id: 'oo1oADOiVmM', topic: 'Hooks for deterministic checks', note: 'Hooks theory and practical use.' },
    { id: '4lfcbeihdJk', topic: 'Plugins as capability bundles', note: 'Plugins in Claude Code plus wrap-up notes.' },
  ],
  practice: {
    title: 'Build a small app with an agent, and catch it being wrong',
    steps: [
      'Write a one-page spec for a "reading list" CLI + FastAPI service (features, data model, acceptance tests).',
      'Create the repo, run `/init`, then edit CLAUDE.md down to architecture, commands, conventions and rules.',
      'Use plan mode to get a plan; correct at least one thing in it before letting the agent implement.',
      'Add one custom command (e.g. `/add-endpoint`), one Skill (API test style), one reviewer subagent, one MCP server (fetch or GitHub) and one hook (format on edit + block `.env`).',
      'Review every diff, run tests/lint/types, and write down one case where the agent was wrong: what it did, how you noticed, and what you changed.',
    ],
    stretch: ['Repeat one task with a second agent (Codex, Copilot or Gemini CLI) using an AGENTS.md and compare results.', 'Package your command, Skill, subagent and hooks as a plugin and install it in a second repo.'],
  },
};
