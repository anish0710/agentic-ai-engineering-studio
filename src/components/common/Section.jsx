import { Box, Typography } from '@mui/material';
import LinkRounded from '@mui/icons-material/LinkRounded';

/** Numbered guide section heading with a hover anchor link, like the reference studio. */
export function SectionHeading({ id, number, children, level = 2 }) {
  return (
    <Typography
      variant={level === 2 ? 'h2' : 'h3'}
      component={level === 2 ? 'h2' : 'h3'}
      id={id}
      sx={{ mt: level === 2 ? 6 : 3.5, mb: 1.5, display: 'flex', alignItems: 'baseline', gap: 1, '&:hover .anchor': { opacity: 1 } }}
    >
      {number != null && (
        <Box component="span" sx={{ color: 'primary.main', fontFamily: 'inherit' }}>
          {number}.
        </Box>
      )}
      <Box component="span">{children}</Box>
      {id && (
        <Box component="a" href={`#${id}`} className="anchor" aria-label="Jump to section" onClick={(e) => { e.preventDefault(); document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }); }} sx={{ opacity: 0, color: 'text.secondary', transition: 'opacity .15s', display: 'inline-flex', alignSelf: 'center' }}>
          <LinkRounded fontSize="small" />
        </Box>
      )}
    </Typography>
  );
}

export function PageHeader({ eyebrow, title, subtitle, actions, children }) {
  return (
    <Box sx={{ mb: 4 }}>
      {eyebrow && (
        <Typography variant="overline" sx={{ color: 'primary.main', display: 'block', mb: 0.5 }}>
          {eyebrow}
        </Typography>
      )}
      <Typography variant="h1">{title}</Typography>
      {subtitle && (
        <Typography variant="subtitle1" sx={{ mt: 1.25, maxWidth: '68ch' }}>
          {subtitle}
        </Typography>
      )}
      {actions && <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, mt: 2.5 }}>{actions}</Box>}
      {children}
    </Box>
  );
}

export function Panel({ children, sx, ...rest }) {
  return (
    <Box sx={{ border: 1, borderColor: 'divider', borderRadius: '14px', bgcolor: 'background.paper', p: { xs: 2, sm: 3 }, ...sx }} {...rest}>
      {children}
    </Box>
  );
}

export function EmptyState({ icon, title, children, action }) {
  return (
    <Box sx={{ textAlign: 'center', py: 6, px: 2, border: 1, borderStyle: 'dashed', borderColor: 'divider', borderRadius: '14px' }}>
      {icon && <Box sx={{ color: 'text.secondary', mb: 1 }}>{icon}</Box>}
      <Typography variant="h3">{title}</Typography>
      {children && (
        <Typography variant="body2" sx={{ color: 'text.secondary', mt: 1, maxWidth: '52ch', mx: 'auto' }}>
          {children}
        </Typography>
      )}
      {action && <Box sx={{ mt: 2 }}>{action}</Box>}
    </Box>
  );
}

export function Stat({ value, label }) {
  return (
    <Box>
      <Typography sx={{ fontFamily: (t) => t.typography.h1.fontFamily, fontWeight: 600, fontSize: '1.6rem', lineHeight: 1.1, letterSpacing: '-0.03em' }}>{value}</Typography>
      <Typography variant="caption" sx={{ fontSize: '0.8rem' }}>
        {label}
      </Typography>
    </Box>
  );
}
