import React, { useState } from "react";
import { Check } from "lucide-react";
import { PrimaryButton, StepHeader, hoursOptions, jambCombos, onboardingLevels, waecChoices, displaySubject } from "./shared.jsx";

const DEFAULT_WAEC = ["Use of English", "Mathematics", "Physics", "Chemistry", "Biology", "Economics", "Government", "Geography"];

function OptionCard({ selected, onClick, title, desc }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={selected}
      className={`flex min-h-16 w-full items-center gap-3 rounded-3xl border px-5 py-4 text-left transition active:scale-[0.99] ${selected ? "border-emerald-500 bg-emerald-600/15" : "border-white/5 bg-[#151D1A] hover:border-emerald-500/40"}`}>
      <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border ${selected ? "border-emerald-500 bg-emerald-500 text-white" : "border-white/20 text-transparent"}`} aria-hidden="true">
        <Check className="h-4 w-4" />
      </span>
      <span>
        <span className="block font-bold text-white">{title}</span>
        {desc && <span className="mt-0.5 block text-sm text-gray-400">{desc}</span>}
      </span>
    </button>
  );
}

export default function Onboarding({ initial, onDone, onBack }) {
  const [step, setStep] = useState(0);
  const [level, setLevel] = useState(initial?.level || null);
  const [exam, setExam] = useState(initial?.exam || null);
  const [hours, setHours] = useState(initial?.hoursPerWeek || null);
  const [subjects, setSubjects] = useState(initial?.subjects?.length ? initial.subjects : DEFAULT_WAEC);
  const [comboId, setComboId] = useState(null);
  const levels = onboardingLevels();
  const hourOpts = hoursOptions();
  const choices = waecChoices();
  const combos = jambCombos();
  const titles = ["Tell us about you", "Which exam are you targeting?", "How many hours can you study weekly?",
    exam === "JAMB" ? "Pick your JAMB combination" : "Pick your 8 WAEC subjects"];
  const canNext = [!!level, !!exam, !!hours,
    exam === "JAMB" ? subjects.length >= 4 : subjects.length === 8][step];

  const toggleSubject = (s) => setSubjects((cur) => {
    if (cur.includes(s)) return cur.filter((x) => x !== s);
    if (cur.length >= 8) return cur;
    return [...cur, s];
  });
  const finish = () => onDone({
    onboarded: true, level, exam, hoursPerWeek: hours, subjects,
    pathChosen: exam === "JAMB" ? "JAMB" : "WAEC",
  });

  return (
    <div>
      <StepHeader step={2} total={9} title={titles[step]}
        onBack={step > 0 ? () => setStep(step - 1) : onBack} />
      <div className="mb-5 flex items-center gap-2" aria-label={`Onboarding question ${step + 1} of 4`}>
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={`h-1.5 flex-1 rounded-full transition ${i <= step ? "bg-emerald-500" : "bg-white/10"}`} />
        ))}
      </div>
      <p className="mb-4 text-center text-sm font-semibold text-gray-400">{step + 1} of 4</p>

      {step === 0 && (
        <div className="grid gap-3">
          <p className="text-center text-gray-400">What&apos;s your current level? Be honest — your path is built from here.</p>
          {levels.map((o) => (
            <OptionCard key={o.id} selected={level === o.id} onClick={() => setLevel(o.id)} title={o.label} desc={o.desc} />
          ))}
        </div>
      )}
      {step === 1 && (
        <div className="grid gap-3 sm:grid-cols-2">
          <OptionCard selected={exam === "WAEC"} onClick={() => { setExam("WAEC"); if (subjects.length < 8) setSubjects(DEFAULT_WAEC); }}
            title="WAEC" desc="8 subjects, topic by topic to A1s. Recommended foundation first." />
          <OptionCard selected={exam === "JAMB"} onClick={() => { setExam("JAMB"); setSubjects(combos[0].subjects); setComboId(combos[0].id); }}
            title="JAMB (UTME)" desc="English + 3 subjects, CBT pace, scored /400." />
        </div>
      )}
      {step === 2 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {hourOpts.map((o) => (
            <OptionCard key={o.id} selected={hours === o.hours} onClick={() => setHours(o.hours)}
              title={o.label} desc="per week — we size your roadmap to this" />
          ))}
        </div>
      )}
      {step === 3 && exam !== "JAMB" && (
        <div>
          <p className="mb-4 text-center text-gray-400">
            <span className={`font-extrabold ${subjects.length === 8 ? "text-emerald-400" : "text-white"}`}>{subjects.length} of 8</span> selected
            {subjects.length !== 8 && " — pick exactly 8"}
          </p>
          <div className="flex flex-wrap justify-center gap-2.5">
            {choices.map((s) => {
              const on = subjects.includes(s);
              return (
                <button key={s} type="button" aria-pressed={on} onClick={() => toggleSubject(s)}
                  className={`game-chip ${on ? "game-chip-on" : ""} ${!on && subjects.length >= 8 ? "opacity-40" : ""}`}>
                  {on && <Check className="h-4 w-4 text-emerald-400" aria-hidden="true" />}
                  {displaySubject("WAEC", s)}
                </button>
              );
            })}
          </div>
          <p className="mt-4 text-center text-xs text-gray-500">English Language and General Mathematics are compulsory in WAEC — keep them in your 8.</p>
        </div>
      )}
      {step === 3 && exam === "JAMB" && (
        <div className="grid gap-3">
          {combos.map((c) => (
            <OptionCard key={c.id} selected={comboId === c.id}
              onClick={() => { setComboId(c.id); setSubjects(c.subjects); }}
              title={c.label} desc={c.subjects.map((s) => displaySubject("JAMB", s)).join(" · ")} />
          ))}
        </div>
      )}

      <div className="mt-7">
        <PrimaryButton disabled={!canNext}
          onClick={() => (step < 3 ? setStep(step + 1) : finish())}>
          {step < 3 ? "Continue" : "See your level"}
        </PrimaryButton>
      </div>
    </div>
  );
}
