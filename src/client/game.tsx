import './index.css';
import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { showLoginPrompt, showToast } from '@devvit/web/client';
import { Chamber } from './components/Chamber';
import { ResultCard, type ResultStatus } from './components/ResultCard';
import type { CompleteFailure } from '../shared/complete-failure';
import {
  clearDraft,
  hasSeenTutorial,
  loadDraft,
  markTutorialSeen,
  saveDraft,
} from './lib/storage';
import {
  deleteMyData,
  fetchInit,
  fetchPractice,
  postComplete,
  postProgress,
} from './lib/requests';
import type {
  CompleteResponse,
  InitResponse,
  ProgressState,
} from '../shared/api';
import type { ContentPuzzle, Direction, Puzzle } from '../shared/puzzle';
import { solve } from '../shared/solver';
import { teachingPuzzles } from '../shared/teaching';
import { formatDateLabel } from '../shared/daily';

type Stage = 'tutorial' | 'daily' | 'practice';

type Completion =
  | { kind: 'idle' }
  | { kind: 'saving'; length: number }
  | { kind: 'verified'; length: number; data: CompleteResponse }
  | { kind: 'local'; length: number; reason: 'guest' | 'archive' | 'preview' }
  | { kind: 'failed'; length: number; failure: CompleteFailure };

type InitState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; init: InitResponse };

const TopBar = ({ tag }: { tag: string }) => (
  <header className="topbar">
    <span className="wordmark">
      <span className="brand-mark" aria-hidden="true">
        <i />
        <i />
      </span>
      zygot former<span className="wordmark-dot">.</span>
    </span>
    <span className="tag">{tag}</span>
  </header>
);

const WinOverlay = ({
  puzzle,
  length,
  optimal,
}: {
  puzzle: Puzzle;
  length: number;
  optimal: number;
}) => (
  <div className="win" role="region" aria-label="Chamber complete">
    <p className="win-kicker">
      {puzzle.goal.kind === 'fusion' ? 'ZYGOTE FORMED' : 'THROUGH'}
    </p>
    <h2>{length} moves</h2>
    <p className="win-stats">Shortest possible: {optimal}</p>
  </div>
);

const HelpOverlay = ({
  onClose,
  onReplayLessons,
  signedIn,
}: {
  onClose: () => void;
  onReplayLessons: () => void;
  signedIn: boolean;
}) => {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const removeData = async () => {
    if (!window.confirm('Delete your saved Zygot Former results and streak?')) {
      return;
    }
    const result = await deleteMyData();
    showToast(result ? 'Saved data deleted' : 'Delete failed — try again later');
  };

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="help-title">
      <div className="overlay-card">
        <div className="overlay-head">
          <h2 id="help-title">How to play</h2>
          <button ref={closeRef} className="icon-button" onClick={onClose} aria-label="Close help">
            ×
          </button>
        </div>
        <ol className="rule-list">
          <li>
            The <strong>head</strong> moves one cell per press; the three tail cells follow the path it leaves.
          </li>
          <li>
            Only the <strong>tail tip</strong> activates a receptor, and only while it is standing on it. A matching membrane then opens for the head.
          </li>
          <li>
            The tip arrives <strong>three moves late</strong>. Ask where the head must be when the tip finally reaches the receptor.
          </li>
          <li>
            Form the zygote by entering the egg on the move the tip lands on the dock. Undo and restart are free and unlimited.
          </li>
        </ol>
        <div className="overlay-actions">
          <button className="secondary" onClick={onReplayLessons}>
            Replay the three lessons
          </button>
          {signedIn ? (
            <button className="secondary" onClick={() => void removeData()}>
              Delete my saved data
            </button>
          ) : null}
          <button className="primary" onClick={onClose}>
            Back to the chamber
          </button>
        </div>
      </div>
    </div>
  );
};

const Tutorial = ({ onDone }: { onDone: () => void }) => {
  const [index, setIndex] = useState(0);
  const [solved, setSolved] = useState<number | null>(null);
  const puzzle = teachingPuzzles[index] ?? teachingPuzzles[0];
  const last = index === teachingPuzzles.length - 1;
  const optimal = solve(puzzle).moves.length;

  const advance = () => {
    if (last) {
      onDone();
      return;
    }
    setIndex((current) => Math.min(current + 1, teachingPuzzles.length - 1));
    setSolved(null);
  };

  return (
    <>
      <section className="lesson">
        <div className="lesson-meta">
          <span>
            LESSON {index + 1} / {teachingPuzzles.length}
          </span>
          <span className="lesson-meta-lesson">{puzzle.lesson}</span>
        </div>
        <h1>{puzzle.title}</h1>
        <p className="objective">{puzzle.objective}</p>
      </section>

      <Chamber
        key={puzzle.id}
        puzzle={puzzle}
        onSolved={(moves) => setSolved(moves.length)}
        overlay={
          solved !== null ? (
            <WinOverlay puzzle={puzzle} length={solved} optimal={optimal} />
          ) : null
        }
      />

      <div className="tutorial-actions">
        {solved !== null ? (
          <button className="primary" onClick={advance}>
            {last ? 'Start the daily chamber' : 'Next lesson'}{' '}
            <span aria-hidden="true">→</span>
          </button>
        ) : (
          <span className="tutorial-note">
            Solve the chamber to continue. Hint and undo are always free.
          </span>
        )}
        {!last ? (
          <button className="skip" onClick={advance}>
            Skip this lesson
          </button>
        ) : (
          <button className="skip" onClick={onDone}>
            Skip the lessons
          </button>
        )}
      </div>
    </>
  );
};

const initialMovesFor = (
  init: InitResponse,
  draftDate: string | null
): Direction[] => {
  const saved = init.progress?.moves ?? [];
  if (saved.length > 0) return [...saved];
  if (!init.date) return [];
  if (init.mode === 'preview' || !init.signedIn) {
    return loadDraft(draftDate ?? init.date) ?? [];
  }
  return loadDraft(init.date) ?? [];
};

const Daily = ({
  onHelp,
  onPractice,
  onAuth,
}: {
  onHelp: () => void;
  onPractice: () => void;
  onAuth: (signedIn: boolean) => void;
}) => {
  const requestDate = (() => {
    try {
      return new URLSearchParams(window.location.search).get('date');
    } catch {
      return null;
    }
  })();
  const [state, setState] = useState<InitState>({ kind: 'loading' });
  const [sessionKey, setSessionKey] = useState(0);
  const [initialMoves, setInitialMoves] = useState<readonly Direction[]>([]);
  const [liveMoves, setLiveMoves] = useState<readonly Direction[]>([]);
  const [completion, setCompletion] = useState<Completion>({ kind: 'idle' });
  const [conflict, setConflict] = useState<ProgressState | null>(null);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [hintsUsed, setHintsUsed] = useState(0);
  const [refining, setRefining] = useState(false);
  const revisionRef = useRef(0);
  const savedRef = useRef('[]');
  const solvedMovesRef = useRef<readonly Direction[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    void fetchInit(requestDate, controller.signal).then((result) => {
      if (result.kind === 'error') {
        if (result.message === 'aborted') return;
        setState({ kind: 'error', message: result.message });
        return;
      }
      const init = result.value;
      setState({ kind: 'ready', init });
      onAuth(init.signedIn);
      setCompletion({ kind: 'idle' });
      setConflict(null);
      setRefining(false);
      revisionRef.current = init.progress?.revision ?? 0;

      const moves = init.progress?.completed
        ? [...init.progress.moves]
        : initialMovesFor(init, requestDate);
      setInitialMoves(moves);
      setLiveMoves(moves);
      savedRef.current = JSON.stringify(moves);
      setSessionKey((key) => key + 1);
    });
    return () => controller.abort();
  }, [requestDate, onAuth]);

  const init = state.kind === 'ready' ? state.init : null;
  const puzzle = init?.puzzle ?? null;
  const optimal = puzzle ? solve(puzzle).moves.length : 0;
  const completedFromServer =
    !refining && init?.progress?.completed === true;
  const displayLength =
    init?.progress?.best ?? init?.progress?.moves.length ?? 0;

  useEffect(() => {
    if (!init || !init.date) return;
    if (completion.kind !== 'idle' || completedFromServer) return;
    if (JSON.stringify(liveMoves) === savedRef.current) return;
    // The local draft is a convenience for every mode, including guests.
    saveDraft(init.date, liveMoves);
    if (!init.saveable) return;
    const date = init.date;
    const moves = liveMoves;
    const timer = window.setTimeout(() => {
      setSaveState('saving');
      void postProgress({
        date,
        moves,
        revision: revisionRef.current,
      }).then((result) => {
        if (result.kind === 'ok') {
          revisionRef.current = result.value.revision;
          savedRef.current = JSON.stringify(moves);
          setSaveState('saved');
          return;
        }
        if (result.kind === 'conflict') {
          setConflict(result.saved);
          setSaveState('idle');
          return;
        }
        setSaveState('error');
      });
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [liveMoves, init, completion.kind, completedFromServer]);

  const submitCompletion = async (moves: readonly Direction[]) => {
    if (!init || !init.saveable || !init.date) return;
    setCompletion({ kind: 'saving', length: moves.length });
    const result = await postComplete({ date: init.date, moves });
    if (result.kind === 'ok') {
      clearDraft(init.date);
      setCompletion({ kind: 'verified', length: result.value.length, data: result.value });
      return;
    }
    setCompletion({
      kind: 'failed',
      length: moves.length,
      failure: { code: result.code, message: result.message },
    });
  };

  const handleSolved = (moves: readonly Direction[]) => {
    solvedMovesRef.current = moves;
    if (!init) return;
    if (!init.saveable) {
      const reason = init.mode === 'archive' ? 'archive' : init.mode === 'preview' ? 'preview' : 'guest';
      setCompletion({ kind: 'local', length: moves.length, reason });
      if (init.date) clearDraft(init.date);
      return;
    }
    void submitCompletion(moves);
  };

  const loadSaved = () => {
    if (!conflict || !init) return;
    revisionRef.current = conflict.revision;
    savedRef.current = JSON.stringify(conflict.moves);
    setInitialMoves(conflict.moves);
    setLiveMoves(conflict.moves);
    setConflict(null);
    setSaveState('idle');
    setHintsUsed(0);
    setSessionKey((key) => key + 1);
    showToast('Loaded the saved route');
  };

  const refine = () => {
    if (!init) return;
    setRefining(true);
    setHintsUsed(0);
    setCompletion({ kind: 'idle' });
    setInitialMoves([]);
    setLiveMoves([]);
    savedRef.current = '[]';
    setSessionKey((key) => key + 1);
  };

  if (state.kind === 'loading') {
    return (
      <section className="state-card" aria-live="polite">
        <p className="eyebrow">LOADING CHAMBER</p>
        <p>Preparing today’s board…</p>
      </section>
    );
  }

  if (state.kind === 'error') {
    return (
      <section className="state-card" role="alert">
        <p className="eyebrow">CHAMBER UNAVAILABLE</p>
        <p>{state.message}</p>
        <button className="secondary" onClick={() => window.location.reload()}>
          Try again
        </button>
      </section>
    );
  }

  if (state.init.status === 'unavailable' || !state.init.puzzle) {
    return (
      <section className="state-card" role="status">
        <p className="eyebrow">NO CHAMBER TODAY</p>
        <p>
          The daily calendar has no approved chamber for this date yet. Nothing
          was generated in its place.
        </p>
        <button className="secondary" onClick={onPractice}>
          Practice chambers
        </button>
      </section>
    );
  }

  const current = state.init;
  const currentPuzzle = current.puzzle;
  if (!currentPuzzle) {
    return null;
  }
  const date = current.date;
  const resultLength =
    completion.kind === 'verified' || completion.kind === 'failed' || completion.kind === 'local'
      ? completion.length
      : completion.kind === 'saving'
        ? completion.length
        : completedFromServer
          ? displayLength
          : 0;
  const resultVisible =
    completion.kind !== 'idle' || (completedFromServer && resultLength > 0);
  const status: ResultStatus =
    completion.kind === 'verified'
      ? 'verified'
      : completion.kind === 'failed'
        ? 'failed'
        : completion.kind === 'saving'
          ? 'pending'
          : completedFromServer
            ? 'verified'
            : 'local';
  const community =
    completion.kind === 'verified' ? completion.data.community : current.community;
  const streak =
    completion.kind === 'verified' ? completion.data.streak : current.streak;

  return (
    <>
      <section className="lesson">
        <div className="lesson-meta">
          <span>
            {date ? formatDateLabel(date) : 'DAILY'}
            {current.dayNumber ? ` · DAY ${current.dayNumber}` : ''}
          </span>
          <span className="lesson-meta-lesson">
            {current.mode === 'archive'
              ? 'ARCHIVE'
              : current.mode === 'preview'
                ? 'PREVIEW'
                : 'DAILY CHAMBER'}
          </span>
        </div>
        <h1>{currentPuzzle.title}</h1>
        <p className="objective">{currentPuzzle.objective}</p>
        <p className="lesson-tools">
          <button className="link-button" onClick={onHelp}>
            How to play
          </button>
          <span className="lesson-tools-sep">·</span>
          <button className="link-button" onClick={onPractice}>
            Practice chambers
          </button>
          <span className="lesson-tools-sep">·</span>
          <span className="save-indicator" aria-live="polite">
            {saveState === 'saving'
              ? 'Saving…'
              : saveState === 'saved'
                ? 'Saved'
                : saveState === 'error'
                  ? 'Save failed'
                  : !current.signedIn
                    ? 'Playing as guest'
                    : current.mode === 'archive'
                      ? 'Practice only'
                      : current.mode === 'preview'
                        ? 'Preview'
                        : 'Undo anytime'}
          </span>
        </p>
      </section>

      {current.mode === 'preview' ? (
        <p className="banner" role="status">
          Open this game from its daily post to save a result. This post is not
          bound to a daily chamber, so this run is a non-scoring preview.
        </p>
      ) : null}
      {current.mode === 'archive' ? (
        <p className="banner" role="status">
          Archive chamber. Results here are practice only and do not change
          today’s streak or tally.
        </p>
      ) : null}
      {conflict ? (
        <p className="banner banner-warn" role="status">
          Another tab saved a different route.{' '}
          <button className="link-button" onClick={loadSaved}>
            Load the saved route
          </button>
        </p>
      ) : null}

      <Chamber
        key={sessionKey}
        puzzle={currentPuzzle}
        initialMoves={initialMoves}
        suppressSolved={completedFromServer}
        locked={completedFromServer || resultVisible}
        allowHint={false}
        showOptimal={false}
        onMovesChange={setLiveMoves}
        onHintsUsed={setHintsUsed}
        onSolved={handleSolved}
        overlay={
          resultVisible ? (
            <WinOverlay
              puzzle={currentPuzzle}
              length={resultLength}
              optimal={optimal}
            />
          ) : null
        }
      />

      {resultVisible ? (
        <ResultCard
          puzzle={currentPuzzle}
          length={resultLength}
          optimal={optimal}
          streak={streak}
          hintsUsed={hintsUsed}
          community={community}
          status={status}
          failure={completion.kind === 'failed' ? completion.failure : null}
          signedIn={current.signedIn}
          saveable={current.mode === 'daily'}
          archive={current.mode === 'archive'}
          preview={current.mode === 'preview'}
          date={date}
          dayNumber={current.dayNumber}
          resetAt={
            current.mode === 'daily' ? current.resetAt : null
          }
          postUrl={current.postUrl}
          onRetry={() => void submitCompletion(solvedMovesRef.current)}
          onRefine={refine}
          onPractice={onPractice}
        />
      ) : null}

      {!current.signedIn && current.mode === 'daily' ? (
        <p className="guest-note">
          Playing as a guest. You can finish the chamber, but only signed-in
          results are saved.{' '}
          <button className="link-button" onClick={() => showLoginPrompt()}>
            Sign in
          </button>
        </p>
      ) : null}

      <footer className="footer">
        <span>ZYGOT FORMER · RULES v1</span>
        <span>NO TIMER · NO LIVES · UNDO ANYTIME</span>
      </footer>
    </>
  );
};

const Practice = ({
  onBack,
  onHelp,
}: {
  onBack: () => void;
  onHelp: () => void;
}) => {
  const [boards, setBoards] = useState<readonly ContentPuzzle[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [solved, setSolved] = useState<number | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void fetchPractice().then((result) => {
      if (controller.signal.aborted) return;
      if (result.kind === 'ok') setBoards(result.boards);
      else setError(result.message);
    });
    return () => controller.abort();
  }, []);

  const puzzle = selected !== null ? boards?.[selected] ?? null : null;

  if (puzzle) {
    const optimal = solve(puzzle).moves.length;
    return (
      <>
        <section className="lesson">
          <div className="lesson-meta">
            <span>PRACTICE</span>
            <span className="lesson-meta-lesson">
              {boards && selected !== null ? `${selected + 1} / ${boards.length}` : ''}
            </span>
          </div>
          <h1>{puzzle.title}</h1>
          <p className="objective">{puzzle.objective}</p>
        </section>
        <Chamber
          key={puzzle.id}
          puzzle={puzzle}
          onSolved={(moves) => setSolved(moves.length)}
          overlay={
            solved !== null ? (
              <WinOverlay puzzle={puzzle} length={solved} optimal={optimal} />
            ) : null
          }
        />
        <div className="tutorial-actions">
          {solved !== null ? (
            <>
              <p className="practice-result">
                Formed in {solved} moves. Practice results are never saved.
              </p>
              <button className="primary" onClick={() => { setSelected(null); setSolved(null); }}>
                Another chamber
              </button>
            </>
          ) : null}
          <button className="skip" onClick={onBack}>
            Back to today’s chamber
          </button>
        </div>
        <button className="link-button practice-help" onClick={onHelp}>
          How to play
        </button>
      </>
    );
  }

  return (
    <>
      <section className="lesson">
        <div className="lesson-meta">
          <span>PRACTICE</span>
          <span className="lesson-meta-lesson">NO SCORE · NO STREAK</span>
        </div>
        <h1>Practice chambers</h1>
        <p className="objective">
          Four extra chambers. Each one isolates a single membrane, so you can
          practise the tip timing without a long route. They never affect the
          daily calendar.
        </p>
      </section>

      {error ? <p className="banner banner-warn">{error}</p> : null}

      {boards ? (
        <ul className="practice-list">
          {boards.map((board, index) => (
            <li key={board.id}>
              <button
                className="practice-item"
                onClick={() => {
                  setSelected(index);
                  setSolved(null);
                }}
              >
                <span>{board.title}</span>
                <span className="practice-difficulty">
                  {board.difficulty} · {solve(board).moves.length} shortest
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="state-card">Loading practice chambers…</p>
      )}

      <button className="skip" onClick={onBack}>
        Back to today’s chamber
      </button>
    </>
  );
};

export const App = () => {
  const [stage, setStage] = useState<Stage>(() =>
    hasSeenTutorial() ? 'daily' : 'tutorial'
  );
  const [helpOpen, setHelpOpen] = useState(false);
  const [signedIn, setSignedIn] = useState(false);

  const finishTutorial = () => {
    markTutorialSeen();
    setStage('daily');
  };

  const replayTutorial = () => {
    markTutorialSeen();
    setStage('tutorial');
    setHelpOpen(false);
  };

  const closeHelp = () => setHelpOpen(false);

  return (
    <main className="page">
      <TopBar
        tag={
          stage === 'tutorial'
            ? 'THREE LESSONS'
            : stage === 'practice'
              ? 'PRACTICE'
              : 'DAILY CHAMBER'
        }
      />
      {stage === 'tutorial' ? <Tutorial onDone={finishTutorial} /> : null}
      {stage === 'daily' ? (
        <Daily
          onHelp={() => setHelpOpen(true)}
          onPractice={() => setStage('practice')}
          onAuth={setSignedIn}
        />
      ) : null}
      {stage === 'practice' ? (
        <Practice onBack={() => setStage('daily')} onHelp={() => setHelpOpen(true)} />
      ) : null}

      {helpOpen ? (
        <HelpOverlay
          onClose={closeHelp}
          onReplayLessons={replayTutorial}
          signedIn={signedIn}
        />
      ) : null}
    </main>
  );
};

createRoot(document.getElementById('root')!).render(<App />);
