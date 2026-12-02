import { describe, expect, it } from 'vitest';
import {
  advanceWorld,
  applyWorldAction,
  createWorld,
  deriveWorld,
  scoutSeconds,
  shipPrice,
  travelSeconds,
  type GameDefs,
  type IslandDef,
  type IslandTileDef,
  type World,
  type WorldAction,
  type WorldDef,
} from './index';

// A tiny world: a home island, one island a short way east, one further north.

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
      { id: 'drifters', name: 'Drifters', needs: [{ good: 'water', perMinute: 6 }], promotionCost: {} },
      { id: 'riggers', name: 'Riggers', needs: [{ good: 'water', perMinute: 6 }], promotionCost: { driftwood: 20 }, minLand: 18 },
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
    mine: { id: 'mine', name: 'Mine', kind: 'extractor', baseCost: { driftwood: 10 }, requiresNode: 'oreVein', produces: { good: 'ore', perMinute: 60 } },
    dwelling: { id: 'dwelling', name: 'Roost', kind: 'dwelling', baseCost: { driftwood: 10 } },
    well: { id: 'well', name: 'Well', kind: 'extractor', baseCost: { driftwood: 10 }, produces: { good: 'water', perMinute: 60 } },
    dock: { id: 'dock', name: 'Skydock', kind: 'dock', baseCost: { driftwood: 20 } },
    yard: { id: 'yard', name: 'Shipyard', kind: 'shipyard', baseCost: { driftwood: 20 } },
  },
  blockers: {
    cloud: { id: 'cloud', name: 'Cloud', family: 'cloudbank', baseCost: { driftwood: 5 }, baseSeconds: 3 },
  },
};

function island(id: string, ground: string[], nodes: string[], caps: Record<string, number>): IslandDef {
  const tiles: IslandTileDef[] = [];
  let keel = { x: 0, y: 0 };
  ground.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch === 'B') keel = { x, y };
      const tile: IslandTileDef = {};
      if (ch === 'c') tile.blocker = 'cloud';
      if (nodes[y]![x] === 'v') tile.node = 'oreVein';
      tiles.push(tile);
    })
  );
  return {
    id,
    name: id,
    gridSize: ground.length,
    tiles,
    keel: { ...keel, stages: [{ driftwood: 5 }] },
    buildable: ['collector', 'mine', 'dwelling', 'dock', 'yard', 'well'],
    maxTier: 1,
    start: { goods: {}, buildings: [], crews: 1, baseWorkforce: 4 },
    baseCaps: caps,
    costScale: 1,
    timeScale: 1,
  };
}

const def: WorldDef = {
  defs,
  home: island('home', ['..B', '...', '...'], ['...', '...', '...'], { driftwood: 500, water: 100, ore: 100 }),
  sky: [
    {
      island: island('ridge', ['c.B', '...', '...'], ['...', '.v.', '...'], { driftwood: 200, water: 100, ore: 100 }),
      sector: 'east',
      distance: 1,
      landingKit: { driftwood: 50 },
      sailCost: { driftwood: 30 },
    },
    {
      island: island('far', ['c.B', '...', '...'], ['...', '...', '...'], { driftwood: 200, water: 100, ore: 100 }),
      sector: 'north',
      distance: 3,
      landingKit: { driftwood: 80 },
      sailCost: { driftwood: 30 },
    },
  ],
  sectors: ['north', 'east', 'south', 'west'],
  rules: {
    travelSeconds: 10,
    unriggedFactor: 2,
    shipCost: { driftwood: 40 },
    shipPriceGrowth: 2,
    shipFittings: [{}, { ore: 3 }],
    shipCapacity: 20,
    scoutSupplies: { water: 5 },
    maxScoutRange: 3,
    loadRetrySeconds: 15,
    shipBuildSeconds: 0,
    shipyardCapacity: [2, 3],
    shipyardTime: [0.5, 0.25],
    shipyardRange: [1, 1],
    traderIntervalSeconds: 0,
    traderStaySeconds: 100,
    traderMax: 2,
    traderMinutes: 1,
    traderMinimum: 10,
    traderProfit: 1.5,
    sailSeconds: 100,
  },
  milestones: [{ id: 'first', tier: 0, count: 4, reward: { goods: { ore: 500 }, crews: 1 } }],
};

function act(world: World, action: WorldAction): World {
  const result = applyWorldAction(def, world, action);
  if (!result.ok) throw new Error(`${action.type} failed: ${result.error}`);
  return result.world;
}
function errorOf(world: World, action: WorldAction): string | null {
  const result = applyWorldAction(def, world, action);
  return result.ok ? null : result.error;
}
function stock(world: World, islandId: string, goods: Record<string, number>): World {
  const run = world.islands[islandId]!;
  return { ...world, islands: { ...world.islands, [islandId]: { ...run, goods: { ...run.goods, ...goods } } } };
}
const onHome = (action: Extract<WorldAction, { type: 'island' }>['action']): WorldAction => ({
  type: 'island',
  islandId: 'home',
  action,
});

/** Home with a Skydock, one ship, and plenty in store. */
function withShip(): World {
  let world = stock(createWorld(def, 1), 'home', { driftwood: 400, water: 100 });
  world = act(world, onHome({ type: 'build', building: 'dock', x: 0, y: 0 }));
  return act(world, { type: 'buildShip', islandId: 'home' });
}

/** Light an island's Keelstone by delivering to it. */
function light(world: World, islandId: string): World {
  return act(stock(world, islandId, { driftwood: (world.islands[islandId]!.goods.driftwood ?? 0) + 5 }), {
    type: 'island',
    islandId,
    action: { type: 'deliver' },
  });
}

describe('ships', () => {
  it('need a Skydock and cost more each time', () => {
    let world = stock(createWorld(def, 1), 'home', { driftwood: 400 });
    expect(errorOf(world, { type: 'buildShip', islandId: 'home' })).toBe('no-dock');
    world = act(world, onHome({ type: 'build', building: 'dock', x: 0, y: 0 }));
    expect(shipPrice(def, world)).toEqual({ driftwood: 40 });
    world = act(world, { type: 'buildShip', islandId: 'home' });
    expect(world.islands.home!.goods.driftwood).toBe(340);
    // The second ship needs fittings on top of the higher price.
    expect(shipPrice(def, world)).toEqual({ driftwood: 80, ore: 3 });
    expect(world.ships).toEqual([{ id: 1, home: 'home', task: { kind: 'idle' } }]);
    expect(errorOf(stock(world, 'home', { driftwood: 10 }), { type: 'buildShip', islandId: 'home' })).toBe('cannot-afford');
  });
});

describe('a new ship', () => {
  it('spends time on the slip before it can be sent anywhere', () => {
    const slow: WorldDef = { ...def, rules: { ...def.rules, shipBuildSeconds: 30 } };
    let world = stock(createWorld(slow, 1), 'home', { driftwood: 400, water: 100 });
    const go = (action: WorldAction) => {
      const result = applyWorldAction(slow, world, action);
      if (!result.ok) return result.error;
      world = result.world;
      return null;
    };
    go(onHome({ type: 'build', building: 'dock', x: 0, y: 0 }));
    expect(go({ type: 'buildShip', islandId: 'home' })).toBeNull();
    expect(world.ships[0]!.task).toEqual({ kind: 'building', readyAt: 30 });
    expect(go({ type: 'scout', shipId: 1, sector: 'east', range: 1 })).toBe('ship-busy');
    world = advanceWorld(slow, world, 29);
    expect(world.ships[0]!.task.kind).toBe('building');
    world = advanceWorld(slow, world, 1);
    expect(world.ships[0]!.task).toEqual({ kind: 'idle' });
    expect(go({ type: 'scout', shipId: 1, sector: 'east', range: 1 })).toBeNull();
  });
});

describe('scouting', () => {
  it('takes supplies and time, and finds the nearest unknown island in range in that sector', () => {
    let world = withShip();
    world = act(world, { type: 'scout', shipId: 1, sector: 'east', range: 1 });
    expect(world.islands.home!.goods.water).toBe(95);
    // Home's Keelstone is unrigged, so the trip takes twice as long: 2 * 1 * 10 * 2.
    expect(scoutSeconds(def, world, 'home', 1)).toBe(40);
    expect(errorOf(world, { type: 'scout', shipId: 1, sector: 'east', range: 1 })).toBe('ship-busy');
    world = advanceWorld(def, world, 39);
    expect(world.sighted).toEqual([]);
    world = advanceWorld(def, world, 1);
    expect(world.sighted).toEqual(['ridge']);
    expect(world.lastScout).toEqual({ sector: 'east', range: 1, found: 'ridge', at: 40 });
    expect(world.ships[0]!.task).toEqual({ kind: 'idle' });
    expect(deriveWorld(def, world).sightings[0]).toMatchObject({ islandId: 'ridge', distance: 1, nodes: ['oreVein'] });
  });

  it('comes back with nothing when out of range or in an empty sector', () => {
    let world = act(withShip(), { type: 'scout', shipId: 1, sector: 'north', range: 2 });
    world = advanceWorld(def, world, 500);
    expect(world.sighted).toEqual([]);
    expect(world.lastScout).toMatchObject({ sector: 'north', found: null });
    world = act(world, { type: 'scout', shipId: 1, sector: 'south', range: 3 });
    expect(advanceWorld(def, world, 500).lastScout).toMatchObject({ sector: 'south', found: null });
  });

  it('is faster from a lit home, and refuses bad orders', () => {
    const world = light(withShip(), 'home');
    expect(scoutSeconds(def, world, 'home', 1)).toBe(20);
    expect(errorOf(world, { type: 'scout', shipId: 1, sector: 'up', range: 1 })).toBe('bad-sector');
    expect(errorOf(world, { type: 'scout', shipId: 1, sector: 'east', range: 4 })).toBe('bad-range');
    expect(errorOf(world, { type: 'scout', shipId: 9, sector: 'east', range: 1 })).toBe('no-such-ship');
    expect(errorOf(stock(world, 'home', { water: 2 }), { type: 'scout', shipId: 1, sector: 'east', range: 1 })).toBe(
      'cannot-afford'
    );
  });
});

/** A world where the ridge has been sighted. */
function sighted(): World {
  const world = act(withShip(), { type: 'scout', shipId: 1, sector: 'east', range: 1 });
  return advanceWorld(def, world, 40);
}

describe('landing', () => {
  it('cannot go to an island nobody has seen', () => {
    expect(errorOf(withShip(), { type: 'land', shipId: 1, islandId: 'ridge' })).toBe('not-sighted');
  });

  it('carries a kit from home, which becomes the new island’s stock', () => {
    let world = sighted();
    const before = world.islands.home!.goods.driftwood!;
    world = act(world, { type: 'land', shipId: 1, islandId: 'ridge' });
    expect(before - world.islands.home!.goods.driftwood!).toBe(50);
    expect(world.islands.ridge).toBeUndefined();
    world = advanceWorld(def, world, 20);
    expect(world.islands.ridge!.goods.driftwood).toBe(50);
    expect(world.sighted).toEqual([]);
    expect(world.ships[0]!.task).toEqual({ kind: 'idle' });
    // The new island is its own place: mostly open here, with a blocker and a find under it.
    expect(world.islands.ridge!.tiles[0]!.find).toBeDefined();
  });

  it('refuses when home cannot spare the kit', () => {
    expect(errorOf(stock(sighted(), 'home', { driftwood: 10 }), { type: 'land', shipId: 1, islandId: 'ridge' })).toBe(
      'cannot-afford'
    );
  });
});

/** Home and the ridge both held, one idle ship. */
function twoIslands(): World {
  const world = act(sighted(), { type: 'land', shipId: 1, islandId: 'ridge' });
  return advanceWorld(def, world, 20);
}

describe('routes', () => {
  it('carry a shipful at a time, and are slow until both Keelstones are lit', () => {
    let world = stock(twoIslands(), 'ridge', { ore: 50 });
    expect(travelSeconds(def, world, 'home', 'ridge')).toBe(20);
    world = act(world, { type: 'setRoute', shipId: 1, from: 'ridge', to: 'home', good: 'ore' });
    expect(world.islands.ridge!.goods.ore).toBe(30);
    world = advanceWorld(def, world, 20);
    expect(world.islands.home!.goods.ore).toBe(20);
    // Back to the ridge for the next load.
    world = advanceWorld(def, world, 20);
    expect(world.islands.ridge!.goods.ore).toBe(10);
    world = advanceWorld(def, world, 20);
    expect(world.islands.home!.goods.ore).toBe(40);

    const lit = light(light(twoIslands(), 'home'), 'ridge');
    expect(travelSeconds(def, lit, 'home', 'ridge')).toBe(10);
  });

  it('can bring something else back', () => {
    let world = stock(stock(twoIslands(), 'ridge', { ore: 20 }), 'home', { water: 60 });
    world = act(world, { type: 'setRoute', shipId: 1, from: 'ridge', to: 'home', good: 'ore', returnGood: 'water' });
    world = advanceWorld(def, world, 20);
    expect(world.islands.home!.goods).toMatchObject({ ore: 20, water: 40 });
    world = advanceWorld(def, world, 20);
    expect(world.islands.ridge!.goods.water).toBe(20);
  });

  it('wait when there is nothing to carry, and do not overfill the far end', () => {
    let world = act(twoIslands(), { type: 'setRoute', shipId: 1, from: 'ridge', to: 'home', good: 'ore' });
    expect(world.ships[0]!.task).toMatchObject({ kind: 'route', leg: 'loading', cargo: 0 });
    world = stock(advanceWorld(def, world, 14), 'ridge', { ore: 30 });
    world = advanceWorld(def, world, 1);
    expect(world.ships[0]!.task).toMatchObject({ leg: 'out', cargo: 20 });

    // Home can only take 5 more ore: the rest rides back and is returned.
    world = stock(world, 'home', { ore: 95 });
    world = advanceWorld(def, world, 20);
    expect(world.islands.home!.goods.ore).toBe(100);
    expect(world.ships[0]!.task).toMatchObject({ leg: 'back', cargo: 15, cargoGood: 'ore' });
    world = advanceWorld(def, world, 20);
    // 10 left on the ridge + 15 returned = 25, of which 20 are loaded again.
    expect(world.islands.ridge!.goods.ore).toBe(5);
  });

  it('a recall puts the cargo back where it came from', () => {
    let world = stock(twoIslands(), 'ridge', { ore: 30 });
    world = act(world, { type: 'setRoute', shipId: 1, from: 'ridge', to: 'home', good: 'ore' });
    world = advanceWorld(def, world, 5);
    world = act(world, { type: 'recall', shipId: 1 });
    expect(world.islands.ridge!.goods.ore).toBe(30);
    expect(world.ships[0]!.task).toEqual({ kind: 'idle' });
    expect(errorOf(world, { type: 'recall', shipId: 1 })).toBe('ship-idle');
  });

  it('need two different islands you hold', () => {
    const world = twoIslands();
    expect(errorOf(world, { type: 'setRoute', shipId: 1, from: 'home', to: 'home', good: 'ore' })).toBe('bad-route');
    expect(errorOf(world, { type: 'setRoute', shipId: 1, from: 'home', to: 'far', good: 'ore' })).toBe('bad-route');
    expect(errorOf(world, { type: 'setRoute', shipId: 1, from: 'home', to: 'ridge', good: 'gold' })).toBe('bad-route');
  });
});

describe('the world over time', () => {
  it('every island keeps working, and one long advance equals many short ones', () => {
    let world = stock(twoIslands(), 'ridge', { ore: 60, driftwood: 100 });
    world = act(world, { type: 'island', islandId: 'ridge', action: { type: 'build', building: 'mine', x: 1, y: 1 } });
    world = act(world, onHome({ type: 'build', building: 'collector', x: 1, y: 1 }));
    world = act(world, { type: 'setRoute', shipId: 1, from: 'ridge', to: 'home', good: 'ore' });

    const whole = advanceWorld(def, world, 300);
    let stepped = world;
    for (let i = 0; i < 300; i++) stepped = advanceWorld(def, stepped, 1);
    expect(stepped).toEqual(whole);
    expect(whole.time).toBe(world.time + 300);
    expect(whole.islands.home!.goods.ore).toBeGreaterThan(0);
  });

  it('only the island on screen counts as open-app time', () => {
    const world = advanceWorld(def, twoIslands(), 90, { viewing: 'ridge' });
    expect(world.islands.ridge!.crate.ready).toBe(true);
    expect(world.islands.home!.crate.ready).toBe(false);
  });

  it('does not mutate what it is given', () => {
    const world = twoIslands();
    const copy = JSON.parse(JSON.stringify(world));
    advanceWorld(def, world, 100);
    applyWorldAction(def, world, { type: 'buildShip', islandId: 'home' });
    expect(world).toEqual(copy);
  });
});

describe('your people', () => {
  it('are counted across every island, with milestones', () => {
    let world = stock(twoIslands(), 'ridge', { driftwood: 100, water: 100 });
    world = act(world, { type: 'island', islandId: 'ridge', action: { type: 'build', building: 'dwelling', x: 0, y: 1 } });
    world = stock(act(world, onHome({ type: 'build', building: 'dwelling', x: 1, y: 1 })), 'home', { water: 100 });
    let view = deriveWorld(def, world);
    expect(view.people[0]).toMatchObject({ name: 'Drifters', count: 0, capacity: 8 });
    expect(view.milestones[0]!.reached).toBe(false);
    world = advanceWorld(def, world, 30);
    view = deriveWorld(def, world);
    expect(view.people[0]!.count).toBe(6);
    expect(view.milestones[0]!.reached).toBe(true);
    expect(view.docks).toEqual(['home']);
  });
});

/** Home and a lit ridge with a mine on its vein, one idle ship. */
function readyToSail(): World {
  let world = light(light(stock(twoIslands(), 'ridge', { driftwood: 100 }), 'ridge'), 'home');
  world = act(world, { type: 'island', islandId: 'ridge', action: { type: 'build', building: 'mine', x: 1, y: 1 } });
  return stock(world, 'ridge', { driftwood: 60, ore: 7 });
}

describe('joining islands', () => {
  it('needs a lit Keelstone, a berth that touches, and sails paid for by the island itself', () => {
    const unrigged = twoIslands();
    expect(errorOf(unrigged, { type: 'sail', islandId: 'ridge', side: 'east', offset: 0 })).toBe('keel-unrigged');
    const adrift = light(twoIslands(), 'ridge');
    expect(errorOf(adrift, { type: 'sail', islandId: 'ridge', side: 'east', offset: 0 })).toBe('home-unrigged');
    const world = readyToSail();
    expect(errorOf(world, { type: 'sail', islandId: 'home', side: 'east', offset: 0 })).toBe('is-home');
    expect(errorOf(world, { type: 'sail', islandId: 'far', side: 'east', offset: 0 })).toBe('no-such-island');
    expect(errorOf(world, { type: 'sail', islandId: 'ridge', side: 'east', offset: 3 })).toBe('bad-berth');
    expect(errorOf(world, { type: 'sail', islandId: 'ridge', side: 'east', offset: 0.5 })).toBe('bad-berth');
    expect(errorOf(stock(world, 'ridge', { driftwood: 5 }), { type: 'sail', islandId: 'ridge', side: 'east', offset: 0 })).toBe(
      'cannot-afford'
    );
    const sailing = act(world, { type: 'sail', islandId: 'ridge', side: 'east', offset: 2 });
    expect(sailing.islands.ridge!.goods.driftwood).toBe(30);
    expect(sailing.sailing).toMatchObject({ islandId: 'ridge', arrivesAt: sailing.time + 100 });
    expect(errorOf(sailing, { type: 'sail', islandId: 'ridge', side: 'west', offset: 0 })).toBe('already-sailing');
  });

  it('makes one island of two: one grid, one stock, one workforce', () => {
    let world = stock(readyToSail(), 'home', { driftwood: 200, ore: 3 });
    world = act(world, { type: 'sail', islandId: 'ridge', side: 'east', offset: 0 });
    // It keeps working on the way.
    world = advanceWorld(def, world, 99);
    expect(world.islands.ridge!.goods.ore).toBeGreaterThan(7);
    world = advanceWorld(def, world, 1);

    expect(Object.keys(world.islands)).toEqual(['home']);
    expect(world.sailing).toBeNull();
    expect(world.lastJoin).toMatchObject({ islandId: 'ridge' });
    const home = world.islands.home!;
    expect(home.gridSize).toBe(6);
    expect(home.tiles.filter(t => !t.gap)).toHaveLength(18);
    expect(home.parts).toEqual([
      { islandId: 'home', x: 0, y: 0 },
      { islandId: 'ridge', x: 3, y: 0 },
    ]);
    // The mine came across on its vein, and the dock stayed where it was.
    expect(home.buildings.map(b => [b.type, b.x, b.y])).toEqual([
      ['dock', 0, 0],
      ['mine', 4, 1],
    ]);
    expect(new Set(home.buildings.map(b => b.id)).size).toBe(2);
    expect(home.tiles[1 * 6 + 4]!.node).toBe('oreVein');
    expect(home.goods.ore).toBeGreaterThan(10);
    expect(home.crews).toHaveLength(2);

    const view = deriveWorld(def, world).islands.home!;
    // Storage and landing parties add up.
    expect(view.caps.driftwood).toBe(700);
    expect(view.tiers[0]!.supply).toBe(8);
    // The ridge's blocker is still there to clear, and still hides its find.
    expect(view.frontier.map(f => [f.x, f.y])).toEqual([[3, 0]]);
    expect(home.tiles[3]!.find).toBeDefined();
    // Home's Keelstone is still the Keelstone. The ridge's old Keelstone tile is ordinary ground now.
    expect(errorOf(world, onHome({ type: 'build', building: 'collector', x: 2, y: 0 }))).toBe('tile-not-open');
    world = act(world, onHome({ type: 'build', building: 'collector', x: 5, y: 0 }));
    // Open sky inside the grid is not ground.
    expect(errorOf(world, onHome({ type: 'build', building: 'collector', x: 0, y: 4 }))).toBe('tile-not-open');
    // Buildings on either side of the seam are neighbours like any others.
    world = act(world, onHome({ type: 'move', id: 3, x: 3, y: 1 }));
    expect(errorOf(world, onHome({ type: 'move', id: 3, x: 2, y: 1 }))).toBeNull();
  });

  it('moves everything when the newcomer lands to the north or west', () => {
    let world = stock(readyToSail(), 'home', { driftwood: 200 });
    world = act(world, onHome({ type: 'build', building: 'collector', x: 1, y: 1 }));
    world = act(world, { type: 'sail', islandId: 'ridge', side: 'west', offset: 1 });
    world = act(world, { type: 'island', islandId: 'ridge', action: { type: 'startClear', x: 0, y: 0 } });
    expect(world.islands.ridge!.crews[0]!.tile).toBe(0);
    world = { ...world, sailing: { ...world.sailing!, arrivesAt: world.time + 1 } };
    world = advanceWorld(def, world, 1);

    const home = world.islands.home!;
    // Ridge at x 0..2, y 1..3. Home pushed right to x 3..5, y 0..2.
    expect(home.gridSize).toBe(6);
    expect(home.parts).toEqual([
      { islandId: 'home', x: 3, y: 0 },
      { islandId: 'ridge', x: 0, y: 1 },
    ]);
    expect(home.buildings.map(b => [b.type, b.x, b.y])).toEqual([
      ['dock', 3, 0],
      ['collector', 4, 1],
      ['mine', 1, 2],
    ]);
    // The crew is still on the same blocker, at its new address.
    expect(home.crews.find(c => c !== null)!.tile).toBe(1 * 6 + 0);
    expect(home.tiles[6]!.blocker).toBe('cloud');
    // Home's Keelstone moved with home.
    expect(deriveWorld(def, world).islands.home!.keel.reachable).toBe(true);
    expect(errorOf(world, onHome({ type: 'build', building: 'dwelling', x: 5, y: 0 }))).toBe('tile-not-open');
    world = advanceWorld(def, world, 10);
    expect(world.islands.home!.tiles[6]!.blocker).toBeNull();
  });

  it('ends the routes it makes pointless, and loses nothing aboard', () => {
    let world = stock(readyToSail(), 'ridge', { driftwood: 60, ore: 20 });
    world = act(world, { type: 'setRoute', shipId: 1, from: 'ridge', to: 'home', good: 'ore' });
    world = act(world, { type: 'sail', islandId: 'ridge', side: 'south', offset: 0 });
    world = { ...world, sailing: { ...world.sailing!, arrivesAt: world.time + 3 } };
    world = advanceWorld(def, world, 3);
    expect(world.ships[0]).toEqual({ id: 1, home: 'home', task: { kind: 'idle' } });
    expect(world.islands.home!.goods.ore).toBeGreaterThanOrEqual(20);
    // It is not out there to be found again.
    world = act(stock(world, 'home', { water: 50 }), { type: 'scout', shipId: 1, sector: 'east', range: 1 });
    world = advanceWorld(def, world, 100);
    expect(world.lastScout).toMatchObject({ found: null });
    expect(world.sighted).toEqual([]);
  });

  it('happens at the same moment however time is sliced', () => {
    let world = stock(readyToSail(), 'home', { driftwood: 200 });
    world = act(world, onHome({ type: 'build', building: 'collector', x: 1, y: 1 }));
    world = act(world, { type: 'sail', islandId: 'ridge', side: 'north', offset: -1 });
    const whole = advanceWorld(def, world, 250);
    let stepped = world;
    for (let i = 0; i < 250; i++) stepped = advanceWorld(def, stepped, 1);
    expect(stepped).toEqual(whole);
    expect(whole.islands.ridge).toBeUndefined();
  });
});

describe('taking a building down', () => {
  it('gives back half the base cost, only as far as storage has room, and lowers the next price', () => {
    let world = stock(createWorld(def, 1), 'home', { driftwood: 100 });
    world = act(world, onHome({ type: 'build', building: 'collector', x: 0, y: 0 }));
    world = act(world, onHome({ type: 'build', building: 'collector', x: 1, y: 0 }));
    expect(world.islands.home!.purchases.collector).toBe(2);
    world = stock(world, 'home', { driftwood: 100 });
    world = act(world, onHome({ type: 'demolish', id: 2 }));
    expect(world.islands.home!.goods.driftwood).toBe(105);
    expect(world.islands.home!.buildings.map(b => b.id)).toEqual([1]);
    expect(world.islands.home!.purchases.collector).toBe(1);

    // Storage full to within 2 of the cap: only 2 of the 5 come back.
    world = stock(world, 'home', { driftwood: 498 });
    world = act(world, onHome({ type: 'demolish', id: 1 }));
    expect(world.islands.home!.goods.driftwood).toBe(500);
    expect(world.islands.home!.buildings).toEqual([]);
    expect(errorOf(world, onHome({ type: 'demolish', id: 1 }))).toBe('no-such-building');
  });

  it('leaves an island with ships its last Skydock', () => {
    let world = withShip();
    expect(errorOf(world, onHome({ type: 'demolish', id: 1 }))).toBe('dock-in-use');
    world = act(world, onHome({ type: 'build', building: 'dock', x: 1, y: 0 }));
    world = act(world, onHome({ type: 'demolish', id: 1 }));
    expect(errorOf(world, onHome({ type: 'demolish', id: 2 }))).toBe('dock-in-use');
  });

  it('sends the people who lived there away over time', () => {
    let world = stock(createWorld(def, 1), 'home', { driftwood: 100, water: 100 });
    world = act(world, onHome({ type: 'build', building: 'dwelling', x: 0, y: 0 }));
    world = advanceWorld(def, world, 60);
    expect(Math.floor(world.islands.home!.citizens[0]!)).toBe(4);
    world = act(world, onHome({ type: 'demolish', id: 1 }));
    world = advanceWorld(def, world, 60);
    expect(world.islands.home!.citizens[0]).toBe(0);
  });
});

describe('milestones', () => {
  it('pay out once, when claimed, and only when reached', () => {
    let world = stock(createWorld(def, 1), 'home', { driftwood: 100, water: 100 });
    expect(errorOf(world, { type: 'claim', milestoneId: 'nope' })).toBe('no-such-milestone');
    expect(errorOf(world, { type: 'claim', milestoneId: 'first' })).toBe('not-reached');
    world = act(world, onHome({ type: 'build', building: 'dwelling', x: 0, y: 0 }));
    world = advanceWorld(def, world, 60);
    expect(deriveWorld(def, world).milestones[0]).toMatchObject({ reached: true, claimed: false, reward: { crews: 1 } });
    world = act(world, { type: 'claim', milestoneId: 'first' });
    // Goods land even past the cap of 100, and home has another crew.
    expect(world.islands.home!.goods.ore).toBe(500);
    expect(world.islands.home!.crews).toHaveLength(2);
    expect(deriveWorld(def, world).milestones[0]!.claimed).toBe(true);
    expect(errorOf(world, { type: 'claim', milestoneId: 'first' })).toBe('already-claimed');
  });
});

describe('a bigger home', () => {
  it('is what some people need before they will settle', () => {
    let world = stock(readyToSail(), 'home', { driftwood: 200, water: 100 });
    world = act(world, onHome({ type: 'build', building: 'dwelling', x: 1, y: 1 }));
    world = advanceWorld(def, world, 60, { viewing: 'home' });
    // Nine tiles of land: Riggers want eighteen.
    expect(errorOf(world, onHome({ type: 'promote', id: 2 }))).toBe('island-too-small');
    world = act(world, { type: 'sail', islandId: 'ridge', side: 'east', offset: 0 });
    world = stock(advanceWorld(def, world, 100, { viewing: 'home' }), 'home', { driftwood: 200, water: 100 });
    world = advanceWorld(def, world, 5, { viewing: 'home' });
    expect(errorOf(world, onHome({ type: 'promote', id: 2 }))).toBeNull();
  });
});

describe('a Shipyard', () => {
  it('makes every ship carry more and travel faster, by its level', () => {
    let world = stock(twoIslands(), 'home', { driftwood: 400 });
    expect(travelSeconds(def, world, 'home', 'ridge')).toBe(20);
    expect(deriveWorld(def, world).shipCapacity).toBe(20);
    world = act(world, onHome({ type: 'build', building: 'yard', x: 1, y: 1 }));
    expect(travelSeconds(def, world, 'home', 'ridge')).toBe(10);
    expect(scoutSeconds(def, world, 'home', 1)).toBe(20);
    expect(deriveWorld(def, world).shipCapacity).toBe(40);
    world = stock(world, 'ridge', { ore: 100 });
    world = act(world, { type: 'setRoute', shipId: 1, from: 'ridge', to: 'home', good: 'ore' });
    expect(world.islands.ridge!.goods.ore).toBe(60);
    world = act(world, onHome({ type: 'build', building: 'yard', x: 2, y: 1 }));
    world = act(world, onHome({ type: 'merge', sourceId: 3, targetId: 2 }));
    expect(deriveWorld(def, world).shipCapacity).toBe(60);
    // And scouts can be sent one step further than before.
    expect(deriveWorld(def, world).scoutReach).toBe(4);
    const ship = world.ships[0]!.id;
    world = act(stock(act(world, { type: 'recall', shipId: ship }), 'home', { water: 100 }), { type: 'scout', shipId: ship, sector: 'north', range: 4 });
    expect(errorOf(twoIslands(), { type: 'scout', shipId: 1, sector: 'north', range: 4 })).toBe('bad-range');
  });
});

describe('too few workers', () => {
  it('go first to what people live on, so a shortage cannot feed itself', () => {
    // Four in the landing party; a Well and two Collectors want six.
    let world = stock(createWorld(def, 1), 'home', { driftwood: 100 });
    world = act(world, onHome({ type: 'build', building: 'well', x: 0, y: 0 }));
    world = act(world, onHome({ type: 'build', building: 'collector', x: 1, y: 0 }));
    world = act(world, onHome({ type: 'build', building: 'collector', x: 0, y: 1 }));
    const view = deriveWorld(def, world).islands.home!;
    expect(view.tiers[0]).toMatchObject({ supply: 4, demand: 6, restStaffing: 0.5 });
    // Water is something people need: the Well runs flat out. The Collectors share the other two workers.
    expect(view.output[1]).toBeCloseTo(60);
    expect(view.output[2]).toBeCloseTo(30);
    expect(view.output[3]).toBeCloseTo(30);
    expect(view.bottleneck).toContain('Food and water come first, so everything else runs at 50%');
  });
});

describe('needs that come with numbers', () => {
  it('begin only once that many of the tier live on the island', () => {
    const tiers = def.defs.rules.tiers.map((t, i) =>
      i === 0 ? { ...t, needs: [...t.needs, { good: 'ore', perMinute: 6, from: 6 }] } : t
    );
    const picky: WorldDef = { ...def, defs: { ...def.defs, rules: { ...def.defs.rules, tiers } } };
    let world = stock(createWorld(picky, 1), 'home', { driftwood: 100, water: 100 });
    const go = (action: WorldAction) => {
      const result = applyWorldAction(picky, world, action);
      if (!result.ok) throw new Error(result.error);
      world = result.world;
    };
    go(onHome({ type: 'build', building: 'dwelling', x: 0, y: 0 }));
    world = advanceWorld(picky, world, 60, { viewing: 'home' });
    // Four Drifters: nobody asks for ore, and they are content without it.
    expect(deriveWorld(picky, world).islands.home!.tiers[0]).toMatchObject({ count: 4, unmet: [] });
    expect(world.islands.home!.satisfaction[0]).toBe(1);
    go(onHome({ type: 'build', building: 'dwelling', x: 1, y: 0 }));
    world = stock(advanceWorld(picky, world, 60), 'home', { water: 100 });
    // Six or more, and they do. (Unwatched, so nobody has left over it yet.)
    expect(deriveWorld(picky, world).islands.home!.tiers[0]!.unmet).toEqual(['ore']);
  });
});

describe('passing ships', () => {
  const trading: WorldDef = { ...def, rules: { ...def.rules, traderIntervalSeconds: 50 } };
  const run = (world: World, action: WorldAction): World => {
    const result = applyWorldAction(trading, world, action);
    if (!result.ok) throw new Error(`${action.type} failed: ${result.error}`);
    return result.world;
  };
  /** Home making driftwood (60 a minute) and water (60 a minute), and nothing else. */
  function making(): World {
    let world = stock(createWorld(trading, 1), 'home', { driftwood: 100 });
    world = run(world, onHome({ type: 'build', building: 'collector', x: 0, y: 0 }));
    return run(world, onHome({ type: 'build', building: 'well', x: 1, y: 0 }));
  }

  it('turn up on a timer, ask for something you make, and pay in something else you could make', () => {
    let world = advanceWorld(trading, making(), 49);
    expect(world.traders).toEqual([]);
    world = advanceWorld(trading, world, 1);
    expect(world.traders).toHaveLength(1);
    const trader = world.traders[0]!;
    expect(['driftwood', 'water']).toContain(trader.good);
    // About a minute of production: 60, give or take a quarter.
    expect(trader.amount).toBeGreaterThanOrEqual(45);
    expect(trader.amount).toBeLessThanOrEqual(75);
    const [paid] = Object.keys(trader.pays);
    expect(['driftwood', 'water']).toContain(paid);
    expect(paid).not.toBe(trader.good);
    // Never ore: home has no vein, so a trader is no way round finding one.
    expect(trader.pays.ore).toBeUndefined();
    // Worth half as much again as what it takes (driftwood is worth 1, water 2).
    const worth = (bag: Record<string, number>) => (bag.driftwood ?? 0) + (bag.water ?? 0) * 2;
    expect(worth(trader.pays as Record<string, number>) / worth({ [trader.good]: trader.amount })).toBeCloseTo(1.5, 1);
    expect(trader.leavesAt).toBe(150);
  });

  it('take part deliveries from home and pay when the order is filled', () => {
    let world = advanceWorld(trading, making(), 50);
    const trader = world.traders[0]!;
    const [paid] = Object.keys(trader.pays) as [string];
    world = stock(world, 'home', { [trader.good]: 20, [paid]: 0 });
    world = run(world, { type: 'supply', traderId: trader.id });
    expect(world.traders[0]).toMatchObject({ delivered: 20 });
    expect(world.islands.home!.goods[trader.good]).toBe(0);
    expect(errorOf(world, { type: 'supply', traderId: trader.id })).toBe('nothing-to-deliver');
    world = stock(world, 'home', { [trader.good]: 500, [paid]: 0 });
    world = run(world, { type: 'supply', traderId: trader.id });
    expect(world.traders).toEqual([]);
    expect(world.islands.home!.goods[trader.good]).toBe(500 - (trader.amount - 20));
    expect(world.islands.home!.goods[paid]).toBe(trader.pays[paid]);
    expect(world.tradersServed).toBe(1);
    expect(world.lastDeal).toMatchObject({ pays: trader.pays });
    expect(errorOf(world, { type: 'supply', traderId: trader.id })).toBe('no-such-trader');
  });

  it('wait a while, then move on, and no more than two wait at once', () => {
    let world = advanceWorld(trading, making(), 100);
    expect(world.traders.map(t => t.id)).toEqual([1, 2]);
    world = advanceWorld(trading, world, 49);
    expect(world.traders.map(t => t.id)).toEqual([1, 2]);
    // The first leaves at 150, which makes room for a third at the same moment.
    world = advanceWorld(trading, world, 1);
    expect(world.traders.map(t => t.id)).toEqual([2, 3]);
    world = run(world, { type: 'dismiss', traderId: 2 });
    expect(world.traders.map(t => t.id)).toEqual([3]);
  });

  it('are the same however time is sliced, and a save from before them picks them up', () => {
    const start = making();
    const whole = advanceWorld(trading, start, 400);
    let stepped = start;
    for (let i = 0; i < 400; i++) stepped = advanceWorld(trading, stepped, 1);
    expect(stepped).toEqual(whole);

    const { traders: _t, nextTraderAt: _n, nextTraderId: _i, tradersServed: _s, traderRng: _r, lastTraderAt: _a, lastDeal: _d, ...old } = start;
    const revived = advanceWorld(trading, old as World, 60);
    expect(revived.traders).toHaveLength(1);
  });
});
