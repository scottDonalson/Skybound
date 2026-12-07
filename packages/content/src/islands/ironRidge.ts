import { shapedIsland } from '../islandMap';

/**
 * Iron Ridge. One unit east of home.
 *
 * The only Ore Veins in reach. One sits under cheap cloud near the landing
 * area; the rest are behind Rockfall, which costs Ingots, so metal buys more
 * metal. There is a single tile of Fertile Soil: a mining camp can feed itself,
 * a mining town has to be supplied by ship.
 */
export const ironRidge = shapedIsland(11, 0.2, {
  id: 'ironRidge',
  name: 'Iron Ridge',
  wind: 'north',
  ground: [
    'KrrCcco',
    'rrCCcoo',
    'rCccccc',
    'rccc..c',
    'Ccc...c',
    'cccc..c',
    'occcccc',
  ],
  nodes: [
    '.vv....',
    'v......',
    '.......',
    'v.v....',
    '.......',
    '.......',
    'f......',
  ],
  keelStages: [
    { ingots: 3000 },
    { ingots: 15000, water: 6000 },
  ],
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
  start: {
    // Stock comes from the landing kit.
    goods: {},
    buildings: [],
    crews: 1,
    // The landing party. They need no housing and no supplies.
    baseWorkforce: 6,
  },
  baseCaps: { driftwood: 400, water: 200, berries: 150, ore: 200, ingots: 150, cotton: 100, cloth: 100, tools: 60, resin: 100, lamps: 60, grain: 100, bread: 100 },
  costScale: 2,
  timeScale: 4,
});
