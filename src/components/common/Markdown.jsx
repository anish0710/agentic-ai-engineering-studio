import { memo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Box, Link } from '@mui/material';
import CodeBlock from './CodeBlock';
import { fonts } from '../../app/theme';

const components = {
  code({ className, children, node: _node, ...rest }) {
    const match = /language-(\w+)/.exec(className || '');
    const text = String(children);
    if (match || text.includes('\n')) return <CodeBlock code={text} language={match?.[1] || 'text'} compact />;
    return (
      <Box
        component="code"
        sx={{ fontFamily: fonts.mono, fontSize: '0.86em', px: 0.6, py: 0.15, borderRadius: '4px', bgcolor: 'studio.paper3', color: 'text.primary', wordBreak: 'break-word' }}
        {...rest}
      >
        {children}
      </Box>
    );
  },
  pre: ({ children }) => <>{children}</>,
  a: ({ href, children }) => (
    <Link href={href} target={href?.startsWith('#') ? undefined : '_blank'} rel="noreferrer" color="primary" underline="hover">
      {children}
    </Link>
  ),
  table: ({ children }) => (
    <Box sx={{ overflowX: 'auto', my: 2, border: 1, borderColor: 'divider', borderRadius: '10px' }}>
      <Box component="table" sx={{ borderCollapse: 'collapse', width: '100%', fontSize: '0.9rem', '& th, & td': { textAlign: 'left', px: 1.5, py: 1, borderBottom: 1, borderColor: 'divider', verticalAlign: 'top' }, '& th': { bgcolor: 'studio.paper3', fontWeight: 600 }, '& tr:last-of-type td': { borderBottom: 0 } }}>
        {children}
      </Box>
    </Box>
  ),
  blockquote: ({ children }) => (
    <Box component="blockquote" sx={{ m: 0, my: 2, pl: 2, borderLeft: 3, borderColor: 'primary.main', color: 'text.secondary' }}>
      {children}
    </Box>
  ),
};

function Markdown({ children, dense = false }) {
  return (
    <Box
      sx={{
        fontSize: dense ? '0.95rem' : '1.02rem',
        lineHeight: 1.7,
        color: 'text.primary',
        '& > :first-of-type': { mt: 0 },
        '& > :last-child': { mb: 0 },
        '& p': { my: dense ? 0.75 : 1.25 },
        '& ul, & ol': { pl: 3, my: 1 },
        '& li': { my: 0.4 },
        '& strong': { fontWeight: 600 },
        '& h3, & h4': { fontFamily: fonts.display, mt: 2.5, mb: 1 },
      }}
    >
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {children || ''}
      </ReactMarkdown>
    </Box>
  );
}

export default memo(Markdown);
