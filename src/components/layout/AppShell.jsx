import { lazy, Suspense, useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import { Alert, Box, Drawer, Snackbar, useMediaQuery } from '@mui/material';
import { BottomNavigation, BottomNavigationAction } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import HomeRounded from '@mui/icons-material/HomeRounded';
import RouteRounded from '@mui/icons-material/RouteRounded';
import StyleRounded from '@mui/icons-material/StyleRounded';
import QuizRounded from '@mui/icons-material/QuizRounded';
import MoreHorizRounded from '@mui/icons-material/MoreHorizRounded';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import { navToggled, searchToggled, toastHidden } from '../../features/ui/uiSlice';
import { fonts } from '../../app/theme';
import { PHASES, levels, projects } from '../../services/curriculum';

const SIDEBAR_WIDTH = 280;
const SearchDialog = lazy(() => import('../common/SearchDialog'));

function MobileQuickNav() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const selected = pathname === '/'
    ? '/'
    : pathname === '/roadmap' || pathname.startsWith('/levels/') || pathname.startsWith('/guides/') || pathname.startsWith('/projects')
      ? '/roadmap'
      : pathname === '/interview'
        ? '/interview'
        : pathname === '/quiz'
          ? '/quiz'
          : 'more';

  return (
    <BottomNavigation
      component="nav"
      aria-label="Quick navigation"
      showLabels
      value={selected}
      onChange={(_, value) => {
        if (value === 'more') dispatch(navToggled(true));
        else navigate(value);
      }}
      sx={{
        display: { xs: 'flex', md: 'none' },
        position: 'fixed',
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 1200,
        height: 'calc(62px + env(safe-area-inset-bottom))',
        pb: 'env(safe-area-inset-bottom)',
        borderTop: 1,
        borderColor: 'divider',
        bgcolor: 'background.paper',
        boxShadow: '0 -4px 18px rgba(24, 20, 16, .08)',
        '& .MuiBottomNavigationAction-root': { minWidth: 0, px: 0.5, color: 'text.secondary' },
        '& .MuiBottomNavigationAction-root.Mui-selected': { color: 'primary.main' },
      }}
    >
      <BottomNavigationAction value="/" label="Home" icon={<HomeRounded />} />
      <BottomNavigationAction value="/roadmap" label="Notes" icon={<RouteRounded />} />
      <BottomNavigationAction value="/interview" label="Interview" icon={<StyleRounded />} />
      <BottomNavigationAction value="/quiz" label="Quiz" icon={<QuizRounded />} />
      <BottomNavigationAction value="more" label="More" icon={<MoreHorizRounded />} />
    </BottomNavigation>
  );
}

export default function AppShell({ children }) {
  const dispatch = useDispatch();
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up('md'));
  const [desktopNavCollapsed, setDesktopNavCollapsed] = useState(false);
  const { navOpen, searchOpen, toast } = useSelector((s) => s.ui);
  const { pathname } = useLocation();

  // Close the mobile drawer whenever the route changes.
  useEffect(() => {
    dispatch(navToggled(false));
  }, [pathname, dispatch]);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        dispatch(searchToggled(true));
      }
      if (e.key === 'Escape' && navOpen) dispatch(navToggled(false));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dispatch, navOpen]);

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', '@supports (height: 100dvh)': { minHeight: '100dvh' }, bgcolor: 'background.default' }}>
      <Box
        component="a"
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById('main')?.focus();
        }}
        sx={{
          position: 'fixed',
          left: -9999,
          top: 8,
          zIndex: 3000,
          px: 2,
          py: 1,
          borderRadius: '8px',
          bgcolor: 'primary.main',
          color: '#1d1a17',
          fontWeight: 600,
          textDecoration: 'none',
          '&:focus': { left: 12 },
        }}
      >
        Skip to content
      </Box>

      {isDesktop && (
        <Box
          component="nav"
          aria-label="Primary navigation"
          sx={{
            width: desktopNavCollapsed ? 72 : SIDEBAR_WIDTH,
            flexShrink: 0,
            position: 'sticky',
            top: 0,
            height: '100vh',
            '@supports (height: 100dvh)': { height: '100dvh' },
            borderRight: 1,
            borderColor: 'divider',
            bgcolor: 'background.default',
            overflow: 'hidden',
            transition: 'width 180ms ease',
          }}
        >
          <Sidebar collapsed={desktopNavCollapsed} onToggleCollapse={() => setDesktopNavCollapsed((value) => !value)} />
        </Box>
      )}

      <Drawer
        open={!isDesktop && navOpen}
        onClose={() => dispatch(navToggled(false))}
        ModalProps={{ keepMounted: true }}
        slotProps={{ paper: { sx: { width: SIDEBAR_WIDTH, borderRight: 1, borderColor: 'divider' } } }}
      >
        <Sidebar onClose={() => dispatch(navToggled(false))} />
      </Drawer>

      <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <Topbar showMenu={!isDesktop} />
        <Box
          component="main"
          id="main"
          tabIndex={-1}
          sx={{
            flex: 1,
            width: '100%',
            maxWidth: isDesktop && desktopNavCollapsed ? 1500 : 1260,
            mx: 'auto',
            px: { xs: 2, sm: 3, md: 4 },
            pt: { xs: 3, md: 4.5 },
            pb: { xs: 11, md: 4.5 },
            outline: 'none',
          }}
        >
          {children}
        </Box>
        <Box
          component="footer"
          sx={{
            borderTop: 1,
            borderColor: 'divider',
            px: { xs: 2, sm: 3, md: 4 },
            pt: 2,
            pb: { xs: 11, md: 2 },
            display: 'flex',
            flexWrap: 'wrap',
            gap: 1,
            justifyContent: 'space-between',
            color: 'text.secondary',
            fontSize: '0.76rem',
            fontFamily: fonts.mono,
          }}
        >
          <span>AI Engineering Interview Studio · {levels.length} levels · {PHASES.length} phases · {projects.length} capstones</span>
          <span>Progress stays in this browser</span>
        </Box>
      </Box>

      <MobileQuickNav />

      {searchOpen && (
        <Suspense fallback={null}>
          <SearchDialog open onClose={() => dispatch(searchToggled(false))} />
        </Suspense>
      )}

      <Snackbar
        open={Boolean(toast)}
        autoHideDuration={2400}
        onClose={() => dispatch(toastHidden())}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity="success" variant="filled" onClose={() => dispatch(toastHidden())} sx={{ py: 0.5, borderRadius: '8px' }}>
          {toast?.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}
