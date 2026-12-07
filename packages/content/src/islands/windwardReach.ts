import { shapedIsland } from '../islandMap';

/**
 * Another place to begin: a long reach of land with a Skydock already on it
 * and a ship tied up.
 *
 * The sky is open from the first minute. But a good part of the square is
 * open air, the land that is left is thin and awkward to build on, and the
 * soil is scattered: what this home lacks has to come by ship. It stands
 * in for Homestead (same id), so the rest of the world treats it as home.
 */
export const windwardReach = shapedIsland(83, 0.22, {
  id: 'homestead',
  name: 'Windward Reach',
  wind: 'east',
  ground: [
    'CCCCCKCCC',
    'CCcCCCCCC',
    'CccCCCCoC',
    'ccccCCCCC',
    'ccc.cCoCC',
    '.....ccCC',
    '.....ccoC',
    '.....cccC',
    '....ccccC',
  ],
  nodes: [
    '.........',
    '.........',
    '.......f.',
    '...f.....',
    '......f..',
    '.....f...',
    '.........',
    '......f..',
    '.........',
  ],
  keelStages: [
    { water: 400 },
    { water: 1200, berries: 800 },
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
    goods: { driftwood: 120, water: 40, berries: 20 },
    buildings: [
      { type: 'driftNet', x: 0, y: 8, level: 1 },
      { type: 'dock', x: 0, y: 5, level: 1 },
    ],
    crews: 1,
    // Two more than other homes: the Skydock it begins with needs a crew of its own.
    baseWorkforce: 6,
  },
  baseCaps: { driftwood: 400, water: 200, berries: 150, ore: 100, ingots: 100, cotton: 100, cloth: 100, tools: 60, resin: 100, lamps: 60, grain: 100, bread: 100 },
  costScale: 1,
  timeScale: 1,
});
