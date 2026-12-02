/**
 * What happens when a building is dropped on a tile.
 *
 * Plain TypeScript with no React Native imports so it can be unit tested. This
 * is spike code: the real merge rules move into @skybound/sim in M1.
 */

export interface SpikeBuilding {
  id: string;
  x: number;
  y: number;
  type: string;
  level: number;
}

export const MAX_LEVEL = 4;

export type DropResult =
  | { kind: 'merge'; buildings: SpikeBuilding[]; type: string; level: number; x: number; y: number }
  | { kind: 'move'; buildings: SpikeBuilding[] }
  | { kind: 'none'; reason: 'same-tile' | 'blocked' | 'outside' | 'different' | 'max-level' | 'no-source' };

/**
 * @param tilesOpen row-major, gridSize * gridSize; true where a building may stand
 */
export function resolveDrop(
  buildings: SpikeBuilding[],
  tilesOpen: boolean[],
  gridSize: number,
  from: { x: number; y: number },
  to: { x: number; y: number }
): DropResult {
  const source = buildings.find(b => b.x === from.x && b.y === from.y);
  if (!source) return { kind: 'none', reason: 'no-source' };

  if (to.x < 0 || to.y < 0 || to.x >= gridSize || to.y >= gridSize) {
    return { kind: 'none', reason: 'outside' };
  }
  if (to.x === from.x && to.y === from.y) return { kind: 'none', reason: 'same-tile' };
  if (!tilesOpen[to.y * gridSize + to.x]) return { kind: 'none', reason: 'blocked' };

  const target = buildings.find(b => b.x === to.x && b.y === to.y);

  if (!target) {
    return {
      kind: 'move',
      buildings: buildings.map(b => (b.id === source.id ? { ...b, x: to.x, y: to.y } : b)),
    };
  }

  if (target.type !== source.type || target.level !== source.level) {
    return { kind: 'none', reason: 'different' };
  }
  if (source.level >= MAX_LEVEL) return { kind: 'none', reason: 'max-level' };

  const level = source.level + 1;
  return {
    kind: 'merge',
    type: source.type,
    level,
    x: to.x,
    y: to.y,
    // The result stays on the tile that was dropped onto.
    buildings: buildings
      .filter(b => b.id !== source.id)
      .map(b => (b.id === target.id ? { ...b, level } : b)),
  };
}
