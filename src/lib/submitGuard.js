// Submit latch with an escape hatch.
//
// The bug this prevents: QuestionRunner latched `doneRef = true` BEFORE
// the async onComplete settled. If persistence hung or threw, Submit
// silently did nothing forever — no spinner, no error, no retry, and the
// student was trapped in a finished exam. This guard makes the states
// explicit: idle -> submitting -> done, and submitting -> idle on
// failure so the student can retry. Double-submits while in flight (or
// after success) are still impossible.
export function createSubmitGuard() {
  let state = 'idle'; // 'idle' | 'submitting' | 'done'
  return {
    get state() { return state; },
    get isSubmitting() { return state === 'submitting'; },
    get isDone() { return state === 'done'; },
    /** Claim the submit slot. Returns false if already submitting/done. */
    tryStart() {
      if (state !== 'idle') return false;
      state = 'submitting';
      return true;
    },
    /** Submit succeeded — latch permanently (no double-complete). */
    succeed() { state = 'done'; },
    /** Submit failed — release the latch so retry is possible. */
    fail() { if (state === 'submitting') state = 'idle'; },
    reset() { state = 'idle'; },
  };
}
