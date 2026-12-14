// Generates static, crawlable SEO guide pages + sitemap into public/.
// These are real, useful guides (not doorway pages): each teaches something
// concrete about JAMB preparation and links into the free app.
// Run: node scripts/gen-seo-pages.mjs   (output committed; Vite copies
// public/ into dist/, Fastify serves the files directly.)
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pub = join(root, 'public');
mkdirSync(pub, { recursive: true });
const SITE = 'https://alphastudy.is-pro.dev';
const today = new Date().toISOString().slice(0, 10);

// Dark premium green theme, matching the app's game shell refs:
// near-black green background, emerald accents/buttons, soft card
// surfaces. Content/URLs are untouched by the restyle.
const css = `
:root{color-scheme:dark;--bg:#0B1210;--surface:#121E1A;--surface2:#16241F;--ink:#E9F3EE;--muted:#A7BDB2;--emerald:#10B981;--emerald-bright:#34D399;--emerald-soft:#6EE7B7;--border:rgba(110,231,183,.16)}
*{box-sizing:border-box}body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;background:var(--bg);color:var(--ink);line-height:1.65;-webkit-font-smoothing:antialiased}
::selection{background:rgba(16,185,129,.35)}
header{background:radial-gradient(720px 340px at 18% -10%,rgba(16,185,129,.28),transparent 60%),radial-gradient(560px 300px at 95% 0%,rgba(52,211,153,.14),transparent 55%),linear-gradient(180deg,#0E1A16,#0B1210);border-bottom:1px solid var(--border);color:var(--ink);padding:2.6rem 1rem 2.2rem}
.wrap{max-width:760px;margin:0 auto;padding:0 1rem}
header .wrap{padding:0}h1{font-size:clamp(1.7rem,4.5vw,2.3rem);line-height:1.2;margin:.5rem 0;letter-spacing:-.01em}
header p{color:var(--muted)}
.brand{font-weight:800;letter-spacing:.02em;color:var(--emerald-soft)}.brand a{color:var(--ink);text-decoration:none}
main{padding:1.6rem 0 3rem}h2{margin-top:2.1rem;font-size:1.3rem;letter-spacing:-.01em}h3{margin-top:1.4rem}
a{color:var(--emerald-soft)}a:hover{color:var(--emerald-bright)}
a:focus-visible{outline:2px solid var(--emerald-bright);outline-offset:2px;border-radius:4px}
.card{background:linear-gradient(180deg,var(--surface2),var(--surface));border:1px solid var(--border);border-radius:18px;padding:1.2rem 1.4rem;margin:1.4rem 0;box-shadow:0 18px 40px rgba(0,0,0,.35)}
.card h2{margin-top:.2rem}
.cta{display:inline-block;background:linear-gradient(180deg,var(--emerald-bright),var(--emerald));color:#04120C;font-weight:800;padding:.85rem 1.5rem;border-radius:999px;text-decoration:none;margin:.6rem 0;box-shadow:0 10px 26px rgba(16,185,129,.32)}
.cta:hover{background:linear-gradient(180deg,#4ADE80,var(--emerald-bright));color:#04120C}
ul,ol{padding-left:1.2rem}li{margin:.35rem 0}li::marker{color:var(--emerald-bright)}
strong{color:#fff}
.muted{color:var(--muted)}footer{border-top:1px solid var(--border);padding:1.4rem 0;color:var(--muted);font-size:.92rem}
nav.guides{display:flex;flex-wrap:wrap;gap:.55rem}
nav.guides a{background:var(--surface);border:1px solid var(--border);border-radius:999px;padding:.45rem .9rem;text-decoration:none;font-size:.93rem}
nav.guides a:hover{border-color:rgba(110,231,183,.45);background:var(--surface2)}
table{border-collapse:collapse;width:100%;margin:1rem 0;background:var(--surface);border-radius:12px;overflow:hidden}
td,th{border:1px solid var(--border);padding:.55rem .75rem;text-align:left}
th{background:rgba(16,185,129,.14);color:var(--emerald-soft)}
`;

const guides = [
  ['/jamb-past-questions.html', 'JAMB Past Questions (2017–2025) — Free Practice with Answers'],
  ['/jamb-cbt-practice.html', 'JAMB CBT Practice — Full Mock Exam, 180 Questions, Scored /400'],
  ['/how-to-score-300-in-jamb.html', 'How to Score 300+ in JAMB — An Honest Study System'],
  ['/jamb-mathematics.html', 'JAMB Mathematics — Topics, Past Questions & How to Master Them'],
  ['/jamb-chemistry.html', 'JAMB Chemistry — Topics, Past Questions & How to Master Them'],
  ['/jamb-physics.html', 'JAMB Physics — Topics, Past Questions & How to Master Them'],
  ['/jamb-use-of-english.html', 'JAMB Use of English — 60 Questions: How to Score High'],
  ['/jamb-biology.html', 'JAMB Biology — Topics, Practice & How to Master Them'],
  ['/jamb-economics.html', 'JAMB Economics — Topics, Practice & How to Master Them'],
  ['/waec-syllabus.html', 'WAEC Syllabus — Guided Journey for 6 Subjects'],
  ['/waec-cbt-practice.html', 'WAEC Objective Practice — Timed Questions & Theory Prep'],
  ['/waec-biology.html', 'WAEC Biology — Syllabus Journey, Practical Prep & Practice'],
  ['/waec-economics.html', 'WAEC Economics — Syllabus Journey, Data Response & Practice'],
];

function page({ path, title, description, h1, body, faq }) {
  const faqLd = faq ? `<script type="application/ld+json">${JSON.stringify({
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
  })}</script>` : '';
  const nav = guides.filter(([p]) => p !== path)
    .map(([p, t]) => `<a href="${p}">${t.split('—')[0].trim()}</a>`).join('');
  return `<!doctype html>
<html lang="en-NG">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<meta name="theme-color" content="#0B1210" />
<title>${title} | Alpha Study</title>
<meta name="description" content="${description}" />
<meta name="robots" content="index, follow" />
<link rel="canonical" href="${SITE}${path}" />
<link rel="icon" type="image/svg+xml" href="/favicon.svg" />
<meta property="og:type" content="article" />
<meta property="og:site_name" content="Alpha Study" />
<meta property="og:title" content="${title}" />
<meta property="og:description" content="${description}" />
<meta property="og:url" content="${SITE}${path}" />
<meta property="og:image" content="${SITE}/icon-512.png" />
<meta name="twitter:card" content="summary" />
<style>${css}</style>
${faqLd}
</head>
<body>
<header><div class="wrap">
<p class="brand"><a href="/">α Alpha Study</a> · Free JAMB & WAEC preparation</p>
<h1>${h1}</h1>
<p>JAMB past questions & CBT mocks /400 · WAEC syllabus journey · AI tutor · flashcards · daily plan</p>
<a class="cta" href="/register">Start free — no payment</a>
</div></header>
<main><div class="wrap">
${body}
<div class="card">
<h2>Study it properly, free</h2>
<p>Alpha Study turns this guide into a daily system: a diagnostic finds your level, lessons teach each topic from zero, past questions and flashcards make it stick, and full CBT mocks prove your score honestly — no fake readiness, no guaranteed-score lies.</p>
<a class="cta" href="/register">Create free account</a>
<p class="muted">Works on low-end Android. Installable. Your progress is saved.</p>
</div>
<h2>More JAMB & WAEC guides</h2>
<nav class="guides">${nav}</nav>
</div></main>
<footer><div class="wrap">Alpha Study — free JAMB (UTME) and WAEC preparation for Nigerian students. Aiming high takes honest work; we give you the system, you bring the consistency. <a href="/">alphastudy.is-pro.dev</a></div></footer>
</body>
</html>
`;
}

const pages = [
  {
    path: '/jamb-past-questions.html',
    title: 'JAMB Past Questions (2017–2025) — Free Practice with Answers',
    description: 'Practise real JAMB UTME past questions from 2017–2025 in Mathematics, Chemistry, Physics and Use of English, with answers, explanations and topic tracking. Free on Alpha Study.',
    h1: 'JAMB Past Questions with Answers — Practise the Real Thing',
    faq: [
      ['Are these real JAMB past questions?', 'Yes. Alpha Study includes real JAMB UTME questions from 2017–2025, each labelled with its exam year, across Mathematics, Chemistry, Physics and Use of English.'],
      ['How many questions are in JAMB UTME?', '180 questions in 120 minutes: 60 Use of English plus 40 each for your three other subjects. Each subject is scored out of 100, total 400.'],
      ['Is practising past questions enough to pass JAMB?', 'Past questions are essential but not enough alone. You also need topic mastery, spaced review so you do not forget, mistake correction, and timed CBT practice at real exam pace.'],
    ],
    body: `
<p>JAMB repeats ideas, traps and even whole question styles across years. A student who has worked through real past questions — <strong>and understood why each wrong option is wrong</strong> — walks into the CBT hall recognising the exam instead of fearing it.</p>
<h2>What Alpha Study gives you</h2>
<ul>
<li><strong>Real JAMB questions, 2017–2025</strong>, labelled by year, in Mathematics, Chemistry, Physics and Use of English.</li>
<li><strong>Answers with teaching</strong>: every miss becomes a lesson — analogy, worked example, the trap JAMB set, and the shortcut.</li>
<li><strong>Topic tracking</strong>: questions are mapped to a 302-topic syllabus map, so you see exactly which topics are costing you marks.</li>
<li><strong>Mistake notebook</strong>: your wrong questions return in a retry queue until you beat them in mixed, timed conditions.</li>
<li><strong>Honest scores</strong>: practice accuracy is never dressed up as a predicted JAMB score. Full mocks are scored /400 like the real exam.</li>
</ul>
<h2>How to use past questions the right way</h2>
<ol>
<li><strong>Attempt first, always.</strong> Reading questions with answers showing teaches recognition, not recall. Cover the answer, commit to an option, then check.</li>
<li><strong>Classify every miss</strong>: didn't know it, chose the wrong method, calculation slip, unit/sign error, misread, or ran out of time. Each type needs a different fix.</li>
<li><strong>Retry after a delay</strong>, mixed with other topics — not immediately, when you only remember the answer letter.</li>
<li><strong>Train at exam pace</strong>: 180 questions in 120 minutes is about 40 seconds per question. Accuracy first, then speed.</li>
</ol>
<h2>The UTME format you are training for</h2>
<table><tr><th>Subject</th><th>Questions</th><th>Score</th></tr>
<tr><td>Use of English</td><td>60</td><td>/100</td></tr>
<tr><td>Subject 2</td><td>40</td><td>/100</td></tr>
<tr><td>Subject 3</td><td>40</td><td>/100</td></tr>
<tr><td>Subject 4</td><td>40</td><td>/100</td></tr>
<tr><td><strong>Total</strong></td><td><strong>180 in 120 minutes</strong></td><td><strong>/400</strong></td></tr></table>`,
  },
  {
    path: '/jamb-cbt-practice.html',
    title: 'JAMB CBT Practice — Full Mock Exam, 180 Questions, Scored /400',
    description: 'Free JAMB CBT mock exam practice: 180 questions, 120 minutes, question grid, flag-for-review, calculator, scored out of 400 — exactly like the real UTME. Plus speed drills and past questions.',
    h1: 'JAMB CBT Practice — Sit the Real Exam Before the Real Exam',
    faq: [
      ['How long is the JAMB CBT exam?', '120 minutes for 180 questions: 60 Use of English and 40 each for three other subjects, scored out of 400 total.'],
      ['Can I practise JAMB CBT on my phone?', 'Yes. Alpha Study runs in your phone browser, is installable like an app, and is designed for low-end Android phones and poor network.'],
      ['What is a good JAMB mock score?', 'Treat mocks as measurement, not prophecy. Track your trend across several full mocks with unseen questions; a rising trend under timed conditions is the honest signal.'],
    ],
    body: `
<p>Most students lose marks in JAMB not because they know nothing, but because the CBT hall is the first time they meet 180 questions, a ticking clock and a question grid together. CBT practice removes that shock.</p>
<h2>Alpha Study's full mock mirrors the real UTME</h2>
<ul>
<li><strong>180 questions, 120 minutes</strong> — 60 Use of English + 40 + 40 + 40.</li>
<li><strong>Scored /100 per subject, /400 total</strong>, like JAMB.</li>
<li><strong>Question grid and flag-for-review</strong>, subject switching, and an on-screen calculator.</li>
<li><strong>Early submit that actually submits</strong>, with your result shown first.</li>
<li><strong>Mistake autopsy after every mock</strong>: each wrong answer is classified and fed into spaced review, so the next mock is genuinely better.</li>
</ul>
<h2>Speed training between mocks</h2>
<p>Full mocks measure; drills build. Alpha Study's speed drills train realistic pace — about 30 seconds per English question and 45 seconds per calculation question — with combo feedback for fast correct answers. Beat-your-best challenges and 60-second sprints make pace training addictive instead of dreadful.</p>
<h2>CBT exam-day strategy</h2>
<ul>
<li>Answer easy questions first across all subjects; flag anything that needs more than a minute.</li>
<li>Never leave blanks — there is no negative marking in UTME, so an educated guess beats an empty answer.</li>
<li>Watch the clock per subject, not just overall: English is 60 questions, so it deserves the largest share of your 120 minutes.</li>
<li>Use your final minutes on flagged questions, starting with the ones you were closest to solving.</li>
</ul>`,
  },
  {
    path: '/how-to-score-300-in-jamb.html',
    title: 'How to Score 300+ in JAMB — An Honest Study System',
    description: 'How to score 300 or above in JAMB UTME: diagnostic, foundation repair, topic mastery, past questions, spaced review, speed drills and full CBT mocks. No shortcuts promised — a system that works.',
    h1: 'How to Score 300+ in JAMB — The Honest System',
    faq: [
      ['Can anyone score 300 in JAMB?', '300/400 means averaging 75/100 across four subjects. It is demanding but achievable for a student who repairs foundations, masters the syllabus topic by topic, practises real past questions and trains CBT speed consistently. No app can guarantee it.'],
      ['How many hours should I study daily for JAMB?', 'Consistency beats marathon sessions. Even 45–90 focused minutes daily, following a plan that mixes review, weak topics, new topics and speed work, compounds powerfully over months.'],
      ['What subjects should I focus on?', 'All four count equally toward 400, and Use of English is compulsory with the most questions (60). Your weakest subject usually holds the cheapest marks to gain.'],
    ],
    body: `
<p>300/400 is an average of 75 in each subject. Students who reach it are rarely the ones who "read everything" — they are the ones who found their gaps early, fixed them topic by topic, and practised under exam conditions until speed felt normal. Here is that system.</p>
<h2>1. Diagnose before you study</h2>
<p>Studying topics you already know feels good and changes nothing. Start with a diagnostic across the syllabus so your plan attacks real weaknesses — including foundation gaps below JAMB level that school may have skipped.</p>
<h2>2. Master topics, don't just cover them</h2>
<p>For each topic: learn it with a worked example, practise until you can score highly across separate sessions, then prove it again later in mixed timed sets. If a topic collapses a week later, it was never mastered — spaced review catches that.</p>
<h2>3. Live on real past questions</h2>
<p>JAMB's traps repeat: unit conversions, sign errors, "except" questions, tempting half-true options. Real past questions with explanations teach you the examiner's mind.</p>
<h2>4. Keep a mistake notebook</h2>
<p>Every wrong answer has a cause — concept, method choice, calculation, misreading, time. Fixing your top two error types often gains more marks than learning new topics.</p>
<h2>5. Train speed deliberately</h2>
<p>180 questions in 120 minutes. Short daily speed drills and regular full mocks turn pace into habit, so knowledge actually converts into answered questions.</p>
<h2>6. Follow a daily plan to exam day</h2>
<p>Set your exam date and minutes per day. Each day should mix due reviews, your weakest topic, one new topic and a speed set. Small daily wins, streaks and visible progress keep motivation alive when willpower fades.</p>
<p>Alpha Study runs this whole system for free — diagnostic, AI lessons from zero, 302-topic mastery map, real past questions, flashcards, mistake notebook, speed drills, full CBT mocks /400 and a daily plan counting down to your exam.</p>`,
  },
  {
    path: '/jamb-mathematics.html',
    title: 'JAMB Mathematics — Topics, Past Questions & How to Master Them',
    description: 'JAMB Mathematics preparation: syllabus topics, real past questions with answers, formula recall, speed drills and AI lessons from foundation level. Free on Alpha Study.',
    h1: 'JAMB Mathematics — From Fear to Fast, Accurate Marks',
    body: `
<p>JAMB Mathematics rewards students who recognise the method quickly and calculate cleanly. The questions are rarely the hardest version of a topic — they are the version where one trap (a unit, a sign, a swapped ratio) separates 40/40 from 25/40.</p>
<h2>High-yield areas to master</h2>
<ul>
<li>Number bases, fractions, indices and logarithms</li>
<li>Quadratic equations, simultaneous equations, inequalities</li>
<li>Sequences and series (AP/GP), binomial expansion</li>
<li>Trigonometry, bearings, mensuration and geometry</li>
<li>Coordinate geometry, differentiation and integration basics</li>
<li>Statistics, probability, sets and logic</li>
</ul>
<h2>How Alpha Study teaches it</h2>
<p>Each topic starts below JAMB level if your diagnostic says you need it, then builds with analogy → worked example → JAMB trap → shortcut. Formula flashcards with spaced repetition keep identities and standard results at instant recall, and interleaved mixed practice trains the real skill: choosing the right method when the topic is not announced.</p>
<h2>Speed rules for Maths</h2>
<ul>
<li>If a question needs more than about 90 seconds, flag it and move — return with leftover time.</li>
<li>Check options before full calculation; sometimes estimation or substitution eliminates three options in seconds.</li>
<li>Write units and signs deliberately; most "careless" marks die there.</li>
</ul>`,
  },
  {
    path: '/jamb-chemistry.html',
    title: 'JAMB Chemistry — Topics, Past Questions & How to Master Them',
    description: 'JAMB Chemistry preparation: real past questions with answers, reactions and tests flashcards, calculation drills and AI lessons from foundation level. Free on Alpha Study.',
    h1: 'JAMB Chemistry — Facts, Reactions and Calculations That Stick',
    body: `
<p>Chemistry is two exams in one: memory (tests, colours, reagents, trends) and calculation (moles, concentrations, gas laws, electrolysis). Students who separate the two — flashcards for facts, drills for calculations — improve fastest.</p>
<h2>High-yield areas to master</h2>
<ul>
<li>Atomic structure, periodic trends, bonding</li>
<li>The mole concept, stoichiometry, gas laws</li>
<li>Acids, bases, salts, titration calculations</li>
<li>Electrochemistry and electrolysis calculations</li>
<li>Organic chemistry: homologous series, reactions, tests</li>
<li>Qualitative analysis: gas tests, flame colours, ion tests</li>
</ul>
<h2>How Alpha Study teaches it</h2>
<p>Fact-heavy topics become spaced-repetition flashcards (reagents, colours, tests, trends) so recall is automatic. Calculation topics get worked examples with unit discipline, then changed-number retries until the method is yours. Real past questions show exactly how JAMB phrases each trap.</p>
<h2>Chemistry traps to respect</h2>
<ul>
<li>Balancing equations before mole ratios — always.</li>
<li>Converting cm³ to dm³ and temperatures to kelvin before substituting.</li>
<li>"Least/most" and "except" wording in fact questions.</li>
</ul>`,
  },
  {
    path: '/jamb-physics.html',
    title: 'JAMB Physics — Topics, Past Questions & How to Master Them',
    description: 'JAMB Physics preparation: real past questions with answers, formula sheets with recall drills, unit-conversion training and AI lessons from foundation level. Free on Alpha Study.',
    h1: 'JAMB Physics — Formulas, Units and Method Choice',
    body: `
<p>Physics marks are usually lost in three places: choosing the wrong formula, mixing units, and arithmetic slips. All three are trainable. JAMB Physics is 40 questions where method recognition speed matters as much as knowledge.</p>
<h2>High-yield areas to master</h2>
<ul>
<li>Mechanics: motion, forces, energy, momentum, circular motion</li>
<li>Waves, sound and optics (lenses, mirrors, refraction)</li>
<li>Electricity: circuits, resistance, power, electromagnetism</li>
<li>Heat and thermodynamics basics</li>
<li>Modern physics: photoelectric effect, radioactivity, atomic models</li>
<li>Measurement, dimensions and graph interpretation</li>
</ul>
<h2>How Alpha Study teaches it</h2>
<p>Formula sheets per topic pair with recall drills — you must produce the formula before you see it. Lessons emphasise "why this formula" (what is given, what is missing), and mistake classification separates unit errors from concept errors so your fix is targeted.</p>
<h2>Physics speed rules</h2>
<ul>
<li>Convert every quantity to SI units before touching the formula.</li>
<li>Estimate the size of the answer; if your result is absurd, a unit or power of ten is wrong.</li>
<li>Graph questions: slope and area meanings answer half of them without calculation.</li>
</ul>`,
  },
  {
    path: '/jamb-use-of-english.html',
    title: 'JAMB Use of English — 60 Questions: How to Score High',
    description: 'JAMB Use of English preparation: comprehension, cloze, lexis and structure, oral forms and the prescribed novel — with real past questions and vocabulary flashcards. Free on Alpha Study.',
    h1: 'JAMB Use of English — The 60-Question Subject That Decides Totals',
    body: `
<p>Use of English is compulsory and carries the most questions — 60 of your 180. A student scoring 85 in English starts every total 20 marks ahead of one scoring 65, before the other subjects begin.</p>
<h2>What the paper tests</h2>
<ul>
<li>Comprehension passages (read for the question, not for pleasure)</li>
<li>Cloze passages — grammar and meaning in context</li>
<li>Lexis and structure: synonyms, antonyms, concord, idioms, phrasal verbs</li>
<li>Oral forms: stress, vowel and consonant sounds, rhymes</li>
<li>The prescribed novel / literary text for your year</li>
</ul>
<h2>How Alpha Study trains it</h2>
<p>Vocabulary and idioms become spaced flashcards; grammar rules get example-and-trap lessons; comprehension practice teaches scanning for the exact line that answers each question. Real past questions expose JAMB's favourite distractors — options that are true statements but do not answer the question asked.</p>
<h2>English pace strategy</h2>
<ul>
<li>Do lexis/structure first — they are fast marks.</li>
<li>Read comprehension questions before the passage, then hunt answers.</li>
<li>Never spend three minutes on one vocabulary item; flag and return.</li>
</ul>`,
  },
];

pages.push(
  {
    path: '/about.html',
    title: 'About Alpha Study — Free JAMB Preparation Built for Struggling Students',
    description: 'Alpha Study is a free JAMB UTME preparation app built in Nigeria for students school may have written off: diagnostic, AI tutor, real past questions, CBT mocks and honest progress.',
    h1: 'About Alpha Study',
    body: `
<p>Alpha Study was built for one student: the one school called dull, the one who feels too far behind to catch up. We believe that student is usually not incapable — they were never given a system that finds their exact gaps, teaches from zero without shame, and makes daily consistency feel like a game worth winning.</p>
<h2>How it works</h2>
<ul>
<li>A diagnostic maps your level across 302 syllabus topics in Mathematics, Chemistry, Physics and Use of English.</li>
<li>An AI tutor teaches weak topics with analogy, worked example, JAMB trap and shortcut — hints before answers, so you actually learn.</li>
<li>Real JAMB past questions (2017–2025), flashcards with spaced repetition, a mistake notebook and speed drills build memory and pace.</li>
<li>Full CBT mocks (180 questions, 120 minutes, scored /400) measure progress honestly. We never inflate readiness or guarantee scores.</li>
</ul>
<h2>Honesty commitments</h2>
<ul>
<li>No guaranteed-score claims. Anyone promising you 398 is selling you a lie; we give you the system to earn your best score.</li>
<li>AI explanations are grounded in our question bank and curriculum; answer keys are checked, and students can report errors.</li>
<li>Free core learning: past questions, lessons, flashcards, mocks and the daily plan cost nothing.</li>
</ul>
<p>Questions or corrections: reach us through the app. If you spot a wrong answer or explanation, report it — accuracy is our reputation.</p>`,
  },
  {
    path: '/privacy.html',
    title: 'Privacy Policy — Alpha Study',
    description: 'Alpha Study privacy policy: what data we store (account email, learning progress), why, and your rights. We do not sell student data.',
    h1: 'Privacy Policy',
    body: `
<p><em>Last updated: 14 December 2026.</em></p>
<h2>What we store</h2>
<ul>
<li><strong>Account:</strong> your email address and a securely hashed password (never the password itself).</li>
<li><strong>Learning progress:</strong> diagnostic results, topic mastery, answers, mistakes, mock scores, streaks and notes — so the app can teach you at your level across devices.</li>
<li><strong>Chat with the AI tutor:</strong> messages you send in the app, used to generate teaching responses.</li>
</ul>
<h2>What we never do</h2>
<ul>
<li>We do not sell your data to advertisers or third parties.</li>
<li>Leaderboards show only a privacy-safe display name (first name + initial), never your email.</li>
<li>Parent/mentor share links contain only the progress summary you choose to share.</li>
</ul>
<h2>Third-party services</h2>
<p>AI teaching responses are generated via Groq's API; past questions are sourced via ALOC. Your account email and password are never sent to these services.</p>
<h2>Your rights</h2>
<p>You may request deletion of your account and learning data at any time through the app. Deleting your account removes your progress records from our database.</p>
<h2>Cookies and local storage</h2>
<p>We use browser local storage to keep you signed in and to cache your progress for offline use. We do not use advertising trackers.</p>`,
  },
);

pages.push(
  {
    path: '/waec-syllabus.html',
    title: 'WAEC Syllabus — Guided Journey for English, Maths, Physics, Chemistry, Biology & Economics',
    description: 'Study the full WAEC (WASSCE) syllabus topic by topic in order: English Language, General Mathematics, Physics, Chemistry, Biology and Economics — lessons, objective practice and theory/practical preparation, free on Alpha Study.',
    h1: 'WAEC Syllabus — Every Topic, In Order, With a Guide',
    faq: [
      ['Which WAEC subjects does Alpha Study cover?', 'English Language, General Mathematics, Physics, Chemistry, Biology and Economics, each as an ordered syllabus journey from foundation level.'],
      ['Does Alpha Study predict WAEC grades?', 'No. We show honest progress — topics started, proficient and mastered — and never promise A1 or any grade.'],
      ['Does it include WAEC past questions or a WAEC mock?', 'Not yet, and we say so plainly. WAEC v1 is the syllabus journey, lessons, original objective practice and theory/practical preparation.'],
    ],
    body: `
<p>WAEC rewards coverage: essay, comprehension and summary in English; drawn construction and loci in General Mathematics; practical papers in Physics, Chemistry and Biology; data-response essays in Economics. Alpha Study's <strong>WAEC track</strong> lays the whole syllabus out topic by topic, in order, so you always know what comes next and what is still locked behind a foundation you have not built yet.</p>
<h2>The six WAEC journeys</h2>
<ul>
<li><strong>English Language</strong> — lexis and structure, essay writing (letter, speech, narrative, argument, report, article), comprehension, summary technique and Test of Orals depth.</li>
<li><strong>General Mathematics</strong> — number, algebra, mensuration, geometry, construction and loci, longitude and latitude, trigonometry, statistics, vectors and introductory calculus, plus theory-paper shown-working technique.</li>
<li><strong>Physics</strong> — mechanics, heat, waves, fields, atomic physics, plus practical preparation: pendulum, graph plotting, optics bench and circuits.</li>
<li><strong>Chemistry</strong> — physical, organic and Nigeria Section C inorganic depth, plus practical preparation: titrations, qualitative analysis and functional-group tests.</li>
<li><strong>Biology</strong> — cell, systems, ecology, genetics and evolution, Nigeria Section C habitats and agriculture, plus specimen, drawing and fieldwork practical preparation.</li>
<li><strong>Economics</strong> — price theory, production, markets, national income, money, public finance, ECOWAS and West African institutions, plus data-response essay technique.</li>
</ul>
<h2>How the journey works</h2>
<ol>
<li>Pick WAEC in the Journey tab and choose a subject.</li>
<li>Topics unlock in syllabus order as prerequisites reach the bar — no skipping foundations.</li>
<li>Each topic chains lesson → practice → mastery check, and Resume always returns you to where you stopped.</li>
<li>Progress is honest: started, proficient-or-better and mastered percentages over every topic in the subject.</li>
</ol>
<p>Switching between JAMB and WAEC tracks keeps evidence separate, so neither score is inflated by the other.</p>`,
  },
  {
    path: '/waec-cbt-practice.html',
    title: 'WAEC Objective Practice — Timed Questions, Lessons & Theory/Practical Prep',
    description: 'Practise WAEC objective questions with original practice sets, AI lessons, flashcards and theory/practical preparation for English, Maths, Physics, Chemistry, Biology and Economics. Honest scope: no WAEC mock or past-question claims yet.',
    h1: 'WAEC Practice — Objective Questions Plus Theory & Practical Prep',
    faq: [
      ['Is this a WAEC mock exam?', 'No. WAEC papers mix objective, theory and practical, so a fake MCQ-only mock would mislead you. We offer timed objective practice plus theory/practical preparation, and label it exactly that.'],
      ['Are the questions WAEC past questions?', 'No. WAEC practice questions on Alpha Study are original practice, labelled as such. JAMB past questions are labelled separately by year.'],
    ],
    body: `
<p>WAEC objective papers are only part of your grade — theory and practical papers carry heavy marks. Training only MCQs and calling it WAEC preparation would be dishonest, so Alpha Study splits the work properly.</p>
<h2>What you practise here</h2>
<ul>
<li><strong>Timed objective practice</strong> per topic, with explanations and mistake tracking.</li>
<li><strong>Theory preparation</strong>: essay structure and marking points in English and Economics, shown-working technique in Mathematics, definitions and derivations in Physics and Chemistry.</li>
<li><strong>Practical preparation</strong>: titration technique, qualitative analysis, specimen identification, biological drawing, pendulum and circuit experiments — the skills and precautions examiners reward.</li>
<li><strong>Flashcards</strong> for facts, formulas and definitions across all six subjects.</li>
</ul>
<h2>How to prepare for the real papers</h2>
<ul>
<li>Cover the syllabus in order first; objective speed means little with topic holes.</li>
<li>Practise writing: one essay or theory answer weekly, timed, with marking-point structure.</li>
<li>Rehearse practical routines on paper — apparatus, readings table, graph, precautions — before the lab.</li>
</ul>`,
  },
  {
    path: '/waec-biology.html',
    title: 'WAEC Biology — Syllabus Journey, Practical Prep & Objective Practice',
    description: 'WAEC Biology preparation: full syllabus journey from cell biology to ecology, genetics and Nigeria Section C, with practical preparation, flashcards and original objective practice. Free on Alpha Study.',
    h1: 'WAEC Biology — From Cell to Ecosystem, Topic by Topic',
    body: `
<p>WAEC Biology spans classification, cell biology, support and transport, respiration, excretion, coordination, reproduction, nutrition, ecology, microorganisms, heredity and evolution — plus Nigeria Section C depth on habitats, nutrient cycles, agriculture and disease, and a practical paper testing specimens, drawing and experiments.</p>
<h2>How Alpha Study teaches it</h2>
<ul>
<li>An ordered journey of 79 topics from foundation level, unlocking as prerequisites are proven.</li>
<li>Lessons with analogy and trap warnings, then objective practice and mastery checks.</li>
<li>Practical preparation: specimen identification, biological drawing, food tests, quadrat sampling, microscopy and osmosis experiments.</li>
<li>Fact flashcards for definitions, cycles and comparisons examiners love.</li>
</ul>
<h2>High-yield habits</h2>
<ul>
<li>Draw and label diagrams from memory — heart, nephron, eye, flower.</li>
<li>Learn cycles as flows: nitrogen, carbon, water.</li>
<li>For genetics, always show the cross; method marks exist in theory too.</li>
</ul>`,
  },
  {
    path: '/waec-economics.html',
    title: 'WAEC Economics — Syllabus Journey, Data Response & Objective Practice',
    description: 'WAEC Economics preparation: demand and supply, markets, national income, money, public finance, ECOWAS and West African resources — with data-response technique, flashcards and original objective practice. Free on Alpha Study.',
    h1: 'WAEC Economics — Price Theory to ECOWAS, In Order',
    body: `
<p>WAEC Economics moves from scarcity and price theory through production, markets, business organisations, agriculture and industry, to national income, money and inflation, public finance, development, international trade, ECOWAS and the natural resources of West Africa. Paper 2 rewards data-response and essay structure as much as knowledge.</p>
<h2>How Alpha Study teaches it</h2>
<ul>
<li>An ordered journey of 57 topics from foundation level.</li>
<li>Graph and calculation drills for demand, supply, elasticity, cost and revenue.</li>
<li>Data-response technique: read headings and units, quote figures, then explain.</li>
<li>Essay structure for Nigerian and West African institution topics.</li>
</ul>
<h2>High-yield habits</h2>
<ul>
<li>Draw demand/supply shifts, not movements, when non-price factors change.</li>
<li>Define, explain, example — the three-part shape of a marking-point paragraph.</li>
<li>Keep Nigerian examples ready: petroleum, agriculture, ECOWAS trade.</li>
</ul>`,
  },
  {
    path: '/jamb-biology.html',
    title: 'JAMB Biology — Topics, Practice & How to Master Them',
    description: 'JAMB Biology preparation: full topic journey from cell biology to genetics and ecology, original practice questions with answers, fact flashcards and AI lessons from foundation level. Free on Alpha Study.',
    h1: 'JAMB Biology — Facts Organised Into a System',
    body: `
<p>JAMB Biology is wide but shallow-per-topic: cell biology, systems, ecology, genetics and evolution, tested as fast recognition. Students win by organising facts into comparisons and cycles, not by reading the textbook cover to cover.</p>
<h2>How Alpha Study teaches it</h2>
<ul>
<li>A 64-topic JAMB journey from foundation level, in syllabus order.</li>
<li>Original practice questions with explanations and mistake tracking.</li>
<li>Fact flashcards with spaced repetition for definitions and diagrams.</li>
<li>Honest mastery bars: proficient and mastered mean proven across sessions.</li>
</ul>`,
  },
  {
    path: '/jamb-economics.html',
    title: 'JAMB Economics — Topics, Practice & How to Master Them',
    description: 'JAMB Economics preparation: demand and supply, elasticity, markets, national income, money and international trade — original practice questions, formula flashcards and AI lessons. Free on Alpha Study.',
    h1: 'JAMB Economics — Graphs, Calculations and Nigerian Examples',
    body: `
<p>JAMB Economics mixes definitions, graph reading and small calculations: equilibrium price, elasticity, cost and revenue, national income. Method recognition speed decides the score.</p>
<h2>How Alpha Study teaches it</h2>
<ul>
<li>A 53-topic JAMB journey from foundation level, in syllabus order.</li>
<li>Original practice questions, including algebraic equilibrium and elasticity.</li>
<li>Formula and definition flashcards with spaced repetition.</li>
<li>Mistake classification so graph-shift errors stop repeating.</li>
</ul>`,
  },
);

for (const p of pages) writeFileSync(join(pub, p.path), page(p));

const urls = ['/', ...pages.map((p) => p.path)];
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${SITE}${u}</loc><lastmod>${today}</lastmod><changefreq>${u === '/' ? 'weekly' : 'monthly'}</changefreq><priority>${u === '/' ? '1.0' : '0.8'}</priority></url>`).join('\n')}
</urlset>
`;
writeFileSync(join(pub, 'sitemap.xml'), sitemap);
console.log(`Wrote ${pages.length} SEO pages + sitemap.xml (${urls.length} URLs)`);
