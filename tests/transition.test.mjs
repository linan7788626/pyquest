import test from 'node:test';
import assert from 'node:assert/strict';
import {
  wipeTransition, transitionRunning, transitionPhase,
  currentTransitionId, cancelTransition,
} from '../src/ui/wipe.js';

const mockDoc = () => {
  const el = { style: {}, offsetWidth: 1 };
  globalThis.document = { getElementById: () => el };
  return el;
};

test('busy requests do not execute and lock is restored after completion', async () => {
  mockDoc();
  let calls = 0;
  assert.equal(wipeTransition(() => calls++, { closeMs: 0, openMs: 0 }), true);
  assert.equal(wipeTransition(() => calls++), false);
  await new Promise((r) => setTimeout(r, 70));
  assert.equal(calls, 1);
  assert.equal(transitionRunning(), false);
  assert.equal(transitionPhase(), 'idle');
  assert.equal(currentTransitionId(), 0);
});

test('synchronous callbacks always release lock even on error', () => {
  globalThis.document = { getElementById: () => null };
  let cancelled = false;
  assert.throws(
    () => wipeTransition(() => { throw Error('fixture'); }, { onCancel: () => { cancelled = true; } }),
    /fixture/,
  );
  assert.equal(transitionRunning(), false);
  assert.equal(cancelled, true);
});

test('async mid error runs unified cancel cleanup, skips onFinish, and allows next transition', async () => {
  const el = mockDoc();
  const events = [];
  const origError = console.error;
  console.error = () => {};
  try {
    assert.equal(wipeTransition(() => { throw new Error('boom'); }, {
      closeMs: 0, openMs: 20,
      onError: (e) => events.push(`error:${e.message}`),
      onCancel: () => events.push('cancel'),
      onFinish: () => events.push('finish'),
    }), true);
    await new Promise((r) => setTimeout(r, 80));
  } finally {
    console.error = origError;
  }
  assert.deepEqual(events, ['error:boom', 'cancel']);
  assert.equal(transitionRunning(), false);
  assert.equal(el.style.clipPath, 'circle(0% at 50% 50%)');
  // Next transition succeeds cleanly
  let ran = false;
  assert.equal(wipeTransition(() => { ran = true; }, { closeMs: 0, openMs: 0 }), true);
  await new Promise((r) => setTimeout(r, 70));
  assert.equal(ran, true);
  assert.equal(transitionRunning(), false);
});

test('cancelling a closing transition by ID prevents stale mid/onFinish and ignores wrong IDs', async () => {
  mockDoc();
  let midCalls = 0;
  let finishCalls = 0;
  let cancelCalls = 0;
  assert.equal(wipeTransition(() => { midCalls++; }, {
    closeMs: 40, openMs: 20,
    onFinish: () => { finishCalls++; },
    onCancel: () => { cancelCalls++; },
  }), true);
  const firstId = currentTransitionId();
  assert.ok(firstId > 0);
  assert.equal(transitionPhase(), 'closing');
  assert.equal(cancelTransition(firstId + 999), false); // wrong ID ignored
  assert.equal(transitionRunning(), true);
  assert.equal(cancelTransition(firstId), true);
  assert.equal(transitionRunning(), false);
  assert.equal(cancelCalls, 1);

  // Immediately start a newer transition (same-scene re-entry)
  let secondRan = false;
  assert.equal(wipeTransition(() => { secondRan = true; }, { closeMs: 0, openMs: 0 }), true);
  assert.ok(currentTransitionId() > firstId);
  await new Promise((r) => setTimeout(r, 120));
  assert.equal(midCalls, 0);
  assert.equal(finishCalls, 0);
  assert.equal(secondRan, true);
  assert.equal(transitionRunning(), false);
});
