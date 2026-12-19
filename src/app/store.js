import { configureStore } from '@reduxjs/toolkit';
import createSagaMiddleware from 'redux-saga';
import curriculum from '../features/curriculum/curriculumSlice';
import progress, { initialProgress } from '../features/progress/progressSlice';
import settings, { initialSettings } from '../features/settings/settingsSlice';
import quiz from '../features/quiz/quizSlice';
import ui from '../features/ui/uiSlice';
import { loadPersisted } from '../services/storage';
import rootSaga from './rootSaga';

export function makeStore() {
  const persisted = loadPersisted() || {};
  const sagaMiddleware = createSagaMiddleware();
  const store = configureStore({
    reducer: { curriculum, progress, settings, quiz, ui },
    preloadedState: {
      progress: { ...initialProgress, ...persisted.progress },
      settings: { ...initialSettings, ...persisted.settings },
    },
    middleware: (getDefault) => getDefault({
      thunk: false,
      serializableCheck: false,
      immutableCheck: process.env.NODE_ENV !== 'production'
    }).concat(sagaMiddleware),
    devTools: process.env.NODE_ENV !== 'production',
  });
  sagaMiddleware.run(rootSaga);
  return store;
}
