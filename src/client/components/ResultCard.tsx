import { useEffect, useState } from 'react';
import { navigateTo, showLoginPrompt, showShareSheet, showToast } from '@devvit/web/client';
import type { CommunitySummary, LeaderboardEntry } from '../../shared/api';
import { fetchLeaderboard } from '../lib/requests';
import { countdownLabel } from '../../shared/daily';
import type { Puzzle } from '../../shared/puzzle';
import {
  completeFailureCopy,
  type CompleteFailure,
} from '../../shared/complete-failure';
import {
  ChevronIcon,
  ChampionIcon,
  CloseIcon,
  CopyIcon,
  CommentIcon,
  LeaderboardIcon,
  FlairIcon,
  RetryIcon,
  ShareIcon,
} from './Icons';
import { StreakWeek } from './StreakWeek';

export type ResultStatus = 'verified' | 'pending' | 'failed' | 'local';

type ResultCardProps = {
  puzzle: Puzzle;
  length: number;
  elapsedMs: number;
  optimal: number;
  streak: number;
  flair: string | null;
  hintsUsed: number;
  community: CommunitySummary | null;
  status: ResultStatus;
  failure: CompleteFailure | null;
  signedIn: boolean;
  saveable: boolean;
  archive: boolean;
  preview: boolean;
  date: string | null;
  dayNumber: number | null;
  resetAt: string | null;
  postUrl: string | null;
  onRetry: () => void;
  onRefine: () => void;
  onClose: () => void;
};

const STALE_TIME_LIMIT_MS = 60 * 60 * 1000;
const hasStaleTime = (elapsedMs: number): boolean => elapsedMs > STALE_TIME_LIMIT_MS;

const formatTime = (elapsedMs: number): string => {
  if (hasStaleTime(elapsedMs)) return 'Time unavailable';
  const totalSeconds = Math.floor(Math.max(0, elapsedMs) / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes} min ${seconds} sec`;
};

const countdownFor = (resetAt: string | null): string | null => {
  if (!resetAt) return null;
  const target = new Date(resetAt);
  if (Number.isNaN(target.getTime())) return null;
  return countdownLabel(target, new Date());
};

const useCountdown = (resetAt: string | null): string | null => {
  const [label, setLabel] = useState(() => countdownFor(resetAt));
  useEffect(() => {
    const timer = window.setInterval(() => {
      setLabel(countdownFor(resetAt));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resetAt]);
  return label;
};

const Histogram = ({ community }: { community: CommunitySummary | null }) => {
  if (!community || community.buckets.length === 0) {
    return (
      <p className="community-empty">
        No one has logged a route for this chamber yet. Yours can be first.
      </p>
    );
  }
  const max = Math.max(...community.buckets.map((bucket) => bucket.count));
  return (
    <div className="community">
      <div className="community-head">
        <span>Route lengths today</span>
      </div>
      <ul className="histogram" aria-label="Anonymous route length distribution">
        {community.buckets.map((bucket) => (
          <li key={bucket.length} className="histogram-row">
            <span className="histogram-label">{bucket.length}</span>
            <span
              className="histogram-bar"
              style={{
                width: `${Math.max(4, Math.round((bucket.count / max) * 100))}%`,
              }}
              aria-hidden="true"
            />
            <span className="histogram-count">{bucket.count}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};

const RouteBars = ({
  length,
  best,
  optimal,
}: {
  length: number;
  best: number;
  optimal: number;
}) => {
  const scale = Math.max(length, best, optimal, 1);
  const optimalAt = Math.round((optimal / scale) * 100);
  return (
    <div className="route-bars" aria-label={`Your route ${length} moves, best ${best}, shortest ${optimal}`}>
      <div className="route-row">
        <span className="route-label">Best</span>
        <span className="route-track">
          <span
            className="route-fill route-fill-best"
            style={{ width: `${Math.max(4, Math.round((best / scale) * 100))}%` }}
          />
        </span>
        <span className="route-value">{best}</span>
      </div>
      <div className="route-row">
        <span className="route-label">You</span>
        <span className="route-track">
          <span
            className="route-fill route-fill-you"
            style={{ width: `${Math.max(4, Math.round((length / scale) * 100))}%` }}
          />
          {length > optimal ? (
            <span className="route-optimal-mark" style={{ left: `${optimalAt}%` }} />
          ) : null}
        </span>
        <span className="route-value">{length}</span>
      </div>
      <p className="route-caption">
        Shortest route: {optimal} moves
        {length === optimal ? ' · you found it' : ''}
      </p>
    </div>
  );
};

export const ResultCard = ({
  puzzle,
  length,
  elapsedMs,
  optimal,
  streak,
  flair,
  hintsUsed,
  community,
  status,
  failure,
  signedIn,
  saveable,
  archive,
  preview,
  date,
  dayNumber,
  resetAt,
  postUrl,
  onRetry,
  onRefine,
  onClose,
}: ResultCardProps) => {
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [leaderboard, setLeaderboard] = useState<{
    entries: readonly LeaderboardEntry[];
    yourEntry: LeaderboardEntry | null;
  } | null>(null);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const countdown = useCountdown(resetAt);

  // "Best" is the shortest route for the chamber, so a longer personal run
  // visibly overruns it instead of matching its own best.
  const best = optimal;
  const staleTime = hasStaleTime(elapsedMs);
  const failureCopy = failure ? completeFailureCopy(failure) : null;
  const shareText = `Zygot Former · ${
    dayNumber ? `Day ${dayNumber}` : 'daily'
  } · formed in ${length} moves${
    length === optimal ? ' · shortest possible' : ''
  }${staleTime ? '' : ` · ${formatTime(elapsedMs)}`}${streak > 0 ? ` · ${streak}-day streak` : ''}${
    archive ? ' · archive' : ''
  }`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopyState('copied');
      showToast('Result copied');
    } catch {
      setCopyState('failed');
      showToast('Copy failed — select the text instead');
    }
    window.setTimeout(() => setCopyState('idle'), 2500);
  };

  const share = async () => {
    try {
      await showShareSheet({ title: 'Zygot Former', text: shareText, data: shareText });
    } catch {
      await copy();
    }
  };

  const openLeaderboard = async () => {
    setLeaderboardOpen(true);
    if (!date || leaderboard) return;
    setLeaderboardLoading(true);
    setLeaderboard(await fetchLeaderboard(date));
    setLeaderboardLoading(false);
  };

  const comment = async () => {
    if (!postUrl) return;
    try {
      await navigator.clipboard.writeText(shareText);
      showToast('Score copied');
    } catch {
      showToast('Copy failed');
    }
    navigateTo(postUrl);
  };

  const note = (() => {
    if (status === 'pending') return 'Saving the verified result…';
    if (status === 'failed') {
      return (
        failureCopy?.text ??
        'Solved on this device — the server did not record the result.'
      );
    }
    if (archive) return 'Archive chamber — this run is practice only.';
    if (preview) return 'Preview — this post is not bound to a daily chamber.';
    if (!signedIn) return 'Solved here. Sign in to save it and join the tally.';
    return null;
  })();

  return (
    <>
    <section
      className="result-sheet"
      aria-labelledby="result-title"
      role="dialog"
      aria-modal={!leaderboardOpen}
      aria-hidden={leaderboardOpen}
    >
      <button
        className="sheet-close icon-button"
        onClick={onClose}
        aria-label="Close the result and look at the board"
      >
        <CloseIcon />
      </button>

      <p className="result-kicker" id="result-title">
        {puzzle.goal.kind === 'fusion' ? 'ZYGOT FORMED' : 'CHAMBER CLEARED'}
      </p>

      <StreakWeek
        today={date}
        streak={streak}
        completedToday
        className="result-week"
      />

      <p className="result-moves">
        <strong>{length}</strong> moves
        {dayNumber ? <span className="result-day"> · Day {dayNumber}</span> : null}
        <span className="result-time"> · {formatTime(elapsedMs)}</span>
      </p>
      {staleTime ? (
        <p className="result-time-note">
          This saved time came from an earlier session. Try a different route to record a fresh time.
        </p>
      ) : null}
      {flair ? <p className="earned-flair"><FlairIcon /> {flair} flair earned</p> : null}

      <RouteBars length={length} best={best} optimal={optimal} />

      {note ? <p className="result-note">{note}</p> : null}
      {status === 'failed' && (failureCopy?.retry ?? true) ? (
        <button className="pill pill-grape result-retry" onClick={onRetry}>
          <RetryIcon /> Retry saving
        </button>
      ) : null}
      {(!signedIn && saveable) || (status === 'failed' && failureCopy?.signIn) ? (
        <button className="pill pill-grape result-retry" onClick={() => showLoginPrompt()}>
          Sign in to save
        </button>
      ) : null}

      <div className="result-primary-actions">
        <button className="pill pill-grape" onClick={() => void openLeaderboard()}>
          <LeaderboardIcon /> Leaderboard
        </button>
        <button
          className={`pill pill-grape see-details${detailsOpen ? ' is-open' : ''}`}
          onClick={() => setDetailsOpen((open) => !open)}
          aria-expanded={detailsOpen}
        >
          {detailsOpen ? 'Hide details' : 'Show details'}
          <ChevronIcon className="see-details-chevron" />
        </button>
      </div>

      {detailsOpen ? (
        <div className="result-details">
          <div className="result-details-head">
            <span>
              {hintsUsed > 0
                ? `${hintsUsed} hint${hintsUsed === 1 ? '' : 's'} used`
                : 'No hints used'}
            </span>
            <span>{length === optimal ? 'Shortest route' : `${length - optimal} over shortest`}</span>
          </div>

          <div className="share-row">
            <button
              className="pill pill-grape pill-small icon-only-action"
              onClick={() => void share()}
              aria-label="Share result"
              title="Share result"
            >
              <ShareIcon />
            </button>
            <button
              className="pill pill-grape pill-small icon-only-action"
              onClick={() => void copy()}
              aria-label={copyState === 'copied' ? 'Result copied' : copyState === 'failed' ? 'Copy failed' : 'Copy result'}
              title={copyState === 'copied' ? 'Copied' : copyState === 'failed' ? 'Copy failed' : 'Copy result'}
            >
              <CopyIcon />
            </button>
            {postUrl ? (
              <button className="pill pill-grape pill-small" onClick={() => void comment()}>
                <CommentIcon /> Comment score
              </button>
            ) : null}
          </div>
          <div className="result-actions">
            <button className="pill pill-pink pill-small" onClick={onRefine}>
              <RetryIcon /> Try a different route
            </button>
            {countdown ? (
              <span className="countdown">Next chamber in {countdown}</span>
            ) : null}
          </div>

          <Histogram community={community} />
        </div>
      ) : null}
    </section>
      {leaderboardOpen ? (
        <div
          className="overlay leaderboard-overlay"
          onClick={(event) => {
            if (event.target === event.currentTarget) setLeaderboardOpen(false);
          }}
        >
          <section className="leaderboard-window" role="dialog" aria-modal="true" aria-labelledby="leaderboard-title">
            <button
              className="sheet-close icon-button"
              onClick={() => setLeaderboardOpen(false)}
              aria-label="Close leaderboard"
            >
              <CloseIcon />
            </button>
            <h2 id="leaderboard-title">Daily leaderboard</h2>
            <div className="leaderboard-your-score">
              <span>Your score</span>
              <strong>
                {leaderboard?.yourEntry ? `#${leaderboard.yourEntry.rank} · ` : ''}
                {leaderboard?.yourEntry?.moves ?? length} moves ·{' '}
                {formatTime(leaderboard?.yourEntry?.elapsedMs ?? elapsedMs)}
              </strong>
            </div>
            {leaderboardLoading ? <p className="leaderboard-state">Loading scores…</p> : null}
            {!leaderboardLoading && leaderboard?.entries.length === 0 ? (
              <p className="leaderboard-state">
                {leaderboard.yourEntry
                  ? 'Your score is on the board.'
                  : status === 'verified'
                    ? 'Your score is shown above.'
                    : 'Sign in to add a verified score.'}
              </p>
            ) : null}
            {leaderboard && leaderboard.entries.length > 0 ? (
              <ol className="leaderboard-list">
                {leaderboard.entries.map((entry) => (
                  <li key={`${entry.rank}-${entry.username}`}>
                    <span className="leaderboard-rank">
                      {entry.rank}
                      {entry.rank === 1 ? <ChampionIcon className="leaderboard-crown" /> : null}
                    </span>
                    <span className="leaderboard-name">
                      u/{entry.username}
                      {entry.flair ? <> · <FlairIcon /> {entry.flair}</> : null}
                    </span>
                    <span className="leaderboard-score">
                      {entry.moves} moves · {formatTime(entry.elapsedMs)}
                    </span>
                  </li>
                ))}
              </ol>
            ) : null}
          </section>
        </div>
      ) : null}
    </>
  );
};
