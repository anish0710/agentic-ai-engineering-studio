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
  Typography,
} from '@mui/material';
import SearchRounded from '@mui/icons-material/SearchRounded';
import CodeRounded from '@mui/icons-material/CodeRounded';
import ContentCopyRounded from '@mui/icons-material/ContentCopyRounded';
import { PageHeader, EmptyState } from '../components/common/Section';
import CodeBlock from '../components/common/CodeBlock';
import Markdown from '../components/common/Markdown';
import { fonts } from '../app/theme';
import { levels, modules, pad2 } from '../services/curriculum';
import { selectAllExamples } from '../features/curriculum/selectors';
import { useCurriculumCorpus } from '../features/curriculum/useCurriculumCorpus';

const PAGE = 12;
const LANGS = ['python', 'typescript', 'javascript', 'bash', 'sql', 'yaml', 'dockerfile', 'json', 'toml', 'text'];

export default function ExamplesPage() {
  const corpusStatus = useCurriculumCorpus();
  const all = useSelector(selectAllExamples);
  const [params, setParams] = useSearchParams();
  const moduleParam = params.get('module') || 'all';
  const focusParam = params.get('focus');
  const [moduleFilter, setModuleFilter] = useState(moduleParam);
  const [level, setLevel] = useState('all');
  const [language, setLanguage] = useState('all');
  const [search, setSearch] = useState('');
  const [visible, setVisible] = useState(PAGE);

  useEffect(() => {
    setModuleFilter(moduleParam);
  }, [moduleParam]);

  useEffect(() => {
    if (!focusParam) return undefined;
    const t = setTimeout(() => {
      document.getElementById(`example-${moduleParam}-${focusParam}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 350);
    return () => clearTimeout(t);
  }, [focusParam, moduleParam, all.length]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return all.filter((c) => {
      if (moduleFilter !== 'all' && c.moduleId !== moduleFilter) return false;
      if (level !== 'all' && c.moduleLevel !== level) return false;
      if (language !== 'all' && c.language !== language) return false;
      if (!q) return true;
      return `${c.title} ${c.explanation} ${c.code} ${c.language} ${c.moduleName}`.toLowerCase().includes(q);
    });
  }, [all, moduleFilter, level, language, search]);

  useEffect(() => {
    setVisible(PAGE);
  }, [moduleFilter, level, language, search]);

  const languagesPresent = useMemo(() => LANGS.filter((l) => all.some((c) => c.language === l)), [all]);
  const [copiedKey, setCopiedKey] = useState(null);

  return (
    <Box>
      <PageHeader
        eyebrow="Code examples"
        title="Read it, run it, break it, explain it"
        subtitle={`${all.length} annotated snippets lifted from the guides — from first API calls and embeddings to agents, evals, serving and fine-tuning. Every example includes the reasoning behind the code, not just the code.`}
      />

      {corpusStatus === 'loading' && (
        <Card aria-live="polite" sx={{ p: 1.5, mb: 2 }}>
          <Typography variant="body2" sx={{ mb: 1 }}>Loading code examples…</Typography>
          <LinearProgress />
        </Card>
      )}

      <Card sx={{ p: 2, mb: 3 }}>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1.4fr 1fr 1fr 1fr' }, gap: 1.5 }}>
          <TextField
            size="small"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search titles, code or explanations…"
            aria-label="Search code examples"
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchRounded fontSize="small" />
                </InputAdornment>
              ),
            }}
          />
          <FormControl size="small">
            <InputLabel id="ex-level">Level</InputLabel>
            <Select
              labelId="ex-level"
              label="Level"
              value={level}
              onChange={(e) => { setLevel(e.target.value); setModuleFilter('all'); setParams({}); }}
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
          <FormControl size="small">
            <InputLabel id="ex-module">Module</InputLabel>
            <Select labelId="ex-module" label="Module" value={moduleFilter} onChange={(e) => { setModuleFilter(e.target.value); setParams(e.target.value === 'all' ? {} : { module: e.target.value }); }} MenuProps={{ PaperProps: { sx: { maxHeight: 360 } } }}>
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
          <FormControl size="small">
            <InputLabel id="ex-lang">Language</InputLabel>
            <Select labelId="ex-lang" label="Language" value={language} onChange={(e) => setLanguage(e.target.value)}>
              <MenuItem value="all">All languages</MenuItem>
              {languagesPresent.map((l) => (
                <MenuItem key={l} value={l} sx={{ textTransform: 'capitalize' }}>
                  {l}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Box>
        <Stack direction="row" sx={{ gap: 1, mt: 1.5, alignItems: 'center', flexWrap: 'wrap' }}>
          <Typography variant="caption" sx={{ flex: 1, minWidth: 160 }}>
            {filtered.length} example{filtered.length === 1 ? '' : 's'} match
            {focusParam && moduleParam !== 'all' ? ` · showing ${moduleParam}` : ''}
          </Typography>
          {(moduleFilter !== 'all' || level !== 'all' || language !== 'all' || search) && (
            <Button
              size="small"
              onClick={() => {
                setModuleFilter('all');
                setLevel('all');
                setLanguage('all');
                setSearch('');
                setParams({});
              }}
            >
              Clear filters
            </Button>
          )}
          {focusParam && moduleParam !== 'all' && (
            <Chip label={`Focused on example #${Number(focusParam) + 1}`} size="small" color="primary" variant="outlined" onDelete={() => setParams({ module: moduleParam })} />
          )}
        </Stack>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState icon={<CodeRounded />} title="No examples match these filters">
          {all.length === 0 ? 'Guides are still loading in the background — try again in a moment.' : 'Try a different language, level, or a shorter search.'}
        </EmptyState>
      ) : (
        <Stack sx={{ gap: 3 }}>
          {filtered.slice(0, visible).map((c) => (
            <Card
              key={c.key}
              id={`example-${c.moduleId}-${c.key.split('$')[1]}`}
              sx={{ p: { xs: 2, sm: 2.5 }, scrollMarginTop: 80, borderColor: focusParam && c.key === `${moduleParam}$${focusParam}` ? 'primary.main' : 'divider' }}
            >
              <Stack direction="row" sx={{ alignItems: 'flex-start', gap: 1.25, flexWrap: 'wrap', mb: 0.75 }}>
                <Typography variant="h3" component="h2" sx={{ flex: 1, minWidth: 220 }}>
                  {c.title}
                </Typography>
                <Chip label={c.moduleId} size="small" variant="outlined" sx={{ fontFamily: fonts.mono }} />
                <Chip label={c.moduleName} size="small" variant="outlined" />
                <Chip label={`Level ${pad2(c.moduleLevel)}`} size="small" variant="outlined" />
              </Stack>
              <CodeBlock code={c.code} language={c.language} output={c.output} title={c.title} />
              <Markdown dense>{c.explanation}</Markdown>
              <Stack direction="row" sx={{ gap: 1, mt: 1.5, flexWrap: 'wrap' }}>
                <Button size="small" variant="outlined" component="a" href={`#/guides/${c.moduleId.replace('.', '-')}`}>
                  Open guide {c.moduleId}
                </Button>
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<ContentCopyRounded />}
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(c.code);
                      setCopiedKey(c.key);
                      setTimeout(() => setCopiedKey((k) => (k === c.key ? null : k)), 1500);
                    } catch {
                      /* clipboard blocked */
                    }
                  }}
                >
                  {copiedKey === c.key ? 'Copied' : 'Copy code'}
                </Button>
              </Stack>
            </Card>
          ))}
          {visible < filtered.length && (
            <Box sx={{ textAlign: 'center' }}>
              <Button variant="contained" onClick={() => setVisible((v) => v + PAGE)}>
                Show {Math.min(PAGE, filtered.length - visible)} more examples
              </Button>
              <Typography variant="caption" sx={{ display: 'block', mt: 0.75 }}>
                Showing {Math.min(visible, filtered.length)} of {filtered.length}
              </Typography>
            </Box>
          )}
        </Stack>
      )}
    </Box>
  );
}
