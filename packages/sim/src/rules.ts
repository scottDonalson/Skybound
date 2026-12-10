/**
 * Shared rule helpers: grid geometry, prices, storage, workforce.
 *
 * No Math.pow or other transcendental functions: their results are not
 * guaranteed identical across JavaScript engines, and the server must be able
 * to reproduce a client's run exactly.
 */

import type { ActionError, Building, BuildingDef, Ctx, GameDefs, Goods, IslandDef, Run, StationRules, Tile } from './types';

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

const ONE_TILE = { w: 1, h: 1 } as const;

/** How much ground a type of building stands on. */
export function sizeOf(defs: GameDefs, type: string, turned?: boolean): { w: number; h: number } {
  const size = defs.buildings[type]?.size ?? ONE_TILE;
  return turned ? { w: size.h, h: size.w } : size;
}

/** The building standing on a tile, for every tile with one. A big building is on several. */
export function occupancy(defs: GameDefs, run: Pick<Run, 'buildings' | 'gridSize'>): Map<number, Building> {
  const at = new Map<number, Building>();
  for (const b of run.buildings) {
    const { w, h } = sizeOf(defs, b.type, b.turned);
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) at.set(tileIndex(run.gridSize, b.x + dx, b.y + dy), b);
    }
  }
  return at;
}

export function buildingAt(defs: GameDefs, run: Pick<Run, 'buildings' | 'gridSize'>, x: number, y: number): Building | undefined {
  return run.buildings.find(b => {
    const { w, h } = sizeOf(defs, b.type, b.turned);
    return x >= b.x && y >= b.y && x < b.x + w && y < b.y + h;
  });
}

/**
 * Why a building of this type cannot stand with its corner at (x, y), or null
 * when it can. `ignoreId` is a building to look through: the one being moved.
 */
/** Is this tile land with open sky on at least one side: the edge of the grid, or a gap? */
export function isEdgeTile(run: Pick<Run, 'gridSize' | 'tiles'>, x: number, y: number): boolean {
  const n = run.gridSize;
  if (!inGrid(n, x, y) || run.tiles[tileIndex(n, x, y)]?.gap) return false;
  const sky = (ax: number, ay: number) => !inGrid(n, ax, ay) || run.tiles[tileIndex(n, ax, ay)]?.gap === true;
  return sky(x - 1, y) || sky(x + 1, y) || sky(x, y - 1) || sky(x, y + 1);
}

/** Does a footprint touch the edge of the island anywhere? */
export function atEdge(run: Pick<Run, 'gridSize' | 'tiles'>, x: number, y: number, w: number, h: number): boolean {
  for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) if (isEdgeTile(run, x + dx, y + dy)) return true;
  return false;
}

export function placeError(
  ctx: Ctx,
  run: Run,
  type: string,
  x: number,
  y: number,
  ignoreId?: number,
  turned?: boolean
): ActionError | null {
  const def = ctx.defs.buildings[type];
  const { w, h } = sizeOf(ctx.defs, type, turned);
  const at = occupancy(ctx.defs, run);
  let error: ActionError | null = null;
  // Report the plainest fault first, whichever tile it is on.
  const rank: ActionError[] = ['outside-grid', 'tile-not-open', 'tile-occupied', 'needs-node', 'needs-edge'];
  const note = (e: ActionError) => {
    if (error === null || rank.indexOf(e) < rank.indexOf(error)) error = e;
  };
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      if (!inGrid(run.gridSize, x + dx, y + dy)) {
        note('outside-grid');
        continue;
      }
      const index = tileIndex(run.gridSize, x + dx, y + dy);
      if (!isOpen(ctx.island, run.tiles, index)) note('tile-not-open');
      const there = at.get(index);
      if (there && there.id !== ignoreId) note('tile-occupied');
      if (def?.requiresNode && run.tiles[index]?.node !== def.requiresNode) note('needs-node');
    }
  }
  if (def?.edge && !atEdge(run, x, y, w, h)) note('needs-edge');
  return error;
}

/**
 * Where to put a building so that it covers the tile (x, y): that tile as its
 * corner if it fits there, otherwise the nearest corner that still covers it.
 * Null when it fits nowhere over that tile.
 */
export function anchorFor(
  ctx: Ctx,
  run: Run,
  type: string,
  x: number,
  y: number,
  ignoreId?: number,
  turned?: boolean
): { x: number; y: number } | null {
  const { w, h } = sizeOf(ctx.defs, type, turned);
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      if (placeError(ctx, run, type, x - dx, y - dy, ignoreId, turned) === null) return { x: x - dx, y: y - dy };
    }
  }
  return null;
}

/** Every other building that a building of this type would overlap with its corner at (x, y). */
export function overlapped(
  defs: GameDefs,
  run: Pick<Run, 'buildings' | 'gridSize'>,
  type: string,
  x: number,
  y: number,
  ignoreId?: number,
  turned?: boolean
): Building[] {
  const { w, h } = sizeOf(defs, type, turned);
  const at = occupancy(defs, run);
  const out: Building[] = [];
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      if (!inGrid(run.gridSize, x + dx, y + dy)) continue;
      const there = at.get(tileIndex(run.gridSize, x + dx, y + dy));
      if (there && there.id !== ignoreId && !out.includes(there)) out.push(there);
    }
  }
  return out;
}

/**
 * Carry a run over to a bigger version of the same island: `fresh` is a new
 * run of the bigger island, and the old one sits `by` tiles in from its edges.
 * The new outer ground comes from `fresh`; everything else is kept. An island
 * that has had others joined to it is left alone.
 */
export function padRun(run: Run, fresh: Run, by: number): Run {
  const size = run.gridSize + 2 * by;
  if (fresh.gridSize !== size || run.parts) return run;
  const move = (index: number) => (Math.floor(index / run.gridSize) + by) * size + (index % run.gridSize) + by;
  const tiles = [...fresh.tiles];
  run.tiles.forEach((tile, i) => {
    tiles[move(i)] = tile;
  });
  return {
    ...run,
    gridSize: size,
    tiles,
    buildings: run.buildings.map(b => ({ ...b, x: b.x + by, y: b.y + by })),
    crews: run.crews.map(c => (c ? { ...c, tile: move(c.tile) } : c)),
  };
}

/**
 * Make a run obey the footprints in the definitions. For a save from before
 * buildings had sizes: anything that now overlaps is moved to the nearest
 * ground that takes it, and if there is none it is taken down and every
 * building that went into it is paid back in full, storage or no storage.
 */
export function settle(ctx: Ctx, run: Run): Run {
  const big = (b: Building) => {
    const { w, h } = sizeOf(ctx.defs, b.type, b.turned);
    return w * h > 1;
  };
  if (!run.buildings.some(big)) return run;
  // One-tile buildings stay where they are. Big ones are fitted round them, oldest first.
  let next: Run = { ...run, buildings: run.buildings.filter(b => !big(b)) };
  let goods: Record<string, number> = { ...run.goods };
  const purchases: Record<string, number> = { ...run.purchases };
  let changed = false;
  for (const b of run.buildings.filter(big)) {
    let best: { x: number; y: number } | null = null;
    let bestDistance = 0;
    for (let y = 0; y < run.gridSize; y++) {
      for (let x = 0; x < run.gridSize; x++) {
        if (placeError(ctx, next, b.type, x, y, undefined, b.turned) !== null) continue;
        const distance = Math.abs(x - b.x) + Math.abs(y - b.y);
        if (best === null || distance < bestDistance) {
          best = { x, y };
          bestDistance = distance;
        }
      }
    }
    if (best) {
      if (best.x !== b.x || best.y !== b.y) changed = true;
      next = { ...next, buildings: [...next.buildings, { ...b, x: best.x, y: best.y }] };
      continue;
    }
    changed = true;
    const merged = powInt(2, b.level - 1);
    const def = ctx.defs.buildings[b.type];
    for (const good in def?.baseCost ?? {}) goods[good] = (goods[good] ?? 0) + (def!.baseCost[good] ?? 0) * merged;
    purchases[b.type] = Math.max(0, (purchases[b.type] ?? 0) - merged);
  }
  if (!changed) return run;
  const order = new Map(run.buildings.map((b, i) => [b.id, i]));
  return {
    ...next,
    buildings: [...next.buildings].sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0)),
    goods,
    purchases,
  };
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

/** How many a Dwelling houses. `bonus` is what a service in reach adds, as a fraction (see housingBonuses). */
export function dwellingCapacity(ctx: Ctx, building: Building, bonus = 0): number {
  if (ctx.defs.buildings[building.type]?.kind !== 'dwelling') return 0;
  const base = levelValue(ctx.defs.rules.dwellingCapacityByLevel, building.level);
  return bonus > 0 ? Math.floor(base * (1 + bonus) + EPSILON) : base;
}

/** How deep a service building's lee is, in tiles. 0 for anything else. */
export function serviceReach(defs: GameDefs, building: Building): number {
  const serves = defs.buildings[building.type]?.serves;
  return serves ? serves.reach + building.level - 1 : 0;
}

/** Tiles between two buildings, walking along the grid: 0 when they overlap, 1 when they touch. */
function tilesApart(defs: GameDefs, a: Building, b: Building): number {
  const sa = sizeOf(defs, a.type, a.turned);
  const sb = sizeOf(defs, b.type, b.turned);
  const dx = Math.max(0, a.x - (b.x + sb.w - 1), b.x - (a.x + sa.w - 1));
  const dy = Math.max(0, a.y - (b.y + sb.h - 1), b.y - (a.y + sa.h - 1));
  return dx + dy;
}

/** Which way the wind blows across an island's grid: one step downwind. */
export function windOf(island: IslandDef): { x: number; y: number } {
  switch (island.wind) {
    case 'north':
      return { x: 0, y: 1 };
    case 'south':
      return { x: 0, y: -1 };
    case 'east':
      return { x: -1, y: 0 };
    default:
      return { x: 1, y: 0 };
  }
}

/** A block of tiles, both corners included. */
export interface Tiles {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/**
 * The ground a service building shelters when the wind blows toward `toward`: what lies downwind
 * of it, a tile wider than it on either side and as deep as its reach. Null for anything else.
 * It may run off the island; nothing stands there.
 */
export function leeOf(defs: GameDefs, building: Building, toward: { x: number; y: number }): Tiles | null {
  const reach = serviceReach(defs, building);
  if (reach === 0) return null;
  const { w, h } = sizeOf(defs, building.type, building.turned);
  const x1 = building.x + w - 1;
  const y1 = building.y + h - 1;
  if (toward.x > 0) return { x0: x1 + 1, x1: x1 + reach, y0: building.y - 1, y1: y1 + 1 };
  if (toward.x < 0) return { x0: building.x - reach, x1: building.x - 1, y0: building.y - 1, y1: y1 + 1 };
  if (toward.y > 0) return { x0: building.x - 1, x1: x1 + 1, y0: y1 + 1, y1: y1 + reach };
  return { x0: building.x - 1, x1: x1 + 1, y0: building.y - reach, y1: building.y - 1 };
}

/** Dwelling id to the extra it houses for standing in the lee of a service building, as a fraction. */
export function housingBonuses(ctx: Ctx, buildings: readonly Building[]): Record<number, number> {
  const { defs } = ctx;
  const services = buildings.filter(b => defs.buildings[b.type]?.serves);
  const out: Record<number, number> = {};
  if (services.length === 0) return out;
  const toward = windOf(ctx.island);
  const lees = services.map(s => ({ lee: leeOf(defs, s, toward)!, housing: defs.buildings[s.type]!.serves!.housing }));
  for (const b of buildings) {
    if (defs.buildings[b.type]?.kind !== 'dwelling') continue;
    const { w, h } = sizeOf(defs, b.type, b.turned);
    let best = 0;
    for (const { lee, housing } of lees) {
      // Any part of the house in the lee is enough.
      if (housing > best && b.x <= lee.x1 && b.x + w - 1 >= lee.x0 && b.y <= lee.y1 && b.y + h - 1 >= lee.y0) best = housing;
    }
    if (best > 0) out[b.id] = best;
  }
  return out;
}

/** Housing per citizen tier. */
export function housingCapacity(ctx: Ctx, buildings: readonly Building[]): number[] {
  const total = new Array<number>(tierCount(ctx)).fill(0);
  const bonuses = housingBonuses(ctx, buildings);
  for (const b of buildings) {
    const tier = b.tier ?? 0;
    if (tier < total.length) total[tier] = (total[tier] ?? 0) + dwellingCapacity(ctx, b, bonuses[b.id] ?? 0);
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
    caps[good.id] = good.money ? purseSize(ctx, buildings) : Math.floor((ctx.island.baseCaps[good.id] ?? 0) + bonus);
  }
  return caps;
}

export interface Haul {
  /** The input that has furthest to come. */
  good: string;
  /** Tiles it is carried: 1 when the two buildings touch. */
  tiles: number;
  /** Output lost to the carrying, as a fraction. 0 within the free distance. */
  loss: number;
}

/**
 * How far a workplace's inputs are carried: for each, the distance to the
 * nearest other building that makes it or stores goods (a Hold or a Skydock),
 * and of those the furthest. Null for a building that uses nothing, or when
 * the island has nowhere any of its inputs could come from.
 */
export function haulFor(ctx: Ctx, buildings: readonly Building[], building: Building): Haul | null {
  const { defs } = ctx;
  const haul = defs.rules.haul;
  const def = defs.buildings[building.type];
  if (!haul || !def?.produces || !def.consumes || def.consumes.length === 0) return null;
  let worst: Haul | null = null;
  for (const input of def.consumes) {
    let nearest = -1;
    for (const other of buildings) {
      if (other.id === building.id) continue;
      const otherDef = defs.buildings[other.type];
      const source = otherDef?.produces?.good === input.good || otherDef?.kind === 'warehouse' || otherDef?.kind === 'dock';
      if (!source) continue;
      const tiles = tilesApart(defs, building, other);
      if (nearest < 0 || tiles < nearest) nearest = tiles;
    }
    if (nearest < 0) continue;
    if (worst === null || nearest > worst.tiles) {
      const over = Math.max(0, nearest - haul.freeTiles);
      worst = { good: input.good, tiles: nearest, loss: Math.min(haul.maxLoss, over * haul.lossPerTile) };
    }
  }
  return worst;
}

export interface HaulRoute {
  /** The building the goods come from, and the one they go to. */
  from: number;
  to: number;
  good: string;
  tiles: number;
}

/**
 * Every path goods are carried along: for each input of each workplace, the
 * nearest building it can be fetched from. This is what haulFor measures, laid
 * out for drawing. The first of several equally near wins, so the paths do not
 * jump about.
 */
export function haulRoutes(ctx: Ctx, buildings: readonly Building[]): HaulRoute[] {
  const { defs } = ctx;
  const out: HaulRoute[] = [];
  if (!defs.rules.haul) return out;
  for (const b of buildings) {
    const def = defs.buildings[b.type];
    if (!def?.produces || !def.consumes) continue;
    for (const input of def.consumes) {
      let from = -1;
      let nearest = -1;
      for (const other of buildings) {
        if (other.id === b.id) continue;
        const otherDef = defs.buildings[other.type];
        const source = otherDef?.produces?.good === input.good || otherDef?.kind === 'warehouse' || otherDef?.kind === 'dock';
        if (!source) continue;
        const tiles = tilesApart(defs, b, other);
        if (nearest < 0 || tiles < nearest) {
          nearest = tiles;
          from = other.id;
        }
      }
      if (from >= 0) out.push({ from, to: b.id, good: input.good, tiles: nearest });
    }
  }
  return out;
}

/** Building id to how far its inputs are carried, for every building that loses output to it. */
export function haulLosses(ctx: Ctx, run: Pick<Run, 'buildings'>): Record<number, Haul> {
  const out: Record<number, Haul> = {};
  if (!ctx.defs.rules.haul) return out;
  for (const b of run.buildings) {
    const haul = haulFor(ctx, run.buildings, b);
    if (haul && haul.loss > 0) out[b.id] = haul;
  }
  return out;
}

/**
 * Layout bonuses, as a fraction of output, per building id. Negative when
 * carrying its inputs costs a building more than its neighbours give it.
 *
 * - A building whose inputs are carried a long way loses output (see haulFor).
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
  const at = occupancy(ctx.defs, run);
  const hauls = haulLosses(ctx, run);

  const bonuses: Record<number, number> = {};
  for (const b of run.buildings) {
    const def = defs[b.type];
    if (!def?.produces) continue;
    let supply = 0;
    let aura = 0;
    // Every building touching any side of this one, each counted once however long the shared wall.
    const touching = new Set<Building>();
    const { w, h } = sizeOf(ctx.defs, b.type, b.turned);
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        for (const n of neighbours(run.gridSize, tileIndex(run.gridSize, b.x + dx, b.y + dy))) {
          const other = at.get(n);
          if (other && other.id !== b.id) touching.add(other);
        }
      }
    }
    for (const other of touching) {
      const made = defs[other.type]?.produces?.good;
      if (made !== undefined && def.consumes?.some(c => c.good === made)) supply += rules.adjacencyBonus;
      if (other.level >= rules.maxLevel && defs[other.type]?.produces) aura += rules.auraBonus;
    }
    const total = Math.min(supply, rules.adjacencyMax) + aura - (hauls[b.id]?.loss ?? 0);
    if (total > EPSILON || total < -EPSILON) bonuses[b.id] = total;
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

// ---------------------------------------------------------------------------
// The three jobs inside a workplace (see StationRules)
// ---------------------------------------------------------------------------

/** Is this a building with the three jobs: one that makes something? */
export function hasStations(ctx: Ctx, building: Building): boolean {
  const def = ctx.defs.buildings[building.type];
  return ctx.defs.rules.stations !== undefined && def?.produces !== undefined && (def.kind === 'extractor' || def.kind === 'processor');
}

export function crewOf(st: StationRules, building: Pick<Building, 'crew'>): readonly number[] {
  return building.crew ?? [st.evenPoints, st.evenPoints, st.evenPoints];
}

/** A station's level, counting from 0, for the seconds it has been worked. */
export function stationLevel(st: StationRules, worked: number): number {
  let level = 0;
  for (const needed of st.levelSeconds) if (worked >= needed) level++;
  return level;
}

/** Which station something has broken at (0, 1 or 2), or -1. */
export function brokenStation(st: StationRules, building: Pick<Building, 'id' | 'level' | 'wear'>): number {
  return (building.wear ?? 0) >= st.wearSeconds ? (building.id + building.level) % 3 : -1;
}

/** What a workplace's find is worth: some minutes of what it makes. */
export function findOf(ctx: Ctx, building: Building): Goods {
  const def = ctx.defs.buildings[building.type];
  const st = ctx.defs.rules.stations;
  if (!def?.produces || !st) return {};
  return { [def.produces.good]: Math.ceil(def.produces.perMinute * outputMultiplier(ctx, building.level) * st.findMinutes) };
}

export interface StationsView {
  /** Crew points on each of the three jobs. */
  crew: number[];
  /** Each station's level, from 0, and the seconds of work until its next (null at the top). */
  levels: number[];
  nextLevelIn: (number | null)[];
  /** Each job's pace, where 1 is an even crew at a new station with nothing far to carry. */
  pace: number[];
  /** The slowest of the three: what the workplace's output is multiplied by. */
  pipe: number;
  /** The station something has broken at, or -1, and the seconds until its people have mended it. */
  broken: number;
  mendIn: number;
  findReady: boolean;
  findIn: number;
  find: Goods;
}

/** How the three jobs of one workplace stand. `loss` is what haul distance costs it (see haulFor). */
export function stationsOf(ctx: Ctx, building: Building, loss: number): StationsView | null {
  const st = ctx.defs.rules.stations;
  if (!st || !hasStations(ctx, building)) return null;
  const crew = crewOf(st, building).slice();
  const worked = building.worked ?? [0, 0, 0];
  const broken = brokenStation(st, building);
  const levels = [0, 1, 2].map(j => stationLevel(st, worked[j] ?? 0));
  const pace = [0, 1, 2].map(
    j => ((crew[j] ?? 0) / st.evenPoints) * (1 + st.levelBonus * (levels[j] ?? 0)) * (j === 0 ? 1 - loss : 1) * (j === broken ? 1 - st.wearLoss : 1)
  );
  return {
    crew,
    levels,
    nextLevelIn: [0, 1, 2].map(j => {
      const next = st.levelSeconds[levels[j] ?? 0];
      const share = (crew[j] ?? 0) / st.evenPoints;
      return next === undefined || share <= 0 ? null : Math.ceil((next - (worked[j] ?? 0)) / share);
    }),
    pace,
    pipe: Math.min(...pace),
    broken,
    mendIn: broken < 0 ? 0 : Math.max(0, st.wearSeconds + st.mendSeconds - (building.wear ?? 0)),
    findReady: (building.found ?? 0) >= st.findSeconds,
    findIn: Math.max(0, st.findSeconds - (building.found ?? 0)),
    find: findOf(ctx, building),
  };
}

// ---------------------------------------------------------------------------
// Coin (see RulesDef.coin)
// ---------------------------------------------------------------------------

/** The id of the good that is money, or null where there is none. */
export function moneyOf(defs: GameDefs): string | null {
  return defs.goods.find(g => g.money)?.id ?? null;
}

/** Coin a minute a building costs to keep. Dwellings and anything switched off cost nothing. */
export function upkeepOf(ctx: Ctx, building: Building): number {
  const coin = ctx.defs.rules.coin;
  const def = ctx.defs.buildings[building.type];
  if (!coin || !def || def.kind === 'dwelling' || building.paused) return 0;
  const { w, h } = sizeOf(ctx.defs, building.type);
  // Steeply with its level: what a new building costs to keep is little, what a much-merged one costs is a great deal.
  return coin.upkeepPerTile * w * h * Math.pow(building.level, coin.upkeepPower ?? 2);
}

/** How long a Drift Crate given to a crew takes off a clear that takes `total` seconds in all. */
export function crateClearSeconds(ctx: Ctx, total: number): number {
  const { rules } = ctx.defs;
  return Math.max(rules.crateClearSeconds, Math.round(total * (rules.crateClearShare ?? 0)));
}

/** How much coin an island's purse holds (see RulesDef.coin.purse). Without that rule, any amount. */
export function purseSize(ctx: Ctx, buildings: readonly Building[]): number {
  const purse = ctx.defs.rules.coin?.purse;
  if (!purse) return Infinity;
  const roofs = housingCapacity(ctx, buildings);
  let size = purse.base;
  roofs.forEach((count, tier) => {
    size += count * (purse.perHead[tier] ?? 0);
  });
  return Math.floor(size);
}
