import React, { useState } from "react";
import { Flag, Check } from "lucide-react";
import { REPORT_REASONS, submitReport } from "@/lib/reportError";

/**
 * Small "report this question" button + reason picker. Saves locally
 * first, then POSTs to /api/reports/question when signed in/online —
 * the student always gets an honest confirmation either way.
 *
 * @param {{ questionId?: string|number|null, questionText: string,
 *           subject?: string, concept?: string }} props
 */
export default function ReportErrorButton({ questionId = null, questionText, subject = null, concept = null }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("wrong_answer");
  const [detail, setDetail] = useState("");
  const [state, setState] = useState("idle"); // idle | sending | done

  const submit = async () => {
    setState("sending");
    const result = await submitReport({ questionId, questionText, reason, detail, subject, concept });
    setState(result.sent ? "sent" : "saved");
  };

  if (state === "sent" || state === "saved") {
    return (
      <p className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700" role="status">
        <Check className="w-3.5 h-3.5" aria-hidden="true" />
        {state === "sent"
          ? "Thanks — report sent. We'll check this question."
          : "Thanks — report saved on your phone; it will be checked when you're back online/signed in."}
      </p>
    );
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground px-2 min-h-9 rounded-full border border-transparent hover:border-border transition"
        aria-label="Report a problem with this question"
      >
        <Flag className="w-3.5 h-3.5" aria-hidden="true" /> Report question
      </button>
    );
  }

  return (
    <div className="rounded-xl border bg-card p-3 w-full max-w-md" role="group" aria-label="Report this question">
      <p className="text-xs font-semibold">What's wrong with this question?</p>
      <div className="mt-2 space-y-1">
        {REPORT_REASONS.map((r) => (
          <label key={r.key} className="flex items-center gap-2 text-xs min-h-9 px-2 rounded-lg hover:bg-muted cursor-pointer">
            <input
              type="radio"
              name="report-reason"
              value={r.key}
              checked={reason === r.key}
              onChange={() => setReason(r.key)}
              className="accent-indigo-600"
            />
            {r.label}
          </label>
        ))}
      </div>
      <label className="block mt-2">
        <span className="text-[11px] text-muted-foreground">Anything else? (optional)</span>
        <textarea
          value={detail}
          onChange={(e) => setDetail(e.target.value.slice(0, 500))}
          rows={2}
          className="mt-1 w-full rounded-lg border bg-background px-2.5 py-2 text-sm"
          placeholder="e.g. The answer should be B because…"
        />
      </label>
      <div className="flex flex-wrap gap-2 mt-2">
        <button
          type="button"
          onClick={submit}
          disabled={state === "sending" || !questionText}
          className="inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 min-h-10 rounded-full bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 transition"
        >
          <Flag className="w-3.5 h-3.5" aria-hidden="true" />
          {state === "sending" ? "Sending…" : "Send report"}
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="text-xs font-semibold px-3.5 min-h-10 rounded-full border hover:bg-muted transition"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
