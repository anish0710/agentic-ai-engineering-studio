import { useMemo } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { Box, Button, Card, CardActionArea, Chip, LinearProgress, Stack, Typography } from '@mui/material';
import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';
import PlayArrowRounded from '@mui/icons-material/PlayArrowRounded';
import LocalFireDepartmentOutlined from '@mui/icons-material/LocalFireDepartmentOutlined';
import RouteRounded from '@mui/icons-material/RouteRounded';
import StyleRounded from '@mui/icons-material/StyleRounded';
import QuizRounded from '@mui/icons-material/QuizRounded';
import CodeRounded from '@mui/icons-material/CodeRounded';
import AutoAwesomeRounded from '@mui/icons-material/AutoAwesomeRounded';
import WarningAmberRounded from '@mui/icons-material/WarningAmberRounded';
import HistoryRounded from '@mui/icons-material/HistoryRounded';
import CheckCircleRounded from '@mui/icons-material/CheckCircleRounded';
import MenuBookRounded from '@mui/icons-material/MenuBookRounded';
import { fonts } from '../app/theme';
import { dateKey, greeting, formatDate } from '../utils/date';
import { formatMinutes, shortDate, pct } from '../utils/format';
import { isDue } from '../utils/srs';
import { PHASES, levels, moduleById, pad2, totalTopics, totalSessions, totalModules } from '../services/curriculum';
import { selectCorpusStats } from '../features/curriculum/selectors';
import {
  selectCompleted,
  selectOverall,
  selectStreaks,
  selectNextGuide,
  selectWeakModules,
  selectDueRevision,
  selectTopics,
  selectActivity,
} from '../features/progress/selectors';
import Heatmap from '../components/common/Heatmap';
import ProgressRing from '../components/common/ProgressRing';

const sectionSx = { mb: 3.5 };

function StatPill({ label, value, hint }) {
  return (
    <Card sx={{ p: 2, height: '100%' }}>
      <Typography sx={{ fontFamily: fonts.mono, fontSize: '1.35rem', fontWeight: 500, lineHeight: 1.1 }}>{value}</Typography>
      <Typography sx={{ fontSize: '0.82rem', fontWeight: 600, mt: 0.5 }}>{label}</Typography>
      {hint && (
        <Typography variant="caption" sx={{ display: 'block', mt: 0.25 }}>
          {hint}
        </Typography>
      )}
    </Card>
  );
}

function FocusCard({ title, icon, children, action }) {
  return (
    <Card sx={{ p: 2.25, height: '100%', display: 'flex', flexDirection: 'column' }}>
      <Stack direction="row" sx={{ alignItems: 'center', gap: 1, mb: 1.25 }}>
        <Box sx={{ color: 'primary.main', display: 'grid', placeItems: 'center' }}>{icon}</Box>
        <Typography variant="h4" sx={{ flex: 1 }}>
          {title}
        </Typography>
        {action}
      </Stack>
      <Box sx={{ flex: 1 }}>{children}</Box>
    </Card>
  );
}

export default function DashboardPage() {
  const completed = useSelector(selectCompleted);
  const overall = useSelector(selectOverall);
  const streaks = useSelector(selectStreaks);
  const nextGuide = useSelector(selectNextGuide);
  const weakModules = useSelector(selectWeakModules);
  const dueRevision = useSelector(selectDueRevision);
  const topics = useSelector(selectTopics);
  const activity = useSelector(selectActivity);
  const corpus = useSelector(selectCorpusStats);
  const cards = useSelector((s) => s.progress.cards);
  const lastGuide = useSelector((s) => s.progress.lastGuide);
  const quizHistory = useSelector((s) => s.progress.quizHistory);
  const settings = useSelector((s) => s.settings);
  const dueCards = useMemo(() => Object.values(cards).filter((card) => isDue(card)).length, [cards]);

  const todayKey = dateKey();
  const todayActions = activity[todayKey] || 0;
  const goal = Math.max(1, settings.dailyGoal || 3);

  const lastModule = lastGuide ? moduleById[lastGuide.id] : null;
  const resumable = lastModule && !completed[lastModule.id] ? lastModule : null;
  const chosen = resumable || nextGuide;
  const allDone = overall.total > 0 && overall.done >= overall.total;

  const resumeLabel = resumable ? 'Resume reading' : allDone ? 'Review a guide' : 'Recommended next guide';
  const resumeCta = resumable ? 'Resume reading' : allDone ? 'Open guide' : 'Start guide';
  const chosenLevel = levels[chosen?.level];

  return (
    <Box>
      <Box sx={{ mb: 3 }}>
        <Typography variant="overline" sx={{ color: 'primary.main', display: 'block' }}>
          Active study session and mastery overview
        </Typography>
        <Typography variant="h1">{greeting()}.</Typography>
        <Typography variant="subtitle1" sx={{ mt: 1, maxWidth: '72ch' }}>
          {greeting() === 'Good morning' ? 'Start strong.' : 'Keep going.'} Build mastery across Python, APIs, RAG, agents, evals and
          production AI systems — one level at a time. Today is {formatDate(new Date(), { weekday: 'long', month: 'long', day: 'numeric' })}.
        </Typography>
      </Box>

      {/* Hero: continue studying + mastery ring */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1.55fr 1fr' }, gap: 2.5, ...sectionSx }}>
        <Card sx={{ p: { xs: 2.25, sm: 3 }, display: 'flex', flexDirection: 'column', gap: 2, background: (t) => `linear-gradient(135deg, ${t.palette.background.paper} 0%, ${t.palette.studio.paper3} 100%)` }}>
          <Box>
            <Typography variant="overline" sx={{ color: 'text.secondary', fontSize: '0.68rem' }}>
              {resumeLabel}
            </Typography>
            <Stack direction="row" sx={{ alignItems: 'center', gap: 1, mt: 0.5, flexWrap: 'wrap' }}>
              <Chip label={`Level ${pad2(chosen.level)}`} size="small" sx={{ bgcolor: chosenLevel?.phaseColor, color: '#fff', fontWeight: 600 }} />
              <Chip label={chosen.id} size="small" variant="outlined" sx={{ fontFamily: fonts.mono }} />
              {chosen.supplement && <Chip label="Supplement" size="small" variant="outlined" />}
            </Stack>
            <Typography variant="h3" component="h2" sx={{ mt: 1 }}>
              {chosen.idx} · {chosen.name}
            </Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.75 }}>
              {chosen.topics.length} topics · {chosen.sessions} sessions{chosen.outcome ? ` · ${chosen.outcome}` : ''}
            </Typography>
          </Box>
          <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}>
            <Button component={RouterLink} to={`/guides/${chosen.slug}`} variant="contained" startIcon={<PlayArrowRounded />}>
              {resumeCta}
            </Button>
            <Button component={RouterLink} to={`/levels/${chosen.level}`} variant="outlined" startIcon={<MenuBookRounded />}>
              Open level {pad2(chosen.level)}
            </Button>
            <Button component={RouterLink} to="/roadmap" variant="outlined" startIcon={<RouteRounded />}>
              View roadmap
            </Button>
          </Stack>
          <Box sx={{ mt: 'auto', pt: 1, display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            <Button component={RouterLink} to="/quiz" size="small" variant="outlined" startIcon={<QuizRounded />}>
              Take a quiz
            </Button>
            <Button component={RouterLink} to="/interview" size="small" variant="outlined" startIcon={<StyleRounded />}>
              Interview cards
            </Button>
            <Button component={RouterLink} to="/examples" size="small" variant="outlined" startIcon={<CodeRounded />}>
              Code examples
            </Button>
          </Box>
        </Card>

        <Card sx={{ p: { xs: 2.25, sm: 3 }, display: 'flex', alignItems: 'center', gap: 2.5, flexWrap: 'wrap' }}>
          <ProgressRing value={overall.pct / 100} size={132} stroke={11} label={`${overall.pct}% of topic guides completed`}>
            <Box sx={{ textAlign: 'center' }}>
              <Typography sx={{ fontFamily: fonts.display, fontWeight: 600, fontSize: '1.7rem', lineHeight: 1, letterSpacing: '-0.03em' }}>{overall.pct}%</Typography>
              <Typography variant="caption" sx={{ fontSize: '0.68rem' }}>
                mastery
              </Typography>
            </Box>
          </ProgressRing>
          <Box sx={{ flex: 1, minWidth: 170 }}>
            <Typography variant="overline" sx={{ color: 'text.secondary', fontSize: '0.68rem' }}>
              Guides completed
            </Typography>
            <Typography variant="h3" component="p" sx={{ mt: 0.25 }}>
              {overall.done} / {overall.total}
            </Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.25 }}>
              {corpus.totalMinutes
                ? `${formatMinutes(corpus.totalMinutes)} of guided reading across ${levels.length} levels and ${PHASES.length} phases.`
                : `Guided reading across ${levels.length} levels and ${PHASES.length} phases. Each guide shows its own time estimate.`}
            </Typography>
            <LinearProgress variant="determinate" value={overall.pct} sx={{ mt: 1.5 }} />
            <Typography variant="caption" sx={{ display: 'block', mt: 1 }}>
              {overall.topicsChecked} / {totalTopics} roadmap topics checked
            </Typography>
          </Box>
        </Card>
      </Box>

      {/* Stat pills */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, 1fr)', sm: 'repeat(3, 1fr)', lg: 'repeat(5, 1fr)' }, gap: 1.5, ...sectionSx }}>
        <StatPill label="Topic guides" value={`${overall.done}/${overall.total}`} hint={allDone ? 'All complete' : 'Guides marked complete'} />
        <StatPill label="Topics checked" value={`${overall.topicsChecked}/${totalTopics}`} hint="Syllabus concepts checked" />
        <StatPill label="Interview Q&As" value={corpus.qas || '—'} hint={dueCards ? `${dueCards} due for review` : 'Model answers in guides'} />
        <StatPill label="Code examples" value={corpus.examples || '—'} hint="Runnable snippets with output" />
        <StatPill label="Animated flows" value={corpus.animations || '—'} hint="Step-by-step visual explanations" />
      </Box>

      {/* Heatmap + focus */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1.5fr 1fr' }, gap: 2.5, ...sectionSx }}>
        <Card sx={{ p: { xs: 2, sm: 2.5 } }}>
          <Stack direction="row" sx={{ alignItems: 'center', gap: 1, mb: 1.75, flexWrap: 'wrap' }}>
            <Typography variant="h4" sx={{ flex: 1 }}>
              Daily study activity
            </Typography>
            <Chip icon={<LocalFireDepartmentOutlined />} label={`${streaks.current} day streak`} size="small" color="primary" variant="outlined" />
            <Chip label={`Longest ${streaks.longest}d`} size="small" />
          </Stack>
          <Heatmap activity={activity} weeks={12} />
          <Box sx={{ mt: 2, pt: 1.75, borderTop: 1, borderColor: 'divider', display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
            <Box sx={{ flex: 1, minWidth: 180 }}>
              <Typography sx={{ fontSize: '0.82rem', fontWeight: 600 }}>
                Today&apos;s goal · {todayActions} / {goal} actions
              </Typography>
              <LinearProgress variant="determinate" value={Math.min(100, pct(todayActions, goal))} color={todayActions >= goal ? 'success' : 'primary'} sx={{ mt: 0.75, maxWidth: 320 }} />
            </Box>
            <Button component={RouterLink} to="/study-plan" size="small" variant="outlined">
              Study plan
            </Button>
            <Button component={RouterLink} to="/settings" size="small" variant="text" sx={{ color: 'text.secondary' }}>
              Change goal
            </Button>
          </Box>
        </Card>

        <FocusCard
          title="Due for revision"
          icon={<HistoryRounded fontSize="small" />}
          action={
            <Button component={RouterLink} to="/revision" size="small" variant="outlined">
              Revision sheet
            </Button>
          }
        >
          {dueRevision.length === 0 ? (
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              Completed guides older than 7 days appear here automatically for spaced revision. Complete a guide to start building
              your revision queue.
            </Typography>
          ) : (
            <Stack sx={{ gap: 1 }}>
              {dueRevision.map((item) => {
                const m = moduleById[item.id];
                if (!m) return null;
                return (
                  <Box key={item.id} sx={{ display: 'flex', alignItems: 'center', gap: 1.25, p: 1.25, border: 1, borderColor: 'divider', borderRadius: '10px', bgcolor: 'background.default' }}>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography sx={{ fontWeight: 600, fontSize: '0.86rem' }} noWrap>
                        {m.idx} · {m.name}
                      </Typography>
                      <Typography variant="caption">Completed {item.age} days ago</Typography>
                    </Box>
                    <Button component={RouterLink} to={`/guides/${m.slug}`} size="small">
                      Review
                    </Button>
                  </Box>
                );
              })}
            </Stack>
          )}
          <Box sx={{ mt: 1.75, pt: 1.5, borderTop: 1, borderColor: 'divider', display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            <Typography sx={{ fontSize: '0.84rem', flex: 1 }}>
              {dueCards ? `${dueCards} flashcard${dueCards === 1 ? '' : 's'} due now` : 'No flashcards due right now'}
            </Typography>
            <Button component={RouterLink} to="/interview?due=1" size="small" variant="outlined" startIcon={<StyleRounded />}>
              Review cards
            </Button>
          </Box>
        </FocusCard>
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2.5, ...sectionSx }}>
        <FocusCard title="Weak areas" icon={<WarningAmberRounded fontSize="small" />}>
          {weakModules.length === 0 ? (
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              No weak spots flagged yet. Rate flashcards in Interview mode to surface modules that need another pass.
            </Typography>
          ) : (
            <Stack sx={{ gap: 1 }}>
              {weakModules.map((item) => {
                const m = moduleById[item.id];
                if (!m) return null;
                return (
                  <Box key={item.id} sx={{ display: 'flex', alignItems: 'center', gap: 1.25, p: 1.25, border: 1, borderColor: 'divider', borderRadius: '10px', bgcolor: 'background.default' }}>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography sx={{ fontWeight: 600, fontSize: '0.86rem' }} noWrap>
                        {m.idx} · {m.name}
                      </Typography>
                      <Typography variant="caption">
                        {item.weak} weak rating{item.weak === 1 ? '' : 's'} across {item.reviews} review{item.reviews === 1 ? '' : 's'}
                      </Typography>
                    </Box>
                    <Button component={RouterLink} to={`/interview?module=${m.id}`} size="small">
                      Practice
                    </Button>
                  </Box>
                );
              })}
            </Stack>
          )}
        </FocusCard>

        <FocusCard
          title="Recent quiz attempts"
          icon={<QuizRounded fontSize="small" />}
          action={
            <Button component={RouterLink} to="/quiz" size="small" variant="outlined">
              New quiz
            </Button>
          }
        >
          {quizHistory.length === 0 ? (
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              No timed quizzes yet. Take a 10-question quiz to benchmark where you stand across levels.
            </Typography>
          ) : (
            <Stack sx={{ gap: 1 }}>
              {quizHistory.slice(0, 4).map((q, i) => {
                const score = pct(q.score, q.total);
                return (
                  <Box key={`${q.at}-${i}`} sx={{ display: 'flex', alignItems: 'center', gap: 1.25, p: 1.25, border: 1, borderColor: 'divider', borderRadius: '10px', bgcolor: 'background.default' }}>
                    <Chip label={`${score}%`} size="small" color={score >= 70 ? 'success' : score >= 40 ? 'warning' : 'error'} sx={{ fontFamily: fonts.mono, minWidth: 52 }} />
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography sx={{ fontWeight: 600, fontSize: '0.86rem' }}>
                        {q.score} / {q.total} correct
                      </Typography>
                      <Typography variant="caption">
                        {shortDate(q.at)} · {q.seconds}s{q.levels?.length ? ` · Levels ${q.levels.join(', ')}` : ' · All levels'}
                      </Typography>
                    </Box>
                  </Box>
                );
              })}
            </Stack>
          )}
        </FocusCard>
      </Box>

      {/* Curriculum tiles */}
      <Box>
        <Stack direction="row" sx={{ alignItems: 'baseline', gap: 1.5, mb: 1.75, flexWrap: 'wrap' }}>
          <Typography variant="h2" sx={{ flex: 1 }}>
            Curriculum modules
          </Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            {levels.length} levels · {totalModules} modules · {totalSessions} sessions · {corpus.videos} curated videos
          </Typography>
          <Button component={RouterLink} to="/roadmap" endIcon={<ArrowForwardRounded />} size="small">
            View roadmap
          </Button>
        </Stack>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' }, gap: 1.75 }}>
          {levels.map((l) => {
            const done = l.modules.filter((m) => completed[m.id]).length;
            const total = l.modules.length;
            const p = total ? Math.round((done / total) * 100) : 0;
            return (
              <Card key={l.level} sx={{ position: 'relative', overflow: 'hidden' }}>
                <Box sx={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 4, bgcolor: l.phaseColor }} />
                <CardActionArea component={RouterLink} to={`/levels/${l.level}`} sx={{ p: 2, pl: 2.4, height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'stretch' }}>
                  <Stack direction="row" sx={{ alignItems: 'center', gap: 0.75 }}>
                    <Typography sx={{ fontFamily: fonts.mono, fontSize: '0.76rem', color: 'text.secondary' }}>{pad2(l.level)}</Typography>
                    <Typography variant="caption" sx={{ color: 'text.secondary', flex: 1, minWidth: 0 }} noWrap>
                      {l.phase}
                    </Typography>
                    {done === total && <CheckCircleRounded sx={{ fontSize: 16, color: 'success.main' }} />}
                  </Stack>
                  <Typography variant="h4" component="h3" sx={{ mt: 0.5, minHeight: '2.6em' }}>
                    {l.title}
                  </Typography>
                  <Typography variant="caption" sx={{ mt: 0.75, color: 'text.secondary' }}>
                    {l.sessions} sessions · {l.modules.length} modules · {l.projects.length} project{l.projects.length === 1 ? '' : 's'}
                  </Typography>
                  <Box sx={{ mt: 'auto', pt: 1.5 }}>
                    <LinearProgress variant="determinate" value={p} sx={{ height: 5, '& .MuiLinearProgress-bar': { bgcolor: l.phaseColor } }} />
                    <Stack direction="row" sx={{ justifyContent: 'space-between', mt: 0.6 }}>
                      <Typography variant="caption">{done} / {total} guides</Typography>
                      <Typography variant="caption" sx={{ fontFamily: fonts.mono }}>{p}%</Typography>
                    </Stack>
                  </Box>
                </CardActionArea>
              </Card>
            );
          })}
        </Box>
      </Box>

      <Box sx={{ mt: 3, display: 'flex', gap: 1.5, flexWrap: 'wrap', color: 'text.secondary' }}>
        <Button component={RouterLink} to="/interview" variant="outlined" startIcon={<StyleRounded />}>
          Interview cards
        </Button>
        <Button component={RouterLink} to="/revision" variant="outlined" startIcon={<AutoAwesomeRounded />}>
          Revision sheet
        </Button>
        <Button component={RouterLink} to="/projects" variant="outlined" startIcon={<CodeRounded />}>
          {levels.reduce((a, l) => a + l.projects.length, 0)} capstone projects
        </Button>
      </Box>
    </Box>
  );
}
