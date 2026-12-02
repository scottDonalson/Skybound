import { islandFromMaps } from '../islandMap';

/**
 * Island 2. Teaches choosing between blockers.
 *
 * One Ore Vein sits under cheap cloud near the landing area. The rest are
 * behind Rockfall, which costs Ingots, so metal buys more metal. Fertile Soil
 * is behind Overgrowth on the opposite side. The frontier usually offers three
 * families at once, each paid for by a different chain.
 */
export const ironRidge = islandFromMaps({
  id: 'ironRidge',
  name: 'Iron Ridge',
  ground: [
    'BrrCcco',
    'rrCCcoo',
    'rCccccc',
    'rccc..c',
    'Ccc...c',
    'cccc..c',
    'occcccc',
  ],
  nodes: [
    '.vv...f',
    'v....ff',
    '.......',
    'v.v....',
    '.......',
    '.......',
    'f......',
  ],
  beaconStages: [
    { ingots: 40 },
    { ingots: 120, water: 100 },
    { ingots: 300, berries: 100 },
  ],
  buildable: ['wispCollector', 'condenser', 'dwelling', 'skyGarden', 'warehouse', 'oreCollector', 'smelter'],
  start: {
    goods: { wisps: 80, water: 20 },
    buildings: [{ type: 'wispCollector', x: 4, y: 4, level: 1 }],
    crews: 1,
    baseWorkforce: 4,
  },
  baseCaps: { wisps: 400, water: 200, berries: 150, ore: 150, ingots: 100 },
  costScale: 2,
  timeScale: 2,
});
