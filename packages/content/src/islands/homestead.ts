import { islandFromMaps } from '../islandMap';

/**
 * Home. Where every game starts, and the island you never leave.
 *
 * Good for people: room, Driftwood on every wind and five tiles of Fertile Soil. It has no Ore
 * Vein and no Mist Meadow, so it can feed Drifters and nothing more. Metal and
 * Sailcloth have to come from somewhere else.
 *
 * Landing area bottom-left, Keelstone top-right. All the soil is behind Overgrowth
 * to the east.
 */
export const homestead = islandFromMaps({
  id: 'homestead',
  name: 'Homestead',
  ground: [
    'cCCCCoK',
    'ccCCooC',
    'cccCCCC',
    'ccccCoC',
    '..cccoo',
    '...cccC',
    '...cccc',
  ],
  nodes: [
    '.......',
    '....ff.',
    '.......',
    '.....f.',
    '.....ff',
    '.......',
    '.......',
  ],
  keelStages: [
    { water: 400 },
    { water: 1200, berries: 800 },
  ],
  buildable: [
    'driftNet',
    'condenser',
    'dwelling',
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
    buildings: [{ type: 'driftNet', x: 1, y: 5, level: 1 }],
    crews: 1,
    baseWorkforce: 4,
  },
  baseCaps: { driftwood: 400, water: 200, berries: 150, ore: 100, ingots: 100, cotton: 100, cloth: 100, tools: 60, resin: 100, lamps: 60, grain: 100, bread: 100 },
  costScale: 1,
  timeScale: 1,
});
