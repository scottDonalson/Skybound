import { parseIslandLayout, type IslandLayout, type Placement, type TileKind } from './island';

/**
 * A full 9x9 island for the M0 renderer and gesture spike. Not game content.
 *
 * A ring of blocked tiles around an open interior, with pairs of matching
 * buildings so drag-to-merge can be tried straight away.
 */

const SIZE = 9;

const tiles: TileKind[] = [];
for (let y = 0; y < SIZE; y++) {
  for (let x = 0; x < SIZE; x++) {
    const edge = x === 0 || y === 0 || x === SIZE - 1 || y === SIZE - 1;
    tiles.push(edge ? 'blocked' : 'open');
  }
}

const TYPES = ['wispCollector', 'condenser', 'dwelling', 'smelter', 'loom'];

const placements: Placement[] = [];
for (let y = 1; y < SIZE - 1; y++) {
  for (let x = 1; x < SIZE - 1; x++) {
    // Leave a diagonal band empty so there is room to move things.
    if ((x + y) % 4 === 0) continue;
    const type = TYPES[(x + y * 2) % TYPES.length] ?? 'wispCollector';
    const level = 1 + ((x * 3 + y) % 3);
    placements.push({ x, y, type, level });
  }
}

export const spikeIsland: IslandLayout = parseIslandLayout({
  id: 'spike-9x9',
  name: 'Renderer Spike',
  gridSize: SIZE,
  tiles,
  placements,
});
