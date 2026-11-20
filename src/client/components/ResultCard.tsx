import { useEffect, useState } from 'react';
import { navigateTo, showLoginPrompt, showShareSheet, showToast } from '@devvit/web/client';
import type { CommunitySummary } from '../../shared/api';
import { countdownLabel, formatDateLabel } from '../../shared/daily';
import type { Puzzle } from '../../shared/puzzle';
import {
  completeFailureCopy,
  type CompleteFailure,
} from '../../shared/complete-failure';

export type ResultStatus = 'verified' | 'pending' | 'failed' | 'local';

type ResultCardProps = {
  puzzle: Puzzle;
  length: number;
  optimal: number;
  streak: number;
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
  onPractice: () => void;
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
        <span>
          {community.finishers}{' '}
          {community.finishers === 1 ? 'finisher' : 'finishers'}
        </span>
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
      {community.yourBest !== null && (
        <p className="community-you">Your best: {community.yourBest} moves.</p>
      )}
    </div>
  );
};

export const ResultCard = ({
  puzzle,
  length,
  optimal,
  streak,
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
  onPractice,
}: ResultCardProps) => {
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const countdown = useCountdown(resetAt);

  const isOptimal = length === optimal;
  const failureCopy = failure ? completeFailureCopy(failure) : null;
  const shareText = `Zygot Former · ${
    date ? formatDateLabel(date) : 'daily'
  }${dayNumber ? ` · Day ${dayNumber}` : ''} · formed in ${length} moves${
    isOptimal ? ' · shortest possible' : ''
  }${streak > 0 ? ` · ${streak}-day streak` : ''}${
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

  const statusLine = (() => {
    if (status === 'verified') return 'Result verified and saved.';
    if (status === 'pending') return 'Solving — saving the verified result…';
    if (status === 'failed')
      return (
        failureCopy?.text ??
        'Solved on this device — the server did not record the result. Retry saving.'
      );
    if (archive) return 'Archive chamber — this result is practice only.';
    if (preview)
      return 'Preview chamber — this post is not bound to a daily puzzle, so results are not saved.';
    if (!signedIn)
      return 'Solved on this device. Sign in to save it and join today’s tally.';
    return 'Solved on this device.';
  })();

  return (
    <section className="result" aria-labelledby="result-title">
      <p className="win-kicker">
        {puzzle.goal.kind === 'fusion' ? 'ZYGOTE FORMED' : 'CHAMBER CLEARED'}
      </p>
      <h2 id="result-title">Docked in {length} moves.</h2>
      <p className="result-stats">
        {isOptimal ? 'That is the shortest possible route. ' : `Shortest possible: ${optimal}. `}
        {hintsUsed > 0 ? `${hintsUsed} hint${hintsUsed === 1 ? '' : 's'} used.` : 'No hints.'}
      </p>
      <p className="result-status" data-tone={status}>
        {statusLine}
      </p>
      {status === 'failed' && (failureCopy?.retry ?? true) ? (
        <button className="secondary" onClick={onRetry}>
          Retry saving
        </button>
      ) : null}
      {(!signedIn && saveable) || (status === 'failed' && failureCopy?.signIn) ? (
        <button className="secondary" onClick={() => showLoginPrompt()}>
          Sign in to save
        </button>
      ) : null}

      {streak > 0 && status === 'verified' ? (
        <p className="streak">{streak}-day streak</p>
      ) : null}

      <Histogram community={community} />

      <div className="share-row">
        <button className="secondary" onClick={() => void share()}>
          Share result
        </button>
        <button className="secondary" onClick={() => void copy()}>
          {copyState === 'copied' ? 'Copied' : copyState === 'failed' ? 'Copy failed' : 'Copy text'}
        </button>
        {postUrl ? (
          <button className="secondary" onClick={() => navigateTo(postUrl)}>
            Discuss
          </button>
        ) : null}
      </div>
      <p className="share-text" aria-live="polite">
        {shareText}
      </p>

      <div className="result-actions">
        <button className="secondary" onClick={onRefine}>
          Try a shorter route
        </button>
        <button className="secondary" onClick={onPractice}>
          Practice chambers
        </button>
      </div>

      {countdown ? (
        <p className="countdown">Next chamber in {countdown}</p>
      ) : null}
    </section>
  );
};
