import type { GameDefs } from '@skybound/sim';

/**
 * Rules and tables shared by every island.
 *
 * Every number here is a starting value for tuning (docs/02-strategy-and-balance.md).
 * Change them here, then run `npm run balance` to see what the bots make of it.
 */
export const defs: GameDefs = {
  rules: {
    maxLevel: 4,
    // Two level 1 buildings make 2.0 on two tiles with 4 workers. One level 2
    // makes 1.7 on one tile and still needs 4. Merging costs output and buys
    // space, nothing else. (With fewer workers per level, the bots showed
    // merging at every chance was simply the best strategy.)
    outputByLevel: [1, 1.7, 2.9, 5],
    workforceByLevel: [2, 4, 8, 16],
    dwellingCapacityByLevel: [4, 7, 12, 20],
    priceGrowth: 1.15,
    ringCostGrowth: 1.25,
    ringTimeGrowth: 1.3,
    cancelRefund: 0.5,
    settlerNeeds: [
      { good: 'water', perMinute: 2 },
      { good: 'berries', perMinute: 1 },
    ],
    arrivalSeconds: 15,
    departureSeconds: 60,
    warehouseCapacity: 150,
    offlineCapSeconds: 8 * 60 * 60,
  },

  goods: [
    { id: 'wisps', name: 'Wisps' },
    { id: 'water', name: 'Water' },
    { id: 'berries', name: 'Berries' },
    { id: 'ore', name: 'Ore' },
    { id: 'ingots', name: 'Ingots' },
  ],

  buildings: {
    wispCollector: {
      id: 'wispCollector',
      name: 'Wisp Collector',
      kind: 'extractor',
      baseCost: { wisps: 20 },
      produces: { good: 'wisps', perMinute: 90 },
    },
    condenser: {
      id: 'condenser',
      name: 'Condenser',
      kind: 'processor',
      baseCost: { wisps: 40 },
      consumes: [{ good: 'wisps', perMinute: 36 }],
      produces: { good: 'water', perMinute: 18 },
    },
    skyGarden: {
      id: 'skyGarden',
      name: 'Sky Garden',
      kind: 'extractor',
      baseCost: { wisps: 60, water: 15 },
      requiresNode: 'fertileSoil',
      consumes: [{ good: 'water', perMinute: 6 }],
      produces: { good: 'berries', perMinute: 12 },
    },
    dwelling: {
      id: 'dwelling',
      name: 'Dwelling',
      kind: 'dwelling',
      baseCost: { wisps: 50, water: 10 },
    },
    warehouse: {
      id: 'warehouse',
      name: 'Warehouse',
      kind: 'warehouse',
      baseCost: { wisps: 80 },
    },
    oreCollector: {
      id: 'oreCollector',
      name: 'Ore Collector',
      kind: 'extractor',
      baseCost: { wisps: 80 },
      requiresNode: 'oreVein',
      produces: { good: 'ore', perMinute: 18 },
    },
    smelter: {
      id: 'smelter',
      name: 'Smelter',
      kind: 'processor',
      baseCost: { wisps: 120, water: 20 },
      consumes: [{ good: 'ore', perMinute: 18 }],
      produces: { good: 'ingots', perMinute: 9 },
    },
  },

  blockers: {
    cloudbank: {
      id: 'cloudbank',
      name: 'Cloudbank',
      family: 'cloudbank',
      baseCost: { wisps: 25 },
      baseSeconds: 10,
    },
    thickCloudbank: {
      id: 'thickCloudbank',
      name: 'Thick Cloudbank',
      family: 'cloudbank',
      baseCost: { wisps: 40, water: 10 },
      baseSeconds: 30,
    },
    overgrowth: {
      id: 'overgrowth',
      name: 'Overgrowth',
      family: 'overgrowth',
      baseCost: { water: 25 },
      baseSeconds: 40,
    },
    rockfall: {
      id: 'rockfall',
      name: 'Rockfall',
      family: 'rockfall',
      baseCost: { ingots: 8 },
      baseSeconds: 60,
    },
  },
};
