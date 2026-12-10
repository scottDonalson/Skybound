/**
 * Scripted players, used to check that the game's decisions are real ones.
 *
 * If one of these always finishes first, the choice it embodies is not a
 * choice (docs/02-strategy-and-balance.md, section 5). They all share the same
 * sensible economy management and differ only in the policies under test:
 * when to merge and which blocker to clear.
 *
 * Bots may read the whole map, including nodes under blockers that a player
 * would only see as hints. A player learns a map after one attempt; the bots
 * stand in for that player.
 */

import {
  advance,
  applyAction,
  keelIndex,
  blockerCost,
  blockerSeconds,
  buildingPrice,
  canAfford,
  derive,
  dwellingCapacity,
  isOpen,
  landCount,
  neighbours,
  promotionCost,
  upgradeCost,
  workforceNeeded,
  type Action,
  type BuildingDef,
  type Ctx,
  type Goods,
  type NodeKind,
  type Run,
  type View,
  crateClearSeconds,
  haulFor,
  occupancy,
  placeError,
  atEdge,
  isEdgeTile,
  sizeOf,
  type Building,
} from '@skybound/sim';

export interface Policy {
  name: string;
  /**
   * When to upgrade (merge two buildings into one of the next level). An
   * upgrade makes more than the pair did, costs goods, and needs more workers.
   * - never: grow by clearing and building; upgrade only when nothing can be cleared.
   * - always: upgrade whenever a pair exists and the fee can be paid.
   * - weigh: upgrade when out of room and no blocker is affordable, or when a
   *   good is wanted and its producers have nowhere to go, and only if there
   *   are workers to run the result.
   */
  merge: 'never' | 'always' | 'weigh';
  /** Whether the bot opens Drift Crates. Default true. */
  crates?: boolean;
}

export const POLICIES: Policy[] = [
  { name: 'Sprawler', merge: 'never' },
  { name: 'Stacker', merge: 'always' },
  { name: 'Balanced', merge: 'weigh' },
];

/** Balanced, but ignoring Drift Crates: the difference is what crates are worth. */
export const NO_CRATES: Policy = { name: 'No crates', merge: 'weigh', crates: false };

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function total(goods: Goods): number {
  let sum = 0;
  for (const good in goods) sum += goods[good] ?? 0;
  return sum;
}

function producerOf(ctx: Ctx, good: string): BuildingDef | undefined {
  return ctx.island.buildable
    .map(id => ctx.defs.buildings[id])
    .find((def): def is BuildingDef => def?.produces?.good === good);
}

function emptyTiles(ctx: Ctx, run: Run): number[] {
  const occupied = occupancy(ctx.defs, run);
  const out: number[] = [];
  for (let i = 0; i < run.tiles.length; i++) {
    if (isOpen(ctx.island, run.tiles, i) && !occupied.has(i)) out.push(i);
  }
  return out;
}

/** Whether a building fits with its corner on this tile, and what ground it would cover. */
function fitsAt(ctx: Ctx, run: Run, def: BuildingDef, tile: number): { onNode: boolean } | null {
  const x = tile % run.gridSize;
  const y = Math.floor(tile / run.gridSize);
  if (placeError(ctx, run, def.id, x, y) !== null) return null;
  const { w, h } = sizeOf(ctx.defs, def.id);
  let onNode = false;
  for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) if (run.tiles[(y + dy) * run.gridSize + x + dx]?.node) onNode = true;
  return { onNode };
}

/**
 * A big building fits nowhere, though there may be ground enough in pieces.
 * Do what a player would: pick the patch of open ground with the fewest things
 * standing on it and carry one of them somewhere else. Called again until the
 * patch is clear. Null when shuffling cannot make the room.
 */
export function makeRoom(ctx: Ctx, run: Run, def: BuildingDef): Action | null {
  const { w, h } = sizeOf(ctx.defs, def.id);
  if (w * h === 1) return null;
  const at = occupancy(ctx.defs, run);
  const empty = emptyTiles(ctx, run);
  let best: { inside: Set<number>; movers: Building[] } | null = null;
  for (let y = 0; y + h <= run.gridSize; y++) {
    for (let x = 0; x + w <= run.gridSize; x++) {
      if (def.edge && !atEdge(run, x, y, w, h)) continue;
      const inside = new Set<number>();
      const movers = new Map<number, Building>();
      let possible = true;
      for (let dy = 0; dy < h && possible; dy++) {
        for (let dx = 0; dx < w && possible; dx++) {
          const i = (y + dy) * run.gridSize + x + dx;
          inside.add(i);
          if (!isOpen(ctx.island, run.tiles, i) || run.tiles[i]?.node) possible = false;
          const there = at.get(i);
          if (!there) continue;
          // Only what can be carried anywhere: one tile, and not tied to a node.
          const size = sizeOf(ctx.defs, there.type);
          if (size.w * size.h > 1 || ctx.defs.buildings[there.type]?.requiresNode) possible = false;
          else movers.set(there.id, there);
        }
      }
      if (!possible) continue;
      const elsewhere = empty.filter(i => !inside.has(i)).length;
      if (movers.size > elsewhere) continue;
      if (best === null || movers.size < best.movers.length) best = { inside, movers: [...movers.values()] };
    }
  }
  const mover = best?.movers[0];
  if (!best || !mover) return null;
  const spots = empty
    .filter(i => !best!.inside.has(i))
    .filter(i => placeError(ctx, run, mover.type, i % run.gridSize, Math.floor(i / run.gridSize), mover.id) === null);
  const inlandFirst = (i: number) => (isEdgeTile(run, i % run.gridSize, Math.floor(i / run.gridSize)) ? 1 : 0);
  const ordered = ctx.defs.buildings[mover.type]?.edge ? spots : spots.slice().sort((a, b) => inlandFirst(a) - inlandFirst(b));
  const spot = ordered.find(i => !run.tiles[i]?.node) ?? ordered[0];
  if (spot === undefined) return null;
  return { type: 'move', id: mover.id, x: spot % run.gridSize, y: Math.floor(spot / run.gridSize) };
}

/** Whether the biggest building this island can build could be put down, moving things if need be. */
function roomForBiggest(ctx: Ctx, run: Run): boolean {
  let biggest: BuildingDef | undefined;
  let area = 1;
  for (const id of ctx.island.buildable) {
    const def = ctx.defs.buildings[id];
    const { w, h } = sizeOf(ctx.defs, id);
    if (def && w * h > area) {
      biggest = def;
      area = w * h;
    }
  }
  if (!biggest) return true;
  return placeFor(ctx, run, biggest) !== null || makeRoom(ctx, run, biggest) !== null;
}

/** Empty tiles an ordinary building can go on. Node tiles are kept for what needs them. */
function freeGround(ctx: Ctx, run: Run): number {
  return emptyTiles(ctx, run).filter(i => !run.tiles[i]?.node).length;
}

/** Where to put a new building: on its node if it needs one, otherwise off nodes if possible. */
function placeFor(ctx: Ctx, run: Run, def: BuildingDef): number | null {
  const empty = emptyTiles(ctx, run);
  if (def.requiresNode) return empty.find(i => run.tiles[i]?.node === def.requiresNode) ?? null;
  // Never squat on a node with something that does not need it.
  const fitting = empty.filter(i => fitsAt(ctx, run, def, i)?.onNode === false);
  const { w, h } = sizeOf(ctx.defs, def.id);
  const inland = def.edge ? [] : fitting.filter(i => !atEdge(run, i % run.gridSize, Math.floor(i / run.gridSize), w, h));
  const fits = inland.length > 0 ? inland : fitting;
  if (!def.consumes || fits.length < 2) return fits[0] ?? null;
  // A workplace goes where its inputs have least far to come.
  let best = fits[0]!;
  let bestTiles = Infinity;
  for (const i of fits) {
    const there: Building = { id: -1, type: def.id, level: 1, x: i % run.gridSize, y: Math.floor(i / run.gridSize) };
    const tiles = haulFor(ctx, run.buildings, there)?.tiles ?? 0;
    if (tiles < bestTiles) {
      best = i;
      bestTiles = tiles;
    }
  }
  return best;
}

function openNodeCount(ctx: Ctx, run: Run, node: NodeKind): { open: number; free: number } {
  const occupied = occupancy(ctx.defs, run);
  let open = 0;
  let free = 0;
  for (let i = 0; i < run.tiles.length; i++) {
    if (run.tiles[i]?.node === node && isOpen(ctx.island, run.tiles, i)) {
      open++;
      if (!occupied.has(i)) free++;
    }
  }
  return { open, free };
}

/**
 * The first blocker on the cheapest route from open ground to any goal tile.
 * Plain Dijkstra; grids are at most 9x9.
 */
function nextBlockerToward(ctx: Ctx, run: Run, isGoal: (index: number) => boolean): number | null {
  const count = run.tiles.length;
  const dist = new Array<number>(count).fill(Infinity);
  const first = new Array<number>(count).fill(-1);
  const done = new Array<boolean>(count).fill(false);
  const keel = keelIndex(ctx.island);
  const busy = new Set(run.crews.filter(c => c !== null).map(c => c!.tile));

  for (let i = 0; i < count; i++) if (isOpen(ctx.island, run.tiles, i)) dist[i] = 0;

  for (;;) {
    let current = -1;
    for (let i = 0; i < count; i++) {
      if (!done[i] && dist[i]! < Infinity && (current < 0 || dist[i]! < dist[current]!)) current = i;
    }
    if (current < 0) return null;
    done[current] = true;
    if (isGoal(current) && dist[current]! > 0) return first[current]! >= 0 ? first[current]! : null;

    for (const n of neighbours(run.gridSize, current)) {
      if (done[n]) continue;
      const tile = run.tiles[n]!;
      let step = 0;
      if (n === keel) step = 0;
      else if (tile.blocker !== null) {
        step = busy.has(n) ? 0.01 : total(blockerCost(ctx, tile)) + blockerSeconds(ctx, tile) / 10;
      }
      const next = dist[current]! + step;
      if (next < dist[n]!) {
        dist[n] = next;
        // Remember the first blocker crossed on the way here.
        first[n] = first[current]! >= 0 ? first[current]! : tile.blocker !== null ? n : -1;
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Decisions
// ---------------------------------------------------------------------------

interface Plan {
  /** Blocker the bot wants next, if a crew is free. */
  target: number | null;
  /** Goods being saved for that blocker. */
  reserve: Goods;
  /** Upgrade the producers of a good instead of building another, when there is no room. */
  upgradeFor: ((good: string) => Action | null) | null;
  /**
   * With nothing else to do, house more people. The single-island bots stop at
   * the Keelstone and do not need this; a bot playing the whole game does,
   * because more people is what the game is for.
   */
  growPeople?: boolean;
}

function cheapestBlocker(view: View): number | null {
  const candidates = view.frontier.filter(f => !f.beingCleared);
  if (candidates.length === 0) return null;
  let best = candidates[0]!;
  for (const c of candidates) if (total(c.cost) < total(best.cost)) best = c;
  return best.tile;
}

/** The blocker the island needs next: toward a missing node type, then toward the Keelstone. */
function neededBlocker(ctx: Ctx, run: Run, view: View): number | null {
  if (view.frontier.every(f => f.beingCleared)) return null;

  const neededNodes = new Set<NodeKind>();
  for (const id of ctx.island.buildable) {
    const def = ctx.defs.buildings[id];
    if (!def?.requiresNode || !def.produces) continue;
    const { open, free } = openNodeCount(ctx, run, def.requiresNode);
    const rate = view.rates[def.produces.good];
    const short = open === 0 || (free === 0 && rate !== undefined && rate.net <= 0);
    if (short && run.tiles.some(t => t.node === def.requiresNode && t.blocker !== null)) {
      neededNodes.add(def.requiresNode);
    }
  }
  if (neededNodes.size > 0) {
    const toward = nextBlockerToward(ctx, run, i => {
      const tile = run.tiles[i]!;
      return tile.blocker !== null && tile.node !== null && neededNodes.has(tile.node);
    });
    if (toward !== null) return toward;
  }

  if (!view.keel.reachable) {
    const keel = keelIndex(ctx.island);
    return nextBlockerToward(ctx, run, i => i === keel);
  }
  return null;
}

/**
 * A pair that can be upgraded now: same type, level and tier, and the fee is
 * affordable. With `spare`, only pairs whose result there are workers to run.
 * With `making`, only producers of that good.
 */
function mergePair(
  ctx: Ctx,
  run: Run,
  options: { spare?: number[]; making?: string; type?: string } = {}
): [number, number] | null {
  const { rules } = ctx.defs;
  const sorted = [...run.buildings].sort((a, b) => a.level - b.level || a.id - b.id);
  for (let i = 0; i < sorted.length; i++) {
    const a = sorted[i]!;
    if (a.level >= rules.maxLevel) continue;
    const def = ctx.defs.buildings[a.type];
    if (!def) continue;
    if (options.making !== undefined && def.produces?.good !== options.making) continue;
    if (options.type !== undefined && a.type !== options.type) continue;
    if (!canAfford(run.goods, upgradeCost(ctx, a))) continue;
    if (options.spare && def.kind !== 'dwelling') {
      const extra = (rules.workforceByLevel[a.level] ?? 0) - 2 * (rules.workforceByLevel[a.level - 1] ?? 0);
      if ((options.spare[def.workforceTier ?? 0] ?? 0) < extra) continue;
    }
    for (let j = i + 1; j < sorted.length; j++) {
      const b = sorted[j]!;
      if (b.type === a.type && b.level === a.level && (b.tier ?? 0) === (a.tier ?? 0)) return [a.id, b.id];
    }
  }
  return null;
}

function wantDelivery(ctx: Ctx, run: Run, view: View): Action | null {
  const { keel } = view;
  if (!keel.canDeliver || !keel.required) return null;
  for (const good in keel.required) {
    const remaining = (keel.required[good] ?? 0) - (keel.delivered[good] ?? 0);
    const have = run.goods[good] ?? 0;
    if (remaining <= 0 || have < 1) continue;
    const cap = view.caps[good] ?? 0;
    // Deliver what is clearly spare: enough to finish this good, or storage is filling up.
    if (have >= remaining || have >= cap * 0.7) return { type: 'deliver', good };
  }
  return null;
}

function affordableAfterReserve(run: Run, price: Goods, reserve: Goods): boolean {
  for (const good in price) {
    if ((run.goods[good] ?? 0) - (price[good] ?? 0) < (reserve[good] ?? 0)) return false;
  }
  return true;
}

function wantBuild(ctx: Ctx, run: Run, view: View, plan: Plan): Action | null {
  const { rules } = ctx.defs;
  const buildable = ctx.island.buildable.map(id => ctx.defs.buildings[id]).filter((d): d is BuildingDef => !!d);
  const dwelling = buildable.find(d => d.kind === 'dwelling');
  const warehouse = buildable.find(d => d.kind === 'warehouse');
  const crewSize = rules.workforceByLevel[0] ?? 2;
  const spare = view.tiers.map(t => t.supply - t.demand);

  const tryBuild = (def: BuildingDef | undefined): Action | null => {
    if (!def) return null;
    let tile = placeFor(ctx, run, def);
    // No ordinary ground left: use a node tile rather than stall. It can be moved off later.
    if (tile === null && !def.requiresNode) tile = emptyTiles(ctx, run).find(i => fitsAt(ctx, run, def, i) !== null) ?? null;
    const price = buildingPrice(ctx, run, def);
    if (tile === null) return canAfford(run.goods, price) ? makeRoom(ctx, run, def) : null;
    if (!canAfford(run.goods, price)) return null;
    return { type: 'build', building: def.id, x: tile % run.gridSize, y: Math.floor(tile / run.gridSize) };
  };

  // A node-bound building is wanted but something else sits on the node: move it off.
  const freeNode = (def: BuildingDef | undefined): Action | null => {
    if (!def?.requiresNode || placeFor(ctx, run, def) !== null) return null;
    const squatter = run.buildings.find(b => {
      const tile = run.tiles[b.y * run.gridSize + b.x];
      return tile?.node === def.requiresNode && ctx.defs.buildings[b.type]?.requiresNode !== def.requiresNode;
    });
    const spot = emptyTiles(ctx, run).find(i => !run.tiles[i]?.node);
    if (!squatter || spot === undefined) return null;
    return { type: 'move', id: squatter.id, x: spot % run.gridSize, y: Math.floor(spot / run.gridSize) };
  };

  // Every purchase of a type raises its price, so on a big island another one
  // can cost more than storage holds. Past that point the way to grow is up.
  const tooDear = (def: BuildingDef | undefined): boolean => {
    if (!def) return false;
    const price = buildingPrice(ctx, run, def);
    for (const good in price) if ((price[good] ?? 0) > (view.caps[good] ?? 0) * 0.5) return true;
    return false;
  };
  const upgradeOf = (def: BuildingDef | undefined): Action | null => {
    if (!def || !plan.upgradeFor) return null;
    const pair = mergePair(ctx, run, { type: def.id, ...(def.kind === 'dwelling' ? {} : { spare }) });
    return pair ? { type: 'merge', sourceId: pair[0], targetId: pair[1] } : null;
  };
  const buildOrUpgrade = (def: BuildingDef | undefined): Action | null =>
    tryBuild(def) ?? (tooDear(def) ? upgradeOf(def) : null);

  /** Get more workers of a tier: house settlers, or promote a Dwelling for higher tiers. */
  const moreWorkers = (tier: number): Action | null => {
    const t = view.tiers[tier];
    if (!t) return null;
    // People are still moving in, or would if their needs were met: nothing to build.
    if (t.count < Math.floor(t.capacity * t.satisfaction)) return null;
    if (tier === 0) return buildOrUpgrade(dwelling);
    if (tier > ctx.island.maxTier) return null;
    if (landCount(run) < (rules.tiers[tier]?.minLand ?? 0)) return null;

    const below = view.tiers[tier - 1];
    if (!below || below.satisfaction < 0.99) return null;
    const candidates = run.buildings
      .filter(b => ctx.defs.buildings[b.type]?.kind === 'dwelling' && (b.tier ?? 0) === tier - 1)
      .sort((x, y) => x.level - y.level || x.id - y.id);
    for (const home of candidates) {
      const leaving = Math.ceil((dwellingCapacity(ctx, home) / Math.max(1, below.capacity)) * below.count);
      // Do not promote the people the lower tier's workplaces depend on.
      if ((spare[tier - 1] ?? 0) - leaving < 0) continue;
      if (!canAfford(run.goods, promotionCost(ctx, home))) return null;
      return { type: 'promote', id: home.id };
    }
    // Nobody can be spared: house more of the tier below first.
    return moreWorkers(tier - 1);
  };

  /** Free workers by switching off a building whose output has nowhere to go. */
  const standDown = (tier: number): Action | null => {
    const idleHands = run.buildings.find(
      b =>
        !b.paused &&
        view.stalled[b.id] === 'storage-full' &&
        (ctx.defs.buildings[b.type]?.workforceTier ?? 0) === tier &&
        // Never the currency: driftwood at the cap are still what everything is paid with.
        ctx.defs.buildings[b.type]?.produces?.good !== 'driftwood'
    );
    return idleHands ? { type: 'setPaused', id: idleHands.id, paused: true } : null;
  };

  const canStaff = (def: BuildingDef): boolean =>
    def.kind === 'dwelling' || (spare[def.workforceTier ?? 0] ?? 0) >= crewSize;

  /** Build a producer, or first whatever it is waiting on: an input, a node, workers. */
  const canMake = (good: string, depth = 0): boolean => {
    const producer = producerOf(ctx, good);
    if (!producer || depth > 6) return false;
    if (producer.requiresNode && !run.tiles.some(t => t.node === producer.requiresNode && !t.gap)) return false;
    // An input that arrives by ship is as good as one made here, while there is some in store.
    return (producer.consumes ?? []).every(c => canMake(c.good, depth + 1) || (run.goods[c.good] ?? 0) >= 20);
  };

  const grow = (good: string, inputSlack: number): Action | null => {
    const producer = producerOf(ctx, good);
    // Something this island has no ground for has to come from elsewhere.
    if (!producer || !canMake(good)) return null;
    for (const input of producer.consumes ?? []) {
      const rate = view.rates[input.good];
      if (rate && rate.net <= inputSlack * input.perMinute && (run.goods[input.good] ?? 0) < 40) {
        // Short of an input: make more of it, or wait for it. Never build another
        // consumer of something there is already too little of.
        return canMake(input.good) ? grow(input.good, inputSlack) : null;
      }
    }
    const freed = freeNode(producer);
    if (freed) return freed;
    if (!canStaff(producer)) {
      const tier = producer.workforceTier ?? 0;
      return moreWorkers(tier) ?? standDown(tier);
    }
    const built = buildOrUpgrade(producer);
    if (built) return built;
    // Nowhere to put another one: make the ones we have bigger.
    const nowhere = placeFor(ctx, run, producer) === null;
    return nowhere && plan.upgradeFor ? plan.upgradeFor(good) : null;
  };

  // 0. Driftwood pay for everything. If consumers are eating all of them, add a
  //    collector; if even that is out of reach, switch a consumer off.
  const driftwoodRate = view.rates['driftwood']?.net ?? 0;
  const collector = producerOf(ctx, 'driftwood');
  const driftwoodLow = (run.goods['driftwood'] ?? 0) < (view.caps['driftwood'] ?? 0) * 0.4;
  if (collector && driftwoodRate < 30 && driftwoodLow) {
    const action = tryBuild(collector);
    if (action) return action;
    if (driftwoodRate <= 0 && (run.goods['driftwood'] ?? 0) < 5) {
      const eater = run.buildings.find(
        b => !b.paused && ctx.defs.buildings[b.type]?.consumes?.some(c => c.good === 'driftwood')
      );
      if (eater) return { type: 'setPaused', id: eater.id, paused: true };
    }
  }
  for (const b of run.buildings) {
    if (!b.paused) continue;
    const def = ctx.defs.buildings[b.type];
    const made = def?.produces?.good;
    if (!def || !made) continue;
    const room = (run.goods[made] ?? 0) < (view.caps[made] ?? 0) * 0.5;
    const hands = (spare[def.workforceTier ?? 0] ?? 0) >= (rules.workforceByLevel[b.level - 1] ?? crewSize);
    const eatsDriftwood = def.consumes?.some(c => c.good === 'driftwood') ?? false;
    if (room && hands && (!eatsDriftwood || driftwoodRate > 60)) return { type: 'setPaused', id: b.id, paused: false };
  }

  // 1. Citizens going without: fix supply first, it gates the workforce.
  for (const t of view.tiers) {
    if (t.capacity === 0 && t.count === 0) continue;
    for (const need of rules.tiers[t.tier]!.needs) {
      const rate = view.rates[need.good];
      const starving =
        t.unmet.includes(need.good) || (rate !== undefined && rate.net < 0 && (run.goods[need.good] ?? 0) < 10);
      if (!starving) continue;
      const action = grow(need.good, 0);
      if (action) return action;
    }
  }

  // 2. Workplaces short of hands: get more of that tier.
  for (const t of view.tiers) {
    if (t.demand > t.supply) {
      const action = moreWorkers(t.tier);
      if (action) return action;
    }
  }
  if ((spare[0] ?? 0) < crewSize) return moreWorkers(0);

  // 3. Grow whatever the island is waiting on longest.
  const wanted: Record<string, number> = {};
  const addWant = (bag: Goods | null) => {
    if (!bag) return;
    for (const good in bag) wanted[good] = (wanted[good] ?? 0) + (bag[good] ?? 0);
  };
  addWant(plan.reserve);
  if (view.keel.required) {
    const remaining: Record<string, number> = {};
    for (const good in view.keel.required) {
      remaining[good] = Math.max(0, (view.keel.required[good] ?? 0) - (view.keel.delivered[good] ?? 0));
    }
    addWant(remaining);
  }

  const waits: { good: string; wait: number }[] = [];
  for (const good in wanted) {
    const short = (wanted[good] ?? 0) - (run.goods[good] ?? 0);
    if (short <= 0) continue;
    const perSecond = Math.max((view.rates[good]?.net ?? 0) / 60, 1e-6);
    // Below a minute and a half, waiting beats building.
    if (short / perSecond > 90) waits.push({ good, wait: short / perSecond });
  }
  waits.sort((x, y) => y.wait - x.wait);
  for (const { good } of waits) {
    const action = grow(good, 1);
    if (action) return action;
  }

  // 4. Storage too small for something we are saving toward.
  for (const good in wanted) {
    if ((wanted[good] ?? 0) > (view.caps[good] ?? 0)) {
      const action = tryBuild(warehouse);
      if (action) return action;
    }
  }

  // 5. Nothing pressing: room for more people, as long as the ones here are looked after.
  if (plan.growPeople) {
    const first = view.tiers[0];
    if (first && first.unmet.length === 0 && first.count >= first.capacity) {
      const action = buildOrUpgrade(dwelling);
      if (action) return action;
    }
    // And raise them, highest tier first, once what that tier needs is in store.
    for (let tier = rules.tiers.length - 1; tier >= 1; tier--) {
      const stocked = rules.tiers[tier]!.needs.every(n => (run.goods[n.good] ?? 0) >= 20);
      const settled = view.tiers[tier]!.unmet.length === 0 || view.tiers[tier]!.capacity === 0;
      if (!stocked || !settled) continue;
      const action = moreWorkers(tier);
      if (action?.type === 'promote') return action;
    }
  }
  return null;
}

export function decideForTrace(ctx: Ctx, run: Run, view: View, policy: Policy): Action | null {
  return decide(ctx, run, view, policy);
}

/**
 * Decide for one island of a larger world, while keeping some goods back for
 * something the island itself knows nothing about (a ship, a landing kit).
 *
 * `hold` is never spent: the island is played as if it did not have it. `want`
 * is what the island should try to make more of, on top of its own plans.
 */
export function decideHolding(
  ctx: Ctx,
  run: Run,
  policy: Policy,
  hold: Goods,
  want: Goods = {},
  /** House and raise people for their own sake. Off for a Sprint, where people are only a means. */
  growPeople = true
): Action | null {
  const goods: Record<string, number> = { ...run.goods };
  const wanted: Record<string, number> = { ...want };
  for (const good in hold) {
    const have = goods[good] ?? 0;
    const kept = hold[good] ?? 0;
    goods[good] = Math.max(0, have - kept);
    if (kept > have) wanted[good] = (wanted[good] ?? 0) + (kept - have);
  }
  const held: Run = { ...run, goods };
  return decide(ctx, held, derive(ctx, held), policy, wanted, growPeople);
}

function decide(ctx: Ctx, run: Run, view: View, policy: Policy, want: Goods = {}, growPeople = false): Action | null {
  if (view.crate.ready && policy.crates !== false) {
    // A crate goes to a crew that can use all of what it saves; with none clearing, it is opened for goods.
    const crew = run.crews.findIndex(c => c !== null && c.remaining - 1 >= crateClearSeconds(ctx, c.total));
    return crew >= 0 ? { type: 'openCrate', crew } : { type: 'openCrate' };
  }

  const delivery = wantDelivery(ctx, run, view);
  if (delivery) return delivery;

  const spare = view.tiers.map(t => t.supply - t.demand);
  const upgrade = (options: { spare?: number[]; making?: string } = {}): Action | null => {
    const pair = mergePair(ctx, run, options);
    return pair ? { type: 'merge', sourceId: pair[0], targetId: pair[1] } : null;
  };
  const clear = (tile: number | null): Action | null => {
    const entry = tile === null ? undefined : view.frontier.find(f => f.tile === tile);
    return entry?.affordable ? { type: 'startClear', x: entry.x, y: entry.y } : null;
  };

  if (policy.merge === 'always') {
    const action = upgrade();
    if (action) return action;
  }

  const plan: Plan = { target: null, reserve: {}, upgradeFor: null, growPeople };
  const crewFree = view.freeCrews > 0;
  if (crewFree) {
    plan.target = neededBlocker(ctx, run, view);
    const action = clear(plan.target);
    if (action) return action;
  }

  // Out of room: this is the decision the policies differ on. Loose tiles do not
  // count as room while the biggest thing this island can build fits nowhere.
  if (freeGround(ctx, run) === 0 || !roomForBiggest(ctx, run)) {
    const cheapest = crewFree ? cheapestBlocker(view) : null;
    if (policy.merge === 'never') {
      const action = clear(cheapest);
      if (action) return action;
      if (cheapest !== null && plan.target === null) plan.target = cheapest;
      // Upgrade only when clearing is not an option at all.
      if (plan.target === null && !run.crews.some(c => c !== null)) {
        const merged = upgrade();
        if (merged) return merged;
      }
    } else if (policy.merge === 'weigh') {
      const action = clear(cheapest) ?? upgrade({ spare });
      if (action) return action;
      if (cheapest !== null && plan.target === null) plan.target = cheapest;
    }
  }

  if (plan.target !== null) {
    const entry = view.frontier.find(f => f.tile === plan.target);
    if (entry) plan.reserve = entry.cost;
  }
  if (Object.keys(want).length > 0) {
    const reserve: Record<string, number> = { ...plan.reserve };
    for (const good in want) reserve[good] = (reserve[good] ?? 0) + (want[good] ?? 0);
    plan.reserve = reserve;
  }
  // A weighing player also upgrades the producers of a good that has nowhere left to be built.
  if (policy.merge === 'weigh') plan.upgradeFor = good => upgrade({ spare, making: good });
  return wantBuild(ctx, run, view, plan);
}

// ---------------------------------------------------------------------------
// Running a bot
// ---------------------------------------------------------------------------

export interface BotResult {
  policy: string;
  island: string;
  finished: boolean;
  seconds: number;
  actions: number;
  merges: number;
  clears: number;
  buildings: number;
  /** Simulated seconds at which each Keelstone stage was completed. */
  stageTimes: number[];
  promotions: number;
  crates: number;
  /** The distinct things that held the island back, in the order they first appeared. */
  bottlenecks: string[];
  stuckOn: string | null;
}

export function runBot(ctx: Ctx, start: Run, policy: Policy, limitSeconds: number, thinkEvery = 5): BotResult {
  let run = start;
  let merges = 0;
  let clears = 0;
  let promotions = 0;
  let crates = 0;
  const stageTimes: number[] = [];
  const bottlenecks: string[] = [];
  // A bottleneck only counts once it has lasted, so a one-second blip is ignored.
  let candidate: string | null = null;
  let candidateSince = 0;

  while (run.keelRiggedAt === null && run.time < limitSeconds) {
    // Act until there is nothing worth doing, then let time pass.
    for (let guard = 0; guard < 50 && run.keelRiggedAt === null; guard++) {
      const view = derive(ctx, run);
      const action = decide(ctx, run, view, policy);
      if (!action) break;
      const result = applyAction(ctx, run, action);
      if (!result.ok) break;
      if (action.type === 'merge') merges++;
      if (action.type === 'startClear') clears++;
      if (action.type === 'promote') promotions++;
      if (action.type === 'openCrate') crates++;
      if (result.run.keelStage > run.keelStage) stageTimes.push(run.time);
      run = result.run;
    }
    if (run.keelRiggedAt === null) {
      const key = derive(ctx, run).bottleneckKey;
      if (key !== candidate) {
        candidate = key;
        candidateSince = run.time;
      } else if (key !== null && run.time - candidateSince >= 60 && !bottlenecks.includes(key)) {
        bottlenecks.push(key);
      }
      run = advance(ctx, run, thinkEvery, { foreground: true });
    }
  }

  return {
    policy: policy.name,
    island: ctx.island.id,
    finished: run.keelRiggedAt !== null,
    seconds: run.keelRiggedAt ?? run.time,
    actions: run.log.length,
    merges,
    clears,
    buildings: run.buildings.length,
    stageTimes,
    promotions,
    crates,
    bottlenecks,
    stuckOn: run.keelRiggedAt !== null ? null : derive(ctx, run).bottleneck ?? 'no bottleneck reported',
  };
}

export { workforceNeeded };
