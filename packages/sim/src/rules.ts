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

export function beaconIndex(island: IslandDef): number {
  return tileIndex(island.gridSize, island.beacon.x, island.beacon.y);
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

/** Open ground: no blocker, and not the Beacon's own tile. */
export function isOpen(island: IslandDef, tiles: readonly Tile[], index: number): boolean {
  const tile = tiles[index];
  return tile !== undefined && tile.blocker === null && index !== beaconIndex(island);
}

export function touchesOpen(island: IslandDef, tiles: readonly Tile[], index: number): boolean {
  return neighbours(island.gridSize, index).some(n => isOpen(island, tiles, n));
}

/** A blocker that can be cleared now: it touches open ground. */
export function isFrontier(island: IslandDef, tiles: readonly Tile[], index: number): boolean {
  const tile = tiles[index];
  return tile !== undefined && tile.blocker !== null && touchesOpen(island, tiles, index);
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

export function blockerCost(ctx: Ctx, tile: Tile): Goods {
  const def = tile.blocker === null ? undefined : ctx.defs.blockers[tile.blocker];
  if (!def) return {};
  const ring = Math.max(0, tile.ring - 1);
  return scaleCost(def.baseCost, powInt(ctx.defs.rules.ringCostGrowth, ring) * ctx.island.costScale);
}

export function blockerSeconds(ctx: Ctx, tile: Tile): number {
  const def = tile.blocker === null ? undefined : ctx.defs.blockers[tile.blocker];
  if (!def) return 0;
  const ring = Math.max(0, tile.ring - 1);
  const seconds = def.baseSeconds * powInt(ctx.defs.rules.ringTimeGrowth, ring) * ctx.island.timeScale;
  return Math.max(1, Math.ceil(seconds - EPSILON));
}

function levelValue(table: number[], level: number): number {
  return table[Math.min(Math.max(level, 1), table.length) - 1] ?? 0;
}

export function outputMultiplier(ctx: Ctx, level: number): number {
  return levelValue(ctx.defs.rules.outputByLevel, level);
}

export function workforceNeeded(ctx: Ctx, building: Building): number {
  const def = ctx.defs.buildings[building.type];
  if (!def || def.kind === 'dwelling' || building.paused) return 0;
  return levelValue(ctx.defs.rules.workforceByLevel, building.level);
}

export function housingCapacity(ctx: Ctx, buildings: readonly Building[]): number {
  let total = 0;
  for (const b of buildings) {
    if (ctx.defs.buildings[b.type]?.kind === 'dwelling') {
      total += levelValue(ctx.defs.rules.dwellingCapacityByLevel, b.level);
    }
  }
  return total;
}

export function workforceDemand(ctx: Ctx, buildings: readonly Building[]): number {
  let total = 0;
  for (const b of buildings) total += workforceNeeded(ctx, b);
  return total;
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
