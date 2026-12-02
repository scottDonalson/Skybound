/**
 * Shared rule helpers: grid geometry, prices, storage, workforce.
 *
 * No Math.pow or other transcendental functions: their results are not
 * guaranteed identical across JavaScript engines, and the server must be able
 * to reproduce a client's run exactly.
 */

import type { Building, BuildingDef, Ctx, Goods, IslandDef, Run, Tile } from './types';

/** Tolerance when comparing a stock to a cost, to absorb floating point dust. */
export const EPSILON = 1e-9;

export function powInt(base: number, exponent: number): number {
  let result = 1;
  for (let i = 0; i < exponent; i++) result *= base;
  return result;
}

export function tileIndex(gridSize: number, x: number, y: number): number {
  return y * gridSize + x;
}

export function inGrid(gridSize: number, x: number, y: number): boolean {
  return Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < gridSize && y < gridSize;
}

export function keelIndex(island: IslandDef): number {
  return tileIndex(island.gridSize, island.keel.x, island.keel.y);
}

/** Indices of the up-to-four tiles sharing an edge with this one. */
export function neighbours(gridSize: number, index: number): number[] {
  const x = index % gridSize;
  const y = (index - x) / gridSize;
  const out: number[] = [];
  if (x > 0) out.push(index - 1);
  if (x < gridSize - 1) out.push(index + 1);
  if (y > 0) out.push(index - gridSize);
  if (y < gridSize - 1) out.push(index + gridSize);
  return out;
}

/** Open ground: no blocker, and not the Keelstone's own tile. */
export function isOpen(island: IslandDef, tiles: readonly Tile[], index: number): boolean {
  const tile = tiles[index];
  return tile !== undefined && tile.blocker === null && !tile.gap && index !== keelIndex(island);
}

export function touchesOpen(island: IslandDef, tiles: readonly Tile[], index: number): boolean {
  return neighbours(island.gridSize, index).some(n => isOpen(island, tiles, n));
}

/** A blocker that can be cleared now: it touches open ground. */
export function isFrontier(island: IslandDef, tiles: readonly Tile[], index: number): boolean {
  const tile = tiles[index];
  return tile !== undefined && tile.blocker !== null && touchesOpen(island, tiles, index);
}

/** Tiles of land on an island: everything in its grid that is not open sky. */
export function landCount(run: Pick<Run, 'tiles'>): number {
  let count = 0;
  for (const tile of run.tiles) if (!tile.gap) count++;
  return count;
}

export function buildingAt(run: Run, x: number, y: number): Building | undefined {
  return run.buildings.find(b => b.x === x && b.y === y);
}

export function canAfford(goods: Goods, cost: Goods): boolean {
  for (const good in cost) {
    if ((goods[good] ?? 0) + EPSILON < (cost[good] ?? 0)) return false;
  }
  return true;
}

export function subtract(goods: Goods, cost: Goods): Goods {
  const next: Record<string, number> = { ...goods };
  for (const good in cost) {
    next[good] = Math.max(0, (next[good] ?? 0) - (cost[good] ?? 0));
  }
  return next;
}

export function add(goods: Goods, extra: Goods): Goods {
  const next: Record<string, number> = { ...goods };
  for (const good in extra) {
    next[good] = (next[good] ?? 0) + (extra[good] ?? 0);
  }
  return next;
}

function scaleCost(cost: Goods, factor: number): Goods {
  const next: Record<string, number> = {};
  for (const good in cost) {
    next[good] = Math.ceil((cost[good] ?? 0) * factor - EPSILON);
  }
  return next;
}

/** Price of the next building of this type: each purchase raises it. */
export function buildingPrice(ctx: Ctx, run: Run, def: BuildingDef): Goods {
  const bought = run.purchases[def.id] ?? 0;
  return scaleCost(def.baseCost, powInt(ctx.defs.rules.priceGrowth, bought));
}

/** What it costs to merge two of these into one of the next level. */
export function upgradeCost(ctx: Ctx, building: Building): Goods {
  const def = ctx.defs.buildings[building.type];
  const factor = ctx.defs.rules.upgradeCostByLevel[building.level - 1];
  if (!def || factor === undefined) return {};
  return add(scaleCost(def.baseCost, factor), ctx.defs.rules.upgradeFittings[building.level - 1] ?? {});
}

/**
 * What taking a building down gives back, and how much of that fits in storage
 * once the building is gone (taking down a Hold shrinks the room there is).
 * Anything that does not fit is lost: that is the price of the mistake.
 */
export function demolishRefund(ctx: Ctx, run: Run, building: Building): { refund: Goods; kept: Goods } {
  const def = ctx.defs.buildings[building.type];
  const refund: Record<string, number> = {};
  const kept: Record<string, number> = {};
  if (!def) return { refund, kept };
  const caps = storageCaps(
    ctx,
    run.buildings.filter(b => b.id !== building.id)
  );
  for (const good in def.baseCost) {
    const back = Math.floor((def.baseCost[good] ?? 0) * ctx.defs.rules.demolishRefund + EPSILON);
    if (back <= 0) continue;
    refund[good] = back;
    const room = Math.max(0, Math.floor((caps[good] ?? 0) - (run.goods[good] ?? 0) + EPSILON));
    kept[good] = Math.min(back, room);
  }
  return { refund, kept };
}

export function blockerCost(ctx: Ctx, tile: Tile): Goods {
  const def = tile.blocker === null ? undefined : ctx.defs.blockers[tile.blocker];
  if (!def) return {};
  const ring = Math.max(0, tile.ring - 1);
  return scaleCost(def.baseCost, powInt(ctx.defs.rules.ringCostGrowth, ring) * (tile.costScale ?? ctx.island.costScale));
}

export function blockerSeconds(ctx: Ctx, tile: Tile): number {
  const def = tile.blocker === null ? undefined : ctx.defs.blockers[tile.blocker];
  if (!def) return 0;
  const ring = Math.max(0, tile.ring - 1);
  const seconds =
    def.baseSeconds * powInt(ctx.defs.rules.ringTimeGrowth, ring) * (tile.timeScale ?? ctx.island.timeScale);
  return Math.max(1, Math.ceil(seconds - EPSILON));
}

function levelValue(table: number[], level: number): number {
  return table[Math.min(Math.max(level, 1), table.length) - 1] ?? 0;
}

export function outputMultiplier(ctx: Ctx, level: number): number {
  return levelValue(ctx.defs.rules.outputByLevel, level);
}

export function tierCount(ctx: Ctx): number {
  return ctx.defs.rules.tiers.length;
}

/** Workers a building needs. Dwellings and switched-off buildings need none. */
export function workforceNeeded(ctx: Ctx, building: Building): number {
  const def = ctx.defs.buildings[building.type];
  if (!def || def.kind === 'dwelling' || building.paused) return 0;
  return levelValue(ctx.defs.rules.workforceByLevel, building.level);
}

/** Which tier of citizen staffs a building. */
export function workforceTier(ctx: Ctx, building: Building): number {
  return ctx.defs.buildings[building.type]?.workforceTier ?? 0;
}

export function dwellingCapacity(ctx: Ctx, building: Building): number {
  if (ctx.defs.buildings[building.type]?.kind !== 'dwelling') return 0;
  return levelValue(ctx.defs.rules.dwellingCapacityByLevel, building.level);
}

/** Housing per citizen tier. */
export function housingCapacity(ctx: Ctx, buildings: readonly Building[]): number[] {
  const total = new Array<number>(tierCount(ctx)).fill(0);
  for (const b of buildings) {
    const tier = b.tier ?? 0;
    if (tier < total.length) total[tier] = (total[tier] ?? 0) + dwellingCapacity(ctx, b);
  }
  return total;
}

/** Workers needed per citizen tier. */
export function workforceDemand(ctx: Ctx, buildings: readonly Building[]): number[] {
  const total = new Array<number>(tierCount(ctx)).fill(0);
  for (const b of buildings) {
    const tier = workforceTier(ctx, b);
    if (tier < total.length) total[tier] = (total[tier] ?? 0) + workforceNeeded(ctx, b);
  }
  return total;
}

/** Workers available per tier. A tier never stands in for another. */
export function workforceSupply(ctx: Ctx, citizens: readonly number[]): number[] {
  const supply: number[] = [];
  for (let tier = 0; tier < tierCount(ctx); tier++) {
    supply.push((tier === 0 ? ctx.island.start.baseWorkforce : 0) + Math.floor(citizens[tier] ?? 0));
  }
  return supply;
}

/** Storage cap per good: the island's base plus every warehouse's contribution. */
export function storageCaps(ctx: Ctx, buildings: readonly Building[]): Goods {
  let bonus = 0;
  for (const b of buildings) {
    if (ctx.defs.buildings[b.type]?.kind === 'warehouse') {
      bonus += ctx.defs.rules.warehouseCapacity * outputMultiplier(ctx, b.level);
    }
  }
  const caps: Record<string, number> = {};
  for (const good of ctx.defs.goods) {
    caps[good.id] = Math.floor((ctx.island.baseCaps[good.id] ?? 0) + bonus);
  }
  return caps;
}

/**
 * Layout bonuses, as a fraction of output, per building id.
 *
 * - A building next to one that makes any of its inputs gets adjacencyBonus per
 *   such neighbour, up to adjacencyMax.
 * - A top-level building gives auraBonus to every producing neighbour.
 *
 * "Next to" means sharing an edge. Switched-off neighbours still count: the
 * bonus is about where things stand, so it does not flicker.
 */
export function outputBonuses(ctx: Ctx, run: Pick<Run, 'buildings' | 'gridSize'>): Record<number, number> {
  const { rules, buildings: defs } = ctx.defs;
  const at = new Map<number, Building>();
  for (const b of run.buildings) at.set(tileIndex(run.gridSize, b.x, b.y), b);

  const bonuses: Record<number, number> = {};
  for (const b of run.buildings) {
    const def = defs[b.type];
    if (!def?.produces) continue;
    let supply = 0;
    let aura = 0;
    for (const n of neighbours(run.gridSize, tileIndex(run.gridSize, b.x, b.y))) {
      const other = at.get(n);
      if (!other) continue;
      const made = defs[other.type]?.produces?.good;
      if (made !== undefined && def.consumes?.some(c => c.good === made)) supply += rules.adjacencyBonus;
      if (other.level >= rules.maxLevel && defs[other.type]?.produces) aura += rules.auraBonus;
    }
    const total = Math.min(supply, rules.adjacencyMax) + aura;
    if (total > 0) bonuses[b.id] = total;
  }
  return bonuses;
}

/** Best trade rate on the island, or null without a working Trading Post. */
export function tradeRate(ctx: Ctx, buildings: readonly Building[]): number | null {
  let best: number | null = null;
  for (const b of buildings) {
    if (ctx.defs.buildings[b.type]?.kind !== 'tradingPost') continue;
    const rate = levelValue(ctx.defs.rules.tradeRateByLevel, b.level);
    if (best === null || rate > best) best = rate;
  }
  return best;
}

/** How many tiles past the frontier hints can be seen. 0 without an Observatory. */
export function scoutRange(ctx: Ctx, buildings: readonly Building[]): number {
  let best = 0;
  for (const b of buildings) {
    if (ctx.defs.buildings[b.type]?.kind === 'observatory' && b.level > best) best = b.level;
  }
  return best;
}
