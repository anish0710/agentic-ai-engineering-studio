import { useEffect, useMemo, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Box, Chip, Dialog, DialogContent, InputAdornment, LinearProgress, List, ListItemButton, ListItemText, TextField, Typography } from '@mui/material';
import SearchRounded from '@mui/icons-material/SearchRounded';
import { fonts } from '../../app/theme';
import { PHASES, levels, modules, pad2, playlists, projects as allProjects } from '../../services/curriculum';
import { slugify } from '../../utils/format';
import { useCurriculumCorpus } from '../../features/curriculum/useCurriculumCorpus';

const QUICK = [
  { type: 'Page', title: 'Dashboard', sub: 'Mastery overview and continue studying', to: '/' },
  { type: 'Page', title: 'Roadmap', sub: `${levels.length} levels · ${PHASES.length} phases · ${allProjects.length} capstones`, to: '/roadmap' },
  { type: 'Page', title: 'Interview cards', sub: 'Flashcards with model answers and SRS', to: '/interview' },
  { type: 'Page', title: 'Timed quiz', sub: 'Practice multiple-choice questions', to: '/quiz' },
  { type: 'Page', title: 'Projects', sub: 'Capstones and portfolio builds', to: '/projects' },
  { type: 'Page', title: 'Video library', sub: '15 playlists mapped to the roadmap', to: '/videos' },
  { type: 'Page', title: 'Revision sheet', sub: 'Cheatsheets, due revision and weak spots', to: '/revision' },
  { type: 'Page', title: 'Study plan', sub: 'Goal, streak, coverage and next up', to: '/study-plan' },
  { type: 'Page', title: 'Code examples', sub: 'Runnable snippets from every guide', to: '/examples' },
  { type: 'Page', title: 'Settings', sub: 'Theme, accent, study defaults and backup', to: '/settings' },
];

const TYPE_COLOR = {
  Page: 'default',
  Guide: 'primary',
  Topic: 'secondary',
  Project: 'success',
  Question: 'warning',
  Code: 'info',
  Video: 'error',
};

const EMPTY_INDEX = { guideItems: [], topicItems: [], projectItems: [], qaItems: [], exampleItems: [], videoItems: [] };

// Memoized index creation
const buildIndex = (guides) => {
  const guideItems = [];
  const topicItems = [];
  const projectItems = [];
  const qaItems = [];
  const exampleItems = [];
  const videoItems = [];

  for (const m of modules) {
    guideItems.push({
      type: 'Guide',
      title: `${m.idx} · ${m.name}`,
      sub: `${pad2(m.level)} · ${m.topics.length} topics · ${m.sessions} sessions`,
      to: `/guides/${m.slug}`,
      extra: `${m.id} ${m.name}`,
    });
    for (const t of m.topics) {
      topicItems.push({
        type: 'Topic',
        title: t.title,
        sub: `${m.id} · ${m.name}`,
        to: `/guides/${m.slug}?topic=${encodeURIComponent(slugify(t.title))}`,
        extra: `${t.detail || ''} ${m.name}`,
      });
    }
    const g = guides[m.id];
    if (g) {
      (g.interview || []).forEach((qa, i) => {
        const key = `${m.id}#${i}`;
        qaItems.push({
          type: 'Question',
          title: qa.q,
          sub: `${m.id} · ${m.name} · ${qa.level || 'concept'}`,
          to: `/interview?q=${encodeURIComponent(key)}`,
          extra: `${(qa.a || '').replace(/[`*#]/g, ' ').slice(0, 220)}`,
        });
      });
      (g.codeExamples || []).forEach((c, i) => {
        exampleItems.push({
          type: 'Code',
          title: c.title,
          sub: `${m.id} · ${m.name} · ${c.language}`,
          to: `/examples?module=${m.id}&focus=${i}`,
          extra: `${c.language} ${(c.explanation || '').slice(0, 160)}`,
        });
      });
    }
  }

  for (const p of allProjects) {
    projectItems.push({
      type: 'Project',
      title: p.title,
      sub: p.eyebrow,
      to: `/projects/${p.key}`,
      extra: `${(p.items || []).map((it) => `${it.title} ${it.detail}`).join(' ')} ${p.result || ''}`,
    });
  }

  for (const pl of playlists) {
    for (const v of pl.videos) {
      videoItems.push({
        type: 'Video',
        title: v.title,
        sub: `${pl.title} · ${pl.channel}${v.duration ? ` · ${v.duration}` : ''}`,
        to: `/videos?v=${v.id}`,
        extra: pl.title,
      });
    }
  }
  return { guideItems, topicItems, projectItems, qaItems, exampleItems, videoItems };
};

// Cached index to avoid re-running on every render
let cachedIndex = null;

export default function SearchDialog({ open, onClose }) {
  const corpusStatus = useCurriculumCorpus(open);
  const navigate = useNavigate();
  const guides = useSelector((s) => s.curriculum.guides);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef(null);
  const listRef = useRef(null);

  const index = useMemo(() => {
    if (!open) return EMPTY_INDEX;
    if (!cachedIndex) cachedIndex = buildIndex(guides);
    return cachedIndex;
  }, [open, guides]);

  const { groups, flat } = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return { groups: [{ label: 'Jump to', items: QUICK }], flat: QUICK };
    }
    const tokens = q.split(/\s+/).filter(Boolean);
    const match = (item) => {
      const hay = `${item.title} ${item.sub || ''} ${item.extra || ''}`.toLowerCase();
      return tokens.every((t) => hay.includes(t));
    };
    const take = (arr, label, limit = 6) => ({ label, items: arr.filter(match).slice(0, limit) });
    const gs = [
      take(index.guideItems, 'Guides'),
      take(index.topicItems, 'Topics'),
      take(index.projectItems, 'Projects'),
      take(index.qaItems, 'Interview questions'),
      take(index.exampleItems, 'Code examples'),
      take(index.videoItems, 'Videos'),
    ].filter((g) => g.items.length);
    const all = gs.flatMap((g) => g.items);
    return { groups: gs, flat: all };
  }, [index, query]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActive(0);
      const t = setTimeout(() => inputRef.current?.focus(), 40);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [open]);

  useEffect(() => {
    setActive(0);
  }, [query]);

  useEffect(() => {
    const el = listRef.current?.querySelector('[data-active="true"]');
    if (el && typeof el.scrollIntoView === 'function') el.scrollIntoView({ block: 'nearest' });
  }, [active, groups]);

  const choose = (item) => {
    if (!item) return;
    navigate(item.to);
    onClose();
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => (flat.length ? (i + 1) % flat.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => (flat.length ? (i - 1 + flat.length) % flat.length : 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      choose(flat[active]);
    }
  };

  let running = 0;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="md"
      aria-label="Search the studio"
      slotProps={{ paper: { sx: { borderRadius: '14px', border: 1, borderColor: 'divider', mt: { xs: 1, sm: -10 }, mx: { xs: 1.5, sm: 'auto' }, maxHeight: '82vh' } } }}
    >
      <DialogContent sx={{ p: 0, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
        <Box sx={{ p: 1.5, borderBottom: 1, borderColor: 'divider' }}>
          <TextField
            inputRef={inputRef}
            autoFocus
            fullWidth
            size="small"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Search guides, topics, questions, projects, code, videos…"
            aria-label="Search"
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchRounded fontSize="small" />
                </InputAdornment>
              ),
              endAdornment: (
                <InputAdornment position="end">
                  <Box component="kbd" sx={{ fontFamily: fonts.mono, fontSize: '0.68rem', border: 1, borderColor: 'divider', borderRadius: '4px', px: 0.6, py: 0.15, color: 'text.secondary' }}>
                    Esc
                  </Box>
                </InputAdornment>
              ),
            }}
            sx={{ '& fieldset': { border: 0 }, '& input': { fontSize: '0.95rem' } }}
          />
          {open && corpusStatus === 'loading' && <LinearProgress sx={{ mt: 0.75 }} />}
        </Box>

        <Box ref={listRef} sx={{ overflowY: 'auto', flex: 1, minHeight: 120, py: 1 }}>
          {flat.length === 0 ? (
            <Box sx={{ px: 2.5, py: 5, textAlign: 'center' }}>
              <Typography sx={{ fontWeight: 600 }}>No matches for “{query}”</Typography>
              <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5 }}>
                Try a topic name, module id (e.g. M5.4), question phrase or video title.
              </Typography>
            </Box>
          ) : (
            groups.map((group) => {
              const start = running;
              running += group.items.length;
              return (
                <Box key={group.label} sx={{ mb: 0.5 }}>
                  <Typography variant="overline" sx={{ display: 'block', px: 2.25, pt: 1, pb: 0.25, color: 'text.secondary', fontSize: '0.68rem' }}>
                    {group.label} · {group.items.length}
                  </Typography>
                  <List dense disablePadding>
                    {group.items.map((item, j) => {
                      const idx = start + j;
                      const isActive = idx === active;
                      return (
                        <ListItemButton
                          key={`${item.type}-${item.to}-${item.title}-${j}`}
                          data-active={isActive ? 'true' : 'false'}
                          selected={isActive}
                          onMouseEnter={() => setActive(idx)}
                          onClick={() => choose(item)}
                          sx={{ px: 2.25, py: 0.9, alignItems: 'flex-start', '&.Mui-selected': { bgcolor: 'studio.paper3' } }}
                        >
                          <Chip
                            label={item.type}
                            size="small"
                            color={TYPE_COLOR[item.type] || 'default'}
                            variant="outlined"
                            sx={{ mr: 1.5, mt: 0.15, height: 22, minWidth: 58, fontSize: '0.68rem', flexShrink: 0 }}
                          />
                          <ListItemText
                            primary={item.title}
                            secondary={item.sub}
                            primaryTypographyProps={{ fontWeight: 600, fontSize: '0.88rem', noWrap: true }}
                            secondaryTypographyProps={{ fontSize: '0.76rem', noWrap: true }}
                            sx={{ my: 0, minWidth: 0 }}
                          />
                        </ListItemButton>
                      );
                    })}
                  </List>
                </Box>
              );
            })
          )}
        </Box>
        <Box sx={{ px: 2, py: 1, borderTop: 1, borderColor: 'divider', display: 'flex', gap: 2, flexWrap: 'wrap', color: 'text.secondary', fontSize: '0.72rem' }}>
          <span>↑↓ navigate</span>
          <span>↵ open</span>
          <span>Esc close</span>
          <span>Ctrl / ⌘ + K reopen</span>
          <span style={{ marginLeft: 'auto' }}>{modules.length} modules · {levels.length} levels</span>
        </Box>
      </DialogContent>
    </Dialog>
  );
}
