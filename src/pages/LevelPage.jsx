import { useEffect, useMemo, useState } from 'react';
import { Link as RouterLink, useParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  Box,
  Button,
  Card,
  CardActionArea,
  Checkbox,
  Chip,
  Collapse,
  Divider,
  IconButton,
  LinearProgress,
  Stack,
  Typography,
} from '@mui/material';
import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import CheckCircleRounded from '@mui/icons-material/CheckCircleRounded';
import RadioButtonUncheckedRounded from '@mui/icons-material/RadioButtonUncheckedRounded';
import MenuBookRounded from '@mui/icons-material/MenuBookRounded';
import QuizRounded from '@mui/icons-material/QuizRounded';
import RocketLaunchRounded from '@mui/icons-material/RocketLaunchRounded';
import { PageHeader } from '../components/common/Section';
import { fonts } from '../app/theme';
import { levels, pad2, topicKey, totalSessions } from '../services/curriculum';
import { toggleTopic, toggleComplete } from '../features/progress/progressSlice';
import { selectCompleted, selectLevelProgress } from '../features/progress/selectors';
import { cleanTitle } from '../utils/format';

function ModuleCard({ module: m, defaultOpen = false }) {
  const dispatch = useDispatch();
  const [open, setOpen] = useState(defaultOpen);
  const completed = useSelector(selectCompleted);
  const topics = useSelector((s) => s.progress.topics);
  const done = Boolean(completed[m.id]);
  const checked = m.topics.reduce((a, t) => a + (topics[topicKey(m.id, t.title)] ? 1 : 0), 0);

  return (
    <Card sx={{ overflow: 'hidden', borderColor: done ? 'success.main' : 'divider' }}>
      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, p: { xs: 1.75, sm: 2.25 }, flexWrap: 'wrap' }}>
        <Box
          sx={{
            width: 40,
            height: 40,
            borderRadius: '10px',
            bgcolor: done ? 'success.main' : 'studio.paper3',
            color: done ? '#fff' : 'text.secondary',
            display: 'grid',
            placeItems: 'center',
            fontFamily: fonts.mono,
            fontSize: '0.82rem',
            fontWeight: 500,
            flexShrink: 0,
          }}
        >
          {m.idx}
        </Box>
        <Box sx={{ flex: 1, minWidth: 200 }}>
          <Stack direction="row" sx={{ alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            <Typography variant="h4" component="h3" sx={{ flex: 1, minWidth: 160 }}>
              {m.name}
            </Typography>
            <Chip label={m.id} size="small" variant="outlined" sx={{ fontFamily: fonts.mono }} />
          </Stack>
          <Stack direction="row" sx={{ gap: 0.75, mt: 0.75, flexWrap: 'wrap', alignItems: 'center' }}>
            <Chip label={`${m.sessions} sessions`} size="small" />
            <Chip label={`${m.topics.length} topics`} size="small" variant="outlined" />
            {m.supplement && <Chip label="Supplement" size="small" color="info" variant="outlined" />}
            {done && <Chip label="Completed" size="small" color="success" variant="outlined" icon={<CheckCircleRounded />} />}
            {m.topics.length > 0 && (
              <Typography variant="caption" sx={{ color: 'text.secondary', ml: 0.5 }}>
                {checked}/{m.topics.length} topics checked
              </Typography>
            )}
          </Stack>
          {m.outcome && (
            <Typography variant="body2" sx={{ color: 'text.secondary', mt: 1 }}>
              {m.outcome}
            </Typography>
          )}
        </Box>
        <Stack direction="row" sx={{ gap: 0.5, alignItems: 'center', ml: 'auto' }}>
          <Button component={RouterLink} to={`/guides/${m.slug}`} size="small" variant="contained" startIcon={<MenuBookRounded />}>
            Open guide
          </Button>
          <IconButton
            size="small"
            aria-label={`${open ? 'Hide' : 'Show'} topics for ${m.name}`}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            <ExpandMoreRounded sx={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }} />
          </IconButton>
        </Stack>
      </Box>
      <Collapse in={open} unmountOnExit>
        <Divider />
        <Box sx={{ p: { xs: 1.75, sm: 2.25 }, bgcolor: 'background.default' }}>
          <Stack direction="row" sx={{ alignItems: 'center', gap: 1, mb: 1.25, flexWrap: 'wrap' }}>
            <Typography variant="overline" sx={{ color: 'text.secondary', fontSize: '0.68rem', flex: 1 }}>
              Topics in this module
            </Typography>
            <Button
              size="small"
              variant={done ? 'outlined' : 'contained'}
              color={done ? 'success' : 'primary'}
              startIcon={done ? <CheckCircleRounded /> : <RadioButtonUncheckedRounded />}
              onClick={() => dispatch(toggleComplete(m.id))}
            >
              {done ? 'Completed' : 'Mark guide complete'}
            </Button>
          </Stack>
          <Stack sx={{ gap: 0.75 }}>
            {m.topics.map((t) => {
              const key = topicKey(m.id, t.title);
              const isChecked = Boolean(topics[key]);
              return (
                <Box
                  key={t.title}
                  sx={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 0.75,
                    p: 1,
                    pr: 1.5,
                    borderRadius: '8px',
                    bgcolor: isChecked ? 'studio.paper3' : 'transparent',
                    '&:hover': { bgcolor: 'studio.paper3' },
                  }}
                >
                  <Checkbox
                    size="small"
                    checked={isChecked}
                    onChange={() => dispatch(toggleTopic(key))}
                    inputProps={{ 'aria-label': `Mark topic ${t.title} as covered` }}
                    sx={{ p: 0.5, mt: -0.25 }}
                  />
                  <Box sx={{ minWidth: 0 }}>
                    <Typography sx={{ fontSize: '0.88rem', fontWeight: 600, textDecoration: isChecked ? 'line-through' : 'none', color: isChecked ? 'text.secondary' : 'text.primary' }}>
                      {t.title}
                    </Typography>
                    {t.detail && (
                      <Typography variant="body2" sx={{ color: 'text.secondary', fontSize: '0.82rem', mt: 0.15 }}>
                        {t.detail}
                      </Typography>
                    )}
                  </Box>
                </Box>
              );
            })}
          </Stack>
          <Box sx={{ mt: 1.5 }}>
            <Button component={RouterLink} to={`/guides/${m.slug}`} size="small" endIcon={<ArrowForwardRounded />}>
              Read the full guide, code, animations and interview questions
            </Button>
          </Box>
        </Box>
      </Collapse>
    </Card>
  );
}

export default function LevelPage() {
  const { level: levelParam } = useParams();
  const index = Number(levelParam);
  const level = Number.isInteger(index) ? levels[index] : null;
  const completed = useSelector(selectCompleted);
  const progress = useSelector(selectLevelProgress);
  const [openAll, setOpenAll] = useState(false);

  useEffect(() => {
    setOpenAll(false);
  }, [levelParam]);

  const levelProg = level ? progress[level.level] : null;
  if (!level || !levelProg) {
    return (
      <Box sx={{ textAlign: 'center', py: 8 }}>
        <Typography variant="h1">Level not found</Typography>
        <Typography sx={{ color: 'text.secondary', mt: 1 }}>There is no level “{levelParam}”. The roadmap runs from 0 to {levels.length - 1}.</Typography>
        <Button component={RouterLink} to="/roadmap" variant="contained" sx={{ mt: 2 }}>
          Back to roadmap
        </Button>
      </Box>
    );
  }

  const pct = Math.round(levelProg.pct * 100);
  const firstIncomplete = level.modules.find((m) => !completed[m.id]) || level.modules[0];
  const allDone = levelProg.done === levelProg.total && levelProg.total > 0;

  return (
    <Box>
      <Button component={RouterLink} to="/roadmap" size="small" startIcon={<ArrowBackRounded />} sx={{ mb: 2, color: 'text.secondary' }}>
        Roadmap
      </Button>

      <Box sx={{ position: 'relative', pl: { xs: 2, sm: 2.5 }, mb: 3.5 }}>
        <Box sx={{ position: 'absolute', left: 0, top: 4, bottom: 4, width: 4, borderRadius: 2, bgcolor: level.phaseColor }} />
        <Typography variant="overline" sx={{ color: 'text.secondary' }}>
          {level.eyebrow || `Level ${pad2(level.level)} · ${level.phase}`}
        </Typography>
        <Typography variant="h1">
          <Box component="span" sx={{ fontFamily: fonts.mono, color: 'text.secondary', fontSize: '0.55em', mr: 1.25, verticalAlign: 'middle' }}>
            {pad2(level.level)}
          </Box>
          {level.title}
        </Typography>
        <Typography variant="subtitle1" sx={{ mt: 1.25, maxWidth: '78ch' }}>
          {level.scope}
        </Typography>
        <Stack direction="row" sx={{ gap: 0.75, mt: 2, flexWrap: 'wrap', alignItems: 'center' }}>
          <Chip label={level.phase} size="small" sx={{ bgcolor: level.phaseColor, color: '#fff', fontWeight: 600 }} />
          <Chip label={`${level.sessions} sessions`} size="small" variant="outlined" />
          <Chip label={`${level.modules.length} modules`} size="small" variant="outlined" />
          <Chip label={`${level.modules.reduce((a, m) => a + m.topics.length, 0)} topics`} size="small" variant="outlined" />
          <Chip label={`Interview ${level.interviewWeight}/10`} size="small" variant="outlined" />
          <Chip label={`On the job ${level.jobWeight}/10`} size="small" variant="outlined" />
        </Stack>
        <Stack direction="row" sx={{ gap: 1.25, mt: 2.5, flexWrap: 'wrap' }}>
          <Button component={RouterLink} to={`/guides/${firstIncomplete.slug}`} variant="contained" startIcon={<MenuBookRounded />}>
            {allDone ? 'Review this level' : levelProg.done ? 'Continue this level' : 'Start this level'}
          </Button>
          {level.projects[0] && (
            <Button component={RouterLink} to={`/projects/${level.projects[0].key}`} variant="outlined" startIcon={<RocketLaunchRounded />}>
              {level.projects.length === 1 ? 'Open capstone' : `Open ${level.projects.length} capstones`}
            </Button>
          )}
          <Button component={RouterLink} to={`/quiz?levels=${level.level}`} variant="outlined" startIcon={<QuizRounded />}>
            Quiz this level
          </Button>
        </Stack>
      </Box>

      {/* Facts + weights */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' }, gap: 2, mb: 2 }}>
        {(level.facts || []).map((f) => (
          <Card key={f.label} sx={{ p: 2 }}>
            <Typography variant="overline" sx={{ color: 'text.secondary', fontSize: '0.66rem' }}>
              {f.label}
            </Typography>
            <Typography sx={{ fontFamily: fonts.display, fontWeight: 600, fontSize: '1.05rem', mt: 0.25 }}>{f.value}</Typography>
          </Card>
        ))}
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1.1fr 1fr 1fr' }, gap: 2, mb: 4 }}>
        <Card sx={{ p: 2.25 }}>
          <Typography variant="overline" sx={{ color: 'text.secondary', fontSize: '0.66rem' }}>
            Progress
          </Typography>
          <Stack direction="row" sx={{ alignItems: 'baseline', gap: 1, mt: 0.25 }}>
            <Typography sx={{ fontFamily: fonts.display, fontWeight: 600, fontSize: '1.6rem' }}>{pct}%</Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              {levelProg.done} of {levelProg.total} guides complete
            </Typography>
          </Stack>
          <LinearProgress variant="determinate" value={pct} sx={{ mt: 1.25, '& .MuiLinearProgress-bar': { bgcolor: level.phaseColor } }} />
          <Typography variant="caption" sx={{ display: 'block', mt: 1 }}>
            Prerequisites: {level.prerequisiteLevels.length === 0 ? 'none — this is the start' : level.prerequisiteLevels.map((n) => `Level ${pad2(n)}`).join(', ')}
          </Typography>
        </Card>
        {(level.weights || []).map((w) => (
          <Card key={w.title} sx={{ p: 2.25 }}>
            <Stack direction="row" sx={{ alignItems: 'baseline', gap: 1 }}>
              <Typography variant="h4" sx={{ flex: 1 }}>
                {w.title}
              </Typography>
              <Typography sx={{ fontFamily: fonts.mono, fontWeight: 500, color: 'primary.main' }}>{w.score}</Typography>
            </Stack>
            <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.75 }}>
              {w.reason}
            </Typography>
          </Card>
        ))}
      </Box>

      {/* Modules */}
      <Stack direction="row" sx={{ alignItems: 'center', gap: 1, mb: 1.75, flexWrap: 'wrap' }}>
        <Typography variant="h2" sx={{ flex: 1 }}>
          Modules in this level
        </Typography>
        <Button size="small" variant="outlined" onClick={() => setOpenAll((v) => !v)}>
          {openAll ? 'Collapse topics' : 'Expand all topics'}
        </Button>
      </Stack>
      <Stack sx={{ gap: 1.5, mb: 4 }} key={`modules-${level.level}-${openAll}`}>
        {level.modules.map((m, i) => (
          <ModuleCard key={m.id} module={m} defaultOpen={openAll || i === 0} />
        ))}
      </Stack>

      {/* Capstones */}
      {level.projects.length > 0 && (
        <Box sx={{ mb: 4 }}>
          <Typography variant="h2" sx={{ mb: 1.75 }}>
            Capstone project{level.projects.length === 1 ? '' : 's'}
          </Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)' }, gap: 2 }}>
            {level.projects.map((p) => (
              <Card key={p.key} sx={{ borderLeft: 4, borderLeftColor: level.phaseColor }}>
                <CardActionArea component={RouterLink} to={`/projects/${p.key}`} sx={{ p: 2.5, height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'stretch' }}>
                  <Stack direction="row" sx={{ alignItems: 'center', gap: 1, mb: 0.75 }}>
                    <Chip label={p.key} size="small" variant="outlined" sx={{ fontFamily: fonts.mono }} />
                    <Typography variant="caption" sx={{ color: 'text.secondary', flex: 1 }}>
                      {p.eyebrow}
                    </Typography>
                    {completed[p.key] && <CheckCircleRounded sx={{ fontSize: 17, color: 'success.main' }} />}
                  </Stack>
                  <Typography variant="h3" component="h3">
                    {cleanTitle(p.title)}
                  </Typography>
                  <Typography
                    variant="body2"
                    sx={{ color: 'text.secondary', mt: 1, display: '-webkit-box', WebkitLineClamp: 4, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}
                  >
                    {p.result}
                  </Typography>
                  <Typography variant="caption" sx={{ display: 'block', mt: 1.25, color: 'primary.main', fontWeight: 600 }}>
                    {p.items.length} deliverables · Open project →
                  </Typography>
                </CardActionArea>
              </Card>
            ))}
          </Box>
        </Box>
      )}

      {(level.courses || []).length > 0 && (
        <Card sx={{ p: 2.25, mb: 4, bgcolor: 'studio.paper3' }}>
          <Typography variant="overline" sx={{ color: 'text.secondary', fontSize: '0.66rem' }}>
            Matching course
          </Typography>
          <Stack direction="row" sx={{ gap: 1, mt: 0.75, flexWrap: 'wrap', alignItems: 'center' }}>
            {level.courses.map((c) => (
              <Button key={c.title} component="a" href={c.href} target="_blank" rel="noreferrer" variant="outlined" size="small">
                {c.title} · {c.meta}
              </Button>
            ))}
          </Stack>
        </Card>
      )}

      <Divider sx={{ mb: 2 }} />
      <Stack direction="row" sx={{ justifyContent: 'space-between', gap: 1.5, flexWrap: 'wrap' }}>
        {level.level > 0 ? (
          <Button component={RouterLink} to={`/levels/${level.level - 1}`} startIcon={<ArrowBackRounded />} variant="outlined">
            Level {pad2(level.level - 1)} · {levels[level.level - 1].title}
          </Button>
        ) : (
          <span />
        )}
        {level.level < levels.length - 1 && (
          <Button component={RouterLink} to={`/levels/${level.level + 1}`} endIcon={<ArrowForwardRounded />} variant="outlined">
            Level {pad2(level.level + 1)} · {levels[level.level + 1].title}
          </Button>
        )}
      </Stack>
    </Box>
  );
}
