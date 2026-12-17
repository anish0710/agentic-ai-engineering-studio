import { useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  Box,
  Button,
  Card,
  Chip,
  Divider,
  FormControl,
  FormControlLabel,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  Switch,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import DarkModeRounded from '@mui/icons-material/DarkModeRounded';
import LightModeRounded from '@mui/icons-material/LightModeRounded';
import SettingsBrightnessRounded from '@mui/icons-material/SettingsBrightnessRounded';
import FileDownloadRounded from '@mui/icons-material/FileDownloadRounded';
import FileUploadRounded from '@mui/icons-material/FileUploadRounded';
import RestartAltRounded from '@mui/icons-material/RestartAltRounded';
import DeleteForeverRounded from '@mui/icons-material/DeleteForeverRounded';
import { PageHeader } from '../components/common/Section';
import { ACCENTS, fonts } from '../app/theme';
import { initialSettings, settingChanged, settingsImported, settingsReset } from '../features/settings/settingsSlice';
import { progressImported, progressReset, initialProgress } from '../features/progress/progressSlice';
import { clearPersisted } from '../services/storage';
import { toastShown } from '../features/ui/uiSlice';
import { modules } from '../services/curriculum';

function Row({ title, description, children }) {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1.1fr' }, gap: { xs: 1, sm: 2.5 }, alignItems: 'center', py: 2, borderBottom: 1, borderColor: 'divider', '&:last-of-type': { borderBottom: 0 } }}>
      <Box>
        <Typography sx={{ fontWeight: 600, fontSize: '0.94rem' }}>{title}</Typography>
        {description && (
          <Typography variant="body2" sx={{ color: 'text.secondary', fontSize: '0.84rem', mt: 0.35 }}>
            {description}
          </Typography>
        )}
      </Box>
      <Box sx={{ justifySelf: { xs: 'start', sm: 'end' }, width: { xs: '100%', sm: 'auto' } }}>{children}</Box>
    </Box>
  );
}

export default function SettingsPage() {
  const dispatch = useDispatch();
  const settings = useSelector((s) => s.settings);
  const progress = useSelector((s) => s.progress);
  const fileRef = useRef(null);
  const [message, setMessage] = useState(null);

  const say = (text, tone = 'success') => {
    setMessage({ text, tone });
    dispatch(toastShown(text));
  };

  const exportData = () => {
    const payload = { app: 'ai-engineering-studio', version: 1, exportedAt: new Date().toISOString(), settings, progress };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ai-engineering-studio-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    say('Backup downloaded');
  };

  const importFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      const nextSettings = data.settings && typeof data.settings === 'object' ? data.settings : null;
      const nextProgress = data.progress && typeof data.progress === 'object' ? data.progress : null;
      if (!nextSettings && !nextProgress) {
        say('That file does not look like a studio backup.', 'error');
        return;
      }
      if (nextSettings) dispatch(settingsImported({ ...initialSettings, ...nextSettings }));
      if (nextProgress) {
        dispatch(
          progressImported({
            ...initialProgress,
            ...nextProgress,
            completed: nextProgress.completed || {},
            topics: nextProgress.topics || {},
            bookmarks: nextProgress.bookmarks || {},
            starred: nextProgress.starred || {},
            cards: nextProgress.cards || {},
            activity: nextProgress.activity || {},
            quizHistory: Array.isArray(nextProgress.quizHistory) ? nextProgress.quizHistory : [],
            quizAnswers: nextProgress.quizAnswers || {},
          }),
        );
      }
      say('Backup imported. Your progress and settings were replaced.');
    } catch {
      say('Could not read that file. Is it valid JSON exported from this studio?', 'error');
    }
  };

  const resetProgress = () => {
    if (!window.confirm('Reset all progress? Completed guides, checked topics, bookmarks, stars, flashcard history and quiz results will be cleared. Settings stay.')) return;
    dispatch(progressReset());
    say('Progress reset. Settings kept.');
  };

  const resetSettings = () => {
    if (!window.confirm('Reset settings to their defaults? Your progress is not affected.')) return;
    dispatch(settingsReset());
    say('Settings reset to defaults.');
  };

  const factoryReset = () => {
    if (!window.confirm('Erase everything? This clears progress, settings and the saved browser state, returning the studio to a first visit.')) return;
    dispatch(progressReset());
    dispatch(settingsReset());
    clearPersisted();
    say('Studio reset to factory defaults.');
  };

  const counts = {
    guides: Object.keys(progress.completed).length,
    topics: Object.keys(progress.topics).length,
    bookmarks: Object.keys(progress.bookmarks).length,
    cards: Object.keys(progress.cards).length,
  };

  return (
    <Box sx={{ maxWidth: 900, mx: 'auto' }}>
      <PageHeader
        eyebrow="Settings"
        title="Make the studio yours"
        subtitle="Appearance, reading comfort and study defaults. Everything is stored locally in this browser — no account, no server, and your data is yours to export or erase."
      />

      {message && (
        <Card sx={{ p: 1.75, mb: 2.5, borderLeft: 3, borderLeftColor: message.tone === 'error' ? 'error.main' : 'success.main' }}>
          <Typography variant="body2" sx={{ fontWeight: 600 }} role="status">
            {message.text}
          </Typography>
        </Card>
      )}

      <Card sx={{ p: { xs: 2, sm: 2.75 }, mb: 2.5 }}>
        <Typography variant="h3" component="h2" sx={{ mb: 0.5 }}>
          Appearance
        </Typography>
        <Typography variant="caption" sx={{ display: 'block', mb: 1 }}>
          The topbar theme button cycles system → light → dark from anywhere.
        </Typography>
        <Row title="Theme" description="System follows your operating system preference.">
          <ToggleButtonGroup
            exclusive
            size="small"
            value={settings.theme}
            onChange={(_, v) => v && dispatch(settingChanged({ key: 'theme', value: v }))}
            aria-label="Theme"
          >
            <ToggleButton value="system" sx={{ gap: 0.5 }}>
              <SettingsBrightnessRounded fontSize="small" /> System
            </ToggleButton>
            <ToggleButton value="light" sx={{ gap: 0.5 }}>
              <LightModeRounded fontSize="small" /> Light
            </ToggleButton>
            <ToggleButton value="dark" sx={{ gap: 0.5 }}>
              <DarkModeRounded fontSize="small" /> Dark
            </ToggleButton>
          </ToggleButtonGroup>
        </Row>
        <Row title="Accent colour" description="Changes buttons, links, rings and the heatmap highlight.">
          <Stack direction="row" sx={{ gap: 0.75, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            {Object.entries(ACCENTS).map(([key, a]) => (
              <Chip
                key={key}
                label={a.label}
                size="small"
                clickable
                onClick={() => dispatch(settingChanged({ key: 'accent', value: key }))}
                variant={settings.accent === key ? 'filled' : 'outlined'}
                sx={{
                  ...(settings.accent === key ? { bgcolor: a.main, color: '#fff', '&:hover': { bgcolor: a.main } } : { borderColor: a.main, color: a.main }),
                  fontWeight: 600,
                }}
              />
            ))}
          </Stack>
        </Row>
        <Row title="Base font size" description="Scales every page for comfortable reading.">
          <ToggleButtonGroup exclusive size="small" value={settings.fontSize} onChange={(_, v) => v && dispatch(settingChanged({ key: 'fontSize', value: v }))} aria-label="Font size">
            <ToggleButton value="sm">Compact</ToggleButton>
            <ToggleButton value="md">Default</ToggleButton>
            <ToggleButton value="lg">Large</ToggleButton>
          </ToggleButtonGroup>
        </Row>
        <Row title="Reduce motion" description="Turns off transitions and stops animations from playing automatically. Respects your OS reduced-motion preference too.">
          <FormControlLabel control={<Switch checked={Boolean(settings.reduceMotion)} onChange={(e) => dispatch(settingChanged({ key: 'reduceMotion', value: e.target.checked }))} />} label={settings.reduceMotion ? 'On' : 'Off'} />
        </Row>
        <Row title="Wrap code lines" description="Default for code blocks. Each block has its own wrap toggle in the header.">
          <FormControlLabel control={<Switch checked={Boolean(settings.wrapCode)} onChange={(e) => dispatch(settingChanged({ key: 'wrapCode', value: e.target.checked }))} />} label={settings.wrapCode ? 'Wrap long lines' : 'Scroll horizontally'} />
        </Row>
      </Card>

      <Card sx={{ p: { xs: 2, sm: 2.75 }, mb: 2.5 }}>
        <Typography variant="h3" component="h2" sx={{ mb: 0.5 }}>
          Study defaults
        </Typography>
        <Typography variant="caption" sx={{ display: 'block', mb: 1 }}>
          Used for the dashboard goal ring and as the starting configuration for each new quiz.
        </Typography>
        <Row title="Daily goal" description="Study actions per day (guide completion, topic checks, flashcard ratings, quiz answers).">
          <FormControl size="small" sx={{ minWidth: 160 }}>
            <InputLabel id="set-goal">Daily goal</InputLabel>
            <Select labelId="set-goal" label="Daily goal" value={settings.dailyGoal} onChange={(e) => dispatch(settingChanged({ key: 'dailyGoal', value: e.target.value }))}>
              {[1, 2, 3, 5, 8, 10].map((n) => (
                <MenuItem key={n} value={n}>
                  {n} action{n === 1 ? '' : 's'} / day
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Row>
        <Row title="Default quiz length" description="Number of questions a new timed quiz starts with.">
          <FormControl size="small" sx={{ minWidth: 160 }}>
            <InputLabel id="set-qcount">Questions</InputLabel>
            <Select labelId="set-qcount" label="Questions" value={settings.quizCount} onChange={(e) => dispatch(settingChanged({ key: 'quizCount', value: e.target.value }))}>
              {[5, 10, 15, 20, 30].map((n) => (
                <MenuItem key={n} value={n}>
                  {n} questions
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Row>
        <Row title="Time per question" description="Total quiz time = questions × seconds per question.">
          <FormControl size="small" sx={{ minWidth: 160 }}>
            <InputLabel id="set-qsec">Seconds</InputLabel>
            <Select labelId="set-qsec" label="Seconds" value={settings.quizSecondsPerQuestion} onChange={(e) => dispatch(settingChanged({ key: 'quizSecondsPerQuestion', value: e.target.value }))}>
              {[20, 30, 45, 60, 90].map((n) => (
                <MenuItem key={n} value={n}>
                  {n} seconds
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Row>
      </Card>

      <Card sx={{ p: { xs: 2, sm: 2.75 }, mb: 2.5 }}>
        <Typography variant="h3" component="h2" sx={{ mb: 0.5 }}>
          Your data
        </Typography>
        <Typography variant="caption" sx={{ display: 'block', mb: 1.5 }}>
          Progress is saved in this browser under <Box component="code" sx={{ fontFamily: fonts.mono, fontSize: '0.78rem' }}>ai_studio_state_v1</Box>. Export a JSON backup before clearing site data or switching computers.
        </Typography>
        <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap', mb: 1.5 }}>
          <Chip label={`${counts.guides} guides complete`} size="small" variant="outlined" />
          <Chip label={`${counts.topics} topics checked`} size="small" variant="outlined" />
          <Chip label={`${counts.bookmarks} bookmarks`} size="small" variant="outlined" />
          <Chip label={`${counts.cards} cards practised`} size="small" variant="outlined" />
        </Stack>
        <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}>
          <Button variant="contained" startIcon={<FileDownloadRounded />} onClick={exportData}>
            Export backup
          </Button>
          <Button variant="outlined" startIcon={<FileUploadRounded />} onClick={() => fileRef.current?.click()}>
            Import backup
          </Button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={importFile} />
        </Stack>
        <Divider sx={{ my: 2.5 }} />
        <Typography variant="h4" sx={{ mb: 0.25 }}>
          Reset
        </Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary', fontSize: '0.86rem', mb: 1.5 }}>
          These actions cannot be undone. Export a backup first if you might want your progress back.
        </Typography>
        <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}>
          <Button variant="outlined" color="warning" startIcon={<RestartAltRounded />} onClick={resetProgress}>
            Reset progress only
          </Button>
          <Button variant="outlined" color="warning" startIcon={<RestartAltRounded />} onClick={resetSettings}>
            Reset settings only
          </Button>
          <Button variant="outlined" color="error" startIcon={<DeleteForeverRounded />} onClick={factoryReset}>
            Erase everything
          </Button>
        </Stack>
      </Card>

      <Typography variant="caption" sx={{ display: 'block', textAlign: 'center', color: 'text.secondary' }}>
        AI Engineering Interview Studio · 18 levels · {modules.length} modules · content and progress stay on this device.
      </Typography>
    </Box>
  );
}
