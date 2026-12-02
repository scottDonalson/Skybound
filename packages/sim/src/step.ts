/**
 * Time. `advance` moves a run forward by whole seconds and never reads a clock.
 *
 * This is the per-second reference implementation: simple and obviously
 * correct. A faster version that jumps between state changes replaces it for
 * long absences in M2, and is tested against this one.
 */

import { housingCapacity, outputMultiplier, storageCaps, workforceDemand } from './rules';
import type { Clearing, Ctx, Goods, Run, Tile } from './types';

export type StallReason = 'storage-full' | 'no-input' | 'no-workers' | 'paused';

/** What happened in one simulated second. Used for the rates shown to the player. */
export interface Tally {
  produced: Record<string, number>;
  consumed: Record<string, number>;
  /** Building id to the reason it made nothing. */
  stalled: Record<number, StallReason>;
  /** Building id to what it made this second. */
  output: Record<number, number>;
  staffing: number;
  workforceSupply: number;
  workforceDemand: number;
}

interface Producer {
  id: number;
  out: string;
  outPerSecond: number;
  inputs: { good: string; perSecond: number }[];
}

/** Things that do not change while time passes, computed once per advance. */
interface Frame {
  caps: Goods;
  demand: number;
  capacity: number;
  producers: Producer[];
}

function buildFrame(ctx: Ctx, run: Run): Frame {
  const producers: Producer[] = [];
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
      producers.push({
        id: b.id,
        out: def.produces.good,
        outPerSecond: (def.produces.perMinute / 60) * mult,
        inputs: (def.consumes ?? []).map(c => ({ good: c.good, perSecond: (c.perMinute / 60) * mult })),
      });
    }
  }
  return {
    caps: storageCaps(ctx, run.buildings),
    demand: workforceDemand(ctx, run.buildings),
    capacity: housingCapacity(ctx, run.buildings),
    producers,
  };
}

interface Working {
  goods: Record<string, number>;
  citizens: number;
  satisfaction: number;
  crews: (Clearing | null)[];
  tiles: readonly Tile[];
  tilesCopied: boolean;
}

function stepSecond(ctx: Ctx, frame: Frame, w: Working, foreground: boolean, tally: Tally | null): void {
  const { rules } = ctx.defs;
  const { goods } = w;

  // Workforce: the landing party plus every settler who has arrived.
  const supply = ctx.island.start.baseWorkforce + Math.floor(w.citizens);
  const staffing = frame.demand <= 0 ? 1 : Math.min(1, supply / frame.demand);
  if (tally) {
    tally.staffing = staffing;
    tally.workforceSupply = supply;
    tally.workforceDemand = frame.demand;
  }

  // Production.
  for (const p of frame.producers) {
    const full = p.outPerSecond * staffing;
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
      const needed = input.perSecond * staffing * ratio;
      if (needed > 0) ratio = Math.min(ratio, (ratio * (goods[input.good] ?? 0)) / needed);
    }
    if (ratio <= 0) {
      if (tally) tally.stalled[p.id] = 'no-input';
      continue;
    }
    for (const input of p.inputs) {
      const used = input.perSecond * staffing * ratio;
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

  // Settlers consume, and the population moves toward what the island supports.
  const heads = Math.floor(w.citizens);
  let met = 0;
  for (const need of rules.settlerNeeds) {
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
  w.satisfaction = rules.settlerNeeds.length === 0 ? 1 : met / rules.settlerNeeds.length;

  const target = frame.capacity * w.satisfaction;
  if (w.citizens < target) {
    w.citizens = Math.min(target, w.citizens + 1 / rules.arrivalSeconds);
  } else if (w.citizens > target && foreground) {
    // Settlers only leave while the player is watching. Time away never
    // shrinks the island.
    w.citizens = Math.max(target, w.citizens - 1 / rules.departureSeconds);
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
    if (tile) tiles[clearing.tile] = { ...tile, blocker: null };
    w.crews[i] = null;
  }
}

function emptyTally(): Tally {
  return { produced: {}, consumed: {}, stalled: {}, output: {}, staffing: 1, workforceSupply: 0, workforceDemand: 0 };
}

export interface AdvanceOptions {
  /**
   * True when this time passed with the app open. Settlers only leave, and
   * (from M2) Drift Crates only arrive, in foreground time. Default false.
   */
  foreground?: boolean;
}

/** Move the run forward by whole seconds. Returns a new run. */
export function advance(ctx: Ctx, run: Run, seconds: number, options: AdvanceOptions = {}): Run {
  const whole = Math.floor(seconds);
  if (!(whole > 0)) return run;

  const frame = buildFrame(ctx, run);
  const w: Working = {
    goods: { ...run.goods },
    citizens: run.citizens,
    satisfaction: run.satisfaction,
    crews: run.crews.slice(),
    tiles: run.tiles,
    tilesCopied: false,
  };
  const foreground = options.foreground === true;
  for (let i = 0; i < whole; i++) stepSecond(ctx, frame, w, foreground, null);

  return {
    ...run,
    time: run.time + whole,
    goods: w.goods,
    citizens: w.citizens,
    satisfaction: w.satisfaction,
    crews: w.crews,
    tiles: w.tiles,
  };
}

/** What the next second would do, without changing the run. */
export function previewSecond(ctx: Ctx, run: Run): Tally {
  const frame = buildFrame(ctx, run);
  const tally = emptyTally();
  const w: Working = {
    goods: { ...run.goods },
    citizens: run.citizens,
    satisfaction: run.satisfaction,
    crews: run.crews.slice(),
    tiles: run.tiles,
    tilesCopied: false,
  };
  stepSecond(ctx, frame, w, true, tally);
  for (const b of run.buildings) if (b.paused) tally.stalled[b.id] = 'paused';
  return tally;
}
