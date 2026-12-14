// Alpha Study ORIGINAL practice questions — Mathematics.
// Authored for Alpha Study (Phase 3 seed bank). These are NOT past questions
// and must never be presented as JAMB/WAEC/NECO questions. Provenance on every
// item is 'authored_practice'. Each item carries a `verify` block used by
// scripts/verify-seed-bank.mjs: numeric items encode an arithmetic expression
// that re-derives the answer; conceptual items encode the reviewed answer key.
// `concept`/`topic` are precise labels; `curriculum_concept`/`curriculum_topic`
// map each item onto the concept names in src/lib/curriculum.js so tagging
// survives curriculum expansion.

export const MATHEMATICS_SEED = [
  {
    "id": "seed-math-001",
    "subject": "Mathematics",
    "topic": "Number & Numeration",
    "concept": "Order of operations",
    "curriculum_topic": "Number & Numeration",
    "curriculum_concept": "Fractions, decimals, percentages",
    "difficulty": "beginner",
    "question_text": "Evaluate 6 + 4 × 3 − 2.",
    "options": [
      "28",
      "16",
      "14",
      "20"
    ],
    "correct_index": 1,
    "explanation": "Multiplication first: 4 × 3 = 12, so 6 + 12 − 2 = 16. Why the others fail: 28 comes from adding 6 + 4 before multiplying; 14 and 20 mis-order the subtraction.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "6+4*3-2"
    }
  },
  {
    "id": "seed-math-002",
    "subject": "Mathematics",
    "topic": "Number & Numeration",
    "concept": "Fractions",
    "curriculum_topic": "Number & Numeration",
    "curriculum_concept": "Fractions, decimals, percentages",
    "difficulty": "beginner",
    "question_text": "Simplify 3/4 + 5/6.",
    "options": [
      "19/12",
      "4/5",
      "19/24",
      "2/3"
    ],
    "correct_index": 0,
    "explanation": "LCM of 4 and 6 is 12: 3/4 = 9/12 and 5/6 = 10/12, total 19/12. Why the others fail: 8/10 adds numerators and denominators separately; 19/24 uses the wrong common denominator.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "3/4+5/6"
    }
  },
  {
    "id": "seed-math-003",
    "subject": "Mathematics",
    "topic": "Number & Numeration",
    "concept": "Percentages",
    "curriculum_topic": "Number & Numeration",
    "curriculum_concept": "Fractions, decimals, percentages",
    "difficulty": "beginner",
    "question_text": "What is 15% of 240?",
    "options": [
      "24",
      "40",
      "360",
      "36"
    ],
    "correct_index": 3,
    "explanation": "15% = 15/100, and 15/100 × 240 = 36. Why the others fail: 360 is 150% of 240; 24 is 10% of 240.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "15/100*240"
    }
  },
  {
    "id": "seed-math-004",
    "subject": "Mathematics",
    "topic": "Number & Numeration",
    "concept": "Percentage change",
    "curriculum_topic": "Number & Numeration",
    "curriculum_concept": "Fractions, decimals, percentages",
    "difficulty": "intermediate",
    "question_text": "A price rises from ₦800 to ₦920. What is the percentage increase?",
    "options": [
      "12%",
      "20%",
      "15%",
      "120%"
    ],
    "correct_index": 2,
    "explanation": "Increase = 920 − 800 = 120. Percentage increase = 120/800 × 100 = 15%. Why the others fail: 120 is the naira increase, not the percentage; dividing by 920 instead of the original 800 gives about 13%.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "(920-800)/800*100"
    }
  },
  {
    "id": "seed-math-005",
    "subject": "Mathematics",
    "topic": "Number & Numeration",
    "concept": "Decimals",
    "curriculum_topic": "Number & Numeration",
    "curriculum_concept": "Fractions, decimals, percentages",
    "difficulty": "beginner",
    "question_text": "Evaluate 0.6 ÷ 0.03.",
    "options": [
      "2",
      "20",
      "0.2",
      "200"
    ],
    "correct_index": 1,
    "explanation": "Multiply top and bottom by 100: 60 ÷ 3 = 20. Why the others fail: 2 and 0.2 misplace the decimal point; 200 over-shifts it.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "0.6/0.03"
    }
  },
  {
    "id": "seed-math-006",
    "subject": "Mathematics",
    "topic": "Number & Numeration",
    "concept": "Ratio",
    "curriculum_topic": "Number & Numeration",
    "curriculum_concept": "Ratio, rate, proportion",
    "difficulty": "beginner",
    "question_text": "₦1,200 is shared between two people in the ratio 3:5. How much does the person with the larger share get?",
    "options": [
      "750",
      "450",
      "600",
      "800"
    ],
    "correct_index": 0,
    "explanation": "Total parts = 8, one part = 1200/8 = ₦150, larger share = 5 × 150 = ₦750. Why the others fail: ₦450 is the smaller share; ₦600 assumes an equal split.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "1200*5/8"
    }
  },
  {
    "id": "seed-math-007",
    "subject": "Mathematics",
    "topic": "Number & Numeration",
    "concept": "Inverse proportion",
    "curriculum_topic": "Number & Numeration",
    "curriculum_concept": "Ratio, rate, proportion",
    "difficulty": "intermediate",
    "question_text": "6 workers can dig a pit in 10 days. Working at the same rate, how many days will 15 workers take?",
    "options": [
      "25",
      "9",
      "6",
      "4"
    ],
    "correct_index": 3,
    "explanation": "Total work = 6 × 10 = 60 worker-days. With 15 workers: 60/15 = 4 days. Why the others fail: 25 treats it as direct proportion (more workers, more days), which is backwards.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "6*10/15"
    }
  },
  {
    "id": "seed-math-008",
    "subject": "Mathematics",
    "topic": "Number & Numeration",
    "concept": "Rate",
    "curriculum_topic": "Number & Numeration",
    "curriculum_concept": "Ratio, rate, proportion",
    "difficulty": "beginner",
    "question_text": "A cyclist covers 45 km in 1.5 hours. What is the average speed?",
    "options": [
      "67.5 km/h",
      "43.5 km/h",
      "30 km/h",
      "15 km/h"
    ],
    "correct_index": 2,
    "explanation": "Speed = distance/time = 45/1.5 = 30 km/h. Why the others fail: 67.5 multiplies distance by time instead of dividing.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "45/1.5"
    }
  },
  {
    "id": "seed-math-009",
    "subject": "Mathematics",
    "topic": "Number & Numeration",
    "concept": "Number bases",
    "curriculum_topic": "Number & Numeration",
    "curriculum_concept": "Number bases",
    "difficulty": "intermediate",
    "question_text": "Convert the binary number 101101 (base 2) to base 10.",
    "options": [
      "53",
      "45",
      "41",
      "61"
    ],
    "correct_index": 1,
    "explanation": "Place values from the right are 1, 2, 4, 8, 16, 32. Adding the places where 101101 has a 1 gives 45. Why the others fail: The others come from misreading one of the place values.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "45"
    }
  },
  {
    "id": "seed-math-010",
    "subject": "Mathematics",
    "topic": "Number & Numeration",
    "concept": "Number bases",
    "curriculum_topic": "Number & Numeration",
    "curriculum_concept": "Number bases",
    "difficulty": "intermediate",
    "question_text": "Convert the binary number 11010 (base 2) to base 10.",
    "options": [
      "26",
      "34",
      "22",
      "42"
    ],
    "correct_index": 0,
    "explanation": "Place values from the right are 1, 2, 4, 8, 16, 32. Adding the places where 11010 has a 1 gives 26. Why the others fail: The others come from misreading one of the place values.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "26"
    }
  },
  {
    "id": "seed-math-011",
    "subject": "Mathematics",
    "topic": "Number & Numeration",
    "concept": "Number bases",
    "curriculum_topic": "Number & Numeration",
    "curriculum_concept": "Number bases",
    "difficulty": "intermediate",
    "question_text": "Convert the binary number 100111 (base 2) to base 10.",
    "options": [
      "47",
      "35",
      "55",
      "39"
    ],
    "correct_index": 3,
    "explanation": "Place values from the right are 1, 2, 4, 8, 16, 32. Adding the places where 100111 has a 1 gives 39. Why the others fail: The others come from misreading one of the place values.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "39"
    }
  },
  {
    "id": "seed-math-012",
    "subject": "Mathematics",
    "topic": "Number & Numeration",
    "concept": "Number bases",
    "curriculum_topic": "Number & Numeration",
    "curriculum_concept": "Number bases",
    "difficulty": "intermediate",
    "question_text": "Express 43 in base 2.",
    "options": [
      "101101",
      "110101",
      "101011",
      "101001"
    ],
    "correct_index": 2,
    "explanation": "43 = 32 + 8 + 2 + 1, so the 32, 8, 2 and 1 places are 1 and the 16 and 4 places are 0: 101011. Why the others fail: 101101 is 45 and 110101 is 53; check by converting back.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "101011"
    }
  },
  {
    "id": "seed-math-013",
    "subject": "Mathematics",
    "topic": "Number & Numeration",
    "concept": "Number bases",
    "curriculum_topic": "Number & Numeration",
    "curriculum_concept": "Number bases",
    "difficulty": "advanced",
    "question_text": "Convert 324 in base 5 to base 10.",
    "options": [
      "64",
      "89",
      "99",
      "324"
    ],
    "correct_index": 1,
    "explanation": "3 × 5² + 2 × 5 + 4 = 75 + 10 + 4 = 89. Why the others fail: 64 drops the middle term; 324 is the base-5 digits read as base 10.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "3*5^2+2*5+4"
    }
  },
  {
    "id": "seed-math-014",
    "subject": "Mathematics",
    "topic": "Number & Numeration",
    "concept": "Indices",
    "curriculum_topic": "Number & Numeration",
    "curriculum_concept": "Indices and logarithms",
    "difficulty": "intermediate",
    "question_text": "Simplify 2³ × 2⁴ ÷ 2⁵.",
    "options": [
      "4",
      "2",
      "8",
      "16"
    ],
    "correct_index": 0,
    "explanation": "Add indices when multiplying, subtract when dividing: 2^(3+4−5) = 2² = 4. Why the others fail: 8 is 2³ (forgetting the division); 2 is 2¹ from adding all three indices with wrong signs.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "2^3*2^4/2^5"
    }
  },
  {
    "id": "seed-math-015",
    "subject": "Mathematics",
    "topic": "Number & Numeration",
    "concept": "Indices",
    "curriculum_topic": "Number & Numeration",
    "curriculum_concept": "Indices and logarithms",
    "difficulty": "intermediate",
    "question_text": "Evaluate 27^(2/3).",
    "options": [
      "18",
      "3",
      "81",
      "9"
    ],
    "correct_index": 3,
    "explanation": "Cube root of 27 is 3, then square it: 3² = 9. Why the others fail: 18 multiplies 27 by 2/3; 3 is only the cube root step.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "27^(2/3)"
    }
  },
  {
    "id": "seed-math-016",
    "subject": "Mathematics",
    "topic": "Number & Numeration",
    "concept": "Logarithms",
    "curriculum_topic": "Number & Numeration",
    "curriculum_concept": "Indices and logarithms",
    "difficulty": "intermediate",
    "question_text": "If log₁₀ x = 3, what is x?",
    "options": [
      "30",
      "300",
      "1000",
      "100"
    ],
    "correct_index": 2,
    "explanation": "log₁₀ x = 3 means x = 10³ = 1000. Why the others fail: 30 multiplies 10 by 3 instead of raising 10 to the power 3.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "10^3"
    }
  },
  {
    "id": "seed-math-017",
    "subject": "Mathematics",
    "topic": "Number & Numeration",
    "concept": "Logarithms",
    "curriculum_topic": "Number & Numeration",
    "curriculum_concept": "Indices and logarithms",
    "difficulty": "advanced",
    "question_text": "Evaluate log₂ 32 + log₃ 27.",
    "options": [
      "6",
      "8",
      "59",
      "15"
    ],
    "correct_index": 1,
    "explanation": "log₂ 32 = 5 (2⁵ = 32) and log₃ 27 = 3 (3³ = 27), so the sum is 8. Why the others fail: 59 adds the numbers inside the logs; 15 multiplies the two log values.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "5+3"
    }
  },
  {
    "id": "seed-math-018",
    "subject": "Mathematics",
    "topic": "Number & Numeration",
    "concept": "Surds",
    "curriculum_topic": "Number & Numeration",
    "curriculum_concept": "Surds",
    "difficulty": "intermediate",
    "question_text": "Simplify √50.",
    "options": [
      "5√2",
      "25√2",
      "2√5",
      "10√5"
    ],
    "correct_index": 0,
    "explanation": "50 = 25 × 2, so √50 = √25 × √2 = 5√2. Why the others fail: 25√2 squares instead of square-rooting 25; 2√5 equals √20, not √50.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "5√2"
    }
  },
  {
    "id": "seed-math-019",
    "subject": "Mathematics",
    "topic": "Number & Numeration",
    "concept": "Surds",
    "curriculum_topic": "Number & Numeration",
    "curriculum_concept": "Surds",
    "difficulty": "advanced",
    "question_text": "Rationalise 6/√3.",
    "options": [
      "6√3",
      "√3",
      "3√3",
      "2√3"
    ],
    "correct_index": 3,
    "explanation": "Multiply top and bottom by √3: 6√3/3 = 2√3. Why the others fail: 6√3 forgets to divide by 3 after rationalising.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "2√3"
    }
  },
  {
    "id": "seed-math-020",
    "subject": "Mathematics",
    "topic": "Number & Numeration",
    "concept": "Sets",
    "curriculum_topic": "Number & Numeration",
    "curriculum_concept": "Sets",
    "difficulty": "intermediate",
    "question_text": "In a class of 40 students, 25 study Physics, 20 study Chemistry and 10 study both. How many study neither?",
    "options": [
      "15",
      "0",
      "5",
      "10"
    ],
    "correct_index": 2,
    "explanation": "Studying at least one = 25 + 20 − 10 = 35 (subtract the overlap counted twice). Neither = 40 − 35 = 5. Why the others fail: 0 forgets the overlap; 15 subtracts the overlap twice.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "40-(25+20-10)"
    }
  },
  {
    "id": "seed-math-021",
    "subject": "Mathematics",
    "topic": "Number & Numeration",
    "concept": "Sets",
    "curriculum_topic": "Number & Numeration",
    "curriculum_concept": "Sets",
    "difficulty": "beginner",
    "question_text": "If A = {2, 4, 6, 8} and B = {4, 8, 12}, how many elements are in A ∩ B?",
    "options": [
      "5",
      "2",
      "4",
      "3"
    ],
    "correct_index": 1,
    "explanation": "The common elements are 4 and 8, so |A ∩ B| = 2. Why the others fail: 5 is |A ∪ B| (union), not the intersection.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "2"
    }
  },
  {
    "id": "seed-math-022",
    "subject": "Mathematics",
    "topic": "Number & Numeration",
    "concept": "Sets",
    "curriculum_topic": "Number & Numeration",
    "curriculum_concept": "Sets",
    "difficulty": "intermediate",
    "question_text": "A set has 6 elements. How many subsets does it have?",
    "options": [
      "64",
      "12",
      "36",
      "63"
    ],
    "correct_index": 0,
    "explanation": "Each element is either in or out: 2⁶ = 64 subsets (including the empty set and the set itself). Why the others fail: 63 excludes the empty set; 36 squares 6 instead of using powers of 2.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "2^6"
    }
  },
  {
    "id": "seed-math-023",
    "subject": "Mathematics",
    "topic": "Algebra",
    "concept": "Quadratic equations",
    "curriculum_topic": "Algebra",
    "curriculum_concept": "Polynomials",
    "difficulty": "intermediate",
    "question_text": "Solve x² − 7x + 12 = 0. What is the larger root?",
    "options": [
      "3",
      "12",
      "7",
      "4"
    ],
    "correct_index": 3,
    "explanation": "Factorise: (x − 3)(x − 4) = 0, so x = 3 or x = 4. The larger root is 4. Why the others fail: 3 is the smaller root; 12 and 7 are coefficients, not roots.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "4"
    }
  },
  {
    "id": "seed-math-024",
    "subject": "Mathematics",
    "topic": "Algebra",
    "concept": "Quadratic equations",
    "curriculum_topic": "Algebra",
    "curriculum_concept": "Polynomials",
    "difficulty": "advanced",
    "question_text": "The roots of 2x² − 10x + 7 = 0 have sum S and product P. What is S + P?",
    "options": [
      "12",
      "5",
      "8.5",
      "3.5"
    ],
    "correct_index": 2,
    "explanation": "For ax² + bx + c, sum = −b/a = 10/2 = 5 and product = c/a = 7/2 = 3.5. S + P = 8.5. Why the others fail: 12 uses sum 10 + product 2 (sign and division errors); 5 and 3.5 are S and P alone.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "10/2+7/2"
    }
  },
  {
    "id": "seed-math-025",
    "subject": "Mathematics",
    "topic": "Algebra",
    "concept": "Polynomials",
    "curriculum_topic": "Algebra",
    "curriculum_concept": "Polynomials",
    "difficulty": "advanced",
    "question_text": "When f(x) = x³ − 2x² + 3x − 5 is divided by (x − 2), what is the remainder?",
    "options": [
      "-5",
      "1",
      "7",
      "0"
    ],
    "correct_index": 1,
    "explanation": "By the remainder theorem the remainder is f(2) = 8 − 8 + 6 − 5 = 1. Why the others fail: −5 is the constant term (that is f(0), not f(2)).",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "2^3-2*2^2+3*2-5"
    }
  },
  {
    "id": "seed-math-026",
    "subject": "Mathematics",
    "topic": "Algebra",
    "concept": "Simultaneous equations",
    "curriculum_topic": "Algebra",
    "curriculum_concept": "Polynomials",
    "difficulty": "intermediate",
    "question_text": "If 2x + y = 11 and x − y = 4, what is x?",
    "options": [
      "5",
      "3",
      "7",
      "15"
    ],
    "correct_index": 0,
    "explanation": "Add the equations: 3x = 15, so x = 5 (then y = 1). Why the others fail: 7 comes from subtracting wrongly; 15 is 3x before dividing.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "(11+4)/3"
    }
  },
  {
    "id": "seed-math-027",
    "subject": "Mathematics",
    "topic": "Algebra",
    "concept": "Algebraic manipulation",
    "curriculum_topic": "Algebra",
    "curriculum_concept": "Polynomials",
    "difficulty": "beginner",
    "question_text": "Expand (x + 3)(x − 5). What is the coefficient of x?",
    "options": [
      "8",
      "2",
      "-15",
      "-2"
    ],
    "correct_index": 3,
    "explanation": "(x + 3)(x − 5) = x² − 5x + 3x − 15 = x² − 2x − 15, so the coefficient of x is −2. Why the others fail: −15 is the constant term; 8 adds 3 and 5 ignoring signs.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "3-5"
    }
  },
  {
    "id": "seed-math-028",
    "subject": "Mathematics",
    "topic": "Algebra",
    "concept": "Inequalities",
    "curriculum_topic": "Algebra",
    "curriculum_concept": "Inequalities",
    "difficulty": "intermediate",
    "question_text": "Solve 3x − 5 > 10. Which statement is correct?",
    "options": [
      "x < 5",
      "x > 15",
      "x > 5",
      "x > 5/3"
    ],
    "correct_index": 2,
    "explanation": "3x > 15, so x > 5 (dividing by positive 3 keeps the inequality direction). Why the others fail: x > 15 forgets to divide by 3; the sign only flips when dividing by a negative.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "x > 5"
    }
  },
  {
    "id": "seed-math-029",
    "subject": "Mathematics",
    "topic": "Algebra",
    "concept": "Inequalities",
    "curriculum_topic": "Algebra",
    "curriculum_concept": "Inequalities",
    "difficulty": "advanced",
    "question_text": "For which values of x is x² − 9 < 0?",
    "options": [
      "x < 3",
      "−3 < x < 3",
      "x > 3 or x < −3",
      "−9 < x < 9"
    ],
    "correct_index": 1,
    "explanation": "x² < 9 means |x| < 3, i.e. −3 < x < 3. Test x = 0: −9 < 0 ✓; test x = 4: 7 < 0 ✗. Why the others fail: x > 3 or x < −3 solves the opposite inequality x² − 9 > 0.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "−3 < x < 3"
    }
  },
  {
    "id": "seed-math-030",
    "subject": "Mathematics",
    "topic": "Algebra",
    "concept": "Variation",
    "curriculum_topic": "Algebra",
    "curriculum_concept": "Polynomials",
    "difficulty": "intermediate",
    "question_text": "y varies directly as x. When x = 4, y = 20. Find y when x = 7.",
    "options": [
      "35",
      "28",
      "23",
      "80"
    ],
    "correct_index": 0,
    "explanation": "y = kx with k = 20/4 = 5, so y = 5 × 7 = 35. Why the others fail: 28 adds 4 + 20 + 4 style reasoning instead of using the constant ratio.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "20/4*7"
    }
  },
  {
    "id": "seed-math-031",
    "subject": "Mathematics",
    "topic": "Algebra",
    "concept": "Arithmetic progression",
    "curriculum_topic": "Algebra",
    "curriculum_concept": "Progression (sequences & series)",
    "difficulty": "intermediate",
    "question_text": "An arithmetic progression has first term 5 and common difference 3. What is the 12th term?",
    "options": [
      "41",
      "36",
      "60",
      "38"
    ],
    "correct_index": 3,
    "explanation": "aₙ = a + (n−1)d = 5 + 11 × 3 = 38. Why the others fail: 41 uses n instead of n−1 (that is the 13th term).",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "5+11*3"
    }
  },
  {
    "id": "seed-math-032",
    "subject": "Mathematics",
    "topic": "Algebra",
    "concept": "Arithmetic progression",
    "curriculum_topic": "Algebra",
    "curriculum_concept": "Progression (sequences & series)",
    "difficulty": "advanced",
    "question_text": "Find the sum of the first 20 terms of the AP 3, 7, 11, …",
    "options": [
      "400",
      "780",
      "820",
      "860"
    ],
    "correct_index": 2,
    "explanation": "Sₙ = n/2 × (2a + (n−1)d) = 10 × (6 + 19 × 4) = 10 × 82 = 820. Why the others fail: 780 uses 18 differences instead of 19.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "20/2*(2*3+19*4)"
    }
  },
  {
    "id": "seed-math-033",
    "subject": "Mathematics",
    "topic": "Algebra",
    "concept": "Geometric progression",
    "curriculum_topic": "Algebra",
    "curriculum_concept": "Progression (sequences & series)",
    "difficulty": "intermediate",
    "question_text": "A geometric progression has first term 2 and common ratio 3. What is the 5th term?",
    "options": [
      "486",
      "162",
      "54",
      "30"
    ],
    "correct_index": 1,
    "explanation": "aₙ = ar^(n−1) = 2 × 3⁴ = 2 × 81 = 162. Why the others fail: 486 is the 6th term (using r⁵); 54 is the 4th term.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "2*3^4"
    }
  },
  {
    "id": "seed-math-034",
    "subject": "Mathematics",
    "topic": "Algebra",
    "concept": "Geometric progression",
    "curriculum_topic": "Algebra",
    "curriculum_concept": "Progression (sequences & series)",
    "difficulty": "advanced",
    "question_text": "Find the sum to infinity of 12 + 6 + 3 + …",
    "options": [
      "24",
      "21",
      "18",
      "36"
    ],
    "correct_index": 0,
    "explanation": "r = 1/2, so S∞ = a/(1−r) = 12/(1/2) = 24. Why the others fail: 21 is only the sum of the first three terms given.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "12/(1-1/2)"
    }
  },
  {
    "id": "seed-math-035",
    "subject": "Mathematics",
    "topic": "Algebra",
    "concept": "Binary operations",
    "curriculum_topic": "Algebra",
    "curriculum_concept": "Binary operations",
    "difficulty": "intermediate",
    "question_text": "The operation * is defined by a * b = a² − b. Evaluate 4 * 3.",
    "options": [
      "1",
      "9",
      "19",
      "13"
    ],
    "correct_index": 3,
    "explanation": "4 * 3 = 4² − 3 = 16 − 3 = 13. Order matters: the first number is squared. Why the others fail: 1 squares the second number instead (3² − 4 = 5 is not listed; 1 comes from (4−3)²).",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "4^2-3"
    }
  },
  {
    "id": "seed-math-036",
    "subject": "Mathematics",
    "topic": "Algebra",
    "concept": "Matrices",
    "curriculum_topic": "Algebra",
    "curriculum_concept": "Matrices & determinants",
    "difficulty": "intermediate",
    "question_text": "Find the determinant of the matrix [[3, 2], [1, 4]].",
    "options": [
      "14",
      "5",
      "10",
      "12"
    ],
    "correct_index": 2,
    "explanation": "det = 3 × 4 − 2 × 1 = 12 − 2 = 10. Why the others fail: 14 adds the two products instead of subtracting.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "3*4-2*1"
    }
  },
  {
    "id": "seed-math-037",
    "subject": "Mathematics",
    "topic": "Algebra",
    "concept": "Matrices",
    "curriculum_topic": "Algebra",
    "curriculum_concept": "Matrices & determinants",
    "difficulty": "advanced",
    "question_text": "If A = [[1, 2], [3, 4]] and B = [[0, 1], [1, 0]], what is the element in row 1, column 1 of AB?",
    "options": [
      "1",
      "2",
      "4",
      "3"
    ],
    "correct_index": 1,
    "explanation": "Row 1 of A dot column 1 of B: 1×0 + 2×1 = 2. Why the others fail: 1 multiplies corresponding elements (that is not matrix multiplication).",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "1*0+2*1"
    }
  },
  {
    "id": "seed-math-038",
    "subject": "Mathematics",
    "topic": "Geometry & Mensuration",
    "concept": "Angles & polygons",
    "curriculum_topic": "Geometry & Mensuration",
    "curriculum_concept": "Angles & polygons",
    "difficulty": "beginner",
    "question_text": "What is the sum of the interior angles of a hexagon?",
    "options": [
      "720°",
      "540°",
      "900°",
      "360°"
    ],
    "correct_index": 0,
    "explanation": "Sum = (n − 2) × 180° = 4 × 180° = 720°. Why the others fail: 540° is a pentagon; 360° is the exterior angle sum for any polygon.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "(6-2)*180"
    }
  },
  {
    "id": "seed-math-039",
    "subject": "Mathematics",
    "topic": "Geometry & Mensuration",
    "concept": "Angles & polygons",
    "curriculum_topic": "Geometry & Mensuration",
    "curriculum_concept": "Angles & polygons",
    "difficulty": "intermediate",
    "question_text": "Each exterior angle of a regular polygon is 24°. How many sides does it have?",
    "options": [
      "12",
      "24",
      "10",
      "15"
    ],
    "correct_index": 3,
    "explanation": "Exterior angles sum to 360°, so number of sides = 360/24 = 15. Why the others fail: 24 is the angle size, not the side count.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "360/24"
    }
  },
  {
    "id": "seed-math-040",
    "subject": "Mathematics",
    "topic": "Geometry & Mensuration",
    "concept": "Circle geometry",
    "curriculum_topic": "Geometry & Mensuration",
    "curriculum_concept": "Circle geometry",
    "difficulty": "intermediate",
    "question_text": "An angle at the centre of a circle is 110°. What is the angle at the circumference standing on the same chord (on the major arc)?",
    "options": [
      "110°",
      "220°",
      "55°",
      "70°"
    ],
    "correct_index": 2,
    "explanation": "The angle at the centre is twice the angle at the circumference on the same chord: 110/2 = 55°. Why the others fail: 220° doubles instead of halving; 110° assumes the angles are equal.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "110/2"
    }
  },
  {
    "id": "seed-math-041",
    "subject": "Mathematics",
    "topic": "Geometry & Mensuration",
    "concept": "Mensuration",
    "curriculum_topic": "Geometry & Mensuration",
    "curriculum_concept": "Mensuration (areas & volumes)",
    "difficulty": "beginner",
    "question_text": "A rectangle is 12 cm long and 5 cm wide. What is the length of its diagonal?",
    "options": [
      "17 cm",
      "13 cm",
      "60 cm",
      "7 cm"
    ],
    "correct_index": 1,
    "explanation": "By Pythagoras: √(12² + 5²) = √(144 + 25) = √169 = 13 cm. Why the others fail: 17 adds the sides; 60 is the area.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "sqrt(12^2+5^2)"
    }
  },
  {
    "id": "seed-math-042",
    "subject": "Mathematics",
    "topic": "Geometry & Mensuration",
    "concept": "Mensuration",
    "curriculum_topic": "Geometry & Mensuration",
    "curriculum_concept": "Mensuration (areas & volumes)",
    "difficulty": "intermediate",
    "question_text": "The radius of a circle is 7 cm. Taking π = 22/7, what is its area?",
    "options": [
      "154 cm²",
      "44 cm²",
      "49 cm²",
      "308 cm²"
    ],
    "correct_index": 0,
    "explanation": "Area = πr² = 22/7 × 49 = 154 cm². Why the others fail: 44 cm is the circumference; 308 doubles the area (using diameter as radius in part).",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "22/7*7^2"
    }
  },
  {
    "id": "seed-math-043",
    "subject": "Mathematics",
    "topic": "Geometry & Mensuration",
    "concept": "Mensuration",
    "curriculum_topic": "Geometry & Mensuration",
    "curriculum_concept": "Mensuration (areas & volumes)",
    "difficulty": "intermediate",
    "question_text": "A cylinder has radius 3 cm and height 10 cm. Taking π = 3.14, what is its volume?",
    "options": [
      "94.2 cm³",
      "188.4 cm³",
      "565.2 cm³",
      "282.6 cm³"
    ],
    "correct_index": 3,
    "explanation": "V = πr²h = 3.14 × 9 × 10 = 282.6 cm³. Why the others fail: 94.2 forgets to square the radius; 565.2 uses the diameter as the radius in r² partially (doubling).",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "3.14*3^2*10"
    }
  },
  {
    "id": "seed-math-044",
    "subject": "Mathematics",
    "topic": "Geometry & Mensuration",
    "concept": "Trigonometry",
    "curriculum_topic": "Geometry & Mensuration",
    "curriculum_concept": "Trigonometry",
    "difficulty": "intermediate",
    "question_text": "In a right-angled triangle, the side opposite angle θ is 6 cm and the hypotenuse is 10 cm. What is cos θ?",
    "options": [
      "0.6",
      "0.75",
      "0.8",
      "1.25"
    ],
    "correct_index": 2,
    "explanation": "Adjacent = √(10² − 6²) = 8. cos θ = adjacent/hypotenuse = 8/10 = 0.8. Why the others fail: 0.6 is sin θ (opposite/hypotenuse); 0.75 is tan θ.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "8/10"
    }
  },
  {
    "id": "seed-math-045",
    "subject": "Mathematics",
    "topic": "Geometry & Mensuration",
    "concept": "Trigonometry",
    "curriculum_topic": "Geometry & Mensuration",
    "curriculum_concept": "Trigonometry",
    "difficulty": "advanced",
    "question_text": "Evaluate sin 30° + cos 60°.",
    "options": [
      "0.5",
      "1",
      "1.5",
      "2"
    ],
    "correct_index": 1,
    "explanation": "sin 30° = 1/2 and cos 60° = 1/2, so the sum is 1. Why the others fail: 0.5 is each term alone; the two values add, they do not cancel.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "1/2+1/2"
    }
  },
  {
    "id": "seed-math-046",
    "subject": "Mathematics",
    "topic": "Geometry & Mensuration",
    "concept": "Bearings",
    "curriculum_topic": "Geometry & Mensuration",
    "curriculum_concept": "Construction & bearings",
    "difficulty": "intermediate",
    "question_text": "A ship sails 30 km due east, then 40 km due north. How far is it from its starting point?",
    "options": [
      "50 km",
      "70 km",
      "10 km",
      "35 km"
    ],
    "correct_index": 0,
    "explanation": "The path forms a right triangle: distance = √(30² + 40²) = √2500 = 50 km. Why the others fail: 70 adds the legs; the displacement is the hypotenuse, not the path length.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "sqrt(30^2+40^2)"
    }
  },
  {
    "id": "seed-math-047",
    "subject": "Mathematics",
    "topic": "Geometry & Mensuration",
    "concept": "Coordinate geometry",
    "curriculum_topic": "Geometry & Mensuration",
    "curriculum_concept": "Trigonometry",
    "difficulty": "advanced",
    "question_text": "What is the gradient of the line through (2, 3) and (6, 11)?",
    "options": [
      "0.5",
      "8",
      "4",
      "2"
    ],
    "correct_index": 3,
    "explanation": "Gradient = Δy/Δx = (11 − 3)/(6 − 2) = 8/4 = 2. Why the others fail: 0.5 inverts Δy/Δx; 8 is Δy alone.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "(11-3)/(6-2)"
    }
  },
  {
    "id": "seed-math-048",
    "subject": "Mathematics",
    "topic": "Statistics & Probability",
    "concept": "Mean",
    "curriculum_topic": "Statistics & Probability",
    "curriculum_concept": "Measures of central tendency",
    "difficulty": "beginner",
    "question_text": "Find the mean of 4, 7, 9, 10, 15.",
    "options": [
      "45",
      "8",
      "9",
      "10"
    ],
    "correct_index": 2,
    "explanation": "Sum = 45, count = 5, mean = 45/5 = 9. Why the others fail: 45 is the sum before dividing; 10 is the median.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "(4+7+9+10+15)/5"
    }
  },
  {
    "id": "seed-math-049",
    "subject": "Mathematics",
    "topic": "Statistics & Probability",
    "concept": "Median & mode",
    "curriculum_topic": "Statistics & Probability",
    "curriculum_concept": "Measures of central tendency",
    "difficulty": "beginner",
    "question_text": "Find the median of 3, 7, 7, 9, 12, 15, 21.",
    "options": [
      "7",
      "9",
      "10",
      "12"
    ],
    "correct_index": 1,
    "explanation": "With 7 values already in order, the median is the 4th value: 9. Why the others fail: 7 is the mode; 12 is the 5th value.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "9"
    }
  },
  {
    "id": "seed-math-050",
    "subject": "Mathematics",
    "topic": "Statistics & Probability",
    "concept": "Measures of dispersion",
    "curriculum_topic": "Statistics & Probability",
    "curriculum_concept": "Measures of dispersion",
    "difficulty": "intermediate",
    "question_text": "Find the range of 14, 3, 27, 9, 18.",
    "options": [
      "24",
      "30",
      "14",
      "27"
    ],
    "correct_index": 0,
    "explanation": "Range = maximum − minimum = 27 − 3 = 24. Why the others fail: 27 is the maximum alone; 30 adds max and min.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "27-3"
    }
  },
  {
    "id": "seed-math-051",
    "subject": "Mathematics",
    "topic": "Statistics & Probability",
    "concept": "Probability",
    "curriculum_topic": "Statistics & Probability",
    "curriculum_concept": "Probability",
    "difficulty": "beginner",
    "question_text": "A fair die is rolled once. What is the probability of getting a number greater than 4?",
    "options": [
      "2/3",
      "1/6",
      "5/6",
      "1/3"
    ],
    "correct_index": 3,
    "explanation": "Favourable outcomes are 5 and 6: 2 out of 6 = 1/3. Why the others fail: 2/3 is the probability of 4 or less; 1/6 counts only one favourable face.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "2/6"
    }
  },
  {
    "id": "seed-math-052",
    "subject": "Mathematics",
    "topic": "Statistics & Probability",
    "concept": "Probability",
    "curriculum_topic": "Statistics & Probability",
    "curriculum_concept": "Probability",
    "difficulty": "intermediate",
    "question_text": "A bag contains 3 red and 5 blue balls. One ball is picked at random. What is the probability it is red?",
    "options": [
      "3/5",
      "5/8",
      "3/8",
      "1/3"
    ],
    "correct_index": 2,
    "explanation": "P(red) = 3/(3 + 5) = 3/8. Why the others fail: 3/5 divides by blue balls only; 5/8 is P(blue).",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "3/8"
    }
  },
  {
    "id": "seed-math-053",
    "subject": "Mathematics",
    "topic": "Statistics & Probability",
    "concept": "Probability",
    "curriculum_topic": "Statistics & Probability",
    "curriculum_concept": "Probability",
    "difficulty": "advanced",
    "question_text": "Two fair coins are tossed. What is the probability of getting exactly one head?",
    "options": [
      "1/4",
      "1/2",
      "3/4",
      "1/3"
    ],
    "correct_index": 1,
    "explanation": "Outcomes: HH, HT, TH, TT. Exactly one head occurs in HT and TH: 2/4 = 1/2. Why the others fail: 1/4 is P(both heads); 3/4 is P(at least one head).",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "2/4"
    }
  },
  {
    "id": "seed-math-054",
    "subject": "Mathematics",
    "topic": "Statistics & Probability",
    "concept": "Permutations & combinations",
    "curriculum_topic": "Statistics & Probability",
    "curriculum_concept": "Probability",
    "difficulty": "advanced",
    "question_text": "In how many ways can 3 students be chosen from a group of 6?",
    "options": [
      "20",
      "18",
      "120",
      "720"
    ],
    "correct_index": 0,
    "explanation": "Combinations: C(6,3) = 6!/(3!3!) = 20. Order does not matter when choosing a group. Why the others fail: 120 is P(6,3), which counts orderings — wrong for a selection.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "6*5*4/(3*2*1)"
    }
  },
  {
    "id": "seed-math-055",
    "subject": "Mathematics",
    "topic": "Calculus",
    "concept": "Differentiation",
    "curriculum_topic": "Calculus",
    "curriculum_concept": "Differentiation",
    "difficulty": "intermediate",
    "question_text": "Differentiate y = 3x² − 5x + 7 with respect to x.",
    "options": [
      "6x − 5x",
      "3x − 5",
      "6x + 7",
      "6x − 5"
    ],
    "correct_index": 3,
    "explanation": "Power rule term by term: d/dx(3x²) = 6x, d/dx(−5x) = −5, constant 7 vanishes. dy/dx = 6x − 5. Why the others fail: 6x + 7 keeps the constant; constants differentiate to zero.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "6x − 5"
    }
  },
  {
    "id": "seed-math-056",
    "subject": "Mathematics",
    "topic": "Calculus",
    "concept": "Differentiation",
    "curriculum_topic": "Calculus",
    "curriculum_concept": "Differentiation",
    "difficulty": "advanced",
    "question_text": "If y = x³ − 4x, what is dy/dx when x = 2?",
    "options": [
      "0",
      "12",
      "8",
      "4"
    ],
    "correct_index": 2,
    "explanation": "dy/dx = 3x² − 4. At x = 2: 3(4) − 4 = 8. Why the others fail: 0 is the value of y at x = 2, not the gradient.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "3*2^2-4"
    }
  },
  {
    "id": "seed-math-057",
    "subject": "Mathematics",
    "topic": "Calculus",
    "concept": "Differentiation",
    "curriculum_topic": "Calculus",
    "curriculum_concept": "Differentiation",
    "difficulty": "advanced",
    "question_text": "The curve y = x² − 6x + 5 has a stationary point where dy/dx = 0. What is the x-coordinate of this point?",
    "options": [
      "6",
      "3",
      "-3",
      "5"
    ],
    "correct_index": 1,
    "explanation": "dy/dx = 2x − 6 = 0 gives x = 3. Why the others fail: 6 forgets to divide by 2; −3 has a sign error.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "6/2"
    }
  },
  {
    "id": "seed-math-058",
    "subject": "Mathematics",
    "topic": "Calculus",
    "concept": "Integration",
    "curriculum_topic": "Calculus",
    "curriculum_concept": "Integration",
    "difficulty": "intermediate",
    "question_text": "Find ∫ 4x³ dx.",
    "options": [
      "x⁴ + C",
      "12x² + C",
      "4x⁴ + C",
      "x³ + C"
    ],
    "correct_index": 0,
    "explanation": "Increase the power by 1 and divide by the new power: 4x⁴/4 + C = x⁴ + C. Why the others fail: 12x² is the derivative, the reverse operation.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "x⁴ + C"
    }
  },
  {
    "id": "seed-math-059",
    "subject": "Mathematics",
    "topic": "Calculus",
    "concept": "Integration",
    "curriculum_topic": "Calculus",
    "curriculum_concept": "Integration",
    "difficulty": "advanced",
    "question_text": "Evaluate ∫₀² 3x² dx.",
    "options": [
      "12",
      "24",
      "6",
      "8"
    ],
    "correct_index": 3,
    "explanation": "Antiderivative is x³. From 0 to 2: 2³ − 0³ = 8. Why the others fail: 12 substitutes into 3x² at x = 2 without integrating.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "2^3-0^3"
    }
  },
  {
    "id": "seed-math-060",
    "subject": "Mathematics",
    "topic": "Number & Numeration",
    "concept": "Standard form",
    "curriculum_topic": "Number & Numeration",
    "curriculum_concept": "Fractions, decimals, percentages",
    "difficulty": "intermediate",
    "question_text": "Express 0.00045 in standard form.",
    "options": [
      "4.5 × 10⁴",
      "45 × 10⁻⁵",
      "4.5 × 10⁻⁴",
      "4.5 × 10⁻³"
    ],
    "correct_index": 2,
    "explanation": "Move the decimal point 4 places right to get 4.5, so the power is −4: 4.5 × 10⁻⁴. Why the others fail: 45 × 10⁻⁵ is equal in value but not standard form (the first number must be between 1 and 10).",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "4.5 × 10⁻⁴"
    }
  },
  {
    "id": "seed-math-061",
    "subject": "Mathematics",
    "topic": "Algebra",
    "concept": "Functions",
    "curriculum_topic": "Algebra",
    "curriculum_concept": "Polynomials",
    "difficulty": "intermediate",
    "question_text": "If f(x) = 2x + 3, what is f(f(1))?",
    "options": [
      "5",
      "13",
      "10",
      "7"
    ],
    "correct_index": 1,
    "explanation": "f(1) = 5, then f(5) = 2(5) + 3 = 13. Why the others fail: 5 stops after the first application of f.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "2*(2*1+3)+3"
    }
  },
  {
    "id": "seed-math-062",
    "subject": "Mathematics",
    "topic": "Algebra",
    "concept": "Linear equations",
    "curriculum_topic": "Algebra",
    "curriculum_concept": "Polynomials",
    "difficulty": "beginner",
    "question_text": "Solve 5x − 7 = 18.",
    "options": [
      "5",
      "11",
      "25",
      "2.2"
    ],
    "correct_index": 0,
    "explanation": "5x = 25, so x = 5. Why the others fail: 25 stops before dividing by 5; 11 adds 7 and 18 then mis-divides.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "(18+7)/5"
    }
  },
  {
    "id": "seed-math-063",
    "subject": "Mathematics",
    "topic": "Geometry & Mensuration",
    "concept": "Mensuration",
    "curriculum_topic": "Geometry & Mensuration",
    "curriculum_concept": "Mensuration (areas & volumes)",
    "difficulty": "advanced",
    "question_text": "A cone has base radius 6 cm and height 8 cm. What is its slant height?",
    "options": [
      "14 cm",
      "48 cm",
      "7 cm",
      "10 cm"
    ],
    "correct_index": 3,
    "explanation": "Slant height = √(r² + h²) = √(36 + 64) = √100 = 10 cm. Why the others fail: 14 adds radius and height; slant height is the hypotenuse.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "sqrt(6^2+8^2)"
    }
  },
  {
    "id": "seed-math-064",
    "subject": "Mathematics",
    "topic": "Statistics & Probability",
    "concept": "Frequency distribution",
    "curriculum_topic": "Statistics & Probability",
    "curriculum_concept": "Frequency distribution",
    "difficulty": "intermediate",
    "question_text": "Scores and frequencies: score 2 (freq 3), score 4 (freq 5), score 6 (freq 2). What is the mean score?",
    "options": [
      "4",
      "3.5",
      "3.8",
      "38"
    ],
    "correct_index": 2,
    "explanation": "Σfx = 2×3 + 4×5 + 6×2 = 6 + 20 + 12 = 38. Σf = 10. Mean = 38/10 = 3.8. Why the others fail: 38 is Σfx before dividing by total frequency; 4 is the unweighted mean of the scores.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "(2*3+4*5+6*2)/10"
    }
  },
  {
    "id": "seed-math-065",
    "subject": "Mathematics",
    "topic": "Number & Numeration",
    "concept": "Approximation",
    "curriculum_topic": "Number & Numeration",
    "curriculum_concept": "Fractions, decimals, percentages",
    "difficulty": "beginner",
    "question_text": "Round 47.386 to two decimal places.",
    "options": [
      "47.38",
      "47.39",
      "47.40",
      "47.386"
    ],
    "correct_index": 1,
    "explanation": "Look at the third decimal place: it is 6, which is 5 or more, so the second decimal (8) rounds up to 9, giving 47.39. Why the others fail: 47.38 truncates instead of rounding; 47.40 is the value to one decimal place written with a trailing zero.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "47.39"
    }
  },
  {
    "id": "seed-math-066",
    "subject": "Mathematics",
    "topic": "Algebra",
    "concept": "Quadratic equations",
    "curriculum_topic": "Algebra",
    "curriculum_concept": "Polynomials",
    "difficulty": "exam",
    "question_text": "Solve x² = 5x. What are the solutions?",
    "options": [
      "x = 0 or x = 5",
      "x = 5 only",
      "x = 0 only",
      "x = 5 or x = −5"
    ],
    "correct_index": 0,
    "explanation": "x² − 5x = x(x − 5) = 0, so x = 0 or x = 5. Dividing both sides by x loses the x = 0 root. Why the others fail: 'x = 5 only' is the classic trap from cancelling x.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "key",
      "answer": "x = 0 or x = 5"
    }
  },
  {
    "id": "seed-math-067",
    "subject": "Mathematics",
    "topic": "Geometry & Mensuration",
    "concept": "Trigonometry",
    "curriculum_topic": "Geometry & Mensuration",
    "curriculum_concept": "Trigonometry",
    "difficulty": "exam",
    "question_text": "A ladder 10 m long leans against a wall making 60° with the ground. How high up the wall does it reach? (sin 60° ≈ 0.866)",
    "options": [
      "5 m",
      "10 m",
      "17.32 m",
      "8.66 m"
    ],
    "correct_index": 3,
    "explanation": "Height = 10 × sin 60° = 10 × 0.866 = 8.66 m. Why the others fail: 5 m uses cos 60° (that gives the distance from the wall); 17.32 uses tan.",
    "provenance": "authored_practice",
    "source_label": "Alpha Study original practice — not a past question",
    "verify": {
      "kind": "numeric",
      "expr": "10*0.866"
    }
  }
];
