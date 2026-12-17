export default {
  summary:
    'LangChain is one way to orchestrate LLM calls, not the standard. Survey the main alternatives: LlamaIndex (data/retrieval-first), graph and state-machine orchestration with LangGraph (branches, loops, persistent state), DSPy (declare input/output behaviour and let an optimizer write the prompts), and plain SDK code. Learn to compare them on speed, overhead, debuggability, portability, dependencies, state and control, and to pick the right one for an application.',
  difficulty: 'intermediate',
  estMinutes: 120,
  whyInterviewersAsk: [
    '"Why did you use LangChain?" is a near-certain follow-up on any project; a good answer compares alternatives honestly.',
    'LangGraph has become the default for stateful, looping LLM systems, so basic graph concepts (state, nodes, edges, checkpointers) are expected.',
    'Teams increasingly drop heavy frameworks for raw SDKs; interviewers want to see you can justify either choice.',
    'DSPy and LlamaIndex appear in job descriptions for RAG and prompt-optimisation work.',
  ],
  keyTerms: [
    { term: 'Orchestration framework', definition: 'A library that structures how LLM calls, tools, data and control flow fit together (LangChain, LlamaIndex, LangGraph, DSPy, Haystack, Semantic Kernel...).' },
    { term: 'LlamaIndex', definition: 'A framework centred on connecting LLMs to your data: loaders, indexes, retrievers, query engines, plus event-driven Workflows.' },
    { term: 'State machine / graph orchestration', definition: 'Modelling the app as nodes (steps) and edges (transitions) over a shared state object, which makes branches, loops and resumable execution explicit.' },
    { term: 'LangGraph', definition: 'LangChain\'s low-level graph runtime: `StateGraph` of nodes that read/update a typed state, conditional edges, cycles, checkpointers for persistence, streaming and human-in-the-loop interrupts.' },
    { term: 'Checkpointer', definition: 'LangGraph component that saves state after each step per `thread_id`, enabling memory, resume after failure and time travel.' },
    { term: 'DSPy', definition: 'A Stanford framework where you declare **signatures** (inputs → outputs) and **modules**; **optimizers** compile them into effective prompts / few-shot demos using a metric and examples.' },
    { term: 'Signature (DSPy)', definition: 'A typed declaration of what a step takes and returns, e.g. `ticket: str -> category: Literal[...]`, instead of a hand-written prompt.' },
    { term: 'Abstraction overhead', definition: 'The cost of a framework layer: learning curve, deeper stack traces, hidden prompts, version churn and extra dependencies.' },
  ],
  concept: {
    analogy:
      'Think of **ways to get around a city**. Walking (raw SDK) needs no ticket and goes anywhere but you do all the work. A bus network (LangChain) has many ready routes and connections. A specialised airport shuttle (LlamaIndex) is superb at one job: getting your data to the model. A metro map with junctions, loops and stations where you can pause and resume (LangGraph) suits complex journeys. A self-driving taxi where you state the destination and it learns the best route (DSPy) is declarative. No single option is "the" transport; you pick per trip.',
    plain:
      'All these tools end up making the same HTTP calls to the same models. They differ in **what they make easy**. LangChain gives many integrations and a composition syntax. LlamaIndex makes ingesting and querying your documents easy. LangGraph makes complicated flows with loops, memory and pauses easy and explicit. DSPy makes it easy to stop hand-tuning prompts and instead optimise them against examples. Raw SDK code makes everything visible and keeps dependencies minimal. You choose based on what your app actually needs.',
    precise:
      'Orchestration approaches differ along several axes: **abstraction level** (raw HTTP/SDK → composition primitives → graph runtime → declarative compilation), **primary concern** (integrations, data/retrieval, control flow and state, prompt optimisation), **state model** (implicit dict threading vs explicit typed state with reducers and persistence), **execution model** (DAG pipelines vs cyclic graphs vs event-driven workflows), and **ecosystem coupling**. LangGraph models applications as a Pregel-style graph: nodes are functions `state → partial state update`, edges (static or conditional) choose the next node, and a checkpointer persists state per thread. DSPy treats prompts as learnable parameters of a program, optimised (e.g. `BootstrapFewShot`, `MIPROv2`) against a metric.',
    internals: [
      {
        heading: '1. The landscape at a glance',
        body:
          '| Approach | Core idea | Strongest at | Watch out for |\n|---|---|---|---|\n| **Raw SDK + your code** | Plain functions, asyncio, Pydantic | Control, transparency, minimal deps | You build retries, tracing, integrations |\n| **LangChain** | Runnables composed with the pipe operator; huge integration catalogue | Fast prototyping, swapping providers, LangSmith tracing | Abstraction depth, frequent API changes |\n| **LlamaIndex** | Documents → nodes → indexes → retrievers → query engines; event-driven Workflows | RAG and data-heavy apps, many loaders and index types | Less natural for non-retrieval flows |\n| **LangGraph** | Typed state + nodes + conditional edges + checkpointer | Branches, loops, persistence, HITL, agents | More boilerplate for simple chains |\n| **DSPy** | Signatures + modules + optimizers | Systematic prompt optimisation with a metric | Needs labelled examples and a metric; less direct prompt control |\n| Others | Haystack (pipelines), Semantic Kernel (.NET/enterprise), PydanticAI (typed agents), OpenAI Agents SDK, CrewAI | Specific ecosystems | Smaller communities, overlap |',
      },
      {
        heading: '2. Why graphs and state machines',
        body:
          'A LangChain sequence is a DAG: data flows forward once. Real apps often need:\n\n- **Loops**: write → grade → revise until good (bounded).\n- **Branches** that rejoin.\n- **Persistent state** across turns and process restarts (resume a long job, multi-session chat).\n- **Pauses** for human approval and later resumption.\n\nA state machine makes these explicit. Every node returns a **partial state update**; reducers merge updates (e.g. append to `messages`); a **checkpointer** saves state after each super-step keyed by `thread_id`. Debugging becomes "which node ran with which state", and you can replay or fork from any checkpoint.',
      },
      {
        heading: '3. DSPy: programming, not prompting',
        body:
          'Instead of editing a prompt string, you write:\n\n```python\nclass Route(dspy.Signature):\n    """Classify a support ticket."""\n    ticket: str = dspy.InputField()\n    category: Literal["billing", "technical", "general"] = dspy.OutputField()\n```\n\nDSPy turns this into a prompt for whatever LM is configured. An **optimizer** then runs the program on training examples, keeps traces that score well on your metric, and bakes them in as few-shot demos or improved instructions. Swap the model and **re-compile** instead of re-tuning prompts by hand. The price: you need a metric and examples, and the generated prompts are less hand-crafted.',
      },
      {
        heading: '4. Comparison axes interviewers care about',
        body:
          '| Axis | Raw SDK | LangChain | LlamaIndex | LangGraph | DSPy |\n|---|---|---|---|---|---|\n| Dev speed (first demo) | Medium | **Fast** | **Fast** for RAG | Medium | Medium |\n| Abstraction overhead | **None** | High | High | Medium | Medium–high |\n| Debugging | **Easiest** (your code) | Needs tracing | Needs tracing | Good (state per node, LangSmith) | Inspect history / compiled prompts |\n| Portability across providers | Manual | **High** | High | High | High |\n| Dependency weight | **Minimal** | Many packages | Many packages | Moderate | Moderate |\n| State management | DIY | Implicit dict | Workflow context | **Explicit + persistent** | Module attributes |\n| Control over prompts/flow | **Total** | High | Medium | **High (flow)** | Lower (prompts) |',
      },
    ],
  },
  animations: [
    {
      title: 'A LangGraph state machine with a bounded revise loop',
      nodes: [
        { id: 'start', label: 'START', sub: 'input state', icon: 'user' },
        { id: 'write', label: 'write node', sub: 'LLM drafts', icon: 'llm' },
        { id: 'grade', label: 'grade node', sub: 'LLM scores 1–10', icon: 'llm' },
        { id: 'router', label: 'conditional edge', sub: 'route(state)', icon: 'code' },
        { id: 'ckpt', label: 'Checkpointer', sub: 'state per thread_id', icon: 'db' },
        { id: 'end', label: 'END', icon: 'doc' },
      ],
      steps: [
        { from: 'start', to: 'write', label: '{topic, iterations: 0}', detail: 'invoke() starts at START with the initial state for thread "t1".' },
        { from: 'write', to: 'ckpt', label: 'update {draft, iterations: 1}', detail: 'Nodes return partial updates; LangGraph merges them into state and checkpoints after the step.' },
        { from: 'write', to: 'grade', label: 'static edge', detail: 'write → grade always.' },
        { from: 'grade', to: 'router', label: 'update {score: 6}', detail: 'The grader returns a structured score that is merged into state.' },
        { from: 'router', to: 'write', label: 'score < 8 and iterations < 3 → "revise"', detail: 'A plain Python function inspects state and names the next node. This cycle is what a linear chain cannot express cleanly.' },
        { from: 'router', to: 'end', label: 'score ≥ 8 or iterations = 3 → END', detail: 'The iteration cap guarantees termination.' },
        { from: 'ckpt', to: 'start', label: 'Resume / inspect later', detail: 'With the same thread_id you can read state history, resume after a crash, or continue the conversation.' },
      ],
    },
    {
      title: 'DSPy: compile a program instead of hand-writing prompts',
      nodes: [
        { id: 'sig', label: 'Signature', sub: 'ticket → category', icon: 'code' },
        { id: 'mod', label: 'Module', sub: 'dspy.Predict', icon: 'brain' },
        { id: 'opt', label: 'Optimizer', sub: 'BootstrapFewShot', icon: 'chart' },
        { id: 'lm', label: 'LM', sub: 'any provider', icon: 'llm' },
        { id: 'prog', label: 'Compiled program', sub: 'saved JSON', icon: 'doc' },
      ],
      steps: [
        { from: 'sig', to: 'mod', label: 'Declare I/O', detail: 'You describe the behaviour (typed inputs and outputs, short docstring), not the prompt text.' },
        { from: 'mod', to: 'lm', label: 'Adapter builds the prompt', detail: 'DSPy formats a prompt from the signature and parses the typed output.' },
        { from: 'opt', to: 'mod', label: 'Run on trainset', detail: 'The optimizer executes the program on labelled examples and scores each with your metric.' },
        { from: 'opt', to: 'opt', label: 'Keep winning demos', detail: 'Successful traces become few-shot demonstrations (MIPROv2 also proposes better instructions).' },
        { from: 'opt', to: 'prog', label: 'compile() → save()', detail: 'The optimised program is saved; change the LM later and simply re-compile.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'LangGraph: typed state, conditional edge, loop and checkpointer',
      language: 'python',
      code: `# uv add langgraph langchain langchain-openai
from typing import TypedDict

from langchain.chat_models import init_chat_model
from langgraph.checkpoint.memory import InMemorySaver
from langgraph.graph import END, START, StateGraph
from pydantic import BaseModel, Field

llm = init_chat_model("openai:gpt-4.1-mini", temperature=0)


class Grade(BaseModel):
    score: int = Field(ge=1, le=10)
    feedback: str


class State(TypedDict, total=False):
    topic: str
    draft: str
    score: int
    feedback: str
    iterations: int


def write(state: State) -> State:
    prompt = f"Write a 2-sentence product tagline about {state['topic']}."
    if state.get("feedback"):
        prompt += f"\\nImprove it using this feedback: {state['feedback']}\\nPrevious: {state['draft']}"
    return {"draft": llm.invoke(prompt).content, "iterations": state.get("iterations", 0) + 1}


def grade(state: State) -> State:
    g = llm.with_structured_output(Grade).invoke(f"Score this tagline 1-10 and give feedback:\\n{state['draft']}")
    return {"score": g.score, "feedback": g.feedback}


def route(state: State) -> str:
    return "done" if state["score"] >= 8 or state["iterations"] >= 3 else "revise"


builder = StateGraph(State)
builder.add_node("write", write)
builder.add_node("grade", grade)
builder.add_edge(START, "write")
builder.add_edge("write", "grade")
builder.add_conditional_edges("grade", route, {"revise": "write", "done": END})
graph = builder.compile(checkpointer=InMemorySaver())

cfg = {"configurable": {"thread_id": "tagline-1"}}
final = graph.invoke({"topic": "a reusable water bottle"}, cfg)
print(final["iterations"], final["score"], final["draft"])

for snap in graph.get_state_history(cfg):   # every checkpoint, newest first
    print(snap.next, snap.values.get("score"))`,
      explanation:
        'The loop (`grade → write`) and its exit condition are **explicit** in the graph, not buried in a while-loop. Each node returns only the keys it changes. The checkpointer stores state after every step under `thread_id`, so you can inspect history, resume, or continue later. Swap `InMemorySaver` for the SQLite/Postgres savers in production.',
      output: "2 8 Stay hydrated, stay sustainable. One bottle, endless refills.\n() 8\n('grade',) 6\n...",
    },
    {
      title: 'LlamaIndex: data-first RAG in a few lines, plus an event-driven Workflow',
      language: 'python',
      code: `# uv add llama-index        (includes the OpenAI LLM + embeddings integrations)
# mkdir data && put a few .txt/.pdf files in it
import asyncio

from llama_index.core import Settings, SimpleDirectoryReader, VectorStoreIndex
from llama_index.core.workflow import Event, StartEvent, StopEvent, Workflow, step
from llama_index.llms.openai import OpenAI

Settings.llm = OpenAI(model="gpt-4.1-mini")

# 1) LlamaIndex's home turf: load -> chunk -> embed -> index -> query
docs = SimpleDirectoryReader("data").load_data()
index = VectorStoreIndex.from_documents(docs)
query_engine = index.as_query_engine(similarity_top_k=3)
print(query_engine.query("What is our refund policy?"))


# 2) Workflows: steps connected by typed events (no RAG required)
class Draft(Event):
    text: str


class TaglineFlow(Workflow):
    @step
    async def write(self, ev: StartEvent) -> Draft:
        resp = await Settings.llm.acomplete(f"Write a tagline about {ev.topic}")
        return Draft(text=str(resp))

    @step
    async def polish(self, ev: Draft) -> StopEvent:
        resp = await Settings.llm.acomplete(f"Make this punchier, max 8 words: {ev.text}")
        return StopEvent(result=str(resp))


print(asyncio.run(TaglineFlow(timeout=60).run(topic="reusable bottles")))`,
      explanation:
        'LlamaIndex\'s emphasis is **your data**: readers for hundreds of sources, node parsers, many index types, retrievers and query engines with sensible defaults. Its **Workflows** route by event type: a step runs when an event it accepts is emitted, which is a different (event-driven) take on orchestration than LangChain\'s pipe or LangGraph\'s edges.',
      output: 'Refunds are available within 30 days of purchase with a receipt...\n"Refill. Reuse. Repeat."',
    },
    {
      title: 'DSPy: declare a signature, then optimise it with examples',
      language: 'python',
      code: `# uv add dspy
from typing import Literal

import dspy

dspy.configure(lm=dspy.LM("openai/gpt-4.1-mini"))


class RouteTicket(dspy.Signature):
    """Classify a customer support ticket."""

    ticket: str = dspy.InputField()
    category: Literal["billing", "technical", "general"] = dspy.OutputField()


classify = dspy.Predict(RouteTicket)        # or dspy.ChainOfThought(RouteTicket)
print(classify(ticket="I was charged twice this month").category)

trainset = [
    dspy.Example(ticket="Card declined at checkout", category="billing").with_inputs("ticket"),
    dspy.Example(ticket="App crashes when I upload a photo", category="technical").with_inputs("ticket"),
    dspy.Example(ticket="Do you have an office in Berlin?", category="general").with_inputs("ticket"),
    dspy.Example(ticket="Refund still not received", category="billing").with_inputs("ticket"),
    dspy.Example(ticket="Password reset email never arrives", category="technical").with_inputs("ticket"),
]


def exact_match(example, pred, trace=None) -> bool:
    return example.category == pred.category


optimizer = dspy.BootstrapFewShot(metric=exact_match, max_bootstrapped_demos=4)
compiled = optimizer.compile(classify, trainset=trainset)
compiled.save("route_ticket.json")

evaluate = dspy.Evaluate(devset=trainset, metric=exact_match, display_progress=False)
print(evaluate(compiled))
dspy.inspect_history(n=1)   # see the prompt DSPy actually sent`,
      explanation:
        'You never wrote a prompt. The signature declares the contract; `Predict` builds the prompt and parses a typed `Literal` output; `BootstrapFewShot` collects demos that pass the metric. Use a real dev set separate from the train set; with dozens of examples, `dspy.MIPROv2(metric=..., auto="light")` also optimises the instructions. `inspect_history` keeps it debuggable.',
      output: 'billing\nAverage Metric: 5 / 5 (100.0%)\n[prompt with system instructions, few-shot demos and the new ticket]',
    },
  ],
  gotchas: [
    { title: 'Framework by default', body: 'Reaching for a framework for a two-call script adds dependencies and indirection with no benefit. Start from the requirements (state? loops? RAG? optimisation?) and pick the lightest tool that covers them.' },
    { title: 'Mixing frameworks carelessly', body: 'LlamaIndex retrieval inside LangGraph nodes is fine; three frameworks each wrapping the same model client, with their own retries and tracing, is not. Keep clear boundaries and one owner for retries/tracing.' },
    { title: 'Version churn', body: 'LangChain v1, LlamaIndex and DSPy 2.x/3.x all changed APIs significantly in 2024–25. Pin versions, read migration guides, and be suspicious of old tutorials (e.g. `LLMChain`, `ServiceContext`, `dspy.OpenAI`).' },
    { title: 'Unbounded graph loops', body: 'LangGraph cycles need an explicit exit condition (and the runtime\'s `recursion_limit` as a safety net). Hitting `GraphRecursionError` means your router never routed to END.' },
    { title: 'DSPy without a metric', body: 'Without a trustworthy metric and representative examples, an optimizer can overfit or optimise the wrong thing. Build the eval first.' },
  ],
  productionReality:
    '**Typical failures:** a framework upgrade silently changes default prompts or parsing; deep stack traces through framework internals slow incident response; a graph loops until the recursion limit under unexpected inputs; in-memory checkpointers lose state on restart; a DSPy program compiled for one model degrades when the model is swapped without re-compiling.\n\n**How to diagnose:** pin and upgrade deliberately behind eval runs; trace every node (LangSmith/Phoenix); log node transitions and iteration counts; use persistent checkpointers (Postgres/SQLite) in production; keep the compiled DSPy artifact versioned with the model name it was compiled for.',
  tradeoffs: [
    { option: 'Raw SDK + custom layer', pros: 'Max control, minimal deps, easiest debugging', cons: 'You build integrations, retries, tracing, state', useWhen: 'Small/medium apps, strict performance or compliance, experienced team' },
    { option: 'LangChain', pros: 'Integrations, provider swapping, LCEL, LangSmith', cons: 'Abstraction overhead, churn', useWhen: 'Prototypes and integration-heavy pipelines' },
    { option: 'LlamaIndex', pros: 'Best-in-class data loading, indexing and query engines', cons: 'Less suited to general control flow', useWhen: 'RAG / document-heavy applications' },
    { option: 'LangGraph', pros: 'Explicit state, loops, persistence, HITL, streaming', cons: 'More code for simple chains', useWhen: 'Stateful multi-step flows and agents' },
    { option: 'DSPy', pros: 'Metric-driven prompt optimisation, model-portable programs', cons: 'Needs data + metric; less prompt-level control', useWhen: 'Well-defined tasks with measurable quality' },
  ],
  interview: [
    { level: 'basic', q: 'Why might a team not use LangChain?', a: 'For simple apps, the abstraction can cost more than it saves: deeper stack traces, hidden default prompts, many dependencies and API churn. Raw SDKs plus Pydantic and asyncio are often clearer. Teams that need very tight control of latency, prompts or security reviews often prefer a thin custom layer. LangChain shines when you need many integrations, provider swapping and built-in tracing.' },
    { level: 'basic', q: 'How does LlamaIndex differ from LangChain?', a: 'LlamaIndex is data-first: its core abstractions are documents, nodes, indexes, retrievers and query engines, with strong defaults for ingestion and retrieval. LangChain is composition-first: runnables chained with LCEL over a huge integration catalogue. Both overlap now (LangChain does RAG, LlamaIndex has agents and Workflows), but their centres of gravity differ.' },
    { level: 'intermediate', q: 'What problems does graph/state-machine orchestration solve?', a: 'Cycles (revise loops, agent loops), branches that rejoin, explicit shared state with merge rules, persistence across steps and sessions, resuming after failures, human-in-the-loop pauses and step-level streaming. In a linear chain these become ad-hoc while-loops and global dicts; in a graph they are explicit, inspectable and checkpointed.' },
    { level: 'intermediate', q: 'Explain LangGraph\'s core concepts.', a: 'A **State** schema (TypedDict or Pydantic, optionally with reducers such as appending messages); **nodes**, functions that take state and return a partial update; **edges**, static or conditional (a function returning the next node name), with START and END; `compile()` with an optional **checkpointer** that persists state after each step per `thread_id`. You get `invoke`, `stream` (values/updates/messages), interrupts for human approval and state history.' },
    { level: 'intermediate', q: 'What is DSPy and when would you use it?', a: 'DSPy lets you declare **signatures** (typed inputs/outputs) and compose **modules** like `Predict` and `ChainOfThought`; **optimizers** such as BootstrapFewShot or MIPROv2 then compile the program against a metric and examples into effective prompts and demos. I would use it for well-defined tasks with measurable quality (classification, extraction, RAG answer quality) where I want systematic optimisation and easy model swaps rather than hand-tuning prompts.' },
    { level: 'intermediate', q: 'Compare frameworks on debugging.', a: 'Raw SDK code is easiest: your own functions, short stack traces. LangChain and LlamaIndex need tracing (LangSmith, Phoenix) to see the actual prompts and calls. LangGraph is good because state is explicit per node and you can inspect checkpoints and replay. DSPy prompts are generated, so you rely on `inspect_history` and saved compiled programs.' },
    { level: 'advanced', q: 'You are building a document Q&A bot with a multi-turn conversation, an approval step for sending emails, and long-running research tasks. Which stack?', a: 'LangGraph for the control flow: persistent conversation state per thread, an interrupt before the send-email tool for human approval, and checkpointing so long tasks can resume. LlamaIndex or LangChain retrievers (or my own pgvector code) inside a retrieval node. Raw SDK or LangChain chat models for calls. LangSmith or Phoenix for tracing. I would avoid adding DSPy until there is an eval set worth optimising against.' },
    { level: 'advanced', q: 'When would you write a custom orchestration layer instead of using any framework?', a: 'When flows are simple or very specific, performance and dependency footprint matter, the team wants every prompt and retry visible in code review, compliance requires auditing all third-party code, or framework abstractions keep fighting the design. A custom layer is typically: typed step functions, a small retry/timeout helper, a tool registry with Pydantic schemas, OpenTelemetry spans and a state dataclass. It should stay thin and well-tested.' },
    { level: 'advanced', q: 'Your LangGraph app throws GraphRecursionError in production. What happened and how do you fix it?', a: 'The graph exceeded `recursion_limit` (default 25 super-steps), so a cycle never reached END, often because a router\'s condition can never be satisfied for some inputs (score never ≥ threshold, tool keeps failing). Fix with an explicit iteration counter in state and a guaranteed exit branch, inspect the checkpoint history for the failing thread to see the state loop, and add that input to tests.' },
  ],
  quiz: [
    { q: 'Which framework\'s core abstractions are documents, indexes, retrievers and query engines?', options: ['DSPy', 'LangGraph', 'LlamaIndex', 'Raw SDK'], answer: 2, explain: 'LlamaIndex is data/retrieval-first.' },
    { q: 'In LangGraph, what does a node return?', options: ['A partial update to the shared state', 'The next node\'s name', 'A prompt string', 'A new graph'], answer: 0, explain: 'Nodes return state updates; edges (or conditional edge functions) decide the next node.' },
    { q: 'What enables resuming a LangGraph run and keeping conversation memory?', options: ['RunnableParallel', 'A checkpointer keyed by thread_id', 'A vector store', 'Higher recursion_limit'], answer: 1, explain: 'Checkpointers persist state after each step per thread.' },
    { q: 'In DSPy, what does an optimizer need?', options: ['A GPU', 'A LangGraph graph', 'Only a system prompt', 'A metric and examples'], answer: 3, explain: 'Optimizers evaluate candidate prompts/demos against your metric on training examples.' },
    { q: 'Which is the strongest argument for raw SDK code over a framework?', options: ['More built-in integrations', 'Automatic prompt optimisation', 'Maximum control and transparency with minimal dependencies', 'Built-in persistence'], answer: 2, explain: 'You trade convenience for control, simplicity and debuggability.' },
    { q: 'A flow needs a bounded revise loop and a human-approval pause. Best fit?', options: ['A single LCEL sequence', 'LangGraph', 'A Batch API job', 'A vector index'], answer: 1, explain: 'Cycles, interrupts and persistence are exactly what graph orchestration provides.' },
  ],
  cheatsheet: [
    { k: 'Same calls underneath', v: 'every framework ends in the same provider API requests' },
    { k: 'LangChain', v: 'runnables + LCEL + integrations; fast prototyping' },
    { k: 'LlamaIndex', v: 'Reader → Index → Retriever → QueryEngine; Workflows = event-driven steps' },
    { k: 'LangGraph', v: 'StateGraph(State) · add_node · add_edge · add_conditional_edges · compile(checkpointer)' },
    { k: 'LangGraph run', v: 'graph.invoke(state, {"configurable": {"thread_id": "t1"}})' },
    { k: 'Loops', v: 'iteration counter in state + exit branch; recursion_limit is the safety net' },
    { k: 'DSPy', v: 'Signature → Predict/ChainOfThought → optimizer.compile(prog, trainset)' },
    { k: 'DSPy setup', v: 'dspy.configure(lm=dspy.LM("openai/gpt-4.1-mini"))' },
    { k: 'Raw SDK', v: 'max control, min deps; you own retries, tracing, state' },
    { k: 'Compare on', v: 'speed · overhead · debugging · portability · deps · state · control' },
    { k: 'Rule', v: 'lightest tool that covers state, loops, data and optimisation needs' },
  ],
  commonWrongAnswers: [
    { wrong: '"LangGraph replaces LangChain."', right: 'LangGraph is the orchestration runtime; LangChain components (models, tools, retrievers) are commonly used inside its nodes.' },
    { wrong: '"DSPy is a prompt template library."', right: 'It is declarative: you specify behaviour and metrics, and optimizers generate the prompts/demos.' },
    { wrong: '"Using a framework is always more production-ready."', right: 'Production readiness comes from retries, tracing, tests and evals, which can be built with or without a framework.' },
  ],
  topicNotes: {
    'LangChain is one approach among many':
      'LangChain is popular because of its integrations and composition syntax, but it is not a standard; under the hood it calls the same provider APIs you can call directly. Alternatives optimise for different things: data (LlamaIndex), control flow and state (LangGraph), prompt optimisation (DSPy) or simplicity (raw SDK). Be ready to justify the choice in interviews.',
    'LlamaIndex':
      'LlamaIndex is data-first: readers load sources, node parsers chunk them, indexes (vector, summary, keyword, property graph) store them, and retrievers/query engines answer questions with sensible defaults. It also offers event-driven **Workflows** for orchestration.\n\n```python\nindex = VectorStoreIndex.from_documents(SimpleDirectoryReader("data").load_data())\nprint(index.as_query_engine().query("What is the refund policy?"))\n```',
    'Graph & state-machine orchestration':
      'Model the app as nodes (steps) and edges (transitions) over a shared, typed state. This makes branches, loops, persistence, resumption and human-in-the-loop pauses explicit and inspectable, which linear chains handle poorly. Always design an exit condition for every cycle.',
    'LangGraph':
      'LangGraph builds a `StateGraph` of nodes that return partial state updates, connected by static and conditional edges from `START` to `END`. `compile(checkpointer=...)` persists state per `thread_id` for memory, resume and time travel; it also supports streaming and interrupts for approvals. It is the foundation for LangChain\'s agents (Level 4).',
    'DSPy':
      'In DSPy you declare **signatures** (typed inputs → outputs) and compose **modules** (`Predict`, `ChainOfThought`, `ReAct`); **optimizers** (`BootstrapFewShot`, `MIPROv2`) compile them against a metric and examples into effective prompts and demos. You specify behaviour, not prompt text, and re-compile when you change models.',
    'Comparing orchestration approaches':
      'Compare on development speed, abstraction overhead, debugging, portability across providers, dependency complexity, state management and control. Raw SDK wins on control and debuggability; LangChain on speed and integrations; LlamaIndex on data tooling; LangGraph on state and complex flow; DSPy on systematic optimisation.',
    'Choosing one for your application':
      'Start from requirements: simple calls → raw SDK; many integrations or quick prototype → LangChain; retrieval-heavy → LlamaIndex; loops, persistence, approvals → LangGraph; measurable task you want to optimise → DSPy; strict control or compliance → thin custom layer. Mixing is fine (e.g. LlamaIndex retriever inside a LangGraph node) if retries and tracing have one owner.',
  },
  videos: [
    { id: '31qyMKNB2RA', topic: 'Comparing orchestration approaches', note: 'LangChain vs LangGraph: what each is for.' },
    { id: 'D5KhiCDM9XQ', topic: 'LangGraph', note: 'Core concepts: state, nodes, edges, graphs.' },
    { id: 'yC36gN-rqjo', topic: 'LangGraph', note: 'Introduction to the LangGraph playlist.' },
    { id: '7CbSqrovcsE', topic: 'Graph & state-machine orchestration', note: 'Iterative (looping) workflows in a graph.' },
    { id: '_IPP7_Bi8uA', topic: 'Graph & state-machine orchestration', note: 'Persistence and time travel with checkpointers.' },
    { id: 'UoVEzr0igOc', topic: 'LangChain is one approach among many', note: 'Overview of the wider LangChain ecosystem and where each piece fits.' },
  ],
  practice: {
    title: 'One task, four implementations',
    steps: [
      'Task: classify a ticket, draft a reply, grade it, and revise at most twice.',
      'Implement it with the raw SDK (functions + a while loop with a cap).',
      'Implement it in LangGraph with a conditional edge and a checkpointer; inspect `get_state_history`.',
      'Implement the classifier in DSPy and optimise it on 20 labelled tickets; compare accuracy with your hand-written prompt.',
      'Write a comparison table (lines of code, dependencies, debugging experience, latency) and a one-paragraph recommendation.',
    ],
    stretch: ['Add a LlamaIndex retriever over a small FAQ folder inside the LangGraph draft node.', 'Add a human-approval interrupt before the reply is "sent".'],
  },
};
