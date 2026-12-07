import { shapedIsland } from '../islandMap';

/**
 * Mist Meadow. Two units north of home.
 *
 * The only place Mistcotton grows, and so the source of all Sailcloth. It has
 * one tile of Fertile Soil: enough to feed a landing party, not a town. Its
 * Keelstone is behind Stormwall, which costs Rigging and Sailcloth, so rigging it
 * needs metal from Iron Ridge as well as its own cloth.
 */
export const mistMeadow = shapedIsland(23, 0.14, {
  id: 'mistMeadow',
  name: 'Mist Meadow',
  wind: 'south',
  ground: [
    'CCCsKsC',
    'CccssCC',
    'cccCccc',
    'occcccc',
    'cc...co',
    'cc...cc',
    'ccc.ccc',
  ],
  nodes: [
    '.......',
    '..m....',
    '.......',
    'm.....m',
    '......f',
    'm......',
    '......m',
  ],
  keelStages: [
    { cotton: 2000 },
    { cloth: 3000, water: 3000 },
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
    goods: {},
    buildings: [],
    crews: 1,
    baseWorkforce: 6,
  },
  baseCaps: { driftwood: 500, water: 250, berries: 200, ore: 100, ingots: 100, cotton: 250, cloth: 150, tools: 60, resin: 100, lamps: 60, grain: 100, bread: 100 },
  costScale: 2.5,
  timeScale: 6,
});
