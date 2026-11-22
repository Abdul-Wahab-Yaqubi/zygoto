import './index.css';
import './fun.css';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { showLoginPrompt, showToast } from '@devvit/web/client';
import { Chamber } from './components/Chamber';
import { ZygoteMark } from './components/Characters';
import {
  ArchiveIcon,
  ArrowIcon,
  BackIcon,
  CloseIcon,
  HelpIcon,
  LessonsIcon,
} from './components/Icons';
import { ResultCard, type ResultStatus } from './components/ResultCard';
import { StreakWeek } from './components/StreakWeek';
import type { CompleteFailure } from '../shared/complete-failure';
import { formatDateLabel } from '../shared/daily';
import type { ArchiveEntry } from '../shared/api';
import {
  clearDraft,
  loadDraft,
  markTutorialSeen,
  saveDraft,
} from './lib/storage';
import {
  deleteMyData,
  fetchInit,
  fetchArchive,
  postAttemptStart,
  postComplete,
  postProgress,
} from './lib/requests';
import type { CompleteResponse, InitResponse, ProgressState } from '../shared/api';
import {
  contentRevision,
  type Direction,
  type Puzzle,
} from '../shared/puzzle';
import { solve } from '../shared/solver';
import { teachingPuzzles } from '../shared/teaching';

type Stage = 'tutorial' | 'daily' | 'archive';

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

const WinOverlay = ({
  puzzle,
  length,
  optimal,
  actionLabel,
  onAction,
}: {
  puzzle: Puzzle;
  length: number;
  optimal: number;
  actionLabel: string;
  onAction: () => void;
}) => (
  <div className="win" role="region" aria-label="Chamber complete">
    <p className="win-kicker">
      {puzzle.goal.kind === 'fusion' ? 'ZYGOTE FORMED' : 'THROUGH'}
    </p>
    <h2>{length} moves</h2>
    <p className="win-stats">Shortest possible: {optimal}</p>
    <button className="primary win-next" onClick={onAction}>
      {actionLabel} <ArrowIcon />
    </button>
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
            <CloseIcon />
          </button>
        </div>
        <h3 className="help-section-title">How to solve it</h3>
        <ol className="rule-list">
          <li>
            Move the <strong>head</strong> with arrow keys, WASD, swipe, or tap a neighboring cell. The body follows.
          </li>
          <li>
            Put the <strong>tail tip</strong> on a receptor to open the membrane of the same color.
          </li>
          <li>
            Plan ahead: the tail tip reaches each cell three moves after the head passes it.
          </li>
          <li>
            Enter the <strong>egg</strong> on the exact move the tail tip lands on the <strong>dock</strong>. Undo is free.
          </li>
        </ol>
        <h3 className="help-section-title">Know the pieces</h3>
        <div className="help-object-grid">
          <div className="help-object">
            <svg viewBox="0 0 48 48" className="help-object-art" aria-hidden="true">
              <ellipse cx="24" cy="24" rx="16" ry="14" fill="#fffaf7" stroke="#d997b2" strokeWidth="2" />
              <circle cx="19" cy="23" r="2" fill="#30203d" /><circle cx="29" cy="23" r="2" fill="#30203d" />
              <path d="M20 29q4 4 8 0" fill="none" stroke="#30203d" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <span><strong>Head</strong><small>Moves one cell at a time.</small></span>
          </div>
          <div className="help-object">
            <svg viewBox="0 0 48 48" className="help-object-art" aria-hidden="true">
              <path d="M12 24h25" stroke="#f6a9bd" strokeWidth="5" strokeLinecap="round" />
              <circle cx="13" cy="24" r="8" fill="#fffaf7" stroke="#d997b2" strokeWidth="2" />
              <circle cx="27" cy="24" r="5" fill="#ffc28f" /><circle cx="38" cy="24" r="3" fill="#ffc28f" />
            </svg>
            <span><strong>Body</strong><small>Follows the head’s path.</small></span>
          </div>
          <div className="help-object">
            <svg viewBox="0 0 48 48" className="help-object-art" aria-hidden="true">
              <circle cx="24" cy="24" r="18" fill="#ffd85e" opacity=".3" />
              <circle cx="24" cy="24" r="10" fill="#ffe27a" stroke="#dfa400" strokeWidth="2" />
              <circle cx="24" cy="24" r="4" fill="#fff8d6" />
            </svg>
            <span><strong>Tail tip</strong><small>Trails three moves behind and activates receptors.</small></span>
          </div>
          <div className="help-object">
            <svg viewBox="0 0 48 48" className="help-object-art" aria-hidden="true">
              <circle cx="24" cy="24" r="17" fill="none" stroke="#43a6ff" strokeWidth="4" strokeDasharray="2 5" />
              <circle cx="24" cy="24" r="3" fill="#43a6ff" />
            </svg>
            <span><strong>Receptor</strong><small>Dotted color ring; match it with the tail tip.</small></span>
          </div>
          <div className="help-object">
            <svg viewBox="0 0 48 48" className="help-object-art" aria-hidden="true">
              <path d="M24 7v34" stroke="#a97bff" strokeWidth="7" strokeLinecap="round" />
              <circle cx="24" cy="24" r="4" fill="#f8efff" stroke="#a97bff" strokeWidth="2" />
            </svg>
            <span><strong>Membrane</strong><small>Matching receptor color opens this gate.</small></span>
          </div>
          <div className="help-object">
            <svg viewBox="0 0 48 48" className="help-object-art" aria-hidden="true">
              <circle cx="24" cy="24" r="17" fill="#fff7fb" stroke="#e8b3c8" strokeWidth="2" />
              <circle cx="19" cy="22" r="2" fill="#30203d" /><circle cx="29" cy="22" r="2" fill="#30203d" />
              <path d="M20 29q4 3 8 0" fill="none" stroke="#30203d" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <span><strong>Egg</strong><small>Reach it as the tail tip lands on the dock.</small></span>
          </div>
          <div className="help-object">
            <svg viewBox="0 0 48 48" className="help-object-art" aria-hidden="true">
              <circle cx="24" cy="24" r="15" fill="#ffe9a8" stroke="#d79b00" strokeWidth="2" strokeDasharray="3 3" />
              <circle cx="24" cy="24" r="5" fill="#ffc861" stroke="#d79b00" strokeWidth="2" />
            </svg>
            <span><strong>Dock</strong><small>Tail tip must be here when the head enters the egg.</small></span>
          </div>
          <div className="help-object">
            <svg viewBox="0 0 48 48" className="help-object-art" aria-hidden="true">
              <rect x="7" y="7" width="34" height="34" rx="8" fill="#3a2550" />
            </svg>
            <span><strong>Wall</strong><small>Solid block; the head cannot pass through.</small></span>
          </div>
          <div className="help-object">
            <svg viewBox="0 0 48 48" className="help-object-art" aria-hidden="true">
              <rect x="6" y="6" width="36" height="36" rx="8" fill="#fffdf8" stroke="#ecdcea" strokeWidth="2" />
            </svg>
            <span><strong>Open cell</strong><small>Safe floor to plan your route through.</small></span>
          </div>
          <div className="help-object">
            <ZygoteMark className="help-object-art" />
            <span><strong>Zygote</strong><small>The formed cell shown after a successful dock.</small></span>
          </div>
        </div>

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

const Tutorial = ({
  onDone,
  onBack,
}: {
  onDone: () => void;
  onBack: () => void;
}) => {
  const [index, setIndex] = useState(0);
  const [solved, setSolved] = useState<number | null>(null);
  const puzzle = teachingPuzzles[index] ?? teachingPuzzles[0];
  const last = index === teachingPuzzles.length - 1;
  const optimal = useMemo(() => solve(puzzle).moves.length, [puzzle]);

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
      <button className="back-bar" onClick={onBack}>
        <BackIcon /> Back to today’s chamber
      </button>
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
            <WinOverlay
              puzzle={puzzle}
              length={solved}
              optimal={optimal}
              actionLabel={last ? 'Start the daily chamber' : 'Next lesson'}
              onAction={advance}
            />
          ) : null
        }
      />

      {solved === null ? (
        <div className="tutorial-actions">
          <span className="tutorial-note">
            Solve the chamber to continue. Hint and undo are always free.
          </span>
          <button className="skip" onClick={advance}>
            {last ? 'Skip the lessons' : 'Skip this lesson'}
          </button>
        </div>
      ) : null}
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
  const revision = init.puzzle ? contentRevision(init.puzzle) : 1;
  if (init.mode === 'preview' || !init.signedIn) {
    return loadDraft(draftDate ?? init.date, revision) ?? [];
  }
  return loadDraft(init.date, revision) ?? [];
};

const Daily = ({
  archiveDate,
  onArchive,
  onAuth,
}: {
  archiveDate: string | null;
  onArchive: () => void;
  onAuth: (signedIn: boolean) => void;
}) => {
  const requestDate = archiveDate ?? (() => {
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
  const [resultDismissed, setResultDismissed] = useState(false);
  const [finishedElapsedMs, setFinishedElapsedMs] = useState(0);
  const revisionRef = useRef(0);
  const savedRef = useRef('[]');
  const solvedMovesRef = useRef<readonly Direction[]>([]);
  const runStartedAtRef = useRef<number | null>(null);
  const startPromiseRef = useRef<Promise<void> | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void fetchInit(requestDate, controller.signal).then((result) => {
      if (result.kind === 'error') {
        if (result.message === 'aborted') return;
        setState({ kind: 'error', message: result.message });
        return;
      }
      const init = result.value;
      startPromiseRef.current = null;
      setState({ kind: 'ready', init });
      onAuth(init.signedIn);
      setCompletion({ kind: 'idle' });
      setConflict(null);
      setRefining(false);
      setResultDismissed(false);
      setFinishedElapsedMs(0);
      revisionRef.current = init.progress?.revision ?? 0;

      const moves = init.progress?.completed
        ? [...init.progress.moves]
        : initialMovesFor(init, requestDate);
      setInitialMoves(moves);
      setLiveMoves(moves);
      runStartedAtRef.current = moves.length > 0 ? performance.now() : null;
      if (moves.length > 0 && init.saveable && init.date && !init.progress?.completed) {
        startPromiseRef.current = postAttemptStart(init.date);
      }
      savedRef.current = JSON.stringify(moves);
      setSessionKey((key) => key + 1);
    });
    return () => controller.abort();
  }, [requestDate, onAuth]);

  const init = state.kind === 'ready' ? state.init : null;
  const puzzle = init?.puzzle ?? null;
  const optimal = useMemo(
    () => (puzzle ? solve(puzzle).moves.length : 0),
    [puzzle]
  );
  const completedFromServer =
    !refining && init?.progress?.completed === true;
  const displayLength =
    init?.progress?.best ?? init?.progress?.moves.length ?? 0;

  useEffect(() => {
    if (!init || !init.date) return;
    if (completion.kind !== 'idle' || completedFromServer) return;
    if (JSON.stringify(liveMoves) === savedRef.current) return;
    // The local draft is a convenience for every mode, including guests.
    saveDraft(
      init.date,
      liveMoves,
      init.puzzle ? contentRevision(init.puzzle) : 1
    );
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
    if (!startPromiseRef.current) {
      startPromiseRef.current = postAttemptStart(init.date);
    }
    await startPromiseRef.current;
    setCompletion({ kind: 'saving', length: moves.length });
    const result = await postComplete({ date: init.date, moves });
    if (result.kind === 'ok') {
      clearDraft(
        init.date,
        init.puzzle ? contentRevision(init.puzzle) : 1
      );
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
    const elapsed = runStartedAtRef.current === null
      ? 0
      : Math.max(0, Math.round(performance.now() - runStartedAtRef.current));
    setFinishedElapsedMs(elapsed);
    if (!init) return;
    if (!init.saveable) {
      const reason = init.mode === 'archive' ? 'archive' : init.mode === 'preview' ? 'preview' : 'guest';
      setCompletion({ kind: 'local', length: moves.length, reason });
      if (init.date) {
        clearDraft(
          init.date,
          init.puzzle ? contentRevision(init.puzzle) : 1
        );
      }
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
    runStartedAtRef.current = performance.now();
    startPromiseRef.current = null;
    setFinishedElapsedMs(0);
    setHintsUsed(0);
    setCompletion({ kind: 'idle' });
    setResultDismissed(false);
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
        <button className="secondary" onClick={onArchive}>
          <ArchiveIcon /> Browse the archive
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
      <section className="game-head">
        <div className="game-head-top">
          <div className="game-meta">
            <span className="game-day">
              DAY {current.dayNumber ?? '—'}
            </span>
            {current.mode !== 'daily' ? (
              <span className="game-mode">
                {current.mode === 'archive' ? 'Archive' : 'Preview'}
              </span>
            ) : null}
          </div>
          <div className="game-tools">
            <button className="link-button archive-trigger" onClick={onArchive}>
              <ArchiveIcon /> Archive
            </button>
          </div>
        </div>
        <StreakWeek
          today={date}
          streak={streak}
          completedToday={completedFromServer || resultVisible}
          animateToday={resultVisible}
          compact
        />
      </section>

      <h1 className="game-title">{currentPuzzle.title}</h1>
      {currentPuzzle.objective ? (
        <p className="objective">{currentPuzzle.objective}</p>
      ) : null}
      {saveState === 'error' ? (
        <p className="save-error" role="status">
          Progress is saved on this device only right now.
        </p>
      ) : null}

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
        onMovesChange={(moves) => {
          setLiveMoves(moves);
          if (moves.length > 0 && runStartedAtRef.current === null) {
            runStartedAtRef.current = performance.now();
          }
          if (moves.length > 0 && current.saveable && current.date && !startPromiseRef.current) {
            startPromiseRef.current = postAttemptStart(current.date);
          }
        }}
        onHintsUsed={setHintsUsed}
        onSolved={handleSolved}
      />

      {resultVisible && !resultDismissed ? (
        <div
          className="overlay result-overlay"
          onClick={(event) => {
            if (event.target === event.currentTarget) setResultDismissed(true);
          }}
        >
          <ResultCard
            puzzle={currentPuzzle}
            length={resultLength}
            elapsedMs={completion.kind === 'verified'
              ? completion.data.elapsedMs
              : completedFromServer
                ? current.progress?.elapsedMs ?? 0
                : finishedElapsedMs}
            optimal={optimal}
            streak={streak}
            flair={completion.kind === 'verified'
              ? completion.data.flair
              : completedFromServer
                ? current.progress?.flair ?? null
                : null}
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
            resetAt={current.mode === 'daily' ? current.resetAt : null}
            postUrl={current.postUrl}
            onRetry={() => void submitCompletion(solvedMovesRef.current)}
            onRefine={refine}
            onClose={() => setResultDismissed(true)}
          />
        </div>
      ) : null}

      {resultVisible && resultDismissed ? (
        <button
          className="pill pill-pink result-fab"
          onClick={() => setResultDismissed(false)}
        >
          See result
        </button>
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

    </>
  );
};

const Archive = ({
  onBack,
  onSelect,
}: {
  onBack: () => void;
  onSelect: (date: string) => void;
}) => {
  const [entries, setEntries] = useState<readonly ArchiveEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void fetchArchive().then((result) => {
      if (controller.signal.aborted) return;
      if (result.kind === 'ok') setEntries(result.archive.entries);
      else setError(result.message);
    });
    return () => controller.abort();
  }, []);

  return (
    <>
      <button className="back-bar" onClick={onBack}>
        <BackIcon /> Back to today’s chamber
      </button>
      <section className="lesson">
        <div className="lesson-meta">
          <span>PAST DAILY CHAMBERS</span>
          <span className="lesson-meta-lesson">PRACTICE ONLY · NO STREAK</span>
        </div>
        <h1>Daily archive</h1>
        <p className="objective">
          Replay earlier days and compare their difficulty. Archive runs do not
          change your daily result or streak.
        </p>
      </section>

      {error ? <p className="banner banner-warn">{error}</p> : null}

      {entries && entries.length > 0 ? (
        <ul className="archive-list">
          {entries.map((entry) => (
            <li key={entry.date}>
              <button className="archive-item" onClick={() => onSelect(entry.date)}>
                <span className="archive-day">Day {entry.dayNumber}</span>
                <span className="archive-name">
                  <strong>{entry.title}</strong>
                  <small>{formatDateLabel(entry.date)}</small>
                </span>
                <span className={`archive-difficulty is-${entry.difficulty}`}>
                  {entry.difficulty}
                </span>
                <ArrowIcon className="archive-arrow" />
              </button>
            </li>
          ))}
        </ul>
      ) : entries ? (
        <p className="state-card">No past chambers yet. Check back tomorrow.</p>
      ) : error ? null : (
        <p className="state-card">Loading the archive…</p>
      )}
    </>
  );
};

export const App = () => {
  // The chamber is the first thing on screen. The lessons stay one tap away and
  // the archive keeps released daily chambers available for replay.
  const [stage, setStage] = useState<Stage>('daily');
  const [helpOpen, setHelpOpen] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [archiveDate, setArchiveDate] = useState<string | null>(null);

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
      {stage === 'tutorial' ? (
        <Tutorial onDone={finishTutorial} onBack={() => setStage('daily')} />
      ) : null}
      {stage === 'daily' ? (
        <Daily
          archiveDate={archiveDate}
          onArchive={() => {
            setArchiveDate(null);
            setStage('archive');
          }}
          onAuth={setSignedIn}
        />
      ) : null}
      {stage === 'archive' ? (
        <Archive
          onBack={() => {
            setArchiveDate(null);
            setStage('daily');
          }}
          onSelect={(date) => {
            setArchiveDate(date);
            setStage('daily');
          }}
        />
      ) : null}

      {stage !== 'tutorial' && !helpOpen ? (
        <div className="game-shortcuts" aria-label="Game help shortcuts">
          <button
            type="button"
            className="shortcut-button shortcut-help"
            onClick={() => setHelpOpen(true)}
            aria-label="How to play"
            title="How to play"
          >
            <HelpIcon />
          </button>
          <button
            type="button"
            className="shortcut-button shortcut-lessons"
            onClick={() => setStage('tutorial')}
            aria-label="Lessons"
            title="Lessons"
          >
            <LessonsIcon />
          </button>
        </div>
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
