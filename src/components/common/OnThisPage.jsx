import { useEffect, useState } from 'react';
import { Box, ButtonBase, Stack, Typography } from '@mui/material';

/**
 * Sticky right-hand "On this page" table of contents with scroll-spy highlighting.
 * Clicking any item smoothly scrolls directly to that section or topic.
 */
export default function OnThisPage({ items = [], title = 'On this page' }) {
  const [activeId, setActiveId] = useState(items[0]?.id || '');

  useEffect(() => {
    if (!items.length) return;
    const elements = items
      .map((item) => document.getElementById(item.id))
      .filter(Boolean);
    if (!elements.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target?.id) {
          setActiveId(visible[0].target.id);
        }
      },
      {
        rootMargin: '-88px 0px -65% 0px',
        threshold: [0, 0.25, 0.5, 1],
      },
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [items]);

  const handleClick = (id) => {
    const el = document.getElementById(id);
    if (el) {
      setActiveId(id);
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  if (!items.length) return null;

  return (
    <Box
      component="nav"
      aria-label={title}
      sx={{
        display: { xs: 'none', lg: 'block' },
        position: 'sticky',
        top: 84,
        alignSelf: 'start',
        maxHeight: 'calc(100vh - 104px)',
        overflowY: 'auto',
        overflowX: 'hidden',
        pl: 1.5,
        pr: 0.5,
        borderLeft: 1,
        borderColor: 'divider',
      }}
    >
      <Typography
        variant="overline"
        sx={{
          display: 'block',
          fontSize: '0.72rem',
          fontWeight: 700,
          color: 'text.primary',
          letterSpacing: '0.02em',
          textTransform: 'none',
          mb: 0.75,
        }}
      >
        {title}
      </Typography>
      <Stack sx={{ gap: 0.25 }}>
        {items.map((item) => {
          const active = item.id === activeId;
          return (
            <ButtonBase
              key={item.id}
              onClick={() => handleClick(item.id)}
              sx={{
                justifyContent: 'flex-start',
                textAlign: 'left',
                width: '100%',
                px: 1,
                pl: item.nested ? 2.25 : 1,
                py: 0.55,
                borderRadius: '8px',
                fontSize: item.nested ? '0.78rem' : '0.82rem',
                fontWeight: active ? 600 : 400,
                lineHeight: 1.35,
                color: active ? 'primary.main' : 'text.secondary',
                bgcolor: active ? 'rgba(234, 88, 12, 0.12)' : 'transparent',
                transition: 'background-color .15s, color .15s',
                '&:hover': {
                  bgcolor: active ? 'rgba(234, 88, 12, 0.16)' : 'studio.paper3',
                  color: active ? 'primary.main' : 'text.primary',
                },
              }}
            >
              <Box
                component="span"
                sx={{
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                  overflow: 'hidden',
                  overflowWrap: 'anywhere',
                }}
              >
                {item.label}
              </Box>
            </ButtonBase>
          );
        })}
      </Stack>
    </Box>
  );
}
