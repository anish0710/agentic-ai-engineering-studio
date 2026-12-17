export default {
  summary:
    'The Python an AI engineer actually uses every day: idiomatic functions and classes, the right data structure for the job, type hints and Pydantic models, async I/O for concurrent API calls, uv-managed environments, packages and pytest.',
  difficulty: 'beginner',
  estMinutes: 120,
  whyInterviewersAsk: [
    'Python is the lingua franca of AI tooling (OpenAI/Anthropic SDKs, LangChain, FastAPI, PyTorch), so coding rounds are almost always in Python.',
    'Mutable default arguments, shallow copies and late-binding closures are classic screening questions that reveal whether you really understand references.',
    'LLM apps are I/O-bound: knowing when async beats threads (and when neither helps) is asked in nearly every AI backend interview.',
    'Interviewers want to see typed, tested, packaged code, not a 600-line notebook.',
  ],
  keyTerms: [
    { term: 'Idiomatic ("Pythonic")', definition: 'Code that uses the language the way it was designed: comprehensions, context managers, unpacking, `enumerate`, `with`, EAFP error handling.' },
    { term: 'Mutable / immutable', definition: 'A mutable object (list, dict, set) can change in place; an immutable one (int, str, tuple, frozenset) cannot, so "changing" it creates a new object.' },
    { term: 'Generator', definition: 'A function that `yield`s values lazily, one at a time, instead of building a whole list in memory.' },
    { term: 'Type hint', definition: 'An annotation such as `def f(x: int) -> str` that documents intent and lets tools like mypy/pyright catch mistakes. Python does not enforce it at runtime.' },
    { term: 'Pydantic model', definition: 'A class whose fields are type-annotated and **validated at runtime**, turning untrusted dicts/JSON into typed objects (or raising a clear error).' },
    { term: 'Coroutine', definition: 'The object returned by calling an `async def` function. It only runs when awaited or scheduled on the event loop.' },
    { term: 'Event loop', definition: 'The asyncio scheduler that runs many coroutines on one thread, switching whenever one is waiting on I/O.' },
    { term: 'uv', definition: 'A fast Rust-based Python package and project manager (by Astral) that replaces pip, pip-tools, virtualenv and pyenv for most workflows.' },
    { term: 'Lockfile', definition: '`uv.lock`: the exact resolved version of every direct and transitive dependency, so every machine installs the same thing.' },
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
  ],
  quiz: [
    { q: 'What does `print([x * 2 for x in range(3) if x])` output?', options: ['[0, 2, 4]', '[2, 4]', '[1, 2]', '[0, 1, 2]'], answer: 1, explain: '`if x` drops 0 (falsy), so it doubles 1 and 2.' },
    { q: 'Which data structure gives average O(1) membership tests?', options: ['list', 'tuple', 'set', 'str'], answer: 2, explain: 'Sets (and dict keys) are hash tables.' },
    { q: 'Inside `async def handler()`, which call will block the event loop?', options: ['await asyncio.sleep(1)', 'time.sleep(1)', 'await client.get(url)', 'await asyncio.to_thread(work)'], answer: 1, explain: '`time.sleep` blocks the thread, and the loop runs on that thread.' },
    { q: 'Which file should you commit to make installs reproducible with uv?', options: ['.venv/', 'uv.lock', '__pycache__/', '.python-version only'], answer: 1, explain: 'Commit pyproject.toml and uv.lock; gitignore .venv.' },
    { q: 'What happens with `def f(n: int): return n * 2` when called as `f("ab")`?', options: ['TypeError at call time', 'Returns "abab"', 'Returns 0', 'Pydantic coerces it'], answer: 1, explain: 'Type hints are not enforced at runtime; str * 2 repeats the string.' },
    { q: 'What is the safest default for a list parameter?', options: ['items=[]', 'items=list()', 'items=None, then create inside', 'items=()'], answer: 2, explain: 'Defaults are evaluated once; None + create-inside gives a fresh list per call.' },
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
  ],
  commonWrongAnswers: [
    { wrong: '"Python passes arguments by value."', right: 'It passes object references ("call by sharing"): mutations are visible to the caller, rebinding is not.' },
    { wrong: '"Async makes my code run in parallel on multiple cores."', right: 'asyncio is concurrency on one thread; it overlaps waiting, not computation.' },
    { wrong: '"Type hints will raise an error if I pass the wrong type."', right: 'Only static checkers or runtime validators (Pydantic) act on hints; CPython ignores them.' },
  ],
  topicNotes: {
    'Clean, idiomatic Python':
      'Small functions that do one thing, descriptive names, early returns, comprehensions for simple transforms, `with` for resources, and `enumerate`/`zip` instead of index juggling. Prefer EAFP (`try`/`except KeyError`) or `dict.get` over chains of `if key in d`. Format and lint automatically with `ruff format` and `ruff check`.\n\n```python\ntotals = {name: sum(scores) for name, scores in data.items() if scores}\n```',
    'Core data structures':
      '`list` for ordered changeable sequences, `tuple` for fixed records and dict keys, `set` for O(1) membership and dedupe, `dict` for key→value lookup (insertion-ordered). Reach for `collections` (`deque`, `Counter`, `defaultdict`) before hand-rolling. **Iterators** produce values on demand; **generators** (`yield`) are the easy way to write them and keep memory constant.',
    'Type hints & typed models':
      'Annotate function signatures (`def chunk(text: str, size: int = 500) -> list[str]`) and use modern syntax (`list[str]`, `str | None`). Use `@dataclass` for internal records and **Pydantic v2** `BaseModel` where data enters from outside. Run `mypy` or `pyright` in CI to catch mismatches before runtime.',
    'Mutability, scope & failure modes':
      'Names are references, so two variables can point at the same mutable list. Watch for mutable defaults, shallow copies of nested data, and late-binding closures in loops. Scope follows LEGB (Local, Enclosing, Global, Built-in); `global`/`nonlocal` are code smells. Use context managers (`with open(...)`) so resources close even on exceptions, and raise custom exceptions with `raise X from err`.',
    'Files, paths, env vars & serialization':
      'Use `pathlib.Path` for paths, always pass `encoding="utf-8"`, and stream big files line by line. Read config from env vars (`os.environ`), never hard-code secrets. `json` for structured data, `csv.DictReader/DictWriter` for tables, Pydantic `model_dump_json()` for typed objects.\n\n```python\nimport csv, json, os\nfrom pathlib import Path\nout = Path(os.environ.get("OUT_DIR", "out")); out.mkdir(exist_ok=True)\nrows = list(csv.DictReader(open("in.csv", encoding="utf-8")))\n(out / "rows.json").write_text(json.dumps(rows, indent=2), encoding="utf-8")\n```',
    'Sync vs async execution':
      'Sync code runs one step at a time and waits on every network call. Async (`async def` / `await`) lets one thread juggle many waiting operations via the event loop, so 10 API calls take about as long as the slowest one. Use an async HTTP client (`httpx.AsyncClient`), cap concurrency with a `Semaphore`, and never call blocking functions inside a coroutine.',
    'Environments & dependencies with uv':
      'A virtual environment isolates a project\'s packages from the system and other projects. `uv` creates it (`.venv`), records direct deps in `pyproject.toml`, pins the full tree in `uv.lock`, and runs commands inside it with `uv run`. Use `uv sync --locked` in CI and Docker for byte-for-byte reproducible installs.',
    'Modules & packages':
      'A module is one `.py` file; a package is a directory of modules (with `__init__.py`). Use a `src/` layout (`src/app/...`) so tests import the installed package rather than random files, use absolute imports (`from app.models import X`), and guard script entry points with `if __name__ == "__main__":`. Split by responsibility: `models.py`, `client.py`, `service.py`, `cli.py`.',
    'Unit tests and debugging':
      'pytest discovers `test_*.py` files and plain `assert` statements. Test behaviour, not implementation: inputs, outputs, edge cases and error paths; use fixtures for setup and `parametrize` for tables of cases. To debug, read the traceback from the bottom, reproduce with a failing test, add `logging`, and step through with `breakpoint()`.',
  },
  videos: [
    { id: 'XTVP2gS6ftk', topic: 'Clean, idiomatic Python', note: 'Functions end to end: arguments, scope, return values.' },
    { id: 'Mf2RdpEiXjU', topic: 'Clean, idiomatic Python', note: 'Complete OOP in Python: classes, inheritance, dunder methods.' },
    { id: 'l0rgITwCXKg', topic: 'Core data structures', note: 'Python lists in depth.' },
    { id: '-ePqwviZx4I', topic: 'Core data structures', note: 'Tuples and why immutability matters.' },
    { id: 'XPDzwN1aXAQ', topic: 'Core data structures', note: 'Sets and set operations.' },
    { id: '39FONNQb-vc', topic: 'Core data structures', note: 'Dictionaries in depth.' },
    { id: 'pH7YVRhnpUI', topic: 'Core data structures', note: 'How iterators work.' },
    { id: 'ZfJoU67tG1A', topic: 'Core data structures', note: 'Generators and lazy evaluation.' },
    { id: 'GaJ_LmHd0E8', topic: 'Mutability, scope & failure modes', note: 'Mutability, references and garbage collection.' },
    { id: 'sM5-_9bJgdw', topic: 'Modules & packages', note: 'Using built-in modules and imports.' },
    { id: 'Vdz0usYmSsU', topic: 'Sync vs async execution', note: 'Threading vs multiprocessing background for concurrency.' },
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
