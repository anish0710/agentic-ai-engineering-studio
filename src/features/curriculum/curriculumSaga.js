import { all, call, put, select, takeEvery, takeLeading } from 'redux-saga/effects';
import { availableGuideIds, fetchGuide, fetchProject } from '../../services/contentApi';
import {
  guideLoaded,
  guidesLoaded,
  guideRequested,
  loadAllRequested,
  loadAllSucceeded,
  loadFailed,
  projectLoaded,
  projectRequested,
} from './curriculumSlice';

const BATCH = 24;

function* loadGuide({ payload: id }) {
  const existing = yield select((s) => s.curriculum.guides[id]);
  if (existing) return;
  try {
    const guide = yield call(fetchGuide, id);
    yield put(guideLoaded({ id, guide }));
  } catch (e) {
    console.error(`Failed to load guide ${id}`, e);
    yield put(loadFailed({ id }));
  }
}

function* loadProject({ payload: key }) {
  const existing = yield select((s) => s.curriculum.projects[key]);
  if (existing) return;
  try {
    const project = yield call(fetchProject, key);
    yield put(projectLoaded({ key, project }));
  } catch (e) {
    console.error(`Failed to load project ${key}`, e);
    yield put(loadFailed({ id: key }));
  }
}

function* fetchGuideSafely(id) {
  try {
    return { id, guide: yield call(fetchGuide, id) };
  } catch (error) {
    return { id, guide: null, error };
  }
}

// Load the shared lesson bank only when a feature needs cross-curriculum data.
// Batch updates avoid one Redux notification per lesson and keep navigation responsive.
function* loadAll() {
  const state = yield select((s) => ({ bulk: s.curriculum.bulk, guides: s.curriculum.guides }));
  if (state.bulk === 'ready') return;

  const pending = availableGuideIds.filter((id) => !state.guides[id]);
  for (let i = 0; i < pending.length; i += BATCH) {
    const results = yield all(pending.slice(i, i + BATCH).map((id) => call(fetchGuideSafely, id)));
    for (const result of results) {
      if (result.error) console.error(`Failed to load guide ${result.id}`, result.error);
    }
    yield put(guidesLoaded(results));
  }
  yield put(loadAllSucceeded());
}

export default function* curriculumSaga() {
  yield takeEvery(guideRequested.type, loadGuide);
  yield takeEvery(projectRequested.type, loadProject);
  yield takeLeading(loadAllRequested.type, loadAll);
}
