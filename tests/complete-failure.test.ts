import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { completeFailureCopy } from '../src/shared/complete-failure.ts';

describe('complete failure copy', () => {
  it('names the wipe guard and offers a retry', () => {
    const copy = completeFailureCopy({
      code: 'wipe-guard',
      message: 'Your saved data was just deleted.',
    });
    assert.match(copy.text, /saved data was just deleted/);
    assert.match(copy.text, /Wait a minute, then retry/);
    assert.equal(copy.retry, true);
  });

  it('treats a closed chamber as practice only without a retry', () => {
    const copy = completeFailureCopy({
      code: 'not-eligible',
      message: 'This day is closed for new results.',
    });
    assert.match(copy.text, /practice only/);
    assert.equal(copy.retry, false);
  });

  it('surfaces the server reason for a rejected route', () => {
    const copy = completeFailureCopy({
      code: 'invalid',
      message: 'the route does not fuse',
    });
    assert.match(copy.text, /the route does not fuse/);
    assert.equal(copy.retry, false);
  });

  it('asks a signed-out player to sign in', () => {
    const copy = completeFailureCopy({
      code: 'unauthenticated',
      message: 'Sign in to record a result.',
    });
    assert.match(copy.text, /sign in/i);
    assert.equal(copy.signIn, true);
  });

  it('keeps a network failure retryable', () => {
    const copy = completeFailureCopy({
      code: 'offline',
      message: 'Network unavailable.',
    });
    assert.match(copy.text, /could not be reached/);
    assert.equal(copy.retry, true);
  });

  it('falls back to a retryable explanation for unknown codes', () => {
    const copy = completeFailureCopy({
      code: 'unavailable',
      message: 'Could not record the result.',
    });
    assert.match(copy.text, /did not record the result/);
    assert.equal(copy.retry, true);
  });
});
