import { describe, expect, it } from 'vitest';
import { blockerCost, createRun, storageCaps } from '@skybound/sim';
import { ctxFor, defs, islandFromMaps, islands, validateDefs, validateIsland } from './index';

describe('content', () => {
  it('has valid shared definitions', () => {
    expect(validateDefs(defs)).toEqual([]);
  });

  it.each(islands.map(i => [i.id, i] as const))('island %s is valid', (_id, island) => {
    expect(validateIsland(defs, island)).toEqual([]);
  });

  it.each(islands.map(i => [i.id, i] as const))(
    'island %s: every blocker cost fits in storage once warehouses are allowed for',
    (_id, island) => {
      const ctx = ctxFor(island);
      const run = createRun(ctx, 1);
      const caps = storageCaps(ctx, run.buildings);
      const canStoreMore = island.buildable.includes('warehouse');
      for (const tile of run.tiles) {
        if (tile.blocker === null) continue;
        const cost = blockerCost(ctx, tile);
        for (const good in cost) {
          const limit = (caps[good] ?? 0) + (canStoreMore ? defs.rules.warehouseCapacity * 8 : 0);
          expect(cost[good], `${tile.blocker} ring ${tile.ring} ${good}`).toBeLessThanOrEqual(limit);
        }
      }
    }
  );

  it('catches a bad reference', () => {
    const [first] = islands;
    const broken = { ...first!, buildable: [...first!.buildable, 'moonBase'] };
    expect(validateIsland(defs, broken).join(' ')).toContain('moonBase');
  });
});

describe('islandFromMaps', () => {
  const base = {
    id: 't',
    name: 'T',
    beaconStages: [{ water: 1 }],
    buildable: ['condenser'],
    start: { goods: {}, buildings: [], crews: 1, baseWorkforce: 0 },
    baseCaps: {},
    costScale: 1,
    timeScale: 1,
  };

  it('reads ground and node maps', () => {
    const island = islandFromMaps({ ...base, ground: ['.cB', '.o.', '...'], nodes: ['...', '.f.', '..v'] });
    expect(island.gridSize).toBe(3);
    expect(island.beacon).toMatchObject({ x: 2, y: 0 });
    expect(island.tiles[1]).toEqual({ blocker: 'cloudbank' });
    expect(island.tiles[4]).toEqual({ blocker: 'overgrowth', node: 'fertileSoil' });
    expect(island.tiles[8]).toEqual({ node: 'oreVein' });
  });

  it('rejects ragged rows, unknown characters and a missing Beacon', () => {
    expect(() => islandFromMaps({ ...base, ground: ['..B', '..', '...'], nodes: ['...', '...', '...'] })).toThrow();
    expect(() => islandFromMaps({ ...base, ground: ['.xB', '...', '...'], nodes: ['...', '...', '...'] })).toThrow();
    expect(() => islandFromMaps({ ...base, ground: ['...', '...', '...'], nodes: ['...', '...', '...'] })).toThrow();
  });
});
