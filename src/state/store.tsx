import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { loadState, mergeStates, saveState } from '../lib/storage';
import {
  applyGrade,
  applyQuizAnswer,
  deleteOwnInsight,
  dismissIdea,
  markIdeaRead,
  markStoryRead,
  moveStashedIdea,
  publishInsight,
  recordDilemma,
  recordExam,
  resetProgress,
  stashIdea,
  unstashIdea,
  updateSettings,
  type DilemmaRunInput,
  type ExamInput,
  type PublishInsightInput,
} from './actions';
import type { PersistedState, Quality, QuizItem, Settings } from '../types';

interface StoreValue {
  state: PersistedState;
  /** False when localStorage is unavailable or full (private mode, quota). */
  persistenceOk: boolean;
  gradeCard: (cardId: string, eraId: string, quality: Quality) => void;
  gradeQuiz: (topicId: string, item: QuizItem, correct: boolean) => void;
  patchSettings: (patch: Partial<Settings>) => void;
  replaceState: (next: PersistedState) => void;
  mergeState: (incoming: PersistedState) => void;
  reset: () => void;
  /* Ideas feed */
  markIdeaRead: (insightId: string) => void;
  stashIdea: (insightId: string, collection?: string) => void;
  unstashIdea: (insightId: string) => void;
  moveStashedIdea: (insightId: string, collection: string) => void;
  dismissIdea: (insightId: string) => void;
  publishInsight: (input: PublishInsightInput) => void;
  deleteOwnInsight: (id: string) => void;
  /* Daily story */
  markStoryRead: (storyId: string) => void;
  /* Dilemmas */
  recordDilemma: (input: DilemmaRunInput) => void;
  /* Practice exams */
  recordExam: (input: ExamInput) => void;
}

const StoreContext = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PersistedState>(() => loadState());
  const [persistenceOk, setPersistenceOk] = useState(true);
  const skipSave = useRef(true);

  useEffect(() => {
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    setPersistenceOk(saveState(state));
  }, [state]);

  // Keep multiple tabs of the app in sync.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== null && !event.key.includes('history-lab')) return;
      setState(loadState());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const gradeCard = useCallback((cardId: string, eraId: string, quality: Quality) => {
    setState((current) => applyGrade(current, cardId, eraId, quality));
  }, []);

  const gradeQuiz = useCallback((topicId: string, item: QuizItem, correct: boolean) => {
    setState((current) => applyQuizAnswer(current, topicId, item, correct));
  }, []);

  const patchSettings = useCallback((patch: Partial<Settings>) => {
    setState((current) => updateSettings(current, patch));
  }, []);

  const replaceState = useCallback((next: PersistedState) => setState(next), []);

  const mergeState = useCallback((incoming: PersistedState) => {
    setState((current) => mergeStates(current, incoming));
  }, []);

  const reset = useCallback(() => setState((current) => resetProgress(current)), []);

  const markIdeaReadFn = useCallback((insightId: string) => {
    setState((current) => markIdeaRead(current, insightId));
  }, []);

  const stashIdeaFn = useCallback((insightId: string, collection?: string) => {
    setState((current) => stashIdea(current, insightId, collection));
  }, []);

  const unstashIdeaFn = useCallback((insightId: string) => {
    setState((current) => unstashIdea(current, insightId));
  }, []);

  const moveStashedIdeaFn = useCallback((insightId: string, collection: string) => {
    setState((current) => moveStashedIdea(current, insightId, collection));
  }, []);

  const dismissIdeaFn = useCallback((insightId: string) => {
    setState((current) => dismissIdea(current, insightId));
  }, []);

  const publishInsightFn = useCallback((input: PublishInsightInput) => {
    setState((current) => publishInsight(current, input));
  }, []);

  const deleteOwnInsightFn = useCallback((id: string) => {
    setState((current) => deleteOwnInsight(current, id));
  }, []);

  const markStoryReadFn = useCallback((storyId: string) => {
    setState((current) => markStoryRead(current, storyId));
  }, []);

  const recordDilemmaFn = useCallback((input: DilemmaRunInput) => {
    setState((current) => recordDilemma(current, input));
  }, []);

  const recordExamFn = useCallback((input: ExamInput) => {
    setState((current) => recordExam(current, input));
  }, []);

  const value = useMemo<StoreValue>(
    () => ({
      state,
      persistenceOk,
      gradeCard,
      gradeQuiz,
      patchSettings,
      replaceState,
      mergeState,
      reset,
      markIdeaRead: markIdeaReadFn,
      stashIdea: stashIdeaFn,
      unstashIdea: unstashIdeaFn,
      moveStashedIdea: moveStashedIdeaFn,
      dismissIdea: dismissIdeaFn,
      publishInsight: publishInsightFn,
      deleteOwnInsight: deleteOwnInsightFn,
      markStoryRead: markStoryReadFn,
      recordDilemma: recordDilemmaFn,
      recordExam: recordExamFn,
    }),
    [
      state,
      persistenceOk,
      gradeCard,
      gradeQuiz,
      patchSettings,
      replaceState,
      mergeState,
      reset,
      markIdeaReadFn,
      stashIdeaFn,
      unstashIdeaFn,
      moveStashedIdeaFn,
      dismissIdeaFn,
      publishInsightFn,
      deleteOwnInsightFn,
      markStoryReadFn,
      recordDilemmaFn,
      recordExamFn,
    ],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const context = useContext(StoreContext);
  if (!context) throw new Error('useStore must be used inside <StoreProvider>');
  return context;
}
