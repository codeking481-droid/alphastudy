// Geography curriculum nodes (syllabus-aligned, NOT an official JAMB/WAEC
// document). Aligned to the WAEC Geography syllabus outline and JAMB Geography topics; foundation tier first so a 0% beginner has a starting rung.
// Tuple: [id, name, prerequisiteIds, examWeight?, {exams?, format?}?]
// Prerequisites chain in syllabus order so journey unlocking works.
export const GEOGRAPHY_TOPICS = [
  {
    name: "Foundation: Earth, Maps & Our Environment",
    tier: "foundation",
    concepts: [
      ["geo.f-earth-shape", "The Earth: shape, size & rotation basics", [], 0],
      ["geo.f-latitude-longitude", "Latitude, longitude & the globe basics", ["geo.f-earth-shape"], 0],
      ["geo.f-maps-globes", "Maps & globes: types and uses basics", ["geo.f-latitude-longitude"], 0],
      ["geo.f-weather-climate", "Weather & climate basics", ["geo.f-maps-globes"], 0],
      ["geo.f-landforms", "Landforms & water bodies basics", ["geo.f-weather-climate"], 0],
      ["geo.f-nigeria-environment", "Nigeria's location & environment at a glance", ["geo.f-landforms"], 0],
    ],
  },
  {
    name: "Map Work & Fieldwork",
    concepts: [
      ["geo.map-scale", "Map scale: types & measurement", ["geo.f-nigeria-environment"], 2],
      ["geo.direction-bearing", "Direction, bearing & location on maps", ["geo.map-scale"], 2],
      ["geo.contours-relief", "Contours & relief representation", ["geo.direction-bearing"], 2],
      ["geo.map-interpretation", "Topographical map interpretation", ["geo.contours-relief"], 2],
      ["geo.fieldwork", "Fieldwork: observation, measurement & recording", ["geo.map-interpretation"], 2],
      ["geo.gis-remote-sensing", "GIS, aerial photographs & remote sensing", ["geo.fieldwork"], 2],
    ],
  },
  {
    name: "Physical Geography: Earth, Rocks & Landforms",
    concepts: [
      ["geo.earth-movements", "Earth's movements: rotation, revolution & seasons", ["geo.gis-remote-sensing"], 2],
      ["geo.earth-structure-plates", "Structure of the Earth & plate tectonics", ["geo.earth-movements"], 2],
      ["geo.rocks-minerals", "Rocks & minerals: types and uses", ["geo.earth-structure-plates"], 2],
      ["geo.weathering-mass-movement", "Weathering & mass movement", ["geo.rocks-minerals"], 2],
      ["geo.river-landforms", "River processes & landforms", ["geo.weathering-mass-movement"], 2],
      ["geo.coastal-landforms", "Coastal processes & landforms", ["geo.river-landforms"], 2],
      ["geo.wind-ice-landforms", "Wind & ice (glacial) landforms", ["geo.coastal-landforms"], 2],
    ],
  },
  {
    name: "Climate, Vegetation & Soils",
    concepts: [
      ["geo.atmosphere", "The atmosphere: layers & composition", ["geo.wind-ice-landforms"], 2],
      ["geo.pressure-winds", "Temperature, pressure belts & planetary winds", ["geo.atmosphere"], 2],
      ["geo.rainfall-humidity", "Humidity, rainfall types & distribution", ["geo.pressure-winds"], 2],
      ["geo.climate-types", "World climate types & climatic regions", ["geo.rainfall-humidity"], 2],
      ["geo.vegetation-soil-types", "World vegetation belts & soil types", ["geo.climate-types"], 2],
      ["geo.climate-change", "Climate change: causes, effects & responses", ["geo.vegetation-soil-types"], 2],
    ],
  },
  {
    name: "Human Geography",
    concepts: [
      ["geo.population", "Population: distribution, density & growth", ["geo.climate-change"], 2],
      ["geo.migration", "Migration: causes, types & effects", ["geo.population"], 2],
      ["geo.settlements", "Settlements: types, patterns & functions", ["geo.migration"], 2],
      ["geo.urbanisation", "Urbanisation & urban problems", ["geo.settlements"], 2],
      ["geo.world-agriculture", "Agriculture: types & world agricultural systems", ["geo.urbanisation"], 2],
      ["geo.mining-industry", "Mining, power & manufacturing industry", ["geo.world-agriculture"], 2],
      ["geo.transport-trade-tourism", "Transport, trade & tourism", ["geo.mining-industry"], 2],
      ["geo.environmental-hazards", "Environmental hazards & resource management", ["geo.transport-trade-tourism"], 2],
    ],
  },
  {
    name: "Regional Geography: Nigeria, West Africa & Africa",
    concepts: [
      ["geo.nigeria-physical", "Nigeria: relief, drainage & climate", ["geo.environmental-hazards"], 2],
      ["geo.nigeria-vegetation-soils", "Nigeria: vegetation belts & soils", ["geo.nigeria-physical"], 2],
      ["geo.nigeria-population-settlements", "Nigeria: population & settlements", ["geo.nigeria-vegetation-soils"], 2],
      ["geo.nigeria-agriculture", "Nigeria: agriculture & food production", ["geo.nigeria-population-settlements"], 2],
      ["geo.nigeria-minerals-industry", "Nigeria: minerals, petroleum & industry", ["geo.nigeria-agriculture"], 2],
      ["geo.nigeria-transport-trade", "Nigeria: transport, trade & major towns", ["geo.nigeria-minerals-industry"], 2],
      ["geo.west-africa-africa", "West Africa & Africa: regional overview", ["geo.nigeria-transport-trade"], 2],
    ],
  },
  {
    name: "WAEC Geography Practical Prep",
    exams: ["WAEC"],
    format: "practical",
    concepts: [
      ["geo.waec-map-practical", "Practical: map calculation & sketch-map skills", ["geo.west-africa-africa"], 2],
      ["geo.waec-weather-instruments", "Practical: weather instruments & records", ["geo.waec-map-practical"], 2],
      ["geo.waec-fieldwork-practical", "Practical: fieldwork report & data presentation", ["geo.waec-weather-instruments"], 2],
    ],
  },
];
