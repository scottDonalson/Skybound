import { seedRng } from './rng';
import { beaconIndex, neighbours } from './rules';
import type { Building, Ctx, Run, Tile } from './types';

/**
 * Distance of every tile from the landing area, walking edge to edge.
 * Tiles that start open are ring 0; a blocker touching them is ring 1.
 */
function computeRings(ctx: Ctx): number[] {
  const { island } = ctx;
  const count = island.gridSize * island.gridSize;
  const beacon = beaconIndex(island);
  const rings = new Array<number>(count).fill(-1);
  const queue: number[] = [];

  for (let i = 0; i < count; i++) {
    if (!island.tiles[i]?.blocker && i !== beacon) {
      rings[i] = 0;
      queue.push(i);
    }
  }
  for (let head = 0; head < queue.length; head++) {
    const current = queue[head]!;
    for (const n of neighbours(island.gridSize, current)) {
      if (rings[n] === -1) {
        rings[n] = rings[current]! + 1;
        queue.push(n);
      }
    }
  }
  return rings.map(r => (r < 0 ? 0 : r));
}

/** A fresh run of an island: the state at the moment of landing. */
export function createRun(ctx: Ctx, seed: number): Run {
  const { island } = ctx;
  const rings = computeRings(ctx);

  const tiles: Tile[] = island.tiles.map((t, i) => ({
    blocker: t.blocker ?? null,
    node: t.node ?? null,
    ring: rings[i] ?? 0,
  }));

  const buildings: Building[] = island.start.buildings.map((b, i) => ({
    id: i + 1,
    type: b.type,
    level: b.level,
    x: b.x,
    y: b.y,
  }));

  const goods: Record<string, number> = {};
  for (const good of ctx.defs.goods) goods[good.id] = island.start.goods[good.id] ?? 0;

  return {
    islandId: island.id,
    time: 0,
    gridSize: island.gridSize,
    tiles,
    buildings,
    nextBuildingId: buildings.length + 1,
    purchases: {},
    goods,
    citizens: 0,
    satisfaction: 0,
    crews: new Array(island.start.crews).fill(null),
    beaconStage: 0,
    beaconDelivered: {},
    completedAt: null,
    rng: seedRng(seed),
    log: [],
  };
}
