import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  Box,
  Button,
  ButtonBase,
  Card,
  Checkbox,
  Chip,
  FormControlLabel,
  LinearProgress,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import TimerOutlined from '@mui/icons-material/TimerOutlined';
import QuizRounded from '@mui/icons-material/QuizRounded';
import CheckCircleRounded from '@mui/icons-material/CheckCircleRounded';
import CancelRounded from '@mui/icons-material/CancelRounded';
import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';
import FlagRounded from '@mui/icons-material/FlagRounded';
import ReplayRounded from '@mui/icons-material/ReplayRounded';
import EmojiEventsRounded from '@mui/icons-material/EmojiEventsRounded';
import { PageHeader, EmptyState } from '../components/common/Section';
import { fonts } from '../app/theme';
import { levels, modules, pad2 } from '../services/curriculum';
import { quizRequested, quizReset, quizFinished, answered, moved, quizScore } from '../features/quiz/quizSlice';
import { selectAllQuiz } from '../features/curriculum/selectors';
import { settingChanged } from '../features/settings/settingsSlice';
import { selectOverall } from '../features/progress/selectors';
import { formatSeconds, pct, shortDate } from '../utils/format';
import { useCurriculumCorpus } from '../features/curriculum/useCurriculumCorpus';

function scoreColor(score) {
  if (score >= 80) return 'success';
  if (score >= 55) return 'warning';
  return 'error';
}

export default function QuizPage() {
  const corpusStatus = useCurriculumCorpus();
  const dispatch = useDispatch();
  const [params] = useSearchParams();
  const quiz = useSelector((s) => s.quiz);
  const settings = useSelector((s) => s.settings);
  const history = useSelector((s) => s.progress.quizHistory);
  const overall = useSelector(selectOverall);
  const pool = useSelector(selectAllQuiz);

  const [count, setCount] = useState(settings.quizCount || 10);
  const [seconds, setSeconds] = useState(settings.quizSecondsPerQuestion || 45);
  const levelParam = params.get('levels');
  const [picked, setPicked] = useState(() => (levelParam ? levelParam.split(',').map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n < levels.length) : []));
  const resetRef = useRef(false);

  // Leaving the page cancels any in-flight attempt so its timer does not keep running.
  useEffect(() => {
    resetRef.current = false;
    return () => {
      dispatch(quizReset());
    };
  }, [dispatch]);

  useEffect(() => {
    if (levelParam) setPicked(levelParam.split(',').map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n < levels.length));
  }, [levelParam]);

  const available = useMemo(() => (picked.length ? pool.filter((q) => picked.includes(q.moduleLevel)) : pool), [pool, picked]);
  const chosenCount = Math.min(count, available.length);

  const start = () => {
    resetRef.current = true;
    dispatch(quizRequested({ count, levels: picked, secondsPerQuestion: seconds }));
  };

  const toggleLevel = (n) => setPicked((p) => (p.includes(n) ? p.filter((x) => x !== n) : [...p, n].sort((a, b) => a - b)));

  const status = quiz.status;

  if (status === 'building') {
    return (
      <Box>
        <PageHeader eyebrow="Timed quiz" title="Building your quiz…" subtitle="Shuffling questions and answer options from the modules you selected." />
        <LinearProgress />
      </Box>
    );
  }

  if (status === 'idle') {
    const best = history.length ? Math.max(...history.map((h) => pct(h.score, h.total))) : null;
    return (
      <Box>
        <PageHeader
          eyebrow="Timed quiz"
          title="Test recall under pressure"
          subtitle={`${pool.length || 'Hundreds of'} machine-checked questions pulled from every loaded guide. Pick your scope, answer before the clock runs out, and review every mistake while it is fresh.`}
        />

        {corpusStatus === 'loading' && pool.length === 0 && (
          <Card aria-live="polite" sx={{ p: 1.5, mb: 2.5 }}>
            <Typography variant="body2" sx={{ mb: 1 }}>Preparing quiz questions…</Typography>
            <LinearProgress />
          </Card>
        )}

        {quiz.error && (
          <Card sx={{ p: 2, mb: 2.5, borderLeft: 3, borderLeftColor: 'warning.main' }}>
            <Typography variant="body2">{quiz.error}</Typography>
          </Card>
        )}

        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1.5fr 1fr' }, gap: 2.5 }}>
          <Card sx={{ p: { xs: 2.25, sm: 3 } }}>
            <Typography variant="h3" component="h2" sx={{ mb: 2 }}>
              Configure your attempt
            </Typography>

            <Typography variant="overline" sx={{ color: 'text.secondary', fontSize: '0.68rem' }}>
              Number of questions
            </Typography>
            <ToggleButtonGroup
              exclusive
              size="small"
              value={count}
              onChange={(_, v) => {
                if (!v) return;
                setCount(v);
                dispatch(settingChanged({ key: 'quizCount', value: v }));
              }}
              sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mt: 0.75 }}
            >
              {[5, 10, 15, 20, 30].map((n) => (
                <ToggleButton key={n} value={n} sx={{ px: 2 }}>
                  {n}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>

            <Typography variant="overline" sx={{ color: 'text.secondary', fontSize: '0.68rem', display: 'block', mt: 2.5 }}>
              Seconds per question
            </Typography>
            <ToggleButtonGroup
              exclusive
              size="small"
              value={seconds}
              onChange={(_, v) => {
                if (!v) return;
                setSeconds(v);
                dispatch(settingChanged({ key: 'quizSecondsPerQuestion', value: v }));
              }}
              sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mt: 0.75 }}
            >
              {[20, 30, 45, 60, 90].map((n) => (
                <ToggleButton key={n} value={n} sx={{ px: 2 }}>
                  {n}s
                </ToggleButton>
              ))}
            </ToggleButtonGroup>

            <Stack direction="row" sx={{ alignItems: 'center', gap: 1, mt: 2.5, mb: 0.75, flexWrap: 'wrap' }}>
              <Typography variant="overline" sx={{ color: 'text.secondary', fontSize: '0.68rem', flex: 1 }}>
                Levels to include {picked.length ? `(${picked.length} selected)` : '(all levels)'}
              </Typography>
              {picked.length > 0 && (
                <Button size="small" onClick={() => setPicked([])}>
                  Clear selection
                </Button>
              )}
            </Stack>
            <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
              {levels.map((l) => (
                <Chip
                  key={l.level}
                  label={`${pad2(l.level)} ${l.title}`}
                  size="small"
                  clickable
                  color={picked.includes(l.level) ? 'primary' : 'default'}
                  variant={picked.includes(l.level) ? 'filled' : 'outlined'}
                  onClick={() => toggleLevel(l.level)}
                  sx={{ maxWidth: '100%' }}
                />
              ))}
            </Box>
            {picked.length > 0 && (
              <Typography variant="caption" sx={{ display: 'block', mt: 1 }}>
                {picked.length === 1
                  ? `${modules.filter((m) => m.level === picked[0]).length} modules in scope`
                  : `${picked.reduce((a, n) => a + modules.filter((m) => m.level === n).length, 0)} modules in scope`}
              </Typography>
            )}

            <Stack direction="row" sx={{ alignItems: 'center', gap: 1.5, mt: 3, flexWrap: 'wrap' }}>
              <Button variant="contained" size="large" startIcon={<QuizRounded />} onClick={start} disabled={!available.length}>
                Start quiz
              </Button>
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                {available.length
                  ? `${chosenCount} question${chosenCount === 1 ? '' : 's'} · ${formatSeconds(chosenCount * seconds)} on the clock`
                  : corpusStatus === 'loading'
                    ? 'Loading questions for this curriculum…'
                    : 'No questions in the selected levels yet.'}
              </Typography>
            </Stack>
            {available.length > 0 && available.length < count && (
              <Typography variant="caption" sx={{ display: 'block', mt: 1 }}>
                Only {available.length} matching questions exist, so this attempt will use all of them.
              </Typography>
            )}
          </Card>

          <Stack sx={{ gap: 2 }}>
            <Card sx={{ p: 2.25, bgcolor: 'studio.paper3' }}>
              <Typography variant="h4" sx={{ mb: 1 }}>
                How scoring works
              </Typography>
              <Typography variant="body2" sx={{ color: 'text.secondary', fontSize: '0.88rem' }}>
                One point per correct option. The clock counts down across the whole attempt; when it hits zero the quiz is submitted automatically. Unanswered
                questions count as wrong, so flag the hard ones and move on.
              </Typography>
              <Stack direction="row" sx={{ gap: 1, mt: 1.5, flexWrap: 'wrap' }}>
                <Chip label="Four options each" size="small" variant="outlined" />
                <Chip label="Options reshuffled" size="small" variant="outlined" />
                <Chip label="Answers revealed after" size="small" variant="outlined" />
              </Stack>
            </Card>
            <Card sx={{ p: 2.25 }}>
              <Stack direction="row" sx={{ alignItems: 'center', gap: 1, mb: 1 }}>
                <EmojiEventsRounded fontSize="small" color="primary" />
                <Typography variant="h4" sx={{ flex: 1 }}>
                  Quiz history
                </Typography>
                <Chip label={`${history.length} attempt${history.length === 1 ? '' : 's'}`} size="small" variant="outlined" />
              </Stack>
              {history.length === 0 ? (
                <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                  No attempts yet. Your first score will appear here and on the dashboard.
                </Typography>
              ) : (
                <Stack sx={{ gap: 1 }}>
                  {history.slice(0, 6).map((h, i) => {
                    const score = pct(h.score, h.total);
                    return (
                      <Box key={`${h.at}-${i}`} sx={{ display: 'flex', alignItems: 'center', gap: 1.25, p: 1.25, border: 1, borderColor: 'divider', borderRadius: '10px', bgcolor: 'background.default' }}>
                        <Chip label={`${score}%`} size="small" color={scoreColor(score)} sx={{ fontFamily: fonts.mono, minWidth: 54 }} />
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Typography sx={{ fontWeight: 600, fontSize: '0.86rem' }}>
                            {h.score} / {h.total} correct
                          </Typography>
                          <Typography variant="caption">
                            {shortDate(h.at)} · {formatSeconds(h.seconds)} · {h.levels?.length ? `Levels ${h.levels.map(pad2).join(', ')}` : 'All levels'}
                          </Typography>
                        </Box>
                      </Box>
                    );
                  })}
                </Stack>
              )}
            </Card>
            <Card sx={{ p: 2.25 }}>
              <Typography variant="overline" sx={{ color: 'text.secondary', fontSize: '0.66rem' }}>
                Your mastery
              </Typography>
              <Typography variant="h4" sx={{ mt: 0.25 }}>
                {overall.done} / {overall.total} guides marked complete
              </Typography>
              <LinearProgress variant="determinate" value={overall.pct} sx={{ mt: 1.25 }} />
              <Typography variant="caption" sx={{ display: 'block', mt: 1 }}>
                {best != null ? `Best quiz score so far: ${best}%` : 'A quiz is a quick check — it does not change your completion progress.'}
              </Typography>
            </Card>
          </Stack>
        </Box>
      </Box>
    );
  }

  if (status === 'running' && quiz.questions.length > 0) {
    const q = quiz.questions[quiz.index];
    const chosen = quiz.answers[quiz.index];
    const answeredCount = Object.keys(quiz.answers).length;
    const timePct = quiz.total ? (quiz.remaining / quiz.total) * 100 : 0;
    const lowTime = quiz.remaining <= Math.max(10, quiz.total * 0.15);
    const last = quiz.index === quiz.questions.length - 1;

    const finish = () => {
      if (answeredCount < quiz.questions.length) {
        const ok = window.confirm(`${quiz.questions.length - answeredCount} question(s) are unanswered and will count as wrong. Submit anyway?`);
        if (!ok) return;
      }
      dispatch(quizFinished());
    };

    return (
      <Box sx={{ maxWidth: 900, mx: 'auto' }}>
        <Stack direction="row" sx={{ alignItems: 'center', gap: 1.5, mb: 2, flexWrap: 'wrap' }}>
          <Chip label={`Question ${quiz.index + 1} / ${quiz.questions.length}`} size="small" sx={{ fontFamily: fonts.mono }} />
          <Chip label={q.moduleId} size="small" variant="outlined" sx={{ fontFamily: fonts.mono }} />
          <Chip label={q.moduleName} size="small" variant="outlined" />
          <Box sx={{ flex: 1 }} />
          <Chip
            icon={<TimerOutlined />}
            label={formatSeconds(quiz.remaining)}
            color={lowTime ? 'error' : 'default'}
            variant={lowTime ? 'filled' : 'outlined'}
            sx={{ fontFamily: fonts.mono, fontWeight: 600 }}
          />
        </Stack>
        <LinearProgress variant="determinate" value={timePct} color={lowTime ? 'error' : 'primary'} sx={{ height: 6, mb: 0.75, borderRadius: 1 }} />
        <Typography variant="caption" sx={{ display: 'block', mb: 2.5 }}>
          {answeredCount} of {quiz.questions.length} answered · quiz auto-submits when the timer reaches 00:00
        </Typography>

        <Card sx={{ p: { xs: 2.25, sm: 3 } }}>
          <Typography variant="h3" component="h2" sx={{ lineHeight: 1.35 }}>
            {q.q}
          </Typography>
          <Stack sx={{ gap: 1, mt: 2.5 }}>
            {q.options.map((opt, i) => {
              const isChosen = chosen === i;
              return (
                <ButtonBase
                  key={`${q.key}-${i}`}
                  onClick={() => {
                    if (chosen == null) dispatch(answered({ index: quiz.index, choice: i }));
                  }}
                  aria-pressed={isChosen}
                  sx={(t) => ({
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 1.25,
                    width: '100%',
                    textAlign: 'left',
                    px: 1.75,
                    py: 1.35,
                    borderRadius: '10px',
                    border: 1,
                    borderColor: isChosen ? t.palette.primary.main : t.palette.divider,
                    bgcolor: isChosen ? t.palette.primary.soft : 'background.default',
                    '&:hover': { borderColor: isChosen ? t.palette.primary.main : t.palette.text.disabled, bgcolor: isChosen ? t.palette.primary.soft : t.palette.studio.paper3 },
                  })}
                >
                  <Box component="span" sx={{ fontFamily: fonts.mono, fontWeight: 600, fontSize: '0.8rem', color: isChosen ? 'primary.main' : 'text.secondary', pt: '2px' }}>
                    {String.fromCharCode(65 + i)}
                  </Box>
                  <Box component="span" sx={{ flex: 1, fontSize: '0.94rem', lineHeight: 1.5 }}>
                    {opt}
                  </Box>
                </ButtonBase>
              );
            })}
          </Stack>
        </Card>

        <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', gap: 1.5, mt: 2.5, flexWrap: 'wrap' }}>
          <Button variant="outlined" startIcon={<ArrowBackRounded />} disabled={quiz.index === 0} onClick={() => dispatch(moved(quiz.index - 1))}>
            Previous
          </Button>
          <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap', justifyContent: 'center' }}>
            {quiz.questions.map((qq, i) => (
              <ButtonBase
                key={i}
                onClick={() => dispatch(moved(i))}
                aria-label={`Go to question ${i + 1}${quiz.answers[i] != null ? ', answered' : ''}`}
                sx={(t) => ({
                  width: 30,
                  height: 30,
                  borderRadius: '8px',
                  fontFamily: fonts.mono,
                  fontSize: '0.74rem',
                  border: 1,
                  borderColor: i === quiz.index ? t.palette.primary.main : t.palette.divider,
                  bgcolor: i === quiz.index ? t.palette.primary.main : quiz.answers[i] != null ? t.palette.primary.soft : 'transparent',
                  color: i === quiz.index ? '#1d1a17' : 'text.primary',
                  fontWeight: 600,
                })}
              >
                {i + 1}
              </ButtonBase>
            ))}
          </Stack>
          <Stack direction="row" sx={{ gap: 1 }}>
            {!last ? (
              <Button variant="contained" endIcon={<ArrowForwardRounded />} onClick={() => dispatch(moved(quiz.index + 1))}>
                Next
              </Button>
            ) : (
              <Button variant="contained" color="success" startIcon={<FlagRounded />} onClick={finish}>
                Finish quiz
              </Button>
            )}
          </Stack>
        </Stack>
        {!last && (
          <Box sx={{ textAlign: 'center', mt: 2 }}>
            <Button size="small" variant="text" startIcon={<FlagRounded />} onClick={finish} sx={{ color: 'text.secondary' }}>
              Finish and submit now
            </Button>
          </Box>
        )}
      </Box>
    );
  }

  if (status === 'finished' && quiz.questions.length > 0) {
    const correct = quizScore(quiz);
    const score = pct(correct, quiz.questions.length);
    const wrong = quiz.questions.length - correct;
    return (
      <Box sx={{ maxWidth: 900, mx: 'auto' }}>
        <Card sx={{ p: { xs: 2.5, sm: 3.5 }, mb: 3, textAlign: 'center' }}>
          <Typography variant="overline" sx={{ color: 'primary.main' }}>
            Quiz complete
          </Typography>
          <Typography variant="h1" sx={{ mt: 0.5 }}>
            {score}%
          </Typography>
          <Typography variant="subtitle1" sx={{ mt: 0.5 }}>
            {correct} of {quiz.questions.length} correct in {formatSeconds(quiz.total - quiz.remaining)}
          </Typography>
          <Stack direction="row" sx={{ justifyContent: 'center', gap: 1, mt: 2, flexWrap: 'wrap' }}>
            <Chip icon={<CheckCircleRounded />} label={`${correct} correct`} color="success" variant="outlined" />
            <Chip icon={<CancelRounded />} label={`${wrong} missed`} color={wrong ? 'error' : 'default'} variant="outlined" />
            <Chip icon={<TimerOutlined />} label={`${formatSeconds(Math.round((quiz.total - quiz.remaining) / Math.max(1, quiz.questions.length)))} avg / question`} variant="outlined" />
            <Chip label={quiz.config?.levels?.length ? `Levels ${quiz.config.levels.map(pad2).join(', ')}` : 'All levels'} variant="outlined" />
          </Stack>
          <Stack direction="row" sx={{ justifyContent: 'center', gap: 1.5, mt: 2.5, flexWrap: 'wrap' }}>
            <Button
              variant="contained"
              startIcon={<ReplayRounded />}
              onClick={() => {
                dispatch(quizReset());
              }}
            >
              New quiz
            </Button>
            <Button
              variant="outlined"
              onClick={() => {
                const config = quiz.config;
                dispatch(quizReset());
                setTimeout(() => dispatch(quizRequested(config)), 30);
              }}
            >
              Retry with same settings
            </Button>
          </Stack>
        </Card>

        <Typography variant="h3" component="h2" sx={{ mb: 1.5 }}>
          Review every question
        </Typography>
        <Stack sx={{ gap: 2 }}>
          {quiz.questions.map((q, qi) => {
            const chosen = quiz.answers[qi];
            const isCorrect = chosen === q.answer;
            return (
              <Card key={qi} sx={{ p: { xs: 1.75, sm: 2.25 }, borderLeft: 3, borderLeftColor: isCorrect ? 'success.main' : chosen == null ? 'warning.main' : 'error.main' }}>
                <Stack direction="row" sx={{ alignItems: 'flex-start', gap: 1.25 }}>
                  {isCorrect ? <CheckCircleRounded fontSize="small" color="success" sx={{ mt: 0.35 }} /> : <CancelRounded fontSize="small" color={chosen == null ? 'warning' : 'error'} sx={{ mt: 0.35 }} />}
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography sx={{ fontWeight: 600, lineHeight: 1.5 }}>
                      {qi + 1}. {q.q}
                    </Typography>
                    <Typography variant="caption" sx={{ display: 'block', mt: 0.25 }}>
                      {q.moduleId} · {q.moduleName}
                    </Typography>
                    <Stack sx={{ gap: 0.5, mt: 1.25 }}>
                      {q.options.map((opt, oi) => {
                        const correctOpt = oi === q.answer;
                        const yourWrong = oi === chosen && !correctOpt;
                        return (
                          <Box
                            key={oi}
                            sx={(t) => ({
                              display: 'flex',
                              gap: 1,
                              px: 1.25,
                              py: 0.8,
                              borderRadius: '8px',
                              border: 1,
                              borderColor: correctOpt ? t.palette.success.main : yourWrong ? t.palette.error.main : 'transparent',
                              bgcolor: correctOpt ? t.palette.success.soft : yourWrong ? t.palette.error.soft : 'transparent',
                              fontSize: '0.88rem',
                            })}
                          >
                            <Box component="span" sx={{ fontFamily: fonts.mono, fontWeight: 600, color: 'text.secondary' }}>
                              {String.fromCharCode(65 + oi)}
                            </Box>
                            <Box component="span" sx={{ flex: 1 }}>
                              {opt}
                            </Box>
                            {correctOpt && <Chip label="Correct" size="small" color="success" sx={{ height: 20, fontSize: '0.66rem' }} />}
                            {yourWrong && <Chip label="Your pick" size="small" color="error" sx={{ height: 20, fontSize: '0.66rem' }} />}
                          </Box>
                        );
                      })}
                    </Stack>
                    {chosen == null && (
                      <Typography variant="caption" sx={{ display: 'block', mt: 1, color: 'warning.main', fontWeight: 600 }}>
                        You did not answer this one.
                      </Typography>
                    )}
                    <Box sx={{ mt: 1.25, p: 1.25, borderRadius: '8px', bgcolor: 'studio.paper3' }}>
                      <Typography variant="overline" sx={{ color: 'text.secondary', fontSize: '0.64rem' }}>
                        Why
                      </Typography>
                      <Typography variant="body2" sx={{ fontSize: '0.88rem', mt: 0.15 }}>
                        {q.explain}
                      </Typography>
                    </Box>
                  </Box>
                </Stack>
              </Card>
            );
          })}
        </Stack>
      </Box>
    );
  }

  return (
    <EmptyState
      icon={<QuizRounded />}
      title="Quiz state unavailable"
      action={
        <Button variant="contained" onClick={() => dispatch(quizReset())}>
          Reset quiz
        </Button>
      }
    >
      Start a new quiz to try again.
    </EmptyState>
  );
}
