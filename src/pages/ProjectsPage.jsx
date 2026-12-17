import { useMemo, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { Box, Button, Card, CardActionArea, Chip, InputAdornment, LinearProgress, Stack, TextField, Typography } from '@mui/material';
import SearchRounded from '@mui/icons-material/SearchRounded';
import CheckCircleRounded from '@mui/icons-material/CheckCircleRounded';
import RocketLaunchRounded from '@mui/icons-material/RocketLaunchRounded';
import { PageHeader } from '../components/common/Section';
import { fonts } from '../app/theme';
import { levels, projects } from '../services/curriculum';
import { selectCompleted } from '../features/progress/selectors';
import { cleanTitle } from '../utils/format';

const PHASE_FILTERS = ['All', ...levels.map((l) => `Level ${l.level}`)];

export default function ProjectsPage() {
  const completed = useSelector(selectCompleted);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('All');

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return projects.filter((p) => {
      if (filter !== 'All' && filter !== `Level ${p.level}`) return false;
      if (!q) return true;
      const hay = `${p.title} ${p.eyebrow} ${p.result} ${(p.items || []).map((i) => `${i.title} ${i.detail}`).join(' ')}`.toLowerCase();
      return q.split(/\s+/).every((t) => hay.includes(t));
    });
  }, [query, filter]);

  const done = projects.filter((p) => completed[p.key]).length;

  return (
    <Box>
      <PageHeader
        eyebrow="Portfolio capstones"
        title="Build proof, not just notes"
        subtitle={`${projects.length} capstone projects across the roadmap. Each one ends with a working artifact, an architecture you can defend, and interview questions about the decisions you made. ${done} completed so far.`}
      />

      <Card sx={{ p: 2, mb: 3 }}>
        <Stack direction={{ xs: 'column', md: 'row' }} sx={{ gap: 1.5, alignItems: { md: 'center' } }}>
          <TextField
            size="small"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search projects, outcomes or deliverables…"
            aria-label="Search projects"
            sx={{ flex: 1, minWidth: 220 }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchRounded fontSize="small" />
                </InputAdornment>
              ),
            }}
          />
          <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
            {PHASE_FILTERS.map((f) => (
              <Chip key={f} label={f} size="small" clickable color={filter === f ? 'primary' : 'default'} variant={filter === f ? 'filled' : 'outlined'} onClick={() => setFilter(f)} />
            ))}
          </Box>
        </Stack>
        <Stack direction="row" sx={{ gap: 1.5, mt: 1.5, alignItems: 'center', flexWrap: 'wrap' }}>
          <Typography variant="caption">{visible.length} project{visible.length === 1 ? '' : 's'} shown</Typography>
          <Box sx={{ flex: 1, minWidth: 120, maxWidth: 320 }}>
            <LinearProgress variant="determinate" value={projects.length ? (done / projects.length) * 100 : 0} />
          </Box>
          <Typography variant="caption" sx={{ fontFamily: fonts.mono }}>{done}/{projects.length} complete</Typography>
        </Stack>
      </Card>

      {visible.length === 0 ? (
        <Card sx={{ p: 5, textAlign: 'center' }}>
          <Typography variant="h3">No projects match that search</Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary', mt: 1 }}>
            Try a level number, a technology, or a word from the outcome.
          </Typography>
        </Card>
      ) : (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)' }, gap: 2 }}>
          {visible.map((p) => {
            const l = levels[p.level];
            const isDone = Boolean(completed[p.key]);
            return (
              <Card key={p.key} sx={{ position: 'relative', overflow: 'hidden', borderTop: 3, borderTopColor: l.phaseColor }}>
                <CardActionArea component={RouterLink} to={`/projects/${p.key}`} sx={{ p: 2.5, height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'stretch' }}>
                  <Stack direction="row" sx={{ alignItems: 'center', gap: 1, mb: 1, flexWrap: 'wrap' }}>
                    <Chip label={`Level ${String(p.level).padStart(2, '0')}`} size="small" sx={{ bgcolor: l.phaseColor, color: '#fff', fontWeight: 600 }} />
                    <Chip label={p.key} size="small" variant="outlined" sx={{ fontFamily: fonts.mono }} />
                    {isDone && <Chip label="Completed" size="small" color="success" variant="outlined" icon={<CheckCircleRounded />} />}
                  </Stack>
                  <Typography variant="overline" sx={{ color: 'text.secondary', fontSize: '0.66rem' }}>
                    {p.eyebrow}
                  </Typography>
                  <Typography variant="h3" component="h2" sx={{ mt: 0.25 }}>
                    {cleanTitle(p.title)}
                  </Typography>
                  <Typography variant="body2" sx={{ color: 'text.secondary', mt: 1, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                    {p.result}
                  </Typography>
                  <Stack direction="row" sx={{ gap: 0.75, mt: 1.5, flexWrap: 'wrap' }}>
                    {(p.items || []).slice(0, 4).map((it) => (
                      <Chip key={it.title} label={it.title} size="small" variant="outlined" />
                    ))}
                    {(p.items || []).length > 4 && <Chip label={`+${p.items.length - 4} more`} size="small" />}
                  </Stack>
                  <Stack direction="row" sx={{ alignItems: 'center', gap: 0.75, mt: 'auto', pt: 2, color: 'primary.main' }}>
                    <RocketLaunchRounded fontSize="small" />
                    <Typography variant="caption" sx={{ fontWeight: 600 }}>
                      {p.items?.length || 0} deliverables · open project
                    </Typography>
                  </Stack>
                </CardActionArea>
              </Card>
            );
          })}
        </Box>
      )}

      <Box sx={{ mt: 3, textAlign: 'center' }}>
        <Button component={RouterLink} to="/roadmap" variant="outlined">
          See where the projects fit in the roadmap
        </Button>
      </Box>
    </Box>
  );
}
