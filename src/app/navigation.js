import DashboardRounded from '@mui/icons-material/SpaceDashboardOutlined';
import RouteRounded from '@mui/icons-material/RouteOutlined';
import StyleRounded from '@mui/icons-material/StyleOutlined';
import QuizRounded from '@mui/icons-material/HelpOutlineRounded';
import ArticleRounded from '@mui/icons-material/ArticleOutlined';
import EventNoteRounded from '@mui/icons-material/EventNoteOutlined';
import CodeRounded from '@mui/icons-material/CodeRounded';
import RocketLaunchRounded from '@mui/icons-material/RocketLaunchOutlined';
import SmartDisplayRounded from '@mui/icons-material/SmartDisplayOutlined';
import BookmarkRounded from '@mui/icons-material/BookmarkBorderRounded';
import SettingsRounded from '@mui/icons-material/SettingsOutlined';

export const STUDIO_NAV = [
  { to: '/', label: 'Dashboard', icon: DashboardRounded },
  { to: '/roadmap', label: 'Roadmap', icon: RouteRounded },
  { to: '/interview', label: 'Interview cards', icon: StyleRounded },
  { to: '/quiz', label: 'Timed quiz', icon: QuizRounded },
  { to: '/revision', label: 'Revision sheet', icon: ArticleRounded },
  { to: '/study-plan', label: 'Study plan', icon: EventNoteRounded },
  { to: '/examples', label: 'Code examples', icon: CodeRounded },
  { to: '/projects', label: 'Projects', icon: RocketLaunchRounded },
  { to: '/videos', label: 'Video library', icon: SmartDisplayRounded },
  { to: '/bookmarks', label: 'Bookmarks', icon: BookmarkRounded },
  { to: '/settings', label: 'Settings', icon: SettingsRounded },
];
