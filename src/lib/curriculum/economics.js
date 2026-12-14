// Economics curriculum nodes (syllabus-aligned, NOT an official JAMB/WAEC
// document). Aligned to WAEC Economics topics 1-25 and JAMB Economics
// from the 2026-12-14 syllabus research; legacy ids/names preserved.
// Tuple: [id, name, prerequisiteIds, examWeight?, {exams?, format?}?]
export const ECONOMICS_TOPICS = [
  {
    name: "Foundation: Money, Choice & Graphs",
    tier: "foundation",
    concepts: [
      ["econ.f-scarcity-choice", "Scarcity, choice & opportunity cost basics", [], 0],
      ["econ.f-needs-wants", "Needs, wants & scale of preference", ["econ.f-scarcity-choice"], 0],
      ["econ.f-money-basics", "Money & markets basics", ["econ.f-needs-wants"], 0],
      ["econ.f-graphs-tables", "Tables, graphs & charts basics", ["econ.f-money-basics", "math.f-graphs"], 0],
      ["econ.f-percentages-economics", "Percentages & averages in economics", ["econ.f-graphs-tables", "math.f-decimals-percentages"], 0],
      ["econ.f-buying-selling", "Buying, selling & profit basics", ["econ.f-percentages-economics"], 0],
    ],
  },
  {
    name: "Foundations of Economics",
    concepts: [
      ["econ.basic-economic-concepts", "Basic economic concepts", ["econ.f-buying-selling"], 2],
      ["econ.production-possibility", "Production possibility curve", ["econ.basic-economic-concepts"], 2],
      ["econ.factors-of-production", "Factors of production", ["econ.production-possibility"], 2],
      ["econ.economic-systems", "Economic systems: capitalism, socialism, mixed", ["econ.factors-of-production"], 2],
      ["econ.tools-of-analysis", "Basic tools of economic analysis", ["econ.economic-systems"], 2],
    ],
  },
  {
    name: "Demand, Supply & Price",
    concepts: [
      ["econ.demand", "Demand: law, curve & determinants", ["econ.tools-of-analysis"], 2],
      ["econ.supply", "Supply: law, curve & determinants", ["econ.demand"], 2],
      ["econ.demand-supply", "Demand & supply", ["econ.supply"], 2],
      ["econ.elasticity", "Elasticity of demand & supply", ["econ.demand-supply"], 2],
      ["econ.consumer-behaviour", "Theory of consumer behaviour & utility", ["econ.elasticity"], 2],
      ["econ.price-determination", "Price determination", ["econ.consumer-behaviour"], 2],
      ["econ.price-controls", "Price controls, rationing & black market", ["econ.price-determination"], 2],
    ],
  },
  {
    name: "Production, Cost & Markets",
    concepts: [
      ["econ.division-of-labour", "Division of labour & specialisation", ["econ.price-controls"], 2],
      ["econ.scale-of-production", "Scale of production & economies of scale", ["econ.division-of-labour"], 2],
      ["econ.production-costs", "Production & costs", ["econ.scale-of-production"], 2],
      ["econ.cost-revenue", "Cost & revenue concepts", ["econ.production-costs"], 2],
      ["econ.market-structures", "Market structures", ["econ.cost-revenue"], 2],
      ["econ.price-discrimination", "Price discrimination & imperfect competition", ["econ.market-structures"], 2],
    ],
  },
  {
    name: "Business, Trade & Population",
    concepts: [
      ["econ.business-organisations", "Business organisations & sources of funds", ["econ.price-discrimination"], 2],
      ["econ.privatisation", "Privatisation, commercialisation & indigenisation", ["econ.business-organisations"], 2],
      ["econ.distributive-trade", "Distributive trade", ["econ.privatisation"], 2],
      ["econ.population", "Population, migration & optimum population", ["econ.distributive-trade"], 2],
      ["econ.labour-market", "Labour market, wages & trade unions", ["econ.population"], 2],
      ["econ.unemployment", "Unemployment: types, causes & remedies", ["econ.labour-market"], 2],
    ],
  },
  {
    name: "Agriculture & Industry",
    concepts: [
      ["econ.agriculture", "Agriculture: structure, importance & problems", ["econ.unemployment"], 2],
      ["econ.agricultural-marketing", "Agricultural marketing & commodity boards", ["econ.agriculture"], 2],
      ["econ.industrialisation", "Industrialisation & location of industries", ["econ.agricultural-marketing"], 2],
      ["econ.agriculture-industry-link", "Agriculture\u2013industry linkages", ["econ.industrialisation"], 2],
    ],
  },
  {
    name: "National Income, Money & Finance",
    concepts: [
      ["econ.national-income-accounting", "National income accounting", ["econ.agriculture-industry-link"], 2],
      ["econ.national-income-measurement", "Measuring national income: methods & problems", ["econ.national-income-accounting"], 2],
      ["econ.money-banking", "Money & banking", ["econ.national-income-measurement"], 2],
      ["econ.inflation-deflation", "Inflation & deflation", ["econ.money-banking"], 2],
      ["econ.financial-institutions", "Financial institutions & markets", ["econ.inflation-deflation"], 2],
      ["econ.central-bank", "Central bank & monetary policy", ["econ.financial-institutions"], 2],
    ],
  },
  {
    name: "Public Finance & Development",
    concepts: [
      ["econ.government-budget", "Government budget", ["econ.central-bank"], 2],
      ["econ.taxation", "Taxation: types, canons & incidence", ["econ.government-budget"], 2],
      ["econ.public-expenditure-debt", "Public expenditure & national debt", ["econ.taxation"], 2],
      ["econ.fiscal-policy", "Fiscal policy", ["econ.public-expenditure-debt"], 2],
      ["econ.economic-development", "Economic growth, development & planning", ["econ.fiscal-policy"], 2],
    ],
  },
  {
    name: "International Economics & Resources",
    concepts: [
      ["econ.international-trade", "International trade", ["econ.economic-development"], 2],
      ["econ.comparative-advantage", "Comparative advantage & terms of trade", ["econ.international-trade"], 2],
      ["econ.balance-of-payments", "Balance of payments", ["econ.comparative-advantage"], 2],
      ["econ.trade-controls", "Tariffs & trade controls", ["econ.balance-of-payments"], 2],
      ["econ.economic-integration-ecowas", "Economic integration & ECOWAS", ["econ.trade-controls"], 2],
      ["econ.international-organisations", "International economic organisations (OPEC, IMF, World Bank, AfDB)", ["econ.economic-integration-ecowas"], 2],
      ["econ.natural-resources", "Major natural resources & West African economies", ["econ.international-organisations"], 2],
      ["econ.petroleum-nigeria", "Petroleum & the Nigerian economy", ["econ.natural-resources"], 2],
    ],
  },
  {
    name: "WAEC Economics Theory & Data Response",
    exams: ["WAEC"],
    format: "theory",
    concepts: [
      ["econ.waec-data-response", "Theory: data-response technique (tables & graphs)", ["econ.petroleum-nigeria"], 2],
      ["econ.waec-essay-structure", "Theory: essay structure & marking points", ["econ.waec-data-response"], 2],
      ["econ.waec-nigeria-essays", "Theory: Nigerian economy essay topics", ["econ.waec-essay-structure"], 2],
      ["econ.waec-west-africa-essays", "Theory: West African institutions essay topics", ["econ.waec-nigeria-essays"], 2],
    ],
  },
];
