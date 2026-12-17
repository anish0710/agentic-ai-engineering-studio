import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  status: 'idle', // 'idle' | 'building' | 'running' | 'finished'
  config: null, // { count, levels, secondsPerQuestion }
  questions: [],
  index: 0,
  answers: {}, // question index -> chosen option
  remaining: 0,
  total: 0,
  startedAt: null,
  error: null,
};

const quizSlice = createSlice({
  name: 'quiz',
  initialState,
  reducers: {
    quizRequested(state, { payload: config }) {
      state.status = 'building';
      state.config = config;
      state.error = null;
    },
    quizStarted(state, { payload: { questions, seconds } }) {
      Object.assign(state, { status: 'running', questions, index: 0, answers: {}, remaining: seconds, total: seconds, startedAt: Date.now() });
    },
    quizFailed(state, { payload }) {
      state.status = 'idle';
      state.error = payload;
    },
    answered(state, { payload: { index, choice } }) {
      if (state.status === 'running') state.answers[index] = choice;
    },
    moved(state, { payload: index }) {
      state.index = Math.max(0, Math.min(index, state.questions.length - 1));
    },
    ticked(state) {
      state.remaining = Math.max(0, state.remaining - 1);
    },
    quizFinished(state) {
      if (state.status === 'running') state.status = 'finished';
    },
    quizReset() {
      return initialState;
    },
  },
});

export const { quizRequested, quizStarted, quizFailed, answered, moved, ticked, quizFinished, quizReset } = quizSlice.actions;

export const quizScore = (quiz) => quiz.questions.reduce((a, q, i) => a + (quiz.answers[i] === q.answer ? 1 : 0), 0);

export default quizSlice.reducer;
