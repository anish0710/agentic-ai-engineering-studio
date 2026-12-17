import { memo, useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Highlight, themes } from 'prism-react-renderer';
import { Box, IconButton, Tooltip, Typography, useTheme } from '@mui/material';
import ContentCopyRounded from '@mui/icons-material/ContentCopyRounded';
import CheckRounded from '@mui/icons-material/CheckRounded';
import WrapTextRounded from '@mui/icons-material/WrapTextRounded';
import { ensurePrismLanguages, LANGUAGE_LABELS, normaliseLanguage } from './prism';
import { settingChanged } from '../../features/settings/settingsSlice';
import { fonts } from '../../app/theme';

function CodeBlock({ code, language, title, output, showLineNumbers = true, compact = false }) {
  const theme = useTheme();
  const dispatch = useDispatch();
  const wrap = useSelector((s) => s.settings.wrapCode);
  const [copied, setCopied] = useState(false);
  const [, setLangsReady] = useState(false);
  const lang = normaliseLanguage(language);
  const s = theme.palette.studio;
  const text = (code || '').replace(/\n$/, '');

  useEffect(() => {
    let alive = true;
    ensurePrismLanguages().then(() => alive && setLangsReady(true));
    return () => {
      alive = false;
    };
  }, []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked */
    }
  };

  return (
    <Box sx={{ border: 1, borderColor: 'divider', borderRadius: '10px', overflow: 'hidden', my: compact ? 1.5 : 2, bgcolor: s.codeBg }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1.5, py: 0.5, bgcolor: s.codeBar, borderBottom: 1, borderColor: 'divider', minHeight: 38 }}>
        <Typography component="span" sx={{ fontFamily: fonts.mono, fontSize: '0.75rem', color: 'text.secondary', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          {LANGUAGE_LABELS[lang] || lang}
        </Typography>
        {title && (
          <Typography component="span" noWrap sx={{ fontSize: '0.82rem', fontWeight: 600, color: 'text.primary', ml: 0.5, flex: 1, minWidth: 0 }}>
            {title}
          </Typography>
        )}
        <Box sx={{ ml: 'auto', display: 'flex' }}>
          <Tooltip title={wrap ? 'Disable line wrap' : 'Wrap long lines'}>
            <IconButton size="small" aria-label="Toggle line wrap" onClick={() => dispatch(settingChanged({ key: 'wrapCode', value: !wrap }))}>
              <WrapTextRounded fontSize="small" color={wrap ? 'primary' : 'inherit'} />
            </IconButton>
          </Tooltip>
          <Tooltip title={copied ? 'Copied' : 'Copy code'}>
            <IconButton size="small" aria-label="Copy code" onClick={copy}>
              {copied ? <CheckRounded fontSize="small" color="success" /> : <ContentCopyRounded fontSize="small" />}
            </IconButton>
          </Tooltip>
        </Box>
      </Box>
      <Highlight code={text} language={lang} theme={theme.palette.mode === 'dark' ? themes.vsDark : themes.vsLight}>
        {({ tokens, getLineProps, getTokenProps }) => (
          <Box
            component="pre"
            sx={{
              m: 0,
              p: 1.5,
              overflowX: 'auto',
              fontFamily: fonts.mono,
              fontSize: '0.84rem',
              lineHeight: 1.65,
              whiteSpace: wrap ? 'pre-wrap' : 'pre',
              wordBreak: wrap ? 'break-word' : 'normal',
              background: 'transparent !important',
            }}
          >
            {tokens.map((line, i) => {
              const { key: _k, ...lineProps } = getLineProps({ line, key: i });
              return (
                <Box key={i} component="div" {...lineProps} sx={{ display: 'table-row' }}>
                  {showLineNumbers && tokens.length > 1 && (
                    <Box component="span" sx={{ display: 'table-cell', pr: 2, textAlign: 'right', userSelect: 'none', color: 'text.disabled', minWidth: 28 }}>
                      {i + 1}
                    </Box>
                  )}
                  <Box component="span" sx={{ display: 'table-cell' }}>
                    {line.map((token, k) => {
                      const { key: _tk, ...tokenProps } = getTokenProps({ token, key: k });
                      return <span key={k} {...tokenProps} style={{ ...tokenProps.style, background: 'transparent' }} />;
                    })}
                  </Box>
                </Box>
              );
            })}
          </Box>
        )}
      </Highlight>
      {output && (
        <Box sx={{ borderTop: 1, borderColor: 'divider', px: 1.5, py: 1, bgcolor: 'background.default' }}>
          <Typography variant="overline" sx={{ color: 'success.main', fontSize: '0.7rem' }}>
            Output
          </Typography>
          <Box component="pre" sx={{ m: 0, fontFamily: fonts.mono, fontSize: '0.8rem', whiteSpace: 'pre-wrap', color: 'text.secondary' }}>
            {output}
          </Box>
        </Box>
      )}
    </Box>
  );
}

export default memo(CodeBlock);
