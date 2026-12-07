import { shapedIsland } from '../islandMap';

/**
 * Another place to begin: a shelf of rock with ore in it.
 *
 * Metal from the start, so upgrades and everything framed in it come early and
 * without a ship. But it is small, and has less soil than Homestead: fewer
 * people can be fed here, so little tax is paid and the workshops are short of
 * hands. It stands in for Homestead (same id), so the rest of the world treats
 * it as home.
 */
export const ironShelf = shapedIsland(71, 0.12, {
  id: 'homestead',
  name: 'Iron Shelf',
  wind: 'south',
  ground: [
    'CCCrKrCC',
    'CcCCrCCr',
    'ccCCCCCC',
    'cccCCoCC',
    'ccccCCoC',
    '...cccCC',
    '....ccCC',
    '....cccC',
  ],
  nodes: [
    '........',
    '......v.',
    '........',
    '..f..f..',
    '.v....f.',
    '....f...',
    '......v.',
    '........',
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
    goods: { driftwood: 60, water: 10 },
    buildings: [{ type: 'driftNet', x: 0, y: 6, level: 1 }],
    crews: 1,
    baseWorkforce: 4,
  },
  baseCaps: { driftwood: 400, water: 200, berries: 150, ore: 100, ingots: 100, cotton: 100, cloth: 100, tools: 60, resin: 100, lamps: 60, grain: 100, bread: 100 },
  costScale: 1,
  timeScale: 1,
});
