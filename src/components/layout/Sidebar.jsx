import { memo, useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { NavLink, useLocation } from 'react-router-dom';
import { Box, IconButton, Tooltip, Typography, Collapse } from '@mui/material';
import { alpha } from '@mui/material/styles';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import CloseRounded from '@mui/icons-material/CloseRounded';
import CheckCircleRounded from '@mui/icons-material/CheckCircleRounded';
import MenuRounded from '@mui/icons-material/MenuRounded';
import MenuOpenRounded from '@mui/icons-material/MenuOpenRounded';
import { levels, pad2 } from '../../services/curriculum';
import { selectCompleted, selectLevelProgress } from '../../features/progress/selectors';
import { navToggled } from '../../features/ui/uiSlice';
import { STUDIO_NAV } from '../../app/navigation';
import ProgressRing from '../common/ProgressRing';
import { fonts } from '../../app/theme';

const linkSx = (t) => ({
  display: 'flex',
  alignItems: 'center',
  gap: 1.25,
  px: 1.25,
  py: 0.75,
  borderRadius: '8px',
  color: 'text.secondary',
  textDecoration: 'none',
  fontSize: '0.875rem',
  lineHeight: 1.35,
  '&:hover': { bgcolor: t.palette.studio.paper3, color: 'text.primary' },
  '&.active': { bgcolor: alpha(t.palette.primary.main, 0.14), color: 'text.primary', fontWeight: 600 },
});

function LevelGroup({ level, open, onToggle, completed, progress }) {
  return (
    <Box component="li" sx={{ listStyle: 'none' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.25 }}>
        <IconButton size="small" aria-label={`Toggle level ${pad2(level.level)} ${level.title}`} aria-expanded={open} onClick={onToggle} sx={{ p: 0.5 }}>
          <ChevronRightRounded fontSize="small" sx={{ transform: open ? 'rotate(90deg)' : 'none', transition: 'transform .2s' }} />
        </IconButton>
        <Box component={NavLink} to={`/levels/${level.level}`} end sx={(t) => ({ ...linkSx(t), flex: 1, minWidth: 0, px: 0.75 })}>
          <Box component="span" sx={{ fontFamily: fonts.mono, fontSize: '0.75rem', color: 'text.secondary', width: 20 }}>
            {pad2(level.level)}
          </Box>
          <Box component="span" sx={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {level.title}
          </Box>
        </Box>
        <Box title={`${progress.done} of ${progress.total} guides completed`} sx={{ display: 'flex', alignItems: 'center', pr: 0.5 }}>
          <ProgressRing value={progress.pct} size={18} stroke={3} label={`${progress.done} of ${progress.total} guides completed`} />
        </Box>
      </Box>
      <Collapse in={open} unmountOnExit>
        <Box component="ul" sx={{ m: 0, p: 0, pl: 3.5, pb: 0.5 }}>
          {level.modules.map((m) => (
            <Box component="li" key={m.id} sx={{ listStyle: 'none' }}>
              <Box component={NavLink} to={`/guides/${m.slug}`} sx={(t) => ({ ...linkSx(t), py: 0.6, fontSize: '0.82rem', alignItems: 'flex-start' })}>
                <Box component="span" sx={{ fontFamily: fonts.mono, fontSize: '0.72rem', color: 'text.secondary', minWidth: 22, pt: '1px' }}>
                  {m.idx}
                </Box>
                <Box component="span" sx={{ flex: 1 }}>
                  {m.name}
                </Box>
                {completed[m.id] && <CheckCircleRounded sx={{ fontSize: 15, color: 'success.main', mt: '2px' }} />}
              </Box>
            </Box>
          ))}
        </Box>
      </Collapse>
    </Box>
  );
}

function Sidebar({ onClose, collapsed = false, onToggleCollapse }) {
  const dispatch = useDispatch();
  const { pathname } = useLocation();
  const completed = useSelector(selectCompleted);
  const levelProgress = useSelector(selectLevelProgress);
  const activeLevel = (() => {
    const m = pathname.match(/^\/levels\/(\d+)/);
    if (m) return Number(m[1]);
    const g = pathname.match(/^\/guides\/(.+)$/);
    if (g) return levels.find((l) => l.modules.some((x) => x.slug === g[1]))?.level;
    return null;
  })();
  const [open, setOpen] = useState(() => new Set([activeLevel ?? 0]));

  useEffect(() => {
    if (activeLevel != null) setOpen((s) => (s.has(activeLevel) ? s : new Set(s).add(activeLevel)));
  }, [activeLevel]);

  const toggle = (n) => setOpen((s) => {
    const next = new Set(s);
    if (next.has(n)) next.delete(n);
    else next.add(n);
    return next;
  });

  const closeOnNavigate = (e) => {
    if (e.target.closest('a')) dispatch(navToggled(false));
  };

  return (
    <Box component="aside" aria-label="Study library navigation" sx={{ height: '100%', display: 'flex', flexDirection: 'column', bgcolor: 'background.default' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: collapsed ? 'center' : 'flex-start', gap: 1.25, px: collapsed ? 1 : 2, height: 60, flexShrink: 0, borderBottom: 1, borderColor: 'divider' }}>
        <Box component={NavLink} to="/" aria-label="AI Engineering Studio home" sx={{ display: 'flex', alignItems: 'center', gap: 1.25, textDecoration: 'none', color: 'text.primary', flex: collapsed ? 'unset' : 1, minWidth: 0 }}>
          <Box sx={{ width: 32, height: 32, borderRadius: '8px', bgcolor: 'primary.main', color: '#1d1a17', display: 'grid', placeItems: 'center', fontFamily: fonts.mono, fontWeight: 600, fontSize: '0.8rem' }}>AI</Box>
          {!collapsed && <Typography sx={{ fontFamily: fonts.display, fontWeight: 600, fontSize: '1.02rem', letterSpacing: '-0.02em', whiteSpace: 'nowrap' }}>AI Engineering Studio</Typography>}
        </Box>
        {onClose && (
          <IconButton aria-label="Close navigation drawer" onClick={onClose} size="small">
            <CloseRounded fontSize="small" />
          </IconButton>
        )}
      </Box>
      {onToggleCollapse && (
        <Box sx={{ height: 40, flexShrink: 0, display: 'flex', justifyContent: collapsed ? 'center' : 'flex-end', alignItems: 'center', px: collapsed ? 0.5 : 1.25, borderBottom: 1, borderColor: 'divider' }}>
          <Tooltip title={collapsed ? 'Expand study navigation' : 'Collapse study navigation'} placement="right">
            <IconButton
              size="small"
              aria-label={collapsed ? 'Expand study navigation' : 'Collapse study navigation'}
              aria-expanded={!collapsed}
              onClick={onToggleCollapse}
            >
              {collapsed ? <MenuRounded fontSize="small" /> : <MenuOpenRounded fontSize="small" />}
            </IconButton>
          </Tooltip>
        </Box>
      )}
      <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', px: collapsed ? 0.75 : 1.25, py: 2 }} onClick={closeOnNavigate}>
        {collapsed ? (
          <Box component="nav" aria-label="Compact study tools" sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.5 }}>
            {STUDIO_NAV.map(({ to, label, icon: Icon }) => (
              <Tooltip key={to} title={label} placement="right">
                <Box component={NavLink} to={to} end={to === '/'} aria-label={label} sx={(t) => ({ ...linkSx(t), justifyContent: 'center', width: 44, height: 42, p: 0, '& svg': { fontSize: 20 } })}>
                  <Icon />
                </Box>
              </Tooltip>
            ))}
          </Box>
        ) : (
          <>
        <Box component="nav" aria-label="Curriculum levels">
          <Typography variant="overline" sx={{ px: 1.25, color: 'text.secondary', fontSize: '0.7rem' }}>
            Levels
          </Typography>
          <Box component="ul" sx={{ m: 0, p: 0, mt: 0.5 }}>
            {levels.map((l) => (
              <LevelGroup key={l.level} level={l} open={open.has(l.level)} onToggle={() => toggle(l.level)} completed={completed} progress={levelProgress[l.level]} />
            ))}
          </Box>
        </Box>
        <Box component="nav" aria-label="Study tools" sx={{ mt: 3 }}>
          <Typography variant="overline" sx={{ px: 1.25, color: 'text.secondary', fontSize: '0.7rem' }}>
            Studio
          </Typography>
          <Box component="ul" sx={{ m: 0, p: 0, mt: 0.5 }}>
            {STUDIO_NAV.map(({ to, label, icon: Icon }) => (
              <Box component="li" key={to} sx={{ listStyle: 'none' }}>
                <Box component={NavLink} to={to} end={to === '/'} sx={linkSx}>
                  <Icon sx={{ fontSize: 19 }} />
                  {label}
                </Box>
              </Box>
            ))}
          </Box>
        </Box>
          </>
        )}
      </Box>
    </Box>
  );
}

export default memo(Sidebar);
