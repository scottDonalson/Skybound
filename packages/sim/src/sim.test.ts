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
//   y0:  c  c  o  B        c = cloud (wisps)   o = overgrowth (water), hides soil
//   y1:  .  c  c  c        B = Beacon
//   y2:  .  .  c  r        r = rock (wisps), hides an ore vein
//   y3:  .  .  .  c
const GROUND = ['ccoB', '.ccc', '..cr', '...c'];
const NODES = ['..f.', '....', '...v', '....'];

const defs: GameDefs = {
  rules: {
    maxLevel: 4,
    outputByLevel: [1, 1.7, 2.9, 5],
    workforceByLevel: [2, 3, 4, 5],
    dwellingCapacityByLevel: [4, 7, 12, 20],
    priceGrowth: 1.5,
    ringCostGrowth: 2,
    ringTimeGrowth: 2,
    cancelRefund: 0.5,
    settlerNeeds: [{ good: 'water', perMinute: 6 }],
    arrivalSeconds: 10,
    departureSeconds: 10,
    warehouseCapacity: 100,
    offlineCapSeconds: 3600,
  },
  goods: [
    { id: 'wisps', name: 'Wisps' },
    { id: 'water', name: 'Water' },
    { id: 'ore', name: 'Ore' },
  ],
  buildings: {
    collector: { id: 'collector', name: 'Collector', kind: 'extractor', baseCost: { wisps: 10 }, produces: { good: 'wisps', perMinute: 60 } },
    condenser: {
      id: 'condenser',
      name: 'Condenser',
      kind: 'processor',
      baseCost: { wisps: 20 },
      consumes: [{ good: 'wisps', perMinute: 60 }],
      produces: { good: 'water', perMinute: 30 },
    },
    mine: {
      id: 'mine',
      name: 'Mine',
      kind: 'extractor',
      baseCost: { wisps: 10 },
      requiresNode: 'oreVein',
      produces: { good: 'ore', perMinute: 60 },
    },
    dwelling: { id: 'dwelling', name: 'Dwelling', kind: 'dwelling', baseCost: { wisps: 10 } },
    warehouse: { id: 'warehouse', name: 'Warehouse', kind: 'warehouse', baseCost: { wisps: 10 } },
  },
  blockers: {
    cloud: { id: 'cloud', name: 'Cloud', family: 'cloudbank', baseCost: { wisps: 5 }, baseSeconds: 3 },
    growth: { id: 'growth', name: 'Growth', family: 'overgrowth', baseCost: { water: 4 }, baseSeconds: 5 },
    rock: { id: 'rock', name: 'Rock', family: 'rockfall', baseCost: { wisps: 8 }, baseSeconds: 4 },
  },
};

function makeIsland(overrides: Partial<IslandDef> = {}): IslandDef {
  const blockers: Record<string, string | undefined> = { c: 'cloud', o: 'growth', r: 'rock' };
  const nodes: Record<string, IslandTileDef['node']> = { f: 'fertileSoil', v: 'oreVein' };
  const tiles: IslandTileDef[] = [];
  let beacon = { x: 0, y: 0 };
  GROUND.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch === 'B') beacon = { x, y };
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
    beacon: { ...beacon, stages: [{ water: 5 }, { water: 10, wisps: 10 }] },
    buildable: ['collector', 'condenser', 'mine', 'dwelling', 'warehouse'],
    start: { goods: { wisps: 100 }, buildings: [], crews: 1, baseWorkforce: 4 },
    baseCaps: { wisps: 200, water: 50, ore: 50 },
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
    expect(run.goods).toEqual({ wisps: 100, water: 0, ore: 0 });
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
    expect(run.goods.wisps).toBe(90);
    expect(run.buildings).toEqual([{ id: 1, type: 'collector', level: 1, x: 0, y: 1 }]);
    expect(buildingPrice(ctx, run, defs.buildings.collector!)).toEqual({ wisps: 15 });
    run = act(run, { type: 'build', building: 'collector', x: 0, y: 2 });
    expect(run.goods.wisps).toBe(75);
    expect(buildingPrice(ctx, run, defs.buildings.collector!)).toEqual({ wisps: 23 }); // 10 * 1.5^2 = 22.5, rounded up
  });

  it('refuses blocked, occupied, off-grid and unaffordable builds, and node buildings off their node', () => {
    let run = createRun(ctx, 1);
    expect(errorOf(run, { type: 'build', building: 'collector', x: 1, y: 1 })).toBe('tile-not-open');
    expect(errorOf(run, { type: 'build', building: 'collector', x: 9, y: 0 })).toBe('outside-grid');
    expect(errorOf(run, { type: 'build', building: 'collector', x: 3, y: 0 })).toBe('tile-not-open'); // the Beacon
    expect(errorOf(run, { type: 'build', building: 'mine', x: 0, y: 1 })).toBe('needs-node');
    expect(errorOf(run, { type: 'build', building: 'castle', x: 0, y: 1 })).toBe('not-buildable-here');
    run = act(run, { type: 'build', building: 'collector', x: 0, y: 1 });
    expect(errorOf(run, { type: 'build', building: 'collector', x: 0, y: 1 })).toBe('tile-occupied');
    expect(errorOf({ ...run, goods: { ...run.goods, wisps: 1 } }, { type: 'build', building: 'collector', x: 0, y: 2 })).toBe(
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

  it('merges matching buildings onto the target tile', () => {
    const run = act(two(), { type: 'merge', sourceId: 1, targetId: 2 });
    expect(run.buildings).toEqual([{ id: 2, type: 'collector', level: 2, x: 0, y: 2 }]);
  });

  it('refuses mismatches, itself and the maximum level', () => {
    let run = two();
    run = act(run, { type: 'build', building: 'dwelling', x: 1, y: 2 });
    expect(errorOf(run, { type: 'merge', sourceId: 1, targetId: 3 })).toBe('different-buildings');
    expect(errorOf(run, { type: 'merge', sourceId: 1, targetId: 1 })).toBe('same-building');
    const maxed = { ...run, buildings: run.buildings.map(b => ({ ...b, level: 4 })) };
    expect(errorOf(maxed, { type: 'merge', sourceId: 1, targetId: 2 })).toBe('max-level');
  });

  it('a merged building makes less than the two it replaced but needs fewer workers', () => {
    const before = derive(ctx, two());
    const after = derive(ctx, act(two(), { type: 'merge', sourceId: 1, targetId: 2 }));
    expect(before.rates.wisps!.produced).toBeCloseTo(120);
    expect(after.rates.wisps!.produced).toBeCloseTo(102);
    expect(before.workforce.demand).toBe(4);
    expect(after.workforce.demand).toBe(3);
  });
});

describe('production', () => {
  it('extractors fill storage up to the cap and then stop', () => {
    let run = act(createRun(ctx, 1), { type: 'build', building: 'collector', x: 0, y: 1 });
    run = advance(ctx, run, 60);
    expect(run.goods.wisps).toBeCloseTo(150); // 90 + 60
    run = advance(ctx, run, 600);
    expect(run.goods.wisps).toBeCloseTo(200);
    expect(derive(ctx, run).stalled[1]).toBe('storage-full');
  });

  it('processors consume their input and stall without it', () => {
    let run = act(createRun(ctx, 1), { type: 'build', building: 'condenser', x: 0, y: 1 });
    run = advance(ctx, run, 60);
    expect(run.goods.wisps).toBeCloseTo(20); // 80 - 60
    expect(run.goods.water).toBeCloseTo(30);
    run = advance(ctx, run, 60);
    expect(run.goods.wisps).toBeCloseTo(0);
    expect(run.goods.water).toBeCloseTo(40);
    expect(derive(ctx, run).stalled[1]).toBe('no-input');
  });

  it('understaffed buildings slow down in proportion', () => {
    let run = createRun(ctx, 1);
    for (const [x, y] of [[0, 1], [0, 2], [1, 2], [0, 3]] as const) {
      run = act({ ...run, goods: { ...run.goods, wisps: 200 } }, { type: 'build', building: 'collector', x, y });
    }
    const view = derive(ctx, run);
    expect(view.workforce).toMatchObject({ supply: 4, demand: 8, staffing: 0.5 });
    expect(view.rates.wisps!.produced).toBeCloseTo(120); // four collectors at half speed
    expect(view.bottleneck).toContain('50% staffed');
  });

  it('a warehouse raises every cap', () => {
    const run = act(createRun(ctx, 1), { type: 'build', building: 'warehouse', x: 0, y: 1 });
    expect(derive(ctx, run).caps).toEqual({ wisps: 300, water: 150, ore: 150 });
  });
});

describe('pausing', () => {
  it('a paused building makes nothing, uses nothing and needs no workers', () => {
    let run = act(createRun(ctx, 1), { type: 'build', building: 'condenser', x: 0, y: 1 });
    run = act(run, { type: 'setPaused', id: 1, paused: true });
    const view = derive(ctx, run);
    expect(view.workforce.demand).toBe(0);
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
    expect(Math.floor(run.citizens)).toBe(4);
    expect(derive(ctx, run).workforce.supply).toBe(8);
  });

  it('do not arrive when there is nothing for them', () => {
    const run = advance(ctx, { ...housed(), goods: { wisps: 0, water: 0, ore: 0 } }, 120);
    expect(run.citizens).toBe(0);
  });

  it('leave when needs go unmet, but only in foreground time', () => {
    const settled = advance(ctx, housed(), 60);
    const dry = { ...settled, goods: { ...settled.goods, water: 0 } };
    expect(advance(ctx, dry, 300).citizens).toBe(settled.citizens);
    expect(advance(ctx, dry, 300, { foreground: true }).citizens).toBe(0);
  });
});

describe('clearing', () => {
  it('only the frontier can be cleared, and it costs goods and crew time', () => {
    let run = createRun(ctx, 1);
    expect(errorOf(run, { type: 'startClear', x: 2, y: 0 })).toBe('not-frontier');
    expect(errorOf(run, { type: 'startClear', x: 0, y: 1 })).toBe('no-blocker');
    run = act(run, { type: 'startClear', x: 1, y: 1 });
    expect(run.goods.wisps).toBe(95);
    expect(errorOf(run, { type: 'startClear', x: 0, y: 0 })).toBe('no-free-crew');
    run = advance(ctx, run, 2);
    expect(run.tiles[5]!.blocker).toBe('cloud');
    run = advance(ctx, run, 1);
    expect(run.tiles[5]!.blocker).toBeNull();
    expect(run.crews).toEqual([null]);
  });

  it('cost and time grow with distance from the landing area', () => {
    const run = createRun(ctx, 1);
    expect(blockerCost(ctx, run.tiles[5]!)).toEqual({ wisps: 5 }); // ring 1
    expect(blockerCost(ctx, run.tiles[6]!)).toEqual({ wisps: 10 }); // ring 2
    expect(blockerSeconds(ctx, run.tiles[6]!)).toBe(6);
    const pricey: Ctx = { defs, island: makeIsland({ costScale: 3, timeScale: 2 }) };
    expect(blockerCost(pricey, run.tiles[6]!)).toEqual({ wisps: 30 });
    expect(blockerSeconds(pricey, run.tiles[6]!)).toBe(12);
  });

  it('cancelling refunds half', () => {
    let run = act(createRun(ctx, 1), { type: 'startClear', x: 1, y: 1 });
    run = act(run, { type: 'cancelClear', crew: 0 });
    expect(run.goods.wisps).toBe(97);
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

describe('the Beacon', () => {
  const reach = () => {
    let run: Run = { ...createRun(ctx, 1), goods: { wisps: 200, water: 50, ore: 0 } };
    for (const [x, y] of [[1, 1], [2, 1], [3, 1]] as const) {
      run = act(run, { type: 'startClear', x, y });
      run = advance(ctx, run, 60);
      run = { ...run, goods: { wisps: 200, water: 50, ore: 0 } };
    }
    return run;
  };

  it('cannot be reached until a neighbouring tile is open', () => {
    const run = createRun(ctx, 1);
    expect(errorOf(run, { type: 'deliver' })).toBe('beacon-unreachable');
    expect(derive(ctx, run).beacon.reachable).toBe(false);
  });

  it('takes deliveries stage by stage and completes the island', () => {
    let run = reach();
    expect(derive(ctx, run).beacon).toMatchObject({ reachable: true, stage: 0, canDeliver: true });
    run = act(run, { type: 'deliver' });
    expect(run.beaconStage).toBe(1);
    expect(run.goods.water).toBe(45);
    run = act(run, { type: 'deliver', good: 'water' });
    expect(run.beaconStage).toBe(1);
    expect(run.beaconDelivered).toEqual({ water: 10 });
    expect(errorOf(run, { type: 'deliver', good: 'water' })).toBe('nothing-to-deliver');
    run = act(run, { type: 'deliver' });
    expect(run.completedAt).toBe(run.time);
    expect(errorOf(run, { type: 'deliver' })).toBe('completed');
    expect(errorOf(run, { type: 'build', building: 'collector', x: 0, y: 1 })).toBe('completed');
  });

  it('accepts partial deliveries', () => {
    let run: Run = { ...reach(), goods: { wisps: 200, water: 3, ore: 0 } };
    run = act(run, { type: 'deliver' });
    expect(run.beaconStage).toBe(0);
    expect(run.beaconDelivered).toEqual({ water: 3 });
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
