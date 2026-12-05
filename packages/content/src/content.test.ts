import { describe, expect, it } from 'vitest';
import { endlessId, endlessSky } from '@skybound/sim';
import { blockerCost, createRun, storageCaps } from '@skybound/sim';
import { ctxFor, defs, islandFromMaps, islands, starts, validateDefs, validateIsland, validateWorld, world, worldFor } from './index';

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

  it('the world as a whole is sound', () => {
    expect(validateWorld(world)).toEqual([]);
  });

  it('no island beyond home can do everything: the sky has to be explored', () => {
    const nodesOf = (tiles: { node?: string }[]) => new Set(tiles.map(t => t.node).filter(Boolean));
    expect(nodesOf(world.home.tiles).has('oreVein')).toBe(false);
    expect(nodesOf(world.home.tiles).has('mistMeadow')).toBe(false);
    const everywhere = new Set(islands.flatMap(i => [...nodesOf(i.tiles)]));
    expect([...everywhere].sort()).toEqual(['amberGrove', 'fertileSoil', 'mistMeadow', 'oreVein', 'terrace']);
    // Every special ground but soil is on exactly one island.
    // Farhaven, the last island, has some of everything.
    const near = islands.filter(i => i.id !== 'farhaven');
    for (const node of ['amberGrove', 'mistMeadow', 'oreVein', 'terrace']) {
      expect(near.filter(i => nodesOf(i.tiles).has(node))).toHaveLength(1);
    }
  });

  it('the endless sky makes sound islands, the same ones every time', () => {
    const names = new Set<string>();
    for (let index = 0; index < 16; index++) {
      for (const sector of world.sectors) {
        const sky = endlessSky(world, endlessId(12345, index, sector))!;
        expect(validateIsland(defs, sky.island)).toEqual([]);
        expect(endlessSky(world, endlessId(12345, index, sector))!.island).toEqual(sky.island);
        // Somewhere to stand, and a Keelstone that asks for something the island yields.
        expect(sky.island.tiles.filter(t => !t.blocker && !t.gap)).toHaveLength(8);
        expect(Object.keys(sky.island.keel.stages[0]!)).toHaveLength(1);
        names.add(sky.island.name);
      }
    }
    // An island is made from the world's seed and its place in the order found, so sixteen places give sixteen islands.
    expect(names.size).toBeGreaterThan(10);
    const near = endlessSky(world, endlessId(1, 0, 'east'))!;
    const far = endlessSky(world, endlessId(1, 9, 'east'))!;
    expect(far.distance).toBeGreaterThan(near.distance);
    expect(far.island.costScale).toBeGreaterThan(near.island.costScale);
    expect(Object.values(far.island.keel.stages[0]!)[0]!).toBeGreaterThan(Object.values(near.island.keel.stages[0]!)[0]!);
  });

  it('catches a ship that home could not pay for', () => {
    const broken = { ...world, rules: { ...world.rules, shipCost: { ingots: 5 } } };
    expect(validateWorld(broken).join(' ')).toContain('home cannot make');
  });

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
    keelStages: [{ water: 1 }],
    buildable: ['condenser'],
    maxTier: 0,
    start: { goods: {}, buildings: [], crews: 1, baseWorkforce: 0 },
    baseCaps: {},
    costScale: 1,
    timeScale: 1,
  };

  it('reads ground and node maps', () => {
    const island = islandFromMaps({ ...base, ground: ['.cK', '.o.', '...'], nodes: ['...', '.f.', '..v'] });
    expect(island.gridSize).toBe(3);
    expect(island.keel).toMatchObject({ x: 2, y: 0 });
    expect(island.tiles[1]).toEqual({ blocker: 'cloudbank' });
    expect(island.tiles[4]).toEqual({ blocker: 'overgrowth', node: 'fertileSoil' });
    expect(island.tiles[8]).toEqual({ node: 'oreVein' });
  });

  it('rejects ragged rows, unknown characters and a missing Keelstone', () => {
    expect(() => islandFromMaps({ ...base, ground: ['..K', '..', '...'], nodes: ['...', '...', '...'] })).toThrow();
    expect(() => islandFromMaps({ ...base, ground: ['.xK', '...', '...'], nodes: ['...', '...', '...'] })).toThrow();
    expect(() => islandFromMaps({ ...base, ground: ['...', '...', '...'], nodes: ['...', '...', '...'] })).toThrow();
  });
});

describe('island outlines', () => {
  const all = [world.home, ...world.sky.map(s => s.island)];

  it('gives every island its own outline and amount of land', () => {
    const outlines = new Set(all.map(i => i.tiles.map(t => (t.gap ? '~' : '#')).join('')));
    expect(outlines.size).toBe(all.length);
    for (const island of all) {
      const sky = island.tiles.filter(t => t.gap).length;
      expect(sky, island.id).toBeGreaterThan(0);
      expect(sky, island.id).toBeLessThan(island.tiles.length * 0.4);
    }
  });

  it('never takes the landing ground, the Keelstone or anything in the ground', () => {
    for (const island of all) {
      const size = island.gridSize;
      expect(island.tiles[island.keel.y * size + island.keel.x]!.gap, island.id).toBeUndefined();
      for (const b of island.start.buildings) expect(island.tiles[b.y * size + b.x]!.gap, island.id).toBeUndefined();
      expect(validateIsland(defs, island), island.id).toEqual([]);
    }
  });

  it('leaves the land in one piece with room for the biggest buildings', () => {
    for (const island of all) {
      const size = island.gridSize;
      const land = island.tiles.map(t => !t.gap);
      const seen = new Set<number>([island.keel.y * size + island.keel.x]);
      const queue = [...seen];
      for (const i of queue) {
        const x = i % size;
        for (const n of [x > 0 ? i - 1 : -1, x < size - 1 ? i + 1 : -1, i - size, i + size]) {
          if (n >= 0 && n < land.length && land[n] && !seen.has(n)) {
            seen.add(n);
            queue.push(n);
          }
        }
      }
      expect(seen.size, island.id).toBe(land.filter(Boolean).length);
      let plots = 0;
      for (let y = 0; y < size - 1; y++) for (let x = 0; x < size - 1; x++) {
        const i = y * size + x;
        if (land[i] && land[i + 1] && land[i + size] && land[i + size + 1]) plots++;
      }
      expect(plots, island.id).toBeGreaterThanOrEqual(3);
    }
  });
});

describe('places to begin', () => {
  it('are all sound worlds with the same home id, so the rest of the game cannot tell them apart', () => {
    expect(starts.length).toBeGreaterThanOrEqual(3);
    for (const start of starts) {
      expect(validateWorld(start.world), start.id).toEqual([]);
      expect(start.world.home.id, start.id).toBe(world.home.id);
    }
    expect(worldFor('nowhere')).toBe(starts[0]!.world);
    expect(worldFor(null)).toBe(world);
  });

  it('differ in what they are good at', () => {
    const land = (id: string) => worldFor(id).home.tiles.filter(t => !t.gap).length;
    const has = (id: string, node: string) => worldFor(id).home.tiles.filter(t => t.node === node).length;
    expect(land('meadow')).toBeGreaterThan(land('shelf'));
    expect(land('meadow')).toBeGreaterThan(land('reach'));
    expect(has('meadow', 'oreVein')).toBe(0);
    expect(has('shelf', 'oreVein')).toBeGreaterThan(0);
    expect(has('meadow', 'fertileSoil')).toBeGreaterThan(has('shelf', 'fertileSoil'));
  });
});
