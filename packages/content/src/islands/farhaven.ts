import { shapedIsland } from '../islandMap';

/**
 * Farhaven. Four units north, past anything an ordinary scout can reach: it
 * takes a Shipyard to find it, so it takes Windwrights.
 *
 * The biggest island in the sky, with some of every kind of ground. Almost all
 * of it is under the heaviest blockers there are. It is what Windwrights are
 * for: the long project after everything nearer has been brought home.
 */
export const farhaven = shapedIsland(59, 0.22, {
  id: 'farhaven',
  name: 'Farhaven',
  wind: 'north',
  ground: [
    'ssrKrssCC',
    'sCCrCCCCC',
    'CCCCCCCCs',
    'rCCcCcCCr',
    'CCc...cCC',
    'CCc...cCC',
    'oCcc.ccCo',
    'CCCcccCCC',
    'CCoCCCoCC',
  ],
  nodes: [
    '.v.....m.',
    '....a....',
    '.t.....t.',
    '.........',
    'v.......m',
    '.........',
    'f...f...f',
    '..a...a..',
    '.t..v..m.',
  ],
  keelStages: [
    { lamps: 1500, bread: 3000 },
    { lamps: 4000, tools: 4000, bread: 8000 },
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
    crews: 2,
    baseWorkforce: 8,
  },
  baseCaps: {
    driftwood: 800, water: 500, berries: 300, ore: 200, ingots: 200, cotton: 200,
    cloth: 200, tools: 150, resin: 200, lamps: 150, grain: 200, bread: 300,
  },
  costScale: 4,
  timeScale: 10,
});
