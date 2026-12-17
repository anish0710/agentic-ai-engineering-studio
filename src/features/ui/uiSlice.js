import { createSlice } from '@reduxjs/toolkit';

const uiSlice = createSlice({
  name: 'ui',
  initialState: { navOpen: false, searchOpen: false, moreOpen: false, toast: null },
  reducers: {
    navToggled(state, { payload }) {
      state.navOpen = payload ?? !state.navOpen;
    },
    searchToggled(state, { payload }) {
      state.searchOpen = payload ?? !state.searchOpen;
    },
    moreToggled(state, { payload }) {
      state.moreOpen = payload ?? !state.moreOpen;
    },
    toastShown(state, { payload }) {
      state.toast = { message: payload, id: Date.now() };
    },
    toastHidden(state) {
      state.toast = null;
    },
  },
});

export const { navToggled, searchToggled, moreToggled, toastShown, toastHidden } = uiSlice.actions;
export default uiSlice.reducer;
