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
import { EPSILON, add, canAfford, housingCapacity, powInt, storageCaps, subtract, moneyOf, purseSize } from './rules';
import { endlessId, endlessSky, parseEndless, type EndlessDef } from './endless';
import { SIDES, berth, berthHolds, stitch, type Side } from './join';
import { nextFloat, seedRng } from './rng';
import { createRun } from './run';
import { advance, previewSecond } from './step';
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

/** One of the seasons the sky turns through. */
export interface SeasonDef {
  id: string;
  name: string;
  /** A multiplier on everything made of a good, by good. Goods not named are made as usual. */
  output: Readonly<Record<string, number>>;
}

/**
 * Seasons. The sky has a region for each direction (WorldDef.sectors), and
 * each is in a different season: the first sector is in the first season when
 * the game begins, the second in the second, and so on. Every `seconds` they
 * all move on by one, so nowhere keeps its season. An island has the season
 * of the region it is in. Home can be sailed to another region; nothing else
 * moves.
 */
export interface SeasonRules {
  /** How long a season lasts. */
  seconds: number;
  list: SeasonDef[];
  /** Sailing home to another region: what it costs, and how long with plain sails. */
  voyageCost: Goods;
  voyageSeconds: number;
  /** Better sails, in order: what each costs, and what it multiplies the length of a voyage by. */
  sails: { cost: Goods; time: number }[];
}

export interface WorldRules {
  /** Left out, the sky has no seasons. */
  seasons?: SeasonRules;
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
  /**
   * Passing ships: traders who drift by, ask for a delivery from home and pay
   * in something else. A new one turns up this often (0 switches them off)...
   */
  traderIntervalSeconds: number;
  /** ...waits this long before moving on... */
  traderStaySeconds: number;
  /** ...and no more than this many wait at once. */
  traderMax: number;
  /** A trader asks for this many minutes of what all your islands make of one good, and never less than the minimum. */
  traderMinutes: number;
  traderMinimum: number;
  /** What they pay is worth this many times what they take. */
  traderProfit: number;
  /** Renown earned for each passing ship served and each island brought home. */
  renownPerDeal: number;
  renownPerJoin: number;
  /** What Renown buys. */
  perks: PerkDef[];
}

/**
 * A lasting improvement bought with Renown. Each has levels; `costs` and
 * `values` have one entry per level, and the value in force is the one for the
 * level owned.
 */
export interface PerkDef {
  id: string;
  name: string;
  /**
   * - crew: another clearing crew at home, per level.
   * - shipCapacity: ships carry this many times as much.
   * - shipTime: trips take this many times as long.
   * - traderProfit: added to what passing ships pay.
   * - traderMax: more passing ships can wait at once.
   */
  kind: 'crew' | 'shipCapacity' | 'shipTime' | 'traderProfit' | 'traderMax';
  costs: number[];
  values: number[];
}

export interface MilestoneReward {
  /** Landed at home, even past what its storage holds. */
  goods?: Goods;
  /** More crews for clearing, at home. */
  crews?: number;
}

/** What a challenge asks for. Everything is counted across the whole world, not one island. */
export type ChallengeGoal =
  /** This many citizens of a tier. */
  | { kind: 'people'; tier: number; count: number }
  /** This many of a building bought. Bought, not standing, so merging two does not undo it. */
  | { kind: 'build'; building: string; count: number }
  /** Any building of this level. */
  | { kind: 'level'; level: number }
  | { kind: 'ships'; count: number }
  /** This many islands held or joined, home included. */
  | { kind: 'islands'; count: number }
  /** This many islands found: held, joined or sighted by a scout, home included. */
  | { kind: 'found'; count: number }
  /** This many islands brought home and joined on. */
  | { kind: 'joined'; count: number }
  /** Home's Keelstone rigged. */
  | { kind: 'keel' };

/**
 * One step of the opening: a small thing to do next, and what it pays. They are
 * taken strictly in order, one at a time, and each is paid when claimed.
 */
export interface ChallengeDef {
  id: string;
  goal: ChallengeGoal;
  reward: Goods;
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
  /** Ships tied up at home when the game begins. None when omitted. */
  startShips?: number;
  /** The region home begins in, and so the season it begins with. The first sector when omitted. */
  startSector?: string;
  sky: SkyIslandDef[];
  sectors: string[];
  rules: WorldRules;
  milestones: MilestoneDef[];
  /** The opening challenges, in the order they are set. */
  challenges?: ChallengeDef[];
  /** Islands past the charted ones, generated as they are found. Leave out for a sky that ends. */
  endless?: EndlessDef;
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
  /** Whether the scout got close enough to see what the island's ground is good for. */
  clear: boolean;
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
  /**
   * Sighted islands seen only from a distance: where they are is known, what
   * their ground is good for is not. A scout sent exactly as far as the island
   * lies sees it clearly; one sweeping further sees only that it is there.
   */
  glimpsed: readonly string[];
  ships: readonly Ship[];
  nextShipId: number;
  lastScout: ScoutReport | null;
  /** The island under sail toward home, if any. One at a time. */
  sailing: Sailing | null;
  /** The region home is in. The first sector when omitted. */
  homeSector?: string;
  /** Home under sail to another region, and when it gets there. Until then it has the season of where it was. */
  voyage?: { to: string; arrivesAt: number } | null;
  /** How many sets of better sails home has been given. */
  sails?: number;
  /** The most recent island to join home, and when, for the interface to announce. */
  lastJoin: { islandId: string; at: number } | null;
  /** Milestones whose reward has been claimed. */
  claimed: readonly string[];
  /** How many of the opening challenges have been claimed. They are taken in order. */
  challengesDone?: number;
  /** Passing ships waiting now, when the next is due, and how many have been served in all. */
  traders: readonly Trader[];
  nextTraderAt: number;
  nextTraderId: number;
  tradersServed: number;
  traderRng: number;
  /** The most recent arrival and the most recent completed deal, for the interface to announce. */
  lastTraderAt: number;
  lastDeal: { pays: Goods; at: number } | null;
  /** Renown not yet spent, and the level owned of each perk. */
  renown: number;
  perks: Readonly<Record<string, number>>;
  /** How many islands of the endless sky have been found. */
  generated: number;
}

/** A passing ship waiting off home for a delivery. */
export interface Trader {
  id: number;
  /** What it wants, how much, and how much of that it has been given. */
  good: string;
  amount: number;
  delivered: number;
  /** What it pays when the delivery is complete. Landed at home, even past the storage cap. */
  pays: Goods;
  leavesAt: number;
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
  /** Sail home to another region of the sky, for its season. */
  | { type: 'voyage'; sector: string }
  /** Fit home with the next set of better sails. */
  | { type: 'upgradeSails' }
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
  | { type: 'claim'; milestoneId: string }
  /** Take the reward for the challenge now set, and move on to the next. */
  | { type: 'claimChallenge' }
  /** Give a passing ship what it asks for, from home's stock. Part deliveries count. */
  | { type: 'supply'; traderId: number }
  /** Send a passing ship on its way, to make room for another. */
  | { type: 'dismiss'; traderId: number }
  /** Spend Renown on the next level of a perk. */
  | { type: 'buyPerk'; perkId: string };

export type WorldError =
  | ActionError
  | 'no-such-island'
  | 'no-dock'
  | 'no-such-ship'
  | 'ship-busy'
  | 'bad-sector'
  | 'already-there'
  | 'under-way'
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
  | 'already-claimed'
  | 'no-challenge'
  | 'no-such-trader'
  | 'no-such-perk'
  | 'perk-maxed'
  | 'not-enough-renown';

export type WorldResult = { ok: true; world: World } | { ok: false; error: WorldError };

const fail = (error: WorldError): WorldResult => ({ ok: false, error });

// ---------------------------------------------------------------------------
// Lookups
// ---------------------------------------------------------------------------

/** An island out in the sky, charted or generated, with where it lies and what reaching it costs. */
export function skyOf(def: WorldDef, islandId: string): SkyIslandDef | undefined {
  for (const s of def.sky) if (s.island.id === islandId) return s;
  return endlessSky(def, islandId);
}

export function islandDef(def: WorldDef, islandId: string): IslandDef | undefined {
  if (def.home.id === islandId) return def.home;
  return skyOf(def, islandId)?.island;
}

export function islandName(def: WorldDef, islandId: string): string {
  return islandDef(def, islandId)?.name ?? islandId;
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
/** Islands found so far: every one held or joined, home among them, and every one a scout has sighted. */
export function islandsFound(world: World): number {
  let held = 0;
  for (const id in world.islands) held += Math.max(1, world.islands[id]!.parts?.length ?? 1);
  return held + world.sighted.length;
}

/** The highest tier of citizen the sky found so far allows to settle (see TierDef.minFound). */
export function tierFound(def: WorldDef, world: World): number {
  const found = islandsFound(world);
  let top = 0;
  def.defs.rules.tiers.forEach((tier, i) => {
    if (i === top + 1 && found >= (tier.minFound ?? 0)) top = i;
  });
  return top;
}

/**
 * The rules an island is played under in this world, now: ctxOf, with the
 * highest tier of citizen held to what the sky found so far allows. Everything
 * that acts on an island or shows one should use this.
 */
export function islandCtx(def: WorldDef, world: World, islandId: string, run?: Run): Ctx | undefined {
  const ctx = ctxOf(def, islandId, run);
  if (!ctx) return undefined;
  const top = tierFound(def, world);
  return ctx.island.maxTier <= top ? ctx : { ...ctx, island: { ...ctx.island, maxTier: top } };
}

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

/** True once every charted island has been sighted, landed on or brought home. */
export function chartedSkyKnown(def: WorldDef, world: World): boolean {
  return def.sky.every(s => world.sighted.includes(s.island.id) || s.island.id in world.islands || isJoined(world, s.island.id));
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
  return skyOf(def, islandId)?.sailCost ?? {};
}

function distanceOf(def: WorldDef, islandId: string): number {
  return skyOf(def, islandId)?.distance ?? 0;
}

function isRigged(world: World, islandId: string): boolean {
  return (world.islands[islandId]?.keelRiggedAt ?? null) !== null;
}

/** The value in force of a kind of perk: the fallback when none is owned. Several of a kind multiply or add. */
function perkValue(def: WorldDef, world: World, kind: PerkDef['kind'], fallback: number, combine: 'times' | 'plus'): number {
  let value = fallback;
  for (const perk of def.rules.perks) {
    if (perk.kind !== kind) continue;
    const level = world.perks?.[perk.id] ?? 0;
    if (level <= 0) continue;
    const owned = perk.values[Math.min(level, perk.values.length) - 1] ?? 0;
    value = combine === 'times' ? value * owned : value + owned;
  }
  return value;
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
  const yard = yardFactor(def.rules.shipyardCapacity, shipyardLevel(def, world));
  return Math.floor(perkValue(def, world, 'shipCapacity', def.rules.shipCapacity * yard, 'times'));
}

/** Seconds per unit of distance, with the best Shipyard's improvements. */
function unitSeconds(def: WorldDef, world: World): number {
  const yard = yardFactor(def.rules.shipyardTime, shipyardLevel(def, world));
  return perkValue(def, world, 'shipTime', def.rules.travelSeconds * yard, 'times');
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
    glimpsed: [],
    ships: Array.from({ length: def.startShips ?? 0 }, (_, i): Ship => ({ id: i + 1, home: def.home.id, task: { kind: 'idle' } })),
    nextShipId: (def.startShips ?? 0) + 1,
    lastScout: null,
    sailing: null,
    ...(def.startSector !== undefined && def.sectors.includes(def.startSector) ? { homeSector: def.startSector } : {}),
    lastJoin: null,
    claimed: [],
    traders: [],
    nextTraderAt: def.rules.traderIntervalSeconds,
    nextTraderId: 1,
    tradersServed: 0,
    traderRng: seedRng(seed + 7331),
    lastTraderAt: -1,
    lastDeal: null,
    renown: 0,
    perks: {},
    generated: 0,
  };
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

function withIsland(world: World, islandId: string, run: Run): World {
  return { ...world, islands: { ...world.islands, [islandId]: run } };
}

/**
 * Coin is one purse for the whole world, and it is kept at home. Whatever
 * another island's people have paid in is carried home here.
 */
function gathered(def: WorldDef, world: World): World {
  const money = moneyOf(def.defs);
  const home = world.islands[def.home.id];
  if (money === null || !home) return world;
  let extra = 0;
  let islands: Record<string, Run> | null = null;
  for (const id in world.islands) {
    const run = world.islands[id]!;
    const here = run.goods[money] ?? 0;
    if (id === def.home.id || here <= 0) continue;
    extra += here;
    islands = islands ?? { ...world.islands };
    islands[id] = { ...run, goods: { ...run.goods, [money]: 0 } };
  }
  if (!islands) return world;
  // The purse holds what all the islands' people together let it. What is already in it is never taken away.
  const before = home.goods[money] ?? 0;
  const size = worldPurse(def, world);
  islands[def.home.id] = { ...home, goods: { ...home.goods, [money]: before + extra > size ? Math.max(before, size) : before + extra } };
  return { ...world, islands };
}

/** How much coin the world's one purse holds: every island's share added up. */
export function worldPurse(def: WorldDef, world: World): number {
  let size = 0;
  for (const id in world.islands) {
    const run = world.islands[id]!;
    const ctx = ctxOf(def, id, run);
    if (ctx) size += purseSize(ctx, run.buildings);
  }
  return size;
}

/** An island as its player sees it: with the world's purse to spend from. Home is returned as it is. */
export function withPurse(def: WorldDef, world: World, islandId: string, run: Run): Run {
  const money = moneyOf(def.defs);
  const home = world.islands[def.home.id];
  if (money === null || !home || islandId === def.home.id) return run;
  const purse = home.goods[money] ?? 0;
  return (run.goods[money] ?? 0) === purse ? run : { ...run, goods: { ...run.goods, [money]: purse } };
}

/** After something was done on an island with the purse in hand: what is left of it goes back home. */
function purseReturned(def: WorldDef, world: World, islandId: string, run: Run): World {
  const money = moneyOf(def.defs);
  const home = world.islands[def.home.id];
  if (money === null || !home || islandId === def.home.id) return withIsland(world, islandId, run);
  const left = run.goods[money] ?? 0;
  return {
    ...world,
    islands: {
      ...world.islands,
      [def.home.id]: { ...home, goods: { ...home.goods, [money]: left } },
      [islandId]: { ...run, goods: { ...run.goods, [money]: 0 } },
    },
  };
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

/** How far along a challenge's goal the world is: `have` of `want`. */
export function challengeProgress(def: WorldDef, world: World, goal: ChallengeGoal): { have: number; want: number } {
  const runs = Object.values(world.islands);
  switch (goal.kind) {
    case 'people':
      return { have: Math.floor(peopleCount(def, world)[goal.tier] ?? 0), want: goal.count };
    case 'build':
      // Ones bought, or ones standing: a home that began with one has built it as far as this goes.
      return {
        have: Math.max(
          runs.reduce((n, run) => n + (run.purchases[goal.building] ?? 0), 0),
          runs.reduce((n, run) => n + run.buildings.filter(b => b.type === goal.building).length, 0)
        ),
        want: goal.count,
      };
    case 'level':
      return { have: runs.reduce((top, run) => run.buildings.reduce((t, b) => Math.max(t, b.level), top), 0), want: goal.level };
    case 'ships':
      return { have: world.ships.length, want: goal.count };
    case 'islands':
      return { have: runs.reduce((n, run) => n + Math.max(1, run.parts?.length ?? 1), 0), want: goal.count };
    case 'found':
      return { have: islandsFound(world), want: goal.count };
    case 'joined':
      return { have: Math.max(0, (world.islands[def.home.id]?.parts?.length ?? 1) - 1), want: goal.count };
    case 'keel':
      return { have: world.islands[def.home.id]?.keelRiggedAt != null ? 1 : 0, want: 1 };
  }
}

function currentChallenge(def: WorldDef, world: World): WorldView['challenge'] {
  const index = world.challengesDone ?? 0;
  const list = def.challenges ?? [];
  const challenge = list[index];
  if (!challenge) return null;
  const { have, want } = challengeProgress(def, world, challenge.goal);
  return { id: challenge.id, goal: challenge.goal, have: Math.min(have, want), want, done: have >= want, reward: challenge.reward, index, total: list.length };
}

/** The region an island is in: where home has been sailed to, or where the sky put the island. */
export function sectorOf(def: WorldDef, world: World, islandId: string): string {
  const first = def.sectors[0] ?? '';
  if (islandId === def.home.id) return world.homeSector ?? first;
  return def.sky.find(s => s.island.id === islandId)?.sector ?? parseEndless(islandId)?.sector ?? first;
}

/** The season a region is in at a time (now, when omitted), or null where the sky has none. */
export function seasonIn(def: WorldDef, world: World, sector: string, at = world.time): SeasonDef | null {
  const rules = def.rules.seasons;
  if (!rules || rules.list.length === 0) return null;
  const place = Math.max(0, def.sectors.indexOf(sector));
  return rules.list[(Math.floor(at / rules.seconds) + place) % rules.list.length] ?? null;
}

export function seasonOf(def: WorldDef, world: World, islandId: string): SeasonDef | null {
  return seasonIn(def, world, sectorOf(def, world, islandId));
}

/** Seconds a voyage takes with the sails home has. */
export function voyageSeconds(def: WorldDef, world: World): number {
  const rules = def.rules.seasons;
  if (!rules) return 0;
  let seconds = rules.voyageSeconds;
  for (let i = 0; i < (world.sails ?? 0); i++) seconds *= rules.sails[i]?.time ?? 1;
  return Math.ceil(seconds);
}

export function applyWorldAction(def: WorldDef, world: World, action: WorldAction): WorldResult {
  switch (action.type) {
    case 'voyage': {
      const rules = def.rules.seasons;
      const home = world.islands[def.home.id];
      if (!rules || !home || !def.sectors.includes(action.sector)) return fail('bad-sector');
      if (world.voyage) return fail('under-way');
      if (sectorOf(def, world, def.home.id) === action.sector) return fail('already-there');
      if (!canAfford(home.goods, rules.voyageCost)) return fail('cannot-afford');
      return {
        ok: true,
        world: {
          ...withIsland(world, def.home.id, { ...home, goods: subtract(home.goods, rules.voyageCost) }),
          voyage: { to: action.sector, arrivesAt: world.time + voyageSeconds(def, world) },
        },
      };
    }

    case 'upgradeSails': {
      const rules = def.rules.seasons;
      const home = world.islands[def.home.id];
      const next = rules?.sails[world.sails ?? 0];
      if (!rules || !home || !next) return fail('max-level');
      if (!canAfford(home.goods, next.cost)) return fail('cannot-afford');
      return {
        ok: true,
        world: { ...withIsland(world, def.home.id, { ...home, goods: subtract(home.goods, next.cost) }), sails: (world.sails ?? 0) + 1 },
      };
    }

    case 'island': {
      const run = world.islands[action.islandId];
      const ctx = islandCtx(def, world, action.islandId, run);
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
      const result = applyAction(ctx, withPurse(def, world, action.islandId, run), action.action);
      return result.ok ? { ok: true, world: purseReturned(def, world, action.islandId, result.run) } : fail(result.error);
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
      const target = skyOf(def, action.islandId);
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
      // Coin is not cargo: it is one purse wherever you are.
      const known = (good: string) => def.defs.goods.some(g => g.id === good && !g.money);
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

    case 'claimChallenge': {
      const done = world.challengesDone ?? 0;
      const challenge = def.challenges?.[done];
      if (!challenge) return fail('no-challenge');
      const { have, want } = challengeProgress(def, world, challenge.goal);
      if (have < want) return fail('not-reached');
      const home = world.islands[def.home.id];
      if (!home) return fail('no-such-island');
      return {
        ok: true,
        world: { ...withIsland(world, def.home.id, { ...home, goods: add(home.goods, challenge.reward) }), challengesDone: done + 1 },
      };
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

    case 'supply': {
      const trader = (world.traders ?? []).find(t => t.id === action.traderId);
      if (!trader) return fail('no-such-trader');
      const home = world.islands[def.home.id];
      if (!home) return fail('no-such-island');
      const give = Math.min(trader.amount - trader.delivered, Math.floor((home.goods[trader.good] ?? 0) + EPSILON));
      if (give <= 0) return fail('nothing-to-deliver');
      let goods = subtract(home.goods, { [trader.good]: give });
      const done = trader.delivered + give >= trader.amount;
      if (done) goods = add(goods, trader.pays);
      return {
        ok: true,
        world: {
          ...withIsland(world, def.home.id, { ...home, goods }),
          traders: done
            ? world.traders.filter(t => t.id !== trader.id)
            : world.traders.map(t => (t.id === trader.id ? { ...t, delivered: t.delivered + give } : t)),
          tradersServed: (world.tradersServed ?? 0) + (done ? 1 : 0),
          renown: (world.renown ?? 0) + (done ? def.rules.renownPerDeal : 0),
          lastDeal: done ? { pays: trader.pays, at: world.time } : world.lastDeal ?? null,
        },
      };
    }

    case 'dismiss': {
      if (!(world.traders ?? []).some(t => t.id === action.traderId)) return fail('no-such-trader');
      return { ok: true, world: { ...world, traders: world.traders.filter(t => t.id !== action.traderId) } };
    }

    case 'buyPerk': {
      const perk = def.rules.perks.find(k => k.id === action.perkId);
      if (!perk) return fail('no-such-perk');
      const level = world.perks?.[perk.id] ?? 0;
      const cost = perk.costs[level];
      if (cost === undefined) return fail('perk-maxed');
      if ((world.renown ?? 0) < cost) return fail('not-enough-renown');
      let next: World = { ...world, renown: (world.renown ?? 0) - cost, perks: { ...(world.perks ?? {}), [perk.id]: level + 1 } };
      if (perk.kind === 'crew') {
        // Crews are people, so this one takes effect by adding them, at home.
        const home = next.islands[def.home.id];
        const before = level > 0 ? perk.values[level - 1] ?? 0 : 0;
        const extra = Math.max(0, Math.round((perk.values[level] ?? 0) - before));
        if (home && extra > 0) next = withIsland(next, def.home.id, { ...home, crews: [...home.crews, ...new Array<null>(extra).fill(null)] });
      }
      return { ok: true, world: next };
    }

    case 'sail': {
      const guest = world.islands[action.islandId];
      const host = world.islands[def.home.id];
      if (!guest || !host) return fail('no-such-island');
      const sky = skyOf(def, action.islandId);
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
    const glimpsed = world.glimpsed ?? [];
    // A closer look: an island already glimpsed in this sector, at exactly this range.
    const again = def.sky.find(
      s => s.sector === task.sector && s.distance === task.range && glimpsed.includes(s.island.id)
    );
    if (again) {
      return {
        ...withShip(world, { ...ship, task: { kind: 'idle' } }),
        glimpsed: glimpsed.filter(id => id !== again.island.id),
        lastScout: { sector: task.sector, range: task.range, found: again.island.id, clear: true, at: world.time },
      };
    }
    // Otherwise the nearest island in that sector, within range, that is not already known.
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
    let found = candidates[0]?.island.id ?? null;
    // Seen clearly only if the scout turned back right where the island lies.
    let clear = candidates[0] !== undefined && candidates[0].distance === task.range;
    let generated = world.generated ?? 0;
    // Nothing charted left to find anywhere: a scout at the limit of its reach finds what nobody has charted.
    if (found === null && def.endless && task.range >= scoutReach(def, world) && chartedSkyKnown(def, world)) {
      found = endlessId(world.seed, generated, task.sector);
      clear = true;
      generated += 1;
    }
    return {
      ...withShip(world, { ...ship, task: { kind: 'idle' } }),
      sighted: found ? [...world.sighted, found] : world.sighted,
      glimpsed: found && !clear ? [...glimpsed, found] : glimpsed,
      generated,
      lastScout: { sector: task.sector, range: task.range, found, clear, at: world.time },
    };
  }

  if (task.kind === 'landing') {
    const target = skyOf(def, task.islandId);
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
      glimpsed: (world.glimpsed ?? []).filter(id => id !== task.islandId),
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
  const sky = skyOf(def, sailing.islandId);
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
  return {
    ...world,
    islands,
    ships,
    sailing: null,
    lastJoin: { islandId: sailing.islandId, at: world.time },
    renown: (world.renown ?? 0) + def.rules.renownPerJoin,
  };
}

// ---------------------------------------------------------------------------
// Passing ships
// ---------------------------------------------------------------------------

/** What an island could make with its buildings and the ground it has, cleared or not. */
function makeableOn(ctx: Ctx, run: Run): Set<string> {
  const nodes = new Set(run.tiles.filter(t => !t.gap).map(t => t.node));
  const made = new Set<string>();
  for (let changed = true; changed; ) {
    changed = false;
    for (const id of ctx.island.buildable) {
      const building = ctx.defs.buildings[id];
      if (!building?.produces || made.has(building.produces.good)) continue;
      if (building.requiresNode && !nodes.has(building.requiresNode)) continue;
      if ((building.consumes ?? []).some(c => !made.has(c.good))) continue;
      made.add(building.produces.good);
      changed = true;
    }
  }
  return made;
}

/**
 * A trader turns up. It asks for something you make, sized to how much of it
 * all your islands turn out, and pays more than that is worth in whatever home
 * is shortest of, out of the things your islands could make. Never something
 * you have no way of making: a trader is a way to turn a surplus into a
 * shortage filled, not a way round going to find new ground.
 */
function traderArrives(def: WorldDef, world: World): World {
  const { rules } = def;
  const next: World = { ...world, nextTraderAt: world.time + rules.traderIntervalSeconds };
  if (world.traders.length >= perkValue(def, world, 'traderMax', rules.traderMax, 'plus')) return next;
  const home = world.islands[def.home.id];
  const homeCtx = home ? ctxOf(def, def.home.id, home) : undefined;
  if (!home || !homeCtx) return next;

  const made: Record<string, number> = {};
  const possible = new Set<string>();
  for (const id in world.islands) {
    const run = world.islands[id]!;
    const ctx = ctxOf(def, id, run);
    if (!ctx) continue;
    const tally = previewSecond(ctx, run);
    for (const good in tally.produced) made[good] = (made[good] ?? 0) + (tally.produced[good] ?? 0) * 60;
    for (const good of makeableOn(ctx, run)) possible.add(good);
  }
  const value = (good: string) => def.defs.goods.find(g => g.id === good)?.value ?? 0;
  const wanted = def.defs.goods.filter(g => (made[g.id] ?? 0) > 0 && value(g.id) > 0).map(g => g.id);
  let rng = world.traderRng;
  const roll = nextFloat(rng);
  rng = roll.state;
  if (wanted.length === 0) return { ...next, traderRng: rng };

  const good = wanted[Math.floor(roll.value * wanted.length)] ?? wanted[0]!;
  const size = nextFloat(rng);
  rng = size.state;
  // Between three quarters and one and a quarter of the usual order.
  // Never more than home can hold at once, so an order can always be filled in one go.
  const caps = storageCaps(homeCtx, home.buildings);
  const ordered = Math.round((made[good] ?? 0) * rules.traderMinutes * (0.75 + size.value * 0.5));
  const amount = Math.max(1, Math.min(Math.max(rules.traderMinimum, ordered), Math.floor((caps[good] ?? 0) * 0.9)));

  let payGood: string | null = null;
  let lowest = Infinity;
  for (const g of def.defs.goods) {
    if (g.id === good || g.money || !possible.has(g.id) || value(g.id) <= 0) continue;
    const share = (home.goods[g.id] ?? 0) / Math.max(1, caps[g.id] ?? 1);
    if (share < lowest) {
      lowest = share;
      payGood = g.id;
    }
  }
  if (payGood === null) return { ...next, traderRng: rng };
  const profit = perkValue(def, world, 'traderProfit', rules.traderProfit, 'plus');
  const pays = Math.max(1, Math.round((amount * value(good) * profit) / value(payGood)));

  return {
    ...next,
    traderRng: rng,
    nextTraderId: world.nextTraderId + 1,
    lastTraderAt: world.time,
    traders: [
      ...world.traders,
      { id: world.nextTraderId, good, amount, delivered: 0, pays: { [payGood]: pays }, leavesAt: world.time + rules.traderStaySeconds },
    ],
  };
}

/** Fields added after some saves were made. */
function withTraders(def: WorldDef, world: World): World {
  if (world.traders !== undefined && world.nextTraderAt !== undefined) return world;
  return {
    ...world,
    traders: [],
    nextTraderAt: world.time + def.rules.traderIntervalSeconds,
    nextTraderId: 1,
    tradersServed: 0,
    traderRng: seedRng(world.seed + 7331),
    lastTraderAt: -1,
    lastDeal: null,
  };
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
  let current = withTraders(def, world);
  const trading = def.rules.traderIntervalSeconds > 0;

  while (remaining > 0) {
    // Run up to the next moment a ship arrives somewhere.
    let step = remaining;
    for (const ship of current.ships) {
      const at = eventTime(ship);
      if (at !== null && at > current.time) step = Math.min(step, at - current.time);
    }
    if (trading) {
      if (current.nextTraderAt > current.time) step = Math.min(step, current.nextTraderAt - current.time);
      for (const t of current.traders) if (t.leavesAt > current.time) step = Math.min(step, t.leavesAt - current.time);
    }
    const landfall = current.sailing?.arrivesAt;
    if (landfall !== undefined && landfall > current.time) step = Math.min(step, landfall - current.time);
    // A season holds for the whole of a step: stop at the turn of the season, and when home arrives somewhere new.
    const seasons = def.rules.seasons;
    if (seasons) step = Math.min(step, (Math.floor(current.time / seasons.seconds) + 1) * seasons.seconds - current.time);
    if (current.voyage && current.voyage.arrivesAt > current.time) step = Math.min(step, current.voyage.arrivesAt - current.time);

    const islands: Record<string, Run> = {};
    for (const id in current.islands) {
      const run = current.islands[id]!;
      const ctx = ctxOf(def, id, run);
      const season = seasonOf(def, current, id);
      islands[id] = ctx ? advance(ctx, run, step, { foreground: options.viewing === id, ...(season ? { output: season.output } : {}) }) : run;
    }
    current = gathered(def, { ...current, islands, time: current.time + step });
    remaining -= step;
    if (current.voyage && current.voyage.arrivesAt <= current.time) current = { ...current, homeSector: current.voyage.to, voyage: null };

    for (const ship of current.ships) {
      const at = eventTime(ship);
      if (at !== null && at <= current.time) {
        const fresh = current.ships.find(s => s.id === ship.id);
        if (fresh) current = resolveShip(def, current, fresh);
      }
    }
    if (current.sailing && current.sailing.arrivesAt <= current.time) current = resolveSailing(def, current);
    if (trading) {
      const now = current.time;
      if (current.traders.some(t => t.leavesAt <= now)) {
        current = { ...current, traders: current.traders.filter(t => t.leavesAt > now) };
      }
      if (current.nextTraderAt <= now) current = traderArrives(def, current);
    }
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

/** The seasons as the player needs to see them. Null where the sky has none. */
export interface SeasonsView {
  /** Seconds until every region moves on a season. */
  turnsIn: number;
  /** Each region, the season it is in now and the one it has next. */
  regions: { sector: string; season: SeasonDef; next: SeasonDef; home: boolean }[];
  /** By island id: the region it is in and its season. */
  islands: Record<string, { sector: string; season: SeasonDef }>;
  /** Home under sail, or null. */
  voyage: { to: string; secondsLeft: number } | null;
  voyageCost: Goods;
  voyageSeconds: number;
  /** Sets of better sails fitted, how many there are, and what the next costs and does (null at the top). */
  sails: number;
  sailsMax: number;
  nextSails: { cost: Goods; seconds: number } | null;
}

export interface WorldView {
  islands: Record<string, View>;
  /** Islands found so far, and for each tier of citizen how many it takes before they will settle. */
  discovery: { found: number; tiers: { tier: number; name: string; minFound: number; open: boolean }[] };
  seasons: SeasonsView | null;
  people: PeopleView[];
  milestones: { id: string; tier: number; count: number; reached: boolean; claimed: boolean; reward: MilestoneReward }[];
  /** The opening challenge now set, or null once they are all done. */
  challenge: { id: string; goal: ChallengeGoal; have: number; want: number; done: boolean; reward: Goods; index: number; total: number } | null;
  /** What one ship carries now. */
  shipCapacity: number;
  /** How far a scout can be sent now. */
  scoutReach: number;
  /** Unspent Renown, and each perk with the level owned and what the next costs (null at the top). */
  renown: number;
  perks: { id: string; name: string; kind: PerkDef['kind']; level: number; levels: number; nextCost: number | null; nextValue: number | null }[];
  /** True once the charted sky is all found and scouts at full reach find new islands without end. */
  endless: boolean;
  /** Passing ships waiting, and whether home has anything to give each. */
  traders: (Trader & { canGive: number })[];
  shipPrice: Goods;
  /** Islands with a Skydock, where a ship can be built. */
  docks: string[];
  /** `nodes` is empty while an island has only been glimpsed. */
  sightings: { islandId: string; name: string; sector: string; distance: number; landingKit: Goods; surveyed: boolean; nodes: string[] }[];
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

  const purse = worldPurse(def, world);
  for (const id in world.islands) {
    const run = world.islands[id]!;
    const ctx = islandCtx(def, world, id, run);
    if (!ctx) continue;
    const seen = derive(ctx, withPurse(def, world, id, run), seasonOf(def, world, id)?.output);
    // The purse is the world's: every island shows how much all of them together let it hold.
    const view = seen.coin ? { ...seen, caps: { ...seen.caps, [seen.coin.id]: purse }, coin: { ...seen.coin, cap: purse } } : seen;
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

  const seasonRules = def.rules.seasons;
  let seasons: SeasonsView | null = null;
  if (seasonRules && seasonRules.list.length > 0) {
    const home = sectorOf(def, world, def.home.id);
    const turnsIn = (Math.floor(world.time / seasonRules.seconds) + 1) * seasonRules.seconds - world.time;
    const fitted = world.sails ?? 0;
    const next = seasonRules.sails[fitted];
    seasons = {
      turnsIn,
      regions: def.sectors.map(sector => ({
        sector,
        season: seasonIn(def, world, sector)!,
        next: seasonIn(def, world, sector, world.time + turnsIn)!,
        home: sector === home,
      })),
      islands: Object.fromEntries(
        Object.keys(world.islands).map(id => [id, { sector: sectorOf(def, world, id), season: seasonOf(def, world, id)! }])
      ),
      voyage: world.voyage ? { to: world.voyage.to, secondsLeft: Math.max(0, world.voyage.arrivesAt - world.time) } : null,
      voyageCost: seasonRules.voyageCost,
      voyageSeconds: voyageSeconds(def, world),
      sails: fitted,
      sailsMax: seasonRules.sails.length,
      nextSails: next ? { cost: next.cost, seconds: Math.ceil(voyageSeconds(def, world) * next.time) } : null,
    };
  }

  return {
    islands,
    seasons,
    discovery: {
      found: islandsFound(world),
      tiers: def.defs.rules.tiers.map((t, tier) => ({ tier, name: t.name, minFound: t.minFound ?? 0, open: tier <= tierFound(def, world) })),
    },
    people,
    challenge: currentChallenge(def, world),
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
    renown: world.renown ?? 0,
    perks: def.rules.perks.map(perk => {
      const level = world.perks?.[perk.id] ?? 0;
      return {
        id: perk.id,
        name: perk.name,
        kind: perk.kind,
        level,
        levels: perk.costs.length,
        nextCost: perk.costs[level] ?? null,
        nextValue: perk.values[level] ?? null,
      };
    }),
    endless: def.endless !== undefined && chartedSkyKnown(def, world),
    traders: (world.traders ?? []).map(t => ({
      ...t,
      canGive: Math.min(t.amount - t.delivered, Math.floor(world.islands[def.home.id]?.goods[t.good] ?? 0)),
    })),
    shipPrice: shipPrice(def, world),
    docks,
    sightings: world.sighted.map(id => {
      const sky = skyOf(def, id)!;
      const nodes = [...new Set(sky.island.tiles.map(t => t.node).filter((n): n is NonNullable<typeof n> => !!n))];
      return {
        islandId: id,
        name: sky.island.name,
        sector: sky.sector,
        distance: sky.distance,
        landingKit: sky.landingKit,
        surveyed: !(world.glimpsed ?? []).includes(id),
        nodes: (world.glimpsed ?? []).includes(id) ? [] : nodes,
      };
    }),
  };
}
