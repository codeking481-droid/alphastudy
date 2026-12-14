// Mathematics curriculum nodes (syllabus-aligned, NOT an official JAMB
// document). Topic structure follows the five UTME Mathematics sections
// (Number and Numeration; Algebra; Geometry/Trigonometry; Calculus;
// Statistics) as published on JAMB's IBASS portal
// (https://ibass.jamb.gov.ng/static/media/Mathematics.c0621f4b8b674e75fd05.pdf)
// and cross-checked against public reproductions of that syllabus
// (myschoolgist.com/news/jamb-syllabus-for-maths/,
// jambsmartprep.com/jamb-syllabus-for-mathematics/), accessed 2026-12-14.
// Foundation tier = pre-JAMB rungs for a true 0% beginner; examWeight is an
// internal study-priority estimate (0 foundation, 1 low, 2 medium, 3 high),
// not an official JAMB weighting.
// Tuple format: [id, name, prerequisiteIds, examWeight?]

export const MATHEMATICS_TOPICS = [
  {
    name: 'Foundation: Number & Algebra Basics',
    tier: 'foundation',
    concepts: [
      ['math.f-integers', 'Integers & order of operations (BODMAS)', [], 0],
      ['math.f-fractions', 'Fractions basics', ['math.f-integers'], 0],
      ['math.f-decimals-percentages', 'Decimals & percentages basics', ['math.f-fractions'], 0],
      ['math.f-powers-roots', 'Powers, squares & square roots', ['math.f-integers'], 0],
      ['math.f-algebraic-expressions', 'Algebraic expressions & substitution', ['math.f-integers'], 0],
      ['math.f-expanding-factorising', 'Expanding brackets & simple factorisation', ['math.f-algebraic-expressions'], 0],
      ['math.f-linear-equations', 'Solving simple linear equations', ['math.f-algebraic-expressions', 'math.f-fractions'], 0],
      ['math.f-graphs', 'Coordinates & plotting graphs', ['math.f-algebraic-expressions'], 0],
      ['math.f-angles', 'Angle facts basics', [], 0],
      ['math.f-estimation', 'Estimation & rounding', ['math.f-decimals-percentages'], 0],
      ['math.f-word-problems', 'Translating word problems into algebra', ['math.f-linear-equations'], 0],
      ['math.f-ratio-basics', 'Ratio & proportion basics', ['math.f-fractions'], 0],
    ],
  },
  {
    name: 'Number & Numeration',
    concepts: [
      // Number bases stays a root node: it is directly teachable and existing
      // learning records/tests treat it as an entry concept.
      ['math.number-bases', 'Number bases', [], 2],
      ['math.modular-arithmetic', 'Modular arithmetic', ['math.number-bases'], 1],
      ['math.fractions-decimals-percentages', 'Fractions, decimals, percentages', ['math.f-fractions', 'math.f-decimals-percentages'], 3],
      ['math.percentage-change', 'Percentage increase, decrease & reverse percentages', ['math.fractions-decimals-percentages'], 2],
      ['math.approximations-errors', 'Approximations, significant figures & percentage error', ['math.fractions-decimals-percentages', 'math.f-estimation'], 2],
      ['math.ratio-rate-proportion', 'Ratio, rate, proportion', ['math.f-ratio-basics', 'math.fractions-decimals-percentages'], 2],
      ['math.interest-profit-loss-vat', 'Simple interest, profit & loss, VAT and shares', ['math.fractions-decimals-percentages', 'math.ratio-rate-proportion'], 2],
      ['math.compound-interest', 'Compound interest & depreciation', ['math.interest-profit-loss-vat'], 1],
      ['math.indices', 'Indices (laws & equations)', ['math.f-powers-roots'], 3],
      ['math.standard-form', 'Standard form', ['math.indices'], 2],
      ['math.logarithms', 'Logarithms', ['math.indices'], 3],
      ['math.log-exp-equations', 'Logarithmic & exponential equations', ['math.logarithms', 'math.indices'], 2],
      ['math.surds', 'Surds', ['math.f-powers-roots', 'math.indices'], 2],
      ['math.sets', 'Sets', ['math.f-integers'], 3],
      ['math.venn-diagrams', 'Venn diagrams & set applications', ['math.sets'], 2],
    ],
  },
  {
    name: 'Algebra',
    concepts: [
      ['math.change-of-subject', 'Change of subject of formula', ['math.f-algebraic-expressions', 'math.f-linear-equations'], 2],
      ['math.polynomials', 'Polynomials', ['math.f-expanding-factorising', 'math.change-of-subject'], 3],
      ['math.factor-remainder-theorems', 'Factor & remainder theorems', ['math.polynomials'], 2],
      ['math.linear-equations', 'Linear equations', ['math.f-linear-equations', 'math.f-word-problems'], 2],
      ['math.simultaneous-equations', 'Simultaneous linear equations', ['math.linear-equations'], 3],
      ['math.quadratic-equations', 'Quadratic equations', ['math.polynomials', 'math.f-expanding-factorising'], 3],
      ['math.quadratic-roots', 'Roots of a quadratic (sum & product, discriminant)', ['math.quadratic-equations'], 2],
      ['math.quadratic-graphs', 'Quadratic functions & graphs', ['math.quadratic-equations', 'math.f-graphs'], 2],
      ['math.equations-reducible-quadratic', 'Equations reducible to quadratic & simultaneous linear–quadratic', ['math.quadratic-equations', 'math.simultaneous-equations'], 1],
      ['math.variation', 'Variation (direct, inverse, joint & partial)', ['math.ratio-rate-proportion', 'math.change-of-subject'], 3],
      ['math.inequalities', 'Inequalities', ['math.linear-equations'], 2],
      ['math.graphical-solutions', 'Graphical solution of equations & inequalities', ['math.quadratic-graphs', 'math.inequalities'], 1],
      ['math.arithmetic-progression', 'Arithmetic progression (AP)', ['math.f-algebraic-expressions'], 2],
      ['math.geometric-progression', 'Geometric progression (GP)', ['math.arithmetic-progression', 'math.indices'], 2],
      ['math.binary-operations', 'Binary operations', ['math.f-algebraic-expressions', 'math.sets'], 2],
      ['math.matrices', 'Matrices', ['math.simultaneous-equations'], 2],
      ['math.determinants-inverses', 'Determinants & inverse matrices', ['math.matrices'], 2],
      ['math.functions', 'Functions & mappings', ['math.f-graphs', 'math.sets'], 3],
      ['math.composite-inverse-functions', 'Composite & inverse functions', ['math.functions'], 2],
    ],
  },
  {
    name: 'Geometry & Trigonometry',
    concepts: [
      ['math.angles-polygons', 'Angles & polygons', ['math.f-angles'], 2],
      ['math.triangles-quadrilaterals', 'Triangles & quadrilaterals', ['math.angles-polygons'], 2],
      ['math.similar-shapes', 'Similar shapes, enlargement & scale factor', ['math.triangles-quadrilaterals', 'math.ratio-rate-proportion'], 2],
      ['math.circle-geometry', 'Circle geometry', ['math.angles-polygons'], 3],
      ['math.construction', 'Construction', ['math.angles-polygons'], 1],
      ['math.loci', 'Loci', ['math.construction'], 1],
      ['math.mensuration-area', 'Mensuration: perimeter & area', ['math.f-fractions', 'math.angles-polygons'], 2],
      ['math.mensuration-volume', 'Mensuration: surface area & volume', ['math.mensuration-area'], 2],
      ['math.circle-mensuration', 'Circle mensuration (arcs, sectors & segments)', ['math.circle-geometry', 'math.mensuration-area'], 2],
      ['math.coordinate-geometry', 'Coordinate geometry (distance, midpoint, gradient)', ['math.f-graphs', 'math.f-powers-roots'], 3],
      ['math.straight-line-equations', 'Equations of straight lines', ['math.coordinate-geometry', 'math.linear-equations'], 2],
      ['math.trigonometry', 'Trigonometry', ['math.triangles-quadrilaterals', 'math.f-fractions'], 3],
      ['math.elevation-depression-bearings', 'Angles of elevation, depression & bearings', ['math.trigonometry'], 2],
      ['math.sine-cosine-rules', 'Sine & cosine rules', ['math.trigonometry'], 2],
      ['math.trig-graphs-identities', 'Trigonometric graphs & identities', ['math.trigonometry', 'math.functions'], 2],
    ],
  },
  {
    name: 'Statistics & Probability',
    concepts: [
      ['math.data-representation', 'Representation of data (charts & tables)', ['math.f-decimals-percentages'], 2],
      ['math.frequency-distribution', 'Frequency distribution', ['math.data-representation'], 2],
      ['math.histograms-ogive', 'Histograms & cumulative frequency (ogive)', ['math.frequency-distribution'], 2],
      ['math.central-tendency', 'Measures of central tendency', ['math.frequency-distribution'], 3],
      ['math.grouped-mean', 'Mean, median & mode from grouped data', ['math.central-tendency', 'math.histograms-ogive'], 2],
      ['math.dispersion', 'Measures of dispersion', ['math.central-tendency'], 2],
      ['math.permutations', 'Permutations', ['math.f-integers'], 2],
      ['math.combinations', 'Combinations', ['math.permutations'], 2],
      ['math.probability', 'Probability', ['math.sets', 'math.combinations', 'math.fractions-decimals-percentages'], 3],
      ['math.combined-probability', 'Combined & conditional probability', ['math.probability'], 2],
    ],
  },
  {
    name: 'Calculus',
    concepts: [
      ['math.limits', 'Limits of functions', ['math.functions'], 2],
      ['math.differentiation', 'Differentiation', ['math.polynomials', 'math.trigonometry'], 3],
      ['math.differentiation-trig', 'Differentiation of trigonometric functions', ['math.differentiation', 'math.trig-graphs-identities'], 2],
      ['math.differentiation-applications', 'Applications of differentiation (rates, maxima & minima)', ['math.differentiation'], 2],
      ['math.stationary-points', 'Stationary points & curve sketching', ['math.differentiation-applications', 'math.quadratic-graphs'], 1],
      ['math.integration', 'Integration', ['math.differentiation'], 3],
      ['math.integration-trig', 'Integration of trigonometric functions', ['math.integration', 'math.differentiation-trig'], 1],
      ['math.area-under-curve', 'Area under a curve', ['math.integration'], 2],
    ],
  },
];
