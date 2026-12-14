import React, { useMemo, useState } from "react";
import { Share2, Copy, Check, MessageCircle, Flame, Trophy } from "lucide-react";
import {
  buildShareSummary, buildShareUrl, shareReportText, whatsappShareUrl,
} from "@/lib/shareReport";

/**
 * Parent/mentor share: a read-only snapshot link (/share#r=…) built
 * entirely on this phone — no server data, no email, nothing live.
 * Whoever opens it sees this moment's honest numbers only.
 *
 * @param {{ records?: any[], name?: string, mockTrend?: object|null,
 *           nextTarget?: string }} props
 */
export default function ShareReportCard({ records = [], name = null, mockTrend = null, nextTarget = null }) {
  const [copied, setCopied] = useState(false);
  const summary = useMemo(
    () => buildShareSummary({ records, name, mockTrend, nextTarget }),
    [records, name, mockTrend, nextTarget],
  );
  const url = useMemo(() => {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    return buildShareUrl(origin, summary);
  }, [summary]);
  const text = shareReportText(summary);

  const copyLink = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: "Alpha Study progress", text, url });
        return;
      }
      throw new Error("no share sheet");
    } catch {
      try {
        await navigator.clipboard.writeText(url);
        setCopied(true);
      } catch { setCopied(false); }
    }
  };

  return (
    <section aria-label="Share progress with a parent or mentor" className="rounded-2xl border bg-card p-3 sm:p-4">
      <h2 className="inline-flex items-center gap-1.5 text-sm font-semibold">
        <Share2 className="w-4 h-4 text-indigo-600" aria-hidden="true" />
        Share progress
      </h2>
      <p className="text-xs text-muted-foreground mt-1">
        Send a parent or mentor a read-only snapshot. It shows only these numbers — no account, no email, nothing live.
      </p>

      <div className="rounded-xl border bg-background p-3 mt-2" aria-label="Preview of shared report">
        <p className="text-sm font-semibold">
          Level {summary.level} · {summary.rankTitle} · {summary.xp} XP
        </p>
        <p className="text-xs text-muted-foreground mt-1 flex flex-wrap gap-x-3 gap-y-1">
          <span className="inline-flex items-center gap-1">
            <Trophy className="w-3.5 h-3.5 text-amber-500" aria-hidden="true" />
            {summary.mastered} mastered · {summary.proficient} proficient
          </span>
          {summary.streak >= 2 && (
            <span className="inline-flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 text-orange-500" aria-hidden="true" />
              {summary.streak} strong sessions in a row
            </span>
          )}
          {summary.mock?.lastTotal400 != null && (
            <span>Latest full mock: {summary.mock.lastTotal400}/400</span>
          )}
        </p>
        <ul className="mt-2 space-y-1">
          {summary.subjects.map((s) => (
            <li key={s.subject} className="flex items-center gap-2 text-[11px]">
              <span className="w-24 shrink-0 truncate font-medium">{s.subject}</span>
              <span className="h-1.5 flex-1 rounded-full bg-muted overflow-hidden" aria-hidden="true">
                <span className="block h-full bg-emerald-500 rounded-full" style={{ width: `${s.pctMastered}%` }} />
              </span>
              <span className="text-muted-foreground shrink-0">{s.mastered}/{s.total} mastered</span>
            </li>
          ))}
        </ul>
        <p className="text-xs mt-2">
          Next target: <span className="font-semibold">{summary.nextTarget}</span>
        </p>
      </div>

      <div className="flex flex-wrap gap-2 mt-3">
        <a
          href={whatsappShareUrl(text, url)}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold px-3.5 min-h-10 rounded-full bg-emerald-600 text-white hover:bg-emerald-700 transition"
        >
          <MessageCircle className="w-4 h-4" aria-hidden="true" /> WhatsApp
        </a>
        <button
          type="button"
          onClick={copyLink}
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold px-3.5 min-h-10 rounded-full border hover:bg-muted transition"
        >
          {copied
            ? <Check className="w-4 h-4 text-emerald-600" aria-hidden="true" />
            : <Copy className="w-4 h-4" aria-hidden="true" />}
          {copied ? "Link copied" : "Copy / share link"}
        </button>
      </div>
    </section>
  );
}
