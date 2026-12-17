export default {
  summary:
    'Store data that survives restarts: model it relationally, query it with PostgreSQL SQL, make it fast with indexes, connect it to FastAPI with SQLAlchemy 2.0, and keep credentials in the environment instead of the code.',
  difficulty: 'beginner',
  estMinutes: 100,
  whyInterviewersAsk: [
    'Almost every AI product has a normal database behind it (users, chats, documents, usage, billing), and pgvector puts embeddings in Postgres too.',
    'SQL rounds (joins, GROUP BY, "find the top N per group") are still a common screen for AI/backend roles.',
    'Schema design questions reveal whether you understand keys, relationships and normalisation.',
    'N+1 queries, missing indexes and leaked DB passwords are classic production stories interviewers want you to recognise.',
  ],
  keyTerms: [
    { term: 'Table / row / column', definition: 'A table holds one kind of thing (users), each row is one instance (a user), each column is a typed attribute (email TEXT).' },
    { term: 'Primary key (PK)', definition: 'A column (or set) that uniquely identifies each row and never changes, usually an auto-generated integer or UUID.' },
    { term: 'Foreign key (FK)', definition: 'A column that references another table\'s primary key, enforcing that the related row exists (tasks.project_id → projects.id).' },
    { term: 'Normalisation', definition: 'Organising tables so each fact is stored once, avoiding update anomalies (e.g. not copying a customer\'s address into every order).' },
    { term: 'JOIN', definition: 'Combining rows from two tables on a matching condition, usually FK = PK.' },
    { term: 'Index', definition: 'A separate sorted data structure (B-tree by default) that lets the database find rows without scanning the whole table.' },
    { term: 'Transaction', definition: 'A group of statements that succeed or fail together (ACID); `COMMIT` saves, `ROLLBACK` undoes.' },
    { term: 'ORM', definition: 'Object-Relational Mapper (e.g. SQLAlchemy) that maps tables to Python classes and builds SQL for you.' },
    { term: 'Connection string (DSN)', definition: 'A URL such as `postgresql+psycopg://user:pass@host:5432/db` describing how to connect; it contains a secret.' },
  ],
  concept: {
    analogy:
      'A relational database is a set of well-labelled spreadsheets that are **linked by ID numbers** instead of copied data. The "Projects" sheet has a row per project with an ID; the "Tasks" sheet just writes the project\'s ID in each task row. An **index** is the alphabetical index at the back of a textbook: without it you read every page to find "PostgreSQL"; with it you jump straight there.',
    plain:
      'Without a database, your API forgets everything when it restarts. A database stores data on disk, lets many requests read and write safely at the same time, enforces rules (this email must be unique, this task must belong to a real project), and answers questions with SQL. Your app talks to it over a network connection using a driver or an ORM.',
    precise:
      'PostgreSQL is an open-source relational DBMS that stores data in tables with typed columns and enforces integrity through constraints (`PRIMARY KEY`, `FOREIGN KEY`, `UNIQUE`, `NOT NULL`, `CHECK`). It provides ACID transactions via MVCC (multi-version concurrency control): readers never block writers because each transaction sees a consistent snapshot. Queries are declarative SQL; the **planner** chooses an execution plan (sequential scan, index scan, hash/merge/nested-loop join) based on table statistics, which you inspect with `EXPLAIN ANALYZE`.',
    internals: [
      {
        heading: '1. Modelling relationships',
        body:
          '| Relationship | Example | How |\n|---|---|---|\n| One-to-many | a project has many tasks | FK `tasks.project_id → projects.id` |\n| Many-to-many | tasks have many tags, tags have many tasks | join table `task_tags(task_id, tag_id)` with a composite PK |\n| One-to-one | user ↔ profile | FK with `UNIQUE` |\n\n**Normal forms in one line each:** 1NF = atomic values, no repeating groups; 2NF = every non-key column depends on the whole key; 3NF = no column depends on another non-key column. Denormalise deliberately (for read speed), not by accident.',
      },
      {
        heading: '2. Logical order of a SELECT',
        body:
          'You write `SELECT … FROM … WHERE … GROUP BY … HAVING … ORDER BY … LIMIT`, but the database evaluates it as:\n\n1. `FROM` / `JOIN` build the row set\n2. `WHERE` filters rows\n3. `GROUP BY` forms groups\n4. `HAVING` filters groups\n5. `SELECT` computes output columns\n6. `ORDER BY` sorts\n7. `LIMIT` / `OFFSET` trims\n\nThat is why you cannot use a `SELECT` alias in `WHERE`, and why aggregate filters go in `HAVING`.',
      },
      {
        heading: '3. How an index speeds things up (and what it costs)',
        body:
          'A B-tree index keeps the indexed values sorted with pointers to rows, so `WHERE email = $1` becomes O(log n) instead of a full scan. Costs: extra disk, and **every INSERT/UPDATE must update every index**. Index columns you filter, join or sort on frequently; a composite index `(project_id, created_at)` serves `WHERE project_id = ? ORDER BY created_at`, but not a filter on `created_at` alone (leftmost-prefix rule). Postgres automatically indexes PKs and UNIQUE constraints, **not** foreign keys.',
      },
      {
        heading: '4. App ↔ database plumbing',
        body:
          'Each connection is an expensive server process in Postgres, so apps use a **connection pool** (SQLAlchemy\'s engine pools by default). A request borrows a session, runs statements inside a transaction, commits or rolls back, and returns the connection. Always use **parameterised queries** (the driver sends values separately from SQL) to prevent SQL injection.',
      },
    ],
  },
  animations: [
    {
      title: 'A persistent CRUD request end to end',
      nodes: [
        { id: 'client', label: 'Client', icon: 'user' },
        { id: 'api', label: 'FastAPI endpoint', sub: 'POST /tasks', icon: 'server' },
        { id: 'session', label: 'Session + pool', sub: 'SQLAlchemy', icon: 'tool' },
        { id: 'pg', label: 'PostgreSQL', sub: 'tasks table', icon: 'db' },
      ],
      steps: [
        { from: 'client', to: 'api', label: 'POST {"title", "project_id"}', detail: 'Pydantic validates the body; invalid input returns 422 before touching the DB.' },
        { from: 'api', to: 'session', label: 'Depends(get_session)', detail: 'A session is created from the engine; it borrows a pooled connection instead of opening a new one.' },
        { from: 'session', to: 'pg', label: 'BEGIN; INSERT ... RETURNING id', detail: 'SQLAlchemy emits a parameterised INSERT inside a transaction. Values travel separately from SQL text.' },
        { from: 'pg', to: 'pg', label: 'Check constraints', detail: 'NOT NULL, UNIQUE and the FK on project_id are enforced. A bad FK raises IntegrityError.' },
        { from: 'pg', to: 'session', label: 'id = 17', detail: 'RETURNING sends back the generated primary key.' },
        { from: 'session', to: 'pg', label: 'COMMIT', detail: 'Data is durable (written to the WAL). Restarting the API no longer loses it.' },
        { from: 'session', to: 'api', label: 'Release connection', detail: 'The session closes in the dependency\'s finally block; the connection returns to the pool.' },
        { from: 'api', to: 'client', label: '201 TaskOut', detail: 'The ORM object is serialised through the response model. An IntegrityError would be mapped to 409 or 422 instead.' },
      ],
    },
    {
      title: 'Sequential scan vs index scan',
      nodes: [
        { id: 'q', label: 'Query', sub: 'WHERE email = $1', icon: 'code' },
        { id: 'planner', label: 'Planner', sub: 'uses statistics', icon: 'brain' },
        { id: 'idx', label: 'B-tree index', sub: 'users(email)', icon: 'vector' },
        { id: 'heap', label: 'Table (heap)', sub: '5M rows', icon: 'db' },
      ],
      steps: [
        { from: 'q', to: 'planner', label: 'Plan the query', detail: 'Postgres estimates how many rows match and the cost of each access path.' },
        { from: 'planner', to: 'heap', label: 'No index: Seq Scan', detail: 'Read all 5M rows and test each one. EXPLAIN shows "Seq Scan on users"; latency grows linearly with table size.' },
        { from: 'planner', to: 'idx', label: 'With index: Index Scan', detail: 'After CREATE INDEX, the planner walks the B-tree in a few page reads (log n).' },
        { from: 'idx', to: 'heap', label: 'Fetch matching row', detail: 'The index entry points to the row\'s location; only that page is read.' },
        { from: 'heap', to: 'q', label: '0.05 ms instead of 400 ms', detail: 'Confirm with EXPLAIN ANALYZE. The trade-off: every write now also updates the index.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Run Postgres locally and connect',
      language: 'bash',
      code:
        '# Start PostgreSQL 17 in Docker (data kept in a named volume)\ndocker run -d --name pg \\\n  -e POSTGRES_USER=app -e POSTGRES_PASSWORD=devpass -e POSTGRES_DB=tasks \\\n  -p 5432:5432 -v pgdata:/var/lib/postgresql/data postgres:17\n\n# Open a SQL shell inside the container\ndocker exec -it pg psql -U app -d tasks\n\n# App config lives in .env (gitignored), never in code\necho "DATABASE_URL=postgresql+psycopg://app:devpass@localhost:5432/tasks" >> .env\necho ".env" >> .gitignore',
      explanation:
        'The named volume `pgdata` means data survives `docker rm pg`. The connection string includes a password, which is exactly why it lives in `.env` / the environment and not in source code.',
    },
    {
      title: 'Schema, CRUD, joins, aggregates and indexes in SQL',
      language: 'sql',
      code:
        '-- Schema: one-to-many (projects → tasks) and many-to-many (tasks ↔ tags)\nCREATE TABLE projects (\n  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,\n  name       TEXT NOT NULL UNIQUE,\n  created_at TIMESTAMPTZ NOT NULL DEFAULT now()\n);\n\nCREATE TABLE tasks (\n  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,\n  project_id BIGINT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,\n  title      TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 200),\n  done       BOOLEAN NOT NULL DEFAULT false,\n  priority   SMALLINT NOT NULL DEFAULT 2,\n  created_at TIMESTAMPTZ NOT NULL DEFAULT now()\n);\n\nCREATE TABLE tags (id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY, name TEXT NOT NULL UNIQUE);\nCREATE TABLE task_tags (\n  task_id BIGINT REFERENCES tasks(id) ON DELETE CASCADE,\n  tag_id  BIGINT REFERENCES tags(id)  ON DELETE CASCADE,\n  PRIMARY KEY (task_id, tag_id)\n);\n\n-- FKs are NOT indexed automatically; index what you filter/join on\nCREATE INDEX idx_tasks_project_created ON tasks (project_id, created_at DESC);\n\n-- CRUD\nINSERT INTO projects (name) VALUES (\'Website\'), (\'AI Studio\') RETURNING id, name;\nINSERT INTO tasks (project_id, title, priority) VALUES (1, \'Design home page\', 1), (1, \'Write copy\', 2), (2, \'Build RAG demo\', 1);\nUPDATE tasks SET done = true WHERE id = 2;\nDELETE FROM tasks WHERE done AND created_at < now() - interval \'90 days\';\n\n-- Filtering + sorting + pagination\nSELECT id, title, priority FROM tasks\nWHERE project_id = 1 AND NOT done\nORDER BY priority, created_at DESC\nLIMIT 20;\n\n-- JOIN + GROUP BY + HAVING: open task count per project (include empty projects)\nSELECT p.name,\n       count(t.id) FILTER (WHERE NOT t.done) AS open_tasks,\n       count(t.id)                           AS total_tasks\nFROM projects p\nLEFT JOIN tasks t ON t.project_id = p.id\nGROUP BY p.name\nHAVING count(t.id) > 0\nORDER BY open_tasks DESC;\n\n-- Check that the index is used\nEXPLAIN ANALYZE SELECT * FROM tasks WHERE project_id = 1 ORDER BY created_at DESC LIMIT 20;',
      explanation:
        '- `GENERATED ALWAYS AS IDENTITY` is the modern replacement for `SERIAL`.\n- `TIMESTAMPTZ` stores an absolute instant; always prefer it over `TIMESTAMP`.\n- `LEFT JOIN` keeps projects with zero tasks; an inner `JOIN` would drop them.\n- `count(...) FILTER (WHERE ...)` is a clean Postgres way to compute conditional aggregates.\n- `EXPLAIN ANALYZE` should show `Index Scan using idx_tasks_project_created` once the table is large enough for the planner to prefer it.',
      output: '   name    | open_tasks | total_tasks\n-----------+------------+-------------\n Website   |          1 |           2\n AI Studio |          1 |           1',
    },
    {
      title: 'FastAPI + SQLAlchemy 2.0: config from env, session dependency, CRUD',
      language: 'python',
      code:
        '# uv add "fastapi[standard]" "sqlalchemy>=2" "psycopg[binary]" pydantic-settings\n# app/db.py\nfrom collections.abc import Iterator\nfrom datetime import datetime\n\nfrom pydantic_settings import BaseSettings, SettingsConfigDict\nfrom sqlalchemy import ForeignKey, String, create_engine, func\nfrom sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column, sessionmaker\n\n\nclass Settings(BaseSettings):\n    model_config = SettingsConfigDict(env_file=".env")\n    database_url: str  # required: app fails at startup if DATABASE_URL is missing\n\n\nsettings = Settings()\nengine = create_engine(settings.database_url, pool_size=5, max_overflow=10, pool_pre_ping=True)\nSessionLocal = sessionmaker(engine, expire_on_commit=False)\n\n\nclass Base(DeclarativeBase):\n    pass\n\n\nclass Project(Base):\n    __tablename__ = "projects"\n    id: Mapped[int] = mapped_column(primary_key=True)\n    name: Mapped[str] = mapped_column(String(100), unique=True)\n\n\nclass Task(Base):\n    __tablename__ = "tasks"\n    id: Mapped[int] = mapped_column(primary_key=True)\n    project_id: Mapped[int] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"), index=True)\n    title: Mapped[str] = mapped_column(String(200))\n    done: Mapped[bool] = mapped_column(default=False)\n    created_at: Mapped[datetime] = mapped_column(server_default=func.now())\n\n\ndef get_session() -> Iterator[Session]:\n    with SessionLocal() as session:\n        yield session\n\n\n# app/main.py\nfrom typing import Annotated\n\nfrom fastapi import Depends, FastAPI, HTTPException\nfrom pydantic import BaseModel, ConfigDict, Field\nfrom sqlalchemy import select\nfrom sqlalchemy.exc import IntegrityError\n\nfrom app.db import Base, Session, Task, engine, get_session\n\napp = FastAPI()\nBase.metadata.create_all(engine)  # dev only; use Alembic migrations for real projects\nDB = Annotated[Session, Depends(get_session)]\n\n\nclass TaskCreate(BaseModel):\n    project_id: int\n    title: str = Field(min_length=1, max_length=200)\n\n\nclass TaskOut(BaseModel):\n    model_config = ConfigDict(from_attributes=True)  # read from ORM objects\n    id: int\n    project_id: int\n    title: str\n    done: bool\n\n\n@app.post("/tasks", response_model=TaskOut, status_code=201)\ndef create_task(body: TaskCreate, db: DB):\n    task = Task(**body.model_dump())\n    db.add(task)\n    try:\n        db.commit()\n    except IntegrityError:\n        db.rollback()\n        raise HTTPException(422, f"project {body.project_id} does not exist")\n    db.refresh(task)\n    return task\n\n\n@app.get("/tasks", response_model=list[TaskOut])\ndef list_tasks(db: DB, project_id: int | None = None, limit: int = 20):\n    stmt = select(Task).order_by(Task.created_at.desc()).limit(limit)\n    if project_id is not None:\n        stmt = stmt.where(Task.project_id == project_id)  # parameterised, injection-safe\n    return db.scalars(stmt).all()\n\n\n@app.patch("/tasks/{task_id}/done", response_model=TaskOut)\ndef complete_task(task_id: int, db: DB):\n    task = db.get(Task, task_id)\n    if task is None:\n        raise HTTPException(404, "task not found")\n    task.done = True\n    db.commit()\n    return task\n\n\n@app.delete("/tasks/{task_id}", status_code=204)\ndef delete_task(task_id: int, db: DB):\n    task = db.get(Task, task_id)\n    if task is None:\n        raise HTTPException(404, "task not found")\n    db.delete(task)\n    db.commit()',
      explanation:
        'Endpoints are plain `def` because psycopg + the sync engine block; FastAPI runs them in a threadpool. (For fully async, use `create_async_engine` with `postgresql+psycopg_async://` or asyncpg and `AsyncSession`.)\n\n- `Settings` reads `DATABASE_URL` from the environment/.env, so no secret is in the code.\n- `pool_pre_ping=True` transparently replaces dead connections after a DB restart.\n- `from_attributes=True` lets Pydantic serialise ORM objects.\n- An FK violation is caught and mapped to a clean 4xx instead of a 500.\n- Restart the server: the data is still there.',
      output: '$ curl -X POST localhost:8000/tasks -H "Content-Type: application/json" -d \'{"project_id": 1, "title": "ship it"}\'\n{"id":4,"project_id":1,"title":"ship it","done":false}',
    },
  ],
  gotchas: [
    { title: 'SQL injection via f-strings', body: '`f"SELECT * FROM users WHERE email = \'{email}\'"` lets an attacker inject SQL. Always use bound parameters: `select(User).where(User.email == email)` or `text("... WHERE email = :e"), {"e": email}`.' },
    { title: 'The N+1 query problem', body: 'Loading 50 projects and then lazily accessing `project.tasks` in a loop fires 51 queries. Use a JOIN or eager loading (`selectinload(Project.tasks)`) and watch query counts with `echo=True` in development.' },
    { title: 'Foreign keys are not indexed automatically', body: 'Postgres indexes primary keys and UNIQUE columns only. Joins and `ON DELETE CASCADE` on an unindexed FK column cause full scans on the child table.' },
    { title: 'create_all is not a migration tool', body: '`Base.metadata.create_all()` only creates missing tables; it never alters existing ones. Use Alembic (`alembic revision --autogenerate`, `alembic upgrade head`) once the schema evolves.' },
    { title: 'Committing credentials', body: 'A DSN in `config.py` ends up in Git history forever. Read it from `DATABASE_URL`, gitignore `.env`, commit a `.env.example` with placeholders, and rotate any password that was ever pushed.' },
    { title: 'OFFSET pagination on big tables', body: '`OFFSET 100000` still reads and discards 100k rows. For deep pagination use keyset pagination: `WHERE (created_at, id) < ($1, $2) ORDER BY created_at DESC, id DESC LIMIT 20`.' },
  ],
  productionReality:
    '**Typical failures:** "too many connections" (each worker opened its own pool, or connections leak because sessions are not closed), slow endpoints after data grows (missing index, N+1), IntegrityError 500s because constraint violations are not mapped to 409/422, schema drift between environments (no migrations), and a password committed to Git.\n\n**How to diagnose:** enable `echo=True` or log slow queries (`log_min_duration_statement`), run `EXPLAIN ANALYZE` on the slow query, check `pg_stat_activity` for idle-in-transaction connections, size pools as `workers × pool_size < max_connections`, and run `alembic upgrade head` as part of every deploy.',
  tradeoffs: [
    { option: 'ORM (SQLAlchemy 2.0 / SQLModel)', pros: 'Typed models, less boilerplate, portable, works well with migrations', cons: 'Can hide N+1 and inefficient SQL', useWhen: 'Most CRUD-heavy application code' },
    { option: 'Raw SQL with a driver (psycopg / asyncpg)', pros: 'Full control and performance, nothing hidden', cons: 'More boilerplate, manual mapping', useWhen: 'Complex reports, bulk loads, hot paths' },
    { option: 'PostgreSQL vs SQLite', pros: 'Postgres: concurrency, rich types, pgvector; SQLite: zero setup, single file', cons: 'Postgres needs a server; SQLite has one writer at a time', useWhen: 'Postgres for services; SQLite for tests, prototypes, embedded tools' },
  ],
  interview: [
    { level: 'basic', q: 'What is the difference between a primary key and a foreign key?', a: 'A **primary key** uniquely identifies a row in its own table (unique + not null, one per table). A **foreign key** is a column in one table that references the primary key of another, enforcing that the referenced row exists, for example `tasks.project_id → projects.id`. FKs model relationships and stop orphaned rows.' },
    { level: 'basic', q: 'Explain INNER JOIN vs LEFT JOIN.', a: 'INNER JOIN returns only rows that have a match on both sides. LEFT JOIN returns every row from the left table and fills the right side with NULLs where there is no match. "Projects with their task counts, including projects with zero tasks" needs a LEFT JOIN plus `count(t.id)` (not `count(*)`, which would count the NULL row as 1).' },
    { level: 'basic', q: 'What is the difference between WHERE and HAVING?', a: '`WHERE` filters individual rows before grouping; `HAVING` filters groups after aggregation. `WHERE done = false` vs `HAVING count(*) > 5`. You cannot use aggregates in `WHERE`.' },
    { level: 'intermediate', q: 'How would you model tasks and tags?', a: 'It is many-to-many, so three tables: `tasks`, `tags`, and a join table `task_tags(task_id FK, tag_id FK)` with a composite primary key (preventing duplicates) and an index on `tag_id` for "all tasks with tag X". Storing tags as a comma-separated string violates 1NF and makes filtering and renaming painful (a Postgres `text[]` can be acceptable for simple, unshared labels).' },
    { level: 'intermediate', q: 'What is an index, and why not index every column?', a: 'An index is a separate structure (B-tree by default) that lets Postgres locate rows by value in O(log n) instead of scanning the table. Every index costs disk and slows down INSERT/UPDATE/DELETE because it must be maintained, and the planner ignores indexes on low-selectivity columns. Index what you filter, join and sort on, guided by `EXPLAIN ANALYZE` and real query patterns.' },
    { level: 'intermediate', q: 'What is SQL injection and how do you prevent it?', a: 'It is when user input is concatenated into SQL text and changes the query\'s meaning, e.g. `\' OR 1=1 --`. Prevent it with parameterised queries (driver placeholders or ORM expressions), never string formatting. Also use a least-privilege DB user so even a successful injection is limited.' },
    { level: 'intermediate', q: 'How do you keep database credentials out of source code?', a: 'Read them from environment variables (e.g. `DATABASE_URL`) via `pydantic-settings`; locally load them from a gitignored `.env`; commit a `.env.example`; in production inject them from the platform\'s secret store (AWS Secrets Manager, Render/Railway env vars, Kubernetes Secrets). If a secret was ever committed, rotate it: deleting the file does not remove it from Git history.' },
    { level: 'advanced', q: 'An endpoint listing a user\'s tasks went from 20 ms to 2 s as data grew. How do you investigate?', a: 'Log the SQL it emits and the query count (look for N+1). Run `EXPLAIN ANALYZE` on the main query: a `Seq Scan` with a filter on `user_id` means a missing index, so add one matching the filter + sort, e.g. `(user_id, created_at DESC)`. Check for deep OFFSET pagination and switch to keyset. Verify statistics are fresh (`ANALYZE`). Re-measure after each change.' },
    { level: 'advanced', q: 'You see "FATAL: too many connections" after scaling the API from 2 to 10 containers. Why?', a: 'Each container × each worker process has its own pool (`pool_size + max_overflow`). 10 containers × 4 workers × 15 = 600 connections, which exceeds Postgres `max_connections` (default 100). Fix by shrinking per-process pools, putting **PgBouncer** (or the cloud provider\'s pooler) in front, and closing sessions reliably in a `yield` dependency.' },
    { level: 'advanced', q: 'When would you deliberately denormalise?', a: 'When a read is hot and the join or aggregate is expensive, e.g. storing `open_task_count` on `projects`, or copying a product name onto an order line for historical accuracy. You accept extra writes and the risk of inconsistency, so you maintain it in the same transaction, with a trigger, or via a materialised view refreshed on a schedule, and you document why.' },
  ],
  quiz: [
    { q: 'Which SQL clause filters groups after aggregation?', options: ['WHERE', 'HAVING', 'ORDER BY', 'LIMIT'], answer: 1, explain: 'HAVING runs after GROUP BY; WHERE runs before.' },
    { q: 'Projects with zero tasks must appear in a report. Which join?', options: ['INNER JOIN', 'CROSS JOIN', 'projects LEFT JOIN tasks', 'tasks LEFT JOIN projects'], answer: 2, explain: 'LEFT JOIN keeps every row from the left table (projects).' },
    { q: 'Which index serves `WHERE project_id = 5 ORDER BY created_at DESC`?', options: ['(created_at)', '(project_id, created_at DESC)', '(created_at, project_id)', 'No index can help'], answer: 1, explain: 'Equality column first, then the sort column (leftmost-prefix rule).' },
    { q: 'What does Postgres index automatically?', options: ['Every column', 'Foreign keys', 'Primary keys and UNIQUE constraints', 'Nothing'], answer: 2, explain: 'FKs are not indexed automatically; you must add those yourself.' },
    { q: 'Where should DATABASE_URL live for local development?', options: ['In config.py', 'In a gitignored .env loaded into the environment', 'In README.md', 'Hard-coded in docker-compose committed with real passwords'], answer: 1, explain: 'Keep secrets out of tracked files; commit only .env.example.' },
    { q: 'Which is safe from SQL injection?', options: ['f"... WHERE id = {user_id}"', '"... WHERE id = " + user_id', 'select(Task).where(Task.id == user_id)', '"... WHERE id = %s" % user_id'], answer: 2, explain: 'ORM expressions and driver placeholders send values as bound parameters.' },
  ],
  cheatsheet: [
    { k: 'PK', v: 'id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY' },
    { k: 'FK', v: 'project_id BIGINT NOT NULL REFERENCES projects(id) ON DELETE CASCADE (+ index it!)' },
    { k: 'Many-to-many', v: 'join table with composite PK (a_id, b_id)' },
    { k: 'SELECT order', v: 'FROM → WHERE → GROUP BY → HAVING → SELECT → ORDER BY → LIMIT' },
    { k: 'Conditional count', v: 'count(*) FILTER (WHERE NOT done)' },
    { k: 'Explain', v: 'EXPLAIN ANALYZE <query> → look for Seq Scan vs Index Scan' },
    { k: 'Index', v: 'CREATE INDEX ON tasks (project_id, created_at DESC)' },
    { k: 'SQLAlchemy 2.0', v: 'db.scalars(select(Task).where(Task.done.is_(False))).all()' },
    { k: 'Session dep', v: 'def get_session(): with SessionLocal() as s: yield s' },
    { k: 'ORM → Pydantic', v: 'model_config = ConfigDict(from_attributes=True)' },
    { k: 'Config', v: 'DATABASE_URL in env/.env · commit .env.example only' },
    { k: 'Migrations', v: 'alembic revision --autogenerate -m "msg" · alembic upgrade head' },
  ],
  commonWrongAnswers: [
    { wrong: '"Foreign keys are indexed automatically."', right: 'Only PKs and UNIQUE constraints are; index FK columns yourself.' },
    { wrong: '"More indexes always make the database faster."', right: 'They speed up some reads and slow down every write.' },
    { wrong: '"Using an ORM means I do not need to know SQL."', right: 'You still need SQL to debug N+1, read EXPLAIN output and write efficient queries.' },
  ],
  topicNotes: {
    'Relational data modeling':
      'Identify the nouns (users, projects, tasks), make each a table with a primary key, and express relationships with foreign keys: one-to-many via an FK on the "many" side, many-to-many via a join table. Normalise so each fact lives in one place (3NF is a good default), use constraints (`NOT NULL`, `UNIQUE`, `CHECK`) to encode business rules, and denormalise only deliberately.',
    'SQL with PostgreSQL':
      'Master the core: `SELECT ... WHERE ... ORDER BY ... LIMIT`, `INSERT ... RETURNING`, `UPDATE ... WHERE`, `DELETE ... WHERE`, `JOIN`/`LEFT JOIN`, `GROUP BY` with `count/sum/avg`, and `HAVING`. Remember the logical evaluation order (FROM → WHERE → GROUP BY → HAVING → SELECT → ORDER BY → LIMIT).\n\n```sql\nSELECT p.name, count(t.id) AS tasks\nFROM projects p LEFT JOIN tasks t ON t.project_id = p.id\nGROUP BY p.name ORDER BY tasks DESC;\n```',
    'Indexes & query performance':
      'An index (B-tree by default) lets Postgres find rows without scanning the whole table, at the cost of disk and slower writes. Index columns used in `WHERE`, `JOIN` and `ORDER BY`, with composite indexes ordered equality-first. Use `EXPLAIN ANALYZE` to confirm, and watch for N+1 queries and deep `OFFSET` pagination.',
    'Connecting a database to the app':
      'Create one SQLAlchemy engine (which owns a connection pool) at startup, expose a `get_session` dependency that yields a session and always closes it, and map rows to ORM classes with `Mapped[...]`. Use plain `def` endpoints with a sync driver (psycopg) or `AsyncSession` with an async driver. Map `IntegrityError` to 409/422 and manage schema changes with Alembic.',
    'Credentials outside source code':
      'Connection strings contain passwords, so read them from environment variables (`DATABASE_URL`) through `pydantic-settings`. Keep a gitignored `.env` locally, commit `.env.example`, and inject real values from the hosting platform\'s secret manager in production. Use a least-privilege DB user per app, and rotate anything that was ever committed.',
  },
  videos: [
    { id: 'N6hyN6BW6ao', topic: 'Connecting a database to the app', note: 'Includes reading from and writing to a SQL database from Python (via pandas/SQLAlchemy).' },
  ],
  practice: {
    title: 'Make the Tasks API persistent',
    steps: [
      'Start Postgres in Docker with a named volume and connect with `psql`.',
      'Write the `projects`, `tasks`, `tags`, `task_tags` schema by hand in SQL, insert sample data and write five queries: filter, sort, join, group-by, having.',
      'Port the in-memory repository from M0.3 to SQLAlchemy 2.0 with a session dependency and `DATABASE_URL` from `.env`.',
      'Map FK and UNIQUE violations to 422/409; restart the server and confirm data survives.',
      'Generate 100k tasks with `generate_series`, run `EXPLAIN ANALYZE` on your list query before and after adding a composite index, and record the timings.',
    ],
    stretch: ['Add Alembic and create your first migration that adds a `due_date` column.', 'Switch to keyset pagination and compare it with OFFSET at page 2,000.'],
  },
};
