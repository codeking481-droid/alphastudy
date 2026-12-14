// Government curriculum nodes (syllabus-aligned, NOT an official JAMB/WAEC
// document). Aligned to the WAEC Government syllabus outline and JAMB Government topics; foundation tier first so a 0% beginner has a starting rung.
// Legacy skeleton node ids/names are preserved exactly.
// Tuple: [id, name, prerequisiteIds, examWeight?, {exams?, format?}?]
// Prerequisites chain in syllabus order so journey unlocking works.
export const GOVERNMENT_TOPICS = [
  {
    name: "Foundation: People, Power & Rules",
    tier: "foundation",
    concepts: [
      ["gov.f-what-is-government", "What government is & why societies need it", [], 0],
      ["gov.f-state-nation", "State, nation & country basics", ["gov.f-what-is-government"], 0],
      ["gov.f-power-authority", "Power, authority & legitimacy basics", ["gov.f-state-nation"], 0],
      ["gov.f-rules-laws", "Rules, laws & constitutions basics", ["gov.f-power-authority"], 0],
      ["gov.f-leaders-citizens", "Leaders, citizens & representation basics", ["gov.f-rules-laws"], 0],
      ["gov.f-nigeria-tiers", "Nigeria's tiers of government at a glance", ["gov.f-leaders-citizens"], 0],
    ],
  },
  {
    name: "Basic Political Concepts",
    concepts: [
      ["gov.basic-political-concepts", "Basic political concepts", ["gov.f-nigeria-tiers"], 2],
      ["gov.sovereignty", "Sovereignty & the state", ["gov.basic-political-concepts"], 2],
      ["gov.democracy", "Democracy: meaning, types & features", ["gov.sovereignty"], 2],
      ["gov.rule-of-law-rights", "Rule of law & fundamental human rights", ["gov.democracy"], 2],
      ["gov.political-culture", "Political culture & political socialisation", ["gov.rule-of-law-rights"], 2],
      ["gov.political-ideologies", "Political ideologies: capitalism, socialism & communism", ["gov.political-culture"], 2],
      ["gov.pressure-groups", "Pressure groups & public opinion", ["gov.political-ideologies"], 2],
    ],
  },
  {
    name: "Constitutions & Constitutional Development",
    concepts: [
      ["gov.constitution-types", "Constitution: meaning, sources & types", ["gov.pressure-groups"], 2],
      ["gov.constitution-features", "Features of a good constitution & amendment", ["gov.constitution-types"], 2],
      ["gov.constitutional-development", "Constitutional development", ["gov.constitution-features"], 2],
      ["gov.nigeria-constitutions-1914-1963", "Nigerian constitutions 1914-1963: Clifford to republican", ["gov.constitutional-development"], 2],
      ["gov.nigeria-constitutions-1979-1999", "Nigerian constitutions 1979-1999 & the Fourth Republic", ["gov.nigeria-constitutions-1914-1963"], 2],
    ],
  },
  {
    name: "Organs & Systems of Government",
    concepts: [
      ["gov.organs-of-government", "Organs of government", ["gov.nigeria-constitutions-1979-1999"], 2],
      ["gov.legislature", "The legislature: composition & functions", ["gov.organs-of-government"], 2],
      ["gov.executive", "The executive: composition & functions", ["gov.legislature"], 2],
      ["gov.judiciary", "The judiciary: composition, functions & independence", ["gov.executive"], 2],
      ["gov.separation-of-powers", "Separation of powers", ["gov.judiciary"], 2],
      ["gov.checks-balances", "Checks & balances", ["gov.separation-of-powers"], 2],
      ["gov.systems-of-government", "Systems of government: unitary, federal & confederal", ["gov.checks-balances"], 2],
      ["gov.parliamentary-presidential", "Parliamentary vs presidential systems", ["gov.systems-of-government"], 2],
      ["gov.monarchy-republic-military", "Monarchy, republic & military rule", ["gov.parliamentary-presidential"], 2],
    ],
  },
  {
    name: "Federalism, Local Government & Public Service",
    concepts: [
      ["gov.federalism-features", "Federalism: features, merits & demerits", ["gov.monarchy-republic-military"], 2],
      ["gov.federalism-in-nigeria", "Federalism in Nigeria", ["gov.federalism-features"], 2],
      ["gov.revenue-allocation", "Revenue allocation & fiscal federalism in Nigeria", ["gov.federalism-in-nigeria"], 2],
      ["gov.local-government", "Local government: functions, finance & problems", ["gov.revenue-allocation"], 2],
      ["gov.civil-service", "The civil service & public corporations", ["gov.local-government"], 2],
    ],
  },
  {
    name: "Political Parties & Elections",
    concepts: [
      ["gov.political-parties-systems", "Political parties & party systems", ["gov.civil-service"], 2],
      ["gov.political-parties-elections", "Political parties & elections", ["gov.political-parties-systems"], 2],
      ["gov.electoral-systems", "Electoral systems: simple majority & proportional representation", ["gov.political-parties-elections"], 2],
      ["gov.inec-elections", "Electoral commission (INEC) & conduct of elections", ["gov.electoral-systems"], 2],
      ["gov.franchise", "Franchise & suffrage: who can vote", ["gov.inec-elections"], 2],
      ["gov.elections-nigeria", "Elections & electoral crises in Nigeria", ["gov.franchise"], 2],
    ],
  },
  {
    name: "Nigerian Political History",
    concepts: [
      ["gov.precolonial-systems", "Pre-colonial political systems: Hausa-Fulani, Yoruba & Igbo", ["gov.elections-nigeria"], 2],
      ["gov.colonial-administration", "Colonial administration: direct & indirect rule", ["gov.precolonial-systems"], 2],
      ["gov.nationalism", "Nationalism & the struggle for independence", ["gov.colonial-administration"], 2],
      ["gov.first-second-republics", "First & Second Republics: rise and fall", ["gov.nationalism"], 2],
      ["gov.military-rule-nigeria", "Military rule in Nigeria 1966-1999", ["gov.first-second-republics"], 2],
      ["gov.fourth-republic", "Fourth Republic & democratic consolidation since 1999", ["gov.military-rule-nigeria"], 2],
    ],
  },
  {
    name: "International Relations & Organisations",
    concepts: [
      ["gov.foreign-policy", "Foreign policy: meaning & determinants", ["gov.fourth-republic"], 2],
      ["gov.nigeria-foreign-policy", "Nigeria's foreign policy & Afrocentrism", ["gov.foreign-policy"], 2],
      ["gov.ecowas", "ECOWAS: aims, organs, achievements & problems", ["gov.nigeria-foreign-policy"], 2],
      ["gov.african-union", "African Union (AU): aims, organs & challenges", ["gov.ecowas"], 2],
      ["gov.united-nations", "United Nations (UN): organs & functions", ["gov.african-union"], 2],
      ["gov.commonwealth-opec", "Commonwealth, OPEC & other international organisations", ["gov.united-nations"], 2],
    ],
  },
  {
    name: "WAEC Government Theory Prep",
    exams: ["WAEC"],
    format: "theory",
    concepts: [
      ["gov.waec-essay-technique", "Theory: Government essay technique & marking points", ["gov.commonwealth-opec"], 2],
      ["gov.waec-nigeria-essays", "Theory: Nigerian government essay topics", ["gov.waec-essay-technique"], 2],
      ["gov.waec-international-essays", "Theory: comparative & international essay topics", ["gov.waec-nigeria-essays"], 2],
    ],
  },
];
