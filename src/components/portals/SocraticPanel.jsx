import React, { useState } from "react";
import { MessageCircleQuestion, RotateCcw, BookOpenCheck } from "lucide-react";
import { Button as ButtonBase } from "@/components/ui/button";

const Button = /** @type {any} */ (ButtonBase);
import MathText from "./MathText";
import { socraticPrompts } from "@/lib/teaching";
import { socraticReply } from "@/lib/alphaEngine";

/**
 * Socratic check after a wrong answer (practice/lesson only). Deterministic
 * guiding prompts work with no AI key; if the student shares their thinking,
 * Alpha (AI) replies with the next guiding question — falling back to the
 * next deterministic prompt when AI is unavailable. The answer is revealed
 * only via "Show worked solution" (which marks the item assisted upstream).
 *
 * @param {{question:any, chosenIndex?:number|null, config?:any,
 *          onRetry:()=>void, onReveal:()=>void}} props
 */
export default function SocraticPanel({ question, chosenIndex = null, config = {}, onRetry, onReveal }) {
  const prompts = socraticPrompts(question, chosenIndex);
  const [step, setStep] = useState(0);
  const [thinking, setThinking] = useState("");
  const [aiReply, setAiReply] = useState(null);
  const [busy, setBusy] = useState(false);

  const currentPrompt = aiReply || prompts[Math.min(step, prompts.length - 1)];
  const exhausted = step >= prompts.length - 1 && !aiReply;

  const shareThinking = async () => {
    if (!thinking.trim() || busy) return;
    setBusy(true);
    try {
      const res = await socraticReply({
        question,
        chosenIndex,
        thinking: thinking.trim(),
        step,
        config,
      });
      if (res?.reply) setAiReply(res.reply);
      else setStep((s) => Math.min(s + 1, prompts.length - 1));
    } catch {
      setStep((s) => Math.min(s + 1, prompts.length - 1));
    } finally {
      setBusy(false);
      setThinking("");
    }
  };

  const nextPrompt = () => {
    setAiReply(null);
    setStep((s) => Math.min(s + 1, prompts.length - 1));
  };

  return (
    <div className="mt-4 rounded-xl border-2 border-violet-200 bg-violet-50/60 p-4">
      <div className="flex items-center gap-2 mb-2">
        <span className="w-7 h-7 rounded-lg bg-violet-100 flex items-center justify-center">
          <MessageCircleQuestion className="w-4 h-4 text-violet-600" />
        </span>
        <div className="text-sm font-medium text-violet-900">
          Not quite — let's find the error together before I show you anything.
        </div>
      </div>
      <MathText text={currentPrompt} className="text-sm leading-relaxed block" as="div" />

      <textarea
        value={thinking}
        onChange={(e) => setThinking(e.target.value)}
        rows={2}
        placeholder="Type your thinking here (optional) — Alpha will ask the next question…"
        className="mt-3 w-full rounded-lg border bg-card px-3 py-2 text-sm outline-none focus:border-violet-400"
      />
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" variant="outline" disabled={!thinking.trim() || busy} onClick={shareThinking}>
          {busy ? "Alpha is thinking…" : "Share my thinking"}
        </Button>
        {!exhausted && (
          <Button size="sm" variant="ghost" onClick={nextPrompt}>
            Next guiding question
          </Button>
        )}
        <Button size="sm" onClick={onRetry} className="ml-auto">
          <RotateCcw className="w-3.5 h-3.5 mr-1" /> Try again
        </Button>
        <Button size="sm" variant="ghost" onClick={onReveal}>
          <BookOpenCheck className="w-3.5 h-3.5 mr-1" /> Show worked solution
        </Button>
      </div>
      <p className="mt-2 text-[11px] text-muted-foreground">
        Retrying after a wrong try still counts as assisted — Alpha will retest you unaided later.
      </p>
    </div>
  );
}
