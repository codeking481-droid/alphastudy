import React from "react";
import { WifiOff } from "lucide-react";

/**
 * Dark offline banner for auth pages. Renders ONLY when status is
 * "offline" (all health probes failed) — never while checking.
 * @param {{ status: string, onRetry: () => void, actionLabel?: string }} props
 */
export default function ServerStatusBanner({ status, onRetry, actionLabel = "It may work once the server is ready." }) {
  if (status !== "offline") return null;
  return (
    <div className="mb-4 flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-100" role="alert">
      <WifiOff className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <div className="font-bold text-amber-200">Network no reach server yet</div>
        <div className="mt-1 text-xs leading-relaxed text-amber-100/90">
          We don try few times. Your network fit slow small — wait, then tap Retry. {actionLabel}
        </div>
        <button
          type="button"
          onClick={onRetry}
          className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 text-sm font-bold text-amber-200 transition hover:bg-amber-400/20 active:scale-[0.98]"
        >
          Retry connection
        </button>
        <a href="https://alphatekx-vm.tail7f456f.ts.net:8443" className="ml-2 mt-3 inline-flex min-h-10 items-center rounded-xl border border-emerald-400/40 px-4 text-sm font-bold text-emerald-200">
          Try backup door
        </a>
      </div>
    </div>
  );
}
