import { createTheme, alpha, lighten, darken } from '@mui/material/styles';

export const ACCENTS = {
  ember: { label: 'Ember', main: '#ee6a2f' },
  indigo: { label: 'Indigo', main: '#3e4fb0' },
  cobalt: { label: 'Cobalt', main: '#1f63a3' },
  emerald: { label: 'Emerald', main: '#2f7d52' },
  amber: { label: 'Amber', main: '#b7791f' },
  plum: { label: 'Plum', main: '#874182' },
};

const PALETTES = {
  light: {
    paper: '#f5f1ea',
    paper2: '#fdfbf8',
    paper3: '#ece6dc',
    paper4: '#e3dccf',
    ink: '#1d1a17',
    ink2: '#38332d',
    muted: '#6b635a',
    rule: '#e3dcd0',
    codeBg: '#faf7f2',
    codeBar: '#ece6dc',
    heat: ['#e9e3d8', '#f5c9a6', '#f2a878', '#ef8a53', '#ee6a2f'],
    success: '#2f7d52',
    successSoft: '#ddefe3',
    warn: '#9a6a12',
    warnSoft: '#f8ecd2',
    error: '#b3372a',
    errorSoft: '#f8e1dd',
    info: '#24609c',
    infoSoft: '#e2ecf6',
  },
  dark: {
    paper: '#171512',
    paper2: '#201d19',
    paper3: '#2a2622',
    paper4: '#35302a',
    ink: '#f1ece4',
    ink2: '#d8d1c6',
    muted: '#a69d91',
    rule: '#36312b',
    codeBg: '#1c1a17',
    codeBar: '#2a2622',
    heat: ['#2a2622', '#5a3523', '#8a4526', '#bb5629', '#ee6a2f'],
    success: '#62b585',
    successSoft: '#1e3328',
    warn: '#d9a645',
    warnSoft: '#3a2e17',
    error: '#ec7b6c',
    errorSoft: '#3d211d',
    info: '#7fb0e3',
    infoSoft: '#1b2a3a',
  },
};

const FONT_SCALE = { sm: 14, md: 15.5, lg: 17 };

export const fonts = {
  display: '"Red Hat Display", "Red Hat Text", ui-sans-serif, system-ui, sans-serif',
  body: '"Red Hat Text", ui-sans-serif, system-ui, sans-serif',
  mono: '"Red Hat Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
};

export function createAppTheme({ mode = 'light', accent = 'ember', fontSize = 'md', reduceMotion = false } = {}) {
  const p = PALETTES[mode];
  const base = ACCENTS[accent]?.main || ACCENTS.ember.main;
  const main = mode === 'dark' && accent !== 'ember' ? lighten(base, 0.3) : base;
  const heat = accent === 'ember' ? p.heat : p.heat.map((_, i) => (i === 0 ? p.heat[0] : alpha(main, 0.25 + i * 0.19)));
  const display = { fontFamily: fonts.display, fontWeight: 600, letterSpacing: '-0.03em' };

  return createTheme({
    palette: {
      mode,
      primary: { main, contrastText: '#1d1a17', soft: alpha(main, mode === 'dark' ? 0.2 : 0.16) },
      secondary: { main: p.ink2 },
      success: { main: p.success, soft: p.successSoft },
      warning: { main: p.warn, soft: p.warnSoft },
      error: { main: p.error, soft: p.errorSoft },
      info: { main: p.info, soft: p.infoSoft },
      background: { default: p.paper, paper: p.paper2 },
      text: { primary: p.ink, secondary: p.muted },
      divider: p.rule,
      studio: { ...p, heat, accentHover: darken(main, 0.08) },
    },
    shape: { borderRadius: 10 },
    typography: {
      htmlFontSize: 16,
      fontSize: FONT_SCALE[fontSize] || 15.5,
      fontFamily: fonts.body,
      h1: { ...display, fontSize: 'clamp(1.75rem, 1.2rem + 1.8vw, 2.4rem)', lineHeight: 1.12 },
      h2: { ...display, fontSize: '1.375rem', lineHeight: 1.25 },
      h3: { ...display, fontSize: '1.125rem', lineHeight: 1.3 },
      h4: { ...display, fontSize: '1rem', lineHeight: 1.35 },
      h5: { ...display, fontSize: '0.95rem' },
      h6: { ...display, fontSize: '0.875rem' },
      subtitle1: { fontSize: '1.0625rem', lineHeight: 1.55, color: p.muted },
      body1: { lineHeight: 1.65 },
      body2: { lineHeight: 1.55 },
      button: { textTransform: 'none', fontWeight: 600, letterSpacing: 0 },
      overline: { fontFamily: fonts.mono, letterSpacing: '0.06em', fontWeight: 500 },
      caption: { color: p.muted },
    },
    transitions: reduceMotion ? { create: () => 'none' } : undefined,
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          html: { scrollPaddingTop: 84 },
          body: { WebkitFontSmoothing: 'antialiased', scrollbarColor: `${p.muted} ${p.paper}` },
          'code, kbd, pre, samp': { fontFamily: fonts.mono },
          '::selection': { background: alpha(main, 0.3) },
          ...(reduceMotion ? { '*, *::before, *::after': { animation: 'none !important', transition: 'none !important' } } : {}),
        },
      },
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
          root: { borderRadius: 8, paddingInline: 16, minHeight: 40 },
          outlined: { borderColor: p.rule, color: p.ink, background: p.paper2, '&:hover': { borderColor: p.muted, background: p.paper2 } },
          containedPrimary: { color: '#1d1a17', '&:hover': { background: darken(main, 0.08) } },
          sizeSmall: { minHeight: 32, paddingInline: 12 },
        },
      },
      MuiIconButton: { styleOverrides: { root: { borderRadius: 8 } } },
      MuiPaper: { styleOverrides: { root: { backgroundImage: 'none' } } },
      MuiCard: {
        defaultProps: { elevation: 0 },
        styleOverrides: { root: { border: `1px solid ${p.rule}`, borderRadius: 14, background: p.paper2 } },
      },
      MuiChip: {
        styleOverrides: {
          root: { borderRadius: 6, fontWeight: 500, height: 28 },
          sizeSmall: { height: 24, fontSize: '0.78rem' },
          filled: { background: p.paper3, color: p.ink2 },
        },
      },
      MuiTooltip: { styleOverrides: { tooltip: { background: p.ink, color: p.paper, fontSize: '0.78rem', borderRadius: 6 } } },
      MuiAccordion: {
        defaultProps: { disableGutters: true, elevation: 0 },
        styleOverrides: { root: { border: `1px solid ${p.rule}`, borderRadius: 10, background: p.paper2, '&:before': { display: 'none' }, '& + &': { marginTop: 8 } } },
      },
      MuiDialog: { styleOverrides: { paper: { borderRadius: 14, border: `1px solid ${p.rule}` } } },
      MuiLinearProgress: { styleOverrides: { root: { borderRadius: 4, height: 6, background: p.paper3 } } },
      MuiTab: { styleOverrides: { root: { textTransform: 'none', fontWeight: 600, minHeight: 40 } } },
      MuiToggleButton: { styleOverrides: { root: { textTransform: 'none', fontWeight: 600 } } },
      MuiListItemButton: { styleOverrides: { root: { borderRadius: 8 } } },
    },
  });
}
