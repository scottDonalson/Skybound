/**
 * Everything the interface and the bots want to know about a run that is not
 * stored in it: rates, prices, what can be cleared, what is holding things up.
 */

import {
  keelIndex,
  blockerCost,
  blockerSeconds,
  buildingPrice,
  canAfford,
  housingCapacity,
  housingBonuses,
  haulLosses,
  haulRoutes,
  type Haul,
  type HaulRoute,
  isFrontier,
  isOpen,
  neighbours,
  outputBonuses,
  stationsOf,
  moneyOf,
  type StationsView,
  scoutRange,
  storageCaps,
  touchesOpen,
  tradeRate,
  occupancy,
} from './rules';
import { previewSecond, type StallReason, type Work } from './step';
import type { BlockerFamily, Ctx, Goods, NodeKind, Run } from './types';

export type Hint = NodeKind | 'keel' | null;

export interface FrontierEntry {
  tile: number;
  x: number;
  y: number;
  blocker: string;
  family: BlockerFamily;
  cost: Goods;
  seconds: number;
  affordable: boolean;
  /** What clearing it leads to, when that is known. */
  hint: Hint;
  /** Goods it hides. */
  find: Goods;
  beingCleared: boolean;
}

export interface TierView {
  tier: number;
  name: string;
  /** Citizens living here, and room for them. */
  count: number;
  capacity: number;
  satisfaction: number;
  /** Goods this tier needs and is not getting. */
  unmet: string[];
  /** Workers this tier supplies and how many its workplaces want. */
  supply: number;
  demand: number;
  staffing: number;
  /** How fully workplaces that do not make what people live on are staffed. Those that do come first. */
  restStaffing: number;
}

export interface View {
  caps: Goods;
  /** Per minute, as things stand this second. */
  rates: Record<string, { produced: number; consumed: number; net: number }>;
  /** One entry per citizen tier, lowest first. */
  tiers: TierView[];
  prices: Record<string, { cost: Goods; affordable: boolean }>;
  frontier: FrontierEntry[];
  /**
   * What is known to lie under blockers, by tile. Always covers the frontier;
   * an Observatory extends it further in.
   */
  hints: Record<number, Hint>;
  keel: {
    reachable: boolean;
    stage: number;
    totalStages: number;
    required: Goods | null;
    delivered: Goods;
    canDeliver: boolean;
  };
  freeCrews: number;
  stalled: Record<number, StallReason>;
  /** Building id to its current output per minute. */
  output: Record<number, number>;
  /** Building id to how each of its three jobs is going: bringing in, working, sending out. */
  work: Record<number, Work>;
  /** Coin, a minute: what is in the purse, the tax people pay, what the buildings cost, and what is left of the tax. Null where there is no money. */
  coin: { id: string; have: number; cap: number; tax: number; upkeep: number; net: number } | null;
  /** Building id to its crew, station levels, anything broken and anything found. Workplaces only. */
  stations: Record<number, StationsView>;
  /** Building id to its layout bonus, as a fraction of output. */
  bonuses: Record<number, number>;
  /** Building id to how far its inputs are carried, for every building that loses output to it. */
  haul: Record<number, Haul>;
  /** Every path goods are carried along, for drawing. */
  routes: HaulRoute[];
  /** Dwelling id to the extra it houses for being in reach of a service building, as a fraction. */
  served: Record<number, number>;
  /** Share of value kept when trading here, or null without a Trading Post. */
  tradeRate: number | null;
  crate: { ready: boolean; secondsUntilNext: number };
  emptyOpenTiles: number;
  /** One plain sentence about the biggest thing holding the island back, if any. */
  bottleneck: string | null;
  /** A short stable code for the same thing, so tools can count how often it changes. */
  bottleneckKey: string | null;
}

export function hintFor(ctx: Ctx, run: Run, index: number): Hint {
  const tile = run.tiles[index];
  if (!tile) return null;
  if (tile.node) return tile.node;
  if (neighbours(run.gridSize, index).includes(keelIndex(ctx.island))) return 'keel';
  return null;
}

function goodName(ctx: Ctx, id: string): string {
  return ctx.defs.goods.find(g => g.id === id)?.name ?? id;
}

type Partial = Omit<View, 'bottleneck' | 'bottleneckKey'>;

function findBottleneck(ctx: Ctx, run: Run, view: Partial): { text: string; key: string } | null {
  for (const t of view.tiers) {
    if (t.demand <= 0 || t.staffing >= 0.999) continue;
    const pct = Math.round(t.staffing * 100);
    const where = t.tier === 0 ? 'Your buildings' : `Workplaces for ${t.name}`;
    // Say the link out loud: citizens are the workers, so a shortage of one is a shortage of the other.
    const rest = Math.round(t.restStaffing * 100);
    // What people live on is staffed first, so a shortage of workers falls on everything else.
    const lead =
      rest < pct
        ? `${where} need ${t.demand} workers and have ${t.supply}. Food and water come first, so everything else runs at ${rest}%.`
        : `${where} need ${t.demand} workers and have ${t.supply}, so they run at ${pct}%.`;
    const link = `Each of your ${t.name} is one worker`;
    if (t.unmet.length > 0) {
      const names = t.unmet.map(g => goodName(ctx, g)).join(' and ');
      return { text: `${lead} ${link}, and fewer stay while they are short of ${names}.`, key: `need:${t.unmet[0]}` };
    }
    if (t.count >= t.capacity) {
      const fix = t.tier === 0 ? 'build or upgrade Roosts to house more' : 'promote another Roost';
      return { text: `${lead} ${link}, and their Roosts are full: ${fix}.`, key: `housing:${t.tier}` };
    }
    return { text: `${lead} ${link}, and more are on the way.`, key: `arriving:${t.tier}` };
  }

  for (const b of run.buildings) {
    if (view.stalled[b.id] !== 'no-input') continue;
    const def = ctx.defs.buildings[b.type];
    const input = def?.consumes?.find(c => (run.goods[c.good] ?? 0) < 1);
    if (def && input) return { text: `${def.name} is short of ${goodName(ctx, input.good)}.`, key: `input:${input.good}` };
  }

  for (const t of view.tiers) {
    if (t.unmet.length > 0 && t.capacity > 0) {
      const names = t.unmet.map(g => goodName(ctx, g)).join(' and ');
      return { text: `${t.name} are short of ${names}, so fewer will stay.`, key: `need:${t.unmet[0]}` };
    }
  }

  for (const b of run.buildings) {
    if (view.stalled[b.id] !== 'storage-full') continue;
    const def = ctx.defs.buildings[b.type];
    if (def?.produces) {
      return { text: `${goodName(ctx, def.produces.good)} storage is full.`, key: `full:${def.produces.good}` };
    }
  }
  return null;
}

/** For every blocker, how many steps it is from open ground. Frontier blockers are 1. */
function depthFromOpen(ctx: Ctx, run: Run): number[] {
  const depth = new Array<number>(run.tiles.length).fill(-1);
  const queue: number[] = [];
  for (let i = 0; i < run.tiles.length; i++) {
    if (isOpen(ctx.island, run.tiles, i)) {
      depth[i] = 0;
      queue.push(i);
    }
  }
  for (let head = 0; head < queue.length; head++) {
    const current = queue[head]!;
    for (const n of neighbours(run.gridSize, current)) {
      if (depth[n] === -1) {
        depth[n] = depth[current]! + 1;
        queue.push(n);
      }
    }
  }
  return depth;
}

/** `output` is what the season is doing to what is made (see AdvanceOptions.output). */
export function derive(ctx: Ctx, run: Run, output?: Readonly<Record<string, number>>): View {
  const { island, defs } = ctx;
  const tally = previewSecond(ctx, run, output);
  const caps = storageCaps(ctx, run.buildings);

  const rates: View['rates'] = {};
  for (const good of defs.goods) {
    const produced = (tally.produced[good.id] ?? 0) * 60;
    const consumed = (tally.consumed[good.id] ?? 0) * 60;
    rates[good.id] = { produced, consumed, net: produced - consumed };
  }

  const capacity = housingCapacity(ctx, run.buildings);
  const tiers: TierView[] = defs.rules.tiers.map((def, tier) => {
    const count = Math.floor(run.citizens[tier] ?? 0);
    const unmet: string[] = [];
    // A tier nobody lives in and nobody could live in has no needs to report.
    if (count > 0 || (capacity[tier] ?? 0) > 0) {
      for (const need of def.needs) {
        if (count < (need.from ?? 0)) continue;
        const required = (need.perMinute / 60) * count;
        if ((run.goods[need.good] ?? 0) < Math.max(required, 1e-6)) unmet.push(need.good);
      }
    }
    return {
      tier,
      name: def.name,
      count,
      capacity: capacity[tier] ?? 0,
      satisfaction: run.satisfaction[tier] ?? 0,
      unmet,
      supply: tally.workforceSupply[tier] ?? 0,
      demand: tally.workforceDemand[tier] ?? 0,
      staffing: tally.staffing[tier] ?? 1,
      restStaffing: tally.restStaffing[tier] ?? 1,
    };
  });

  const prices: View['prices'] = {};
  for (const id of island.buildable) {
    const def = defs.buildings[id];
    if (!def) continue;
    const cost = buildingPrice(ctx, run, def);
    prices[id] = { cost, affordable: canAfford(run.goods, cost) };
  }

  const frontier: FrontierEntry[] = [];
  const hints: Record<number, Hint> = {};
  const depth = depthFromOpen(ctx, run);
  const sight = 1 + scoutRange(ctx, run.buildings);
  let emptyOpenTiles = 0;
  const occupied = occupancy(ctx.defs, run);
  for (let i = 0; i < run.tiles.length; i++) {
    const tile = run.tiles[i]!;
    if (isOpen(island, run.tiles, i)) {
      if (!occupied.has(i)) emptyOpenTiles++;
      continue;
    }
    if (tile.blocker === null) continue;
    const d = depth[i] ?? -1;
    if (d >= 1 && d <= sight) hints[i] = hintFor(ctx, run, i);
    if (!isFrontier(island, run.tiles, i)) continue;
    const def = defs.blockers[tile.blocker];
    if (!def) continue;
    const cost = blockerCost(ctx, tile);
    frontier.push({
      tile: i,
      x: i % run.gridSize,
      y: Math.floor(i / run.gridSize),
      blocker: tile.blocker,
      family: def.family,
      cost,
      seconds: blockerSeconds(ctx, tile),
      affordable: canAfford(run.goods, cost),
      hint: hintFor(ctx, run, i),
      find: tile.find ?? {},
      beingCleared: run.crews.some(c => c?.tile === i),
    });
  }

  const required = island.keel.stages[run.keelStage] ?? null;
  const reachable = touchesOpen(island, run.tiles, keelIndex(island));
  let canDeliver = false;
  if (required && reachable) {
    for (const good in required) {
      const remaining = (required[good] ?? 0) - (run.keelDelivered[good] ?? 0);
      if (remaining > 0 && (run.goods[good] ?? 0) >= 1) canDeliver = true;
    }
  }

  const hauls = haulLosses(ctx, run);
  const money = defs.rules.coin ? moneyOf(defs) : null;
  const stations: Record<number, StationsView> = {};
  for (const b of run.buildings) {
    const s = stationsOf(ctx, b, hauls[b.id]?.loss ?? 0);
    if (s) stations[b.id] = s;
  }
  const partial: Partial = {
    caps,
    rates,
    tiers,
    prices,
    frontier,
    hints,
    keel: {
      reachable,
      stage: run.keelStage,
      totalStages: island.keel.stages.length,
      required,
      delivered: run.keelDelivered,
      canDeliver,
    },
    freeCrews: run.crews.filter(c => c === null).length,
    stalled: tally.stalled,
    output: Object.fromEntries(Object.entries(tally.output).map(([id, perSecond]) => [id, perSecond * 60])),
    work: tally.work,
    stations: stations,
    coin:
      money === null
        ? null
        : { id: money, have: run.goods[money] ?? 0, cap: caps[money] ?? Infinity, tax: tally.tax * 60, upkeep: tally.upkeep * 60, net: Math.max(0, tally.tax - tally.upkeep) * 60 },
    bonuses: outputBonuses(ctx, run),
    served: housingBonuses(ctx, run.buildings),
    haul: hauls,
    routes: haulRoutes(ctx, run.buildings),
    tradeRate: tradeRate(ctx, run.buildings),
    crate: {
      ready: run.crate.ready,
      secondsUntilNext: run.crate.ready ? 0 : Math.max(0, defs.rules.crateIntervalSeconds - run.crate.timer),
    },
    emptyOpenTiles,
  };

  const bottleneck = findBottleneck(ctx, run, partial);
  return { ...partial, bottleneck: bottleneck?.text ?? null, bottleneckKey: bottleneck?.key ?? null };
}
