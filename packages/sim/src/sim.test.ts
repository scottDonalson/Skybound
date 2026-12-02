import { describe, expect, it } from 'vitest';
import {
  advance,
  applyAction,
  blockerCost,
  blockerSeconds,
  buildingPrice,
  createRun,
  derive,
  replay,
  type Action,
  type Ctx,
  type GameDefs,
  type IslandDef,
  type IslandTileDef,
  type Run,
} from './index';

// A small self-contained world, so these tests do not move when content is tuned.
//
//   y0:  c  c  o  B        c = cloud (driftwood)   o = overgrowth (water), hides soil
//   y1:  .  c  c  c        B = Keelstone
//   y2:  .  .  c  r        r = rock (driftwood), hides an ore vein
//   y3:  .  .  .  c
const GROUND = ['ccoB', '.ccc', '..cr', '...c'];
const NODES = ['..f.', '....', '...v', '....'];

const defs: GameDefs = {
  rules: {
    maxLevel: 4,
    outputByLevel: [1, 2.3, 5.3, 12.2],
    workforceByLevel: [2, 5, 12, 28],
    dwellingCapacityByLevel: [4, 9, 20, 44],
    priceGrowth: 1.5,
    ringCostGrowth: 2,
    ringTimeGrowth: 2,
    cancelRefund: 0.5,
    demolishRefund: 0.5,
    upgradeCostByLevel: [1.5, 4, 10],
    upgradeFittings: [{}, {}, {}],
    findShare: 0.5,
    richFindChance: 0,
    richFindFactor: 3,
    tiers: [
      { id: 'settlers', name: 'Settlers', needs: [{ good: 'water', perMinute: 6 }], promotionCost: {} },
      { id: 'artisans', name: 'Artisans', needs: [{ good: 'water', perMinute: 6 }], promotionCost: { driftwood: 20 } },
    ],
    arrivalSeconds: 10,
    departureSeconds: 10,
    warehouseCapacity: 100,
    offlineCapSeconds: 3600,
    adjacencyBonus: 0.1,
    adjacencyMax: 0.2,
    auraBonus: 0.1,
    advancedLevel: 3,
    tradeRateByLevel: [0.5, 0.6, 0.7, 0.8],
    crateIntervalSeconds: 90,
    crateMinutes: 2,
    crateMinimum: 10,
    crateClearSeconds: 120,
  },
  goods: [
    { id: 'driftwood', name: 'Driftwood', value: 1 },
    { id: 'water', name: 'Water', value: 2 },
    { id: 'ore', name: 'Ore', value: 4 },
  ],
  buildings: {
    collector: { id: 'collector', name: 'Collector', kind: 'extractor', baseCost: { driftwood: 10 }, produces: { good: 'driftwood', perMinute: 60 } },
    condenser: {
      id: 'condenser',
      name: 'Condenser',
      kind: 'processor',
      baseCost: { driftwood: 20 },
      consumes: [{ good: 'driftwood', perMinute: 60 }],
      produces: { good: 'water', perMinute: 30 },
    },
    mine: {
      id: 'mine',
      name: 'Mine',
      kind: 'extractor',
      baseCost: { driftwood: 10 },
      requiresNode: 'oreVein',
      produces: { good: 'ore', perMinute: 60 },
    },
    dwelling: { id: 'dwelling', name: 'Dwelling', kind: 'dwelling', baseCost: { driftwood: 10 } },
    warehouse: { id: 'warehouse', name: 'Warehouse', kind: 'warehouse', baseCost: { driftwood: 10 } },
    // Staffed by artisans; its advanced recipe halves what it consumes.
    forge: {
      id: 'forge',
      name: 'Forge',
      kind: 'processor',
      baseCost: { driftwood: 10 },
      workforceTier: 1,
      consumes: [{ good: 'driftwood', perMinute: 60 }],
      produces: { good: 'ore', perMinute: 60 },
      advanced: { inputFactor: 0.5 },
    },
    post: { id: 'post', name: 'Trading Post', kind: 'tradingPost', baseCost: { driftwood: 10 } },
    scope: { id: 'scope', name: 'Observatory', kind: 'observatory', baseCost: { driftwood: 10 } },
  },
  blockers: {
    cloud: { id: 'cloud', name: 'Cloud', family: 'cloudbank', baseCost: { driftwood: 5 }, baseSeconds: 3 },
    growth: { id: 'growth', name: 'Growth', family: 'overgrowth', baseCost: { water: 4 }, baseSeconds: 5 },
    rock: { id: 'rock', name: 'Rock', family: 'rockfall', baseCost: { driftwood: 8 }, baseSeconds: 4 },
  },
};

function makeIsland(overrides: Partial<IslandDef> = {}): IslandDef {
  const blockers: Record<string, string | undefined> = { c: 'cloud', o: 'growth', r: 'rock' };
  const nodes: Record<string, IslandTileDef['node']> = { f: 'fertileSoil', v: 'oreVein' };
  const tiles: IslandTileDef[] = [];
  let keel = { x: 0, y: 0 };
  GROUND.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch === 'B') keel = { x, y };
      const tile: IslandTileDef = {};
      const blocker = blockers[ch];
      const node = nodes[NODES[y]![x]!];
      if (blocker) tile.blocker = blocker;
      if (node) tile.node = node;
      tiles.push(tile);
    })
  );
  return {
    id: 'test',
    name: 'Test',
    gridSize: 4,
    tiles,
    keel: { ...keel, stages: [{ water: 5 }, { water: 10, driftwood: 10 }] },
    buildable: ['collector', 'condenser', 'mine', 'dwelling', 'warehouse', 'forge', 'post', 'scope'],
    maxTier: 1,
    start: { goods: { driftwood: 100 }, buildings: [], crews: 1, baseWorkforce: 4 },
    baseCaps: { driftwood: 200, water: 50, ore: 50 },
    costScale: 1,
    timeScale: 1,
    ...overrides,
  };
}

const ctx: Ctx = { defs, island: makeIsland() };

function act(run: Run, action: Action, c: Ctx = ctx): Run {
  const result = applyAction(c, run, action);
  if (!result.ok) throw new Error(`${action.type} failed: ${result.error}`);
  return result.run;
}
function errorOf(run: Run, action: Action, c: Ctx = ctx): string | null {
  const result = applyAction(c, run, action);
  return result.ok ? null : result.error;
}

describe('createRun', () => {
  it('starts with the island goods, idle crews and rings counted from the landing area', () => {
    const run = createRun(ctx, 7);
    expect(run.goods).toEqual({ driftwood: 100, water: 0, ore: 0 });
    expect(run.crews).toEqual([null]);
    expect(run.tiles[4]!.ring).toBe(0); // (0,1) open
    expect(run.tiles[5]!.ring).toBe(1); // (1,1) touches open ground
    expect(run.tiles[2]!.ring).toBe(3); // (2,0)
  });
});

describe('build', () => {
  it('spends the price, places the building and raises the next price', () => {
    let run = createRun(ctx, 1);
    run = act(run, { type: 'build', building: 'collector', x: 0, y: 1 });
    expect(run.goods.driftwood).toBe(90);
    expect(run.buildings).toEqual([{ id: 1, type: 'collector', level: 1, x: 0, y: 1 }]);
    expect(buildingPrice(ctx, run, defs.buildings.collector!)).toEqual({ driftwood: 15 });
    run = act(run, { type: 'build', building: 'collector', x: 0, y: 2 });
    expect(run.goods.driftwood).toBe(75);
    expect(buildingPrice(ctx, run, defs.buildings.collector!)).toEqual({ driftwood: 23 }); // 10 * 1.5^2 = 22.5, rounded up
  });

  it('refuses blocked, occupied, off-grid and unaffordable builds, and node buildings off their node', () => {
    let run = createRun(ctx, 1);
    expect(errorOf(run, { type: 'build', building: 'collector', x: 1, y: 1 })).toBe('tile-not-open');
    expect(errorOf(run, { type: 'build', building: 'collector', x: 9, y: 0 })).toBe('outside-grid');
    expect(errorOf(run, { type: 'build', building: 'collector', x: 3, y: 0 })).toBe('tile-not-open'); // the Keelstone
    expect(errorOf(run, { type: 'build', building: 'mine', x: 0, y: 1 })).toBe('needs-node');
    expect(errorOf(run, { type: 'build', building: 'castle', x: 0, y: 1 })).toBe('not-buildable-here');
    run = act(run, { type: 'build', building: 'collector', x: 0, y: 1 });
    expect(errorOf(run, { type: 'build', building: 'collector', x: 0, y: 1 })).toBe('tile-occupied');
    expect(errorOf({ ...run, goods: { ...run.goods, driftwood: 1 } }, { type: 'build', building: 'collector', x: 0, y: 2 })).toBe(
      'cannot-afford'
    );
  });
});

describe('move and merge', () => {
  const two = () => {
    let run = createRun(ctx, 1);
    run = act(run, { type: 'build', building: 'collector', x: 0, y: 1 });
    return act(run, { type: 'build', building: 'collector', x: 0, y: 2 });
  };

  it('moves to an empty open tile only', () => {
    const run = two();
    expect(act(run, { type: 'move', id: 1, x: 1, y: 2 }).buildings[0]).toMatchObject({ x: 1, y: 2 });
    expect(errorOf(run, { type: 'move', id: 1, x: 0, y: 2 })).toBe('tile-occupied');
    expect(errorOf(run, { type: 'move', id: 1, x: 1, y: 1 })).toBe('tile-not-open');
    expect(errorOf(run, { type: 'move', id: 99, x: 1, y: 2 })).toBe('no-such-building');
  });

  it('merges matching buildings onto the target tile, for an upgrade fee', () => {
    const before = two();
    const run = act(before, { type: 'merge', sourceId: 1, targetId: 2 });
    expect(run.buildings).toEqual([{ id: 2, type: 'collector', level: 2, x: 0, y: 2 }]);
    // A collector's base cost is 10; the upgrade to level 2 charges 1.5 times that.
    expect(before.goods.driftwood! - run.goods.driftwood!).toBe(15);
    const broke = { ...before, goods: { ...before.goods, driftwood: 14 } };
    expect(errorOf(broke, { type: 'merge', sourceId: 1, targetId: 2 })).toBe('cannot-afford');
  });

  it('refuses mismatches, itself and the maximum level', () => {
    let run = two();
    run = act(run, { type: 'build', building: 'dwelling', x: 1, y: 2 });
    expect(errorOf(run, { type: 'merge', sourceId: 1, targetId: 3 })).toBe('different-buildings');
    expect(errorOf(run, { type: 'merge', sourceId: 1, targetId: 1 })).toBe('same-building');
    const maxed = { ...run, buildings: run.buildings.map(b => ({ ...b, level: 4 })) };
    expect(errorOf(maxed, { type: 'merge', sourceId: 1, targetId: 2 })).toBe('max-level');
  });

  it('an upgraded building makes more than the two it replaced, and needs more workers', () => {
    const pair: Run = { ...two(), citizens: [10, 0] };
    const before = derive(ctx, pair);
    const after = derive(ctx, act(pair, { type: 'merge', sourceId: 1, targetId: 2 }));
    expect(before.rates.driftwood!.produced).toBeCloseTo(120);
    expect(after.rates.driftwood!.produced).toBeCloseTo(138);
    expect(before.tiers[0]!.demand).toBe(4);
    expect(after.tiers[0]!.demand).toBe(5);
  });

  it('upgrading without the people to run it does not pay', () => {
    // Only the landing party of 4: the level 2 building wants 5 and runs at 80%.
    const after = derive(ctx, act(two(), { type: 'merge', sourceId: 1, targetId: 2 }));
    expect(after.tiers[0]).toMatchObject({ supply: 4, demand: 5, staffing: 0.8 });
    expect(after.rates.driftwood!.produced).toBeCloseTo(110.4);
  });
});

describe('production', () => {
  it('extractors fill storage up to the cap and then stop', () => {
    let run = act(createRun(ctx, 1), { type: 'build', building: 'collector', x: 0, y: 1 });
    run = advance(ctx, run, 60);
    expect(run.goods.driftwood).toBeCloseTo(150); // 90 + 60
    run = advance(ctx, run, 600);
    expect(run.goods.driftwood).toBeCloseTo(200);
    expect(derive(ctx, run).stalled[1]).toBe('storage-full');
  });

  it('processors consume their input and stall without it', () => {
    let run = act(createRun(ctx, 1), { type: 'build', building: 'condenser', x: 0, y: 1 });
    run = advance(ctx, run, 60);
    expect(run.goods.driftwood).toBeCloseTo(20); // 80 - 60
    expect(run.goods.water).toBeCloseTo(30);
    run = advance(ctx, run, 60);
    expect(run.goods.driftwood).toBeCloseTo(0);
    expect(run.goods.water).toBeCloseTo(40);
    expect(derive(ctx, run).stalled[1]).toBe('no-input');
  });

  it('understaffed buildings slow down in proportion', () => {
    let run = createRun(ctx, 1);
    for (const [x, y] of [[0, 1], [0, 2], [1, 2], [0, 3]] as const) {
      run = act({ ...run, goods: { ...run.goods, driftwood: 200 } }, { type: 'build', building: 'collector', x, y });
    }
    const view = derive(ctx, run);
    expect(view.tiers[0]).toMatchObject({ supply: 4, demand: 8, staffing: 0.5 });
    expect(view.rates.driftwood!.produced).toBeCloseTo(120); // four collectors at half speed
    expect(view.bottleneck).toContain('need 8 workers and have 4, so they run at 50%');
  });

  it('a warehouse raises every cap', () => {
    const run = act(createRun(ctx, 1), { type: 'build', building: 'warehouse', x: 0, y: 1 });
    expect(derive(ctx, run).caps).toEqual({ driftwood: 300, water: 150, ore: 150 });
  });
});

describe('pausing', () => {
  it('a paused building makes nothing, uses nothing and needs no workers', () => {
    let run = act(createRun(ctx, 1), { type: 'build', building: 'condenser', x: 0, y: 1 });
    run = act(run, { type: 'setPaused', id: 1, paused: true });
    const view = derive(ctx, run);
    expect(view.tiers[0]!.demand).toBe(0);
    expect(view.stalled[1]).toBe('paused');
    const later = advance(ctx, run, 60);
    expect(later.goods).toEqual(run.goods);
    const resumed = act(later, { type: 'setPaused', id: 1, paused: false });
    expect(resumed.buildings[0]!.paused).toBeUndefined();
    expect(advance(ctx, resumed, 60).goods.water).toBeCloseTo(30);
  });

  it('only producing buildings can be paused, and merging switches the result back on', () => {
    let run = act(createRun(ctx, 1), { type: 'build', building: 'dwelling', x: 0, y: 1 });
    expect(errorOf(run, { type: 'setPaused', id: 1, paused: true })).toBe('cannot-pause');
    run = act(run, { type: 'build', building: 'collector', x: 0, y: 2 });
    run = act(run, { type: 'build', building: 'collector', x: 1, y: 2 });
    run = act(run, { type: 'setPaused', id: 3, paused: true });
    run = act(run, { type: 'merge', sourceId: 2, targetId: 3 });
    expect(run.buildings.find(b => b.id === 3)).toEqual({ id: 3, type: 'collector', level: 2, x: 1, y: 2 });
  });
});

describe('settlers', () => {
  const housed = () => {
    let run = act(createRun(ctx, 1), { type: 'build', building: 'dwelling', x: 0, y: 1 });
    return { ...run, goods: { ...run.goods, water: 50 } };
  };

  it('arrive while their needs are met, up to capacity, and add workforce', () => {
    const run = advance(ctx, housed(), 60);
    expect(Math.floor(run.citizens[0]!)).toBe(4);
    expect(derive(ctx, run).tiers[0]!.supply).toBe(8);
  });

  it('do not arrive when there is nothing for them', () => {
    const run = advance(ctx, { ...housed(), goods: { driftwood: 0, water: 0, ore: 0 } }, 120);
    expect(run.citizens[0]).toBe(0);
  });

  it('leave when needs go unmet, but only in foreground time', () => {
    const settled = advance(ctx, housed(), 60);
    const dry = { ...settled, goods: { ...settled.goods, water: 0 } };
    expect(advance(ctx, dry, 300).citizens).toEqual(settled.citizens);
    expect(advance(ctx, dry, 300, { foreground: true }).citizens[0]).toBe(0);
  });
});

describe('clearing', () => {
  it('only the frontier can be cleared, and it costs goods and crew time', () => {
    let run = createRun(ctx, 1);
    expect(errorOf(run, { type: 'startClear', x: 2, y: 0 })).toBe('not-frontier');
    expect(errorOf(run, { type: 'startClear', x: 0, y: 1 })).toBe('no-blocker');
    run = act(run, { type: 'startClear', x: 1, y: 1 });
    expect(run.goods.driftwood).toBe(95);
    expect(errorOf(run, { type: 'startClear', x: 0, y: 0 })).toBe('no-free-crew');
    run = advance(ctx, run, 2);
    expect(run.tiles[5]!.blocker).toBe('cloud');
    run = advance(ctx, run, 1);
    expect(run.tiles[5]!.blocker).toBeNull();
    expect(run.crews).toEqual([null]);
  });

  it('cost and time grow with distance from the landing area', () => {
    const run = createRun(ctx, 1);
    expect(blockerCost(ctx, run.tiles[5]!)).toEqual({ driftwood: 5 }); // ring 1
    expect(blockerCost(ctx, run.tiles[6]!)).toEqual({ driftwood: 10 }); // ring 2
    expect(blockerSeconds(ctx, run.tiles[6]!)).toBe(6);
    const pricey: Ctx = { defs, island: makeIsland({ costScale: 3, timeScale: 2 }) };
    expect(blockerCost(pricey, run.tiles[6]!)).toEqual({ driftwood: 30 });
    expect(blockerSeconds(pricey, run.tiles[6]!)).toBe(12);
  });

  it('cancelling refunds half', () => {
    let run = act(createRun(ctx, 1), { type: 'startClear', x: 1, y: 1 });
    run = act(run, { type: 'cancelClear', crew: 0 });
    expect(run.goods.driftwood).toBe(97);
    expect(run.tiles[5]!.blocker).toBe('cloud');
    expect(errorOf(run, { type: 'cancelClear', crew: 0 })).toBe('crew-idle');
  });

  it('the frontier lists cost, time, affordability and hints', () => {
    const view = derive(ctx, createRun(ctx, 1));
    expect(view.frontier.map(f => f.tile).sort((a, b) => a - b)).toEqual([0, 5, 10, 15]);
    expect(view.frontier.every(f => f.affordable)).toBe(true);
    // Clear toward the rock: it then appears on the frontier with its ore hint.
    let run = act(createRun(ctx, 1), { type: 'startClear', x: 2, y: 2 });
    run = advance(ctx, run, 10);
    const rock = derive(ctx, run).frontier.find(f => f.tile === 11);
    expect(rock).toMatchObject({ family: 'rockfall', hint: 'oreVein' });
  });
});

describe('finds', () => {
  it('every blocker hides goods worth a share of its cost, in a good it does not cost', () => {
    const run = createRun(ctx, 1);
    for (const tile of run.tiles) {
      if (tile.blocker === null) {
        expect(tile.find).toBeUndefined();
        continue;
      }
      const cost = blockerCost(ctx, tile);
      const [good, amount] = Object.entries(tile.find!)[0]!;
      expect(good in cost).toBe(false);
      expect(amount).toBeGreaterThanOrEqual(1);
    }
    // Ring 1 cloud costs 5 driftwood (worth 5). Half of that is 2.5: one water, or one ore.
    expect(Object.values(run.tiles[5]!.find!)[0]).toBeLessThanOrEqual(2);
  });

  it('are the same for the same seed and differ between seeds', () => {
    const finds = (seed: number) => createRun(ctx, seed).tiles.map(t => JSON.stringify(t.find ?? null));
    expect(finds(7)).toEqual(finds(7));
    expect(finds(7)).not.toEqual(finds(8));
  });

  it('are collected when the clear finishes, shown on the frontier, and never lost to a full store', () => {
    let run = createRun(ctx, 1);
    const tile = run.tiles[5]!;
    const [good, amount] = Object.entries(tile.find!)[0]!;
    expect(derive(ctx, run).frontier.find(f => f.tile === 5)!.find).toEqual(tile.find);
    run = act(run, { type: 'startClear', x: 1, y: 1 });
    // Fill that store to its cap first: the find still arrives.
    const cap = derive(ctx, run).caps[good]!;
    run = { ...run, goods: { ...run.goods, [good]: cap } };
    run = advance(ctx, run, 3);
    expect(run.goods[good]).toBe(cap + amount);
    expect(run.tiles[5]!.find).toBeUndefined();
    expect(run.lastFind).toEqual({ goods: tile.find, at: 3 });
  });
});

describe('the Keelstone', () => {
  const reach = () => {
    let run: Run = { ...createRun(ctx, 1), goods: { driftwood: 200, water: 50, ore: 0 } };
    for (const [x, y] of [[1, 1], [2, 1], [3, 1]] as const) {
      run = act(run, { type: 'startClear', x, y });
      run = advance(ctx, run, 60);
      run = { ...run, goods: { driftwood: 200, water: 50, ore: 0 } };
    }
    return run;
  };

  it('cannot be reached until a neighbouring tile is open', () => {
    const run = createRun(ctx, 1);
    expect(errorOf(run, { type: 'deliver' })).toBe('keel-unreachable');
    expect(derive(ctx, run).keel.reachable).toBe(false);
  });

  it('takes deliveries stage by stage until it is rigged', () => {
    let run = reach();
    expect(derive(ctx, run).keel).toMatchObject({ reachable: true, stage: 0, canDeliver: true });
    run = act(run, { type: 'deliver' });
    expect(run.keelStage).toBe(1);
    expect(run.goods.water).toBe(45);
    run = act(run, { type: 'deliver', good: 'water' });
    expect(run.keelStage).toBe(1);
    expect(run.keelDelivered).toEqual({ water: 10 });
    expect(errorOf(run, { type: 'deliver', good: 'water' })).toBe('nothing-to-deliver');
    run = act(run, { type: 'deliver' });
    expect(run.keelRiggedAt).toBe(run.time);
    expect(errorOf(run, { type: 'deliver' })).toBe('keel-rigged');
    // Rigging the Keelstone does not end the island: it is kept and built on.
    expect(errorOf(run, { type: 'build', building: 'collector', x: 0, y: 1 })).toBeNull();
  });

  it('accepts partial deliveries', () => {
    let run: Run = { ...reach(), goods: { driftwood: 200, water: 3, ore: 0 } };
    run = act(run, { type: 'deliver' });
    expect(run.keelStage).toBe(0);
    expect(run.keelDelivered).toEqual({ water: 3 });
  });
});

describe('time', () => {
  const busy = () => {
    let run = createRun(ctx, 1);
    run = act(run, { type: 'build', building: 'collector', x: 0, y: 1 });
    run = act(run, { type: 'build', building: 'condenser', x: 0, y: 2 });
    run = act(run, { type: 'build', building: 'dwelling', x: 1, y: 2 });
    return act(run, { type: 'startClear', x: 1, y: 1 });
  };

  it('one long advance equals many short ones', () => {
    const whole = advance(ctx, busy(), 500);
    let stepped = busy();
    for (let i = 0; i < 500; i++) stepped = advance(ctx, stepped, 1);
    expect(stepped).toEqual(whole);
  });

  it('ignores zero, negative and fractional-below-one time', () => {
    const run = busy();
    expect(advance(ctx, run, 0)).toBe(run);
    expect(advance(ctx, run, -5)).toBe(run);
    expect(advance(ctx, run, 0.9)).toBe(run);
    expect(advance(ctx, run, 2.9).time).toBe(run.time + 2);
  });

  it('does not mutate the run it is given', () => {
    const run = busy();
    const copy = JSON.parse(JSON.stringify(run));
    advance(ctx, run, 100);
    applyAction(ctx, run, { type: 'build', building: 'collector', x: 0, y: 3 });
    expect(run).toEqual(copy);
  });

  it('a run can be rebuilt from its seed and action log', () => {
    let run = busy();
    run = advance(ctx, run, 37);
    run = act(run, { type: 'build', building: 'collector', x: 1, y: 1 });
    run = advance(ctx, run, 12);
    run = act(run, { type: 'merge', sourceId: 4, targetId: 1 });
    run = advance(ctx, run, 200);
    expect(run.log).toHaveLength(6);
    expect(replay(ctx, 1, run.log, run.time)).toEqual(run);
  });
});

describe('citizen tiers', () => {
  // Two Dwellings with settlers moved in and water to spare.
  const village = (): Run => {
    let run = act(createRun(ctx, 1), { type: 'build', building: 'dwelling', x: 0, y: 1 });
    run = act(run, { type: 'build', building: 'dwelling', x: 0, y: 2 });
    return { ...run, citizens: [8, 0], satisfaction: [1, 0], goods: { driftwood: 200, water: 50, ore: 0 } };
  };

  it('promotion moves a Dwelling and its residents up a tier, for a price', () => {
    const before = village();
    expect(Math.floor(before.citizens[0]!)).toBe(8);
    const after = act(before, { type: 'promote', id: 1 });
    expect(after.goods.driftwood).toBe(180);
    expect(after.buildings.find(b => b.id === 1)!.tier).toBe(1);
    expect(after.citizens[0]).toBeCloseTo(4);
    expect(after.citizens[1]).toBeCloseTo(4);
    const view = derive(ctx, after);
    expect(view.tiers[0]).toMatchObject({ count: 4, capacity: 4, supply: 8 });
    expect(view.tiers[1]).toMatchObject({ name: 'Artisans', count: 4, capacity: 4, supply: 4 });
  });

  it('refuses when needs are unmet, when unaffordable, past the top tier, or for other buildings', () => {
    const ready = village();
    expect(errorOf({ ...ready, satisfaction: [0.5, 0] }, { type: 'promote', id: 1 })).toBe('needs-unmet');
    expect(errorOf({ ...ready, goods: { ...ready.goods, driftwood: 5 } }, { type: 'promote', id: 1 })).toBe('cannot-afford');
    const promoted = act(ready, { type: 'promote', id: 1 });
    const settled = { ...promoted, satisfaction: [1, 1] };
    expect(errorOf(settled, { type: 'promote', id: 1 })).toBe('max-tier');
    const settlersOnly: Ctx = { defs, island: makeIsland({ maxTier: 0 }) };
    expect(errorOf(ready, { type: 'promote', id: 1 }, settlersOnly)).toBe('max-tier');
    const withCollector = act(ready, { type: 'build', building: 'collector', x: 1, y: 2 });
    expect(errorOf(withCollector, { type: 'promote', id: 3 })).toBe('not-a-dwelling');
  });

  it('a tier does not stand in for another: artisan workplaces need artisans', () => {
    let run = act(village(), { type: 'build', building: 'forge', x: 1, y: 2 });
    let view = derive(ctx, run);
    expect(view.tiers[1]).toMatchObject({ supply: 0, demand: 2, staffing: 0 });
    expect(view.stalled[3]).toBe('no-workers');
    expect(view.bottleneckKey).toBe('housing:1');
    run = act(run, { type: 'promote', id: 1 });
    view = derive(ctx, run);
    expect(view.tiers[1]!.staffing).toBe(1);
    expect(view.output[3]).toBeCloseTo(60);
  });

  it('Dwellings of different tiers do not merge', () => {
    const run = act(village(), { type: 'promote', id: 1 });
    expect(errorOf(run, { type: 'merge', sourceId: 1, targetId: 2 })).toBe('different-buildings');
  });
});

describe('layout', () => {
  it('a building next to one that makes its input gets a bonus, capped', () => {
    let run: Run = { ...createRun(ctx, 1), goods: { driftwood: 200, water: 0, ore: 0 } };
    run = act(run, { type: 'build', building: 'condenser', x: 1, y: 2 });
    expect(derive(ctx, run).bonuses[1]).toBeUndefined();
    run = act(run, { type: 'build', building: 'collector', x: 0, y: 2 });
    expect(derive(ctx, run).bonuses[1]).toBeCloseTo(0.1);
    expect(derive(ctx, run).output[1]).toBeCloseTo(33);
    // Diagonal neighbours do not count.
    run = act(run, { type: 'move', id: 2, x: 0, y: 3 });
    expect(derive(ctx, run).bonuses[1]).toBeUndefined();
  });

  it('the bonus raises output without raising what is consumed', () => {
    let run: Run = { ...createRun(ctx, 1), goods: { driftwood: 200, water: 0, ore: 0 } };
    run = act(run, { type: 'build', building: 'condenser', x: 1, y: 2 });
    run = act(run, { type: 'build', building: 'collector', x: 0, y: 2 });
    run = act(run, { type: 'setPaused', id: 2, paused: true });
    const start = run.goods.driftwood!;
    run = advance(ctx, run, 60);
    expect(run.goods.water).toBeCloseTo(33);
    expect(start - run.goods.driftwood!).toBeCloseTo(60);
  });

  it('a top-level building lifts its producing neighbours', () => {
    let run: Run = { ...createRun(ctx, 1), goods: { driftwood: 200, water: 0, ore: 0 } };
    run = act(run, { type: 'build', building: 'collector', x: 0, y: 2 });
    run = act(run, { type: 'build', building: 'collector', x: 1, y: 2 });
    run = { ...run, buildings: run.buildings.map(b => (b.id === 1 ? { ...b, level: 4 } : b)) };
    const view = derive(ctx, run);
    expect(view.bonuses[2]).toBeCloseTo(0.1);
    expect(view.bonuses[1]).toBeUndefined();
  });

  it('the advanced recipe applies from level 3', () => {
    const forgeAt = (level: number) => {
      let run: Run = { ...createRun(ctx, 1), goods: { driftwood: 200, water: 0, ore: 0 } };
      run = act(run, { type: 'build', building: 'forge', x: 0, y: 1 });
      run = { ...run, citizens: [0, 20], buildings: run.buildings.map(b => ({ ...b, level })) };
      const before = run.goods.driftwood!;
      const after = advance(ctx, run, 1);
      return { used: before - after.goods.driftwood!, made: after.goods.ore! };
    };
    expect(forgeAt(2).used / forgeAt(2).made).toBeCloseTo(1);
    expect(forgeAt(3).used / forgeAt(3).made).toBeCloseTo(0.5);
  });
});

describe('trading', () => {
  const market = (): Run => {
    const run = act(createRun(ctx, 1), { type: 'build', building: 'post', x: 0, y: 1 });
    return { ...run, goods: { driftwood: 100, water: 0, ore: 0 } };
  };

  it('swaps goods by value, at a loss', () => {
    const run = act(market(), { type: 'trade', from: 'driftwood', to: 'water', amount: 40 });
    // 40 driftwood are worth 20 water; half is kept.
    expect(run.goods).toMatchObject({ driftwood: 60, water: 10 });
  });

  it('a better Trading Post keeps more', () => {
    const better = { ...market(), buildings: market().buildings.map(b => ({ ...b, level: 4 })) };
    expect(act(better, { type: 'trade', from: 'driftwood', to: 'water', amount: 40 }).goods.water).toBe(16);
    expect(derive(ctx, better).tradeRate).toBe(0.8);
  });

  it('never takes more than it gives value for, and respects storage', () => {
    // 49 water fits; only what pays for it is taken.
    const nearlyFull = { ...market(), goods: { driftwood: 200, water: 49, ore: 0 } };
    const run = act(nearlyFull, { type: 'trade', from: 'driftwood', to: 'water', amount: 200 });
    expect(run.goods).toMatchObject({ driftwood: 196, water: 50 });
  });

  it('refuses without a post, with nothing to give, or for too little', () => {
    expect(errorOf(createRun(ctx, 1), { type: 'trade', from: 'driftwood', to: 'water', amount: 10 })).toBe('no-trading-post');
    expect(errorOf(market(), { type: 'trade', from: 'water', to: 'driftwood', amount: 10 })).toBe('bad-trade');
    expect(errorOf(market(), { type: 'trade', from: 'driftwood', to: 'driftwood', amount: 10 })).toBe('bad-trade');
    expect(errorOf(market(), { type: 'trade', from: 'driftwood', to: 'ore', amount: 3 })).toBe('bad-trade');
  });
});

describe('scouting', () => {
  it('hints cover the frontier, and an Observatory sees further in', () => {
    const run = createRun(ctx, 1);
    // The rock at tile 11 hides ore but is two steps in.
    expect(derive(ctx, run).hints[11]).toBeUndefined();
    expect(derive(ctx, run).hints[5]).toBeNull();
    const scouted = act(run, { type: 'build', building: 'scope', x: 0, y: 1 });
    expect(derive(ctx, scouted).hints[11]).toBe('oreVein');
  });
});

describe('Drift Crates', () => {
  const settled = () => act(createRun(ctx, 1), { type: 'build', building: 'collector', x: 0, y: 1 });

  it('arrive after enough open-app time, one at a time, and never while away', () => {
    let run = settled();
    expect(advance(ctx, run, 3600).crate).toEqual({ timer: 0, ready: false });
    run = advance(ctx, run, 89, { foreground: true });
    expect(run.crate.ready).toBe(false);
    expect(derive(ctx, run).crate.secondsUntilNext).toBe(1);
    run = advance(ctx, run, 1, { foreground: true });
    expect(run.crate).toEqual({ timer: 0, ready: true });
    // The next one does not start counting until this one is opened.
    expect(advance(ctx, run, 500, { foreground: true }).crate).toEqual({ timer: 0, ready: true });
  });

  it('hold a few minutes of whatever the island is shortest of', () => {
    let run = advance(ctx, settled(), 90, { foreground: true });
    run = { ...run, goods: { driftwood: 20, water: 0, ore: 0 } };
    const opened = act(run, { type: 'openCrate' });
    // One collector makes 60 a minute; a crate is two minutes of that.
    expect(opened.lastCrate).toEqual({ kind: 'goods', good: 'driftwood', amount: 120 });
    expect(opened.goods.driftwood).toBe(140);
    expect(opened.crate).toEqual({ timer: 0, ready: false });
    expect(errorOf(opened, { type: 'openCrate' })).toBe('no-crate');
  });

  it('never overfill storage', () => {
    let run = advance(ctx, settled(), 90, { foreground: true });
    run = { ...run, goods: { driftwood: 190, water: 0, ore: 0 } };
    expect(act(run, { type: 'openCrate' }).goods.driftwood).toBe(200);
  });

  it('are reproduced by a replay', () => {
    let run = settled();
    run = advance(ctx, run, 100, { foreground: true });
    run = act(run, { type: 'openCrate' });
    run = advance(ctx, run, 400);
    run = advance(ctx, run, 95, { foreground: true });
    run = act(run, { type: 'openCrate' });
    expect(replay(ctx, 1, run.log, run.time, run.foregroundTime)).toEqual(run);
  });
});

describe('stillness', () => {
  it('a long advance on an island with nothing left to change costs almost nothing and is exact', () => {
    let run = act(createRun(ctx, 1), { type: 'build', building: 'collector', x: 0, y: 1 });
    run = advance(ctx, run, 600);
    expect(run.goods.driftwood).toBeCloseTo(200);
    let stepped = run;
    for (let i = 0; i < 300; i++) stepped = advance(ctx, stepped, 1);
    expect(advance(ctx, run, 300)).toEqual(stepped);
    const started = Date.now();
    const later = advance(ctx, run, 30 * 24 * 3600);
    expect(Date.now() - started).toBeLessThan(200);
    expect(later.time).toBe(run.time + 30 * 24 * 3600);
    expect(later.goods).toEqual(run.goods);
  });
});
