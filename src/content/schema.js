/**
 * Content schema for AI Engineering Studio.
 *
 * Roadmap structure (levels, modules, topics, capstones) lives in src/data/roadmap.json
 * and src/data/supplements.json. Authored study content lives here:
 *
 *   src/content/guides/<ModuleId>.js    e.g. M0.1  -> guides/M0-1.js, P14.3 -> guides/P14-3.js
 *   src/content/projects/L<level>-<n>.js  one file per capstone ("ship"), n is 1-based
 *
 * Each file has a single `export default { ... }`. Strings marked (md) are Markdown
 * (GFM: lists, tables, **bold**, `code`, fenced code blocks). Inside JS template literals,
 * escape backticks as \` and `${` as \${.
 *
 * Video ids MUST come from src/data/videos.json (never invent ids).
 *
 * @typedef {Object} Guide
 * @property {string}   summary              1–2 sentence overview shown in cards and headers.
 * @property {'beginner'|'intermediate'|'advanced'} difficulty
 * @property {number}   estMinutes           Reading + practice time.
 * @property {string[]} whyInterviewersAsk   3–5 bullets.
 * @property {{term:string, definition:string}[]} keyTerms   6–10 terms, plain words.
 * @property {{analogy:string, plain:string, precise:string, internals:{heading:string, body:string}[]}} concept
 *           Layered explanation (md): real-life analogy → plain idea → precise definition → under-the-hood.
 * @property {Animation[]} animations        1–2 step-by-step animated flows.
 * @property {CodeExample[]} codeExamples    2–4 runnable examples, from setup to implementation.
 * @property {{title:string, body:string}[]} gotchas        3–6 traps (md).
 * @property {string}  [productionReality]   (md) failure modes and how to diagnose them.
 * @property {{option:string, pros:string, cons:string, useWhen:string}[]} [tradeoffs]
 * @property {InterviewQA[]} interview       8–12 Q&As with model answers.
 * @property {QuizItem[]} quiz               5–6 multiple-choice questions.
 * @property {{k:string, v:string}[]} cheatsheet   8–12 one-line facts / commands for revision.
 * @property {{wrong:string, right:string}[]} [commonWrongAnswers]
 * @property {Object<string,string>} topicNotes  Key = EXACT topic title from roadmap.json. Value (md) = 2–5 sentence
 *           explanation of that topic, optionally with a short code snippet. One entry per topic.
 * @property {{id:string, topic?:string, note?:string}[]} videos   Relevant videos from the catalogue;
 *           `topic` = exact topic title it best explains.
 * @property {{title:string,url:string,note?:string}[]} [resourcePlaylists]  Full reference playlists for the guide.
 * @property {{title:string, steps:string[], stretch?:string[]}} [practice]   Hands-on mini build for the module.
 *
 * @typedef {Object} Animation
 * @property {string} title
 * @property {{id:string, label:string, sub?:string, icon?:IconName}[]} nodes    3–7 nodes, left→right order.
 * @property {{from:string, to:string, label:string, detail:string}[]} steps   4–10 steps; from/to are node ids
 *           (from === to means "processing inside this node").
 *
 * @typedef {'user'|'browser'|'server'|'api'|'db'|'cache'|'queue'|'llm'|'vector'|'doc'|'tool'|'agent'|'shield'|'cloud'|'code'|'chart'|'brain'|'container'|'git'|'eye'} IconName
 *
 * @typedef {Object} CodeExample
 * @property {string} title
 * @property {'python'|'bash'|'sql'|'dockerfile'|'yaml'|'json'|'javascript'|'typescript'|'toml'|'text'} language
 * @property {string} code
 * @property {string} explanation (md)
 * @property {string} [output]    Expected output.
 *
 * @typedef {Object} InterviewQA
 * @property {string} q
 * @property {string} a           (md) model answer, the way a strong candidate would say it.
 * @property {'basic'|'intermediate'|'advanced'} level
 *
 * @typedef {Object} QuizItem
 * @property {string}   q
 * @property {string[]} options   exactly 4
 * @property {number}   answer    index into options
 * @property {string}   explain
 *
 * @typedef {Object} Project   (src/content/projects/L<level>-<n>.js)
 * @property {string} summary
 * @property {string} architecture (md)
 * @property {Animation} animation
 * @property {{name:string, purpose:string}[]} stack
 * @property {string} structure            Folder tree as plain text.
 * @property {{title:string, body:string}[]} milestones   Step-by-step build (md, with code).
 * @property {CodeExample[]} starterCode
 * @property {string[]} acceptance         Done-when checklist.
 * @property {InterviewQA[]} interview     How to defend the project in an interview (5–8).
 * @property {{id:string, note?:string}[]} videos
 */
export const ICONS = ['user', 'browser', 'server', 'api', 'db', 'cache', 'queue', 'llm', 'vector', 'doc', 'tool', 'agent', 'shield', 'cloud', 'code', 'chart', 'brain', 'container', 'git', 'eye'];
export const LANGUAGES = ['python', 'bash', 'sql', 'dockerfile', 'yaml', 'json', 'javascript', 'typescript', 'toml', 'text'];
