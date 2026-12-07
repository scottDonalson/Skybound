import { shapedIsland } from '../islandMap';

/**
 * Windrow Terraces. Three units west of home: the far edge of what a scout can reach.
 *
 * Stepped ground where Skygrain grows, and the only place it does. Grain and
 * Water make Flatbread, which Windwrights eat in place of Berries. Its
 * Keelstone is behind Stormwall, which costs Rigging and Sailcloth.
 */
export const windrowTerraces = shapedIsland(41, 0.18, {
  id: 'windrowTerraces',
  name: 'Windrow Terraces',
  wind: 'west',
  ground: [
    'sKsCCCC',
    'CsCCCCC',
    'CCCcCCc',
    'cCccccc',
    'cc...cc',
    'cc...co',
    'ccc.ccc',
  ],
  nodes: [
    '.......',
    '...t.t.',
    '.t.....',
    '.....t.',
    '.......',
    't.....f',
    '......t',
  ],
  keelStages: [
    { grain: 4000 },
    { bread: 5000, water: 5000 },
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
    driftwood: 600, water: 400, berries: 200, ore: 100, ingots: 150, cotton: 100,
    cloth: 150, tools: 80, resin: 100, lamps: 100, grain: 400, bread: 300,
  },
  costScale: 3,
  timeScale: 6,
});
