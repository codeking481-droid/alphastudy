import React, { useEffect, useState } from "react";
import { Type, BookOpenText, Volume2, Square } from "lucide-react";
import {
  loadA11yPrefs, saveA11yPrefs, applyA11yPrefs, speak, stopSpeaking, speechSupported,
} from "@/lib/a11y";

/**
 * Accessibility toggles: large text + dyslexia-friendly spacing, persisted
 * on this phone and applied as <html> classes (src/index.css). Optional
 * readAloudText adds a read-aloud button using the phone's own voice.
 *
 * @param {{ readAloudText?: string, compact?: boolean }} props
 */
export default function A11yToggle({ readAloudText = null, compact = false }) {
  const [prefs, setPrefs] = useState(() => loadA11yPrefs());
  const [speaking, setSpeaking] = useState(false);
  const canSpeak = speechSupported();

  useEffect(() => { applyA11yPrefs(loadA11yPrefs()); }, []);
  useEffect(() => () => { stopSpeaking(); }, []);

  const toggle = (key) => {
    const next = saveA11yPrefs({ ...prefs, [key]: !prefs[key] });
    applyA11yPrefs(next);
    setPrefs(next);
  };

  const readAloud = () => {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    setSpeaking(speak(readAloudText));
  };

  const btn = (active) =>
    `inline-flex items-center gap-1.5 text-xs font-semibold px-3 min-h-10 rounded-full border transition ${
      active ? "bg-indigo-600 text-white border-indigo-600" : "bg-background hover:bg-muted"
    }`;

  return (
    <section aria-label="Accessibility" className={compact ? "" : "rounded-2xl border bg-card p-3 sm:p-4"}>
      {!compact && <h2 className="text-sm font-semibold">Reading comfort</h2>}
      <div className={`flex flex-wrap gap-2 ${compact ? "" : "mt-2"}`}>
        <button type="button" aria-pressed={prefs.largeText} onClick={() => toggle("largeText")} className={btn(prefs.largeText)}>
          <Type className="w-4 h-4" aria-hidden="true" /> Large text
        </button>
        <button type="button" aria-pressed={prefs.dyslexia} onClick={() => toggle("dyslexia")} className={btn(prefs.dyslexia)}>
          <BookOpenText className="w-4 h-4" aria-hidden="true" /> Easy-read spacing
        </button>
        {readAloudText && (
          <button
            type="button"
            onClick={readAloud}
            disabled={!canSpeak}
            className={`${btn(speaking)} disabled:opacity-50`}
            title={canSpeak ? "Read this aloud" : "Read-aloud is not supported on this phone/browser"}
          >
            {speaking
              ? <Square className="w-4 h-4" aria-hidden="true" />
              : <Volume2 className="w-4 h-4" aria-hidden="true" />}
            {speaking ? "Stop" : "Read aloud"}
          </button>
        )}
      </div>
      {!compact && (
        <p className="text-[11px] text-muted-foreground mt-2">
          Saved on this phone only.
          {readAloudText && !canSpeak ? " Read-aloud is not supported on this phone/browser." : ""}
        </p>
      )}
    </section>
  );
}
