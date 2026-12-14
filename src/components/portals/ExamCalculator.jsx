import React, { useState } from "react";
import { Delete, X } from "lucide-react";
import { evaluateExpression, formatCalcResult } from "@/lib/calculator";

// On-screen basic scientific calculator, like the one in UTME CBT.
// Trig is in degrees. Evaluation is the safe parser in lib/calculator.js.
const KEYS = [
  ["sin(", "cos(", "tan(", "(", ")"],
  ["log(", "ln(", "√(", "^", "π"],
  ["7", "8", "9", "÷", "C"],
  ["4", "5", "6", "×", "⌫"],
  ["1", "2", "3", "-", "x²"],
  ["0", ".", "e", "+", "="],
];

export default function ExamCalculator({ onClose }) {
  const [expr, setExpr] = useState("");
  const [result, setResult] = useState("");
  const [error, setError] = useState("");

  const press = (key) => {
    setError("");
    if (key === "C") {
      setExpr("");
      setResult("");
      return;
    }
    if (key === "⌫") {
      setExpr((e) => e.slice(0, -1));
      return;
    }
    if (key === "=") {
      try {
        const value = evaluateExpression(expr);
        setResult(formatCalcResult(value));
        setExpr(formatCalcResult(value));
      } catch (err) {
        setError(err instanceof Error ? err.message : "Error");
        setResult("");
      }
      return;
    }
    if (key === "x²") {
      setExpr((e) => (e ? `(${e})^2` : e));
      return;
    }
    setExpr((e) => e + key);
  };

  return (
    <div className="rounded-2xl border bg-card shadow-lg p-3 w-[280px] max-w-[92vw]">
      <div className="flex items-center justify-between mb-2">
        <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Calculator · degrees
        </div>
        {onClose && (
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground" aria-label="Close calculator">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
      <div className="rounded-xl bg-muted/60 px-3 py-2 mb-2 min-h-[52px]">
        <div className="font-mono text-sm break-all text-right">{expr || "0"}</div>
        <div className={`font-mono text-xs text-right ${error ? "text-red-500" : "text-muted-foreground"}`}>
          {error || (result ? `= ${result}` : " ")}
        </div>
      </div>
      <div className="grid grid-cols-5 gap-1.5">
        {KEYS.flat().map((key) => (
          <button
            key={key}
            onClick={() => press(key)}
            className={`h-10 rounded-lg text-sm font-medium transition ${
              key === "="
                ? "bg-indigo-600 text-white hover:bg-indigo-500"
                : key === "C"
                  ? "bg-red-50 text-red-600 hover:bg-red-100"
                  : "bg-muted/70 hover:bg-muted"
            }`}
          >
            {key === "⌫" ? <Delete className="w-4 h-4 mx-auto" /> : key}
          </button>
        ))}
      </div>
      <button
        onClick={() => press("1/(")}
        className="mt-1.5 w-full h-8 rounded-lg bg-muted/70 hover:bg-muted text-xs font-medium"
      >
        1/x — type 1/( … )
      </button>
    </div>
  );
}
