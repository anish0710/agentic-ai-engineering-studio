import { createSlice } from '@reduxjs/toolkit';

export const initialSettings = {
  theme: 'system', // 'system' | 'light' | 'dark'
  accent: 'ember',
  fontSize: 'md', // 'sm' | 'md' | 'lg'
  reduceMotion: false,
  wrapCode: false,
  dailyGoal: 3,
  quizCount: 10,
  quizSecondsPerQuestion: 45,
};

const THEME_CYCLE = { system: 'light', light: 'dark', dark: 'system' };

const settingsSlice = createSlice({
  name: 'settings',
  initialState: initialSettings,
  reducers: {
    settingChanged(state, { payload: { key, value } }) {
      state[key] = value;
    },
    themeCycled(state) {
      state.theme = THEME_CYCLE[state.theme] || 'system';
    },
    settingsImported(_state, { payload }) {
      return { ...initialSettings, ...payload };
    },
    settingsReset() {
      return initialSettings;
    },
  },
});

export const { settingChanged, themeCycled, settingsImported, settingsReset } = settingsSlice.actions;
export default settingsSlice.reducer;
