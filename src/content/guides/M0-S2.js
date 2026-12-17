export default {
  summary:
    'Hands-on NumPy and pandas for AI engineers: vectorised arrays, loading CSV/JSON/Parquet, selecting and filtering, cleaning messy data, groupby aggregations, joins, and turning a table into JSONL eval or fine-tuning datasets.',
  difficulty: 'beginner',
  estMinutes: 120,
  whyInterviewersAsk: [
    'Every eval, fine-tuning and RAG ingestion job starts with messy tabular data that someone has to clean and reshape.',
    'Take-home tasks and live screens often say "here is a CSV, answer these questions" and watch how you use groupby and merge.',
    'Vectorised NumPy is the foundation for embeddings, cosine similarity and every deep learning library.',
    'Silent data bugs (bad joins that duplicate rows, NaNs treated as zeros, leakage between train and test) ruin models and evals.',
  ],
  keyTerms: [
    { term: 'ndarray', definition: 'NumPy\'s fixed-type, n-dimensional array stored in one contiguous block of memory. Fast because operations run in compiled C, not Python loops.' },
    { term: 'Vectorisation', definition: 'Applying an operation to a whole array at once (`a * 2`) instead of looping over elements in Python.' },
    { term: 'Broadcasting', definition: 'NumPy\'s rule for combining arrays of different shapes by stretching size-1 dimensions, e.g. subtracting a (3,) mean from a (1000, 3) matrix.' },
    { term: 'DataFrame / Series', definition: 'A DataFrame is a table of named columns with an index; each column is a Series (a labelled 1-D array with a dtype).' },
    { term: 'dtype', definition: 'The data type of a column: int64, float64, bool, datetime64, category, object or the nullable `string`/`Int64` types.' },
    { term: '.loc / .iloc', definition: '`.loc` selects by labels and boolean masks; `.iloc` selects by integer position.' },
    { term: 'groupby', definition: 'Split rows into groups by key, apply an aggregation to each group, combine the results ("split-apply-combine").' },
    { term: 'merge', definition: 'SQL-style join of two DataFrames on key columns: inner, left, right, outer.' },
    { term: 'Parquet', definition: 'A compressed, columnar file format that preserves dtypes. Much faster and smaller than CSV for large tables.' },
    { term: 'JSONL', definition: 'JSON Lines: one JSON object per line. The standard format for eval sets and fine-tuning data (OpenAI, TRL, Hugging Face datasets).' },
  ],
  concept: {
    analogy:
      'NumPy is a **calculator that works on whole columns at once**: instead of adding 1 to a million numbers one by one, you hand it the column and it does it in one shot. pandas is **Excel with a programming language**: sheets are DataFrames, columns have types, filters are boolean masks, pivot tables are `groupby`/`pivot_table`, and VLOOKUP is `merge`. The difference from Excel is that every step is code, so it is repeatable, reviewable and testable.',
    plain:
      'A typical AI data task is: **load** a file, **look** at it (shape, types, missing values), **select** the rows and columns you care about, **clean** them (fix types, drop duplicates, fill or drop missing values), **summarise** (counts and averages per group), **join** it with other data (labels, metadata), and **export** it in the format your model or eval tool needs, often JSONL. If you write each step as a vectorised operation rather than a Python loop, it stays fast on millions of rows.',
    precise:
      'NumPy arrays are homogeneous, strided views over a contiguous buffer; element-wise ufuncs (`+`, `np.exp`, comparisons) execute in C over the buffer, and broadcasting aligns shapes from the trailing dimension, where each pair of dimensions must be equal or one of them must be 1. A pandas DataFrame is a dict-like collection of columns that share an **Index**; columns are backed by NumPy arrays or, increasingly, **Apache Arrow** arrays (`dtype_backend="pyarrow"`, and the default `string` dtype in pandas 3.0). Operations align on index labels, which is powerful (automatic alignment) and dangerous (unexpected NaNs when indexes differ). pandas 2.x uses Copy-on-Write semantics (default in 3.0), so chained assignment like `df[mask]["col"] = x` does not modify `df`; use `df.loc[mask, "col"] = x`.',
    internals: [
      {
        heading: '1. Why vectorisation is 10–100× faster',
        body:
          'A Python loop over a list touches boxed Python objects one at a time, with type checks and reference counting on every step. A NumPy operation runs one tight C loop over raw numbers in contiguous memory (often SIMD-accelerated). Rule of thumb: if you are writing `for i in range(len(df))` or `df.apply(lambda row: ..., axis=1)` on a big table, there is usually a vectorised alternative (`np.where`, `.str` methods, `.dt` accessors, `.map`, `merge`).',
      },
      {
        heading: '2. Broadcasting rules',
        body:
          'Compare shapes right-to-left. Dimensions are compatible if they are equal or one is 1; missing leading dimensions count as 1.\n\n| A | B | Result |\n|---|---|---|\n| (1000, 384) | (384,) | (1000, 384) — subtract a mean vector |\n| (1000, 384) | (1000, 1) | (1000, 384) — divide each row by its norm |\n| (5, 1) | (1, 4) | (5, 4) — outer operation |\n| (1000, 384) | (1000,) | **error** — use `b[:, None]` |\n\nThe last row is the most common bug: dividing rows by norms requires `keepdims=True` or `[:, None]`.',
      },
      {
        heading: '3. The pandas mental model: index alignment',
        body:
          'When you add two Series, pandas matches them **by index label**, not by position. `s1 + s2` with indexes `[0,1,2]` and `[1,2,3]` gives NaN for labels 0 and 3. This is why `reset_index(drop=True)` after filtering, and checking `df.index.is_unique`, prevent many subtle bugs. Assigning a Series to a column also aligns on index.',
      },
      {
        heading: '4. File formats for AI work',
        body:
          '| Format | Read | Pros | Cons |\n|---|---|---|---|\n| CSV | `pd.read_csv` | Universal, human-readable | No types, slow, quoting issues with text containing commas/newlines |\n| JSON / JSONL | `pd.read_json(..., lines=True)` | Nested data, standard for LLM datasets | Verbose, nested fields need `json_normalize` |\n| Parquet | `pd.read_parquet` | Typed, compressed, columnar, fast | Binary, needs `pyarrow` |\n\nFor anything over a few hundred MB, store intermediates as Parquet. For datasets you hand to an LLM tool, export JSONL with `force_ascii=False` so non-English text stays readable.',
      },
    ],
  },
  animations: [
    {
      title: 'From raw CSV to a JSONL eval set',
      nodes: [
        { id: 'raw', label: 'Raw files', sub: 'tickets.csv, labels.json', icon: 'doc' },
        { id: 'df', label: 'DataFrame', sub: 'read_csv / read_json', icon: 'db' },
        { id: 'clean', label: 'Clean', sub: 'types, NaN, dupes', icon: 'tool' },
        { id: 'join', label: 'Join & group', sub: 'merge, groupby', icon: 'chart' },
        { id: 'jsonl', label: 'JSONL', sub: 'eval / fine-tune', icon: 'llm' },
      ],
      steps: [
        { from: 'raw', to: 'df', label: 'Load', detail: '`pd.read_csv("tickets.csv", parse_dates=["created_at"])` and `pd.read_json("labels.json")`. Pass dtypes explicitly for ids so leading zeros are not lost.' },
        { from: 'df', to: 'df', label: 'Inspect', detail: '`df.shape`, `df.dtypes`, `df.head()`, `df.isna().sum()`, `df.describe()`. You cannot clean what you have not looked at.' },
        { from: 'df', to: 'clean', label: 'Clean', detail: 'Strip and normalise text with `.str`, convert types with `pd.to_numeric(errors="coerce")`, drop exact duplicates and rows with empty questions.' },
        { from: 'clean', to: 'join', label: 'Merge labels', detail: '`tickets.merge(labels, on="ticket_id", how="left", validate="one_to_one")`. `validate` raises if the join would duplicate rows.' },
        { from: 'join', to: 'join', label: 'Summarise & sample', detail: '`value_counts()` to check class balance, then a stratified sample per category with `groupby("category").sample(n=20, random_state=0)`.' },
        { from: 'join', to: 'jsonl', label: 'Export', detail: 'Build {"input", "expected"} or chat-format {"messages": [...]} records and write `to_json("eval.jsonl", orient="records", lines=True, force_ascii=False)`.' },
      ],
    },
    {
      title: 'How groupby works: split → apply → combine',
      nodes: [
        { id: 'table', label: 'DataFrame', sub: 'model, latency_ms', icon: 'db' },
        { id: 'split', label: 'Split', sub: 'by model', icon: 'tool' },
        { id: 'apply', label: 'Apply', sub: 'mean, p95, count', icon: 'code' },
        { id: 'combine', label: 'Combine', sub: 'one row per model', icon: 'chart' },
      ],
      steps: [
        { from: 'table', to: 'split', label: 'groupby("model")', detail: 'pandas builds a mapping from each unique model name to the row positions that belong to it. Nothing is computed yet; it is lazy.' },
        { from: 'split', to: 'apply', label: 'agg(...)', detail: 'Each aggregation runs per group in optimised C/Cython code: mean, count, quantile(0.95), and so on.' },
        { from: 'apply', to: 'combine', label: 'Stitch results', detail: 'Results are combined into a new DataFrame indexed by the group key. `as_index=False` or `.reset_index()` turns the key back into a column.' },
        { from: 'combine', to: 'combine', label: 'Sort & report', detail: '`.sort_values("p95_ms")` gives a leaderboard you can paste into a report or eval dashboard.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'NumPy: vectorisation, broadcasting and cosine similarity',
      language: 'python',
      code: `# uv add numpy   (or: pip install numpy)
import numpy as np

rng = np.random.default_rng(0)

# 1) Vectorised maths instead of loops
x = np.arange(1, 6)                 # array([1, 2, 3, 4, 5])
print(x * 2, x.sum(), x.mean())

# 2) Boolean masks
scores = np.array([0.2, 0.9, 0.55, 0.71])
print(scores[scores > 0.5])
print(np.where(scores > 0.5, "pass", "fail"))

# 3) Broadcasting: standardise each column of a (rows, features) matrix
X = rng.normal(loc=5.0, scale=2.0, size=(1000, 3))
X_std = (X - X.mean(axis=0)) / X.std(axis=0)       # (1000,3) - (3,)
print(np.allclose(X_std.mean(axis=0), 0), np.allclose(X_std.std(axis=0), 1))

# 4) Cosine similarity of one query against many embeddings
emb = rng.normal(size=(5, 4))                       # 5 docs, 4 dims
query = emb[2] + 0.01 * rng.normal(size=4)          # almost identical to doc 2
emb_n = emb / np.linalg.norm(emb, axis=1, keepdims=True)   # (5,4) / (5,1)
q_n = query / np.linalg.norm(query)
sims = emb_n @ q_n                                  # (5,4) @ (4,) -> (5,)
print("best doc:", int(sims.argmax()), "sim:", round(float(sims.max()), 3))`,
      explanation:
        '- `axis=0` aggregates **down** the rows (one value per column); `axis=1` aggregates **across** columns (one value per row).\n- `keepdims=True` keeps the norms as shape (5, 1) so broadcasting divides each row by its own norm.\n- Normalising once and then using a matrix product (`@`) is exactly how vector databases compute cosine similarity in bulk.',
      output: '[ 2  4  6  8 10] 15 3.0\n[0.9  0.55 0.71]\n[\'fail\' \'pass\' \'pass\' \'pass\']\nTrue True\nbest doc: 2 sim: 1.0',
    },
    {
      title: 'pandas: load, inspect, select, clean',
      language: 'python',
      code: `# uv add pandas pyarrow
import io

import numpy as np
import pandas as pd

csv = io.StringIO("""ticket_id,created_at,category,question,price,resolved
001,2025-01-03,billing, How do I get a refund? ,19.99,yes
002,2025-01-03,Billing,How do I get a refund?,19.99,yes
003,2025-01-05,tech,App crashes on login,,no
004,2025-01-07,tech,App crashes on login,unknown,no
005,2025-01-09,account,,0,yes
006,2025-01-10,account,How do I change my email?,0,no
""")

df = pd.read_csv(csv, dtype={"ticket_id": "string"}, parse_dates=["created_at"])
print(df.shape)
print(df.dtypes.to_dict())
print(df.isna().sum().to_dict())

# --- clean ---
df["category"] = df["category"].str.strip().str.lower()
df["question"] = df["question"].str.strip()
df["price"] = pd.to_numeric(df["price"], errors="coerce")    # "unknown" -> NaN
df["resolved"] = df["resolved"].map({"yes": True, "no": False})
df = df.dropna(subset=["question"])                           # no question, no eval row
df = df.drop_duplicates(subset=["category", "question"], keep="first")
df["price"] = df["price"].fillna(df["price"].median())
df["weekday"] = df["created_at"].dt.day_name()

# --- select & filter ---
tech = df.loc[df["category"] == "tech", ["ticket_id", "question", "price"]]
recent_unresolved = df.query("created_at >= '2025-01-05' and not resolved")
print(df.reset_index(drop=True))
print(tech.iloc[0].to_dict())
print(len(recent_unresolved))`,
      explanation:
        'A cleaning pass in the order you will use in real jobs: **normalise text** (case, whitespace) *before* de-duplicating, **coerce** bad numbers to NaN instead of crashing, **map** yes/no to booleans, drop rows that are useless for the task, then fill what remains. Reading `ticket_id` as a string keeps the leading zeros that `int` parsing would destroy.',
      output:
        '(6, 6)\n{\'ticket_id\': string[python], \'created_at\': dtype(\'<M8[ns]\'), \'category\': dtype(\'O\'), \'question\': dtype(\'O\'), \'price\': dtype(\'O\'), \'resolved\': dtype(\'O\')}\n{\'ticket_id\': 0, \'created_at\': 0, \'category\': 0, \'question\': 1, \'price\': 1, \'resolved\': 0}\n  ticket_id created_at category                   question   price  resolved weekday\n0       001 2025-01-03  billing     How do I get a refund?  19.990      True  Friday\n1       003 2025-01-05     tech       App crashes on login   9.995     False  Sunday\n2       006 2025-01-10  account  How do I change my email?   0.000     False  Friday\n{\'ticket_id\': \'003\', \'question\': \'App crashes on login\', \'price\': 9.995}\n2\n(exact dtype reprs vary slightly between pandas versions)',
    },
    {
      title: 'groupby, pivot tables and joins on model eval results',
      language: 'python',
      code: `import pandas as pd

runs = pd.DataFrame({
    "run_id":     [1, 2, 3, 4, 5, 6, 7, 8],
    "model":      ["gpt-a", "gpt-a", "gpt-a", "gpt-a", "claude-b", "claude-b", "claude-b", "claude-b"],
    "task":       ["qa", "qa", "summ", "summ", "qa", "qa", "summ", "summ"],
    "correct":    [1, 0, 1, 1, 1, 1, 0, 0],
    "latency_ms": [820, 760, 1300, 1200, 640, 700, 1500, 1100],
})
prices = pd.DataFrame({"model": ["gpt-a", "claude-b", "gemini-c"],
                       "usd_per_1k_calls": [2.5, 3.0, 1.0]})

# Aggregate: named aggregations keep column names readable
board = (runs.groupby("model", as_index=False)
             .agg(accuracy=("correct", "mean"),
                  p50_ms=("latency_ms", "median"),
                  n=("run_id", "count"))
             .sort_values("accuracy", ascending=False))
print(board)

# Pivot: model x task accuracy grid
print(runs.pivot_table(index="model", columns="task", values="correct", aggfunc="mean"))

# Join: left join keeps every model on the board even without a price
board = board.merge(prices, on="model", how="left", validate="one_to_one")
print(board[["model", "accuracy", "usd_per_1k_calls"]])

# Outer join with indicator shows what did not match
check = prices.merge(board[["model"]], on="model", how="outer", indicator=True)
print(check)

# Stack two result sets vertically
more = runs.assign(run_id=runs["run_id"] + 100)
print(len(pd.concat([runs, more], ignore_index=True)))`,
      explanation:
        '- **Named aggregation** (`accuracy=("correct", "mean")`) is the cleanest groupby syntax.\n- `pivot_table` reshapes long data into a grid for reports.\n- `validate="one_to_one"` (or `"many_to_one"`) makes pandas **raise** when keys are unexpectedly duplicated, instead of silently multiplying rows.\n- `indicator=True` adds a `_merge` column (`both`, `left_only`, `right_only`): the fastest way to debug a join.',
      output:
        '      model  accuracy  p50_ms  n\n1     gpt-a      0.75  1010.0  4\n0  claude-b      0.50   900.0  4\ntask       qa  summ\nmodel              \nclaude-b  1.0   0.0\ngpt-a     0.5   1.0\n      model  accuracy  usd_per_1k_calls\n0     gpt-a      0.75               2.5\n1  claude-b      0.50               3.0\n      model  usd_per_1k_calls     _merge\n0  claude-b               3.0       both\n1  gemini-c               1.0  left_only\n2     gpt-a               2.5       both\n16',
    },
    {
      title: 'Turn a table into JSONL eval and fine-tuning datasets',
      language: 'python',
      code: `import json

import pandas as pd

faq = pd.DataFrame({
    "category": ["billing", "billing", "tech", "tech", "account", "account"],
    "question": ["How do I get a refund?", "Can I change my plan?",
                 "App crashes on login", "How do I reset 2FA?",
                 "How do I change my email?", "How do I delete my account?"],
    "answer":   ["Go to Billing > Refunds and request within 30 days.",
                 "Yes, from Settings > Plan at any time.",
                 "Update to the latest version, then clear the cache.",
                 "Use a backup code or contact support with ID.",
                 "Settings > Profile > Email, then confirm the link.",
                 "Settings > Privacy > Delete account."],
})

# 1) Deterministic, stratified train/eval split (no leakage of the same question)
faq = faq.drop_duplicates(subset="question")
eval_df = faq.groupby("category").sample(n=1, random_state=42)
train_df = faq.drop(index=eval_df.index)

# 2) Eval set: input + expected output + metadata for slicing results
eval_records = eval_df.rename(columns={"question": "input", "answer": "expected"})
eval_records[["input", "expected", "category"]].to_json(
    "eval.jsonl", orient="records", lines=True, force_ascii=False)

# 3) Chat-format fine-tuning set (OpenAI / TRL SFT "messages" format)
SYSTEM = "You are a concise support assistant."
with open("train.jsonl", "w", encoding="utf-8") as f:
    for row in train_df.itertuples(index=False):
        record = {"messages": [
            {"role": "system", "content": SYSTEM},
            {"role": "user", "content": row.question},
            {"role": "assistant", "content": row.answer},
        ]}
        f.write(json.dumps(record, ensure_ascii=False) + "\\n")

print(len(train_df), len(eval_df))
print(pd.read_json("eval.jsonl", lines=True).columns.tolist())
print(open("train.jsonl", encoding="utf-8").readline()[:80])`,
      explanation:
        '- Split **before** exporting, and de-duplicate first, so the same question never lands in both train and eval (leakage inflates scores).\n- `groupby(...).sample(n=1, random_state=42)` gives a reproducible, **stratified** eval set that covers every category.\n- Keep metadata such as `category` in the eval file so you can report accuracy per slice later.\n- The `messages` format is what OpenAI fine-tuning and Hugging Face TRL `SFTTrainer` accept for chat models. Writing it with `json.dumps` per line is clearer than forcing nested lists into a DataFrame.',
      output: '3 3\n[\'input\', \'expected\', \'category\']\n{"messages": [{"role": "system", "content": "You are a concise support assistant',
    },
  ],
  gotchas: [
    { title: 'Chained assignment does nothing (Copy-on-Write)', body: '`df[df.x > 0]["y"] = 1` modifies a temporary copy. With Copy-on-Write (pandas 2.x option, default in 3.0) it never touches `df`. Always write `df.loc[df.x > 0, "y"] = 1`.' },
    { title: 'Joins that multiply rows', body: 'If the right table has duplicate keys, a merge silently duplicates left rows and your metrics get double-counted. Check `len()` before and after, and pass `validate="many_to_one"`.' },
    { title: 'NaN is not 0 and not equal to itself', body: '`np.nan == np.nan` is False, so use `.isna()`. `mean()` skips NaN by default, which can hide missing data. Decide explicitly whether to drop, fill or flag missing values.' },
    { title: 'Ids parsed as numbers', body: 'Ids like `007` or long numeric strings become ints or floats and lose zeros or precision. Pass `dtype={"id": "string"}` to `read_csv`.' },
    { title: 'Row-wise apply on big data', body: '`df.apply(f, axis=1)` is a Python loop in disguise. Prefer vectorised column operations, `.str` / `.dt` accessors, `np.where` / `np.select`, or `map` with a dict.' },
    { title: 'Broadcasting the wrong axis', body: 'Dividing a (n, d) matrix by a (n,) vector fails or, worse, broadcasts on the wrong axis when n == d. Use `keepdims=True` or `v[:, None]` and assert shapes.' },
  ],
  productionReality:
    '**Typical failures:** a CSV with embedded newlines in text columns breaks naive parsing; Excel exports change encoding (`cp1252` vs UTF-8) and mangle non-English text; a vendor adds a column or renames one; memory blows up because text columns are stored as Python objects; a left join silently duplicates rows and the "accuracy" jumps.\n\n**How to diagnose and prevent:** assert row counts and key uniqueness after each step (`assert df["id"].is_unique`), log `df.isna().mean()` per column, use `df.info(memory_usage="deep")`, store intermediates as Parquet, and use `pd.read_csv(..., usecols=..., chunksize=...)` or Polars/DuckDB when the data no longer fits in RAM. Validate exported JSONL by reading it back and checking every record against a Pydantic model.',
  tradeoffs: [
    { option: 'pandas', pros: 'Huge ecosystem, every tutorial and library speaks it, flexible', cons: 'Single-threaded, memory-hungry, eager evaluation', useWhen: 'Data fits in memory (up to a few GB) and you want maximum compatibility' },
    { option: 'Polars', pros: 'Multi-threaded, lazy query optimiser, Arrow-native, very fast', cons: 'Different API, smaller ecosystem', useWhen: 'Larger datasets or performance-critical pipelines' },
    { option: 'DuckDB', pros: 'SQL over Parquet/CSV/DataFrames, out-of-core, fast', cons: 'SQL rather than method chaining', useWhen: 'Analytical queries over files bigger than RAM, or SQL-first teams' },
    { option: 'Plain Python (csv/json)', pros: 'No dependencies, streaming line by line', cons: 'Slow and verbose for aggregations', useWhen: 'Simple streaming transforms of huge JSONL files' },
  ],
  interview: [
    { level: 'basic', q: 'What is the difference between `.loc` and `.iloc`?', a: '`.loc` selects by **label**: index labels, column names and boolean masks, and slices are inclusive of the end label. `.iloc` selects by **integer position**, like Python lists, with exclusive end. So `df.loc[df.score > 0.8, ["id", "score"]]` filters by condition and names columns, while `df.iloc[:5, :2]` takes the first five rows and two columns regardless of labels.' },
    { level: 'basic', q: 'Why is NumPy faster than a Python loop?', a: 'NumPy stores numbers of one type in contiguous memory and runs operations in compiled C loops, often with SIMD, without creating a Python object per element. A Python loop does type checks, boxing and reference counting on every iteration. That is typically a 10–100× difference, which is why embeddings maths, pandas and PyTorch are all built on vectorised arrays.' },
    { level: 'basic', q: 'How do you find and handle missing values in a DataFrame?', a: 'Find them with `df.isna().sum()` or `df.isna().mean()` for percentages. Then decide per column based on meaning: drop rows where a required field is missing (`dropna(subset=[...])`), fill numeric fields with a median or a group median, fill categories with "unknown", or keep a boolean "was_missing" flag if missingness itself is informative. I avoid blanket `fillna(0)` because it silently changes statistics.' },
    { level: 'intermediate', q: 'Explain broadcasting with an example from embeddings.', a: 'Broadcasting lets NumPy combine arrays of different shapes by aligning trailing dimensions and stretching dimensions of size 1. To L2-normalise a (10000, 768) embedding matrix I compute norms with `np.linalg.norm(E, axis=1, keepdims=True)`, which is (10000, 1), and divide: each row is divided by its own norm without a loop or copying the norms. Then `E_norm @ q_norm` gives all cosine similarities at once.' },
    { level: 'intermediate', q: 'After a merge your row count went from 10,000 to 13,400. What happened and how do you fix it?', a: 'The right-hand table has duplicate keys, so each matching left row was repeated once per duplicate (a one-to-many or many-to-many join). I would check `right["key"].duplicated().sum()`, decide whether duplicates are bad data (drop or aggregate them first) or legitimately one-to-many (then the metric needs aggregation after the join), and add `validate="many_to_one"` so the pipeline fails loudly next time. `indicator=True` helps check which keys matched.' },
    { level: 'intermediate', q: 'How would you compute accuracy and p95 latency per model and per task from an eval log?', a: 'A groupby with named aggregations: `df.groupby(["model", "task"]).agg(accuracy=("correct", "mean"), p95_ms=("latency_ms", lambda s: s.quantile(0.95)), n=("id", "count"))`. I always include `n` so nobody over-interprets a 100% accuracy on 3 examples. For a model × task grid I would use `pivot_table`.' },
    { level: 'intermediate', q: 'What is `SettingWithCopyWarning` / Copy-on-Write about?', a: 'Indexing can return either a view or a copy, so `df[mask]["col"] = value` might modify a temporary copy and leave `df` unchanged. pandas warned about it with `SettingWithCopyWarning`. With **Copy-on-Write** (opt-in in pandas 2.x, default in 3.0) any derived DataFrame behaves like a copy, so chained assignment never modifies the parent. The fix is the same: one `.loc` call, `df.loc[mask, "col"] = value`, or use `.copy()` explicitly when you mean to make a new table.' },
    { level: 'intermediate', q: 'How would you build a JSONL evaluation set from a CSV of support tickets?', a: 'Load with explicit dtypes, clean text (strip, normalise case for categories), drop empties and near-duplicates, join the human labels with a validated merge, check class balance with `value_counts()`, take a stratified sample per category with a fixed `random_state`, and export `{"input", "expected", ...metadata}` with `to_json(orient="records", lines=True, force_ascii=False)`. I make sure eval items never overlap with any training or few-shot examples, and I version the file.' },
    { level: 'advanced', q: 'Your pandas job runs out of memory on a 20 GB CSV. What are your options?', a: 'In order of effort: read only needed columns (`usecols`) with compact dtypes (`category`, `int32`, `string[pyarrow]`); process in chunks with `chunksize` and aggregate incrementally; convert once to Parquet and use column pruning and filters; switch to **DuckDB** (SQL over the file, out-of-core) or **Polars** lazy scans with `scan_csv`/`scan_parquet`, which stream and parallelise. For distributed scale, Spark or Ray Data. I would also question whether I need all rows: a sample may answer the question.' },
    { level: 'advanced', q: 'How do you prevent data leakage when preparing train and eval sets?', a: 'De-duplicate (exact and near-duplicate, e.g. normalised text or MinHash) **before** splitting; split by the right unit (by user, document or conversation, not by row, using `GroupShuffleSplit` or grouping keys) so related items do not straddle the split; split by time if the model will be used on future data; fit any normalisation or vocabulary on train only; and keep the eval set frozen and versioned. For LLMs, also check the eval set is not in few-shot prompts or retrieval corpora.' },
  ],
  quiz: [
    { q: 'What is the shape of `A / B` if A is (100, 8) and B is (100, 1)?', options: ['(100, 1)', '(100, 8)', '(8, 100)', 'It raises an error'], answer: 1, explain: 'B\'s size-1 second dimension is broadcast across the 8 columns, so each row of A is divided by its own value.' },
    { q: 'Which call keeps every row from the left table even if there is no match on the right?', options: ['merge(how="inner")', 'merge(how="right")', 'merge(how="left")', 'concat(axis=1)'], answer: 2, explain: 'A left join keeps all left rows and fills unmatched right columns with NaN.' },
    { q: 'What does `pd.to_numeric(s, errors="coerce")` do with the value "n/a"?', options: ['Raises ValueError', 'Turns it into 0', 'Leaves it as a string', 'Turns it into NaN'], answer: 3, explain: 'coerce converts unparseable values to NaN so you can handle them explicitly.' },
    { q: 'Which is the correct way to set a column for filtered rows?', options: ['df[df.a > 0]["b"] = 1', 'df.loc[df.a > 0, "b"] = 1', 'df.iloc[df.a > 0]["b"] = 1', 'df.b[df.a > 0].update(1)'], answer: 1, explain: 'A single .loc call with a mask and a column label modifies the original DataFrame.' },
    { q: 'Which format is standard for LLM eval and fine-tuning datasets?', options: ['XLSX', 'Pickle', 'HDF5', 'JSONL (one JSON object per line)'], answer: 3, explain: 'JSONL is streamable, line-oriented and accepted by OpenAI fine-tuning, Hugging Face datasets and most eval tools.' },
    { q: 'Why store intermediate tables as Parquet instead of CSV?', options: ['Parquet preserves dtypes and is compressed and columnar', 'Parquet is human-readable', 'CSV cannot hold numbers', 'Parquet is required by pandas'], answer: 0, explain: 'Parquet keeps types, compresses well and lets readers load only the columns they need.' },
  ],
  cheatsheet: [
    { k: 'Inspect', v: 'df.shape · df.dtypes · df.head() · df.info() · df.describe() · df.isna().sum()' },
    { k: 'Load', v: 'read_csv(dtype=, parse_dates=, usecols=) · read_json(lines=True) · read_parquet' },
    { k: 'Select', v: 'df.loc[mask, cols] (labels) · df.iloc[r, c] (positions) · df.query("x > 3")' },
    { k: 'Clean text', v: 's.str.strip().str.lower() · s.str.contains("x", na=False) · s.str.replace(...)' },
    { k: 'Types', v: 'pd.to_numeric(errors="coerce") · pd.to_datetime · astype("category"/"string")' },
    { k: 'Missing & dupes', v: 'dropna(subset=) · fillna(value) · drop_duplicates(subset=, keep="first")' },
    { k: 'Aggregate', v: 'groupby(k).agg(name=("col", "mean")) · value_counts(normalize=True) · pivot_table' },
    { k: 'Join', v: 'merge(on=, how=, validate="many_to_one", indicator=True) · concat(ignore_index=True)' },
    { k: 'NumPy axes', v: 'axis=0 down rows (per column) · axis=1 across columns (per row) · keepdims=True' },
    { k: 'Cosine sim', v: 'E /= norm(E, axis=1, keepdims=True); sims = E @ (q / norm(q))' },
    { k: 'Export JSONL', v: 'df.to_json("f.jsonl", orient="records", lines=True, force_ascii=False)' },
    { k: 'Reproducible sample', v: 'df.groupby("cat").sample(n=20, random_state=42)' },
  ],
  commonWrongAnswers: [
    { wrong: '"`df.apply(axis=1)` is vectorised."', right: 'It calls a Python function once per row; use column operations, np.where or .str/.dt accessors instead.' },
    { wrong: '"fillna(0) is a safe default."', right: 'It changes means and distributions; choose per column (drop, median, category, or missing flag).' },
    { wrong: '"merge never changes the number of left rows in a left join."', right: 'Duplicate keys on the right multiply left rows; validate the relationship.' },
  ],
  topicNotes: {
    'NumPy arrays & vectorisation':
      'An ndarray is a typed, contiguous block of numbers, and operations like `a * 2`, `np.exp(a)` or `a > 0.5` run in C over the whole array. Broadcasting combines different shapes by stretching size-1 dimensions, which is how you normalise every embedding row at once.\n\n```python\nE = E / np.linalg.norm(E, axis=1, keepdims=True)\nsims = E @ q\n```',
    'Loading data into DataFrames':
      'Use `pd.read_csv` (with `dtype=`, `parse_dates=`, `usecols=`), `pd.read_json(..., lines=True)` for JSONL and `pd.read_parquet` for Parquet. Immediately inspect `shape`, `dtypes`, `head()`, `isna().sum()` and `describe()` to understand what you loaded. Explicit dtypes for ids prevent lost leading zeros.',
    'Selecting & filtering':
      '`.loc[rows, cols]` selects by labels or boolean masks; `.iloc` selects by position. Combine conditions with `&`, `|`, `~` and parentheses: `df.loc[(df.lang == "en") & (df.score > 0.8)]`, or use `df.query(...)`. `set_index("id")` makes label lookups fast and `reset_index(drop=True)` gives a clean 0..n-1 index after filtering.',
    'Cleaning data':
      'Normalise strings (`.str.strip().str.lower()`), convert types (`pd.to_numeric(errors="coerce")`, `pd.to_datetime`), handle missing values deliberately (drop, fill or flag) and de-duplicate after normalisation. Use the `.dt` accessor for date parts (`.dt.day_name()`, `.dt.to_period("M")`). Assert row counts and uniqueness as you go.',
    'Grouping & aggregation':
      '`groupby` splits rows by key, applies an aggregation and combines the results. Named aggregation keeps outputs readable: `df.groupby("model").agg(acc=("correct", "mean"), n=("id", "count"))`. `value_counts(normalize=True)` shows class balance and `pivot_table` builds model × task grids.',
    'Joining datasets':
      '`merge` is a SQL join: `inner` keeps matches, `left` keeps all left rows, `outer` keeps everything; `concat` stacks frames vertically or side by side. Always check row counts and use `validate="one_to_one"`/`"many_to_one"` and `indicator=True` to catch duplicate keys and unmatched rows.',
    'Preparing datasets for LLM work':
      'Turn cleaned rows into JSONL records: `{"input", "expected", ...metadata}` for evals, or chat `{"messages": [system, user, assistant]}` for supervised fine-tuning. De-duplicate and split **before** exporting to avoid leakage, stratify with `groupby(...).sample(random_state=...)`, and write with `force_ascii=False`.\n\n```python\ndf.to_json("eval.jsonl", orient="records", lines=True, force_ascii=False)\n```',
  },
  videos: [
    { id: 'ZyhVh-qRZPA', topic: 'Loading data into DataFrames', note: 'Installing pandas and loading a real CSV dataset.' },
    { id: 'N6hyN6BW6ao', topic: 'Loading data into DataFrames', note: 'Reading and writing CSV, Excel, JSON and SQL.' },
    { id: 'zmdjNSmRXF4', topic: 'Selecting & filtering', note: 'DataFrame and Series basics: selecting rows and columns.' },
    { id: 'W9XjRYFkkyw', topic: 'Selecting & filtering', note: 'Setting, resetting and using indexes.' },
    { id: 'Lw2rlcxScZY', topic: 'Selecting & filtering', note: 'Filtering rows with conditionals.' },
    { id: 'KdmPHEnPJPs', topic: 'Cleaning data', note: 'Casting datatypes and handling missing values.' },
    { id: 'UFuo7EHI8zc', topic: 'Cleaning data', note: 'Working with dates and time series.' },
    { id: 'txMdrV1Ut64', topic: 'Grouping & aggregation', note: 'groupby and aggregation on a real survey dataset.' },
    { id: 'HQ6XO9eT-fc', topic: 'Joining datasets', note: 'Adding and removing rows and columns, including concatenating frames.' },
    { id: 'LyGKycYT2v0', topic: 'NumPy arrays & vectorisation', note: 'Dot products, the operation behind vectorised similarity.' },
  ],
  practice: {
    title: 'Build an eval set from a public dataset',
    steps: [
      'Download a public CSV with text and labels (e.g. a customer-support or FAQ dataset from Hugging Face or Kaggle).',
      'Load it with explicit dtypes, print shape, dtypes and missing-value percentages, and save a Parquet copy.',
      'Clean it: normalise text and categories, coerce numbers, drop empty and duplicate questions. Assert row counts at each step.',
      'Summarise class balance with value_counts and build a pivot table of one numeric field by category.',
      'Create a stratified 50-row eval set with a fixed random_state and export eval.jsonl and train.jsonl (chat format).',
      'Read both files back and validate every record with a Pydantic model.',
    ],
    stretch: [
      'Rewrite the pipeline in Polars or DuckDB and compare runtime on a 1M-row synthetic version.',
      'Add near-duplicate detection (normalised text hash) before splitting and report how many leaks it prevented.',
    ],
  },
};
