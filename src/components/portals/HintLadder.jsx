import React from "react";
import { Lightbulb } from "lucide-react";
import { Button as ButtonBase } from "@/components/ui/button";

const Button = /** @type {any} */ (ButtonBase);
import MathText from "./MathText";

/**
 * Progressive hint ladder (practice only — the runner never mounts this in
 * exam/mastery/quiz/diagnostic mode). `level` = highest hint revealed (0-4).
 * Levels: 1 nudge -> 2 method -> 3 partial step -> 4 worked solution.
 * Revealing level 4 marks the question as revealed/assisted upstream.
 *
 * @param {{ladder: any[], level: number, onReveal: (level:number)=>void, disabled?: boolean}} props
 */
export default function HintLadder({ ladder, level, onReveal, disabled = false }) {
  const shown = (ladder || []).filter((h) => h.level <= level);
  const next = (ladder || []).find((h) => h.level === level + 1);
  return (
    <div className="mt-4 space-y-2">
      {shown.map((hint) => (
        <div
          key={hint.level}
          className={`rounded-xl border px-4 py-3 text-sm ${
            hint.level >= 4
              ? "border-emerald-300 bg-emerald-50"
              : "border-amber-200 bg-amber-50/70"
          }`}
        >
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-amber-700 mb-1">
            <Lightbulb className="w-3.5 h-3.5" />
            Hint {hint.level} · {hint.label}
            {hint.source === "ai" && <span className="normal-case font-normal text-muted-foreground">(from Alpha)</span>}
          </div>
          <MathText text={hint.text} className="whitespace-pre-line leading-relaxed" as="div" />
        </div>
      ))}
      {next && !disabled && (
        <Button variant="outline" size="sm" onClick={() => onReveal(next.level)}>
          <Lightbulb className="w-3.5 h-3.5 mr-1" />
          {level === 0 ? "Give me a hint" : `Next hint — ${next.label.toLowerCase()}`}
        </Button>
      )}
      {level > 0 && level < 4 && (
        <p className="text-[11px] text-muted-foreground">
          Using hints is good learning — Alpha just won't count this one as unaided mastery.
        </p>
      )}
    </div>
  );
}
