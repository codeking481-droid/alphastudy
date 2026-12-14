// Alpha Study ORIGINAL practice questions — Chemistry.
// Authored for Alpha Study (Phase 3 seed bank). These are NOT past questions
// and must never be presented as JAMB/WAEC/NECO questions. Provenance on every
// item is 'authored_practice'. Each item carries a `verify` block used by
// scripts/verify-seed-bank.mjs: numeric items encode an arithmetic expression
// that re-derives the answer; conceptual items encode the reviewed answer key.
// `concept`/`topic` are precise labels; `curriculum_concept`/`curriculum_topic`
// map each item onto the concept names in src/lib/curriculum.js so tagging
// survives curriculum expansion.

export const CHEMISTRY_SEED = [
  {
    "id": "seed-chem-001",
    "subject": "Chemistry",
    "topic": "Separation techniques",
    "concept": "Separation of mixtures",
    "curriculum_topic": "Physical Chemistry",
    "curriculum_concept": "States of matter",
    "difficulty": "beginner",
    "question_text": "Which method best separates a mixture of sand and water?",
    "options": [
      "Distillation",
      "Filtration",
      "Evaporation to dryness",
      "Chromatography"
    ],
    "correct_index": 1,
    "explanation": "Sand is insoluble and its particles are too large to pass filter paper; water passes through as filtrate. Why the others fail: Distillation separates liquids by boiling point — unnecessary and wasteful here.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Filtration"
    }
  },
  {
    "id": "seed-chem-002",
    "subject": "Chemistry",
    "topic": "Separation techniques",
    "concept": "Separation of mixtures",
    "curriculum_topic": "Physical Chemistry",
    "curriculum_concept": "States of matter",
    "difficulty": "intermediate",
    "question_text": "Crude oil is separated into fractions mainly by:",
    "options": [
      "Fractional distillation, using different boiling point ranges",
      "Filtration through sand beds",
      "Magnetism",
      "Electrolysis"
    ],
    "correct_index": 0,
    "explanation": "Components vaporise and condense at different temperatures in the fractionating column. Why the others fail: Filtration cannot separate dissolved/liquid components of crude oil.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Fractional distillation, using different boiling point ranges"
    }
  },
  {
    "id": "seed-chem-003",
    "subject": "Chemistry",
    "topic": "Elements & compounds",
    "concept": "Elements, compounds and mixtures",
    "curriculum_topic": "Physical Chemistry",
    "curriculum_concept": "Atomic structure & periodicity",
    "difficulty": "beginner",
    "question_text": "Which of the following is a compound?",
    "options": [
      "Oxygen gas (O₂)",
      "Air",
      "Iron filings mixed with sulphur",
      "Water (H₂O)"
    ],
    "correct_index": 3,
    "explanation": "Water has two elements chemically combined in a fixed ratio — a compound. Why the others fail: O₂ is an element; air and iron/sulphur are mixtures separable by physical means.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Water (H₂O)"
    }
  },
  {
    "id": "seed-chem-004",
    "subject": "Chemistry",
    "topic": "Physical Chemistry",
    "concept": "Atomic structure",
    "curriculum_topic": "Physical Chemistry",
    "curriculum_concept": "Atomic structure & periodicity",
    "difficulty": "beginner",
    "question_text": "An atom has 17 protons and 18 neutrons. What is its mass number?",
    "options": [
      "17",
      "18",
      "35",
      "1"
    ],
    "correct_index": 2,
    "explanation": "Mass number = protons + neutrons = 17 + 18 = 35. (This is chlorine-35; electrons add negligible mass.) Why the others fail: 17 is the atomic number.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "17+18"
    }
  },
  {
    "id": "seed-chem-005",
    "subject": "Chemistry",
    "topic": "Physical Chemistry",
    "concept": "Electronic configuration",
    "curriculum_topic": "Physical Chemistry",
    "curriculum_concept": "Atomic structure & periodicity",
    "difficulty": "intermediate",
    "question_text": "What is the electronic configuration of sodium (atomic number 11)?",
    "options": [
      "2, 8, 8",
      "2, 8, 1",
      "2, 9",
      "8, 2, 1"
    ],
    "correct_index": 1,
    "explanation": "Shells fill 2 then 8: 11 electrons give 2, 8, 1 — one outer electron, hence Group 1 reactivity. Why the others fail: 2, 9 puts 9 in the second shell, which holds a maximum of 8.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "2, 8, 1"
    }
  },
  {
    "id": "seed-chem-006",
    "subject": "Chemistry",
    "topic": "Physical Chemistry",
    "concept": "Periodic trends",
    "curriculum_topic": "Physical Chemistry",
    "curriculum_concept": "Periodic properties",
    "difficulty": "intermediate",
    "question_text": "Across Period 3 from sodium to chlorine, atomic radius generally:",
    "options": [
      "Decreases",
      "Increases",
      "Stays exactly the same",
      "First increases then decreases sharply"
    ],
    "correct_index": 0,
    "explanation": "Nuclear charge increases while electrons enter the same shell, pulling them closer — radius shrinks. Why the others fail: Radius increases down a group (new shells), but decreases across a period.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Decreases"
    }
  },
  {
    "id": "seed-chem-007",
    "subject": "Chemistry",
    "topic": "Physical Chemistry",
    "concept": "Periodic trends",
    "curriculum_topic": "Physical Chemistry",
    "curriculum_concept": "Periodic properties",
    "difficulty": "advanced",
    "question_text": "Which element is the most reactive metal?",
    "options": [
      "Sodium",
      "Magnesium",
      "Aluminium",
      "Potassium"
    ],
    "correct_index": 3,
    "explanation": "Reactivity of Group 1 metals increases down the group as the outer electron is further from the nucleus and more shielded. Potassium > sodium. Why the others fail: Magnesium and aluminium hold their outer electrons more tightly (more protons, same shell region).",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Potassium"
    }
  },
  {
    "id": "seed-chem-008",
    "subject": "Chemistry",
    "topic": "Physical Chemistry",
    "concept": "Ions",
    "curriculum_topic": "Physical Chemistry",
    "curriculum_concept": "Atomic structure & periodicity",
    "difficulty": "intermediate",
    "question_text": "A magnesium atom (2, 8, 2) forms an ion. What is the charge on the ion?",
    "options": [
      "2−",
      "1+",
      "2+",
      "8+"
    ],
    "correct_index": 2,
    "explanation": "Magnesium loses its 2 outer electrons to reach a full shell, leaving 2 more protons than electrons: Mg²⁺. Why the others fail: Metals lose electrons to form positive ions; non-metals gain them.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "2+"
    }
  },
  {
    "id": "seed-chem-009",
    "subject": "Chemistry",
    "topic": "Physical Chemistry",
    "concept": "Relative atomic mass",
    "curriculum_topic": "Physical Chemistry",
    "curriculum_concept": "Atomic structure & periodicity",
    "difficulty": "advanced",
    "question_text": "Chlorine consists of 75% ³⁵Cl and 25% ³⁷Cl. What is its relative atomic mass?",
    "options": [
      "36",
      "35.5",
      "35",
      "72"
    ],
    "correct_index": 1,
    "explanation": "Weighted average: 0.75 × 35 + 0.25 × 37 = 26.25 + 9.25 = 35.5. Why the others fail: 36 is the simple average, ignoring the 3:1 abundance ratio.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "0.75*35+0.25*37"
    }
  },
  {
    "id": "seed-chem-010",
    "subject": "Chemistry",
    "topic": "Physical Chemistry",
    "concept": "Chemical bonding",
    "curriculum_topic": "Physical Chemistry",
    "curriculum_concept": "Chemical bonding",
    "difficulty": "beginner",
    "question_text": "Sodium chloride is held together by:",
    "options": [
      "Ionic bonds — electrostatic attraction between Na⁺ and Cl⁻ ions",
      "Covalent bonds sharing electrons",
      "Metallic bonds",
      "Hydrogen bonds only"
    ],
    "correct_index": 0,
    "explanation": "Sodium transfers an electron to chlorine; the resulting oppositely charged ions attract in a giant lattice. Why the others fail: Sharing electrons is covalent, typical of non-metal + non-metal.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Ionic bonds — electrostatic attraction between Na⁺ and Cl⁻ ions"
    }
  },
  {
    "id": "seed-chem-011",
    "subject": "Chemistry",
    "topic": "Physical Chemistry",
    "concept": "Chemical bonding",
    "curriculum_topic": "Physical Chemistry",
    "curriculum_concept": "Chemical bonding",
    "difficulty": "intermediate",
    "question_text": "Why does diamond have a very high melting point?",
    "options": [
      "It contains weak intermolecular forces",
      "It is made of ions",
      "Carbon atoms are very heavy",
      "It is a giant covalent structure; melting requires breaking many strong C–C bonds"
    ],
    "correct_index": 3,
    "explanation": "Each carbon bonds to four others in a continuous network — huge energy is needed to break it apart. Why the others fail: Weak intermolecular forces would give a LOW melting point (like iodine).",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "It is a giant covalent structure; melting requires breaking many strong C–C bonds"
    }
  },
  {
    "id": "seed-chem-012",
    "subject": "Chemistry",
    "topic": "Physical Chemistry",
    "concept": "Chemical bonding",
    "curriculum_topic": "Physical Chemistry",
    "curriculum_concept": "Chemical bonding",
    "difficulty": "intermediate",
    "question_text": "Which substance conducts electricity when molten but not when solid?",
    "options": [
      "Copper",
      "Graphite",
      "Lead(II) bromide",
      "Sulphur"
    ],
    "correct_index": 2,
    "explanation": "Ionic compounds conduct when molten because ions become free to move; in the solid they are locked in the lattice. Why the others fail: Copper and graphite conduct as solids (delocalised electrons); sulphur never conducts.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Lead(II) bromide"
    }
  },
  {
    "id": "seed-chem-013",
    "subject": "Chemistry",
    "topic": "Physical Chemistry",
    "concept": "Shapes of molecules",
    "curriculum_topic": "Physical Chemistry",
    "curriculum_concept": "Chemical bonding",
    "difficulty": "advanced",
    "question_text": "What is the shape of a methane (CH₄) molecule?",
    "options": [
      "Square planar",
      "Tetrahedral",
      "Trigonal planar",
      "Linear"
    ],
    "correct_index": 1,
    "explanation": "Four bonding pairs around carbon repel equally (VSEPR), pointing to tetrahedron corners, bond angle 109.5°. Why the others fail: Trigonal planar (120°) is for three pairs, e.g. BF₃.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Tetrahedral"
    }
  },
  {
    "id": "seed-chem-014",
    "subject": "Chemistry",
    "topic": "Mole & stoichiometry",
    "concept": "The mole",
    "curriculum_topic": "Physical Chemistry",
    "curriculum_concept": "States of matter",
    "difficulty": "intermediate",
    "question_text": "How many moles are in 8 g of methane, CH₄? (C = 12, H = 1)",
    "options": [
      "0.5 mol",
      "2 mol",
      "128 mol",
      "0.25 mol"
    ],
    "correct_index": 0,
    "explanation": "Mr(CH₄) = 12 + 4 = 16. Moles = mass/Mr = 8/16 = 0.5 mol. Why the others fail: 128 multiplies mass by Mr instead of dividing.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "8/16"
    }
  },
  {
    "id": "seed-chem-015",
    "subject": "Chemistry",
    "topic": "Mole & stoichiometry",
    "concept": "The mole",
    "curriculum_topic": "Physical Chemistry",
    "curriculum_concept": "States of matter",
    "difficulty": "intermediate",
    "question_text": "What mass of carbon dioxide (CO₂) is 2 moles? (C = 12, O = 16)",
    "options": [
      "44 g",
      "22 g",
      "56 g",
      "88 g"
    ],
    "correct_index": 3,
    "explanation": "Mr(CO₂) = 12 + 32 = 44. Mass = moles × Mr = 2 × 44 = 88 g. Why the others fail: 44 g is one mole.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "2*44"
    }
  },
  {
    "id": "seed-chem-016",
    "subject": "Chemistry",
    "topic": "Mole & stoichiometry",
    "concept": "Reacting masses",
    "curriculum_topic": "Physical Chemistry",
    "curriculum_concept": "States of matter",
    "difficulty": "advanced",
    "question_text": "In CaCO₃ → CaO + CO₂, what mass of CO₂ is produced from 50 g of CaCO₃? (Ca = 40, C = 12, O = 16)",
    "options": [
      "44 g",
      "28 g",
      "22 g",
      "50 g"
    ],
    "correct_index": 2,
    "explanation": "Mr(CaCO₃) = 100, Mr(CO₂) = 44. 50 g is 0.5 mol, giving 0.5 mol CO₂ = 22 g. Why the others fail: 44 g comes from 100 g of CaCO₃; scale by the mole ratio.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "50/100*44"
    }
  },
  {
    "id": "seed-chem-017",
    "subject": "Chemistry",
    "topic": "Physical Chemistry",
    "concept": "Gas laws",
    "curriculum_topic": "Physical Chemistry",
    "curriculum_concept": "States of matter",
    "difficulty": "intermediate",
    "question_text": "A gas occupies 600 cm³ at 300 K. At constant pressure, what volume does it occupy at 400 K?",
    "options": [
      "450 cm³",
      "800 cm³",
      "600 cm³",
      "1200 cm³"
    ],
    "correct_index": 1,
    "explanation": "Charles's law: V ∝ T (kelvin). V₂ = 600 × 400/300 = 800 cm³. Why the others fail: 450 inverts the temperature ratio.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "600*400/300"
    }
  },
  {
    "id": "seed-chem-018",
    "subject": "Chemistry",
    "topic": "Mole & stoichiometry",
    "concept": "Molar gas volume",
    "curriculum_topic": "Physical Chemistry",
    "curriculum_concept": "States of matter",
    "difficulty": "advanced",
    "question_text": "What volume does 0.25 mol of hydrogen gas occupy at s.t.p.? (Molar volume = 24 dm³/mol at room conditions; use 22.4 dm³/mol at s.t.p.)",
    "options": [
      "5.6 dm³",
      "6 dm³",
      "22.4 dm³",
      "0.25 dm³"
    ],
    "correct_index": 0,
    "explanation": "Volume = moles × molar volume = 0.25 × 22.4 = 5.6 dm³. Why the others fail: 6 dm³ uses the room-conditions value 24 — the question specifies s.t.p.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "0.25*22.4"
    }
  },
  {
    "id": "seed-chem-019",
    "subject": "Chemistry",
    "topic": "Physical Chemistry",
    "concept": "Diffusion",
    "curriculum_topic": "Physical Chemistry",
    "curriculum_concept": "States of matter",
    "difficulty": "intermediate",
    "question_text": "Ammonia (Mr 17) and hydrogen chloride (Mr 36.5) diffuse toward each other in a tube. The white ring of NH₄Cl forms:",
    "options": [
      "Exactly in the middle",
      "Closer to the ammonia end",
      "At both ends",
      "Closer to the hydrogen chloride end"
    ],
    "correct_index": 3,
    "explanation": "Lighter ammonia molecules diffuse faster, so they travel further before meeting HCl — ring forms nearer the HCl end. Why the others fail: Equal distances would need equal molecular speeds/masses.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Closer to the hydrogen chloride end"
    }
  },
  {
    "id": "seed-chem-020",
    "subject": "Chemistry",
    "topic": "Chemical equations",
    "concept": "Balancing equations",
    "curriculum_topic": "Physical Chemistry",
    "curriculum_concept": "Chemical bonding",
    "difficulty": "beginner",
    "question_text": "Balance: __H₂ + O₂ → __H₂O. The correct coefficients are:",
    "options": [
      "1, 1, 1",
      "2, 2, 2",
      "2, 1, 2",
      "1, 2, 1"
    ],
    "correct_index": 2,
    "explanation": "2H₂ + O₂ → 2H₂O: 4 H and 2 O on each side. Why the others fail: 1,1,1 leaves oxygen unbalanced (2 on left, 1 on right).",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "2, 1, 2"
    }
  },
  {
    "id": "seed-chem-021",
    "subject": "Chemistry",
    "topic": "Redox",
    "concept": "Oxidation numbers",
    "curriculum_topic": "Physical Chemistry",
    "curriculum_concept": "Electrochemistry",
    "difficulty": "advanced",
    "question_text": "What is the oxidation number of sulphur in H₂SO₄? (H = +1, O = −2)",
    "options": [
      "4",
      "6",
      "-2",
      "2"
    ],
    "correct_index": 1,
    "explanation": "Sum must be zero: 2(+1) + S + 4(−2) = 0 → S = +6. Why the others fail: +4 is sulphur in SO₂/H₂SO₃, a common confusion.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "8-2"
    }
  },
  {
    "id": "seed-chem-022",
    "subject": "Chemistry",
    "topic": "Redox",
    "concept": "Oxidation and reduction",
    "curriculum_topic": "Physical Chemistry",
    "curriculum_concept": "Electrochemistry",
    "difficulty": "intermediate",
    "question_text": "In Zn + CuSO₄ → ZnSO₄ + Cu, which species is oxidised?",
    "options": [
      "Zinc",
      "Copper(II) ions",
      "Sulphate ions",
      "Copper metal"
    ],
    "correct_index": 0,
    "explanation": "Zinc loses electrons (0 → +2): oxidation is loss of electrons (OIL RIG). Cu²⁺ gains them (reduction). Why the others fail: Copper(II) is reduced, not oxidised; sulphate is a spectator.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Zinc"
    }
  },
  {
    "id": "seed-chem-023",
    "subject": "Chemistry",
    "topic": "Physical Chemistry",
    "concept": "Thermochemistry",
    "curriculum_topic": "Physical Chemistry",
    "curriculum_concept": "Thermochemistry",
    "difficulty": "intermediate",
    "question_text": "An exothermic reaction is one that:",
    "options": [
      "Absorbs heat; ΔH is negative",
      "Releases heat; ΔH is positive",
      "Has ΔH exactly zero",
      "Releases heat to the surroundings; ΔH is negative"
    ],
    "correct_index": 3,
    "explanation": "Exothermic: energy out, products lower in energy, ΔH < 0 (e.g. combustion, neutralisation). Why the others fail: Absorbing heat with ΔH positive is endothermic.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Releases heat to the surroundings; ΔH is negative"
    }
  },
  {
    "id": "seed-chem-024",
    "subject": "Chemistry",
    "topic": "Physical Chemistry",
    "concept": "Thermochemistry",
    "curriculum_topic": "Physical Chemistry",
    "curriculum_concept": "Thermochemistry",
    "difficulty": "advanced",
    "question_text": "Bond energies: H–H 436, Cl–Cl 242, H–Cl 431 kJ/mol. For H₂ + Cl₂ → 2HCl, what is ΔH?",
    "options": [
      "184 kJ/mol",
      "-247 kJ/mol",
      "-184 kJ/mol",
      "247 kJ/mol"
    ],
    "correct_index": 2,
    "explanation": "Break: 436 + 242 = 678. Make: 2 × 431 = 862. ΔH = broken − made = 678 − 862 = −184 kJ/mol (exothermic). Why the others fail: +184 reverses the sign convention; more energy is released making bonds than used breaking them.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "(436+242)-2*431"
    }
  },
  {
    "id": "seed-chem-025",
    "subject": "Chemistry",
    "topic": "Physical Chemistry",
    "concept": "Reaction kinetics",
    "curriculum_topic": "Physical Chemistry",
    "curriculum_concept": "Reaction kinetics",
    "difficulty": "beginner",
    "question_text": "Which change increases the rate of a reaction between marble chips and dilute HCl?",
    "options": [
      "Using colder acid",
      "Using powdered marble instead of chips",
      "Using more dilute acid",
      "Adding water to the acid"
    ],
    "correct_index": 1,
    "explanation": "Powder has far greater surface area, so more collisions per second between acid and CaCO₃. Why the others fail: Colder or more dilute acid slows collisions/reduces particle energy — rate falls.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Using powdered marble instead of chips"
    }
  },
  {
    "id": "seed-chem-026",
    "subject": "Chemistry",
    "topic": "Physical Chemistry",
    "concept": "Reaction kinetics",
    "curriculum_topic": "Physical Chemistry",
    "curriculum_concept": "Reaction kinetics",
    "difficulty": "intermediate",
    "question_text": "A catalyst increases reaction rate by:",
    "options": [
      "Providing an alternative pathway with lower activation energy",
      "Increasing the temperature of reactants",
      "Being consumed to release energy",
      "Shifting equilibrium to products"
    ],
    "correct_index": 0,
    "explanation": "Lower activation energy means more particles have enough energy to react on collision. The catalyst is regenerated. Why the others fail: Catalysts do not change ΔH or equilibrium position — only how fast equilibrium is reached.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Providing an alternative pathway with lower activation energy"
    }
  },
  {
    "id": "seed-chem-027",
    "subject": "Chemistry",
    "topic": "Physical Chemistry",
    "concept": "Reaction kinetics",
    "curriculum_topic": "Physical Chemistry",
    "curriculum_concept": "Reaction kinetics",
    "difficulty": "advanced",
    "question_text": "In a reaction, 0.04 mol of gas is produced in 20 s. What is the average rate of gas production?",
    "options": [
      "0.8 mol/s",
      "500 mol/s",
      "0.02 mol/s",
      "0.002 mol/s"
    ],
    "correct_index": 3,
    "explanation": "Rate = amount/time = 0.04/20 = 0.002 mol/s. Why the others fail: 0.8 multiplies amount by time.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "0.04/20"
    }
  },
  {
    "id": "seed-chem-028",
    "subject": "Chemistry",
    "topic": "Physical Chemistry",
    "concept": "Chemical equilibrium",
    "curriculum_topic": "Physical Chemistry",
    "curriculum_concept": "Chemical equilibrium",
    "difficulty": "intermediate",
    "question_text": "For N₂ + 3H₂ ⇌ 2NH₃ (exothermic forward), which change increases ammonia yield at equilibrium?",
    "options": [
      "Decreasing pressure and increasing temperature",
      "Adding a catalyst",
      "Increasing pressure and decreasing temperature",
      "Increasing temperature and decreasing pressure"
    ],
    "correct_index": 2,
    "explanation": "Higher pressure favours the side with fewer gas moles (2 vs 4); lower temperature favours the exothermic direction (Le Chatelier). Why the others fail: A catalyst speeds attainment of equilibrium but does not change yield.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Increasing pressure and decreasing temperature"
    }
  },
  {
    "id": "seed-chem-029",
    "subject": "Chemistry",
    "topic": "Physical Chemistry",
    "concept": "Chemical equilibrium",
    "curriculum_topic": "Physical Chemistry",
    "curriculum_concept": "Chemical equilibrium",
    "difficulty": "advanced",
    "question_text": "For A ⇌ B at equilibrium, [A] = 0.2 mol/dm³ and [B] = 0.8 mol/dm³. What is Kc = [B]/[A]?",
    "options": [
      "0.25",
      "4",
      "1",
      "0.6"
    ],
    "correct_index": 1,
    "explanation": "Kc = 0.8/0.2 = 4. Kc > 1 means products are favoured. Why the others fail: 0.25 inverts the ratio.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "0.8/0.2"
    }
  },
  {
    "id": "seed-chem-030",
    "subject": "Chemistry",
    "topic": "Physical Chemistry",
    "concept": "Electrolysis",
    "curriculum_topic": "Physical Chemistry",
    "curriculum_concept": "Electrochemistry",
    "difficulty": "intermediate",
    "question_text": "In electrolysis of molten lead(II) bromide, lead forms at the cathode because:",
    "options": [
      "Pb²⁺ ions gain electrons there (reduction); the cathode is negative",
      "Pb²⁺ ions lose electrons there",
      "Bromide ions are attracted to the cathode",
      "The cathode is positive"
    ],
    "correct_index": 0,
    "explanation": "Cations move to the negative cathode and are reduced: Pb²⁺ + 2e⁻ → Pb. Why the others fail: Anions (Br⁻) go to the anode; oxidation happens at the anode.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Pb²⁺ ions gain electrons there (reduction); the cathode is negative"
    }
  },
  {
    "id": "seed-chem-031",
    "subject": "Chemistry",
    "topic": "Physical Chemistry",
    "concept": "Electrolysis",
    "curriculum_topic": "Physical Chemistry",
    "curriculum_concept": "Electrochemistry",
    "difficulty": "advanced",
    "question_text": "How many moles of electrons are needed to deposit 1 mole of copper from Cu²⁺ ions?",
    "options": [
      "1 mol",
      "0.5 mol",
      "4 mol",
      "2 mol"
    ],
    "correct_index": 3,
    "explanation": "Cu²⁺ + 2e⁻ → Cu, so 2 mol of electrons per mole of copper. Why the others fail: 1 mol of electrons would only reduce Cu⁺.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "2"
    }
  },
  {
    "id": "seed-chem-032",
    "subject": "Chemistry",
    "topic": "Physical Chemistry",
    "concept": "Electrochemical cells",
    "curriculum_topic": "Physical Chemistry",
    "curriculum_concept": "Electrochemistry",
    "difficulty": "advanced",
    "question_text": "In a zinc–copper cell (Daniell cell), zinc is the negative electrode because zinc:",
    "options": [
      "Gains electrons from copper",
      "Is less reactive than copper",
      "Loses electrons more readily than copper (is more reactive)",
      "Dissolves in copper sulphate"
    ],
    "correct_index": 2,
    "explanation": "More reactive zinc oxidises: Zn → Zn²⁺ + 2e⁻, supplying electrons through the wire to Cu²⁺. Why the others fail: If zinc gained electrons it would be the positive electrode.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Loses electrons more readily than copper (is more reactive)"
    }
  },
  {
    "id": "seed-chem-033",
    "subject": "Chemistry",
    "topic": "Inorganic Chemistry",
    "concept": "pH scale",
    "curriculum_topic": "Inorganic Chemistry",
    "curriculum_concept": "Acids, bases & salts",
    "difficulty": "beginner",
    "question_text": "A solution has pH 3. Another has pH 5. How many times more acidic (higher [H⁺]) is the pH 3 solution?",
    "options": [
      "2",
      "100",
      "10",
      "1000"
    ],
    "correct_index": 1,
    "explanation": "Each pH unit is a factor of 10 in [H⁺]. Two units difference = 10² = 100 times. Why the others fail: 2 treats pH as a linear scale — it is logarithmic.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "10^2"
    }
  },
  {
    "id": "seed-chem-034",
    "subject": "Chemistry",
    "topic": "Inorganic Chemistry",
    "concept": "Acids, bases & salts",
    "curriculum_topic": "Inorganic Chemistry",
    "curriculum_concept": "Acids, bases & salts",
    "difficulty": "beginner",
    "question_text": "Which gas is produced when dilute hydrochloric acid reacts with zinc?",
    "options": [
      "Hydrogen",
      "Carbon dioxide",
      "Oxygen",
      "Chlorine"
    ],
    "correct_index": 0,
    "explanation": "Metal + acid → salt + hydrogen: Zn + 2HCl → ZnCl₂ + H₂ (squeaky pop with a lit splint). Why the others fail: CO₂ comes from acid + carbonate, not acid + metal.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Hydrogen"
    }
  },
  {
    "id": "seed-chem-035",
    "subject": "Chemistry",
    "topic": "Inorganic Chemistry",
    "concept": "Titration calculations",
    "curriculum_topic": "Inorganic Chemistry",
    "curriculum_concept": "Acids, bases & salts",
    "difficulty": "advanced",
    "question_text": "25 cm³ of 0.1 mol/dm³ HCl exactly neutralises 20 cm³ of NaOH. What is the concentration of the NaOH? (HCl + NaOH → NaCl + H₂O)",
    "options": [
      "0.08 mol/dm³",
      "0.1 mol/dm³",
      "1.25 mol/dm³",
      "0.125 mol/dm³"
    ],
    "correct_index": 3,
    "explanation": "Moles HCl = 0.1 × 25/1000 = 0.0025 mol = moles NaOH. Concentration = 0.0025/(20/1000) = 0.125 mol/dm³. Why the others fail: 0.08 inverts the volume ratio.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "0.1*25/20"
    }
  },
  {
    "id": "seed-chem-036",
    "subject": "Chemistry",
    "topic": "Inorganic Chemistry",
    "concept": "Acids, bases & salts",
    "curriculum_topic": "Inorganic Chemistry",
    "curriculum_concept": "Acids, bases & salts",
    "difficulty": "intermediate",
    "question_text": "Which pair would make the insoluble salt barium sulphate by precipitation?",
    "options": [
      "Barium carbonate + dilute sulphuric acid",
      "Barium metal + water",
      "Barium chloride solution + sodium sulphate solution",
      "Sodium chloride + potassium nitrate"
    ],
    "correct_index": 2,
    "explanation": "Mix two soluble salts containing Ba²⁺ and SO₄²⁻: BaCl₂ + Na₂SO₄ → BaSO₄(s) + 2NaCl. Why the others fail: Acid + carbonate would coat the carbonate with insoluble BaSO₄ and stop reacting.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Barium chloride solution + sodium sulphate solution"
    }
  },
  {
    "id": "seed-chem-037",
    "subject": "Chemistry",
    "topic": "Inorganic Chemistry",
    "concept": "Oxides",
    "curriculum_topic": "Inorganic Chemistry",
    "curriculum_concept": "Periodic properties",
    "difficulty": "intermediate",
    "question_text": "Which oxide is amphoteric?",
    "options": [
      "Sodium oxide (Na₂O)",
      "Aluminium oxide (Al₂O₃)",
      "Carbon dioxide (CO₂)",
      "Sulphur dioxide (SO₂)"
    ],
    "correct_index": 1,
    "explanation": "Al₂O₃ reacts with both acids and alkalis — amphoteric, like ZnO and PbO. Why the others fail: Na₂O is basic; CO₂ and SO₂ are acidic oxides.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Aluminium oxide (Al₂O₃)"
    }
  },
  {
    "id": "seed-chem-038",
    "subject": "Chemistry",
    "topic": "Inorganic Chemistry",
    "concept": "Qualitative analysis",
    "curriculum_topic": "Inorganic Chemistry",
    "curriculum_concept": "Qualitative analysis",
    "difficulty": "intermediate",
    "question_text": "A flame test gives a lilac (pale purple) flame. The cation present is:",
    "options": [
      "Potassium (K⁺)",
      "Sodium (Na⁺)",
      "Calcium (Ca²⁺)",
      "Copper (Cu²⁺)"
    ],
    "correct_index": 0,
    "explanation": "Flame colours: K⁺ lilac, Na⁺ intense yellow, Ca²⁺ brick red, Cu²⁺ blue-green. Why the others fail: Sodium's yellow flame is so strong it can mask potassium — cobalt glass is used to check.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Potassium (K⁺)"
    }
  },
  {
    "id": "seed-chem-039",
    "subject": "Chemistry",
    "topic": "Inorganic Chemistry",
    "concept": "Qualitative analysis",
    "curriculum_topic": "Inorganic Chemistry",
    "curriculum_concept": "Qualitative analysis",
    "difficulty": "intermediate",
    "question_text": "Adding dilute HCl to a solid produces bubbles that turn limewater milky. The anion present is:",
    "options": [
      "Sulphate (SO₄²⁻)",
      "Chloride (Cl⁻)",
      "Nitrate (NO₃⁻)",
      "Carbonate (CO₃²⁻)"
    ],
    "correct_index": 3,
    "explanation": "Acid + carbonate → CO₂, which turns limewater milky (calcium carbonate precipitate). Why the others fail: Sulphate is tested with BaCl₂/HCl (white precipitate), chloride with AgNO₃.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Carbonate (CO₃²⁻)"
    }
  },
  {
    "id": "seed-chem-040",
    "subject": "Chemistry",
    "topic": "Inorganic Chemistry",
    "concept": "Qualitative analysis",
    "curriculum_topic": "Inorganic Chemistry",
    "curriculum_concept": "Qualitative analysis",
    "difficulty": "advanced",
    "question_text": "A solution gives a white precipitate with BaCl₂ solution acidified with dilute HCl. The anion is:",
    "options": [
      "Carbonate (CO₃²⁻)",
      "Chloride (Cl⁻)",
      "Sulphate (SO₄²⁻)",
      "Hydroxide (OH⁻)"
    ],
    "correct_index": 2,
    "explanation": "Ba²⁺ + SO₄²⁻ → BaSO₄ white precipitate, insoluble in acid (acid removes carbonate interference). Why the others fail: BaCO₃ also precipitates white but dissolves in the acid — hence acidifying first.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Sulphate (SO₄²⁻)"
    }
  },
  {
    "id": "seed-chem-041",
    "subject": "Chemistry",
    "topic": "Inorganic Chemistry",
    "concept": "Reactivity series",
    "curriculum_topic": "Inorganic Chemistry",
    "curriculum_concept": "Periodic properties",
    "difficulty": "intermediate",
    "question_text": "Which metal will NOT react with dilute hydrochloric acid?",
    "options": [
      "Zinc",
      "Copper",
      "Iron",
      "Magnesium"
    ],
    "correct_index": 1,
    "explanation": "Copper is below hydrogen in the reactivity series and cannot displace it from dilute acid. Why the others fail: Zinc, iron and magnesium are all above hydrogen and release H₂.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Copper"
    }
  },
  {
    "id": "seed-chem-042",
    "subject": "Chemistry",
    "topic": "Inorganic Chemistry",
    "concept": "Extraction of metals",
    "curriculum_topic": "Inorganic Chemistry",
    "curriculum_concept": "Periodic properties",
    "difficulty": "advanced",
    "question_text": "Aluminium is extracted by electrolysis rather than carbon reduction because:",
    "options": [
      "Aluminium is more reactive than carbon, so carbon cannot reduce its oxide",
      "Aluminium oxide melts too easily",
      "Carbon is too expensive",
      "Aluminium is unreactive"
    ],
    "correct_index": 0,
    "explanation": "Al sits above carbon in the reactivity series; only electrolysis (of molten Al₂O₃ in cryolite) extracts it. Why the others fail: Iron, below carbon, is extracted by carbon reduction in the blast furnace.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Aluminium is more reactive than carbon, so carbon cannot reduce its oxide"
    }
  },
  {
    "id": "seed-chem-043",
    "subject": "Chemistry",
    "topic": "Organic Chemistry",
    "concept": "Hydrocarbons",
    "curriculum_topic": "Organic Chemistry",
    "curriculum_concept": "Hydrocarbons",
    "difficulty": "beginner",
    "question_text": "What is the general formula of the alkanes?",
    "options": [
      "CₙH₂ₙ",
      "CₙH₂ₙ₋₂",
      "CₙHₙ",
      "CₙH₂ₙ₊₂"
    ],
    "correct_index": 3,
    "explanation": "Alkanes are saturated: CₙH₂ₙ₊₂ (methane CH₄, ethane C₂H₆). Why the others fail: CₙH₂ₙ is alkenes; CₙH₂ₙ₋₂ is alkynes.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "CₙH₂ₙ₊₂"
    }
  },
  {
    "id": "seed-chem-044",
    "subject": "Chemistry",
    "topic": "Organic Chemistry",
    "concept": "Hydrocarbons",
    "curriculum_topic": "Organic Chemistry",
    "curriculum_concept": "Hydrocarbons",
    "difficulty": "intermediate",
    "question_text": "Which reagent distinguishes an alkene from an alkane?",
    "options": [
      "Limewater",
      "Dilute hydrochloric acid",
      "Bromine water — decolourised by the alkene",
      "Sodium metal"
    ],
    "correct_index": 2,
    "explanation": "The C=C double bond adds bromine across it, removing the orange colour. Alkanes do not react (in the dark). Why the others fail: Limewater tests for CO₂, not unsaturation.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Bromine water — decolourised by the alkene"
    }
  },
  {
    "id": "seed-chem-045",
    "subject": "Chemistry",
    "topic": "Organic Chemistry",
    "concept": "Hydrocarbons",
    "curriculum_topic": "Organic Chemistry",
    "curriculum_concept": "Hydrocarbons",
    "difficulty": "intermediate",
    "question_text": "How many hydrogen atoms are in a molecule of butene, C₄H?",
    "options": [
      "10",
      "8",
      "6",
      "4"
    ],
    "correct_index": 1,
    "explanation": "Alkenes: CₙH₂ₙ, so C₄H₈. Why the others fail: 10 is butane (alkane, C₄H₁₀); 6 is butyne.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "2*4"
    }
  },
  {
    "id": "seed-chem-046",
    "subject": "Chemistry",
    "topic": "Organic Chemistry",
    "concept": "Hydrocarbons",
    "curriculum_topic": "Organic Chemistry",
    "curriculum_concept": "Hydrocarbons",
    "difficulty": "advanced",
    "question_text": "Complete combustion of methane produces:",
    "options": [
      "Carbon dioxide and water",
      "Carbon monoxide and hydrogen",
      "Carbon (soot) and water only",
      "Carbon dioxide and hydrogen"
    ],
    "correct_index": 0,
    "explanation": "CH₄ + 2O₂ → CO₂ + 2H₂O when oxygen is plentiful. Why the others fail: Carbon monoxide/soot form in incomplete combustion (limited oxygen).",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Carbon dioxide and water"
    }
  },
  {
    "id": "seed-chem-047",
    "subject": "Chemistry",
    "topic": "Organic Chemistry",
    "concept": "Isomerism",
    "curriculum_topic": "Organic Chemistry",
    "curriculum_concept": "Hydrocarbons",
    "difficulty": "advanced",
    "question_text": "How many structural isomers does butane (C₄H₁₀) have?",
    "options": [
      "1",
      "3",
      "4",
      "2"
    ],
    "correct_index": 3,
    "explanation": "n-butane (straight chain) and 2-methylpropane (branched) — two isomers. Why the others fail: Counting rotations of the same chain as new isomers is the usual overcount.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "2"
    }
  },
  {
    "id": "seed-chem-048",
    "subject": "Chemistry",
    "topic": "Organic Chemistry",
    "concept": "Hydrocarbons",
    "curriculum_topic": "Organic Chemistry",
    "curriculum_concept": "Hydrocarbons",
    "difficulty": "intermediate",
    "question_text": "Cracking of long-chain alkanes is done mainly to produce:",
    "options": [
      "Carbon dioxide and water",
      "Only hydrogen gas",
      "Shorter alkanes (fuels) and alkenes (for plastics)",
      "Longer chains for wax"
    ],
    "correct_index": 2,
    "explanation": "Demand is high for petrol-range alkanes and for ethene/propene; cracking breaks big molecules into these. Why the others fail: Cracking is breaking down, not building up longer chains.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Shorter alkanes (fuels) and alkenes (for plastics)"
    }
  },
  {
    "id": "seed-chem-049",
    "subject": "Chemistry",
    "topic": "Organic Chemistry",
    "concept": "Alcohols",
    "curriculum_topic": "Organic Chemistry",
    "curriculum_concept": "Alcohols, aldehydes, ketones",
    "difficulty": "beginner",
    "question_text": "The functional group of alcohols is:",
    "options": [
      "–COOH",
      "–OH (hydroxyl)",
      "–CHO",
      "C=C"
    ],
    "correct_index": 1,
    "explanation": "Alcohols contain the hydroxyl group –OH (e.g. ethanol CH₃CH₂OH). Why the others fail: –COOH is carboxylic acids; –CHO is aldehydes.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "–OH (hydroxyl)"
    }
  },
  {
    "id": "seed-chem-050",
    "subject": "Chemistry",
    "topic": "Organic Chemistry",
    "concept": "Alcohols",
    "curriculum_topic": "Organic Chemistry",
    "curriculum_concept": "Alcohols, aldehydes, ketones",
    "difficulty": "intermediate",
    "question_text": "Ethanol can be made by fermentation of glucose. The other product is:",
    "options": [
      "Carbon dioxide",
      "Oxygen",
      "Hydrogen",
      "Ethanoic acid"
    ],
    "correct_index": 0,
    "explanation": "C₆H₁₂O₆ → 2C₂H₅OH + 2CO₂ (yeast enzymes, anaerobic, ~30 °C). Why the others fail: Ethanoic acid forms when ethanol is oxidised by air (vinegar), not in fermentation.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Carbon dioxide"
    }
  },
  {
    "id": "seed-chem-051",
    "subject": "Chemistry",
    "topic": "Organic Chemistry",
    "concept": "Aldehydes & ketones",
    "curriculum_topic": "Organic Chemistry",
    "curriculum_concept": "Alcohols, aldehydes, ketones",
    "difficulty": "advanced",
    "question_text": "Which test distinguishes an aldehyde from a ketone?",
    "options": [
      "Bromine water",
      "Sodium metal",
      "Universal indicator",
      "Tollens' reagent — aldehyde gives a silver mirror, ketone does not react"
    ],
    "correct_index": 3,
    "explanation": "Aldehydes are easily oxidised and reduce Tollens' (and Fehling's) reagent; ketones resist oxidation. Why the others fail: Both aldehydes and ketones contain C=O, so carbonyl tests alone do not separate them.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Tollens' reagent — aldehyde gives a silver mirror, ketone does not react"
    }
  },
  {
    "id": "seed-chem-052",
    "subject": "Chemistry",
    "topic": "Organic Chemistry",
    "concept": "Alcohols",
    "curriculum_topic": "Organic Chemistry",
    "curriculum_concept": "Alcohols, aldehydes, ketones",
    "difficulty": "advanced",
    "question_text": "When ethanol is oxidised fully (excess oxidising agent, reflux), the final product is:",
    "options": [
      "Ethanal only",
      "Ethene",
      "Ethanoic acid",
      "Carbon dioxide and water"
    ],
    "correct_index": 2,
    "explanation": "Ethanol → ethanal (aldehyde) → ethanoic acid (carboxylic acid) on full oxidation. Why the others fail: Ethanal is the intermediate; stopping there needs distillation as it forms.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Ethanoic acid"
    }
  },
  {
    "id": "seed-chem-053",
    "subject": "Chemistry",
    "topic": "Organic Chemistry",
    "concept": "Carboxylic acids & esters",
    "curriculum_topic": "Organic Chemistry",
    "curriculum_concept": "Carboxylic acids & esters",
    "difficulty": "intermediate",
    "question_text": "Ethyl ethanoate is formed by reacting:",
    "options": [
      "Ethene with water",
      "Ethanol with ethanoic acid (acid catalyst)",
      "Ethanol with sodium",
      "Ethanoic acid with sodium hydroxide"
    ],
    "correct_index": 1,
    "explanation": "Esterification: alcohol + carboxylic acid ⇌ ester + water, concentrated H₂SO₄ catalyst. Why the others fail: Acid + alkali gives a salt (sodium ethanoate), not an ester.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Ethanol with ethanoic acid (acid catalyst)"
    }
  },
  {
    "id": "seed-chem-054",
    "subject": "Chemistry",
    "topic": "Organic Chemistry",
    "concept": "Carboxylic acids",
    "curriculum_topic": "Organic Chemistry",
    "curriculum_concept": "Carboxylic acids & esters",
    "difficulty": "intermediate",
    "question_text": "Ethanoic acid reacts with sodium carbonate to give:",
    "options": [
      "Sodium ethanoate, water and carbon dioxide",
      "Sodium ethanoate and hydrogen",
      "An ester and water",
      "No reaction — it is a weak acid"
    ],
    "correct_index": 0,
    "explanation": "Acid + carbonate → salt + water + CO₂, even for weak acids (effervescence observed). Why the others fail: Hydrogen comes from acid + reactive metal, not acid + carbonate.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Sodium ethanoate, water and carbon dioxide"
    }
  },
  {
    "id": "seed-chem-055",
    "subject": "Chemistry",
    "topic": "Organic Chemistry",
    "concept": "Polymers",
    "curriculum_topic": "Organic Chemistry",
    "curriculum_concept": "Polymers",
    "difficulty": "intermediate",
    "question_text": "Poly(ethene) is made from ethene by:",
    "options": [
      "Condensation polymerisation, losing water",
      "Cracking",
      "Fermentation",
      "Addition polymerisation — C=C bonds open and join"
    ],
    "correct_index": 3,
    "explanation": "Thousands of ethene molecules add across their double bonds; no small molecule is lost. Why the others fail: Condensation (e.g. nylon, polyester) expels water and needs two functional groups.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Addition polymerisation — C=C bonds open and join"
    }
  },
  {
    "id": "seed-chem-056",
    "subject": "Chemistry",
    "topic": "Organic Chemistry",
    "concept": "Polymers",
    "curriculum_topic": "Organic Chemistry",
    "curriculum_concept": "Polymers",
    "difficulty": "advanced",
    "question_text": "Nylon is an example of a:",
    "options": [
      "Addition polymer",
      "Natural rubber",
      "Condensation polymer (polyamide)",
      "Hydrocarbon only"
    ],
    "correct_index": 2,
    "explanation": "Nylon forms from a diamine + dicarboxylic acid, losing water at each amide link. Why the others fail: Addition polymers come from alkenes; nylon monomers have no C=C.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Condensation polymer (polyamide)"
    }
  },
  {
    "id": "seed-chem-057",
    "subject": "Chemistry",
    "topic": "Concentration",
    "concept": "Solutions & concentration",
    "curriculum_topic": "Physical Chemistry",
    "curriculum_concept": "States of matter",
    "difficulty": "intermediate",
    "question_text": "What is the concentration of a solution containing 0.5 mol of NaOH in 250 cm³ of solution?",
    "options": [
      "0.125 mol/dm³",
      "2 mol/dm³",
      "0.5 mol/dm³",
      "125 mol/dm³"
    ],
    "correct_index": 1,
    "explanation": "250 cm³ = 0.25 dm³. Concentration = 0.5/0.25 = 2 mol/dm³. Why the others fail: 0.125 forgets to convert cm³ to dm³.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "0.5/0.25"
    }
  },
  {
    "id": "seed-chem-058",
    "subject": "Chemistry",
    "topic": "Inorganic Chemistry",
    "concept": "Acids, bases & salts",
    "curriculum_topic": "Inorganic Chemistry",
    "curriculum_concept": "Acids, bases & salts",
    "difficulty": "exam",
    "question_text": "Which salt is insoluble in water?",
    "options": [
      "Lead(II) sulphate",
      "Sodium chloride",
      "Potassium nitrate",
      "Ammonium sulphate"
    ],
    "correct_index": 0,
    "explanation": "Most sulphates are soluble, but lead(II), barium and calcium sulphates are insoluble (sparingly for CaSO₄). Why the others fail: All sodium, potassium and ammonium salts are soluble.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Lead(II) sulphate"
    }
  },
  {
    "id": "seed-chem-059",
    "subject": "Chemistry",
    "topic": "Physical Chemistry",
    "concept": "Chemical bonding",
    "curriculum_topic": "Physical Chemistry",
    "curriculum_concept": "Chemical bonding",
    "difficulty": "exam",
    "question_text": "Graphite conducts electricity because it has:",
    "options": [
      "Free ions in a lattice",
      "A giant ionic structure",
      "Weak bonds that break easily",
      "Delocalised electrons that can move between layers"
    ],
    "correct_index": 3,
    "explanation": "Each carbon uses 3 of 4 outer electrons in bonds; the fourth is delocalised and mobile. Why the others fail: Diamond, with all 4 electrons bonded, does not conduct — same element, different structure.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Delocalised electrons that can move between layers"
    }
  },
  {
    "id": "seed-chem-060",
    "subject": "Chemistry",
    "topic": "Physical Chemistry",
    "concept": "Atomic structure",
    "curriculum_topic": "Physical Chemistry",
    "curriculum_concept": "Atomic structure & periodicity",
    "difficulty": "beginner",
    "question_text": "An element has electronic configuration 2, 8, 7. Which group of the periodic table is it in?",
    "options": [
      "7",
      "2",
      "17",
      "8"
    ],
    "correct_index": 2,
    "explanation": "Seven outer electrons means Group 17 (the halogens, e.g. chlorine). Why the others fail: 7 was the old numbering; modern IUPAC groups count 1–18. Period is 3 (three shells).",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "17"
    }
  },
  {
    "id": "seed-chem-061",
    "subject": "Chemistry",
    "topic": "Physical Chemistry",
    "concept": "Chemical bonding",
    "curriculum_topic": "Physical Chemistry",
    "curriculum_concept": "Chemical bonding",
    "difficulty": "intermediate",
    "question_text": "Which molecule contains a triple bond?",
    "options": [
      "Oxygen (O₂)",
      "Nitrogen (N₂)",
      "Hydrogen chloride (HCl)",
      "Methane (CH₄)"
    ],
    "correct_index": 1,
    "explanation": "N₂ shares three pairs of electrons (N≡N), making it very unreactive. Why the others fail: O₂ has a double bond; HCl and CH₄ have single bonds.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Nitrogen (N₂)"
    }
  },
  {
    "id": "seed-chem-062",
    "subject": "Chemistry",
    "topic": "Mole & stoichiometry",
    "concept": "The mole",
    "curriculum_topic": "Physical Chemistry",
    "curriculum_concept": "States of matter",
    "difficulty": "advanced",
    "question_text": "How many molecules are in 0.5 mol of water? (Avogadro constant = 6.02 × 10²³ /mol)",
    "options": [
      "3.01 × 10²³",
      "6.02 × 10²³",
      "1.20 × 10²⁴",
      "3.01 × 10²²"
    ],
    "correct_index": 0,
    "explanation": "Molecules = moles × Avogadro = 0.5 × 6.02×10²³ = 3.01×10²³. Why the others fail: 6.02×10²³ is the count for a full mole.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "3.01 × 10²³"
    }
  },
  {
    "id": "seed-chem-063",
    "subject": "Chemistry",
    "topic": "Inorganic Chemistry",
    "concept": "Acids, bases & salts",
    "curriculum_topic": "Inorganic Chemistry",
    "curriculum_concept": "Acids, bases & salts",
    "difficulty": "intermediate",
    "question_text": "Universal indicator turns which colour in a strongly alkaline solution?",
    "options": [
      "Red",
      "Green",
      "Yellow",
      "Purple (violet)"
    ],
    "correct_index": 3,
    "explanation": "pH 14 (strong alkali) gives purple; green is neutral (pH 7), red strongly acidic. Why the others fail: Yellow/orange indicates weak acid.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Purple (violet)"
    }
  },
  {
    "id": "seed-chem-064",
    "subject": "Chemistry",
    "topic": "Organic Chemistry",
    "concept": "Hydrocarbons",
    "curriculum_topic": "Organic Chemistry",
    "curriculum_concept": "Hydrocarbons",
    "difficulty": "exam",
    "question_text": "Ethene reacts with steam (H₃PO₄ catalyst, high pressure) to give:",
    "options": [
      "Ethanoic acid",
      "Ethane",
      "Ethanol",
      "Poly(ethene)"
    ],
    "correct_index": 2,
    "explanation": "Hydration of ethene: C₂H₄ + H₂O → C₂H₅OH, the industrial route to ethanol. Why the others fail: Poly(ethene) forms by polymerisation of ethene alone, without steam.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Ethanol"
    }
  },
  {
    "id": "seed-chem-065",
    "subject": "Chemistry",
    "topic": "Physical Chemistry",
    "concept": "Reaction kinetics",
    "curriculum_topic": "Physical Chemistry",
    "curriculum_concept": "Reaction kinetics",
    "difficulty": "exam",
    "question_text": "Increasing temperature increases reaction rate mainly because:",
    "options": [
      "Particles become larger",
      "More particles have energy ≥ activation energy, and collisions are more frequent",
      "Activation energy falls to zero",
      "The catalyst melts"
    ],
    "correct_index": 1,
    "explanation": "Heating shifts the energy distribution so a much larger fraction of collisions succeed. Why the others fail: Temperature does not lower activation energy — catalysts do that.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "More particles have energy ≥ activation energy, and collisions are more frequent"
    }
  },
  {
    "id": "seed-chem-066",
    "subject": "Chemistry",
    "topic": "Physical Chemistry",
    "concept": "Electrochemistry",
    "curriculum_topic": "Physical Chemistry",
    "curriculum_concept": "Electrochemistry",
    "difficulty": "exam",
    "question_text": "A current of 2 A flows for 965 s during electrolysis. How many moles of electrons pass? (1 mol e⁻ = 96,500 C)",
    "options": [
      "0.02 mol",
      "0.2 mol",
      "2 mol",
      "1930 mol"
    ],
    "correct_index": 0,
    "explanation": "Charge Q = It = 2 × 965 = 1930 C. Moles e⁻ = 1930/96500 = 0.02 mol. Why the others fail: 1930 is the charge in coulombs, before dividing by the Faraday constant.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "2*965/96500"
    }
  },
  {
    "id": "seed-chem-067",
    "subject": "Chemistry",
    "topic": "Inorganic Chemistry",
    "concept": "Qualitative analysis",
    "curriculum_topic": "Inorganic Chemistry",
    "curriculum_concept": "Qualitative analysis",
    "difficulty": "exam",
    "question_text": "A gas that relights a glowing splint is:",
    "options": [
      "Hydrogen",
      "Carbon dioxide",
      "Ammonia",
      "Oxygen"
    ],
    "correct_index": 3,
    "explanation": "Oxygen supports combustion: a glowing splint bursts back into flame. Why the others fail: Hydrogen gives a squeaky pop; CO₂ extinguishes splints.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Oxygen"
    }
  },
  {
    "id": "seed-chem-068",
    "subject": "Chemistry",
    "topic": "Organic Chemistry",
    "concept": "Alcohols, aldehydes, ketones",
    "curriculum_topic": "Organic Chemistry",
    "curriculum_concept": "Alcohols, aldehydes, ketones",
    "difficulty": "exam",
    "question_text": "Sodium metal reacts with ethanol to produce:",
    "options": [
      "Ethanoic acid",
      "Carbon dioxide",
      "Sodium ethoxide and hydrogen",
      "Ethene"
    ],
    "correct_index": 2,
    "explanation": "2CH₃CH₂OH + 2Na → 2CH₃CH₂ONa + H₂ — slower and less violent than with water. Why the others fail: CO₂ comes from carbonate reactions, not alcohol + sodium.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Sodium ethoxide and hydrogen"
    }
  },
  {
    "id": "seed-chem-069",
    "subject": "Chemistry",
    "topic": "Physical Chemistry",
    "concept": "States of matter",
    "curriculum_topic": "Physical Chemistry",
    "curriculum_concept": "States of matter",
    "difficulty": "beginner",
    "question_text": "Which change is sublimation?",
    "options": [
      "Ice melting to water",
      "Solid iodine turning directly into purple vapour",
      "Water boiling to steam",
      "Steam condensing on a lid"
    ],
    "correct_index": 1,
    "explanation": "Sublimation is solid → gas without passing through liquid (iodine, dry ice, naphthalene). Why the others fail: Melting/boiling/condensing involve the liquid state.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Solid iodine turning directly into purple vapour"
    }
  },
  {
    "id": "seed-chem-070",
    "subject": "Chemistry",
    "topic": "Concentration",
    "concept": "Solutions & concentration",
    "curriculum_topic": "Physical Chemistry",
    "curriculum_concept": "States of matter",
    "difficulty": "exam",
    "question_text": "What mass of NaOH (Mr = 40) is needed to make 500 cm³ of 0.2 mol/dm³ solution?",
    "options": [
      "4 g",
      "8 g",
      "0.4 g",
      "40 g"
    ],
    "correct_index": 0,
    "explanation": "Moles = 0.2 × 0.5 = 0.1 mol. Mass = 0.1 × 40 = 4 g. Why the others fail: 8 g forgets the volume is half a dm³.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "0.2*0.5*40"
    }
  },
  {
    "id": "seed-chem-071",
    "subject": "Chemistry",
    "topic": "Inorganic Chemistry",
    "concept": "Periodic properties",
    "curriculum_topic": "Inorganic Chemistry",
    "curriculum_concept": "Periodic properties",
    "difficulty": "beginner",
    "question_text": "Which gas makes up most of the air?",
    "options": [
      "Oxygen (about 78%)",
      "Carbon dioxide",
      "Argon",
      "Nitrogen (about 78%)"
    ],
    "correct_index": 3,
    "explanation": "Air is ~78% nitrogen, ~21% oxygen, ~1% argon and others. Why the others fail: Oxygen is essential but only about a fifth of air.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Nitrogen (about 78%)"
    }
  }
];
