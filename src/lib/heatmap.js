// Mastery heatmap — pure derivation of a visual syllabus map.
//
// Every cell is one curriculum concept (curriculum.js, 302 nodes) coloured
// by the student's real evidence on it. Status comes from mastery.js
// deriveStatus (the single status authority) and is only *labelled* here
// into the five heatmap bands; nothing is latched or inflated:
//   not_started — no questions attempted yet
//   attempted   — tried it, evidence still weak (incl. needs_review)
//   familiar    — learning with decent accuracy, not yet proficient
//   proficient  — mastery.js proficient bar (≥80% over ≥10 questions)
//   mastered    — mastery.js mastered bar (≥95% over ≥20, ≥2 sessions…)
// "% mastered" is mastered ÷ ALL concepts in the subject (foundation
// rungs included), so the number can never flatter.

import { FOCUS_SUBJECTS, getTopicsForSubject, resolveSubjectName, subjectLabelForExam, subjectsForExam } from './curriculum.js';
import { deriveStatus, effectiveMastery, normalizeEvidence, accuracyOf } from './mastery.js';
import { indexRecords, recordForNode } from './path.js';

export const HEATMAP_STATUSES = [
  { key: 'not_started', label: 'Not started' },
  { key: 'attempted', label: 'Attempted' },
  { key: 'familiar', label: 'Familiar' },
  { key: 'proficient', label: 'Proficient' },
  { key: 'mastered', label: 'Mastered' },
];

const STATUS_KEYS = new Set(HEATMAP_STATUSES.map((s) => s.key));

export function heatmapStatusLabel(key) {
  return HEATMAP_STATUSES.find((s) => s.key === key)?.label || 'Not started';
}

/**
 * Map one learning record (or null) onto a heatmap band.
 * needs_review collapses into `attempted` for colour, but callers keep
 * the raw status so the detail view can say "needs review" honestly.
 */
export function heatmapStatusForRecord(record, now = new Date()) {
  if (!record) return 'not_started';
  const e = normalizeEvidence(record);
  if (!e.questions) {
    return record.status && record.status !== 'not_started' ? 'attempted' : 'not_started';
  }
  const raw = deriveStatus(record, now);
  if (raw === 'mastered') return 'mastered';
  if (raw === 'proficient') return 'proficient';
  if (raw === 'needs_review') return 'attempted';
  // learning: familiar once there is a real sample at decent accuracy.
  if (e.questions >= 5 && accuracyOf(record) >= 0.6) return 'familiar';
  return 'attempted';
}

function cellForNode(node, index, now) {
  const record = recordForNode(node, index);
  const e = record ? normalizeEvidence(record) : null;
  const status = heatmapStatusForRecord(record, now);
  return {
    id: node.id,
    name: node.name,
    concept: node.name,
    subject: node.subject,
    topic: node.topic,
    tier: node.tier || 'jamb',
    examWeight: node.examWeight ?? null,
    status,
    rawStatus: record ? deriveStatus(record, now) : 'not_started',
    mastery: record ? effectiveMastery(record, now) : 0,
    accuracy: record && e.questions ? Math.round(accuracyOf(record) * 100) : null,
    questions: e ? e.questions : 0,
    correct: e ? Math.round(e.correct) : 0,
    sessions: e ? e.sessions : 0,
    lastScore: e && e.questions ? Math.round(e.lastScore) : null,
  };
}

function emptyCounts() {
  return { not_started: 0, attempted: 0, familiar: 0, proficient: 0, mastered: 0 };
}

/**
 * Full heatmap for one subject: topics in curriculum order, each with its
 * concept cells, plus honest totals. Unknown subjects return an empty map
 * (never throws — low-end phones, partial data).
 */
export function buildHeatmap(records, { exam = 'JAMB', subject = 'Mathematics', now = new Date() } = {}) {
  const resolved = resolveSubjectName(subject);
  const index = indexRecords(Array.isArray(records) ? records : [], exam);
  const counts = emptyCounts();
  let total = 0;
  const topics = getTopicsForSubject(exam, resolved).map((topic) => {
    const cells = topic.concepts.map((node) => {
      const cell = cellForNode({ ...node, topic: topic.name, subject: resolved }, index, now);
      counts[cell.status] += 1;
      total += 1;
      return cell;
    });
    return { name: topic.name, tier: topic.tier || 'jamb', cells };
  });
  const started = total - counts.not_started;
  return {
    exam,
    subject: resolved,
    subjectLabel: subjectLabelForExam(exam, resolved),
    topics,
    total,
    counts,
    started,
    // Honest denominators: every concept in the subject counts.
    pctMastered: total ? Math.round((counts.mastered / total) * 100) : 0,
    pctStarted: total ? Math.round((started / total) * 100) : 0,
  };
}

/** One-line summary per focus subject (tabs, share report, HUD reuse). */
export function heatmapSubjectSummaries(records, { exam = 'JAMB', subjects = null, now = new Date() } = {}) {
  subjects = subjects?.length ? subjects : (exam === 'WAEC' ? subjectsForExam('WAEC') : FOCUS_SUBJECTS);
  return subjects.map((subject) => {
    const map = buildHeatmap(records, { exam, subject, now });
    return {
      subject: map.subject,
      total: map.total,
      started: map.started,
      mastered: map.counts.mastered,
      proficient: map.counts.proficient,
      pctMastered: map.pctMastered,
      pctStarted: map.pctStarted,
      counts: map.counts,
    };
  });
}

export function isHeatmapStatus(key) {
  return STATUS_KEYS.has(key);
}
