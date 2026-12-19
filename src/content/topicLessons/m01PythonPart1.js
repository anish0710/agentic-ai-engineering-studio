// Hand-authored Programiz-style detailed lessons for M0.1 Python for AI Engineering (Topics 1–13)

export const M01_LESSONS_PART_1 = [
  {
    match: /oop concepts|inheritance|polymorphism|abstraction|encapsulation/,
    overview:
      'Object-Oriented Programming (OOP) organizes code around **objects** that bundle related data (attributes) and behavior (methods) together. Python supports all four OOP pillars—**Inheritance, Polymorphism, Abstraction, and Encapsulation**—giving you clean ways to build extensible, maintainable AI pipelines such as interchangeable model clients, retrievers, and storage adapters.',
    summaryTable: {
      headers: ['Pillar', 'Core Idea', 'Python Mechanism', 'AI Engineering Example'],
      rows: [
        ['Inheritance', 'Reuse and specialize behavior from a parent class', '`class Child(Parent):` + `super()`', '`OpenAIClient(BaseModelClient)`'],
        ['Polymorphism', 'Same method call works across different object types', 'Method overriding & duck typing', 'Any embedder exposing `.embed(text)`'],
        ['Abstraction', 'Expose required contract, hide internal details', '`abc.ABC` + `@abstractmethod`', '`Retriever` interface hiding vector DB'],
        ['Encapsulation', 'Protect internal state behind validated methods', '`@property`, setters, `_internal` convention', 'Validating `temperature` in `[0.0, 2.0]`'],
      ],
    },
    subtopics: [
      {
        title: '1. Inheritance (Single, Multilevel, Hierarchical & Multiple)',
        body:
          'Inheritance lets a **child (subclass)** inherit attributes and methods from a **parent (base class)** so you can reuse shared logic and specialize only what changes.\n\n- **Single inheritance**: one child extends one parent (`Dog(Animal)`).\n- **Multilevel inheritance**: a chain (`GrandChild(Child)`, `Child(Parent)`).\n- **Hierarchical inheritance**: multiple children share one parent (`OpenAIClient(LLM)`, `LocalClient(LLM)`).\n- **Multiple inheritance**: one child extends multiple parents; Python uses **MRO (Method Resolution Order)** (C3 linearization) to decide which parent method runs first. Always inspect with `ClassName.mro()`.',
        code: {
          title: 'Inheritance and MRO in Python',
          language: 'python',
          code: `class BaseClient:
    def __init__(self, model: str):
        self.model = model

    def describe(self) -> str:
        return f"Client({self.model})"

class LoggingMixin:
    def log(self, msg: str) -> None:
        print(f"[LOG] {msg}")

class ChatClient(LoggingMixin, BaseClient):
    def generate(self, prompt: str) -> str:
        self.log(f"Calling {self.model}")
        return f"Reply from {self.model}: {prompt}"

client = ChatClient("gpt-4o-mini")
print(client.describe())
print(client.generate("Hello"))
print([cls.__name__ for cls in ChatClient.mro()])`,
          output: `Client(gpt-4o-mini)\n[LOG] Calling gpt-4o-mini\nReply from gpt-4o-mini: Hello\n['ChatClient', 'LoggingMixin', 'BaseClient', 'object']`,
          explanation: '`ChatClient` inherits `describe()` from `BaseClient` and `log()` from `LoggingMixin`. `mro()` shows the exact lookup order Python follows.',
        },
      },
      {
        title: '2. Polymorphism (Method Overriding & Duck Typing)',
        body:
          'Polymorphism means **the same method name behaves differently depending on the object**.\n\n- **Method overriding**: a subclass redefines a parent method with its own implementation.\n- **Duck typing**: Python doesn\'t require a shared base class—if an object has `.embed(text)`, callers can use it ("if it walks like a duck and quacks like a duck").\n- This keeps orchestration code decoupled from specific model providers.',
        code: {
          title: 'Polymorphic calls across different embedders',
          language: 'python',
          code: `class LocalEmbedder:
    def embed(self, text: str) -> list[float]:
        return [float(len(text)), float(text.count(" "))]

class MockAPIEmbedder:
    def embed(self, text: str) -> list[float]:
        return [0.12, 0.85, float(len(text.split()))]

def index_document(embedder, text: str) -> list[float]:
    return embedder.embed(text)  # same call for any embedder

print("Local:", index_document(LocalEmbedder(), "hello python"))
print("API:  ", index_document(MockAPIEmbedder(), "hello python"))`,
          output: `Local: [12.0, 1.0]\nAPI:   [0.12, 0.85, 2.0]`,
          explanation: '`index_document()` never checks `isinstance()`. Any object implementing `.embed(text)` plugs straight in.',
        },
      },
      {
        title: '3. Abstraction (Abstract Base Classes)',
        body:
          'Abstraction defines **what** an object must do without exposing **how** it does it.\n\n- Use `from abc import ABC, abstractmethod` to define an explicit contract.\n- You **cannot instantiate** an abstract class directly—Python raises `TypeError` until a subclass implements every `@abstractmethod`.\n- This catches missing methods early during development instead of crashing halfway through a production request.',
        code: {
          title: 'Defining an abstract contract with ABC',
          language: 'python',
          code: `from abc import ABC, abstractmethod

class TextEmbedder(ABC):
    @abstractmethod
    def embed(self, text: str) -> list[float]:
        """Return a numeric vector for the given text."""

class TinyEmbedder(TextEmbedder):
    def embed(self, text: str) -> list[float]:
        return [float(len(text)), float(text.lower().count("a"))]

embedder = TinyEmbedder()
print(embedder.embed("RAG pipeline"))

# Uncommenting below raises TypeError: Can't instantiate abstract class
# bad = TextEmbedder()`,
          output: `[12.0, 1.0]`,
          explanation: '`TextEmbedder` enforces the `.embed()` contract so every provider implementation exposes the exact same interface.',
        },
      },
      {
        title: '4. Encapsulation (Protecting State with @property)',
        body:
          'Encapsulation hides internal state and forces updates to go through **controlled methods or properties** so invalid states are impossible.\n\n- A single leading underscore (`_temperature`) signals "internal use by convention"—Python does not strictly block access.\n- A double leading underscore (`__secret`) triggers **name mangling** (`_ClassName__secret`) to avoid accidental subclass collisions, not true security.\n- `@property` and `@<name>.setter` let callers read/write attributes naturally while running validation logic behind the scenes.',
        code: {
          title: 'Validating state with @property',
          language: 'python',
          code: `class ModelConfig:
    def __init__(self, temperature: float = 0.7):
        self.temperature = temperature  # triggers setter validation

    @property
    def temperature(self) -> float:
        return self._temperature

    @temperature.setter
    def temperature(self, value: float) -> None:
        if not 0.0 <= value <= 2.0:
            raise ValueError("temperature must be between 0.0 and 2.0")
        self._temperature = value

cfg = ModelConfig(0.5)
print("Valid:", cfg.temperature)
cfg.temperature = 1.2
print("Updated:", cfg.temperature)

try:
    cfg.temperature = 5.0
except ValueError as e:
    print("Blocked:", e)`,
          output: `Valid: 0.5\nUpdated: 1.2\nBlocked: temperature must be between 0.0 and 2.0`,
          explanation: 'Using `@property` validates both initial construction and later mutations without changing how callers access `cfg.temperature`.',
        },
      },
      {
        title: '5. Composition vs Inheritance ("has-a" vs "is-a")',
        body:
          'A core senior-engineering rule: **prefer composition over inheritance** when a class simply *uses* another component.\n\n- Use **inheritance** only for a genuine *"is-a"* relationship (`StreamingLLM` *is an* `LLM`).\n- Use **composition** for *"has-a"* relationships (`RAGPipeline` *has a* `Retriever` and *has a* `Generator`).\n- Composition makes components easier to test, swap, and mock independently.',
        code: {
          title: 'Composition in a RAG pipeline',
          language: 'python',
          code: `class SimpleRetriever:
    def fetch(self, query: str) -> list[str]:
        return [f"Doc matching '{query}'"]

class RAGPipeline:
    def __init__(self, retriever):
        self.retriever = retriever  # has-a relationship

    def answer(self, query: str) -> str:
        docs = self.retriever.fetch(query)
        return f"Context: {docs[0]} -> Answer for {query}"

pipeline = RAGPipeline(SimpleRetriever())
print(pipeline.answer("MRO"))`,
          output: `Context: Doc matching 'MRO' -> Answer for MRO`,
          explanation: 'Instead of inheriting from `SimpleRetriever`, `RAGPipeline` holds a retriever instance, making it trivial to swap in a vector DB later.',
        },
      },
    ],
    useCases: [
      'Building interchangeable provider adapters (e.g., OpenAI, Anthropic, local Ollama) behind one abstract interface.',
      'Wrapping model configs, rate-limiters, or token counters where internal invariants must be validated.',
      'Writing clean unit tests by passing fake/mock implementations through polymorphism and composition.',
    ],
    pitfalls: [
      'Deep inheritance chains (3+ levels) make method lookup and debugging confusing—flatten with composition.',
      'Assuming `_var` or `__var` gives true privacy; Python treats encapsulation as a convention and design contract.',
      'Forgetting that mutable class attributes (e.g., `history = []` outside `__init__`) are shared across every instance.',
      'Overusing multiple inheritance without checking `ClassName.mro()`, leading to surprising parent method resolution.',
    ],
    practice: [
      'Create an abstract `DocumentLoader` base class with a `load(path)` method and two subclasses (`TextLoader` and `CSVLoader`).',
      'Add a `@property` for `max_tokens` that rejects zero or negative values with `ValueError`.',
      'Write a `Pipeline` class that composes a loader and a chunker, and verify you can swap loaders without modifying `Pipeline`.',
    ],
  },
  {
    match: /data types|type conversion/,
    overview:
      'In programming, **data types** specify what kind of value a variable holds and which operations are valid on it. Because everything in Python is an object, data types are actually **classes**, and variables are **instances (objects)** of those classes. Use `type(x)` to inspect a value\'s exact class and `isinstance(x, cls)` to check if it belongs to a type family.',
    summaryTable: {
      headers: ['Category', 'Python Classes', 'Mutable?', 'Ordered?', 'What It Holds'],
      rows: [
        ['Numeric', '`int`, `float`, `complex`', 'No', '—', 'Whole numbers, decimals, complex numbers'],
        ['String', '`str`', 'No', 'Yes', 'Sequence of Unicode characters (text)'],
        ['Sequence', '`list`, `tuple`, `range`', '`list`: Yes / `tuple`, `range`: No', 'Yes', 'Ordered collection of items'],
        ['Mapping', '`dict`', 'Yes', 'Yes (3.7+)', 'Key-value pairs with unique hashable keys'],
        ['Set', '`set`, `frozenset`', '`set`: Yes / `frozenset`: No', 'No', 'Collection of unique items'],
        ['Boolean / None', '`bool`, `NoneType`', 'No', '—', '`True`/`False` flags or absence of value (`None`)'],
      ],
    },
    subtopics: [
      {
        title: '1. Numeric Data Types (int, float, complex)',
        body:
          'Numeric types store mathematical values:\n\n- **`int`**: signed whole numbers of unlimited precision (`5`, `-42`, `1_000_000`).\n- **`float`**: decimal / floating-point numbers accurate to ~15–17 decimal digits (`2.0`, `0.75`, `1e-4`).\n- **`complex`**: numbers with real and imaginary parts written with `j` (`1 + 2j`).\n- All numeric types are **immutable**: arithmetic creates a new object rather than changing the old one.',
        code: {
          title: 'Inspecting numeric types with type()',
          language: 'python',
          code: `num1 = 5
num2 = 2.0
num3 = 1 + 2j

print(num1, "is of type", type(num1))
print(num2, "is of type", type(num2))
print(num3, "is of type", type(num3))`,
          output: `5 is of type <class 'int'>\n2.0 is of type <class 'float'>\n(1+2j) is of type <class 'complex'>`,
          explanation: '`type()` prints the exact class name for each number. Even `2.0` is a `float` because of the decimal point.',
        },
      },
      {
        title: '2. String Data Type (str)',
        body:
          'A **string** is an ordered, **immutable** sequence of characters enclosed in single quotes (`\'...\'`), double quotes (`"..."`), or triple quotes (`"""..."""`) for multi-line text.\n\n- Supports indexing (`s[0]`), negative indexing (`s[-1]`), and slicing (`s[0:6]`).\n- Because strings are immutable, methods like `.upper()` or `.strip()` return a **new** string.',
        code: {
          title: 'Working with strings and f-strings',
          language: 'python',
          code: `name = 'Python'
message = f"Welcome to {name} for AI"

print(name, type(name))
print(name[0], name[-1])
print(message.upper())`,
          output: `Python <class 'str'>\nP n\nWELCOME TO PYTHON FOR AI`,
          explanation: 'Strings support zero-based indexing and f-string interpolation, which is the cleanest way to format prompts and logs.',
        },
      },
      {
        title: '3. List Data Type (list)',
        body:
          'A **list** is an ordered, **mutable** collection enclosed in square brackets `[ ]`. Items can be of the same or mixed types and duplicates are allowed.\n\n- Access items by index starting at `0`.\n- Modify in place using `.append()`, `.extend()`, `.pop()`, or index assignment.',
        code: {
          title: 'Creating, accessing, and modifying a list',
          language: 'python',
          code: `languages = ["Swift", "Java", "Python"]
print("First:", languages[0])
print("Last:", languages[-1])

languages.append("TypeScript")
print("Updated:", languages)`,
          output: `First: Swift\nLast: Python\nUpdated: ['Swift', 'Java', 'Python', 'TypeScript']`,
          explanation: '`languages[0]` retrieves the first element (`Swift`), and `.append()` mutates the list in place.',
        },
      },
      {
        title: '4. Tuple Data Type (tuple)',
        body:
          'A **tuple** is an ordered sequence like a list, enclosed in parentheses `( )`, **except it is immutable**—once created, items cannot be added, removed, or reassigned.\n\n- Great for fixed records (coordinates, `(model, version)` pairs, returning multiple values from a function).\n- Because they are immutable, tuples containing immutable elements can be used as **dictionary keys** or inside **sets**.',
        code: {
          title: 'Creating and unpacking a tuple',
          language: 'python',
          code: `product = ("Microsoft", "Xbox", 499.99)
brand, item, price = product  # tuple unpacking

print(product[0], "|", product[2])
print(f"{brand} {item} costs \${price}")`,
          output: `Microsoft | 499.99\nMicrosoft Xbox costs \$499.99`,
          explanation: 'Tuple unpacking assigns each element to a named variable cleanly in a single line.',
        },
      },
      {
        title: '5. Set Data Type (set & frozenset)',
        body:
          'A **set** is an **unordered** collection of **unique** items enclosed in curly braces `{ }`. Duplicate values are automatically removed.\n\n- Supports very fast O(1) average membership checks (`x in my_set`) and math operations (`|`, `&`, `-`).\n- Because sets are unordered, **indexing (`s[0]`) raises a `TypeError`**.\n- Use `frozenset([...])` when you need an immutable set.',
        code: {
          title: 'Deduplicating items and fast membership checks',
          language: 'python',
          code: `student_id = {112, 114, 116, 114, 118, 115}
print(student_id)
print(type(student_id))
print("114 exists:", 114 in student_id)`,
          output: `{112, 114, 115, 116, 118}\n<class 'set'>\n114 exists: True`,
          explanation: 'Notice that the duplicate `114` was automatically removed when creating the set.',
        },
      },
      {
        title: '6. Dictionary Data Type (dict)',
        body:
          'A **dictionary** stores data in **key-value pairs** `{key: value}`.\n\n- Keys must be **unique and hashable** (strings, numbers, tuples).\n- Look up values by key using `d[key]` (raises `KeyError` if missing) or safely with `d.get(key, default)`.\n- In Python 3.7+, dictionaries preserve insertion order.',
        code: {
          title: 'Creating and safely accessing a dictionary',
          language: 'python',
          code: `capital_city = {"Nepal": "Kathmandu", "Italy": "Rome", "England": "London"}
print("Nepal:", capital_city["Nepal"])
print("Missing safe:", capital_city.get("France", "Unknown"))

config = {"model": "gpt-4o-mini", "retries": 3}
print("Model:", config["model"])`,
          output: `Nepal: Kathmandu\nMissing safe: Unknown\nModel: gpt-4o-mini`,
          explanation: 'Always retrieve values using **keys** (never values). Prefer `.get()` when a key might not exist in an API response.',
        },
      },
      {
        title: '7. Boolean, None & Type Conversion',
        body:
          'In real applications (especially APIs & JSON), data often arrives as text like `"12"` and must be **explicitly converted** before math or comparisons:\n\n- **Implicit conversion**: Python automatically converts `int + float` to `float` to avoid losing precision.\n- **Explicit conversion (casting)**: use `int()`, `float()`, `str()`, `bool()`, `list()`, `set()`.\n- **`None`**: represents the intentional absence of a value. Always check with `is None`, not `== None`.',
        code: {
          title: 'Explicit conversion and safe validation',
          language: 'python',
          code: `raw_retries = "3"
retries = int(raw_retries)
print("Retries:", retries, type(retries))

raw_temp = "0.7"
temp = float(raw_temp)
print("Temp:", temp, type(temp))

# Truthiness vs None
for val in [0, False, "", None, "ok"]:
    print(f"{val!r:6} -> bool={bool(val)!s:5}, is_none={val is None}")`,
          output: `Retries: 3 <class 'int'>\nTemp: 0.7 <class 'float'>\n0      -> bool=False, is_none=False\nFalse  -> bool=False, is_none=False\n''     -> bool=False, is_none=False\nNone   -> bool=False, is_none=True\n'ok'   -> bool=True,  is_none=False`,
          explanation: 'Notice that `0`, `False`, `""`, and `None` are all falsy, yet only `None` passes `val is None`.',
        },
      },
    ],
    useCases: [
      'JSON payloads from LLM APIs deserialize directly into nested `dict` and `list` structures.',
      'Use `set` to deduplicate document IDs, tags, or URLs before embedding/indexing.',
      'Use `tuple` for fixed configuration pairs or dictionary cache keys `(tenant_id, doc_id)`.',
      'Always cast and validate external strings (`int()`, `float()`) at API boundaries before running logic.',
    ],
    pitfalls: [
      'Calling `int("abc")` or `int("3.5")` raises `ValueError`—validate external inputs inside `try/except`.',
      'Lists and dicts are **mutable references**: `b = a` does NOT make a copy; mutating `b` mutates `a`.',
      'Using `{}` creates an empty **dict**, NOT an empty set—always use `set()` for an empty set.',
      'Treating `0` or `""` as missing when you actually meant `if value is None:`.',
    ],
    practice: [
      'Create one variable of each core type (`int`, `float`, `str`, `list`, `tuple`, `set`, `dict`, `bool`, `None`) and print `type(x)` for each.',
      'Convert `"42"` to `int` and handle an invalid input like `"42x"` safely using `try/except ValueError`.',
      'Given a list of tags with duplicates `["rag", "llm", "rag", "eval"]`, deduplicate it using a `set` and check membership.',
    ],
  },
  {
    match: /comparison operators/,
    overview:
      'Comparison operators evaluate relationships between values and return a boolean (`True` or `False`). Python adds three features engineers love: **chained comparisons** (`0 <= score <= 1`), **membership checks** (`in` / `not in`), and **identity checks** (`is` / `is not`).',
    summaryTable: {
      headers: ['Operator', 'Meaning', 'Example', 'Result'],
      rows: [
        ['`==` / `!=`', 'Value equality / inequality', `5 == 5.0`, '`True`'],
        ['`<`, `<=`, `>`, `>=`', 'Ordering comparison', `0 <= 0.8 <= 1`, '`True`'],
        ['`and`, `or`, `not`', 'Logical combination (short-circuits)', '`True and False`', '`False`'],
        ['`in` / `not in`', 'Membership in collection/string', `"'rag' in ['rag','llm']"`, '`True`'],
        ['`is` / `is not`', 'Same object in memory (use for `None`)', '`x is None`', '`True` if `x` is `None`'],
      ],
    },
    subtopics: [
      {
        title: '1. Value Comparisons & Chaining',
        body:
          'Unlike C or JavaScript, Python lets you **chain comparisons** naturally without repeating the variable name. `0 <= score <= 1` evaluates `score` once and checks both bounds cleanly.',
        code: {
          title: 'Threshold checks with chained comparisons',
          language: 'python',
          code: `score = 0.82
min_threshold = 0.70

print("In valid range:", 0.0 <= score <= 1.0)
print("Passes threshold:", score >= min_threshold)
print("Exact float check:", abs((0.1 + 0.2) - 0.3) < 1e-9)`,
          output: `In valid range: True\nPasses threshold: True\nExact float check: True`,
          explanation: 'Floating-point math can produce `0.30000000000000004`, so prefer `abs(a - b) < 1e-9` or `math.isclose()` for float equality.',
        },
      },
      {
        title: '2. Equality (==) vs Identity (is)',
        body:
          '- **`==`** asks: *"Do these two objects have the same value?"*\n- **`is`** asks: *"Are these two variables pointing to the exact same object in memory?"*\n- Use `is` **only** for singletons like `None` (`if value is None:`). Never use `is` to compare strings or numbers.',
        code: {
          title: 'Difference between == and is',
          language: 'python',
          code: `a = [1, 2, 3]
b = [1, 2, 3]
c = a

print("a == b:", a == b)
print("a is b:", a is b)
print("a is c:", a is c)

user_note = None
print("user_note is None:", user_note is None)`,
          output: `a == b: True\na is b: False\na is c: True\nuser_note is None: True`,
          explanation: '`a` and `b` hold equal elements (`==`), but live at different memory addresses (`is` is `False`).',
        },
      },
      {
        title: '3. Logical Operators & Membership (and, or, in)',
        body:
          'Python\'s `and` and `or` **short-circuit**: they stop evaluating as soon as the outcome is guaranteed. Combining them with `in` makes authorization and input validation concise and safe.',
        code: {
          title: 'Safe guard with short-circuiting and membership',
          language: 'python',
          code: `allowed_roles = {"admin", "editor"}
role = "editor"
token = "abc"

can_publish = (token is not None) and (role in allowed_roles)
print("Can publish:", can_publish)

items = []
# Short-circuits: items[0] is never evaluated when list is empty
has_first = len(items) > 0 and items[0] == "ok"
print("Has first:", has_first)`,
          output: `Can publish: True\nHas first: False`,
          explanation: 'Because `len(items) > 0` is `False`, Python skips `items[0]` and avoids an `IndexError`.',
        },
      },
    ],
    useCases: [
      'Validating numeric confidence scores, token limits, and timeout bounds.',
      'Checking optional API fields cleanly with `if field is None:`.',
      'Enforcing allowlists for roles, tool names, or file extensions using `role in allowed_roles`.',
    ],
    pitfalls: [
      'Using `is` instead of `==` for strings or integers (may appear to work for small cached values, then fail in production).',
      'Using `==` directly on computed floats (`0.1 + 0.2 == 0.3` is `False`).',
      'Forgetting operator precedence: wrap complex `and`/`or` combinations in parentheses.',
    ],
    practice: [
      'Write a function `is_valid_score(x)` returning `True` only when `x` is not `None` and `0.0 <= x <= 1.0`.',
      'Check why `[1, 2] == [1, 2]` is `True` while `[1, 2] is [1, 2]` is `False`.',
    ],
  },
  {
    match: /functions, parameters|functions and parameters|return values/,
    overview:
      'A **function** gives a reusable block of logic a clear name, explicit inputs (parameters), and an output (`return` value). Small, single-purpose functions are the foundation of testable, readable AI applications.',
    summaryTable: {
      headers: ['Feature', 'Syntax', 'Purpose'],
      rows: [
        ['Positional arg', '`def f(a, b):`', 'Passed by order: `f(1, 2)`'],
        ['Default value', '`def f(a, retries=3):`', 'Optional argument with fallback'],
        ['Keyword-only', '`def f(a, *, timeout=10):`', 'Forces caller to write `timeout=10` explicitly'],
        ['Type hints', '`def f(text: str) -> str:`', 'Documents expected types for editors/linters'],
      ],
    },
    subtopics: [
      {
        title: '1. Defining Functions, Parameters & Return Values',
        body:
          'Define a function with `def`. Always **return** values instead of only calling `print()`, because returned values can be passed into other functions, stored, and unit-tested. Add a short **docstring** explaining what the function expects and returns.',
        code: {
          title: 'Clean pure function with type hints and docstring',
          language: 'python',
          code: `def normalize_query(text: str) -> str:
    """Strip outer whitespace and collapse inner spaces to lowercase."""
    return " ".join(text.strip().lower().split())

cleaned = normalize_query("  What IS   RAG?  ")
print(cleaned)`,
          output: `what is rag?`,
          explanation: 'A pure function always gives the same output for the same input and touches no global state.',
        },
      },
      {
        title: '2. Default Arguments & Keyword-Only Parameters',
        body:
          'Defaults let callers omit common options, while adding `*` in the signature makes options after it **keyword-only**—preventing bugs where callers accidentally swap two boolean or numeric flags.',
        code: {
          title: 'Safe default and keyword-only parameters',
          language: 'python',
          code: `def call_model(prompt: str, *, temperature: float = 0.0, max_tokens: int = 256) -> dict:
    return {"prompt": prompt, "temp": temperature, "max_tokens": max_tokens}

print(call_model("Summarize this"))
print(call_model("Brainstorm ideas", temperature=0.8, max_tokens=512))`,
          output: `{'prompt': 'Summarize this', 'temp': 0.0, 'max_tokens': 256}\n{'prompt': 'Brainstorm ideas', 'temp': 0.8, 'max_tokens': 512}`,
          explanation: 'Callers cannot accidentally write `call_model("hi", 512, 0.8)`—Python forces explicit keyword names.',
        },
      },
      {
        title: '3. Avoiding the Mutable Default Argument Trap',
        body:
          'Python evaluates default parameter values **once when the function is defined**, not on every call. Never write `def add_item(x, items=[])`—every call shares that same list! Always default to `None` and create a fresh list inside.',
        code: {
          title: 'Safe mutable default pattern using None',
          language: 'python',
          code: `def add_tag(tag: str, tags: list[str] | None = None) -> list[str]:
    if tags is None:
        tags = []
    tags.append(tag)
    return tags

print(add_tag("python"))
print(add_tag("ai"))`,
          output: `['python']\n['ai']`,
          explanation: 'Each call without `tags` gets its own brand-new list instead of accumulating items from earlier calls.',
        },
      },
    ],
    useCases: [
      'Isolating prompt formatting, query normalization, response parsing, and score calculations.',
      'Making API clients readable with keyword-only `timeout=` and `retries=` flags.',
      'Writing small, pure helper functions that are trivial to unit-test with `pytest`.',
    ],
    pitfalls: [
      'Using mutable defaults like `items=[]` or `cache={}`—always use `None`.',
      'Printing inside a function instead of returning the result (breaks composition).',
      'Thinking type hints enforce validation at runtime—they do NOT (use Pydantic or explicit checks for runtime safety).',
    ],
    practice: [
      'Write `chunk_text(text: str, *, size: int = 100) -> list[str]` that splits text into fixed-size chunks.',
      'Test it with an empty string, a short string, and a multi-chunk string.',
    ],
  },
  {
    match: /loops:/,
    overview:
      'Loops let you repeat work over collections or until a condition changes. Python provides **`for` loops** (for iterating over any iterable) and **`while` loops** (for repeating while a condition holds), plus helpers like `enumerate()` and `zip()`.',
    summaryTable: {
      headers: ['Construct', 'Best Used For', 'Key Control'],
      rows: [
        ['`for x in items:`', 'Processing known collections, files, ranges', '`break` / `continue`'],
        ['`enumerate(items)`', 'When you need both index and value', 'Optional `start=1`'],
        ['`zip(a, b)`', 'Walking two or more sequences together', 'Stops at shortest sequence'],
        ['`while condition:`', 'Retries, polling, cursor pagination', 'Must update state to stop!'],
      ],
    },
    subtopics: [
      {
        title: '1. for Loops, enumerate() & zip()',
        body:
          'Iterate directly over items instead of manually indexing with `range(len(items))`. Use **`enumerate()`** when you need a position counter and **`zip()`** to pair parallel lists.',
        code: {
          title: 'Clean iteration with enumerate and zip',
          language: 'python',
          code: `docs = ["Intro to RAG", "Chunking Guide", "Eval Metrics"]
scores = [0.91, 0.84, 0.77]

for rank, (doc, score) in enumerate(zip(docs, scores), start=1):
    print(f"#{rank}: {doc} (score={score:.2f})")`,
          output: `#1: Intro to RAG (score=0.91)\n#2: Chunking Guide (score=0.84)\n#3: Eval Metrics (score=0.77)`,
          explanation: '`zip()` pairs each doc with its score, and `enumerate(..., start=1)` provides 1-based ranking cleanly.',
        },
      },
      {
        title: '2. while Loops, break & continue',
        body:
          '- **`while`** keeps running as long as its condition is `True`—perfect for retry loops or polling.\n- **`break`** exits the nearest enclosing loop immediately.\n- **`continue`** skips the rest of the current iteration and jumps to the next one.',
        code: {
          title: 'Retry loop with bounded attempts',
          language: 'python',
          code: `attempt = 0
max_attempts = 3
statuses = [500, 503, 200]

while attempt < max_attempts:
    status = statuses[attempt]
    attempt += 1
    if status != 200:
        print(f"Attempt {attempt} failed ({status}), retrying...")
        continue
    print(f"Attempt {attempt} succeeded!")
    break`,
          output: `Attempt 1 failed (500), retrying...\nAttempt 2 failed (503), retrying...\nAttempt 3 succeeded!`,
          explanation: 'Always increment the counter *before* `continue` to prevent an accidental infinite loop.',
        },
      },
      {
        title: '3. List Comprehensions (Pythonic Loops)',
        body:
          'When a `for` loop simply transforms or filters a list, a **list comprehension** expresses the same logic in one clear line.',
        code: {
          title: 'Filtering and transforming with a comprehension',
          language: 'python',
          code: `results = [
    {"id": "d1", "score": 0.9},
    {"id": "d2", "score": 0.4},
    {"id": "d3", "score": 0.8},
]
strong_ids = [r["id"] for r in results if r["score"] >= 0.7]
print(strong_ids)`,
          output: `['d1', 'd3']`,
          explanation: 'Comprehensions keep simple filter+map pipelines concise without losing readability.',
        },
      },
    ],
    useCases: [
      'Paginating through API cursors or database query batches.',
      'Processing retrieved documents, log lines, or evaluation datasets.',
      'Implementing bounded retry loops with backoff.',
    ],
    pitfalls: [
      'Infinite `while` loops when the condition variable is never updated (or updated after `continue`).',
      'Nested loops over two huge lists causing O(n²) slowdowns—use a `dict` or `set` lookup instead.',
      'Modifying a list (removing elements) while iterating directly over it.',
    ],
    practice: [
      'Loop over a list of records, skip any with `score is None`, and stop once you collect 2 valid items.',
      'Rewrite a simple `for` loop that squares even numbers into a list comprehension.',
    ],
  },
  {
    match: /conditional and control-flow statements/,
    overview:
      'Control-flow statements decide **which code path executes** based on data or program state. Python uses indentation (4 spaces) to define blocks and offers `if / elif / else`, structural pattern matching (`match / case`, Python 3.10+), early `return`, and `raise`.',
    subtopics: [
      {
        title: '1. if / elif / else & Early Returns',
        body:
          'Deeply nested `if` statements are hard to read. Prefer **guard clauses** (early `return`) to handle invalid or edge cases first, leaving the main happy path flat and readable.',
        code: {
          title: 'Guard clauses in a request handler',
          language: 'python',
          code: `def route_query(query: str | None) -> str:
    if query is None or not query.strip():
        return "400: query is required"
    if len(query) > 200:
        return "413: query too long"
    return f"200: processing '{query.strip()}'"

print(route_query(""))
print(route_query("Explain embeddings"))`,
          output: `400: query is required\n200: processing 'Explain embeddings'`,
          explanation: 'Checking failures early eliminates nested `else` blocks and makes every exit path obvious.',
        },
      },
      {
        title: '2. Structural Pattern Matching (match / case)',
        body:
          'Added in Python 3.10, `match / case` is cleaner than long `if/elif` chains when dispatching on **values or dictionary shapes** (like tool calls or API events).',
        code: {
          title: 'Dispatching API events with match / case',
          language: 'python',
          code: `def handle_event(event: dict) -> str:
    match event:
        case {"type": "token", "text": t}:
            return f"stream: {t}"
        case {"type": "done", "tokens": n}:
            return f"finished ({n} tokens)"
        case _:
            return "ignored unknown event"

print(handle_event({"type": "token", "text": "Hello"}))
print(handle_event({"type": "done", "tokens": 42}))
print(handle_event({"type": "ping"}))`,
          output: `stream: Hello\nfinished (42 tokens)\nignored unknown event`,
          explanation: '`match / case` checks keys and binds variables (`t`, `n`) in one readable pattern. The wildcard `_` handles unmatched cases.',
        },
      },
    ],
    useCases: [
      'Validating incoming API requests and routing between models or fallback paths.',
      'Handling different streaming event shapes cleanly with `match / case`.',
      'Keeping business rules explicit and testable across branches.',
    ],
    pitfalls: [
      'Checking `if value:` instead of `if value is not None:`, which accidentally rejects valid `0` or `False`.',
      'Ordering overlapping `elif` conditions from broad to narrow, making later branches unreachable.',
    ],
    practice: [
      'Write a `classify_status(code: int) -> str` using `match / case` or `if/elif` for 2xx, 4xx, 5xx, and unknown codes.',
    ],
  },
  {
    match: /files, dictionaries|filesystem paths/,
    overview:
      'Real programs persist data in **files**, navigate directories portably using **`pathlib.Path`**, and represent structured records in **dictionaries**. Always use a `with` context manager so Python automatically closes files even if an error happens.',
    subtopics: [
      {
        title: '1. Portable Paths with pathlib.Path',
        body:
          'Never concatenate file paths with string `+` or hardcoded `\\` / `/`. `pathlib.Path` works identically across Windows, macOS, and Linux and gives clean properties like `.exists()`, `.suffix`, `.parent`, and `.name`.',
        code: {
          title: 'Building and inspecting paths portably',
          language: 'python',
          code: `from pathlib import Path

data_dir = Path("data")
csv_path = data_dir / "events.csv"

print("Path:", csv_path)
print("Name:", csv_path.name)
print("Suffix:", csv_path.suffix)
print("Exists:", csv_path.exists())`,
          output: `Path: data/events.csv  # (data\\events.csv on Windows)\nName: events.csv\nSuffix: .csv\nExists: False`,
          explanation: 'The `/` operator joins path segments cleanly for whichever OS your code runs on.',
        },
      },
      {
        title: '2. Safe Reading & Writing with Context Managers',
        body:
          'Always specify `encoding="utf-8"` when reading or writing text files so non-ASCII characters never break on Windows defaults. Using `with open(...)` guarantees the file handle closes even if an exception occurs.',
        code: {
          title: 'Reading and writing JSON records safely',
          language: 'python',
          code: `import json
from pathlib import Path

record = {"model": "gpt-4o-mini", "tokens": 128}
encoded = json.dumps(record, indent=2)
decoded = json.loads(encoded)

print("JSON string:\n" + encoded)
print("Loaded model:", decoded.get("model"))`,
          output: `JSON string:\n{\n  "model": "gpt-4o-mini",\n  "tokens": 128\n}\nLoaded model: gpt-4o-mini`,
          explanation: 'Combine `path.write_text(json.dumps(data), encoding="utf-8")` and `json.loads(path.read_text(encoding="utf-8"))` for clean config/state persistence.',
        },
      },
    ],
    useCases: [
      'Loading prompts, evaluation JSONL datasets, CSV exports, and app configs.',
      'Streaming large log or dataset files line-by-line without exhausting RAM.',
    ],
    pitfalls: [
      'Forgetting `encoding="utf-8"` on Windows (causes `UnicodeDecodeError` on emojis/accents).',
      'Trusting relative paths when a script may be run from a different working directory.',
      'Accepting unsanitized user filenames (path traversal risk: `../../secret.env`).',
    ],
    practice: [
      'Write a function that safely reads a JSON file with `pathlib.Path`, returns `{}` if missing, and prints its keys.',
    ],
  },
  {
    match: /\*args|\*\*kwargs/,
    overview:
      '`*args` and `**kwargs` let a function accept a **variable number of arguments**. Inside a signature they *pack* extra arguments; at a call site the same `*` and `**` operators *unpack* sequences and dictionaries into arguments.',
    subtopics: [
      {
        title: '1. Collecting Extra Arguments (*args & **kwargs)',
        body:
          '- **`*args`** gathers extra **positional** arguments into a `tuple`.\n- **`**kwargs`** gathers extra **keyword** arguments into a `dict`.\n- Standard parameter order: `(positional, *args, keyword_only, **kwargs)`.',
        code: {
          title: 'Inspecting *args and **kwargs',
          language: 'python',
          code: `def log_event(event: str, *tags, **metadata) -> None:
    print("event:", event)
    print("tags tuple:", tags)
    print("metadata dict:", metadata)

log_event("llm_call", "prod", "rag", model="gpt-4o-mini", latency_ms=210)`,
          output: `event: llm_call\ntags tuple: ('prod', 'rag')\nmetadata dict: {'model': 'gpt-4o-mini', 'latency_ms': 210}`,
          explanation: 'The names `args` and `kwargs` are conventions—the `*` and `**` stars are what matter.',
        },
      },
      {
        title: '2. Unpacking at the Call Site',
        body:
          'You can pass a list as positional arguments with `*my_list` or a configuration dictionary as keyword arguments with `**settings`.',
        code: {
          title: 'Unpacking a config dict into a function call',
          language: 'python',
          code: `def build_prompt(system: str, user: str, temperature: float = 0.0) -> str:
    return f"[{system}] ({temperature}) {user}"

settings = {"system": "You are concise", "user": "Hi!", "temperature": 0.2}
print(build_prompt(**settings))`,
          output: `[You are concise] (0.2) Hi!`,
          explanation: '`**settings` maps each dictionary key directly to the matching parameter name.',
        },
      },
    ],
    useCases: [
      'Writing decorators and wrapper functions that forward arbitrary arguments to the wrapped function.',
      'Building thin adapter functions around SDK clients without duplicating 20 optional parameters.',
    ],
    pitfalls: [
      'Overusing `**kwargs` on normal functions hides required inputs and silently ignores typos.',
      'Passing a dict with an unexpected key via `**settings` raises `TypeError`.',
    ],
    practice: [
      'Write a wrapper `run_with_log(fn, *args, **kwargs)` that prints the function name, runs `fn(*args, **kwargs)`, and returns its result.',
    ],
  },
  {
    match: /lambda functions/,
    overview:
      'A **lambda** is a tiny anonymous function restricted to a **single expression**. It automatically returns the result of that expression without a `return` keyword. Use it for short inline callbacks like sort keys—switch to `def` whenever logic needs a name, multiple lines, or a docstring.',
    subtopics: [
      {
        title: '1. Syntax & Sorting with key=lambda',
        body:
          'Syntax: `lambda parameters: expression`. The most common real-world use is passing a `key=` function to `sorted()`, `min()`, or `max()`.',
        code: {
          title: 'Sorting search results by score descending',
          language: 'python',
          code: `results = [
    {"title": "Doc A", "score": 0.62},
    {"title": "Doc B", "score": 0.94},
    {"title": "Doc C", "score": 0.78},
]

ranked = sorted(results, key=lambda item: item["score"], reverse=True)
print([r["title"] for r in ranked])`,
          output: `['Doc B', 'Doc C', 'Doc A']`,
          explanation: 'For each dictionary, the lambda extracts `item["score"]`, and `sorted()` orders by those scores.',
        },
      },
    ],
    useCases: [
      'Short `key=` functions for `sorted()`, `min()`, and `max()`.',
      'Tiny one-line transformations in `map()` or `filter()`.',
    ],
    pitfalls: [
      'Writing complex nested ternary logic inside a lambda—use a named `def` instead.',
      'Lambdas cannot contain statements (`return`, `if:` blocks, assignments) or docstrings.',
    ],
    practice: [
      'Sort a list of tuples `[("a", 3), ("b", 1), ("c", 2)]` by the second element using `key=lambda`.',
    ],
  },
  {
    match: /map\(\)/,
    overview:
      '`map(function, iterable)` applies a function to every element of an iterable and returns a **lazy iterator** (values are computed one at a time on demand, saving memory).',
    subtopics: [
      {
        title: '1. Transforming Values Lazily with map()',
        body:
          'Pass an existing function (no parentheses!) such as `float` or `str.strip` to `map()`. Wrap with `list()` only when you need to materialize all results.',
        code: {
          title: 'Parsing numeric strings with map()',
          language: 'python',
          code: `raw_scores = ["0.91", "0.75", "0.88"]
scores = list(map(float, raw_scores))
print("Parsed:", scores)

# Equivalent comprehension:
print("Comp:  ", [float(x) for x in raw_scores])`,
          output: `Parsed: [0.91, 0.75, 0.88]\nComp:   [0.91, 0.75, 0.88]`,
          explanation: '`map(float, raw_scores)` is concise when you already have a named function.',
        },
      },
    ],
    useCases: [
      'Applying an existing conversion function across a large stream without allocating a second list.',
    ],
    pitfalls: [
      'A `map` iterator is **exhausted after one pass**—iterating a second time yields nothing.',
      'Mixing `map` + complex `lambda` is harder to read than a list comprehension.',
    ],
    practice: [
      'Use `map(str.strip, ["  a ", " b  ", "c"])` and convert the result to a list.',
    ],
  },
  {
    match: /filter\(\)/,
    overview:
      '`filter(predicate, iterable)` lazily keeps only items where `predicate(item)` returns a truthy value. Use a named predicate whenever the rule expresses a domain policy.',
    subtopics: [
      {
        title: '1. Filtering Items Lazily with filter()',
        body:
          'The predicate answers a clear yes/no question. Note that `filter(None, values)` removes *all falsy values*, which accidentally drops valid `0` and `""`!',
        code: {
          title: 'Filtering valid records safely',
          language: 'python',
          code: `records = [
    {"id": 1, "score": 0.9},
    {"id": 2, "score": 0.0},
    {"id": 3, "score": None},
    {"id": 4, "score": 0.4},
]

has_score = lambda r: r["score"] is not None
valid = list(filter(has_score, records))
print("Valid IDs:", [r["id"] for r in valid])`,
          output: `Valid IDs: [1, 2, 4]`,
          explanation: 'Using `is not None` properly keeps record `#2` whose score is a legitimate `0.0`.',
        },
      },
    ],
    useCases: [
      'Dropping malformed records or selecting items above a threshold.',
      'Enforcing explicit allowlist rules on candidate items.',
    ],
    pitfalls: [
      '`filter(None, [0, 1, None, 2])` removes `0` along with `None`.',
      'The returned iterator can only be consumed once.',
    ],
    practice: [
      'Filter a list of numbers `[0, -2, 5, 10, -1]` to keep all non-negative values (`>= 0`).',
    ],
  },
  {
    match: /classes: __init__|self & attributes/,
    overview:
      'A **class** is a blueprint for creating objects (instances). When you call `MyClass(...)`, Python creates a new instance and calls **`__init__(self, ...)`** to set up its initial state. **`self`** refers to that specific instance.',
    summaryTable: {
      headers: ['Method Type', 'Decorator', 'First Param', 'Use For'],
      rows: [
        ['Instance method', 'None', '`self`', 'Reading or updating instance state'],
        ['Class method', '`@classmethod`', '`cls`', 'Alternative constructors (`from_env`)'],
        ['Static method', '`@staticmethod`', 'None', 'Related helper utility not needing `self`'],
      ],
    },
    subtopics: [
      {
        title: '1. Instance vs Class Attributes',
        body:
          '**Instance attributes** (`self.model`) belong to one object. **Class attributes** (defined directly inside the class body) are shared by *every* instance—only put immutable constants there.',
        code: {
          title: 'Two independent client instances',
          language: 'python',
          code: `class ModelClient:
    provider = "demo"  # shared immutable class attribute

    def __init__(self, model: str, timeout: float = 30.0):
        self.model = model      # per-instance state
        self.timeout = timeout
        self.calls = 0

    def ask(self, prompt: str) -> str:
        self.calls += 1
        return f"[{self.model} #{self.calls}] {prompt}"

a = ModelClient("small")
b = ModelClient("large")
print(a.ask("Hi"))
print(b.ask("Hello"))
print("Counts:", a.calls, b.calls)`,
          output: `[small #1] Hi\n[large #1] Hello\nCounts: 1 1`,
          explanation: 'Each instance owns its own `self.calls` counter so calling `a` never changes `b`.',
        },
      },
      {
        title: '2. Reducing Boilerplate with @dataclass',
        body:
          'When a class mainly holds structured data, `@dataclass` automatically generates `__init__`, `__repr__`, and `__eq__`.',
        code: {
          title: 'Clean data container with @dataclass',
          language: 'python',
          code: `from dataclasses import dataclass, field

@dataclass
class Document:
    id: str
    text: str
    tags: list[str] = field(default_factory=list)

doc = Document("d1", "Hello world", ["intro"])
print(doc)`,
          output: `Document(id='d1', text='Hello world', tags=['intro'])`,
          explanation: '`field(default_factory=list)` gives every `Document` its own fresh list safely.',
        },
      },
    ],
    useCases: [
      'Modeling API clients, retrievers, token counters, and configuration objects.',
      'Using `@dataclass` for clean typed records passed between pipeline stages.',
    ],
    pitfalls: [
      'Forgetting `self` in a method definition raises `TypeError` when called on an instance.',
      'Putting mutable lists/dicts as class attributes causes state leakage across instances.',
    ],
    practice: [
      'Convert a small `Config` class into a `@dataclass` with a default `tags` list using `default_factory=list`.',
    ],
  },
  {
    match: /errors, exceptions|custom errors/,
    overview:
      'Exceptions are Python\'s mechanism for signaling and handling runtime failures cleanly. Use `try` for code that might fail, catch **specific** exception classes where you can recover, run `else` only on success, and `finally` for guaranteed cleanup.',
    subtopics: [
      {
        title: '1. try / except / else / finally Flow',
        body:
          '- **`try`**: run the risky operation.\n- **`except SpecificError as e`**: recover or translate the error.\n- **`else`**: runs only if `try` succeeded with zero exceptions.\n- **`finally`**: always runs (good for closing sockets/locks).',
        code: {
          title: 'Full exception handling flow',
          language: 'python',
          code: `def parse_count(raw: str) -> int | None:
    try:
        value = int(raw)
    except ValueError:
        print(f"Invalid integer: {raw!r}")
        return None
    else:
        print(f"Parsed cleanly: {value}")
        return value
    finally:
        print("--- validation step done ---")

parse_count("12")
parse_count("abc")`,
          output: `Parsed cleanly: 12\n--- validation step done ---\nInvalid integer: 'abc'\n--- validation step done ---`,
          explanation: 'Notice `else` ran only on `"12"`, while `finally` executed on both calls.',
        },
      },
      {
        title: '2. Custom Domain Exceptions & Chaining (from exc)',
        body:
          'Define custom exception classes inheriting from `Exception` to represent domain errors (`ModelUnavailableError`). Always chain the root cause with **`raise ... from exc`** so logs keep the original traceback.',
        code: {
          title: 'Custom exception with preserved cause',
          language: 'python',
          code: `class ModelUnavailableError(RuntimeError):
    """Raised when an upstream LLM call fails."""

def fetch_reply(timeout: bool) -> str:
    try:
        if timeout:
            raise TimeoutError("Provider timed out after 5s")
        return "ok"
    except TimeoutError as exc:
        raise ModelUnavailableError("Model temporarily unavailable") from exc

try:
    fetch_reply(True)
except ModelUnavailableError as err:
    print("Handled:", err)
    print("Root cause:", repr(err.__cause__))`,
          output: `Handled: Model temporarily unavailable\nRoot cause: TimeoutError('Provider timed out after 5s')`,
          explanation: 'The API caller sees a clean domain error, while server logs still retain the exact root cause.',
        },
      },
    ],
    useCases: [
      'Wrapping network calls, JSON parsing, file I/O, and database writes.',
      'Translating provider-specific SDK errors into consistent app-level exceptions.',
    ],
    pitfalls: [
      'Bare `except:` swallows bugs (`KeyboardInterrupt`, `NameError`) and hides real outages.',
      'Returning an empty string on error disguises a failure as a valid answer.',
      'Leaking raw tracebacks or API keys into user-facing API responses.',
    ],
    practice: [
      'Write a custom `ConfigError(ValueError)` and raise it when a required dictionary key is missing.',
    ],
  },
];
