import { useMemo, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Box, Button, Card, Chip, IconButton, InputAdornment, Stack, TextField, Tooltip, Typography } from '@mui/material';
import SearchRounded from '@mui/icons-material/SearchRounded';
import BookmarkRounded from '@mui/icons-material/BookmarkBorderRounded';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import OpenInNewRounded from '@mui/icons-material/OpenInNewRounded';
import MenuBookRounded from '@mui/icons-material/MenuBookRounded';
import StyleRounded from '@mui/icons-material/StyleRounded';
import RocketLaunchRounded from '@mui/icons-material/RocketLaunchRounded';
import { PageHeader, EmptyState } from '../components/common/Section';
import { fonts } from '../app/theme';
import { toggleBookmark } from '../features/progress/progressSlice';
import { toastShown } from '../features/ui/uiSlice';
import { shortDate } from '../utils/format';

const TYPES = {
  guide: { label: 'Guide', color: 'primary', icon: MenuBookRounded },
  qa: { label: 'Question', color: 'warning', icon: StyleRounded },
  project: { label: 'Project', color: 'success', icon: RocketLaunchRounded },
};

export default function BookmarksPage() {
  const dispatch = useDispatch();
  const bookmarks = useSelector((s) => s.progress.bookmarks);
  const starred = useSelector((s) => s.progress.starred);
  const [type, setType] = useState('all');
  const [search, setSearch] = useState('');

  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    return Object.values(bookmarks)
      .filter((b) => type === 'all' || b.type === type)
      .filter((b) => !q || `${b.title} ${b.subtitle || ''}`.toLowerCase().includes(q))
      .sort((a, b) => (a.addedAt < b.addedAt ? 1 : -1));
  }, [bookmarks, type, search]);

  const counts = useMemo(() => {
    const c = { all: 0, guide: 0, qa: 0, project: 0 };
    for (const b of Object.values(bookmarks)) {
      c.all += 1;
      if (c[b.type] != null) c[b.type] += 1;
    }
    return c;
  }, [bookmarks]);

  const remove = (b) => {
    dispatch(toggleBookmark({ key: b.key }));
    dispatch(toastShown('Bookmark removed'));
  };

  return (
    <Box>
      <PageHeader
        eyebrow="Saved for later"
        title="Bookmarks"
        subtitle="Guides, capstones and interview questions you flagged while studying. Starred questions are a separate, tighter list used for quick recall — both live in this browser with the rest of your progress."
      />

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1.4fr 1fr' }, gap: 1.5, mb: 3 }}>
        <Card sx={{ p: 2 }}>
          <Stack direction="row" sx={{ gap: 0.75, flexWrap: 'wrap', alignItems: 'center' }}>
            {[
              ['all', 'All'],
              ['guide', 'Guides'],
              ['qa', 'Questions'],
              ['project', 'Projects'],
            ].map(([key, label]) => (
              <Chip
                key={key}
                label={`${label} · ${counts[key] || 0}`}
                size="small"
                clickable
                color={type === key ? 'primary' : 'default'}
                variant={type === key ? 'filled' : 'outlined'}
                onClick={() => setType(key)}
              />
            ))}
          </Stack>
          <TextField
            size="small"
            fullWidth
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter bookmarks…"
            aria-label="Filter bookmarks"
            sx={{ mt: 1.5 }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchRounded fontSize="small" />
                </InputAdornment>
              ),
            }}
          />
        </Card>
        <Card sx={{ p: 2, display: 'flex', flexDirection: 'column', justifyContent: 'center', bgcolor: 'studio.paper3' }}>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            {Object.keys(starred).length} starred question{Object.keys(starred).length === 1 ? '' : 's'}
          </Typography>
          <Typography variant="caption" sx={{ display: 'block', mt: 0.25 }}>
            Starred questions get their own section on the revision sheet.
          </Typography>
          <Stack direction="row" sx={{ gap: 1, mt: 1 }}>
            <Button component={RouterLink} to="/revision" size="small" variant="outlined">
              Revision sheet
            </Button>
            <Button component={RouterLink} to="/interview" size="small" variant="outlined">
              Interview cards
            </Button>
          </Stack>
        </Card>
      </Box>

      {list.length === 0 ? (
        <EmptyState
          icon={<BookmarkRounded />}
          title={counts.all === 0 ? 'Nothing bookmarked yet' : 'No bookmarks match'}
          action={
            counts.all === 0 ? (
              <Stack direction="row" sx={{ gap: 1, justifyContent: 'center', flexWrap: 'wrap' }}>
                <Button component={RouterLink} to="/roadmap" variant="contained">
                  Browse the roadmap
                </Button>
                <Button component={RouterLink} to="/projects" variant="outlined">
                  Browse projects
                </Button>
              </Stack>
            ) : (
              <Button
                variant="outlined"
                onClick={() => {
                  setType('all');
                  setSearch('');
                }}
              >
                Clear filter
              </Button>
            )
          }
        >
          {counts.all === 0
            ? 'Use the bookmark button at the top of any guide or capstone, or on any interview question card, to collect it here.'
            : 'Try a different type or clear the text filter.'}
        </EmptyState>
      ) : (
        <Stack sx={{ gap: 1.25 }}>
          {list.map((b) => {
            const meta = TYPES[b.type] || { label: b.type, color: 'default', icon: BookmarkRounded };
            const Icon = meta.icon;
            const href = b.href?.startsWith('#') ? b.href : `#${b.href || '/'}`;
            return (
              <Card key={b.key} sx={{ p: 2, display: 'flex', alignItems: 'flex-start', gap: 1.5, flexWrap: 'wrap' }}>
                <Box sx={{ width: 36, height: 36, borderRadius: '9px', bgcolor: 'studio.paper3', display: 'grid', placeItems: 'center', color: `${meta.color}.main`, flexShrink: 0 }}>
                  <Icon fontSize="small" />
                </Box>
                <Box sx={{ flex: 1, minWidth: 200 }}>
                  <Stack direction="row" sx={{ alignItems: 'center', gap: 0.75, flexWrap: 'wrap', mb: 0.25 }}>
                    <Chip label={meta.label} size="small" color={meta.color} variant="outlined" sx={{ height: 20, fontSize: '0.66rem' }} />
                    <Typography sx={{ fontFamily: fonts.mono, fontSize: '0.72rem', color: 'text.secondary' }}>
                      {b.id}
                    </Typography>
                    {b.addedAt && <Typography variant="caption"> · saved {shortDate(b.addedAt)}</Typography>}
                  </Stack>
                  <Typography sx={{ fontWeight: 600, fontSize: '0.95rem', lineHeight: 1.45 }}>{b.title}</Typography>
                  {b.subtitle && (
                    <Typography variant="body2" sx={{ color: 'text.secondary', fontSize: '0.84rem', mt: 0.25 }}>
                      {b.subtitle}
                    </Typography>
                  )}
                </Box>
                <Stack direction="row" sx={{ gap: 0.75, alignItems: 'center', ml: 'auto' }}>
                  <Button component="a" href={href} size="small" variant="outlined" endIcon={<OpenInNewRounded />}>
                    Open
                  </Button>
                  <Tooltip title="Remove bookmark">
                    <IconButton size="small" aria-label={`Remove bookmark ${b.title}`} onClick={() => remove(b)}>
                      <DeleteOutlineRounded fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </Stack>
              </Card>
            );
          })}
        </Stack>
      )}
    </Box>
  );
}
