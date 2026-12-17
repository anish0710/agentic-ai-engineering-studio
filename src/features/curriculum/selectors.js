import { createSelector } from '@reduxjs/toolkit';
import { modules } from '../../services/curriculum';

export const selectGuides = (s) => s.curriculum.guides;
export const selectProjects = (s) => s.curriculum.projects;
export const selectGuide = (id) => (s) => s.curriculum.guides[id];
export const selectStatus = (id) => (s) => s.curriculum.status[id];
export const selectBulkStatus = (s) => s.curriculum.bulk;

/** Flattened interview Q&As with stable keys: `${moduleId}#${index}` */
export const selectAllQAs = createSelector([selectGuides], (guides) =>
  modules.flatMap((m) =>
    (guides[m.id]?.interview || []).map((qa, i) => ({ ...qa, key: `${m.id}#${i}`, moduleId: m.id, moduleLevel: m.level, moduleName: m.name })),
  ),
);

export const selectAllQuiz = createSelector([selectGuides], (guides) =>
  modules.flatMap((m) =>
    (guides[m.id]?.quiz || []).map((q, i) => ({ ...q, key: `${m.id}~${i}`, moduleId: m.id, moduleLevel: m.level, moduleName: m.name })),
  ),
);

export const selectAllExamples = createSelector([selectGuides], (guides) =>
  modules.flatMap((m) =>
    (guides[m.id]?.codeExamples || []).map((c, i) => ({ ...c, key: `${m.id}$${i}`, moduleId: m.id, moduleLevel: m.level, moduleName: m.name })),
  ),
);

export const selectCorpusStats = createSelector([selectGuides], (guides) => {
  const list = Object.values(guides);
  const sum = (f) => list.reduce((a, g) => a + (g[f]?.length || 0), 0);
  return {
    guides: list.length,
    qas: sum('interview'),
    quiz: sum('quiz'),
    examples: sum('codeExamples'),
    animations: sum('animations'),
    videos: sum('videos'),
    totalMinutes: list.reduce((a, g) => a + (g.estMinutes || 0), 0),
  };
});
