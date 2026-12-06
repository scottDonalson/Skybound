import type { WorldDef } from '@skybound/sim';
import { defs } from './defs';
import { homestead } from './islands/homestead';
import { ironShelf } from './islands/ironShelf';
import { windwardReach } from './islands/windwardReach';
import { ironRidge } from './islands/ironRidge';
import { amberHollow } from './islands/amberHollow';
import { farhaven } from './islands/farhaven';
import { mistMeadow } from './islands/mistMeadow';
import { windrowTerraces } from './islands/windrowTerraces';

/**
 * The sky: your home island, what else is out there, and what ships cost.
 *
 * Every number is a starting value. Nothing here has been balance-tested yet:
 * the bots only know how to play one island at a time.
 */
export const world: WorldDef = {
  defs,
  home: homestead,
  sectors: ['north', 'east', 'south', 'west'],
  sky: [
    {
      // Close, and the only ore. Almost no soil: it has to be fed from home.
      island: ironRidge,
      sector: 'east',
      distance: 1,
      landingKit: { driftwood: 350, water: 170, berries: 120 },
      // Rigged with its own metal.
      sailCost: { driftwood: 400, ingots: 150 },
    },
    {
      // Further out. The only Mist Meadow, so the only Mistcotton, so the only
      // Sailcloth: what Riggers need and home cannot grow.
      island: mistMeadow,
      sector: 'north',
      distance: 2,
      // The kit needs metal: Iron Ridge has to be working before Mist Meadow can be taken.
      landingKit: { driftwood: 600, water: 250, berries: 200, ingots: 300 },
      // Rigged with its own cloth.
      sailCost: { driftwood: 500, cloth: 150 },
    },
    {
      // The only Amber, so the only Lanterns. Its kit needs Sailcloth.
      island: amberHollow,
      sector: 'south',
      distance: 2,
      landingKit: { driftwood: 600, water: 250, berries: 200, cloth: 90 },
      sailCost: { driftwood: 450, resin: 250 },
    },
    {
      // As far as a scout can go. The only Skygrain, so the only Flatbread.
      island: windrowTerraces,
      sector: 'west',
      distance: 3,
      landingKit: { driftwood: 700, water: 300, berries: 250, cloth: 90, tools: 40 },
      sailCost: { driftwood: 500, bread: 250 },
    },
    {
      // Beyond ordinary scouting: only found once a Shipyard is working.
      island: farhaven,
      sector: 'north',
      distance: 4,
      landingKit: { driftwood: 1500, water: 600, berries: 400, tools: 150, lamps: 100, bread: 200 },
      sailCost: { driftwood: 700, lamps: 140, tools: 140 },
    },
  ],
  rules: {
    // Seasons. Eight hours each, so the sky is different at each visit and a year is a day and a
    // third: the same hour of the day does not keep the same season. Every season adds a quarter to
    // some goods and takes a quarter from others; over a year each raw good has its turn both ways.
    // Home begins in the north, in spring, when water is easy.
    seasons: {
      seconds: 8 * 3600,
      list: [
        { id: 'spring', name: 'The Rains', output: { water: 1.25, cotton: 1.25, resin: 1.25, ore: 0.75 } },
        { id: 'summer', name: 'High Sun', output: { berries: 1.25, grain: 1.25, water: 0.75 } },
        { id: 'autumn', name: 'The Gales', output: { driftwood: 1.25, ore: 1.25, berries: 0.75 } },
        {
          id: 'winter',
          name: 'The Stillness',
          output: { ingots: 1.25, cloth: 1.25, tools: 1.25, lamps: 1.25, bread: 1.25, driftwood: 0.75, cotton: 0.75, grain: 0.75 },
        },
      ],
      voyageCost: { coin: 150, driftwood: 200 },
      voyageSeconds: 3600,
      sails: [
        { cost: { coin: 300, cloth: 40 }, time: 0.7 },
        { cost: { coin: 900, cloth: 120, tools: 30 }, time: 0.7 },
        { cost: { coin: 2500, cloth: 300, tools: 100 }, time: 0.7 },
      ],
    },
    travelSeconds: 450,
    unriggedFactor: 2,
    // Basic goods only, so a first ship can be afforded from home alone, by
    // going without everything else for a while.
    shipCost: { driftwood: 350, water: 150, berries: 100, coin: 510 },
    shipPriceGrowth: 1.6,
    // The first ship is driftwood and stores. A second needs metal, so it waits
    // for Iron Ridge. After that they need Sailcloth, and then Rigging.
    shipFittings: [{}, { ingots: 40 }, { ingots: 60, cloth: 40 }, { ingots: 80, cloth: 60, tools: 30 }],
    shipCapacity: 120,
    scoutSupplies: { water: 60, berries: 40 },
    maxScoutRange: 3,
    loadRetrySeconds: 30,
    shipBuildSeconds: 3600,
    shipyardCapacity: [1.5, 2, 2.5, 3],
    shipyardTime: [0.85, 0.7, 0.6, 0.5],
    shipyardRange: [1, 1, 1, 1],
    // A passing ship every three hours, waiting eight (as long as islands work
    // unattended), two at most. So someone who opens the game twice a day
    // always finds two waiting.
    traderIntervalSeconds: 3 * 60 * 60,
    traderStaySeconds: 8 * 60 * 60,
    traderMax: 2,
    traderMinutes: 40,
    traderMinimum: 40,
    traderProfit: 1.5,
    // An island is slow: eight hours for each unit of distance.
    sailSeconds: 8 * 60 * 60,
    // Renown is the long game: earned a little at a time, spent on things that last.
    renownPerDeal: 1,
    renownPerJoin: 3,
    perks: [
      { id: 'hands', name: 'More hands', kind: 'crew', costs: [3, 8, 15, 25], values: [1, 2, 3, 4] },
      { id: 'holds', name: 'Deeper holds', kind: 'shipCapacity', costs: [2, 5, 9, 14], values: [1.25, 1.5, 1.75, 2] },
      { id: 'sails', name: 'Trimmed sails', kind: 'shipTime', costs: [2, 5, 9, 14], values: [0.9, 0.8, 0.7, 0.6] },
      { id: 'name', name: 'A good name', kind: 'traderProfit', costs: [2, 4, 7, 11], values: [0.15, 0.3, 0.45, 0.6] },
      { id: 'roads', name: 'A busy road', kind: 'traderMax', costs: [6, 14], values: [1, 2] },
    ],
  },
  // Past the charted islands the sky does not end. Each island found out there
  // is further, more heavily blocked and asks more of its Keelstone than the last.
  endless: {
    gridSize: 7,
    baseDistance: 4,
    islandsPerDistance: 2,
    blockers: {
      near: ['cloudbank', 'thickCloudbank'],
      mid: ['thickCloudbank', 'overgrowth', 'rockfall'],
      far: ['rockfall', 'stormwall'],
    },
    buildable: [
      'driftNet',
      'condenser',
      'dwelling',
      'windbreak',
      'skyGarden',
      'warehouse',
      'oreCollector',
      'smelter',
      'cottonField',
      'loom',
      'workshop',
      'tradingPost',
      'observatory',
      'dock',
      'resinTap',
      'lampworks',
      'grainTerrace',
      'bakehouse',
      'shipyard',
    ],
    maxTier: 2,
    baseCaps: {
      driftwood: 800, water: 500, berries: 300, ore: 300, ingots: 300, cotton: 300,
      cloth: 300, tools: 200, resin: 300, lamps: 200, grain: 300, bread: 300,
    },
    crews: 1,
    baseWorkforce: 6,
    costScale: 3.5,
    costScaleStep: 0.5,
    timeScale: 8,
    timeScaleStep: 1,
    kit: { driftwood: 900, water: 400, berries: 300, tools: 60, lamps: 40 },
    kitStep: { driftwood: 100, water: 50, berries: 50, tools: 10, lamps: 10 },
    sail: { driftwood: 600 },
    sailYield: 250,
    keelAmount: 4000,
    keelGrowth: 1.25,
    mainNodes: 5,
    sideNodes: 2,
    names: {
      oreVein: ['Slate', 'Iron', 'Copper'],
      mistMeadow: ['Pale', 'Mist', 'Haze'],
      amberGrove: ['Amber', 'Honey', 'Gold'],
      terrace: ['Windrow', 'Stepped', 'Harvest'],
    },
    places: ['Reach', 'Spur', 'Shelf', 'Rise', 'Crown', 'Hollow', 'Step', 'Drift', 'Ledge', 'Holm'],
  },
  // The opening, one small thing at a time. Each pays roughly what the next
  // one costs, so following them keeps a new player moving. Never metal.
  challenges: [
    { id: 'first-roost', goal: { kind: 'build', building: 'dwelling', count: 1 }, reward: { driftwood: 40, coin: 20 } },
    { id: 'first-condenser', goal: { kind: 'build', building: 'condenser', count: 1 }, reward: { driftwood: 50, water: 20, coin: 20 } },
    { id: 'drifters-8', goal: { kind: 'people', tier: 0, count: 8 }, reward: { driftwood: 60, water: 30, coin: 30 } },
    { id: 'first-garden', goal: { kind: 'build', building: 'skyGarden', count: 1 }, reward: { berries: 40, coin: 30 } },
    { id: 'roosts-3', goal: { kind: 'build', building: 'dwelling', count: 3 }, reward: { driftwood: 80, coin: 40 } },
    { id: 'level-2', goal: { kind: 'level', level: 2 }, reward: { driftwood: 100, water: 40, coin: 50 } },
    { id: 'drifters-25', goal: { kind: 'people', tier: 0, count: 25 }, reward: { water: 80, berries: 50, coin: 60 } },
    { id: 'first-hold', goal: { kind: 'build', building: 'warehouse', count: 1 }, reward: { driftwood: 150, coin: 60 } },
    { id: 'first-windbreak', goal: { kind: 'build', building: 'windbreak', count: 1 }, reward: { driftwood: 120, water: 60, coin: 80 } },
    { id: 'drifters-50', goal: { kind: 'people', tier: 0, count: 50 }, reward: { driftwood: 200, berries: 80, coin: 100 } },
    { id: 'first-dock', goal: { kind: 'build', building: 'dock', count: 1 }, reward: { driftwood: 200, water: 80, coin: 120 } },
    { id: 'first-ship', goal: { kind: 'ships', count: 1 }, reward: { water: 100, berries: 80, coin: 150 } },
    { id: 'second-island', goal: { kind: 'islands', count: 2 }, reward: { driftwood: 300, water: 100, berries: 100, coin: 200 } },
    { id: 'home-keel', goal: { kind: 'keel' }, reward: { driftwood: 300, berries: 150, coin: 200 } },
    { id: 'riggers-4', goal: { kind: 'people', tier: 1, count: 4 }, reward: { cloth: 40, coin: 250 } },
    // From here the challenges are about the sky: finding it, holding it, bringing it home.
    { id: 'found-3', goal: { kind: 'found', count: 3 }, reward: { driftwood: 300, coin: 300 } },
    { id: 'islands-3', goal: { kind: 'islands', count: 3 }, reward: { water: 200, berries: 150, coin: 400 } },
    { id: 'found-4', goal: { kind: 'found', count: 4 }, reward: { driftwood: 400, coin: 500 } },
    { id: 'joined-1', goal: { kind: 'joined', count: 1 }, reward: { driftwood: 500, coin: 700 } },
    { id: 'windwrights-4', goal: { kind: 'people', tier: 2, count: 4 }, reward: { coin: 1000 } },
    { id: 'found-6', goal: { kind: 'found', count: 6 }, reward: { coin: 1200 } },
    { id: 'joined-2', goal: { kind: 'joined', count: 2 }, reward: { coin: 1500 } },
  ],
  milestones: [
    { id: 'drifters-10', tier: 0, count: 10, reward: { goods: { driftwood: 150, water: 60 } } },
    { id: 'drifters-30', tier: 0, count: 30, reward: { crews: 1 } },
    // Never metal: a reward must not hand over what home cannot make, or there is no reason to leave.
    { id: 'drifters-100', tier: 0, count: 100, reward: { goods: { driftwood: 300, berries: 100 } } },
    { id: 'riggers-4', tier: 1, count: 4, reward: { goods: { cloth: 60 } } },
    { id: 'riggers-12', tier: 1, count: 12, reward: { crews: 1 } },
    { id: 'riggers-30', tier: 1, count: 30, reward: { goods: { tools: 40 } } },
    { id: 'windwrights-4', tier: 2, count: 4, reward: { goods: { lamps: 40 } } },
    { id: 'windwrights-12', tier: 2, count: 12, reward: { crews: 1 } },
    { id: 'windwrights-30', tier: 2, count: 30, reward: { goods: { lamps: 80, tools: 60 } } },
  ],
};

/**
 * Where a game can begin. Each is a different home, good at one thing and
 * poor at another; everything else about the world is the same. The first is
 * the one every game began on before there was a choice.
 */
export interface StartDef {
  id: string;
  name: string;
  /** One line on what it is. */
  blurb: string;
  good: string;
  hard: string;
  world: WorldDef;
}

export const starts: StartDef[] = [
  {
    id: 'meadow',
    name: 'Homestead',
    blurb: 'A broad meadow with plenty of soil.',
    good: 'The most land. People are easy to feed, so there are many of them and they pay well.',
    hard: 'No ore. Metal has to come by ship, so upgrades wait.',
    world,
  },
  {
    id: 'shelf',
    name: 'Iron Shelf',
    blurb: 'A shelf of rock with ore in it.',
    good: 'Ore at home. Metal and the best upgrades come early, without a ship.',
    hard: 'Small, with less soil: fewer people, less tax, and never enough hands.',
    world: { ...world, home: ironShelf },
  },
  {
    id: 'reach',
    name: 'Windward Reach',
    blurb: 'A long reach of land with a Skydock and a ship.',
    good: 'A Skydock and a ship from the first minute. The sky is open at once.',
    hard: 'Thin, awkward land. What it lacks must be shipped in.',
    // It begins in the south, in the gales: from the north, in the rains, the bots could not bring an island home.
    world: { ...world, home: windwardReach, startShips: 1, startSector: 'south' },
  },
];

/** The world as it is for a game that began at `start`. Unknown or missing: the first. */
export function worldFor(start: string | null | undefined): WorldDef {
  return (starts.find(s => s.id === start) ?? starts[0]!).world;
}
