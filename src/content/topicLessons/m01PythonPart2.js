// Hand-authored Programiz-style detailed lessons for M0.1 Python for AI Engineering (Topics 14–25)

export const M01_LESSONS_PART_2 = [
  {
    match: /decorators/,
    overview:
      'A **decorator** is a function that takes another function, wraps it with extra behavior (logging, timing, caching, retries), and returns the new callable. The `@decorator` syntax applies that wrapper cleanly when the function is defined.',
    subtopics: [
      {
        title: '1. Writing a Timing Decorator with functools.wraps',
        body:
          'Always use **`@functools.wraps(fn)`** inside your wrapper so the decorated function keeps its original `__name__` and `__doc__`. Forward `*args` and `**kwargs` and **always return the result**.',
        code: {
          title: 'Reusable timing decorator',
          language: 'python',
          code: `import functools
import time

def timed(fn):
    @functools.wraps(fn)
    def wrapper(*args, **kwargs):
        start = time.perf_counter()
        result = fn(*args, **kwargs)
        elapsed_ms = (time.perf_counter() - start) * 1000
        print(f"{fn.__name__} took {elapsed_ms:.2f} ms")
        return result
    return wrapper

@timed
def compute(n: int) -> int:
    return sum(range(n))

print("Sum:", compute(10_000))
print("Name preserved:", compute.__name__)`,
          output: `compute took 0.18 ms\nSum: 49995000\nName preserved: compute`,
          explanation: '`@timed` runs extra timing code before and after `compute()` without altering its call site or return value.',
        },
      },
    ],
    useCases: [
      'Timing, structured logging, memoization (`@functools.lru_cache`), and retry logic.',
      'Registering API routes (`@app.get(...)`) or tool definitions.',
    ],
    pitfalls: [
      'Forgetting `return result` inside `wrapper()`, making the decorated function always return `None`.',
      'Omitting `@functools.wraps(fn)`, which breaks docstrings, debugging, and FastAPI/pytest introspection.',
    ],
    practice: [
      'Write a `@count_calls` decorator that tracks and prints how many times a function has been invoked.',
    ],
  },
  {
    match: /iterators, generators|yield/,
    overview:
      'An **iterator** produces values one at a time using `next()`. A **generator** is the easiest way to build an iterator: any function containing **`yield`** pauses after emitting each value and resumes right where it left off on the next request—keeping memory usage near O(1).',
    subtopics: [
      {
        title: '1. Lazy Streaming with yield',
        body:
          'Unlike `return` (which finishes the function and frees local variables), `yield` suspends execution and remembers local state between items. This is ideal for streaming LLM tokens or reading huge JSONL/CSV files line by line.',
        code: {
          title: 'Streaming chunks lazily with a generator',
          language: 'python',
          code: `def chunk_words(text: str, size: int):
    words = text.split()
    for i in range(0, len(words), size):
        yield " ".join(words[i : i + size])

gen = chunk_words("Python generators yield values lazily one chunk at a time", 3)
print("First:", next(gen))
print("Rest: ", list(gen))`,
          output: `First: Python generators yield\nRest:  ['values lazily one', 'chunk at a', 'time']`,
          explanation: 'Calling `next(gen)` computes only the first chunk; `list(gen)` consumes the remaining chunks.',
        },
      },
    ],
    useCases: [
      'Reading multi-gigabyte logs/datasets line by line without loading everything into RAM.',
      'Streaming partial tokens from an LLM API directly to a UI.',
    ],
    pitfalls: [
      'Generators are **single-use**—once exhausted, looping over them again yields zero items.',
      'Forgetting to close resources inside generators (use `with open(...)` inside the generator function).',
    ],
    practice: [
      'Write a generator `batch(items, n)` that yields slices of size `n` lazily.',
    ],
  },
  {
    match: /useful python built-in/,
    overview:
      'Python ships with fast, well-tested built-in functions implemented in C. Mastering them lets you write clearer, shorter, and faster code without reinventing common loops.',
    summaryTable: {
      headers: ['Function', 'What It Does', 'Example'],
      rows: [
        ['`len(x)`', 'Item count', `len([1, 2, 3]) -> 3`],
        ['`sum(x)`', 'Adds numeric iterable', `sum([10, 20, 30]) -> 60`],
        ['`any(x)` / `all(x)`', 'True if any/all items are truthy', `all([True, False]) -> False`],
        ['`enumerate(x)`', 'Pairs index and item', `list(enumerate(['a','b']))`],
        ['`zip(a, b)`', 'Pairs items across iterables', `list(zip(['a'], [1]))`],
        ['`sorted(x, key=...)`', 'Returns new sorted list', `sorted([3, 1, 2])`],
        ['`isinstance(x, T)`', 'Checks type safely (supports subclasses)', `isinstance(True, int)`],
      ],
    },
    subtopics: [
      {
        title: '1. Combining any(), all(), sum(), min(), max()',
        body:
          'These built-ins replace repetitive flag variables and accumulator loops with self-documenting one-liners.',
        code: {
          title: 'Scoring and validating a batch with built-ins',
          language: 'python',
          code: `scores = [0.85, 0.92, 0.78, 0.95]

print("Count:", len(scores))
print("Avg:  ", round(sum(scores) / len(scores), 3))
print("Min/Max:", min(scores), max(scores))
print("All >= 0.7:", all(s >= 0.7 for s in scores))
print("Any >= 0.95:", any(s >= 0.95 for s in scores))`,
          output: `Count: 4\nAvg:   0.875\nMin/Max: 0.78 0.95\nAll >= 0.7: True\nAny >= 0.95: True`,
          explanation: 'Using generator expressions inside `all()` and `any()` stops checking as soon as the answer is known.',
        },
      },
    ],
    useCases: [
      'Validating batches of predictions, computing quick summary statistics, and pairing parallel data.',
    ],
    pitfalls: [
      'Naming a variable `list`, `sum`, `str`, or `id` shadows the built-in function in that scope!',
      'Calling `sum()` on strings raises `TypeError`—use `"".join(items)` instead.',
    ],
    practice: [
      'Given a list of dicts with `"ok": bool`, check whether all passed using `all()` and count passes using `sum()`.',
    ],
  },
  {
    match: /advanced string, list, set/,
    overview:
      'Day-to-day data cleaning and prompt building rely heavily on built-in methods for strings, lists, sets, and dictionaries. Learning the core methods saves dozens of lines of manual parsing code.',
    subtopics: [
      {
        title: '1. String Cleaning & Set Operations',
        body:
          'Strings expose `.strip()`, `.split()`, `.join()`, `.replace()`, `.startswith()`, and `.endswith()`. Sets give fast math operations: union (`|`), intersection (`&`), and difference (`-`).',
        code: {
          title: 'Cleaning text and comparing tag sets',
          language: 'python',
          code: `raw = "  RAG, Embeddings, Evals , RAG  "
tags = {t.strip().lower() for t in raw.split(",")}
required = {"rag", "evals", "security"}

print("Unique tags:", sorted(tags))
print("Overlap:", sorted(tags & required))
print("Missing:", sorted(required - tags))`,
          output: `Unique tags: ['embeddings', 'evals', 'rag']\nOverlap: ['evals', 'rag']\nMissing: ['security']`,
          explanation: 'Set intersection (`&`) and difference (`-`) express comparisons cleanly in O(n) time.',
        },
      },
      {
        title: '2. Dictionary Counting, Merging & Safe Lookup',
        body:
          'Use **`dict.setdefault()`**, **`collections.Counter`**, and the merge operator **`d1 | d2`** (Python 3.9+) for clean configuration overrides and frequency counts.',
        code: {
          title: 'Merging configs and counting items',
          language: 'python',
          code: `from collections import Counter

defaults = {"model": "small", "timeout": 10, "retries": 2}
override = {"model": "large", "retries": 4}
effective = defaults | override
print("Effective:", effective)

events = ["hit", "miss", "hit", "hit", "error"]
print("Counts:", dict(Counter(events)))`,
          output: `Effective: {'model': 'large', 'timeout': 10, 'retries': 4}\nCounts: {'hit': 3, 'miss': 1, 'error': 1}`,
          explanation: 'The `|` operator creates a merged dictionary without mutating either input.',
        },
      },
    ],
    useCases: [
      'Normalizing raw user queries, merging default/environment configs, and counting error codes.',
    ],
    pitfalls: [
      'Calling `d.get("k", [])` does not insert the key; `my_list.sort()` returns `None` (unlike `sorted(my_list)`).',
    ],
    practice: [
      'Compare two sets of document IDs (before vs after re-indexing) to find added, removed, and unchanged IDs.',
    ],
  },
  {
    match: /concurrency vs parallelism/,
    overview:
      '**Concurrency** is about *managing* multiple tasks overlapping in time (great when tasks wait on networks or disk). **Parallelism** is about *executing* multiple tasks at the exact same instant across multiple CPU cores (needed for heavy computation).',
    summaryTable: {
      headers: ['Model', 'Best For', 'Python Tool', 'Multiple CPU Cores?'],
      rows: [
        ['`asyncio`', 'High-concurrency network I/O (100s–1000s of API calls)', '`asyncio.gather` / `TaskGroup`', 'No (1 thread)'],
        ['Threading', 'Blocking I/O libraries (sync HTTP, DB drivers)', '`ThreadPoolExecutor`', 'No (subject to GIL)'],
        ['Multiprocessing', 'Heavy pure-Python CPU work', '`ProcessPoolExecutor`', 'Yes (separate processes)'],
      ],
    },
    subtopics: [
      {
        title: '1. Choosing the Right Execution Model',
        body:
          'Ask one question first: **is my task waiting (I/O-bound) or calculating (CPU-bound)?**\n\n- **I/O-bound** (LLM API calls, vector DB searches, HTTP requests): use **`asyncio`** or **`ThreadPoolExecutor`**.\n- **CPU-bound** (tokenizing huge corpora in pure Python, heavy parsing): use **`ProcessPoolExecutor`** or native C/Rust extensions (NumPy, PyTorch).',
        code: {
          title: 'Simple rule-of-thumb selector',
          language: 'python',
          code: `def recommend_model(workload: str) -> str:
    match workload:
        case "many_async_apis":
            return "asyncio with semaphore"
        case "blocking_io_sdk":
            return "ThreadPoolExecutor"
        case "heavy_python_cpu":
            return "ProcessPoolExecutor"
        case _:
            return "sequential (keep it simple)"

for w in ["many_async_apis", "blocking_io_sdk", "heavy_python_cpu"]:
    print(f"{w:18} -> {recommend_model(w)}")`,
          output: `many_async_apis    -> asyncio with semaphore\nblocking_io_sdk    -> ThreadPoolExecutor\nheavy_python_cpu   -> ProcessPoolExecutor`,
          explanation: 'Always start sequential, measure where time is spent, and only then introduce concurrency.',
        },
      },
    ],
    useCases: [
      'Running parallel RAG retrievals across multiple indexes or sending batched embedding calls.',
    ],
    pitfalls: [
      'Using threads hoping to speed up CPU-bound pure-Python loops (the GIL prevents true bytecode parallelism).',
      'Launching unbounded concurrent requests that immediately trigger HTTP 429 rate limits.',
    ],
    practice: [
      'Classify 3 tasks from your project (calling OpenAI API, parsing 100k rows with pure Python, reading 50 local files) as I/O-bound or CPU-bound.',
    ],
  },
  {
    match: /threading/,
    overview:
      '**Threading** runs multiple lightweight threads inside a single process sharing the same memory space. In Python, threads shine for **blocking I/O** (legacy HTTP SDKs, file reads) because CPython releases the GIL while waiting on I/O.',
    subtopics: [
      {
        title: '1. Bounded Concurrency with ThreadPoolExecutor',
        body:
          'Prefer **`concurrent.futures.ThreadPoolExecutor`** over manually creating `threading.Thread` objects—it manages a fixed worker pool, captures return values cleanly, and propagates exceptions.',
        code: {
          title: 'Running simulated I/O calls across a thread pool',
          language: 'python',
          code: `from concurrent.futures import ThreadPoolExecutor
import time

def fetch_item(item_id: int) -> str:
    time.sleep(0.05)  # simulates blocking network wait
    return f"result-{item_id}"

start = time.perf_counter()
with ThreadPoolExecutor(max_workers=4) as pool:
    results = list(pool.map(fetch_item, [1, 2, 3, 4]))
elapsed = (time.perf_counter() - start) * 1000

print(results)
print(f"Elapsed: ~{elapsed:.0f} ms (instead of ~200 ms sequential)")`,
          output: `['result-1', 'result-2', 'result-3', 'result-4']\nElapsed: ~52 ms (instead of ~200 ms sequential)`,
          explanation: 'All 4 simulated network waits overlap inside the 4-worker pool.',
        },
      },
    ],
    useCases: [
      'Parallelizing synchronous third-party SDKs (older DB drivers, boto3, sync requests).',
    ],
    pitfalls: [
      'Mutating shared dicts/lists from multiple threads without a `threading.Lock` causes race conditions.',
    ],
    practice: [
      'Run 6 simulated 0.05s tasks with `max_workers=2` and observe why total time drops to ~0.15s.',
    ],
  },
  {
    match: /multiprocessing/,
    overview:
      '**Multiprocessing** spawns separate Python processes, each with its own memory space and its own interpreter (bypassing the GIL). Use it for **CPU-heavy pure-Python work** across multiple cores.',
    subtopics: [
      {
        title: '1. Parallel CPU Work with ProcessPoolExecutor',
        body:
          'Always guard the entry point with **`if __name__ == "__main__":`** on Windows/macOS so child processes do not recursively re-execute your script.',
        code: {
          title: 'CPU-bound work across processes (safe guard)',
          language: 'python',
          code: `from concurrent.futures import ProcessPoolExecutor

def square_sum(n: int) -> int:
    return sum(i * i for i in range(n))

if __name__ == "__main__":
    with ProcessPoolExecutor(max_workers=2) as pool:
        outputs = list(pool.map(square_sum, [50_000, 60_000]))
    print("Outputs:", outputs)`,
          output: `Outputs: [41665416675000, 71998200010000]`,
          explanation: 'Inputs and outputs are serialized (pickled) between processes, so keep data payloads coarse-grained.',
        },
      },
    ],
    useCases: [
      'Batch PDF parsing, pure-Python text preprocessing, or CPU-heavy feature engineering.',
    ],
    pitfalls: [
      'Forgetting `if __name__ == "__main__":` crashes on Windows with `RuntimeError`.',
      'Passing unpicklable objects (open sockets, lambdas) fails across process boundaries.',
    ],
    practice: [
      'Verify that functions passed to `ProcessPoolExecutor` are defined at top-level (not as lambdas).',
    ],
  },
  {
    match: /async\/await|asyncio/,
    overview:
      '`asyncio` runs thousands of lightweight **coroutines** cooperatively on a single event loop. Whenever a coroutine hits **`await`**, it pauses and lets other waiting coroutines run—ideal for LLM apps that spend 95% of their time waiting on HTTP APIs.',
    subtopics: [
      {
        title: '1. Concurrent Calls with asyncio.gather() & Semaphore',
        body:
          'Always cap concurrency with **`asyncio.Semaphore(n)`** in production so you respect provider rate limits and avoid overloading memory.',
        code: {
          title: 'Rate-limited concurrent LLM requests',
          language: 'python',
          code: `import asyncio

async def call_api(sem: asyncio.Semaphore, prompt: str) -> str:
    async with sem:
        await asyncio.sleep(0.05)  # simulates async HTTP call
        return f"reply({prompt})"

async def main():
    sem = asyncio.Semaphore(2)  # max 2 in-flight calls
    prompts = ["q1", "q2", "q3", "q4"]
    results = await asyncio.gather(*(call_api(sem, p) for p in prompts))
    print(results)

asyncio.run(main())`,
          output: `['reply(q1)', 'reply(q2)', 'reply(q3)', 'reply(q4)']`,
          explanation: '`asyncio.gather()` preserves input order while overlapping network waits up to the semaphore limit.',
        },
      },
    ],
    useCases: [
      'Fanning out multiple LLM calls, tool executions, or async FastAPI endpoints.',
    ],
    pitfalls: [
      'Calling blocking code (`time.sleep()`, `requests.get()`) inside `async def` freezes the entire event loop.',
      'Forgetting `await` returns a coroutine object instead of executing it.',
    ],
    practice: [
      'Compare sequential `await` inside a `for` loop vs `asyncio.gather()` with a semaphore of 3.',
    ],
  },
  {
    match: /python gil/,
    overview:
      'The **GIL (Global Interpreter Lock)** is a mutex in standard CPython builds that allows only one thread to execute Python bytecode at a time. It simplifies memory management (reference counting) and means **threads speed up I/O, not pure-Python CPU loops**.',
    subtopics: [
      {
        title: '1. Why the GIL Exists & When It Releases',
        body:
          '- CPython releases the GIL during **network/file I/O** and inside C extensions like **NumPy, PyTorch, and zlib**.\n- Python 3.13 introduced experimental free-threaded builds (`python3.13t`), though standard builds still enable the GIL by default.\n- For CPU-bound Python code, use **multiprocessing** or vectorized C/Rust libraries.',
        code: {
          title: 'Checking Python version & GIL status',
          language: 'python',
          code: `import sys

print("Python:", sys.version.split()[0])
if hasattr(sys, "_is_gil_enabled"):
    print("GIL enabled:", sys._is_gil_enabled())
else:
    print("GIL enabled: True (standard pre-3.13 CPython)")`,
          output: `Python: 3.12.x\nGIL enabled: True (standard pre-3.13 CPython)`,
          explanation: 'Knowing whether your workload releases the GIL tells you immediately whether threads will help.',
        },
      },
    ],
    useCases: [
      'Explaining Python scaling choices clearly in backend and AI engineering interviews.',
    ],
    pitfalls: [
      'Assuming "Python can\'t do parallelism at all"—multiprocessing and native libraries (PyTorch/NumPy) run fully parallel.',
    ],
    practice: [
      'Run the snippet above in your local environment to verify your Python version and GIL setting.',
    ],
  },
  {
    match: /csv data & pandas/,
    overview:
      'CSV files are the universal format for evaluation sets, logs, and tabular datasets. Python\'s `csv` module handles lightweight row-by-row streaming, while **pandas** loads tables into labeled `DataFrame` objects for fast inspection, filtering, and aggregation.',
    subtopics: [
      {
        title: '1. Reading & Filtering CSV Rows Cleanly',
        body:
          'When using standard `csv.DictReader`, always pass `newline=""` and `encoding="utf-8"`. For rich analysis (missing values, grouping, stats), use `pandas.read_csv()`.',
        code: {
          title: 'Streaming CSV rows with csv.DictReader',
          language: 'python',
          code: `import csv
import io

sample = "id,topic,score\n1,rag,0.91\n2,evals,0.65\n3,agents,0.88\n"
reader = csv.DictReader(io.StringIO(sample))
high = [row["topic"] for row in reader if float(row["score"]) >= 0.8]
print("High-scoring topics:", high)`,
          output: `High-scoring topics: ['rag', 'agents']`,
          explanation: '`DictReader` lets you reference columns by name (`row["score"]`) rather than fragile index numbers.',
        },
      },
    ],
    useCases: [
      'Cleaning evaluation CSVs, inspecting label distributions, and joining model run outputs.',
    ],
    pitfalls: [
      'CSV stores everything as **strings**—always convert numeric columns explicitly.',
      'Not checking for missing/NaN values before aggregating or exporting to model training.',
    ],
    practice: [
      'Check column names, dtypes, and missing counts before transforming any CSV dataset.',
    ],
  },
  {
    match: /numpy & pandas for ai data/,
    overview:
      '**NumPy** provides fast, homogeneous multidimensional arrays for vectorized math (like cosine similarity and matrix ops). **pandas** builds labeled tabular structures on top of NumPy for data cleaning before converting to arrays or tensors.',
    subtopics: [
      {
        title: '1. Vectorized Cosine Similarity in NumPy',
        body:
          'Vectorization runs math loops in compiled C instead of slow Python `for` loops—often 50x–100x faster for embeddings and feature matrices.',
        code: {
          title: 'Computing cosine similarity with NumPy',
          language: 'python',
          code: `import numpy as np

a = np.array([1.0, 2.0, 3.0], dtype=np.float32)
b = np.array([2.0, 4.0, 6.0], dtype=np.float32)

cos_sim = float(np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b)))
print("Shape:", a.shape, "dtype:", a.dtype)
print("Cosine similarity:", round(cos_sim, 4))`,
          output: `Shape: (3,) dtype: float32\nCosine similarity: 1.0`,
          explanation: 'Because `b` points in the exact same direction as `a`, their cosine similarity is `1.0`.',
        },
      },
    ],
    useCases: [
      'Ranking embedding vectors, normalizing features, and preparing batches for ML/PyTorch.',
    ],
    pitfalls: [
      'Silent broadcasting bugs when shapes accidentally align (e.g., `(n,)` vs `(n, 1)`). Always check `.shape`.',
      'Data leakage: fitting scalers or computing stats on the test split along with train.',
    ],
    practice: [
      'Compute cosine similarity between `[1, 0]` and `[0, 1]` and verify the result is `0.0`.',
    ],
  },
  {
    match: /pytorch: tensors/,
    overview:
      '**PyTorch tensors** are like NumPy arrays with two superpowers: they run on **GPUs** (`device="cuda"` / `"mps"`) and track operations for **automatic differentiation (autograd)**. Every neural network training step follows the same 5-line loop.',
    subtopics: [
      {
        title: '1. The Standard 5-Step PyTorch Training Loop',
        body:
          '1. **Forward pass**: compute predictions `y_pred = model(x)`.\n2. **Loss**: compare predictions with ground truth `loss = criterion(y_pred, y)`.\n3. **Zero gradients**: `optimizer.zero_grad()` (PyTorch accumulates grads by default!).\n4. **Backward pass**: `loss.backward()` computes gradients.\n5. **Update weights**: `optimizer.step()`.',
        code: {
          title: 'Minimal linear regression training loop',
          language: 'python',
          code: `import torch
import torch.nn as nn

x = torch.tensor([[1.0], [2.0], [3.0], [4.0]])
y = torch.tensor([[3.0], [5.0], [7.0], [9.0]])  # y = 2x + 1

model = nn.Linear(1, 1)
criterion = nn.MSELoss()
optimizer = torch.optim.SGD(model.parameters(), lr=0.05)

for step in range(200):
    pred = model(x)            # 1. forward
    loss = criterion(pred, y)  # 2. loss
    optimizer.zero_grad()      # 3. clear old grads
    loss.backward()            # 4. backprop
    optimizer.step()           # 5. update weights

print("Learned weight:", round(model.weight.item(), 2), "bias:", round(model.bias.item(), 2))`,
          output: `Learned weight: 2.0 bias: 1.0  # approximate after 200 steps`,
          explanation: 'Starting from random weights, the 5-step loop discovers `y = 2x + 1` automatically via gradient descent.',
        },
      },
    ],
    useCases: [
      'Fine-tuning embedding models, training classifiers, and understanding how LLMs learn under the hood.',
    ],
    pitfalls: [
      'Forgetting `optimizer.zero_grad()` causes gradients to accumulate across batches.',
      'Forgetting `torch.no_grad()` and `model.eval()` during inference wastes memory and leaves dropout active.',
    ],
    practice: [
      'Print `loss.item()` every 50 steps and watch it drop toward `0.0`.',
    ],
  },
];
