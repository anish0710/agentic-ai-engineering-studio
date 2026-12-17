import PersonOutlineRounded from '@mui/icons-material/PersonOutlineRounded';
import LanguageRounded from '@mui/icons-material/LanguageRounded';
import DnsRounded from '@mui/icons-material/DnsRounded';
import ApiRounded from '@mui/icons-material/ApiRounded';
import StorageRounded from '@mui/icons-material/StorageRounded';
import BoltRounded from '@mui/icons-material/BoltRounded';
import ViewStreamRounded from '@mui/icons-material/ViewStreamRounded';
import AutoAwesomeRounded from '@mui/icons-material/AutoAwesomeRounded';
import ScatterPlotRounded from '@mui/icons-material/ScatterPlotRounded';
import DescriptionRounded from '@mui/icons-material/DescriptionRounded';
import BuildRounded from '@mui/icons-material/BuildRounded';
import SmartToyRounded from '@mui/icons-material/SmartToyRounded';
import ShieldRounded from '@mui/icons-material/ShieldRounded';
import CloudRounded from '@mui/icons-material/CloudRounded';
import CodeRounded from '@mui/icons-material/CodeRounded';
import InsightsRounded from '@mui/icons-material/InsightsRounded';
import PsychologyRounded from '@mui/icons-material/PsychologyRounded';
import Inventory2Rounded from '@mui/icons-material/Inventory2Rounded';
import AccountTreeRounded from '@mui/icons-material/AccountTreeRounded';
import VisibilityRounded from '@mui/icons-material/VisibilityRounded';
import CircleOutlined from '@mui/icons-material/CircleOutlined';

const MAP = {
  user: PersonOutlineRounded,
  browser: LanguageRounded,
  server: DnsRounded,
  api: ApiRounded,
  db: StorageRounded,
  cache: BoltRounded,
  queue: ViewStreamRounded,
  llm: AutoAwesomeRounded,
  vector: ScatterPlotRounded,
  doc: DescriptionRounded,
  tool: BuildRounded,
  agent: SmartToyRounded,
  shield: ShieldRounded,
  cloud: CloudRounded,
  code: CodeRounded,
  chart: InsightsRounded,
  brain: PsychologyRounded,
  container: Inventory2Rounded,
  git: AccountTreeRounded,
  eye: VisibilityRounded,
};

export default function NodeIcon({ name, ...props }) {
  const Icon = MAP[name] || CircleOutlined;
  return <Icon {...props} />;
}
