import type { Goods, SprintStep, SprintTemplate } from '@skybound/sim';
import { islandFromMaps, type IslandSource } from './islandMap';

/**
 * Sprints: 24-hour runs on an island of their own. Adding one is a matter of
 * adding an entry here: an island, a twist, what the ship wants, and a track.
 *
 * The number given to `track` is par: roughly what the Sprint bot scores playing
 * the whole day without a break (`npm run balance:sprint`). On 2026-12-02,
 * once buildings had sizes, that was 539,000 for Gale Season, 1,550,000 for
 * Iron Rush and 258,000 for Loom Fair (a Loom is two tiles long now). The track is laid out as shares of par, so
 * someone who plays a few good sessions gets most of the way and only a
 * committed day finishes it.
 */

const DAY = 24 * 60 * 60;

/** Shares of par at which the track pays, and what each step pays. Never metal: see the milestone rewards. */
const STEPS: { share: number; renown?: number; goods?: Goods }[] = [
  { share: 0.01, goods: { driftwood: 150, water: 60 } },
  { share: 0.04, renown: 1 },
  { share: 0.1, goods: { driftwood: 300, berries: 100 } },
  { share: 0.2, renown: 1 },
  { share: 0.35, goods: { driftwood: 400, water: 200, berries: 150 } },
  { share: 0.5, renown: 2 },
  { share: 0.7, renown: 2 },
  { share: 1, renown: 4 },
];

function track(par: number): SprintStep[] {
  return STEPS.map(({ share, ...reward }) => ({ score: Math.max(10, Math.round((par * share) / 10) * 10), ...reward }));
}

const BUILDABLE = [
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
];

/** Everything a Sprint island shares. The Keelstone tile is where the ship is moored; it is never rigged. */
function island(source: Pick<IslandSource, 'id' | 'name' | 'ground' | 'nodes'>) {
  return islandFromMaps({
    ...source,
    keelStages: [{ water: 1_000_000 }],
    buildable: BUILDABLE,
    maxTier: 1,
    start: {
      goods: { driftwood: 80, water: 20 },
      // At the near edge, the one open tile on the coast: a Drift Net works over the side.
      buildings: [{ type: 'driftNet', x: 3, y: 6, level: 1 }],
      crews: 1,
      baseWorkforce: 4,
    },
    baseCaps: { driftwood: 600, water: 300, berries: 250, ore: 250, ingots: 250, cotton: 250, cloth: 250, tools: 120 },
    costScale: 1,
    timeScale: 1,
  });
}

export const sprints: SprintTemplate[] = [
  {
    id: 'gale-season',
    name: 'Gale Season',
    twist: 'The wind is up: Drift Nets catch twice as much. Soil is scarce and far apart, and the ship pays best for Berries.',
    island: island({
      id: 'sprint-gale',
      name: 'Galehead',
      ground: [
        'CCCCCCC',
        'CoCCCoC',
        'ccCcCcc',
        'cccKccc',
        'cc...cc',
        'oc...co',
        'ccc.ccc',
      ],
      nodes: [
        'v.....v',
        '.f...f.',
        '.......',
        '.......',
        '.......',
        'f.....f',
        '.......',
      ],
    }),
    output: { driftNet: 2 },
    weights: { berries: 6 },
    track: track(540000),
    durationSeconds: DAY,
  },
  {
    id: 'iron-rush',
    name: 'Iron Rush',
    twist: 'A seam has been struck: Ore Collectors dig twice as fast and Smelters run half as fast again. Almost nothing grows here.',
    island: island({
      id: 'sprint-iron',
      name: 'Seamhead',
      ground: [
        'rrCCCrr',
        'rCCcCCr',
        'CCcccCC',
        'cccKccc',
        'cc...cc',
        'cc...cc',
        'occ.cco',
      ],
      nodes: [
        'v.....v',
        '.v...v.',
        '..v.v..',
        '.......',
        '.......',
        '.......',
        'f.....f',
      ],
    }),
    output: { oreCollector: 2, smelter: 1.5 },
    weights: { ore: 1, ingots: 12, tools: 45 },
    track: track(1550000),
    durationSeconds: DAY,
  },
  {
    id: 'loom-fair',
    name: 'Loom Fair',
    twist: 'The meadows are in flower: Cotton Fields yield twice as much. Sailcloth is what the ship came for, and only Riggers can weave it.',
    island: island({
      id: 'sprint-loom',
      name: 'Fairmeadow',
      ground: [
        'CCsCsCC',
        'CCCCCCC',
        'cCCcCCc',
        'cccKccc',
        'cc...cc',
        'oc...co',
        'cco.occ',
      ],
      nodes: [
        '.m...m.',
        '...m...',
        'm.....m',
        '.......',
        '.......',
        'f.....f',
        '..f.f..',
      ],
    }),
    output: { cottonField: 2 },
    weights: { berries: 2, cloth: 16 },
    track: track(200000),
    durationSeconds: DAY,
  },
];

export function getSprint(id: string): SprintTemplate | undefined {
  return sprints.find(s => s.id === id);
}
