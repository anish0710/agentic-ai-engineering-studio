import { useEffect, useMemo, useState } from 'react';
import { Link as RouterLink, useParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Accordion, AccordionDetails, AccordionSummary, Box, Button, Card, Checkbox, Chip, Divider, Stack, Typography } from '@mui/material';
import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';
import BookmarkRounded from '@mui/icons-material/BookmarkRounded';
import BookmarkBorderRounded from '@mui/icons-material/BookmarkBorderRounded';
import CheckCircleRounded from '@mui/icons-material/CheckCircleRounded';
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import RadioButtonUncheckedRounded from '@mui/icons-material/RadioButtonUncheckedRounded';
import RocketLaunchRounded from '@mui/icons-material/RocketLaunchRounded';
import PageLoader from '../components/common/PageLoader';
import Markdown from '../components/common/Markdown';
import CodeBlock from '../components/common/CodeBlock';
import FlowAnimation from '../components/common/FlowAnimation';
import OnThisPage from '../components/common/OnThisPage';
import QACard from '../components/common/QACard';
import { EmptyState, SectionHeading } from '../components/common/Section';
import { VideoCard, useVideoPlayer } from '../components/common/Video';
import { fonts } from '../app/theme';
import { levels, projects, projectByKey, pad2 } from '../services/curriculum';
import { projectRequested } from '../features/curriculum/curriculumSlice';
import { toggleComplete, toggleBookmark } from '../features/progress/progressSlice';
import { selectCompleted } from '../features/progress/selectors';
import { toastShown } from '../features/ui/uiSlice';
import { cleanTitle } from '../utils/format';

export default function ProjectPage() {
  const { key } = useParams();
  const dispatch = useDispatch();
  const meta = projectByKey[key];
  const project = useSelector((s) => s.curriculum.projects[key]);
  const status = useSelector((s) => s.curriculum.status[key]);
  const completed = useSelector(selectCompleted);
  const bookmarks = useSelector((s) => s.progress.bookmarks);
  const { play, dialog } = useVideoPlayer();
  const [checked, setChecked] = useState({});

  useEffect(() => {
    if (meta) dispatch(projectRequested(key));
  }, [dispatch, key, meta]);

  const level = meta ? levels[meta.level] : null;
  const bookmarkKey = `project:${key}`;
  const isBookmarked = Boolean(bookmarks[bookmarkKey]);
  const isDone = Boolean(completed[key]);

  const index = useMemo(() => projects.findIndex((p) => p.key === key), [key]);
  const prev = projects[index - 1];
  const next = projects[index + 1];

  if (!meta) {
    return (
      <EmptyState
        icon={<RocketLaunchRounded />}
        title="Project not found"
        action={
          <Button component={RouterLink} to="/projects" variant="contained">
            All projects
          </Button>
        }
      >
        There is no capstone called “{key}”.
      </EmptyState>
    );
  }

  if (!project) {
    if (status === 'missing' || status === 'error') {
      return (
        <EmptyState
          icon={<RocketLaunchRounded />}
          title="Project brief unavailable"
          action={
            <Button component={RouterLink} to="/projects" variant="contained">
              Back to projects
            </Button>
          }
        >
          The content file for {key} could not be loaded.
        </EmptyState>
      );
    }
    return <PageLoader />;
  }

  const checkedCount = (project.acceptance || []).filter((_, i) => checked[i]).length;

  const tocItems = [
    { id: 'architecture', label: 'Architecture & decisions', nested: false },
    { id: 'system-flow', label: 'System flow', nested: false },
    { id: 'structure', label: 'Repository structure', nested: false },
    { id: 'milestones', label: 'Build milestones', nested: false },
    (project.starterCode || []).length > 0 && { id: 'starter-code', label: 'Starter code', nested: false },
    { id: 'definition-of-done', label: 'Definition of done', nested: false },
    (project.interview || []).length > 0 && { id: 'interview', label: 'Defend it in an interview', nested: false },
    (project.videos || []).length > 0 && { id: 'videos', label: 'Watch before you build', nested: false },
  ].filter(Boolean);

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
      <Button component={RouterLink} to="/projects" size="small" startIcon={<ArrowBackRounded />} sx={{ mb: 2, color: 'text.secondary' }}>
        Projects
      </Button>

      <Box sx={{ mb: 3 }}>
        <Stack direction="row" sx={{ gap: 1, alignItems: 'center', flexWrap: 'wrap', mb: 0.75 }}>
          <Chip label={`Level ${pad2(meta.level)} · ${level.phase}`} size="small" sx={{ bgcolor: level.phaseColor, color: '#fff', fontWeight: 600 }} />
          <Chip label={key} size="small" variant="outlined" sx={{ fontFamily: fonts.mono }} />
          {isDone && <Chip label="Completed" size="small" color="success" icon={<CheckCircleRounded />} />}
        </Stack>
        <Typography variant="overline" sx={{ color: 'text.secondary' }}>
          {meta.eyebrow}
        </Typography>
        <Typography variant="h1">{cleanTitle(meta.title)}</Typography>
        <Typography variant="subtitle1" sx={{ mt: 1.25, maxWidth: '78ch' }}>
          {project.summary}
        </Typography>
        <Stack direction="row" sx={{ gap: 1.25, mt: 2, flexWrap: 'wrap' }}>
          <Button
            variant={isDone ? 'outlined' : 'contained'}
            color={isDone ? 'success' : 'primary'}
            startIcon={isDone ? <CheckCircleRounded /> : <RadioButtonUncheckedRounded />}
            onClick={() => {
              dispatch(toggleComplete(key));
              dispatch(toastShown(isDone ? 'Project marked incomplete' : 'Capstone marked complete'));
            }}
          >
            {isDone ? 'Completed' : 'Mark project complete'}
          </Button>
          <Button
            variant="outlined"
            color={isBookmarked ? 'primary' : 'inherit'}
            startIcon={isBookmarked ? <BookmarkRounded /> : <BookmarkBorderRounded />}
            onClick={() => {
              dispatch(
                toggleBookmark({
                  key: bookmarkKey,
                  type: 'project',
                  id: key,
                  title: cleanTitle(meta.title),
                  subtitle: `Level ${pad2(meta.level)} · ${meta.eyebrow}`,
                  href: `/projects/${key}`,
                }),
              );
              dispatch(toastShown(isBookmarked ? 'Bookmark removed' : 'Project bookmarked'));
            }}
          >
            {isBookmarked ? 'Bookmarked' : 'Bookmark'}
          </Button>
          <Button variant="outlined" startIcon={<RocketLaunchRounded />} onClick={() => document.getElementById('milestones')?.scrollIntoView({ behavior: 'smooth' })}>
            Build steps
          </Button>
        </Stack>
        {meta.result && (
          <Card sx={{ mt: 2.5, p: 2, bgcolor: 'studio.paper3' }}>
            <Typography variant="overline" sx={{ color: 'text.secondary', fontSize: '0.66rem' }}>
              Shipped outcome
            </Typography>
            <Typography variant="body2" sx={{ mt: 0.35 }}>
              {meta.result}
            </Typography>
          </Card>
        )}
      </Box>

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1.55fr) minmax(0, 1fr)' },
          gap: 2.5,
          mb: 4,
          width: '100%',
          minWidth: 0,
        }}
      >
        <Box component="section" id="architecture" sx={{ minWidth: 0, overflowX: 'auto', scrollMarginTop: 84 }}>
          <SectionHeading number={1}>Architecture &amp; decisions</SectionHeading>
          <Markdown>{project.architecture}</Markdown>
        </Box>
        <Stack sx={{ gap: 2, minWidth: 0 }}>
          <Card sx={{ p: 2, minWidth: 0, overflow: 'hidden' }}>
            <Typography variant="h4" sx={{ mb: 1.25 }}>
              Stack
            </Typography>
            <Stack sx={{ gap: 1.25 }}>
              {(project.stack || []).map((s) => (
                <Box
                  key={s.name}
                  sx={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'flex-start',
                    gap: 0.4,
                    minWidth: 0,
                  }}
                >
                  <Chip
                    label={s.name}
                    size="small"
                    sx={{
                      fontFamily: fonts.mono,
                      maxWidth: '100%',
                      '& .MuiChip-label': { whiteSpace: 'normal', py: 0.25 },
                    }}
                  />
                  <Typography variant="body2" sx={{ color: 'text.secondary', fontSize: '0.84rem', overflowWrap: 'anywhere' }}>
                    {s.purpose}
                  </Typography>
                </Box>
              ))}
            </Stack>
          </Card>
          <Card sx={{ p: 2, minWidth: 0, overflow: 'hidden' }}>
            <Typography variant="h4" sx={{ mb: 1 }}>
              Deliverables
            </Typography>
            <Box component="ul" sx={{ m: 0, pl: 2.25 }}>
              {(meta.items || []).map((it) => (
                <Typography component="li" variant="body2" key={it.title} sx={{ mb: 0.6, fontSize: '0.86rem', overflowWrap: 'anywhere' }}>
                  <strong>{it.title}</strong> — {it.detail}
                </Typography>
              ))}
            </Box>
          </Card>
        </Stack>
      </Box>

      <Box component="section" id="system-flow" sx={{ mb: 4, scrollMarginTop: 84 }}>
        <SectionHeading number={2}>System flow</SectionHeading>
        {project.animation && <FlowAnimation animation={project.animation} />}
      </Box>

      <Box component="section" id="structure" sx={{ mb: 4, scrollMarginTop: 84 }}>
        <SectionHeading number={3}>Repository structure</SectionHeading>
        <CodeBlock code={project.structure} language="text" title="Suggested layout" />
      </Box>

      <Box component="section" id="milestones" sx={{ mb: 4, scrollMarginTop: 84 }}>
        <SectionHeading number={4}>Build it, milestone by milestone</SectionHeading>
        <Typography variant="body2" sx={{ color: 'text.secondary', mb: 1.75 }}>
          Work in order. Each milestone leaves the project in a runnable state and produces something you can show or test.
        </Typography>
        <Stack sx={{ gap: 1.25 }}>
          {(project.milestones || []).map((m, i) => (
            <Accordion key={m.title} defaultExpanded={i === 0} disableGutters sx={{ border: 1, borderColor: 'divider', borderRadius: '10px !important', '&:before': { display: 'none' } }}>
              <AccordionSummary expandIcon={<ExpandMoreRounded />}>
                <Stack direction="row" sx={{ alignItems: 'center', gap: 1.25 }}>
                  <Box sx={{ fontFamily: fonts.mono, fontSize: '0.76rem', color: 'primary.main', fontWeight: 600 }}>{String(i + 1).padStart(2, '0')}</Box>
                  <Typography sx={{ fontWeight: 600, fontSize: '0.94rem' }}>{m.title}</Typography>
                </Stack>
              </AccordionSummary>
              <AccordionDetails>
                <Markdown dense>{m.body}</Markdown>
              </AccordionDetails>
            </Accordion>
          ))}
        </Stack>
      </Box>

      {(project.starterCode || []).length > 0 && (
        <Box component="section" id="starter-code" sx={{ mb: 4, scrollMarginTop: 84 }}>
          <SectionHeading number={5}>Starter code</SectionHeading>
          <Stack sx={{ gap: 2.5 }}>
            {project.starterCode.map((c, i) => (
              <Box key={`${c.title}-${i}`}>
                <Typography variant="h4" component="h3" sx={{ mb: 0.5 }}>
                  {c.title}
                </Typography>
                <CodeBlock code={c.code} language={c.language} output={c.output} />
                <Markdown dense>{c.explanation}</Markdown>
              </Box>
            ))}
          </Stack>
        </Box>
      )}

      <Box component="section" id="definition-of-done" sx={{ mb: 4, scrollMarginTop: 84 }}>
        <SectionHeading number={6}>Definition of done</SectionHeading>
        <Card sx={{ p: 1.5 }}>
          <Stack direction="row" sx={{ alignItems: 'center', gap: 1, px: 1, py: 0.75, mb: 0.5, flexWrap: 'wrap' }}>
            <Typography variant="body2" sx={{ fontWeight: 600, flex: 1 }}>
              {checkedCount} of {(project.acceptance || []).length} checks complete
            </Typography>
            <Button size="small" variant="outlined" onClick={() => setChecked({})}>
              Reset checks
            </Button>
          </Stack>
          {(project.acceptance || []).map((a, i) => (
            <Box key={a} sx={{ display: 'flex', gap: 1, alignItems: 'flex-start', p: 1, borderRadius: '8px', '&:hover': { bgcolor: 'studio.paper3' } }}>
              <Checkbox size="small" checked={Boolean(checked[i])} onChange={() => setChecked((c) => ({ ...c, [i]: !c[i] }))} slotProps={{ input: { 'aria-label': a } }} sx={{ p: 0.5, mt: -0.5 }} />
              <Typography variant="body2" sx={{ fontSize: '0.9rem', textDecoration: checked[i] ? 'line-through' : 'none', color: checked[i] ? 'text.secondary' : 'text.primary' }}>
                {a}
              </Typography>
            </Box>
          ))}
        </Card>
      </Box>

      {(project.interview || []).length > 0 && (
        <Box component="section" id="interview" sx={{ mb: 4, scrollMarginTop: 84 }}>
          <SectionHeading number={7}>Defend it in an interview</SectionHeading>
          <Typography variant="body2" sx={{ color: 'text.secondary', mb: 1.75 }}>
            These are the follow-ups a strong interviewer will ask about this build. Rate your answer to add it to revision.
          </Typography>
          <Stack sx={{ gap: 1.25 }}>
            {project.interview.map((qa, i) => (
              <QACard key={i} qa={qa} cardKey={`project:${key}#${i}`} moduleName={cleanTitle(meta.title)} moduleLevel={meta.level} moduleId={key} bookmarkHref={`/projects/${key}`} />
            ))}
          </Stack>
        </Box>
      )}

      {(project.videos || []).length > 0 && (
        <Box component="section" id="videos" sx={{ mb: 4, scrollMarginTop: 84 }}>
          <SectionHeading number={8}>Watch before you build</SectionHeading>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)' }, gap: 1.5 }}>
            {project.videos.map((v) => (
              <VideoCard key={v.id} id={v.id} note={v.note} onPlay={play} />
            ))}
          </Box>
        </Box>
      )}

      <Divider sx={{ my: 3 }} />
      <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ justifyContent: 'space-between', gap: 1.5 }}>
        {prev ? (
          <Button component={RouterLink} to={`/projects/${prev.key}`} startIcon={<ArrowBackRounded />} variant="outlined">
            {cleanTitle(prev.title)}
          </Button>
        ) : (
          <span />
        )}
        {next ? (
          <Button component={RouterLink} to={`/projects/${next.key}`} endIcon={<ArrowForwardRounded />} variant="outlined">
            {cleanTitle(next.title)}
          </Button>
        ) : (
          <Button component={RouterLink} to="/interview" endIcon={<ArrowForwardRounded />} variant="outlined">
            Interview cards
          </Button>
        )}
      </Stack>

      {dialog}
      </Box>
      <OnThisPage items={tocItems} title="On this page" />
    </Box>
  );
}
