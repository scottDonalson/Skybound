import { describe, expect, it } from 'vitest';
import { resolveDrop, type SpikeBuilding } from './dropLogic';

const SIZE = 3;
// Centre tile blocked.
const open = [true, true, true, true, false, true, true, true, true];

const b = (id: string, x: number, y: number, type = 'condenser', level = 1): SpikeBuilding => ({
  id,
  x,
  y,
  type,
  level,
});

describe('resolveDrop', () => {
  it('merges two matching buildings onto the target tile', () => {
    const result = resolveDrop([b('a', 0, 0), b('b', 2, 0)], open, SIZE, { x: 0, y: 0 }, { x: 2, y: 0 });
    expect(result.kind).toBe('merge');
    if (result.kind !== 'merge') return;
    expect(result.level).toBe(2);
    expect(result.buildings).toEqual([b('b', 2, 0, 'condenser', 2)]);
  });

  it('moves onto an empty open tile', () => {
    const result = resolveDrop([b('a', 0, 0)], open, SIZE, { x: 0, y: 0 }, { x: 1, y: 0 });
    expect(result.kind).toBe('move');
    if (result.kind !== 'move') return;
    expect(result.buildings).toEqual([b('a', 1, 0)]);
  });

  it('refuses a blocked tile', () => {
    const result = resolveDrop([b('a', 0, 0)], open, SIZE, { x: 0, y: 0 }, { x: 1, y: 1 });
    expect(result).toEqual({ kind: 'none', reason: 'blocked' });
  });

  it('refuses a tile outside the grid', () => {
    const result = resolveDrop([b('a', 0, 0)], open, SIZE, { x: 0, y: 0 }, { x: -1, y: 0 });
    expect(result).toEqual({ kind: 'none', reason: 'outside' });
  });

  it('refuses different types and different levels', () => {
    const types = resolveDrop([b('a', 0, 0), b('b', 1, 0, 'loom')], open, SIZE, { x: 0, y: 0 }, { x: 1, y: 0 });
    const levels = resolveDrop([b('a', 0, 0), b('b', 1, 0, 'condenser', 2)], open, SIZE, { x: 0, y: 0 }, { x: 1, y: 0 });
    expect(types).toEqual({ kind: 'none', reason: 'different' });
    expect(levels).toEqual({ kind: 'none', reason: 'different' });
  });

  it('refuses to merge past the maximum level', () => {
    const result = resolveDrop(
      [b('a', 0, 0, 'condenser', 4), b('b', 1, 0, 'condenser', 4)],
      open,
      SIZE,
      { x: 0, y: 0 },
      { x: 1, y: 0 }
    );
    expect(result).toEqual({ kind: 'none', reason: 'max-level' });
  });

  it('does nothing when dropped on its own tile or when there is no source', () => {
    expect(resolveDrop([b('a', 0, 0)], open, SIZE, { x: 0, y: 0 }, { x: 0, y: 0 })).toEqual({
      kind: 'none',
      reason: 'same-tile',
    });
    expect(resolveDrop([], open, SIZE, { x: 0, y: 0 }, { x: 1, y: 0 })).toEqual({
      kind: 'none',
      reason: 'no-source',
    });
  });

  it('does not mutate its input', () => {
    const input = [b('a', 0, 0), b('b', 2, 0)];
    const copy = JSON.parse(JSON.stringify(input));
    resolveDrop(input, open, SIZE, { x: 0, y: 0 }, { x: 2, y: 0 });
    expect(input).toEqual(copy);
  });
});
