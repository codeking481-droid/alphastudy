import React from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Sparkles, Timer, Layers, NotebookPen, Flame, Target,
  BookOpenCheck, Gauge, CalendarCheck2, ShieldCheck, WifiOff, Trophy,
} from "lucide-react";

// Public landing page (logged-out root). Honest transformation story:
// no fake testimonials, no guaranteed scores — the system and the work.
const FEATURES = [
  { icon: BookOpenCheck, title: "Real JAMB past questions", text: "2017–2025 questions labelled by year, with answers and teaching for every miss — not just an answer key." },
  { icon: Sparkles, title: "AI tutor from zero", text: "Every topic taught with analogy → worked example → JAMB trap → shortcut. Hint ladder and Socratic questions, never just the answer." },
  { icon: Timer, title: "Full CBT mock /400", text: "180 questions, 120 minutes, question grid, flag-for-review and calculator — the real UTME, before the real UTME." },
  { icon: Layers, title: "Flashcards that stick", text: "Formulas, reagents, vocabulary and your own mistakes become spaced-repetition cards scheduled before you forget." },
  { icon: NotebookPen, title: "Mistake notebook", text: "Every wrong answer is classified — concept, method, calculation, misreading, time — and returns until you beat it." },
  { icon: CalendarCheck2, title: "Daily plan to exam day", text: "Set your exam date and minutes per day. Each day mixes reviews, your weakest topic, new learning and speed work." },
  { icon: Gauge, title: "Speed drills", text: "60-second sprints and beat-your-best challenges train real CBT pace: about 40 seconds per question." },
  { icon: Flame, title: "Streaks & Road to 398", text: "XP, levels, combo and confetti make consistency addictive — while scores stay honest, never inflated." },
  { icon: Target, title: "WAEC syllabus journey", text: "English, Maths, Physics, Chemistry, Biology and Economics topic by topic in syllabus order — lessons, objective practice and theory/practical prep. No fake grade promises." },
  { icon: WifiOff, title: "Built for Nigeria", text: "Installable, works on low-end Android, offline shell, light on data. Your progress is saved to your account." },
];

const STEPS = [
  ["1. Diagnose", "Find your true level across the syllabus journey (302 JAMB focus topics, 474 WAEC topics) — including foundations school skipped."],
  ["2. Learn", "AI lessons teach each weak topic from zero, then you practise with real past questions."],
  ["3. Remember", "Flashcards and spaced review bring topics back right before you'd forget them."],
  ["4. Prove it", "Timed drills and full CBT mocks scored /400 show honest progress toward your target."],
];

export default function Landing() {
  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-4 py-5">
        <div className="text-lg font-extrabold tracking-tight">α Alpha Study</div>
        <nav className="flex items-center gap-2 text-sm">
          <a className="hidden rounded-full px-3 py-2 text-slate-300 hover:text-white sm:block" href="/jamb-past-questions.html">Past questions</a>
          <a className="hidden rounded-full px-3 py-2 text-slate-300 hover:text-white sm:block" href="/how-to-score-300-in-jamb.html">Score 300+</a>
          <Link className="rounded-full px-3 py-2 font-semibold text-slate-200 hover:text-white" to="/login">Log in</Link>
          <Link className="rounded-full bg-indigo-600 px-4 py-2 font-bold hover:bg-indigo-500" to="/register">Start free</Link>
        </nav>
      </header>

      <main className="mx-auto max-w-5xl px-4">
        <section className="py-10 text-center sm:py-16">
          <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mx-auto inline-flex items-center gap-2 rounded-full bg-indigo-500/15 px-4 py-1.5 text-sm font-semibold text-indigo-300">
            <Trophy className="h-4 w-4" /> Free JAMB & WAEC preparation · No payment
          </motion.p>
          <motion.h1 initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="mx-auto mt-5 max-w-3xl text-4xl font-extrabold leading-tight sm:text-5xl">
            School may have written you off.
            <span className="bg-gradient-to-r from-indigo-400 to-fuchsia-400 bg-clip-text text-transparent"> Alpha Study won't.</span>
          </motion.h1>
          <p className="mx-auto mt-5 max-w-2xl text-base text-slate-300 sm:text-lg">
            A complete JAMB + WAEC system that takes you from wherever you are — even zero — to brilliant:
            real past questions, an AI tutor, flashcards, a mistake notebook, speed drills and full
            CBT mocks scored /400, with a daily plan counting down to your exam.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link to="/register" className="rounded-full bg-indigo-600 px-7 py-3.5 text-base font-bold shadow-lg shadow-indigo-600/30 hover:bg-indigo-500">
              Start free — find my level
            </Link>
            <a href="/jamb-cbt-practice.html" className="rounded-full border border-slate-700 px-7 py-3.5 font-semibold text-slate-200 hover:border-slate-500">
              See the CBT mock
            </a>
          </div>
          <p className="mt-4 flex items-center justify-center gap-2 text-sm text-slate-400">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            Honest scores always. We will never promise you a score — we give you the system to earn it.
          </p>
          <div className="mx-auto mt-10 grid max-w-3xl grid-cols-2 gap-3 text-center sm:grid-cols-4">
            {[["920+", "questions in the bank"], ["474", "WAEC journey topics"], ["180 Qs", "full JAMB mock, 120 min"], ["/400", "scored like real JAMB"]].map(([n, l]) => (
              <div key={l} className="rounded-2xl bg-slate-900 px-3 py-4">
                <div className="text-2xl font-extrabold text-indigo-300">{n}</div>
                <div className="mt-1 text-xs text-slate-400">{l}</div>
              </div>
            ))}
          </div>
        </section>

        <section className="py-8">
          <h2 className="text-center text-2xl font-extrabold sm:text-3xl">Everything the best apps do. One free system.</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <article key={title} className="rounded-2xl bg-slate-900 p-5">
                <Icon className="h-6 w-6 text-indigo-400" />
                <h3 className="mt-3 font-bold">{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-400">{text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="py-10">
          <h2 className="flex items-center justify-center gap-2 text-center text-2xl font-extrabold sm:text-3xl">
            <Target className="h-7 w-7 text-fuchsia-400" /> From zero to brilliant, step by step
          </h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map(([t, text]) => (
              <div key={t} className="rounded-2xl border border-slate-800 p-5">
                <h3 className="font-bold text-indigo-300">{t}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-400">{text}</p>
              </div>
            ))}
          </div>
          <div className="mt-10 rounded-3xl bg-gradient-to-r from-indigo-700 to-fuchsia-700 p-8 text-center">
            <h2 className="text-2xl font-extrabold">Your first win takes two minutes.</h2>
            <p className="mx-auto mt-2 max-w-xl text-indigo-100">Create a free account, take the diagnostic teaser, and see your exact starting point and today's plan.</p>
            <Link to="/register" className="mt-6 inline-block rounded-full bg-white px-7 py-3.5 font-bold text-indigo-700 hover:bg-indigo-50">
              Start free now
            </Link>
          </div>
        </section>

        <section className="pb-14">
          <h2 className="text-xl font-extrabold">Free JAMB & WAEC guides</h2>
          <nav className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-indigo-300">
            <a className="hover:text-indigo-200" href="/jamb-past-questions.html">JAMB past questions</a>
            <a className="hover:text-indigo-200" href="/jamb-cbt-practice.html">JAMB CBT practice</a>
            <a className="hover:text-indigo-200" href="/how-to-score-300-in-jamb.html">How to score 300+</a>
            <a className="hover:text-indigo-200" href="/jamb-mathematics.html">Mathematics</a>
            <a className="hover:text-indigo-200" href="/jamb-chemistry.html">Chemistry</a>
            <a className="hover:text-indigo-200" href="/jamb-physics.html">Physics</a>
            <a className="hover:text-indigo-200" href="/jamb-use-of-english.html">Use of English</a>
            <a className="hover:text-indigo-200" href="/jamb-biology.html">Biology</a>
            <a className="hover:text-indigo-200" href="/jamb-economics.html">Economics</a>
            <a className="hover:text-indigo-200" href="/waec-syllabus.html">WAEC syllabus</a>
            <a className="hover:text-indigo-200" href="/waec-cbt-practice.html">WAEC practice</a>
            <a className="hover:text-indigo-200" href="/waec-biology.html">WAEC Biology</a>
            <a className="hover:text-indigo-200" href="/waec-economics.html">WAEC Economics</a>
          </nav>
        </section>
      </main>

      <footer className="border-t border-slate-800 py-6 text-center text-sm text-slate-500">
        Alpha Study · Free JAMB (UTME) & WAEC preparation for Nigerian students · Mathematics · Chemistry · Physics · English · Biology · Economics
      </footer>
    </div>
  );
}
