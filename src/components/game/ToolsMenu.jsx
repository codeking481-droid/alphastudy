import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
  BookOpenText, CalendarCheck2, ChevronLeft, Gauge, Layers, Lock,
  LogOut, Map as MapIcon, MessageCircle, Notebook, NotebookPen,
  Share2, Swords, Timer, Trophy,
} from "lucide-react";
import StudyPlanCard from "../alpha/StudyPlanCard.jsx";
import MistakeBook from "../alpha/MistakeBook.jsx";
import MasteryHeatmap from "../alpha/MasteryHeatmap.jsx";
import ChallengeCard from "../alpha/ChallengeCard.jsx";
import LeagueCard from "../alpha/LeagueCard.jsx";
import ShareReportCard from "../alpha/ShareReportCard.jsx";
import A11yToggle from "../alpha/A11yToggle.jsx";
import { mockTrendFromHistory } from "../../lib/readiness.js";
import { formatProgressPct } from "./shared.jsx";
import { loadMockHistory } from "../../lib/mockExam.js";

const TILES = [
  { id: "flashcards", label: "Flashcards", desc: "Spaced recall of formulas & mistakes", Icon: Layers },
  { id: "plan", label: "Daily plan", desc: "Today's steps to exam day", Icon: CalendarCheck2 },
  { id: "map", label: "Mastery map", desc: "See strong and weak topics", Icon: MapIcon },
  { id: "league", label: "League", desc: "Your weekly study league", Icon: Trophy },
  { id: "mock", label: "Full CBT mock", desc: "180 questions, 120 min, /400", Icon: Timer },
  { id: "drill", label: "Speed drill", desc: "Train real CBT pace", Icon: Gauge },
  { id: "mistakes", label: "Mistakes", desc: "Beat every wrong answer", Icon: NotebookPen },
  { id: "challenge", label: "Challenge", desc: "Race a friend, same questions", Icon: Swords },
  { id: "share", label: "Share report", desc: "Show family your progress", Icon: Share2 },
  { id: "reading", label: "Reading comfort", desc: "Large text and easy-read", Icon: BookOpenText },
  { id: "chat", label: "Ask Alpha", desc: "Chat with your AI tutor", Icon: MessageCircle },
];
const TITLES = Object.fromEntries(TILES.map((t) => [t.id, t.label]));

/**
 * All the old power tools, nested one level down so the game path stays
 * the primary, linear experience. Portal launches funnel through the
 * same handlers Home always used.
 */
export default function ToolsMenu({
  records = [], mistakes = [], dueReviews = [], exam = "WAEC", userName,
  finalUnlocked = false, overall = 0,
  onLaunchStep, onFlashcards, onMock, onDrill, onFinal, onLogout, chatPanel,
}) {
  const [tool, setTool] = useState(null);
  const open = (id) => {
    if (id === "flashcards") return onFlashcards?.();
    if (id === "mock") return onMock?.();
    if (id === "drill") return onDrill?.();
    return setTool(id);
  };
  if (tool) {
    return (
      <div>
        <div className="mb-4 flex items-center gap-3">
          <button type="button" onClick={() => setTool(null)} aria-label="Back to study tools"
            className="flex h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-[#1A2420] text-white">
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          </button>
          <h1 className="text-2xl font-extrabold text-white">{TITLES[tool]}</h1>
        </div>
        {tool === "plan" && <StudyPlanCard records={records} dueReviews={dueReviews} mistakes={mistakes} onLaunchStep={onLaunchStep} />}
        {tool === "mistakes" && <MistakeBook mistakes={mistakes} onRetry={onLaunchStep} />}
        {tool === "map" && <MasteryHeatmap records={records} exam={exam} onLaunchStep={onLaunchStep} />}
        {tool === "challenge" && <ChallengeCard records={records} exam={exam} onLaunchStep={onLaunchStep} challengerName={userName} />}
        {tool === "league" && <LeagueCard />}
        {tool === "share" && <ShareReportCard records={records} name={userName} mockTrend={mockTrendFromHistory(loadMockHistory())} />}
        {tool === "reading" && <A11yToggle />}
        {tool === "chat" && chatPanel}
      </div>
    );
  }
  return (
    <div>
      <h1 className="text-3xl font-extrabold text-white">Study tools</h1>
      <p className="mt-1 text-gray-400">Your path is the main road — these are the boosters.</p>
      <button type="button" disabled={!finalUnlocked} onClick={onFinal}
        aria-label={finalUnlocked ? "Open final exam" : "Final exam locked"}
        className={`game-card mt-5 flex w-full items-center gap-4 p-5 text-left ${finalUnlocked ? "border-emerald-500/50 transition hover:bg-[#1A2420]" : "cursor-not-allowed opacity-70"}`}>
        {finalUnlocked ? <Trophy className="h-7 w-7 shrink-0 text-emerald-400" aria-hidden="true" /> : <Lock className="h-7 w-7 shrink-0 text-gray-400" aria-hidden="true" />}
        <span>
          <span className="block font-extrabold text-white">Final exam</span>
          <span className="text-sm text-gray-400">{finalUnlocked ? "Unlocked — earn your grades and certificate" : `Unlocks at 90% path progress — you're at ${formatProgressPct(overall)}%`}</span>
        </span>
      </button>
      <div className="mt-4 grid grid-cols-2 gap-3">
        {TILES.map(({ id, label, desc, Icon }) => (
          <button key={id} type="button" onClick={() => open(id)}
            className="game-card min-h-28 p-4 text-left transition hover:border-emerald-500/50 active:scale-[0.99]">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-600/15 text-emerald-400" aria-hidden="true"><Icon className="h-5 w-5" /></span>
            <span className="mt-2.5 block font-bold text-white">{label}</span>
            <span className="mt-0.5 block text-xs leading-snug text-gray-400">{desc}</span>
          </button>
        ))}
        <Link to="/notes" className="game-card min-h-28 p-4 transition hover:border-emerald-500/50">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-600/15 text-emerald-400" aria-hidden="true"><Notebook className="h-5 w-5" /></span>
          <span className="mt-2.5 block font-bold text-white">My notes</span>
          <span className="mt-0.5 block text-xs leading-snug text-gray-400">Everything you saved while learning</span>
        </Link>
        {onLogout && (
          <button type="button" onClick={onLogout}
            className="game-card min-h-28 p-4 text-left transition hover:border-rose-500/50 active:scale-[0.99]">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-rose-600/15 text-rose-400" aria-hidden="true"><LogOut className="h-5 w-5" /></span>
            <span className="mt-2.5 block font-bold text-white">Log out</span>
            <span className="mt-0.5 block text-xs leading-snug text-gray-400">Progress stays saved to your account</span>
          </button>
        )}
      </div>
    </div>
  );
}
