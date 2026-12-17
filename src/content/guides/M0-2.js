export default {
  summary:
    'How a request travels from a client to a server and back: methods, status codes, headers, JSON bodies, REST resource design and API authentication, which is the vocabulary behind every LLM API you will call.',
  difficulty: 'beginner',
  estMinutes: 75,
  whyInterviewersAsk: [
    'Every LLM provider is consumed over HTTP, so engineers who cannot read a 429 or a 401 debug slowly.',
    'Backend rounds routinely ask you to design a small REST API and justify methods and status codes.',
    'Idempotency and retries come up again in LLM orchestration (Level 2) and in production reliability (Level 10).',
    'Leaking API keys through URLs or client code is a classic security red flag.',
  ],
  keyTerms: [
    { term: 'HTTP', definition: 'A text-based request/response protocol. A client sends a request; the server sends exactly one response back.' },
    { term: 'Method (verb)', definition: 'What the client wants to do with a resource: GET reads, POST creates, PUT replaces, PATCH updates part, DELETE removes.' },
    { term: 'Status code', definition: 'A 3-digit number in the response that summarises what happened (2xx ok, 4xx client mistake, 5xx server failure).' },
    { term: 'Header', definition: 'A key/value line of metadata such as Content-Type, Authorization or Retry-After.' },
    { term: 'Idempotent', definition: 'Doing the same request once or ten times leaves the server in the same state. GET, PUT and DELETE are idempotent; POST is not.' },
    { term: 'Resource', definition: 'A noun your API exposes, identified by a URL, such as /tasks/42.' },
    { term: 'Bearer token', definition: 'A secret sent as `Authorization: Bearer <token>`; whoever "bears" it is treated as authenticated.' },
    { term: 'JSON', definition: 'JavaScript Object Notation, the default text format for API bodies: objects, arrays, strings, numbers, booleans, null.' },
  ],
  concept: {
    analogy:
      'Think of a restaurant. You (the **client**) hand the waiter an order slip (the **request**) that says *what* you want (the **method + URL**), any special instructions (the **headers**) and the details (the **body**). The kitchen (the **server**) cooks and the waiter returns a plate plus a note: "served", "we are out of that" or "the kitchen is on fire". Those notes are the **status code**.',
    plain:
      'HTTP is a conversation with strict turns. The client always speaks first, the server always answers once, and neither remembers the previous conversation unless you send something (a cookie or token) to remind it. That "no memory" property is called **statelessness**, and it is what lets you put many identical servers behind a load balancer.',
    precise:
      'HTTP/1.1 (RFC 9110/9112) defines a message as a **start line**, **header fields**, an empty line, and an optional **body**. A request start line is `METHOD request-target HTTP-version`; a response start line is `HTTP-version status-code reason`. Semantics such as safety (no side effects) and idempotency are properties of methods, not of your implementation, and clients, proxies and SDKs rely on them when deciding whether to **retry**.',
    internals: [
      {
        heading: '1. What actually goes over the wire',
        body:
          'Before any HTTP is sent, the client resolves DNS, opens a TCP connection and (for HTTPS) performs a TLS handshake. Then the raw text looks like this:\n\n```text\nPOST /v1/tasks?notify=true HTTP/1.1\nHost: api.example.com\nAuthorization: Bearer sk-live-...\nContent-Type: application/json\nContent-Length: 38\n\n{"title": "Write notes", "done": false}\n```\n\nand the server answers:\n\n```text\nHTTP/1.1 201 Created\nContent-Type: application/json\nLocation: /v1/tasks/42\n\n{"id": 42, "title": "Write notes", "done": false}\n```',
      },
      {
        heading: '2. Status code families',
        body:
          '| Family | Meaning | Codes you must know |\n|---|---|---|\n| 2xx | Success | 200 OK, 201 Created, 204 No Content |\n| 3xx | Go elsewhere | 301/308 permanent, 304 Not Modified |\n| 4xx | **Client** made a mistake | 400 bad input, 401 not authenticated, 403 not allowed, 404 not found, 409 conflict, 422 validation, 429 rate-limited |\n| 5xx | **Server** failed | 500 bug, 502 bad gateway, 503 unavailable, 504 gateway timeout |\n\nRule of thumb for retries: **retry 429 and most 5xx with backoff; never blindly retry 4xx**, because sending the same bad request again will fail again.',
      },
      {
        heading: '3. Where data can live in a request',
        body:
          '- **Path parameter** identifies *which* resource: `/tasks/42`\n- **Query parameter** filters or shapes the result: `/tasks?done=false&limit=20`\n- **Headers** carry metadata: auth, content type, idempotency keys, tracing ids\n- **Body** carries the representation you are creating or updating (JSON)\n- **Cookies** are headers the browser stores and sends back automatically, mostly for browser sessions',
      },
      {
        heading: '4. Why idempotency matters for AI engineers',
        body:
          'Networks drop responses. If a POST to "charge the card" or "send the email" times out, the client does not know whether it ran. APIs solve this with an **Idempotency-Key** header: the server stores the key and returns the same result if it sees it again. You will meet the same idea in agent tool calls, where a retried tool must not double-book a meeting.',
      },
    ],
  },
  animations: [
    {
      title: 'How an HTTP request travels',
      nodes: [
        { id: 'client', label: 'Client', sub: 'curl / Python / browser', icon: 'user' },
        { id: 'dns', label: 'DNS', sub: 'name → IP', icon: 'cloud' },
        { id: 'lb', label: 'Load balancer', sub: 'TLS termination', icon: 'shield' },
        { id: 'api', label: 'API server', sub: 'FastAPI route', icon: 'server' },
        { id: 'db', label: 'Database', sub: 'PostgreSQL', icon: 'db' },
      ],
      steps: [
        { from: 'client', to: 'dns', label: 'Resolve api.example.com', detail: 'The client asks DNS for the IP address behind the hostname. Results are cached, so this is usually instant.' },
        { from: 'dns', to: 'client', label: '203.0.113.10', detail: 'DNS returns an IP. The client opens a TCP connection to port 443 and performs a TLS handshake.' },
        { from: 'client', to: 'lb', label: 'POST /v1/tasks', detail: 'The encrypted request carries the method, path, headers (Authorization, Content-Type) and a JSON body.' },
        { from: 'lb', to: 'api', label: 'Forward to a healthy instance', detail: 'Because HTTP is stateless, any instance can serve the request. The load balancer picks one.' },
        { from: 'api', to: 'api', label: 'Validate & authenticate', detail: 'The server checks the bearer token (401 if missing/invalid) and validates the JSON (422 if malformed).' },
        { from: 'api', to: 'db', label: 'INSERT task', detail: 'Business logic runs and the new row is persisted.' },
        { from: 'db', to: 'api', label: 'id = 42', detail: 'The database returns the generated id.' },
        { from: 'api', to: 'client', label: '201 Created + JSON', detail: 'The response has status 201, a Location header pointing at /v1/tasks/42 and the created resource as JSON.' },
      ],
    },
    {
      title: 'Retrying safely after a 429',
      nodes: [
        { id: 'app', label: 'Your app', icon: 'code' },
        { id: 'llm', label: 'LLM API', sub: 'rate-limited', icon: 'llm' },
      ],
      steps: [
        { from: 'app', to: 'llm', label: 'POST /chat/completions', detail: 'Your app sends a request during a traffic spike.' },
        { from: 'llm', to: 'app', label: '429 Too Many Requests', detail: 'The provider rejects it and sends a Retry-After header (seconds to wait).' },
        { from: 'app', to: 'app', label: 'Back off 2s (+ jitter)', detail: 'Exponential backoff with random jitter stops thousands of clients retrying at the same instant.' },
        { from: 'app', to: 'llm', label: 'Retry same request', detail: 'Safe because it is a read-like generation call. Non-idempotent calls need an idempotency key.' },
        { from: 'llm', to: 'app', label: '200 OK', detail: 'Success. Log the attempt count so you can see rate-limit pressure in dashboards.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Inspect a real API with curl',
      language: 'bash',
      code:
        '# -i shows status line + headers, -s hides the progress bar\ncurl -si https://httpbin.org/get?topic=http\n\n# POST JSON with a header\ncurl -si -X POST https://httpbin.org/post \\\n  -H "Content-Type: application/json" \\\n  -H "Authorization: Bearer $API_TOKEN" \\\n  -d \'{"title": "learn http", "done": false}\'\n\n# Just print the status code\ncurl -s -o /dev/null -w "%{http_code}\\n" https://httpbin.org/status/404',
      explanation:
        '`-i` is the fastest way to *see* HTTP. Notice the token comes from an environment variable (`$API_TOKEN`), so it never ends up in your shell history or a URL.',
      output: 'HTTP/2 200\ncontent-type: application/json\n...\n404',
    },
    {
      title: 'A small Python client with timeouts, retries and error handling',
      language: 'python',
      code:
        'import os\nimport random\nimport time\n\nimport httpx  # uv add httpx\n\nAPI = "https://httpbin.org"\nTOKEN = os.environ.get("API_TOKEN", "demo")\nRETRYABLE = {429, 500, 502, 503, 504}\n\n\ndef request_with_retry(method: str, path: str, *, json=None, max_attempts: int = 4) -> httpx.Response:\n    headers = {"Authorization": f"Bearer {TOKEN}"}\n    with httpx.Client(base_url=API, timeout=httpx.Timeout(10.0, connect=3.0)) as client:\n        for attempt in range(1, max_attempts + 1):\n            backoff = 2 ** attempt + random.random()  # exponential backoff + jitter\n            try:\n                resp = client.request(method, path, json=json, headers=headers)\n            except httpx.TransportError as exc:  # DNS, connect, read timeout\n                if attempt == max_attempts:\n                    raise\n                print(f"network error {exc!r}, retrying in {backoff:.1f}s")\n                time.sleep(backoff)\n                continue\n            if resp.status_code not in RETRYABLE or attempt == max_attempts:\n                resp.raise_for_status()  # 4xx -> raise immediately, never retried\n                return resp\n            wait = float(resp.headers.get("Retry-After", 0)) or backoff\n            print(f"{resp.status_code}, retrying in {wait:.1f}s")\n            time.sleep(wait)\n    raise RuntimeError("unreachable")\n\n\nif __name__ == "__main__":\n    r = request_with_retry("POST", "/post", json={"title": "learn http"})\n    print(r.status_code, r.json()["json"])',
      explanation:
        'Three habits worth copying into every API client:\n\n1. **Always set a timeout.** The default in many libraries is "wait forever".\n2. **Retry only what is retryable**: transport errors, 429 and 5xx. A 400 or 401 will fail again.\n3. **Honour `Retry-After`** and otherwise back off exponentially.',
      output: '200 {\'title\': \'learn http\'}',
    },
    {
      title: 'Designing REST endpoints for a "tasks" resource',
      language: 'text',
      code:
        'GET    /v1/tasks?done=false&limit=20   200  list (paginated)\nPOST   /v1/tasks                       201  create   (Location: /v1/tasks/{id})\nGET    /v1/tasks/{id}                  200  read     | 404 if missing\nPATCH  /v1/tasks/{id}                  200  partial update | 422 invalid body\nPUT    /v1/tasks/{id}                  200  full replace (idempotent)\nDELETE /v1/tasks/{id}                  204  delete (idempotent: 2nd call -> 204 or 404)\nPOST   /v1/tasks/{id}/complete         200  action that is not plain CRUD',
      explanation:
        'Nouns in URLs, verbs in methods. Version the API (`/v1`) from day one. When an action does not map cleanly to CRUD, a sub-resource like `/complete` is clearer than overloading PATCH.',
    },
  ],
  gotchas: [
    { title: '401 vs 403', body: '**401 Unauthorized** really means *unauthenticated*: "I do not know who you are". **403 Forbidden** means "I know who you are, and you are not allowed". Mixing them up is a common interview slip.' },
    { title: 'Secrets in URLs', body: 'Query strings end up in server logs, proxy logs and browser history. Put API keys in the `Authorization` header, and never ship provider keys in front-end JavaScript.' },
    { title: 'Returning 200 with an error body', body: '`200 {"error": "not found"}` breaks every client, retry policy and monitoring dashboard that relies on status codes. Use the right code.' },
    { title: 'No timeout', body: 'A request without a timeout can hang a worker forever. Under load this turns one slow upstream into a full outage.' },
    { title: 'Assuming POST is safe to retry', body: 'Retrying a timed-out POST can create duplicates. Use idempotency keys or make the operation naturally idempotent.' },
  ],
  productionReality:
    '**Typical failures:** expired tokens (sudden 401 storm after a key rotation), rate limits during batch jobs (429), upstream slowness (504 from your gateway even though your code is fine) and payload drift (a provider adds or renames a JSON field).\n\n**How to diagnose:** reproduce with `curl -v`, log method, path, status, latency and a request id for every outbound call, and alert on the *rate* of 4xx/5xx rather than single errors.',
  tradeoffs: [
    { option: 'REST + JSON', pros: 'Universal tooling, cacheable GETs, easy to debug with curl', cons: 'Over/under-fetching, no built-in schema', useWhen: 'Default for public and internal APIs' },
    { option: 'GraphQL', pros: 'Clients fetch exactly the fields they need', cons: 'Harder caching, query cost control', useWhen: 'Many front-ends with different data needs' },
    { option: 'gRPC', pros: 'Fast binary protocol, strict contracts, streaming', cons: 'Not browser-native, harder to inspect', useWhen: 'Service-to-service traffic with tight latency budgets' },
  ],
  interview: [
    { level: 'basic', q: 'Walk me through what happens when you call an API with curl.', a: 'DNS resolves the host to an IP, the client opens a TCP connection and does a TLS handshake for HTTPS, then sends a request line (method + path), headers and an optional body. The server routes it, authenticates, validates, runs logic, and returns one response with a status code, headers and body. The connection may be kept alive for the next request.' },
    { level: 'basic', q: 'What is the difference between PUT and PATCH?', a: '**PUT** replaces the whole resource with the representation you send and is idempotent. **PATCH** applies a partial change. It *can* be idempotent (set `done=true`) but is not guaranteed to be (`increment counter`).' },
    { level: 'basic', q: 'Which status code would you return for invalid JSON input vs a missing resource vs a duplicate email?', a: '400 (or 422 for well-formed JSON that fails validation, which is what FastAPI returns), 404 for a missing resource, and 409 Conflict for a duplicate that violates a uniqueness rule.' },
    { level: 'intermediate', q: 'What does idempotent mean and why does it matter for retries?', a: 'An operation is idempotent if repeating it has the same effect as doing it once. Clients and proxies retry on timeouts; if the operation is not idempotent you risk duplicates. GET/PUT/DELETE are idempotent by definition; for POST you add an **Idempotency-Key** header that the server deduplicates on.' },
    { level: 'intermediate', q: 'You call an LLM API and get 429. What do you do?', a: 'Treat it as back-pressure, not a bug. Read `Retry-After` if present, otherwise exponential backoff with jitter and a cap on attempts. Then fix the cause: add client-side rate limiting or a queue, batch requests, cache repeated prompts, or request a higher quota. Log and graph 429 rates.' },
    { level: 'intermediate', q: 'How should an API key be sent, and where should it never appear?', a: 'In a header (`Authorization: Bearer ...` or a provider-specific header), loaded from an environment variable or secret manager. Never in URLs (logged everywhere), git repos, front-end bundles or mobile apps. Browser clients should call your own backend, which holds the key.' },
    { level: 'intermediate', q: 'What makes an API "RESTful"?', a: 'Resources identified by URLs (nouns), standard methods for actions, stateless requests, meaningful status codes, representations such as JSON, and cacheability where it makes sense. In practice: consistent naming, versioning, pagination, and a consistent error shape.' },
    { level: 'advanced', q: 'Design the error response format for a public API.', a: 'Use a consistent JSON shape on every non-2xx response, for example `{"error": {"code": "task_not_found", "message": "Task 42 does not exist", "request_id": "..."}}`, or RFC 9457 `application/problem+json`. A machine-readable `code` lets clients branch; a `request_id` lets support find the logs; never include stack traces.' },
    { level: 'advanced', q: 'Your service returns 504s but your logs show the handler finished in 50ms. What is going on?', a: 'The 504 comes from a gateway or load balancer that timed out waiting for *something*. Check whether the response is being streamed slowly, whether a proxy has a lower timeout than the app, connection pool exhaustion before your handler even runs, or DNS/health-check routing to a dead instance. Correlate gateway logs and app logs by request id.' },
  ],
  quiz: [
    { q: 'Which method is NOT idempotent by definition?', options: ['GET', 'PUT', 'DELETE', 'POST'], answer: 3, explain: 'POST typically creates something new each time; repeating it can create duplicates.' },
    { q: 'A client sends a valid token but tries to delete another user\'s task. Best status?', options: ['401', '403', '404', '409'], answer: 1, explain: 'The user is authenticated but not authorised: 403. Some APIs return 404 to avoid revealing existence, but 403 is the textbook answer.' },
    { q: 'Which responses are generally safe to retry with backoff?', options: ['400 and 422', '401 and 403', '429 and 503', '404 and 409'], answer: 2, explain: '429 and 503 signal temporary conditions. 4xx validation or auth errors will fail again.' },
    { q: 'Where should a filter like "only incomplete tasks" go?', options: ['Path parameter', 'Query parameter', 'Request body of a GET', 'A cookie'], answer: 1, explain: 'Filters, sorting and pagination belong in the query string: /tasks?done=false.' },
    { q: 'What does `Content-Type: application/json` on a request tell the server?', options: ['The format the client wants back', 'The format of the request body', 'That the request is authenticated', 'That the response can be cached'], answer: 1, explain: 'Content-Type describes the body being sent. `Accept` describes what the client wants back.' },
  ],
  cheatsheet: [
    { k: 'Message shape', v: 'start line → headers → blank line → body' },
    { k: 'Safe methods', v: 'GET, HEAD, OPTIONS (no side effects)' },
    { k: 'Idempotent methods', v: 'GET, PUT, DELETE (+ safe methods)' },
    { k: '201 vs 204', v: '201 Created (+ Location header) · 204 No Content (empty body)' },
    { k: '401 vs 403', v: '401 = who are you? · 403 = not allowed' },
    { k: '409 vs 422', v: '409 conflicts with state · 422 body fails validation' },
    { k: 'Retry on', v: 'transport errors, 429, 502, 503, 504 with backoff + jitter' },
    { k: 'Auth header', v: 'Authorization: Bearer <token> (never in URL)' },
    { k: 'curl debug', v: 'curl -v (full exchange) · -i (headers) · -w "%{http_code}"' },
    { k: 'REST naming', v: 'plural nouns, /v1 prefix, verbs come from methods' },
  ],
  commonWrongAnswers: [
    { wrong: '"401 means you do not have permission."', right: '401 means unauthenticated; 403 means authenticated but not permitted.' },
    { wrong: '"PATCH is always idempotent."', right: 'Only if the patch sets values; increment-style patches are not.' },
    { wrong: '"HTTPS hides the URL path from everyone."', right: 'The path is encrypted on the wire, but servers, proxies you control and logs still record it, so secrets do not belong there.' },
  ],
  topicNotes: {
    'The HTTP request/response cycle':
      'Client opens a connection (DNS → TCP → TLS), sends **one request** (method, URL, headers, body), and receives **one response** (status, headers, body). HTTP is stateless: each request must carry everything the server needs, such as an auth token.',
    'Methods & idempotency':
      'GET reads, POST creates, PUT replaces, PATCH partially updates, DELETE removes. **Idempotent** = safe to repeat (GET/PUT/DELETE). POST needs an `Idempotency-Key` header if clients may retry it.',
    'Status codes':
      '2xx success, 3xx redirect, 4xx client error, 5xx server error. Know 200, 201, 204, 400, 401, 403, 404, 409, 422, 429, 500, 502, 503, 504, and which of them are worth retrying.',
    'Headers, params, bodies & cookies':
      'Path params pick the resource (`/tasks/42`), query params filter it (`?done=false`), headers carry metadata (`Authorization`, `Content-Type`, `Accept`), the body carries the JSON payload, and cookies are browser-managed headers used for sessions.',
    'Working with JSON':
      'In Python, `json.loads` / `json.dumps` convert between text and dicts; `httpx`/`requests` do it for you via `resp.json()` and `json=`. Validate shape with Pydantic rather than trusting keys exist:\n\n```python\nfrom pydantic import BaseModel\nclass Task(BaseModel):\n    id: int\n    title: str\n    done: bool = False\nTask.model_validate(resp.json())\n```',
    'RESTful resource design':
      'Model nouns as collections (`/tasks`) and items (`/tasks/{id}`), use methods for verbs, version with `/v1`, paginate lists, and return a consistent error shape. Keep URLs lowercase and plural.',
    'Authentication basics':
      'API keys and bearer tokens go in the `Authorization` header, loaded from environment variables. Keys never go in URLs, git, or browser code. 401 = missing/invalid credentials, 403 = valid credentials without permission.',
    'Inspecting APIs with curl & Postman':
      '`curl -v` shows the full exchange; `-H` adds headers, `-d` sends a body, `-w "%{http_code}"` prints the status. Postman/Bruno save collections and environments; Python `httpx` is ideal for scripted checks.',
  },
  videos: [
    { id: 'b-YBvPmCTew', topic: 'Working with JSON', note: 'Calls a real news API from Python and parses the JSON response.' },
    { id: 'N6hyN6BW6ao', topic: 'Working with JSON', note: 'Reading and writing JSON (and other formats) with pandas.' },
  ],
  practice: {
    title: 'Reverse-engineer a public API',
    steps: [
      'Pick a public API (GitHub, Open-Meteo or httpbin) and read its docs.',
      'Use `curl -v` to make a GET, a request with a query parameter and an authenticated request.',
      'Trigger and record a 401, a 404 and (if possible) a 429. Note the headers returned with each.',
      'Write a typed Python client with timeouts and retries using the example above.',
      'Design (on paper) a REST API for a bookmarks app: endpoints, methods, status codes and error shape.',
    ],
    stretch: ['Add an Idempotency-Key to your POST and explain how a server would store it.'],
  },
};
