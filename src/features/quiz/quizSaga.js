import { eventChannel } from 'redux-saga';
import { call, put, race, select, take, takeLatest } from 'redux-saga/effects';
import { selectAllQuiz } from '../curriculum/selectors';
import { loadAllSucceeded } from '../curriculum/curriculumSlice';
import { quizRecorded } from '../progress/progressSlice';
import { quizFailed, quizFinished, quizRequested, quizReset, quizScore, quizStarted, ticked } from './quizSlice';

export function shuffle(list, rand = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Shuffle options too so the correct answer is not always in the same slot. */
export function buildQuestions(pool, { count, levels }, rand = Math.random) {
  const filtered = levels?.length ? pool.filter((q) => levels.includes(q.moduleLevel)) : pool;
  return shuffle(filtered, rand)
    .slice(0, count)
    .map((q) => {
      const order = shuffle(q.options.map((_, i) => i), rand);
      return { ...q, options: order.map((i) => q.options[i]), answer: order.indexOf(q.answer) };
    });
}

const secondsChannel = () =>
  eventChannel((emit) => {
    const id = setInterval(() => emit('tick'), 1000);
    return () => clearInterval(id);
  });

function* runTimer() {
  const chan = yield call(secondsChannel);
  try {
    while (true) {
      yield take(chan);
      yield put(ticked());
      const remaining = yield select((s) => s.quiz.remaining);
      if (remaining <= 0) {
        yield put(quizFinished());
        return;
      }
    }
  } finally {
    // Runs on normal exit and when the race cancels the timer.
    chan.close();
  }
}

function* startQuiz({ payload: config }) {
  // Wait for the background content load if the quiz is opened straight away.
  const bulk = yield select((s) => s.curriculum.bulk);
  if (bulk !== 'ready') yield take(loadAllSucceeded.type);

  const pool = yield select(selectAllQuiz);
  const questions = buildQuestions(pool, config);
  if (!questions.length) {
    yield put(quizFailed('No quiz questions available for this selection yet.'));
    return;
  }
  yield put(quizStarted({ questions, seconds: questions.length * config.secondsPerQuestion }));

  const { finished } = yield race({ timer: call(runTimer), finished: take(quizFinished.type), reset: take(quizReset.type) });
  const quiz = yield select((s) => s.quiz);
  if (finished || quiz.status === 'finished') {
    yield put(
      quizRecorded({
        at: new Date().toISOString(),
        score: quizScore(quiz),
        total: quiz.questions.length,
        seconds: quiz.total - quiz.remaining,
        levels: config.levels || [],
      }),
    );
  }
}

export default function* quizSaga() {
  yield takeLatest(quizRequested.type, startQuiz);
}
