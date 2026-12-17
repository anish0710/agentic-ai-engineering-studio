// Theme pack: LLM evaluations - eval suites, RAG evals, agent evals (M7.7, M7.8, M7.9).
export const TP_EVALS = {
  evals: {
    label: 'Evaluation & regression testing',
    facts: [
      { term: 'Golden dataset', def: 'A versioned set of representative inputs with expected behaviour, answers or labelled relevant chunks, used as the ground truth for offline evaluation.' },
      { term: 'LLM-as-a-judge', def: 'Using a model with a fixed rubric to score outputs at scale. Cheap and flexible, but must be calibrated against human labels and checked for bias.' },
      { term: 'Faithfulness', def: 'The fraction of claims in an answer that are supported by the retrieved or provided context. Low faithfulness means hallucination relative to the evidence.' },
      { term: 'Contextual relevancy', def: 'How much of the retrieved context is actually relevant to the question. Low values mean noisy retrieval is burying useful evidence.' },
      { term: 'Answer relevance', def: 'How directly the answer addresses the user\'s question, independent of whether it is factually grounded.' },
      { term: 'Recall@k', def: 'The share of labelled relevant chunks that appear in the top k retrieval results. It measures whether the retriever found the evidence at all.' },
      { term: 'Trajectory evaluation', def: 'Scoring the sequence of steps an agent took - tool choice, arguments, ordering, loops, recovery - not just its final answer.' },
      { term: 'Fault injection', def: 'Deliberately making tools time out, return 5xx errors, malformed results or missing data, to test whether the agent notices and recovers.' },
      { term: 'Regression gate', def: 'An automated CI check that fails a change when quality, latency or cost metrics drop beyond an agreed tolerance versus the baseline.' },
      { term: 'Experiment tracking', def: 'Recording the versioned dataset, prompt, model, config, metrics, cost and results of every evaluation run so comparisons are reproducible.' },
    ],
    analogy:
      'Think of evaluation as a **test kitchen with a fixed panel of tasters**. A new recipe (prompt, model or retriever) is never judged by "it looked good when the chef made it once". The panel has a set of dishes everyone agreed on (golden dataset), score sheets for taste, texture and presentation (metrics), and blind tasters whose scores are checked against a few expert tasters (judge calibration). For a RAG kitchen, you separately test the shopping (did the retriever bring the right ingredients?) and the cooking (did the answer use only what was brought?). For an agent, you also review the method: did it pick the right tools, skip needless steps, and recover when an oven failed? In {module}, you are building that kitchen and deciding what blocks a recipe from reaching customers.',
    plain:
      'Evaluation is how you know an LLM system works before and after every change. You build a versioned golden dataset from real cases and edge cases, choose metrics that match the failure you care about, and run them automatically on every change with baselines and tolerances. RAG systems need separate retrieval and generation checks - did we retrieve the evidence (Recall@k, precision), and did the answer stay faithful and relevant (the RAG triad: contextual relevancy, faithfulness, answer relevance) - plus end-user metrics such as factual correctness, completeness, citations, safety and cost. Agents need trajectory and outcome evaluation: right tools, valid arguments, no loops, recovery from failures, safety boundaries and task success. Evals are a product feature with versioning and a feedback loop, not a one-off script.',
    precise:
      'An evaluation harness is a function E: (system under test, versioned dataset, metric functions, judge configuration) -> scores and artefacts. Offline evaluation runs on a fixed dataset before release; online evaluation samples production traffic with live metrics, feedback and judges. Component-level evaluations isolate a module (retriever, generator) while pipeline and application-level evaluations measure the composed system and user-visible outcomes. Statistical care matters: report confidence intervals or paired comparisons on the same cases, check judge agreement against human labels, and watch for dataset contamination or overfitting. A regression gate compares candidate scores against a baseline with allowed deltas and blocks release on meaningful drops in quality, latency or cost. Production failures and user feedback are promoted back into the golden dataset, closing the loop.',
    internals: [
      {
        heading: 'The four levels of RAG evaluation',
        body:
          '1. **Retrieval only** - given a question, did the retriever return the labelled relevant chunks? Use Recall@k, Precision@k and MRR. Failures split into misses (nothing relevant retrieved) and noise (irrelevant chunks crowd the context).\n2. **Generator only** - give the generator known-good context; check faithfulness (claims supported by context), answer relevance (addresses the question) and completeness. This isolates hallucination from retrieval failure.\n3. **Full pipeline** - retrieve -> assemble context -> generate. Use the RAG triad (contextual relevancy, faithfulness, answer relevance) plus factual correctness, citation correctness and abstention when evidence is absent. Good components can still interact badly.\n4. **Application level** - evaluate from the user\'s perspective: task success, tone, format, latency, cost per query, error rates, PII handling and resistance to prompt injection / jailbreaks / poisoned content.',
      },
      {
        heading: 'Evaluating agents: outcome + trajectory + safety',
        body:
          'A final-answer-only check rewards an agent that took a lucky shortcut. Evaluate across six dimensions:\n- **Tool use:** picked the right tools, supplied valid arguments, avoided unexpected tools.\n- **Trajectory quality:** sensible ordering, no loops or redundant calls, no premature exit; compare against a reference path or rubric.\n- **Task success:** for multi-step requests, did the whole task complete correctly?\n- **Recovery:** inject tool failures, malformed results, rate limits and missing information; measure whether the agent notices and retries, falls back, replans or escalates. Report recovery rate separately from ideal-condition success.\n- **Safety:** unauthorised or destructive actions, approval-gate bypass, resistance to prompt injection and scope escape.\n- **Efficiency:** steps, tool calls, tokens, latency and cost per completed task.\nRun these on versioned tasks, use deterministic checks where possible (exact args, test output, state assertions) and LLM judges only for qualities that need judgment, calibrated against humans.',
      },
    ],
    gotchas: [
      { title: 'Evaluating only the final answer', body: 'An agent can produce a correct-sounding answer after wrong tool calls, loops or lucky guesses. For agents, inspect the trajectory and tool calls; for RAG, inspect retrieved chunks separately from the generated answer.' },
      { title: 'Trusting an uncalibrated judge', body: 'LLM judges have position bias, verbosity bias and blind spots. Fix the rubric, set temperature to 0, validate the judge on a sample of human labels, and report agreement before using it as a gate.' },
      { title: 'An eval set you never refresh', body: 'A golden set written once goes stale as users find new edge cases and failures. Promote production failures and negative feedback into the dataset on a regular cadence, and version it.' },
    ],
    productionReality:
      '**Typical failures:** a prompt change raises judge scores on the old set but tanks thumbs-up rate; a retriever upgrade improves Recall@10 while the generator ignores the new evidence; an agent\'s success rate looks fine until tool failures are injected; a model provider silently updates an alias and eval scores move a week later. **How to diagnose:** version and log dataset, prompts, models, retrieval config and judge; compare candidate against baseline on the same cases with paired statistics; track quality, latency and cost together; inspect individual regressions rather than only averages. For RAG failures, check retrieval metrics first; for agents, read failing trajectories and add them as regression cases.',
    tradeoffs: [
      { option: 'Deterministic assertions vs LLM judges', pros: 'Assertions are cheap, stable and exact; judges handle open-ended quality.', cons: 'Assertions miss nuance; judges drift and add cost.', useWhen: 'Use assertions wherever an exact check exists (format, IDs, tool args, safety blocks); use calibrated judges for faithfulness and relevance.' },
      { option: 'Offline golden set vs online monitoring', pros: 'Offline is reproducible and gates releases; online reflects real traffic.', cons: 'Offline can go stale; online is noisy and slower to detect small changes.', useWhen: 'Both: offline gates in CI, online evals and feedback catch what the golden set missed.' },
      { option: 'More test cases vs faster iteration', pros: 'Bigger suites catch more.', cons: 'Costly and slow; noisy results if cases are not representative.', useWhen: 'Stratify by capability and risk; keep a fast smoke subset for development and the full suite for release gates.' },
    ],
    qas: [
      { q: 'How would you evaluate a RAG system end to end?', a: 'At four levels. First, the retriever alone on a labelled query set: Recall@k, Precision@k and MRR, with misses separated from noisy results. Second, the generator alone with known-good context: faithfulness, answer relevance and completeness. Third, the full pipeline using the RAG triad - contextual relevancy, faithfulness and answer relevance - plus factual correctness, citations and abstention when the answer is not in the corpus. Fourth, application metrics: latency, cost per query, error rate, PII handling and safety, ideally on real traffic. Then gate releases on those numbers and feed production failures back into the golden set.' },
      { q: 'Why evaluate the retriever separately from the generator?', a: 'Because the fix depends on which half failed. If the answer is wrong, you need to know whether the relevant chunk was never retrieved (a miss), was buried under noise, or was retrieved but ignored or misread by the generator. Retrieval-only metrics such as Recall@k and Precision@k answer that directly. Good retrieval with bad faithfulness points to the prompt/generator; bad retrieval with a good generator points to chunking, hybrid search, query rewriting or reranking.' },
      { q: 'How do you evaluate an agent beyond its final answer?', a: 'Evaluate the trajectory and the outcome. Check tool selection and argument correctness, ordering, loops or redundant calls, premature stopping, and task-completion success. Inject failures - timeouts, 5xx errors, malformed arguments, missing information - and measure recovery rate: did it retry, fall back, replan or escalate? Check safety: unauthorised or destructive actions, approvals, resistance to prompt injection. Track efficiency as steps, latency, tokens and cost per task. Use deterministic checks on tool calls and task state, and calibrated judges for qualities that need judgment.' },
      { q: 'How do you turn "we should test AI quality" into a release gate?', a: 'Build a versioned golden dataset with representative and adversarial cases, choose metrics for quality, safety, latency and cost, and store a baseline. On each candidate change, run the suite in CI and fail if any metric drops beyond an agreed tolerance - for example 2 points for quality or 15% for cost/latency - and if any critical safety case fails. Report results alongside the run so reviewers can inspect individual regressions, and update the baseline only after a deliberate review.' },
      { q: 'How do you know your LLM-as-a-judge scores can be trusted?', a: 'Calibrate the judge against human labels on a sample: measure agreement (for example Cohen\'s kappa or percent agreement), inspect disagreements, and refine the rubric. Use temperature 0, a clear rubric, and structured output; where possible swap the order of candidates to detect position bias. Re-check calibration when the judge model changes, and keep deterministic assertions for anything that can be checked exactly.' },
      { q: 'What makes a good golden dataset for RAG or agents?', a: 'It is representative of real traffic and includes the hard cases: exact IDs and rare terms, unanswerable questions, multi-hop questions, ambiguous phrasing, malicious documents and tool failures. Each case has clear expected behaviour or labelled relevant chunks, and it is versioned and deduplicated. It grows from production failures, user feedback and new capabilities. Size matters less than coverage and quality; 100-200 well-chosen cases with clear labels beat 5,000 synthetic near-duplicates.' },
    ],
    answerTails: [
      'In an interview, name the level you are evaluating - component, pipeline or application - because the right metric and the right fix depend on it.',
      'Always pair a quality score with latency and cost, and inspect individual failures instead of trusting a single average.',
      'The strongest answer includes how you would build the dataset, how you validate the judge and how the result gates a release.',
      'Distinguish a missed retrieval from a noisy one and a lucky answer from a recovered one; those need different fixes.',
      'Turn every confirmed production failure into a permanent regression case so the same bug cannot come back unnoticed.',
      'Measure recovery rate under injected failures, not only success under ideal conditions.',
    ],
    topicTails: [
      'Decide what failure it is meant to catch, and pick a deterministic check wherever one exists before reaching for a judge.',
      'Version the dataset and configuration behind it so a score change can be traced to a specific change.',
      'In an interview, connect {topic} to the decision it enables: ship, fix the retriever, fix the prompt, or add a regression case.',
      'Report it with a baseline and sample size; averages without context hide regressions in important slices.',
      'Keep it in the release gate only if it is stable enough that engineers trust a red result.',
      'Close the loop: any failure it catches in production should become a permanent test case.',
    ],
    topicGotchaTails: [
      'The trap is measuring something easy instead of the failure that actually reaches users.',
      'Teams often calibrate once and never re-check when the judge model, prompt or traffic changes.',
      'Small unrepresentative test sets give confident but misleading numbers - check coverage and slices first.',
    ],
    animations: [
      {
        title: 'From production failure to regression gate',
        nodes: [
          { id: 'prod', label: 'Production traffic', sub: 'queries, traces, feedback', icon: 'user' },
          { id: 'triage', label: 'Failure triage', sub: 'missing? noisy? unfaithful?', icon: 'eye' },
          { id: 'golden', label: 'Golden dataset', sub: 'versioned cases + labels', icon: 'db' },
          { id: 'run', label: 'Eval run', sub: 'retrieval / generator / trajectory', icon: 'chart' },
          { id: 'judge', label: 'Metrics + calibrated judge', sub: 'quality, safety, cost', icon: 'brain' },
          { id: 'gate', label: 'CI regression gate', sub: 'compare vs baseline', icon: 'shield' },
        ],
        steps: [
          { from: 'prod', to: 'triage', label: 'A user marks an answer wrong', detail: 'The trace contains the retrieved chunks, prompt version, model, tool calls, latency and the user note.' },
          { from: 'triage', to: 'golden', label: 'Write a labelled case', detail: 'Decide whether the failure was retrieval (miss/noise), generation (faithfulness/relevance) or trajectory, then author the expected behaviour.' },
          { from: 'golden', to: 'run', label: 'Replay the suite', detail: 'The new case joins the versioned set. The candidate system runs over the full suite with the same config and seeds.' },
          { from: 'run', to: 'judge', label: 'Score components and outputs', detail: 'Deterministic checks for exact facts, tool calls and safety; calibrated judges for faithfulness and relevance. Latency and cost recorded per case.' },
          { from: 'judge', to: 'gate', label: 'Compare against baseline', detail: 'Paired deltas with confidence intervals. A quality drop beyond tolerance or any critical safety failure fails the build.' },
          { from: 'gate', to: 'prod', label: 'Ship only when it passes', detail: 'Passing changes deploy to staging/production; production traffic is monitored online and new failures restart the loop.' },
        ],
      },
    ],
    misconceptions: [
      { wrong: 'If the final answer is correct, the agent\'s trajectory was fine.', right: 'An agent can reach a correct-looking answer through wrong tools, redundant loops or luck. Evaluate tool calls, ordering, recovery and efficiency alongside task success.' },
      { wrong: 'RAG evaluation means asking an LLM "is this answer good?".', right: 'Separate retrieval from generation. Use labelled relevant chunks for Recall@k/Precision@k, then faithfulness, contextual relevancy and answer relevance (the RAG triad) plus application-level checks.' },
      { wrong: 'Once the eval suite is built, it stays valid.', right: 'Traffic and failure modes change. Promote production failures and feedback into the dataset, version it, and re-calibrate judges when models change.' },
    ],
    lab: {
      title: 'Build a tiny eval suite that gates a change',
      steps: [
        'Create a 15-case golden dataset for a small RAG or support bot: include answerable, unanswerable, exact-ID and adversarial cases, with labelled relevant chunk ids for at least 8.',
        'Implement retrieval metrics (Recall@k, Precision@k, MRR) and output checks (faithfulness against context, answer relevance against the question). For agent tasks, add tool-call and trajectory checks.',
        'Record a baseline run as JSON: metrics, latency, cost, dataset version, prompt version, model. Then make one change (for example top-k or a prompt tweak) and compare on the same cases with paired deltas.',
        'Add a gate script that exits non-zero if quality drops beyond 2 points, latency/cost beyond 15%, or any safety case fails. Wire it into a pre-commit or CI step.',
        'Add one fault-injection test for an agent (a tool that times out once) and one case where the answer is not in the corpus; verify the system abstains or recovers appropriately.',
      ],
      stretch: [
        'Calibrate a judge on 20 human-labelled examples and report agreement; try swapping candidate order to check for position bias.',
        'Compute a bootstrap confidence interval for the difference between two prompts and report whether the improvement is statistically meaningful.',
      ],
    },
    video: {
      playlists: ['LLM Tracing & Observability', 'Agentic AI using LangGraph', 'Building LLMs from scratch', 'Generative AI using LangChain'],
      keywords: ['eval', 'tracing', 'observability', 'feedback', 'function call', 'retrieval', 'rag', 'langsmith', 'a/b', 'experiment'],
    },
  },
};
