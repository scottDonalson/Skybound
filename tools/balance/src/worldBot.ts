/**
 * A scripted player for the whole world: islands, ships, scouting, landing,
 * routes and bringing islands home.
 *
 * Each island is played by the Balanced island bot (bots.ts). This file adds
 * the decisions between islands, and one policy under test: when to leave home.
 * If one answer is always far ahead, expanding is not a decision.
 *
 * Like the island bots, it knows the map: where the other islands are and what
 * they hold. It stands in for a player on a second attempt.
 */

import {
  SIDES,
  advanceWorld,
  applyWorldAction,
  berth,
  berthHolds,
  berthOffsets,
  buildingPrice,
  moneyOf,
  withPurse,
  islandCtx,
  canAfford,
  createWorld,
  ctxOf,
  deriveWorld,
  isJoined,
  isOpen,
  sailCost,
  scoutCost,
  seamLength,
  shipPrice,
  type Ctx,
  type Goods,
  type Run,
  type Side,
  type World,
  type WorldAction,
  type WorldDef,
  type WorldView,
  atEdge,
  placeError,
  sizeOf,
} from '@skybound/sim';
import { POLICIES, decideHolding, makeRoom } from './bots';

export interface WorldPolicy {
  name: string;
  /**
   * When to start spending on a Skydock and a first ship.
   * - early: as soon as home feeds its first people.
   * - late: once home's Keelstone is rigged.
   * - never: stay home. The ceiling of not expanding.
   */
  leave: 'early' | 'late' | 'never';
}

export const WORLD_POLICIES: WorldPolicy[] = [
  { name: 'Expand early', leave: 'early' },
  { name: 'Build up first', leave: 'late' },
  { name: 'Stay home', leave: 'never' },
];

export interface WorldBotResult {
  policy: string;
  /** Simulated second at which each thing first happened. Missing means it never did. */
  firsts: Record<string, number>;
  /** People across the world at set times: [seconds, per tier]. */
  people: { at: number; counts: number[] }[];
  ships: number;
  islandsHeld: number;
  islandsJoined: number;
  /** Highest building level anywhere at the end. */
  topLevel: number;
  /** What the home island reports as holding it back at the end. */
  endBottleneck: string | null;
}

const ISLAND_POLICY = POLICIES.find(p => p.merge === 'weigh')!;
const THINK_SECONDS = 5;
const ROUTE_REVIEW_SECONDS = 600;

/** Somewhere a building of this type fits, keeping off nodes where it can. */
function emptyGround(ctx: Ctx, run: Run, type: string): number | null {
  const { w, h } = sizeOf(ctx.defs, type);
  let fallback: number | null = null;
  let coastal: number | null = null;
  for (let i = 0; i < run.tiles.length; i++) {
    const x = i % run.gridSize;
    const y = Math.floor(i / run.gridSize);
    if (placeError(ctx, run, type, x, y) !== null) continue;
    let onNode = false;
    for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) if (run.tiles[(y + dy) * run.gridSize + x + dx]?.node) onNode = true;
    if (onNode) {
      if (fallback === null) fallback = i;
      continue;
    }
    // Off the coast if it can be: the edge is for what has to stand there.
    if (ctx.defs.buildings[type]?.edge || !atEdge(run, x, y, w, h)) return i;
    if (coastal === null) coastal = i;
  }
  return coastal ?? fallback;
}

/** What an island could make for itself, with its buildings and the ground it has (cleared or not). */
function makeable(ctx: Ctx, run: Run): Set<string> {
  const nodes = new Set(run.tiles.filter(t => !t.gap).map(t => t.node));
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

function shortOf(run: Run, cost: Goods): Goods {
  const short: Record<string, number> = {};
  for (const good in cost) {
    const missing = (cost[good] ?? 0) - (run.goods[good] ?? 0);
    if (missing > 0) short[good] = missing;
  }
  return short;
}

/** The widest seam available: where a newcomer shares most edges with home. */
function bestBerth(host: Run, guest: Run): { side: Side; offset: number } | null {
  let best: { side: Side; offset: number; seam: number } | null = null;
  for (const side of SIDES) {
    const range = berthOffsets(host, guest, side);
    for (let offset = range.min; offset <= range.max; offset++) {
      const at = berth(host, guest, side, offset);
      if (!berthHolds(host, guest, at)) continue;
      const seam = seamLength(host, guest, at);
      if (!best || seam > best.seam) best = { side, offset, seam };
    }
  }
  return best;
}

export function runWorldBot(
  def: WorldDef,
  policy: WorldPolicy,
  limitSeconds: number,
  checkpoints: number[],
  /** For looking into a run: called every think with what is being saved for. */
  trace?: (world: World, view: WorldView, hold: Record<string, Goods>, want: Record<string, Goods>) => void
): WorldBotResult {
  const home = def.home.id;
  const dockDef = Object.values(def.defs.buildings).find(b => b.kind === 'dock');
  const yardDef = Object.values(def.defs.buildings).find(b => b.kind === 'shipyard');
  const tierNeeds = def.defs.rules.tiers[0]?.needs.map(n => n.good) ?? [];

  let world: World = createWorld(def, 1);
  const firsts: Record<string, number> = {};
  const people: WorldBotResult['people'] = [];
  const pending = [...checkpoints].sort((a, b) => a - b);
  let lastRouteReview = -ROUTE_REVIEW_SECONDS;
  let turn = 0;

  const mark = (key: string) => {
    if (!(key in firsts)) firsts[key] = world.time;
  };
  const act = (action: WorldAction): boolean => {
    const result = applyWorldAction(def, world, action);
    if (result.ok) world = result.world;
    return result.ok;
  };

  while (world.time < limitSeconds) {
    const view: WorldView = deriveWorld(def, world);
    const homeRun = world.islands[home]!;
    const homeCtx = islandCtx(def, world, home, homeRun)!;
    const homeView = view.islands[home]!;
    const colonies = Object.keys(world.islands).filter(id => id !== home);
    const joined = (homeRun.parts?.length ?? 1) - 1;
    const unknown = def.sky
      .filter(s => !(s.island.id in world.islands) && !isJoined(world, s.island.id) && s.distance <= view.scoutReach)
      .sort((a, b) => a.distance - b.distance);
    const idle = world.ships.filter(s => s.task.kind === 'idle');

    // --- Milestones ---------------------------------------------------------
    if (homeRun.buildings.some(b => def.defs.buildings[b.type]?.kind === 'dock')) mark('Skydock');
    if (world.ships.length >= 1) mark('first ship');
    if (world.ships.length >= 2) mark('second ship');
    if (colonies.length + joined >= 1) mark('first landing');
    if (colonies.length + joined >= 2) mark('second landing');
    if (homeRun.keelRiggedAt !== null) mark('home Keelstone');
    if ((homeRun.goods['ingots'] ?? 0) >= 1) mark('Ingots at home');
    if (joined >= 1) mark('first join');
    if (joined >= 2) mark('second join');
    if (joined >= 3) mark('third join');
    if (joined >= 4) mark('fourth join');
    if (joined >= 5) mark('fifth join');
    if (colonies.length + joined >= 5) mark('fifth landing');
    if (colonies.length + joined >= 3) mark('third landing');
    if (colonies.length + joined >= 4) mark('fourth landing');
    if ((view.people[1]?.count ?? 0) >= 1) mark(`first ${view.people[1]!.name}`);
    if ((view.people[2]?.count ?? 0) >= 1) mark(`first ${view.people[2]!.name}`);
    for (const id in world.islands) {
      if (world.islands[id]!.buildings.some(b => b.level >= 3)) mark('a level 3 building');
    }
    for (const m of view.milestones) if (m.reached) mark(`${m.count} ${def.defs.rules.tiers[m.tier]?.name}`);
    while (pending.length > 0 && world.time >= pending[0]!) {
      people.push({ at: pending.shift()!, counts: view.people.map(p => p.count) });
    }

    // --- What to save for, island by island --------------------------------
    const holding: Record<string, Goods> = {};
    const want: Record<string, Goods> = {};
    // Saving only works for goods that are piling up. Setting aside something
    // the island is running short of would stop it clearing and building its
    // way out, so that is asked for (the island grows it) and not held back.
    const hold = new Proxy(holding, {
      set(target, id: string, price: Goods) {
        const run = world.islands[id];
        const rates = view.islands[id]?.rates ?? {};
        const kept: Record<string, number> = {};
        const asked: Record<string, number> = { ...(want[id] ?? {}) };
        for (const good in price) {
          const have = run?.goods[good] ?? 0;
          if ((rates[good]?.net ?? 0) > 0 || have >= (price[good] ?? 0)) kept[good] = price[good] ?? 0;
          else asked[good] = Math.max(asked[good] ?? 0, (price[good] ?? 0) - have);
          // More than the store holds: ask for the whole amount, which tells the island to build storage.
          const cap = view.islands[id]?.caps[good] ?? 0;
          if ((price[good] ?? 0) > cap * 0.95) asked[good] = Math.max(asked[good] ?? 0, (price[good] ?? 0) + 1);
        }
        // One good that is not coming in means the saving cannot finish: keep
        // nothing back and let the island grow until it can.
        const stuck = Object.keys(kept).length < Object.keys(price).length;
        if (stuck) for (const good in kept) asked[good] = Math.max(asked[good] ?? 0, (kept[good] ?? 0) - (run?.goods[good] ?? 0));
        target[id] = stuck ? {} : kept;
        want[id] = asked;
        return true;
      },
    });

    const fed = tierNeeds.every(good => (homeView.rates[good]?.produced ?? 0) > 0) && (homeView.tiers[0]?.count ?? 0) >= 4;
    const leaving =
      policy.leave === 'early' ? fed : policy.leave === 'late' ? homeRun.keelRiggedAt !== null : false;
    const hasDock = view.docks.includes(home);

    // --- Leaving home, and going further ------------------------------------
    // One trip at a time: a scout if nothing is sighted, a landing party if something is.
    let explorer: (typeof idle)[number] | undefined;
    const exploring = world.ships.some(s => s.task.kind === 'scout' || s.task.kind === 'landing');
    if (leaving && unknown.length > 0 && !exploring) {
      const sightedTarget = def.sky.find(s => world.sighted.includes(s.island.id));
      if (!hasDock && dockDef) {
        hold[home] = buildingPrice(homeCtx, homeRun, dockDef);
        const tile = emptyGround(homeCtx, homeRun, dockDef.id);
        if (tile === null && canAfford(homeRun.goods, buildingPrice(homeCtx, homeRun, dockDef))) {
          const shuffle = makeRoom(homeCtx, homeRun, dockDef);
          if (shuffle) act({ type: 'island', islandId: home, action: shuffle });
        }
        if (tile !== null && canAfford(homeRun.goods, buildingPrice(homeCtx, homeRun, dockDef))) {
          act({
            type: 'island',
            islandId: home,
            action: { type: 'build', building: dockDef.id, x: tile % homeRun.gridSize, y: Math.floor(tile / homeRun.gridSize) },
          });
        }
      } else if (hasDock && world.ships.length === 0) {
        hold[home] = view.shipPrice;
        if (canAfford(homeRun.goods, view.shipPrice)) act({ type: 'buildShip', islandId: home });
      } else if (hasDock) {
        const price = sightedTarget ? sightedTarget.landingKit : scoutCost(def, unknown[0]!.distance);
        hold[home] = price;
        // Until the trip can be paid for, ships are more use on routes: a kit
        // that needs metal is only ever filled by a ship bringing metal home.
        if (canAfford(homeRun.goods, price)) {
          explorer = idle[0];
          if (!explorer) {
            const working = world.ships.find(s => s.task.kind === 'route');
            if (working && act({ type: 'recall', shipId: working.id })) explorer = world.ships.find(s => s.id === working.id);
          }
          if (explorer) {
            if (sightedTarget) act({ type: 'land', shipId: explorer.id, islandId: sightedTarget.island.id });
            else act({ type: 'scout', shipId: explorer.id, sector: unknown[0]!.sector, range: unknown[0]!.distance });
          }
        }
      }
    }

    // --- Routes --------------------------------------------------------------
    // Every island is short of whatever it cannot make. A route carries one such
    // good out from home and, on the way back, one that home is short of.
    const money = moneyOf(def.defs);
    const made = (id: string) => makeable(ctxOf(def, id, world.islands[id])!, world.islands[id]!);
    const fittings = def.defs.rules.upgradeFittings.flatMap(bag => Object.keys(bag));
    const needsOf = (id: string): string[] => {
      const island = view.islands[id]!;
      const list: string[] = [];
      island.tiers.forEach((t, tier) => {
        if (t.capacity > 0) for (const need of def.defs.rules.tiers[tier]!.needs) list.push(need.good);
      });
      for (const f of island.frontier) list.push(...Object.keys(f.cost));
      if (island.keel.required) list.push(...Object.keys(island.keel.required));
      list.push(...fittings, ...Object.keys(want[id] ?? {}), ...Object.keys(holding[id] ?? {}));
      // Coin is not cargo.
      return [...new Set(list)].filter(good => good !== money);
    };
    const stockShare = (id: string, good: string) =>
      (world.islands[id]!.goods[good] ?? 0) / Math.max(1, view.islands[id]!.caps[good] ?? 1);

    const homeMakes = made(home);
    const homeShort = needsOf(home).filter(good => !homeMakes.has(good));
    const jobs: { id: string; out: string; back: string | null }[] = [];
    // With few islands apart, each can have more ships.
    const rounds = Math.max(2, Math.ceil(4 / Math.max(1, colonies.length)));
    for (let round = 0; round < rounds; round++) {
      for (const id of colonies) {
        const colonyMakes = made(id);
        const unmet = new Set(view.islands[id]!.tiers.flatMap(t => t.unmet));
        // What it cannot make, plus any need it makes too little of; nothing it already has plenty of.
        const imports = needsOf(id)
          .filter(good => (!colonyMakes.has(good) || unmet.has(good)) && stockShare(id, good) < 0.6)
          .sort((a, b) => Number(unmet.has(b)) - Number(unmet.has(a)) || stockShare(id, a) - stockShare(id, b));
        const backs = homeShort.filter(good => colonyMakes.has(good)).sort((a, b) => stockShare(home, a) - stockShare(home, b));
        const out = imports[round] ?? (round === 0 ? tierNeeds[0] : undefined);
        const back = backs[round] ?? backs[0] ?? null;
        if (out === undefined || (round > 0 && imports[round] === undefined && backs[round] === undefined)) continue;
        jobs.push({ id, out, back });
      }
    }

    if (jobs.length > 0) {
      const review = world.time - lastRouteReview >= ROUTE_REVIEW_SECONDS;
      if (review) lastRouteReview = world.time;
      // Ships keep the job they have while it is still wanted, and are never
      // turned round on the way out: a recalled ship delivers nothing.
      const open = jobs.map(() => true);
      const free: number[] = [];
      for (const ship of world.ships) {
        const task = ship.task;
        if (task.kind === 'idle') free.push(ship.id);
        if (task.kind !== 'route') continue;
        const mine = jobs.findIndex((job, i) => open[i] && job.id === task.to && job.out === task.good);
        if (mine >= 0) {
          open[mine] = false;
          const job = jobs[mine]!;
          // Same run, different return cargo: change it while the ship is at home.
          if (review && task.leg === 'loading' && task.returnGood !== job.back && act({ type: 'recall', shipId: ship.id })) {
            free.push(ship.id);
            open[mine] = true;
          }
        } else if (review && task.leg !== 'out' && act({ type: 'recall', shipId: ship.id })) {
          free.push(ship.id);
        }
      }
      for (const shipId of free) {
        const index = open.indexOf(true);
        if (index < 0) break;
        const job = jobs[index]!;
        if (act({ type: 'setRoute', shipId, from: home, to: job.id, good: job.out, ...(job.back ? { returnGood: job.back } : {}) })) {
          open[index] = false;
        }
      }
      for (const job of jobs) {
        // Each end should make enough of what it sends away.
        want[home] = { ...(want[home] ?? {}), [job.out]: Math.max(want[home]?.[job.out] ?? 0, def.rules.shipCapacity) };
        if (job.back) want[job.id] = { ...(want[job.id] ?? {}), [job.back]: def.rules.shipCapacity };
      }
      // A ship for each job, up to a small fleet, when home can pay without giving up a trip.
      const fleet = Math.min(4, jobs.length);
      if (world.ships.length < fleet && hasDock && Object.keys(holding[home] ?? {}).length === 0) {
        want[home] = { ...(want[home] ?? {}), ...shortOf(homeRun, view.shipPrice) };
        if (canAfford(world.islands[home]!.goods, view.shipPrice)) act({ type: 'buildShip', islandId: home });
      }
    }

    // --- Rewards, and a Shipyard once there is anyone to work in it -----------
    for (const m of view.milestones) if (m.reached && !m.claimed) act({ type: 'claim', milestoneId: m.id });
    // Serve a passing ship when home has plenty of what it wants.
    for (const t of view.traders) {
      const share = (world.islands[home]!.goods[t.good] ?? 0) / Math.max(1, homeView.caps[t.good] ?? 1);
      if (t.canGive >= t.amount - t.delivered && share > 0.6 && act({ type: 'supply', traderId: t.id })) mark('first trader served');
    }
    if (yardDef && (homeView.tiers[yardDef.workforceTier ?? 0]?.count ?? 0) > 0) {
      const now = world.islands[home]!;
      if (!now.buildings.some(b => b.type === yardDef.id)) {
        const price = buildingPrice(homeCtx, now, yardDef);
        want[home] = { ...(want[home] ?? {}), ...shortOf(now, price) };
        const tile = emptyGround(homeCtx, now, yardDef.id);
        if (tile === null && canAfford(now.goods, price)) {
          const shuffle = makeRoom(homeCtx, now, yardDef);
          if (shuffle) act({ type: 'island', islandId: home, action: shuffle });
        }
        if (tile !== null && canAfford(now.goods, price)) {
          if (act({ type: 'island', islandId: home, action: { type: 'build', building: yardDef.id, x: tile % now.gridSize, y: Math.floor(tile / now.gridSize) } })) {
            mark('Shipyard');
          }
        }
      }
    }

    // --- Bringing islands home ----------------------------------------------
    if (!world.sailing && world.islands[home]!.keelRiggedAt !== null) {
      for (const id of colonies) {
        const colony = world.islands[id];
        if (!colony || colony.keelRiggedAt === null) continue;
        const price = sailCost(def, id);
        hold[id] = price;
        if (!canAfford(colony.goods, price)) break;
        const spot = bestBerth(world.islands[home]!, colony);
        if (spot && act({ type: 'sail', islandId: id, side: spot.side, offset: spot.offset })) mark('first sail raised');
        break;
      }
    }

    trace?.(world, view, holding, want);

    // --- Coin: what a player does with full stores and a thin purse ---------
    // A Mooring at home as soon as there are Riggers to run it, and then whatever is filling
    // its store is sold down for coin. Without this the bots could only wait for tax.
    if (money) {
      const post = Object.values(def.defs.buildings).find(b => b.kind === 'tradingPost');
      const now = world.islands[home]!;
      const ctxNow = islandCtx(def, world, home, now);
      if (post && ctxNow && ctxNow.island.buildable.includes(post.id)) {
        if (!now.buildings.some(b => b.type === post.id)) {
          if ((homeView.tiers[post.workforceTier ?? 0]?.count ?? 0) > 0) {
            const price = buildingPrice(ctxNow, now, post);
            const tile = emptyGround(ctxNow, now, post.id);
            if (tile !== null && canAfford(now.goods, price)) {
              if (act({ type: 'island', islandId: home, action: { type: 'build', building: post.id, x: tile % now.gridSize, y: Math.floor(tile / now.gridSize) } })) {
                mark('Mooring');
              }
            }
          }
        } else {
          // Never what is being saved up: for the Keelstone, for a sail, for something wanted.
          const kept = new Set([
            ...Object.keys(hold[home] ?? {}),
            ...Object.keys(want[home] ?? {}),
            ...Object.keys(holding[home] ?? {}),
            ...Object.keys(homeView.keel.required ?? {}),
          ]);
          const purseFull = (now.goods[money] ?? 0) >= (homeView.caps[money] ?? Infinity) * 0.9;
          for (const g of def.defs.goods) {
            if (g.money || !((g.value ?? 0) > 0) || kept.has(g.id) || purseFull) continue;
            const cap = homeView.caps[g.id] ?? 0;
            const have = world.islands[home]!.goods[g.id] ?? 0;
            if (cap > 0 && have >= cap * 0.95) {
              act({ type: 'island', islandId: home, action: { type: 'trade', from: g.id, to: money, amount: Math.floor(cap * 0.2) } });
            }
          }
        }
      }
    }

    // --- Toward the Keelstone -------------------------------------------------
    // The island bot clears when it wants room. On an island that begins with room to spare it
    // would never reach its Keelstone, so a free crew is always sent at whatever lies nearest it.
    for (const id of Object.keys(world.islands)) {
      const v = view.islands[id];
      const run = world.islands[id];
      const ctx = run ? islandCtx(def, world, id, run) : undefined;
      if (!v || !run || !ctx || v.keel.reachable || v.freeCrews === 0 || run.keelRiggedAt !== null) continue;
      const keel = ctx.island.keel;
      const near = v.frontier
        .filter(f => f.affordable && !f.beingCleared)
        .sort((a, b) => Math.abs(a.x - keel.x) + Math.abs(a.y - keel.y) - (Math.abs(b.x - keel.x) + Math.abs(b.y - keel.y)))[0];
      if (near) act({ type: 'island', islandId: id, action: { type: 'startClear', x: near.x, y: near.y } });
    }

    // --- Each island plays itself, around what is being saved ---------------
    for (const id of Object.keys(world.islands)) {
      for (let guard = 0; guard < 20; guard++) {
        const run = world.islands[id];
        const ctx = run ? islandCtx(def, world, id, run) : undefined;
        if (!run || !ctx) break;
        // With the world's purse in hand, as a player has.
        const action = decideHolding(ctx, withPurse(def, world, id, run), ISLAND_POLICY, hold[id] ?? {}, want[id] ?? {});
        if (!action || !act({ type: 'island', islandId: id, action })) break;
      }
    }

    // The player looks at each island in turn, so people can leave any of them.
    const ids = Object.keys(world.islands);
    world = advanceWorld(def, world, THINK_SECONDS, { viewing: ids[turn++ % ids.length] });
  }

  const end = deriveWorld(def, world);
  while (pending.length > 0) people.push({ at: pending.shift()!, counts: end.people.map(p => p.count) });
  let topLevel = 0;
  for (const id in world.islands) for (const b of world.islands[id]!.buildings) topLevel = Math.max(topLevel, b.level);

  return {
    policy: policy.name,
    firsts,
    people,
    ships: world.ships.length,
    islandsHeld: Object.keys(world.islands).length,
    islandsJoined: (world.islands[home]!.parts?.length ?? 1) - 1,
    topLevel,
    endBottleneck: end.islands[home]?.bottleneck ?? null,
  };
}
