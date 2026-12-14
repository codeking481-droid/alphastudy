// Agricultural Science curriculum nodes (syllabus-aligned, NOT an official JAMB/WAEC
// document). Aligned to the WAEC Agricultural Science syllabus outline (WAEC track only in this build); foundation tier first so a 0% beginner has a starting rung.
// Tuple: [id, name, prerequisiteIds, examWeight?, {exams?, format?}?]
// Prerequisites chain in syllabus order so journey unlocking works.
export const AGRICULTURAL_SCIENCE_TOPICS = [
  {
    name: "Foundation: Farming & Living Things",
    tier: "foundation",
    exams: ["WAEC"],
    concepts: [
      ["agric.f-what-is-agriculture", "What agriculture is & why it matters", [], 0],
      ["agric.f-farm-tools", "Farm tools & simple equipment basics", ["agric.f-what-is-agriculture"], 0],
      ["agric.f-crops-animals", "Crops & farm animals at a glance", ["agric.f-farm-tools"], 0],
      ["agric.f-soil-basics", "Soil basics: what plants need", ["agric.f-crops-animals"], 0],
      ["agric.f-seasons-farming", "Seasons, rainfall & the farming calendar", ["agric.f-soil-basics"], 0],
      ["agric.f-food-security", "Food, nutrition & food security basics", ["agric.f-seasons-farming"], 0],
    ],
  },
  {
    name: "Soil Science",
    exams: ["WAEC"],
    concepts: [
      ["agric.soil-formation-profile", "Soil formation & soil profile", ["agric.f-food-security"], 2],
      ["agric.soil-types-properties", "Soil types & physical properties", ["agric.soil-formation-profile"], 2],
      ["agric.soil-fertility-npk", "Soil fertility & plant nutrients (NPK)", ["agric.soil-types-properties"], 2],
      ["agric.soil-water-air", "Soil water, air & temperature", ["agric.soil-fertility-npk"], 2],
      ["agric.soil-erosion-conservation", "Soil erosion & conservation", ["agric.soil-water-air"], 2],
      ["agric.fertilisers-manures", "Fertilisers & manures: types and application", ["agric.soil-erosion-conservation"], 2],
    ],
  },
  {
    name: "Crop Production",
    exams: ["WAEC"],
    concepts: [
      ["agric.crop-classification-systems", "Classification of crops & cropping systems", ["agric.fertilisers-manures"], 2],
      ["agric.land-preparation-planting", "Land preparation & planting methods", ["agric.crop-classification-systems"], 2],
      ["agric.crop-propagation", "Crop propagation: seeds & vegetative methods", ["agric.land-preparation-planting"], 2],
      ["agric.cereals-legumes", "Cereals & legumes production (maize, rice, cowpea)", ["agric.crop-propagation"], 2],
      ["agric.root-tuber-crops", "Root & tuber crops (cassava, yam, cocoyam)", ["agric.cereals-legumes"], 2],
      ["agric.cash-tree-crops", "Cash & tree crops (cocoa, oil palm, rubber, cotton)", ["agric.root-tuber-crops"], 2],
      ["agric.vegetables-fruits", "Vegetable & fruit production", ["agric.cash-tree-crops"], 2],
      ["agric.weeds-control", "Weeds: types, effects & control", ["agric.vegetables-fruits"], 2],
      ["agric.crop-improvement", "Crop improvement & biotechnology basics", ["agric.weeds-control"], 2],
    ],
  },
  {
    name: "Crop Pests, Diseases & Storage",
    exams: ["WAEC"],
    concepts: [
      ["agric.crop-pests", "Crop pests: types, damage & control", ["agric.crop-improvement"], 2],
      ["agric.crop-diseases", "Crop diseases: causes, symptoms & control", ["agric.crop-pests"], 2],
      ["agric.pesticides-safety", "Pesticides & safe chemical use", ["agric.crop-diseases"], 2],
      ["agric.storage-pests-preservation", "Storage pests & produce preservation", ["agric.pesticides-safety"], 2],
    ],
  },
  {
    name: "Livestock Production",
    exams: ["WAEC"],
    concepts: [
      ["agric.livestock-types", "Types & importance of farm animals", ["agric.storage-pests-preservation"], 2],
      ["agric.animal-nutrition-feeds", "Animal nutrition & feed formulation", ["agric.livestock-types"], 2],
      ["agric.poultry-production", "Poultry production & management", ["agric.animal-nutrition-feeds"], 2],
      ["agric.ruminant-production", "Cattle, sheep & goat production", ["agric.poultry-production"], 2],
      ["agric.pig-rabbit-production", "Pig & rabbit production", ["agric.ruminant-production"], 2],
      ["agric.animal-health", "Animal health: diseases, parasites & vaccination", ["agric.pig-rabbit-production"], 2],
      ["agric.animal-breeding", "Animal breeding & reproduction basics", ["agric.animal-health"], 2],
      ["agric.fish-farming", "Fish farming & aquaculture basics", ["agric.animal-breeding"], 2],
    ],
  },
  {
    name: "Farm Management, Economics & Extension",
    exams: ["WAEC"],
    concepts: [
      ["agric.farm-records-accounts", "Farm records & accounts", ["agric.fish-farming"], 2],
      ["agric.farm-management-planning", "Farm management, planning & decision-making", ["agric.farm-records-accounts"], 2],
      ["agric.agricultural-economics-marketing", "Agricultural economics: demand, supply & marketing", ["agric.farm-management-planning"], 2],
      ["agric.credit-cooperatives", "Agricultural credit, cooperatives & insurance", ["agric.agricultural-economics-marketing"], 2],
      ["agric.farm-mechanisation", "Farm mechanisation & implements", ["agric.credit-cooperatives"], 2],
      ["agric.extension-rural-development", "Agricultural extension & rural development", ["agric.farm-mechanisation"], 2],
      ["agric.government-agricultural-policy", "Government role in agriculture & agricultural policies", ["agric.extension-rural-development"], 2],
    ],
  },
  {
    name: "WAEC Agricultural Science Practical Prep",
    exams: ["WAEC"],
    format: "practical",
    concepts: [
      ["agric.waec-practical-specimens", "Practical: identification of crops, tools & specimens", ["agric.government-agricultural-policy"], 2],
      ["agric.waec-practical-soil", "Practical: soil tests & experiments", ["agric.waec-practical-specimens"], 2],
      ["agric.waec-practical-livestock", "Practical: livestock, feed & farm records exercises", ["agric.waec-practical-soil"], 2],
    ],
  },
];
