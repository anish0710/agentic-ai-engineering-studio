// Validates authored content against src/content/schema.js.
// Usage: node scripts/validate-content.mjs [ModuleId|L<level>-<n> ...]
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { ICONS, LANGUAGES } from '../src/content/schema.js';
import { videosForTopic } from '../src/services/videoRecommendations.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => JSON.parse(fs.readFileSync(path.join(root, p), 'utf8'));
const roadmap = read('src/data/roadmap.json');
const supplements = read('src/data/supplements.json');
const videoIds = new Set(read('src/data/videos.json').playlists.flatMap((p) => p.videos.map((v) => v.id)));

const modules = new Map();
for (const l of roadmap) {
  for (const m of [...l.modules, ...(supplements[l.level] || [])]) modules.set(m.id, { ...m, level: l.level });
}
const ships = new Map();
for (const l of roadmap) l.ships.forEach((s, i) => ships.set(`L${l.level}-${i + 1}`, s));

const errors = [];
const isStr = (v) => typeof v === 'string' && v.trim().length > 0;
const arr = (v, min, label, file) => {
  if (!Array.isArray(v)) { errors.push(`${file}: ${label} must be an array`); return []; }
  if (v.length < min) errors.push(`${file}: ${label} needs at least ${min} (has ${v.length})`);
  return v;
};

function checkAnimation(a, file, label) {
  if (!a || !isStr(a.title)) return errors.push(`${file}: ${label}.title missing`);
  const ids = new Set(arr(a.nodes, 2, `${label}.nodes`, file).map((n) => n.id));
  for (const n of a.nodes || []) {
    if (!isStr(n.id) || !isStr(n.label)) errors.push(`${file}: ${label} node missing id/label`);
    if (n.icon && !ICONS.includes(n.icon)) errors.push(`${file}: ${label} bad icon "${n.icon}"`);
  }
  for (const s of arr(a.steps, 3, `${label}.steps`, file)) {
    if (!ids.has(s.from) || !ids.has(s.to)) errors.push(`${file}: ${label} step references unknown node ${s.from}->${s.to}`);
    if (!isStr(s.label) || !isStr(s.detail)) errors.push(`${file}: ${label} step missing label/detail`);
  }
}
function checkCode(list, file, min) {
  for (const c of arr(list, min, 'codeExamples', file)) {
    if (!isStr(c.title) || !isStr(c.code)) errors.push(`${file}: code example missing title/code`);
    if (!LANGUAGES.includes(c.language)) errors.push(`${file}: bad language "${c.language}"`);
  }
}
function checkQA(list, file, min) {
  for (const q of arr(list, min, 'interview', file)) {
    if (!isStr(q.q) || !isStr(q.a)) errors.push(`${file}: interview item missing q/a`);
    if (q.level && !['basic', 'intermediate', 'advanced'].includes(q.level)) errors.push(`${file}: bad interview level`);
  }
}
function checkVideos(list, file) {
  for (const v of list || []) if (!videoIds.has(v.id)) errors.push(`${file}: unknown video id ${v.id}`);
}

async function load(file) {
  const mod = await import(pathToFileURL(file).href + `?t=${Date.now()}`);
  return mod.default;
}

async function checkGuide(id) {
  const file = `src/content/guides/${id.replace('.', '-')}.js`;
  const full = path.join(root, file);
  if (!fs.existsSync(full)) return errors.push(`missing ${file}`);
  let g;
  try { g = await load(full); } catch (e) { return errors.push(`${file}: failed to import: ${e.message}`); }
  if (!isStr(g.summary)) errors.push(`${file}: summary missing`);
  if (!['beginner', 'intermediate', 'advanced'].includes(g.difficulty)) errors.push(`${file}: difficulty invalid`);
  arr(g.whyInterviewersAsk, 2, 'whyInterviewersAsk', file);
  arr(g.keyTerms, 4, 'keyTerms', file);
  const c = g.concept || {};
  for (const k of ['analogy', 'plain', 'precise']) if (!isStr(c[k])) errors.push(`${file}: concept.${k} missing`);
  arr(c.internals, 1, 'concept.internals', file);
  arr(g.animations, 1, 'animations', file).forEach((a, i) => checkAnimation(a, file, `animations[${i}]`));
  checkCode(g.codeExamples, file, 2);
  arr(g.gotchas, 2, 'gotchas', file);
  checkQA(g.interview, file, 6);
  for (const q of arr(g.quiz, 4, 'quiz', file)) {
    if (!Array.isArray(q.options) || q.options.length !== 4) errors.push(`${file}: quiz needs 4 options: ${q.q}`);
    if (!(q.answer >= 0 && q.answer < 4)) errors.push(`${file}: quiz answer index invalid: ${q.q}`);
  }
  arr(g.cheatsheet, 5, 'cheatsheet', file);
  checkVideos(g.videos, file);
  const module = modules.get(id);
  const topics = module.topics.map((t) => t.title);
  const notes = g.topicNotes || {};
  for (const t of topics) if (!isStr(notes[t])) errors.push(`${file}: topicNotes missing for "${t}"`);
  for (const k of Object.keys(notes)) if (!topics.includes(k)) errors.push(`${file}: topicNotes key not a topic: "${k}"`);
  for (const v of g.videos || []) if (v.topic && !topics.includes(v.topic)) errors.push(`${file}: video topic not a topic: "${v.topic}"`);
  for (const topic of module.topics) {
    if (!videosForTopic(module, g, topic).length) errors.push(`${file}: no curated video reference for "${topic.title}"`);
  }
}

async function checkProject(key) {
  const file = `src/content/projects/${key}.js`;
  const full = path.join(root, file);
  if (!fs.existsSync(full)) return errors.push(`missing ${file}`);
  let p;
  try { p = await load(full); } catch (e) { return errors.push(`${file}: failed to import: ${e.message}`); }
  if (!isStr(p.summary) || !isStr(p.architecture) || !isStr(p.structure)) errors.push(`${file}: summary/architecture/structure missing`);
  checkAnimation(p.animation, file, 'animation');
  arr(p.stack, 2, 'stack', file);
  arr(p.milestones, 3, 'milestones', file);
  checkCode(p.starterCode, file, 1);
  arr(p.acceptance, 3, 'acceptance', file);
  checkQA(p.interview, file, 4);
  checkVideos(p.videos, file);
}

const only = process.argv.slice(2);
for (const id of modules.keys()) if (!only.length || only.includes(id)) await checkGuide(id);
for (const key of ships.keys()) if (!only.length || only.includes(key)) await checkProject(key);

if (errors.length) {
  console.error(`\n${errors.length} error(s):\n  ` + errors.join('\n  '));
  process.exit(1);
}
console.log(`Content OK · ${modules.size} guides and ${ships.size} projects checked`);
