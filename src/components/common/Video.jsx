import { useState } from 'react';
import { Box, Card, CardActionArea, Dialog, IconButton, Link, Typography } from '@mui/material';
import PlayCircleRounded from '@mui/icons-material/PlayCircleRounded';
import CloseRounded from '@mui/icons-material/CloseRounded';
import OpenInNewRounded from '@mui/icons-material/OpenInNewRounded';
import { thumbUrl, videoById, videoUrl } from '../../services/curriculum';

export function VideoPlayerDialog({ video, onClose }) {
  return (
    <Dialog open={Boolean(video)} onClose={onClose} maxWidth="md" fullWidth>
      {video && (
        <Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 1.5, pl: 2 }}>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography noWrap sx={{ fontWeight: 600 }}>
                {video.title}
              </Typography>
              <Typography variant="caption">
                {video.playlistTitle} · {video.channel}
              </Typography>
            </Box>
            <IconButton component="a" href={videoUrl(video)} target="_blank" rel="noreferrer" aria-label="Open on YouTube">
              <OpenInNewRounded fontSize="small" />
            </IconButton>
            <IconButton onClick={onClose} aria-label="Close video">
              <CloseRounded />
            </IconButton>
          </Box>
          <Box sx={{ position: 'relative', pt: '56.25%', bgcolor: '#000' }}>
            <Box
              component="iframe"
              title={video.title}
              src={`https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1&rel=0`}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 }}
            />
          </Box>
        </Box>
      )}
    </Dialog>
  );
}

/** Thumbnail card; opens the embedded player (click-to-load keeps pages fast). */
export function VideoCard({ id, note, compact = false, onPlay }) {
  const v = videoById[id];
  if (!v) return null;
  return (
    <Card sx={{ display: 'flex', flexDirection: compact ? 'row' : 'column', overflow: 'hidden', height: '100%' }}>
      <CardActionArea onClick={() => onPlay(v)} sx={{ display: 'flex', flexDirection: compact ? 'row' : 'column', alignItems: 'stretch', height: '100%' }}>
        <Box sx={{ position: 'relative', width: compact ? 148 : '100%', flexShrink: 0, aspectRatio: '16 / 9', bgcolor: 'studio.paper3' }}>
          <Box component="img" src={thumbUrl(v.id)} alt="" loading="lazy" sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
          <PlayCircleRounded sx={{ position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%,-50%)', fontSize: compact ? 34 : 48, color: '#fff', filter: 'drop-shadow(0 2px 6px rgba(0,0,0,.5))' }} />
          {v.duration && (
            <Box sx={{ position: 'absolute', right: 6, bottom: 6, px: 0.6, borderRadius: '4px', bgcolor: 'rgba(0,0,0,.75)', color: '#fff', fontSize: '0.7rem', fontFamily: 'monospace' }}>{v.duration}</Box>
          )}
        </Box>
        <Box sx={{ p: 1.5, flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontWeight: 600, fontSize: '0.88rem', lineHeight: 1.35, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{v.title}</Typography>
          <Typography variant="caption" sx={{ display: 'block', mt: 0.5 }}>
            {v.playlistTitle} · #{v.index}
          </Typography>
          {note && (
            <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5, fontSize: '0.8rem' }}>
              {note}
            </Typography>
          )}
        </Box>
      </CardActionArea>
    </Card>
  );
}

export function useVideoPlayer() {
  const [video, setVideo] = useState(null);
  return { video, play: setVideo, dialog: <VideoPlayerDialog video={video} onClose={() => setVideo(null)} /> };
}

export function VideoLink({ id }) {
  const v = videoById[id];
  if (!v) return null;
  return (
    <Link href={videoUrl(v)} target="_blank" rel="noreferrer" underline="hover">
      {v.title}
    </Link>
  );
}
