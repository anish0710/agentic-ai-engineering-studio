import videoData from '../data/videos.json' with { type: 'json' };

export const playlists = videoData.playlists;
const videoById = Object.fromEntries(
  playlists.flatMap((playlist) => playlist.videos.map((video, index) => [video.id, {
    ...video,
    index: index + 1,
    playlistId: playlist.id,
    playlistTitle: playlist.title,
    channel: playlist.channel,
    area: playlist.area,
  }])),
);

const STOP_WORDS = new Set([
  'about', 'across', 'after', 'also', 'and', 'any', 'are', 'based', 'because', 'before', 'between', 'build', 'building',
  'can', 'common', 'create', 'data', 'does', 'during', 'each', 'from', 'have', 'into', 'it', 'its', 'learn', 'learned',
  'learning', 'make', 'more', 'most', 'only', 'other', 'our', 'over', 'should', 'that', 'their', 'them', 'then', 'there',
  'these', 'this', 'through', 'understand', 'using', 'use', 'used', 'what', 'when', 'where', 'which', 'with', 'without',
]);

const SYNONYMS = {
  api: ['http', 'rest', 'endpoint', 'fastapi'],
  agent: ['agentic', 'langgraph', 'mcp', 'tool'],
  attention: ['transformer', 'llm', 'deep', 'learning'],
  cache: ['caching', 'latency', 'performance'],
  container: ['docker', 'deployment', 'devops'],
  embedding: ['embeddings', 'vector', 'similarity'],
  eval: ['evaluation', 'benchmark', 'quality'],
  fine: ['tuning', 'finetuning', 'lora', 'training'],
  governance: ['security', 'privacy', 'responsible'],
  llm: ['language', 'model', 'generative', 'genai'],
  math: ['mathematics', 'linear', 'algebra', 'calculus', 'probability'],
  prompt: ['prompting', 'instruction', 'generation'],
  rag: ['retrieval', 'search', 'document', 'vector'],
  sql: ['database', 'postgres', 'query'],
};

const playlistByName = new Map(playlists.map((playlist) => [playlist.title.toLowerCase(), playlist]));
const allVideos = playlists.flatMap((playlist) =>
  playlist.videos.map((video, index) => ({
    ...video,
    index: index + 1,
    playlistId: playlist.id,
    playlistTitle: playlist.title,
    channel: playlist.channel,
    area: playlist.area,
  })),
);

function tokens(value = '') {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s-]/g, ' ')
    .split(/[\s-]+/)
    .map((word) => word.replace(/\.+$/, ''))
    .filter((word) => word.length >= 3 && !STOP_WORDS.has(word));
}

function expand(words) {
  const expanded = new Set(words);
  for (const word of words) {
    if (SYNONYMS[word]) SYNONYMS[word].forEach((alias) => expanded.add(alias));
    for (const [root, aliases] of Object.entries(SYNONYMS)) {
      if (aliases.includes(word)) expanded.add(root);
    }
  }
  return expanded;
}

function overlap(queryWords, text) {
  const target = tokens(text);
  let score = 0;
  for (const word of queryWords) {
    if (target.includes(word)) score += 1;
    else if (word.length > 4 && target.some((candidate) => candidate.startsWith(word.slice(0, -1)) || word.startsWith(candidate.slice(0, -1)))) score += 0.55;
  }
  return score;
}

function fallbackPlaylistTitles(level, query) {
  const q = query.toLowerCase();
  if (/rag|retriev|chunk|vector|embedding|rerank|search/.test(q)) return ['RAG Playlist', 'Generative AI using LangChain'];
  if (/agent|tool|mcp|harness|context|orchestrat/.test(q)) return ['Agentic AI using LangGraph', 'Model Context Protocol', 'Agentic AI Projects'];
  if (/docker|container|deploy|devops|ci\/cd|incident|cloud|server/.test(q)) return ['Forward Deployed Engineer (FDE)', 'LLM Tracing & Observability'];
  if (/eval|quality|benchmark|regression|monitor|trace|observab/.test(q)) return ['LLM Tracing & Observability', 'RAG Playlist'];
  if (/fine.?tun|lora|distill|gradient|neural|transformer|attention|probab|linear algebra/.test(q)) return ['100 Days of Deep Learning', 'Neural Networks, Transformers & Math (visual)', 'Building LLMs from scratch'];
  if (/python|sql|postgres|numpy|pandas|data structure|algorithm/.test(q)) return ['100 Days of Python Programming', 'DSA with Python', 'Pandas Tutorials'];

  const byLevel = {
    0: ['100 Days of Python Programming', 'DSA with Python', 'Pandas Tutorials'],
    1: ['Neural Networks, Transformers & Math (visual)', 'Building LLMs from scratch', '100 Days of Deep Learning'],
    2: ['Generative AI using LangChain', 'Agentic AI using LangGraph'],
    3: ['Generative AI using LangChain', 'Agentic AI using LangGraph'],
    4: ['RAG Playlist', 'Generative AI using LangChain'],
    5: ['Agentic AI using LangGraph', 'Model Context Protocol', 'Agentic AI Projects'],
    6: ['Agentic AI using LangGraph', 'Model Context Protocol', 'LLM Tracing & Observability'],
    7: ['LLM Tracing & Observability', 'RAG Playlist'],
    8: ['Agentic AI using LangGraph', 'RAG Playlist'],
    9: ['Forward Deployed Engineer (FDE)', 'LLM Tracing & Observability'],
    10: ['LLM Tracing & Observability', 'Forward Deployed Engineer (FDE)'],
    11: ['Forward Deployed Engineer (FDE)', 'LLM Tracing & Observability'],
    12: ['Building LLMs from scratch', '100 Days of Deep Learning', 'Neural Networks, Transformers & Math (visual)'],
    13: ['100 Days of Deep Learning', 'Building LLMs from scratch'],
    14: ['Agentic AI Projects', 'Forward Deployed Engineer (FDE)'],
    15: ['Forward Deployed Engineer (FDE)', 'Agentic AI Projects', 'Agentic AI using LangGraph'],
  };
  return byLevel[level] || ['Featured talks', 'Agentic AI Projects'];
}

function withKind(video, kind) {
  const full = videoById[video.id] || video;
  return { ...full, ...video, kind };
}

export function recommendVideosForQuery(query, { level = null, limit = 2 } = {}) {
  const queryWords = expand(tokens(query));
  const ranked = allVideos
    .map((video) => {
      const titleScore = overlap(queryWords, video.title) * 3;
      const playlistScore = overlap(queryWords, `${video.playlistTitle} ${video.area}`) * 1.2;
      return { video, score: titleScore + playlistScore };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.video.index - b.video.index);

  if (ranked.length) {
    const topScore = ranked[0].score;
    return ranked
      .filter((item) => item.score >= Math.max(1.25, topScore * 0.48))
      .slice(0, limit)
      .map((item) => withKind(item.video, 'related'));
  }

  const fallback = fallbackPlaylistTitles(level, query)
    .map((title) => playlistByName.get(title.toLowerCase()))
    .filter(Boolean)
    .flatMap((playlist) => playlist.videos.slice(0, 1).map((video, index) => ({
      ...video,
      index: index + 1,
      playlistId: playlist.id,
      playlistTitle: playlist.title,
      channel: playlist.channel,
      area: playlist.area,
    })));
  return fallback.slice(0, limit).map((video) => withKind(video, 'playlist'));
}

export function videosForTopic(module, guide, topic) {
  const explicitlyMapped = (guide?.videos || [])
    .filter((entry) => entry.topic === topic.title && videoById[entry.id])
    .map((entry) => ({ ...videoById[entry.id], note: entry.note, kind: 'mapped' }));
  if (explicitlyMapped.length) return explicitlyMapped.slice(0, 2);

  const query = `${topic.title} ${topic.detail || ''}`;
  const related = recommendVideosForQuery(query, { level: module.level, limit: 2 });
  if (related.length) return related;

  return recommendVideosForQuery(`${module.name} ${module.outcome || ''}`, { level: module.level, limit: 2 });
}

export function videosForModule(module, limit = 4) {
  const refs = [];
  for (const topic of module.topics || []) {
    const video = videosForTopic(module, null, topic)[0];
    if (video && !refs.some((existing) => existing.id === video.id)) {
      refs.push({ id: video.id, topic: topic.title, note: video.kind === 'playlist' ? `Suggested reference from ${video.playlistTitle}` : `Related to ${topic.title}` });
    }
    if (refs.length >= limit) break;
  }
  return refs;
}
