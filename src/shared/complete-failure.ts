/** A rejected completion, carrying the server's code and message. */
export type CompleteFailure = {
  code: string;
  message: string;
};

export type CompleteFailureCopy = {
  text: string;
  retry: boolean;
  signIn: boolean;
};

/**
 * Maps every complete rejection the client can receive to player-facing copy.
 * Branches on the server's error code, never on its message text.
 */
export const completeFailureCopy = ({
  code,
  message,
}: CompleteFailure): CompleteFailureCopy => {
  switch (code) {
    case 'wipe-guard':
      return {
        text: 'Solved on this device — not saved: your saved data was just deleted. Wait a minute, then retry.',
        retry: true,
        signIn: false,
      };
    case 'not-eligible':
      return {
        text: 'Solved on this device — not saved: this chamber is closed for new results, so the result is practice only.',
        retry: false,
        signIn: false,
      };
    case 'invalid':
      return {
        text: `Solved on this device, but the server rejected this route (${message}). Nothing was saved.`,
        retry: false,
        signIn: false,
      };
    case 'conflict':
      return {
        text: 'Solved on this device, but another session already saved a result for this chamber. Reload to see it.',
        retry: false,
        signIn: false,
      };
    case 'unauthenticated':
      return {
        text: 'Solved on this device — sign in to save it and join today’s tally.',
        retry: false,
        signIn: true,
      };
    case 'rate-limited':
      return {
        text: 'Solved on this device — too many attempts just now. Retry in a moment.',
        retry: true,
        signIn: false,
      };
    case 'offline':
      return {
        text: 'Solved on this device, but the server could not be reached. Retry when you are back online.',
        retry: true,
        signIn: false,
      };
    default:
      return {
        text: 'Solved on this device — the server did not record the result. Retry saving.',
        retry: true,
        signIn: false,
      };
  }
};
