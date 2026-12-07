import { describe, expect, it } from 'vitest';
import {
  anchorFor,
  applyAction,
  buildingAt,
  createRun,
  derive,
  haulFor,
  haulLosses,
  haulRoutes,
  housingBonuses,
  housingCapacity,
  serviceReach,
  leeOf,
  windOf,
  occupancy,
  outputBonuses,
  padRun,
  placeError,
  settle,
  sizeOf,
  type Building,
  type Run,
} from '@skybound/sim';
import { HOME_GREW_BY, ctxFor, defs, islandFromMaps, world } from './index';

/** A bare field of open ground with everything buildable and plenty to pay with. */
const field = islandFromMaps({
  ...world.home,
  id: 'field',
  name: 'Field',
  ground: ['......', '......', '......', '......', '......', '.....K'],
  nodes: ['......', '......', '......', '......', '......', '......'],
  keelStages: [{ water: 1 }],
  start: { goods: {}, buildings: [], crews: 1, baseWorkforce: 4 },
});
const ctx = ctxFor(field);
const rich = (): Run => {
  const run = createRun(ctx, 1);
  const goods: Record<string, number> = {};
  for (const good of defs.goods) goods[good.id] = 100000;
  return { ...run, goods };
};
const act = (run: Run, action: Parameters<typeof applyAction>[2]): Run => {
  const result = applyAction(ctx, run, action);
  if (!result.ok) throw new Error(result.error);
  return result.run;
};

describe('building sizes', () => {
  it('gives the sizes the build menu promises', () => {
    expect(sizeOf(defs, 'dwelling')).toEqual({ w: 1, h: 1 });
    expect(sizeOf(defs, 'warehouse')).toEqual({ w: 2, h: 1 });
    expect(sizeOf(defs, 'smelter')).toEqual({ w: 2, h: 2 });
  });

  it('never makes a building that needs a node bigger than one tile', () => {
    for (const def of Object.values(defs.buildings)) {
      if (def.requiresNode) expect(sizeOf(defs, def.id), def.id).toEqual({ w: 1, h: 1 });
    }
  });

  it('a big building takes every tile under it', () => {
    const run = act(rich(), { type: 'build', building: 'smelter', x: 1, y: 1 });
    const dock = run.buildings[0]!;
    for (const [x, y] of [[1, 1], [2, 1], [1, 2], [2, 2]] as const) expect(buildingAt(defs, run, x, y)).toBe(dock);
    expect(buildingAt(defs, run, 3, 1)).toBeUndefined();
    expect(occupancy(defs, run).size).toBe(4);
    expect(applyAction(ctx, run, { type: 'build', building: 'dwelling', x: 2, y: 2 })).toEqual({ ok: false, error: 'tile-occupied' });
    expect(applyAction(ctx, run, { type: 'build', building: 'warehouse', x: 0, y: 1 })).toEqual({ ok: false, error: 'tile-occupied' });
  });

  it('will not hang off the edge, cover the Keelstone, or sit on a blocker', () => {
    const run = rich();
    expect(placeError(ctx, run, 'warehouse', 5, 0)).toBe('outside-grid');
    expect(placeError(ctx, run, 'smelter', 4, 4)).toBe('tile-not-open');
    expect(placeError(ctx, run, 'smelter', 3, 3)).toBeNull();
  });

  it('can be moved one tile over, across ground it stands on already', () => {
    let run = act(rich(), { type: 'build', building: 'smelter', x: 1, y: 1 });
    run = act(run, { type: 'move', id: run.buildings[0]!.id, x: 2, y: 1 });
    expect(buildingAt(defs, run, 1, 1)).toBeUndefined();
    expect(buildingAt(defs, run, 3, 2)).toBeDefined();
  });

  it('finds a corner that covers the tapped tile when the tile itself will not do', () => {
    const run = rich();
    // The last column: a two-wide building has to start one tile back.
    expect(anchorFor(ctx, run, 'warehouse', 5, 0)).toEqual({ x: 4, y: 0 });
    expect(anchorFor(ctx, run, 'smelter', 0, 0)).toEqual({ x: 0, y: 0 });
    // Beside the Keelstone nothing two by two fits over this tile.
    const crowded = act(act(run, { type: 'build', building: 'dwelling', x: 3, y: 4 }), { type: 'build', building: 'dwelling', x: 4, y: 3 });
    expect(anchorFor(ctx, crowded, 'smelter', 4, 4)).toBeNull();
  });

  it('counts a neighbour once however long the shared wall', () => {
    // A Riggery (2 by 1) beside a Smelter (2 by 2): they touch along two tiles.
    let run = act(rich(), { type: 'build', building: 'smelter', x: 0, y: 0 });
    run = act(run, { type: 'build', building: 'workshop', x: 0, y: 2 });
    const riggery = run.buildings.find(b => b.type === 'workshop')!;
    expect(outputBonuses(ctx, run)[riggery.id]).toBeCloseTo(defs.rules.adjacencyBonus);
  });

  it('merges two big buildings like any others', () => {
    let run = act(rich(), { type: 'build', building: 'smelter', x: 0, y: 0 });
    run = act(run, { type: 'build', building: 'smelter', x: 2, y: 0 });
    run = act(run, { type: 'merge', sourceId: run.buildings[0]!.id, targetId: run.buildings[1]!.id });
    expect(run.buildings).toHaveLength(1);
    expect(run.buildings[0]).toMatchObject({ level: 2, x: 2, y: 0 });
  });
});

describe('turning a building', () => {
  it('swaps which way a long building runs, and back again', () => {
    let run = act(rich(), { type: 'build', building: 'warehouse', x: 1, y: 1 });
    const id = run.buildings[0]!.id;
    run = act(run, { type: 'turn', id });
    expect(run.buildings[0]).toMatchObject({ x: 1, y: 1, turned: true });
    expect(buildingAt(defs, run, 1, 2)?.id).toBe(id);
    expect(buildingAt(defs, run, 2, 1)).toBeUndefined();
    run = act(run, { type: 'turn', id });
    expect(run.buildings[0]!.turned).toBeUndefined();
    expect(buildingAt(defs, run, 2, 1)?.id).toBe(id);
  });

  it('shifts to fit when it can, and refuses when it cannot', () => {
    // On the bottom row there is nothing below to turn into, so it turns upward.
    let run = act(rich(), { type: 'build', building: 'warehouse', x: 0, y: 5 });
    run = act(run, { type: 'turn', id: run.buildings[0]!.id });
    expect(run.buildings[0]).toMatchObject({ x: 0, y: 4, turned: true });
    // Boxed in above and below, it cannot turn at all.
    let boxed = act(rich(), { type: 'build', building: 'warehouse', x: 0, y: 1 });
    boxed = act(boxed, { type: 'build', building: 'warehouse', x: 0, y: 0 });
    boxed = act(boxed, { type: 'build', building: 'warehouse', x: 0, y: 2 });
    expect(applyAction(ctx, boxed, { type: 'turn', id: boxed.buildings[0]!.id })).toEqual({ ok: false, error: 'no-room-to-turn' });
  });

  it('is refused for a building that is the same both ways', () => {
    const run = act(rich(), { type: 'build', building: 'smelter', x: 0, y: 0 });
    expect(applyAction(ctx, run, { type: 'turn', id: run.buildings[0]!.id })).toEqual({ ok: false, error: 'cannot-turn' });
  });

  it('can be built already turned', () => {
    const run = act(rich(), { type: 'build', building: 'warehouse', x: 5, y: 0, turned: true });
    expect(run.buildings[0]!.turned).toBe(true);
    expect(buildingAt(defs, run, 5, 1)).toBeDefined();
  });
});

describe('the Windbreak', () => {
  const roost = (run: Run, x: number, y: number) => act(run, { type: 'build', building: 'dwelling', x, y });
  const base = defs.rules.dwellingCapacityByLevel[0]!;
  const more = Math.floor(base * (1 + defs.buildings.windbreak!.serves!.housing));

  // The field has home's wind: from the west, so the lee of a Windbreak lies toward higher x.
  it('lets Roosts downwind of it house more, and no others', () => {
    let run = act(rich(), { type: 'build', building: 'windbreak', x: 1, y: 2 });
    run = roost(run, 2, 2); // right behind it
    run = roost(run, 4, 3); // three tiles down the wind, one row to the side
    run = roost(run, 4, 1); // and one row to the other side
    run = roost(run, 5, 2); // four tiles down the wind: too far
    run = roost(run, 0, 2); // touching, but upwind
    run = roost(run, 2, 4); // two rows to the side
    const served = housingBonuses(ctx, run.buildings);
    const ids = run.buildings.filter(b => b.type === 'dwelling').map(b => b.id);
    expect(ids.map(id => served[id] !== undefined)).toEqual([true, true, true, false, false, false]);
    expect(housingCapacity(ctx, run.buildings)[0]).toBe(3 * more + 3 * base);
    expect(more).toBeGreaterThan(base);
  });

  it('does no more for a Roost in the lee of two', () => {
    let run = act(rich(), { type: 'build', building: 'windbreak', x: 0, y: 1 });
    run = act(run, { type: 'build', building: 'windbreak', x: 1, y: 1 });
    run = roost(run, 2, 1);
    expect(housingCapacity(ctx, run.buildings)[0]).toBe(more);
  });

  it('shelters whichever side the wind leaves it on', () => {
    const run = act(rich(), { type: 'build', building: 'windbreak', x: 2, y: 2 });
    const lee = (wind: 'north' | 'east' | 'south' | 'west') => leeOf(defs, run.buildings[0]!, windOf({ ...field, wind }));
    expect(lee('west')).toEqual({ x0: 3, x1: 5, y0: 1, y1: 3 });
    expect(lee('east')).toEqual({ x0: -1, x1: 1, y0: 1, y1: 3 });
    expect(lee('north')).toEqual({ x0: 1, x1: 3, y0: 3, y1: 5 });
    expect(lee('south')).toEqual({ x0: 1, x1: 3, y0: -1, y1: 1 });
  });

  it('reaches a tile further with each level', () => {
    let run = act(rich(), { type: 'build', building: 'windbreak', x: 0, y: 0 });
    run = act(run, { type: 'build', building: 'windbreak', x: 1, y: 0 });
    run = roost(run, 5, 0); // four tiles down the wind from the Windbreak at (1, 0)
    expect(housingCapacity(ctx, run.buildings)[0]).toBe(base);
    run = act(run, { type: 'merge', sourceId: run.buildings[0]!.id, targetId: run.buildings[1]!.id });
    expect(serviceReach(defs, run.buildings[0]!)).toBe(defs.buildings.windbreak!.serves!.reach + 1);
    expect(housingCapacity(ctx, run.buildings)[0]).toBe(more);
  });

  it('stops helping when the Roost is moved away', () => {
    let run = act(rich(), { type: 'build', building: 'windbreak', x: 0, y: 0 });
    run = roost(run, 1, 0);
    expect(housingCapacity(ctx, run.buildings)[0]).toBe(more);
    run = act(run, { type: 'move', id: run.buildings[1]!.id, x: 5, y: 3 });
    expect(housingCapacity(ctx, run.buildings)[0]).toBe(base);
  });
});

describe('haul distance', () => {
  const haul = defs.rules.haul!;
  const last = (run: Run) => run.buildings[run.buildings.length - 1]!;
  // A field with one Ore Vein in the corner, for an Ore Collector to feed a Smelter from.
  const oreField = islandFromMaps({
    ...field,
    id: 'oreField',
    ground: ['........', '........', '........', '........', '........', '........', '........', '.......K'],
    nodes: ['v.......', '........', '........', '........', '........', '........', '........', '........'],
    keelStages: [{ water: 1 }],
  });
  const oreCtx = ctxFor(oreField);
  const start = (): Run => {
    const run = createRun(oreCtx, 1);
    const goods: Record<string, number> = {};
    for (const good of defs.goods) goods[good.id] = 100000;
    const result = applyAction(oreCtx, { ...run, goods }, { type: 'build', building: 'oreCollector', x: 0, y: 0 });
    if (!result.ok) throw new Error(result.error);
    return result.run;
  };
  const build = (run: Run, building: string, x: number, y: number): Run => {
    const result = applyAction(oreCtx, run, { type: 'build', building, x, y });
    if (!result.ok) throw new Error(result.error);
    return result.run;
  };

  it('costs nothing close by', () => {
    const run = build(start(), 'smelter', 1, 0); // touching the Ore Collector
    expect(haulFor(oreCtx, run.buildings, last(run))).toMatchObject({ good: 'ore', tiles: 1, loss: 0 });
    expect(haulLosses(oreCtx, run)).toEqual({});
    // And beside its supplier it still earns the neighbour bonus.
    expect(outputBonuses(oreCtx, run)[last(run).id]).toBeCloseTo(defs.rules.adjacencyBonus);
  });

  it('takes a tenth off for every tile past the free distance', () => {
    const run = build(start(), 'smelter', 4, 0); // four tiles from the Ore Collector
    const smelter = last(run);
    expect(haulFor(oreCtx, run.buildings, smelter)).toMatchObject({ tiles: 4 });
    expect(haulLosses(oreCtx, run)[smelter.id]!.loss).toBeCloseTo((4 - haul.freeTiles) * haul.lossPerTile);
    expect(outputBonuses(oreCtx, run)[smelter.id]).toBeCloseTo(-(4 - haul.freeTiles) * haul.lossPerTile);
  });

  it('never takes more than the worst case', () => {
    const run = build(start(), 'smelter', 6, 5);
    expect(haulLosses(oreCtx, run)[last(run).id]!.loss).toBeCloseTo(haul.maxLoss);
  });

  it('counts a Hold as somewhere to fetch from', () => {
    let run = build(start(), 'smelter', 6, 5);
    const smelter = last(run);
    run = build(run, 'warehouse', 4, 5); // touching the Smelter
    expect(haulLosses(oreCtx, run)[smelter.id]).toBeUndefined();
  });

  it('really does slow the building down', () => {
    const near = build(start(), 'smelter', 1, 0);
    const far = build(start(), 'smelter', 6, 5);
    // Room in storage for what it makes, or it would stand idle either way.
    const made = (run: Run) => derive(oreCtx, { ...run, goods: { ...run.goods, ingots: 0 } }).output[last(run).id] ?? 0;
    expect(made(near)).toBeGreaterThan(0);
    expect(made(far)).toBeLessThan(made(near));
  });

  it('lays a road from each workplace to the nearest place it can fetch from', () => {
    let run = build(start(), 'smelter', 5, 5);
    const smelter = last(run);
    expect(haulRoutes(oreCtx, run.buildings)).toEqual([{ from: run.buildings[0]!.id, to: smelter.id, good: 'ore', tiles: 10 }]);
    run = build(run, 'warehouse', 3, 5); // a Hold beside it is nearer than the mine
    expect(haulRoutes(oreCtx, run.buildings)).toEqual([{ from: last(run).id, to: smelter.id, good: 'ore', tiles: 1 }]);
  });

  it('leaves alone a building that uses nothing', () => {
    const run = start();
    expect(haulFor(oreCtx, run.buildings, run.buildings[0]!)).toBeNull();
  });
});

describe('a save from before sizes', () => {
  const at = (id: number, type: string, x: number, y: number, level = 1): Building => ({ id, type, level, x, y });

  it('moves a building that no longer fits to the nearest ground that takes it', () => {
    const old: Run = { ...rich(), buildings: [at(1, 'smelter', 0, 0), at(2, 'dwelling', 1, 0), at(3, 'dwelling', 0, 1)], nextBuildingId: 4 };
    const run = settle(ctx, old);
    expect(run.buildings.map(b => b.id)).toEqual([1, 2, 3]);
    expect(run.buildings[1]).toMatchObject({ x: 1, y: 0 });
    const dock = run.buildings[0]!;
    expect(placeError(ctx, run, 'smelter', dock.x, dock.y, dock.id)).toBeNull();
    expect(Math.abs(dock.x) + Math.abs(dock.y)).toBeLessThanOrEqual(2);
  });

  it('pays back in full what fits nowhere', () => {
    const tiny = islandFromMaps({ ...field, id: 'tiny', ground: ['..', '.K'], nodes: ['..', '..'], keelStages: [{ water: 1 }] });
    const tinyCtx = ctxFor(tiny);
    const start = createRun(tinyCtx, 1);
    const old: Run = { ...start, buildings: [at(1, 'smelter', 0, 0, 2)], purchases: { smelter: 2 }, nextBuildingId: 2 };
    const run = settle(tinyCtx, old);
    expect(run.buildings).toEqual([]);
    expect(run.purchases.smelter).toBe(0);
    expect(run.goods.driftwood).toBe((start.goods.driftwood ?? 0) + 2 * (defs.buildings.smelter!.baseCost.driftwood ?? 0));
  });

  it('leaves a run alone when everything already fits', () => {
    const run = act(rich(), { type: 'build', building: 'smelter', x: 1, y: 1 });
    expect(settle(ctx, run)).toBe(run);
  });

  it('sets the old seven by seven home into the bigger one', () => {
    const homeCtx = ctxFor(world.home);
    const fresh = createRun(homeCtx, 7);
    const by = HOME_GREW_BY;
    const small = fresh.gridSize - 2 * by;
    // The old home: the middle of the new one, with a Roost and a clear under way.
    const tiles = [];
    for (let y = 0; y < small; y++) for (let x = 0; x < small; x++) tiles.push(fresh.tiles[(y + by) * fresh.gridSize + x + by]!);
    const old: Run = {
      ...fresh,
      gridSize: small,
      tiles,
      buildings: [at(1, 'dwelling', 1, 5)],
      crews: [{ tile: 3 * small + 2, remaining: 5, total: 10, paid: {} }],
    };
    const run = padRun(old, fresh, by);
    expect(run.gridSize).toBe(fresh.gridSize);
    expect(run.tiles).toEqual(fresh.tiles);
    expect(run.buildings[0]).toMatchObject({ x: 1 + by, y: 5 + by });
    expect(run.crews[0]!.tile).toBe((3 + by) * fresh.gridSize + 2 + by);
    // The Keelstone is where the bigger island says it is.
    expect(run.tiles[world.home.keel.y * run.gridSize + world.home.keel.x]!.blocker).toBeNull();
  });
});
