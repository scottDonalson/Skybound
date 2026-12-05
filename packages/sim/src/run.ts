import { nextFloat, seedRng } from './rng';
import { keelIndex, blockerCost, neighbours } from './rules';
import type { Building, Ctx, Goods, Run, Tile } from './types';

/**
 * Decide what every blocker hides. A find is worth a share of what the blocker
 * costs to clear, paid in a different good from the ones it costs, so clearing
 * turns what you have plenty of into something else the island makes. Seeded, so an island's
 * finds are the same every time it is rebuilt from its log.
 */
/**
 * The goods this island could make for itself: what its buildings produce,
 * given the ground it has, following chains from raw goods up.
 */
function makeableHere(ctx: Ctx): Set<string> {
  const nodes = new Set(ctx.island.tiles.map(t => t.node));
  const made = new Set<string>();
  for (let changed = true; changed; ) {
    changed = false;
    for (const id of ctx.island.buildable) {
      const def = ctx.defs.buildings[id];
      if (!def?.produces || made.has(def.produces.good)) continue;
      if (def.requiresNode && !nodes.has(def.requiresNode)) continue;
      if ((def.consumes ?? []).some(c => !made.has(c.good))) continue;
      made.add(def.produces.good);
      changed = true;
    }
  }
  return made;
}

function placeFinds(ctx: Ctx, tiles: Tile[], seed: number): number {
  const { rules, goods } = ctx.defs;
  const value = (id: string) => goods.find(g => g.id === id)?.value ?? 0;
  // Only what the island could make anyway. A find speeds things up; it must
  // not hand over metal on an island with no ore, or there is no reason to leave.
  const local = makeableHere(ctx);
  const usable = goods.filter(g => (g.value ?? 0) > 0 && (ctx.island.baseCaps[g.id] ?? 0) > 0 && local.has(g.id));
  let state = seedRng(seed);

  for (let i = 0; i < tiles.length; i++) {
    const tile = tiles[i]!;
    if (tile.blocker === null) continue;
    const cost = blockerCost(ctx, tile);
    let worth = 0;
    for (const good in cost) worth += (cost[good] ?? 0) * value(good);
    const options = usable.filter(g => !(g.id in cost));

    const pick = nextFloat(state);
    const rich = nextFloat(pick.state);
    state = rich.state;
    if (options.length === 0 || worth <= 0) continue;

    const good = options[Math.floor(pick.value * options.length)] ?? options[0]!;
    const factor = rich.value < rules.richFindChance ? rules.richFindFactor : 1;
    const amount = Math.max(1, Math.round((worth * rules.findShare * factor) / (good.value ?? 1)));
    const find: Goods = { [good.id]: amount };
    tiles[i] = { ...tile, find };
  }
  return state;
}

/**
 * Distance of every tile from the landing area, walking edge to edge.
 * Tiles that start open are ring 0; a blocker touching them is ring 1.
 */
function computeRings(ctx: Ctx): number[] {
  const { island } = ctx;
  const count = island.gridSize * island.gridSize;
  const keel = keelIndex(island);
  const rings = new Array<number>(count).fill(-1);
  const queue: number[] = [];

  for (let i = 0; i < count; i++) {
    if (!island.tiles[i]?.blocker && !island.tiles[i]?.gap && i !== keel) {
      rings[i] = 0;
      queue.push(i);
    }
  }
  for (let head = 0; head < queue.length; head++) {
    const current = queue[head]!;
    for (const n of neighbours(island.gridSize, current)) {
      if (rings[n] === -1 && !island.tiles[n]?.gap) {
        rings[n] = rings[current]! + 1;
        queue.push(n);
      }
    }
  }
  return rings.map(r => (r < 0 ? 0 : r));
}

/** A fresh run of an island: the state at the moment of landing. */
export function createRun(ctx: Ctx, seed: number): Run {
  const { island } = ctx;
  const rings = computeRings(ctx);

  const tiles: Tile[] = island.tiles.map((t, i) => ({
    blocker: t.blocker ?? null,
    node: t.node ?? null,
    ring: rings[i] ?? 0,
    ...(t.gap ? { gap: true as const } : {}),
  }));

  const rng = placeFinds(ctx, tiles, seed);

  const buildings: Building[] = island.start.buildings.map((b, i) => ({
    id: i + 1,
    type: b.type,
    level: b.level,
    x: b.x,
    y: b.y,
  }));

  const goods: Record<string, number> = {};
  for (const good of ctx.defs.goods) goods[good.id] = island.start.goods[good.id] ?? 0;

  return {
    islandId: island.id,
    time: 0,
    foregroundTime: 0,
    gridSize: island.gridSize,
    tiles,
    buildings,
    nextBuildingId: buildings.length + 1,
    purchases: {},
    goods,
    citizens: new Array(ctx.defs.rules.tiers.length).fill(0),
    satisfaction: new Array(ctx.defs.rules.tiers.length).fill(0),
    crews: new Array(island.start.crews).fill(null),
    keelStage: 0,
    keelDelivered: {},
    keelRiggedAt: null,
    crate: { timer: 0, ready: false },
    lastCrate: null,
    lastFind: null,
    rng,
    log: [],
  };
}
