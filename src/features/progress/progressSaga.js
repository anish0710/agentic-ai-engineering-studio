import { debounce, put, select, takeEvery } from 'redux-saga/effects';
import { savePersisted } from '../../services/storage';
import { dateKey } from '../../utils/date';
import { activityRecorded, STUDY_ACTIONS } from './progressSlice';

function* recordActivity(action) {
  // Un-completing a guide or un-checking a topic is not study activity.
  if (action.type === 'progress/toggleComplete') {
    const done = yield select((s) => s.progress.completed[action.payload]);
    if (!done) return;
  }
  if (action.type === 'progress/toggleTopic') {
    const checked = yield select((s) => s.progress.topics[action.payload]);
    if (!checked) return;
  }
  yield put(activityRecorded({ day: dateKey() }));
}

function* persist() {
  const { progress, settings } = yield select();
  savePersisted({ progress, settings });
}

const isPersisted = (action) => action.type.startsWith('progress/') || action.type.startsWith('settings/');

export default function* progressSaga() {
  yield takeEvery(STUDY_ACTIONS, recordActivity);
  yield debounce(300, isPersisted, persist);
}
