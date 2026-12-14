// Alpha Study ORIGINAL practice questions — Physics.
// Authored for Alpha Study (Phase 3 seed bank). These are NOT past questions
// and must never be presented as JAMB/WAEC/NECO questions. Provenance on every
// item is 'authored_practice'. Each item carries a `verify` block used by
// scripts/verify-seed-bank.mjs: numeric items encode an arithmetic expression
// that re-derives the answer; conceptual items encode the reviewed answer key.
// `concept`/`topic` are precise labels; `curriculum_concept`/`curriculum_topic`
// map each item onto the concept names in src/lib/curriculum.js so tagging
// survives curriculum expansion.

export const PHYSICS_SEED = [
  {
    "id": "seed-phys-001",
    "subject": "Physics",
    "topic": "Measurement & units",
    "concept": "SI units",
    "curriculum_topic": "Mechanics",
    "curriculum_concept": "Motion in one dimension",
    "difficulty": "beginner",
    "question_text": "Which of the following is the SI unit of force?",
    "options": [
      "joule (J)",
      "newton (N)",
      "watt (W)",
      "pascal (Pa)"
    ],
    "correct_index": 1,
    "explanation": "Force is measured in newtons (kg·m/s²). Why the others fail: Joule is energy, watt is power, pascal is pressure.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "newton (N)"
    }
  },
  {
    "id": "seed-phys-002",
    "subject": "Physics",
    "topic": "Measurement & units",
    "concept": "Unit conversion",
    "curriculum_topic": "Mechanics",
    "curriculum_concept": "Motion in one dimension",
    "difficulty": "beginner",
    "question_text": "Convert 72 km/h to m/s.",
    "options": [
      "20 m/s",
      "72 m/s",
      "259.2 m/s",
      "12 m/s"
    ],
    "correct_index": 0,
    "explanation": "Divide by 3.6: 72/3.6 = 20 m/s. Why the others fail: 259.2 multiplies by 3.6 instead of dividing.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "72/3.6"
    }
  },
  {
    "id": "seed-phys-003",
    "subject": "Physics",
    "topic": "Scalars & vectors",
    "concept": "Scalars and vectors",
    "curriculum_topic": "Mechanics",
    "curriculum_concept": "Motion in one dimension",
    "difficulty": "beginner",
    "question_text": "Which quantity is a vector?",
    "options": [
      "Speed",
      "Mass",
      "Temperature",
      "Velocity"
    ],
    "correct_index": 3,
    "explanation": "Velocity has both magnitude and direction, so it is a vector. Why the others fail: Speed, mass and temperature have magnitude only (scalars).",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Velocity"
    }
  },
  {
    "id": "seed-phys-004",
    "subject": "Physics",
    "topic": "Mechanics",
    "concept": "Equations of motion",
    "curriculum_topic": "Mechanics",
    "curriculum_concept": "Motion in one dimension",
    "difficulty": "intermediate",
    "question_text": "A car accelerates from rest at 3 m/s² for 8 s. What is its final velocity? (v = u + at)",
    "options": [
      "11 m/s",
      "96 m/s",
      "24 m/s",
      "2.67 m/s"
    ],
    "correct_index": 2,
    "explanation": "v = 0 + 3 × 8 = 24 m/s. Why the others fail: 11 adds acceleration and time; 96 is distance-related (½at² = 96 m).",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "3*8"
    }
  },
  {
    "id": "seed-phys-005",
    "subject": "Physics",
    "topic": "Mechanics",
    "concept": "Equations of motion",
    "curriculum_topic": "Mechanics",
    "curriculum_concept": "Motion in one dimension",
    "difficulty": "intermediate",
    "question_text": "A ball is dropped from rest and falls for 3 s. Taking g = 10 m/s², how far does it fall? (s = ut + ½gt²)",
    "options": [
      "30 m",
      "45 m",
      "90 m",
      "15 m"
    ],
    "correct_index": 1,
    "explanation": "s = 0 + ½ × 10 × 3² = 45 m. Why the others fail: 90 forgets the ½; 30 uses s = gt (that is final velocity, 30 m/s).",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "1/2*10*9"
    }
  },
  {
    "id": "seed-phys-006",
    "subject": "Physics",
    "topic": "Mechanics",
    "concept": "Velocity-time graphs",
    "curriculum_topic": "Mechanics",
    "curriculum_concept": "Motion in one dimension",
    "difficulty": "intermediate",
    "question_text": "On a velocity–time graph, what does the gradient represent?",
    "options": [
      "Acceleration",
      "Distance travelled",
      "Speed",
      "Displacement"
    ],
    "correct_index": 0,
    "explanation": "Gradient = Δv/Δt, which is acceleration. The area under the graph gives displacement. Why the others fail: Distance/displacement come from the area, not the gradient.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Acceleration"
    }
  },
  {
    "id": "seed-phys-007",
    "subject": "Physics",
    "topic": "Mechanics",
    "concept": "Average speed",
    "curriculum_topic": "Mechanics",
    "curriculum_concept": "Motion in one dimension",
    "difficulty": "beginner",
    "question_text": "A bus travels 150 km in 3 hours, then 100 km in 2 hours. What is its average speed for the whole journey?",
    "options": [
      "52.5 km/h",
      "25 km/h",
      "125 km/h",
      "50 km/h"
    ],
    "correct_index": 3,
    "explanation": "Average speed = total distance/total time = 250/5 = 50 km/h. Why the others fail: Averaging the two leg speeds (50 and 50 here would mislead in general) is not the method; always use totals.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "250/5"
    }
  },
  {
    "id": "seed-phys-008",
    "subject": "Physics",
    "topic": "Mechanics",
    "concept": "Equations of motion",
    "curriculum_topic": "Mechanics",
    "curriculum_concept": "Motion in one dimension",
    "difficulty": "advanced",
    "question_text": "A stone is thrown vertically upward at 20 m/s. Taking g = 10 m/s², what maximum height does it reach? (v² = u² − 2gs)",
    "options": [
      "40 m",
      "10 m",
      "20 m",
      "2 m"
    ],
    "correct_index": 2,
    "explanation": "At the top v = 0: s = u²/(2g) = 400/20 = 20 m. Why the others fail: 40 forgets the factor 2; 2 is the time to the top in seconds.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "20^2/(2*10)"
    }
  },
  {
    "id": "seed-phys-009",
    "subject": "Physics",
    "topic": "Mechanics",
    "concept": "Projectile motion",
    "curriculum_topic": "Mechanics",
    "curriculum_concept": "Motion in two dimensions",
    "difficulty": "advanced",
    "question_text": "A ball is projected horizontally at 15 m/s from a height. Ignoring air resistance, what is its horizontal velocity after 2 s?",
    "options": [
      "30 m/s",
      "15 m/s",
      "0 m/s",
      "20 m/s"
    ],
    "correct_index": 1,
    "explanation": "Gravity acts vertically only, so horizontal velocity stays 15 m/s (no horizontal acceleration). Why the others fail: 30 wrongly applies g horizontally; vertical velocity after 2 s would be 20 m/s.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "15"
    }
  },
  {
    "id": "seed-phys-010",
    "subject": "Physics",
    "topic": "Mechanics",
    "concept": "Vectors & components",
    "curriculum_topic": "Mechanics",
    "curriculum_concept": "Motion in two dimensions",
    "difficulty": "intermediate",
    "question_text": "A force of 50 N acts at 60° to the horizontal. What is its horizontal component? (cos 60° = 0.5)",
    "options": [
      "25 N",
      "43.3 N",
      "50 N",
      "100 N"
    ],
    "correct_index": 0,
    "explanation": "Horizontal component = F cos θ = 50 × 0.5 = 25 N. Why the others fail: 43.3 N is the vertical component (F sin 60°).",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "50*0.5"
    }
  },
  {
    "id": "seed-phys-011",
    "subject": "Physics",
    "topic": "Mechanics",
    "concept": "Circular motion",
    "curriculum_topic": "Mechanics",
    "curriculum_concept": "Motion in two dimensions",
    "difficulty": "advanced",
    "question_text": "A 2 kg mass moves in a circle of radius 1 m at speed 4 m/s. What centripetal force is required? (F = mv²/r)",
    "options": [
      "8 N",
      "16 N",
      "64 N",
      "32 N"
    ],
    "correct_index": 3,
    "explanation": "F = 2 × 4²/1 = 32 N, directed toward the centre. Why the others fail: 8 uses mv/r without squaring v.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "2*4^2/1"
    }
  },
  {
    "id": "seed-phys-012",
    "subject": "Physics",
    "topic": "Mechanics",
    "concept": "Newton's second law",
    "curriculum_topic": "Mechanics",
    "curriculum_concept": "Newton's laws of motion",
    "difficulty": "beginner",
    "question_text": "What net force is needed to accelerate a 5 kg mass at 4 m/s²? (F = ma)",
    "options": [
      "1.25 N",
      "9 N",
      "20 N",
      "45 N"
    ],
    "correct_index": 2,
    "explanation": "Newton's second law: F = ma = 5 × 4 = 20 N, in the direction of the acceleration. Why the others fail: 1.25 divides m by a; 9 adds them — force is the product, not sum or quotient.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "5*4"
    }
  },
  {
    "id": "seed-phys-013",
    "subject": "Physics",
    "topic": "Mechanics",
    "concept": "Weight",
    "curriculum_topic": "Mechanics",
    "curriculum_concept": "Newton's laws of motion",
    "difficulty": "beginner",
    "question_text": "What is the weight of a 60 kg student on Earth? (g = 10 m/s²)",
    "options": [
      "60 N",
      "600 N",
      "6 N",
      "70 N"
    ],
    "correct_index": 1,
    "explanation": "Weight = mg = 60 × 10 = 600 N. Mass (60 kg) and weight (600 N) are different quantities. Why the others fail: 60 N confuses mass with weight.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "60*10"
    }
  },
  {
    "id": "seed-phys-014",
    "subject": "Physics",
    "topic": "Mechanics",
    "concept": "Momentum",
    "curriculum_topic": "Mechanics",
    "curriculum_concept": "Newton's laws of motion",
    "difficulty": "intermediate",
    "question_text": "A 3 kg trolley moves at 4 m/s. What is its momentum?",
    "options": [
      "12 kg·m/s",
      "0.75 kg·m/s",
      "7 kg·m/s",
      "24 kg·m/s"
    ],
    "correct_index": 0,
    "explanation": "p = mv = 3 × 4 = 12 kg·m/s. Why the others fail: 24 is its kinetic energy in joules (½mv²), a common mix-up.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "3*4"
    }
  },
  {
    "id": "seed-phys-015",
    "subject": "Physics",
    "topic": "Mechanics",
    "concept": "Conservation of momentum",
    "curriculum_topic": "Mechanics",
    "curriculum_concept": "Newton's laws of motion",
    "difficulty": "advanced",
    "question_text": "A 2 kg ball moving at 6 m/s hits and sticks to a stationary 4 kg ball. What is their common velocity after impact?",
    "options": [
      "3 m/s",
      "4 m/s",
      "12 m/s",
      "2 m/s"
    ],
    "correct_index": 3,
    "explanation": "Momentum before = 2 × 6 = 12. Combined mass = 6 kg, so v = 12/6 = 2 m/s. Why the others fail: 3 divides by the stationary mass only; momentum is conserved, kinetic energy is not.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "12/6"
    }
  },
  {
    "id": "seed-phys-016",
    "subject": "Physics",
    "topic": "Mechanics",
    "concept": "Friction",
    "curriculum_topic": "Mechanics",
    "curriculum_concept": "Newton's laws of motion",
    "difficulty": "intermediate",
    "question_text": "A box of weight 200 N rests on a floor with coefficient of friction μ = 0.3. What is the maximum frictional force?",
    "options": [
      "200 N",
      "20 N",
      "60 N",
      "667 N"
    ],
    "correct_index": 2,
    "explanation": "F_max = μR = 0.3 × 200 = 60 N (R equals weight on a horizontal floor). Why the others fail: 200 N assumes μ = 1; friction is μ times the normal reaction.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "0.3*200"
    }
  },
  {
    "id": "seed-phys-017",
    "subject": "Physics",
    "topic": "Mechanics",
    "concept": "Pressure",
    "curriculum_topic": "Mechanics",
    "curriculum_concept": "Newton's laws of motion",
    "difficulty": "intermediate",
    "question_text": "A force of 300 N acts on an area of 0.5 m². What is the pressure?",
    "options": [
      "150 Pa",
      "600 Pa",
      "300.5 Pa",
      "60 Pa"
    ],
    "correct_index": 1,
    "explanation": "P = F/A = 300/0.5 = 600 Pa. Why the others fail: 150 multiplies force by area instead of dividing.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "300/0.5"
    }
  },
  {
    "id": "seed-phys-018",
    "subject": "Physics",
    "topic": "Mechanics",
    "concept": "Newton's laws",
    "curriculum_topic": "Mechanics",
    "curriculum_concept": "Newton's laws of motion",
    "difficulty": "beginner",
    "question_text": "A book rests on a table. Which statement about the forces on the book is correct?",
    "options": [
      "Weight acts downward and the table pushes up with an equal normal reaction",
      "No forces act on it because it is not moving",
      "Only gravity acts, but the book is too heavy to fall",
      "Friction holds it up against gravity"
    ],
    "correct_index": 0,
    "explanation": "Newton's first law: zero acceleration means zero net force — weight down is balanced by the normal reaction up. Why the others fail: Stationary does not mean force-free; friction acts parallel to the surface, not upward here.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Weight acts downward and the table pushes up with an equal normal reaction"
    }
  },
  {
    "id": "seed-phys-019",
    "subject": "Physics",
    "topic": "Mechanics",
    "concept": "Kinetic energy",
    "curriculum_topic": "Mechanics",
    "curriculum_concept": "Work, energy and power",
    "difficulty": "intermediate",
    "question_text": "What is the kinetic energy of a 2 kg mass moving at 5 m/s? (KE = ½mv²)",
    "options": [
      "10 J",
      "50 J",
      "5 J",
      "25 J"
    ],
    "correct_index": 3,
    "explanation": "KE = ½mv² = ½ × 2 × 5² = ½ × 2 × 25 = 25 J. Note the speed is squared. Why the others fail: 50 forgets the ½; 10 is the momentum (mv), a different quantity.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "1/2*2*5^2"
    }
  },
  {
    "id": "seed-phys-020",
    "subject": "Physics",
    "topic": "Mechanics",
    "concept": "Potential energy",
    "curriculum_topic": "Mechanics",
    "curriculum_concept": "Work, energy and power",
    "difficulty": "beginner",
    "question_text": "A 4 kg load is lifted 3 m. Taking g = 10 m/s², how much gravitational potential energy does it gain?",
    "options": [
      "12 J",
      "40 J",
      "120 J",
      "7 J"
    ],
    "correct_index": 2,
    "explanation": "ΔPE = mgh = 4 × 10 × 3 = 120 J. Why the others fail: 12 multiplies mass by height but forgets g.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "4*10*3"
    }
  },
  {
    "id": "seed-phys-021",
    "subject": "Physics",
    "topic": "Mechanics",
    "concept": "Power",
    "curriculum_topic": "Mechanics",
    "curriculum_concept": "Work, energy and power",
    "difficulty": "intermediate",
    "question_text": "A machine does 6000 J of work in 30 s. What is its power?",
    "options": [
      "180000 W",
      "200 W",
      "20 W",
      "6030 W"
    ],
    "correct_index": 1,
    "explanation": "P = W/t = 6000/30 = 200 W. Why the others fail: 180,000 multiplies work by time.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "6000/30"
    }
  },
  {
    "id": "seed-phys-022",
    "subject": "Physics",
    "topic": "Mechanics",
    "concept": "Work done",
    "curriculum_topic": "Mechanics",
    "curriculum_concept": "Work, energy and power",
    "difficulty": "beginner",
    "question_text": "A force of 40 N pushes a box 5 m in the direction of the force. How much work is done?",
    "options": [
      "200 J",
      "8 J",
      "45 J",
      "35 J"
    ],
    "correct_index": 0,
    "explanation": "Work = force × distance moved in the force's direction = 40 × 5 = 200 J. Why the others fail: 8 divides force by distance; 45 adds them. Work is a product.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "40*5"
    }
  },
  {
    "id": "seed-phys-023",
    "subject": "Physics",
    "topic": "Mechanics",
    "concept": "Efficiency",
    "curriculum_topic": "Mechanics",
    "curriculum_concept": "Work, energy and power",
    "difficulty": "intermediate",
    "question_text": "A motor takes in 500 W of electrical power and delivers 400 W of mechanical power. What is its efficiency?",
    "options": [
      "125%",
      "100%",
      "20%",
      "80%"
    ],
    "correct_index": 3,
    "explanation": "Efficiency = useful output/input × 100 = 400/500 × 100 = 80%. Why the others fail: 125% inverts the ratio — efficiency can never exceed 100%.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "400/500*100"
    }
  },
  {
    "id": "seed-phys-024",
    "subject": "Physics",
    "topic": "Mechanics",
    "concept": "Energy conversion",
    "curriculum_topic": "Mechanics",
    "curriculum_concept": "Work, energy and power",
    "difficulty": "advanced",
    "question_text": "A 1 kg ball falls from rest through 5 m (g = 10 m/s², no air resistance). What is its speed just before hitting the ground?",
    "options": [
      "50 m/s",
      "7.1 m/s",
      "10 m/s",
      "100 m/s"
    ],
    "correct_index": 2,
    "explanation": "mgh = ½mv² → v = √(2gh) = √(2×10×5) = √100 = 10 m/s. Why the others fail: 50 is the energy in joules, not the speed; 7.1 forgets the factor 2.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "sqrt(2*10*5)"
    }
  },
  {
    "id": "seed-phys-025",
    "subject": "Physics",
    "topic": "Mechanics",
    "concept": "Simple harmonic motion",
    "curriculum_topic": "Mechanics",
    "curriculum_concept": "Simple harmonic motion",
    "difficulty": "intermediate",
    "question_text": "A pendulum completes 20 oscillations in 40 s. What is its period?",
    "options": [
      "0.5 s",
      "2 s",
      "800 s",
      "20 s"
    ],
    "correct_index": 1,
    "explanation": "Period T = total time/number = 40/20 = 2 s. (Frequency would be 0.5 Hz.) Why the others fail: 0.5 is the frequency, the reciprocal of period.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "40/20"
    }
  },
  {
    "id": "seed-phys-026",
    "subject": "Physics",
    "topic": "Mechanics",
    "concept": "Simple harmonic motion",
    "curriculum_topic": "Mechanics",
    "curriculum_concept": "Simple harmonic motion",
    "difficulty": "advanced",
    "question_text": "For a simple pendulum, doubling the length (same g) will:",
    "options": [
      "Increase the period by a factor of √2",
      "Double the period",
      "Halve the period",
      "Leave the period unchanged"
    ],
    "correct_index": 0,
    "explanation": "T = 2π√(L/g), so T ∝ √L. Doubling L multiplies T by √2 ≈ 1.41. Why the others fail: Period depends on the square root of length, not length directly; mass does not affect it.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Increase the period by a factor of √2"
    }
  },
  {
    "id": "seed-phys-027",
    "subject": "Physics",
    "topic": "Thermal Physics",
    "concept": "Specific heat capacity",
    "curriculum_topic": "Thermal Physics",
    "curriculum_concept": "Temperature and heat",
    "difficulty": "intermediate",
    "question_text": "How much heat is needed to raise 2 kg of water by 10 °C? (c = 4200 J/kg·°C, Q = mcΔT)",
    "options": [
      "8400 J",
      "42000 J",
      "212 J",
      "84000 J"
    ],
    "correct_index": 3,
    "explanation": "Q = 2 × 4200 × 10 = 84,000 J. Why the others fail: 8,400 drops a factor of 10; 42,000 uses 1 kg instead of 2 kg.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "2*4200*10"
    }
  },
  {
    "id": "seed-phys-028",
    "subject": "Physics",
    "topic": "Thermal Physics",
    "concept": "Latent heat",
    "curriculum_topic": "Thermal Physics",
    "curriculum_concept": "Temperature and heat",
    "difficulty": "advanced",
    "question_text": "How much heat is needed to melt 0.5 kg of ice at 0 °C? (specific latent heat of fusion = 340,000 J/kg)",
    "options": [
      "340000 J",
      "680000 J",
      "170000 J",
      "17000 J"
    ],
    "correct_index": 2,
    "explanation": "Q = mL = 0.5 × 340,000 = 170,000 J. Temperature stays at 0 °C during melting. Why the others fail: 340,000 is for a full kilogram.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "0.5*340000"
    }
  },
  {
    "id": "seed-phys-029",
    "subject": "Physics",
    "topic": "Thermal Physics",
    "concept": "Heat transfer",
    "curriculum_topic": "Thermal Physics",
    "curriculum_concept": "Temperature and heat",
    "difficulty": "beginner",
    "question_text": "By which process does heat from the Sun reach the Earth?",
    "options": [
      "Conduction",
      "Radiation",
      "Convection",
      "Diffusion"
    ],
    "correct_index": 1,
    "explanation": "Space is (nearly) a vacuum, so only radiation — electromagnetic waves needing no medium — can carry the heat. Why the others fail: Conduction and convection both need a material medium.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Radiation"
    }
  },
  {
    "id": "seed-phys-030",
    "subject": "Physics",
    "topic": "Thermal Physics",
    "concept": "Thermal expansion",
    "curriculum_topic": "Thermal Physics",
    "curriculum_concept": "Thermal expansion",
    "difficulty": "intermediate",
    "question_text": "A metal rod 2 m long expands by 0.0012 m when heated by 50 °C. What is its coefficient of linear expansion α? (ΔL = αLΔT)",
    "options": [
      "1.2 × 10⁻⁵ /°C",
      "6 × 10⁻⁴ /°C",
      "1.2 × 10⁻³ /°C",
      "2.4 × 10⁻⁵ /°C"
    ],
    "correct_index": 0,
    "explanation": "α = ΔL/(LΔT) = 0.0012/(2 × 50) = 0.0012/100 = 1.2 × 10⁻⁵ /°C. Why the others fail: 6 × 10⁻⁴ forgets to divide by the length.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "1.2 × 10⁻⁵ /°C"
    }
  },
  {
    "id": "seed-phys-031",
    "subject": "Physics",
    "topic": "Thermal Physics",
    "concept": "Gas laws",
    "curriculum_topic": "Thermal Physics",
    "curriculum_concept": "Ideal gas laws",
    "difficulty": "intermediate",
    "question_text": "A gas at constant temperature has volume 4 m³ at pressure 100 kPa. What is its volume at 200 kPa? (Boyle's law)",
    "options": [
      "8 m³",
      "4 m³",
      "0.5 m³",
      "2 m³"
    ],
    "correct_index": 3,
    "explanation": "P₁V₁ = P₂V₂ → V₂ = 100 × 4/200 = 2 m³. Doubling pressure halves volume. Why the others fail: 8 m³ treats pressure and volume as directly proportional — Boyle's law is inverse.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "100*4/200"
    }
  },
  {
    "id": "seed-phys-032",
    "subject": "Physics",
    "topic": "Thermal Physics",
    "concept": "Gas laws",
    "curriculum_topic": "Thermal Physics",
    "curriculum_concept": "Ideal gas laws",
    "difficulty": "advanced",
    "question_text": "A gas at constant pressure occupies 300 cm³ at 27 °C. What volume does it occupy at 127 °C? (Charles's law)",
    "options": [
      "1411 cm³",
      "300 cm³",
      "400 cm³",
      "360 cm³"
    ],
    "correct_index": 2,
    "explanation": "Convert to kelvin: 27 °C = 300 K, 127 °C = 400 K. V₂ = 300 × 400/300 = 400 cm³. Why the others fail: Using Celsius directly (127/27) gives the absurd 1411 cm³ — gas laws need absolute temperature.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "300*400/300"
    }
  },
  {
    "id": "seed-phys-033",
    "subject": "Physics",
    "topic": "Thermal Physics",
    "concept": "Thermodynamics",
    "curriculum_topic": "Thermal Physics",
    "curriculum_concept": "First law of thermodynamics",
    "difficulty": "advanced",
    "question_text": "A gas absorbs 500 J of heat and does 200 J of work expanding. Using ΔU = Q − W, what is the change in internal energy?",
    "options": [
      "700 J",
      "300 J",
      "-300 J",
      "200 J"
    ],
    "correct_index": 1,
    "explanation": "ΔU = Q − W = 500 − 200 = 300 J. The gas gains internal energy. Why the others fail: 700 adds heat and work; work done BY the gas leaves the gas, so it is subtracted.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "500-200"
    }
  },
  {
    "id": "seed-phys-034",
    "subject": "Physics",
    "topic": "Thermal Physics",
    "concept": "Temperature scales",
    "curriculum_topic": "Thermal Physics",
    "curriculum_concept": "Temperature and heat",
    "difficulty": "beginner",
    "question_text": "What is 0 °C on the Kelvin scale?",
    "options": [
      "273 K",
      "0 K",
      "100 K",
      "−273 K"
    ],
    "correct_index": 0,
    "explanation": "K = °C + 273, so 0 °C = 273 K. Absolute zero is 0 K = −273 °C. Why the others fail: 0 K is absolute zero, the coldest possible temperature — not the freezing point of water.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "273 K"
    }
  },
  {
    "id": "seed-phys-035",
    "subject": "Physics",
    "topic": "Waves & Optics",
    "concept": "Wave motion",
    "curriculum_topic": "Waves & Optics",
    "curriculum_concept": "Wave motion",
    "difficulty": "beginner",
    "question_text": "A wave has frequency 5 Hz and wavelength 2 m. What is its speed? (v = fλ)",
    "options": [
      "2.5 m/s",
      "7 m/s",
      "0.4 m/s",
      "10 m/s"
    ],
    "correct_index": 3,
    "explanation": "Wave equation: v = fλ = 5 × 2 = 10 m/s. Five whole wavelengths pass each second. Why the others fail: 2.5 divides f by λ; 7 adds them. Speed is frequency times wavelength.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "5*2"
    }
  },
  {
    "id": "seed-phys-036",
    "subject": "Physics",
    "topic": "Waves & Optics",
    "concept": "Wave motion",
    "curriculum_topic": "Waves & Optics",
    "curriculum_concept": "Wave motion",
    "difficulty": "intermediate",
    "question_text": "Sound of frequency 340 Hz travels at 340 m/s in air. What is its wavelength?",
    "options": [
      "0.5 m",
      "2 m",
      "1 m",
      "340 m"
    ],
    "correct_index": 2,
    "explanation": "λ = v/f = 340/340 = 1 m. Why the others fail: 340 m confuses speed with wavelength.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "340/340"
    }
  },
  {
    "id": "seed-phys-037",
    "subject": "Physics",
    "topic": "Waves & Optics",
    "concept": "Wave motion",
    "curriculum_topic": "Waves & Optics",
    "curriculum_concept": "Wave motion",
    "difficulty": "beginner",
    "question_text": "Which of these is a longitudinal wave?",
    "options": [
      "Light",
      "Sound in air",
      "Water surface waves (mainly transverse)",
      "Radio waves"
    ],
    "correct_index": 1,
    "explanation": "In sound, air particles vibrate parallel to the direction of travel — longitudinal. Why the others fail: Light and radio waves are transverse electromagnetic waves.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Sound in air"
    }
  },
  {
    "id": "seed-phys-038",
    "subject": "Physics",
    "topic": "Waves & Optics",
    "concept": "Sound waves",
    "curriculum_topic": "Waves & Optics",
    "curriculum_concept": "Sound waves",
    "difficulty": "intermediate",
    "question_text": "A student shouts toward a cliff and hears the echo 2 s later. Speed of sound = 340 m/s. How far away is the cliff?",
    "options": [
      "340 m",
      "680 m",
      "170 m",
      "1360 m"
    ],
    "correct_index": 0,
    "explanation": "Sound travels to the cliff and back: total distance = 340 × 2 = 680 m, so the cliff is 680/2 = 340 m away. Why the others fail: 680 m forgets the return journey — the classic echo trap.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "340*2/2"
    }
  },
  {
    "id": "seed-phys-039",
    "subject": "Physics",
    "topic": "Waves & Optics",
    "concept": "Sound waves",
    "curriculum_topic": "Waves & Optics",
    "curriculum_concept": "Sound waves",
    "difficulty": "intermediate",
    "question_text": "The pitch of a sound depends mainly on its:",
    "options": [
      "Amplitude",
      "Wavelength in the source only",
      "Speed",
      "Frequency"
    ],
    "correct_index": 3,
    "explanation": "Higher frequency = higher pitch. Amplitude controls loudness. Why the others fail: Amplitude is loudness, not pitch — a frequent mix-up.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Frequency"
    }
  },
  {
    "id": "seed-phys-040",
    "subject": "Physics",
    "topic": "Waves & Optics",
    "concept": "Refraction",
    "curriculum_topic": "Waves & Optics",
    "curriculum_concept": "Light and optical instruments",
    "difficulty": "intermediate",
    "question_text": "Light travels at 3.0 × 10⁸ m/s in vacuum and 2.0 × 10⁸ m/s in glass. What is the refractive index of the glass?",
    "options": [
      "0.67",
      "5",
      "1.5",
      "1"
    ],
    "correct_index": 2,
    "explanation": "n = c/v = 3.0/2.0 = 1.5. Why the others fail: 0.67 inverts the ratio; n must exceed 1 for glass.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "3/2"
    }
  },
  {
    "id": "seed-phys-041",
    "subject": "Physics",
    "topic": "Waves & Optics",
    "concept": "Reflection",
    "curriculum_topic": "Waves & Optics",
    "curriculum_concept": "Light and optical instruments",
    "difficulty": "beginner",
    "question_text": "A ray hits a plane mirror at 30° to the normal. What is the angle of reflection?",
    "options": [
      "60°",
      "30°",
      "0°",
      "90°"
    ],
    "correct_index": 1,
    "explanation": "Angle of incidence = angle of reflection, both measured from the normal: 30°. Why the others fail: 60° is the angle to the mirror surface, not to the normal.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "30°"
    }
  },
  {
    "id": "seed-phys-042",
    "subject": "Physics",
    "topic": "Waves & Optics",
    "concept": "Lenses",
    "curriculum_topic": "Waves & Optics",
    "curriculum_concept": "Light and optical instruments",
    "difficulty": "advanced",
    "question_text": "A converging lens has focal length 10 cm. An object is placed 30 cm from the lens. Where is the image? (1/f = 1/u + 1/v)",
    "options": [
      "15 cm",
      "30 cm",
      "7.5 cm",
      "20 cm"
    ],
    "correct_index": 0,
    "explanation": "1/v = 1/f − 1/u = 1/10 − 1/30 = 2/30, so v = 15 cm (real, inverted, diminished). Why the others fail: 7.5 adds 1/10 + 1/30 instead of subtracting.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "1/(1/10-1/30)"
    }
  },
  {
    "id": "seed-phys-043",
    "subject": "Physics",
    "topic": "Waves & Optics",
    "concept": "Total internal reflection",
    "curriculum_topic": "Waves & Optics",
    "curriculum_concept": "Light and optical instruments",
    "difficulty": "advanced",
    "question_text": "Total internal reflection can occur only when light travels:",
    "options": [
      "From air into glass at any angle",
      "From a less dense to a denser medium, beyond the critical angle",
      "Along the normal",
      "From a denser to a less dense medium, beyond the critical angle"
    ],
    "correct_index": 3,
    "explanation": "TIR needs light inside the denser medium hitting the boundary at more than the critical angle. Why the others fail: Going into a denser medium bends light toward the normal — it always gets through.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "From a denser to a less dense medium, beyond the critical angle"
    }
  },
  {
    "id": "seed-phys-044",
    "subject": "Physics",
    "topic": "Waves & Optics",
    "concept": "Mirrors",
    "curriculum_topic": "Waves & Optics",
    "curriculum_concept": "Light and optical instruments",
    "difficulty": "intermediate",
    "question_text": "An object stands 2 m in front of a plane mirror. How far is the image from the object?",
    "options": [
      "2 m",
      "1 m",
      "4 m",
      "0 m"
    ],
    "correct_index": 2,
    "explanation": "The image is 2 m behind the mirror, so object-to-image distance = 2 + 2 = 4 m. Why the others fail: 2 m is object-to-mirror (or mirror-to-image), not the full separation.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "2+2"
    }
  },
  {
    "id": "seed-phys-045",
    "subject": "Physics",
    "topic": "Electricity & Magnetism",
    "concept": "Current electricity",
    "curriculum_topic": "Electricity & Magnetism",
    "curriculum_concept": "Current electricity",
    "difficulty": "beginner",
    "question_text": "A current of 2 A flows for 60 s. How much charge passes? (Q = It)",
    "options": [
      "30 C",
      "120 C",
      "62 C",
      "0.033 C"
    ],
    "correct_index": 1,
    "explanation": "Charge = current × time = 2 × 60 = 120 C (one ampere is one coulomb per second). Why the others fail: 30 divides current by time; 62 adds them.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "2*60"
    }
  },
  {
    "id": "seed-phys-046",
    "subject": "Physics",
    "topic": "Electricity & Magnetism",
    "concept": "Ohm's law",
    "curriculum_topic": "Electricity & Magnetism",
    "curriculum_concept": "Current electricity",
    "difficulty": "beginner",
    "question_text": "A 12 V battery is connected across a 4 Ω resistor. What current flows? (V = IR)",
    "options": [
      "3 A",
      "48 A",
      "0.33 A",
      "8 A"
    ],
    "correct_index": 0,
    "explanation": "Ohm's law V = IR rearranged: I = V/R = 12/4 = 3 A through the resistor. Why the others fail: 48 multiplies V by R; 0.33 is R/V, the inverted ratio.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "12/4"
    }
  },
  {
    "id": "seed-phys-047",
    "subject": "Physics",
    "topic": "Electricity & Magnetism",
    "concept": "Resistors in series/parallel",
    "curriculum_topic": "Electricity & Magnetism",
    "curriculum_concept": "Current electricity",
    "difficulty": "intermediate",
    "question_text": "Resistors of 6 Ω and 3 Ω are connected in parallel. What is their combined resistance?",
    "options": [
      "9 Ω",
      "4.5 Ω",
      "18 Ω",
      "2 Ω"
    ],
    "correct_index": 3,
    "explanation": "1/R = 1/6 + 1/3 = 1/2, so R = 2 Ω — less than the smallest resistor, as parallel always is. Why the others fail: 9 Ω is the series value.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "1/(1/6+1/3)"
    }
  },
  {
    "id": "seed-phys-048",
    "subject": "Physics",
    "topic": "Electricity & Magnetism",
    "concept": "Electrical power",
    "curriculum_topic": "Electricity & Magnetism",
    "curriculum_concept": "Current electricity",
    "difficulty": "intermediate",
    "question_text": "An electric heater draws 5 A from a 240 V supply. What is its power?",
    "options": [
      "48 W",
      "245 W",
      "1200 W",
      "6000 W"
    ],
    "correct_index": 2,
    "explanation": "P = VI = 240 × 5 = 1200 W. Why the others fail: 48 divides V by I (that gives resistance).",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "240*5"
    }
  },
  {
    "id": "seed-phys-049",
    "subject": "Physics",
    "topic": "Electricity & Magnetism",
    "concept": "Electrical energy",
    "curriculum_topic": "Electricity & Magnetism",
    "curriculum_concept": "Current electricity",
    "difficulty": "advanced",
    "question_text": "A 100 W bulb is left on for 10 hours. How many kilowatt-hours (units) of energy does it use?",
    "options": [
      "1000 kWh",
      "1 kWh",
      "10 kWh",
      "0.1 kWh"
    ],
    "correct_index": 1,
    "explanation": "Energy = power × time = 0.1 kW × 10 h = 1 kWh. Why the others fail: 1000 forgets to convert watts to kilowatts.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "0.1*10"
    }
  },
  {
    "id": "seed-phys-050",
    "subject": "Physics",
    "topic": "Electricity & Magnetism",
    "concept": "Capacitance",
    "curriculum_topic": "Electricity & Magnetism",
    "curriculum_concept": "Capacitance",
    "difficulty": "intermediate",
    "question_text": "A capacitor stores 0.002 C of charge at 100 V. What is its capacitance? (C = Q/V)",
    "options": [
      "2 × 10⁻⁵ F",
      "0.2 F",
      "5 × 10⁴ F",
      "2 × 10⁻³ F"
    ],
    "correct_index": 0,
    "explanation": "C = Q/V = 0.002/100 = 2 × 10⁻⁵ F (20 µF). Why the others fail: 0.2 multiplies Q by V instead of dividing.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "2 × 10⁻⁵ F"
    }
  },
  {
    "id": "seed-phys-051",
    "subject": "Physics",
    "topic": "Electricity & Magnetism",
    "concept": "Capacitance",
    "curriculum_topic": "Electricity & Magnetism",
    "curriculum_concept": "Capacitance",
    "difficulty": "advanced",
    "question_text": "Two capacitors of 4 µF and 6 µF are connected in parallel. What is the total capacitance?",
    "options": [
      "2.4 µF",
      "24 µF",
      "5 µF",
      "10 µF"
    ],
    "correct_index": 3,
    "explanation": "Parallel capacitors add directly: 4 + 6 = 10 µF (opposite rule to resistors). Why the others fail: 2.4 µF is the series value.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "4+6"
    }
  },
  {
    "id": "seed-phys-052",
    "subject": "Physics",
    "topic": "Electricity & Magnetism",
    "concept": "Electric fields",
    "curriculum_topic": "Electricity & Magnetism",
    "curriculum_concept": "Electric fields",
    "difficulty": "intermediate",
    "question_text": "A charge of 2 C experiences a force of 10 N in an electric field. What is the field strength? (E = F/q)",
    "options": [
      "20 N/C",
      "0.2 N/C",
      "5 N/C",
      "12 N/C"
    ],
    "correct_index": 2,
    "explanation": "Field strength is force per unit charge: E = F/q = 10/2 = 5 N/C. Why the others fail: 20 multiplies force by charge; field strength divides by charge.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "10/2"
    }
  },
  {
    "id": "seed-phys-053",
    "subject": "Physics",
    "topic": "Electricity & Magnetism",
    "concept": "Electromagnetic induction",
    "curriculum_topic": "Electricity & Magnetism",
    "curriculum_concept": "Electromagnetic induction",
    "difficulty": "intermediate",
    "question_text": "A magnet is pushed into a coil connected to a galvanometer. The needle deflects because:",
    "options": [
      "The magnet's field pushes electrons directly",
      "The changing magnetic flux through the coil induces an e.m.f.",
      "The coil becomes magnetised permanently",
      "Heat from movement generates current"
    ],
    "correct_index": 1,
    "explanation": "Faraday's law: a changing flux linkage induces an e.m.f. A stationary magnet induces nothing. Why the others fail: A steady field, however strong, induces no e.m.f. — change is essential.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "The changing magnetic flux through the coil induces an e.m.f."
    }
  },
  {
    "id": "seed-phys-054",
    "subject": "Physics",
    "topic": "Electricity & Magnetism",
    "concept": "Transformers & AC",
    "curriculum_topic": "Electricity & Magnetism",
    "curriculum_concept": "AC circuits",
    "difficulty": "advanced",
    "question_text": "A transformer has 1000 primary turns and 100 secondary turns. If 240 V a.c. is applied to the primary, what is the secondary voltage (ideal transformer)?",
    "options": [
      "24 V",
      "2400 V",
      "240 V",
      "120 V"
    ],
    "correct_index": 0,
    "explanation": "Vs/Vp = Ns/Np = 100/1000 = 0.1, so Vs = 24 V (step-down). Why the others fail: 2400 V inverts the turns ratio.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "240*100/1000"
    }
  },
  {
    "id": "seed-phys-055",
    "subject": "Physics",
    "topic": "Electricity & Magnetism",
    "concept": "AC circuits",
    "curriculum_topic": "Electricity & Magnetism",
    "curriculum_concept": "AC circuits",
    "difficulty": "advanced",
    "question_text": "The r.m.s. value of an alternating current is:",
    "options": [
      "The maximum (peak) value of the current",
      "The average value over a full cycle",
      "Half the peak value",
      "The steady d.c. value that would produce the same heating effect"
    ],
    "correct_index": 3,
    "explanation": "R.m.s. is defined by heating equivalence; for a sine wave Irms = Ipeak/√2. Why the others fail: The average over a full cycle is zero; peak is larger than r.m.s.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "The steady d.c. value that would produce the same heating effect"
    }
  },
  {
    "id": "seed-phys-056",
    "subject": "Physics",
    "topic": "Electricity & Magnetism",
    "concept": "Magnetism",
    "curriculum_topic": "Electricity & Magnetism",
    "curriculum_concept": "Electromagnetic induction",
    "difficulty": "beginner",
    "question_text": "Which material is strongly attracted by a magnet?",
    "options": [
      "Copper",
      "Aluminium",
      "Iron",
      "Wood"
    ],
    "correct_index": 2,
    "explanation": "Iron (and steel, nickel, cobalt) are ferromagnetic. Copper and aluminium are not attracted noticeably. Why the others fail: Being a metal does not make a material magnetic.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Iron"
    }
  },
  {
    "id": "seed-phys-057",
    "subject": "Physics",
    "topic": "Modern Physics",
    "concept": "Photoelectric effect",
    "curriculum_topic": "Modern Physics",
    "curriculum_concept": "Atomic structure",
    "difficulty": "advanced",
    "question_text": "Light of frequency 6 × 10¹⁴ Hz falls on a metal. Taking h = 6.6 × 10⁻³⁴ J·s, what is the energy of one photon? (E = hf)",
    "options": [
      "3.96 × 10⁻⁴⁸ J",
      "3.96 × 10⁻¹⁹ J",
      "1.1 × 10⁻⁴⁸ J",
      "9.1 × 10⁻²⁰ J"
    ],
    "correct_index": 1,
    "explanation": "E = hf = 6.6 × 10⁻³⁴ × 6 × 10¹⁴ = 39.6 × 10⁻²⁰ = 3.96 × 10⁻¹⁹ J. Why the others fail: Adding the exponents wrongly (−34 + 14 = −20, then normalising) is the usual slip.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "3.96 × 10⁻¹⁹ J"
    }
  },
  {
    "id": "seed-phys-058",
    "subject": "Physics",
    "topic": "Modern Physics",
    "concept": "Atomic structure",
    "curriculum_topic": "Modern Physics",
    "curriculum_concept": "Atomic structure",
    "difficulty": "beginner",
    "question_text": "In the Bohr model, electrons in an atom occupy:",
    "options": [
      "Fixed energy levels (shells) around the nucleus",
      "Random positions anywhere in the atom",
      "The nucleus, mixed with protons",
      "Only the surface of the atom"
    ],
    "correct_index": 0,
    "explanation": "Electrons sit in discrete shells/energy levels; jumping between levels absorbs or emits photons. Why the others fail: Electrons are not in the nucleus — that holds protons and neutrons.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Fixed energy levels (shells) around the nucleus"
    }
  },
  {
    "id": "seed-phys-059",
    "subject": "Physics",
    "topic": "Modern Physics",
    "concept": "Radioactivity & half-life",
    "curriculum_topic": "Modern Physics",
    "curriculum_concept": "Nuclear physics",
    "difficulty": "intermediate",
    "question_text": "A radioactive sample has a half-life of 5 days. What fraction remains after 15 days?",
    "options": [
      "1/3",
      "1/6",
      "3/4",
      "1/8"
    ],
    "correct_index": 3,
    "explanation": "15 days = 3 half-lives. Fraction = (1/2)³ = 1/8. Why the others fail: 1/3 divides 5 by 15 linearly — decay is exponential, halving each half-life.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "(1/2)^3"
    }
  },
  {
    "id": "seed-phys-060",
    "subject": "Physics",
    "topic": "Modern Physics",
    "concept": "Radioactivity",
    "curriculum_topic": "Modern Physics",
    "curriculum_concept": "Nuclear physics",
    "difficulty": "intermediate",
    "question_text": "Which radiation is stopped by a sheet of paper?",
    "options": [
      "Beta particles",
      "Gamma rays",
      "Alpha particles",
      "X-rays"
    ],
    "correct_index": 2,
    "explanation": "Alpha particles are heavy and strongly ionising, so a few cm of air or a sheet of paper stops them. Why the others fail: Beta needs aluminium; gamma/X-rays need thick lead — penetration order is α < β < γ.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Alpha particles"
    }
  },
  {
    "id": "seed-phys-061",
    "subject": "Physics",
    "topic": "Modern Physics",
    "concept": "Nuclear physics",
    "curriculum_topic": "Modern Physics",
    "curriculum_concept": "Nuclear physics",
    "difficulty": "advanced",
    "question_text": "In beta-minus decay, what happens inside the nucleus?",
    "options": [
      "A proton changes into a neutron and a positron is emitted",
      "A neutron changes into a proton and an electron is emitted",
      "The nucleus splits into two equal halves",
      "An alpha particle is emitted"
    ],
    "correct_index": 1,
    "explanation": "β⁻ decay: n → p + e⁻ (+ antineutrino). Mass number stays the same, atomic number rises by 1. Why the others fail: Proton-to-neutron is beta-plus decay; splitting is fission.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "A neutron changes into a proton and an electron is emitted"
    }
  },
  {
    "id": "seed-phys-062",
    "subject": "Physics",
    "topic": "Modern Physics",
    "concept": "Atomic structure",
    "curriculum_topic": "Modern Physics",
    "curriculum_concept": "Atomic structure",
    "difficulty": "intermediate",
    "question_text": "An atom has atomic number 11 and mass number 23. How many neutrons does it contain?",
    "options": [
      "12",
      "11",
      "23",
      "34"
    ],
    "correct_index": 0,
    "explanation": "Neutrons = mass number − atomic number = 23 − 11 = 12. Why the others fail: 11 is the proton (and electron) count.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "23-11"
    }
  },
  {
    "id": "seed-phys-063",
    "subject": "Physics",
    "topic": "Mechanics",
    "concept": "Density",
    "curriculum_topic": "Mechanics",
    "curriculum_concept": "Motion in one dimension",
    "difficulty": "beginner",
    "question_text": "A block has mass 600 g and volume 200 cm³. What is its density?",
    "options": [
      "120000 g/cm³",
      "0.33 g/cm³",
      "800 g/cm³",
      "3 g/cm³"
    ],
    "correct_index": 3,
    "explanation": "Density = mass/volume = 600/200 = 3 g/cm³. Why the others fail: 0.33 inverts mass and volume.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "600/200"
    }
  },
  {
    "id": "seed-phys-064",
    "subject": "Physics",
    "topic": "Waves & Optics",
    "concept": "Electromagnetic spectrum",
    "curriculum_topic": "Waves & Optics",
    "curriculum_concept": "Wave motion",
    "difficulty": "intermediate",
    "question_text": "Which electromagnetic wave has the longest wavelength?",
    "options": [
      "Gamma rays",
      "Visible light",
      "Radio waves",
      "Ultraviolet"
    ],
    "correct_index": 2,
    "explanation": "Order by wavelength: radio > microwave > infrared > visible > ultraviolet > X-ray > gamma. Why the others fail: Gamma rays have the shortest wavelength and highest frequency/energy.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Radio waves"
    }
  },
  {
    "id": "seed-phys-065",
    "subject": "Physics",
    "topic": "Electricity & Magnetism",
    "concept": "Resistivity",
    "curriculum_topic": "Electricity & Magnetism",
    "curriculum_concept": "Current electricity",
    "difficulty": "exam",
    "question_text": "A wire of length 2 m and cross-sectional area 1 × 10⁻⁶ m² has resistivity 1 × 10⁻⁶ Ω·m. What is its resistance? (R = ρL/A)",
    "options": [
      "0.5 Ω",
      "2 Ω",
      "4 Ω",
      "1 Ω"
    ],
    "correct_index": 1,
    "explanation": "R = ρL/A = (1×10⁻⁶ × 2)/(1×10⁻⁶) = 2 Ω. Why the others fail: 0.5 inverts L and A.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "1*2/1"
    }
  },
  {
    "id": "seed-phys-066",
    "subject": "Physics",
    "topic": "Mechanics",
    "concept": "Gravitation",
    "curriculum_topic": "Mechanics",
    "curriculum_concept": "Newton's laws of motion",
    "difficulty": "exam",
    "question_text": "On the Moon, g ≈ 1.6 m/s². What is the weight of a 50 kg astronaut there?",
    "options": [
      "80 N",
      "500 N",
      "50 N",
      "31.25 N"
    ],
    "correct_index": 0,
    "explanation": "Weight = mg = 50 × 1.6 = 80 N. Her mass is still 50 kg. Why the others fail: 500 N is her Earth weight (g = 10).",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "50*1.6"
    }
  },
  {
    "id": "seed-phys-067",
    "subject": "Physics",
    "topic": "Mechanics",
    "concept": "Equations of motion",
    "curriculum_topic": "Mechanics",
    "curriculum_concept": "Motion in one dimension",
    "difficulty": "exam",
    "question_text": "A train accelerates uniformly from 10 m/s to 30 m/s in 20 s. What distance does it cover?",
    "options": [
      "600 m",
      "200 m",
      "800 m",
      "400 m"
    ],
    "correct_index": 3,
    "explanation": "Average velocity = (10+30)/2 = 20 m/s. Distance = 20 × 20 = 400 m. Why the others fail: 600 uses final velocity for the whole time.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "(10+30)/2*20"
    }
  },
  {
    "id": "seed-phys-068",
    "subject": "Physics",
    "topic": "Mechanics",
    "concept": "Newton's laws",
    "curriculum_topic": "Mechanics",
    "curriculum_concept": "Newton's laws of motion",
    "difficulty": "intermediate",
    "question_text": "A passenger lurches forward when a bus brakes suddenly because of:",
    "options": [
      "Gravity pulling forward",
      "Friction from the seat pushing forward",
      "Inertia — the body tends to keep moving at the bus's previous velocity",
      "Air pressure"
    ],
    "correct_index": 2,
    "explanation": "Newton's first law: without a backward force on the passenger, they continue forward relative to the bus. Why the others fail: Seatbelts provide that backward force.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Inertia — the body tends to keep moving at the bus's previous velocity"
    }
  },
  {
    "id": "seed-phys-069",
    "subject": "Physics",
    "topic": "Waves & Optics",
    "concept": "Wave motion",
    "curriculum_topic": "Waves & Optics",
    "curriculum_concept": "Wave motion",
    "difficulty": "exam",
    "question_text": "A radio wave has wavelength 3 m. Taking c = 3 × 10⁸ m/s, what is its frequency?",
    "options": [
      "9 × 10⁸ Hz",
      "1 × 10⁸ Hz",
      "1 × 10⁻⁸ Hz",
      "3 × 10⁸ Hz"
    ],
    "correct_index": 1,
    "explanation": "f = c/λ = 3×10⁸/3 = 1×10⁸ Hz (100 MHz, FM band). Why the others fail: Multiplying c by λ gives the wrong power of ten.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "1 × 10⁸ Hz"
    }
  },
  {
    "id": "seed-phys-070",
    "subject": "Physics",
    "topic": "Electricity & Magnetism",
    "concept": "Current electricity",
    "curriculum_topic": "Electricity & Magnetism",
    "curriculum_concept": "Current electricity",
    "difficulty": "exam",
    "question_text": "Three 2 Ω resistors in series are connected to a 12 V battery. What current flows?",
    "options": [
      "2 A",
      "6 A",
      "18 A",
      "0.5 A"
    ],
    "correct_index": 0,
    "explanation": "Series resistance = 2+2+2 = 6 Ω. I = V/R = 12/6 = 2 A. Why the others fail: 6 A uses a single resistor's value.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "12/6"
    }
  },
  {
    "id": "seed-phys-071",
    "subject": "Physics",
    "topic": "Thermal Physics",
    "concept": "Temperature and heat",
    "curriculum_topic": "Thermal Physics",
    "curriculum_concept": "Temperature and heat",
    "difficulty": "intermediate",
    "question_text": "Why are cooking pots often made with black, rough outer surfaces?",
    "options": [
      "Black metal conducts better",
      "Rough surfaces stop convection",
      "Colour changes the boiling point",
      "Black surfaces are good absorbers (and emitters) of radiant heat"
    ],
    "correct_index": 3,
    "explanation": "Dull black surfaces absorb radiation best; shiny surfaces reflect it (why vacuum flasks are silvered). Why the others fail: Conduction depends on the metal, not its colour.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Black surfaces are good absorbers (and emitters) of radiant heat"
    }
  },
  {
    "id": "seed-phys-072",
    "subject": "Physics",
    "topic": "Mechanics",
    "concept": "Work, energy and power",
    "curriculum_topic": "Mechanics",
    "curriculum_concept": "Work, energy and power",
    "difficulty": "exam",
    "question_text": "A crane lifts a 500 kg load through 10 m in 25 s (g = 10 m/s²). What is its useful power output?",
    "options": [
      "5000 W",
      "200 W",
      "2000 W",
      "125000 W"
    ],
    "correct_index": 2,
    "explanation": "Work = mgh = 500×10×10 = 50,000 J. Power = 50,000/25 = 2000 W. Why the others fail: 5000 W is mgh/10 — dividing by height instead of time.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "500*10*10/25"
    }
  },
  {
    "id": "seed-phys-073",
    "subject": "Physics",
    "topic": "Modern Physics",
    "concept": "Nuclear physics",
    "curriculum_topic": "Modern Physics",
    "curriculum_concept": "Nuclear physics",
    "difficulty": "exam",
    "question_text": "Which process powers the Sun?",
    "options": [
      "Nuclear fission of uranium",
      "Nuclear fusion of hydrogen nuclei into helium",
      "Chemical burning of hydrogen",
      "Radioactive decay of carbon"
    ],
    "correct_index": 1,
    "explanation": "In the core, hydrogen nuclei fuse to helium, releasing energy (E = mc²). Why the others fail: Fission splits heavy nuclei — used in reactors, not the Sun.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "Nuclear fusion of hydrogen nuclei into helium"
    }
  },
  {
    "id": "seed-phys-074",
    "subject": "Physics",
    "topic": "Waves & Optics",
    "concept": "Light and optical instruments",
    "curriculum_topic": "Waves & Optics",
    "curriculum_concept": "Light and optical instruments",
    "difficulty": "exam",
    "question_text": "An object 4 cm tall is placed before a lens; its image is 12 cm tall. What is the magnification?",
    "options": [
      "3",
      "0.33",
      "48",
      "8"
    ],
    "correct_index": 0,
    "explanation": "Magnification = image height/object height = 12/4 = 3 (no unit). Why the others fail: 0.33 inverts the ratio.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "12/4"
    }
  },
  {
    "id": "seed-phys-075",
    "subject": "Physics",
    "topic": "Electricity & Magnetism",
    "concept": "Electromagnetic induction",
    "curriculum_topic": "Electricity & Magnetism",
    "curriculum_concept": "Electromagnetic induction",
    "difficulty": "exam",
    "question_text": "A generator produces alternating current because:",
    "options": [
      "The magnet reverses polarity",
      "Batteries inside switch direction",
      "Resistance changes sign",
      "The coil rotates in a magnetic field, so flux linkage continually reverses"
    ],
    "correct_index": 3,
    "explanation": "Rotation makes induced e.m.f. vary sinusoidally — slip rings take out a.c. (split ring would give d.c.). Why the others fail: The magnet's polarity is fixed; geometry does the reversing.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "The coil rotates in a magnetic field, so flux linkage continually reverses"
    }
  },
  {
    "id": "seed-phys-076",
    "subject": "Physics",
    "topic": "Mechanics",
    "concept": "Simple harmonic motion",
    "curriculum_topic": "Mechanics",
    "curriculum_concept": "Simple harmonic motion",
    "difficulty": "exam",
    "question_text": "A mass on a spring oscillates with frequency 2 Hz. What is its period?",
    "options": [
      "2 s",
      "4 s",
      "0.5 s",
      "1 s"
    ],
    "correct_index": 2,
    "explanation": "T = 1/f = 1/2 = 0.5 s. Why the others fail: 2 s copies the frequency value without inverting.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "1/2"
    }
  }
];
