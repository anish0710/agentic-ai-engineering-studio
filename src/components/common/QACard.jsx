import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Box, Button, Card, Chip, Collapse, IconButton, Stack, Tooltip, Typography } from '@mui/material';
import StarRounded from '@mui/icons-material/StarRounded';
import StarBorderRounded from '@mui/icons-material/StarBorderRounded';
import BookmarkRounded from '@mui/icons-material/BookmarkRounded';
import BookmarkBorderRounded from '@mui/icons-material/BookmarkBorderRounded';
import VisibilityRounded from '@mui/icons-material/VisibilityRounded';
import VisibilityOffRounded from '@mui/icons-material/VisibilityOffRounded';
import Markdown from './Markdown';
import { RATINGS } from '../../utils/srs';
import { fonts } from '../../app/theme';
import { toggleStar, toggleBookmark, rateCard } from '../../features/progress/progressSlice';
import { toastShown } from '../../features/ui/uiSlice';

const DIFF_COLOR = {
  basic: 'success',
  intermediate: 'warning',
  advanced: 'error',
};

/**
 * Interview question card with reveal, star, bookmark and spaced-repetition rating.
 * `cardKey` should match the key used by selectAllQAs (`${moduleId}#${i}`) for module cards,
 * or any stable key (e.g. `project:L0-1#0`) for project defense questions.
 */
export default function QACard({
  qa,
  cardKey,
  moduleName,
  moduleLevel,
  moduleId,
  defaultRevealed = false,
  showRating = true,
  onRated,
  bookmarkHref,
}) {
  const dispatch = useDispatch();
  const starred = useSelector((s) => Boolean(s.progress.starred[cardKey]));
  const bookmarkKey = `qa:${cardKey}`;
  const bookmarked = useSelector((s) => Boolean(s.progress.bookmarks[bookmarkKey]));
  const card = useSelector((s) => s.progress.cards[cardKey]);
  const [open, setOpen] = useState(defaultRevealed);

  useEffect(() => {
    setOpen(Boolean(defaultRevealed));
  }, [defaultRevealed, cardKey]);

  const bookmarkItem = {
    key: bookmarkKey,
    type: 'qa',
    id: cardKey,
    title: qa.q,
    subtitle: [moduleName, moduleLevel != null ? `Level ${String(moduleLevel).padStart(2, '0')}` : null].filter(Boolean).join(' · '),
    href: bookmarkHref || `/interview?q=${encodeURIComponent(cardKey)}`,
  };

  const rate = (rating) => {
    dispatch(rateCard({ key: cardKey, rating }));
    if (onRated) onRated(rating);
  };

  const difficulty = qa.level || 'basic';

  return (
    <Card id={`qa-${cardKey}`} sx={{ p: { xs: 1.75, sm: 2.25 }, scrollMarginTop: 80 }}>
      <Stack direction="row" sx={{ alignItems: 'flex-start', gap: 1.25 }}>
        <Stack direction="row" sx={{ alignItems: 'center', gap: 0.75, pt: 0.35, flexWrap: 'wrap' }}>
          <Chip label={difficulty} size="small" color={DIFF_COLOR[difficulty] || 'default'} variant="outlined" sx={{ textTransform: 'capitalize', height: 22, fontSize: '0.7rem' }} />
        </Stack>
        <Typography sx={{ flex: 1, minWidth: 0, fontWeight: 600, fontSize: '0.98rem', lineHeight: 1.5 }}>{qa.q}</Typography>
        <Stack direction="row" sx={{ gap: 0.25, flexShrink: 0 }}>
          <Tooltip title={starred ? 'Remove star' : 'Star question'}>
            <IconButton size="small" aria-label={starred ? 'Remove star' : 'Star question'} aria-pressed={starred} onClick={() => dispatch(toggleStar(cardKey))} color={starred ? 'warning' : 'default'}>
              {starred ? <StarRounded fontSize="small" /> : <StarBorderRounded fontSize="small" />}
            </IconButton>
          </Tooltip>
          <Tooltip title={bookmarked ? 'Remove bookmark' : 'Bookmark question'}>
            <IconButton size="small" aria-label={bookmarked ? 'Remove bookmark' : 'Bookmark question'} aria-pressed={bookmarked} onClick={() => dispatch(toggleBookmark(bookmarkItem))} color={bookmarked ? 'primary' : 'default'}>
              {bookmarked ? <BookmarkRounded fontSize="small" /> : <BookmarkBorderRounded fontSize="small" />}
            </IconButton>
          </Tooltip>
        </Stack>
      </Stack>

      <Box sx={{ mt: 1.25, display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
        <Button size="small" variant={open ? 'outlined' : 'contained'} onClick={() => setOpen((v) => !v)} startIcon={open ? <VisibilityOffRounded /> : <VisibilityRounded />} aria-expanded={open}>
          {open ? 'Hide answer' : 'Reveal answer'}
        </Button>
        {moduleName && (
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            {moduleName}
            {moduleLevel != null ? ` · Level ${String(moduleLevel).padStart(2, '0')}` : ''}
          </Typography>
        )}
        {moduleId && (
          <Typography variant="caption" sx={{ fontFamily: fonts.mono, color: 'text.secondary' }}>
            {moduleId}
          </Typography>
        )}
        {card && (
          <Typography variant="caption" sx={{ ml: 'auto', color: 'text.secondary', fontFamily: fonts.mono }}>
            Box {card.box} · next {card.due}
          </Typography>
        )}
      </Box>

      <Collapse in={open} timeout="auto">
        <Box sx={{ mt: 1.75, pt: 1.75, borderTop: 1, borderColor: 'divider' }}>
          <Markdown dense>{qa.a}</Markdown>
          {showRating && (
            <Box sx={{ mt: 2 }}>
              <Typography variant="overline" sx={{ color: 'text.secondary', fontSize: '0.68rem' }}>
                How well did you recall it?
              </Typography>
              <Stack direction="row" sx={{ gap: 0.75, mt: 0.5, flexWrap: 'wrap' }}>
                {RATINGS.map((r) => (
                  <Button
                    key={r.value}
                    size="small"
                    variant={card?.lastRating === r.value ? 'contained' : 'outlined'}
                    color={r.value === 0 ? 'error' : r.value === 3 ? 'success' : 'primary'}
                    onClick={() => rate(r.value)}
                    title={r.hint}
                  >
                    {r.label}
                  </Button>
                ))}
                <Button
                  size="small"
                  variant="text"
                  onClick={() => {
                    dispatch(toggleStar(cardKey));
                    dispatch(toastShown(starred ? 'Star removed' : 'Question starred'));
                  }}
                  sx={{ color: 'text.secondary' }}
                >
                  {starred ? 'Unstar' : 'Star for later'}
                </Button>
              </Stack>
            </Box>
          )}
        </Box>
      </Collapse>
    </Card>
  );
}
