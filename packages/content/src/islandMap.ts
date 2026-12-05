import { shaped, type IslandDef, type IslandTileDef, type NodeKind } from '@skybound/sim';

/**
 * Islands are written as two small text maps so a layout can be read at a
 * glance, then turned into the tile list the simulation uses.
 *
 * Ground map:  . open   c cloudbank   C thick cloudbank   o overgrowth
 *              r rockfall   s stormwall   K the Keelstone
 * Node map:    . nothing   v ore vein   f fertile soil   m mist meadow
 *              a amber grove   t terrace
 *
 * Row 0 is the far edge of the island; x runs left to right.
 */

const BLOCKERS: Record<string, string | undefined> = {
  '.': undefined,
  c: 'cloudbank',
  C: 'thickCloudbank',
  o: 'overgrowth',
  r: 'rockfall',
  s: 'stormwall',
  K: undefined,
};

const NODES: Record<string, NodeKind | undefined> = {
  '.': undefined,
  v: 'oreVein',
  f: 'fertileSoil',
  m: 'mistMeadow',
  a: 'amberGrove',
  t: 'terrace',
};

export interface IslandSource extends Omit<IslandDef, 'gridSize' | 'tiles' | 'keel'> {
  ground: string[];
  nodes: string[];
  keelStages: IslandDef['keel']['stages'];
}

export function islandFromMaps(source: IslandSource): IslandDef {
  const { ground, nodes, keelStages, ...rest } = source;
  const gridSize = ground.length;
  const tiles: IslandTileDef[] = [];
  let keel: { x: number; y: number } | null = null;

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
      if (g === 'K') {
        if (keel) throw new Error(`${source.id}: more than one Keelstone`);
        keel = { x, y };
      }
      const tile: IslandTileDef = {};
      const blocker = BLOCKERS[g];
      const node = NODES[n];
      if (blocker) tile.blocker = blocker;
      if (node) tile.node = node;
      tiles.push(tile);
    }
  }

  if (!keel) throw new Error(`${source.id}: no Keelstone on the map`);

  return { ...rest, gridSize, tiles, keel: { ...keel, stages: keelStages } };
}

/**
 * An island from its maps, then given its own outline: `share` of the square
 * is bitten out of the coast, the same way every time for the same seed.
 * The maps stay square and easy to read; the outline is what makes one island
 * look unlike another, and gives each a different amount of land.
 */
export function shapedIsland(seed: number, share: number, source: IslandSource): IslandDef {
  return shaped(islandFromMaps(source), seed, share);
}
