import { shapedIsland } from '../islandMap';

/**
 * Home. Where every game starts, and the island you never leave.
 *
 * Good for people: room, Driftwood on every wind and five tiles of Fertile Soil. It has no Ore
 * Vein and no Mist Meadow, so it can feed Drifters and nothing more. Metal and
 * Sailcloth have to come from somewhere else.
 *
 * Landing area bottom-left, Keelstone top-right. All the soil is behind Overgrowth
 * to the east.
 *
 * Nine by nine since buildings came in sizes: a Skydock is two tiles by two.
 * The seven by seven it used to be sits unchanged one tile in from every edge
 * (HOME_GREW_BY), so a saved game from before can be carried over. The far
 * corner is Rockfall: land that only metal opens.
 */
export const HOME_GREW_BY = 1;

export const homestead = shapedIsland(3, 0.1, {
  id: 'homestead',
  name: 'Homestead',
  wind: 'west',
  ground: [
    'CCCCCrrCC',
    'CcCCCCoKr',
    'cccCCooCr',
    'ccccCCCCC',
    'cccccCoCC',
    '...cccooC',
    '....cccCC',
    '....ccccC',
    '....ccccc',
  ],
  nodes: [
    '.........',
    '.........',
    '.....ff..',
    '.........',
    '......f..',
    '......ff.',
    '.........',
    '.........',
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
    goods: { driftwood: 60, water: 10 },
    // At the west edge: a Drift Net works over the side.
    buildings: [{ type: 'driftNet', x: 0, y: 6, level: 1 }],
    crews: 1,
    baseWorkforce: 4,
  },
  baseCaps: { driftwood: 400, water: 200, berries: 150, ore: 100, ingots: 100, cotton: 100, cloth: 100, tools: 60, resin: 100, lamps: 60, grain: 100, bread: 100 },
  costScale: 1,
  timeScale: 1,
});
