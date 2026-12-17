import { all, fork } from 'redux-saga/effects';
import curriculumSaga from '../features/curriculum/curriculumSaga';
import progressSaga from '../features/progress/progressSaga';
import quizSaga from '../features/quiz/quizSaga';

export default function* rootSaga() {
  yield all([fork(curriculumSaga), fork(progressSaga), fork(quizSaga)]);
}
