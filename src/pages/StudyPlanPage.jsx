import { useMemo } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Box, Button, Card, Chip, LinearProgress, Stack, Typography } from '@mui/material';
import LocalFireDepartmentOutlined from '@mui/icons-material/LocalFireDepartmentOutlined';
import PlayArrowRounded from '@mui/icons-material/PlayArrowRounded';
import CheckCircleRounded from '@mui/icons-material/CheckCircleRounded';
import EventAvailableRounded from '@mui/icons-material/EventAvailableRounded';
import { PageHeader } from '../components/common/Section';
import Heatmap from '../components/common/Heatmap';
import ProgressRing from '../components/common/ProgressRing';
import { fonts } from '../app/theme';
import { modules, pad2, totalTopics } from '../services/curriculum';
import { selectCompleted, selectOverall, selectStreaks, selectActivity } from '../features/progress/selectors';
import { settingChanged } from '../features/settings/settingsSlice';
import { dateKey, addDays, formatDate } from '../utils/date';
import { pct, shortDate } from '../utils/format';

const GOALS = [1, 3, 5, 8];

export default function StudyPlanPage() {
  const dispatch = useDispatch();
  const completed = useSelector(selectCompleted);
  const overall = useSelector(selectOverall);
  const streaks = useSelector(selectStreaks);
  const activity = useSelector(selectActivity);
  const settings = useSelector((s) => s.settings);
  const quizHistory = useSelector((s) => s.progress.quizHistory);
  const cards = useSelector((s) => s.progress.cards);
  const lastGuide = useSelector((s) => s.progress.lastGuide);

  const goal = Math.max(1, settings.dailyGoal || 3);
  const today = dateKey();
  const todayCount = activity[today] || 0;

  const nextUp = useMemo(() => modules.filter((m) => !completed[m.id]).slice(0, 8), [completed]);
  const doneList = useMemo(
    () =>
      modules
        .filter((m) => completed[m.id])
        .sort((a, b) => (completed[b.id] > completed[a.id] ? 1 : -1))
        .slice(0, 6),
    [completed],
  );

  const weeklyPlan = useMemo(
    () =>
      nextUp.slice(0, 5).map((m, i) => ({
        day: addDays(new Date(), i),
        module: m,
        min: m.sessions ? Math.round(60 / Math.max(1, m.sessions)) : 45,
      })),
    [nextUp],
  );

  const activeDays = Object.keys(activity).length;
  const totalActions = Object.values(activity).reduce((a, n) => a + n, 0);
  const goalPct = pct(todayCount, goal);
  const doneThisWeek = useMemo(() => {
    const since = dateKey(addDays(new Date(), -6));
    return Object.entries(completed).filter(([, day]) => day >= since).length;
  }, [completed]);

  const lastModule = lastGuide ? modules.find((m) => m.id === lastGuide.id) : null;
  const current = lastModule && !completed[lastModule.id] ? lastModule : nextUp[0];

  return (
    <Box>
      <PageHeader
        eyebrow="Study plan"
        title="Small daily actions, compounding mastery"
        subtitle="Your plan is simply this: study a little every day, finish guides in roadmap order, and let spaced repetition bring the old ones back. This page shows the streak, the goal and the next few modules so you never have to decide what to open next."
      />

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1.35fr 1fr' }, gap: 2.5, mb: 3 }}>
        <Card sx={{ p: { xs: 2.25, sm: 3 } }}>
          <Stack direction="row" sx={{ alignItems: 'center', gap: 1, mb: 1.75, flexWrap: 'wrap' }}>
            <Typography variant="h4" sx={{ flex: 1 }}>
              Daily activity
            </Typography>
            <Chip icon={<LocalFireDepartmentOutlined />} label={`${streaks.current}-day streak`} size="small" color="primary" variant="outlined" />
            <Chip label={`Longest ${streaks.longest}d`} size="small" variant="outlined" />
          </Stack>
          <Heatmap activity={activity} weeks={16} />
          <Box sx={{ mt: 2, pt: 1.75, borderTop: 1, borderColor: 'divider' }}>
            <Stack direction="row" sx={{ alignItems: 'baseline', gap: 1, flexWrap: 'wrap', mb: 0.75 }}>
              <Typography sx={{ fontWeight: 600, flex: 1 }}>Today · {todayCount} of {goal} actions</Typography>
              <Typography variant="caption" sx={{ fontFamily: fonts.mono }}>
                {goalPct}%
              </Typography>
            </Stack>
            <LinearProgress variant="determinate" value={Math.min(100, goalPct)} color={todayCount >= goal ? 'success' : 'primary'} sx={{ height: 8, borderRadius: 1 }} />
            <Typography variant="caption" sx={{ display: 'block', mt: 0.75 }}>
              Marking a guide complete, ticking a topic, rating a flashcard, answering an inline quiz question or finishing a timed quiz each count as one action.
            </Typography>
          </Box>
        </Card>

        <Card sx={{ p: { xs: 2.25, sm: 3 } }}>
          <Typography variant="overline" sx={{ color: 'text.secondary', fontSize: '0.66rem' }}>
            Daily goal
          </Typography>
          <Typography variant="h3" component="h2" sx={{ mt: 0.25 }}>
            {goal} action{goal === 1 ? '' : 's'} a day
          </Typography>
          <Stack direction="row" sx={{ gap: 0.75, mt: 1.5, flexWrap: 'wrap' }}>
            {GOALS.map((g) => (
              <Chip
                key={g}
                label={`${g}/day`}
                size="small"
                clickable
                color={goal === g ? 'primary' : 'default'}
                variant={goal === g ? 'filled' : 'outlined'}
                onClick={() => dispatch(settingChanged({ key: 'dailyGoal', value: g }))}
              />
            ))}
          </Stack>
          <Typography variant="body2" sx={{ color: 'text.secondary', mt: 1.25, fontSize: '0.88rem' }}>
            A realistic floor beats an ambitious plan you abandon. Three actions is about one guide section plus a couple of flashcard ratings — enough to keep the
            streak alive on busy days.
          </Typography>
          <Stack direction="row" sx={{ gap: 2.5, mt: 2, flexWrap: 'wrap' }}>
            <Box>
              <Typography sx={{ fontFamily: fonts.mono, fontSize: '1.2rem', fontWeight: 500 }}>{totalActions}</Typography>
              <Typography variant="caption">Total actions</Typography>
            </Box>
            <Box>
              <Typography sx={{ fontFamily: fonts.mono, fontSize: '1.2rem', fontWeight: 500 }}>{activeDays}</Typography>
              <Typography variant="caption">Active days</Typography>
            </Box>
            <Box>
              <Typography sx={{ fontFamily: fonts.mono, fontSize: '1.2rem', fontWeight: 500 }}>{doneThisWeek}</Typography>
              <Typography variant="caption">Guides this week</Typography>
            </Box>
            <Box>
              <Typography sx={{ fontFamily: fonts.mono, fontSize: '1.2rem', fontWeight: 500 }}>{Object.keys(cards).length}</Typography>
              <Typography variant="caption">Cards practised</Typography>
            </Box>
          </Stack>
        </Card>
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1.2fr 1fr' }, gap: 2.5, mb: 3 }}>
        <Card sx={{ p: { xs: 2.25, sm: 3 } }}>
          <Stack direction="row" sx={{ alignItems: 'center', gap: 1, mb: 0.5 }}>
            <EventAvailableRounded fontSize="small" color="primary" />
            <Typography variant="h4" sx={{ flex: 1 }}>
              Your next five sessions
            </Typography>
          </Stack>
          <Typography variant="caption" sx={{ display: 'block', mb: 1.75 }}>
            A suggested one-module-a-day rhythm, in roadmap order. Shift days as life happens — the order matters more than the dates.
          </Typography>
          {weeklyPlan.length === 0 ? (
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              Every guide is marked complete. Use Interview cards and timed quizzes to keep the knowledge warm, or revisit guides from the revision sheet.
            </Typography>
          ) : (
            <Stack sx={{ gap: 1 }}>
              {weeklyPlan.map(({ day, module: m, min }, i) => (
                <Box key={m.id} sx={{ display: 'flex', alignItems: 'center', gap: 1.25, p: 1.25, border: 1, borderColor: i === 0 ? 'primary.main' : 'divider', borderRadius: '10px', bgcolor: i === 0 ? 'studio.paper3' : 'transparent' }}>
                  <Box sx={{ width: 58, flexShrink: 0 }}>
                    <Typography variant="overline" sx={{ color: 'text.secondary', fontSize: '0.62rem', display: 'block', lineHeight: 1.2 }}>
                      {i === 0 ? 'Today' : formatDate(day, { weekday: 'short' })}
                    </Typography>
                    <Typography sx={{ fontFamily: fonts.mono, fontSize: '0.72rem', color: 'text.secondary' }}>
                      {formatDate(day, { month: 'short', day: 'numeric' })}
                    </Typography>
                  </Box>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography sx={{ fontWeight: 600, fontSize: '0.88rem' }} noWrap>
                      {m.idx} · {m.name}
                    </Typography>
                    <Typography variant="caption">
                      Level {pad2(m.level)} · {m.sessions} session{m.sessions === 1 ? '' : 's'} · ~{min} min
                    </Typography>
                  </Box>
                  <Button component={RouterLink} to={`/guides/${m.slug}`} size="small" variant={i === 0 ? 'contained' : 'outlined'}>
                    Open
                  </Button>
                </Box>
              ))}
            </Stack>
          )}
        </Card>

        <Stack sx={{ gap: 2 }}>
          <Card sx={{ p: { xs: 2.25, sm: 3 }, display: 'flex', alignItems: 'center', gap: 2.5, flexWrap: 'wrap' }}>
            <ProgressRing value={overall.pct / 100} size={104} stroke={9} label={`${overall.pct}% of guides complete`}>
              <Typography sx={{ fontFamily: fonts.display, fontWeight: 600, fontSize: '1.3rem' }}>{overall.pct}%</Typography>
            </ProgressRing>
            <Box sx={{ flex: 1, minWidth: 160 }}>
              <Typography variant="h4">Roadmap progress</Typography>
              <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.35 }}>
                {overall.done} of {overall.total} guides complete · {overall.topicsChecked} of {totalTopics} topics checked
              </Typography>
              <LinearProgress variant="determinate" value={overall.pct} sx={{ mt: 1.25 }} />
            </Box>
          </Card>
          <Card sx={{ p: { xs: 2.25, sm: 3 } }}>
            <Typography variant="h4" sx={{ mb: 0.75 }}>
              Continue where you left off
            </Typography>
            {current ? (
              <>
                <Typography variant="body2" sx={{ color: 'text.secondary', fontSize: '0.9rem' }}>
                  {lastModule && !completed[lastModule.id] ? 'Last opened: ' : 'Next in roadmap order: '}
                  <strong>{current.idx} · {current.name}</strong> (Level {pad2(current.level)}).
                </Typography>
                <Button component={RouterLink} to={`/guides/${current.slug}`} variant="contained" startIcon={<PlayArrowRounded />} sx={{ mt: 1.5 }}>
                  Open guide
                </Button>
              </>
            ) : (
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                All guides are complete. Open Interview cards to keep sharp.
              </Typography>
            )}
          </Card>
          <Card sx={{ p: 2.25 }}>
            <Typography variant="h4" sx={{ mb: 1 }}>
              Recently completed
            </Typography>
            {doneList.length === 0 ? (
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                Nothing finished yet. Complete your first guide to start a streak.
              </Typography>
            ) : (
              <Stack sx={{ gap: 0.75 }}>
                {doneList.map((m) => (
                  <Stack key={m.id} direction="row" sx={{ alignItems: 'center', gap: 1 }}>
                    <CheckCircleRounded fontSize="small" color="success" />
                    <Typography variant="body2" sx={{ flex: 1, fontSize: '0.86rem' }} noWrap>
                      {m.idx} · {m.name}
                    </Typography>
                    <Typography variant="caption">{shortDate(completed[m.id])}</Typography>
                  </Stack>
                ))}
              </Stack>
            )}
          </Card>
        </Stack>
      </Box>

      <Card sx={{ p: 2.25, bgcolor: 'studio.paper3' }}>
        <Typography variant="h4" sx={{ mb: 1 }}>
          Study habits that work here
        </Typography>
        <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
          {[
            'Read the “Why interviewers ask this” and concept sections first; the details stick better when you know the question they answer.',
            'Step through every animation one step at a time and try to predict the next step before reading it.',
            'After each guide, say the answer to two interview questions out loud before revealing the model answer, then rate your recall honestly.',
            'Take the module quiz. Any missed question is a signal to re-read that section and add the question to your starred list.',
            'Build the capstone at the end of a level. Explaining a project you built is far more convincing than listing topics you read.',
            'Return to the Revision sheet once a week. Revisit guides that are 7+ days old and clear due flashcards.',
          ].map((tip) => (
            <Typography component="li" variant="body2" key={tip} sx={{ mb: 0.6, fontSize: '0.9rem' }}>
              {tip}
            </Typography>
          ))}
        </Box>
        <Stack direction="row" sx={{ gap: 1.5, mt: 1.5, flexWrap: 'wrap' }}>
          <Typography variant="caption">
            {quizHistory.length
              ? `Last quiz: ${quizHistory[0].score}/${quizHistory[0].total} on ${shortDate(quizHistory[0].at)}.`
              : 'No quizzes attempted yet.'}
          </Typography>
          <Typography variant="caption">Use the session estimates on each guide to plan your daily reading time.</Typography>
        </Stack>
      </Card>
    </Box>
  );
}
