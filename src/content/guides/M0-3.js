export default {
  summary:
    'Build production-shaped HTTP APIs with FastAPI: typed routes, Pydantic validation, dependency injection, consistent errors, async endpoints that call other services without blocking, lifespan-managed config, auto-generated OpenAPI docs and tests.',
  difficulty: 'beginner',
  estMinutes: 120,
  whyInterviewersAsk: [
    'FastAPI is the default way to serve LLM features, RAG pipelines and agents in Python, so "wrap this model in an API" is a standard take-home.',
    'Interviewers probe whether you know the difference between `def` and `async def` endpoints and what happens when you block the event loop.',
    'Clean error handling and correct status codes separate production engineers from tutorial followers.',
    'Dependency injection and testability (overriding dependencies in tests) are common design questions.',
  ],
  keyTerms: [
    { term: 'Path operation', definition: 'FastAPI\'s name for a route: an HTTP method + path bound to a Python function, e.g. `@app.get("/tasks/{task_id}")`.' },
    { term: 'Path / query parameter', definition: 'Function arguments that FastAPI fills from the URL path (`{task_id}`) or the query string (`?limit=10`), converted and validated by their type hints.' },
    { term: 'Request body', definition: 'A Pydantic model parameter; FastAPI parses the JSON body into it and returns 422 if it does not validate.' },
    { term: 'response_model', definition: 'The Pydantic model used to filter and serialise what the endpoint returns, and to document the response schema.' },
    { term: 'Dependency (Depends)', definition: 'A function FastAPI calls for you before the endpoint (DB session, current user, settings) and injects the result; can be overridden in tests.' },
    { term: 'Lifespan', definition: 'An async context manager that runs code once at startup (create clients, pools) and once at shutdown (close them).' },
    { term: 'Middleware', definition: 'Code that wraps every request/response: logging, timing, CORS, request ids.' },
    { term: 'OpenAPI', definition: 'A machine-readable JSON description of your API that FastAPI generates from your type hints; it powers `/docs` (Swagger UI) and client generators.' },
    { term: 'ASGI / Uvicorn', definition: 'ASGI is the async Python server interface; Uvicorn is the server process that runs your FastAPI app.' },
  ],
  concept: {
    analogy:
      'A FastAPI app is a well-run front desk. The **router** reads the request slip and sends it to the right clerk (endpoint). Before the clerk starts, an assistant **checks the form** (Pydantic validation) and **hands over the tools** they need (dependencies: DB connection, logged-in user). If something goes wrong, the desk uses a **standard apology letter** (exception handler) rather than shouting the internal problem at the customer. A **receptionist** at the door (middleware) stamps every visitor in and out with a time.',
    plain:
      'You write normal Python functions with type hints. FastAPI reads those hints to figure out where each value comes from (path, query, body, header), converts and validates it, calls your function, then turns the return value into JSON according to the response model. The same hints generate the documentation, so docs never drift from code.',
    precise:
      'FastAPI is built on **Starlette** (ASGI routing, middleware, requests/responses) and **Pydantic v2** (validation/serialisation). At startup it inspects each endpoint signature and builds a dependency graph. Per request it resolves dependencies (caching each one per request), validates inputs (failing with 422 + error details), runs the endpoint (`async def` directly on the event loop, plain `def` in a threadpool), validates/serialises the result through `response_model`, and returns it via an ASGI server such as Uvicorn.',
    internals: [
      {
        heading: '1. Where each parameter comes from',
        body:
          '| Declared as | FastAPI reads it from |\n|---|---|\n| name in the path template `{task_id}` | path |\n| simple type (`int`, `str`, `bool`) not in path | query string |\n| Pydantic model | JSON body |\n| `Header()`, `Cookie()` | headers / cookies |\n| `Depends(fn)` | the return value of `fn` |\n\nAdd constraints with `Annotated`: `limit: Annotated[int, Query(ge=1, le=100)] = 20`.',
      },
      {
        heading: '2. The request lifecycle',
        body:
          '1. Uvicorn receives the HTTP request and calls the ASGI app.\n2. Middleware runs (outermost first): request id, timing, CORS.\n3. Router matches method + path (404/405 if none).\n4. Dependencies resolve (auth may raise 401 here).\n5. Inputs validate (422 on failure).\n6. Endpoint runs; may raise `HTTPException` or a domain exception.\n7. Return value is validated through `response_model` and serialised to JSON.\n8. Middleware sees the response on the way out and logs status + latency.',
      },
      {
        heading: '3. def vs async def',
        body:
          '- `async def` runs **on the event loop**. Great for awaiting async I/O (`httpx.AsyncClient`, async DB drivers). Fatal if you call blocking code inside it.\n- `def` runs in a **threadpool** (default ~40 threads). Safe for sync libraries, but each request holds a thread while it waits.\n\nRule: if everything you call is awaitable, use `async def`; if you must use a sync SDK, use `def` (or `await asyncio.to_thread(...)`).',
      },
      {
        heading: '4. How the OpenAPI schema is derived',
        body:
          'Each route\'s method, path, parameters, request model and `response_model` become an "operation" in `/openapi.json`. Pydantic models become JSON Schemas under `components/schemas`. `status_code=`, `responses=`, `summary=`, `tags=` and docstrings enrich it. Swagger UI (`/docs`) and ReDoc (`/redoc`) just render that JSON.',
      },
    ],
  },
  animations: [
    {
      title: 'Inside one FastAPI request',
      nodes: [
        { id: 'client', label: 'Client', sub: 'curl / frontend', icon: 'user' },
        { id: 'mw', label: 'Middleware', sub: 'request id, timing', icon: 'shield' },
        { id: 'router', label: 'Router + validation', sub: 'Pydantic', icon: 'code' },
        { id: 'deps', label: 'Dependencies', sub: 'settings, auth, db', icon: 'tool' },
        { id: 'endpoint', label: 'Endpoint', sub: 'async def create_task', icon: 'server' },
        { id: 'ext', label: 'External API', sub: 'httpx.AsyncClient', icon: 'api' },
      ],
      steps: [
        { from: 'client', to: 'mw', label: 'POST /tasks {"title": ""}', detail: 'Uvicorn hands the request to the ASGI app; middleware assigns a request id and starts a timer.' },
        { from: 'mw', to: 'router', label: 'Match route', detail: 'Method + path match `POST /tasks`. FastAPI parses the JSON body into `TaskCreate`.' },
        { from: 'router', to: 'client', label: '422 if invalid', detail: 'An empty title violates `min_length=1`, so FastAPI returns 422 with `detail: [{loc, msg, type}]` without calling your code.' },
        { from: 'router', to: 'deps', label: 'Resolve Depends()', detail: 'With a valid body, FastAPI calls `get_settings`, `get_current_user` and `get_repo`. A missing token raises 401 here.' },
        { from: 'deps', to: 'endpoint', label: 'Inject results', detail: 'The endpoint receives a validated model plus ready-to-use dependencies.' },
        { from: 'endpoint', to: 'ext', label: 'await enrich(title)', detail: 'The async call yields the event loop while waiting, so other requests keep being served.' },
        { from: 'ext', to: 'endpoint', label: 'Response / timeout', detail: 'On timeout the endpoint raises a domain error that an exception handler maps to 502/503.' },
        { from: 'endpoint', to: 'client', label: '201 + TaskOut JSON', detail: 'The return value is filtered through `response_model=TaskOut` (no internal fields leak). Middleware logs status and latency.' },
      ],
    },
    {
      title: 'Blocking vs non-blocking an async endpoint',
      nodes: [
        { id: 'r1', label: 'Request 1', icon: 'user' },
        { id: 'loop', label: 'Event loop', sub: '1 thread', icon: 'queue' },
        { id: 'r2', label: 'Request 2', icon: 'user' },
        { id: 'svc', label: 'Slow service', sub: '2s', icon: 'cloud' },
      ],
      steps: [
        { from: 'r1', to: 'loop', label: 'GET /slow', detail: 'Request 1 enters an `async def` endpoint.' },
        { from: 'loop', to: 'svc', label: 'requests.get(...)  ✗', detail: 'A sync call blocks the only loop thread for 2 seconds.' },
        { from: 'r2', to: 'loop', label: 'GET /health waits', detail: 'Request 2 cannot even start; health checks time out and the orchestrator may kill the container.' },
        { from: 'loop', to: 'svc', label: 'await client.get(...)  ✓', detail: 'With httpx.AsyncClient the loop suspends request 1 and keeps running.' },
        { from: 'loop', to: 'r2', label: '/health returns in 1ms', detail: 'Request 2 is served while request 1 is still waiting on the slow service.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Setup and run',
      language: 'bash',
      code:
        'uv init tasks-api && cd tasks-api\nuv add "fastapi[standard]" httpx pydantic-settings\nuv add --dev pytest\n\n# dev server with auto-reload (fastapi[standard] includes uvicorn)\nuv run fastapi dev app/main.py\n# production-style\nuv run uvicorn app.main:app --host 0.0.0.0 --port 8000\n\n# try it\ncurl -s -X POST localhost:8000/tasks -H "Content-Type: application/json" -d \'{"title": "write tests"}\'\ncurl -s localhost:8000/tasks?limit=5\nopen http://localhost:8000/docs   # Swagger UI',
      explanation:
        '`fastapi[standard]` pulls in Uvicorn and the `fastapi` CLI. `fastapi dev` reloads on file change; never use reload in production.',
      output: '{"id":1,"title":"write tests","done":false}\n[{"id":1,"title":"write tests","done":false}]',
    },
    {
      title: 'A complete small API: models, DI, errors, lifespan, middleware, async external call',
      language: 'python',
      code:
        '# app/main.py\nimport logging\nimport time\nimport uuid\nfrom contextlib import asynccontextmanager\nfrom functools import lru_cache\nfrom typing import Annotated\n\nimport httpx\nfrom fastapi import Depends, FastAPI, HTTPException, Query, Request, status\nfrom fastapi.responses import JSONResponse\nfrom pydantic import BaseModel, Field\nfrom pydantic_settings import BaseSettings, SettingsConfigDict\n\nlog = logging.getLogger("tasks")\n\n\nclass Settings(BaseSettings):\n    model_config = SettingsConfigDict(env_file=".env")\n    quotes_url: str = "https://dummyjson.com/quotes/random"\n    http_timeout: float = 5.0\n\n\n@lru_cache\ndef get_settings() -> Settings:\n    return Settings()\n\n\n# ---------- schemas ----------\nclass TaskCreate(BaseModel):\n    title: str = Field(min_length=1, max_length=200)\n    done: bool = False\n\n\nclass TaskOut(BaseModel):\n    id: int\n    title: str\n    done: bool\n\n\nclass TaskPatch(BaseModel):\n    title: str | None = Field(default=None, min_length=1, max_length=200)\n    done: bool | None = None\n\n\n# ---------- domain errors ----------\nclass UpstreamError(Exception):\n    pass\n\n\n# ---------- storage (in-memory for now; Postgres in M0.4) ----------\nclass TaskRepo:\n    def __init__(self) -> None:\n        self._items: dict[int, dict] = {}\n        self._next = 1\n\n    def add(self, data: TaskCreate) -> dict:\n        task = {"id": self._next, **data.model_dump()}\n        self._items[self._next] = task\n        self._next += 1\n        return task\n\n    def get(self, task_id: int) -> dict | None:\n        return self._items.get(task_id)\n\n    def list(self, done: bool | None, limit: int) -> list[dict]:\n        items = [t for t in self._items.values() if done is None or t["done"] == done]\n        return items[:limit]\n\n\n# ---------- lifespan: create shared resources once ----------\n@asynccontextmanager\nasync def lifespan(app: FastAPI):\n    settings = get_settings()\n    app.state.http = httpx.AsyncClient(timeout=settings.http_timeout)\n    app.state.repo = TaskRepo()\n    log.info("startup complete")\n    yield\n    await app.state.http.aclose()\n    log.info("shutdown complete")\n\n\napp = FastAPI(title="Tasks API", version="1.0.0", lifespan=lifespan)\n\n\n# ---------- dependencies ----------\ndef get_repo(request: Request) -> TaskRepo:\n    return request.app.state.repo\n\n\ndef get_http(request: Request) -> httpx.AsyncClient:\n    return request.app.state.http\n\n\nRepo = Annotated[TaskRepo, Depends(get_repo)]\nHttp = Annotated[httpx.AsyncClient, Depends(get_http)]\nConfig = Annotated[Settings, Depends(get_settings)]\n\n\n# ---------- middleware ----------\n@app.middleware("http")\nasync def request_context(request: Request, call_next):\n    request_id = request.headers.get("X-Request-ID", str(uuid.uuid4()))\n    start = time.perf_counter()\n    response = await call_next(request)\n    ms = (time.perf_counter() - start) * 1000\n    response.headers["X-Request-ID"] = request_id\n    log.info("%s %s %s %.1fms id=%s", request.method, request.url.path, response.status_code, ms, request_id)\n    return response\n\n\n# ---------- exception handlers: one error shape, no stack traces ----------\n@app.exception_handler(UpstreamError)\nasync def upstream_handler(request: Request, exc: UpstreamError):\n    return JSONResponse(status_code=502, content={"error": {"code": "upstream_failed", "message": str(exc)}})\n\n\n@app.exception_handler(Exception)\nasync def unhandled_handler(request: Request, exc: Exception):\n    log.exception("unhandled error")  # full traceback goes to logs only\n    return JSONResponse(status_code=500, content={"error": {"code": "internal", "message": "Internal server error"}})\n\n\n# ---------- routes ----------\n@app.get("/health")\nasync def health() -> dict:\n    return {"status": "ok"}\n\n\n@app.post("/tasks", response_model=TaskOut, status_code=status.HTTP_201_CREATED, tags=["tasks"])\nasync def create_task(body: TaskCreate, repo: Repo):\n    return repo.add(body)\n\n\n@app.get("/tasks", response_model=list[TaskOut], tags=["tasks"])\nasync def list_tasks(repo: Repo, done: bool | None = None, limit: Annotated[int, Query(ge=1, le=100)] = 20):\n    return repo.list(done, limit)\n\n\n@app.get("/tasks/{task_id}", response_model=TaskOut, tags=["tasks"])\nasync def get_task(task_id: int, repo: Repo):\n    task = repo.get(task_id)\n    if task is None:\n        raise HTTPException(status_code=404, detail=f"Task {task_id} not found")\n    return task\n\n\n@app.patch("/tasks/{task_id}", response_model=TaskOut, tags=["tasks"])\nasync def update_task(task_id: int, body: TaskPatch, repo: Repo):\n    task = repo.get(task_id)\n    if task is None:\n        raise HTTPException(status_code=404, detail=f"Task {task_id} not found")\n    task.update(body.model_dump(exclude_unset=True))\n    return task\n\n\n@app.get("/motivation", tags=["external"])\nasync def motivation(http: Http, settings: Config) -> dict:\n    try:\n        resp = await http.get(settings.quotes_url)\n        resp.raise_for_status()\n    except httpx.HTTPError as exc:\n        raise UpstreamError(f"quotes service failed: {exc.__class__.__name__}") from exc\n    data = resp.json()\n    return {"quote": data.get("quote"), "author": data.get("author")}',
      explanation:
        'Key patterns to copy:\n\n- **Separate input and output models** (`TaskCreate`, `TaskPatch`, `TaskOut`), so clients cannot set `id` and internal fields never leak.\n- `model_dump(exclude_unset=True)` makes PATCH truly partial.\n- **Lifespan** creates one shared `httpx.AsyncClient` (connection pooling) and closes it on shutdown.\n- **`Annotated[..., Depends(...)]` aliases** keep signatures short and make dependencies overridable in tests.\n- **Exception handlers** turn domain errors into a consistent JSON shape; the catch-all logs the traceback but returns a generic 500.',
      output: 'INFO tasks: startup complete\nINFO tasks: POST /tasks 201 1.2ms id=4f0c...\nINFO tasks: GET /tasks/99 404 0.4ms id=9a1b...',
    },
    {
      title: 'Testing endpoints with TestClient and dependency overrides',
      language: 'python',
      code:
        '# tests/test_api.py   (run: uv run pytest -q)\nimport httpx\nimport pytest\nfrom fastapi.testclient import TestClient\n\nfrom app.main import app, get_http\n\n\n@pytest.fixture\ndef client():\n    with TestClient(app) as c:  # "with" runs the lifespan (startup/shutdown)\n        yield c\n    app.dependency_overrides.clear()\n\n\ndef test_create_and_get_task(client):\n    r = client.post("/tasks", json={"title": "write tests"})\n    assert r.status_code == 201\n    task_id = r.json()["id"]\n    assert client.get(f"/tasks/{task_id}").json()["title"] == "write tests"\n\n\ndef test_validation_error_returns_422(client):\n    r = client.post("/tasks", json={"title": ""})\n    assert r.status_code == 422\n    assert r.json()["detail"][0]["loc"] == ["body", "title"]\n\n\ndef test_missing_task_returns_404(client):\n    assert client.get("/tasks/999").status_code == 404\n\n\ndef test_upstream_failure_maps_to_502(client):\n    fake = httpx.AsyncClient(transport=httpx.MockTransport(lambda req: httpx.Response(503)))\n    app.dependency_overrides[get_http] = lambda: fake\n    r = client.get("/motivation")\n    assert r.status_code == 502\n    assert r.json()["error"]["code"] == "upstream_failed"',
      explanation:
        '`TestClient` calls the app in-process (no real server). `app.dependency_overrides` swaps a real dependency for a fake one, the main reason to use DI. Test the unhappy paths (422, 404, 502) as carefully as the happy path.',
      output: '....                                                         [100%]\n4 passed in 0.31s',
    },
  ],
  gotchas: [
    { title: 'Blocking inside async def', body: 'Calling `requests`, a sync DB driver, or `time.sleep` inside `async def` stalls every request on that worker. Use async libraries, `await asyncio.to_thread(...)`, or make the endpoint a plain `def`.' },
    { title: 'Creating a new HTTP client per request', body: '`async with httpx.AsyncClient()` inside an endpoint throws away connection pooling and TLS sessions on every call. Create one client in the lifespan and inject it.' },
    { title: 'Returning ORM/internal objects without a response_model', body: 'You may leak password hashes or internal ids. Always declare `response_model` (or a return type annotation) with only the public fields.' },
    { title: 'TestClient without `with`', body: 'If you do not use `with TestClient(app)`, lifespan startup does not run and `app.state.*` is missing, leading to confusing AttributeErrors in tests.' },
    { title: 'Catching Exception and returning 200', body: 'Swallowing errors to "keep the API up" breaks clients and monitoring. Map known errors to 4xx/5xx with a stable error shape, and let the catch-all return 500.' },
  ],
  productionReality:
    '**Typical failures:** event-loop blocking (latency spikes across all endpoints), upstream timeouts with no timeout configured, a validation change that breaks old clients (422 storm after deploy), unhandled exceptions leaking stack traces, missing env var crashing on startup.\n\n**How to diagnose:** log method, path, status, latency and request id in middleware; return the request id in a header so users can report it; fail fast at startup with `pydantic-settings` if config is missing; compare `/openapi.json` between versions to detect breaking schema changes; load-test with `hey`/`locust` and watch p95 latency while hitting a slow endpoint.',
  tradeoffs: [
    { option: 'FastAPI', pros: 'Type-driven validation, auto docs, async-first, great DX', cons: 'Easy to misuse async; less "batteries included" than Django', useWhen: 'JSON APIs, ML/LLM model serving, microservices' },
    { option: 'Flask', pros: 'Tiny, mature, huge ecosystem', cons: 'Sync-first, validation/docs need extensions', useWhen: 'Simple sync services or existing Flask codebases' },
    { option: 'Django + DRF', pros: 'ORM, admin, auth, migrations built in', cons: 'Heavier; async support is partial', useWhen: 'Full web products with admin UIs and lots of CRUD' },
  ],
  interview: [
    { level: 'basic', q: 'How does FastAPI know whether a parameter comes from the path, query or body?', a: 'From the signature. Names that appear in the path template are path params; simple types (`int`, `str`, `bool`) that are not in the path are query params; Pydantic models are the JSON body; `Header()`, `Cookie()` and `Depends()` are explicit. Type hints also drive conversion and validation, e.g. `task_id: int` returns 422 for `/tasks/abc`.' },
    { level: 'basic', q: 'Why define separate TaskCreate and TaskOut models?', a: 'Inputs and outputs have different rules. Clients must not set `id` or `created_at`, and responses must not expose internal fields such as `owner_id` or hashes. Separate models make the contract explicit, generate accurate docs and stop mass-assignment bugs.' },
    { level: 'basic', q: 'What status code does FastAPI return when the request body fails validation, and what does it look like?', a: '422 Unprocessable Content, with `{"detail": [{"type": ..., "loc": ["body", "title"], "msg": ..., "input": ...}]}`. You can customise it with an exception handler for `RequestValidationError` if you need a different error envelope.' },
    { level: 'intermediate', q: 'When would you write a def endpoint instead of async def?', a: 'When the endpoint calls blocking code (a sync SDK, sync DB driver, CPU-heavy work). FastAPI runs `def` endpoints in a threadpool, so they do not block the event loop. Use `async def` only when everything inside is awaitable; otherwise a single blocking call freezes all concurrent requests on that worker.' },
    { level: 'intermediate', q: 'What is dependency injection in FastAPI and why is it useful?', a: '`Depends(fn)` tells FastAPI to call `fn` (which can itself have dependencies) and pass the result into the endpoint. It centralises cross-cutting concerns such as settings, DB sessions and the current user, supports `yield` for cleanup, is cached per request, and lets tests replace real resources with `app.dependency_overrides`.' },
    { level: 'intermediate', q: 'How do you design consistent error responses?', a: 'Pick one envelope, for example `{"error": {"code", "message", "request_id"}}`, raise domain exceptions in business code, and map them in `@app.exception_handler`s to the right status (404, 409, 502...). Add a catch-all that logs the traceback and returns a generic 500. Keep machine-readable codes stable so clients can branch on them.' },
    { level: 'intermediate', q: 'What is the lifespan function used for?', a: 'Startup and shutdown work: create a shared `httpx.AsyncClient`, a DB pool, load a model or config, then close/release them after `yield`. It replaces the deprecated `@app.on_event("startup")`. Resources go on `app.state` and are exposed through dependencies.' },
    { level: 'advanced', q: 'Your endpoint calls an external API that sometimes takes 30 seconds. How do you keep the service healthy?', a: 'Use an async client with an explicit timeout (and maybe a shorter connect timeout), cap concurrency to that upstream with a semaphore, retry only idempotent calls with backoff, and map timeouts to 504/503 with a clear error. If the work is inherently slow, return 202 and move it to a background job/queue, letting the client poll or receive a webhook. Add a circuit breaker if failures cascade.' },
    { level: 'advanced', q: 'How is the OpenAPI schema produced, and how would you use it to prevent breaking changes?', a: 'FastAPI walks every route at startup and turns paths, parameters, request models and response models into an OpenAPI 3.1 document; Pydantic models become JSON Schemas. In CI you can export `/openapi.json`, diff it against main with a tool like oasdiff, and fail the build on breaking changes (removed fields, new required params). It also drives typed client generation.' },
    { level: 'advanced', q: 'Health checks start failing under load although the app is "fine". Diagnose it.', a: 'The health endpoint shares the event loop and threadpool with everything else. If an async endpoint blocks, or the threadpool is exhausted by slow sync endpoints, `/health` queues behind them and the orchestrator kills the container, making it worse. Check for blocking calls, measure loop lag, raise worker count, separate liveness (cheap, no deps) from readiness (checks dependencies), and add timeouts upstream.' },
  ],
  quiz: [
    { q: 'In `@app.get("/users/{user_id}")` with `def f(user_id: int, active: bool = True)`, where does `active` come from?', options: ['Path', 'Query string', 'JSON body', 'Header'], answer: 1, explain: 'Simple types not in the path template are query parameters.' },
    { q: 'What happens if a client sends `{"title": 123}` for a field declared `title: str` (Pydantic v2, default lax mode)?', options: ['Coerced to "123"', '422 validation error', '500 error', 'Field is ignored'], answer: 1, explain: 'Pydantic v2 lax mode does not coerce int → str, so FastAPI returns 422.' },
    { q: 'Where should a shared httpx.AsyncClient be created?', options: ['Inside each endpoint', 'At module import as a global, never closed', 'In the lifespan, closed on shutdown', 'In middleware per request'], answer: 2, explain: 'Lifespan gives one pooled client with a clean shutdown.' },
    { q: 'How do you replace a real dependency with a fake in tests?', options: ['monkeypatch the route', 'app.dependency_overrides[real] = fake', 'Edit the OpenAPI schema', 'Set an env var'], answer: 1, explain: 'dependency_overrides is the built-in mechanism.' },
    { q: 'Which is the best response to an unhandled exception in production?', options: ['Return the traceback so users can report it', '200 with {"error": ...}', '500 with a generic message, traceback in logs', 'Restart the process'], answer: 2, explain: 'Never leak internals; log details server-side with a request id.' },
    { q: 'Which endpoint type does FastAPI run in a threadpool?', options: ['async def', 'def', 'Both', 'Neither'], answer: 1, explain: 'Plain def endpoints run in a threadpool so blocking code does not stall the loop.' },
  ],
  cheatsheet: [
    { k: 'Install & run', v: 'uv add "fastapi[standard]" · fastapi dev app/main.py · uvicorn app.main:app' },
    { k: 'Route', v: '@app.post("/tasks", response_model=TaskOut, status_code=201)' },
    { k: 'Constrained query', v: 'limit: Annotated[int, Query(ge=1, le=100)] = 20' },
    { k: 'Partial update', v: 'body.model_dump(exclude_unset=True)' },
    { k: 'Dependency', v: 'Repo = Annotated[TaskRepo, Depends(get_repo)]' },
    { k: '404', v: 'raise HTTPException(status_code=404, detail="...")' },
    { k: 'Error mapping', v: '@app.exception_handler(MyError) → JSONResponse(status_code=..., content=...)' },
    { k: 'Lifespan', v: '@asynccontextmanager async def lifespan(app): setup; yield; teardown' },
    { k: 'Config', v: 'pydantic-settings BaseSettings + @lru_cache get_settings()' },
    { k: 'def vs async def', v: 'async = event loop (await only) · def = threadpool (sync libs OK)' },
    { k: 'Docs', v: '/docs (Swagger) · /redoc · /openapi.json' },
    { k: 'Tests', v: 'with TestClient(app) as c: c.get(...) · app.dependency_overrides' },
  ],
  commonWrongAnswers: [
    { wrong: '"async def makes every endpoint faster."', right: 'Only if the work inside is awaitable I/O; blocking code inside async def makes the whole server slower.' },
    { wrong: '"Validation errors return 400 in FastAPI."', right: 'FastAPI returns 422 by default for request validation failures.' },
    { wrong: '"The docs are written separately from the code."', right: 'They are generated from routes and Pydantic models, so they stay in sync automatically.' },
  ],
  topicNotes: {
    'Routes, parameters & response models':
      'Decorate functions with `@app.get/post/patch/delete`. Path params come from `{name}` in the path, other simple types are query params, Pydantic models are the JSON body. Declare `response_model` (or a return annotation) and `status_code` so the output is filtered, validated and documented.\n\n```python\n@app.get("/tasks/{task_id}", response_model=TaskOut)\nasync def get_task(task_id: int, include_notes: bool = False): ...\n```',
    'Validation with Pydantic':
      'Request bodies are Pydantic v2 models; constraints like `Field(min_length=1, max_length=200)`, `EmailStr`, `Literal["low","high"]` and `@field_validator` run before your code. Invalid input never reaches the endpoint and returns 422 with precise error locations. Use separate Create/Update/Out models for clean contracts.',
    'Dependency injection':
      '`Depends(fn)` lets FastAPI build and inject resources (settings, DB session, current user, HTTP client). Dependencies can depend on other dependencies, use `yield` to clean up, and are cached per request. In tests, `app.dependency_overrides[fn] = fake` swaps them out.',
    'Status codes & error responses':
      'Use 201 for creates, 204 for deletes with no body, 404 for missing resources, 409 for conflicts, 422 for validation, 401/403 for auth, 502/503/504 for upstream problems. Return one consistent error envelope (e.g. `{"error": {"code", "message"}}`) so clients can handle errors generically.',
    'Clean exception handling':
      'Raise `HTTPException` for simple HTTP errors and custom domain exceptions for business rules, then map them with `@app.exception_handler`. Add a catch-all handler that calls `log.exception(...)` and returns a generic 500; never send tracebacks or SQL errors to clients.',
    'Generated OpenAPI docs':
      'FastAPI builds an OpenAPI 3.1 schema from your routes, type hints and models at `/openapi.json`, rendered at `/docs` (Swagger UI) and `/redoc`. Improve it with `summary`, `description`, `tags`, `responses={404: {...}}` and `Field(description=..., examples=[...])`. The schema can generate typed clients and be diffed in CI to catch breaking changes.',
    'Sync vs async endpoints':
      '`async def` endpoints run on the event loop and should only `await` non-blocking I/O. Plain `def` endpoints run in a threadpool and are the safe choice for sync libraries. Mixing them up (blocking calls inside `async def`) is the #1 FastAPI performance bug.',
    'Calling external services without blocking':
      'Use `httpx.AsyncClient` created once in the lifespan, set explicit timeouts, and `await` the call. Wrap transport/HTTP errors into a domain exception mapped to 502/504. For many parallel calls use `asyncio.gather` with a semaphore; for sync-only SDKs use `await asyncio.to_thread(...)`.',
    'Startup, config & middleware':
      'Use a `lifespan` async context manager for startup/shutdown (create clients and pools, then close them). Load configuration from env vars with `pydantic-settings` so a missing variable fails at startup, not mid-request. Middleware (`@app.middleware("http")` or `app.add_middleware(CORSMiddleware, ...)`) handles cross-cutting concerns like request ids, timing logs and CORS.',
    'Testing endpoints':
      '`fastapi.testclient.TestClient` sends requests to the app in-process; use it inside `with` so lifespan runs. Assert status codes and JSON for happy and unhappy paths, and override dependencies to fake databases or external APIs. For async-only tests use `httpx.AsyncClient(transport=httpx.ASGITransport(app=app))`.',
  },
  videos: [],
  practice: {
    title: 'Build a validated, documented Bookmarks API',
    steps: [
      'Create `BookmarkCreate`, `BookmarkUpdate` and `BookmarkOut` models (URL validated with `HttpUrl`, tags as a list of short strings).',
      'Implement POST/GET list (with `tag` filter and `limit`)/GET one/PATCH/DELETE routes with correct status codes.',
      'Add an endpoint that fetches the page title of a bookmark\'s URL asynchronously with a shared `httpx.AsyncClient` and a 5 s timeout, mapping failures to 502.',
      'Add a request-id + timing middleware and a single error envelope via exception handlers.',
      'Write TestClient tests for 201, 404, 422 and the 502 path using a dependency override; open `/docs` and check every model is documented.',
    ],
    stretch: ['Add API-key auth as a dependency that reads `X-API-Key` and returns 401 when missing.', 'Export `/openapi.json` and generate a typed client with `openapi-python-client`.'],
  },
};
