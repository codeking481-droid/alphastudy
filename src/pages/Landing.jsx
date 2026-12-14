import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  GraduationCap, Sparkles, Timer, Layers, NotebookPen, Flame, Target,
  BookOpenCheck, Gauge, CalendarCheck2, ShieldCheck, WifiOff, Trophy,
} from "lucide-react";
import Welcome from "@/components/game/Welcome";
import Onboarding from "@/components/game/Onboarding";
import Diagnostic from "@/components/game/Diagnostic";
import Diagnosis from "@/components/game/Diagnosis";
import { loadProfile, saveProfile } from "@/components/game/shared";

// Public landing (logged-out root): the game entry itself.
// The Welcome breakthrough card is the hero: "Yes, let's start" goes
// straight to /register (account first, so progress is saved from
// step one), with Log in as the secondary path. A saved local
// profile/diagnosis (localStorage) still resumes where it left off.
// Honest copy below: no fake testimonials, no guaranteed scores.
const FEATURES = [
  { icon: BookOpenCheck, title: "Real JAMB past questions", text: "2017–2025 questions labelled by year, with answers and teaching for every miss — not just an answer key." },
  { icon: Sparkles, title: "AI tutor from zero", text: "Every topic taught with analogy → worked example → JAMB trap → shortcut. Hint ladder and Socratic questions, never just the answer." },
  { icon: Timer, title: "Full CBT mock /400", text: "180 questions, 120 minutes, question grid, flag-for-review and calculator — the real UTME, before the real UTME." },
  { icon: Layers, title: "Flashcards that stick", text: "Formulas, reagents, vocabulary and your own mistakes become spaced-repetition cards scheduled before you forget." },
  { icon: NotebookPen, title: "Mistake notebook", text: "Every wrong answer is classified — concept, method, calculation, misreading, time — and returns until you beat it." },
  { icon: CalendarCheck2, title: "Daily plan to exam day", text: "Set your exam date and minutes per day. Each day mixes reviews, your weakest topic, new learning and speed work." },
  { icon: Gauge, title: "Speed drills", text: "60-second sprints and beat-your-best challenges train real CBT pace: about 40 seconds per question." },
  { icon: Flame, title: "Streaks & 0 → 100", text: "XP, streaks, gate quizzes and confetti make consistency addictive — while scores stay honest, never inflated." },
  { icon: Target, title: "WAEC syllabus journey", text: "Your 8 WAEC subjects topic by topic in syllabus order — lessons, objective practice and theory/practical prep. No fake grade promises." },
  { icon: WifiOff, title: "Built for Nigeria", text: "Installable, works on low-end Android, offline shell, light on data. Your progress is saved to your account." },
];
const GUIDES = [
  ["/jamb-past-questions.html", "JAMB past questions"],
  ["/jamb-cbt-practice.html", "JAMB CBT practice"],
  ["/how-to-score-300-in-jamb.html", "How to score 300+"],
  ["/jamb-mathematics.html", "Mathematics"],
  ["/jamb-chemistry.html", "Chemistry"],
  ["/jamb-physics.html", "Physics"],
  ["/jamb-use-of-english.html", "Use of English"],
  ["/jamb-biology.html", "Biology"],
  ["/jamb-economics.html", "Economics"],
  ["/waec-syllabus.html", "WAEC syllabus"],
  ["/waec-cbt-practice.html", "WAEC practice"],
  ["/waec-biology.html", "WAEC Biology"],
  ["/waec-economics.html", "WAEC Economics"],
];

export default function Landing() {
  const navigate = useNavigate();
  const [profile, setProfile] = useState(() => loadProfile());
  const [screen, setScreen] = useState(() => {
    const p = loadProfile();
    if (p?.onboarded && p?.diagnostic) return "diagnosis";
    if (p?.onboarded) return "diagnostic";
    return "welcome";
  });
  const update = (patch) => {
    const next = { ...(profile || {}), ...patch };
    saveProfile(next);
    setProfile(next);
    return next;
  };
  const inFlow = screen !== "welcome";

  return (
    <div className="min-h-dvh bg-[#0B1210] text-white">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-4 py-5">
        <div className="flex items-center gap-2.5 text-lg font-extrabold tracking-tight">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-game-gradient text-white" aria-hidden="true">
            <GraduationCap className="h-5 w-5" />
          </span>
          Alpha Study
        </div>
        <nav className="flex items-center gap-2 text-sm" aria-label="Account">
          <a className="hidden rounded-full px-3 py-2 font-semibold text-gray-400 hover:text-white sm:block" href="/jamb-past-questions.html">Past questions</a>
          <a className="hidden rounded-full px-3 py-2 font-semibold text-gray-400 hover:text-white sm:block" href="/how-to-score-300-in-jamb.html">Score 300+</a>
          <Link className="inline-flex min-h-11 items-center rounded-full px-4 font-bold text-white hover:bg-white/5" to="/login">Log in</Link>
          <Link className="inline-flex min-h-11 items-center rounded-full bg-game-gradient px-5 font-bold text-white shadow-lift" to="/register">Start free</Link>
        </nav>
      </header>

      <main className="mx-auto max-w-5xl px-4">
        {/* ── Game entry card ─────────────────────────────────────── */}
        <section className="mx-auto max-w-2xl py-6 sm:py-10" aria-label="Start your 0 to 100 journey">
          {screen === "welcome" && (
            <>
              <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-600/10 px-4 py-1.5 text-sm font-bold text-emerald-300">
                <Trophy className="h-4 w-4" aria-hidden="true" /> Free WAEC &amp; JAMB preparation · No payment
              </p>
              <Welcome onStart={() => navigate("/register")} onLogin={() => navigate("/login")} />
              <p className="mt-5 flex items-center justify-center gap-2 text-center text-sm text-gray-400">
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                Honest scores always. We will never promise you a grade — we give you the system to earn it.
              </p>
              <div className="mt-8 grid grid-cols-2 gap-3 text-center sm:grid-cols-4">
                {[["920+", "questions in the bank"], ["8 subjects", "your WAEC path"], ["180 Qs", "full JAMB mock, 120 min"], ["0 → 100", "one gate at a time"]].map(([n, l]) => (
                  <div key={l} className="game-card px-3 py-4">
                    <div className="text-2xl font-extrabold text-emerald-400">{n}</div>
                    <div className="mt-1 text-xs text-gray-400">{l}</div>
                  </div>
                ))}
              </div>
            </>
          )}
          {screen === "onboarding" && (
            <Onboarding initial={profile} onBack={() => setScreen("welcome")}
              onDone={(p) => { update({ ...p, roadmapSeen: false }); setScreen("diagnostic"); }} />
          )}
          {screen === "diagnostic" && (
            <Diagnostic profile={profile} onBack={() => setScreen("onboarding")}
              onDone={(diagnostic) => { update({ diagnostic }); setScreen("diagnosis"); }} />
          )}
          {screen === "diagnosis" && (
            <>
              <Diagnosis profile={profile} onBack={() => setScreen("diagnostic")}
                ctaLabel="Create free account to save my roadmap"
                onRoadmap={() => navigate("/register")} />
              <p className="mt-4 text-center text-sm text-gray-400">
                Already have an account?{" "}
                <Link to="/login" className="font-bold text-emerald-400 underline-offset-2 hover:underline">
                  Log in — your diagnosis and roadmap are saved on this device and will be waiting.
                </Link>
              </p>
            </>
          )}
        </section>

        {!inFlow && (
          <>
            <section className="py-8">
              <h2 className="text-center text-2xl font-extrabold sm:text-3xl">Everything the best apps do. One free system.</h2>
              <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {FEATURES.map(({ icon: Icon, title, text }) => (
                  <article key={title} className="game-card p-5">
                    <Icon className="h-6 w-6 text-emerald-400" aria-hidden="true" />
                    <h3 className="mt-3 font-bold text-white">{title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-gray-400">{text}</p>
                  </article>
                ))}
              </div>
            </section>
            <section className="py-10">
              <h2 className="flex items-center justify-center gap-2 text-center text-2xl font-extrabold sm:text-3xl">
                <Target className="h-7 w-7 text-emerald-400" aria-hidden="true" /> From zero to brilliant, step by step
              </h2>
              <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  ["1. Diagnose", "Find your true level across your subjects — including foundations school skipped."],
                  ["2. Learn", "AI lessons teach each weak topic from zero, then you practise with real questions."],
                  ["3. Pass the gate", "Score 70%+ on each gate quiz to unlock the next topic. Fail, relearn, retry — gaps close for real."],
                  ["4. Prove it", "Finish the path, sit the final exam across all your subjects, earn your certificate."],
                ].map(([t, text]) => (
                  <div key={t} className="game-card p-5">
                    <h3 className="font-bold text-emerald-400">{t}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-gray-400">{text}</p>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}

        <section className="pb-14">
          <h2 className="text-xl font-extrabold">Free JAMB &amp; WAEC guides</h2>
          <nav className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold" aria-label="Guides">
            {GUIDES.map(([href, label]) => (
              <a key={href} className="text-emerald-400 hover:underline" href={href}>{label}</a>
            ))}
          </nav>
        </section>
      </main>

      <footer className="border-t border-white/5 py-6 text-center text-sm text-gray-500">
        Alpha Study · Free WAEC &amp; JAMB (UTME) preparation for Nigerian students · Mathematics · Chemistry · Physics · English · Biology · Economics · Government · Geography
      </footer>
    </div>
  );
}
