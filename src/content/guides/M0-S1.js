export default {
  summary:
    'The data structures and algorithm patterns that coding screens actually test, written in idiomatic Python: Big-O reasoning, two pointers and sliding windows, hashing, recursion and backtracking, binary search, stacks/queues/heaps, trees and graphs, and dynamic programming.',
  difficulty: 'intermediate',
  estMinutes: 180,
  whyInterviewersAsk: [
    'Most AI engineering loops still include at least one 45-minute coding round, usually LeetCode easy/medium in Python.',
    'Choosing a dict over a list scan, or a heap over a full sort, is the same judgement you use when an embedding pipeline or eval job gets slow.',
    'Explaining time and space complexity out loud shows you can reason about cost before you run the code.',
    'Graph traversal and DP ideas reappear in agent planners, workflow DAGs and beam search for decoding.',
  ],
  keyTerms: [
    { term: 'Big-O', definition: 'An upper bound on how running time or memory grows as the input size n grows, ignoring constants. O(n) doubles when n doubles; O(n²) quadruples.' },
    { term: 'Amortised O(1)', definition: 'Usually constant time, occasionally expensive, but averaged over many operations it is constant. `list.append` is the classic example.' },
    { term: 'Two pointers', definition: 'Two indices that move through an array (towards each other or in the same direction) to avoid a nested loop.' },
    { term: 'Sliding window', definition: 'A contiguous range [left, right] that grows on the right and shrinks on the left while maintaining some running state.' },
    { term: 'Hash table', definition: 'A structure (Python dict/set) that maps keys to slots by hashing them, giving average O(1) insert and lookup.' },
    { term: 'Backtracking', definition: 'Recursive search that builds a candidate step by step, and undoes the last choice ("backtracks") when it cannot lead to a valid answer.' },
    { term: 'Heap', definition: 'A binary tree stored in a list where each parent is ≤ its children (min-heap). Gives O(log n) push/pop and O(1) peek at the minimum.' },
    { term: 'BFS / DFS', definition: 'Breadth-first search explores level by level with a queue (finds shortest paths in unweighted graphs). Depth-first search goes deep first using recursion or a stack.' },
    { term: 'Memoisation', definition: 'Caching the result of a function call by its arguments so each subproblem is solved once (top-down DP).' },
    { term: 'Tabulation', definition: 'Filling a DP table iteratively from the smallest subproblems up (bottom-up DP).' },
  ],
  concept: {
    analogy:
      'Think of a kitchen. **Data structures** are your storage: a spice rack where every jar has a fixed label (dict: grab cumin instantly), a stack of plates (stack: take from the top), a queue at the counter (queue: first come, first served), and a "most urgent order" board (heap). **Algorithms** are recipes. A good cook does not search every cupboard for the salt (O(n)); they put it in a labelled spot (O(1)). Interviews check whether you organise the kitchen before you cook.',
    plain:
      'Nearly every interview problem is "find, count, order or combine things fast". The trick is spotting the **pattern**: a sorted array hints at binary search or two pointers; "contiguous subarray" hints at a sliding window or prefix sums; "have I seen this before?" hints at a set or dict; "all combinations" hints at backtracking; "shortest path / fewest steps" hints at BFS; "best way to reach state n from smaller states" hints at DP. Once you name the pattern, the code is short in Python.',
    precise:
      'Complexity analysis counts primitive operations as a function of input size n and keeps the dominant term: f(n) = 3n² + 10n + 7 is **O(n²)**. Space complexity counts extra memory, including the recursion stack. In CPython, `list` is a dynamic array (O(1) index, amortised O(1) append, O(n) insert/delete at the front, O(n) `in`), `dict`/`set` are open-addressing hash tables (average O(1) get/set/`in`, worst case O(n)), `collections.deque` is a doubly-linked list of blocks (O(1) at both ends), and `heapq` implements a binary min-heap on a plain list. `sorted`/`list.sort` use **Timsort**: O(n log n) worst case, O(n) on already-sorted runs, and **stable**.',
    internals: [
      {
        heading: '1. The cost of common Python operations',
        body:
          '| Operation | Cost | Note |\n|---|---|---|\n| `lst[i]`, `lst[i] = x`, `len(lst)` | O(1) | arrays store pointers contiguously |\n| `lst.append(x)`, `lst.pop()` | O(1) amortised | over-allocates capacity |\n| `lst.insert(0, x)`, `lst.pop(0)` | O(n) | shifts every element; use `deque` |\n| `x in lst`, `lst.index(x)`, `lst.remove(x)` | O(n) | linear scan |\n| `lst[a:b]` | O(b-a) | slicing **copies** |\n| `x in s`, `s.add(x)`, `d[k]`, `d[k] = v` | O(1) average | hashing |\n| `sorted(lst)` | O(n log n) | Timsort, stable |\n| `heapq.heappush/heappop` | O(log n) | `heap[0]` peek is O(1) |\n| `"".join(parts)` | O(total length) | `s += t` in a loop can be O(n²) |\n\nThe most common performance bug in interviews and in real data code: `if x in some_list` inside a loop, turning O(n) into O(n²). Convert to a `set` first.',
      },
      {
        heading: '2. A pattern-recognition table',
        body:
          '| Signal in the problem | Pattern | Typical complexity |\n|---|---|---|\n| Sorted array, find pair/triplet | Two pointers | O(n) / O(n²) |\n| Longest/shortest contiguous subarray or substring | Sliding window | O(n) |\n| Sum of a range, many queries | Prefix sums | O(n) build, O(1) query |\n| Seen before? Count? Group? | Dict / set / Counter | O(n) |\n| Sorted data or monotonic yes/no answer | Binary search | O(log n) |\n| Matching brackets, "next greater" | Stack / monotonic stack | O(n) |\n| Top-k, k-th largest, merge k lists | Heap | O(n log k) |\n| Shortest path, fewest steps (unweighted) | BFS | O(V + E) |\n| All subsets/permutations/combinations | Backtracking | O(2ⁿ) / O(n!) |\n| Optimal value built from smaller choices | DP | O(states × transitions) |',
      },
      {
        heading: '3. How recursion uses memory',
        body:
          'Every recursive call pushes a **frame** (local variables + return address) onto the call stack. A recursion of depth d uses O(d) extra space even if it allocates nothing else. CPython limits depth to about 1000 by default (`sys.getrecursionlimit()`), so a DFS on a 10⁵-node linked list or a skewed tree will raise `RecursionError`. Fixes: convert to an explicit stack, or use iterative BFS. Python has **no tail-call optimisation**.',
      },
      {
        heading: '4. How to talk through a problem (the interview script)',
        body:
          '1. **Restate** the problem and confirm input sizes, edge cases (empty input, duplicates, negatives) and output format.\n2. Give the **brute force** and its complexity in one sentence.\n3. Name the **bottleneck** ("the inner loop is a search") and the **pattern** that removes it ("so I will store seen values in a dict").\n4. Code it cleanly with good names.\n5. **Dry-run** a small example by hand, then state final time and space complexity.\n\nInterviewers grade communication as much as correctness. Silence for ten minutes followed by perfect code scores lower than a clear, narrated path.',
      },
    ],
  },
  animations: [
    {
      title: 'Solving a coding-screen problem: Two Sum',
      nodes: [
        { id: 'problem', label: 'Problem', sub: 'nums, target', icon: 'doc' },
        { id: 'brute', label: 'Brute force', sub: 'O(n²) pairs', icon: 'code' },
        { id: 'pattern', label: 'Pattern', sub: '"seen before?" → dict', icon: 'brain' },
        { id: 'dict', label: 'Hash map', sub: 'value → index', icon: 'db' },
        { id: 'answer', label: 'Answer', sub: 'indices + Big-O', icon: 'chart' },
      ],
      steps: [
        { from: 'problem', to: 'problem', label: 'Clarify', detail: 'nums = [2, 7, 11, 15], target = 9. Ask: exactly one solution? can I reuse an element? are values negative? Return indices, not values.' },
        { from: 'problem', to: 'brute', label: 'State brute force', detail: 'Check every pair (i, j) with two nested loops: correct but O(n²) time, O(1) space. Too slow for n = 10⁵.' },
        { from: 'brute', to: 'pattern', label: 'Find the bottleneck', detail: 'The inner loop asks "is target - nums[i] somewhere in the array?". That is a lookup, and lookups are what hash maps make O(1).' },
        { from: 'pattern', to: 'dict', label: 'i=0: need 7, store 2→0', detail: 'Complement 9 - 2 = 7 is not in the dict yet, so store seen[2] = 0 and move on.' },
        { from: 'dict', to: 'dict', label: 'i=1: need 2 → found!', detail: 'Complement 9 - 7 = 2 IS in the dict at index 0. We found the pair in a single pass.' },
        { from: 'dict', to: 'answer', label: 'Return [0, 1]', detail: 'One pass: O(n) time, O(n) space for the dict. Mention the trade-off: we spent memory to save time.' },
        { from: 'answer', to: 'answer', label: 'Dry-run edge cases', detail: 'Duplicates like [3, 3] with target 6 still work because we check before inserting. Say the final complexity out loud.' },
      ],
    },
    {
      title: 'BFS shortest path on a grid',
      nodes: [
        { id: 'start', label: 'Start cell', sub: '(0, 0)', icon: 'user' },
        { id: 'queue', label: 'deque', sub: 'frontier, FIFO', icon: 'queue' },
        { id: 'visited', label: 'visited set', sub: 'never revisit', icon: 'shield' },
        { id: 'neighbors', label: 'Neighbours', sub: 'up/down/left/right', icon: 'tool' },
        { id: 'goal', label: 'Goal', sub: 'distance found', icon: 'chart' },
      ],
      steps: [
        { from: 'start', to: 'queue', label: 'Enqueue (0,0), dist 0', detail: 'BFS starts with the source in a deque. The deque gives O(1) popleft; a list.pop(0) would be O(n).' },
        { from: 'queue', to: 'visited', label: 'Mark visited on enqueue', detail: 'Marking when you enqueue (not when you dequeue) prevents the same cell being added many times.' },
        { from: 'queue', to: 'neighbors', label: 'popleft, expand', detail: 'Take the oldest cell and generate the 4 neighbours that are inside the grid and not walls.' },
        { from: 'neighbors', to: 'queue', label: 'Enqueue unvisited, dist+1', detail: 'Every cell at distance d is processed before any cell at distance d+1. That ordering is why BFS finds shortest paths in unweighted graphs.' },
        { from: 'queue', to: 'goal', label: 'Goal dequeued', detail: 'The first time the goal comes out of the queue, its distance is minimal. Stop early.' },
        { from: 'goal', to: 'goal', label: 'Complexity', detail: 'Each cell is enqueued at most once and each edge checked once: O(V + E) = O(rows × cols) time and space.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Arrays & hashing: Two Sum, Valid Anagram, Longest Consecutive Sequence',
      language: 'python',
      code: `from collections import Counter


def two_sum(nums: list[int], target: int) -> list[int]:
    """LeetCode 1. One pass with a dict: O(n) time, O(n) space."""
    seen: dict[int, int] = {}            # value -> index
    for i, x in enumerate(nums):
        need = target - x
        if need in seen:                 # O(1) average lookup
            return [seen[need], i]
        seen[x] = i                      # insert AFTER checking (handles [3, 3])
    return []


def is_anagram(s: str, t: str) -> bool:
    """LeetCode 242. Frequency counting: O(n) time, O(k) space for k distinct chars."""
    return len(s) == len(t) and Counter(s) == Counter(t)


def longest_consecutive(nums: list[int]) -> int:
    """LeetCode 128. Only start counting at the beginning of a run: O(n)."""
    s = set(nums)
    best = 0
    for x in s:
        if x - 1 not in s:               # x starts a run
            length = 1
            while x + length in s:
                length += 1
            best = max(best, length)
    return best


print(two_sum([2, 7, 11, 15], 9))
print(is_anagram("listen", "silent"), is_anagram("rat", "car"))
print(longest_consecutive([100, 4, 200, 1, 3, 2]))`,
      explanation:
        'All three swap a nested scan for a hash lookup. In `longest_consecutive` the inner `while` looks quadratic, but it only runs from the **start** of each run, so every number is visited at most twice overall: O(n). Saying *why* a nested loop is still linear is a strong interview signal.',
      output: '[0, 1]\nTrue False\n4',
    },
    {
      title: 'Two pointers, sliding window and prefix sums',
      language: 'python',
      code: `def max_area(height: list[int]) -> int:
    """LeetCode 11 Container With Most Water. Two pointers moving inward: O(n)."""
    left, right, best = 0, len(height) - 1, 0
    while left < right:
        best = max(best, (right - left) * min(height[left], height[right]))
        # Moving the taller wall can never help; move the shorter one.
        if height[left] < height[right]:
            left += 1
        else:
            right -= 1
    return best


def length_of_longest_substring(s: str) -> int:
    """LeetCode 3. Sliding window + last-seen index: O(n)."""
    last: dict[str, int] = {}
    left = best = 0
    for right, ch in enumerate(s):
        if ch in last and last[ch] >= left:
            left = last[ch] + 1          # jump past the previous copy
        last[ch] = right
        best = max(best, right - left + 1)
    return best


def subarray_sum_equals_k(nums: list[int], k: int) -> int:
    """LeetCode 560. Prefix sums + counts of earlier prefixes: O(n), works with negatives."""
    count, prefix = 0, 0
    seen = {0: 1}                        # empty prefix
    for x in nums:
        prefix += x
        count += seen.get(prefix - k, 0)
        seen[prefix] = seen.get(prefix, 0) + 1
    return count


print(max_area([1, 8, 6, 2, 5, 4, 8, 3, 7]))
print(length_of_longest_substring("abcabcbb"), length_of_longest_substring("pwwkew"))
print(subarray_sum_equals_k([1, 1, 1], 2), subarray_sum_equals_k([1, 2, 3], 3))`,
      explanation:
        '- **Two pointers** work here because the area is limited by the shorter wall, so discarding it is safe.\n- The **sliding window** never moves `left` backwards, so total work is O(n).\n- **Prefix sums**: sum(i..j) = prefix[j] - prefix[i-1]. Counting earlier prefixes equal to `prefix - k` finds every subarray ending here in O(1). A sliding window would fail with negative numbers; prefix sums do not.',
      output: '49\n3 3\n2 2',
    },
    {
      title: 'Binary search, heaps, stacks and backtracking',
      language: 'python',
      code: `import heapq
from bisect import bisect_left
from collections import Counter


def search_rotated(nums: list[int], target: int) -> int:
    """LeetCode 33. One half of a rotated sorted array is always sorted: O(log n)."""
    lo, hi = 0, len(nums) - 1
    while lo <= hi:
        mid = (lo + hi) // 2
        if nums[mid] == target:
            return mid
        if nums[lo] <= nums[mid]:                  # left half sorted
            if nums[lo] <= target < nums[mid]:
                hi = mid - 1
            else:
                lo = mid + 1
        else:                                      # right half sorted
            if nums[mid] < target <= nums[hi]:
                lo = mid + 1
            else:
                hi = mid - 1
    return -1


def top_k_frequent(nums: list[int], k: int) -> list[int]:
    """LeetCode 347. Count, then keep a heap of size k: O(n log k)."""
    counts = Counter(nums)
    return [x for x, _ in heapq.nlargest(k, counts.items(), key=lambda kv: kv[1])]


def is_valid(s: str) -> bool:
    """LeetCode 20 Valid Parentheses. Stack: O(n)."""
    pairs = {")": "(", "]": "[", "}": "{"}
    stack: list[str] = []
    for ch in s:
        if ch in pairs:
            if not stack or stack.pop() != pairs[ch]:
                return False
        else:
            stack.append(ch)
    return not stack


def subsets(nums: list[int]) -> list[list[int]]:
    """LeetCode 78. Backtracking: choose, explore, un-choose. O(n * 2^n)."""
    out: list[list[int]] = []
    path: list[int] = []

    def backtrack(i: int) -> None:
        if i == len(nums):
            out.append(path.copy())                # copy! path keeps changing
            return
        path.append(nums[i])                       # choose nums[i]
        backtrack(i + 1)
        path.pop()                                 # un-choose
        backtrack(i + 1)                           # skip nums[i]

    backtrack(0)
    return out


print(search_rotated([4, 5, 6, 7, 0, 1, 2], 0))
print(bisect_left([1, 3, 5, 7], 5))               # stdlib binary search
print(top_k_frequent([1, 1, 1, 2, 2, 3], 2))
print(is_valid("([]{})"), is_valid("(]"))
print(subsets([1, 2, 3]))`,
      explanation:
        'Use the standard library: `bisect` for binary search on sorted lists, `heapq.nlargest` for top-k, a plain `list` as a stack. The backtracking template (**choose → recurse → undo**) solves subsets, permutations, combination sum, N-Queens and generate-parentheses with small changes. Forgetting `path.copy()` is the classic bug: every result would be the same (empty) list.',
      output: '4\n2\n[1, 2]\nTrue False\n[[1, 2, 3], [1, 2], [1, 3], [1], [2, 3], [2], [3], []]',
    },
    {
      title: 'Linked lists, trees, graphs and dynamic programming',
      language: 'python',
      code: `from collections import deque
from dataclasses import dataclass
from functools import cache


@dataclass
class ListNode:
    val: int
    next: "ListNode | None" = None


def reverse_list(head: ListNode | None) -> ListNode | None:
    """LeetCode 206. Re-point each next pointer: O(n) time, O(1) space."""
    prev = None
    while head:
        head.next, prev, head = prev, head, head.next
    return prev


@dataclass
class TreeNode:
    val: int
    left: "TreeNode | None" = None
    right: "TreeNode | None" = None


def max_depth(root: TreeNode | None) -> int:
    """LeetCode 104. DFS recursion: O(n) time, O(h) stack space."""
    return 0 if root is None else 1 + max(max_depth(root.left), max_depth(root.right))


def level_order(root: TreeNode | None) -> list[list[int]]:
    """LeetCode 102. BFS with a deque, one level at a time."""
    if not root:
        return []
    out, q = [], deque([root])
    while q:
        level = []
        for _ in range(len(q)):
            node = q.popleft()
            level.append(node.val)
            q.extend(c for c in (node.left, node.right) if c)
        out.append(level)
    return out


def num_islands(grid: list[list[str]]) -> int:
    """LeetCode 200. BFS flood fill on a grid graph: O(rows * cols)."""
    rows, cols, seen, count = len(grid), len(grid[0]), set(), 0
    for r in range(rows):
        for c in range(cols):
            if grid[r][c] == "1" and (r, c) not in seen:
                count += 1
                q = deque([(r, c)])
                seen.add((r, c))
                while q:
                    y, x = q.popleft()
                    for ny, nx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                        if 0 <= ny < rows and 0 <= nx < cols and grid[ny][nx] == "1" and (ny, nx) not in seen:
                            seen.add((ny, nx))
                            q.append((ny, nx))
    return count


def climb_stairs(n: int) -> int:
    """LeetCode 70. Tabulation with two variables: O(n) time, O(1) space."""
    a, b = 1, 1                       # ways(0), ways(1)
    for _ in range(n - 1):
        a, b = b, a + b
    return b


def coin_change(coins: list[int], amount: int) -> int:
    """LeetCode 322. Top-down memoised DP: O(amount * len(coins))."""
    @cache
    def best(rem: int) -> float:
        if rem == 0:
            return 0
        if rem < 0:
            return float("inf")
        return 1 + min(best(rem - c) for c in coins)

    ans = best(amount)
    return -1 if ans == float("inf") else int(ans)


head = ListNode(1, ListNode(2, ListNode(3)))
r = reverse_list(head)
print(r.val, r.next.val, r.next.next.val)
tree = TreeNode(3, TreeNode(9), TreeNode(20, TreeNode(15), TreeNode(7)))
print(max_depth(tree), level_order(tree))
print(num_islands([["1", "1", "0"], ["0", "0", "0"], ["0", "1", "1"]]))
print(climb_stairs(5), coin_change([1, 2, 5], 11), coin_change([2], 3))`,
      explanation:
        '- **Linked lists**: draw the pointers. `reverse_list` uses tuple assignment so all right-hand values are read before any assignment.\n- **Trees**: DFS is natural recursion; BFS with `for _ in range(len(q))` processes exactly one level per outer loop.\n- **Grids are graphs**: cells are nodes, adjacent cells are edges.\n- **DP**: define the state (`best(rem)`), the transition (`1 + min over coins`) and the base cases. `@functools.cache` gives memoisation for free; tabulation removes recursion depth limits. For large `amount`, prefer a bottom-up list to avoid `RecursionError`.',
      output: '3 2 1\n3 [[3], [9, 20], [15, 7]]\n2\n8 3 -1',
    },
  ],
  gotchas: [
    { title: '`in` on a list inside a loop', body: '`for x in a: if x in b:` is O(n·m) when `b` is a list. Build `set(b)` once and the loop becomes O(n + m). This is the single most common accidental O(n²).' },
    { title: 'Mutable default arguments and shared paths', body: '`def f(path=[])` reuses the same list across calls. In backtracking, appending `path` instead of `path.copy()` stores references that all end up identical. Copy when you record a result.' },
    { title: 'Using `list.pop(0)` as a queue', body: 'It shifts every element: O(n) per pop, so BFS becomes O(n²). Use `collections.deque` and `popleft()`.' },
    { title: 'Binary search off-by-one errors', body: 'Pick one convention and stick to it: `while lo <= hi` with `hi = mid - 1` / `lo = mid + 1` for exact search, or `while lo < hi` with `hi = mid` for "first index where condition is true". Test on arrays of length 0, 1 and 2.' },
    { title: 'Recursion depth', body: 'CPython stops at ~1000 frames. Deep DFS or memoised DP on large inputs crashes with `RecursionError`. Convert to an explicit stack or bottom-up table, or (carefully) raise `sys.setrecursionlimit`.' },
    { title: 'heapq is a min-heap only', body: 'For a max-heap push negated values (`heappush(h, -x)`), or push tuples `(-priority, item)`. For ties between non-comparable items add a counter: `(priority, next(counter), item)`.' },
  ],
  productionReality:
    'You will rarely hand-write a red-black tree at work, but the same reasoning shows up daily: de-duplicating 2M documents before embedding (use a set of hashes, not a list), joining eval results to labels (dict keyed by id, not nested loops), keeping the top-k retrieved chunks (heap), scheduling dependent pipeline steps (topological sort over a DAG), and caching expensive LLM calls (memoisation keyed by prompt hash).\n\n**How to diagnose slowness:** time with `time.perf_counter()` at n, 2n and 4n. If time quadruples when n doubles, you have an O(n²) hiding somewhere. Profile with `python -m cProfile -s cumtime script.py` or `py-spy top` to find it.',
  tradeoffs: [
    { option: 'list', pros: 'O(1) index, compact, cache-friendly, amortised O(1) append', cons: 'O(n) membership and front inserts', useWhen: 'Ordered sequences, stacks, index-based access' },
    { option: 'dict / set', pros: 'O(1) average lookup, insert and delete; dicts keep insertion order', cons: 'More memory, keys must be hashable, no ordering by value', useWhen: 'Membership, counting, grouping, caching, id lookups' },
    { option: 'deque', pros: 'O(1) append/pop at both ends', cons: 'O(n) random index in the middle', useWhen: 'Queues, BFS, sliding window max, fixed-size history (`maxlen`)' },
    { option: 'heapq', pros: 'O(log n) push/pop, O(1) min, O(n log k) top-k', cons: 'Only min-heap, no efficient arbitrary delete or search', useWhen: 'Top-k, scheduling, Dijkstra, merging sorted streams' },
    { option: 'sort + bisect', pros: 'O(log n) queries after one O(n log n) sort', cons: 'Inserts into a sorted list are O(n)', useWhen: 'Many range or nearest-value queries on mostly static data' },
  ],
  interview: [
    { level: 'basic', q: 'What is the time complexity of `x in my_list` versus `x in my_set`, and why?', a: '`x in my_list` is **O(n)** because Python scans elements one by one until it finds a match. `x in my_set` is **O(1) on average** because the set hashes `x` to find the slot directly. Worst case for a set is O(n) with pathological hash collisions, which is rare in practice. So if I need repeated membership checks I convert to a set once, paying O(n) up front.' },
    { level: 'basic', q: 'Explain Big-O, and why we drop constants.', a: 'Big-O describes how cost **grows** with input size, as an upper bound. We drop constants and lower-order terms because for large n the dominant term decides: 5n + 1000 and n both double when n doubles, so both are O(n). Constants still matter in practice, which is why a vectorised NumPy O(n) beats a Python-loop O(n) by 50×, but Big-O tells you which algorithm will survive 100× more data.' },
    { level: 'basic', q: 'Reverse a singly linked list. Walk me through it.', a: 'Iteratively with three pointers: `prev = None`, `curr = head`. In a loop, save `nxt = curr.next`, set `curr.next = prev`, then advance `prev = curr` and `curr = nxt`. When `curr` is None, `prev` is the new head. O(n) time, O(1) space. The recursive version is shorter but uses O(n) stack and can hit the recursion limit on long lists.' },
    { level: 'intermediate', q: 'Given an array of integers, find the length of the longest substring/subarray with at most k distinct values. Which pattern and why?', a: 'It asks for the longest **contiguous** range satisfying a constraint that gets worse as the range grows, which is the **sliding window** signal. I expand `right`, add the value to a `Counter`, and while `len(counter) > k` I shrink from `left`, decrementing and deleting zero counts. Track `max(right - left + 1)`. Each index enters and leaves the window once, so O(n) time and O(k) space.' },
    { level: 'intermediate', q: 'How would you find the k largest elements from a stream of 100 million numbers?', a: 'Keep a **min-heap of size k**. For each number, push it; if the heap grows beyond k, pop the smallest. The heap always holds the k largest seen so far and its root is the k-th largest. O(n log k) time and O(k) memory, which works for streams that do not fit in RAM. Sorting would be O(n log n) and need all data in memory. `heapq.nlargest(k, iterable)` does exactly this.' },
    { level: 'intermediate', q: 'When does binary search apply beyond "find x in a sorted array"?', a: 'Whenever there is a **monotonic predicate**: false, false, …, true, true. Examples: first bad version, minimum ship capacity to deliver packages in D days, smallest divisor under a threshold, square root. You binary search the *answer space* and evaluate the predicate at `mid`. That gives O(log(range) × cost of check). In ML terms, it is how you would bisect which commit or which dataset shard broke an eval.' },
    { level: 'intermediate', q: 'BFS vs DFS: when would you choose each?', a: '**BFS** (queue) explores level by level, so it finds the **shortest path in an unweighted graph** and is good for "minimum steps" problems. **DFS** (recursion/stack) goes deep first and suits exhaustive search, cycle detection, topological sort, connected components and backtracking. Both are O(V + E). Memory differs: BFS holds a whole frontier (wide graphs are costly); DFS holds one path (deep graphs risk recursion limits). For weighted shortest paths use Dijkstra with a heap.' },
    { level: 'intermediate', q: 'How do you recognise a dynamic programming problem, and how do you build the solution?', a: 'Two signals: **optimal substructure** (the best answer is built from best answers to smaller subproblems) and **overlapping subproblems** (naive recursion recomputes the same states). Steps: (1) define the state in words, e.g. `dp[i]` = fewest coins for amount i; (2) write the transition, `dp[i] = 1 + min(dp[i - c])`; (3) base cases; (4) order of evaluation; (5) complexity = states × transitions. I usually write memoised recursion first because it mirrors the reasoning, then convert to a table if depth or speed matters.' },
    { level: 'advanced', q: 'Your solution passes small tests but gets Time Limit Exceeded on large ones. How do you debug it?', a: 'First estimate: with n = 10⁵, O(n²) is 10¹⁰ operations, far beyond ~10⁷–10⁸ Python can do in a second, so I need O(n log n) or better. Then look for hidden linear work inside loops: `in` on a list, `list.pop(0)`, `s += ch` string building, slicing (`arr[1:]` copies), `sorted()` inside the loop, or recursion without memoisation. Replace with set/dict, deque, `"".join`, index pointers, a single pre-sort, or `@cache`. Finally re-check worst-case inputs like all-equal values.' },
    { level: 'advanced', q: 'Detect a cycle in a directed graph of task dependencies and return a valid execution order.', a: 'Use **Kahn\'s algorithm** (topological sort): compute in-degrees, put all zero in-degree nodes in a deque, repeatedly pop a node, append it to the order and decrement its neighbours\' in-degrees, enqueueing any that reach zero. If the final order has fewer nodes than the graph, there is a cycle. O(V + E). Alternatively DFS with three colours (unvisited, visiting, done): finding a "visiting" node again means a back edge, i.e. a cycle. This is exactly how workflow engines and agent planners validate DAGs.' },
    { level: 'advanced', q: 'Design an LRU cache with O(1) get and put.', a: 'Combine a **hash map** (key → node) for O(1) lookup with a **doubly linked list** ordered by recency for O(1) move-to-front and evict-from-back. On `get`, move the node to the front; on `put`, insert or update at the front and, if over capacity, remove the tail and its map entry. In Python, `collections.OrderedDict` gives this directly with `move_to_end(key)` and `popitem(last=False)`. `functools.lru_cache` uses the same idea for memoising LLM or embedding calls.' },
  ],
  quiz: [
    { q: 'Which Python operation is O(n) rather than O(1)?', options: ['d[key] on a dict', 'lst.append(x)', 'lst.pop(0)', 'x in a_set'], answer: 2, explain: 'Popping from the front shifts every remaining element. Use deque.popleft() for O(1).' },
    { q: 'You need the shortest number of moves between two cells in an unweighted grid. Best choice?', options: ['DFS with recursion', 'BFS with a deque', 'Binary search', 'Sorting the cells'], answer: 1, explain: 'BFS processes cells in order of distance, so the first time it reaches the goal the distance is minimal.' },
    { q: 'What is the complexity of keeping the top-k items from n items with a size-k heap?', options: ['O(n log k)', 'O(k log n)', 'O(n²)', 'O(log n)'], answer: 0, explain: 'Each of n items costs at most one O(log k) push/pop on a heap that never exceeds k items.' },
    { q: 'Which technique correctly counts subarrays summing to k when the array contains negative numbers?', options: ['Sliding window', 'Two pointers from both ends', 'Binary search', 'Prefix sums with a hash map'], answer: 3, explain: 'Negatives break the window\'s monotonic shrink/grow logic. Prefix sums with a count of earlier prefixes handle any values in O(n).' },
    { q: 'What extra space does a recursive DFS on a tree of height h use?', options: ['O(1)', 'O(h)', 'O(n²)', 'O(log log n)'], answer: 1, explain: 'One stack frame per level of recursion. For a skewed tree h = n, which is why deep recursion can crash in Python.' },
    { q: 'Python\'s built-in sort is best described as:', options: ['Unstable quicksort, O(n²) worst case', 'Stable Timsort, O(n log n) worst case', 'Heap sort, O(n) always', 'Radix sort on integers only'], answer: 1, explain: 'Timsort is a stable hybrid of merge sort and insertion sort; it is O(n) on already-sorted data and O(n log n) worst case.' },
  ],
  cheatsheet: [
    { k: 'Rough budget', v: 'Python ≈ 10⁷ simple ops/sec → n=10⁵ needs O(n log n) or better' },
    { k: 'list', v: 'index/append O(1) · insert(0)/pop(0)/in O(n) · slicing copies' },
    { k: 'dict/set', v: 'get/set/in O(1) average · Counter, defaultdict for counting/grouping' },
    { k: 'deque', v: 'append/appendleft/pop/popleft O(1) · deque(maxlen=k) for windows' },
    { k: 'heapq', v: 'heappush/heappop O(log n) · heap[0] min · negate for max-heap · nlargest(k, …)' },
    { k: 'bisect', v: 'bisect_left(a, x) = first index with a[i] >= x · O(log n)' },
    { k: 'Sorting', v: 'sorted(xs, key=lambda r: (r.score, -r.id)) · Timsort, stable, O(n log n)' },
    { k: 'Sliding window', v: 'expand right; while invalid: shrink left; update answer' },
    { k: 'Backtracking', v: 'choose → recurse → un-choose · record path.copy()' },
    { k: 'BFS vs DFS', v: 'BFS = shortest path (unweighted) · DFS = explore all / cycles / topo sort' },
    { k: 'DP recipe', v: 'state → transition → base case → order → @cache or table' },
    { k: 'Interview script', v: 'clarify → brute force → bottleneck → pattern → code → dry-run → Big-O' },
  ],
  commonWrongAnswers: [
    { wrong: '"Dict lookup is always O(1)."', right: 'Average O(1); worst case O(n) under heavy collisions. Saying "average" shows you know hashing.' },
    { wrong: '"Recursion is free in terms of memory."', right: 'Each call adds a stack frame: depth d costs O(d) space, and Python caps depth at ~1000.' },
    { wrong: '"A nested loop is always O(n²)."', right: 'Not if the inner pointer never resets (sliding window) or only runs from run starts (longest consecutive). Count total work, not loop nesting.' },
  ],
  topicNotes: {
    'Big-O, time & space complexity':
      'Big-O is the growth rate of time or memory as input size n grows, keeping only the dominant term. Learn the ladder O(1) < O(log n) < O(n) < O(n log n) < O(n²) < O(2ⁿ) < O(n!) and the costs of Python built-ins (list `in` is O(n), set `in` is O(1) average). Always state both time **and** space, and remember recursion depth counts as space.',
    'Arrays, strings & two pointers':
      'Two pointers replace a nested loop when the data is sorted or when you can safely discard one end (Container With Most Water, 3Sum after sorting, removing duplicates in place). Sliding windows handle "longest/shortest contiguous" questions, and prefix sums answer range-sum queries in O(1).\n\n```python\nprefix = [0]\nfor x in nums: prefix.append(prefix[-1] + x)\nrange_sum = prefix[j + 1] - prefix[i]   # sum(nums[i..j])\n```',
    'Hashing with dicts & sets':
      'Dicts and sets give average O(1) membership, insert and lookup, which turns "have I seen this?" from O(n) into O(1). Use `Counter` for frequencies, `defaultdict(list)` for grouping (e.g. group anagrams by `tuple(sorted(word))`), and a set for de-duplication. Keys must be hashable, so use tuples, not lists.',
    'Recursion & backtracking':
      'A recursive function needs a base case and a step that shrinks the problem; each call costs a stack frame. Backtracking builds candidates incrementally with the **choose → explore → un-choose** template and prunes branches that cannot succeed. It powers subsets, permutations, combination sum, N-Queens and generate-parentheses; complexity is usually exponential, so pruning matters.',
    'Sorting & binary search':
      'Python\'s Timsort is stable and O(n log n); sort with `key=` (and tuples for multi-key sorts) instead of writing your own. Binary search finds a value or a boundary in O(log n): use `bisect` on sorted lists, or search an *answer space* when a yes/no condition is monotonic (minimum capacity, first bad version, rotated arrays).',
    'Stacks, queues & heaps':
      'A `list` is a stack (append/pop), a `deque` is a queue (append/popleft), and `heapq` is a priority queue. Stacks solve bracket matching and "next greater element" (monotonic stack); queues drive BFS; heaps solve top-k, k-th largest, merging k sorted lists and Dijkstra.\n\n```python\nimport heapq\nheapq.nlargest(3, scores)          # top-3 in O(n log 3)\n```',
    'Linked lists, trees & graphs':
      'Linked list problems are pointer manipulation: reverse, find the middle with slow/fast pointers, detect a cycle with Floyd\'s tortoise and hare. Trees are traversed with DFS (pre/in/post-order recursion) or BFS (level order with a deque). Graphs are stored as adjacency lists (`defaultdict(list)`); BFS gives unweighted shortest paths, DFS/Kahn\'s algorithm give cycle detection and topological order.',
    'Dynamic programming basics':
      'DP applies when subproblems overlap and the optimal answer is built from optimal sub-answers (climbing stairs, coin change, longest common subsequence, knapsack). Write memoised recursion with `@functools.cache` first, then convert to a bottom-up table to avoid recursion limits and often reduce memory to O(1) by keeping only the last row or two values.',
  },
  videos: [
    { id: 'bLm0wgPU-6A', topic: 'Big-O, time & space complexity', note: 'Time and space complexity explained from scratch.' },
    { id: 'PLV0f4RAMvI', topic: 'Big-O, time & space complexity', note: 'Time complexity of common Python operations and methods.' },
    { id: 'EX2tR_cgCz4', topic: 'Hashing with dicts & sets', note: 'Two Sum, the canonical hash-map interview problem.' },
    { id: '0IE5T63qEHg', topic: 'Hashing with dicts & sets', note: 'Introduction to hashing in Python.' },
    { id: 'Euky4JTEK0I', topic: 'Arrays, strings & two pointers', note: '3Sum with sorting + two pointers.' },
    { id: '_zpYpeIREPE', topic: 'Arrays, strings & two pointers', note: 'Longest substring without repeating characters (sliding window).' },
    { id: 'wNp_FS1Sa_c', topic: 'Recursion & backtracking', note: 'Generating all subsequences with recursion.' },
    { id: '8BqjZR-1jdg', topic: 'Recursion & backtracking', note: 'Generate Parentheses with backtracking.' },
    { id: 'fM4Yat0dERo', topic: 'Sorting & binary search', note: 'Introduction to binary search.' },
    { id: '46kRvrls5xM', topic: 'Sorting & binary search', note: 'Search in a rotated sorted array.' },
    { id: 'ZDCoxXeksWM', topic: 'Sorting & binary search', note: 'Merge sort implemented in Python.' },
    { id: 'mnNsoWg2IO0', topic: 'Stacks, queues & heaps', note: 'Valid Parentheses with a stack.' },
    { id: 'IqCe1e6l6Jo', topic: 'Stacks, queues & heaps', note: 'Using collections.deque in Python.' },
    { id: '8DJwQV3fjuI', topic: 'Linked lists, trees & graphs', note: 'Reverse a linked list iteratively.' },
    { id: '2MlUoKhIjA0', topic: 'Linked lists, trees & graphs', note: 'Floyd cycle detection on a linked list.' },
    { id: '33UUd-rkN9M', topic: 'Dynamic programming basics', note: 'Fibonacci with recursion: the starting point for memoisation.' },
    { id: 'o3luQXt08W8', topic: 'Dynamic programming basics', note: 'Maximum subarray sum (Kadane), a one-variable DP.' },
  ],
  practice: {
    title: 'A two-week coding-screen sprint',
    steps: [
      'Create a `dsa/` folder with one file per pattern (hashing.py, two_pointers.py, window.py, binary_search.py, heaps.py, graphs.py, dp.py) and a `pytest` test per function.',
      'Solve 3 problems per pattern from the examples above (e.g. Two Sum, Group Anagrams, Top K Frequent; 3Sum, Container With Most Water, Longest Substring).',
      'For every solution write a docstring with the pattern name, time and space complexity.',
      'Time yourself: 20 minutes for an easy, 35 for a medium. If stuck, read only the pattern hint, not the solution.',
      'Do two mock interviews with a friend, narrating out loud using the clarify → brute force → optimise → dry-run script.',
    ],
    stretch: [
      'Implement an LRU cache with OrderedDict and with a hand-written doubly linked list.',
      'Implement Dijkstra with heapq and topological sort with Kahn\'s algorithm on a small task DAG.',
    ],
  },
};
