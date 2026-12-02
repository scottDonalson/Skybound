/**
 * Time. `advance` moves a run forward by whole seconds and never reads a clock.
 *
 * It steps one second at a time. That is simple enough to be obviously correct,
 * and measured fast enough: eight hours of a mid-game island takes about 30 ms
 * on a desktop (tools/balance/src/perf.ts). The one shortcut is exact: once a
 * second changes nothing, no later second can, so the rest are skipped.
 */

import {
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
  /** Per citizen tier. */
  staffing: number[];
  /** Per tier: how fully the workplaces that are not vital are staffed. See vitalGoods. */
  restStaffing: number[];
  workforceSupply: number[];
  workforceDemand: number[];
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
}

function buildFrame(ctx: Ctx, run: Run): Frame {
  const { rules } = ctx.defs;
  const bonuses = outputBonuses(ctx, run);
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
        outPerSecond: (def.produces.perMinute / 60) * mult * (advanced?.outputFactor ?? 1),
        bonus: 1 + (bonuses[b.id] ?? 0),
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
  for (const p of frame.producers) {
    const staffed = (p.vital ? vitalStaffing[p.tier] : restStaffing[p.tier]) ?? 0;
    const full = p.outPerSecond * staffed * p.bonus;
    if (full <= 0) {
      if (tally) tally.stalled[p.id] = 'no-workers';
      continue;
    }
    const space = (frame.caps[p.out] ?? 0) - (goods[p.out] ?? 0);
    if (space <= 0) {
      if (tally) tally.stalled[p.id] = 'storage-full';
      continue;
    }
    let ratio = Math.min(1, space / full);
    for (const input of p.inputs) {
      const needed = input.perSecond * staffed * ratio;
      if (needed > 0) ratio = Math.min(ratio, (ratio * (goods[input.good] ?? 0)) / needed);
    }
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
    if (tally) {
      tally.produced[p.out] = (tally.produced[p.out] ?? 0) + made;
      tally.output[p.id] = made;
    }
  }

  // Citizens consume, lowest tier first, and each tier's population moves
  // toward what the island supports.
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
  return { produced: {}, consumed: {}, stalled: {}, output: {}, staffing: [], restStaffing: [], workforceSupply: [], workforceDemand: [] };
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
  };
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
}

/** How often, in steps, to check whether the island has stopped changing. */
const STILL_CHECK_EVERY = 64;

/** Move the run forward by whole seconds. Returns a new run. */
export function advance(ctx: Ctx, run: Run, seconds: number, options: AdvanceOptions = {}): Run {
  const whole = Math.floor(seconds);
  if (!(whole > 0)) return run;

  const frame = buildFrame(ctx, run);
  const w = workingCopy(run);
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
export function previewSecond(ctx: Ctx, run: Run): Tally {
  const frame = buildFrame(ctx, run);
  const tally = emptyTally();
  stepSecond(ctx, frame, workingCopy(run), true, tally);
  for (const b of run.buildings) if (b.paused) tally.stalled[b.id] = 'paused';
  return tally;
}
