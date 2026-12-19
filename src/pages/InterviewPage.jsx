import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import {
  Box,
  Button,
  Card,
  Chip,
  FormControl,
  InputAdornment,
  InputLabel,
  LinearProgress,
  MenuItem,
  Select,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import SearchRounded from '@mui/icons-material/SearchRounded';
import StyleRounded from '@mui/icons-material/StyleRounded';
import ShuffleRounded from '@mui/icons-material/ShuffleRounded';
import CheckCircleRounded from '@mui/icons-material/CheckCircleRounded';
import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';
import { PageHeader, EmptyState } from '../components/common/Section';
import QACard from '../components/common/QACard';
import { fonts } from '../app/theme';
import { levels, modules, pad2 } from '../services/curriculum';
import { selectAllQAs } from '../features/curriculum/selectors';
import { isDue } from '../utils/srs';
import { pct } from '../utils/format';
import { useCurriculumCorpus } from '../features/curriculum/useCurriculumCorpus';

const PAGE = 30;
const LEVELS = levels.map((l) => ({ value: l.level, label: `${pad2(l.level)} · ${l.title}` }));

export default function InterviewPage() {
  const corpusStatus = useCurriculumCorpus();
  const allQAs = useSelector(selectAllQAs);
  const cards = useSelector((s) => s.progress.cards);
  const starred = useSelector((s) => s.progress.starred);
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const [level, setLevel] = useState(params.get('level') ? Number(params.get('level')) : 'all');
  const [moduleId, setModuleId] = useState(params.get('module') || 'all');
  const [difficulty, setDifficulty] = useState('all');
  const [scope, setScope] = useState(params.get('due') ? 'due' : 'all');
  const [mode, setMode] = useState('list');
  const [visible, setVisible] = useState(PAGE);
  const [focus, setFocus] = useState(0);

  const targetKey = params.get('q');

  useEffect(() => {
    setModuleId(params.get('module') || 'all');
    setLevel(params.get('level') ? Number(params.get('level')) : 'all');
    setScope(params.get('due') ? 'due' : 'all');
  }, [params]);

  useEffect(() => {
    setVisible(PAGE);
  }, [query, level, moduleId, difficulty, scope]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allQAs.filter((qa) => {
      if (level !== 'all' && qa.moduleLevel !== level) return false;
      if (moduleId !== 'all' && qa.moduleId !== moduleId) return false;
      if (difficulty !== 'all' && (qa.level || 'basic') !== difficulty) return false;
      if (scope === 'due' && !isDue(cards[qa.key])) return false;
      if (scope === 'starred' && !starred[qa.key]) return false;
      if (scope === 'unseen' && cards[qa.key]) return false;
      if (!q) return true;
      return `${qa.q} ${qa.a} ${qa.moduleName}`.toLowerCase().includes(q);
    });
  }, [allQAs, query, level, moduleId, difficulty, scope, cards, starred]);

  const dueCount = useMemo(() => allQAs.filter((qa) => isDue(cards[qa.key])).length, [allQAs, cards]);
  const seenCount = useMemo(() => allQAs.filter((qa) => cards[qa.key]).length, [allQAs, cards]);
  const starredCount = Object.keys(starred).length;

  useEffect(() => {
    if (mode !== 'list' || !targetKey) return undefined;
    const t = setTimeout(() => {
      const el = document.getElementById(`qa-${targetKey}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 300);
    return () => clearTimeout(t);
  }, [mode, targetKey, filtered.length]);

  useEffect(() => {
    if (targetKey) {
      const i = filtered.findIndex((qa) => qa.key === targetKey);
      if (i >= 0) {
        setMode('focus');
        setFocus(i);
      }
    }
    // Only react to a new deep link, not to every filter edit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetKey]);

  const focusQA = filtered[focus];
  const grouped = useMemo(() => {
    const map = new Map();
    for (const qa of filtered.slice(0, visible)) {
      if (!map.has(qa.moduleId)) map.set(qa.moduleId, []);
      map.get(qa.moduleId).push(qa);
    }
    return [...map.entries()];
  }, [filtered, visible]);

  const setDue = () => {
    setScope(scope === 'due' ? 'all' : 'due');
    setParams(scope === 'due' ? {} : { due: '1' });
  };

  return (
    <Box>
      <PageHeader
        eyebrow="Interview preparation"
        title="Think it, say it, then check"
        subtitle="Every model answer from every guide in one place. Reveal answers only after you have said yours out loud, then rate recall to schedule it for revision."
      />

      {corpusStatus === 'loading' && (
        <Card aria-live="polite" sx={{ p: 1.5, mb: 2 }}>
          <Typography variant="body2" sx={{ mb: 1 }}>Preparing the interview question bank…</Typography>
          <LinearProgress />
        </Card>
      )}

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, 1fr)', sm: 'repeat(4, 1fr)' }, gap: 1.5, mb: 3 }}>
        {[
          { label: 'Questions in the bank', value: allQAs.length, hint: 'from all loaded guides' },
          { label: 'Due for review', value: dueCount, hint: 'spaced repetition queue' },
          { label: 'Starred', value: starredCount, hint: 'your priority list' },
          { label: 'Seen at least once', value: seenCount, hint: `${pct(seenCount, allQAs.length)}% of the bank` },
        ].map((s) => (
          <Card key={s.label} sx={{ p: 1.75 }}>
            <Typography sx={{ fontFamily: fonts.mono, fontSize: '1.25rem', fontWeight: 500 }}>{s.value}</Typography>
            <Typography sx={{ fontSize: '0.82rem', fontWeight: 600, mt: 0.25 }}>{s.label}</Typography>
            <Typography variant="caption">{s.hint}</Typography>
          </Card>
        ))}
      </Box>

      <Card sx={{ p: 2, mb: 3 }}>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1.5fr 0.9fr 1fr' }, gap: 1.5 }}>
          <TextField
            size="small"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search questions and answers…"
            aria-label="Search interview questions"
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchRounded fontSize="small" />
                </InputAdornment>
              ),
            }}
          />
          <FormControl size="small">
            <InputLabel id="qa-level">Level</InputLabel>
            <Select
              labelId="qa-level"
              label="Level"
              value={level}
              onChange={(e) => setLevel(e.target.value)}
              MenuProps={{ slotProps: { paper: { sx: { maxHeight: 'min(60vh, 420px)', overflowY: 'auto' } } } }}
            >
              <MenuItem value="all">All levels</MenuItem>
              {LEVELS.map((l) => (
                <MenuItem key={l.value} value={l.value}>
                  {l.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <FormControl size="small">
            <InputLabel id="qa-module">Module</InputLabel>
            <Select
              labelId="qa-module"
              label="Module"
              value={moduleId}
              onChange={(e) => setModuleId(e.target.value)}
              MenuProps={{ slotProps: { paper: { sx: { maxHeight: 360 } } } }}
            >
              <MenuItem value="all">All modules</MenuItem>
              {modules
                .filter((m) => level === 'all' || m.level === level)
                .map((m) => (
                  <MenuItem key={m.id} value={m.id}>
                    {m.id} · {m.name}
                  </MenuItem>
                ))}
            </Select>
          </FormControl>
        </Box>
        <Stack direction="row" sx={{ gap: 1, mt: 1.5, flexWrap: 'wrap', alignItems: 'center' }}>
          <Chip label="All" size="small" color={scope === 'all' ? 'primary' : 'default'} variant={scope === 'all' ? 'filled' : 'outlined'} onClick={() => setScope('all')} />
          <Chip label={`Due now · ${dueCount}`} size="small" color={scope === 'due' ? 'primary' : 'default'} variant={scope === 'due' ? 'filled' : 'outlined'} onClick={setDue} />
          <Chip label={`Starred · ${starredCount}`} size="small" color={scope === 'starred' ? 'primary' : 'default'} variant={scope === 'starred' ? 'filled' : 'outlined'} onClick={() => setScope('starred')} />
          <Chip label="Not practised" size="small" color={scope === 'unseen' ? 'primary' : 'default'} variant={scope === 'unseen' ? 'filled' : 'outlined'} onClick={() => setScope('unseen')} />
          <Box sx={{ flex: 1 }} />
          <ToggleButtonGroup size="small" exclusive value={difficulty} onChange={(_, v) => v && setDifficulty(v)} aria-label="Difficulty filter">
            <ToggleButton value="all">Any</ToggleButton>
            <ToggleButton value="basic">Basic</ToggleButton>
            <ToggleButton value="intermediate">Intermediate</ToggleButton>
            <ToggleButton value="advanced">Advanced</ToggleButton>
          </ToggleButtonGroup>
          <ToggleButtonGroup size="small" exclusive value={mode} onChange={(_, v) => v && setMode(v)} aria-label="View mode">
            <ToggleButton value="list">List</ToggleButton>
            <ToggleButton value="focus">Focus</ToggleButton>
          </ToggleButtonGroup>
        </Stack>
        <Stack direction="row" sx={{ gap: 1, mt: 1.25, flexWrap: 'wrap', alignItems: 'center' }}>
          <Typography variant="caption">
            {filtered.length} question{filtered.length === 1 ? '' : 's'} match
          </Typography>
          <Button size="small" variant="outlined" startIcon={<ShuffleRounded />} onClick={() => { setFocus(Math.floor(Math.random() * Math.max(filtered.length, 1))); setMode('focus'); }}>
            Random question
          </Button>
          {filtered.length > 0 && (
            <Button size="small" variant="outlined" startIcon={<StyleRounded />} onClick={() => { setFocus(0); setMode('focus'); }}>
              Practise these
            </Button>
          )}
        </Stack>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<StyleRounded />}
          title="No questions match these filters"
          action={
            <Button
              variant="contained"
              onClick={() => {
                setQuery('');
                setLevel('all');
                setModuleId('all');
                setDifficulty('all');
                setScope('all');
              }}
            >
              Clear filters
            </Button>
          }
        >
          {allQAs.length === 0
            ? 'The content library is still loading in the background. Give it a second, or open a guide and come back.'
            : 'Try another level, a shorter search phrase, or clear the due/starred filter.'}
        </EmptyState>
      ) : mode === 'focus' && focusQA ? (
        <Box>
          <Card sx={{ p: 2, mb: 2, display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
            <Typography variant="body2" sx={{ fontWeight: 600, flex: 1 }}>
              Card {focus + 1} of {filtered.length}
            </Typography>
            <Chip label={focusQA.moduleId} size="small" variant="outlined" sx={{ fontFamily: fonts.mono }} />
            <Chip label={focusQA.moduleName} size="small" variant="outlined" />
            <Chip label={focusQA.level || 'basic'} size="small" variant="outlined" sx={{ textTransform: 'capitalize' }} />
            <Button size="small" variant="outlined" startIcon={<ShuffleRounded />} onClick={() => setFocus(Math.floor(Math.random() * filtered.length))}>
              Shuffle
            </Button>
          </Card>
          <QACard
            key={focusQA.key}
            qa={focusQA}
            cardKey={focusQA.key}
            moduleName={focusQA.moduleName}
            moduleLevel={focusQA.moduleLevel}
            moduleId={focusQA.moduleId}
            defaultRevealed={Boolean(targetKey && targetKey === focusQA.key)}
            onRated={() => {
              if (focus < filtered.length - 1) setTimeout(() => setFocus((i) => Math.min(i + 1, filtered.length - 1)), 250);
            }}
          />
          <Stack direction="row" sx={{ justifyContent: 'space-between', gap: 1.5, mt: 2 }}>
            <Button variant="outlined" startIcon={<ArrowBackRounded />} disabled={focus === 0} onClick={() => setFocus((i) => Math.max(0, i - 1))}>
              Previous
            </Button>
            <Button variant="outlined" endIcon={<ArrowForwardRounded />} disabled={focus >= filtered.length - 1} onClick={() => setFocus((i) => Math.min(filtered.length - 1, i + 1))}>
              Next
            </Button>
          </Stack>
        </Box>
      ) : (
        <Stack sx={{ gap: 2.5 }}>
          {grouped.map(([id, list]) => {
            const m = modules.find((x) => x.id === id);
            return (
              <Box key={id}>
                <Stack direction="row" sx={{ alignItems: 'center', gap: 1, mb: 1, flexWrap: 'wrap' }}>
                  <Typography variant="overline" sx={{ color: 'primary.main', fontFamily: fonts.mono }}>
                    {id}
                  </Typography>
                  <Typography variant="h4" sx={{ flex: 1, minWidth: 160 }}>
                    {m?.name || id}
                  </Typography>
                  <Chip label={`${list.length} in view`} size="small" variant="outlined" />
                  {m && <Chip label={`Level ${pad2(m.level)}`} size="small" />}
                </Stack>
                <Stack sx={{ gap: 1.25 }}>
                  {list.map((qa) => (
                    <QACard
                      key={qa.key}
                      qa={qa}
                      cardKey={qa.key}
                      moduleName={qa.moduleName}
                      moduleLevel={qa.moduleLevel}
                      moduleId={qa.moduleId}
                      defaultRevealed={qa.key === targetKey}
                    />
                  ))}
                </Stack>
              </Box>
            );
          })}
          {visible < filtered.length && (
            <Box sx={{ textAlign: 'center', mt: 1 }}>
              <Button variant="contained" onClick={() => setVisible((v) => v + PAGE)}>
                Load {Math.min(PAGE, filtered.length - visible)} more
              </Button>
              <Typography variant="caption" sx={{ display: 'block', mt: 0.75 }}>
                Showing {Math.min(visible, filtered.length)} of {filtered.length}
              </Typography>
            </Box>
          )}
          {visible >= filtered.length && filtered.length > 0 && (
            <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'center', gap: 1, color: 'text.secondary' }}>
              <CheckCircleRounded fontSize="small" color="success" />
              <Typography variant="caption">You reached the end of this selection.</Typography>
            </Stack>
          )}
        </Stack>
      )}
    </Box>
  );
}
