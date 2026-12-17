import { Box, CircularProgress } from '@mui/material';

export default function PageLoader() {
  return (
    <Box sx={{ display: 'grid', placeItems: 'center', minHeight: '50vh' }} role="status" aria-label="Loading">
      <CircularProgress size={28} />
    </Box>
  );
}
