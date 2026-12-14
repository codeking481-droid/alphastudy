// Tests for src/lib/game.js (pure finishable-game logic).
//
// Dual-runner: this repo's suite runs on node:test (`npm test`), and
// the game contract also asks for vitest. Assertions use node:assert
// (works under both); only the `test` registrar is picked dynamically.
import assert from 'node:assert/strict';
import {
  GATE_PASS_PCT,
  GAME_PROFILE_KEY,
  HOURS_OPTIONS,
  JAMB_COMBOS,
  ONBOARDING_LEVELS,
  WAEC_SUBJECT_CHOICES,
  WAEC_SUBJECT_LABELS,
  certificateData,
  clearGameProfile,
  diagnosticLevel,
  findCurrentNode,
  focusAreas,
  formatProgressPct,
  gateKey,
  nodeState,
  orderShortFirst,
  topicNodeRows,
  gateResult,
  gradeForScore,
  loadGameProfile,
  normalizeGameProfile,
  overallProgress,
  pathWeeks,
  saveGameProfile,
} from './game.js';
import { buildJourney } from './journey.js';
import { WAEC_SUBJECTS } from './curriculum.js';

let test;
try {
  ({ test } = await import('vitest'));
} catch {
  ({ test } = await import('node:test'));
}

// ------------------------------------------------------------------ gate

test('gate: pass mark is 70 and the boundary is honest', () => {
  assert.equal(GATE_PASS_PCT, 70);
  assert.deepEqual(gateResult({ correct: 7, total: 10 }), {
    correct: 7, total: 10, pct: 70, passed: true,
    relearnRequired: false, passPct: 70,
  });
  const fail = gateResult({ correct: 6, total: 10 });
  assert.equal(fail.pct, 60);
  assert.equal(fail.passed, false);
  assert.equal(fail.relearnRequired, true);
});

test('gate: 69.5% displays as 70% but does not pass', () => {
  const r = gateResult({ correct: 139, total: 200 });
  assert.equal(r.pct, 70);
  assert.equal(r.passed, false);
  assert.equal(r.relearnRequired, true);
  assert.equal(gateResult({ correct: 140, total: 200 }).passed, true);
});

test('gate: empty/invalid attempts never pass, counts are clamped', () => {
  assert.equal(gateResult({ correct: 0, total: 0 }).passed, false);
  assert.equal(gateResult({}).relearnRequired, true);
  assert.equal(gateResult().pct, 0);
  const over = gateResult({ correct: 15, total: 10 });
  assert.equal(over.correct, 10);
  assert.equal(over.pct, 100);
  assert.equal(gateResult({ correct: -3, total: 10 }).pct, 0);
});

// ---------------------------------------------------------------- grades

test('gradeForScore: full WAEC banding at every boundary', () => {
  const cases = [
    [100, 'A1', 'Excellent'], [75, 'A1', 'Excellent'],
    [74, 'B2', 'Very Good'], [70, 'B2', 'Very Good'],
    [69, 'B3', 'Good'], [65, 'B3', 'Good'],
    [64, 'C4', 'Credit'], [60, 'C4', 'Credit'],
    [59, 'C5', 'Credit'], [55, 'C5', 'Credit'],
    [54, 'C6', 'Credit'], [50, 'C6', 'Credit'],
    [49, 'D7', 'Pass'], [45, 'D7', 'Pass'],
    [44, 'E8', 'Pass'], [40, 'E8', 'Pass'],
    [39, 'F9', 'Fail'], [0, 'F9', 'Fail'],
  ];
  for (const [pct, grade, remark] of cases) {
    assert.deepEqual(gradeForScore(pct), { grade, remark }, `pct=${pct}`);
  }
});

test('gradeForScore: raw value judged, input clamped, junk is F9', () => {
  assert.equal(gradeForScore(74.9).grade, 'B2');
  assert.equal(gradeForScore(150).grade, 'A1');
  assert.equal(gradeForScore(-10).grade, 'F9');
  assert.equal(gradeForScore(NaN).grade, 'F9');
  assert.equal(gradeForScore(undefined).grade, 'F9');
  assert.equal(gradeForScore('80').grade, 'A1');
});

// -------------------------------------------------------------- progress

const journey = (total, proficient) => ({
  totals: { total, started: total, proficient, mastered: 0 },
  topics: [],
});

test('overallProgress: weighted by nodes, not averaged percentages', () => {
  // 10/10 in a small subject + 0/90 in a big one is 10%, not 50%.
  assert.deepEqual(overallProgress([journey(10, 10), journey(90, 0)]), {
    pct0to100: 10, pctExact: 10, completedTopics: 10, totalTopics: 100,
  });
  assert.deepEqual(overallProgress([journey(40, 30), journey(60, 30)]), {
    pct0to100: 60, pctExact: 60, completedTopics: 60, totalTopics: 100,
  });
});

test('overallProgress: empty is 0% (never a fake 100%)', () => {
  const zero = { pct0to100: 0, pctExact: 0, completedTopics: 0, totalTopics: 0 };
  assert.deepEqual(overallProgress([]), zero);
  assert.deepEqual(overallProgress(), zero);
  assert.deepEqual(overallProgress(null), zero);
  assert.deepEqual(overallProgress([null, undefined, {}]), zero);
});

test('overallProgress: accepts a subject map and a single journey', () => {
  assert.equal(overallProgress({ Biology: journey(50, 25) }).pct0to100, 50);
  assert.equal(overallProgress(journey(50, 50)).pct0to100, 100);
});

test('overallProgress: falls back to counting node states', () => {
  const j = {
    topics: [{
      nodes: [
        { state: 'mastered' }, { state: 'proficient' },
        { state: 'in_progress' }, { state: 'locked' },
      ],
    }],
  };
  assert.deepEqual(overallProgress([j]), {
    pct0to100: 50, pctExact: 50, completedTopics: 2, totalTopics: 4,
  });
});

test('overallProgress: real buildJourney output, untouched is 0%', () => {
  const bio = buildJourney([], { exam: 'WAEC', subject: 'Biology' });
  const eng = buildJourney([], { exam: 'WAEC', subject: 'Use of English' });
  const p = overallProgress([bio, eng]);
  assert.equal(p.pct0to100, 0);
  assert.equal(p.completedTopics, 0);
  assert.equal(p.totalTopics, bio.totals.total + eng.totals.total);
  assert.ok(p.totalTopics > 100);
});

test('overallProgress: first gate pass is exact, never a rounded 0%', () => {
  // 1 node of the 570-node WAEC path: pct0to100 rounds to 0 (kept for
  // back-compat) but pctExact carries the real first win.
  const p = overallProgress([journey(570, 1)]);
  assert.equal(p.pct0to100, 0);
  assert.ok(Math.abs(p.pctExact - 100 / 570) < 1e-9);
  assert.equal(formatProgressPct(p.pctExact), '0.2');
});

test('formatProgressPct: one decimal only when small and nonzero', () => {
  assert.equal(formatProgressPct(0), '0');
  assert.equal(formatProgressPct(0.4), '0.4');
  assert.equal(formatProgressPct(9.96), '10');
  assert.equal(formatProgressPct(10), '10');
  assert.equal(formatProgressPct(37.4), '37');
  assert.equal(formatProgressPct(99.6), '100');
  assert.equal(formatProgressPct(150), '100');
  assert.equal(formatProgressPct(NaN), '0');
});

// ------------------------------------------------------------- pathWeeks

test('pathWeeks: range scales with topics and hours', () => {
  // Nodes are subtopics: blended ~10–15 min/node (see game.js), so
  // 100 nodes at 10 h/week is ~17–25 study hours -> 2–3 weeks.
  const r = pathWeeks(100, 10);
  assert.equal(r.minWeeks, 2);
  assert.equal(r.maxWeeks, 3);
  assert.equal(r.min, r.minWeeks);
  assert.equal(r.max, r.maxWeeks);
  assert.match(r.label, /2–3 weeks/);
  // More hours -> fewer weeks; more topics -> more weeks.
  assert.ok(pathWeeks(100, 20).maxWeeks < r.maxWeeks);
  assert.ok(pathWeeks(200, 10).minWeeks > r.minWeeks);
  assert.ok(pathWeeks(50, 10).maxWeeks <= r.maxWeeks);
});

test('pathWeeks: real WAEC/JAMB node counts give sane weeks at 6 h/week', () => {
  // Real totals (buildJourney, 2026-12-14): WAEC 8 subjects = 570
  // nodes, JAMB 4 subjects = 302. QA bug was 72–143 / 38–76 weeks.
  const waec = pathWeeks(570, 6);
  assert.equal(waec.minWeeks, 16);
  assert.equal(waec.maxWeeks, 24);
  const jamb = pathWeeks(302, 6);
  assert.equal(jamb.minWeeks, 9);
  assert.equal(jamb.maxWeeks, 13);
});

test('pathWeeks: zero topics, invalid hours, minimum one week', () => {
  assert.equal(pathWeeks(0, 10).minWeeks, 0);
  assert.equal(pathWeeks(0, 10).maxWeeks, 0);
  assert.equal(pathWeeks(-5, 10).maxWeeks, 0);
  // Invalid hours fall back to 6 h/week instead of Infinity/NaN.
  for (const bad of [0, -3, NaN, undefined, 'x']) {
    const r = pathWeeks(60, bad);
    assert.ok(Number.isFinite(r.minWeeks) && r.minWeeks >= 1, `hours=${bad}`);
    assert.ok(r.maxWeeks >= r.minWeeks);
  }
  assert.equal(pathWeeks(60, 0).minWeeks, pathWeeks(60, 6).minWeeks);
  assert.equal(pathWeeks(1, 100).minWeeks, 1);
});

// ------------------------------------------------------------ diagnostic

test('diagnosticLevel: bands at every boundary', () => {
  const cases = [
    [0, 'Beginner'], [29, 'Beginner'],
    [30, 'Developing'], [49, 'Developing'],
    [50, 'Intermediate'], [69, 'Intermediate'],
    [70, 'Advanced'], [84, 'Advanced'],
    [85, 'Elite'], [100, 'Elite'],
  ];
  for (const [pct, label] of cases) {
    assert.deepEqual(diagnosticLevel(pct), { label, pct }, `pct=${pct}`);
  }
  assert.equal(diagnosticLevel(150).pct, 100);
  assert.equal(diagnosticLevel(-5).label, 'Beginner');
  assert.equal(diagnosticLevel(NaN).label, 'Beginner');
});

test('focusAreas: weakest first with gap labels, all input shapes', () => {
  const expected = [
    { subject: 'Physics', pct: 20, gapLabel: 'Critical gap' },
    { subject: 'Chemistry', pct: 45, gapLabel: 'Big gap' },
    { subject: 'Biology', pct: 60, gapLabel: 'Needs work' },
    { subject: 'Mathematics', pct: 80, gapLabel: 'Nearly there' },
    { subject: 'Use of English', pct: 90, gapLabel: 'Strong' },
  ];
  const byMap = {
    Mathematics: 80, Physics: 20, 'Use of English': 90, Chemistry: 45, Biology: 60,
  };
  assert.deepEqual(focusAreas(byMap), expected);
  assert.deepEqual(
    focusAreas(Object.entries(byMap).map(([subject, pct]) => ({ subject, pct }))),
    expected,
  );
  assert.deepEqual(
    focusAreas({ Physics: { pct: 20 }, Chemistry: { correct: 9, total: 20 } }),
    [expected[0], expected[1]],
  );
});

test('focusAreas: junk entries skipped, ties alphabetical, empty ok', () => {
  assert.deepEqual(focusAreas({}), []);
  assert.deepEqual(focusAreas(null), []);
  assert.deepEqual(focusAreas({ Physics: null, Chemistry: 'x', Biology: 50 }), [
    { subject: 'Biology', pct: 50, gapLabel: 'Needs work' },
  ]);
  const tied = focusAreas({ Physics: 50, Biology: 50 });
  assert.deepEqual(tied.map((r) => r.subject), ['Biology', 'Physics']);
});

// ------------------------------------------------------------ certificate

test('certificateData: rows carry grades, overall is the mean', () => {
  const cert = certificateData({
    name: '  Adaeze O. ',
    exam: 'WAEC',
    date: '2026-12-14',
    results: [
      { subject: 'Use of English', pct: 82 },
      { subject: 'Mathematics', pct: 74 },
      { subject: 'Biology', pct: 51 },
      { subject: 'Chemistry', pct: 38 },
    ],
  });
  assert.equal(cert.title, 'Alpha Study WAEC Certificate');
  assert.equal(cert.name, 'Adaeze O.');
  assert.equal(cert.exam, 'WAEC');
  assert.equal(cert.dateISO, '2026-12-14');
  assert.deepEqual(cert.rows.map((r) => [r.subject, r.pct, r.grade, r.remark]), [
    ['Use of English', 82, 'A1', 'Excellent'],
    ['Mathematics', 74, 'B2', 'Very Good'],
    ['Biology', 51, 'C6', 'Credit'],
    ['Chemistry', 38, 'F9', 'Fail'],
  ]);
  assert.equal(cert.overallPct, 61); // (82+74+51+38)/4 = 61.25
  assert.equal(cert.level100, false);
  assert.deepEqual(cert.grades, ['A1', 'B2', 'C6', 'F9']);
});

test('certificateData: level100 needs overall>=75 AND every subject>=50', () => {
  const mk = (pcts) => certificateData({
    exam: 'JAMB',
    results: pcts.map((pct, i) => ({ subject: `S${i}`, pct })),
  });
  assert.equal(mk([75, 75, 75, 75]).level100, true);
  assert.equal(mk([100, 100, 100, 50]).level100, true); // overall 88
  assert.equal(mk([100, 100, 100, 49]).level100, false); // weak subject
  assert.equal(mk([74, 74, 74, 74]).level100, false); // overall below 75
  assert.equal(mk([]).level100, false);
  assert.equal(mk([90]).level100, true);
});

test('certificateData: defaults, clamping, subjects alias', () => {
  const cert = certificateData({ results: [{ subject: 'Physics', pct: 130 }] });
  assert.equal(cert.name, 'Student');
  assert.equal(cert.exam, null);
  assert.equal(cert.title, 'Alpha Study Certificate');
  assert.match(cert.dateISO, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(cert.rows[0].pct, 100);
  assert.equal(cert.rows[0].grade, 'A1');

  const alias = certificateData({
    exam: 'JAMB', subjects: [{ subject: 'Biology', pct: 66 }],
  });
  assert.equal(alias.rows[0].grade, 'B3');
  assert.equal(alias.title, 'Alpha Study JAMB Certificate');

  const empty = certificateData();
  assert.deepEqual(empty.rows, []);
  assert.equal(empty.overallPct, 0);
  assert.equal(empty.level100, false);
});

// -------------------------------------------------------------- constants

test('constants: onboarding levels and hours options are usable', () => {
  assert.ok(ONBOARDING_LEVELS.length >= 3);
  const ids = new Set();
  for (const level of ONBOARDING_LEVELS) {
    assert.ok(level.id && level.label && level.description);
    assert.equal(level.value, level.id);
    assert.ok(!ids.has(level.id));
    ids.add(level.id);
  }
  assert.ok(HOURS_OPTIONS.length >= 3);
  const hours = HOURS_OPTIONS.map((o) => o.hours);
  assert.deepEqual(hours, [...hours].sort((a, b) => a - b));
  for (const option of HOURS_OPTIONS) {
    assert.ok(option.hours > 0 && option.label);
    assert.equal(option.value, option.hours);
  }
});

test('constants: 9 WAEC choices extend curriculum WAEC_SUBJECTS', () => {
  assert.equal(WAEC_SUBJECT_CHOICES.length, 9);
  assert.equal(new Set(WAEC_SUBJECT_CHOICES).size, 9);
  for (const subject of WAEC_SUBJECTS) {
    assert.ok(WAEC_SUBJECT_CHOICES.includes(subject), subject);
  }
  for (const extra of ['Government', 'Geography', 'Agricultural Science']) {
    assert.ok(WAEC_SUBJECT_CHOICES.includes(extra), extra);
  }
  // Canonical name stored, WAEC display label shown.
  assert.equal(WAEC_SUBJECT_LABELS['Use of English'], 'English Language');
  assert.equal(WAEC_SUBJECT_LABELS.Mathematics, 'General Mathematics');
});

test('constants: JAMB combos are 4 subjects incl. Use of English', () => {
  assert.ok(JAMB_COMBOS.length >= 4);
  for (const combo of JAMB_COMBOS) {
    assert.ok(combo.id && combo.label);
    assert.equal(combo.subjects.length, 4, combo.id);
    assert.equal(combo.subjects[0], 'Use of English', combo.id);
    assert.equal(new Set(combo.subjects).size, 4, combo.id);
  }
});

// ---------------------------------------------------------------- storage

const fakeStorage = () => {
  const map = new Map();
  return {
    map,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
};

test('profile storage: save/load/clear round-trip under the contract key', () => {
  const store = fakeStorage();
  globalThis.localStorage = store;
  try {
    assert.equal(GAME_PROFILE_KEY, 'alpha-game-profile-v1');
    const fresh = loadGameProfile();
    assert.deepEqual(fresh, {
      onboarded: false, level: null, exam: null, hoursPerWeek: null,
      subjects: [], diagnostic: null, pathChosen: false, finalResult: null,
    });

    const saved = saveGameProfile({
      onboarded: true,
      level: 'zero',
      exam: 'WAEC',
      hoursPerWeek: 6,
      subjects: ['Use of English', 'Mathematics', 'Mathematics'],
      diagnostic: { pct: 34, bySubject: { Mathematics: 20 }, at: '2026-12-14T00:00:00.000Z' },
      pathChosen: true,
    });
    assert.deepEqual(saved.subjects, ['Use of English', 'Mathematics']); // deduped
    assert.ok(store.map.has('alpha-game-profile-v1'));
    assert.deepEqual(loadGameProfile(), saved);

    // Partial saves merge instead of wiping earlier fields.
    const merged = saveGameProfile({ finalResult: { overallPct: 81 } });
    assert.equal(merged.exam, 'WAEC');
    assert.equal(merged.finalResult.overallPct, 81);
    assert.deepEqual(loadGameProfile(), merged);

    const cleared = clearGameProfile();
    assert.equal(cleared.onboarded, false);
    assert.equal(store.map.has('alpha-game-profile-v1'), false);
    assert.equal(loadGameProfile().exam, null);
  } finally {
    delete globalThis.localStorage;
  }
});

test('profile storage: corrupt data and missing localStorage never throw', () => {
  const store = fakeStorage();
  store.map.set(GAME_PROFILE_KEY, '{not json');
  globalThis.localStorage = store;
  try {
    assert.equal(loadGameProfile().onboarded, false);
    // Junk field values are normalized away, not trusted.
    store.map.set(GAME_PROFILE_KEY, JSON.stringify({
      onboarded: 'yes', exam: 'NECO', hoursPerWeek: -2,
      subjects: 'Biology', diagnostic: 42, level: 7,
    }));
    const p = loadGameProfile();
    assert.equal(p.onboarded, false);
    assert.equal(p.exam, null);
    assert.equal(p.hoursPerWeek, null);
    assert.deepEqual(p.subjects, []);
    assert.equal(p.diagnostic, null);
    assert.equal(p.level, null);
  } finally {
    delete globalThis.localStorage;
  }
  // No localStorage at all (node / SSR): still safe.
  assert.equal(loadGameProfile().onboarded, false);
  assert.equal(saveGameProfile({ exam: 'JAMB' }).exam, 'JAMB');
  assert.equal(clearGameProfile().exam, null);
});

test('normalizeGameProfile: diagnostic pct clamped, shape complete', () => {
  const p = normalizeGameProfile({
    diagnostic: { pct: 140, bySubject: null, at: 123 },
    subjects: ['Biology', '', 42, 'Biology'],
  });
  assert.deepEqual(p.diagnostic, { pct: 100, bySubject: {}, at: null });
  assert.deepEqual(p.subjects, ['Biology']);
  assert.deepEqual(Object.keys(p).sort(), [
    'diagnostic', 'exam', 'finalResult', 'hoursPerWeek',
    'level', 'onboarded', 'pathChosen', 'subjects',
  ]);
});

// ------------------------------------------------------- current node

test('findCurrentNode: Continue matches SubtopicList "Now" after a gate pass', () => {
  // QA scenario: Sentence construction gate passed (overlay only —
  // journey still locks Word classes on its prerequisite and marks a
  // later Vocabulary node available). Continue must point at Word
  // classes, the actual "Now", not skip to Vocabulary.
  const eng = buildJourney([], { exam: 'WAEC', subject: 'Use of English' });
  const gatesPassed = { [gateKey('WAEC', 'Use of English', 'Sentence construction basics')]: true };
  const current = findCurrentNode([eng], gatesPassed);
  assert.equal(current.node.name, 'Word classes basics');
  assert.equal(current.state, 'now');
  const rows = topicNodeRows(eng, eng.topics[0], gatesPassed);
  assert.equal(rows.find((r) => r.state === 'now').node.name, 'Word classes basics');
  assert.equal(rows.filter((r) => r.state === 'now').length, 1);
  assert.equal(rows[0].state, 'completed');
});

test('nodeState/findCurrentNode: sequential, in-progress, all-complete', () => {
  const journey2 = {
    exam: 'WAEC', subject: 'Biology',
    topics: [{ name: 'T1', nodes: [
      { name: 'A', state: 'proficient' },
      { name: 'B', state: 'available' },
      { name: 'C', state: 'available' },
    ] }],
  };
  // Only the first incomplete node is "now" even if later ones are
  // journey-available.
  assert.deepEqual(topicNodeRows(journey2, journey2.topics[0]).map((r) => r.state),
    ['completed', 'now', 'locked']);
  assert.equal(findCurrentNode([journey2]).node.name, 'B');
  assert.equal(nodeState({ name: 'X', state: 'in_progress' }, journey2, {}, false), 'in_progress');
  const done = { exam: 'WAEC', subject: 'Biology', topics: [{ name: 'T', nodes: [{ name: 'A', state: 'mastered' }] }] };
  assert.equal(findCurrentNode([done]), null);
  assert.equal(findCurrentNode([]), null);
});

test('orderShortFirst: passage-length questions last, none dropped', () => {
  const q = (n) => ({ question_text: 'x'.repeat(n) });
  const pool = [q(500), q(80), q(281), q(280), q(40)];
  const ordered = orderShortFirst(pool);
  assert.deepEqual(ordered.map((x) => x.question_text.length), [80, 280, 40, 500, 281]);
  assert.equal(ordered.length, pool.length);
  assert.deepEqual(orderShortFirst(null), []);
  // A gate draw of 5 from a pool with >=5 short questions is all-short.
  const big = [...Array(6)].map(() => q(100)).concat([q(900), q(900)]);
  assert.ok(orderShortFirst(big).slice(0, 5).every((x) => x.question_text.length <= 280));
});
