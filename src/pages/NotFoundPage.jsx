import { Link as RouterLink } from 'react-router-dom';
import { Box, Button, Stack } from '@mui/material';
import ExploreOffRounded from '@mui/icons-material/ExploreOffRounded';
import { EmptyState } from '../components/common/Section';

export default function NotFoundPage() {
  return (
    <Box sx={{ py: 4 }}>
      <EmptyState
        icon={<ExploreOffRounded sx={{ fontSize: 44 }} />}
        title="That page is not on the roadmap"
        action={
          <Stack direction="row" sx={{ gap: 1, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Button component={RouterLink} to="/" variant="contained">
              Back to dashboard
            </Button>
            <Button component={RouterLink} to="/roadmap" variant="outlined">
              Browse the roadmap
            </Button>
          </Stack>
        }
      >
        The address may be mistyped or the page may have moved. Try the dashboard, the roadmap, or press Ctrl / ⌘ + K to search guides, topics, questions and videos.
      </EmptyState>
    </Box>
  );
}
