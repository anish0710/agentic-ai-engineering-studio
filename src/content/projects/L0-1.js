export default {
  summary:
    'LedgerLite is a no-AI expense-tracking REST API built with FastAPI, PostgreSQL, Docker and a real async FX-rate integration. It exercises every software-engineering fundamental interviewers screen for: validated CRUD, failure paths, tests, structured logs, migrations, a public deployment and a documented review of the coding agent that helped build it.',

  architecture: `LedgerLite is a layered FastAPI service: one PostgreSQL database, one external HTTP dependency (the free Frankfurter FX API), and a strict separation between HTTP, business logic, persistence and the upstream client. Each piece can be tested without the others.

### Components

| Component | Responsibility |
|---|---|
| \`app/api/routes/expenses.py\` | HTTP surface: parse and validate requests, map domain errors to status codes, set \`Location\` headers |
| \`app/services/expense.py\` | Business rules: category normalisation, report computation, transaction boundaries |
| \`app/services/fx.py\` + \`app/clients/fx.py\` | FX conversion: cache lookup → async upstream call → stale-on-error fallback |
| \`app/repositories/\` | SQLAlchemy statements only — no HTTP or Pydantic knowledge |
| \`app/core/\` | Settings (\`pydantic-settings\`), JSON logging with a request id, exception handlers, middleware |
| PostgreSQL | \`expenses\` (source of truth) and \`fx_rates\` (24h cache with a 7-day stale window) |

### Request flow

\`\`\`text
                 ┌──────────────────────────── FastAPI ─────────────────────────────┐
 curl / /docs    │  RequestID middleware → router → service → repository            │
 ───────────────►│      │                     │           │                         │
                 │      │                     ▼           ▼                         │
                 │      │                 PostgreSQL ◄── expenses                    │
                 │      │                     ▲                                    │
                 │      ▼                     │ fx_rates (cache)                   │
                 │  FX report ──► FxService ──┴──► httpx.AsyncClient ──► Frankfurter│
                 │                    │  cache miss / timeout / 5xx                │
                 │                    └─► stale cache (< 7 days) → stale=true      │
                 └─────────────────────────────────────────────────────────────────┘
 Every response carries X-Request-ID; one JSON log line per request with method, path,
 status, duration_ms and, for 5xx errors, the exception stack trace.
\`\`\`

### Endpoints

| Method & path | Success | Failure paths |
|---|---|---|
| \`GET /health\` | \`200\` checks DB with \`SELECT 1\` | \`503\` when the DB is unreachable |
| \`POST /expenses\` | \`201\` + \`Location: /expenses/{id}\` | \`422\` validation error |
| \`GET /expenses?limit=&offset=&category=\` | \`200\` page of expenses | \`422\` bad pagination values |
| \`GET /expenses/{id}\` | \`200\` | \`404\` unknown id |
| \`PATCH /expenses/{id}\` | \`200\` updated expense | \`404\`, \`422\` |
| \`DELETE /expenses/{id}\` | \`204\` no body | \`404\` |
| \`GET /expenses/{id}/report?currency=EUR\` | \`200\` converted total + rate metadata | \`404\`, \`422\` unsupported currency, \`502\` upstream down and no usable cache |

### Key choices and tradeoffs

- **Money is stored as integer cents** (\`amount_cents BIGINT CHECK (amount_cents > 0)\`) with an ISO-4217 \`CHAR(3)\` currency. Floats lose precision; \`Decimal\` is used only for the FX multiplication step and the result is rounded half-up to cents.
- **PostgreSQL is also the FX cache.** A Redis cache would add an operational dependency for ~50 rows. The \`fx_rates\` table has a composite primary key \`(base, quote)\`; a row younger than 24h is a cache hit, and a row younger than 7 days is served with \`stale: true\` if the upstream fails. Beyond that the service returns \`502\` rather than inventing a rate.
- **The upstream call is async and never blocks the event loop.** \`httpx.AsyncClient\` with a 3s timeout, two tenacity retries with exponential jitter on transport errors and 5xx/429 responses, and fail-fast on 4xx. The client is created once in the app lifespan and shared.
- **Alembic owns the schema; the app never calls \`create_all()\`.** Deploys run \`alembic upgrade head\` as a release step, so schema changes are reviewable, ordered and reversible.
- **Tests run against a real PostgreSQL database, and only the internet is mocked** with \`respx\` for Frankfurter. Mocking the ORM would hide exactly the SQL and constraint bugs worth catching.

### Configuration

\`\`\`python
# app/core/config.py
from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    environment: str = "development"
    database_url: str = "postgresql+asyncpg://ledger:ledger@localhost:5432/ledger"
    fx_base_url: str = "https://api.frankfurter.app"
    fx_timeout_seconds: float = 3.0
    fx_cache_ttl_hours: int = 24
    fx_stale_max_age_hours: int = 168
    log_level: str = "INFO"


@lru_cache
def get_settings() -> Settings:
    return Settings()
\`\`\`

### Where the coding agent fitted in

A coding agent was used for real parts of the build (scaffolding, tests, the Dockerfile), but every change was reviewed through its Git diff, then validated with \`ruff\`, \`mypy\`, \`pytest\` and manual \`curl\` calls against the running stack. One genuine agent mistake — a synchronous \`requests\` call placed inside the async report endpoint — is documented in \`docs/AI_FAILURE.md\`: what was proposed, why it was wrong, how the diff review and a concurrent load test exposed it, and what changed.`,

  animation: {
    title: 'One expense, one FX report: through LedgerLite end to end',
    nodes: [
      { id: 'client', label: 'Client', sub: 'curl / OpenAPI docs', icon: 'user' },
      { id: 'api', label: 'FastAPI', sub: 'router → service', icon: 'server' },
      { id: 'db', label: 'PostgreSQL', sub: 'expenses + fx_rates', icon: 'db' },
      { id: 'cache', label: 'FX cache check', sub: '24h fresh · 7d stale', icon: 'cache' },
      { id: 'fx', label: 'Frankfurter API', sub: 'async httpx + retries', icon: 'api' },
    ],
    steps: [
      { from: 'client', to: 'api', label: 'POST /expenses  {"amount_cents": 8900, "currency": "USD", …}', detail: 'Pydantic validates the body before any code runs: unknown currency format, amount_cents <= 0 or a bad date are rejected immediately with 422 and field-level errors.' },
      { from: 'api', to: 'db', label: 'INSERT expense → 201 Created', detail: 'The service writes through the repository and commits. The response sets Location: /expenses/{id} and includes the generated UUID and created_at timestamp.' },
      { from: 'client', to: 'api', label: 'GET /expenses/{id}/report?currency=EUR', detail: 'The route loads the expense (404 if missing) and asks FxService for a USD→EUR rate.' },
      { from: 'api', to: 'cache', label: 'SELECT rate FROM fx_rates WHERE base=USD AND quote=EUR', detail: 'A row fetched less than 24 hours ago is fresh: the service uses it and skips the network entirely.' },
      { from: 'cache', to: 'fx', label: 'Cache miss → GET /latest?base=USD&symbols=EUR', detail: 'httpx.AsyncClient sends the request with a 3s timeout. Tenacity retries transport errors, 429 and 5xx up to two times with exponential jitter; 4xx fails fast.' },
      { from: 'fx', to: 'cache', label: 'Upsert rate, or fall back to stale cache', detail: 'On success the rate is stored with fetched_at. On failure a cached row up to 7 days old is returned with stale=true; if none exists the API returns 502 with a clear error body.' },
      { from: 'api', to: 'client', label: '200 {amount_cents, converted_cents, rate, rate_date, stale, source}', detail: 'The handler computes round(amount_cents × rate), returns the report, and writes one JSON log line with request_id, path, status and duration_ms.' },
    ],
  },

  stack: [
    { name: 'Python 3.12 + uv', purpose: 'Runtime, type hints, and a locked, reproducible dependency graph via pyproject.toml + uv.lock' },
    { name: 'FastAPI + Pydantic v2', purpose: 'Typed routes, request/response validation, dependency injection and generated OpenAPI docs' },
    { name: 'PostgreSQL 16', purpose: 'Persistent storage for expenses, constraints (CHECK, FK) and the fx_rates rate cache' },
    { name: 'SQLAlchemy 2.0 + Alembic', purpose: 'Async ORM models and versioned, reviewable schema migrations' },
    { name: 'httpx + tenacity', purpose: 'Non-blocking external FX calls with timeouts, retries and jitter' },
    { name: 'pytest + pytest-asyncio + respx', purpose: 'Integration tests against a real test database with only the upstream HTTP API mocked' },
    { name: 'structlog', purpose: 'JSON logs correlated by request_id for every request and error' },
    { name: 'Docker, Fly.io, GitHub Actions', purpose: 'Multi-stage container image, public deployment and CI running ruff, mypy and pytest' },
  ],

  structure: `ledgerlite/
├── app/
│   ├── main.py                  # app factory, lifespan, middleware, exception handlers
│   ├── api/
│   │   ├── deps.py              # get_session, get_fx_service
│   │   └── routes/
│   │       ├── health.py
│   │       └── expenses.py      # CRUD + /report endpoints
│   ├── core/
│   │   ├── config.py            # pydantic-settings
│   │   ├── errors.py            # NotFoundError, UpstreamUnavailable, handlers
│   │   ├── logging.py           # structlog JSON configuration
│   │   └── middleware.py        # X-Request-ID + access log
│   ├── clients/fx.py            # Frankfurter HTTP client (httpx + tenacity)
│   ├── db/
│   │   ├── base.py              # DeclarativeBase
│   │   └── session.py           # async engine + async_sessionmaker
│   ├── models/
│   │   ├── expense.py
│   │   └── fx_rate.py
│   ├── schemas/
│   │   ├── expense.py           # ExpenseCreate / Update / Read / Report
│   │   └── errors.py
│   ├── repositories/
│   │   ├── expense.py
│   │   └── fx_rate.py
│   └── services/
│       ├── expense.py
│       └── fx.py                # cache → fetch → stale fallback
├── migrations/
│   ├── env.py
│   └── versions/0001_create_expenses_and_fx_rates.py
├── tests/
│   ├── conftest.py              # test DB, app client, respx fixtures
│   ├── test_expenses_api.py
│   └── test_fx_report.py
├── docs/AI_FAILURE.md           # one real agent mistake: diff, detection, fix, lesson
├── .github/workflows/ci.yml
├── Dockerfile
├── compose.yaml
├── fly.toml
├── pyproject.toml
├── uv.lock
├── CLAUDE.md                    # project conventions the agent must follow
├── .env.example
└── README.md`,

  milestones: [
    {
      title: '1. Pick the domain and bootstrap the repo with uv',
      body: `**Domain:** a team expense tracker with 3–4 fields that matter (description, amount, currency, category, spent_on) and a genuinely useful external dependency: converting a recorded expense into another currency with a dated ECB reference rate from [Frankfurter](https://frankfurter.dev/) (free, no API key).

\`\`\`bash
uv init ledgerlite --python 3.12
cd ledgerlite
uv add fastapi "uvicorn[standard]" "sqlalchemy[asyncio]" asyncpg alembic \\
       pydantic-settings httpx tenacity structlog
uv add --dev pytest pytest-asyncio pytest-cov respx ruff mypy
git init && git add -A && git commit -m "chore: bootstrap uv project"
\`\`\`

Write \`.env.example\` (never commit \`.env\`) and a short \`CLAUDE.md\` so the coding agent knows the rules before it writes code:

\`\`\`text
# .env.example
ENVIRONMENT=development
DATABASE_URL=postgresql+asyncpg://ledger:ledger@localhost:5432/ledger
FX_BASE_URL=https://api.frankfurter.app
FX_TIMEOUT_SECONDS=3
FX_CACHE_TTL_HOURS=24
FX_STALE_MAX_AGE_HOURS=168
\`\`\`

\`\`\`markdown
<!-- CLAUDE.md (excerpt) -->
- Money is stored as integer cents; never use float for amounts.
- Schema changes go through Alembic migrations; never call create_all() at startup.
- All upstream calls use the shared httpx.AsyncClient with explicit timeouts; retries via tenacity.
- Every route has a test covering at least one failure path.
- Run: uv run ruff check . && uv run mypy app && uv run pytest -q
\`\`\`

A good agent plan for the first session: database schema + migration + health endpoint only. Review the diff before accepting — it is much easier to reject a wrong foundation now than after five features depend on it.`,
    },
    {
      title: '2. Model the data, write the migration, wire an async session',
      body: `Two tables: \`expenses\` and the FX cache \`fx_rates\`. Constraints belong in the database, not only in Pydantic, because scripts and future services will also write to it.

\`\`\`python
# app/models/expense.py
import uuid
from datetime import date, datetime

from sqlalchemy import CheckConstraint, Date, DateTime, Index, String, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class Expense(Base):
    __tablename__ = "expenses"
    __table_args__ = (
        CheckConstraint("amount_cents > 0", name="ck_expenses_amount_positive"),
        Index("ix_expenses_spent_on_id", "spent_on", "id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    description: Mapped[str] = mapped_column(String(120), nullable=False)
    amount_cents: Mapped[int] = mapped_column(nullable=False)
    currency: Mapped[str] = mapped_column(String(3), nullable=False)
    category: Mapped[str] = mapped_column(String(40), nullable=False, default="general")
    spent_on: Mapped[date] = mapped_column(Date, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
\`\`\`

\`\`\`python
# app/models/fx_rate.py
from datetime import date, datetime

from sqlalchemy import Date, DateTime, Numeric, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class FxRate(Base):
    __tablename__ = "fx_rates"

    base: Mapped[str] = mapped_column(String(3), primary_key=True)
    quote: Mapped[str] = mapped_column(String(3), primary_key=True)
    rate: Mapped[float] = mapped_column(Numeric(18, 8), nullable=False)
    rate_date: Mapped[date] = mapped_column(Date, nullable=False)
    fetched_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
\`\`\`

Generate a baseline migration with \`uv run alembic init -t async migrations\`, point \`env.py\` at \`Base.metadata\` and \`settings.database_url\`, then create the revision:

\`\`\`bash
uv run alembic revision --autogenerate -m "create expenses and fx_rates"
uv run alembic upgrade head
\`\`\`

**Read the generated migration before committing.** Autogenerate frequently misses CHECK constraints or emits server defaults you did not intend. The session dependency is one \`async_sessionmaker\` created at import time from \`create_async_engine(settings.database_url, pool_pre_ping=True)\`; a FastAPI \`Depends(get_session)\` yields a session per request and closes it in \`finally\`.`,
    },
    {
      title: '3. Schemas, CRUD routes and every failure path',
      body: `Keep request and response models separate so clients cannot set \`id\` or \`created_at\`.

\`\`\`python
# app/schemas/expense.py
from datetime import date, datetime
from typing import Annotated
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

Currency = Annotated[str, Field(pattern=r"^[A-Z]{3}$", description="ISO 4217 code, e.g. USD")]
Category = Annotated[str, Field(min_length=1, max_length=40)]


class ExpenseCreate(BaseModel):
    description: str = Field(min_length=1, max_length=120)
    amount_cents: int = Field(gt=0, le=100_000_000)
    currency: Currency
    category: Category = "general"
    spent_on: date


class ExpenseUpdate(BaseModel):
    description: str | None = Field(default=None, min_length=1, max_length=120)
    amount_cents: int | None = Field(default=None, gt=0, le=100_000_000)
    currency: Currency | None = None
    category: Category | None = None
    spent_on: date | None = None


class ExpenseRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    description: str
    amount_cents: int
    currency: str
    category: str
    spent_on: date
    created_at: datetime
\`\`\`

Define domain errors in \`app/core/errors.py\` (\`ExpenseNotFound\`, \`UpstreamUnavailable\`) and register handlers on the app so every failure returns one consistent JSON shape:

\`\`\`python
# app/main.py (exception handlers)
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from app.core.errors import ExpenseNotFound, UpstreamUnavailable


def register_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(ExpenseNotFound)
    async def not_found(request: Request, exc: ExpenseNotFound) -> JSONResponse:
        return JSONResponse(status_code=404, content={"error": "not_found", "detail": str(exc)})

    @app.exception_handler(UpstreamUnavailable)
    async def upstream(request: Request, exc: UpstreamUnavailable) -> JSONResponse:
        return JSONResponse(status_code=502, content={"error": "fx_upstream_unavailable", "detail": str(exc)})

    @app.exception_handler(Exception)
    async def unhandled(request: Request, exc: Exception) -> JSONResponse:
        request.state.logger.exception("unhandled_error", exc_info=exc)
        return JSONResponse(status_code=500, content={"error": "internal_error", "request_id": request.state.request_id})
\`\`\`

The CRUD routes follow one pattern: validate → call service → return typed model with the right status. \`POST\` returns \`201\` and sets \`Location\`; \`DELETE\` returns \`204\` with no body; \`GET /expenses\` supports \`limit\` (1–100), \`offset\` and an optional \`category\` filter. FastAPI already turns Pydantic failures into \`422\` with per-field locations — let it, and only normalise if your API contract requires a different envelope.`,
    },
    {
      title: '4. The external FX integration: async, cached, retries and stale fallback',
      body: `This is the part interviewers probe, because it is where real systems fail. The rules:

1. A cached rate younger than \`FX_CACHE_TTL_HOURS\` (24h) is used directly.
2. On a miss, call Frankfurter with a 3s timeout. Retry only transient failures (transport errors, 429, 5xx) — never a 400 or 404 — at most twice, with exponential backoff plus jitter.
3. If the upstream still fails, serve a cached row up to \`FX_STALE_MAX_AGE_HOURS\` (7 days) old and mark \`stale: true\`.
4. If there is no usable cache, raise \`UpstreamUnavailable\` → \`502\`.

\`\`\`python
# app/services/fx.py
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from decimal import ROUND_HALF_UP, Decimal

from sqlalchemy.ext.asyncio import AsyncSession
from tenacity import retry, retry_if_exception_type, stop_after_attempt, wait_exponential_jitter

from app.clients.fx import FxClient, UpstreamError
from app.core.config import get_settings
from app.models.fx_rate import FxRate
from app.repositories.fx_rate import FxRateRepository


@dataclass(frozen=True)
class RateQuote:
    base: str
    quote: str
    rate: Decimal
    rate_date: str
    stale: bool

    def convert_cents(self, amount_cents: int) -> int:
        value = (Decimal(amount_cents) * self.rate).quantize(Decimal("1"), rounding=ROUND_HALF_UP)
        return int(value)


class FxService:
    def __init__(self, session: AsyncSession, client: FxClient) -> None:
        self.repo = FxRateRepository(session)
        self.client = client
        self.settings = get_settings()

    async def get_rate(self, base: str, quote: str) -> RateQuote:
        if base == quote:
            return RateQuote(base, quote, Decimal(1), "same-currency", stale=False)

        cached = await self.repo.get(base, quote)
        now = datetime.now(UTC)
        if cached and now - cached.fetched_at < timedelta(hours=self.settings.fx_cache_ttl_hours):
            return RateQuote(base, quote, cached.rate, cached.rate_date.isoformat(), stale=False)

        try:
            rate, rate_date = await self._fetch_with_retry(base, quote)
        except UpstreamError as exc:
            if cached and now - cached.fetched_at < timedelta(hours=self.settings.fx_stale_max_age_hours):
                return RateQuote(base, quote, cached.rate, cached.rate_date.isoformat(), stale=True)
            raise UpstreamUnavailable(f"no fresh or stale {base}->{quote} rate available") from exc

        await self.repo.upsert(FxRate(base=base, quote=quote, rate=rate, rate_date=rate_date))
        return RateQuote(base, quote, rate, rate_date.isoformat(), stale=False)

    @retry(
        retry=retry_if_exception_type(UpstreamError),
        stop=stop_after_attempt(3),
        wait=wait_exponential_jitter(initial=0.2, max=2.0),
        reraise=True,
    )
    async def _fetch_with_retry(self, base: str, quote: str) -> tuple[Decimal, str]:
        return await self.client.latest_rate(base, quote)
\`\`\`

The reporting route then becomes small and readable:

\`\`\`python
@router.get("/{expense_id}/report", response_model=ExpenseReport)
async def expense_report(expense_id: UUID, currency: str = Query(pattern=r"^[A-Z]{3}$"),
                         session: AsyncSession = Depends(get_session),
                         fx: FxService = Depends(get_fx_service)) -> ExpenseReport:
    expense = await ExpenseService(session).get(expense_id)          # raises ExpenseNotFound → 404
    quote = await fx.get_rate(expense.currency, currency)            # raises UpstreamUnavailable → 502
    return ExpenseReport(
        expense_id=expense.id,
        original_cents=expense.amount_cents,
        currency=currency,
        converted_cents=quote.convert_cents(expense.amount_cents),
        rate=quote.rate,
        rate_date=quote.rate_date,
        stale=quote.stale,
    )
\`\`\`

**Why retries live in the service and not inside the HTTP client config?** Because retry policy is a business decision ("a stale 3-day-old rate is better than an error; a 9-day-old rate is not"), and owning it explicitly makes it testable with \`respx\`.`,
    },
    {
      title: '5. Automated tests: real database, mocked internet',
      body: `Use a dedicated \`ledger_test\` database. In \`conftest.py\` override the app dependency to use that engine, truncate tables between tests, and mock only Frankfurter with \`respx\`.

\`\`\`python
# tests/test_fx_report.py
from datetime import UTC, datetime, timedelta
from decimal import Decimal

import httpx
import pytest
import respx
from httpx import ASGITransport

from app.main import create_app
from app.models.expense import Expense
from app.models.fx_rate import FxRate

UF = "https://api.frankfurter.app"


@pytest.mark.asyncio
async def test_report_uses_cache_when_upstream_is_down(client, session):
    expense = Expense(description="Train ticket", amount_cents=8900, currency="USD",
                      category="travel", spent_on="2026-03-04")
    session.add(expense)
    session.add(FxRate(base="USD", quote="EUR", rate=Decimal("0.9210"), rate_date="2026-03-01",
                       fetched_at=datetime.now(UTC) - timedelta(days=2)))
    await session.commit()

    with respx.mock(assert_all_called=False) as mock:
        mock.get(f"{UF}/latest").mock(side_effect=httpx.ConnectTimeout("upstream down"))
        resp = await client.get(f"/expenses/{expense.id}/report", params={"currency": "EUR"})

    assert resp.status_code == 200
    body = resp.json()
    assert body["stale"] is True
    assert body["converted_cents"] == 8197          # 8900 × 0.9210 rounded half-up
    assert body["rate_date"] == "2026-03-01"


@pytest.mark.asyncio
async def test_report_is_502_when_no_cache_and_upstream_fails(client, session):
    expense = Expense(description="Hotel", amount_cents=25000, currency="USD",
                      category="travel", spent_on="2026-03-05")
    session.add(expense)
    await session.commit()

    with respx.mock(assert_all_called=False) as mock:
        mock.get(f"{UF}/latest").mock(side_effect=httpx.ConnectTimeout("upstream down"))
        resp = await client.get(f"/expenses/{expense.id}/report", params={"currency": "EUR"})

    assert resp.status_code == 502
    assert resp.json()["error"] == "fx_upstream_unavailable"
\`\`\`

\`\`\`python
# tests/conftest.py (essentials)
import httpx
import pytest_asyncio
from httpx import ASGITransport

from app.db.session import get_session
from app.main import create_app


@pytest_asyncio.fixture
async def client(app):
    async with httpx.AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as c:
        yield c
\`\`\`

Also cover the boring paths: \`POST\` with \`amount_cents: 0\` → \`422\`, unknown id → \`404\`, \`DELETE\` → \`204\` then \`GET\` → \`404\`. Run \`uv run pytest -q --cov=app --cov-report=term-missing\` and look at uncovered lines before adding features.`,
    },
    {
      title: '6. Make it observable, then package it with Docker and CI',
      body: `**Logging.** One middleware generates a \`request_id\` (or reuses an incoming \`X-Request-ID\`), binds it to a \`structlog.contextvars\` context, times the request and emits one JSON line:

\`\`\`python
# app/core/middleware.py (core of the middleware)
import time, uuid
import structlog
from starlette.middleware.base import BaseHTTPMiddleware

log = structlog.get_logger()


class RequestContextMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request, call_next):
        request_id = request.headers.get("x-request-id") or uuid.uuid4().hex[:12]
        request.state.request_id = request_id
        structlog.contextvars.clear_contextvars()
        structlog.contextvars.bind_contextvars(request_id=request_id)
        start = time.perf_counter()
        try:
            response = await call_next(request)
        except Exception:
            log.exception("request_failed", method=request.method, path=request.url.path)
            raise
        duration_ms = round((time.perf_counter() - start) * 1000, 1)
        response.headers["X-Request-ID"] = request_id
        log.info("request_completed", method=request.method, path=request.url.path,
                 status=response.status_code, duration_ms=duration_ms)
        return response
\`\`\`

**Dockerfile** — multi-stage, locked install, non-root user, one worker process per container:

\`\`\`dockerfile
FROM python:3.12-slim AS builder
COPY --from=ghcr.io/astral-sh/uv:latest /uv /usr/local/bin/uv
WORKDIR /app
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project

FROM python:3.12-slim
RUN useradd --create-home --uid 10001 appuser
WORKDIR /app
COPY --from=builder /app/.venv /app/.venv
COPY app ./app
COPY migrations ./migrations
COPY alembic.ini ./
ENV PATH="/app/.venv/bin:$PATH" PYTHONUNBUFFERED=1
USER appuser
EXPOSE 8000
CMD ["sh", "-c", "alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port 8000 --proxy-headers"]
\`\`\`

\`\`\`yaml
# compose.yaml — local dev stack
services:
  db:
    image: postgres:16-alpine
    environment:
      POSTGRES_USER: ledger
      POSTGRES_PASSWORD: ledger
      POSTGRES_DB: ledger
    ports: ["5432:5432"]
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ledger"]
      interval: 3s
      retries: 10
  api:
    build: .
    environment:
      DATABASE_URL: postgresql+asyncpg://ledger:ledger@db:5432/ledger
      FX_BASE_URL: https://api.frankfurter.app
    ports: ["8000:8000"]
    depends_on:
      db:
        condition: service_healthy
\`\`\`

**CI** (\`.github/workflows/ci.yml\`): a \`postgres:16\` service container, then \`uv sync --frozen\`, \`ruff check .\`, \`mypy app\`, \`pytest -q\`. Keep the CI command identical to the one in \`CLAUDE.md\` so the agent can run the same checks locally.`,
    },
    {
      title: '7. Deploy, verify over the public internet, and document the agent failure',
      body: `Deploy the same image to Fly.io (Render or Railway work the same way):

\`\`\`bash
fly launch --no-deploy                  # generates fly.toml; set internal_port = 8000
fly postgres create --name ledger-db
fly postgres attach ledger-db           # sets DATABASE_URL as a secret
fly deploy
fly logs
\`\`\`

Verify the **deployed** service, not just localhost:

\`\`\`bash
BASE=https://ledgerlite-demo.fly.dev

curl -s $BASE/health
# {"status":"ok","db":"ok"}

ID=$(curl -s -X POST $BASE/expenses -H "Content-Type: application/json" \\
  -d '{"description":"Train ticket","amount_cents":8900,"currency":"USD","category":"travel","spent_on":"2026-03-04"}' \\
  | python -c "import sys,json; print(json.load(sys.stdin)['id'])")

curl -s "$BASE/expenses/$ID/report?currency=EUR"
# {"expense_id":"…","original_cents":8900,"currency":"EUR","converted_cents":8197,
#  "rate":"0.9210","rate_date":"2026-03-04","stale":false}

curl -s -o /dev/null -w "%{http_code}\\n" $BASE/expenses/00000000-0000-0000-0000-000000000000
# 404
\`\`\`

Open \`$BASE/docs\` and exercise every endpoint from the generated OpenAPI page too.

**The AI failure write-up (\`docs/AI_FAILURE.md\`).** Be specific — this is one of the strongest pieces of the portfolio:

- **What the agent proposed:** the first FX client used \`requests.get\` inside the \`async def\` report endpoint and wrapped the route body in \`try/except Exception\` returning a generic \`500\`, with no timeout.
- **Why it was wrong:** a blocking call stalls the whole event loop under concurrency; the blanket handler swallowed \`ExpenseNotFound\` and \`HTTPException\`, turning 404s into 500s; no timeout means one slow upstream hangs the request.
- **How it was detected:** reading the diff (the import \`requests\` next to \`async def\` was the hint), then a 25-concurrent-request script with a slowed upstream reproduced the stall.
- **What changed:** \`httpx.AsyncClient\` with \`timeout=3.0\`, tenacity retry on the service, a scoped exception handler chain, and two new tests that would have failed before the fix.
- **Lesson:** generated code compiles and "works" in a single manual call; correctness under concurrency and failure is what review, tests and load checks add.

Finish the README with: one-paragraph description, architecture diagram, quickstart (\`docker compose up\`), API table, example \`curl\` calls with real responses, test/CI commands, design decisions, and the AI-failure link.`,
    },
  ],

  starterCode: [
    {
      title: 'Typed request/response schemas: money as integer cents',
      language: 'python',
      code: `from datetime import date, datetime
from typing import Annotated
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

Currency = Annotated[str, Field(pattern=r"^[A-Z]{3}$", description="ISO 4217 code, e.g. USD")]


class ExpenseCreate(BaseModel):
    description: str = Field(min_length=1, max_length=120)
    amount_cents: int = Field(gt=0, le=100_000_000)
    currency: Currency
    category: str = Field(default="general", min_length=1, max_length=40)
    spent_on: date


class ExpenseRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    description: str
    amount_cents: int
    currency: str
    category: str
    spent_on: date
    created_at: datetime


class ExpenseReport(BaseModel):
    expense_id: UUID
    original_cents: int
    currency: Currency
    converted_cents: int
    rate: float
    rate_date: str
    stale: bool


# >>> ExpenseCreate.model_validate({"description": "Taxi", "amount_cents": 0,
# ...     "currency": "usd", "spent_on": "2026-03-04"})
# ValidationError: 2 errors — amount_cents must be > 0, currency must match ^[A-Z]{3}$`,
      explanation:
        'Request and response models are separate so clients can never set `id` or `created_at`. `amount_cents: int` with `gt=0` plus the database `CHECK` constraint means an invalid amount is rejected at two layers. The report schema makes rate metadata explicit: `rate_date` says which ECB day was used and `stale` tells the client the upstream failed.',
      output: 'ExpenseRead(id=UUID(…), amount_cents=8900, currency="USD", …)',
    },
    {
      title: 'Async FX service: cache → retry → stale fallback → 502',
      language: 'python',
      code: `from datetime import UTC, datetime, timedelta
from decimal import ROUND_HALF_UP, Decimal

from tenacity import retry, retry_if_exception_type, stop_after_attempt, wait_exponential_jitter

from app.clients.fx import FxClient, UpstreamError
from app.core.config import get_settings
from app.core.errors import UpstreamUnavailable


class FxService:
    def __init__(self, repo, client: FxClient) -> None:
        self.repo, self.client = repo, client
        self.settings = get_settings()

    async def get_rate(self, base: str, quote: str) -> dict:
        if base == quote:
            return {"rate": Decimal(1), "rate_date": "same-currency", "stale": False}

        cached = await self.repo.get(base, quote)
        now = datetime.now(UTC)
        if cached and now - cached.fetched_at < timedelta(hours=self.settings.fx_cache_ttl_hours):
            return {"rate": cached.rate, "rate_date": cached.rate_date.isoformat(), "stale": False}

        try:
            rate, rate_date = await self._fetch_with_retry(base, quote)
        except UpstreamError as exc:
            max_age = timedelta(hours=self.settings.fx_stale_max_age_hours)
            if cached and now - cached.fetched_at < max_age:
                return {"rate": cached.rate, "rate_date": cached.rate_date.isoformat(), "stale": True}
            raise UpstreamUnavailable(f"no fresh or stale {base}->{quote} rate") from exc

        await self.repo.upsert(base=base, quote=quote, rate=rate, rate_date=rate_date)
        return {"rate": rate, "rate_date": rate_date.isoformat(), "stale": False}

    @retry(
        retry=retry_if_exception_type(UpstreamError),
        stop=stop_after_attempt(3),
        wait=wait_exponential_jitter(initial=0.2, max=2.0),
        reraise=True,
    )
    async def _fetch_with_retry(self, base: str, quote: str) -> tuple[Decimal, str]:
        return await self.client.latest_rate(base, quote)


def convert_cents(amount_cents: int, rate: Decimal) -> int:
    return int((Decimal(amount_cents) * rate).quantize(Decimal("1"), rounding=ROUND_HALF_UP))`,
      explanation:
        'The freshness policy is explicit and lives in config: 24 hours fresh, 7 days acceptable when stale, otherwise fail with `502`. Only `UpstreamError` is retried; tenacity applies exponential backoff with jitter so retries from many requests do not synchronise into a thundering herd. The client (`app/clients/fx.py`) wraps `httpx.AsyncClient.get("/latest", params={"base": base, "symbols": quote}, timeout=settings.fx_timeout_seconds)` and raises `UpstreamError` for transport errors, `429` and `5xx`.',
      output: 'get_rate("USD", "EUR") → {"rate": Decimal("0.9210"), "rate_date": "2026-03-04", "stale": False}',
    },
    {
      title: 'CRUD router with correct status codes and error mapping',
      language: 'python',
      code: `from uuid import UUID

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_fx_service, get_session
from app.schemas.expense import ExpenseCreate, ExpenseRead, ExpenseReport, ExpenseUpdate
from app.services.expense import ExpenseService
from app.services.fx import FxService

router = APIRouter(prefix="/expenses", tags=["expenses"])


@router.post("", response_model=ExpenseRead, status_code=status.HTTP_201_CREATED)
async def create_expense(payload: ExpenseCreate, response: Response,
                         session: AsyncSession = Depends(get_session)) -> ExpenseRead:
    expense = await ExpenseService(session).create(payload)
    response.headers["Location"] = f"/expenses/{expense.id}"
    return expense


@router.get("", response_model=list[ExpenseRead])
async def list_expenses(limit: int = Query(20, ge=1, le=100), offset: int = Query(0, ge=0),
                        category: str | None = None,
                        session: AsyncSession = Depends(get_session)) -> list[ExpenseRead]:
    return await ExpenseService(session).list(limit=limit, offset=offset, category=category)


@router.get("/{expense_id}/report", response_model=ExpenseReport)
async def expense_report(expense_id: UUID, currency: str = Query(pattern=r"^[A-Z]{3}$"),
                         session: AsyncSession = Depends(get_session),
                         fx: FxService = Depends(get_fx_service)) -> ExpenseReport:
    expense = await ExpenseService(session).get(expense_id)      # ExpenseNotFound -> 404
    quote = await fx.get_rate(expense.currency, currency)        # UpstreamUnavailable -> 502
    return ExpenseReport(
        expense_id=expense.id,
        original_cents=expense.amount_cents,
        currency=currency,
        converted_cents=int(expense.amount_cents * float(quote["rate"])),
        rate=float(quote["rate"]),
        rate_date=quote["rate_date"],
        stale=quote["stale"],
    )


@router.delete("/{expense_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_expense(expense_id: UUID, session: AsyncSession = Depends(get_session)) -> Response:
    await ExpenseService(session).delete(expense_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)`,
      explanation:
        'Routes stay thin: parse, delegate, translate domain errors through the app-level handlers (`ExpenseNotFound → 404`, `UpstreamUnavailable → 502`). `201` includes a `Location` header, `DELETE` returns `204` with no body, and pagination is bounded so a client cannot ask for 100,000 rows. Validation failures never reach the service layer — Pydantic rejects them with `422`. In the real repo `convert_cents` uses `Decimal` rounding rather than the float shorthand shown here.',
      output: 'POST /expenses → 201 + Location: /expenses/6f1c…\nGET /expenses/6f1c…/report?currency=EUR → 200\nDELETE /expenses/6f1c… → 204',
    },
    {
      title: 'Report tests: mocked upstream, real assertions on the fallback policy',
      language: 'python',
      code: `from datetime import UTC, datetime, timedelta
from decimal import Decimal

import httpx
import pytest
import respx

from app.models.expense import Expense
from app.models.fx_rate import FxRate

FRANKFURTER = "https://api.frankfurter.app"


@pytest.mark.asyncio
async def test_report_uses_stale_cache_when_upstream_is_down(session, client):
    expense = Expense(description="Train ticket", amount_cents=8900, currency="USD",
                      category="travel", spent_on="2026-03-04")
    session.add(expense)
    session.add(FxRate(base="USD", quote="EUR", rate=Decimal("0.9210"), rate_date="2026-03-01",
                       fetched_at=datetime.now(UTC) - timedelta(days=2)))
    await session.commit()

    with respx.mock(assert_all_called=False) as mock:
        mock.get(f"{FRANKFURTER}/latest").mock(side_effect=httpx.ConnectTimeout("down"))
        resp = await client.get(f"/expenses/{expense.id}/report", params={"currency": "EUR"})

    assert resp.status_code == 200
    assert resp.json()["stale"] is True
    assert resp.json()["converted_cents"] == 8197


@pytest.mark.asyncio
async def test_report_returns_502_without_any_cache(session, client):
    expense = Expense(description="Hotel", amount_cents=25000, currency="USD",
                      category="travel", spent_on="2026-03-05")
    session.add(expense)
    await session.commit()

    with respx.mock(assert_all_called=False) as mock:
        mock.get(f"{FRANKFURTER}/latest").mock(side_effect=httpx.ConnectTimeout("down"))
        resp = await client.get(f"/expenses/{expense.id}/report", params={"currency": "EUR"})

    assert resp.status_code == 502
    assert resp.json()["error"] == "fx_upstream_unavailable"`,
      explanation:
        'The test exercises the real FastAPI stack, the real PostgreSQL constraints and the real service logic; only the external internet call is mocked with `respx`. Two tests cover the degradation policy that matters in production: stale cache served with a flag, and a clean `502` when no cache exists. The `session` fixture is an async SQLAlchemy session inside a rolled-back transaction, so tests do not leak state into each other.',
      output: '2 passed in 0.84s',
    },
  ],

  acceptance: [
    '`docker compose up --build` starts PostgreSQL and the API; `GET /health` returns `{"status":"ok","db":"ok"}`.',
    'All CRUD endpoints and `/expenses/{id}/report` are documented in the generated OpenAPI page at `/docs` and exercised with real `curl` calls in the README.',
    'Invalid payloads return `422` with field-level errors, unknown ids return `404`, deleting returns `204`, and the FX outage paths return a stale-flagged `200` or a clean `502` — each covered by an automated test.',
    '`uv run pytest -q`, `uv run ruff check .` and `uv run mypy app` pass locally and in GitHub Actions.',
    'The packaged image runs as a non-root user on a public HTTPS URL; the health, create, report and 404 flows were verified against that URL.',
    'No secrets are in Git; configuration comes from environment variables (`.env.example` documents them) and `.env` is ignored.',
    'Every request emits one JSON log line with `request_id`, method, path, status and `duration_ms`; 5xx responses include the stack trace in logs and a `request_id` in the body.',
    '`docs/AI_FAILURE.md` documents one real mistake made by the coding agent (what it proposed, why it was wrong, how the diff/tests/load check caught it, what changed, the lesson) and the README lets a stranger clone, run and call the API in under ten minutes.',
  ],

  interview: [
    {
      level: 'basic',
      q: 'Walk me through what happens when a client calls POST /expenses and then GET /expenses/{id}/report?currency=EUR.',
      a: 'The middleware assigns a request id. FastAPI validates the JSON body with the `ExpenseCreate` Pydantic model; a bad body gets a `422` before any of my code runs. The route calls `ExpenseService.create`, which writes through the repository and commits, then returns `201` with a `Location` header. For the report, the route loads the expense (`404` if missing), asks `FxService` for a USD→EUR rate — fresh cache row under 24h, otherwise an async Frankfurter call with a 3s timeout and two jittered retries, otherwise a cache row up to 7 days old flagged `stale`, otherwise `502` — then multiplies in `Decimal`, rounds half-up to cents and returns the report. One JSON log line records the request id, status and duration.',
    },
    {
      level: 'basic',
      q: 'Why store money as integer cents instead of a float?',
      a: 'Binary floats cannot represent most decimal fractions exactly, so sums and conversions drift (0.1 + 0.2 != 0.3). Integer cents make the stored value exact and let the database enforce `amount_cents > 0`. The only place a fractional value appears is the FX rate; I multiply in `Decimal` and round half-up to the nearest cent, so the rounding rule is explicit and testable.',
    },
    {
      level: 'intermediate',
      q: 'How does your external API integration behave when Frankfurter is slow or down?',
      a: 'Four layers. A 3-second timeout caps latency; tenacity retries only transient failures (transport errors, 429, 5xx) twice with exponential backoff plus jitter so retries do not stampede; a successful rate is cached in PostgreSQL for 24 hours so most requests never call upstream; and if the call still fails I serve a cached rate up to 7 days old with `stale: true`. With no usable cache the service raises `UpstreamUnavailable` and the handler returns `502` with a clear error code. I deliberately do not return a guessed rate — a wrong financial number is worse than an error.',
    },
    {
      level: 'intermediate',
      q: 'How do you test the FX fallback without hitting the internet in CI?',
      a: 'The test suite runs the real FastAPI app, the real service and a real PostgreSQL test database. Only the HTTP call to Frankfurter is mocked with `respx`: I simulate a `ConnectTimeout` and assert that a two-day-old cache row produces `200` with `stale: true` and the correct converted cents, and that no cache row produces `502`. The `FxClient` is injected via a FastAPI dependency, so a unit test can also substitute a fake client without patching internals.',
    },
    {
      level: 'intermediate',
      q: 'Tell me about a time the coding agent gave you a bad change.',
      a: 'Its first version of the FX client used synchronous `requests.get` inside the `async def` report endpoint and wrapped the route in `try/except Exception` returning a generic `500`. It passed a single manual curl. I caught it reading the diff — `requests` next to `async def` — and confirmed it with a 25-concurrent-request script against a slowed upstream, where every request stalled. The blanket handler also turned a missing-expense `404` into a `500`. I replaced it with the shared `httpx.AsyncClient` with a timeout, moved retries into the service, removed the broad catch in favour of typed exception handlers, and added tests for the 404, stale and 502 paths. The lesson: generated code is plausible at the line level; review, failure-path tests and a concurrency check are what make it correct.',
    },
    {
      level: 'advanced',
      q: 'The deployed API starts returning 500s and slow responses under load. How do you diagnose it?',
      a: 'Start from the structured logs: filter to 5xx and sort by `duration_ms`; every line has a `request_id` so I can follow one request through the access log and the traceback logged by the catch-all handler. Typical causes in this stack: the connection pool is exhausted because sessions are held across slow upstream calls (fix: fetch FX before opening the write transaction, size the pool, add a pool timeout), a blocking call is on the event loop (look for sync libraries inside async paths), a missing index turns the list endpoint into a sequential scan (check `EXPLAIN ANALYZE`), or the upstream is slow and requests pile up waiting on it (check `stale` rate and upstream latency). I would reproduce with a concurrent load script, confirm with Postgres `pg_stat_activity` and metrics, fix, and add a regression test.',
    },
    {
      level: 'advanced',
      q: 'How would you evolve this into a production multi-tenant expense system with zero-downtime deploys?',
      a: 'Add `org_id` to every table with row-level scoping in the repository and indexes prefixed by `org_id`; enforce it in one place, not per route. Make `POST /expenses` idempotent with a client-supplied `Idempotency-Key` stored uniquely per org so retries do not duplicate charges. For FX, keep the cache table but add a background refresh job and per-tenant rate alerts. For schema changes use expand–contract migrations: add nullable columns and dual-write, backfill in batches, switch reads, then drop — so the old and new app versions can run side by side during rollout. Deploy migrations as a separate release step, run multiple containers behind a load balancer, and add readiness checks that verify DB and upstream reachability.',
    },
  ],

  videos: [
    { id: 'XTVP2gS6ftk', note: 'CampusX: functions in Python — the building block of every service function in this project.' },
    { id: 'K_KIQA849cs', note: 'CampusX: AI-assisted coding done properly (no vibe coding) — the workflow used to build this capstone.' },
    { id: 'AjKFApDdffA', note: 'CampusX: spec-driven development — write the spec and schema before asking the agent for code.' },
    { id: 'QzA12C5NsjU', note: 'CampusX: CLAUDE.md as project memory — the conventions file referenced in milestone 1.' },
    { id: 'oo1oADOiVmM', note: 'CampusX: hooks for deterministic checks — automating lint, type-check and tests around agent edits.' },
  ],
};
