import React, { useMemo, useState } from "react";
import { Timer, Swords, Share2, Check, Trophy } from "lucide-react";
import { subjectsForExam } from "@/lib/curriculum";
import {
  SPRINT_SECONDS, SPRINT_QUESTIONS, sprintStep, loadBests,
  encodeChallengeLink, parseChallengeFromLocation,
} from "@/lib/challenge";
import { shortSubject, subjectTheme } from "@/lib/subjectTheme";

async function shareOrCopy({ title, text, url }) {
  try {
    if (typeof navigator !== "undefined" && navigator.share) {
      await navigator.share({ title, text, url });
      return "shared";
    }
  } catch { /* user cancelled / unsupported — fall through to copy */ }
  try {
    await navigator.clipboard.writeText(`${text}\n${url}`);
    return "copied";
  } catch {
    return "failed";
  }
}

/**
 * 60-second sprint + beat-your-best + friend challenge links.
 * Launch goes through onLaunchStep(sprintStep(...)): a normal practice
 * step plus step.challenge { seconds, count, scoreToBeat, challenger }
 * for Home to run as a timed sprint. An incoming ?challenge=1 link shows
 * a banner here (parse-on-load); the link carries no personal data.
 *
 * @param {{ records?: any[], onLaunchStep: (step: any) => void,
 *           challengerName?: string, exam?: string }} props
 */
export default function ChallengeCard({ records = [], onLaunchStep, challengerName = null, exam = "JAMB" }) {
  const subjects = subjectsForExam(exam);
  const incoming = useMemo(
    () => (typeof window !== "undefined" ? parseChallengeFromLocation(window.location) : null),
    [],
  );
  const [subject, setSubject] = useState(incoming?.subject || "Mathematics");
  const [bests] = useState(() => loadBests());
  const [shareState, setShareState] = useState(null);

  const best = bests[subject] || null;
  const launch = (challenge = null) => {
    if (typeof onLaunchStep !== "function") return;
    onLaunchStep(sprintStep({ subject, records, challenge, exam }));
  };

  const createChallenge = async () => {
    const base = typeof window !== "undefined" ? window.location.origin + window.location.pathname : "/";
    const url = encodeChallengeLink(base, {
      subject,
      count: SPRINT_QUESTIONS,
      scoreToBeat: best?.score ?? 0,
      challenger: challengerName,
    });
    const text = best
      ? `I scored ${best.score}/${best.count} in a ${SPRINT_SECONDS}-second ${shortSubject(subject)} sprint on Alpha Study. Beat me! ⚡`
      : `Try this ${SPRINT_SECONDS}-second ${shortSubject(subject)} sprint on Alpha Study — ${SPRINT_QUESTIONS} questions, beat the clock! ⚡`;
    setShareState(await shareOrCopy({ title: "Alpha Study challenge", text, url }));
  };

  return (
    <section aria-label="60-second challenge" className="rounded-2xl border bg-card p-3 sm:p-4">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <h2 className="inline-flex items-center gap-1.5 text-sm font-semibold">
          <Timer className="w-4 h-4 text-indigo-600" aria-hidden="true" />
          60-second sprint
        </h2>
        <span className="text-[11px] text-muted-foreground">
          {SPRINT_QUESTIONS} questions · {SPRINT_SECONDS} seconds · beat your best
        </span>
      </div>

      {incoming && (
        <div className="mt-2 rounded-xl border border-amber-200 bg-amber-50 p-3" role="status">
          <p className="text-xs sm:text-sm font-medium text-amber-900 inline-flex items-start gap-1.5">
            <Swords className="w-4 h-4 shrink-0 mt-px" aria-hidden="true" />
            <span>
              {incoming.challenger ? `${incoming.challenger} challenged you` : "You have a challenge"}:
              {" "}{incoming.count} {shortSubject(incoming.subject)} questions in {incoming.seconds} seconds
              {incoming.scoreToBeat > 0 ? ` — score more than ${incoming.scoreToBeat} to win.` : "."}
            </span>
          </p>
          <button
            type="button"
            onClick={() => launch(incoming)}
            className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 min-h-10 rounded-full bg-amber-600 text-white hover:bg-amber-700 transition"
          >
            Accept challenge ⚡
          </button>
        </div>
      )}

      <div className="flex flex-wrap gap-1.5 mt-2" aria-label="Sprint subject">
        {subjects.map((s) => {
          const theme = subjectTheme(s);
          const active = s === subject;
          return (
            <button
              key={s}
              type="button"
              aria-pressed={active}
              onClick={() => setSubject(s)}
              className={`text-xs font-semibold px-2.5 min-h-9 rounded-full border transition ${
                active ? theme.chipActive : "bg-background hover:bg-muted"
              }`}
            >
              {shortSubject(s)}
              {bests[s] ? ` · best ${bests[s].score}/${bests[s].count}` : ""}
            </button>
          );
        })}
      </div>

      <p className="text-xs text-muted-foreground mt-2 inline-flex items-center gap-1.5">
        <Trophy className="w-3.5 h-3.5 text-amber-500" aria-hidden="true" />
        {best
          ? `Your ${shortSubject(subject)} best: ${best.score}/${best.count}. Beat it.`
          : `No ${shortSubject(subject)} sprint yet — set your first best.`}
      </p>

      <div className="flex flex-wrap gap-2 mt-2">
        <button
          type="button"
          onClick={() => launch(null)}
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold px-3.5 min-h-10 rounded-full bg-indigo-600 text-white hover:bg-indigo-700 active:scale-[0.98] transition"
        >
          <Timer className="w-4 h-4" aria-hidden="true" /> Start sprint
        </button>
        <button
          type="button"
          onClick={createChallenge}
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold px-3.5 min-h-10 rounded-full border hover:bg-muted transition"
        >
          {shareState === "copied" || shareState === "shared"
            ? <Check className="w-4 h-4 text-emerald-600" aria-hidden="true" />
            : <Share2 className="w-4 h-4" aria-hidden="true" />}
          {shareState === "copied" ? "Challenge link copied"
            : shareState === "shared" ? "Challenge sent"
            : shareState === "failed" ? "Copy failed — try again"
            : "Challenge a friend"}
        </button>
      </div>
      <p className="text-[11px] text-muted-foreground mt-2">
        The link only carries the subject and score to beat — no account or personal details.
      </p>
    </section>
  );
}
