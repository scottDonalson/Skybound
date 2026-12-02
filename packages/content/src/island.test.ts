import { describe, expect, it } from 'vitest';
import { IslandLayoutSchema } from './island';
import { spikeIsland } from './spikeIsland';

const base = {
  id: 't',
  name: 'Test',
  gridSize: 3,
  tiles: ['open', 'open', 'open', 'open', 'blocked', 'open', 'open', 'open', 'open'],
  placements: [{ x: 0, y: 0, type: 'condenser', level: 1 }],
};

describe('IslandLayoutSchema', () => {
  it('accepts a valid layout', () => {
    expect(IslandLayoutSchema.safeParse(base).success).toBe(true);
  });

  it('rejects the wrong number of tiles', () => {
    expect(IslandLayoutSchema.safeParse({ ...base, tiles: base.tiles.slice(1) }).success).toBe(false);
  });

  it('rejects a building on a blocked tile', () => {
    const bad = { ...base, placements: [{ x: 1, y: 1, type: 'condenser', level: 1 }] };
    expect(IslandLayoutSchema.safeParse(bad).success).toBe(false);
  });

  it('rejects a building outside the grid', () => {
    const bad = { ...base, placements: [{ x: 3, y: 0, type: 'condenser', level: 1 }] };
    expect(IslandLayoutSchema.safeParse(bad).success).toBe(false);
  });

  it('rejects two buildings on one tile', () => {
    const p = { x: 0, y: 0, type: 'condenser', level: 1 };
    expect(IslandLayoutSchema.safeParse({ ...base, placements: [p, p] }).success).toBe(false);
  });

  it('rejects a level above 4', () => {
    const bad = { ...base, placements: [{ x: 0, y: 0, type: 'condenser', level: 5 }] };
    expect(IslandLayoutSchema.safeParse(bad).success).toBe(false);
  });
});

describe('spikeIsland', () => {
  it('is a valid 9x9 layout with mergeable pairs', () => {
    expect(spikeIsland.gridSize).toBe(9);
    expect(spikeIsland.tiles).toHaveLength(81);
    const counts = new Map<string, number>();
    for (const p of spikeIsland.placements) {
      const key = `${p.type}:${p.level}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    expect([...counts.values()].some(n => n >= 2)).toBe(true);
  });
});
