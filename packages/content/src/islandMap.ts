import type { IslandDef, IslandTileDef, NodeKind } from '@skybound/sim';

/**
 * Islands are written as two small text maps so a layout can be read at a
 * glance, then turned into the tile list the simulation uses.
 *
 * Ground map:  . open   c cloudbank   C thick cloudbank   o overgrowth
 *              r rockfall   B the Beacon
 * Node map:    . nothing   v ore vein   f fertile soil
 *
 * Row 0 is the far edge of the island; x runs left to right.
 */

const BLOCKERS: Record<string, string | undefined> = {
  '.': undefined,
  c: 'cloudbank',
  C: 'thickCloudbank',
  o: 'overgrowth',
  r: 'rockfall',
  B: undefined,
};

const NODES: Record<string, NodeKind | undefined> = {
  '.': undefined,
  v: 'oreVein',
  f: 'fertileSoil',
};

export interface IslandSource extends Omit<IslandDef, 'gridSize' | 'tiles' | 'beacon'> {
  ground: string[];
  nodes: string[];
  beaconStages: IslandDef['beacon']['stages'];
}

export function islandFromMaps(source: IslandSource): IslandDef {
  const { ground, nodes, beaconStages, ...rest } = source;
  const gridSize = ground.length;
  const tiles: IslandTileDef[] = [];
  let beacon: { x: number; y: number } | null = null;

  if (nodes.length !== gridSize) {
    throw new Error(`${source.id}: node map has ${nodes.length} rows, ground map has ${gridSize}`);
  }

  for (let y = 0; y < gridSize; y++) {
    const groundRow = ground[y] ?? '';
    const nodeRow = nodes[y] ?? '';
    if (groundRow.length !== gridSize || nodeRow.length !== gridSize) {
      throw new Error(`${source.id}: row ${y} must be ${gridSize} characters wide in both maps`);
    }
    for (let x = 0; x < gridSize; x++) {
      const g = groundRow[x] ?? '?';
      const n = nodeRow[x] ?? '?';
      if (!(g in BLOCKERS)) throw new Error(`${source.id}: unknown ground character "${g}" at (${x}, ${y})`);
      if (!(n in NODES)) throw new Error(`${source.id}: unknown node character "${n}" at (${x}, ${y})`);
      if (g === 'B') {
        if (beacon) throw new Error(`${source.id}: more than one Beacon`);
        beacon = { x, y };
      }
      const tile: IslandTileDef = {};
      const blocker = BLOCKERS[g];
      const node = NODES[n];
      if (blocker) tile.blocker = blocker;
      if (node) tile.node = node;
      tiles.push(tile);
    }
  }

  if (!beacon) throw new Error(`${source.id}: no Beacon on the map`);

  return { ...rest, gridSize, tiles, beacon: { ...beacon, stages: beaconStages } };
}
