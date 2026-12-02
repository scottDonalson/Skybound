import { islandFromMaps } from '../islandMap';

/**
 * Island 1. The tutorial: build, merge, clear, deliver.
 *
 * Landing area bottom-left, Beacon top-right. Berries need Fertile Soil, and
 * all of it is behind Overgrowth to the east, so the first real choice is
 * whether to dig toward food or toward the Beacon.
 */
export const homestead = islandFromMaps({
  id: 'homestead',
  name: 'Homestead',
  ground: [
    'cCCCCoB',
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
  beaconStages: [
    { water: 60 },
    { water: 120, berries: 60 },
    { water: 200, berries: 150 },
  ],
  buildable: ['wispCollector', 'condenser', 'dwelling', 'skyGarden', 'warehouse'],
  start: {
    goods: { wisps: 60, water: 10 },
    buildings: [{ type: 'wispCollector', x: 1, y: 5, level: 1 }],
    crews: 1,
    baseWorkforce: 4,
  },
  baseCaps: { wisps: 300, water: 150, berries: 100, ore: 0, ingots: 0 },
  costScale: 1,
  timeScale: 1,
});
