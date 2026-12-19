import { useMemo, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { useSelector } from 'react-redux';
import {
  Box,
  Button,
  Card,
  Chip,
  FormControl,
  InputLabel,
  LinearProgress,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import HistoryRounded from '@mui/icons-material/HistoryRounded';
import StarRounded from '@mui/icons-material/StarRounded';
import MenuBookRounded from '@mui/icons-material/MenuBookRounded';
import WarningAmberRounded from '@mui/icons-material/WarningAmberRounded';
import StyleRounded from '@mui/icons-material/StyleRounded';
import ArticleRounded from '@mui/icons-material/ArticleRounded';
import { PageHeader, EmptyState } from '../components/common/Section';
import Markdown from '../components/common/Markdown';
import QACard from '../components/common/QACard';
import { fonts } from '../app/theme';
import { levels, modules, moduleById, pad2 } from '../services/curriculum';
import { selectAllQAs, selectGuides } from '../features/curriculum/selectors';
import { selectCompleted, selectDueRevision, selectStreaks, selectWeakModules, selectOverall } from '../features/progress/selectors';
import { isDue } from '../utils/srs';
import { pct, shortDate } from '../utils/format';
import { useCurriculumCorpus, useCurriculumGuides } from '../features/curriculum/useCurriculumCorpus';

export default function RevisionPage() {
  const completed = useSelector(selectCompleted);
  const dueRevision = useSelector(selectDueRevision);
  const weakModules = useSelector(selectWeakModules);
  const allQAs = useSelector(selectAllQAs);
  const guides = useSelector(selectGuides);
  const starred = useSelector((s) => s.progress.starred);
  const cards = useSelector((s) => s.progress.cards);
  const quizHistory = useSelector((s) => s.progress.quizHistory);
  const activity = useSelector((s) => s.progress.activity);
  const overall = useSelector(selectOverall);
  const streaks = useSelector(selectStreaks);

  const [source, setSource] = useState('completed');
  const [levelFilter, setLevelFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [openSheets, setOpenSheets] = useState({});

  const corpusStatus = useCurriculumCorpus(source === 'all' && levelFilter === 'all');
  const focusedGuideIds = useMemo(() => {
    const selectedModules = modules.filter((module) => (
      source === 'completed'
        ? Boolean(completed[module.id])
        : levelFilter !== 'all' && module.level === levelFilter
    ));
    const reviewedModuleIds = [...Object.keys(starred), ...Object.keys(cards)].map((key) => key.split('#')[0]);
    return [...new Set([...selectedModules.map((module) => module.id), ...reviewedModuleIds])];
  }, [source, levelFilter, completed, starred, cards]);
  const focusedGuidesLoading = useCurriculumGuides(focusedGuideIds);

  const starredQAs = useMemo(() => allQAs.filter((qa) => starred[qa.key]), [allQAs, starred]);
  const dueQAs = useMemo(() => allQAs.filter((qa) => isDue(cards[qa.key])), [allQAs, cards]);
  const weakList = useMemo(() => weakModules.map((w) => ({ ...w, module: moduleById[w.id] })).filter((w) => w.module), [weakModules]);

  const sheets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return modules
      .filter((m) => (source === 'completed' ? Boolean(completed[m.id]) : true))
      .filter((m) => levelFilter === 'all' || m.level === levelFilter)
      .map((m) => ({ module: m, guide: guides[m.id] }))
      .filter(({ guide }) => guide?.cheatsheet?.length)
      .map(({ module: m, guide }) => ({
        module: m,
        rows: guide.cheatsheet.filter((r) => !q || `${r.k} ${r.v}`.toLowerCase().includes(q)),
      }))
      .filter((s) => s.rows.length > 0);
  }, [modules, completed, guides, source, levelFilter, search]);

  const completedLevels = useMemo(() => levels.map((l) => ({
    level: l.level,
    done: l.modules.filter((m) => completed[m.id]).length,
    total: l.modules.length,
  })), [completed]);

  const stats = [
    { label: 'Guides completed', value: `${overall.done}/${overall.total}`, hint: `${overall.pct}% mastery` },
    { label: 'Due for revision', value: dueRevision.length, hint: 'completed 7+ days ago' },
    { label: 'Starred questions', value: starredQAs.length, hint: 'your must-remember list' },
    { label: 'Flashcards due', value: dueQAs.length, hint: 'from spaced repetition' },
    { label: 'Day streak', value: `${streaks.current}d`, hint: `longest ${streaks.longest}d` },
  ];

  return (
    <Box>
      <PageHeader
        eyebrow="Revision sheet"
        title="Come back to what you are about to forget"
        subtitle="One page that pulls together everything worth revisiting: guides that are old enough to need another pass, star-marked questions, due flashcards, weak spots and every cheatsheet you have unlocked."
      />

      {(corpusStatus === 'loading' || focusedGuidesLoading) && (
        <Card aria-live="polite" sx={{ p: 1.5, mb: 2 }}>
          <Typography variant="body2" sx={{ mb: 1 }}>Preparing revision guides and cheatsheets…</Typography>
          <LinearProgress />
        </Card>
      )}

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, 1fr)', sm: 'repeat(3, 1fr)', lg: 'repeat(5, 1fr)' }, gap: 1.5, mb: 3 }}>
        {stats.map((s) => (
          <Card key={s.label} sx={{ p: 1.75 }}>
            <Typography sx={{ fontFamily: fonts.mono, fontSize: '1.35rem', fontWeight: 500, lineHeight: 1.1 }}>{s.value}</Typography>
            <Typography sx={{ fontSize: '0.82rem', fontWeight: 600, mt: 0.4 }}>{s.label}</Typography>
            <Typography variant="caption">{s.hint}</Typography>
          </Card>
        ))}
      </Box>

      {/* Due for revision + Flashcards */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2, mb: 3.5 }}>
        <Card sx={{ p: 2.25 }}>
          <Stack direction="row" sx={{ alignItems: 'center', gap: 1, mb: 1.25 }}>
            <HistoryRounded fontSize="small" color="primary" />
            <Typography variant="h4" sx={{ flex: 1 }}>
              Guides due for a second pass
            </Typography>
          </Stack>
          {dueRevision.length === 0 ? (
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              Nothing is due yet. Completed guides enter this queue seven days after you finish them — keep marking guides complete to build a revision rhythm.
            </Typography>
          ) : (
            <Stack sx={{ gap: 1 }}>
              {dueRevision.map((r) => {
                const m = moduleById[r.id];
                if (!m) return null;
                return (
                  <Box key={r.id} sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 1.25, border: 1, borderColor: 'divider', borderRadius: '10px' }}>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography sx={{ fontWeight: 600, fontSize: '0.88rem' }} noWrap>
                        {m.idx} · {m.name}
                      </Typography>
                      <Typography variant="caption">
                        Completed {shortDate(r.day)} · {r.age} days ago
                      </Typography>
                    </Box>
                    <Button component={RouterLink} to={`/guides/${m.slug}`} size="small" variant="outlined">
                      Revisit
                    </Button>
                  </Box>
                );
              })}
            </Stack>
          )}
          <Box sx={{ mt: 1.75, pt: 1.5, borderTop: 1, borderColor: 'divider', display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            <Typography variant="body2" sx={{ flex: 1, fontSize: '0.86rem' }}>
              {dueQAs.length ? `${dueQAs.length} flashcard${dueQAs.length === 1 ? '' : 's'} are due for review.` : 'No flashcards are due right now.'}
            </Typography>
            <Button component={RouterLink} to="/interview?due=1" size="small" variant="outlined" startIcon={<StyleRounded />}>
              Review due cards
            </Button>
          </Box>
        </Card>

        <Card sx={{ p: 2.25 }}>
          <Stack direction="row" sx={{ alignItems: 'center', gap: 1, mb: 1.25 }}>
            <WarningAmberRounded fontSize="small" color="warning" />
            <Typography variant="h4" sx={{ flex: 1 }}>
              Weak areas & recent quizzes
            </Typography>
          </Stack>
          {weakList.length === 0 ? (
            <Typography variant="body2" sx={{ color: 'text.secondary', mb: 1.5 }}>
              No weak areas flagged yet. Rate interview cards “Again” or “Hard” and modules where recall is shaky will surface here.
            </Typography>
          ) : (
            <Stack sx={{ gap: 1, mb: 1.5 }}>
              {weakList.map(({ ...w }) => (
                <Box key={w.id} sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 1.25, border: 1, borderColor: 'divider', borderRadius: '10px' }}>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography sx={{ fontWeight: 600, fontSize: '0.88rem' }} noWrap>
                      {w.module.idx} · {w.module.name}
                    </Typography>
                    <Typography variant="caption">
                      {w.weak} weak rating{w.weak === 1 ? '' : 's'} across {w.reviews} review{w.reviews === 1 ? '' : 's'}
                    </Typography>
                  </Box>
                  <Button component={RouterLink} to={`/guides/${w.module.slug}`} size="small" variant="outlined">
                    Re-read
                  </Button>
                </Box>
              ))}
            </Stack>
          )}
          <Typography variant="overline" sx={{ color: 'text.secondary', fontSize: '0.66rem' }}>
            Quiz attempts
          </Typography>
          {quizHistory.length === 0 ? (
            <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5 }}>
              No quiz attempts yet. A 10-question quiz is a quick way to find blind spots.
            </Typography>
          ) : (
            <Stack sx={{ gap: 0.75, mt: 0.75 }}>
              {quizHistory.slice(0, 3).map((q, i) => {
                const s = pct(q.score, q.total);
                return (
                  <Stack key={`${q.at}-${i}`} direction="row" sx={{ alignItems: 'center', gap: 1 }}>
                    <Chip label={`${s}%`} size="small" color={s >= 70 ? 'success' : s >= 40 ? 'warning' : 'error'} sx={{ fontFamily: fonts.mono, minWidth: 52 }} />
                    <Typography variant="body2" sx={{ flex: 1, fontSize: '0.86rem' }}>
                      {q.score}/{q.total} · {shortDate(q.at)}
                    </Typography>
                  </Stack>
                );
              })}
            </Stack>
          )}
          <Box sx={{ mt: 1.5 }}>
            <Button component={RouterLink} to="/quiz" size="small" variant="outlined">
              Take a quiz
            </Button>
          </Box>
        </Card>
      </Box>

      {/* Coverage strip */}
      <Card sx={{ p: 2, mb: 3.5 }}>
        <Typography variant="overline" sx={{ color: 'text.secondary', fontSize: '0.66rem' }}>
          Coverage by level
        </Typography>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(3, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))', lg: 'repeat(5, minmax(0, 1fr))', xl: 'repeat(6, minmax(0, 1fr))' }, gap: 1, mt: 1 }}>
          {completedLevels.map((c) => {
            const l = levels[c.level];
            return (
              <Box
                key={c.level}
                component={RouterLink}
                to={`/levels/${c.level}`}
                sx={{ minWidth: 0, textDecoration: 'none', color: 'inherit', p: 1, borderRadius: '8px', border: 1, borderColor: c.done === c.total ? 'success.main' : 'divider', bgcolor: c.done ? 'studio.paper3' : 'transparent', '&:hover': { borderColor: 'primary.main' } }}
              >
                <Typography sx={{ fontFamily: fonts.mono, fontSize: '0.74rem', color: 'text.secondary' }}>L{pad2(c.level)}</Typography>
                <Typography sx={{ fontWeight: 600, fontSize: '0.82rem', mt: 0.1 }} noWrap>
                  {l.title}
                </Typography>
                <Typography variant="caption" sx={{ fontFamily: fonts.mono }}>
                  {c.done}/{c.total}
                </Typography>
              </Box>
            );
          })}
        </Box>
      </Card>

      {/* Starred questions */}
      <Box component="section" sx={{ mb: 4 }}>
        <Stack direction="row" sx={{ alignItems: 'center', gap: 1, mb: 1.5, flexWrap: 'wrap' }}>
          <StarRounded color="warning" />
          <Typography variant="h2" sx={{ flex: 1 }}>
            Starred questions
          </Typography>
          <Chip label={`${starredQAs.length} starred`} size="small" variant="outlined" />
        </Stack>
        {starredQAs.length === 0 ? (
          <EmptyState icon={<StarRounded />} title="No starred questions yet" action={<Button component={RouterLink} to="/interview" variant="outlined">Browse interview cards</Button>}>
            Star a question while reading a guide or practising in Interview mode and it will wait for you here.
          </EmptyState>
        ) : (
          <Stack sx={{ gap: 1.25 }}>
            {starredQAs.map((qa) => (
              <QACard key={qa.key} qa={qa} cardKey={qa.key} moduleName={qa.moduleName} moduleLevel={qa.moduleLevel} moduleId={qa.moduleId} />
            ))}
          </Stack>
        )}
      </Box>

      {/* Cheatsheets */}
      <Box component="section" sx={{ mb: 3 }}>
        <Stack direction="row" sx={{ alignItems: 'center', gap: 1, mb: 1.5, flexWrap: 'wrap' }}>
          <ArticleRounded color="primary" />
          <Typography variant="h2" sx={{ flex: 1 }}>
            Cheatsheet library
          </Typography>
          <Chip label={`${sheets.length} module${sheets.length === 1 ? '' : 's'}`} size="small" variant="outlined" />
        </Stack>
        <Card sx={{ p: 1.75, mb: 2 }}>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'minmax(0, 1fr) minmax(140px, 180px) minmax(0, 1fr)' }, gap: 1.5, alignItems: 'center' }}>
            <TextField fullWidth size="small" label="Search facts and commands" value={search} onChange={(e) => setSearch(e.target.value)} />
            <FormControl fullWidth size="small" sx={{ minWidth: 0 }}>
              <InputLabel id="rev-level">Level</InputLabel>
              <Select
                labelId="rev-level"
                label="Level"
                value={levelFilter}
                onChange={(e) => setLevelFilter(e.target.value)}
                MenuProps={{ slotProps: { paper: { sx: { maxHeight: 'min(60vh, 420px)', overflowY: 'auto' } } } }}
              >
                <MenuItem value="all">All levels</MenuItem>
                {levels.map((l) => (
                  <MenuItem key={l.level} value={l.level}>
                    {pad2(l.level)} · {l.title}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl fullWidth size="small" sx={{ minWidth: 0 }}>
              <InputLabel id="rev-source">Source</InputLabel>
              <Select labelId="rev-source" label="Source" value={source} onChange={(e) => setSource(e.target.value)}>
                <MenuItem value="completed">Completed guides only</MenuItem>
                <MenuItem value="all">Every loaded guide</MenuItem>
              </Select>
            </FormControl>
          </Box>
          <Stack direction="row" sx={{ gap: 0.75, mt: 1.25, flexWrap: 'wrap' }}>
            <Button size="small" variant="text" onClick={() => setOpenSheets(Object.fromEntries(sheets.map((s) => [s.module.id, true])))}>
              Expand all
            </Button>
            <Button size="small" variant="text" onClick={() => setOpenSheets({})}>
              Collapse all
            </Button>
          </Stack>
        </Card>
        {sheets.length === 0 ? (
          <EmptyState icon={<MenuBookRounded />} title="No cheatsheets match">
            {source === 'completed'
              ? 'Complete a guide (or switch the source to every loaded guide) to see its cheatsheet here.'
              : 'Try a different level or clear the search.'}
          </EmptyState>
        ) : (
          <Stack sx={{ gap: 1.5 }}>
            {sheets.map(({ module: m, rows }) => {
              const open = openSheets[m.id] ?? sheets.length <= 3;
              return (
                <Card key={m.id} sx={{ overflow: 'hidden' }}>
                  <Box
                    component="button"
                    type="button"
                    onClick={() => setOpenSheets((o) => ({ ...o, [m.id]: !open }))}
                    aria-expanded={open}
                    sx={{ width: '100%', display: 'flex', alignItems: 'center', gap: 1.25, p: 2, border: 0, bgcolor: open ? 'studio.paper3' : 'transparent', cursor: 'pointer', textAlign: 'left', color: 'inherit' }}
                  >
                    <Chip label={m.id} size="small" variant="outlined" sx={{ fontFamily: fonts.mono }} />
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography sx={{ fontWeight: 600, fontSize: '0.94rem' }} noWrap>
                        {m.idx} · {m.name}
                      </Typography>
                      <Typography variant="caption">
                        Level {pad2(m.level)} · {rows.length} fact{rows.length === 1 ? '' : 's'}
                      </Typography>
                    </Box>
                    <Typography variant="caption" sx={{ fontWeight: 600, color: 'primary.main' }}>
                      {open ? 'Hide' : 'Show'}
                    </Typography>
                  </Box>
                  {open && (
                    <Box sx={{ borderTop: 1, borderColor: 'divider' }}>
                      {rows.map((r, i) => (
                        <Box key={i} sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '220px 1fr' }, gap: { xs: 0.25, sm: 2 }, px: 2, py: 1.2, borderBottom: 1, borderColor: 'divider', '&:last-of-type': { borderBottom: 0 } }}>
                          <Typography sx={{ fontFamily: fonts.mono, fontSize: '0.8rem', color: 'primary.main', fontWeight: 500 }}>{r.k}</Typography>
                          <Markdown dense>{r.v}</Markdown>
                        </Box>
                      ))}
                    </Box>
                  )}
                </Card>
              );
            })}
          </Stack>
        )}
      </Box>

      <Card sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap', bgcolor: 'studio.paper3' }}>
        <Typography variant="body2" sx={{ flex: 1, minWidth: 220 }}>
          <strong>{Object.values(activity).reduce((a, n) => a + n, 0)}</strong> study actions across <strong>{Object.keys(activity).length}</strong> active day
          {Object.keys(activity).length === 1 ? '' : 's'}. {streaks.current > 0 ? `You are on a ${streaks.current}-day streak.` : 'Do one action today to start a streak.'}
        </Typography>
        <Button component={RouterLink} to="/study-plan" size="small" variant="outlined">
          Open study plan
        </Button>
      </Card>
    </Box>
  );
}
