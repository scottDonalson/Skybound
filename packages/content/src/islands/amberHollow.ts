import { shapedIsland } from '../islandMap';

/**
 * Amber Hollow. Two units south of home.
 *
 * The only Amber Groves. Amber is tapped here and, with Ingots brought in,
 * made into Lanterns: the light Windwrights will not live without. One tile of
 * Fertile Soil. Its Keelstone is behind Rockfall, so it takes metal to reach.
 */
export const amberHollow = shapedIsland(37, 0.24, {
  id: 'amberHollow',
  name: 'Amber Hollow',
  wind: 'east',
  ground: [
    'CCrKrCC',
    'CCCrCCC',
    'cCCCCCc',
    'ccCcCcc',
    'cc...cc',
    'oc...co',
    'ccc.ccc',
  ],
  nodes: [
    '.......',
    '.a...a.',
    '.......',
    'a.....a',
    '.......',
    'f.....a',
    '.......',
  ],
  keelStages: [
    { resin: 3000 },
    { lamps: 600, water: 4000 },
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
  baseCaps: {
    driftwood: 500, water: 300, berries: 200, ore: 100, ingots: 150, cotton: 100,
    cloth: 150, tools: 60, resin: 300, lamps: 100, grain: 100, bread: 150,
  },
  costScale: 2.5,
  timeScale: 5,
});
