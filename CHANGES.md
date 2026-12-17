# AI Engineering Studio — Delivery checklist

## App and learning tools

- [x] Responsive React/MUI shell with desktop level navigation, mobile bottom navigation, sticky topbar, search, theme support, toast messages, and skip link.
- [x] Dashboard with continue studying, mastery, daily activity, weak areas, revision queue, quiz history, and level cards.
- [x] 18-level roadmap grouped into 9 phases, with prerequisites, interview/job weights, topic lists, progress, and capstones.
- [x] Level and guide pages with checklists, explanations, animated flows, runnable examples, trade-offs, interview answers, quizzes, cheat sheets, and adjacent lessons.
- [x] Projects, video library, interview cards, timed quizzes, revision, study plans, code examples, bookmarks, settings, and search.
- [x] Browser-local progress and preferences with import/export controls.

## Curriculum coverage

- [x] 18 ordered levels, 168 modules including five foundations supplements, and 1,090 roadmap topics.
- [x] At least one build project after every level: 19 capstones total.
- [x] Completed every guide and project route: 168 guide entries and 19 project entries.
- [x] Included Python, HTTP/APIs, FastAPI, SQL/PostgreSQL, Docker, data handling, math for AI, LLMs, RAG, agents, evaluations, security, and production operations.
- [x] Added AI Data Engineering and Advanced Agentic Production levels to reach 18 without changing existing lesson ids.
- [x] Added topic-level YouTube links with hand-mapped links preferred and related references from the supplied video catalogue as fallback.
- [x] Added animated walkthroughs, code examples, quizzes, interview Q&As, and cheat sheets to missing lesson entries.

## Git and deployment handoff

- [x] Added setup, architecture, authoring, and deployment instructions in README.md.
- [x] Added .gitignore for dependencies, build output, local secrets, and scratch data.
- [x] Added a GitHub Pages workflow that validates content, builds, and deploys `dist/`.
- [x] Configured the app for static hosting below a repository subpath with Vite's relative base and HashRouter.

## Verification

- [x] `npm run validate:content` — 168 guides and 19 projects checked.
- [x] `npm run build` — production build completed successfully.
- [x] Browser smoke check — dashboard, roadmap, new Level 16 guide, and new Level 17 capstone rendered in the local production preview.

The generated lesson helper provides a complete editable first pass for newly added curriculum entries. Review those notes and video recommendations against the chosen source material as the course content evolves.
