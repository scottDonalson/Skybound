/**
 * Everything the interface and the bots want to know about a run that is not
 * stored in it: rates, prices, what can be cleared, what is holding things up.
 */

import {
  beaconIndex,
  blockerCost,
  blockerSeconds,
  buildingPrice,
  canAfford,
  housingCapacity,
  isFrontier,
  isOpen,
  neighbours,
  storageCaps,
  touchesOpen,
} from './rules';
import { previewSecond, type StallReason } from './step';
import type { BlockerFamily, Ctx, Goods, NodeKind, Run } from './types';

export type Hint = NodeKind | 'beacon' | null;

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
  beingCleared: boolean;
}

export interface View {
  caps: Goods;
  /** Per minute, as things stand this second. */
  rates: Record<string, { produced: number; consumed: number; net: number }>;
  workforce: { supply: number; demand: number; staffing: number };
  population: { count: number; capacity: number; satisfaction: number; unmet: string[] };
  prices: Record<string, { cost: Goods; affordable: boolean }>;
  frontier: FrontierEntry[];
  beacon: {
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
  emptyOpenTiles: number;
  /** One plain sentence about the biggest thing holding the island back, if any. */
  bottleneck: string | null;
}

export function hintFor(ctx: Ctx, run: Run, index: number): Hint {
  const tile = run.tiles[index];
  if (!tile) return null;
  if (tile.node) return tile.node;
  if (neighbours(run.gridSize, index).includes(beaconIndex(ctx.island))) return 'beacon';
  return null;
}

function goodName(ctx: Ctx, id: string): string {
  return ctx.defs.goods.find(g => g.id === id)?.name ?? id;
}

function findBottleneck(ctx: Ctx, run: Run, view: Omit<View, 'bottleneck'>): string | null {
  if (run.completedAt !== null) return null;

  if (view.workforce.demand > 0 && view.workforce.staffing < 0.999) {
    const pct = Math.round(view.workforce.staffing * 100);
    if (view.population.count >= view.population.capacity && view.population.unmet.length === 0) {
      return `Buildings are ${pct}% staffed. Housing is full: build or merge Dwellings.`;
    }
    if (view.population.unmet.length > 0) {
      const names = view.population.unmet.map(g => goodName(ctx, g)).join(' and ');
      return `Buildings are ${pct}% staffed. Settlers are short of ${names}.`;
    }
    return `Buildings are ${pct}% staffed. More settlers are on the way.`;
  }

  const counts: Record<string, number> = {};
  for (const id in view.stalled) {
    const reason = view.stalled[id as unknown as number];
    if (reason) counts[reason] = (counts[reason] ?? 0) + 1;
  }
  if ((counts['no-input'] ?? 0) > 0) {
    for (const b of run.buildings) {
      if (view.stalled[b.id] !== 'no-input') continue;
      const def = ctx.defs.buildings[b.type];
      const input = def?.consumes?.find(c => (run.goods[c.good] ?? 0) < 1);
      if (def && input) return `${def.name} is short of ${goodName(ctx, input.good)}.`;
    }
  }
  if (view.population.unmet.length > 0 && view.population.capacity > 0) {
    const names = view.population.unmet.map(g => goodName(ctx, g)).join(' and ');
    return `Settlers are short of ${names}, so fewer will stay.`;
  }
  if ((counts['storage-full'] ?? 0) > 0) {
    for (const b of run.buildings) {
      if (view.stalled[b.id] !== 'storage-full') continue;
      const def = ctx.defs.buildings[b.type];
      if (def?.produces) return `${goodName(ctx, def.produces.good)} storage is full.`;
    }
  }
  return null;
}

export function derive(ctx: Ctx, run: Run): View {
  const { island, defs } = ctx;
  const tally = previewSecond(ctx, run);
  const caps = storageCaps(ctx, run.buildings);

  const rates: View['rates'] = {};
  for (const good of defs.goods) {
    const produced = (tally.produced[good.id] ?? 0) * 60;
    const consumed = (tally.consumed[good.id] ?? 0) * 60;
    rates[good.id] = { produced, consumed, net: produced - consumed };
  }

  const heads = Math.floor(run.citizens);
  const unmet: string[] = [];
  for (const need of defs.rules.settlerNeeds) {
    const required = (need.perMinute / 60) * heads;
    if ((run.goods[need.good] ?? 0) < Math.max(required, 1e-6)) unmet.push(need.good);
  }

  const prices: View['prices'] = {};
  for (const id of island.buildable) {
    const def = defs.buildings[id];
    if (!def) continue;
    const cost = buildingPrice(ctx, run, def);
    prices[id] = { cost, affordable: canAfford(run.goods, cost) };
  }

  const frontier: FrontierEntry[] = [];
  let emptyOpenTiles = 0;
  const occupied = new Set(run.buildings.map(b => b.y * run.gridSize + b.x));
  for (let i = 0; i < run.tiles.length; i++) {
    const tile = run.tiles[i]!;
    if (isOpen(island, run.tiles, i)) {
      if (!occupied.has(i)) emptyOpenTiles++;
      continue;
    }
    if (tile.blocker === null || !isFrontier(island, run.tiles, i)) continue;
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
      beingCleared: run.crews.some(c => c?.tile === i),
    });
  }

  const required = island.beacon.stages[run.beaconStage] ?? null;
  const reachable = touchesOpen(island, run.tiles, beaconIndex(island));
  let canDeliver = false;
  if (required && reachable) {
    for (const good in required) {
      const remaining = (required[good] ?? 0) - (run.beaconDelivered[good] ?? 0);
      if (remaining > 0 && (run.goods[good] ?? 0) >= 1) canDeliver = true;
    }
  }

  const partial: Omit<View, 'bottleneck'> = {
    caps,
    rates,
    workforce: { supply: tally.workforceSupply, demand: tally.workforceDemand, staffing: tally.staffing },
    population: {
      count: heads,
      capacity: housingCapacity(ctx, run.buildings),
      satisfaction: run.satisfaction,
      unmet,
    },
    prices,
    frontier,
    beacon: {
      reachable,
      stage: run.beaconStage,
      totalStages: island.beacon.stages.length,
      required,
      delivered: run.beaconDelivered,
      canDeliver,
    },
    freeCrews: run.crews.filter(c => c === null).length,
    stalled: tally.stalled,
    output: Object.fromEntries(Object.entries(tally.output).map(([id, perSecond]) => [id, perSecond * 60])),
    emptyOpenTiles,
  };

  return { ...partial, bottleneck: findBottleneck(ctx, run, partial) };
}
