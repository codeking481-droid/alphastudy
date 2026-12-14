// Subject colours — static Tailwind class strings (never interpolated,
// so Tailwind's scanner always sees them).
// Calm muted subjects: English = sky, Mathematics = deep teal (indigo
// scale remapped in tailwind.config), Physics = sand, Chemistry = sage,
// Biology = aqua-green, Economics = clay.

const THEMES = {
  english: {
    key: "english",
    dot: "bg-sky-500",
    bar: "bg-sky-500",
    text: "text-sky-700",
    soft: "bg-sky-50",
    border: "border-sky-300",
    hoverBorder: "hover:border-sky-300",
    icon: "bg-sky-100 text-sky-700",
    accentBorder: "border-l-sky-500",
    chipActive: "bg-sky-600 text-white border-sky-600",
    selected: "border-sky-500 bg-sky-50",
    ring: "ring-sky-500",
  },
  mathematics: {
    key: "mathematics",
    dot: "bg-indigo-500",
    bar: "bg-indigo-500",
    text: "text-indigo-700",
    soft: "bg-indigo-50",
    border: "border-indigo-300",
    hoverBorder: "hover:border-indigo-300",
    icon: "bg-indigo-100 text-indigo-700",
    accentBorder: "border-l-indigo-500",
    chipActive: "bg-indigo-600 text-white border-indigo-600",
    selected: "border-indigo-500 bg-indigo-50",
    ring: "ring-indigo-500",
  },
  physics: {
    key: "physics",
    dot: "bg-amber-500",
    bar: "bg-amber-500",
    text: "text-amber-700",
    soft: "bg-amber-50",
    border: "border-amber-300",
    hoverBorder: "hover:border-amber-300",
    icon: "bg-amber-100 text-amber-700",
    accentBorder: "border-l-amber-500",
    chipActive: "bg-amber-600 text-white border-amber-600",
    selected: "border-amber-500 bg-amber-50",
    ring: "ring-amber-500",
  },
  chemistry: {
    key: "chemistry",
    dot: "bg-emerald-500",
    bar: "bg-emerald-500",
    text: "text-emerald-700",
    soft: "bg-emerald-50",
    border: "border-emerald-300",
    hoverBorder: "hover:border-emerald-300",
    icon: "bg-emerald-100 text-emerald-700",
    accentBorder: "border-l-emerald-500",
    chipActive: "bg-emerald-600 text-white border-emerald-600",
    selected: "border-emerald-500 bg-emerald-50",
    ring: "ring-emerald-500",
  },
  biology: {
    key: "biology", dot: "bg-teal-500", bar: "bg-teal-500", text: "text-teal-700",
    soft: "bg-teal-50", border: "border-teal-300", hoverBorder: "hover:border-teal-300",
    icon: "bg-teal-100 text-teal-700", accentBorder: "border-l-teal-500",
    chipActive: "bg-teal-600 text-white border-teal-600",
    selected: "border-teal-500 bg-teal-50", ring: "ring-teal-500",
  },
  economics: {
    key: "economics", dot: "bg-rose-500", bar: "bg-rose-500", text: "text-rose-700",
    soft: "bg-rose-50", border: "border-rose-300", hoverBorder: "hover:border-rose-300",
    icon: "bg-rose-100 text-rose-700", accentBorder: "border-l-rose-500",
    chipActive: "bg-rose-600 text-white border-rose-600",
    selected: "border-rose-500 bg-rose-50", ring: "ring-rose-500",
  },
  default: {
    key: "default",
    dot: "bg-indigo-500",
    bar: "bg-indigo-500",
    text: "text-indigo-700",
    soft: "bg-indigo-50",
    border: "border-indigo-300",
    hoverBorder: "hover:border-indigo-300",
    icon: "bg-indigo-100 text-indigo-600",
    accentBorder: "border-l-indigo-500",
    chipActive: "bg-indigo-600 text-white border-indigo-600",
    selected: "border-indigo-500 bg-indigo-50",
    ring: "ring-indigo-500",
  },
};

export function subjectTheme(subject) {
  const s = String(subject || "").toLowerCase();
  if (s.includes("english")) return THEMES.english;
  if (s.includes("math")) return THEMES.mathematics;
  if (s.includes("physics")) return THEMES.physics;
  if (s.includes("chem")) return THEMES.chemistry;
  if (s.includes("biolog")) return THEMES.biology;
  if (s.includes("econom")) return THEMES.economics;
  return THEMES.default;
}

/** Short label for tight chips/bars ("Use of English" → "English"). */
export function shortSubject(subject) {
  const s = String(subject || "");
  if (/english/i.test(s)) return "English";
  if (/math/i.test(s)) return "Maths";
  if (/economics/i.test(s)) return "Econs";
  if (/biology/i.test(s)) return "Biology";
  return s;
}
