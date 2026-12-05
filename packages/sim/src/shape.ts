/**
 * The outline of an island.
 *
 * Every island is stored as a square grid, but need not fill it: tiles round
 * the edge can be open sky. `shaped` takes a square island and bites tiles out
 * of its coast, one at a time from the outside in, so each island has its own
 * outline and its own amount of land.
 *
 * What is never taken: the ground people land on, the Keelstone and the tiles
 * beside it, and any tile with something in the ground (an ore vein, soil).
 * The land always stays in one piece, and always keeps room for the biggest
 * buildings.
 */

import { nextFloat, seedRng } from './rng';
import type { IslandDef, IslandTileDef } from './types';

/** Two-by-two squares of land an island must keep, so a Skydock, Smelter and Shipyard can all stand. */
const BIG_PLOTS = 3;

function inOnePiece(land: boolean[], size: number, from: number): boolean {
  const seen = new Uint8Array(land.length);
  const queue = [from];
  seen[from] = 1;
  let reached = 0;
  for (let head = 0; head < queue.length; head++) {
    const i = queue[head]!;
    reached++;
    const x = i % size;
    const y = (i - x) / size;
    const next = [x > 0 ? i - 1 : -1, x < size - 1 ? i + 1 : -1, y > 0 ? i - size : -1, y < size - 1 ? i + size : -1];
    for (const n of next) {
      if (n >= 0 && land[n] && !seen[n]) {
        seen[n] = 1;
        queue.push(n);
      }
    }
  }
  let total = 0;
  for (const l of land) if (l) total++;
  return reached === total;
}

function bigPlots(land: boolean[], size: number): number {
  let count = 0;
  for (let y = 0; y < size - 1; y++) {
    for (let x = 0; x < size - 1; x++) {
      const i = y * size + x;
      if (land[i] && land[i + 1] && land[i + size] && land[i + size + 1]) count++;
    }
  }
  return count;
}

/**
 * The island with about `share` of its tiles turned to open sky, the same way
 * every time for the same seed. Returns the island unchanged if no outline
 * that keeps the rules above can be found.
 */
export function shaped(island: IslandDef, seed: number, share: number): IslandDef {
  const size = island.gridSize;
  const count = size * size;
  const keel = island.keel.y * size + island.keel.x;
  const target = Math.round(count * Math.max(0, Math.min(0.45, share)));
  if (target === 0) return island;

  const kept = new Uint8Array(count);
  island.tiles.forEach((t, i) => {
    const x = i % size;
    const y = (i - x) / size;
    const byKeel = Math.abs(x - island.keel.x) + Math.abs(y - island.keel.y) <= 1;
    if (!t.blocker || t.node || byKeel || t.gap) kept[i] = 1;
  });

  for (let attempt = 0; attempt < 8; attempt++) {
    let state = seedRng(Math.imul(seed + attempt, 2654435761) + 97);
    const roll = (): number => {
      const next = nextFloat(state);
      state = next.state;
      return next.value;
    };
    const land = island.tiles.map(t => !t.gap);
    const refused = new Uint8Array(count);
    let taken = 0;
    while (taken < target) {
      // The coast: land with open sky, or the edge of the grid, on at least one side.
      const coast: number[] = [];
      for (let i = 0; i < count; i++) {
        if (!land[i] || kept[i] || refused[i]) continue;
        const x = i % size;
        const y = (i - x) / size;
        // Sides facing open sky. A tile sticking out goes sooner than one in a straight shore, so the
        // sea eats corners and deepens bays, and does not leave a row of single notches.
        const open =
          (x === 0 || !land[i - 1] ? 1 : 0) +
          (x === size - 1 || !land[i + 1] ? 1 : 0) +
          (y === 0 || !land[i - size] ? 1 : 0) +
          (y === size - 1 || !land[i + size] ? 1 : 0);
        for (let n = 0; n < open * open * open; n++) coast.push(i);
      }
      if (coast.length === 0) break;
      const tile = coast[Math.floor(roll() * coast.length)]!;
      land[tile] = false;
      if (inOnePiece(land, size, keel)) taken++;
      else {
        land[tile] = true;
        refused[tile] = 1;
      }
    }
    if (bigPlots(land, size) < BIG_PLOTS) continue;
    const tiles: IslandTileDef[] = island.tiles.map((t, i) => (land[i] ? t : { gap: true }));
    return { ...island, tiles };
  }
  return island;
}
