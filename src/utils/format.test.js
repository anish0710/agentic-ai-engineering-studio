import { describe, expect, it } from 'vitest';
import { cleanTitle, formatMinutes, formatSeconds, levelLabel, pct, slugify } from './format';

describe('format utils', () => {
  it('formats minutes accurately', () => {
    expect(formatMinutes(45)).toBe('45m');
    expect(formatMinutes(60)).toBe('1h');
    expect(formatMinutes(95)).toBe('1h 35m');
    expect(formatMinutes(-5)).toBe('0m');
  });

  it('formats seconds as mm:ss', () => {
    expect(formatSeconds(0)).toBe('00:00');
    expect(formatSeconds(75)).toBe('01:15');
    expect(formatSeconds(605)).toBe('10:05');
  });

  it('slugifies topic titles safely', () => {
    expect(slugify('OOP concepts: inheritance & encapsulation')).toBe('oop-concepts-inheritance-and-encapsulation');
    expect(slugify('  Hello World!  ')).toBe('hello-world');
  });

  it('calculates percentages and handles zero totals', () => {
    expect(pct(3, 4)).toBe(75);
    expect(pct(1, 0)).toBe(0);
  });

  it('cleans capstone titles and pads level labels', () => {
    expect(cleanTitle('Capstone: Ship a REST Service')).toBe('Ship a REST Service');
    expect(levelLabel(0)).toBe('Level 00');
    expect(levelLabel(12)).toBe('Level 12');
  });
});
