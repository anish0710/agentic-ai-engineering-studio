import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { Box, Button, IconButton, Stack, Tooltip, Typography, useMediaQuery } from '@mui/material';
import { alpha, keyframes } from '@mui/material/styles';
import PlayArrowRounded from '@mui/icons-material/PlayArrowRounded';
import PauseRounded from '@mui/icons-material/PauseRounded';
import SkipNextRounded from '@mui/icons-material/SkipNextRounded';
import SkipPreviousRounded from '@mui/icons-material/SkipPreviousRounded';
import ReplayRounded from '@mui/icons-material/ReplayRounded';
import ListRounded from '@mui/icons-material/ListRounded';
import NodeIcon from './NodeIcon';
import { fonts } from '../../app/theme';

const travel = keyframes`from { offset-distance: 0%; } to { offset-distance: 100%; }`;
const pulse = keyframes`0% { box-shadow: 0 0 0 0 var(--pulse); } 70% { box-shadow: 0 0 0 14px transparent; } 100% { box-shadow: 0 0 0 0 transparent; }`;
const dash = keyframes`to { stroke-dashoffset: -24; }`;
const SPEEDS = [0.5, 1, 2];
const STEP_MS = 2800;

/** Quadratic curve between two node centres; forward steps arc above the row, backward steps below. */
function curve(a, b) {
  const dx = b.x - a.x;
  const dist = Math.hypot(dx, b.y - a.y);
  const lift = Math.min(70, 26 + dist * 0.18) * (dx >= 0 ? -1 : 1);
  const cx = (a.x + b.x) / 2;
  const cy = (a.y + b.y) / 2 + lift;
  return { d: `M ${a.x} ${a.y} Q ${cx} ${cy} ${b.x} ${b.y}`, apex: { x: cx, y: (a.y + b.y) / 4 + cy / 2 } };
}

export default function FlowAnimation({ animation }) {
  const { title, nodes = [], steps = [] } = animation || {};
  const reduceSetting = useSelector((s) => s.settings.reduceMotion);
  const prefersReduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const reduce = reduceSetting || prefersReduced;
  const wrapRef = useRef(null);
  const nodeRefs = useRef({});
  const [centres, setCentres] = useState({});
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [showList, setShowList] = useState(false);
  const autoStarted = useRef(false);

  const measure = useCallback(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const base = wrap.getBoundingClientRect();
    const next = {};
    for (const n of nodes) {
      const el = nodeRefs.current[n.id];
      if (!el) continue;
      const r = el.getBoundingClientRect();
      next[n.id] = { x: r.left - base.left + r.width / 2, y: r.top - base.top + r.height / 2 };
    }
    setCentres(next);
  }, [nodes]);

  useLayoutEffect(() => {
    measure();
    const ro = new ResizeObserver(measure);
    if (wrapRef.current) ro.observe(wrapRef.current);
    return () => ro.disconnect();
  }, [measure]);

  // Start playing the first time the animation scrolls into view.
  useEffect(() => {
    if (reduce || !wrapRef.current) return undefined;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !autoStarted.current) {
          autoStarted.current = true;
          setPlaying(true);
        }
      },
      { threshold: 0.5 },
    );
    io.observe(wrapRef.current);
    return () => io.disconnect();
  }, [reduce]);

  useEffect(() => {
    if (!playing) return undefined;
    const t = setTimeout(() => {
      if (step >= steps.length - 1) setPlaying(false);
      else setStep((s) => s + 1);
    }, STEP_MS / speed);
    return () => clearTimeout(t);
  }, [playing, step, speed, steps.length]);

  if (!nodes.length || !steps.length) return null;

  const current = steps[step];
  const from = centres[current.from];
  const to = centres[current.to];
  const self = current.from === current.to;
  const path = from && to && !self ? curve(from, to) : null;
  const visited = new Set(steps.slice(0, step + 1).flatMap((s) => [s.from, s.to]));
  const travelMs = 1200 / speed;

  const go = (i) => {
    setStep(Math.max(0, Math.min(steps.length - 1, i)));
  };
  const togglePlay = () => {
    if (!playing && step >= steps.length - 1) setStep(0);
    setPlaying((p) => !p);
  };

  return (
    <Box
      component="figure"
      aria-label={`Animation: ${title}`}
      sx={{ m: 0, my: 3, border: 1, borderColor: 'divider', borderRadius: '14px', bgcolor: 'background.paper', overflow: 'hidden' }}
    >
      <Stack direction="row" sx={{ alignItems: 'center', px: 2, py: 1.25, borderBottom: 1, borderColor: 'divider', gap: 1 }}>
        <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: playing ? 'success.main' : 'text.disabled', flexShrink: 0 }} />
        <Typography variant="h4" component="figcaption" sx={{ flex: 1, minWidth: 0 }}>
          {title}
        </Typography>
        <Typography sx={{ fontFamily: fonts.mono, fontSize: '0.75rem', color: 'text.secondary' }}>
          {step + 1}/{steps.length}
        </Typography>
      </Stack>

      <Box
        ref={wrapRef}
        sx={{
          position: 'relative',
          px: { xs: 1.5, sm: 3 },
          pt: 9,
          pb: 8,
          backgroundImage: (t) => `radial-gradient(${alpha(t.palette.text.primary, 0.07)} 1px, transparent 1px)`,
          backgroundSize: '18px 18px',
        }}
      >
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: `repeat(${Math.min(nodes.length, 3)}, 1fr)`, sm: `repeat(${Math.min(nodes.length, 4)}, 1fr)`, md: `repeat(${nodes.length}, 1fr)` },
            columnGap: { xs: 1.5, md: 2.5 },
            rowGap: 9,
            position: 'relative',
            zIndex: 1,
          }}
        >
          {nodes.map((n) => {
            const active = n.id === current.from || n.id === current.to;
            return (
              <Box
                key={n.id}
                ref={(el) => {
                  nodeRefs.current[n.id] = el;
                }}
                sx={(t) => ({
                  '--pulse': alpha(t.palette.primary.main, 0.45),
                  textAlign: 'center',
                  px: 1,
                  py: 1.5,
                  borderRadius: '12px',
                  border: 1.5,
                  borderColor: active ? 'primary.main' : 'divider',
                  bgcolor: active ? alpha(t.palette.primary.main, 0.12) : 'background.paper',
                  opacity: visited.has(n.id) || active ? 1 : 0.72,
                  transition: 'all .3s ease',
                  animation: active && self && !reduce ? `${pulse} 1.4s ease-out infinite` : 'none',
                  boxShadow: active ? `0 8px 22px -12px ${alpha(t.palette.primary.main, 0.7)}` : 'none',
                })}
              >
                <Box sx={{ width: 38, height: 38, mx: 'auto', mb: 0.75, borderRadius: '10px', display: 'grid', placeItems: 'center', bgcolor: active ? 'primary.main' : 'studio.paper3', color: active ? '#1d1a17' : 'text.secondary', transition: 'all .3s' }}>
                  <NodeIcon name={n.icon} fontSize="small" />
                </Box>
                <Typography sx={{ fontWeight: 600, fontSize: '0.86rem', lineHeight: 1.25 }}>{n.label}</Typography>
                {n.sub && <Typography sx={{ fontSize: '0.72rem', color: 'text.secondary', lineHeight: 1.3, mt: 0.25 }}>{n.sub}</Typography>}
              </Box>
            );
          })}
        </Box>

        {path && (
          <Box component="svg" aria-hidden sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 2, overflow: 'visible' }}>
            <Box
              component="path"
              key={`p-${step}`}
              d={path.d}
              fill="none"
              strokeWidth={2.25}
              strokeDasharray="6 6"
              sx={{ stroke: (t) => t.palette.primary.main, animation: reduce ? 'none' : `${dash} .8s linear infinite` }}
            />
          </Box>
        )}

        {path && (
          <Box
            key={`dot-${step}-${speed}`}
            aria-hidden
            sx={(t) => ({
              position: 'absolute',
              left: 0,
              top: 0,
              width: 16,
              height: 16,
              mt: '-8px',
              ml: '-8px',
              borderRadius: '50%',
              bgcolor: 'primary.main',
              border: '3px solid',
              borderColor: 'background.paper',
              boxShadow: `0 0 0 4px ${alpha(t.palette.primary.main, 0.3)}`,
              zIndex: 3,
              offsetPath: `path("${path.d}")`,
              offsetRotate: '0deg',
              offsetDistance: '100%',
              animation: reduce ? 'none' : `${travel} ${travelMs}ms cubic-bezier(.65,0,.35,1) both`,
            })}
          />
        )}

        {(path || (self && from)) && (
          <Box
            key={`lbl-${step}`}
            sx={{
              position: 'absolute',
              left: path ? path.apex.x : from.x,
              top: path ? path.apex.y : from.y - 58,
              transform: 'translate(-50%, -50%)',
              zIndex: 4,
              px: 1.25,
              py: 0.4,
              borderRadius: '999px',
              bgcolor: 'text.primary',
              color: 'background.paper',
              fontFamily: fonts.mono,
              fontSize: '0.72rem',
              whiteSpace: 'nowrap',
              maxWidth: '70%',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              pointerEvents: 'none',
            }}
          >
            {current.label}
          </Box>
        )}
      </Box>

      <Box sx={{ px: 2, py: 1.75, borderTop: 1, borderColor: 'divider', bgcolor: 'background.default' }}>
        <Box aria-live="polite" sx={{ minHeight: 64 }}>
          <Typography sx={{ fontFamily: fonts.mono, fontSize: '0.72rem', color: 'primary.main', textTransform: 'uppercase', letterSpacing: '.06em' }}>
            Step {step + 1} · {nodes.find((n) => n.id === current.from)?.label}
            {self ? '' : ` → ${nodes.find((n) => n.id === current.to)?.label}`}
          </Typography>
          <Typography sx={{ fontWeight: 600, mt: 0.25 }}>{current.label}</Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.25 }}>
            {current.detail}
          </Typography>
        </Box>

        <Stack direction="row" sx={{ alignItems: 'center', gap: 0.5, mt: 1.5, flexWrap: 'wrap' }}>
          <Tooltip title="Restart">
            <IconButton size="small" aria-label="Restart animation" onClick={() => { setStep(0); setPlaying(true); }}>
              <ReplayRounded fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Previous step">
            <span>
              <IconButton size="small" aria-label="Previous step" disabled={step === 0} onClick={() => { setPlaying(false); go(step - 1); }}>
                <SkipPreviousRounded fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
          <Button size="small" variant="contained" onClick={togglePlay} startIcon={playing ? <PauseRounded /> : <PlayArrowRounded />} sx={{ minWidth: 92 }}>
            {playing ? 'Pause' : step >= steps.length - 1 ? 'Replay' : 'Play'}
          </Button>
          <Tooltip title="Next step">
            <span>
              <IconButton size="small" aria-label="Next step" disabled={step >= steps.length - 1} onClick={() => { setPlaying(false); go(step + 1); }}>
                <SkipNextRounded fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
          <Button size="small" onClick={() => setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length])} sx={{ fontFamily: fonts.mono, minWidth: 48, color: 'text.secondary' }}>
            {speed}×
          </Button>
          <Box sx={{ flex: 1, display: 'flex', gap: 0.5, mx: 1, minWidth: 80 }}>
            {steps.map((s, i) => (
              <Box
                key={i}
                component="button"
                aria-label={`Go to step ${i + 1}: ${s.label}`}
                onClick={() => { setPlaying(false); go(i); }}
                sx={{ flex: 1, height: 6, border: 0, p: 0, borderRadius: 3, cursor: 'pointer', bgcolor: i <= step ? 'primary.main' : 'studio.paper4', transition: 'background-color .3s' }}
              />
            ))}
          </Box>
          <Tooltip title={showList ? 'Hide all steps' : 'Show all steps'}>
            <IconButton size="small" aria-label="Toggle step list" onClick={() => setShowList((v) => !v)} color={showList ? 'primary' : 'default'}>
              <ListRounded fontSize="small" />
            </IconButton>
          </Tooltip>
        </Stack>

        {showList && (
          <Box component="ol" sx={{ m: 0, mt: 1.5, pl: 3, '& li': { py: 0.5, cursor: 'pointer' } }}>
            {steps.map((s, i) => (
              <Box component="li" key={i} onClick={() => { setPlaying(false); go(i); }} sx={{ color: i === step ? 'text.primary' : 'text.secondary', fontWeight: i === step ? 600 : 400 }}>
                <Typography component="span" variant="body2" sx={{ fontWeight: 'inherit' }}>
                  {s.label}
                </Typography>
                <Typography component="span" variant="body2" sx={{ color: 'text.secondary', fontWeight: 400 }}>
                  {' '}
                  · {s.detail}
                </Typography>
              </Box>
            ))}
          </Box>
        )}
      </Box>
    </Box>
  );
}
