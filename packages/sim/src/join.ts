/**
 * Joining islands: one island's land is set against another's and the two
 * become a single island with one grid, one stock and one workforce.
 *
 * A joined island is no longer a square of land. Its grid is still a square of
 * tiles, but some of them are gaps: open sky where nothing can be built.
 */

import type { Building, Clearing, IslandDef, Run, Tile } from './types';

/** The four edges of an island, in grid terms: north is y - 1, east is x + 1. */
export type Side = 'north' | 'east' | 'south' | 'west';
export const SIDES: readonly Side[] = ['north', 'east', 'south', 'west'];

export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

const GAP: Tile = { blocker: null, node: null, ring: 0, gap: true };

/** The smallest rectangle holding all of an island's land. */
export function landBounds(run: Pick<Run, 'tiles' | 'gridSize'>): Bounds {
  const size = run.gridSize;
  let minX = size;
  let minY = size;
  let maxX = -1;
  let maxY = -1;
  for (let i = 0; i < run.tiles.length; i++) {
    if (run.tiles[i]!.gap) continue;
    const x = i % size;
    const y = (i - x) / size;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  if (maxX < 0) return { minX: 0, minY: 0, maxX: size - 1, maxY: size - 1 };
  return { minX, minY, maxX, maxY };
}

function isLand(run: Pick<Run, 'tiles' | 'gridSize'>, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= run.gridSize || y >= run.gridSize) return false;
  return !run.tiles[y * run.gridSize + x]!.gap;
}

/**
 * Where the guest's grid origin lands, in the host's coordinates, when the
 * guest is set flush against one side of the host and slid along it by `offset`
 * tiles. Offset 0 lines up the two islands' top or left edges.
 */
export function berth(
  host: Pick<Run, 'tiles' | 'gridSize'>,
  guest: Pick<Run, 'tiles' | 'gridSize'>,
  side: Side,
  offset: number
): { x: number; y: number } {
  const h = landBounds(host);
  const g = landBounds(guest);
  switch (side) {
    case 'east':
      return { x: h.maxX + 1 - g.minX, y: h.minY + offset - g.minY };
    case 'west':
      return { x: h.minX - 1 - g.maxX, y: h.minY + offset - g.minY };
    case 'south':
      return { x: h.minX + offset - g.minX, y: h.maxY + 1 - g.minY };
    case 'north':
      return { x: h.minX + offset - g.minX, y: h.minY - 1 - g.maxY };
  }
}

/** The offsets worth trying on a side: every one where the two rectangles overlap along the edge. */
export function berthOffsets(
  host: Pick<Run, 'tiles' | 'gridSize'>,
  guest: Pick<Run, 'tiles' | 'gridSize'>,
  side: Side
): { min: number; max: number } {
  const h = landBounds(host);
  const g = landBounds(guest);
  const along = side === 'east' || side === 'west';
  const hostLength = along ? h.maxY - h.minY + 1 : h.maxX - h.minX + 1;
  const guestLength = along ? g.maxY - g.minY + 1 : g.maxX - g.minX + 1;
  return { min: 1 - guestLength, max: hostLength - 1 };
}

/** A berth holds when no land overlaps and at least one tile of each island shares an edge. */
export function berthHolds(
  host: Pick<Run, 'tiles' | 'gridSize'>,
  guest: Pick<Run, 'tiles' | 'gridSize'>,
  at: { x: number; y: number }
): boolean {
  if (!Number.isInteger(at.x) || !Number.isInteger(at.y)) return false;
  let touching = false;
  for (let i = 0; i < guest.tiles.length; i++) {
    if (guest.tiles[i]!.gap) continue;
    const x = (i % guest.gridSize) + at.x;
    const y = Math.floor(i / guest.gridSize) + at.y;
    if (isLand(host, x, y)) return false;
    if (!touching && (isLand(host, x - 1, y) || isLand(host, x + 1, y) || isLand(host, x, y - 1) || isLand(host, x, y + 1))) {
      touching = true;
    }
  }
  return touching;
}

/** How many tile edges the two islands would share. More is a wider seam to build across. */
export function seamLength(
  host: Pick<Run, 'tiles' | 'gridSize'>,
  guest: Pick<Run, 'tiles' | 'gridSize'>,
  at: { x: number; y: number }
): number {
  let edges = 0;
  for (let i = 0; i < guest.tiles.length; i++) {
    if (guest.tiles[i]!.gap) continue;
    const x = (i % guest.gridSize) + at.x;
    const y = Math.floor(i / guest.gridSize) + at.y;
    if (isLand(host, x - 1, y)) edges++;
    if (isLand(host, x + 1, y)) edges++;
    if (isLand(host, x, y - 1)) edges++;
    if (isLand(host, x, y + 1)) edges++;
  }
  return edges;
}

/**
 * Make one island of two. The host keeps its identity, its clock, its Keelstone
 * and its Drift Crate; everything the guest had is added to it.
 *
 * - Land: the guest's tiles are set at `at` (host coordinates). The grid grows
 *   to the smallest square that holds both, so every tile index may change.
 * - The guest's blockers keep their own island's cost and time scales.
 * - The guest's Keelstone tile becomes ordinary open ground.
 * - Stock, citizens and crews are added together. Building prices carry on
 *   from whichever island had bought more of each type.
 */
export function stitch(host: Run, guest: Run, guestDef: IslandDef, at: { x: number; y: number }): Run {
  const h = landBounds(host);
  const g = landBounds(guest);
  const minX = Math.min(h.minX, at.x + g.minX);
  const minY = Math.min(h.minY, at.y + g.minY);
  const maxX = Math.max(h.maxX, at.x + g.maxX);
  const maxY = Math.max(h.maxY, at.y + g.maxY);
  const size = Math.max(maxX - minX + 1, maxY - minY + 1);

  const hostShift = { x: -minX, y: -minY };
  const guestShift = { x: at.x - minX, y: at.y - minY };
  const moved = (from: number, index: number, shift: { x: number; y: number }) => {
    const x = index % from;
    const y = (index - x) / from;
    return (y + shift.y) * size + (x + shift.x);
  };

  const tiles = new Array<Tile>(size * size).fill(GAP);
  host.tiles.forEach((tile, i) => {
    if (!tile.gap) tiles[moved(host.gridSize, i, hostShift)] = tile;
  });
  guest.tiles.forEach((tile, i) => {
    if (tile.gap) return;
    tiles[moved(guest.gridSize, i, guestShift)] = {
      ...tile,
      costScale: tile.costScale ?? guestDef.costScale,
      timeScale: tile.timeScale ?? guestDef.timeScale,
    };
  });

  const idShift = host.nextBuildingId - 1;
  const buildings: Building[] = [
    ...host.buildings.map(b => ({ ...b, x: b.x + hostShift.x, y: b.y + hostShift.y })),
    ...guest.buildings.map(b => ({ ...b, id: b.id + idShift, x: b.x + guestShift.x, y: b.y + guestShift.y })),
  ];

  const crew = (from: number, shift: { x: number; y: number }) => (c: Clearing | null) =>
    c === null ? null : { ...c, tile: moved(from, c.tile, shift) };

  const goods: Record<string, number> = { ...host.goods };
  for (const good in guest.goods) goods[good] = (goods[good] ?? 0) + (guest.goods[good] ?? 0);

  const purchases: Record<string, number> = { ...host.purchases };
  for (const type in guest.purchases) purchases[type] = Math.max(purchases[type] ?? 0, guest.purchases[type] ?? 0);

  const hostParts = host.parts ?? [{ islandId: host.islandId, x: 0, y: 0 }];

  return {
    ...host,
    gridSize: size,
    tiles,
    buildings,
    nextBuildingId: host.nextBuildingId + guest.nextBuildingId - 1,
    purchases,
    goods,
    citizens: host.citizens.map((count, tier) => count + (guest.citizens[tier] ?? 0)),
    crews: [...host.crews.map(crew(host.gridSize, hostShift)), ...guest.crews.map(crew(guest.gridSize, guestShift))],
    parts: [
      ...hostParts.map(p => ({ ...p, x: p.x + hostShift.x, y: p.y + hostShift.y })),
      { islandId: guest.islandId, x: guestShift.x, y: guestShift.y },
    ],
  };
}
