import { useDispatch, useSelector } from 'react-redux';
import { Link as RouterLink, useLocation } from 'react-router-dom';
import { Box, Button, IconButton, Tooltip, Typography } from '@mui/material';
import MenuRounded from '@mui/icons-material/MenuRounded';
import SearchRounded from '@mui/icons-material/SearchRounded';
import LocalFireDepartmentOutlined from '@mui/icons-material/LocalFireDepartmentOutlined';
import DesktopWindowsOutlined from '@mui/icons-material/DesktopWindowsOutlined';
import LightModeOutlined from '@mui/icons-material/LightModeOutlined';
import DarkModeOutlined from '@mui/icons-material/DarkModeOutlined';
import { navToggled, searchToggled } from '../../features/ui/uiSlice';
import { themeCycled } from '../../features/settings/settingsSlice';
import { selectStreaks } from '../../features/progress/selectors';
import { levels, moduleById, fromSlug, pad2, projectByKey } from '../../services/curriculum';
import { STUDIO_NAV } from '../../app/navigation';

function useCrumbs() {
  const { pathname } = useLocation();
  const parts = pathname.split('/').filter(Boolean);
  if (!parts.length) return [{ label: 'Dashboard' }];
  if (parts[0] === 'levels') {
    const l = levels[Number(parts[1])];
    return [{ label: 'Roadmap', to: '/roadmap' }, { label: l ? `${pad2(l.level)} ${l.title}` : 'Level' }];
  }
  if (parts[0] === 'guides') {
    const m = moduleById[fromSlug(parts[1])];
    if (!m) return [{ label: 'Guide' }];
    return [{ label: pad2(m.level), to: `/levels/${m.level}` }, { label: m.name }];
  }
  if (parts[0] === 'projects' && parts[1]) {
    const p = projectByKey[parts[1]];
    return [{ label: 'Projects', to: '/projects' }, { label: p?.title.replace(/^Capstone:\s*/, '') || 'Project' }];
  }
  const nav = STUDIO_NAV.find((n) => n.to === `/${parts[0]}`);
  return [{ label: nav?.label || 'Not found' }];
}

const THEME_ICON = { system: DesktopWindowsOutlined, light: LightModeOutlined, dark: DarkModeOutlined };

export default function Topbar({ showMenu }) {
  const dispatch = useDispatch();
  const theme = useSelector((s) => s.settings.theme);
  const { current } = useSelector(selectStreaks);
  const crumbs = useCrumbs();
  const ThemeIcon = THEME_ICON[theme];

  return (
    <Box
      component="header"
      sx={{
        position: 'sticky',
        top: 0,
        zIndex: 20,
        height: 60,
        display: 'flex',
        alignItems: 'center',
        gap: 1,
        px: { xs: 1.5, md: 3 },
        borderBottom: 1,
        borderColor: 'divider',
        bgcolor: (t) => `${t.palette.background.default}e6`,
        backdropFilter: 'saturate(1.4) blur(10px)',
      }}
    >
      {showMenu && (
        <IconButton aria-label="Open study navigation" onClick={() => dispatch(navToggled(true))} edge="start">
          <MenuRounded />
        </IconButton>
      )}
      <Box component="nav" aria-label="Breadcrumb" sx={{ display: 'flex', alignItems: 'center', gap: 0.75, minWidth: 0, flex: 1, ml: showMenu ? 0.5 : 0 }}>
        {crumbs.map((c, i) => (
          <Box key={i} sx={{ display: 'flex', alignItems: 'center', gap: 0.75, minWidth: 0 }}>
            {i > 0 && <Typography sx={{ color: 'text.disabled' }}>/</Typography>}
            {c.to ? (
              <Typography component={RouterLink} to={c.to} noWrap sx={{ color: 'text.secondary', textDecoration: 'none', fontSize: '0.92rem', '&:hover': { color: 'text.primary' }, flexShrink: 0 }}>
                {c.label}
              </Typography>
            ) : (
              <Typography noWrap sx={{ fontWeight: 600, fontSize: '0.95rem', fontFamily: (t) => t.typography.h1.fontFamily }}>
                {c.label}
              </Typography>
            )}
          </Box>
        ))}
      </Box>
      <Button
        variant="outlined"
        onClick={() => dispatch(searchToggled(true))}
        aria-label="Search"
        sx={{ minWidth: 0, px: { xs: 1.25, sm: 1.75 }, color: 'text.secondary', gap: 1, justifyContent: 'flex-start' }}
      >
        <SearchRounded fontSize="small" />
        <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>
          Search
        </Box>
        <Box component="kbd" sx={{ display: { xs: 'none', md: 'inline' }, fontSize: '0.7rem', border: 1, borderColor: 'divider', borderRadius: '4px', px: 0.6, ml: 2, color: 'text.secondary' }}>
          Ctrl K
        </Box>
      </Button>
      <Tooltip title={`${current}-day study streak`}>
        <Button
          component={RouterLink}
          to="/study-plan"
          aria-label={`${current}d study streak`}
          sx={{ minWidth: 0, px: 1.5, bgcolor: 'primary.soft', color: 'text.primary', gap: 0.5, '&:hover': { bgcolor: 'primary.soft' } }}
        >
          <LocalFireDepartmentOutlined fontSize="small" />
          {current}d
        </Button>
      </Tooltip>
      <Tooltip title={`Theme: ${theme[0].toUpperCase()}${theme.slice(1)}`}>
        <IconButton aria-label={`Theme: ${theme}`} onClick={() => dispatch(themeCycled())}>
          <ThemeIcon fontSize="small" />
        </IconButton>
      </Tooltip>
    </Box>
  );
}
