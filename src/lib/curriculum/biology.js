// Biology curriculum nodes (syllabus-aligned, NOT an official JAMB/WAEC
// document). Aligned to WAEC Biology Sections A + C (Nigeria) and JAMB
// Biology topics from the 2026-12-14 syllabus research; legacy node ids
// and names from the old coarse skeleton are preserved exactly.
// Tuple: [id, name, prerequisiteIds, examWeight?, {exams?, format?}?]
export const BIOLOGY_TOPICS = [
  {
    name: "Foundation: Living Things & Cells",
    tier: "foundation",
    concepts: [
      ["bio.f-living-characteristics", "Characteristics of living things", [], 0],
      ["bio.f-microscope", "Microscope & observing cells", ["bio.f-living-characteristics"], 0],
      ["bio.f-cell-basics", "What a cell is: basic parts", ["bio.f-microscope"], 0],
      ["bio.f-plant-animal-cells", "Plant cells vs animal cells", ["bio.f-cell-basics"], 0],
      ["bio.f-food-nutrients", "Food classes & nutrients basics", ["bio.f-plant-animal-cells"], 0],
      ["bio.f-habitats", "Habitats & where organisms live", ["bio.f-food-nutrients"], 0],
      ["bio.f-classification-basics", "Grouping living things basics", ["bio.f-habitats"], 0],
      ["bio.f-biological-drawing", "Biological drawing basics", ["bio.f-classification-basics"], 0],
    ],
  },
  {
    name: "Classification & Organisation of Life",
    concepts: [
      ["bio.classification-kingdoms", "Classification: five kingdoms", ["bio.f-biological-drawing"], 2],
      ["bio.organisation-levels", "Levels of organisation: cell to system", ["bio.classification-kingdoms"], 2],
      ["bio.forms-of-cells", "Forms in which cells exist", ["bio.organisation-levels"], 2],
      ["bio.cell-structure-function", "Cell structure & function", ["bio.forms-of-cells"], 2],
      ["bio.cell-organelles", "Cell organelles & their functions", ["bio.cell-structure-function"], 2],
      ["bio.cell-environment", "Cell & its environment: diffusion, osmosis, active transport", ["bio.cell-organelles"], 2],
      ["bio.cell-division-mitosis-meiosis-", "Cell division (mitosis & meiosis)", ["bio.cell-environment"], 2],
      ["bio.growth-development", "Growth, development & differentiation", ["bio.cell-division-mitosis-meiosis-"], 2],
      ["bio.movement-cells", "Movement in cells & simple organisms", ["bio.growth-development"], 2],
      ["bio.cell-theory-irritability", "Cell theory, irritability & responses (WAEC Section C)", ["bio.movement-cells"], 2, {"exams": ["WAEC"], "format": "theory"}],
    ],
  },
  {
    name: "Support, Transport & Respiration",
    concepts: [
      ["bio.supporting-tissues", "Supporting tissues in plants & animals", ["bio.cell-theory-irritability"], 2],
      ["bio.skeletons", "Skeletons: exo, endo & hydrostatic", ["bio.supporting-tissues"], 2],
      ["bio.transport-in-living-organisms", "Transport in living organisms", ["bio.skeletons"], 2],
      ["bio.heart-blood-vessels", "Heart, blood vessels & circulation", ["bio.transport-in-living-organisms"], 2],
      ["bio.blood-lymph", "Blood & lymph: composition & functions", ["bio.heart-blood-vessels"], 2],
      ["bio.plant-transport", "Plant uptake, translocation & transpiration", ["bio.blood-lymph"], 2],
      ["bio.respiratory-systems", "Respiratory systems & gaseous exchange", ["bio.plant-transport"], 2],
      ["bio.cellular-respiration", "Cellular respiration: aerobic & anaerobic", ["bio.respiratory-systems"], 2],
    ],
  },
  {
    name: "Excretion, Homeostasis & Coordination",
    concepts: [
      ["bio.excretory-systems", "Excretory systems & mechanisms", ["bio.cellular-respiration"], 2],
      ["bio.kidney-liver-skin", "Kidney, liver & skin: homeostasis", ["bio.excretory-systems"], 2],
      ["bio.excretory-diseases", "Kidney & liver diseases (WAEC Section C)", ["bio.kidney-liver-skin"], 2, {"exams": ["WAEC"], "format": "theory"}],
      ["bio.hormonal-coordination", "Hormonal coordination in animals & plants", ["bio.excretory-diseases"], 2],
      ["bio.nervous-coordination", "Nervous coordination & reflex arc", ["bio.hormonal-coordination"], 2],
      ["bio.sense-organs-eye-ear", "Sense organs: eye & ear", ["bio.nervous-coordination"], 2],
      ["bio.sense-organs-extension", "Nose, tongue & skin as sense organs (WAEC Section C)", ["bio.sense-organs-eye-ear"], 1, {"exams": ["WAEC"], "format": "theory"}],
    ],
  },
  {
    name: "Reproduction",
    concepts: [
      ["bio.mammal-reproduction", "Mammal reproductive systems & fertilisation", ["bio.sense-organs-extension"], 2],
      ["bio.birth-control", "Birth control & reproductive health", ["bio.mammal-reproduction"], 2],
      ["bio.insect-metamorphosis", "Insect metamorphosis & life histories", ["bio.birth-control"], 2],
      ["bio.vertebrate-reproduction-compare", "Comparing reproduction: fish to mammals", ["bio.insect-metamorphosis"], 2],
      ["bio.courtship-migration", "Courtship, display & seasonal migration (WAEC Section C)", ["bio.vertebrate-reproduction-compare"], 1, {"exams": ["WAEC"], "format": "theory"}],
      ["bio.flowering-plant-reproduction", "Reproduction in flowering plants & pollination", ["bio.courtship-migration"], 2],
      ["bio.fruits-dispersal-germination", "Fruits, seed dispersal & germination", ["bio.flowering-plant-reproduction"], 2],
    ],
  },
  {
    name: "Nutrition",
    concepts: [
      ["bio.plant-structure-tissues", "Plant structure & tissues", ["bio.fruits-dispersal-germination"], 2],
      ["bio.photosynthesis", "Photosynthesis", ["bio.plant-structure-tissues"], 2],
      ["bio.plant-nutrition-transport", "Plant nutrition & transport", ["bio.photosynthesis"], 2],
      ["bio.mineral-nutrition", "Plant mineral requirements & nitrogen cycle", ["bio.plant-nutrition-transport"], 2],
      ["bio.animal-nutrition", "Animal nutrition & balanced diet", ["bio.mineral-nutrition"], 2],
      ["bio.food-tests-digestion", "Food tests, digestive enzymes & alimentary systems", ["bio.animal-nutrition"], 2],
      ["bio.dental-feeding-adaptations", "Dental formula & feeding adaptations", ["bio.food-tests-digestion"], 2],
      ["bio.special-nutrition-plants", "Carnivorous & chemosynthetic plants (WAEC Section C)", ["bio.dental-feeding-adaptations"], 1, {"exams": ["WAEC"], "format": "theory"}],
    ],
  },
  {
    name: "Ecology & Environment",
    concepts: [
      ["bio.ecosystems", "Ecosystems", ["bio.special-nutrition-plants"], 2],
      ["bio.ecological-factors", "Ecological factors & simple measurement", ["bio.ecosystems"], 2],
      ["bio.energy-flow-in-ecosystems", "Energy flow in ecosystems", ["bio.ecological-factors"], 2],
      ["bio.food-webs-pyramids", "Food chains, webs & ecological pyramids", ["bio.energy-flow-in-ecosystems"], 2],
      ["bio.biological-associations", "Biological associations & adaptation to habitats", ["bio.food-webs-pyramids"], 2],
      ["bio.human-impact-on-environment", "Human impact on environment", ["bio.biological-associations"], 2],
      ["bio.population-ecology", "Population ecology & succession", ["bio.human-impact-on-environment"], 2],
      ["bio.pests-food-storage", "Pests, food preservation & storage", ["bio.population-ecology"], 2],
      ["bio.habitats-nigeria", "Aquatic & terrestrial habitats (WAEC Section C)", ["bio.pests-food-storage"], 2, {"exams": ["WAEC"], "format": "theory"}],
      ["bio.carbon-water-cycles", "Carbon & water cycles; population sampling (WAEC Section C)", ["bio.habitats-nigeria"], 2, {"exams": ["WAEC"], "format": "theory"}],
      ["bio.agriculture-relevance", "Relevance of biology to agriculture (WAEC Section C)", ["bio.carbon-water-cycles"], 2, {"exams": ["WAEC"], "format": "theory"}],
      ["bio.conservation", "Conservation of natural resources", ["bio.agriculture-relevance"], 2],
    ],
  },
  {
    name: "Microorganisms & Health",
    concepts: [
      ["bio.microorganisms-health", "Microorganisms, humans & health", ["bio.conservation"], 2],
      ["bio.diseases-vectors", "Diseases, vectors & control methods", ["bio.microorganisms-health"], 2],
      ["bio.public-health", "Public health, immunisation & food hygiene", ["bio.diseases-vectors"], 2],
    ],
  },
  {
    name: "Variation, Heredity & Evolution",
    concepts: [
      ["bio.variation", "Variation in populations", ["bio.public-health"], 2],
      ["bio.heredity-variation", "Heredity & variation", ["bio.variation"], 2],
      ["bio.mendelian-genetics", "Mendelian genetics", ["bio.heredity-variation"], 2],
      ["bio.chromosomes-heredity", "Chromosomes as basis of heredity", ["bio.mendelian-genetics"], 2],
      ["bio.genetics-probability", "Probability in genetics & hybrid formation", ["bio.chromosomes-heredity"], 2],
      ["bio.linkage-sex-determination", "Linkage, sex determination & sex-linked characters", ["bio.genetics-probability"], 2],
      ["bio.heredity-applications", "Applications of heredity in agriculture & medicine", ["bio.linkage-sex-determination"], 2],
      ["bio.variation-applications", "Blood groups, transfusion & paternity (WAEC Section C)", ["bio.heredity-applications"], 2, {"exams": ["WAEC"], "format": "theory"}],
      ["bio.evolution", "Evolution", ["bio.variation-applications"], 2],
      ["bio.adaptation-evolution-evidence", "Adaptation, evidence & theories of evolution", ["bio.evolution"], 2],
    ],
  },
  {
    name: "WAEC Biology Practical Prep",
    exams: ["WAEC"],
    format: "practical",
    concepts: [
      ["bio.waec-practical-specimens", "Practical: specimen identification & classification", ["bio.adaptation-evolution-evidence"], 2],
      ["bio.waec-practical-drawing", "Practical: biological drawing & labelling", ["bio.waec-practical-specimens"], 2],
      ["bio.waec-practical-food-tests", "Practical: food tests & enzyme experiments", ["bio.waec-practical-drawing"], 2],
      ["bio.waec-practical-ecology", "Practical: ecology fieldwork & quadrat sampling", ["bio.waec-practical-food-tests"], 2],
      ["bio.waec-practical-microscopy", "Practical: microscopy & cell observation", ["bio.waec-practical-ecology"], 2],
      ["bio.waec-practical-osmosis", "Practical: osmosis, transpiration & photosynthesis experiments", ["bio.waec-practical-microscopy"], 2],
    ],
  },
];
