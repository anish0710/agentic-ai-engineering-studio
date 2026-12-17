import { createSlice } from '@reduxjs/toolkit';
import { dateKey } from '../../utils/date';
import { schedule } from '../../utils/srs';

export const initialProgress = {
  completed: {}, // moduleId -> YYYY-MM-DD completed
  topics: {}, // `${moduleId}::${topic}` -> true
  bookmarks: {}, // key -> { type, id, title, subtitle, href, addedAt }
  starred: {}, // qa key -> true
  cards: {}, // qa key -> srs state
  activity: {}, // YYYY-MM-DD -> number of study actions
  quizHistory: [], // { at, score, total, seconds, levels }
  lastGuide: null, // { id, at }
  quizAnswers: {}, // inline guide quiz: `${moduleId}~${i}` -> chosen index
};

const progressSlice = createSlice({
  name: 'progress',
  initialState: initialProgress,
  reducers: {
    toggleComplete(state, { payload: id }) {
      if (state.completed[id]) delete state.completed[id];
      else state.completed[id] = dateKey();
    },
    markComplete(state, { payload: id }) {
      state.completed[id] = dateKey();
    },
    toggleTopic(state, { payload: key }) {
      if (state.topics[key]) delete state.topics[key];
      else state.topics[key] = true;
    },
    toggleBookmark(state, { payload: item }) {
      if (state.bookmarks[item.key]) delete state.bookmarks[item.key];
      else state.bookmarks[item.key] = { ...item, addedAt: new Date().toISOString() };
    },
    toggleStar(state, { payload: key }) {
      if (state.starred[key]) delete state.starred[key];
      else state.starred[key] = true;
    },
    rateCard(state, { payload: { key, rating } }) {
      state.cards[key] = schedule(state.cards[key], rating);
    },
    answerInlineQuiz(state, { payload: { key, choice } }) {
      state.quizAnswers[key] = choice;
    },
    quizRecorded(state, { payload }) {
      state.quizHistory = [payload, ...state.quizHistory].slice(0, 50);
    },
    guideVisited(state, { payload: id }) {
      state.lastGuide = { id, at: new Date().toISOString() };
    },
    activityRecorded(state, { payload: { day, count = 1 } }) {
      state.activity[day] = (state.activity[day] || 0) + count;
    },
    progressImported(_state, { payload }) {
      return { ...initialProgress, ...payload };
    },
    progressReset() {
      return initialProgress;
    },
  },
});

export const {
  toggleComplete,
  markComplete,
  toggleTopic,
  toggleBookmark,
  toggleStar,
  rateCard,
  answerInlineQuiz,
  quizRecorded,
  guideVisited,
  activityRecorded,
  progressImported,
  progressReset,
} = progressSlice.actions;

// Actions that count towards the daily streak / heatmap.
export const STUDY_ACTIONS = [toggleComplete.type, markComplete.type, toggleTopic.type, rateCard.type, answerInlineQuiz.type, quizRecorded.type];

export default progressSlice.reducer;
