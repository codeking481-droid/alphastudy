import React, { useCallback, useEffect, useState } from "react";
import { Trophy, RefreshCw } from "lucide-react";
import { apiUrl } from "@/lib/apiConfig";
import { getToken } from "@/lib/authStore";

/**
 * Weekly league — improvement-first, small-cohort framing.
 * Fetches GET /api/league/weekly (activity points, see server note);
 * names arrive privacy-masked from the server. Offline / signed-out /
 * empty states degrade gracefully and never shame: the headline is
 * always "you vs last-week you".
 */
export default function LeagueCard() {
  const [state, setState] = useState({ status: "loading", data: null });

  const load = useCallback(async () => {
    let token = null;
    try { token = getToken(); } catch { token = null; }
    if (!token) {
      setState({ status: "signed_out", data: null });
      return;
    }
    setState((s) => ({ ...s, status: "loading" }));
    try {
      const res = await fetch(apiUrl("/api/league/weekly"), {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(8000),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.data) throw new Error("league unavailable");
      setState({ status: "ready", data: body.data });
    } catch {
      setState({ status: "offline", data: null });
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const { status, data } = state;
  return (
    <section aria-label="Weekly league" className="rounded-2xl border bg-card p-3 sm:p-4">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <h2 className="inline-flex items-center gap-1.5 text-sm font-semibold">
          <Trophy className="w-4 h-4 text-amber-500" aria-hidden="true" />
          This week's league
        </h2>
        {status === "ready" && data.cohortSize > 0 && (
          <span className="text-[11px] text-muted-foreground">
            {data.cohortSize} student{data.cohortSize === 1 ? "" : "s"} active this week
          </span>
        )}
      </div>

      {status === "loading" && (
        <p className="text-xs text-muted-foreground mt-2" aria-live="polite">Loading this week's league…</p>
      )}
      {status === "signed_out" && (
        <p className="text-xs text-muted-foreground mt-2">
          Sign in to see your weekly league — it's you against last-week you, with a few fellow students for company.
        </p>
      )}
      {status === "offline" && (
        <div className="mt-2">
          <p className="text-xs text-muted-foreground">
            League is unreachable right now (offline?). Your study still counts — check back when you have network.
          </p>
          <button
            type="button"
            onClick={load}
            className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold px-3 min-h-10 rounded-full border hover:bg-muted transition"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" /> Try again
          </button>
        </div>
      )}

      {status === "ready" && data && (
        <>
          <p className="text-xs sm:text-sm font-medium mt-2">{data.me.improvementLine}</p>
          {data.entries.length === 0 ? (
            <p className="text-xs text-muted-foreground mt-1">
              Nobody is on the board yet this week — the first session takes the top spot.
            </p>
          ) : (
            <ol className="mt-2 space-y-1">
              {data.entries.map((entry) => (
                <li
                  key={`${entry.rank}-${entry.displayName}-${entry.points}`}
                  className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs sm:text-sm ${
                    entry.isMe ? "bg-indigo-50 border border-indigo-200 font-semibold" : "bg-background border border-transparent"
                  }`}
                >
                  <span className="w-6 shrink-0 text-muted-foreground font-semibold">#{entry.rank}</span>
                  <span className="flex-1 min-w-0 truncate">
                    {entry.displayName}{entry.isMe ? " (you)" : ""}
                  </span>
                  <span className="text-muted-foreground shrink-0">
                    {entry.topicsActive} topic{entry.topicsActive === 1 ? "" : "s"}
                  </span>
                  <span className="shrink-0 font-semibold">{entry.points} pts</span>
                </li>
              ))}
            </ol>
          )}
          {data.me.rank === null && data.entries.length > 0 && (
            <p className="text-[11px] text-muted-foreground mt-2">
              You're not on the board yet — one session this week puts you on it.
            </p>
          )}
          {data.me.rank !== null && !data.entries.some((e) => e.isMe) && (
            <p className="text-[11px] text-muted-foreground mt-2">
              You're #{data.me.rank} of {data.cohortSize} with {data.me.points} activity points.
            </p>
          )}
          <p className="text-[11px] text-muted-foreground mt-2">{data.note}</p>
        </>
      )}
    </section>
  );
}
