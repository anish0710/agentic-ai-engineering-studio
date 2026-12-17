export default {
  summary:
    'Package a FastAPI service into a Docker image that runs the same everywhere, wire it to Postgres with Compose, debug startup failures from logs, and deploy it to a public HTTPS URL with production config and secrets kept separate from local development.',
  difficulty: 'beginner',
  estMinutes: 110,
  whyInterviewersAsk: [
    '"It works on my machine" is the most common deployment failure; Docker is how teams eliminate it, and every AI service ships as a container.',
    'Interviewers ask you to write or critique a Dockerfile: layer ordering, image size, non-root users, secrets.',
    'Debugging a container that exits immediately or cannot reach its database is a standard practical scenario.',
    'Model servers (vLLM, Ollama), vector DBs and agents in later levels are all deployed as containers.',
  ],
  keyTerms: [
    { term: 'Image', definition: 'A read-only, layered template containing an OS userland, runtime, dependencies and your code. Built from a Dockerfile.' },
    { term: 'Container', definition: 'A running (or stopped) instance of an image: an isolated process with its own filesystem, network and environment.' },
    { term: 'Dockerfile', definition: 'A text recipe of instructions (`FROM`, `COPY`, `RUN`, `CMD`) used to build an image.' },
    { term: 'Layer', definition: 'The filesystem change produced by one build instruction. Layers are cached and reused if their inputs did not change.' },
    { term: 'Registry', definition: 'A server that stores images (Docker Hub, GitHub Container Registry, AWS ECR, Google Artifact Registry).' },
    { term: 'Port mapping', definition: '`-p 8000:8000` forwards a host port to a container port; the app must listen on `0.0.0.0` inside the container.' },
    { term: 'Volume', definition: 'Storage managed outside the container\'s writable layer, so data survives container removal (e.g. Postgres data).' },
    { term: 'Docker Compose', definition: 'A YAML file describing several containers (app + db), their networks, env and dependencies, started with `docker compose up`.' },
    { term: 'PaaS', definition: 'Platform-as-a-Service (Render, Railway, Fly.io, Cloud Run, AWS App Runner) that runs your container and gives you a public HTTPS URL.' },
  ],
  concept: {
    analogy:
      'Shipping containers changed world trade because every crane, ship and truck handles the same standard box, whatever is inside. A Docker **image** is that standard box for software: your app, its Python version, its libraries and its start command, sealed together. Any machine with a container runtime (your laptop, CI, AWS) can run it the same way. The **Dockerfile** is the packing list, and the **registry** is the port warehouse.',
    plain:
      'Your **application** is your code. Its **environment** is everything it needs around it: Python 3.12, the exact packages in uv.lock, system libraries, env vars, a database. The **machine** is the hardware and OS kernel running it. Docker freezes the environment into an image so only the machine changes between laptop and production. Deployment means pushing that image somewhere that runs it, injecting production config, and routing a public URL to it.',
    precise:
      'A container is a normal Linux process isolated with kernel **namespaces** (pid, net, mount, user...) and limited with **cgroups** (CPU, memory). It shares the host kernel, unlike a VM. An image is an ordered stack of content-addressed, read-only filesystem layers (OCI format) plus config (entrypoint, env, exposed ports); at runtime a thin writable layer is added on top. Builds are cached per instruction: if an instruction and its inputs are unchanged, the cached layer is reused, and every later layer is rebuilt once one changes.',
    internals: [
      {
        heading: '1. App vs environment vs machine',
        body:
          '| Layer | Examples | Who controls it |\n|---|---|---|\n| Application | `app/`, routes, business logic | you (Git) |\n| Environment | Python version, uv.lock packages, OS libs, env vars, secrets, attached services | Dockerfile + platform config |\n| Machine | CPU arch (amd64/arm64), kernel, RAM, network | laptop / cloud provider |\n\nMost "works locally, fails in prod" bugs are environment differences: a missing env var, a different Python, `localhost` meaning something else, or an arm64 Mac building an image for an amd64 server.',
      },
      {
        heading: '2. Layer caching: order matters',
        body:
          'Put rarely changing steps first and frequently changing steps last:\n\n1. `FROM python:3.12-slim` (changes almost never)\n2. copy **only** `pyproject.toml` + `uv.lock`, install dependencies (changes when deps change)\n3. copy the source code (changes on every commit)\n\nIf you `COPY . .` before installing dependencies, every code edit reinstalls every package. `.dockerignore` keeps `.venv`, `.git`, `.env` and caches out of the build context, which makes builds faster and stops secrets leaking into images.',
      },
      {
        heading: '3. Container networking in one paragraph',
        body:
          'Inside a container, `localhost` is **the container itself**. With Compose, services share a network and reach each other by service name: the API connects to `db:5432`, not `localhost:5432`. To reach the API from your browser, publish the port (`-p 8000:8000`) and make Uvicorn bind `0.0.0.0`, because `127.0.0.1` inside the container is unreachable from outside.',
      },
      {
        heading: '4. What a platform does when you deploy',
        body:
          'Build (or pull) the image → store it in a registry → start containers with production env vars and secrets injected → run health checks → route traffic through a load balancer with TLS → stream logs → restart on crash. Most platforms pass the port to listen on in a `PORT` env var, so your start command should read it.',
      },
    ],
  },
  animations: [
    {
      title: 'From source code to a public URL',
      nodes: [
        { id: 'code', label: 'Source + Dockerfile', icon: 'code' },
        { id: 'build', label: 'docker build', sub: 'cached layers', icon: 'container' },
        { id: 'registry', label: 'Registry', sub: 'GHCR / ECR', icon: 'cloud' },
        { id: 'platform', label: 'Platform', sub: 'Cloud Run / Fly / Render', icon: 'server' },
        { id: 'db', label: 'Managed Postgres', icon: 'db' },
        { id: 'user', label: 'Public user', sub: 'https://...', icon: 'user' },
      ],
      steps: [
        { from: 'code', to: 'build', label: 'Build image', detail: 'Base image → install locked deps (cached) → copy code → set non-root user and CMD. Tag it with the git SHA.' },
        { from: 'build', to: 'registry', label: 'docker push app:3f2a9c1', detail: 'The immutable image is stored. The same tag is what CI tested and what production runs.' },
        { from: 'registry', to: 'platform', label: 'Deploy revision', detail: 'The platform pulls the image and starts containers with production env vars and secrets injected (not baked into the image).' },
        { from: 'platform', to: 'db', label: 'Connect via DATABASE_URL', detail: 'The app reads the production DSN from the environment. Migrations run as a release step before traffic switches.' },
        { from: 'platform', to: 'platform', label: 'Health check /health', detail: 'Traffic only moves to the new revision when it reports healthy; otherwise the old one keeps serving.' },
        { from: 'user', to: 'platform', label: 'GET https://api.example.com/docs', detail: 'TLS terminates at the platform\'s load balancer, which forwards to the container on $PORT.' },
        { from: 'platform', to: 'user', label: '200 + Swagger UI', detail: 'The service is publicly reachable. Logs and metrics stream to the platform dashboard.' },
      ],
    },
    {
      title: 'Debugging a container that exits on startup',
      nodes: [
        { id: 'you', label: 'You', icon: 'user' },
        { id: 'ctr', label: 'Container', sub: 'status: Exited (1)', icon: 'container' },
        { id: 'logs', label: 'docker logs', icon: 'doc' },
        { id: 'env', label: 'Env / network', icon: 'tool' },
      ],
      steps: [
        { from: 'you', to: 'ctr', label: 'docker ps -a', detail: 'The container is "Exited (1) 3 seconds ago", so the process crashed.' },
        { from: 'you', to: 'logs', label: 'docker logs api', detail: 'The last lines show: `ValidationError: database_url Field required`. The app fails fast because config is missing.' },
        { from: 'you', to: 'env', label: 'Check env injection', detail: 'You forgot `--env-file .env`. Fix it and rerun.' },
        { from: 'ctr', to: 'logs', label: 'Next error: connection refused', detail: 'DATABASE_URL points at localhost:5432, but inside the container localhost is the container itself.' },
        { from: 'you', to: 'env', label: 'Use host "db" in Compose', detail: 'Change the host to the Compose service name and add depends_on with a healthcheck.' },
        { from: 'ctr', to: 'you', label: 'Uvicorn running on 0.0.0.0:8000', detail: 'Started. `curl localhost:8000/health` returns 200 through the published port.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'A production-ready Dockerfile for a uv + FastAPI app',
      language: 'dockerfile',
      code:
        '# syntax=docker/dockerfile:1\nFROM python:3.12-slim AS base\n\n# uv binary from the official image (pin a version tag in real projects)\nCOPY --from=ghcr.io/astral-sh/uv:latest /uv /uvx /bin/\n\nENV PYTHONUNBUFFERED=1 \\\n    PYTHONDONTWRITEBYTECODE=1 \\\n    UV_COMPILE_BYTECODE=1 \\\n    UV_LINK_MODE=copy\n\nWORKDIR /app\n\n# 1) dependencies only: cached until pyproject.toml / uv.lock change\nCOPY pyproject.toml uv.lock ./\nRUN --mount=type=cache,target=/root/.cache/uv \\\n    uv sync --locked --no-dev --no-install-project\n\n# 2) application code: changes on every commit\nCOPY . .\nRUN --mount=type=cache,target=/root/.cache/uv \\\n    uv sync --locked --no-dev\n\n# 3) run as an unprivileged user\nRUN useradd --create-home --uid 1000 appuser && chown -R appuser /app\nUSER appuser\n\nENV PATH="/app/.venv/bin:$PATH" \\\n    PORT=8000\nEXPOSE 8000\n\n# shell form so $PORT (set by most platforms) is expanded at runtime\nCMD uvicorn app.main:app --host 0.0.0.0 --port $PORT --proxy-headers',
      explanation:
        '- **Slim base**: small and patched; avoid `latest` tags of Python in production.\n- **Deps before code** means code edits rebuild in seconds.\n- `--locked` fails the build if `uv.lock` is out of date, so the image matches what you tested.\n- **Non-root user** limits damage if the app is compromised.\n- **No secrets** anywhere in the Dockerfile; they arrive as env vars at runtime.\n- `--host 0.0.0.0` makes it reachable from outside the container; `--proxy-headers` trusts X-Forwarded-* from the platform\'s load balancer.',
    },
    {
      title: '.dockerignore, build, run, inspect',
      language: 'bash',
      code:
        'cat > .dockerignore <<\'EOF\'\n.git\n.venv\n__pycache__/\n*.pyc\n.pytest_cache/\n.mypy_cache/\n.ruff_cache/\n.env\n.env.*\n!.env.example\ntests/\ndocs/\nEOF\n\ndocker build -t tasks-api:dev .\ndocker images tasks-api                       # check the size\ndocker history tasks-api:dev                  # see each layer and its size\n\n# run with env vars from a file (never bake them into the image)\ndocker run -d --name api -p 8000:8000 --env-file .env tasks-api:dev\ndocker ps                                     # is it running?\ndocker logs -f api                            # stdout/stderr of the app\ncurl -s localhost:8000/health\n\n# debugging\ndocker ps -a                                  # see exited containers + exit codes\ndocker exec -it api sh                        # shell inside a running container\ndocker run --rm -it --entrypoint sh tasks-api:dev   # shell in an image that crashes on start\ndocker inspect api --format \'{{.State.ExitCode}} {{.State.OOMKilled}}\'\n\n# build for an amd64 server from an Apple-silicon Mac\ndocker buildx build --platform linux/amd64 -t ghcr.io/you/tasks-api:$(git rev-parse --short HEAD) --push .',
      explanation:
        'Exit code **137** with `OOMKilled=true` means the memory limit killed it; exit code **1** is usually an app exception visible in `docker logs`. Overriding the entrypoint with `sh` lets you poke around an image whose CMD crashes immediately.',
      output: '{"status":"ok"}\n1 false',
    },
    {
      title: 'Docker Compose: API + Postgres for local development',
      language: 'yaml',
      code:
        '# compose.yaml   (run: docker compose up --build)\nservices:\n  db:\n    image: postgres:17\n    environment:\n      POSTGRES_USER: app\n      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:-devpass}\n      POSTGRES_DB: tasks\n    volumes:\n      - pgdata:/var/lib/postgresql/data\n    healthcheck:\n      test: ["CMD-SHELL", "pg_isready -U app -d tasks"]\n      interval: 2s\n      timeout: 3s\n      retries: 15\n    ports:\n      - "5432:5432"        # only so you can use psql from the host\n\n  api:\n    build: .\n    env_file: .env\n    environment:\n      # inside the Compose network, the DB host is the service name "db"\n      DATABASE_URL: postgresql+psycopg://app:${POSTGRES_PASSWORD:-devpass}@db:5432/tasks\n    ports:\n      - "8000:8000"\n    depends_on:\n      db:\n        condition: service_healthy\n    command: sh -c "alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port 8000"\n\nvolumes:\n  pgdata:',
      explanation:
        '`depends_on` with `condition: service_healthy` waits for Postgres to accept connections, not just for the container to start. Variables like `${POSTGRES_PASSWORD:-devpass}` are read from your shell or a `.env` file next to `compose.yaml`. Running migrations before Uvicorn starts keeps the schema in sync.',
      output: 'db-1   | database system is ready to accept connections\napi-1  | INFO  [alembic.runtime.migration] Running upgrade  -> 1a2b3c, create tasks\napi-1  | INFO:     Uvicorn running on http://0.0.0.0:8000',
    },
    {
      title: 'Deploy to a public URL with production secrets (Cloud Run or Fly.io)',
      language: 'bash',
      code:
        '# ---- Option A: Google Cloud Run (builds from the Dockerfile, gives you an https URL) ----\nprintf \'%s\' "postgresql+psycopg://app:STRONG_PW@10.0.0.5:5432/tasks" | \\\n  gcloud secrets create tasks-db-url --data-file=-\ngcloud run deploy tasks-api --source . --region europe-west1 \\\n  --allow-unauthenticated \\\n  --set-env-vars LOG_LEVEL=INFO,APP_ENV=production \\\n  --set-secrets DATABASE_URL=tasks-db-url:latest\n# -> Service URL: https://tasks-api-xxxxx-ew.a.run.app\n\n# ---- Option B: Fly.io ----\nfly launch --no-deploy                 # detects the Dockerfile, writes fly.toml\nfly secrets set DATABASE_URL="postgresql+psycopg://..."   # encrypted, injected as env var\nfly deploy\nfly logs\n\n# ---- Verify the deployed API ----\nURL=https://tasks-api-xxxxx-ew.a.run.app\ncurl -si $URL/health\ncurl -s -X POST $URL/tasks -H "Content-Type: application/json" -d \'{"project_id": 1, "title": "from prod"}\'\nopen $URL/docs',
      explanation:
        'Both platforms run your container, set `PORT`, terminate TLS and give you a URL. Production secrets live in the platform\'s secret store and are injected at runtime, completely separate from your local `.env`. Other good options: Render, Railway, AWS App Runner or ECS Fargate with Secrets Manager.',
    },
  ],
  gotchas: [
    { title: 'Binding to 127.0.0.1', body: 'Uvicorn defaults to `127.0.0.1`, which inside a container is unreachable from outside. Always pass `--host 0.0.0.0` in the container command.' },
    { title: 'localhost in DATABASE_URL', body: 'Inside a container, `localhost` is the container. Use the Compose service name (`db`) locally and the managed DB host in production.' },
    { title: 'Secrets baked into images', body: '`COPY .env .` or `ENV OPENAI_API_KEY=...` puts the secret in an image layer that anyone with the image can extract, even if a later layer deletes it. Use `.dockerignore` and runtime env vars / secret stores.' },
    { title: 'Cache-busting layer order', body: '`COPY . .` before `uv sync` reinstalls every dependency on each code change. Copy the lockfile first, install, then copy the code.' },
    { title: 'Ignoring the PORT variable', body: 'Many platforms assign a port in `$PORT` and route traffic there. Hard-coding 8000 causes "health check failed / no response" deploys.' },
    { title: 'Architecture mismatch', body: 'An image built on an Apple-silicon Mac is arm64; an amd64 server fails with "exec format error". Build with `--platform linux/amd64` or in CI.' },
  ],
  productionReality:
    '**Typical failures:** container exits immediately (missing env var, import error, wrong CMD path), health checks fail (wrong port, binding 127.0.0.1, slow startup), "connection refused" to the DB (localhost, firewall, DB not ready), OOM kills (exit 137) from too-small memory limits, migrations not run, and secrets missing in production because they only existed in a local `.env`.\n\n**How to diagnose:** `docker ps -a` for the exit code, `docker logs` / platform logs for the traceback, `docker exec ... env` to see what config the process actually received, `docker run --entrypoint sh` to explore the image, and a `/health` endpoint that is cheap plus a readiness check that verifies the DB. Log the app version (git SHA) at startup so you know which build is running.',
  tradeoffs: [
    { option: 'Serverless containers (Cloud Run, App Runner)', pros: 'Scale to zero, HTTPS + autoscaling built in, pay per use', cons: 'Cold starts, request time limits, less control', useWhen: 'Most APIs and side projects' },
    { option: 'PaaS (Render, Railway, Fly.io)', pros: 'Simplest DX, managed Postgres add-ons, git-push deploys', cons: 'Less flexible networking, cost at scale', useWhen: 'Portfolio projects, startups, small teams' },
    { option: 'ECS Fargate / Kubernetes', pros: 'Full control, sidecars, GPUs, complex topologies', cons: 'Much more operational work', useWhen: 'Larger systems and platform teams (Level 10+)' },
    { option: 'Plain VM + docker compose', pros: 'Cheap, simple mental model', cons: 'You patch, monitor and scale it yourself', useWhen: 'Internal tools, learning, low-traffic services' },
  ],
  interview: [
    { level: 'basic', q: 'What is the difference between an image and a container?', a: 'An image is a read-only, layered template (code + dependencies + runtime + start command). A container is a running instance of it with its own writable layer, process, network and environment. One image can run as many containers, like a class and its objects.' },
    { level: 'basic', q: 'How is a container different from a virtual machine?', a: 'A VM virtualises hardware and runs a full guest OS kernel, so it is heavier and slower to boot. A container is an isolated process on the host kernel using namespaces and cgroups, so it starts in milliseconds and uses far less memory. The trade-off is weaker isolation, since containers share the kernel.' },
    { level: 'basic', q: 'Why does layer order matter in a Dockerfile?', a: 'Each instruction produces a cached layer, and a change invalidates that layer and everything after it. Copying the dependency manifests and installing dependencies before copying the source means code edits reuse the cached dependency layer and builds take seconds instead of minutes.' },
    { level: 'intermediate', q: 'How do you pass secrets to a container safely?', a: 'At runtime, as environment variables or mounted files, sourced from a secret manager (AWS Secrets Manager, GCP Secret Manager, Fly secrets, Kubernetes Secrets). Never `COPY .env` or `ENV KEY=...` in the Dockerfile, because image layers are extractable. Exclude `.env` in `.dockerignore`, and for build-time secrets use BuildKit `--mount=type=secret`.' },
    { level: 'intermediate', q: 'Your API container cannot connect to Postgres in docker compose. What do you check?', a: 'The host in DATABASE_URL: it must be the service name (`db`), not localhost. Whether the DB is actually ready (use a healthcheck + `depends_on: condition: service_healthy`, or retry on startup). Credentials and DB name match the Postgres env. Both services are on the same Compose network. Then `docker compose logs db api` and `docker compose exec api env`.' },
    { level: 'intermediate', q: 'How would you make a Python image smaller and safer?', a: 'Use a slim (or distroless) base, install only production dependencies (`uv sync --no-dev`), use a multi-stage build so compilers and caches stay in the builder stage, add a strict `.dockerignore`, run as a non-root user, pin base image versions and rebuild regularly for security patches, and scan with `docker scout` or Trivy.' },
    { level: 'intermediate', q: 'How should local and production configuration differ?', a: 'Same code and same image; only the environment changes. Locally, a gitignored `.env` and Compose provide dev values (local DB, debug logging). In production, the platform injects env vars and secrets from its secret store (managed DB URL, real API keys, `LOG_LEVEL=INFO`). The app validates config at startup with pydantic-settings so a missing variable fails the deploy instead of failing a user request.' },
    { level: 'advanced', q: 'The service works locally but the deployed version returns 502s. Walk me through debugging it.', a: 'Check the platform logs first: did the container start, crash, or get OOM-killed? Confirm it listens on `0.0.0.0` and on `$PORT`. Verify health-check path and timeout. Compare the environment: are all env vars and secrets set, is the DB reachable from the platform network, did migrations run? Check architecture (exec format error) and the image tag actually deployed. Reproduce by running the exact production image locally with production-like env vars.' },
    { level: 'advanced', q: 'How do you deploy a new version without downtime and roll back if it fails?', a: 'Build an immutable image tagged with the git SHA, run migrations that are backward compatible (expand, then contract later), and let the platform do a rolling or blue/green deploy that shifts traffic only after health checks pass. Keep the previous revision available so rollback is re-pointing traffic to the old tag. Watch error rate and latency right after the deploy.' },
    { level: 'advanced', q: 'What does exit code 137 mean, and what do you do about it?', a: '137 = 128 + 9, the process received SIGKILL, usually from the kernel OOM killer because the container exceeded its memory limit (`docker inspect` shows `OOMKilled: true`). Check memory usage under load, reduce worker count or batch sizes, fix leaks (e.g. unbounded caches, loading big files into memory), or raise the limit deliberately.' },
  ],
  quiz: [
    { q: 'Inside a container, what does `localhost` refer to?', options: ['The host machine', 'The container itself', 'The database container', 'The registry'], answer: 1, explain: 'Each container has its own network namespace; use service names to reach siblings.' },
    { q: 'Which Dockerfile order gives the best caching?', options: ['COPY . . then uv sync', 'COPY pyproject.toml uv.lock, uv sync, then COPY . .', 'RUN uv sync before FROM', 'Order does not matter'], answer: 1, explain: 'Dependencies first, code last.' },
    { q: 'Uvicorn runs in the container but `curl localhost:8000` from the host fails. Most likely cause?', options: ['Wrong Python version', 'It binds 127.0.0.1 or the port is not published', 'Postgres is down', 'The image is too big'], answer: 1, explain: 'Bind 0.0.0.0 and publish with -p 8000:8000.' },
    { q: 'What is the right way to give the production container its DATABASE_URL?', options: ['ENV DATABASE_URL=... in the Dockerfile', 'COPY .env into the image', 'Platform secret injected as an env var at runtime', 'Hard-code it in settings.py'], answer: 2, explain: 'Secrets stay out of images and code.' },
    { q: 'A container shows `Exited (137)`. What happened?', options: ['Syntax error', 'Killed with SIGKILL, often out of memory', 'Normal shutdown', 'Port conflict'], answer: 1, explain: '137 = 128 + 9 (SIGKILL); check OOMKilled.' },
    { q: 'What does `.dockerignore` do?', options: ['Ignores failed builds', 'Excludes files from the build context', 'Stops containers', 'Hides images from the registry'], answer: 1, explain: 'It keeps .git, .venv, .env and caches out of the context and image.' },
  ],
  cheatsheet: [
    { k: 'Build / run', v: 'docker build -t app:dev . · docker run -d -p 8000:8000 --env-file .env app:dev' },
    { k: 'Inspect', v: 'docker ps -a · docker logs -f <c> · docker exec -it <c> sh · docker inspect <c>' },
    { k: 'Crashing image', v: 'docker run --rm -it --entrypoint sh app:dev' },
    { k: 'Layer order', v: 'FROM → copy lockfile → install deps → copy code → USER → CMD' },
    { k: 'uv in Docker', v: 'COPY --from=ghcr.io/astral-sh/uv /uv /bin/ · uv sync --locked --no-dev' },
    { k: 'Listen', v: 'uvicorn app.main:app --host 0.0.0.0 --port $PORT' },
    { k: 'Compose', v: 'docker compose up --build · logs · exec api env · down -v (wipes volumes)' },
    { k: 'DB host', v: 'Compose: db:5432 · never localhost from inside a container' },
    { k: 'Exit codes', v: '1 = app error (read logs) · 137 = SIGKILL/OOM · 127 = command not found' },
    { k: 'Secrets', v: 'runtime env / secret manager · never COPY .env or ENV KEY=...' },
    { k: 'Cross-arch', v: 'docker buildx build --platform linux/amd64 ...' },
    { k: 'Deploy', v: 'gcloud run deploy --source . · fly deploy · tag images with git SHA' },
  ],
  commonWrongAnswers: [
    { wrong: '"A container is a lightweight VM with its own kernel."', right: 'Containers share the host kernel; they are isolated processes.' },
    { wrong: '"Deleting the .env in a later layer removes it from the image."', right: 'Earlier layers still contain it; never copy it in at all.' },
    { wrong: '"depends_on makes the API wait until Postgres is ready."', right: 'Only with `condition: service_healthy` and a healthcheck; plain depends_on waits for container start.' },
  ],
  topicNotes: {
    'App vs environment vs machine':
      'The application is your code; the environment is everything it depends on (Python version, locked packages, OS libraries, env vars, secrets, attached services); the machine is the hardware/kernel that runs it. Most deploy bugs are environment differences, and containers make the environment explicit and portable.',
    'Containers & images':
      'An image is an immutable, layered package of your app and its environment; a container is a running instance of it, isolated with namespaces and cgroups on a shared kernel. Because the image is identical in dev, CI and production, Docker removes most "works on my machine" problems.',
    'Writing and running a Dockerfile':
      'A Dockerfile starts `FROM` a base image, copies files, `RUN`s install steps, and sets a `CMD`. Build with `docker build -t name .`, run with `docker run -p 8000:8000 --env-file .env name`, and make the app bind `0.0.0.0`.\n\n```dockerfile\nFROM python:3.12-slim\nWORKDIR /app\nCOPY . .\nRUN pip install -r requirements.txt\nCMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]\n```',
    'Layers, logs & startup failures':
      'Each instruction creates a cached layer, so copy the lockfile and install deps before copying code, and keep junk and secrets out with `.dockerignore`. Apps should log to stdout/stderr, read with `docker logs`. For startup failures check `docker ps -a` for the exit code (1 app error, 137 OOM, 127 command not found), then logs, then env vars and networking.',
    'Containerizing a FastAPI app':
      'Use a slim Python base, install locked dependencies with `uv sync --locked --no-dev`, run as a non-root user, and start Uvicorn on `0.0.0.0:$PORT`. Locally, Docker Compose runs the API plus Postgres with a healthcheck, `depends_on: condition: service_healthy`, a named volume for data, and `DATABASE_URL` pointing at host `db`.',
    'Deploying to a public URL':
      'Push the image (or the source) to a platform such as Cloud Run, Fly.io, Render, Railway or AWS App Runner, which runs the container, terminates HTTPS and routes a public URL to your `$PORT`. Add a `/health` endpoint for health checks, run migrations as part of the release, and verify with `curl` and `/docs` after every deploy.',
    'Production env vars & secrets':
      'Production config comes from the platform\'s env vars and secret store (GCP Secret Manager, AWS Secrets Manager, `fly secrets set`), never from the image or Git. Local development uses a gitignored `.env`; the same image reads whichever environment it is given. Validate required settings at startup so a missing secret fails the deploy loudly.',
  },
  videos: [],
  practice: {
    title: 'Containerize and deploy the Tasks API',
    steps: [
      'Write a Dockerfile (uv, slim base, deps-before-code, non-root user, `$PORT`) and a strict `.dockerignore`.',
      'Build it, check the size with `docker images`, run it with `--env-file`, and hit `/health`.',
      'Write `compose.yaml` with Postgres + healthcheck and run migrations on startup; prove data survives `docker compose down` (without `-v`).',
      'Break it on purpose three ways (missing env var, localhost DB host, 127.0.0.1 bind), and diagnose each from logs.',
      'Deploy to Cloud Run, Fly.io or Render with a managed Postgres and secrets from the platform store, then verify via `/docs` and curl.',
    ],
    stretch: ['Convert to a multi-stage build and compare image sizes.', 'Add a GitHub Actions workflow that builds, tags with the git SHA, pushes to GHCR and deploys on merge to main.'],
  },
};
