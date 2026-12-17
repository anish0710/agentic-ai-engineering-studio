// Theme pack: context caching, efficiency and harness engineering (M6.7, M6.8).
export const TP_CONTEXT = {
  context: {
    label: 'Context caching & harness engineering',
    facts: [
      { term: 'Prompt caching', def: 'A provider feature that reuses the computed state (KV cache or equivalent) for an unchanged prompt prefix, cutting cost and latency for repeated stable content.' },
      { term: 'Cache breakpoint', def: 'An explicit marker (for example cache_control on a block) that tells the provider where the reusable prefix ends.' },
      { term: 'Stable vs volatile context', def: 'Stable content (system instructions, tool schemas, shared documents) should sit first and stay byte-identical; changing instructions, timestamps or user state belong at the end.' },
      { term: 'Context budget', def: 'An explicit token allowance per category (system, task, retrieved chunks, history, output reserve) so context growth is a design decision rather than an overflow.' },
      { term: 'Compaction', def: 'Summarising or rewriting older conversation turns into shorter notes when history exceeds its budget, preserving decisions and dropping verbatim chatter.' },
      { term: 'State offloading', def: 'Moving large tool outputs, plans and notes to files or a scratchpad and keeping only a reference or short summary in the context window.' },
      { term: 'Agent harness', def: 'Everything around the model that makes it an agent: the loop, system prompt, tool set, context management, state, permissions and environment.' },
      { term: 'Progress file', def: 'A durable artifact (for example PROGRESS.md) recording goal, completed work, pending items, decisions and the next step so a fresh context can resume without replaying the whole transcript.' },
      { term: 'Sub-agent isolation', def: 'Delegating a focused subtask to a fresh context that returns only a condensed result, keeping the parent context clean.' },
      { term: 'Self-run feedback loop', def: 'Giving the agent commands it can execute itself - tests, linters, type checks - so it verifies work before claiming success.' },
    ],
    analogy:
      'Think of the context window as a **small workbench** in a workshop. Every tool, instruction sheet, half-built part and note takes space. If you dump the entire storage room on the bench, you cannot find the screwdriver. Prompt caching is a **pre-built assembly jig** that stays bolted to the bench: if you always start with the same jig untouched, setup is nearly free, but nudging any piece of it forces you to rebuild. Compaction is tidying notes into a short summary; offloading is putting bulky parts on a shelf and keeping a label on the bench. The harness is the workshop rules: how many steps you may take, which tools are on the bench, where finished work is recorded, and what feedback loops (tests, linters) tell you to stop. In {module}, you are designing that bench and those rules.',
    plain:
      'The context window is a scarce, expensive resource. Caching rewards a stable, byte-identical prefix: system prompt and tools first, volatile state last, then measure cache-hit tokens. Efficiency comes from a budget per category, compacting old turns, truncating or offloading bulky tool outputs, and retrieving only what the task needs. Across long tasks the conversation is not reliable storage; durable files, git commits, tests and progress notes are. Harness engineering is building the loop and environment around the model - limits, tools, permissions, verification and context management - so the same model succeeds more often because the system around it is well designed.',
    precise:
      'Context engineering treats the model input as a managed resource with a token budget B = B_system + B_tools + B_task + B_retrieved + B_history + B_output. Prompt caching reduces marginal cost and time-to-first-token when a prefix of length L is unchanged: providers hash tokens up to a breakpoint and reuse cached attention state, so any edit before the breakpoint invalidates reuse. Harness engineering is the deterministic control layer around a stochastic policy: it defines the action space (tools and schemas), the loop (tool call -> observation -> next model call), termination conditions (step, token, wall-clock and cost limits), validation and permission checks, context assembly/compaction, durable state, and self-verification commands. Agent failures are therefore joint failures of model and harness; improving the harness (feedback, tool ergonomics, context hygiene, clear stop conditions) often beats swapping models.',
    internals: [
      {
        heading: 'Structuring context for cache hits and a budget',
        body:
          'Order context from most stable to most volatile: system policy and persona, tool definitions, shared reference material, then task instructions, retrieved chunks, conversation history, and finally the current user turn. Put cache breakpoints after the large stable blocks and confirm the provider reports cache reads. Even small edits in the stable prefix - a timestamp, a user name, reordered tools - invalidate everything after them. Enforce a token budget per category: when history exceeds its allowance, compact old turns into decisions and open questions; when tool output is huge, truncate to a summary or save it to a file and keep the path. Reserve output tokens so the model is never squeezed mid-answer.',
      },
      {
        heading: 'The harness owns what the model must not',
        body:
          'A useful harness has six parts:\n1. **Loop** - alternate model calls and tool executions; feed observations and errors back in a predictable envelope.\n2. **Limits** - max steps, tokens, wall-clock and cost; stop cleanly and report what remains.\n3. **Permissions** - tool allowlists, argument validation, sandboxing and approval gates for destructive actions.\n4. **Context manager** - assemble, budget, compact, offload and cache; keep the prompt prefix stable.\n5. **Durable state** - progress files, task lists, git commits and artifacts that survive context resets.\n6. **Feedback loops** - tests, linters, type checks, smoke tests the agent can run so it verifies work instead of guessing.',
      },
    ],
    gotchas: [
      { title: 'A timestamp at the top kills the cache', body: 'A single changing byte before the cache breakpoint - a date, request id, user name or reordered tool list - invalidates the whole cached prefix. Put volatile fields at the end or after the breakpoint.' },
      { title: 'Compaction without preserving decisions loses the thread', body: 'Summaries that keep only the last few messages drop constraints, file paths and decisions. Compact into structured notes (goal, done, pending, gotchas, next step) and verify the agent can resume from them.' },
      { title: 'The harness often gets blamed on the model', body: 'When an agent loops, stops early or ignores a failure, check the harness first: is the error visible, is the stop condition clear, is the tool output truncated confusingly, is context full of stale logs?' },
    ],
    productionReality:
      '**Typical failures:** token cost doubles because every request injects a timestamp at the top of the system prompt; a long agent session degrades because old tool outputs fill the window and crowd out the task; an agent loops on a failing test because the harness feeds back only "exit code 1" without stdout; a resumed run replays stale plans and redoes finished work. **How to diagnose:** log token usage split into cached and uncached input, per-category token counts, number of tool calls, step limits reached, and cache read/write tokens per request. On long runs, inspect the context before each model call and check that progress notes and git status are the source of truth. Compare success rate with and without compaction, offloading or self-check commands.',
    tradeoffs: [
      { option: 'More context vs disciplined budget', pros: 'More context can help recall; less context cuts cost, latency and distraction.', cons: 'Long contexts degrade retrieval of the middle, raise cost and slow TTFT; aggressive budgets can drop needed facts.', useWhen: 'Start with a budget; retrieve and compact deliberately, and only grow context when evals show missing information.' },
      { option: 'Caching-friendly layout vs dynamic per-request prompts', pros: 'Stable prefixes cut cost and latency substantially for repeated calls.', cons: 'Per-user personalisation early in the prompt forces cache misses and rework.', useWhen: 'High-volume workloads with shared instructions/tools/reference docs; put personalisation at the end.' },
      { option: 'Persistent single conversation vs durable artifacts + fresh context', pros: 'One thread is simple for short chats; artifacts scale to long-horizon work.', cons: 'Conversations accumulate stale clutter and summarisation drift.', useWhen: 'Short tasks can keep the thread; multi-step engineering work should rely on files, commits, tests and progress notes.' },
    ],
    qas: [
      { q: 'How do you structure a prompt to benefit from prompt caching?', a: 'Put the stable content first: system instructions, tool definitions, few-shot examples or shared reference documents, in a consistent order. Mark the end of the reusable block with a cache breakpoint. Put anything that changes per request - user state, timestamps, retrieved chunks, the current question - after it. Then verify cache-read tokens in the provider usage data; if they are zero, look for an early change like a timestamp, a user name or reordered tools.' },
      { q: 'A team says "just use a bigger context window". How do you respond?', a: 'A bigger window is useful but not free: cost grows with input tokens, time-to-first-token grows, and models still attend unevenly to long inputs - the middle can get lost. I would set an explicit budget per category, retrieve only relevant chunks, compact old turns, offload bulky tool output to files, and reserve space for output. Then measure with evals whether more context actually improves the task.' },
      { q: 'What is an agent harness, and why does it matter as much as the model?', a: 'The harness is everything around the model that turns it into an agent: the loop that alternates model and tool calls, the tool set, context management, permissions, state, stop limits and verification commands. The same model can fail or succeed on the same task depending on the harness, because failures are often about bad feedback, no stop condition, stale context or missing permissions. Improving tool errors, adding tests the agent can run, writing a progress file and enforcing limits often helps more than switching models.' },
      { q: 'How would you keep an agent useful across a task that exceeds one context window?', a: 'Do not rely on conversation history as storage. Keep durable artifacts as the source of truth: a progress file with goal, completed work, pending items, decisions and next step; git commits; tests and task lists. Each fresh run reads those files, picks one pending item, completes and verifies it, updates the notes and stops. Use sub-agents for focused subtasks so they return a condensed result instead of dumping intermediate context back.' },
      { q: 'What do you measure to know caching and context engineering are working?', a: 'Split input tokens into cache-read, cache-write and uncached tokens per request, along with total tokens by category (system, retrieved, history, tool output), cost and latency (especially time-to-first-token). Track task success and quality evals alongside so a cheaper context does not silently reduce quality. Inspect cache hit ratio over time and alert when a deploy causes cache reads to collapse.' },
    ],
    answerTails: [
      'In an interview, explain the mechanism (stable prefix hashing) and the adversarial detail: one changed byte near the start invalidates the whole cache.',
      'Tie the design to a measurable outcome: uncached input tokens, time-to-first-token, total cost per task and eval quality.',
      'The key framing is that the model proposes and the harness owns the loop, limits, permissions, context and verification.',
      'A concrete failure to mention: a long session degrades as stale tool output crowds out the task, so offload and compact deliberately.',
      'Durable artifacts - progress notes, commits and tests - beat conversation history as the source of truth across context windows.',
    ],
    topicTails: [
      'Make the budget and the cache breakpoint explicit in code, and log token usage so {topic} is visible in production.',
      'Check it with a concrete measurement: cached vs uncached tokens, prompt size by category, steps used or test pass rate.',
      'In an interview, explain the mechanism and the failure it prevents rather than just naming the technique.',
      'Keep the prompt prefix stable and versioned; if an experiment changes it, compare cost and latency as well as quality.',
      'Design for resumption: a fresh context with durable notes, git state and tests should be able to pick up where the last one stopped.',
      'Prefer the smallest structure that keeps behaviour predictable - fewer moving parts mean fewer hidden context costs.',
    ],
    topicGotchaTails: [
      'The subtle failure is silent: quality, cost or cache hit rate drifts without an error, so log and alert on these signals.',
      'Teams often optimise the model call and forget that a timestamp, a reordered tool list or a summary can wipe out the gain.',
      'Test resumption or failure paths explicitly - an agent that works only in the happy path is not reliable.',
    ],
    animations: [
      {
        title: 'The agent harness loop around the model',
        nodes: [
          { id: 'task', label: 'Task + progress file', sub: 'goal, done, next step', icon: 'doc' },
          { id: 'context', label: 'Context assembler', sub: 'budget, cache, compact', icon: 'queue' },
          { id: 'llm', label: 'Model', sub: 'proposes next action', icon: 'llm' },
          { id: 'guard', label: 'Harness checks', sub: 'schema, allowlist, approval', icon: 'shield' },
          { id: 'env', label: 'Tools & environment', sub: 'files, shell, APIs', icon: 'tool' },
          { id: 'verify', label: 'Feedback', sub: 'tests, linters, errors', icon: 'eye' },
        ],
        steps: [
          { from: 'task', to: 'context', label: 'Read durable state', detail: 'The harness loads the progress file, task list and git status, then assembles a prompt with a stable prefix and volatile state at the end.' },
          { from: 'context', to: 'llm', label: 'Fit the budget', detail: 'Each category is capped; old turns are compacted into notes and huge tool outputs are offloaded to files with short references.' },
          { from: 'llm', to: 'guard', label: 'Model proposes an action', detail: 'A tool call, an answer or a plan. Output is parsed and checked against schemas before anything executes.' },
          { from: 'guard', to: 'guard', label: 'Permission + approval', detail: 'Check the tool allowlist, scope arguments to the task and require human approval for destructive or irreversible actions.' },
          { from: 'guard', to: 'env', label: 'Execute inside limits', detail: 'The tool runs with step, time, token and cost limits. Errors return in a structured envelope the model can read.' },
          { from: 'env', to: 'verify', label: 'Run verification', detail: 'Tests, type checks and linters give the agent an objective signal instead of asking it to judge its own work.' },
          { from: 'verify', to: 'task', label: 'Record durable progress', detail: 'Update the progress file, commit working changes, then loop if the goal is not met and none of the stop conditions fired.' },
        ],
      },
    ],
    misconceptions: [
      { wrong: 'Prompt caching caches the model\'s answer, so the same question returns the same response.', right: 'Prompt caching reuses computation for an unchanged prompt prefix. The model still generates the response; a separate response/semantic cache stores answers.' },
      { wrong: 'A bigger context window removes the need for context management.', right: 'A larger window raises cost and latency, can dilute attention, and still fills up on long agent runs. Budgets, compaction, offloading and durable state stay necessary.' },
      { wrong: 'If an agent fails, switching to a stronger model is the first fix.', right: 'Many failures are harness problems: unclear stop conditions, unreadable errors, stale context or missing verification. Fix visibility, limits and feedback first, then consider the model.' },
    ],
    lab: {
      title: 'Measure cache savings and a budgeted context assembler',
      steps: [
        'Build a prompt with a large stable system block, tools and shared examples, then a volatile user turn and timestamp at the end. Send it twice and record cache write/read tokens or your provider\'s equivalent.',
        'Move one changing field (a timestamp or user name) before the breakpoint and re-measure. Quantify the cache cost of one early change.',
        'Write an assembler with budgets per category that compacts old turns into structured notes and offloads long tool outputs to files. Print token counts by category before each call.',
        'Simulate a long run with a progress file: after ten tool calls, discard the transcript and resume from progress notes and git status alone. Check whether you can finish the task.',
      ],
      stretch: [
        'Add a harness limit (max steps and tokens) and return a structured "stopped" result that explains what remains.',
        'Give an agent a failing test it can run itself and compare its completion rate with and without that feedback loop.',
      ],
    },
    video: {
      playlists: ['Agentic Coding using Claude Code', 'Agentic AI using LangGraph', 'Generative AI using LangChain'],
      keywords: ['context', 'memory', 'subagent', 'sub-agent', 'claude code', 'langgraph', 'langsmith', 'observability', 'streaming'],
    },
  },
};
