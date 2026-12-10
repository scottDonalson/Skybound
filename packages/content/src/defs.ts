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
    // Upgrading (merging two into one of the next level) makes more than the
    // pair did: 2.3 against 2.0, on one tile. It is paid for in goods
    // (upgradeCostByLevel) and in people: the upgraded building needs 5 workers
    // where the pair needed 4. So the choice is what to spend goods and
    // settlers on, not whether an upgrade is worth having.
    //
    // History: first merging was free and saved workers, and the bots showed it
    // was always right. Then it cost 15% of output, which fixed the numbers and
    // felt wrong to play: an upgrade that makes less is not an upgrade.
    outputByLevel: [1, 2.3, 5.3, 12.2],
    workforceByLevel: [2, 5, 12, 28],
    dwellingCapacityByLevel: [4, 9, 20, 44],
    upgradeCostByLevel: [1.5, 4, 10],
    // Driftwood only goes so far. The top two levels are framed in metal, which
    // home cannot make: it comes by ship, by trade, or with an island joined on.
    upgradeFittings: [{}, { ingots: 10 }, { ingots: 40 }],
    findShare: 0.4,
    richFindChance: 0.15,
    richFindFactor: 3,
    priceGrowth: 1.15,
    ringCostGrowth: 1.25,
    ringTimeGrowth: 1.5,
    cancelRefund: 0.5,
    demolishRefund: 0.5,
    tiers: [
      {
        id: 'drifters',
        name: 'Drifters',
        tax: 0.3,
        needs: [
          { good: 'water', perMinute: 2 },
          { good: 'berries', perMinute: 1 },
        ],
        promotionCost: {},
      },
      {
        id: 'riggers',
        name: 'Riggers',
        // Riggers come once there is somewhere to rig for: another island found.
        minFound: 2,
        tax: 1.5,
        needs: [
          { good: 'water', perMinute: 2 },
          { good: 'berries', perMinute: 1 },
          { good: 'cloth', perMinute: 1 },
        ],
        // No Sailcloth here: the first Loom needs Riggers to run it.
        promotionCost: { driftwood: 150, berries: 40, coin: 80 },
      },
      {
        // Shipbuilders and navigators. They will not live without lantern light,
        // and only settle on a home made of two islands or more: this is what
        // joining islands is for. A few make do on Berries; a real community of
        // them expects Flatbread as well.
        id: 'windwrights',
        // Windwrights come to people who know the sky: home and three more.
        minFound: 4,
        tax: 6,
        name: 'Windwrights',
        needs: [
          { good: 'water', perMinute: 2 },
          { good: 'berries', perMinute: 1 },
          { good: 'cloth', perMinute: 1 },
          { good: 'lamps', perMinute: 0.25 },
          { good: 'bread', perMinute: 1, from: 20 },
        ],
        promotionCost: { driftwood: 400, cloth: 60, tools: 20, coin: 880 },
        minLand: 90,
      },
    ],
    arrivalSeconds: 15,
    departureSeconds: 60,
    warehouseCapacity: 150,
    offlineCapSeconds: 8 * 60 * 60,

    adjacencyBonus: 0.1,
    adjacencyMax: 0.2,
    auraBonus: 0.1,
    // Two tiles is next door or one building between. Past that a tenth of output goes per tile.
    haul: { freeTiles: 2, lossPerTile: 0.1, maxLoss: 0.5 },
    // A new building costs a fifth of a coin a minute for each tile, and that goes up with the square of its level. Coin cannot hurry a crew; a Drift Crate can.
    // The purse holds 1,000 coin, and 3 more for every Drifter there is a roof for, 30 for every Rigger, 150 for every Windwright.
    coin: { upkeepPerTile: 0.2, upkeepPower: 2, purse: { base: 1000, perHead: [3, 30, 150] } },
    // Inside each workplace. A station is practised after half an hour, three hours and twelve.
    // Something breaks about every forty minutes of play and is mended in three if left alone.
    stations: {
      evenPoints: 4,
      levelSeconds: [1800, 10800, 43200],
      levelBonus: 0.06,
      wearSeconds: 2400,
      mendSeconds: 180,
      wearLoss: 0.5,
      findSeconds: 1200,
      findMinutes: 4,
    },
    advancedLevel: 3,
    tradeRateByLevel: [0.4, 0.5, 0.6, 0.7],

    crateIntervalSeconds: 90,
    crateMinutes: 0.3,
    crateMinimum: 5,
    // Given to a crew, a crate takes a fifth off the whole clear, and never less than 20 seconds.
    crateClearSeconds: 20,
    crateClearShare: 0.2,
  },

  // The first good is the base building material: Drift Crates fall back to it.
  // Driftwood is what the unfinished world is full of: timber and wreckage
  // carried round on the wind, caught with nets.
  goods: [
    { id: 'driftwood', name: 'Driftwood', value: 1 },
    { id: 'water', name: 'Water', value: 2 },
    { id: 'berries', name: 'Berries', value: 3 },
    { id: 'ore', name: 'Ore', value: 3 },
    { id: 'ingots', name: 'Ingots', value: 8 },
    { id: 'cotton', name: 'Mistcotton', value: 3 },
    { id: 'cloth', name: 'Sailcloth', value: 8 },
    { id: 'tools', name: 'Rigging', value: 24 },
    { id: 'resin', name: 'Amber', value: 4 },
    { id: 'lamps', name: 'Lanterns', value: 30 },
    { id: 'grain', name: 'Skygrain', value: 3 },
    { id: 'bread', name: 'Flatbread', value: 7 },
    // What people pay in tax. Kept last: the first good is the one crates fall back on.
    { id: 'coin', name: 'Coin', value: 4, money: true },
  ],

  // Sizes: most things stand on one tile. Stores and workshops are two tiles
  // long, and heavy industry and anything a ship ties up to is two by two.
  // Whatever needs its own kind of ground is one tile, because a node is.
  buildings: {
    driftNet: {
      id: 'driftNet',
      // It works over the side: only at the edge of the island.
      edge: true,
      name: 'Drift Net',
      kind: 'extractor',
      baseCost: { driftwood: 20 },
      produces: { good: 'driftwood', perMinute: 90 },
    },
    condenser: {
      id: 'condenser',
      name: 'Condenser',
      kind: 'processor',
      baseCost: { driftwood: 40 },
      consumes: [{ good: 'driftwood', perMinute: 36 }],
      produces: { good: 'water', perMinute: 18 },
      advanced: { inputFactor: 0.75 },
    },
    skyGarden: {
      id: 'skyGarden',
      name: 'Sky Garden',
      kind: 'extractor',
      baseCost: { driftwood: 60, water: 15 },
      requiresNode: 'fertileSoil',
      consumes: [{ good: 'water', perMinute: 6 }],
      produces: { good: 'berries', perMinute: 12 },
    },
    dwelling: {
      id: 'dwelling',
      name: 'Roost',
      kind: 'dwelling',
      baseCost: { driftwood: 50, water: 10 },
    },
    // Where a Roost stands matters. In open sky the wind is what limits a house:
    // Roosts in the lee of a Windbreak can be built bigger, and house a quarter
    // more. The lee is downwind only: three tiles wide and three deep. It takes
    // two workers, so a Windbreak upwind of one Roost is a loss and one upwind
    // of a block of them is a gain.
    windbreak: {
      id: 'windbreak',
      name: 'Windbreak',
      kind: 'service',
      baseCost: { driftwood: 120, water: 60, coin: 65 },
      serves: { reach: 3, housing: 0.25 },
    },
    warehouse: {
      id: 'warehouse',
      name: 'Hold',
      size: { w: 2, h: 1 },
      kind: 'warehouse',
      baseCost: { driftwood: 80, coin: 15 },
    },
    oreCollector: {
      id: 'oreCollector',
      name: 'Ore Collector',
      kind: 'extractor',
      baseCost: { driftwood: 80, coin: 15 },
      requiresNode: 'oreVein',
      produces: { good: 'ore', perMinute: 18 },
    },
    smelter: {
      id: 'smelter',
      name: 'Smelter',
      size: { w: 2, h: 2 },
      kind: 'processor',
      baseCost: { driftwood: 120, water: 20, coin: 35 },
      consumes: [{ good: 'ore', perMinute: 36 }],
      produces: { good: 'ingots', perMinute: 9 },
      advanced: { inputFactor: 0.75 },
    },
    cottonField: {
      id: 'cottonField',
      name: 'Cotton Field',
      kind: 'extractor',
      baseCost: { driftwood: 70, coin: 10 },
      requiresNode: 'mistMeadow',
      produces: { good: 'cotton', perMinute: 12 },
    },
    loom: {
      id: 'loom',
      name: 'Loom',
      size: { w: 2, h: 1 },
      kind: 'processor',
      baseCost: { driftwood: 140, water: 30, coin: 50 },
      workforceTier: 1,
      consumes: [{ good: 'cotton', perMinute: 24 }],
      produces: { good: 'cloth', perMinute: 6 },
      advanced: { inputFactor: 0.75 },
    },
    workshop: {
      id: 'workshop',
      name: 'Riggery',
      size: { w: 2, h: 1 },
      kind: 'processor',
      baseCost: { driftwood: 200, ingots: 30, coin: 160 },
      workforceTier: 1,
      consumes: [{ good: 'ingots', perMinute: 6 }],
      produces: { good: 'tools', perMinute: 2 },
      advanced: { outputFactor: 1.25 },
    },
    tradingPost: {
      id: 'tradingPost',
      name: 'Mooring',
      kind: 'tradingPost',
      baseCost: { driftwood: 200, cloth: 20, coin: 120 },
      workforceTier: 1,
    },
    observatory: {
      id: 'observatory',
      name: "Crow's Nest",
      kind: 'observatory',
      baseCost: { driftwood: 150, cloth: 15, coin: 80 },
      workforceTier: 1,
    },
    // Staffed by Drifters: it has to be buildable before there are any Riggers,
    // because Riggers need Sailcloth, and the Mistcotton is on another island.
    dock: {
      id: 'dock',
      // It works over the side: only at the edge of the island.
      edge: true,
      name: 'Skydock',
      size: { w: 2, h: 2 },
      kind: 'dock',
      baseCost: { driftwood: 150, water: 40, coin: 60 },
    },
    resinTap: {
      id: 'resinTap',
      name: 'Amber Tap',
      kind: 'extractor',
      baseCost: { driftwood: 90, coin: 15 },
      requiresNode: 'amberGrove',
      produces: { good: 'resin', perMinute: 12 },
    },
    lampworks: {
      id: 'lampworks',
      name: 'Lampworks',
      size: { w: 2, h: 1 },
      kind: 'processor',
      baseCost: { driftwood: 220, ingots: 40, coin: 220 },
      workforceTier: 1,
      consumes: [
        { good: 'resin', perMinute: 12 },
        { good: 'ingots', perMinute: 3 },
      ],
      produces: { good: 'lamps', perMinute: 3 },
      advanced: { outputFactor: 1.25 },
    },
    grainTerrace: {
      id: 'grainTerrace',
      name: 'Grain Terrace',
      kind: 'extractor',
      baseCost: { driftwood: 100, water: 30, coin: 35 },
      requiresNode: 'terrace',
      consumes: [{ good: 'water', perMinute: 6 }],
      produces: { good: 'grain', perMinute: 12 },
    },
    bakehouse: {
      id: 'bakehouse',
      name: 'Bakehouse',
      size: { w: 2, h: 1 },
      kind: 'processor',
      baseCost: { driftwood: 160, ingots: 20, coin: 100 },
      consumes: [
        { good: 'grain', perMinute: 24 },
        { good: 'water', perMinute: 6 },
      ],
      produces: { good: 'bread', perMinute: 8 },
      advanced: { inputFactor: 0.75 },
    },
    // Windwrights work here. The best one anywhere improves every ship.
    shipyard: {
      id: 'shipyard',
      name: 'Shipyard',
      size: { w: 2, h: 2 },
      kind: 'shipyard',
      baseCost: { driftwood: 400, tools: 40, lamps: 20, coin: 1520 },
      workforceTier: 2,
    },
  },

  blockers: {
    cloudbank: {
      id: 'cloudbank',
      name: 'Cloudbank',
      family: 'cloudbank',
      baseCost: { driftwood: 25 },
      baseSeconds: 10,
    },
    thickCloudbank: {
      id: 'thickCloudbank',
      name: 'Thick Cloudbank',
      family: 'cloudbank',
      baseCost: { driftwood: 40, water: 10 },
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
    stormwall: {
      id: 'stormwall',
      name: 'Stormwall',
      family: 'stormwall',
      baseCost: { tools: 3, cloth: 6 },
      baseSeconds: 90,
    },
  },
};
