/**
 * The world above the islands: every island you hold running at once, the
 * ships that scout, land and carry goods between them, and what has been
 * sighted in the sky.
 *
 * Each island is still a Run with its own rules (step.ts, actions.ts). This
 * file only moves time for all of them together and moves things between them.
 */

import { applyAction } from './actions';
import { derive, type View } from './derive';
import { EPSILON, add, canAfford, housingCapacity, powInt, storageCaps, subtract } from './rules';
import { SIDES, berth, berthHolds, stitch, type Side } from './join';
import { createRun } from './run';
import { advance } from './step';
import type { Action, ActionError, Ctx, GameDefs, Goods, IslandDef, Run } from './types';

// ---------------------------------------------------------------------------
// Definitions
// ---------------------------------------------------------------------------

export interface SkyIslandDef {
  island: IslandDef;
  /** Direction from home. A scout searches one sector at a time. */
  sector: string;
  /** How far out it is. Travel time and scouting range are measured in these. */
  distance: number;
  /** Goods a landing party must bring. They become the island's first stock. */
  landingKit: Goods;
  /** What it takes to rig this island to sail home. Paid from the island's own stock. */
  sailCost: Goods;
}

export interface WorldRules {
  /** Seconds to travel one unit of distance, one way, between islands whose Keelstones are rigged. */
  travelSeconds: number;
  /** Trips touching an island whose Keelstone is unrigged take this many times longer. */
  unriggedFactor: number;
  shipCost: Goods;
  /** Each ship owned multiplies the next one's price by this. */
  shipPriceGrowth: number;
  /**
   * What a ship needs on top of that, by how many ships you already own. The
   * last entry goes on applying. The first must be empty: the first ship has to
   * be buildable from home alone.
   */
  shipFittings: Goods[];
  shipCapacity: number;
  /** Supplies a scout takes, per unit of range. */
  scoutSupplies: Goods;
  maxScoutRange: number;
  /** A ship with nothing to load waits this long before trying again. */
  loadRetrySeconds: number;
  /** Seconds a new ship spends being built before it can be given anything to do. */
  shipBuildSeconds: number;
  /** Seconds an island takes to sail one unit of distance home. */
  sailSeconds: number;
  /**
   * What the best Shipyard anywhere does for every ship, by its level (index 0
   * is level 1): a multiplier on what ships carry, and on how long trips take.
   */
  shipyardCapacity: number[];
  shipyardTime: number[];
  /** How much further a scout can look with the best Shipyard, by its level. */
  shipyardRange: number[];
}

export interface MilestoneReward {
  /** Landed at home, even past what its storage holds. */
  goods?: Goods;
  /** More crews for clearing, at home. */
  crews?: number;
}

export interface MilestoneDef {
  id: string;
  /** Tier index and how many citizens of it, across all islands. */
  tier: number;
  count: number;
  reward?: MilestoneReward;
}

export interface WorldDef {
  defs: GameDefs;
  home: IslandDef;
  sky: SkyIslandDef[];
  sectors: string[];
  rules: WorldRules;
  milestones: MilestoneDef[];
}

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

export type ShipTask =
  | { kind: 'idle' }
  | { kind: 'scout'; sector: string; range: number; returnsAt: number }
  | { kind: 'landing'; islandId: string; arrivesAt: number }
  /** Still on the slip at its Skydock. */
  | { kind: 'building'; readyAt: number }
  | {
      kind: 'route';
      from: string;
      to: string;
      good: string;
      returnGood: string | null;
      /** Where the ship is headed, or 'loading' while it waits at `from` for something to carry. */
      leg: 'out' | 'back' | 'loading';
      arrivesAt: number;
      cargoGood: string | null;
      cargo: number;
    };

export interface Ship {
  id: number;
  /** The island it was built at. Scouts and landings draw supplies from here. */
  home: string;
  task: ShipTask;
}

export interface ScoutReport {
  sector: string;
  range: number;
  /** Island found, or null when the trip turned up nothing. */
  found: string | null;
  at: number;
}

export interface World {
  seed: number;
  /** Whole seconds since the first landing. */
  time: number;
  /** Islands you hold, by id. */
  islands: Readonly<Record<string, Run>>;
  /** Islands seen by a scout and not yet landed on. */
  sighted: readonly string[];
  ships: readonly Ship[];
  nextShipId: number;
  lastScout: ScoutReport | null;
  /** The island under sail toward home, if any. One at a time. */
  sailing: Sailing | null;
  /** The most recent island to join home, and when, for the interface to announce. */
  lastJoin: { islandId: string; at: number } | null;
  /** Milestones whose reward has been claimed. */
  claimed: readonly string[];
}

export interface Sailing {
  islandId: string;
  /** Where it will be set against home. See join.ts. */
  side: Side;
  offset: number;
  arrivesAt: number;
}

export type WorldAction =
  /** Anything done on one island. */
  | { type: 'island'; islandId: string; action: Action }
  | { type: 'buildShip'; islandId: string }
  | { type: 'scout'; shipId: number; sector: string; range: number }
  | { type: 'land'; shipId: number; islandId: string }
  | { type: 'setRoute'; shipId: number; from: string; to: string; good: string; returnGood?: string }
  /** Take a ship off its route. Whatever it is carrying is put back where it came from. */
  | { type: 'recall'; shipId: number }
  /**
   * Rig an island and sail it home, to be joined on at the given side. It keeps
   * working on the way. There is no turning back and no moving it afterwards.
   */
  | { type: 'sail'; islandId: string; side: Side; offset: number }
  /** Take the reward for a milestone your people have reached. */
  | { type: 'claim'; milestoneId: string };

export type WorldError =
  | ActionError
  | 'no-such-island'
  | 'no-dock'
  | 'no-such-ship'
  | 'ship-busy'
  | 'bad-sector'
  | 'bad-range'
  | 'not-sighted'
  | 'bad-route'
  | 'ship-idle'
  | 'dock-in-use'
  | 'is-home'
  | 'keel-unrigged'
  | 'home-unrigged'
  | 'already-sailing'
  | 'bad-berth'
  | 'no-such-milestone'
  | 'not-reached'
  | 'already-claimed';

export type WorldResult = { ok: true; world: World } | { ok: false; error: WorldError };

const fail = (error: WorldError): WorldResult => ({ ok: false, error });

// ---------------------------------------------------------------------------
// Lookups
// ---------------------------------------------------------------------------

export function islandDef(def: WorldDef, islandId: string): IslandDef | undefined {
  if (def.home.id === islandId) return def.home;
  return def.sky.find(s => s.island.id === islandId)?.island;
}

const composites = new WeakMap<WorldDef, Map<string, IslandDef>>();

/**
 * The definition a run is played under. For an island on its own that is its
 * own definition. For a joined island it is put together from every island in
 * it: anything buildable on one is buildable on all of it, storage and landing
 * parties add up, and the highest citizen tier any of them allows applies.
 *
 * Pass the run whenever there is one. Without it a joined island would be read
 * as the island it started as.
 */
export function ctxOf(def: WorldDef, islandId: string, run?: Run): Ctx | undefined {
  const base = islandDef(def, islandId);
  if (!base) return undefined;
  const parts = run?.parts;
  if (!run || !parts || parts.length < 2) return { defs: def.defs, island: base };

  const key = `${islandId}|${run.gridSize}|${parts.map(p => `${p.islandId}@${p.x},${p.y}`).join('|')}`;
  let cache = composites.get(def);
  if (!cache) composites.set(def, (cache = new Map()));
  let island = cache.get(key);
  if (!island) {
    const self = parts.find(p => p.islandId === islandId) ?? { x: 0, y: 0 };
    const others = parts
      .filter(p => p.islandId !== islandId)
      .map(p => islandDef(def, p.islandId))
      .filter((d): d is IslandDef => d !== undefined);
    const baseCaps: Record<string, number> = { ...base.baseCaps };
    for (const other of others) {
      for (const good in other.baseCaps) baseCaps[good] = (baseCaps[good] ?? 0) + (other.baseCaps[good] ?? 0);
    }
    island = {
      ...base,
      gridSize: run.gridSize,
      // Only read when an island is first created. A joined island never is.
      tiles: [],
      keel: { ...base.keel, x: base.keel.x + self.x, y: base.keel.y + self.y },
      buildable: [...new Set([...base.buildable, ...others.flatMap(o => o.buildable)])],
      maxTier: others.reduce((max, o) => Math.max(max, o.maxTier), base.maxTier),
      start: {
        ...base.start,
        baseWorkforce: others.reduce((sum, o) => sum + o.start.baseWorkforce, base.start.baseWorkforce),
      },
      baseCaps,
    };
    cache.set(key, island);
  }
  return { defs: def.defs, island };
}

/** True once an island has been joined onto another and is no longer a place of its own. */
export function isJoined(world: World, islandId: string): boolean {
  for (const id in world.islands) {
    if (id !== islandId && world.islands[id]!.parts?.some(p => p.islandId === islandId)) return true;
  }
  return false;
}

/** How long an island takes to sail home. */
export function sailSeconds(def: WorldDef, islandId: string): number {
  return Math.ceil(Math.max(1, distanceOf(def, islandId)) * def.rules.sailSeconds);
}

export function sailCost(def: WorldDef, islandId: string): Goods {
  return def.sky.find(s => s.island.id === islandId)?.sailCost ?? {};
}

function distanceOf(def: WorldDef, islandId: string): number {
  return def.sky.find(s => s.island.id === islandId)?.distance ?? 0;
}

function isRigged(world: World, islandId: string): boolean {
  return (world.islands[islandId]?.keelRiggedAt ?? null) !== null;
}

/** The level of the best Shipyard on any island you hold. 0 without one. */
export function shipyardLevel(def: WorldDef, world: World): number {
  let best = 0;
  for (const id in world.islands) {
    for (const b of world.islands[id]!.buildings) {
      if (def.defs.buildings[b.type]?.kind === 'shipyard' && b.level > best) best = b.level;
    }
  }
  return best;
}

function yardFactor(table: number[], level: number): number {
  return level <= 0 ? 1 : table[Math.min(level, table.length) - 1] ?? 1;
}

/** How far a scout can be sent: further with a Shipyard. */
export function scoutReach(def: WorldDef, world: World): number {
  const level = shipyardLevel(def, world);
  const bonus = level <= 0 ? 0 : def.rules.shipyardRange[Math.min(level, def.rules.shipyardRange.length) - 1] ?? 0;
  return def.rules.maxScoutRange + bonus;
}

/** What one ship carries, with the best Shipyard's improvements. */
export function shipCapacity(def: WorldDef, world: World): number {
  return Math.floor(def.rules.shipCapacity * yardFactor(def.rules.shipyardCapacity, shipyardLevel(def, world)));
}

/** Seconds per unit of distance, with the best Shipyard's improvements. */
function unitSeconds(def: WorldDef, world: World): number {
  return def.rules.travelSeconds * yardFactor(def.rules.shipyardTime, shipyardLevel(def, world));
}

/** One-way travel time between two islands. Unrigged Keelstones make ships slow. */
export function travelSeconds(def: WorldDef, world: World, a: string, b: string): number {
  const units = Math.max(1, distanceOf(def, a) + distanceOf(def, b));
  const slow = isRigged(world, a) && isRigged(world, b) ? 1 : def.rules.unriggedFactor;
  return Math.ceil(units * unitSeconds(def, world) * slow);
}

/** How many citizens of each tier there are across every island. */
export function peopleCount(def: WorldDef, world: World): number[] {
  const counts = def.defs.rules.tiers.map(() => 0);
  for (const id in world.islands) {
    const citizens = world.islands[id]!.citizens;
    for (let tier = 0; tier < counts.length; tier++) counts[tier] = (counts[tier] ?? 0) + Math.floor(citizens[tier] ?? 0);
  }
  return counts;
}

export function shipPrice(def: WorldDef, world: World): Goods {
  const factor = powInt(def.rules.shipPriceGrowth, world.ships.length);
  const price: Record<string, number> = {};
  for (const good in def.rules.shipCost) price[good] = Math.ceil((def.rules.shipCost[good] ?? 0) * factor - EPSILON);
  const fittings = def.rules.shipFittings;
  return add(price, fittings[Math.min(world.ships.length, fittings.length - 1)] ?? {});
}

export function scoutCost(def: WorldDef, range: number): Goods {
  const cost: Record<string, number> = {};
  for (const good in def.rules.scoutSupplies) cost[good] = (def.rules.scoutSupplies[good] ?? 0) * range;
  return cost;
}

/** How long a scouting trip of this range takes, out and back. */
export function scoutSeconds(def: WorldDef, world: World, home: string, range: number): number {
  const slow = isRigged(world, home) ? 1 : def.rules.unriggedFactor;
  return Math.ceil(2 * range * unitSeconds(def, world) * slow);
}

function hasDock(def: WorldDef, run: Run): boolean {
  return run.buildings.some(b => def.defs.buildings[b.type]?.kind === 'dock');
}

// ---------------------------------------------------------------------------
// Creation
// ---------------------------------------------------------------------------

export function createWorld(def: WorldDef, seed: number): World {
  return {
    seed,
    time: 0,
    islands: { [def.home.id]: createRun({ defs: def.defs, island: def.home }, seed) },
    sighted: [],
    ships: [],
    nextShipId: 1,
    lastScout: null,
    sailing: null,
    lastJoin: null,
    claimed: [],
  };
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

function withIsland(world: World, islandId: string, run: Run): World {
  return { ...world, islands: { ...world.islands, [islandId]: run } };
}

function withShip(world: World, ship: Ship): World {
  return { ...world, ships: world.ships.map(s => (s.id === ship.id ? ship : s)) };
}

/** Load up to a shipful of a good, leaving the island with whole units only removed. */
function load(run: Run, good: string | null, capacity: number): { run: Run; amount: number } {
  if (good === null) return { run, amount: 0 };
  const amount = Math.min(capacity, Math.floor((run.goods[good] ?? 0) + EPSILON));
  if (amount <= 0) return { run, amount: 0 };
  return { run: { ...run, goods: subtract(run.goods, { [good]: amount }) }, amount };
}

/** Unload what fits under the island's storage cap. Returns what would not fit. */
function unload(ctx: Ctx, run: Run, good: string | null, amount: number): { run: Run; left: number } {
  if (good === null || amount <= 0) return { run, left: 0 };
  const cap = storageCaps(ctx, run.buildings)[good] ?? 0;
  const room = Math.max(0, Math.floor(cap - (run.goods[good] ?? 0)));
  const put = Math.min(amount, room);
  if (put <= 0) return { run, left: amount };
  return { run: { ...run, goods: add(run.goods, { [good]: put }) }, left: amount - put };
}

export function applyWorldAction(def: WorldDef, world: World, action: WorldAction): WorldResult {
  switch (action.type) {
    case 'island': {
      const run = world.islands[action.islandId];
      const ctx = ctxOf(def, action.islandId, run);
      if (!run || !ctx) return fail('no-such-island');
      // Ships need somewhere to come home to: an island's last Skydock stays while it has ships.
      if (action.action.type === 'demolish') {
        const id = action.action.id;
        const isDock = (type: string) => def.defs.buildings[type]?.kind === 'dock';
        const target = run.buildings.find(b => b.id === id);
        if (
          target &&
          isDock(target.type) &&
          !run.buildings.some(b => b.id !== id && isDock(b.type)) &&
          world.ships.some(s => s.home === action.islandId)
        ) {
          return fail('dock-in-use');
        }
      }
      const result = applyAction(ctx, run, action.action);
      return result.ok ? { ok: true, world: withIsland(world, action.islandId, result.run) } : fail(result.error);
    }

    case 'buildShip': {
      const run = world.islands[action.islandId];
      if (!run) return fail('no-such-island');
      if (!hasDock(def, run)) return fail('no-dock');
      const price = shipPrice(def, world);
      if (!canAfford(run.goods, price)) return fail('cannot-afford');
      const wait = def.rules.shipBuildSeconds;
      const ship: Ship = {
        id: world.nextShipId,
        home: action.islandId,
        task: wait > 0 ? { kind: 'building', readyAt: world.time + Math.ceil(wait) } : { kind: 'idle' },
      };
      return {
        ok: true,
        world: {
          ...withIsland(world, action.islandId, { ...run, goods: subtract(run.goods, price) }),
          ships: [...world.ships, ship],
          nextShipId: world.nextShipId + 1,
        },
      };
    }

    case 'scout': {
      const ship = world.ships.find(s => s.id === action.shipId);
      if (!ship) return fail('no-such-ship');
      if (ship.task.kind !== 'idle') return fail('ship-busy');
      if (!def.sectors.includes(action.sector)) return fail('bad-sector');
      if (!Number.isInteger(action.range) || action.range < 1 || action.range > scoutReach(def, world)) {
        return fail('bad-range');
      }
      const home = world.islands[ship.home];
      if (!home) return fail('no-such-island');
      const cost = scoutCost(def, action.range);
      if (!canAfford(home.goods, cost)) return fail('cannot-afford');
      const returnsAt = world.time + scoutSeconds(def, world, ship.home, action.range);
      return {
        ok: true,
        world: withShip(withIsland(world, ship.home, { ...home, goods: subtract(home.goods, cost) }), {
          ...ship,
          task: { kind: 'scout', sector: action.sector, range: action.range, returnsAt },
        }),
      };
    }

    case 'land': {
      const ship = world.ships.find(s => s.id === action.shipId);
      if (!ship) return fail('no-such-ship');
      if (ship.task.kind !== 'idle') return fail('ship-busy');
      const target = def.sky.find(s => s.island.id === action.islandId);
      if (!target || !world.sighted.includes(action.islandId)) return fail('not-sighted');
      const home = world.islands[ship.home];
      if (!home) return fail('no-such-island');
      if (!canAfford(home.goods, target.landingKit)) return fail('cannot-afford');
      // The target's Keelstone is unrigged, so this trip is always a slow one.
      const units = Math.max(1, distanceOf(def, ship.home) + target.distance);
      const arrivesAt = world.time + Math.ceil(units * unitSeconds(def, world) * def.rules.unriggedFactor);
      return {
        ok: true,
        world: withShip(
          withIsland(world, ship.home, { ...home, goods: subtract(home.goods, target.landingKit) }),
          { ...ship, task: { kind: 'landing', islandId: action.islandId, arrivesAt } }
        ),
      };
    }

    case 'setRoute': {
      const ship = world.ships.find(s => s.id === action.shipId);
      if (!ship) return fail('no-such-ship');
      if (ship.task.kind !== 'idle') return fail('ship-busy');
      const from = world.islands[action.from];
      if (!from || !world.islands[action.to] || action.from === action.to) return fail('bad-route');
      const known = (good: string) => def.defs.goods.some(g => g.id === good);
      if (!known(action.good) || (action.returnGood !== undefined && !known(action.returnGood))) return fail('bad-route');

      const loaded = load(from, action.good, shipCapacity(def, world));
      const sailing = loaded.amount > 0;
      return {
        ok: true,
        world: withShip(withIsland(world, action.from, loaded.run), {
          ...ship,
          task: {
            kind: 'route',
            from: action.from,
            to: action.to,
            good: action.good,
            returnGood: action.returnGood ?? null,
            leg: sailing ? 'out' : 'loading',
            arrivesAt:
              world.time + (sailing ? travelSeconds(def, world, action.from, action.to) : def.rules.loadRetrySeconds),
            cargoGood: sailing ? action.good : null,
            cargo: loaded.amount,
          },
        }),
      };
    }

    case 'recall': {
      const ship = world.ships.find(s => s.id === action.shipId);
      if (!ship) return fail('no-such-ship');
      if (ship.task.kind !== 'route') return fail('ship-idle');
      const task = ship.task;
      let next = withShip(world, { ...ship, task: { kind: 'idle' } });
      // Cargo goes back to the island it was loaded at. Nothing is lost to a recall.
      if (task.cargo > 0 && task.cargoGood !== null) {
        const origin = task.cargoGood === task.good ? task.from : task.to;
        const run = next.islands[origin];
        if (run) next = withIsland(next, origin, { ...run, goods: add(run.goods, { [task.cargoGood]: task.cargo }) });
      }
      return { ok: true, world: next };
    }

    case 'claim': {
      const milestone = def.milestones.find(m => m.id === action.milestoneId);
      if (!milestone) return fail('no-such-milestone');
      if ((world.claimed ?? []).includes(milestone.id)) return fail('already-claimed');
      if ((peopleCount(def, world)[milestone.tier] ?? 0) < milestone.count) return fail('not-reached');
      const home = world.islands[def.home.id];
      if (!home) return fail('no-such-island');
      const reward = milestone.reward ?? {};
      const paid: Run = {
        ...home,
        goods: reward.goods ? add(home.goods, reward.goods) : home.goods,
        crews: reward.crews ? [...home.crews, ...new Array<null>(reward.crews).fill(null)] : home.crews,
      };
      return {
        ok: true,
        world: { ...withIsland(world, def.home.id, paid), claimed: [...(world.claimed ?? []), milestone.id] },
      };
    }

    case 'sail': {
      const guest = world.islands[action.islandId];
      const host = world.islands[def.home.id];
      if (!guest || !host) return fail('no-such-island');
      const sky = def.sky.find(s => s.island.id === action.islandId);
      if (!sky) return fail('is-home');
      if ((world.sailing ?? null) !== null) return fail('already-sailing');
      if (guest.keelRiggedAt === null) return fail('keel-unrigged');
      // Home's Keelstone is what a newcomer is made fast to.
      if (host.keelRiggedAt === null) return fail('home-unrigged');
      if (!SIDES.includes(action.side) || !Number.isInteger(action.offset)) return fail('bad-berth');
      if (!berthHolds(host, guest, berth(host, guest, action.side, action.offset))) return fail('bad-berth');
      if (!canAfford(guest.goods, sky.sailCost)) return fail('cannot-afford');
      return {
        ok: true,
        world: {
          ...withIsland(world, action.islandId, { ...guest, goods: subtract(guest.goods, sky.sailCost) }),
          sailing: {
            islandId: action.islandId,
            side: action.side,
            offset: action.offset,
            arrivesAt: world.time + sailSeconds(def, action.islandId),
          },
        },
      };
    }
  }
}

// ---------------------------------------------------------------------------
// Time
// ---------------------------------------------------------------------------

function eventTime(ship: Ship): number | null {
  switch (ship.task.kind) {
    case 'idle':
      return null;
    case 'scout':
      return ship.task.returnsAt;
    case 'building':
      return ship.task.readyAt;
    case 'landing':
      return ship.task.arrivesAt;
    case 'route':
      return ship.task.arrivesAt;
  }
}

/** Something a ship did while time passed. For the interface to announce. */
function resolveShip(def: WorldDef, world: World, ship: Ship): World {
  const task = ship.task;

  if (task.kind === 'building') return withShip(world, { ...ship, task: { kind: 'idle' } });

  if (task.kind === 'scout') {
    // The nearest island in that sector, within range, that is not already known.
    const candidates = def.sky
      .filter(
        s =>
          s.sector === task.sector &&
          s.distance <= task.range &&
          !world.sighted.includes(s.island.id) &&
          !(s.island.id in world.islands) &&
          !isJoined(world, s.island.id)
      )
      .sort((a, b) => a.distance - b.distance);
    const found = candidates[0]?.island.id ?? null;
    return {
      ...withShip(world, { ...ship, task: { kind: 'idle' } }),
      sighted: found ? [...world.sighted, found] : world.sighted,
      lastScout: { sector: task.sector, range: task.range, found, at: world.time },
    };
  }

  if (task.kind === 'landing') {
    const target = def.sky.find(s => s.island.id === task.islandId);
    if (!target || task.islandId in world.islands || isJoined(world, task.islandId)) {
      return withShip(world, { ...ship, task: { kind: 'idle' } });
    }
    // A different seed per island, so their finds differ.
    const run = createRun({ defs: def.defs, island: target.island }, world.seed + Object.keys(world.islands).length * 7919);
    const landed: Run = { ...run, goods: add(run.goods, target.landingKit) };
    return {
      ...withShip(world, { ...ship, task: { kind: 'idle' } }),
      islands: { ...world.islands, [task.islandId]: landed },
      sighted: world.sighted.filter(id => id !== task.islandId),
    };
  }

  if (task.kind !== 'route') return world;

  let from = world.islands[task.from];
  let to = world.islands[task.to];
  const fromCtx = ctxOf(def, task.from, from);
  const toCtx = ctxOf(def, task.to, to);
  if (!fromCtx || !toCtx || !from || !to) return withShip(world, { ...ship, task: { kind: 'idle' } });
  const capacity = shipCapacity(def, world);

  if (task.leg === 'out') {
    // Arrived at the far end: unload, and take the return good if there is room aboard.
    const dropped = unload(toCtx, to, task.cargoGood, task.cargo);
    to = dropped.run;
    let cargoGood: string | null = dropped.left > 0 ? task.cargoGood : null;
    let cargo = dropped.left;
    if (cargo === 0 && task.returnGood !== null) {
      const taken = load(to, task.returnGood, capacity);
      to = taken.run;
      cargo = taken.amount;
      cargoGood = taken.amount > 0 ? task.returnGood : null;
    }
    const next = withIsland(world, task.to, to);
    return withShip(next, {
      ...ship,
      task: { ...task, leg: 'back', cargoGood, cargo, arrivesAt: world.time + travelSeconds(def, next, task.to, task.from) },
    });
  }

  // Back at the start, or still waiting there: unload anything aboard, then load.
  if (task.cargo > 0) {
    // Whatever comes home is never thrown away, even past the cap.
    from = { ...from, goods: add(from.goods, { [task.cargoGood ?? task.good]: task.cargo }) };
  }
  const taken = load(from, task.good, capacity);
  const next = withIsland(world, task.from, taken.run);
  if (taken.amount > 0) {
    return withShip(next, {
      ...ship,
      task: {
        ...task,
        leg: 'out',
        cargoGood: task.good,
        cargo: taken.amount,
        arrivesAt: world.time + travelSeconds(def, next, task.from, task.to),
      },
    });
  }
  return withShip(next, {
    ...ship,
    task: { ...task, leg: 'loading', cargoGood: null, cargo: 0, arrivesAt: world.time + def.rules.loadRetrySeconds },
  });
}

/**
 * The island under sail has arrived: make it part of home. Ships that served
 * it now serve home; a route between the two has nothing left to do.
 */
function resolveSailing(def: WorldDef, world: World): World {
  const sailing = world.sailing;
  if (!sailing) return world;
  const home = def.home.id;
  const host = world.islands[home];
  const guest = world.islands[sailing.islandId];
  const sky = def.sky.find(s => s.island.id === sailing.islandId);
  if (!host || !guest || !sky) return { ...world, sailing: null };

  let joined = stitch(host, guest, sky.island, berth(host, guest, sailing.side, sailing.offset));
  const moved = (id: string) => (id === sailing.islandId ? home : id);
  const ships = world.ships.map((ship): Ship => {
    const task = ship.task;
    if (task.kind !== 'route') return { ...ship, home: moved(ship.home) };
    const from = moved(task.from);
    const to = moved(task.to);
    if (from !== to) return { ...ship, home: moved(ship.home), task: { ...task, from, to } };
    // Nothing is lost: whatever was aboard is landed on the joined island.
    if (task.cargo > 0 && task.cargoGood !== null) {
      joined = { ...joined, goods: add(joined.goods, { [task.cargoGood]: task.cargo }) };
    }
    return { ...ship, home: moved(ship.home), task: { kind: 'idle' } };
  });

  const islands: Record<string, Run> = {};
  for (const id in world.islands) if (id !== sailing.islandId) islands[id] = world.islands[id]!;
  islands[home] = joined;
  return { ...world, islands, ships, sailing: null, lastJoin: { islandId: sailing.islandId, at: world.time } };
}

export interface AdvanceWorldOptions {
  /**
   * The island on screen, if the app is open. Only that island counts the time
   * as open-app time (for Drift Crates and citizens leaving).
   */
  viewing?: string;
}

/** Move every island and every ship forward by whole seconds. */
export function advanceWorld(def: WorldDef, world: World, seconds: number, options: AdvanceWorldOptions = {}): World {
  let remaining = Math.floor(seconds);
  if (!(remaining > 0)) return world;
  let current = world;

  while (remaining > 0) {
    // Run up to the next moment a ship arrives somewhere.
    let step = remaining;
    for (const ship of current.ships) {
      const at = eventTime(ship);
      if (at !== null && at > current.time) step = Math.min(step, at - current.time);
    }
    const landfall = current.sailing?.arrivesAt;
    if (landfall !== undefined && landfall > current.time) step = Math.min(step, landfall - current.time);

    const islands: Record<string, Run> = {};
    for (const id in current.islands) {
      const run = current.islands[id]!;
      const ctx = ctxOf(def, id, run);
      islands[id] = ctx ? advance(ctx, run, step, { foreground: options.viewing === id }) : run;
    }
    current = { ...current, islands, time: current.time + step };
    remaining -= step;

    for (const ship of current.ships) {
      const at = eventTime(ship);
      if (at !== null && at <= current.time) {
        const fresh = current.ships.find(s => s.id === ship.id);
        if (fresh) current = resolveShip(def, current, fresh);
      }
    }
    if (current.sailing && current.sailing.arrivesAt <= current.time) current = resolveSailing(def, current);
  }
  return current;
}

// ---------------------------------------------------------------------------
// Derived view
// ---------------------------------------------------------------------------

export interface PeopleView {
  tier: number;
  name: string;
  /** Across every island. */
  count: number;
  capacity: number;
  /** True when every island housing this tier is meeting all its needs. */
  supplied: boolean;
}

export interface WorldView {
  islands: Record<string, View>;
  people: PeopleView[];
  milestones: { id: string; tier: number; count: number; reached: boolean; claimed: boolean; reward: MilestoneReward }[];
  /** What one ship carries now. */
  shipCapacity: number;
  /** How far a scout can be sent now. */
  scoutReach: number;
  shipPrice: Goods;
  /** Islands with a Skydock, where a ship can be built. */
  docks: string[];
  sightings: { islandId: string; name: string; sector: string; distance: number; landingKit: Goods; nodes: string[] }[];
}

export function deriveWorld(def: WorldDef, world: World): WorldView {
  const islands: Record<string, View> = {};
  const people: PeopleView[] = def.defs.rules.tiers.map((t, tier) => ({
    tier,
    name: t.name,
    count: 0,
    capacity: 0,
    supplied: true,
  }));
  const docks: string[] = [];

  for (const id in world.islands) {
    const run = world.islands[id]!;
    const ctx = ctxOf(def, id, run);
    if (!ctx) continue;
    const view = derive(ctx, run);
    islands[id] = view;
    if (hasDock(def, run)) docks.push(id);
    const capacity = housingCapacity(ctx, run.buildings);
    for (const p of people) {
      const t = view.tiers[p.tier];
      if (!t) continue;
      p.count += t.count;
      p.capacity += capacity[p.tier] ?? 0;
      if (t.capacity > 0 && t.unmet.length > 0) p.supplied = false;
    }
  }
  for (const p of people) if (p.count === 0) p.supplied = false;

  return {
    islands,
    people,
    milestones: def.milestones.map(m => ({
      id: m.id,
      tier: m.tier,
      count: m.count,
      reached: (people[m.tier]?.count ?? 0) >= m.count,
      claimed: (world.claimed ?? []).includes(m.id),
      reward: m.reward ?? {},
    })),
    shipCapacity: shipCapacity(def, world),
    scoutReach: scoutReach(def, world),
    shipPrice: shipPrice(def, world),
    docks,
    sightings: world.sighted.map(id => {
      const sky = def.sky.find(s => s.island.id === id)!;
      const nodes = [...new Set(sky.island.tiles.map(t => t.node).filter((n): n is NonNullable<typeof n> => !!n))];
      return {
        islandId: id,
        name: sky.island.name,
        sector: sky.sector,
        distance: sky.distance,
        landingKit: sky.landingKit,
        nodes,
      };
    }),
  };
}
