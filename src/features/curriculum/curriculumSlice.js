import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  guides: {},
  projects: {},
  status: {}, // id -> 'loading' | 'ready' | 'missing' | 'error'
  bulk: 'idle', // 'idle' | 'loading' | 'ready'
};

const curriculumSlice = createSlice({
  name: 'curriculum',
  initialState,
  reducers: {
    loadAllRequested(state) {
      state.bulk = 'loading';
    },
    loadAllSucceeded(state) {
      state.bulk = 'ready';
    },
    guideRequested(state, { payload: id }) {
      if (!state.guides[id]) state.status[id] = 'loading';
    },
    guideLoaded(state, { payload: { id, guide } }) {
      if (guide) state.guides[id] = guide;
      state.status[id] = guide ? 'ready' : 'missing';
    },
    guidesLoaded(state, { payload: results }) {
      for (const { id, guide, error } of results) {
        if (guide) {
          state.guides[id] = guide;
          state.status[id] = 'ready';
        } else {
          state.status[id] = error ? 'error' : 'missing';
        }
      }
    },
    projectRequested(state, { payload: key }) {
      if (!state.projects[key]) state.status[key] = 'loading';
    },
    projectLoaded(state, { payload: { key, project } }) {
      if (project) state.projects[key] = project;
      state.status[key] = project ? 'ready' : 'missing';
    },
    loadFailed(state, { payload: { id } }) {
      state.status[id] = 'error';
    },
  },
});

export const {
  loadAllRequested,
  loadAllSucceeded,
  guideRequested,
  guideLoaded,
  guidesLoaded,
  projectRequested,
  projectLoaded,
  loadFailed,
} = curriculumSlice.actions;
export default curriculumSlice.reducer;
