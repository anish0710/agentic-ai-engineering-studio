export default {
  summary:
    'Use Git and GitHub like a professional teammate: understand commits, branches and remotes, follow the branch → PR → review → merge workflow, write useful history, resolve conflicts calmly, keep secrets out, and write a README someone else can follow.',
  difficulty: 'beginner',
  estMinutes: 80,
  whyInterviewersAsk: [
    'Every team works through pull requests; interviewers want to know you will not force-push over main or commit an API key.',
    'Resolving a merge conflict and explaining merge vs rebase are common practical/whiteboard questions.',
    'Coding agents generate large diffs fast; reviewing them through Git is now a core AI-engineering skill (M0.6).',
    'Your GitHub repos and READMEs are often the first thing a hiring manager looks at.',
  ],
  keyTerms: [
    { term: 'Repository', definition: 'A project folder plus its full history, stored in the hidden `.git` directory.' },
    { term: 'Commit', definition: 'An immutable snapshot of the tracked files, with author, message and a pointer to its parent commit(s), identified by a SHA hash.' },
    { term: 'Staging area (index)', definition: 'The "next commit" draft. `git add` puts changes there; `git commit` turns it into a commit.' },
    { term: 'Branch', definition: 'A movable, lightweight pointer to a commit. Creating one costs almost nothing.' },
    { term: 'HEAD', definition: 'A pointer to what you currently have checked out (usually a branch).' },
    { term: 'Remote', definition: 'Another copy of the repository, typically on GitHub, named `origin` by convention.' },
    { term: 'Pull request (PR)', definition: 'A GitHub request to merge one branch into another, with a diff, discussion, review and CI checks.' },
    { term: 'Merge conflict', definition: 'When two branches changed the same lines differently and Git cannot decide which version wins.' },
    { term: '.gitignore', definition: 'A file listing patterns Git should never track: `.env`, `.venv/`, `__pycache__/`, build output.' },
  ],
  concept: {
    analogy:
      'Git is a **save-game system** for code. Each commit is a save point you can return to. A branch is a parallel playthrough where you can try something risky without ruining the main save. A pull request is asking a teammate, "watch my replay before we make it the official save". GitHub is the cloud that keeps everyone\'s save files in sync.',
    plain:
      'You edit files, choose which changes belong together (`git add`), and record them with a message (`git commit`). You do new work on a branch, push it to GitHub, open a PR, get it reviewed and tested by CI, then merge it into `main`. When two people change the same line, Git asks a human to decide: that is a merge conflict, and it is normal.',
    precise:
      'Git is a distributed content-addressable store. Objects are **blobs** (file contents), **trees** (directories) and **commits** (a tree + parent(s) + metadata), each named by the SHA of its content. A branch is a file containing a commit SHA; committing advances it. `merge` creates a commit with two parents (or fast-forwards); `rebase` replays commits onto a new base, producing new SHAs. Remotes are synchronised with `fetch` (download objects + update `origin/*` refs), `pull` (fetch + merge/rebase) and `push` (upload + move the remote branch).',
    internals: [
      {
        heading: '1. The three places your changes live',
        body:
          '| Area | What it is | Move changes with |\n|---|---|---|\n| Working directory | the files on disk | edit |\n| Staging area | the draft of the next commit | `git add` / `git restore --staged` |\n| Repository | committed history | `git commit` |\n\n`git status` tells you which area each change is in; `git diff` shows unstaged changes, `git diff --staged` shows what will be committed.',
      },
      {
        heading: '2. Branches are just pointers',
        body:
          '```text\n        A---B---C  main\n                 \\\n                  D---E  feature/login   <- HEAD\n```\n\nCommitting on `feature/login` moves only that pointer. Merging into main either **fast-forwards** (if main has not moved) or creates a **merge commit** with parents C and E. Squash merge collapses D+E into one new commit on main.',
      },
      {
        heading: '3. Merge vs rebase',
        body:
          '- **Merge** preserves exact history and is safe on shared branches, but adds merge commits.\n- **Rebase** rewrites your commits on top of the latest main for a linear history, but changes SHAs, so **never rebase commits other people already pulled**.\n- Typical team rule: rebase your *own* feature branch on main (`git pull --rebase`), and merge PRs with "squash" or "merge" via GitHub.',
      },
      {
        heading: '4. Anatomy of a conflict',
        body:
          '```text\n<<<<<<< HEAD\nTIMEOUT = 10\n=======\nTIMEOUT = 30\n>>>>>>> feature/slow-api\n```\n\nThe top half is your current branch, the bottom half is the incoming one. Decide the correct result (maybe neither), delete the markers, run the tests, `git add` the file, and finish with `git commit` (merge) or `git rebase --continue`.',
      },
    ],
  },
  animations: [
    {
      title: 'The branch → PR → merge workflow',
      nodes: [
        { id: 'dev', label: 'Your laptop', sub: 'working tree', icon: 'user' },
        { id: 'local', label: 'Local repo', sub: 'feature branch', icon: 'git' },
        { id: 'gh', label: 'GitHub', sub: 'origin', icon: 'cloud' },
        { id: 'ci', label: 'CI checks', sub: 'tests, lint', icon: 'shield' },
        { id: 'reviewer', label: 'Reviewer', icon: 'eye' },
      ],
      steps: [
        { from: 'dev', to: 'local', label: 'git switch -c feat/due-dates', detail: 'Start from an up-to-date main (`git pull`) and branch off, so main stays deployable.' },
        { from: 'dev', to: 'local', label: 'git add -p && git commit', detail: 'Stage related hunks only and commit with a clear message. Repeat in small steps.' },
        { from: 'local', to: 'gh', label: 'git push -u origin feat/due-dates', detail: 'Uploads the branch and sets upstream tracking.' },
        { from: 'gh', to: 'ci', label: 'Open PR → checks run', detail: 'GitHub Actions runs tests and linters on the PR. Branch protection requires them to pass.' },
        { from: 'gh', to: 'reviewer', label: 'Request review', detail: 'The reviewer reads the diff, leaves comments, and approves or requests changes.' },
        { from: 'dev', to: 'gh', label: 'Push fixes', detail: 'New commits on the same branch update the PR automatically; CI re-runs.' },
        { from: 'gh', to: 'gh', label: 'Squash & merge into main', detail: 'Only allowed when checks are green and approval is given. Then delete the branch.' },
        { from: 'gh', to: 'local', label: 'git switch main && git pull', detail: 'Bring the merged result back down before starting the next branch.' },
      ],
    },
    {
      title: 'Resolving a merge conflict',
      nodes: [
        { id: 'main', label: 'main', sub: 'TIMEOUT = 10', icon: 'git' },
        { id: 'feat', label: 'feature', sub: 'TIMEOUT = 30', icon: 'git' },
        { id: 'you', label: 'You + editor', icon: 'user' },
        { id: 'tests', label: 'Tests', icon: 'shield' },
      ],
      steps: [
        { from: 'feat', to: 'main', label: 'git merge main (into feature)', detail: 'Both branches edited the same line of config.py since they diverged.' },
        { from: 'main', to: 'you', label: 'CONFLICT (content)', detail: 'Git stops and writes <<<<<<< / ======= / >>>>>>> markers into the file. `git status` lists it under "Unmerged paths".' },
        { from: 'you', to: 'you', label: 'Decide the right result', detail: 'Read both sides and the PRs that changed them. Maybe the answer is a new value from config instead of either constant.' },
        { from: 'you', to: 'tests', label: 'Remove markers, run tests', detail: 'Never commit with markers left; `git diff --check` and the test suite catch mistakes.' },
        { from: 'tests', to: 'feat', label: 'git add config.py && git commit', detail: 'The merge commit records the resolution. Push and the PR becomes mergeable again.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Everyday Git: from first commit to an open PR',
      language: 'bash',
      code:
        '# one-time setup\ngit config --global user.name "Ada Lovelace"\ngit config --global user.email "ada@example.com"\ngit config --global init.defaultBranch main\n\n# new repo\ngit init tasks-api && cd tasks-api\ncurl -sL https://www.toptal.com/developers/gitignore/api/python > .gitignore\necho ".env" >> .gitignore\ngit add .gitignore && git commit -m "chore: add Python .gitignore"\n\n# connect to GitHub (repo created via the web UI or gh CLI)\ngh repo create tasks-api --private --source=. --push   # or: git remote add origin <url>; git push -u origin main\n\n# feature work\ngit switch -c feat/due-dates\n# ...edit files...\ngit status\ngit diff                    # what changed, not yet staged\ngit add -p                  # stage hunk by hunk\ngit diff --staged           # exactly what will be committed\ngit commit -m "feat(tasks): add optional due_date to tasks"\ngit push -u origin feat/due-dates\ngh pr create --fill --base main\n\n# keep your branch current with main\ngit fetch origin\ngit rebase origin/main      # your own branch only; then: git push --force-with-lease',
      explanation:
        '`git add -p` is the habit that keeps commits focused (and catches stray debug prints). `--force-with-lease` refuses to overwrite the remote if someone else pushed in the meantime, unlike plain `--force`. `gh` is GitHub\'s official CLI.',
      output: '[feat/due-dates 3f2a9c1] feat(tasks): add optional due_date to tasks\n 2 files changed, 18 insertions(+), 2 deletions(-)\nhttps://github.com/ada/tasks-api/pull/7',
    },
    {
      title: 'Inspecting history and undoing safely',
      language: 'bash',
      code:
        'git log --oneline --graph --decorate -15    # visual branch history\ngit log -p -- app/db.py                      # every change to one file\ngit log -S "pool_size" --oneline             # commits that added/removed a string\ngit blame -L 40,60 app/main.py               # who last touched these lines and why\ngit show 3f2a9c1                             # one commit in full\ngit diff main...feat/due-dates               # what the PR would add\n\n# undo, from safest to most destructive\ngit restore app/main.py                      # discard unstaged edits to a file\ngit restore --staged app/main.py             # unstage, keep edits\ngit commit --amend                           # fix the last (unpushed) commit\ngit revert 3f2a9c1                           # new commit that undoes a pushed commit\ngit reset --soft HEAD~1                      # uncommit, keep changes staged (unpushed only)\ngit reflog                                   # find "lost" commits after a bad reset\n\n# find the commit that introduced a bug\ngit bisect start; git bisect bad; git bisect good v1.2.0\n# ...test, then: git bisect good | git bisect bad ... finally: git bisect reset',
      explanation:
        'Rule: **revert** what is already pushed/shared, **reset/amend** only what is still local. `git reflog` records where HEAD has been, so almost nothing is truly lost. `git bisect` binary-searches history and finds a regression in log2(n) steps.',
    },
    {
      title: 'A .gitignore for an AI/Python service, plus a secret scanner',
      language: 'text',
      code:
        '# .gitignore\n.env\n.env.*\n!.env.example\n.venv/\n__pycache__/\n*.pyc\n.pytest_cache/\n.mypy_cache/\n.ruff_cache/\n.coverage\nhtmlcov/\ndist/\nbuild/\n*.egg-info/\n.DS_Store\n.idea/\n.vscode/*\n!.vscode/settings.json\n*.log\ndata/raw/\nmodels/*.bin\n\n# .pre-commit-config.yaml (uv add --dev pre-commit && uv run pre-commit install)\nrepos:\n  - repo: https://github.com/gitleaks/gitleaks\n    rev: v8.21.2\n    hooks:\n      - id: gitleaks\n  - repo: https://github.com/astral-sh/ruff-pre-commit\n    rev: v0.8.4\n    hooks:\n      - id: ruff\n      - id: ruff-format',
      explanation:
        '`.gitignore` only affects **untracked** files. If `.env` was already committed: `git rm --cached .env`, commit, and **rotate the secret**, because it remains in history (and GitHub forks/caches). A pre-commit hook with gitleaks blocks the commit before a key ever leaves your machine; GitHub push protection is a second net. Pin `rev` to the latest release tags when you set it up.',
    },
    {
      title: 'README template that lets a stranger run your project',
      language: 'text',
      code:
        '# Tasks API\n\nA FastAPI + PostgreSQL service for managing projects and tasks.\n\n## Features\n- CRUD for projects and tasks, with validation\n- OpenAPI docs at `/docs`\n\n## Quickstart\n```bash\ngit clone https://github.com/ada/tasks-api && cd tasks-api\ncp .env.example .env              # fill in values\ndocker compose up -d db           # PostgreSQL 17\nuv sync\nuv run alembic upgrade head\nuv run fastapi dev app/main.py\n```\n\n## Configuration\n| Variable | Required | Example | Description |\n|---|---|---|---|\n| DATABASE_URL | yes | postgresql+psycopg://app:pass@localhost:5432/tasks | DB connection |\n| LOG_LEVEL | no | INFO | Logging level |\n\n## Usage\n```bash\ncurl -X POST localhost:8000/tasks -H "Content-Type: application/json" \\\n  -d \'{"project_id": 1, "title": "ship it"}\'\n```\n\n## Tests\n`uv run pytest`\n\n## Project structure\n`app/` API code · `tests/` tests · `migrations/` Alembic\n\n## Deployment\nSee `docs/deploy.md`. Live URL: https://tasks-api.example.com/docs',
      explanation:
        'Test your README by following it in a fresh clone (or ask a friend). Every command should work as written. The config table is what most READMEs forget.',
    },
  ],
  gotchas: [
    { title: 'Deleting a committed secret is not enough', body: 'The key is still in history, forks and possibly caches. **Rotate it first**, then remove it (`git rm --cached`, or rewrite history with `git filter-repo` if required). Assume any pushed secret is compromised.' },
    { title: 'Rebasing shared branches', body: 'Rebase rewrites SHAs. If teammates built on your old commits, their history diverges. Only rebase branches that are yours alone, and push with `--force-with-lease`.' },
    { title: 'Giant "WIP" commits', body: 'A 3,000-line commit titled "updates" is unreviewable and impossible to revert cleanly. Commit small, coherent steps with messages explaining *why*.' },
    { title: 'Committing generated or environment files', body: '`.venv/`, `node_modules/`, `__pycache__/`, model weights and large datasets bloat the repo forever. Add the `.gitignore` before the first commit.' },
    { title: 'Resolving conflicts by picking "mine" blindly', body: 'Accepting your side everywhere silently throws away a teammate\'s fix. Understand both changes, combine them when needed, and run the tests before committing the resolution.' },
  ],
  productionReality:
    '**Typical failures:** a leaked API key found by a bot within minutes of pushing (and a surprise bill), a broken main because someone pushed directly, a bad merge resolution that reverted a hotfix, and "it is in my stash somewhere" lost work.\n\n**How to diagnose / prevent:** protect `main` (require PRs, green CI and at least one approval; block force-pushes), enable GitHub secret scanning + push protection, run gitleaks in pre-commit, use `git log --graph` and `git blame` to understand how code got there, `git bisect` to find regressions, and `git reflog` to recover from mistakes.',
  tradeoffs: [
    { option: 'Squash merge', pros: 'One clean commit per PR on main, easy revert', cons: 'Loses the individual commit history of the branch', useWhen: 'Most application repos with small PRs' },
    { option: 'Merge commit', pros: 'Preserves full branch history and context', cons: 'Noisier graph', useWhen: 'Long-lived branches or when individual commits matter' },
    { option: 'Rebase and merge', pros: 'Linear history with individual commits', cons: 'Rewrites SHAs; needs disciplined commits', useWhen: 'Teams that curate commits carefully' },
  ],
  interview: [
    { level: 'basic', q: 'What is the difference between git fetch and git pull?', a: '`fetch` downloads new commits and updates remote-tracking branches like `origin/main` without touching your working branch. `pull` is `fetch` + `merge` (or `rebase` with `--rebase`) into your current branch. Fetch first when you want to inspect what changed before integrating.' },
    { level: 'basic', q: 'Why does Git have a staging area?', a: 'It lets you build a commit deliberately: you can stage only related changes (`git add -p`) and leave debug code or unrelated edits out, producing small, reviewable, revertable commits. `git diff --staged` shows exactly what will be committed.' },
    { level: 'basic', q: 'What makes a good commit message?', a: 'A short imperative subject (≤ ~72 chars) that says what the commit does, e.g. `fix(tasks): return 404 for missing task`, optionally a body explaining *why* and any trade-offs, and a reference to the issue. Many teams use Conventional Commits (`feat:`, `fix:`, `chore:`) to automate changelogs.' },
    { level: 'intermediate', q: 'Merge vs rebase: when do you use each?', a: 'Rebase my own feature branch onto main to keep it current and the history linear, before anyone else depends on it. Merge (or squash-merge via the PR) to integrate into shared branches, because merging never rewrites published history. Never rebase commits others have pulled.' },
    { level: 'intermediate', q: 'Walk me through resolving a merge conflict.', a: 'Run `git status` to see conflicted files, open each one, read the `<<<<<<<`, `=======`, `>>>>>>>` sections, and decide the correct combined result, using `git log` on both branches if I need context. Remove the markers, run tests, `git add` the files, then `git commit` (or `git rebase --continue`). If it goes wrong, `git merge --abort` returns to the pre-merge state.' },
    { level: 'intermediate', q: 'You accidentally committed an .env file with an API key and pushed it. What do you do?', a: 'First **revoke/rotate the key** at the provider, because it must be treated as leaked. Then `git rm --cached .env`, add it to `.gitignore`, commit and push. If policy requires it, rewrite history with `git filter-repo` and force-push, and ask collaborators to re-clone. Finally add gitleaks pre-commit and enable GitHub push protection to prevent a repeat.' },
    { level: 'intermediate', q: 'What is a protected branch and why use one?', a: 'A branch rule (e.g. on `main`) that blocks direct pushes and force-pushes and requires a PR with passing status checks and N approvals (optionally CODEOWNERS review, signed commits, linear history). It guarantees every change to main is reviewed and tested, which keeps main deployable.' },
    { level: 'advanced', q: 'A bug appeared somewhere in the last 200 commits. How do you find the culprit efficiently?', a: '`git bisect`: mark the current commit bad and a known release good; Git checks out the midpoint and I test it, halving the range each time, about 8 steps for 200 commits. It can be automated with `git bisect run uv run pytest tests/test_bug.py`. Then `git show` the culprit and write a regression test with the fix.' },
    { level: 'advanced', q: 'How do you review a PR well, especially one written by a coding agent?', a: 'Start with the description and linked issue to know the intent, check CI, then read the diff for correctness, edge cases, error handling, security (secrets, injection, auth), tests that actually assert behaviour, and unnecessary complexity or unrelated changes. Pull it locally and run it for non-trivial changes. Agent-written PRs need extra scrutiny for plausible-looking but wrong logic, invented APIs and over-engineering. Comment on the code, not the person, and separate blocking issues from nits.' },
    { level: 'advanced', q: 'What happens internally when you run git commit?', a: 'Git writes blobs for the staged file contents, builds tree objects from the index for each directory, creates a commit object pointing at the root tree, the parent commit (current HEAD) and author/message metadata, hashes it, and moves the current branch ref to the new commit SHA. Nothing is overwritten; history is an append-only DAG.' },
  ],
  quiz: [
    { q: 'Which command shows changes that are staged for the next commit?', options: ['git diff', 'git diff --staged', 'git log -p', 'git status -s'], answer: 1, explain: '`git diff` alone shows unstaged changes.' },
    { q: 'You pushed a bad commit to a shared main. Safest way to undo it?', options: ['git reset --hard HEAD~1 && git push --force', 'git revert <sha> && git push', 'Delete the repo', 'git commit --amend'], answer: 1, explain: 'Revert adds a new commit and does not rewrite shared history.' },
    { q: 'You added .env to .gitignore but it still shows in git status as modified. Why?', options: ['.gitignore is broken', 'The file is already tracked', 'You need to restart Git', 'Git ignores only folders'], answer: 1, explain: '.gitignore only affects untracked files; run git rm --cached .env.' },
    { q: 'Which push is safer when you must overwrite your own rebased branch?', options: ['git push --force', 'git push --force-with-lease', 'git push --all', 'git push --tags'], answer: 1, explain: 'It refuses if the remote has commits you have not seen.' },
    { q: 'What does `=======` separate inside a conflict block?', options: ['Two commits', 'Current branch side and incoming side', 'Staged and unstaged changes', 'Local and remote branches'], answer: 1, explain: 'Above is HEAD (current), below is the branch being merged in.' },
    { q: 'Which is NOT typically required by a protected main branch rule?', options: ['Passing CI checks', 'An approving review', 'Blocking force pushes', 'Commits written in a specific editor'], answer: 3, explain: 'Branch protection governs checks, reviews and push permissions, not tooling.' },
  ],
  cheatsheet: [
    { k: 'Status & diffs', v: 'git status · git diff · git diff --staged · git diff main...branch' },
    { k: 'Commit', v: 'git add -p · git commit -m "feat: ..." · git commit --amend (unpushed)' },
    { k: 'Branch', v: 'git switch -c feat/x · git switch main · git branch -d feat/x' },
    { k: 'Sync', v: 'git fetch · git pull --rebase · git push -u origin feat/x' },
    { k: 'Rewrite own branch', v: 'git rebase origin/main · git push --force-with-lease' },
    { k: 'History', v: 'git log --oneline --graph · git log -S "text" · git blame -L a,b file' },
    { k: 'Undo', v: 'restore (file) · restore --staged · revert (pushed) · reset --soft (local) · reflog' },
    { k: 'Conflicts', v: 'edit markers → test → git add → git commit / rebase --continue · merge --abort' },
    { k: 'Leaked secret', v: 'rotate first → git rm --cached → .gitignore → push protection/gitleaks' },
    { k: 'Find a regression', v: 'git bisect start/bad/good · git bisect run <test cmd>' },
    { k: 'Commit message', v: 'type(scope): imperative summary ≤ 72 chars + why in body' },
  ],
  commonWrongAnswers: [
    { wrong: '"Adding a file to .gitignore removes it from the repo."', right: 'It only stops untracked files being added; tracked files need git rm --cached.' },
    { wrong: '"git pull and git fetch are the same."', right: 'pull = fetch + merge/rebase into your current branch.' },
    { wrong: '"If I delete the commit with the secret, it is safe."', right: 'Treat it as leaked and rotate it; history, forks and caches keep copies.' },
  ],
  topicNotes: {
    'Repos, commits, branches & remotes':
      'A repo is your files plus the `.git` history. A commit is an immutable snapshot with a parent pointer; a branch is a movable pointer to a commit; `HEAD` is what you have checked out; `origin` is the GitHub copy. Changes move from the working tree → staging area (`git add`) → history (`git commit`), and `git diff` / `git diff --staged` show each step.',
    'The branch → PR → merge workflow':
      'Pull the latest main, `git switch -c feat/thing`, commit in small steps, `git push -u origin feat/thing`, and open a pull request. CI runs, a reviewer comments, you push fixes to the same branch, and once approved and green you squash-merge and delete the branch. Then `git switch main && git pull` before the next task.',
    'Commit messages & history':
      'Write an imperative subject that says what changes (`fix: handle empty task title`) and a body that says why. Inspect history with `git log --oneline --graph`, `git log -p <file>`, `git log -S "text"`, `git blame` and `git show <sha>`; find regressions with `git bisect`.\n\n```bash\ngit log --oneline --graph --decorate -10\n```',
    'Resolving merge conflicts':
      'Conflicts happen when both sides changed the same lines. Open the file, understand both versions between `<<<<<<<`, `=======` and `>>>>>>>`, write the correct combined result, remove the markers, run tests, then `git add` and `git commit` (or `git rebase --continue`). `git merge --abort` bails out safely; pulling main often keeps conflicts small.',
    'Keeping secrets out with .gitignore':
      'Create `.gitignore` before the first commit and list `.env`, `.venv/`, `__pycache__/`, caches, build output, logs and large data/model files. Commit a `.env.example` with placeholder values instead. Add gitleaks as a pre-commit hook and turn on GitHub push protection; if a secret ever lands in history, rotate it immediately.',
    'Writing a README':
      'A good README answers, in order: what it is, quickstart (clone → configure → run), configuration table of env vars, how to call the API (curl examples, link to `/docs`), how to run tests, project structure, and deployment notes. Verify it by following it in a fresh clone.',
    'Code review & protected branches':
      'Protect `main`: require PRs, passing CI and at least one approval, and block force-pushes. As an author, keep PRs small with a clear description and test evidence; as a reviewer, check correctness, tests, security and readability, and separate blocking issues from nits. CODEOWNERS can auto-request the right reviewers.',
  },
  videos: [],
  practice: {
    title: 'Collaborate with yourself (or a friend) through PRs',
    steps: [
      'Push the Tasks API to a new GitHub repo with a proper `.gitignore`, `.env.example` and README.',
      'Protect `main`: require a PR, one approval (or at least passing checks) and block force-pushes.',
      'Create two branches from main that change the same line in `config.py` in different ways; merge one via PR, then resolve the conflict in the other.',
      'Write commits for a small feature using `git add -p` and Conventional Commit messages; inspect them with `git log --graph`.',
      'Hand the repo URL to a friend and ask them to run it using only the README. Fix every step they got stuck on.',
    ],
    stretch: ['Add a GitHub Actions workflow that runs `uv run pytest` on every PR and make it a required check.', 'Introduce a bug three commits back and find it with `git bisect run`.'],
  },
};
