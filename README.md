# AI Engineering Interview Studio

A local-first AI engineering learning studio built with React, Vite, Redux Toolkit, Redux Saga, and MUI. It follows an 18-level roadmap in order from software fundamentals through LLM applications, RAG, agents, evaluation, security, production, interview preparation, AI data engineering, and advanced agentic systems.

The roadmap currently contains 168 modules and 1,090 topic cards, including supplemental Python DSA, NumPy/Pandas, mathematics for AI, and neural-network foundations. Every level now has a capstone, for 19 projects total. Each lesson combines plain-language notes, an animated walkthrough, code, interview answers, a quick quiz, a cheat sheet, and YouTube references. Learning progress and settings stay in the browser.

## Run locally

Requirements: Node.js 20 or later and npm.

```bash
npm ci
npm run dev
```

Vite prints a local URL. The app uses `HashRouter`, so lesson and project routes work on GitHub Pages without rewrite rules.

## Build and validate content

```bash
npm run validate:content
npm run build
npm run preview
```

The content validator imports every lesson and project, checks roadmap coverage, animations, code examples, interview prompts, quizzes, cheatsheets, and video ids, and confirms that each topic has a related video reference.

## Main routes

- `/` — progress dashboard, continue studying, daily activity, and roadmap levels
- `/roadmap` — ordered levels, phase groupings, weights, and project outcomes
- `/levels/:level` — level scope, modules, topics, and capstones
- `/guides/:slug` — topic explanations, animated flows, runnable examples, videos, quizzes, and interview Q&As
- `/projects` and `/projects/:key` — capstone specs and implementation walkthroughs
- `/videos` — searchable catalogue of the supplied YouTube playlists
- `/interview`, `/quiz`, `/revision`, `/study-plan` — interview practice and study planning
- `/examples`, `/bookmarks`, `/settings` — code index, saved items, and preferences

Press `Ctrl+K` or `Cmd+K` to search the study library. The mobile bottom bar mirrors the reference app's Home, Notes, Interview, Quiz, and More navigation.

## Content layout

```text
src/
├── app/                    # Redux store, sagas, theme, route navigation
├── components/             # App shell, reusable cards, code, video, and flow UI
├── content/
│   ├── guides/              # One importable content entry per module
│   ├── projects/            # One importable content entry per capstone
│   └── generatedContent.js  # Shared authoring helpers for the remaining roadmap entries
├── data/
│   ├── roadmap.json         # Levels, weights, prerequisites, topics, and projects
│   ├── supplements.json     # Additional fundamentals modules
│   └── videos.json          # Video catalogue and playlist identities
├── features/                # Curriculum, progress, settings, quiz, and UI state
├── pages/                   # Dashboard, roadmap, lesson, quiz, and library pages
└── services/                # Content loading, progress storage, and video matching
```

To add a level module, add it to `roadmap.json`, write its guide in `src/content/guides/`, and run `npm run validate:content`. To scaffold only missing entries from the current roadmap, run:

```bash
node scripts/scaffold-missing-content.mjs
```

The shared authoring helper supplies a complete, editable first pass. For production use, review and deepen the explanations, examples, and topic-to-video mappings against the selected source material.

## YouTube references

The video catalogue is built from the playlist and talk URLs supplied for this project, including Python/DSA, Python, Pandas, deep learning, LLM internals, prompting and orchestration, LangGraph agents, MCP, RAG, observability, agentic projects, and visual math. Hand-mapped topic references take precedence. Topics without a hand mapping receive the closest reference from the curated catalogue, and each video row links both to the embedded player and to YouTube.

Video references are learning pointers. They do not claim to reproduce a video's complete transcript. Add or revise a topic mapping in the guide entry's `videos` array with `{ id, topic, note }` when you want a more precise recommendation.

## GitHub Pages deployment

The included GitHub Actions workflow runs content validation and a production build on pushes to `main`, then deploys `dist/` to GitHub Pages. In the repository's **Settings → Pages**, select **GitHub Actions** as the build and deployment source. The relative Vite base and hash routes support repositories served below a project subpath.
