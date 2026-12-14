// Chemistry curriculum nodes (syllabus-aligned, NOT an official JAMB
// document). Topic list follows the 18 UTME Chemistry topics (separation of
// mixtures; chemical combination/mole/stoichiometry; kinetic theory & gas
// laws; atomic structure & bonding; nuclear chemistry; solubility;
// environmental pollution; acids/bases/salts; redox; electrolysis; energy
// changes; rates; equilibria; non-metals; metals; organic compounds;
// chemistry & industry; astronomical chemistry) as reproduced from JAMB's
// syllabus at jambsmartprep.com/jamb-syllabus-for-chemistry/ and
// myschoolgist.com/news/jamb-syllabus-for-chemistry/, accessed 2026-12-14.
// Tuple format: [id, name, prerequisiteIds, examWeight?]

export const CHEMISTRY_TOPICS = [
  {
    name: 'Foundation: Matter, Formulae & the Mole',
    tier: 'foundation',
    concepts: [
      ['chem.f-matter', 'Matter & states of matter', [], 0],
      ['chem.f-physical-chemical-changes', 'Physical & chemical changes', ['chem.f-matter'], 0],
      ['chem.f-elements-compounds-mixtures', 'Elements, compounds & mixtures', ['chem.f-matter'], 0],
      ['chem.f-symbols-formulae', 'Chemical symbols & formulae', ['chem.f-elements-compounds-mixtures'], 0],
      ['chem.f-atoms-ions', 'Atoms, molecules & ions basics', ['chem.f-elements-compounds-mixtures'], 0],
      ['chem.f-balancing-equations', 'Balancing simple chemical equations', ['chem.f-symbols-formulae'], 0],
      ['chem.f-mole-basics', 'The mole basics', ['chem.f-symbols-formulae', 'math.f-fractions'], 0],
      ['chem.f-acids-alkalis', 'Acids & alkalis basics', ['chem.f-elements-compounds-mixtures'], 0],
      ['chem.f-periodic-table', 'Periodic table basics', ['chem.f-atoms-ions'], 0],
      ['chem.f-lab-apparatus', 'Laboratory apparatus & safety basics', ['chem.f-matter'], 0],
    ],
  },
  {
    name: 'Separation & Chemical Combination',
    concepts: [
      ['chem.separation-techniques', 'Separation techniques', ['chem.f-elements-compounds-mixtures', 'chem.f-physical-chemical-changes'], 3],
      ['chem.purity-tests', 'Purity & melting/boiling points', ['chem.separation-techniques'], 2],
      ['chem.laws-chemical-combination', 'Laws of chemical combination', ['chem.f-balancing-equations'], 2],
      ['chem.mole-concept', 'The mole concept', ['chem.f-mole-basics', 'math.ratio-rate-proportion'], 3],
      ['chem.stoichiometry', 'Stoichiometry & reacting masses', ['chem.mole-concept', 'chem.f-balancing-equations', 'math.ratio-rate-proportion'], 3],
      ['chem.empirical-molecular-formulae', 'Empirical & molecular formulae', ['chem.mole-concept'], 2],
      ['chem.percentage-composition-yield', 'Percentage composition & percentage yield', ['chem.stoichiometry'], 2],
      ['chem.gas-laws', 'Gas laws & molar volume', ['chem.mole-concept', 'phys.gas-laws'], 3],
      ['chem.vapour-density', 'Vapour density & relative molecular mass', ['chem.gas-laws'], 1],
    ],
  },
  {
    name: 'Atomic Structure & Bonding',
    concepts: [
      ['chem.atomic-structure-periodicity', 'Atomic structure & periodicity', ['chem.f-atoms-ions', 'chem.f-periodic-table'], 3],
      ['chem.electron-configuration', 'Electronic configuration', ['chem.atomic-structure-periodicity'], 2],
      ['chem.isotopes', 'Isotopes & relative atomic mass', ['chem.atomic-structure-periodicity', 'chem.mole-concept'], 2],
      ['chem.periodic-properties', 'Periodic properties', ['chem.atomic-structure-periodicity'], 2],
      ['chem.chemical-bonding', 'Chemical bonding', ['chem.electron-configuration'], 3],
      ['chem.molecular-shapes', 'Molecular shapes & intermolecular forces', ['chem.chemical-bonding'], 1],
      ['chem.nuclear-chemistry', 'Nuclear chemistry & radioactivity', ['chem.atomic-structure-periodicity', 'phys.radioactivity'], 1],
    ],
  },
  {
    name: 'Physical Chemistry',
    concepts: [
      ['chem.states-of-matter', 'States of matter', ['phys.kinetic-theory'], 2],
      ['chem.solubility', 'Solubility & solubility curves', ['chem.mole-concept', 'chem.states-of-matter'], 2],
      ['chem.solutions-concentration', 'Solutions & concentration (mol/dm³)', ['chem.mole-concept', 'math.ratio-rate-proportion'], 3],
      ['chem.acids-bases-salts', 'Acids, bases & salts', ['chem.f-acids-alkalis', 'chem.solutions-concentration'], 3],
      ['chem.ph-indicators', 'pH & indicators', ['chem.acids-bases-salts', 'math.logarithms'], 2],
      ['chem.titration', 'Titration calculations', ['chem.acids-bases-salts', 'chem.solutions-concentration', 'chem.stoichiometry'], 3],
      ['chem.salt-preparation', 'Preparation & properties of salts', ['chem.acids-bases-salts'], 2],
      ['chem.redox', 'Oxidation & reduction (redox)', ['chem.chemical-bonding', 'chem.f-balancing-equations'], 3],
      ['chem.oxidation-numbers', 'Oxidation numbers', ['chem.redox'], 2],
      ['chem.electrolysis', 'Electrolysis', ['chem.redox', 'phys.current-electricity'], 3],
      ['chem.electrochemistry', 'Electrochemistry', ['chem.electrolysis'], 2],
      ['chem.thermochemistry', 'Thermochemistry', ['chem.chemical-bonding', 'chem.stoichiometry'], 2],
      ['chem.hess-law', 'Hess’s law & bond energies', ['chem.thermochemistry'], 2],
      ['chem.kinetics', 'Reaction kinetics', ['chem.states-of-matter'], 2],
      ['chem.rate-calculations', 'Rate calculations & collision theory', ['chem.kinetics', 'phys.f-graph-skills'], 2],
      ['chem.equilibrium', 'Chemical equilibrium', ['chem.kinetics'], 2],
      ['chem.le-chatelier', 'Le Chatelier’s principle & equilibrium constant', ['chem.equilibrium'], 2],
    ],
  },
  {
    name: 'Inorganic Chemistry: Non-metals, Metals & Compounds',
    concepts: [
      ['chem.air-water', 'Air & water', ['chem.f-elements-compounds-mixtures', 'chem.separation-techniques'], 2],
      ['chem.hardness-of-water', 'Hardness of water', ['chem.air-water', 'chem.salt-preparation'], 1],
      ['chem.hydrogen', 'Hydrogen & its compounds', ['chem.redox', 'chem.acids-bases-salts'], 2],
      ['chem.oxygen-oxides', 'Oxygen & oxides', ['chem.air-water'], 2],
      ['chem.nitrogen-compounds', 'Nitrogen & its compounds', ['chem.air-water', 'chem.redox'], 2],
      ['chem.halogens', 'Halogens & their compounds', ['chem.periodic-properties', 'chem.redox'], 2],
      ['chem.sulphur-compounds', 'Sulphur & its compounds', ['chem.oxygen-oxides', 'chem.redox'], 2],
      ['chem.carbon-compounds', 'Carbon & its compounds', ['chem.oxygen-oxides'], 2],
      ['chem.allotropes', 'Allotropes of carbon & sulphur', ['chem.carbon-compounds', 'chem.sulphur-compounds'], 1],
      ['chem.metals-reactivity', 'Metals: properties & reactivity series', ['chem.redox', 'chem.periodic-properties'], 2],
      ['chem.extraction-metals', 'Extraction of metals', ['chem.metals-reactivity', 'chem.electrolysis'], 2],
      ['chem.alkali-alkaline-earth', 'Alkali & alkaline earth metals and their compounds', ['chem.metals-reactivity'], 1],
      ['chem.aluminium-iron-copper', 'Aluminium, iron & copper and their compounds', ['chem.extraction-metals'], 1],
      ['chem.transition-metals', 'Transition metals & complex ions', ['chem.metals-reactivity', 'chem.chemical-bonding'], 1],
      ['chem.qualitative-analysis', 'Qualitative analysis', ['chem.acids-bases-salts', 'chem.salt-preparation', 'chem.metals-reactivity'], 2],
      ['chem.tests-for-gases', 'Tests for gases & ions', ['chem.qualitative-analysis'], 2],
      ['chem.environmental-pollution', 'Environmental pollution', ['chem.air-water', 'chem.carbon-compounds'], 1],
    ],
  },
  {
    name: 'Organic Chemistry',
    concepts: [
      ['chem.organic-intro', 'Introduction to organic chemistry & IUPAC naming', ['chem.chemical-bonding', 'chem.f-symbols-formulae'], 3],
      ['chem.isomerism', 'Isomerism', ['chem.organic-intro'], 2],
      ['chem.alkanes', 'Alkanes', ['chem.organic-intro'], 3],
      ['chem.alkenes', 'Alkenes', ['chem.alkanes'], 3],
      ['chem.alkynes', 'Alkynes', ['chem.alkenes'], 2],
      ['chem.aromatic-benzene', 'Aromatic compounds (benzene)', ['chem.alkenes'], 1],
      ['chem.crude-oil', 'Crude oil & fractional distillation', ['chem.alkanes', 'chem.separation-techniques'], 2],
      ['chem.alkanols', 'Alcohols (alkanols)', ['chem.alkenes'], 2],
      ['chem.aldehydes-ketones', 'Aldehydes & ketones', ['chem.alkanols'], 2],
      ['chem.carboxylic-acids', 'Carboxylic acids', ['chem.aldehydes-ketones'], 2],
      ['chem.esters', 'Esters, fats & oils (saponification)', ['chem.carboxylic-acids', 'chem.alkanols'], 2],
      ['chem.soaps-detergents', 'Soaps & detergents', ['chem.esters'], 1],
      ['chem.amines', 'Amines', ['chem.organic-intro', 'chem.nitrogen-compounds'], 1],
      ['chem.amides-proteins', 'Amides, amino acids & proteins', ['chem.amines', 'chem.carboxylic-acids'], 1],
      ['chem.polymers', 'Polymers', ['chem.alkenes'], 2],
      ['chem.carbohydrates', 'Carbohydrates', ['chem.organic-intro', 'chem.alkanols'], 1],
      ['chem.organic-tests', 'Tests for organic functional groups', ['chem.alkanes', 'chem.alkenes', 'chem.alkanols', 'chem.carboxylic-acids'], 2],
    ],
  },
  {
    name: 'Applied Chemistry',
    concepts: [
      ['chem.chemistry-industry', 'Chemistry & industry', ['chem.extraction-metals', 'chem.nitrogen-compounds', 'chem.sulphur-compounds'], 1],
      ['chem.astronomical-chemistry', 'Astronomical chemistry', ['chem.atomic-structure-periodicity', 'chem.nuclear-chemistry'], 1],
    ],
  },
];
