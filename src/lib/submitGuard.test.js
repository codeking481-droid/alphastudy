import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSubmitGuard } from './submitGuard.js';

test('guard: first submit claims, concurrent submit is refused', () => {
  const g = createSubmitGuard();
  assert.equal(g.tryStart(), true);
  assert.equal(g.isSubmitting, true);
  assert.equal(g.tryStart(), false);
});

test('guard: failure releases the latch so retry works', () => {
  const g = createSubmitGuard();
  assert.equal(g.tryStart(), true);
  g.fail();
  assert.equal(g.state, 'idle');
  assert.equal(g.tryStart(), true, 'retry after failure must be allowed');
});

test('guard: success latches permanently (no double-complete)', () => {
  const g = createSubmitGuard();
  g.tryStart();
  g.succeed();
  assert.equal(g.isDone, true);
  assert.equal(g.tryStart(), false);
  g.fail(); // a late failure must not unlatch a completed submit
  assert.equal(g.tryStart(), false);
});
