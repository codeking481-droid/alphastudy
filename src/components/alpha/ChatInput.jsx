import React, { useState } from "react";
import { Send, Mic, Paperclip } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { getRecognition } from "@/lib/voice";

export default function ChatInput({ onSend, thinking }) {
  const [text, setText] = useState("");
  const [listening, setListening] = useState(false);
  const [attachNote, setAttachNote] = useState(false);

  const submit = () => {
    if (thinking) return;
    if (!text.trim()) return;
    onSend(text.trim(), []);
    setText("");
  };

  const toggleMic = () => {
    const rec = getRecognition(
      (t) => { setText(t); setListening(false); },
      () => setListening(false)
    );
    if (!rec) { alert("Voice input isn't supported on this browser."); return; }
    setListening(true);
    rec.start();
  };

  return (
    <div className="bg-background px-3 pb-2 pt-1">
      <div className="max-w-3xl mx-auto">
        {attachNote && (
          <div role="note" className="mb-2 text-xs rounded-xl border border-amber-200 bg-amber-50 text-amber-800 px-3 py-2">
            Alpha can't read images or documents yet — the AI models here are
            text-only, so attaching a photo would be pretending. Type the
            question (or describe the diagram) and Alpha will work it with you.
          </div>
        )}
        <div className="flex items-end gap-2 rounded-3xl border border-border bg-card p-1.5 shadow-soft focus-within:ring-2 focus-within:ring-indigo-200 transition">
          <Button
            variant="ghost" size="icon"
            onClick={() => setAttachNote((v) => !v)}
            title="Attachments aren't supported yet — Alpha is text-only for now"
            aria-label="Attachments aren't supported yet"
            className="opacity-50"
          >
            <Paperclip className="w-4 h-4" />
          </Button>
          <Button variant="ghost" size="icon" onClick={toggleMic} className={listening ? "text-red-500" : ""} title="Speak to Alpha">
            <Mic className="w-4 h-4" />
          </Button>
          <Textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); } }}
            placeholder="Talk to Alpha…"
            rows={1}
            className="resize-none border-0 bg-transparent focus-visible:ring-0 max-h-40 min-h-11 text-base"
          />
          <Button size="icon" className="rounded-full shrink-0" aria-label="Send" onClick={submit} disabled={thinking || !text.trim()}>
            <Send className="w-4 h-4" />
          </Button>
        </div>
        <div className="text-[10px] text-muted-foreground text-center mt-1">
          Alpha can teach, quiz, run exams, repair mistakes & more — just ask.
        </div>
      </div>
    </div>
  );
}
