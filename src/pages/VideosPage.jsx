import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Box, Button, Card, Chip, FormControl, InputAdornment, InputLabel, MenuItem, Select, Stack, TextField, Typography } from '@mui/material';
import SearchRounded from '@mui/icons-material/SearchRounded';
import SmartDisplayRounded from '@mui/icons-material/SmartDisplayRounded';
import OpenInNewRounded from '@mui/icons-material/OpenInNewRounded';
import { PageHeader, EmptyState } from '../components/common/Section';
import { VideoCard, useVideoPlayer } from '../components/common/Video';
import { fonts } from '../app/theme';
import { playlists, videoById, videoUrl } from '../services/curriculum';

const PAGE = 24;

export default function VideosPage() {
  const [params, setParams] = useSearchParams();
  const { play, dialog } = useVideoPlayer();
  const [query, setQuery] = useState('');
  const [playlist, setPlaylist] = useState(params.get('list') || 'all');
  const [visible, setVisible] = useState(PAGE);
  const targetVideo = params.get('v');

  const totalVideos = playlists.reduce((a, p) => a + p.videos.length, 0);

  useEffect(() => {
    if (targetVideo && videoById[targetVideo]) play(videoById[targetVideo]);
    // Open the deep-linked video once on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetVideo]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return playlists
      .filter((p) => playlist === 'all' || p.id === playlist)
      .map((p) => ({
        playlist: p,
        videos: p.videos.filter((v) => !q || `${v.title} ${p.title} ${p.channel}`.toLowerCase().includes(q)).map((v) => videoById[v.id]),
      }))
      .filter((g) => g.videos.length > 0);
  }, [playlist, query]);

  const shownCount = filtered.reduce((a, g) => a + g.videos.length, 0);
  const latest = useMemo(() => playlists.filter((p) => p.id !== playlist), [playlist]);

  return (
    <Box>
      <PageHeader
        eyebrow="Video library"
        title="Watch the right video, not the next one"
        subtitle={`${totalVideos} hand-mapped videos across ${playlists.length} curated playlists and talks — matched to the roadmap so you can watch a topic once, in the right place, instead of queueing a 100-video marathon.`}
      />

      <Card sx={{ p: 2, mb: 3 }}>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 1.5 }}>
          <TextField
            size="small"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setVisible(PAGE);
            }}
            placeholder="Search video titles, channels or playlists…"
            aria-label="Search videos"
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchRounded fontSize="small" />
                </InputAdornment>
              ),
            }}
          />
          <FormControl size="small">
            <InputLabel id="vid-playlist">Playlist</InputLabel>
            <Select
              labelId="vid-playlist"
              label="Playlist"
              value={playlist}
              onChange={(e) => {
                const v = e.target.value;
                setPlaylist(v);
                setVisible(PAGE);
                if (v === 'all') setParams({});
                else setParams({ list: v });
              }}
              MenuProps={{ slotProps: { paper: { sx: { maxHeight: 380 } } } }}
            >
              <MenuItem value="all">All playlists & talks ({totalVideos})</MenuItem>
              {playlists.map((p) => (
                <MenuItem key={p.id} value={p.id}>
                  {p.title} ({p.videos.length})
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Box>
        <Stack direction="row" sx={{ gap: 0.75, mt: 1.5, alignItems: 'center', flexWrap: 'wrap' }}>
          <Typography variant="caption" sx={{ flex: 1, minWidth: 140 }}>
            {shownCount} video{shownCount === 1 ? '' : 's'} shown
          </Typography>
          {(query || playlist !== 'all') && (
            <Button
              size="small"
              onClick={() => {
                setQuery('');
                setPlaylist('all');
                setParams({});
              }}
            >
              Reset
            </Button>
          )}
        </Stack>
      </Card>

      {query.trim() === '' && playlist === 'all' && (
        <Box sx={{ mb: 3 }}>
          <Typography variant="overline" sx={{ color: 'text.secondary', fontSize: '0.66rem' }}>
            Playlists in this library
          </Typography>
          <Stack direction="row" sx={{ gap: 0.75, mt: 0.75, flexWrap: 'wrap' }}>
            {latest.map((p) => (
              <Chip
                key={p.id}
                icon={<SmartDisplayRounded />}
                label={`${p.title} · ${p.videos.length}`}
                size="small"
                variant="outlined"
                clickable
                onClick={() => {
                  setPlaylist(p.id);
                  setParams({ list: p.id });
                }}
              />
            ))}
          </Stack>
        </Box>
      )}

      {filtered.length === 0 ? (
        <EmptyState icon={<SmartDisplayRounded />} title="No videos match">
          Try a different keyword, or reset to all playlists. Titles come from the curated playlists, so a broader phrase like “agents” or “RAG” works best.
        </EmptyState>
      ) : (
        (() => {
          let remaining = visible;
          return filtered.map(({ playlist: pl, videos }) => {
            if (remaining <= 0) return null;
            const slice = videos.slice(0, remaining);
            remaining -= slice.length;
            return (
              <Box component="section" key={pl.id} sx={{ mb: 4 }}>
                <Stack direction="row" sx={{ alignItems: 'baseline', gap: 1.25, flexWrap: 'wrap', mb: 0.5 }}>
                  <Typography variant="h2" sx={{ flex: 1, minWidth: 220 }}>
                    {pl.title}
                  </Typography>
                  <Chip label={`${pl.videos.length} videos`} size="small" variant="outlined" />
                  <Chip label={pl.channel} size="small" />
                </Stack>
                {pl.description && (
                  <Typography variant="body2" sx={{ color: 'text.secondary', mb: 1.75, maxWidth: '85ch', fontSize: '0.9rem' }}>
                    {pl.description}
                  </Typography>
                )}
                {pl.url && (
                  <Button size="small" component="a" href={pl.url} target="_blank" rel="noreferrer" endIcon={<OpenInNewRounded />} sx={{ mb: 1.75 }}>
                    Open playlist on YouTube
                  </Button>
                )}
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(3, 1fr)' }, gap: 1.75 }}>
                  {slice.map((v) => (
                    <VideoCard
                      key={v.id}
                      id={v.id}
                      note={
                        <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap' }}>
                          #{v.index} · {v.duration || ''}
                          <Box component="a" href={videoUrl(v)} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} sx={{ color: 'primary.main', fontFamily: fonts.mono, fontSize: '0.7rem' }}>
                            YouTube ↗
                          </Box>
                        </Box>
                      }
                      onPlay={play}
                    />
                  ))}
                </Box>
              </Box>
            );
          });
        })()
      )}

      {visible < shownCount && (
        <Box sx={{ textAlign: 'center', mb: 2 }}>
          <Button variant="contained" onClick={() => setVisible((v) => v + PAGE)}>
            Load {Math.min(PAGE, shownCount - visible)} more videos
          </Button>
          <Typography variant="caption" sx={{ display: 'block', mt: 0.75 }}>
            Showing {Math.min(visible, shownCount)} of {shownCount}
          </Typography>
        </Box>
      )}

      {query.trim() === '' && playlist === 'all' && shownCount > 0 && visible >= shownCount && (
        <Typography variant="caption" sx={{ display: 'block', textAlign: 'center', mb: 2 }}>
          End of the curated library. Videos open in an embedded player; the external-link icon jumps to YouTube.
        </Typography>
      )}

      {dialog}
    </Box>
  );
}
