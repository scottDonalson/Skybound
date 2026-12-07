/**
 * The endless sky: islands past the charted ones, made up as they are found.
 *
 * Once every charted island has been found, a scout sent to the limit of its
 * reach always finds another. Each is generated from the world's seed and how
 * many came before it, so the same world always holds the same islands, and an
 * island can be rebuilt from nothing but its id.
 *
 * Every one is further out, more heavily blocked and asks more of its
 * Keelstone than the last. There is no last one.
 */

import { shaped } from './shape';
import { nextFloat, seedRng } from './rng';
import { powInt } from './rules';
import { NODE_KINDS, type Goods, type IslandDef, type IslandTileDef, type NodeKind } from './types';
import type { SkyIslandDef, WorldDef } from './world';

export interface EndlessDef {
  gridSize: number;
  /** How far out the first one lies, and how many islands pass before the next is a unit further. */
  baseDistance: number;
  islandsPerDistance: number;
  /** Blocker ids to draw from, by how deep into the island a tile is. */
  blockers: { near: string[]; mid: string[]; far: string[] };
  buildable: string[];
  maxTier: number;
  baseCaps: Goods;
  crews: number;
  baseWorkforce: number;
  /** Scales for the first island, and how much each later one adds. */
  costScale: number;
  costScaleStep: number;
  timeScale: number;
  timeScaleStep: number;
  /** Landing kit for the first, and what each later one adds. */
  kit: Goods;
  kitStep: Goods;
  /** Sail cost, on top of some of what the island itself yields. */
  sail: Goods;
  sailYield: number;
  /** What the first Keelstone asks for of the island's own good, and the factor each later one multiplies it by. */
  keelAmount: number;
  keelGrowth: number;
  /** Tiles of the island's main ground and of its second. */
  mainNodes: number;
  sideNodes: number;
  /** Words for names: one by the main ground, then a place. */
  names: Partial<Record<NodeKind, string[]>>;
  places: string[];
}

const PREFIX = 'far';

export function endlessId(seed: number, index: number, sector: string): string {
  return `${PREFIX}:${seed}:${index}:${sector}`;
}

export function parseEndless(id: string): { seed: number; index: number; sector: string } | null {
  const parts = id.split(':');
  if (parts.length !== 4 || parts[0] !== PREFIX) return null;
  const seed = Number(parts[1]);
  const index = Number(parts[2]);
  if (!Number.isInteger(seed) || !Number.isInteger(index) || index < 0) return null;
  return { seed, index, sector: parts[3]! };
}

const cache = new WeakMap<WorldDef, Map<string, SkyIslandDef>>();

/** The island an endless id stands for, or undefined if it is not one. */
export function endlessSky(def: WorldDef, id: string): SkyIslandDef | undefined {
  const rules = def.endless;
  if (!rules) return undefined;
  let made = cache.get(def);
  if (!made) cache.set(def, (made = new Map()));
  const known = made.get(id);
  if (known) return known;
  const parsed = parseEndless(id);
  if (!parsed) return undefined;
  const sky = generate(def, rules, id, parsed.seed, parsed.index, parsed.sector);
  made.set(id, sky);
  return sky;
}

function scaled(base: Goods, step: Goods, index: number): Goods {
  const out: Record<string, number> = { ...base };
  for (const good in step) out[good] = (out[good] ?? 0) + (step[good] ?? 0) * index;
  return out;
}

function generate(def: WorldDef, rules: EndlessDef, id: string, seed: number, index: number, sector: string): SkyIslandDef {
  const size = rules.gridSize;
  let state = seedRng(Math.imul(seed, 31) + Math.imul(index + 1, 7919) + 13);
  const roll = (): number => {
    const next = nextFloat(state);
    state = next.state;
    return next.value;
  };
  const pick = <T>(list: readonly T[]): T => list[Math.floor(roll() * list.length)] ?? list[0]!;

  // A landing area at the near edge, the Keelstone somewhere along the far one.
  const mid = Math.floor(size / 2);
  const open = new Set<number>();
  for (let y = size - 3; y <= size - 2; y++) for (let x = mid - 1; x <= mid + 1; x++) open.add(y * size + x);
  open.add((size - 1) * size + mid);
  const keel = { x: 1 + Math.floor(roll() * (size - 2)), y: 0 };
  const keelTile = keel.y * size + keel.x;

  const depth = (tile: number): number => {
    const x = tile % size;
    const y = (tile - x) / size;
    let best = Infinity;
    for (const o of open) {
      const d = Math.abs((o % size) - x) + Math.abs(Math.floor(o / size) - y);
      if (d < best) best = d;
    }
    return best;
  };

  const tiles: IslandTileDef[] = [];
  const buried: number[] = [];
  for (let i = 0; i < size * size; i++) {
    if (open.has(i) || i === keelTile) {
      tiles.push({});
      continue;
    }
    const d = depth(i);
    const nearKeel = Math.abs((i % size) - keel.x) + Math.abs(Math.floor(i / size) - keel.y) === 1;
    const list = nearKeel || d > 4 ? rules.blockers.far : d > 2 ? rules.blockers.mid : rules.blockers.near;
    tiles.push({ blocker: pick(list) });
    buried.push(i);
  }

  // Ground: mostly one kind, a little of a second, and a single tile of soil.
  const special = NODE_KINDS.filter(kind => kind !== 'fertileSoil' && (rules.names[kind]?.length ?? 0) > 0);
  const main = pick(special);
  const side = pick(special.filter(kind => kind !== main));
  const spots = buried.slice();
  const take = (): number | undefined => (spots.length > 0 ? spots.splice(Math.floor(roll() * spots.length), 1)[0] : undefined);
  const place = (kind: NodeKind, count: number) => {
    for (let i = 0; i < count; i++) {
      const tile = take();
      if (tile !== undefined) tiles[tile] = { ...tiles[tile], node: kind };
    }
  };
  place(main, rules.mainNodes);
  if (side) place(side, rules.sideNodes);
  place('fertileSoil', 1);

  // What the island yields: the raw good of its main ground, and what that is made into.
  const makers = rules.buildable.map(b => def.defs.buildings[b]).filter(b => b !== undefined);
  const raw = makers.find(b => b.requiresNode === main)?.produces?.good;
  const made = raw === undefined ? undefined : makers.find(b => b.consumes?.some(c => c.good === raw))?.produces?.good;
  const amount = Math.round((rules.keelAmount * powInt(rules.keelGrowth, index)) / 100) * 100;
  const stages: Goods[] =
    raw === undefined
      ? [{ water: amount }]
      : [{ [raw]: amount }, made && made !== raw ? { [made]: amount, water: amount } : { [raw]: amount * 2, water: amount }];

  const name = `${pick(rules.names[main] ?? ['Far'])} ${pick(rules.places)}`;
  const square: IslandDef = {
    id,
    name,
    gridSize: size,
    // No two neighbours in the far sky share a wind.
    wind: (['west', 'north', 'east', 'south'] as const)[(((seed + index) % 4) + 4) % 4]!,
    tiles,
    keel: { ...keel, stages },
    buildable: rules.buildable,
    maxTier: rules.maxTier,
    start: { goods: {}, buildings: [], crews: rules.crews, baseWorkforce: rules.baseWorkforce },
    baseCaps: rules.baseCaps,
    costScale: rules.costScale + rules.costScaleStep * index,
    timeScale: rules.timeScale + rules.timeScaleStep * index,
  };
  // Its own outline and size: between a tenth and a third of the square is open sky.
  const outline = Math.imul(seed, 131) + Math.imul(index + 1, 613) + 7;
  const island = shaped(square, outline, 0.1 + nextFloat(seedRng(outline)).value * 0.23);

  return {
    island,
    sector,
    distance: rules.baseDistance + Math.floor(index / Math.max(1, rules.islandsPerDistance)),
    landingKit: scaled(rules.kit, rules.kitStep, index),
    sailCost: raw === undefined ? rules.sail : { ...rules.sail, [raw]: rules.sailYield },
  };
}
