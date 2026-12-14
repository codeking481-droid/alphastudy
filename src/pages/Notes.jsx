import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Notebook, Trash2, ArrowLeft, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import Markdown from "@/components/alpha/Markdown";
import { db } from "@/api/alphaClient";
import { hasApi } from "@/lib/apiConfig";
import { useAuth } from "@/lib/AuthContext";
import { useNavigate } from "react-router-dom";

function loadLocal() {
  try { return JSON.parse(localStorage.getItem("alpha_notes") || "[]"); }
  catch { return []; }
}

function saveLocal(notes) {
  localStorage.setItem("alpha_notes", JSON.stringify(notes));
}

export default function Notes() {
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const { logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    (async () => {
      try {
        if (await hasApi()) {
          try {
            const apiNotes = await db.entities.Note.list("-created_date", 200);
            // Merge: local-only notes (saved while server was down) survive.
            const local = loadLocal();
            const apiKeys = new Set((apiNotes || []).map((n) => `${n.title}::${String(n.content || "").slice(0, 200)}`));
            const merged = [...(apiNotes || []), ...local.filter((n) => !apiKeys.has(`${n.title}::${String(n.content || "").slice(0, 200)}`))];
            setNotes(merged);
            saveLocal(merged);
          } catch {
            setNotes(loadLocal());
            setError("Couldn't reach the server — showing notes saved on this device.");
          }
        } else {
          setNotes(loadLocal());
        }
      } catch (e) {
        setNotes(loadLocal());
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const del = async (id) => {
    const previous = notes;
    const updated = notes.filter((n) => n.id !== id);
    setNotes(updated);
    saveLocal(updated);
    setError("");
    if (await hasApi()) {
      try {
        await db.entities.Note.delete(id);
      } catch (e) {
        // Surface it and restore — a silent failure meant the note
        // "came back" on next load with no explanation. (Local-only
        // notes have timestamp ids the server never knew; a 404 there
        // is fine, anything else is a real failure.)
        if (!/not found/i.test(e?.message || "")) {
          setNotes(previous);
          saveLocal(previous);
          setError(`Could not delete that note on the server (${e?.message || "unknown error"}). It has been restored — try again.`);
        }
      }
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b px-4 py-3 flex items-center gap-3">
        <Link to="/">
          <Button variant="ghost" size="icon"><ArrowLeft className="w-4 h-4" /></Button>
        </Link>
        <Notebook className="w-5 h-5" />
        <div className="font-semibold flex-1">My Notes</div>
        <Button variant="ghost" size="icon" title="Log out" aria-label="Log out"
          onClick={() => { logout(); navigate("/login"); }}>
          <LogOut className="w-4 h-4" />
        </Button>
      </header>
      <div className="max-w-3xl mx-auto p-4 space-y-3">
        {error && (
          <div role="alert" className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>
        )}
        {loading && <div className="text-muted-foreground">Loading…</div>}
        {!loading && notes.length === 0 && (
          <div className="text-center text-muted-foreground py-20">
            No notes yet. Alpha will offer to save important concepts during your conversations.
          </div>
        )}
        {notes.map((n) => (
          <div key={n.id} className="rounded-3xl border border-border p-4 bg-card shadow-soft">
            <div className="flex items-start justify-between gap-2">
              <div className="font-semibold">{n.title}</div>
              <Button variant="ghost" size="icon" onClick={() => del(n.id)}>
                <Trash2 className="w-4 h-4 text-muted-foreground" />
              </Button>
            </div>
            {n.concept && <div className="text-xs text-indigo-600 mb-2">{n.concept}</div>}
            <Markdown content={n.content} />
          </div>
        ))}
      </div>
    </div>
  );
}
