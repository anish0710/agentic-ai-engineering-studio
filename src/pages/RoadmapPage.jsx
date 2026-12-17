import { Link as RouterLink } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { Box, Button, Card, CardActionArea, Chip, LinearProgress, Stack, Typography } from '@mui/material';
import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';
import CheckCircleRounded from '@mui/icons-material/CheckCircleRounded';
import { PageHeader, Stat } from '../components/common/Section';
import ProgressRing from '../components/common/ProgressRing';
import { PHASES, levels, totalModules, totalSessions, totalTopics } from '../services/curriculum';
import { selectOverall, selectLevelProgress } from '../features/progress/selectors';
import { fonts } from '../app/theme';

export default function RoadmapPage() {
  const overall = useSelector(selectOverall);
  const levelProgress = useSelector(selectLevelProgress);
  const totalProjects = levels.reduce((a, l) => a + l.projects.length, 0);

  return (
    <Box>
      <PageHeader
        eyebrow="AI Engineering Roadmap · CampusX 2026"
        title="From writing software to shipping AI systems"
        subtitle={`${levels.length} levels in ${PHASES.length} phases. Most levels end with a project you build. Go in order — each level builds on the ones before it — and finish a level by building, not just watching.`}
      />

      <Card sx={{ p: { xs: 2.25, sm: 3 }, mb: 4, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 3 }}>
        <ProgressRing value={overall.pct / 100} size={92} stroke={8} label={`${overall.pct}% complete`}>
          <Typography sx={{ fontFamily: fonts.display, fontWeight: 600, fontSize: '1.15rem' }}>{overall.pct}%</Typography>
        </ProgressRing>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: { xs: 2.5, sm: 4 }, flex: 1 }}>
          <Stat value={levels.length} label="Levels" />
          <Stat value={PHASES.length} label="Phases" />
          <Stat value={totalModules} label="Modules (incl. 5 supplements)" />
          <Stat value={totalTopics} label="Topics" />
          <Stat value={totalProjects} label="Capstone projects" />
        </Box>
        <Button component={RouterLink} to="/study-plan" variant="outlined" endIcon={<ArrowForwardRounded />}>
          Study plan
        </Button>
      </Card>

      {PHASES.map((phase) => {
        const phaseLevels = phase.levels.map((n) => levels[n]).filter(Boolean);
        const sessions = phaseLevels.reduce((a, l) => a + l.sessions, 0);
        const done = phaseLevels.reduce((a, l) => a + levelProgress[l.level].done, 0);
        const total = phaseLevels.reduce((a, l) => a + levelProgress[l.level].total, 0);
        return (
          <Box component="section" key={phase.name} sx={{ mb: 4 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 1.75, flexWrap: 'wrap' }}>
              <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: phase.color, flexShrink: 0 }} />
              <Typography variant="h2" sx={{ fontSize: '1.25rem' }}>
                {phase.name}
              </Typography>
              <Typography variant="body2" sx={{ color: 'text.secondary', flex: 1, minWidth: 180 }}>
                {phase.blurb}
              </Typography>
              <Chip label={`${phaseLevels.length} level${phaseLevels.length === 1 ? '' : 's'}`} size="small" />
              <Chip label={`${sessions} sessions`} size="small" variant="outlined" />
              <Chip label={`${done}/${total} guides`} size="small" variant="outlined" sx={{ fontFamily: fonts.mono }} />
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)', xl: 'repeat(3, 1fr)' }, gap: 2 }}>
              {phaseLevels.map((l) => {
                const prog = levelProgress[l.level];
                const p = Math.round(prog.pct * 100);
                const allDone = prog.done === prog.total && prog.total > 0;
                return (
                  <Card key={l.level} sx={{ position: 'relative', overflow: 'hidden', borderTop: 3, borderTopColor: phase.color }}>
                    <CardActionArea component={RouterLink} to={`/levels/${l.level}`} sx={{ p: 2.5, height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'stretch' }}>
                      <Stack direction="row" sx={{ alignItems: 'flex-start', gap: 1.5 }}>
                        <Box
                          sx={{
                            fontFamily: fonts.mono,
                            fontWeight: 500,
                            fontSize: '0.95rem',
                            color: '#fff',
                            bgcolor: phase.color,
                            borderRadius: '8px',
                            width: 38,
                            height: 38,
                            display: 'grid',
                            placeItems: 'center',
                            flexShrink: 0,
                          }}
                        >
                          {String(l.level).padStart(2, '0')}
                        </Box>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
                            <Typography variant="caption" sx={{ color: 'text.secondary', letterSpacing: '0.04em', textTransform: 'uppercase', fontSize: '0.68rem' }}>
                              Level {l.level}
                            </Typography>
                            {allDone && <CheckCircleRounded sx={{ fontSize: 15, color: 'success.main' }} />}
                          </Stack>
                          <Typography variant="h3" component="h3" sx={{ mt: 0.25 }}>
                            {l.title}
                          </Typography>
                        </Box>
                      </Stack>
                      <Typography
                        variant="body2"
                        sx={{ color: 'text.secondary', mt: 1.5, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden', minHeight: '4.6em' }}
                      >
                        {l.scope}
                      </Typography>
                      <Stack direction="row" sx={{ gap: 0.75, mt: 1.5, flexWrap: 'wrap' }}>
                        <Chip label={`${l.sessions} sessions`} size="small" />
                        <Chip label={`${l.modules.length} modules`} size="small" variant="outlined" />
                        <Chip label={`${l.topics ?? l.modules.reduce((a, m) => a + m.topics.length, 0)} topics`} size="small" variant="outlined" />
                        {l.projects.length > 0 && (
                          <Chip label={`${l.projects.length} capstone${l.projects.length === 1 ? '' : 's'}`} size="small" color="primary" variant="outlined" />
                        )}
                      </Stack>
                      <Box sx={{ mt: 'auto', pt: 2 }}>
                        <Stack direction="row" sx={{ justifyContent: 'space-between', mb: 0.5 }}>
                          <Typography variant="caption">
                            Interview weight <strong>{l.interviewWeight}/10</strong> · On the job <strong>{l.jobWeight}/10</strong>
                          </Typography>
                          <Typography variant="caption" sx={{ fontFamily: fonts.mono }}>
                            {prog.done}/{prog.total}
                          </Typography>
                        </Stack>
                        <LinearProgress variant="determinate" value={p} sx={{ height: 5, '& .MuiLinearProgress-bar': { bgcolor: phase.color } }} />
                      </Box>
                    </CardActionArea>
                  </Card>
                );
              })}
            </Box>
          </Box>
        );
      })}

      <Card sx={{ p: 2.5, bgcolor: 'studio.paper3' }}>
        <Typography variant="h4" sx={{ mb: 0.75 }}>
          Supplement modules
        </Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          Five extra modules fill the maths and programming foundations the roadmap assumes: Data Structures & Algorithms with Python and Data Wrangling with
          NumPy & Pandas in Level 0, plus Mathematics for AI (Linear Algebra; Calculus, Probability & Statistics) and Neural Networks & Deep Learning Essentials
          in Level 1. They appear inside their levels as “Supplement” modules.
        </Typography>
      </Card>
    </Box>
  );
}
