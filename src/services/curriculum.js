import roadmap from '../data/roadmap.json';
import supplements from '../data/supplements.json';
import videoData from '../data/videos.json';

export const PHASES = [
  { name: 'Foundations', levels: [0, 1, 2, 3], blurb: 'software, LLM 101, orchestration, prompting', color: '#ee6a2f' },
  { name: 'Retrieval', levels: [4], blurb: 'embeddings, vector search, RAG', color: '#2f7d52' },
  { name: 'Agentic', levels: [5, 6], blurb: 'agents, context engineering', color: '#3e4fb0' },
  { name: 'Evaluation & Trust', levels: [7, 8], blurb: 'evals, security', color: '#b7791f' },
  { name: 'Production', levels: [9, 10, 11], blurb: 'system design, LLMOps, managed platforms', color: '#1f63a3' },
  { name: 'Frontier & Proof', levels: [12, 13, 14], blurb: 'multimodal, fine-tuning, projects', color: '#874182' },
  { name: 'Interview', levels: [15], blurb: 'positioning, scenarios, mock loops', color: '#b3372a' },
  { name: 'AI Data Engineering', levels: [16], blurb: 'source contracts, ingestion, data quality, lineage', color: '#187a77' },
  { name: 'Advanced Agentic Production', levels: [17], blurb: 'durable workflows, approvals, sandboxing, operations', color: '#5149a8' },
];

/** "M0.1" -> "M0-1" (URL + file name form) */
export const toSlug = (id) => id.replace('.', '-');
export const fromSlug = (slug) => slug.replace('-', '.');
export const pad2 = (n) => String(n).padStart(2, '0');
export const topicKey = (moduleId, title) => `${moduleId}::${title}`;

const parsePrereqs = (text) => {
  const found = [...(text || '').matchAll(/Level (\d+) · /g)].map((m) => Number(m[1]));
  return found;
};

export const levels = roadmap.map((l) => {
  const phase = PHASES.find((p) => p.levels.includes(l.level));
  const modules = [...l.modules, ...(supplements[l.level] || [])].map((m, i) => ({
    ...m,
    order: i,
    level: l.level,
    slug: toSlug(m.id),
    supplement: Boolean(m.supplement),
  }));
  const weight = (title) => Number(l.weights.find((w) => w.title.toLowerCase().includes(title))?.score.split('/')[0] || 0);
  return {
    ...l,
    phase: phase.name,
    phaseColor: phase.color,
    modules,
    interviewWeight: weight('interview'),
    jobWeight: weight('job'),
    prerequisiteLevels: parsePrereqs(l.prerequisites),
    sessions: modules.reduce((a, m) => a + (m.sessions || 0), 0) + l.ships.reduce((a) => a + 1, 0),
    projects: l.ships.map((s, i) => ({ ...s, key: `L${l.level}-${i + 1}`, level: l.level, index: i })),
  };
});

export const modules = levels.flatMap((l) => l.modules);
export const moduleById = Object.fromEntries(modules.map((m) => [m.id, m]));
export const projects = levels.flatMap((l) => l.projects);
export const projectByKey = Object.fromEntries(projects.map((p) => [p.key, p]));
export const totalTopics = modules.reduce((a, m) => a + m.topics.length, 0);
export const totalModules = modules.length;
export const totalSessions = levels.reduce((a, l) => a + l.sessions, 0);

export const levelOf = (moduleId) => levels[moduleById[moduleId]?.level];
export const neighbours = (moduleId) => {
  const i = modules.findIndex((m) => m.id === moduleId);
  return { prev: modules[i - 1] || null, next: modules[i + 1] || null };
};

export const playlists = videoData.playlists;
export const videoById = Object.fromEntries(
  playlists.flatMap((p) => p.videos.map((v, i) => [v.id, { ...v, index: i + 1, playlistId: p.id, playlistTitle: p.title, channel: p.channel }])),
);
export const videoUrl = (v) =>
  v.url || (v.playlistId && v.playlistId !== 'singles' ? `https://www.youtube.com/watch?v=${v.id}&list=${v.playlistId}` : `https://www.youtube.com/watch?v=${v.id}`);
export const youtubeSearchUrl = (q) => `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;
export const thumbUrl = (id) => `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
