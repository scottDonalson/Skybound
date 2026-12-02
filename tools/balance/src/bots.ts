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
  beaconIndex,
  blockerCost,
  blockerSeconds,
  buildingPrice,
  canAfford,
  derive,
  isOpen,
  neighbours,
  workforceNeeded,
  type Action,
  type BuildingDef,
  type Ctx,
  type Goods,
  type NodeKind,
  type Run,
  type View,
} from '@skybound/sim';

export interface Policy {
  name: string;
  /**
   * What to do when the island runs out of room.
   * - never: clear a blocker for space; merge only when nothing can be cleared.
   * - always: merge at every chance, full or not.
   * - weigh: clear if a blocker is affordable right now, otherwise merge.
   */
  merge: 'never' | 'always' | 'weigh';
}

export const POLICIES: Policy[] = [
  { name: 'Sprawler', merge: 'never' },
  { name: 'Stacker', merge: 'always' },
  { name: 'Balanced', merge: 'weigh' },
];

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
  const occupied = new Set(run.buildings.map(b => b.y * run.gridSize + b.x));
  const out: number[] = [];
  for (let i = 0; i < run.tiles.length; i++) {
    if (isOpen(ctx.island, run.tiles, i) && !occupied.has(i)) out.push(i);
  }
  return out;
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
  return empty.find(i => !run.tiles[i]?.node) ?? null;
}

function openNodeCount(ctx: Ctx, run: Run, node: NodeKind): { open: number; free: number } {
  const occupied = new Set(run.buildings.map(b => b.y * run.gridSize + b.x));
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
  const beacon = beaconIndex(ctx.island);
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
      if (n === beacon) step = 0;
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
}

function cheapestBlocker(view: View): number | null {
  const candidates = view.frontier.filter(f => !f.beingCleared);
  if (candidates.length === 0) return null;
  let best = candidates[0]!;
  for (const c of candidates) if (total(c.cost) < total(best.cost)) best = c;
  return best.tile;
}

/** The blocker the island needs next: toward a missing node type, then toward the Beacon. */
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

  if (!view.beacon.reachable) {
    const beacon = beaconIndex(ctx.island);
    return nextBlockerToward(ctx, run, i => i === beacon);
  }
  return null;
}

function mergePair(ctx: Ctx, run: Run): [number, number] | null {
  const sorted = [...run.buildings].sort((a, b) => a.level - b.level || a.id - b.id);
  for (let i = 0; i < sorted.length; i++) {
    const a = sorted[i]!;
    if (a.level >= ctx.defs.rules.maxLevel) continue;
    for (let j = i + 1; j < sorted.length; j++) {
      const b = sorted[j]!;
      if (b.type === a.type && b.level === a.level) return [a.id, b.id];
    }
  }
  return null;
}

function wantDelivery(ctx: Ctx, run: Run, view: View): Action | null {
  const { beacon } = view;
  if (!beacon.canDeliver || !beacon.required) return null;
  for (const good in beacon.required) {
    const remaining = (beacon.required[good] ?? 0) - (beacon.delivered[good] ?? 0);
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

  const tryBuild = (def: BuildingDef | undefined, respectReserve: boolean): Action | null => {
    if (!def) return null;
    const tile = placeFor(ctx, run, def);
    if (tile === null) return null;
    const price = buildingPrice(ctx, run, def);
    if (!canAfford(run.goods, price)) return null;
    if (respectReserve && !affordableAfterReserve(run, price, plan.reserve)) return null;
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

  const spare = view.workforce.supply - view.workforce.demand;
  const dwelling = ctx.island.buildable.map(id => ctx.defs.buildings[id]).find(d => d?.kind === 'dwelling');
  const populationTarget = Math.floor(view.population.capacity * view.population.satisfaction);
  const populationSettled = view.population.count >= populationTarget;

  // 0. Wisps pay for everything. If consumers are eating all of them, add a
  //    collector; if even that is out of reach, switch a consumer off.
  const wispRate = view.rates['wisps']?.net ?? 0;
  const collector = producerOf(ctx, 'wisps');
  const wispsLow = (run.goods['wisps'] ?? 0) < (view.caps['wisps'] ?? 0) * 0.4;
  if (collector && wispRate < 30 && wispsLow) {
    const action = tryBuild(collector, false);
    if (action) return action;
    if (wispRate <= 0 && (run.goods['wisps'] ?? 0) < 5) {
      const eater = run.buildings.find(
        b => !b.paused && ctx.defs.buildings[b.type]?.consumes?.some(c => c.good === 'wisps')
      );
      if (eater) return { type: 'setPaused', id: eater.id, paused: true };
    }
  }
  const idle = run.buildings.find(b => b.paused);
  if (idle && wispRate > 60) return { type: 'setPaused', id: idle.id, paused: false };

  // 1. Settlers going without: fix supply first, it gates the workforce.
  for (const need of rules.settlerNeeds) {
    const rate = view.rates[need.good];
    const starving = view.population.unmet.includes(need.good) || (rate !== undefined && rate.net < 0 && (run.goods[need.good] ?? 0) < 10);
    if (!starving) continue;
    const producer = producerOf(ctx, need.good);
    for (const input of producer?.consumes ?? []) {
      const inputRate = view.rates[input.good];
      if (inputRate && inputRate.net <= 0 && (run.goods[input.good] ?? 0) < 20) {
        const action = tryBuild(producerOf(ctx, input.good), false);
        if (action) return action;
      }
    }
    const freed = freeNode(producer);
    if (freed) return freed;
    if (spare >= 2 || view.workforce.demand === 0) {
      const action = tryBuild(producer, false);
      if (action) return action;
    }
  }

  // 2. Not enough workers: house more.
  if (spare < 2 && populationSettled) {
    const action = tryBuild(dwelling, false);
    if (action) return action;
    return null;
  }
  if (spare < 2) return null;

  // 3. Grow whatever the island is waiting on longest.
  const wanted: Record<string, number> = {};
  const addWant = (bag: Goods | null) => {
    if (!bag) return;
    for (const good in bag) wanted[good] = (wanted[good] ?? 0) + (bag[good] ?? 0);
  };
  addWant(plan.reserve);
  if (view.beacon.required) {
    const remaining: Record<string, number> = {};
    for (const good in view.beacon.required) {
      remaining[good] = Math.max(0, (view.beacon.required[good] ?? 0) - (view.beacon.delivered[good] ?? 0));
    }
    addWant(remaining);
  }

  let worstGood: string | null = null;
  let worstWait = 90; // seconds; below this, waiting beats building
  for (const good in wanted) {
    const short = (wanted[good] ?? 0) - (run.goods[good] ?? 0);
    if (short <= 0) continue;
    const perSecond = Math.max((view.rates[good]?.net ?? 0) / 60, 1e-6);
    const wait = short / perSecond;
    if (wait > worstWait) {
      worstWait = wait;
      worstGood = good;
    }
  }
  if (worstGood) {
    const producer = producerOf(ctx, worstGood);
    for (const input of producer?.consumes ?? []) {
      const inputRate = view.rates[input.good];
      if (inputRate && inputRate.net <= (input.perMinute ?? 0)) {
        const action = tryBuild(producerOf(ctx, input.good), false);
        if (action) return action;
      }
    }
    const freed = freeNode(producer);
    if (freed) return freed;
    const action = tryBuild(producer, false);
    if (action) return action;
  }

  // 4. Storage too small for something we are saving toward.
  for (const good in wanted) {
    if ((wanted[good] ?? 0) > (view.caps[good] ?? 0)) {
      const warehouse = ctx.island.buildable.map(id => ctx.defs.buildings[id]).find(d => d?.kind === 'warehouse');
      const action = tryBuild(warehouse, false);
      if (action) return action;
    }
  }
  return null;
}

export function decideForTrace(ctx: Ctx, run: Run, view: View, policy: Policy): Action | null {
  return decide(ctx, run, view, policy);
}

function decide(ctx: Ctx, run: Run, view: View, policy: Policy): Action | null {
  const delivery = wantDelivery(ctx, run, view);
  if (delivery) return delivery;

  const merge = (): Action | null => {
    const pair = mergePair(ctx, run);
    return pair ? { type: 'merge', sourceId: pair[0], targetId: pair[1] } : null;
  };
  const clear = (tile: number | null): Action | null => {
    const entry = tile === null ? undefined : view.frontier.find(f => f.tile === tile);
    return entry?.affordable ? { type: 'startClear', x: entry.x, y: entry.y } : null;
  };

  if (policy.merge === 'always') {
    const action = merge();
    if (action) return action;
  }

  const plan: Plan = { target: null, reserve: {} };
  const crewFree = view.freeCrews > 0;
  if (crewFree) {
    plan.target = neededBlocker(ctx, run, view);
    const action = clear(plan.target);
    if (action) return action;
  }

  // Out of room: this is the decision the policies differ on.
  if (freeGround(ctx, run) === 0) {
    const cheapest = crewFree && plan.target === null ? cheapestBlocker(view) : null;
    if (policy.merge === 'never') {
      const action = clear(cheapest);
      if (action) return action;
      if (cheapest !== null) plan.target = cheapest;
      // Merge only when clearing is not an option at all.
      if (plan.target === null && !run.crews.some(c => c !== null)) {
        const merged = merge();
        if (merged) return merged;
      }
    } else if (policy.merge === 'weigh') {
      const action = clear(cheapest) ?? merge();
      if (action) return action;
      if (cheapest !== null) plan.target = cheapest;
    }
  }

  if (plan.target !== null) {
    const entry = view.frontier.find(f => f.tile === plan.target);
    if (entry) plan.reserve = entry.cost;
  }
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
  /** Simulated seconds at which each Beacon stage was completed. */
  stageTimes: number[];
  stuckOn: string | null;
}

export function runBot(ctx: Ctx, start: Run, policy: Policy, limitSeconds: number, thinkEvery = 5): BotResult {
  let run = start;
  let merges = 0;
  let clears = 0;
  const stageTimes: number[] = [];

  while (run.completedAt === null && run.time < limitSeconds) {
    // Act until there is nothing worth doing, then let time pass.
    for (let guard = 0; guard < 50 && run.completedAt === null; guard++) {
      const view = derive(ctx, run);
      const action = decide(ctx, run, view, policy);
      if (!action) break;
      const result = applyAction(ctx, run, action);
      if (!result.ok) break;
      if (action.type === 'merge') merges++;
      if (action.type === 'startClear') clears++;
      if (result.run.beaconStage > run.beaconStage) stageTimes.push(run.time);
      run = result.run;
    }
    if (run.completedAt === null) run = advance(ctx, run, thinkEvery, { foreground: true });
  }

  return {
    policy: policy.name,
    island: ctx.island.id,
    finished: run.completedAt !== null,
    seconds: run.completedAt ?? run.time,
    actions: run.log.length,
    merges,
    clears,
    buildings: run.buildings.length,
    stageTimes,
    stuckOn: run.completedAt !== null ? null : derive(ctx, run).bottleneck ?? 'no bottleneck reported',
  };
}

export { workforceNeeded };
