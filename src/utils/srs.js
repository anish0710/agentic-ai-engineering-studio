import { addDays, dateKey } from './date';

// Leitner-style spaced repetition. Box n => review again after INTERVALS[n] days.
export const INTERVALS = [0, 1, 3, 7, 14, 30];
export const RATINGS = [
  { value: 0, label: 'Again', hint: 'Forgot it' },
  { value: 1, label: 'Hard', hint: 'Partly' },
  { value: 2, label: 'Good', hint: 'Recalled' },
  { value: 3, label: 'Easy', hint: 'Instant' },
];

export function schedule(card, rating, today = new Date()) {
  const box = card?.box ?? 0;
  let next;
  if (rating === 0) next = 0;
  else if (rating === 1) next = Math.max(1, box);
  else if (rating === 2) next = Math.min(box + 1, INTERVALS.length - 1);
  else next = Math.min(box + 2, INTERVALS.length - 1);
  return {
    box: next,
    due: dateKey(addDays(today, INTERVALS[next])),
    lastRating: rating,
    reviews: (card?.reviews || 0) + 1,
    lapses: (card?.lapses || 0) + (rating === 0 ? 1 : 0),
    reviewedAt: dateKey(today),
  };
}

export const isDue = (card, today = new Date()) => Boolean(card?.due) && card.due <= dateKey(today);
