import { Component } from 'react';
import { Box, Button, Card, Stack, Typography } from '@mui/material';
import RefreshRounded from '@mui/icons-material/RefreshRounded';
import ErrorOutlineRounded from '@mui/icons-material/ErrorOutlineRounded';

/**
 * Catches unexpected runtime errors inside lazy-loaded routes so a single
 * broken view never blanks the entire application.
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error, info) {
    if (import.meta.env.DEV) {
      console.error('Route ErrorBoundary caught:', error, info);
    }
  }

  handleReload = () => {
    this.setState({ hasError: false, message: '' });
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <Box sx={{ maxWidth: 640, mx: 'auto', py: 8, px: 2 }}>
        <Card sx={{ p: 3 }}>
          <Stack sx={{ gap: 1.5, alignItems: 'flex-start' }}>
            <ErrorOutlineRounded color="error" fontSize="large" />
            <Typography variant="h3" component="h1">
              Something went wrong on this page
            </Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              {this.state.message}
            </Typography>
            <Button
              variant="contained"
              startIcon={<RefreshRounded />}
              onClick={this.handleReload}
            >
              Reload page
            </Button>
          </Stack>
        </Card>
      </Box>
    );
  }
}
