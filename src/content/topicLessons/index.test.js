import { describe, expect, it } from 'vitest';
import { buildStructuredLesson } from './index';

describe('buildStructuredLesson', () => {
  const baseDepth = {
    how: 'First sentence. Second sentence explaining how it works.',
    where: 'Use in API services. Use in batch jobs.',
    example: 'A simple example walkthrough.',
    pitfall: 'Avoid missing validation. Check edge cases.',
    practice: 'Test a normal case. Test a boundary case.',
  };

  const baseCode = {
    title: 'Sample',
    language: 'python',
    code: 'print("ok")',
    output: 'ok',
    explanation: 'Prints ok.',
  };

  it('returns hand-authored M0.1 data types lesson with summary table', () => {
    const lesson = buildStructuredLesson({
      module: { id: 'M0.1', name: 'Python for AI Engineering' },
      topic: { title: 'Python data types & type conversion' },
      explanation: '',
      depth: baseDepth,
      code: baseCode,
    });
    expect(lesson.summaryTable?.headers?.length).toBeGreaterThan(0);
    expect(lesson.subtopics.length).toBeGreaterThanOrEqual(5);
    expect(lesson.subtopics[0].code?.code).toBeTruthy();
  });

  it('returns hand-authored L1 lesson for exact module/topic match', () => {
    const lesson = buildStructuredLesson({
      module: { id: 'M1.1', name: 'What an LLM Actually Is' },
      topic: { title: 'Next-token prediction' },
      explanation: '',
      depth: baseDepth,
      code: baseCode,
    });
    expect(lesson.overview).toContain('conditional probability machine');
    expect(lesson.subtopics.length).toBeGreaterThanOrEqual(2);
  });

  it('falls back cleanly to structured multi-subtopic lesson for other modules', () => {
    const lesson = buildStructuredLesson({
      module: { id: 'M4.5', name: 'Reranking & Filtering' },
      topic: { title: 'Cross-encoder reranking' },
      explanation: 'Reranks retrieved passages accurately.',
      depth: baseDepth,
      code: baseCode,
    });
    expect(lesson.overview).toBe('Reranks retrieved passages accurately.');
    expect(lesson.summaryTable).not.toBeNull();
    expect(lesson.subtopics.length).toBe(3);
    expect(lesson.useCases.length).toBeGreaterThan(0);
    expect(lesson.pitfalls.length).toBeGreaterThan(0);
    expect(lesson.practice.length).toBeGreaterThan(0);
  });
});
