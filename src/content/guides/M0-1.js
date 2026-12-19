export default {
  summary:
    "A zero-to-practical Python track for AI engineering: core types and control flow, OOP, functional tools, files and tabular data, concurrency, NumPy, pandas and a first PyTorch training loop.",
  difficulty: 'beginner',
  estMinutes: 900,
  whyInterviewersAsk: [
    'Python is the lingua franca of AI tooling (OpenAI/Anthropic SDKs, LangChain, FastAPI, PyTorch), so coding rounds are almost always in Python.',
    'Mutable default arguments, shallow copies and late-binding closures are classic screening questions that reveal whether you really understand references.',
    'LLM apps are I/O-bound: knowing when async beats threads (and when neither helps) is asked in nearly every AI backend interview.',
    'Interviewers want to see typed, tested, packaged code, not a 600-line notebook.',
  ],
  keyTerms: [
    { term: 'Mutable / immutable', definition: 'Mutable objects such as lists and dictionaries change in place; immutable values such as numbers and strings do not.' },
    { term: 'Dictionary', definition: 'A hash-based mapping from unique keys to values, useful for configuration, API records and counting.' },
    { term: 'Iterator', definition: 'An object that provides values one at a time through next(), often without storing the entire sequence.' },
    { term: 'Generator', definition: 'A function using yield to produce a lazy, single-use stream while retaining its execution state.' },
    { term: 'Decorator', definition: 'A callable that wraps another function to add behavior while preserving a clean call site.' },
    { term: 'MRO', definition: 'The method resolution order Python follows when a class inherits from multiple bases.' },
    { term: 'Coroutine', definition: 'The suspended computation created by calling an async function; await lets it resume after asynchronous work.' },
    { term: 'Event loop', definition: 'The asyncio scheduler that switches among coroutines while they wait for I/O.' },
    { term: 'GIL', definition: 'A lock in standard CPython builds that limits simultaneous execution of Python bytecode across threads.' },
    { term: 'Tensor', definition: 'An n-dimensional numeric array used by PyTorch, with optional automatic gradient tracking.' },
  ],
  concept: {
    analogy:
      'Think of a professional kitchen. **Functions** are recipes, **classes** are stations (grill, pastry) that hold their own tools and state, **modules/packages** are the kitchen layout, **type hints** are the labels on every container, **tests** are the chef tasting each dish before it leaves, and **async** is one cook watching five pots at once instead of standing in front of one pot until it boils. **uv** is the supplier contract that guarantees the same ingredients arrive every day.',
    plain:
      'Python lets you write something that "works" very quickly. Engineering Python means writing code that keeps working when someone else changes it: small functions with clear inputs and outputs, data validated at the boundaries, explicit dependencies, and tests that tell you the moment something breaks. For AI work in particular, most time is spent **waiting on networks** (LLM APIs, vector DBs), so concurrency with `asyncio` is a core skill, not an advanced one.',
    precise:
      'CPython is a dynamically typed, garbage-collected (reference counting + cyclic GC) interpreter. **Every name is a reference to an object**; assignment never copies. The GIL lets only one thread execute Python bytecode at a time (free-threaded builds exist from 3.13 but are not yet the default), so CPU-bound work scales with processes, while I/O-bound work scales with threads or, more cheaply, with `asyncio` coroutines cooperatively scheduled on an event loop. Type hints (PEP 484+) are erased at runtime unless a library like Pydantic reads them via introspection.',
    internals: [
      {
        heading: '1. Names point at objects',
        body:
          '```python\na = [1, 2]\nb = a          # same list, two names\nb.append(3)\nprint(a)       # [1, 2, 3]\nprint(a is b)  # True\n\nc = a.copy()   # shallow copy: new outer list, same inner objects\nimport copy\nd = copy.deepcopy([[1], [2]])  # recursively copied\n```\n\nFunction arguments are passed by **object reference** ("call by sharing"): the function can mutate a list you pass in, but rebinding the parameter name does nothing to the caller.',
      },
      {
        heading: '2. Picking a data structure',
        body:
          '| Need | Use | Lookup cost |\n|---|---|---|\n| Ordered, changeable sequence | `list` | index O(1), search O(n) |\n| Fixed record / dict key | `tuple` | O(1) index |\n| Membership / dedupe | `set` | `in` average O(1) |\n| Key → value | `dict` (insertion-ordered since 3.7) | average O(1) |\n| Queue from both ends | `collections.deque` | append/pop O(1) both ends |\n| Counting | `collections.Counter` | O(1) per update |\n| Huge / streaming data | generator | O(1) memory |',
      },
      {
        heading: '3. How async actually works',
        body:
          '`async def fetch()` returns a coroutine. `await` hands control back to the event loop *until the awaited I/O completes*. `asyncio.gather` / `TaskGroup` schedule many coroutines; while one waits for an HTTP response, the loop runs another. Total time ≈ the **slowest** call instead of the **sum** of all calls. The catch: one blocking call (`time.sleep`, `requests.get`, heavy CPU) freezes *every* coroutine on that loop.',
      },
      {
        heading: '4. What uv does under the hood',
        body:
          '`uv init` writes `pyproject.toml` (the declared dependencies). `uv add httpx` updates it, resolves the full dependency graph, writes `uv.lock`, and syncs a project-local `.venv`. `uv run pytest` makes sure `.venv` matches the lock before running. Commit `pyproject.toml` **and** `uv.lock`; never commit `.venv`.',
      },
    ],
  },
  animations: [
    {
      title: 'Sequential vs concurrent API calls with asyncio',
      nodes: [
        { id: 'main', label: 'main()', sub: 'asyncio.run', icon: 'code' },
        { id: 'loop', label: 'Event loop', sub: 'one thread', icon: 'queue' },
        { id: 'api', label: 'External APIs', sub: '3 × ~1s each', icon: 'api' },
        { id: 'result', label: 'Results', sub: 'list of dicts', icon: 'chart' },
      ],
      steps: [
        { from: 'main', to: 'loop', label: 'gather(fetch(a), fetch(b), fetch(c))', detail: 'Calling the async functions creates three coroutines; gather wraps them in Tasks and hands them to the event loop.' },
        { from: 'loop', to: 'api', label: 'Send request A', detail: 'Task A runs until it hits `await client.get(...)`, sends the request, then yields control back to the loop.' },
        { from: 'loop', to: 'api', label: 'Send B and C', detail: 'While A is waiting on the network, the loop starts B and C. All three requests are now in flight at once.' },
        { from: 'api', to: 'loop', label: 'Responses arrive', detail: 'The OS signals the sockets are readable; the loop resumes each task right after its `await`.' },
        { from: 'loop', to: 'loop', label: 'Parse JSON', detail: 'Each task finishes its own work (raise_for_status, .json()). This is short CPU work so it does not hurt concurrency.' },
        { from: 'loop', to: 'result', label: '~1s total, not ~3s', detail: 'gather returns results in the same order as the inputs. Total latency is the slowest call, not the sum.' },
      ],
    },
    {
      title: 'From uv init to a reproducible run',
      nodes: [
        { id: 'dev', label: 'You', icon: 'user' },
        { id: 'toml', label: 'pyproject.toml', sub: 'what you want', icon: 'doc' },
        { id: 'lock', label: 'uv.lock', sub: 'exact versions', icon: 'shield' },
        { id: 'venv', label: '.venv', sub: 'installed packages', icon: 'container' },
        { id: 'teammate', label: 'Teammate / CI', icon: 'server' },
      ],
      steps: [
        { from: 'dev', to: 'toml', label: 'uv init && uv add httpx pydantic', detail: 'Declares direct dependencies with version ranges, e.g. "httpx>=0.28".' },
        { from: 'toml', to: 'lock', label: 'Resolve', detail: 'uv solves the whole dependency graph and pins every package (including transitive ones) with hashes.' },
        { from: 'lock', to: 'venv', label: 'Sync', detail: 'Packages are installed into a project-local .venv from uv\'s global cache, which makes it very fast.' },
        { from: 'dev', to: 'teammate', label: 'git push (toml + lock)', detail: '.venv is gitignored; the lockfile is the contract.' },
        { from: 'teammate', to: 'venv', label: 'uv sync --locked', detail: 'Recreates an identical environment, and fails if the lock is out of date instead of silently re-resolving.' },
      ],
    },
    {
      "title": "How Python dispatches an object-oriented call",
      "nodes": [
        {
          "id": "contract",
          "label": "Abstract contract",
          "sub": "embed(text)",
          "icon": "code"
        },
        {
          "id": "class",
          "label": "Concrete class",
          "sub": "implements behavior",
          "icon": "brain"
        },
        {
          "id": "instance",
          "label": "Instance state",
          "sub": "self + attributes",
          "icon": "doc"
        },
        {
          "id": "caller",
          "label": "Caller",
          "sub": "same interface",
          "icon": "user"
        }
      ],
      "steps": [
        {
          "from": "contract",
          "to": "class",
          "label": "Subclass implements method",
          "detail": "An abstract base class states the required operation; a concrete subclass supplies its body."
        },
        {
          "from": "class",
          "to": "instance",
          "label": "Construct object",
          "detail": "__init__ initializes instance attributes, and self points to that specific instance."
        },
        {
          "from": "caller",
          "to": "instance",
          "label": "Call embed(text)",
          "detail": "The caller relies on the interface, not the concrete class name."
        },
        {
          "from": "instance",
          "to": "caller",
          "label": "Return implementation result",
          "detail": "Python resolves the method through the instance class MRO, enabling polymorphic behavior."
        }
      ]
    },
    {
      "title": "From CSV rows to a trained PyTorch batch",
      "nodes": [
        {
          "id": "csv",
          "label": "CSV file",
          "sub": "raw rows",
          "icon": "doc"
        },
        {
          "id": "table",
          "label": "pandas",
          "sub": "validate + clean",
          "icon": "chart"
        },
        {
          "id": "array",
          "label": "NumPy",
          "sub": "float32 matrix",
          "icon": "code"
        },
        {
          "id": "tensor",
          "label": "PyTorch tensor",
          "sub": "device + shape",
          "icon": "brain"
        },
        {
          "id": "model",
          "label": "Model + loss",
          "sub": "gradients + update",
          "icon": "llm"
        }
      ],
      "steps": [
        {
          "from": "csv",
          "to": "table",
          "label": "Read and inspect columns",
          "detail": "Load a CSV and verify required headers, types, missing data and label values."
        },
        {
          "from": "table",
          "to": "array",
          "label": "Select numeric features",
          "detail": "Clean rows and convert only the feature columns to a typed NumPy array."
        },
        {
          "from": "array",
          "to": "tensor",
          "label": "Create a batch tensor",
          "detail": "Move numeric data into a tensor with a known shape, dtype and device."
        },
        {
          "from": "tensor",
          "to": "model",
          "label": "Forward pass + loss",
          "detail": "The model predicts; a loss function compares predictions to targets."
        },
        {
          "from": "model",
          "to": "model",
          "label": "Backward + optimizer step",
          "detail": "Autograd computes gradients and the optimizer changes model parameters."
        }
      ]
    },
    {
      "title": "Choose concurrency by the kind of work",
      "nodes": [
        {
          "id": "work",
          "label": "Task",
          "sub": "measure bottleneck",
          "icon": "chart"
        },
        {
          "id": "io",
          "label": "Waiting on I/O",
          "sub": "network / disk",
          "icon": "api"
        },
        {
          "id": "threads",
          "label": "Async or threads",
          "sub": "overlap waits",
          "icon": "queue"
        },
        {
          "id": "cpu",
          "label": "CPU-heavy Python",
          "sub": "compute bound",
          "icon": "code"
        },
        {
          "id": "processes",
          "label": "Processes",
          "sub": "multiple cores",
          "icon": "container"
        }
      ],
      "steps": [
        {
          "from": "work",
          "to": "io",
          "label": "Mostly waiting?",
          "detail": "Network and disk calls spend most time blocked, so overlap can improve throughput."
        },
        {
          "from": "io",
          "to": "threads",
          "label": "Use async or a thread pool",
          "detail": "Async suits async libraries; threads integrate synchronous I/O and SDKs."
        },
        {
          "from": "work",
          "to": "cpu",
          "label": "Mostly computing?",
          "detail": "Pure Python CPU loops compete for the GIL on standard CPython builds."
        },
        {
          "from": "cpu",
          "to": "processes",
          "label": "Use process workers",
          "detail": "Separate processes can use multiple cores, at the cost of startup and data transfer."
        }
      ]
    },
  ],
  codeExamples: [
    {
      title: 'Project setup with uv',
      language: 'bash',
      code:
        '# install uv (macOS/Linux); on Windows: powershell -c "irm https://astral.sh/uv/install.ps1 | iex"\ncurl -LsSf https://astral.sh/uv/install.sh | sh\n\nuv init --package weather_app      # src/ layout + pyproject.toml\ncd weather_app\nuv python pin 3.12\nuv add httpx pydantic              # runtime deps -> pyproject + uv.lock\nuv add --dev pytest pytest-asyncio ruff mypy\nuv run python -c "import httpx, pydantic; print(pydantic.VERSION)"\nuv run pytest -q',
      explanation:
        '`uv add` edits `pyproject.toml`, updates `uv.lock` and syncs `.venv` in one step. `--dev` puts tools in a dependency group that is not shipped with the package. `uv run` always runs inside the project environment, so you never need to "activate" anything.',
      output: '2.x.x\nno tests ran in 0.01s',
    },
    {
      title: 'Typed models, idiomatic data handling and custom exceptions',
      language: 'python',
      code:
        '# src/weather_app/models.py\nfrom __future__ import annotations\n\nfrom collections import Counter\nfrom dataclasses import dataclass, field\nfrom typing import Iterator\n\nfrom pydantic import BaseModel, Field, ValidationError\n\n\nclass CityWeather(BaseModel):\n    """Validated at runtime: bad API data raises ValidationError."""\n    city: str\n    temperature_c: float = Field(ge=-90, le=60)\n    conditions: list[str] = []\n\n\n@dataclass\nclass Report:\n    """Internal value object: typed, but not validated at runtime."""\n    items: list[CityWeather] = field(default_factory=list)  # never `= []`\n\n    def hottest(self) -> CityWeather | None:\n        return max(self.items, key=lambda w: w.temperature_c, default=None)\n\n    def condition_counts(self) -> Counter[str]:\n        return Counter(c for w in self.items for c in w.conditions)\n\n\ndef warm_cities(items: list[CityWeather], threshold: float = 25) -> Iterator[str]:\n    """Generator: yields lazily, constant memory."""\n    for w in items:\n        if w.temperature_c >= threshold:\n            yield w.city\n\n\nif __name__ == "__main__":\n    raw = [\n        {"city": "Pune", "temperature_c": "31.5", "conditions": ["sunny"]},\n        {"city": "Oslo", "temperature_c": 4, "conditions": ["rain", "wind"]},\n    ]\n    report = Report([CityWeather.model_validate(r) for r in raw])\n    print(report.hottest().city, list(warm_cities(report.items)))\n    print(report.condition_counts().most_common(1))\n    try:\n        CityWeather.model_validate({"city": "Mars", "temperature_c": -120})\n    except ValidationError as exc:\n        print(exc.error_count(), "error:", exc.errors()[0]["loc"])',
      explanation:
        '- **Pydantic v2** (`model_validate`, `Field(ge=..., le=...)`) for data crossing a boundary (APIs, files, user input). Note it coerced the string `"31.5"` to a float.\n- **dataclass** for internal objects you construct yourself.\n- `field(default_factory=list)` avoids the shared mutable default bug.\n- A generator + `Counter` + `max(..., default=None)` keeps the code short and safe on empty input.',
      output: "Pune ['Pune']\n[('sunny', 1)]\n1 error: ('temperature_c',)",
    },
    {
      title: 'Concurrent API calls with asyncio + httpx',
      language: 'python',
      code:
        '# src/weather_app/client.py\nimport asyncio\nimport logging\nimport os\nimport time\n\nimport httpx\n\nlog = logging.getLogger(__name__)\nBASE_URL = os.environ.get("WEATHER_BASE_URL", "https://api.open-meteo.com/v1/forecast")\nCITIES = {"Pune": (18.52, 73.86), "Oslo": (59.91, 10.75), "Lima": (-12.05, -77.04)}\n\n\nclass WeatherError(Exception):\n    """Raised when the upstream API fails; callers handle one exception type."""\n\n\nasync def fetch_temp(client: httpx.AsyncClient, city: str, lat: float, lon: float) -> tuple[str, float]:\n    params = {"latitude": lat, "longitude": lon, "current": "temperature_2m"}\n    try:\n        resp = await client.get(BASE_URL, params=params)\n        resp.raise_for_status()\n    except httpx.HTTPError as exc:\n        raise WeatherError(f"{city}: {exc}") from exc\n    return city, resp.json()["current"]["temperature_2m"]\n\n\nasync def fetch_all() -> dict[str, float]:\n    limit = asyncio.Semaphore(5)  # cap concurrency to respect rate limits\n\n    async def bounded(client, city, lat, lon):\n        async with limit:\n            return await fetch_temp(client, city, lat, lon)\n\n    async with httpx.AsyncClient(timeout=10.0) as client:\n        results = await asyncio.gather(\n            *(bounded(client, c, lat, lon) for c, (lat, lon) in CITIES.items()),\n            return_exceptions=True,\n        )\n    ok: dict[str, float] = {}\n    for r in results:\n        if isinstance(r, Exception):\n            log.warning("skipping: %s", r)\n        else:\n            ok[r[0]] = r[1]\n    return ok\n\n\nif __name__ == "__main__":\n    logging.basicConfig(level=logging.INFO)\n    start = time.perf_counter()\n    print(asyncio.run(fetch_all()))\n    print(f"took {time.perf_counter() - start:.2f}s")',
      explanation:
        'One shared `AsyncClient` reuses connections. `gather(..., return_exceptions=True)` means one failed city does not cancel the rest. The `Semaphore` is the standard way to cap in-flight requests (you will reuse this for LLM calls). `raise ... from exc` keeps the original traceback for debugging.',
      output: "{'Pune': 31.2, 'Oslo': 3.8, 'Lima': 19.4}\ntook 0.41s",
    },
    {
      title: 'Unit tests with pytest (including async and mocked HTTP)',
      language: 'python',
      code:
        '# tests/test_weather.py   (run: uv run pytest -q)\nimport httpx\nimport pytest\n\nfrom weather_app.client import WeatherError, fetch_temp\nfrom weather_app.models import CityWeather, Report, warm_cities\n\n\ndef test_hottest_empty_report_returns_none():\n    assert Report().hottest() is None\n\n\n@pytest.mark.parametrize("temp,expected", [(30, ["X"]), (10, [])])\ndef test_warm_cities(temp, expected):\n    items = [CityWeather(city="X", temperature_c=temp)]\n    assert list(warm_cities(items)) == expected\n\n\n@pytest.mark.asyncio\nasync def test_fetch_temp_parses_json():\n    def handler(request: httpx.Request) -> httpx.Response:\n        assert request.url.params["latitude"] == "1.0"\n        return httpx.Response(200, json={"current": {"temperature_2m": 21.5}})\n\n    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:\n        assert await fetch_temp(client, "Test", 1.0, 2.0) == ("Test", 21.5)\n\n\n@pytest.mark.asyncio\nasync def test_fetch_temp_wraps_http_errors():\n    transport = httpx.MockTransport(lambda r: httpx.Response(503))\n    async with httpx.AsyncClient(transport=transport) as client:\n        with pytest.raises(WeatherError):\n            await fetch_temp(client, "Test", 1.0, 2.0)',
      explanation:
        '`httpx.MockTransport` lets you test HTTP code with no network and no extra mocking library. `parametrize` covers several cases with one test. When a test fails, read the traceback bottom-up, rerun just that test with `uv run pytest -k warm -x`, and drop a `breakpoint()` in the code to step through with pdb.',
      output: '....                                                         [100%]\n4 passed in 0.12s',
    },
    {
      "title": "CSV to NumPy: a clean feature matrix",
      "language": "python",
      "code": "import numpy as np\nimport pandas as pd\n\nframe = pd.read_csv('training.csv')\nrequired = {'age', 'income', 'label'}\nmissing = required - set(frame.columns)\nif missing:\n    raise ValueError(f'Missing columns: {sorted(missing)}')\n\nframe['age'] = pd.to_numeric(frame['age'], errors='coerce')\nframe['income'] = pd.to_numeric(frame['income'], errors='coerce')\nclean = frame.dropna(subset=['age', 'income', 'label'])\nX = clean[['age', 'income']].to_numpy(dtype=np.float32)\ny = clean['label'].to_numpy()\nprint(X.shape, X.dtype, len(y))",
      "explanation": "This builds a reproducible path from raw CSV to validated numeric features. Check columns and missing values before converting; NumPy arrays are compact and efficient for model input."
    },
    {
      "title": "A minimal PyTorch training step",
      "language": "python",
      "code": "import torch\nfrom torch import nn\n\nfeatures = torch.tensor([[0.0], [1.0], [2.0], [3.0]])\ntargets = torch.tensor([[1.0], [3.0], [5.0], [7.0]])\nmodel = nn.Linear(1, 1)\noptimizer = torch.optim.SGD(model.parameters(), lr=0.1)\n\nfor _ in range(100):\n    prediction = model(features)\n    loss = nn.functional.mse_loss(prediction, targets)\n    optimizer.zero_grad()\n    loss.backward()\n    optimizer.step()\n\nprint(model(features).detach().round(decimals=1))",
      "explanation": "The model predicts, the loss scores its error, autograd computes gradients, and the optimizer updates weights. Small synthetic data makes the training loop understandable before using a real dataset."
    },
  ],
  gotchas: [
    { title: 'Mutable default arguments', body: '`def add(item, bucket=[])` creates the list **once**, at function definition time, so every call shares it. Use `bucket: list | None = None` and create the list inside, or `field(default_factory=list)` in dataclasses.' },
    { title: 'Blocking calls inside async code', body: '`requests.get` or `time.sleep` inside an `async def` freezes the whole event loop. Use `httpx.AsyncClient`, `await asyncio.sleep`, or push blocking work to `await asyncio.to_thread(fn)`.' },
    { title: 'Forgetting to await', body: 'Calling `fetch()` without `await` returns a coroutine object and does nothing; Python warns "coroutine was never awaited". If you see `<coroutine object ...>` in output, you missed an `await`.' },
    { title: 'Bare except', body: '`except:` (or `except Exception: pass`) swallows bugs, KeyboardInterrupt and typos alike. Catch the narrowest exception you can handle, log it, and re-raise otherwise.' },
    { title: 'Type hints are not validation', body: '`def f(x: int)` happily accepts `"5"` at runtime. Use Pydantic at trust boundaries and mypy/pyright in CI to catch mismatches statically.' },
    { title: 'Relative paths depend on the working directory', body: '`open("data.csv")` breaks when you run from a different folder. Build paths from `Path(__file__).parent` or pass them in via config.' },
  ],
  productionReality:
    '**Typical failures:** an un-awaited coroutine silently skipping work; an async endpoint stalled by a sync SDK call; `KeyError` because an upstream API changed its JSON; works-on-my-machine bugs from unpinned dependencies; memory blow-ups from reading a 5 GB file with `.read()`.\n\n**How to diagnose:** read stack traces bottom-up (the last frame is where it failed, the first frame in *your* code is usually the cause); log with `logging` (not `print`) including ids and timings; enable `PYTHONASYNCIODEBUG=1` to find slow callbacks; reproduce with a failing pytest before fixing; run `uv sync --locked` in CI so dependency drift fails loudly.',
  tradeoffs: [
    { option: 'asyncio', pros: 'Thousands of concurrent I/O tasks on one thread, cheap', cons: 'Every library in the path must be async; one blocking call stalls everything', useWhen: 'Many network calls: LLM APIs, scraping, FastAPI endpoints' },
    { option: 'Threads (ThreadPoolExecutor)', pros: 'Works with sync libraries unchanged', cons: 'Higher overhead per task, shared-state races', useWhen: 'I/O-bound work with a sync-only SDK' },
    { option: 'Processes (multiprocessing / ProcessPool)', pros: 'True CPU parallelism, sidesteps the GIL', cons: 'Pickling overhead, more memory', useWhen: 'CPU-bound work: parsing, embeddings on CPU, image processing' },
    { option: 'dataclass vs Pydantic', pros: 'dataclass: zero deps, fast; Pydantic: runtime validation + JSON', cons: 'dataclass trusts input; Pydantic adds overhead', useWhen: 'dataclass inside your code, Pydantic at boundaries' },
  ],
  interview: [
    { level: 'basic', q: 'What is the difference between a list and a tuple, and when would you use each?', a: 'Both are ordered sequences. A **list** is mutable and meant for homogeneous collections that grow or change. A **tuple** is immutable, so it is hashable (if its items are) and can be a dict key or set member, and it signals a fixed-shape record like `(lat, lon)`. Tuples are also slightly smaller and faster to create.' },
    { level: 'basic', q: 'Why is checking membership in a set faster than in a list?', a: 'A set is a hash table: Python hashes the value and jumps straight to its bucket, so `x in s` is O(1) on average. A list has to compare against every element, O(n). For deduplication or repeated lookups, convert to a set (or use dict keys) first.' },
    { level: 'basic', q: 'Explain the mutable default argument bug.', a: 'Default values are evaluated once when the `def` runs, not per call. So `def f(x, acc=[])` reuses the same list across calls and it keeps growing. Fix: default to `None` and create a new list inside the function.' },
    { level: 'intermediate', q: 'What is a generator and why would you use one?', a: 'A function with `yield` returns an iterator that produces values lazily. It keeps only its current state in memory, so you can stream a 10 GB file line by line or chunk documents for embedding without loading everything. Downsides: it can only be consumed once and has no `len()`.' },
    { level: 'intermediate', q: 'When does async help and when does it not?', a: 'It helps for **I/O-bound concurrency**: many HTTP/DB calls that spend most time waiting. Ten 1-second LLM calls take ~1 s with `gather` instead of ~10 s. It does **not** help CPU-bound work (still one thread), and it gets *worse* if any code in the path blocks the loop. For CPU-bound work use processes; for sync-only libraries use threads or `asyncio.to_thread`.' },
    { level: 'intermediate', q: 'Type hints vs Pydantic: what does each give you?', a: 'Type hints are static documentation that mypy/pyright and IDEs check before runtime; Python ignores them when executing. Pydantic reads those same hints at runtime to **validate and coerce** data, producing clear errors for bad input and serialising back to JSON with `model_dump()`. Use both: hints everywhere, Pydantic at trust boundaries.' },
    { level: 'intermediate', q: 'Why commit uv.lock, and what is the difference between pyproject.toml and the lockfile?', a: '`pyproject.toml` lists what you *want* (direct deps with ranges). `uv.lock` records what was *resolved* (exact versions of every transitive dependency, with hashes). Committing the lock makes CI, teammates and Docker builds install identical packages; `uv sync --locked` fails if the two drift.' },
    { level: 'advanced', q: 'You fire 500 LLM calls with asyncio.gather and start getting 429s and timeouts. How do you fix it?', a: 'Unbounded gather sends everything at once. Add an `asyncio.Semaphore` (or a rate limiter) to cap in-flight requests, reuse one client for connection pooling, add retries with exponential backoff + jitter for 429/5xx, set explicit timeouts, and use `return_exceptions=True` (or a TaskGroup with per-task error handling) so one failure does not lose the batch. Log per-call latency and status to tune the limit.' },
    { level: 'advanced', q: 'An async FastAPI service becomes unresponsive under load even though CPU is low. What do you suspect?', a: 'Something is blocking the event loop: a sync HTTP client (`requests`), a sync DB driver, `time.sleep`, or a big JSON parse inside `async def`. With one loop thread, every other request waits. Confirm with `PYTHONASYNCIODEBUG=1` / slow-callback logs or py-spy, then switch to async libraries, move blocking calls to `asyncio.to_thread`, or declare the endpoint as plain `def` so FastAPI runs it in its threadpool.' },
    { level: 'advanced', q: 'How do shallow and deep copies differ, and where does it bite?', a: '`list.copy()` / `dict.copy()` / `copy.copy` create a new outer container but share the inner objects, so mutating a nested list shows up in both. `copy.deepcopy` recursively copies. It bites with nested configs or message histories: copying a chat history list then appending to a nested message mutates the original. Prefer immutable data or explicit rebuilding.' },
    {
      "level": "intermediate",
      "q": "Explain the four OOP ideas in Python and when you would choose composition over inheritance.",
      "a": "Encapsulation groups state behind a clear interface; abstraction defines what callers may rely on; inheritance reuses or specializes an is-a relationship; polymorphism lets different implementations satisfy the same call. Python often uses duck typing instead of explicit interfaces. I choose composition when behavior can be assembled from independent components or when a deep inheritance tree would make changes hard to reason about."
    },
    {
      "level": "intermediate",
      "q": "When would you use threads, asyncio, or multiprocessing in a Python service?",
      "a": "I use asyncio for many concurrent network operations when the libraries are async, threads for blocking I/O or sync-only SDKs, and multiprocessing for CPU-bound pure Python work. I cap concurrency, set timeouts, propagate failures, and benchmark using the real workload; parallelism has startup and data-transfer costs."
    },
    {
      "level": "intermediate",
      "q": "What is the GIL, and does it mean threads are useless?",
      "a": "On standard CPython builds, the GIL allows one thread at a time to execute Python bytecode. Threads are still useful for I/O because the GIL is released while waiting, and native numeric libraries may release it during operations. For CPU-heavy Python loops I compare a process pool or native vectorized code; free-threaded builds have separate compatibility considerations."
    },
    {
      "level": "advanced",
      "q": "How would you turn an untrusted CSV into a PyTorch training batch?",
      "a": "Check the file path and required headers, parse and validate dtypes, handle missing and invalid values explicitly, and keep labels separate from features. Convert only numeric columns to a float32 NumPy array or tensor, normalize using training-set statistics only, split data before fitting transformations, and verify shapes and class balance before training."
    },
    {
      "level": "intermediate",
      "q": "What is the difference between a decorator and a wrapper function?",
      "a": "A wrapper is a function that calls another function and adds behavior before or after it. A decorator is a callable that takes a function and returns a replacement; @decorator is the syntax that applies it. functools.wraps preserves metadata, and decorators with configuration need an outer factory that returns the real decorator."
    },
  ],
  quiz: [
    { q: 'What does `print([x * 2 for x in range(3) if x])` output?', options: ['[0, 2, 4]', '[2, 4]', '[1, 2]', '[0, 1, 2]'], answer: 1, explain: '`if x` drops 0 (falsy), so it doubles 1 and 2.' },
    { q: 'Which data structure gives average O(1) membership tests?', options: ['list', 'tuple', 'set', 'str'], answer: 2, explain: 'Sets (and dict keys) are hash tables.' },
    { q: 'Inside `async def handler()`, which call will block the event loop?', options: ['await asyncio.sleep(1)', 'time.sleep(1)', 'await client.get(url)', 'await asyncio.to_thread(work)'], answer: 1, explain: '`time.sleep` blocks the thread, and the loop runs on that thread.' },
    { q: 'Which file should you commit to make installs reproducible with uv?', options: ['.venv/', 'uv.lock', '__pycache__/', '.python-version only'], answer: 1, explain: 'Commit pyproject.toml and uv.lock; gitignore .venv.' },
    { q: 'What happens with `def f(n: int): return n * 2` when called as `f("ab")`?', options: ['TypeError at call time', 'Returns "abab"', 'Returns 0', 'Pydantic coerces it'], answer: 1, explain: 'Type hints are not enforced at runtime; str * 2 repeats the string.' },
    { q: 'What is the safest default for a list parameter?', options: ['items=[]', 'items=list()', 'items=None, then create inside', 'items=()'], answer: 2, explain: 'Defaults are evaluated once; None + create-inside gives a fresh list per call.' },
    {
      "q": "Which statement best describes Python's standard CPython GIL?",
      "options": [
        "It makes every Python thread run bytecode in parallel",
        "It permits one thread at a time to execute Python bytecode in a standard build",
        "It prevents threads from doing network I/O",
        "It is the same thing as asyncio"
      ],
      "answer": 1,
      "explain": "The GIL limits parallel execution of Python bytecode in standard CPython, but threads can overlap I/O and some native operations release the lock."
    },
    {
      "q": "What does generator yield primarily provide?",
      "options": [
        "A sorted copy of all values",
        "Lazy values one at a time while retaining generator state",
        "Automatic multiprocessing",
        "A dictionary key"
      ],
      "answer": 1,
      "explain": "yield suspends the function and produces one value, allowing large streams to be processed with bounded memory."
    },
    {
      "q": "What is the standard PyTorch training-step order?",
      "options": [
        "step, backward, predict, clear gradients",
        "predict, loss, clear gradients, backward, optimizer step",
        "backward, predict, save CSV, step",
        "loss, predict, step, clear gradients"
      ],
      "answer": 1,
      "explain": "Compute predictions and loss, clear old gradients, backpropagate, then update model parameters."
    },
    {
      "q": "Which tool is the best fit for selecting, grouping and joining labeled CSV columns?",
      "options": [
        "pandas DataFrame",
        "threading.Lock",
        "lambda expression",
        "range"
      ],
      "answer": 0,
      "explain": "pandas DataFrames are designed for labeled tabular transformations and data inspection."
    },
  ],
  cheatsheet: [
    { k: 'New project', v: 'uv init --package app · uv add httpx · uv add --dev pytest · uv run ...' },
    { k: 'Reproducible install', v: 'uv sync --locked (commit pyproject.toml + uv.lock, ignore .venv)' },
    { k: 'Pick a structure', v: 'list = sequence · tuple = record/key · set = membership · dict = lookup · deque = queue' },
    { k: 'Mutable default fix', v: 'def f(x: list | None = None): x = x or []  ·  field(default_factory=list)' },
    { k: 'Validate input', v: 'Model.model_validate(data) · .model_dump() · Field(ge=0, max_length=...)' },
    { k: 'Concurrency', v: 'await asyncio.gather(*tasks, return_exceptions=True) + Semaphore(n)' },
    { k: 'Blocking in async', v: 'await asyncio.to_thread(sync_fn, arg)' },
    { k: 'Paths', v: 'Path(__file__).parent / "data" / "x.json" · path.read_text(encoding="utf-8")' },
    { k: 'Env vars', v: 'os.environ["KEY"] (required) · os.environ.get("KEY", default) (optional)' },
    { k: 'Tests', v: 'uv run pytest -q -x -k name · @pytest.mark.parametrize · httpx.MockTransport' },
    { k: 'Debug', v: 'breakpoint() · python -m pdb · read tracebacks bottom-up · logging not print' },
    {
      "k": "Inheritance",
      "v": "Use @abstractmethod for contracts · MRO resolves multiple inheritance · composition for has-a"
    },
    {
      "k": "Decorators",
      "v": "@wraps(fn) preserves metadata · wrapper(*args, **kwargs) forwards a call"
    },
    {
      "k": "Generators",
      "v": "yield one value at a time · stream big files · generators are single-use"
    },
    {
      "k": "Concurrency",
      "v": "async/threads for I/O · processes for CPU-bound Python · cap work and set timeouts"
    },
    {
      "k": "Data stack",
      "v": "pandas cleans labeled tables · NumPy vectorizes arrays · PyTorch tensors + autograd train models"
    },
  ],
  commonWrongAnswers: [
    { wrong: '"Python passes arguments by value."', right: 'It passes object references ("call by sharing"): mutations are visible to the caller, rebinding is not.' },
    { wrong: '"Async makes my code run in parallel on multiple cores."', right: 'asyncio is concurrency on one thread; it overlaps waiting, not computation.' },
    { wrong: '"Type hints will raise an error if I pass the wrong type."', right: 'Only static checkers or runtime validators (Pydantic) act on hints; CPython ignores them.' },
  ],
  topicNotes: {
    "OOP concepts: inheritance, polymorphism, abstraction & encapsulation": "OOP groups state and behavior behind a class interface. Inheritance forms single, multilevel, hierarchical and multiple parent relationships; Python resolves multiple inheritance with its method resolution order (MRO). Polymorphism means callers can use the same method across different implementations, often through duck typing; abstraction exposes a contract with abc.ABC/@abstractmethod; encapsulation keeps invariants behind methods/properties (a leading underscore is a convention, not strict privacy). Prefer composition when a component has-a dependency rather than is-a parent.\n\n    from abc import ABC, abstractmethod\n\n    class Embedder(ABC):\n        @abstractmethod\n        def embed(self, text: str) -> list[float]: ...\n\n    class TinyEmbedder(Embedder):\n        def embed(self, text: str) -> list[float]:\n            return [float(len(text)), float(text.count(' '))]\n\n    def index(embedder: Embedder, text: str) -> list[float]:\n        return embedder.embed(text)  # polymorphic call",
    "Python data types & type conversion": "Core scalar types include int, float, complex, bool, str, bytes and NoneType. Containers include list (ordered, mutable), tuple (ordered, fixed record), range, set/frozenset (unique membership), and dict (key to value). Use int()/float()/str() for explicit conversion and validate untrusted text because conversion can raise ValueError. AI code commonly uses dict/list for API JSON, NumPy arrays and tensors for numeric batches.\n\n    count = int('12')\n    threshold = 0.75\n    tags = {'rag', 'python'}\n    config = {'model': 'small', 'retries': 3}\n    maybe_text: str | None = None\n    print(type(count).__name__, isinstance(threshold, float))",
    "Comparison operators": "Value comparisons use ==, !=, <, <=, > and >=. Combine them with not/and/or; Python supports readable chains such as 0 <= score <= 1. Use in for containment and is for object identity (especially value is None); do not use is to compare strings or numbers.\n\n    score = 0.82\n    accepted = 0.0 <= score <= 1.0 and score >= 0.7\n    payload = {'text': 'hello'}\n    if payload.get('text') is not None:\n        print('valid input')",
    "Functions, parameters & return values": "A function names a unit of work, accepts inputs and returns a result; print is for display, not for returning data. Type hints document contracts but do not validate at runtime. Defaults are evaluated once when def runs, so use None or a factory for mutable defaults.\n\n    def normalize(text: str, *, lowercase: bool = True) -> str:\n        cleaned = ' '.join(text.split())\n        return cleaned.lower() if lowercase else cleaned\n\n    query = normalize('  Vector   Search  ')\n    print(query)  # vector search",
    "Loops: for, while & nested iteration": "Use for when iterating over data and while when repetition depends on a changing condition. enumerate gives an index and value; zip pairs aligned inputs. break exits, continue skips the current pass, and a for/while else clause runs only if the loop was not ended by break.\n\n    scores = [0.8, 0.2, 0.9]\n    for index, score in enumerate(scores, start=1):\n        if score < 0.5:\n            continue\n        print(index, score)\n\n    names = ['a', 'b']\n    for name, score in zip(names, scores):\n        print(name, score)",
    "Conditional and control-flow statements": "if/elif/else selects a branch; match/case is useful for structured alternatives in Python 3.10+. return exits a function, raise signals failure, pass is a deliberate empty block, and break/continue control loops. Indentation defines blocks, so keep branches small and make early exits explicit.\n\n    def route(status: int) -> str:\n        if status == 200:\n            return 'success'\n        elif status == 429:\n            return 'retry later'\n        else:\n            return 'inspect response'",
    "Files, dictionaries & filesystem paths": "Build paths with pathlib rather than concatenating platform-specific strings. Open files with with so they close on success or failure; specify encoding for text. Dicts support get, items, setdefault and update for record lookups. For small files, csv.DictReader returns row dictionaries; for large files, iterate rather than list() everything.\n\n    import csv\n    from pathlib import Path\n\n    path = Path('data') / 'examples.csv'\n    with path.open(newline='', encoding='utf-8') as handle:\n        rows = list(csv.DictReader(handle))\n    counts = {}\n    for row in rows:\n        label = row.get('label', 'unknown')\n        counts[label] = counts.get(label, 0) + 1",
    "*args and **kwargs": "*args collects extra positional values into a tuple; **kwargs collects named values into a dictionary. On calls, *items and **options unpack them again. Keep required/common arguments explicit, and use forwarding only when a wrapper genuinely needs to preserve a flexible signature.\n\n    def log_call(name: str, *args, **kwargs) -> None:\n        print(name, args, kwargs)\n\n    options = {'timeout': 5}\n    log_call('request', '/health', **options)",
    "Lambda functions": "A lambda is one expression that returns its value; it cannot contain statements. It is useful as a small callback, especially a key function. Give logic a named def when it needs explanation, more than one step or reuse.\n\n    records = [{'name': 'Ada', 'score': 9}, {'name': 'Lin', 'score': 7}]\n    ranked = sorted(records, key=lambda row: row['score'], reverse=True)\n    print([row['name'] for row in ranked])",
    "map() transformations": "map applies a function to each item and returns a lazy iterator in Python 3. Pair it with a named function for reusable conversions. For a short transform, a list comprehension is usually easier to scan and can include a condition.\n\n    prices = ['1.25', '2.50', '3.00']\n    numeric = list(map(float, prices))\n    doubled = [value * 2 for value in numeric]\n    print(doubled)",
    "filter() predicates": "filter keeps values for which its predicate is truthy and returns an iterator. Use a named predicate when the rule is reused; use a comprehension when filtering and transforming together. Avoid filter(None, values) when zero/False/empty string are valid data.\n\n    scores = [0.2, 0.75, 0.91]\n    passing = list(filter(lambda score: score >= 0.7, scores))\n    print(passing)",
    "Classes: __init__, self & attributes": "`__init__` initializes a newly created object; self is the conventional first parameter on instance methods and points to that instance. Assign self.name for per-object state; a class attribute is shared by instances. Use properties/methods to protect invariants and dataclasses for data-only records.\n\n    class Document:\n        kind = 'text'  # class attribute\n\n        def __init__(self, text: str):\n            self.text = text  # instance attribute\n\n        def word_count(self) -> int:\n            return len(self.text.split())\n\n    doc = Document('retrieval augmented generation')\n    print(doc.kind, doc.word_count())",
    "Errors, exceptions & custom errors": "Catch a specific exception you can recover from; else runs only if try succeeds and finally runs either way. Raise a domain exception with context and chain lower-level failures using from exc. Do not swallow exceptions with a bare except or return fake success after an error.\n\n    class DatasetError(ValueError):\n        pass\n\n    try:\n        rows = int('not-a-count')\n    except ValueError as exc:\n        raise DatasetError('row count must be an integer') from exc",
    "Decorators": "A decorator receives a callable and returns a replacement callable. The @ syntax applies that wrapper when the function is defined. functools.wraps preserves the original name/docstring, which matters for debugging, introspection and frameworks such as FastAPI.\n\n    from functools import wraps\n    from time import perf_counter\n\n    def timed(fn):\n        @wraps(fn)\n        def wrapper(*args, **kwargs):\n            started = perf_counter()\n            try:\n                return fn(*args, **kwargs)\n            finally:\n                print(f'{fn.__name__}: {perf_counter() - started:.4f}s')\n        return wrapper\n\n    @timed\n    def clean(text: str) -> str:\n        return text.strip().lower()",
    "Iterators, generators & yield": "An iterable can produce an iterator; next(iterator) asks for one more item. A generator function pauses at yield and resumes with its local state intact. Stream large corpora and batches this way to keep memory bounded; generators are single-use, so create a new one to repeat.\n\n    def batches(items, size: int):\n        batch = []\n        for item in items:\n            batch.append(item)\n            if len(batch) == size:\n                yield batch\n                batch = []\n        if batch:\n            yield batch\n\n    for batch in batches(range(5), 2):\n        print(batch)",
    "Useful Python built-in functions": "Built-ins remove common boilerplate: enumerate adds indexes, zip pairs iterables, sorted orders values, any/all test predicates, sum/min/max aggregate, and isinstance checks a runtime type. range creates an integer sequence without storing it all. Understand that sorted returns a new list while list.sort mutates.\n\n    values = [3, 8, 2]\n    print(list(enumerate(values, start=1)))\n    print(sorted(values), sum(values), max(values))\n    print(any(value > 7 for value in values))",
    "Advanced string, list, set & dictionary methods": "Strings are immutable, so strip/split/replace create new strings and join combines pieces. Lists use append for one item and extend for many; sort mutates and sorted copies. Sets provide union/intersection/difference; dict.get gives a safe lookup and items enables key/value iteration.\n\n    tokens = '  AI, Python, AI  '.strip().lower().replace(',', '').split()\n    unique = set(tokens)\n    common = unique & {'ai', 'python'}\n    counts = {word: tokens.count(word) for word in unique}\n    print(' '.join(sorted(common)), counts)",
    "Concurrency vs parallelism": "Concurrency is about structuring work so several tasks can make progress while waiting; parallelism means tasks physically run at the same time on multiple cores. Network calls usually spend time waiting, so async I/O or threads can help. CPU-heavy Python loops need processes or optimized native libraries for parallel execution.\n\n    # Choose by bottleneck, not by fashion\n    # many HTTP waits -> asyncio or threads\n    # CPU-heavy pure Python -> multiprocessing\n    # array math -> NumPy/PyTorch native kernels",
    "Threading": "ThreadPoolExecutor is a safe starting point for bounded concurrent I/O. Threads share process memory; use Lock around shared state or avoid shared mutation altogether. Keep worker functions short, set timeouts, and collect exceptions from futures.\n\n    from concurrent.futures import ThreadPoolExecutor\n\n    def fetch_one(item: str) -> str:\n        return f'result:{item}'  # replace with a blocking I/O call\n\n    with ThreadPoolExecutor(max_workers=4) as pool:\n        results = list(pool.map(fetch_one, ['a', 'b', 'c']))",
    "Multiprocessing": "ProcessPoolExecutor runs CPU work in separate processes, allowing work on multiple cores for standard CPython. Functions and inputs usually need to be picklable; process startup and copying data have costs. Keep process creation under the main guard, especially on Windows.\n\n    from concurrent.futures import ProcessPoolExecutor\n\n    def checksum(numbers: list[int]) -> int:\n        return sum(n * n for n in numbers)\n\n    if __name__ == '__main__':\n        with ProcessPoolExecutor() as pool:\n            print(list(pool.map(checksum, [[1, 2], [3, 4]])))",
    "async/await and asyncio": "Calling async def creates a coroutine; it runs when awaited or scheduled. asyncio.gather overlaps independent I/O waits, while Semaphore limits in-flight requests. Use an async HTTP client and always set timeouts; move synchronous blocking work to asyncio.to_thread or a process pool.\n\n    import asyncio\n\n    async def fetch_one(client, url):\n        response = await client.get(url, timeout=10)\n        response.raise_for_status()\n        return response.json()\n\n    async def fetch_all(client, urls):\n        limit = asyncio.Semaphore(8)\n        async def bounded(url):\n            async with limit:\n                return await fetch_one(client, url)\n        return await asyncio.gather(*(bounded(url) for url in urls))",
    "Python GIL": "The GIL is a lock in standard CPython that protects interpreter internals by allowing one thread at a time to execute Python bytecode. Threads can still overlap I/O because the runtime releases the GIL while waiting; many NumPy/PyTorch native operations also release it. For CPU-bound pure Python, benchmark a process pool; free-threaded CPython builds are an evolving alternative with extension compatibility tradeoffs.\n\n    # Compare wall time for CPU work with threads and processes.\n    # For I/O, compare request latency and connection limits instead.\n    # Never assume a benchmark transfers to another Python build.",
    "CSV data & pandas": "The csv module is enough for simple row-by-row processing and avoids a heavy dependency. Pandas is useful for labeled tabular work: read_csv, inspect dtypes/missing values, filter, groupby and join. Validate required columns and parse numbers/dates explicitly; use chunksize for large files.\n\n    import pandas as pd\n\n    frame = pd.read_csv('events.csv')\n    frame['score'] = pd.to_numeric(frame['score'], errors='coerce')\n    clean = frame.dropna(subset=['score'])\n    summary = clean.groupby('label')['score'].mean().sort_values(ascending=False)\n    print(summary.head())",
    "NumPy & pandas for AI data": "Pandas labels rows/columns and is ideal for cleaning; NumPy stores dense, homogeneous arrays with shape and dtype, enabling vectorized math and broadcasting. Convert only the validated feature columns to NumPy before model training. A standardization step uses column means and standard deviations instead of a Python loop.\n\n    import numpy as np\n    import pandas as pd\n\n    frame = pd.DataFrame({'x': [1.0, 2.0, 3.0], 'y': [2.0, 4.0, 8.0]})\n    features = frame[['x', 'y']].to_numpy(dtype=np.float32)\n    normalized = (features - features.mean(axis=0)) / (features.std(axis=0) + 1e-8)\n    print(normalized.shape, normalized.dtype)",
    "PyTorch: tensors & a first training loop": "A tensor is an n-dimensional numeric container that can live on a CPU/GPU and track gradients. An nn.Module defines the forward computation; a loss measures error; backward computes gradients; the optimizer updates parameters. Clear gradients every step and check shapes/devices when debugging.\n\n    import torch\n    from torch import nn\n\n    x = torch.tensor([[0.0], [1.0], [2.0]])\n    y = torch.tensor([[1.0], [3.0], [5.0]])\n    model = nn.Linear(1, 1)\n    optimizer = torch.optim.SGD(model.parameters(), lr=0.1)\n    prediction = model(x)\n    loss = nn.functional.mse_loss(prediction, y)\n    optimizer.zero_grad()\n    loss.backward()\n    optimizer.step()\n    print(float(loss))"
  },
  videos: [
    {
      "id": "Mf2RdpEiXjU",
      "topic": "OOP concepts: inheritance, polymorphism, abstraction & encapsulation",
      "note": "Classes, inheritance, method overriding and object-oriented Python."
    },
    {
      "id": "NGFUUI3GxA4",
      "topic": "Python data types & type conversion",
      "note": "Code & Debug class on data types from the supplied core/advanced playlist."
    },
    {
      "id": "NQ0JI5IKggI",
      "topic": "Python data types & type conversion",
      "note": "CampusX lesson on Python data types."
    },
    {
      "id": "cPmiugHYvSI",
      "topic": "Comparison operators",
      "note": "Operators and comparisons in the CampusX Python course."
    },
    {
      "id": "XTVP2gS6ftk",
      "topic": "Functions, parameters & return values",
      "note": "Functions, arguments, scope and return values."
    },
    {
      "id": "fGckTEH5DPI",
      "topic": "Loops: for, while & nested iteration",
      "note": "While loops and loop conditions."
    },
    {
      "id": "mMCelsWjfac",
      "topic": "Loops: for, while & nested iteration",
      "note": "For loops and iteration."
    },
    {
      "id": "EHxqc8Vy3H8",
      "topic": "Conditional and control-flow statements",
      "note": "If/elif/else and nested decisions."
    },
    {
      "id": "lgs_o6mDzdU",
      "topic": "Conditional and control-flow statements",
      "note": "break, continue and pass."
    },
    {
      "id": "ixEeeNjjOJ0",
      "topic": "Files, dictionaries & filesystem paths",
      "note": "File handling and safe resource cleanup."
    },
    {
      "id": "39FONNQb-vc",
      "topic": "Files, dictionaries & filesystem paths",
      "note": "Python dictionaries and keyed lookups."
    },
    {
      "id": "XTVP2gS6ftk",
      "topic": "*args and **kwargs",
      "note": "Function argument patterns and flexible signatures."
    },
    {
      "id": "ww2uPkwSjjY",
      "topic": "Lambda functions",
      "note": "Lambda expressions and higher-order functions."
    },
    {
      "id": "ww2uPkwSjjY",
      "topic": "map() transformations",
      "note": "map, filter and functional transformations."
    },
    {
      "id": "ww2uPkwSjjY",
      "topic": "filter() predicates",
      "note": "Filtering collections with predicates."
    },
    {
      "id": "Mf2RdpEiXjU",
      "topic": "Classes: __init__, self & attributes",
      "note": "Classes, constructors, instance state and methods."
    },
    {
      "id": "NIWwJbo-9_8",
      "topic": "Errors, exceptions & custom errors",
      "note": "try/except/else/finally and specific exceptions."
    },
    {
      "id": "_pnZDV53Rek",
      "topic": "Decorators",
      "note": "A short, visual introduction to function decorators."
    },
    {
      "id": "ZfJoU67tG1A",
      "topic": "Iterators, generators & yield",
      "note": "Generators and lazy evaluation."
    },
    {
      "id": "pH7YVRhnpUI",
      "topic": "Iterators, generators & yield",
      "note": "How iterators produce values one at a time."
    },
    {
      "id": "hCMnJT14XTw",
      "topic": "Useful Python built-in functions",
      "note": "Common built-in functions and their use."
    },
    {
      "id": "cNy9Pc35fRw",
      "topic": "Advanced string, list, set & dictionary methods",
      "note": "String operations and useful string methods."
    },
    {
      "id": "l0rgITwCXKg",
      "topic": "Advanced string, list, set & dictionary methods",
      "note": "List operations, mutation and slicing."
    },
    {
      "id": "XPDzwN1aXAQ",
      "topic": "Advanced string, list, set & dictionary methods",
      "note": "Set operations and uniqueness."
    },
    {
      "id": "Vdz0usYmSsU",
      "topic": "Concurrency vs parallelism",
      "note": "Compare threading and multiprocessing for different work."
    },
    {
      "id": "Vdz0usYmSsU",
      "topic": "Threading",
      "note": "Threads for I/O-bound work."
    },
    {
      "id": "Vdz0usYmSsU",
      "topic": "Multiprocessing",
      "note": "Processes for CPU-bound parallel work."
    },
    {
      "id": "oAkLSJNr5zY",
      "topic": "async/await and asyncio",
      "note": "Asyncio explained with animations: coroutines, tasks and event loop."
    },
    {
      "id": "NcCDi-ruGVI",
      "topic": "Python GIL",
      "note": "What the Global Interpreter Lock means for Python threads."
    },
    {
      "id": "ZyhVh-qRZPA",
      "topic": "CSV data & pandas",
      "note": "Start pandas by loading a dataset and exploring a DataFrame."
    },
    {
      "id": "N6hyN6BW6ao",
      "topic": "CSV data & pandas",
      "note": "Reading and writing data with pandas."
    },
    {
      "id": "QUT1VHiLmmI",
      "topic": "NumPy & pandas for AI data",
      "note": "Beginner NumPy arrays, indexing and vectorized operations."
    },
    {
      "id": "IC0_FRiX-sw",
      "topic": "PyTorch: tensors & a first training loop",
      "note": "Official PyTorch beginner series introduction."
    },
    {
      "id": "Bc-9sf0VihQ",
      "topic": "PyTorch: tensors & a first training loop",
      "note": "A practical PyTorch example saving model weights."
    }
  ],
  resourcePlaylists: [
    {
      "title": "Python (Core & Advance) Course · Code & Debug",
      "url": "https://www.youtube.com/playlist?list=PLhR2IpV1b2FzUivnn6TDCVb1ycWYYUmN8",
      "note": "Setup and core-to-advanced Python lessons with notes and assignments."
    },
    {
      "title": "100 Days of Python Programming · CampusX",
      "url": "https://www.youtube.com/playlist?list=PLKnIA16_Rmvb1RYR-iTA_hzckhdONtSW4",
      "note": "Beginner fundamentals, control flow, collections, functions, OOP and practice."
    }
  ],
  practice: {
    title: 'Build a typed, tested, concurrent "multi-city weather" CLI',
    steps: [
      'Create the project with `uv init --package weather_app` and add httpx, pydantic, pytest, pytest-asyncio, ruff and mypy.',
      'Split the code into `models.py` (Pydantic/dataclass), `client.py` (async httpx) and `cli.py` (argparse entry point).',
      'Read the list of cities from a CSV path given by an env var, fetch all temperatures concurrently with a Semaphore, and write results to JSON.',
      'Write pytest tests for the models and for the client using `httpx.MockTransport`, including an error path.',
      'Run `uv run ruff check`, `uv run mypy src` and `uv run pytest`; fix everything they report, then clone the repo into a fresh folder and run `uv sync --locked` to prove it is reproducible.',
    ],
    stretch: ['Add retries with exponential backoff for 429/5xx and a test proving a 503 followed by a 200 succeeds.', 'Compare the runtime of a sync loop vs `asyncio.gather` for 20 cities and explain the numbers.'],
  },
};
