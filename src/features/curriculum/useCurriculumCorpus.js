import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { guideRequested, loadAllRequested } from './curriculumSlice';
import { selectBulkStatus } from './selectors';

/** Load the full lesson corpus only on screens that need cross-curriculum data. */
export function useCurriculumCorpus(enabled = true) {
  const dispatch = useDispatch();
  const status = useSelector(selectBulkStatus);

  useEffect(() => {
    if (enabled && status === 'idle') dispatch(loadAllRequested());
  }, [dispatch, enabled, status]);

  return status;
}

/** Load a focused subset of lessons for filters and review queues. */
export function useCurriculumGuides(ids = []) {
  const dispatch = useDispatch();
  const status = useSelector((state) => state.curriculum.status);
  const idsKey = ids.join('\0');

  useEffect(() => {
    for (const id of idsKey ? idsKey.split('\0') : []) {
      if (status[id] === undefined) dispatch(guideRequested(id));
    }
  }, [dispatch, idsKey, status]);

  return ids.some((id) => status[id] === 'loading');
}
