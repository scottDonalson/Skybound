/**
 * Time. `advance` moves a run forward by whole seconds and never reads a clock.
 *
 * It steps one second at a time. That is simple enough to be obviously correct,
 * and measured fast enough: eight hours of a mid-game island takes about 30 ms
 * on a desktop (tools/balance/src/perf.ts). The one shortcut is exact: once a
 * second changes nothing, no later second can, so the rest are skipped.
 */

import {
  moneyOf,
  upkeepOf,
  crewOf,
  haulLosses,
  housingCapacity,
  outputBonuses,
  outputMultiplier,
  storageCaps,
  workforceDemand,
  workforceSupply,
  workforceNeeded,
  workforceTier,
} from './rules';
import type { Clearing, Ctx, GameDefs, Goods, Run, Tile } from './types';

export type StallReason = 'storage-full' | 'no-input' | 'no-workers' | 'paused';

/** What happened in one simulated second. Used for the rates shown to the player. */
export interface Tally {
  produced: Record<string, number>;
  consumed: Record<string, number>;
  /** Building id to the reason it made nothing. */
  stalled: Record<number, StallReason>;
  /** Building id to what it made this second. */
  output: Record<number, number>;
  /** Building id to how each of its three jobs went this second. Workplaces that are switched on only. */
  work: Record<number, Work>;
  /** Coin this second: what people paid in tax, and what the buildings cost to keep. */
  tax: number;
  upkeep: number;
  /** Per citizen tier. */
  staffing: number[];
  /** Per tier: how fully the workplaces that are not vital are staffed. See vitalGoods. */
  restStaffing: number[];
  workforceSupply: number[];
  workforceDemand: number[];
}

/**
 * A workplace's three jobs, each as a share of what it could do, 0 to 1. Its
 * output is the three multiplied together (and by its layout bonus).
 */
export interface Work {
  /** Bringing in: how much of the inputs it asked for were there to take. 1 when it needs none. */
  intake: number;
  /** Working: how many of the workers it needs it has. */
  staffed: number;
  /** Sending out: how much of what it could make there is room to store. */
  room: number;
}

interface Producer {
  id: number;
  tier: number;
  out: string;
  /** Per second at full staffing, before layout bonuses. */
  outPerSecond: number;
  /** Makes something people live on, or an input to it: staffed before anything else. */
  vital: boolean;
  /** 1 + layout bonus. Applies to output only. */
  bonus: number;
  /** The same in its two parts: what neighbours add, and what haul distance takes. */
  adj: number;
  loss: number;
  /** Crew points on the three jobs, and which station is the one that breaks. */
  crew: readonly number[];
  weak: number;
  /** Where its stations stood when this stretch of time began. */
  worked: readonly number[];
  wear: number;
  found: number;
  inputs: { good: string; perSecond: number }[];
}

const vitalCache = new WeakMap<GameDefs, Set<string>>();

/**
 * What people live on: every good any tier needs, and everything those are
 * made from. When there are too few workers to go round, the buildings making
 * these are staffed first. Without that, a shortage feeds itself: short of
 * water, people leave; with fewer people, less water is made.
 */
export function vitalGoods(defs: GameDefs): Set<string> {
  let vital = vitalCache.get(defs);
  if (vital) return vital;
  vital = new Set<string>();
  const queue: string[] = defs.rules.tiers.flatMap(t => t.needs.map(n => n.good));
  while (queue.length > 0) {
    const good = queue.pop()!;
    if (vital.has(good)) continue;
    vital.add(good);
    for (const id in defs.buildings) {
      const def = defs.buildings[id]!;
      if (def.produces?.good === good) for (const input of def.consumes ?? []) queue.push(input.good);
    }
  }
  vitalCache.set(defs, vital);
  return vital;
}

/** Things that do not change while time passes, computed once per advance. */
interface Frame {
  caps: Goods;
  demand: number[];
  /** The part of `demand` that comes from vital workplaces. */
  vitalDemand: number[];
  capacity: number[];
  producers: Producer[];
  /** The good that is money, and the coin a second every building together costs to keep. */
  money: string | null;
  upkeep: number;
}

function buildFrame(ctx: Ctx, run: Run, output?: Readonly<Record<string, number>>): Frame {
  const { rules } = ctx.defs;
  const bonuses = outputBonuses(ctx, run);
  const hauls = haulLosses(ctx, run);
  const st = rules.stations;
  const producers: Producer[] = [];
  const vital = vitalGoods(ctx.defs);
  const vitalDemand = new Array<number>(rules.tiers.length).fill(0);
  // Extractors first, then processors, each in build order: deterministic, and
  // a processor can use what was extracted in the same second.
  for (const kind of ['extractor', 'processor'] as const) {
    for (const b of run.buildings) {
      const def = ctx.defs.buildings[b.type];
      if (!def || def.kind !== kind || !def.produces || b.paused) continue;
      if (def.requiresNode) {
        const tile = run.tiles[b.y * run.gridSize + b.x];
        if (tile?.node !== def.requiresNode) continue;
      }
      const mult = outputMultiplier(ctx, b.level);
      const advanced = b.level >= rules.advancedLevel ? def.advanced : undefined;
      const isVital = vital.has(def.produces.good);
      const tier = workforceTier(ctx, b);
      if (isVital && tier < vitalDemand.length) vitalDemand[tier] = (vitalDemand[tier] ?? 0) + workforceNeeded(ctx, b);
      producers.push({
        id: b.id,
        tier,
        vital: isVital,
        out: def.produces.good,
        outPerSecond: (def.produces.perMinute / 60) * mult * (advanced?.outputFactor ?? 1) * (output?.[def.produces.good] ?? 1),
        bonus: 1 + (bonuses[b.id] ?? 0),
        adj: (bonuses[b.id] ?? 0) + (hauls[b.id]?.loss ?? 0),
        loss: hauls[b.id]?.loss ?? 0,
        crew: st ? crewOf(st, b) : [1, 1, 1],
        weak: (b.id + b.level) % 3,
        worked: b.worked ?? [0, 0, 0],
        wear: b.wear ?? 0,
        found: b.found ?? 0,
        inputs: (def.consumes ?? []).map(c => ({
          good: c.good,
          perSecond: (c.perMinute / 60) * mult * (advanced?.inputFactor ?? 1),
        })),
      });
    }
  }
  return {
    caps: storageCaps(ctx, run.buildings),
    demand: workforceDemand(ctx, run.buildings),
    vitalDemand,
    capacity: housingCapacity(ctx, run.buildings),
    producers,
    money: rules.coin ? moneyOf(ctx.defs) : null,
    upkeep: run.buildings.reduce((sum, b) => sum + upkeepOf(ctx, b), 0) / 60,
  };
}

interface Working {
  goods: Record<string, number>;
  citizens: number[];
  satisfaction: number[];
  crews: (Clearing | null)[];
  tiles: readonly Tile[];
  tilesCopied: boolean;
  lastFind: Run['lastFind'];
  time: number;
  crateTimer: number;
  crateReady: boolean;
  /** One per producer in the frame, in the same order; null where the rules have no stations. */
  stations: { worked: number[]; wear: number; found: number }[] | null;
  stationsChanged: boolean;
}

function stepSecond(ctx: Ctx, frame: Frame, w: Working, foreground: boolean, tally: Tally | null): void {
  const { rules } = ctx.defs;
  const { goods } = w;

  // Workforce, tier by tier. A tier never stands in for another.
  const supply = workforceSupply(ctx, w.citizens);
  const staffing = supply.map((have, tier) => {
    const need = frame.demand[tier] ?? 0;
    return need <= 0 ? 1 : Math.min(1, have / need);
  });
  // Vital workplaces take the workers they need first; the rest share what is left.
  const vitalStaffing = supply.map((have, tier) => {
    const need = frame.vitalDemand[tier] ?? 0;
    return need <= 0 ? 1 : Math.min(1, have / need);
  });
  const restStaffing = supply.map((have, tier) => {
    const vitalNeed = frame.vitalDemand[tier] ?? 0;
    const need = (frame.demand[tier] ?? 0) - vitalNeed;
    return need <= 0 ? 1 : Math.max(0, Math.min(1, (have - vitalNeed) / need));
  });
  if (tally) {
    tally.staffing = staffing;
    tally.restStaffing = restStaffing;
    tally.workforceSupply = supply;
    tally.workforceDemand = frame.demand.slice();
  }

  // Production.
  const st = rules.stations;
  for (let k = 0; k < frame.producers.length; k++) {
    const p = frame.producers[k]!;
    const staffed = (p.vital ? vitalStaffing[p.tier] : restStaffing[p.tier]) ?? 0;
    const sw = st && w.stations ? w.stations[k]! : null;
    let layout = p.bonus;
    if (st && sw) {
      // Something broken is mended by the people there, whether or not anyone is watching.
      if (sw.wear >= st.wearSeconds) {
        sw.wear = sw.wear + 1 >= st.wearSeconds + st.mendSeconds ? 0 : sw.wear + 1;
        w.stationsChanged = true;
      }
      // The slowest of the three jobs sets the pace (see StationRules).
      let pipe = Infinity;
      for (let j = 0; j < 3; j++) {
        let level = 0;
        for (const needed of st.levelSeconds) if ((sw.worked[j] ?? 0) >= needed) level++;
        let pace = ((p.crew[j] ?? 0) / st.evenPoints) * (1 + st.levelBonus * level);
        if (j === 0) pace *= 1 - p.loss;
        if (j === p.weak && sw.wear >= st.wearSeconds) pace *= 1 - st.wearLoss;
        if (pace < pipe) pipe = pace;
      }
      layout = (1 + p.adj) * pipe;
    }
    const full = p.outPerSecond * staffed * layout;
    const space = (frame.caps[p.out] ?? 0) - (goods[p.out] ?? 0);
    if (full <= 0) {
      if (tally) {
        tally.stalled[p.id] = 'no-workers';
        // With nobody working nothing is asked for; say what is waiting for them.
        tally.work[p.id] = { intake: p.inputs.every(i => (goods[i.good] ?? 0) > 0) ? 1 : 0, staffed: 0, room: space > 0 ? 1 : 0 };
      }
      continue;
    }
    if (space <= 0) {
      if (tally) {
        tally.stalled[p.id] = 'storage-full';
        tally.work[p.id] = { intake: 1, staffed, room: 0 };
      }
      continue;
    }
    const room = Math.min(1, space / full);
    let ratio = room;
    for (const input of p.inputs) {
      const needed = input.perSecond * staffed * ratio;
      if (needed > 0) ratio = Math.min(ratio, (ratio * (goods[input.good] ?? 0)) / needed);
    }
    if (tally) tally.work[p.id] = { intake: Math.max(0, ratio / room), staffed, room };
    if (ratio <= 0) {
      if (tally) tally.stalled[p.id] = 'no-input';
      continue;
    }
    for (const input of p.inputs) {
      const used = input.perSecond * staffed * ratio;
      goods[input.good] = Math.max(0, (goods[input.good] ?? 0) - used);
      if (tally) tally.consumed[input.good] = (tally.consumed[input.good] ?? 0) + used;
    }
    const made = full * ratio;
    goods[p.out] = (goods[p.out] ?? 0) + made;
    if (st && sw) {
      // A second of work: each station learns as fast as it is crewed, wear builds only while
      // the player is here to see to it, and the next find comes a second nearer.
      const top = st.levelSeconds[st.levelSeconds.length - 1] ?? 0;
      for (let j = 0; j < 3; j++) {
        const before = sw.worked[j] ?? 0;
        if (before < top) sw.worked[j] = Math.min(top, before + (p.crew[j] ?? 0) / st.evenPoints);
      }
      if (foreground && sw.wear < st.wearSeconds) sw.wear++;
      if (sw.found < st.findSeconds) sw.found++;
      w.stationsChanged = true;
    }
    if (tally) {
      tally.produced[p.out] = (tally.produced[p.out] ?? 0) + made;
      tally.output[p.id] = made;
    }
  }

  // Citizens consume, lowest tier first, and each tier's population moves
  // toward what the island supports.
  let tax = 0;
  for (let tier = 0; tier < rules.tiers.length; tier++) {
    const needs = rules.tiers[tier]!.needs;
    const count = w.citizens[tier] ?? 0;
    const heads = Math.floor(count);
    let met = 0;
    let asked = 0;
    for (const need of needs) {
      if (heads < (need.from ?? 0)) continue;
      asked++;
      const have = goods[need.good] ?? 0;
      if (heads === 0) {
        // Nobody here yet: people come if there is something for them.
        met += have > 0 ? 1 : 0;
        continue;
      }
      const required = (need.perMinute / 60) * heads;
      const used = Math.min(have, required);
      goods[need.good] = have - used;
      if (tally) tally.consumed[need.good] = (tally.consumed[need.good] ?? 0) + used;
      met += required > 0 ? used / required : 1;
    }
    const satisfaction = asked === 0 ? 1 : met / asked;
    w.satisfaction[tier] = satisfaction;
    tax += (heads * (rules.tiers[tier]!.tax ?? 0) * satisfaction) / 60;

    const target = (frame.capacity[tier] ?? 0) * satisfaction;
    if (count < target) {
      w.citizens[tier] = Math.min(target, count + 1 / rules.arrivalSeconds);
    } else if (count > target) {
      // Citizens only leave over unmet needs while the player is watching: time
      // away never shrinks the island. People with no roof at all (their Roost
      // was taken down) leave either way.
      const stay = foreground ? target : (frame.capacity[tier] ?? 0);
      if (count > stay) w.citizens[tier] = Math.max(stay, count - 1 / rules.departureSeconds);
    }
  }

  // Coin: tax, less what the buildings cost to keep, and never less than nothing.
  if (frame.money !== null) {
    // Up to what the purse holds: what would go over is not paid in.
    const held = goods[frame.money] ?? 0;
    const room = (frame.caps[frame.money] ?? Infinity) - held;
    if (tax > frame.upkeep && room > 0) goods[frame.money] = held + Math.min(room, tax - frame.upkeep);
    if (tally) {
      tally.tax = tax;
      tally.upkeep = frame.upkeep;
    }
  }

  // Crews.
  for (let i = 0; i < w.crews.length; i++) {
    const clearing = w.crews[i];
    if (!clearing) continue;
    if (clearing.remaining > 1) {
      w.crews[i] = { ...clearing, remaining: clearing.remaining - 1 };
      continue;
    }
    if (!w.tilesCopied) {
      w.tiles = w.tiles.slice();
      w.tilesCopied = true;
    }
    const tiles = w.tiles as Tile[];
    const tile = tiles[clearing.tile];
    if (tile) {
      const { find, ...rest } = tile;
      tiles[clearing.tile] = { ...rest, blocker: null };
      if (find) {
        // A find is never lost to a full store: it can sit above the cap.
        for (const good in find) goods[good] = (goods[good] ?? 0) + (find[good] ?? 0);
        w.lastFind = { goods: find, at: w.time + 1 };
      }
    }
    w.crews[i] = null;
  }

  w.time += 1;

  // Drift Crate: only open-app time counts, and only while none is waiting.
  if (foreground && !w.crateReady) {
    w.crateTimer += 1;
    if (w.crateTimer >= rules.crateIntervalSeconds) {
      w.crateReady = true;
      w.crateTimer = 0;
    }
  }
}

function emptyTally(): Tally {
  return { produced: {}, consumed: {}, stalled: {}, output: {}, work: {}, tax: 0, upkeep: 0, staffing: [], restStaffing: [], workforceSupply: [], workforceDemand: [] };
}

function workingCopy(run: Run): Working {
  return {
    goods: { ...run.goods },
    citizens: run.citizens.slice(),
    satisfaction: run.satisfaction.slice(),
    crews: run.crews.slice(),
    tiles: run.tiles,
    tilesCopied: false,
    lastFind: run.lastFind,
    time: run.time,
    crateTimer: run.crate.timer,
    crateReady: run.crate.ready,
    stations: null,
    stationsChanged: false,
  };
}

function openStations(ctx: Ctx, frame: Frame, w: Working): void {
  if (!ctx.defs.rules.stations) return;
  w.stations = frame.producers.map(p => ({ worked: p.worked.slice(), wear: p.wear, found: p.found }));
}

/** The buildings with what their stations have been through written back. */
function closeStations(run: Run, frame: Frame, w: Working): Run['buildings'] {
  if (!w.stations || !w.stationsChanged) return run.buildings;
  const at = new Map(frame.producers.map((p, k) => [p.id, k]));
  return run.buildings.map(b => {
    const k = at.get(b.id);
    const sw = k === undefined ? undefined : w.stations![k];
    if (!sw) return b;
    const { worked: _w, wear: _r, found: _f, ...rest } = b;
    return {
      ...rest,
      ...(sw.worked.some(s => s > 0) ? { worked: sw.worked } : {}),
      ...(sw.wear > 0 ? { wear: sw.wear } : {}),
      ...(sw.found > 0 ? { found: sw.found } : {}),
    };
  });
}

/** A compact fingerprint of everything a second can change. */
function fingerprint(w: Working, goodIds: string[]): number[] {
  const out: number[] = [];
  for (const id of goodIds) out.push(w.goods[id] ?? 0);
  for (const c of w.citizens) out.push(c);
  for (const s of w.satisfaction) out.push(s);
  out.push(w.crateTimer, w.crateReady ? 1 : 0);
  return out;
}

function same(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

export interface AdvanceOptions {
  /**
   * True when this time passed with the app open. Citizens only leave, and
   * Drift Crates only arrive, in open-app time. Default false.
   */
  foreground?: boolean;
  /**
   * What the season does: a multiplier on everything made of a good, by good.
   * Goods not named are made as usual. See WorldRules.seasons.
   */
  output?: Readonly<Record<string, number>>;
}

/** How often, in steps, to check whether the island has stopped changing. */
const STILL_CHECK_EVERY = 64;

/** Move the run forward by whole seconds. Returns a new run. */
export function advance(ctx: Ctx, run: Run, seconds: number, options: AdvanceOptions = {}): Run {
  const whole = Math.floor(seconds);
  if (!(whole > 0)) return run;

  const frame = buildFrame(ctx, run, options.output);
  const w = workingCopy(run);
  openStations(ctx, frame, w);
  const foreground = options.foreground === true;
  const goodIds = ctx.defs.goods.map(g => g.id);

  for (let i = 0; i < whole; i++) {
    const check = i % STILL_CHECK_EVERY === 0 && w.crews.every(c => c === null);
    const before = check ? fingerprint(w, goodIds) : null;
    stepSecond(ctx, frame, w, foreground, null);
    // A second that changed nothing means every later second changes nothing.
    if (before && same(before, fingerprint(w, goodIds))) break;
  }

  return {
    ...run,
    time: run.time + whole,
    foregroundTime: run.foregroundTime + (foreground ? whole : 0),
    goods: w.goods,
    buildings: closeStations(run, frame, w),
    citizens: w.citizens,
    satisfaction: w.satisfaction,
    crews: w.crews,
    tiles: w.tiles,
    lastFind: w.lastFind,
    crate:
      w.crateTimer === run.crate.timer && w.crateReady === run.crate.ready
        ? run.crate
        : { timer: w.crateTimer, ready: w.crateReady },
  };
}

/** What the next second would do, without changing the run. */
export function previewSecond(ctx: Ctx, run: Run, output?: Readonly<Record<string, number>>): Tally {
  const frame = buildFrame(ctx, run, output);
  const tally = emptyTally();
  const w = workingCopy(run);
  openStations(ctx, frame, w);
  stepSecond(ctx, frame, w, true, tally);
  for (const b of run.buildings) if (b.paused) tally.stalled[b.id] = 'paused';
  return tally;
}
