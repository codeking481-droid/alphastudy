// WAEC-only gap topics for the four shared subjects (syllabus-aligned,
// NOT an official WAEC document). Source: 2026-12-14 WAEC syllabus
// research (essay/summary/orals, drawn maths, practicals, Nigeria
// Section C). Topic-level exams/format defaults apply to all nodes.
export const WAEC_GAP_TOPICS = {
  "Use of English": [
    {
      name: "WAEC Essay Writing (Paper 2A)", exams: ["WAEC"], format: "theory",
      concepts: [
        ["eng.waec-essay-marking", "WAEC essay marking: content, organisation, expression, accuracy", ["eng.passage-types"], 3],
        ["eng.waec-letter-writing", "Letter writing (formal & informal)", ["eng.waec-essay-marking"], 2],
        ["eng.waec-speech-writing", "Speech writing", ["eng.waec-letter-writing"], 2],
        ["eng.waec-narrative-writing", "Narrative writing", ["eng.waec-speech-writing"], 2],
        ["eng.waec-descriptive-writing", "Descriptive writing", ["eng.waec-narrative-writing"], 2],
        ["eng.waec-argument-writing", "Argument & debate writing", ["eng.waec-descriptive-writing"], 2],
        ["eng.waec-report-writing", "Report writing", ["eng.waec-argument-writing"], 2],
        ["eng.waec-article-writing", "Article writing", ["eng.waec-report-writing"], 2],
        ["eng.waec-expository-creative", "Expository & creative writing", ["eng.waec-article-writing"], 2],
      ],
    },
    {
      name: "WAEC Comprehension & Summary (Papers 2B-2C)", exams: ["WAEC"], format: "theory",
      concepts: [
        ["eng.waec-summary-technique", "WAEC summary technique: points without repetition", ["eng.summary"], 3],
        ["eng.waec-summary-aspects", "Summarising specific aspects of a passage", ["eng.waec-summary-technique"], 2],
        ["eng.waec-grammatical-function", "Grammatical name & function in context", ["eng.waec-summary-aspects"], 2],
        ["eng.waec-recasting", "Recasting phrases & sentences", ["eng.waec-grammatical-function"], 2],
        ["eng.waec-literary-terms", "Basic literary terms in comprehension", ["eng.waec-recasting"], 2],
      ],
    },
    {
      name: "WAEC Lexis Fields & Orals Depth (Papers 1 & 3)", exams: ["WAEC"], format: "objective",
      concepts: [
        ["eng.waec-lexis-fields", "WAEC lexis fields: home, school, health, law, sport & technology", ["eng.registers"], 3],
        ["eng.waec-phonetic-symbols", "Phonetic symbols", ["eng.vowel-monophthongs"], 2],
        ["eng.waec-shifting-stress", "Shifting stress in derivations (REcord/reCORD)", ["eng.stress-patterns"], 2],
        ["eng.waec-sentence-stress", "Sentence stress & strong/weak forms", ["eng.weak-forms"], 2],
      ],
    },
  ],
  "Mathematics": [
    {
      name: "WAEC Theory & Drawn Work (Paper 2)", exams: ["WAEC"], format: "theory",
      concepts: [
        ["math.waec-theory-working", "WAEC theory: shown working & method marks", ["math.quadratic-equations"], 3],
        ["math.waec-construction-depth", "Construction depth: bisectors, standard angles & loci intersections", ["math.construction", "math.loci"], 3],
        ["math.waec-longitude-latitude", "Longitude & latitude distances", ["math.circle-mensuration"], 3],
        ["math.waec-bearings-drawn", "Bearings & elevation: drawn diagrams", ["math.elevation-depression-bearings"], 2],
        ["math.waec-linear-programming", "Graphical inequalities & linear programming", ["math.graphical-solutions"], 2],
        ["math.waec-ogive-drawing", "Ogive & histogram drawing", ["math.histograms-ogive"], 2],
        ["math.waec-financial-arithmetic", "Financial arithmetic: annuities & capital-market instruments", ["math.compound-interest"], 2],
        ["math.waec-logical-reasoning", "Logical reasoning: statements, negation & implication", ["math.sets"], 2],
      ],
    },
  ],
  "Physics": [
    {
      name: "WAEC Physics Practical Prep (Paper 3)", exams: ["WAEC"], format: "practical",
      concepts: [
        ["phys.waec-practical-measurement", "Practical: measurement, error & significant figures", ["phys.measurements-units"], 3],
        ["phys.waec-practical-pendulum", "Practical: pendulum, SHM & determination of g", ["phys.simple-harmonic-motion"], 3],
        ["phys.waec-practical-graphs", "Practical: graph plotting, gradient & intercept", ["phys.f-graph-skills"], 3],
        ["phys.waec-practical-optics", "Practical: optics bench, mirrors & lenses", ["phys.lenses"], 2],
        ["phys.waec-practical-circuits", "Practical: electrical circuits & internal resistance", ["phys.resistance-circuits"], 3],
        ["phys.waec-practical-heat", "Practical: heat, cooling curves & specific heat", ["phys.quantity-of-heat"], 2],
      ],
    },
    {
      name: "WAEC Physics Theory & Harmonised Topics", exams: ["WAEC"], format: "theory",
      concepts: [
        ["phys.waec-theory-derivations", "Theory: definitions, derivations in words & diagrams", ["phys.newtons-laws"], 3],
        ["phys.waec-satellites-rockets", "Satellites & rockets", ["phys.gravitation"], 2],
        ["phys.waec-thermal-conductivity", "Thermal conductivity & black-body radiation", ["phys.heat-transfer"], 2],
        ["phys.waec-electronics-conduction", "Electrical conduction & junction diode rectification", ["phys.semiconductors"], 2],
      ],
    },
  ],
  "Chemistry": [
    {
      name: "WAEC Chemistry Section C: Nigeria Inorganic Depth", exams: ["WAEC"], format: "theory",
      concepts: [
        ["chem.waec-noble-gases", "Noble gases: properties & uses", ["chem.periodic-properties"], 2],
        ["chem.waec-contact-process", "Sulphur compounds & the Contact process", ["chem.sulphur-compounds"], 3],
        ["chem.waec-extraction-depth", "Extraction depth: aluminium, iron & tin", ["chem.extraction-metals"], 2],
        ["chem.waec-sodium-calcium-compounds", "Sodium & calcium compounds (prescribed lists)", ["chem.alkali-alkaline-earth"], 2],
        ["chem.waec-water-supply", "Water hardness, purification & town supply", ["chem.hardness-of-water"], 2],
      ],
    },
    {
      name: "WAEC Chemistry Practical Prep (Paper 3)", exams: ["WAEC"], format: "practical",
      concepts: [
        ["chem.waec-practical-titration", "Practical: acid-base titration technique & calculations", ["chem.titration"], 3],
        ["chem.waec-practical-redox-titration", "Practical: redox titrations (permanganate & iodine)", ["chem.redox"], 2],
        ["chem.waec-practical-cations", "Practical: qualitative analysis \u2014 cation tests", ["chem.qualitative-analysis"], 3],
        ["chem.waec-practical-anions-gases", "Practical: qualitative analysis \u2014 anion & gas tests", ["chem.tests-for-gases"], 3],
        ["chem.waec-practical-separation", "Practical: separation, purity & melting point", ["chem.separation-techniques"], 2],
        ["chem.waec-practical-functional-groups", "Practical: functional-group tests (alkenes, alkanols, sugars, proteins)", ["chem.organic-tests"], 2],
      ],
    },
  ],
};
