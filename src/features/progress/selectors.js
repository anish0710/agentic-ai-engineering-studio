import { createSelector } from '@reduxjs/toolkit';
import { levels, modules, totalTopics } from '../../services/curriculum';
import { streaks } from '../../utils/date';
import { isDue } from '../../utils/srs';
import { daysBetween } from '../../utils/date';

export const selectProgress = (s) => s.progress;
export const selectCompleted = (s) => s.progress.completed;
export const selectTopics = (s) => s.progress.topics;
export const selectActivity = (s) => s.progress.activity;
export const selectBookmarks = (s) => s.progress.bookmarks;
export const selectStarred = (s) => s.progress.starred;
export const selectCards = (s) => s.progress.cards;

export const selectStreaks = createSelector([selectActivity], (activity) => streaks(activity));

export const selectOverall = createSelector([selectCompleted, selectTopics], (completed, topics) => {
  const done = modules.filter((m) => completed[m.id]).length;
  return {
    done,
    total: modules.length,
    pct: modules.length ? Math.round((done / modules.length) * 100) : 0,
    topicsChecked: Object.keys(topics).length,
    totalTopics,
  };
});

export const selectLevelProgress = createSelector([selectCompleted], (completed) =>
  Object.fromEntries(
    levels.map((l) => {
      const done = l.modules.filter((m) => completed[m.id]).length;
      return [l.level, { done, total: l.modules.length, pct: l.modules.length ? done / l.modules.length : 0 }];
    }),
  ),
);

export const selectNextGuide = createSelector([selectCompleted], (completed) => modules.find((m) => !completed[m.id]) || modules[0]);

/** Modules with the most "Again"/"Hard" flashcard ratings. */
export const selectWeakModules = createSelector([selectCards], (cards) => {
  const score = {};
  for (const [key, c] of Object.entries(cards)) {
    const id = key.split('#')[0];
    score[id] ??= { id, weak: 0, reviews: 0 };
    score[id].reviews += 1;
    if (c.lastRating <= 1) score[id].weak += 1;
    score[id].weak += c.lapses || 0;
  }
  return Object.values(score)
    .filter((x) => x.weak > 0)
    .sort((a, b) => b.weak - a.weak)
    .slice(0, 4);
});

/** Completed guides older than 7 days, oldest first, for spaced revision. */
export const selectDueRevision = createSelector([selectCompleted], (completed) =>
  Object.entries(completed)
    .map(([id, day]) => ({ id, day, age: daysBetween(day, new Date()) }))
    .filter((x) => x.age >= 7)
    .sort((a, b) => b.age - a.age)
    .slice(0, 5),
);

export const selectDueCount = (qas) => (s) => qas.filter((q) => isDue(s.progress.cards[q.key])).length;
