import { Box, Stack, Typography } from '@mui/material';
import CheckCircleOutlineRounded from '@mui/icons-material/CheckCircleOutlineRounded';
import WarningAmberRounded from '@mui/icons-material/WarningAmberRounded';
import AssignmentTurnedInRounded from '@mui/icons-material/AssignmentTurnedInRounded';
import CodeBlock from './CodeBlock';
import Markdown from './Markdown';
import { fonts } from '../../app/theme';
import { topicCodeExample, topicDepth } from '../../content/topicDepth';
import { buildStructuredLesson } from '../../content/topicLessons';

function splitNote(note = '') {
  const source = String(note);
  const fenced = source.match(/```([^\r\n]*)\r?\n([\s\S]*?)```/);
  if (fenced) {
    return {
      explanation: source.replace(fenced[0], '').trim(),
      code: fenced[2].trimEnd(),
      language: fenced[1].trim() || null,
      codeTitle: source.match(/worked example\s*[—:-]\s*([^*.\n]+)/i)?.[1]?.trim() || null,
    };
  }

  const lines = source.split(/\r?\n/);
  const start = lines.findIndex((line) => /^ {4}\S/.test(line));
  if (start < 0) return { explanation: source.trim(), code: null, language: null, codeTitle: null };

  const codeLines = [];
  let end = start;
  while (end < lines.length) {
    const line = lines[end];
    if (/^ {4}/.test(line)) {
      codeLines.push(line.slice(4));
      end += 1;
      continue;
    }
    if (!line.trim() && /^ {4}\S/.test(lines[end + 1] || '')) {
      codeLines.push('');
      end += 1;
      continue;
    }
    break;
  }

  const explanation = [...lines.slice(0, start), ...lines.slice(end)].join('\n').trim();
  return { explanation, code: codeLines.join('\n').trimEnd(), language: null, codeTitle: null };
}

function SummaryTable({ table }) {
  if (!table?.headers?.length || !table?.rows?.length) return null;
  const mdLines = [
    `| ${table.headers.join(' | ')} |`,
    `| ${table.headers.map(() => '---').join(' | ')} |`,
    ...table.rows.map((row) => `| ${row.join(' | ')} |`),
  ];
  return (
    <Box
      sx={{
        border: 1,
        borderColor: 'divider',
        borderRadius: '10px',
        overflowX: 'auto',
        bgcolor: 'background.paper',
        px: 1.25,
        py: 0.75,
        '& table': { my: 0, width: '100%' },
        '& th': { fontSize: '0.78rem', fontWeight: 700, py: 0.75, px: 1 },
        '& td': { fontSize: '0.82rem', py: 0.65, px: 1 },
      }}
    >
      <Markdown dense>{mdLines.join('\n')}</Markdown>
    </Box>
  );
}

function SubtopicSection({ subtopic, index }) {
  return (
    <Box
      component="section"
      sx={{
        p: { xs: 1.25, sm: 1.6 },
        borderRadius: '10px',
        border: 1,
        borderColor: 'divider',
        bgcolor: 'background.paper',
      }}
    >
      <Stack direction="row" sx={{ alignItems: 'baseline', gap: 0.9, mb: 0.65 }}>
        <Typography
          sx={{
            fontFamily: fonts.mono,
            fontSize: '0.72rem',
            fontWeight: 700,
            color: 'primary.main',
            flexShrink: 0,
          }}
        >
          {String(index + 1).padStart(2, '0')}
        </Typography>
        <Typography
          component="h4"
          sx={{ fontSize: { xs: '0.94rem', sm: '0.98rem' }, fontWeight: 700, color: 'text.primary' }}
        >
          {subtopic.title.replace(/^\d+\.\s*/, '')}
        </Typography>
      </Stack>

      <Box sx={{ '& p': { my: 0.55 }, '& ul': { my: 0.5, pl: 2.25 }, '& li': { my: 0.3 } }}>
        <Markdown dense>{subtopic.body}</Markdown>
      </Box>

      {subtopic.code?.code && (
        <Box sx={{ mt: 1.15 }}>
          <CodeBlock
            code={subtopic.code.code}
            language={subtopic.code.language || 'python'}
            title={subtopic.code.title}
            output={subtopic.code.output}
            compact
          />
          {subtopic.code.explanation && (
            <Box sx={{ mt: 0.6, px: 1, py: 0.55, borderRadius: '8px', bgcolor: 'studio.paper3' }}>
              <Markdown dense>{subtopic.code.explanation}</Markdown>
            </Box>
          )}
        </Box>
      )}
    </Box>
  );
}

function BulletPanel({ icon, title, items, accentColor = 'primary.main' }) {
  if (!items?.length) return null;
  return (
    <Box
      sx={{
        p: { xs: 1.2, sm: 1.45 },
        borderRadius: '10px',
        border: 1,
        borderColor: 'divider',
        bgcolor: 'background.paper',
      }}
    >
      <Stack direction="row" sx={{ alignItems: 'center', gap: 0.75, mb: 0.65 }}>
        <Box sx={{ color: accentColor, display: 'flex', alignItems: 'center' }}>{icon}</Box>
        <Typography component="h4" sx={{ fontSize: '0.88rem', fontWeight: 700, color: 'text.primary' }}>
          {title}
        </Typography>
      </Stack>
      <Box
        component="ul"
        sx={{
          m: 0,
          pl: 2.2,
          display: 'flex',
          flexDirection: 'column',
          gap: 0.45,
          color: 'text.secondary',
          fontSize: '0.86rem',
          lineHeight: 1.6,
        }}
      >
        {items.map((item, idx) => (
          <Box component="li" key={idx} sx={{ '& p': { m: 0, display: 'inline' } }}>
            <Markdown dense>{item}</Markdown>
          </Box>
        ))}
      </Box>
    </Box>
  );
}

/** Programiz / study-notes style topic lesson: overview, quick-reference table, numbered sub-points with code & output, use cases, pitfalls, and practice. */
export default function TopicDepth({ module, topic, note }) {
  const details = topicDepth(module, topic);
  const parsed = splitNote(note);
  const fallbackExample = topicCodeExample(module, topic);
  const code = parsed.code
    ? {
        title: parsed.codeTitle || `Worked example: ${topic.title}`,
        language: parsed.language || fallbackExample.language,
        code: parsed.code,
        explanation: null,
        output: null,
      }
    : fallbackExample;
  const explanation =
    parsed.explanation || topic.detail || `Learn ${topic.title} as part of ${module.name}.`;

  const lesson = buildStructuredLesson({
    module,
    topic,
    explanation,
    depth: details,
    code,
  });

  return (
    <Stack
      component="div"
      aria-label={`Detailed topic notes for ${topic.title}`}
      sx={{
        mt: 1.25,
        pl: { xs: 1.15, sm: 1.6 },
        borderLeft: 2,
        borderColor: 'primary.main',
        gap: 1.25,
      }}
    >
      {/* Overview */}
      <Box sx={{ '& p': { my: 0.35 } }}>
        <Markdown dense>{lesson.overview}</Markdown>
      </Box>

      {/* Optional Quick Reference Table */}
      {lesson.summaryTable && (
        <Box>
          <Typography
            variant="overline"
            sx={{ color: 'text.secondary', fontSize: '0.66rem', display: 'block', mb: 0.45, letterSpacing: '0.06em' }}
          >
            Quick Reference
          </Typography>
          <SummaryTable table={lesson.summaryTable} />
        </Box>
      )}

      {/* Numbered Sub-Point Sections with Code Examples & Outputs */}
      <Stack sx={{ gap: 1.1 }}>
        {lesson.subtopics.map((sub, i) => (
          <SubtopicSection key={`${topic.title}-sub-${i}`} subtopic={sub} index={i} />
        ))}
      </Stack>

      {/* Use Cases, Common Mistakes, Practice */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' },
          gap: 1,
        }}
      >
        <BulletPanel
          icon={<CheckCircleOutlineRounded fontSize="small" />}
          title="Where & when to use it"
          items={lesson.useCases}
          accentColor="success.main"
        />
        <BulletPanel
          icon={<WarningAmberRounded fontSize="small" />}
          title="Common mistakes"
          items={lesson.pitfalls}
          accentColor="warning.main"
        />
        <BulletPanel
          icon={<AssignmentTurnedInRounded fontSize="small" />}
          title="Practice & self-check"
          items={lesson.practice}
          accentColor="primary.main"
        />
      </Box>
    </Stack>
  );
}
