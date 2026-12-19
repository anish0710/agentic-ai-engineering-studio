import { useEffect, useMemo, useState } from 'react';
import { Link as RouterLink, useParams, useSearchParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  Box,
  Button,
  ButtonBase,
  Card,
  Checkbox,
  Chip,
  Divider,
  LinearProgress,
  Stack,
  Typography,
} from '@mui/material';
import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';
import BookmarkRounded from '@mui/icons-material/BookmarkRounded';
import BookmarkBorderRounded from '@mui/icons-material/BookmarkBorderRounded';
import CheckCircleRounded from '@mui/icons-material/CheckCircleRounded';
import RadioButtonUncheckedRounded from '@mui/icons-material/RadioButtonUncheckedRounded';
import LightbulbOutlined from '@mui/icons-material/LightbulbOutlined';
import WarningAmberRounded from '@mui/icons-material/WarningAmberRounded';
import SmartDisplayRounded from '@mui/icons-material/SmartDisplayRounded';
import QuizRounded from '@mui/icons-material/QuizRounded';
import StyleRounded from '@mui/icons-material/StyleRounded';
import CodeRounded from '@mui/icons-material/CodeRounded';
import ArticleRounded from '@mui/icons-material/ArticleRounded';
import AutoAwesomeRounded from '@mui/icons-material/AutoAwesomeRounded';
import OpenInNewRounded from '@mui/icons-material/OpenInNewRounded';
import CloseRounded from '@mui/icons-material/CloseRounded';
import MenuBookRounded from '@mui/icons-material/MenuBookRounded';
import PageLoader from '../components/common/PageLoader';
import Markdown from '../components/common/Markdown';
import CodeBlock from '../components/common/CodeBlock';
import TopicDepth from '../components/common/TopicDepth';
import OnThisPage from '../components/common/OnThisPage';
import FlowAnimation from '../components/common/FlowAnimation';
import QACard from '../components/common/QACard';
import { SectionHeading, EmptyState } from '../components/common/Section';
import { VideoCard, useVideoPlayer } from '../components/common/Video';
import { fonts } from '../app/theme';
import {
  moduleById,
  fromSlug,
  pad2,
  topicKey,
  neighbours,
  videoById,
  videoUrl,
  levels,
} from '../services/curriculum';
import { videosForTopic } from '../services/videoRecommendations';
import { guideRequested } from '../features/curriculum/curriculumSlice';
import {
  toggleComplete,
  toggleBookmark,
  toggleTopic,
  answerInlineQuiz,
  guideVisited,
} from '../features/progress/progressSlice';
import { selectCompleted } from '../features/progress/selectors';
import { formatMinutes, slugify } from '../utils/format';
import { toastShown } from '../features/ui/uiSlice';

function scrollToId(id) {
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function InlineQuiz({ item, index, moduleId }) {
  const dispatch = useDispatch();
  const key = `${moduleId}~${index}`;
  const chosen = useSelector((s) => s.progress.quizAnswers[key]);
  const answered = chosen != null;
  const correct = answered && chosen === item.answer;

  return (
    <Card sx={{ p: { xs: 1.75, sm: 2.25 } }}>
      <Typography sx={{ fontWeight: 600, fontSize: '0.95rem' }}>
        {index + 1}. {item.q}
      </Typography>
      <Stack sx={{ gap: 0.75, mt: 1.5 }}>
        {item.options.map((opt, i) => {
          const isChosen = chosen === i;
          const isCorrect = answered && i === item.answer;
          return (
            <ButtonBase
              key={i}
              onClick={() => dispatch(answerInlineQuiz({ key, choice: i }))}
              aria-pressed={isChosen}
              sx={(t) => ({
                display: 'flex',
                alignItems: 'center',
                gap: 1.25,
                width: '100%',
                textAlign: 'left',
                px: 1.5,
                py: 1.05,
                borderRadius: '8px',
                border: 1,
                borderColor: isCorrect ? t.palette.success.main : isChosen ? t.palette.error.main : t.palette.divider,
                bgcolor: isCorrect ? t.palette.success.soft : isChosen ? t.palette.error.soft : 'background.default',
                transition: 'background-color .15s, border-color .15s',
                '&:hover': { bgcolor: isCorrect ? t.palette.success.soft : isChosen ? t.palette.error.soft : t.palette.studio.paper3 },
              })}
            >
              <Box component="span" sx={{ fontFamily: fonts.mono, fontSize: '0.76rem', fontWeight: 500, color: 'text.secondary', width: 18, flexShrink: 0 }}>
                {String.fromCharCode(65 + i)}
              </Box>
              <Box component="span" sx={{ flex: 1, fontSize: '0.88rem', lineHeight: 1.45 }}>
                {opt}
              </Box>
              {isCorrect && <CheckCircleRounded fontSize="small" color="success" />}
              {isChosen && !isCorrect && <CloseRounded fontSize="small" color="error" />}
            </ButtonBase>
          );
        })}
      </Stack>
      {answered && (
        <Box sx={{ mt: 1.5, pt: 1.25, borderTop: 1, borderColor: 'divider' }}>
          <Typography sx={{ fontWeight: 600, fontSize: '0.84rem', color: correct ? 'success.main' : 'error.main' }}>
            {correct ? 'Correct.' : `Not quite — the answer is ${String.fromCharCode(65 + item.answer)}.`}
          </Typography>
          <Box sx={{ mt: 0.5 }}>
            <Markdown dense>{item.explain}</Markdown>
          </Box>
        </Box>
      )}
    </Card>
  );
}

export default function GuidePage() {
  const { slug } = useParams();
  const id = fromSlug(slug || '');
  const module = moduleById[id];
  const dispatch = useDispatch();
  const [searchParams] = useSearchParams();
  const topicParam = searchParams.get('topic');
  const { video, play, dialog } = useVideoPlayer();

  const guide = useSelector((s) => s.curriculum.guides[id]);
  const status = useSelector((s) => s.curriculum.status[id]);
  const completed = useSelector(selectCompleted);
  const bookmarks = useSelector((s) => s.progress.bookmarks);
  const topics = useSelector((s) => s.progress.topics);

  const [flash, setFlash] = useState(null);

  useEffect(() => {
    if (module) dispatch(guideRequested(id));
  }, [dispatch, id, module]);

  useEffect(() => {
    if (guide) dispatch(guideVisited(id));
  }, [dispatch, guide, id]);

  useEffect(() => {
    if (!guide || !topicParam || !module) return undefined;
    const target = module.topics.find((t) => slugify(t.title) === topicParam);
    if (!target) return undefined;
    const s = slugify(target.title);
    setFlash(s);
    const timer = setTimeout(() => scrollToId(`topic-${s}`), 160);
    return () => clearTimeout(timer);
  }, [guide, topicParam, module]);

  const checkedCount = useMemo(
    () => (module ? module.topics.reduce((a, t) => a + (topics[topicKey(module.id, t.title)] ? 1 : 0), 0) : 0),
    [module, topics],
  );

  if (!module) {
    return (
      <EmptyState
        icon={<ArticleRounded />}
        title="Guide not found"
        action={
          <Button component={RouterLink} to="/roadmap" variant="contained">
            Open roadmap
          </Button>
        }
      >
        There is no module matching “{slug}”. Try the roadmap to find the guide you need.
      </EmptyState>
    );
  }

  if (!guide) {
    if (status === 'error' || status === 'missing') {
      return (
        <EmptyState
          icon={<ArticleRounded />}
          title="This guide could not be loaded"
          action={
            <Button component={RouterLink} to={`/levels/${module.level}`} variant="contained">
              Back to Level {pad2(module.level)}
            </Button>
          }
        >
          The content file for {module.id} · {module.name} is unavailable right now.
        </EmptyState>
      );
    }
    return <PageLoader />;
  }

  const level = levels[module.level];
  const isDone = Boolean(completed[module.id]);
  const bookmarkKey = `guide:${module.id}`;
  const isBookmarked = Boolean(bookmarks[bookmarkKey]);
  const bookmarkItem = {
    key: bookmarkKey,
    type: 'guide',
    id: module.id,
    title: `${module.idx} · ${module.name}`,
    subtitle: `Level ${pad2(module.level)} · ${module.id}`,
    href: `/guides/${module.slug}`,
  };
  const { prev, next } = neighbours(module.id);
  const topicPct = module.topics.length ? Math.round((checkedCount / module.topics.length) * 100) : 0;

  const toggleBookmarkGuide = () => {
    dispatch(toggleBookmark(bookmarkItem));
    dispatch(toastShown(isBookmarked ? 'Bookmark removed' : 'Guide bookmarked'));
  };

  const sections = [
    ['why', 'Why interviewers ask'],
    ['terms', 'Key terms'],
    ['concept', 'Concept'],
    guide.animations?.length && ['animations', 'Animations'],
    ['topics', 'Topics'],
    guide.codeExamples?.length && ['code', 'Code examples'],
    ['traps', 'Gotchas & tradeoffs'],
    guide.practice && ['practice', 'Practice'],
    guide.interview?.length && ['interview', 'Interview Q&As'],
    guide.quiz?.length && ['quiz', 'Quick quiz'],
    guide.cheatsheet?.length && ['cheatsheet', 'Cheatsheet'],
    (guide.videos?.length || guide.resourcePlaylists?.length) && ['videos', 'Videos'],
  ].filter(Boolean);

  const tocItems = [];
  for (const [id, label] of sections) {
    tocItems.push({ id, label, nested: false });
    if (id === 'topics') {
      for (const t of module.topics || []) {
        tocItems.push({ id: `topic-${slugify(t.title)}`, label: t.title, nested: true });
      }
    }
  }

  let n = 0;
  const num = () => {
    n += 1;
    return n;
  };

  return (
    <Box
      sx={{
        maxWidth: 1320,
        mx: 'auto',
        display: 'grid',
        gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 1fr) 250px' },
        gap: { xs: 0, lg: 3 },
        alignItems: 'start',
      }}
    >
      <Box sx={{ minWidth: 0 }}>
      <Button component={RouterLink} to={`/levels/${module.level}`} size="small" startIcon={<ArrowBackRounded />} sx={{ mb: 2, color: 'text.secondary' }}>
        Level {pad2(module.level)} · {level.title}
      </Button>

      {/* Header */}
      <Box sx={{ mb: 3 }}>
        <Stack direction="row" sx={{ alignItems: 'center', gap: 1, flexWrap: 'wrap', mb: 0.75 }}>
          <Typography variant="overline" sx={{ color: 'primary.main' }}>
            Level {pad2(module.level)} · Module {module.idx}
          </Typography>
          <Chip label={module.id} size="small" variant="outlined" sx={{ fontFamily: fonts.mono, height: 22 }} />
          {module.supplement && <Chip label="Supplement" size="small" color="info" variant="outlined" sx={{ height: 22 }} />}
        </Stack>
        <Typography variant="h1">
          {module.idx} · {module.name}
        </Typography>
        <Typography variant="subtitle1" sx={{ mt: 1.25, maxWidth: '78ch' }}>
          {guide.summary}
        </Typography>
        <Stack direction="row" sx={{ gap: 0.75, mt: 1.75, flexWrap: 'wrap', alignItems: 'center' }}>
          <Chip label={guide.difficulty} size="small" variant="outlined" sx={{ textTransform: 'capitalize' }} />
          <Chip label={formatMinutes(guide.estMinutes)} size="small" variant="outlined" />
          <Chip label={`${module.topics.length} topics`} size="small" variant="outlined" />
          <Chip label={`${guide.interview?.length || 0} interview Q&As`} size="small" variant="outlined" />
          {guide.animations?.length > 0 && <Chip label={`${guide.animations.length} animation${guide.animations.length === 1 ? '' : 's'}`} size="small" variant="outlined" />}
          {isDone && <Chip label="Completed" size="small" color="success" icon={<CheckCircleRounded />} />}
        </Stack>
        <Stack direction="row" sx={{ gap: 1.25, mt: 2.25, flexWrap: 'wrap', alignItems: 'center' }}>
          <Button
            variant={isDone ? 'outlined' : 'contained'}
            color={isDone ? 'success' : 'primary'}
            startIcon={isDone ? <CheckCircleRounded /> : <RadioButtonUncheckedRounded />}
            onClick={() => {
              dispatch(toggleComplete(module.id));
              dispatch(toastShown(isDone ? 'Marked as not completed' : 'Guide marked complete'));
            }}
          >
            {isDone ? 'Completed' : 'Mark guide complete'}
          </Button>
          <Button
            variant="outlined"
            startIcon={isBookmarked ? <BookmarkRounded /> : <BookmarkBorderRounded />}
            onClick={toggleBookmarkGuide}
            color={isBookmarked ? 'primary' : 'inherit'}
          >
            {isBookmarked ? 'Bookmarked' : 'Bookmark'}
          </Button>
          <Button variant="outlined" startIcon={<StyleRounded />} onClick={() => scrollToId('interview')}>
            Interview questions
          </Button>
          <Button variant="outlined" startIcon={<QuizRounded />} onClick={() => scrollToId('quiz')}>
            Quick quiz
          </Button>
        </Stack>
        {module.outcome && (
          <Box sx={{ mt: 2, p: 1.75, borderRadius: '10px', border: 1, borderColor: 'divider', bgcolor: 'studio.paper3' }}>
            <Typography variant="overline" sx={{ color: 'text.secondary', fontSize: '0.66rem' }}>
              By the end of this module you can
            </Typography>
            <Typography variant="body2" sx={{ mt: 0.25 }}>
              {module.outcome}
            </Typography>
          </Box>
        )}
      </Box>

      {/* Topic progress + TOC */}
      <Card sx={{ p: 2, mb: 1.5 }}>
        <Stack direction="row" sx={{ alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            Topic checklist
          </Typography>
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            {checkedCount} of {module.topics.length} topics checked
          </Typography>
          <Box sx={{ flex: 1, minWidth: 120 }}>
            <LinearProgress variant="determinate" value={topicPct} />
          </Box>
          <Typography variant="caption" sx={{ fontFamily: fonts.mono }}>
            {topicPct}%
          </Typography>
        </Stack>
      </Card>
      <Card sx={{ p: 1.25, mb: 3.5 }}>
        <Stack direction="row" sx={{ gap: 0.5, flexWrap: 'wrap', alignItems: 'center' }}>
          <Typography variant="overline" sx={{ color: 'text.secondary', px: 1, fontSize: '0.66rem' }}>
            On this page
          </Typography>
          {sections.map(([sid, label]) => (
            <Button key={sid} size="small" onClick={() => scrollToId(sid)} sx={{ color: 'text.secondary', fontSize: '0.78rem', minHeight: 28, px: 1 }}>
              {label}
            </Button>
          ))}
        </Stack>
      </Card>

      {/* 1. Why interviewers ask */}
      <Box component="section" id="why" sx={{ scrollMarginTop: 84 }}>
        <SectionHeading id="why" number={num()}>
          Why interviewers ask this
        </SectionHeading>
        <Stack sx={{ gap: 1 }}>
          {(guide.whyInterviewersAsk || []).map((w, i) => (
            <Box key={i} sx={{ display: 'flex', gap: 1.25, alignItems: 'flex-start' }}>
              <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: 'primary.main', mt: 0.85, flexShrink: 0 }} />
              <Typography variant="body2" sx={{ color: 'text.secondary', fontSize: '0.93rem' }}>
                {w}
              </Typography>
            </Box>
          ))}
        </Stack>
      </Box>

      {/* 2. Key terms */}
      <Box component="section" id="terms" sx={{ scrollMarginTop: 84 }}>
        <SectionHeading id="terms" number={num()}>
          Key terms
        </SectionHeading>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)' }, gap: 1.5 }}>
          {(guide.keyTerms || []).map((t) => (
            <Card key={t.term} sx={{ p: 1.75 }}>
              <Typography sx={{ fontFamily: fonts.display, fontWeight: 600, fontSize: '0.95rem' }}>{t.term}</Typography>
              <Box sx={{ mt: 0.5 }}>
                <Markdown dense>{t.definition}</Markdown>
              </Box>
            </Card>
          ))}
        </Box>
      </Box>

      {/* 3. Concept */}
      <Box component="section" id="concept" sx={{ scrollMarginTop: 84 }}>
        <SectionHeading id="concept" number={num()}>
          Concept, step by step
        </SectionHeading>
        <Card sx={{ p: { xs: 2, sm: 2.5 }, bgcolor: 'studio.paper3', mb: 2 }}>
          <Stack direction="row" sx={{ gap: 1, alignItems: 'center', mb: 0.75 }}>
            <LightbulbOutlined fontSize="small" color="primary" />
            <Typography variant="overline" sx={{ color: 'text.secondary', fontSize: '0.66rem' }}>
              Real-life analogy
            </Typography>
          </Stack>
          <Markdown>{guide.concept?.analogy}</Markdown>
        </Card>
        <Typography variant="h3" sx={{ mt: 2.5, mb: 0.75 }}>
          In plain English
        </Typography>
        <Markdown>{guide.concept?.plain}</Markdown>
        <Card sx={{ p: { xs: 2, sm: 2.5 }, mt: 2.5, borderLeft: 3, borderLeftColor: 'primary.main' }}>
          <Typography variant="overline" sx={{ color: 'text.secondary', fontSize: '0.66rem' }}>
            Precise definition
          </Typography>
          <Box sx={{ mt: 0.75 }}>
            <Markdown dense>{guide.concept?.precise}</Markdown>
          </Box>
        </Card>
        {(guide.concept?.internals || []).length > 0 && (
          <Box sx={{ mt: 3 }}>
            <Typography variant="h3" sx={{ mb: 1.5 }}>
              Under the hood
            </Typography>
            <Stack sx={{ gap: 2 }}>
              {guide.concept.internals.map((it, i) => (
                <Box key={i}>
                  <Typography variant="h4" component="h4" sx={{ mb: 0.75, color: 'primary.main' }}>
                    {it.heading}
                  </Typography>
                  <Markdown>{it.body}</Markdown>
                </Box>
              ))}
            </Stack>
          </Box>
        )}
      </Box>

      {/* 4. Animations */}
      {guide.animations?.length > 0 && (
        <Box component="section" id="animations" sx={{ scrollMarginTop: 84 }}>
          <SectionHeading id="animations" number={num()}>
            Animated walkthroughs
          </SectionHeading>
          <Typography variant="body2" sx={{ color: 'text.secondary', mb: 1.5 }}>
            Press play, or step through the flow one packet at a time. Each step narrates what is happening and why.
          </Typography>
          {guide.animations.map((a, i) => (
            <FlowAnimation key={`${a.title}-${i}`} animation={a} />
          ))}
        </Box>
      )}

      {/* 5. Topics */}
      <Box component="section" id="topics" sx={{ scrollMarginTop: 84 }}>
        <SectionHeading id="topics" number={num()}>
          Topics in this module
        </SectionHeading>
        <Typography variant="body2" sx={{ color: 'text.secondary', mb: 1.75 }}>
          Each topic is a focused lesson with an explanation, step-by-step concepts, a worked code example, common mistakes, a practice check, and matching video references. Tick a topic as you master it.
        </Typography>
        <Stack sx={{ gap: 1.75 }}>
          {module.topics.map((t) => {
            const key = topicKey(module.id, t.title);
            const isChecked = Boolean(topics[key]);
            const s = slugify(t.title);
            const note = guide.topicNotes?.[t.title] || t.detail;
            const topicVideos = videosForTopic(module, guide, t);
            return (
              <Card
                key={t.title}
                id={`topic-${s}`}
                sx={{
                  p: { xs: 1.75, sm: 2.25 },
                  scrollMarginTop: 84,
                  borderColor: flash === s ? 'primary.main' : isChecked ? 'success.main' : 'divider',
                  transition: 'border-color .3s',
                }}
              >
                <Stack direction="row" sx={{ alignItems: 'flex-start', gap: 1 }}>
                  <Checkbox
                    checked={isChecked}
                    onChange={() => dispatch(toggleTopic(key))}
                    slotProps={{ input: { 'aria-label': `Mark topic ${t.title} as covered` } }}
                    sx={{ p: 0.5, mt: -0.75 }}
                  />
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Stack direction="row" sx={{ alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                      <Typography variant="h4" component="h3" sx={{ flex: 1, minWidth: 180, textDecoration: isChecked ? 'line-through' : 'none', color: isChecked ? 'text.secondary' : 'text.primary' }}>
                        {t.title}
                      </Typography>
                      {t.group && <Chip label={t.group} size="small" variant="outlined" />}
                    </Stack>
                    <TopicDepth module={module} topic={t} note={note} />
                    <Box sx={{ mt: 1.5, pt: 1.25, borderTop: 1, borderColor: 'divider' }}>
                      <Typography variant="overline" sx={{ color: 'text.secondary', fontSize: '0.64rem', display: 'block', mb: 0.5 }}>
                        Video references for this topic
                      </Typography>
                      <Stack sx={{ gap: 0.5 }}>
                        {topicVideos.map((v) => {
                          const video = videoById[v.id] || v;
                          if (!video) return null;
                          const label = v.kind === 'mapped' ? 'Topic match' : v.kind === 'playlist' ? 'Playlist reference' : 'Related video';
                          return (
                            <Box key={`${v.id}-${t.title}`} sx={{ display: 'flex', alignItems: 'center', gap: 0.5, borderRadius: '8px', '&:hover': { bgcolor: 'studio.paper3' } }}>
                              <ButtonBase
                                onClick={() => play(video)}
                                sx={{ display: 'flex', alignItems: 'center', gap: 1, textAlign: 'left', flex: 1, minWidth: 0, px: 1, py: 0.7, borderRadius: '8px' }}
                              >
                                <SmartDisplayRounded fontSize="small" color="error" />
                                <Box sx={{ flex: 1, minWidth: 0 }}>
                                  <Typography sx={{ fontSize: '0.82rem', fontWeight: 600 }} noWrap>
                                    {video.title}
                                  </Typography>
                                  <Typography variant="caption" sx={{ display: 'block' }} noWrap>
                                    {label} · {video.playlistTitle} · {video.channel}{v.note ? ` — ${v.note}` : ''}
                                  </Typography>
                                </Box>
                              </ButtonBase>
                              <Button
                                component="a"
                                href={videoUrl(video)}
                                target="_blank"
                                rel="noreferrer"
                                aria-label={`Open ${video.title} on YouTube`}
                                size="small"
                                endIcon={<OpenInNewRounded fontSize="inherit" />}
                                sx={{ flexShrink: 0, px: 1, minWidth: 0, fontSize: '0.72rem' }}
                              >
                                YouTube
                              </Button>
                            </Box>
                          );
                        })}
                      </Stack>
                    </Box>
                  </Box>
                </Stack>
              </Card>
            );
          })}
        </Stack>
      </Box>

      {/* 6. Code examples */}
      {guide.codeExamples?.length > 0 && (
        <Box component="section" id="code" sx={{ scrollMarginTop: 84 }}>
          <SectionHeading id="code" number={num()}>
            Code examples
          </SectionHeading>
          <Stack sx={{ gap: 2.5 }}>
            {guide.codeExamples.map((c, i) => (
              <Box key={`${c.title}-${i}`}>
                <Typography variant="h4" component="h3" sx={{ mb: 0.5 }}>
                  {c.title}
                </Typography>
                <CodeBlock code={c.code} language={c.language} output={c.output} />
                <Box sx={{ mt: 0.75 }}>
                  <Markdown dense>{c.explanation}</Markdown>
                </Box>
              </Box>
            ))}
          </Stack>
        </Box>
      )}

      {/* 7. Gotchas, tradeoffs, production reality */}
      <Box component="section" id="traps" sx={{ scrollMarginTop: 84 }}>
        <SectionHeading id="traps" number={num()}>
          Gotchas, tradeoffs &amp; production reality
        </SectionHeading>
        {(guide.gotchas || []).length > 0 && (
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)' }, gap: 1.5 }}>
            {guide.gotchas.map((g) => (
              <Card key={g.title} sx={{ p: 1.75 }}>
                <Stack direction="row" sx={{ gap: 0.75, alignItems: 'center', mb: 0.5 }}>
                  <WarningAmberRounded fontSize="small" color="warning" />
                  <Typography variant="h4" component="h3">
                    {g.title}
                  </Typography>
                </Stack>
                <Markdown dense>{g.body}</Markdown>
              </Card>
            ))}
          </Box>
        )}

        {(guide.tradeoffs || []).length > 0 && (
          <Box sx={{ mt: 3 }}>
            <Typography variant="h3" sx={{ mb: 1.25 }}>
              Tradeoffs to mention
            </Typography>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)' }, gap: 1.5 }}>
              {guide.tradeoffs.map((t) => (
                <Card key={t.option} sx={{ p: 1.75 }}>
                  <Typography variant="h4" component="h3" sx={{ mb: 0.75 }}>
                    {t.option}
                  </Typography>
                  <Typography variant="body2" sx={{ fontSize: '0.86rem' }}>
                    <strong>Pros:</strong> {t.pros}
                  </Typography>
                  <Typography variant="body2" sx={{ fontSize: '0.86rem', mt: 0.5 }}>
                    <strong>Cons:</strong> {t.cons}
                  </Typography>
                  <Typography variant="body2" sx={{ fontSize: '0.86rem', mt: 0.5, color: 'text.secondary' }}>
                    <strong>Use when:</strong> {t.useWhen}
                  </Typography>
                </Card>
              ))}
            </Box>
          </Box>
        )}

        {(guide.commonWrongAnswers || []).length > 0 && (
          <Box sx={{ mt: 3 }}>
            <Typography variant="h3" sx={{ mb: 1.25 }}>
              Common wrong answers — and the better answer
            </Typography>
            <Stack sx={{ gap: 1.25 }}>
              {guide.commonWrongAnswers.map((w, i) => (
                <Card key={i} sx={{ p: 1.75 }}>
                  <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 1.5 }}>
                    <Box sx={{ flex: 1 }}>
                      <Typography variant="overline" sx={{ color: 'error.main', fontSize: '0.64rem' }}>
                        Weak answer
                      </Typography>
                      <Typography variant="body2" sx={{ mt: 0.25 }}>
                        {w.wrong}
                      </Typography>
                    </Box>
                    <Box sx={{ flex: 1 }}>
                      <Typography variant="overline" sx={{ color: 'success.main', fontSize: '0.64rem' }}>
                        Strong answer
                      </Typography>
                      <Typography variant="body2" sx={{ mt: 0.25 }}>
                        {w.right}
                      </Typography>
                    </Box>
                  </Stack>
                </Card>
              ))}
            </Stack>
          </Box>
        )}

        {guide.productionReality && (
          <Box sx={{ mt: 3 }}>
            <Typography variant="h3" sx={{ mb: 1 }}>
              Production reality
            </Typography>
            <Card sx={{ p: { xs: 2, sm: 2.5 }, borderLeft: 3, borderLeftColor: 'warning.main' }}>
              <Markdown dense>{guide.productionReality}</Markdown>
            </Card>
          </Box>
        )}
      </Box>

      {/* 8. Practice */}
      {guide.practice && (
        <Box component="section" id="practice" sx={{ scrollMarginTop: 84 }}>
          <SectionHeading id="practice" number={num()}>
            Hands-on practice
          </SectionHeading>
          <Card sx={{ p: { xs: 2, sm: 2.5 } }}>
            <Typography variant="h4" component="h3" sx={{ mb: 1 }}>
              <AutoAwesomeRounded fontSize="small" sx={{ color: 'primary.main', verticalAlign: 'middle', mr: 0.75 }} />
              {guide.practice.title}
            </Typography>
            <Box component="ol" sx={{ m: 0, pl: 3, display: 'flex', flexDirection: 'column', gap: 0.75 }}>
              {(guide.practice.steps || []).map((s, i) => (
                <Typography component="li" variant="body2" key={i} sx={{ fontSize: '0.9rem' }}>
                  {s}
                </Typography>
              ))}
            </Box>
            {(guide.practice.stretch || []).length > 0 && (
              <Box sx={{ mt: 1.75, pt: 1.25, borderTop: 1, borderColor: 'divider' }}>
                <Typography variant="overline" sx={{ color: 'text.secondary', fontSize: '0.64rem' }}>
                  Stretch goals
                </Typography>
                <Box component="ul" sx={{ m: 0, mt: 0.5, pl: 2.5 }}>
                  {guide.practice.stretch.map((s, i) => (
                    <Typography component="li" variant="body2" key={i} sx={{ fontSize: '0.88rem', color: 'text.secondary' }}>
                      {s}
                    </Typography>
                  ))}
                </Box>
              </Box>
            )}
          </Card>
        </Box>
      )}

      {/* 9. Interview Q&As */}
      {(guide.interview || []).length > 0 && (
        <Box component="section" id="interview" sx={{ scrollMarginTop: 84 }}>
          <SectionHeading id="interview" number={num()}>
            Interview questions
          </SectionHeading>
          <Stack direction="row" sx={{ alignItems: 'center', gap: 1.5, mb: 1.75, flexWrap: 'wrap' }}>
            <Typography variant="body2" sx={{ color: 'text.secondary', flex: 1, minWidth: 220 }}>
              {guide.interview.length} questions from this module. Reveal the model answer, then rate your recall so it enters your spaced-repetition queue.
            </Typography>
            <Button component={RouterLink} to={`/interview?module=${encodeURIComponent(module.id)}`} size="small" variant="outlined" startIcon={<StyleRounded />}>
              Open in Interview mode
            </Button>
          </Stack>
          <Stack sx={{ gap: 1.25 }}>
            {guide.interview.map((qa, i) => (
              <QACard
                key={i}
                qa={qa}
                cardKey={`${module.id}#${i}`}
                moduleName={module.name}
                moduleLevel={module.level}
                moduleId={module.id}
              />
            ))}
          </Stack>
        </Box>
      )}

      {/* 10. Inline quiz */}
      {(guide.quiz || []).length > 0 && (
        <Box component="section" id="quiz" sx={{ scrollMarginTop: 84 }}>
          <SectionHeading id="quiz" number={num()}>
            Quick quiz
          </SectionHeading>
          <Typography variant="body2" sx={{ color: 'text.secondary', mb: 1.75 }}>
            Check your understanding of {module.name}. Answers are saved as you go.
          </Typography>
          <Stack sx={{ gap: 1.5 }}>
            {guide.quiz.map((q, i) => (
              <InlineQuiz key={i} item={q} index={i} moduleId={module.id} />
            ))}
          </Stack>
        </Box>
      )}

      {/* 11. Cheatsheet */}
      {(guide.cheatsheet || []).length > 0 && (
        <Box component="section" id="cheatsheet" sx={{ scrollMarginTop: 84 }}>
          <SectionHeading id="cheatsheet" number={num()}>
            Cheatsheet
          </SectionHeading>
          <Card sx={{ overflow: 'hidden' }}>
            {(guide.cheatsheet || []).map((row, i) => (
              <Box
                key={i}
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', sm: '200px 1fr' },
                  gap: { xs: 0.25, sm: 2 },
                  px: 2,
                  py: 1.25,
                  borderBottom: 1,
                  borderColor: 'divider',
                  '&:last-of-type': { borderBottom: 0 },
                }}
              >
                <Typography sx={{ fontFamily: fonts.mono, fontSize: '0.8rem', color: 'primary.main', fontWeight: 500 }}>{row.k}</Typography>
                <Box>
                  <Markdown dense>{row.v}</Markdown>
                </Box>
              </Box>
            ))}
          </Card>
        </Box>
      )}

      {/* 12. Videos */}
      {((guide.videos || []).length > 0 || (guide.resourcePlaylists || []).length > 0) && (
        <Box component="section" id="videos" sx={{ scrollMarginTop: 84 }}>
          <SectionHeading id="videos" number={num()}>
            Videos & course playlists
          </SectionHeading>
          <Typography variant="body2" sx={{ color: 'text.secondary', mb: 1.75 }}>
            Open the full reference courses or play a topic video here. Topic cards also link to their most relevant videos.
          </Typography>
          {(guide.resourcePlaylists || []).length > 0 && (
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)' }, gap: 1.5, mb: 1.5 }}>
              {guide.resourcePlaylists.map((resource) => (
                <Card
                  key={resource.url}
                  component="a"
                  href={resource.url}
                  target="_blank"
                  rel="noreferrer"
                  sx={{ p: 1.75, display: 'flex', alignItems: 'center', gap: 1.5, color: 'text.primary', textDecoration: 'none', '&:hover': { borderColor: 'primary.main', bgcolor: 'studio.paper3' } }}
                >
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography sx={{ fontWeight: 600 }}>{resource.title}</Typography>
                    <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.35 }}>{resource.note}</Typography>
                  </Box>
                  <OpenInNewRounded fontSize="small" color="primary" />
                </Card>
              ))}
            </Box>
          )}
          {(guide.videos || []).length > 0 && (
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)' }, gap: 1.5 }}>
              {guide.videos.map((v) => (
                <VideoCard key={`${v.id}-${v.topic || 'module'}`} id={v.id} note={v.note || (v.topic ? `Topic: ${v.topic}` : undefined)} onPlay={play} />
              ))}
            </Box>
          )}
        </Box>
      )}

      {/* Footer: complete + prev/next */}
      <Divider sx={{ my: 4 }} />
      <Card sx={{ p: 2.5, mb: 3, display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap', bgcolor: 'studio.paper3' }}>
        <Box sx={{ flex: 1, minWidth: 220 }}>
          <Typography variant="h4">Finished this guide?</Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.25 }}>
            Marking it complete updates your mastery ring and schedules it for spaced revision after 7 days.
          </Typography>
        </Box>
        <Button
          variant={isDone ? 'outlined' : 'contained'}
          color={isDone ? 'success' : 'primary'}
          size="large"
          startIcon={isDone ? <CheckCircleRounded /> : <RadioButtonUncheckedRounded />}
          onClick={() => {
            dispatch(toggleComplete(module.id));
            dispatch(toastShown(isDone ? 'Marked as not completed' : 'Guide marked complete'));
          }}
        >
          {isDone ? 'Completed' : 'Mark as complete'}
        </Button>
      </Card>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5, mb: 2 }}>
        {prev ? (
          <Card sx={{ p: 0 }}>
            <ButtonBase component={RouterLink} to={`/guides/${prev.slug}`} sx={{ width: '100%', p: 2, textAlign: 'left', display: 'block' }}>
              <Typography variant="caption" sx={{ color: 'text.secondary', display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <ArrowBackRounded fontSize="small" /> Previous · {prev.id}
              </Typography>
              <Typography sx={{ fontWeight: 600, mt: 0.25 }}>{prev.name}</Typography>
            </ButtonBase>
          </Card>
        ) : (
          <span />
        )}
        {next ? (
          <Card sx={{ p: 0 }}>
            <ButtonBase component={RouterLink} to={`/guides/${next.slug}`} sx={{ width: '100%', p: 2, textAlign: 'right', display: 'block' }}>
              <Typography variant="caption" sx={{ color: 'text.secondary', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 0.5 }}>
                Next · {next.id} <ArrowForwardRounded fontSize="small" />
              </Typography>
              <Typography sx={{ fontWeight: 600, mt: 0.25 }}>{next.name}</Typography>
            </ButtonBase>
          </Card>
        ) : (
          <Card sx={{ p: 2 }}>
            <ButtonBase component={RouterLink} to="/interview" sx={{ width: '100%', textAlign: 'right', display: 'block' }}>
              <Typography variant="caption" sx={{ color: 'text.secondary', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 0.5 }}>
                You reached the end <ArrowForwardRounded fontSize="small" />
              </Typography>
              <Typography sx={{ fontWeight: 600, mt: 0.25 }}>Go to Interview cards</Typography>
            </ButtonBase>
          </Card>
        )}
      </Box>
      <Box sx={{ textAlign: 'center', mb: 2 }}>
        <Button component={RouterLink} to={`/levels/${module.level}`} size="small" startIcon={<MenuBookRounded />} sx={{ color: 'text.secondary' }}>
          Back to Level {pad2(module.level)} · {level.title}
        </Button>
      </Box>

      {dialog}
      </Box>
      <OnThisPage items={tocItems} title="On this page" />
    </Box>
  );
}
