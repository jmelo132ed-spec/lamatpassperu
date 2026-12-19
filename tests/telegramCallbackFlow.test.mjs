import assert from 'node:assert/strict';
import test from 'node:test';

import { prepareTelegramCallback } from '../src/services/telegramCallbackFlow.ts';

function deferred() {
  let resolve;
  const promise = new Promise((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

test('starts independent Telegram operations in parallel', async () => {
  const answer = deferred();
  const strip = deferred();
  const restore = deferred();
  const started = [];

  const preparation = prepareTelegramCallback({
    stateKnown: false,
    answerCallback: () => {
      started.push('answer');
      return answer.promise;
    },
    stripKeyboard: () => {
      started.push('strip');
      return strip.promise;
    },
    restoreState: () => {
      started.push('restore');
      return restore.promise;
    },
  });

  await Promise.resolve();
  assert.deepEqual(started, ['answer', 'strip', 'restore']);

  answer.resolve({ answered: true });
  strip.resolve({ stripped: true });
  restore.resolve({ callbackId: 'callback-1' });

  assert.deepEqual(await preparation, {
    answerResult: { answered: true },
    stripResult: { stripped: true },
    restoredState: { callbackId: 'callback-1' },
  });
});

test('skips the Telegram state lookup when Render already has the session', async () => {
  let restoreCalls = 0;

  const preparation = await prepareTelegramCallback({
    stateKnown: true,
    answerCallback: async () => ({ answered: true }),
    stripKeyboard: async () => ({ stripped: true }),
    restoreState: async () => {
      restoreCalls += 1;
      return { callbackId: 'should-not-load' };
    },
  });

  assert.equal(restoreCalls, 0);
  assert.equal(preparation.restoredState, undefined);
});

test('finishes near the slowest operation instead of their combined duration', async () => {
  const delayMs = 100;
  const delayed = () => new Promise((resolve) => setTimeout(resolve, delayMs));
  const startedAt = performance.now();

  await prepareTelegramCallback({
    stateKnown: false,
    answerCallback: delayed,
    stripKeyboard: delayed,
    restoreState: async () => {
      await delayed();
      return { callbackId: 'callback-2' };
    },
  });

  const elapsedMs = performance.now() - startedAt;
  assert.ok(elapsedMs < delayMs * 2, `expected parallel completion, received ${elapsedMs.toFixed(1)}ms`);
});
