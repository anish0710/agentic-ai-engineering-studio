import { lazy, Suspense, useEffect, useMemo } from 'react';
import { useSelector } from 'react-redux';
import { Route, Routes, useLocation } from 'react-router-dom';
import { CssBaseline, ThemeProvider, useMediaQuery } from '@mui/material';
import { createAppTheme } from './app/theme';
import AppShell from './components/layout/AppShell';
import ErrorBoundary from './components/common/ErrorBoundary';
import PageLoader from './components/common/PageLoader';

const Dashboard = lazy(() => import('./pages/DashboardPage'));
const Roadmap = lazy(() => import('./pages/RoadmapPage'));
const Level = lazy(() => import('./pages/LevelPage'));
const Guide = lazy(() => import('./pages/GuidePage'));
const Projects = lazy(() => import('./pages/ProjectsPage'));
const Project = lazy(() => import('./pages/ProjectPage'));
const Interview = lazy(() => import('./pages/InterviewPage'));
const Quiz = lazy(() => import('./pages/QuizPage'));
const Revision = lazy(() => import('./pages/RevisionPage'));
const StudyPlan = lazy(() => import('./pages/StudyPlanPage'));
const Examples = lazy(() => import('./pages/ExamplesPage'));
const Videos = lazy(() => import('./pages/VideosPage'));
const Bookmarks = lazy(() => import('./pages/BookmarksPage'));
const Settings = lazy(() => import('./pages/SettingsPage'));
const NotFound = lazy(() => import('./pages/NotFoundPage'));

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App() {
  const settings = useSelector((s) => s.settings);
  const prefersDark = useMediaQuery('(prefers-color-scheme: dark)');
  const prefersReduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const mode = settings.theme === 'system' ? (prefersDark ? 'dark' : 'light') : settings.theme;
  const reduceMotion = settings.reduceMotion || prefersReduced;

  const theme = useMemo(
    () => createAppTheme({ mode, accent: settings.accent, fontSize: settings.fontSize, reduceMotion }),
    [mode, settings.accent, settings.fontSize, reduceMotion],
  );

  useEffect(() => {
    document.documentElement.dataset.mode = mode;
    document.documentElement.style.background = theme.palette.background.default;
  }, [mode, theme]);

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <ScrollToTop />
      <AppShell>
        <ErrorBoundary>
          <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/roadmap" element={<Roadmap />} />
              <Route path="/levels/:level" element={<Level />} />
              <Route path="/guides/:slug" element={<Guide />} />
              <Route path="/projects" element={<Projects />} />
              <Route path="/projects/:key" element={<Project />} />
              <Route path="/interview" element={<Interview />} />
              <Route path="/quiz" element={<Quiz />} />
              <Route path="/revision" element={<Revision />} />
              <Route path="/study-plan" element={<StudyPlan />} />
              <Route path="/examples" element={<Examples />} />
              <Route path="/videos" element={<Videos />} />
              <Route path="/bookmarks" element={<Bookmarks />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </ErrorBoundary>
      </AppShell>
    </ThemeProvider>
  );
}
