import { describe, expect, it } from 'vitest';
import {
  advance,
  advanceWorld,
  applyAction,
  applyWorldAction,
  createRun,
  createWorld,
  derive,
  deriveWorld,
  stationsOf,
  upkeepOf,
  placeError,
  isEdgeTile,
  islandCtx,
  islandsFound,
  tierFound,
  type Building,
  type Ctx,
  type Run,
} from '@skybound/sim';
import { starts, world as def } from './index';

const ctx: Ctx = { defs: def.defs, island: def.home };
const rich = (run: Run): Run => {
  const goods: Record<string, number> = {};
  for (const g of def.defs.goods) goods[g.id] = 100;
  return { ...run, goods };
};
const build = (run: Run, building: string, x: number, y: number): Run => {
  const result = applyAction(ctx, rich(run), { type: 'build', building, x, y });
  if (!result.ok) throw new Error(result.error);
  return result.run;
};

describe("a workplace's three jobs", () => {
  const start = createRun(ctx, 1);
  const net = start.buildings.find(b => b.type === 'driftNet')!;

  it('all go at full pace when nothing is in the way', () => {
    expect(derive(ctx, { ...start, goods: {} }).work[net.id]).toEqual({ intake: 1, staffed: 1, room: 1 });
  });

  it('sending out stops when storage is full', () => {
    const view = derive(ctx, { ...start, goods: { driftwood: 1e9 } });
    expect(view.work[net.id]).toMatchObject({ staffed: 1, room: 0 });
    expect(view.stalled[net.id]).toBe('storage-full');
  });

  it('bringing in stops when there is nothing to take', () => {
    const built = build(start, 'condenser', net.x + 1, net.y);
    const condenser = built.buildings.find(b => b.type === 'condenser')!;
    // With the net switched off and nothing in store, there is no driftwood for it.
    const dry = { ...built, goods: {}, buildings: built.buildings.map(b => (b.id === net.id ? { ...b, paused: true } : b)) };
    const view = derive(ctx, dry);
    expect(view.work[condenser.id]).toMatchObject({ intake: 0, staffed: 1 });
    expect(view.stalled[condenser.id]).toBe('no-input');
    expect(derive(ctx, rich(built)).work[condenser.id]).toMatchObject({ intake: 1, staffed: 1, room: 1 });
  });

  it('says nothing for a building that is switched off', () => {
    const off = applyAction(ctx, start, { type: 'setPaused', id: net.id, paused: true });
    if (!off.ok) throw new Error(off.error);
    expect(derive(ctx, off.run).work[net.id]).toBeUndefined();
  });
});

describe('the stations inside a workplace', () => {
  const st = def.defs.rules.stations!;
  const start = createRun(ctx, 1);
  const net = start.buildings.find(b => b.type === 'driftNet')!;
  const withNet = (change: Partial<Building>): Run => ({
    ...start,
    goods: {},
    buildings: start.buildings.map(b => (b.id === net.id ? { ...b, ...change } : b)),
  });
  const made = (run: Run) => derive(ctx, run).output[net.id]!;

  it('an even crew at new stations changes nothing', () => {
    expect(stationsOf(ctx, net, 0)).toMatchObject({ crew: [4, 4, 4], levels: [0, 0, 0], pipe: 1, broken: -1, findReady: false });
  });

  it('more of the crew carrying wins back part of what distance costs', () => {
    expect(stationsOf(ctx, net, 0.5)!.pipe).toBeCloseTo(0.5);
    expect(stationsOf(ctx, { ...net, crew: [6, 3, 3] }, 0.5)!.pipe).toBeCloseTo(0.75);
    // With nothing far to carry, the same crew only leaves the other two jobs short.
    expect(stationsOf(ctx, { ...net, crew: [6, 3, 3] }, 0)!.pipe).toBeCloseTo(0.75);
  });

  it('the crew can be shared out, but only all of it and with someone on every job', () => {
    const moved = applyAction(ctx, start, { type: 'setCrew', id: net.id, crew: [2, 6, 4] });
    expect(moved.ok && moved.run.buildings.find(b => b.id === net.id)!.crew).toEqual([2, 6, 4]);
    expect(applyAction(ctx, start, { type: 'setCrew', id: net.id, crew: [0, 8, 4] })).toEqual({ ok: false, error: 'bad-crew' });
    expect(applyAction(ctx, start, { type: 'setCrew', id: net.id, crew: [4, 4, 5] })).toEqual({ ok: false, error: 'bad-crew' });
  });

  it('practised stations make more', () => {
    const first = st.levelSeconds[0]!;
    expect(made(withNet({ worked: [first, first, first] }))).toBeCloseTo(made(withNet({})) * (1 + st.levelBonus));
    // One practised station alone does not: the slowest sets the pace.
    expect(made(withNet({ worked: [first, 0, 0] }))).toBeCloseTo(made(withNet({})));
  });

  it('work is practice, and wear only builds while the player is there', () => {
    const here = advance(ctx, withNet({}), 60, { foreground: true }).buildings.find(b => b.id === net.id)!;
    expect(here).toMatchObject({ worked: [60, 60, 60], wear: 60, found: 60 });
    const away = advance(ctx, withNet({}), 60).buildings.find(b => b.id === net.id)!;
    expect(away).toMatchObject({ worked: [60, 60, 60], found: 60 });
    expect(away.wear).toBeUndefined();
  });

  it('something broken halves the pace until it is mended, by a tap or by waiting', () => {
    const broken = withNet({ wear: st.wearSeconds });
    expect(derive(ctx, broken).stations[net.id]).toMatchObject({ broken: (net.id + net.level) % 3, pipe: 1 - st.wearLoss });
    const tapped = applyAction(ctx, broken, { type: 'mend', id: net.id });
    expect(tapped.ok && tapped.run.buildings.find(b => b.id === net.id)!.wear).toBeUndefined();
    expect(advance(ctx, broken, st.mendSeconds).buildings.find(b => b.id === net.id)!.wear).toBeUndefined();
    expect(applyAction(ctx, start, { type: 'mend', id: net.id })).toEqual({ ok: false, error: 'not-broken' });
  });

  it('a find is worth some minutes of output and can be taken once', () => {
    expect(applyAction(ctx, start, { type: 'collectFind', id: net.id })).toEqual({ ok: false, error: 'nothing-found' });
    const ready = withNet({ found: st.findSeconds });
    expect(derive(ctx, ready).stations[net.id]!.findReady).toBe(true);
    const taken = applyAction(ctx, ready, { type: 'collectFind', id: net.id });
    if (!taken.ok) throw new Error(taken.error);
    expect(taken.run.goods.driftwood).toBe(90 * st.findMinutes);
    expect(taken.run.buildings.find(b => b.id === net.id)!.found).toBeUndefined();
  });
});

describe('coin', () => {
  const start = createRun(ctx, 1);
  const fed = (run: Run, drifters: number): Run => ({ ...run, goods: { water: 1000, berries: 1000 }, citizens: [drifters, 0, 0] });
  const upkeep = start.buildings.reduce((sum, b) => sum + upkeepOf(ctx, b), 0);
  // What one Drifter pays a minute.
  const each = def.defs.rules.tiers[0]!.tax!;

  it('people who have what they need pay tax, less what the buildings cost to keep', () => {
    const view = derive(ctx, fed(start, 20));
    expect(view.coin).toMatchObject({ id: 'coin', upkeep });
    expect(view.coin!.tax).toBeCloseTo(20 * each);
    expect(view.coin!.net).toBeCloseTo(20 * each - upkeep);
    // One second's worth: with no Roost for them these twenty will not stay long.
    expect(advance(ctx, fed(start, 20), 1).goods.coin).toBeCloseTo((20 * each - upkeep) / 60);
  });

  it('upkeep can eat all the tax but never takes from the purse', () => {
    const poor = { ...fed(start, 0), goods: { water: 1000, berries: 1000, coin: 50 } };
    expect(derive(ctx, poor).coin).toMatchObject({ tax: 0, net: 0 });
    expect(advance(ctx, poor, 600).goods.coin).toBe(50);
  });

  it('people going without pay less', () => {
    const hungry = { ...fed(start, 20), goods: { water: 1000 } };
    expect(derive(ctx, hungry).coin!.tax).toBeCloseTo(10 * each);
  });

  it('is held in a purse that grows with the people there is room for, and tax stops when it is full', () => {
    const purse = def.defs.rules.coin!.purse!;
    expect(derive(ctx, start).caps.coin).toBe(purse.base);
    const full = { ...fed(start, 20), goods: { water: 1000, berries: 1000, coin: purse.base } };
    expect(advance(ctx, full, 60).goods.coin).toBe(purse.base);
    // What is over the limit already (a reward, a find) is kept.
    const over = { ...fed(start, 20), goods: { water: 1000, berries: 1000, coin: purse.base + 500 } };
    expect(advance(ctx, over, 60).goods.coin).toBe(purse.base + 500);
    // Higher ranks let it hold far more.
    expect(purse.perHead[1]!).toBeGreaterThanOrEqual(purse.perHead[0]! * 5);
    expect(purse.perHead[2]!).toBeGreaterThanOrEqual(purse.perHead[1]! * 3);
  });

  it('cannot hurry a crew: only a Drift Crate given to them does', () => {
    const tile = derive(ctx, start).frontier.find(f => f.affordable)!;
    const begun = applyAction(ctx, start, { type: 'startClear', x: tile.x, y: tile.y });
    if (!begun.ok) throw new Error(begun.error);
    const crew = begun.run.crews.findIndex(c => c !== null);
    const before = begun.run.crews[crew]!;
    expect(applyAction(ctx, begun.run, { type: 'openCrate', crew })).toEqual({ ok: false, error: 'no-crate' });
    const withCrate = { ...begun.run, goods: { ...begun.run.goods, coin: 10000 }, crate: { timer: 0, ready: true } };
    const given = applyAction(ctx, withCrate, { type: 'openCrate', crew });
    if (!given.ok) throw new Error(given.error);
    // It costs nothing, takes time off, and never finishes the clear by itself.
    expect(given.run.goods).toEqual(withCrate.goods);
    const after = given.run.crews[crew]!;
    expect(after.remaining).toBeLessThan(before.remaining);
    expect(after.remaining).toBeGreaterThanOrEqual(1);
    expect(given.run.crate.ready).toBe(false);
    // A crew with nothing to clear has no use for one.
    const idle = { ...withCrate, crews: withCrate.crews.map(() => null) };
    expect(applyAction(ctx, idle, { type: 'openCrate', crew })).toEqual({ ok: false, error: 'crew-idle' });
  });

  it('is one purse for the world: kept at home, spent anywhere', () => {
    const w = createWorld(def, 1);
    const home = def.home.id;
    // A second island, standing in for an outpost, with coin of its own to begin with.
    const two = { ...w, islands: { ...w.islands, [home]: { ...w.islands[home]!, goods: { ...w.islands[home]!.goods, coin: 70 } } } };
    expect(deriveWorld(def, two).islands[home]!.coin!.have).toBe(70);
    const later = advanceWorld(def, two, 10);
    expect(later.islands[home]!.goods.coin).toBeGreaterThanOrEqual(70);
    expect(applyWorldAction(def, later, { type: 'island', islandId: home, action: { type: 'openCrate' } }).ok).toBe(false);
  });
});

describe('seasons', () => {
  const rules = def.rules.seasons!;
  const home = def.home.id;
  const start = createWorld(def, 1);
  const season = (w: typeof start, id = home) => deriveWorld(def, w).seasons!.islands[id]!.season.id;

  it('begin in spring at home, and every part of the sky is in a different one', () => {
    const view = deriveWorld(def, start).seasons!;
    expect(season(start)).toBe('spring');
    expect(new Set(view.regions.map(r => r.season.id)).size).toBe(def.sectors.length);
    expect(view.turnsIn).toBe(rules.seconds);
  });

  it('turn on their own', () => {
    expect(season(advanceWorld(def, start, rules.seconds))).toBe('summer');
    expect(season(advanceWorld(def, start, rules.seconds * rules.list.length))).toBe('spring');
  });

  it('change what is made by a quarter', () => {
    const net = start.islands[home]!.buildings.find(b => b.type === 'driftNet')!;
    const made = (w: typeof start) => deriveWorld(def, w).islands[home]!.output[net.id]!;
    const empty = (w: typeof start) => ({ ...w, islands: { ...w.islands, [home]: { ...w.islands[home]!, goods: {} } } });
    const spring = made(empty(start));
    // Two seasons on it is autumn, when the gales bring more driftwood; one more and it is winter.
    expect(made(empty({ ...start, time: rules.seconds * 2 }))).toBeCloseTo(spring * 1.25);
    expect(made(empty({ ...start, time: rules.seconds * 3 }))).toBeCloseTo(spring * 0.75);
  });

  it('home can be sailed to another part of the sky, for a price and after a while', () => {
    expect(applyWorldAction(def, start, { type: 'voyage', sector: def.sectors[0]! })).toEqual({ ok: false, error: 'already-there' });
    expect(applyWorldAction(def, start, { type: 'voyage', sector: def.sectors[2]! })).toEqual({ ok: false, error: 'cannot-afford' });
    const rich = { ...start, islands: { ...start.islands, [home]: { ...start.islands[home]!, goods: { coin: 5000, driftwood: 5000, cloth: 500, tools: 500 } } } };
    const sailed = applyWorldAction(def, rich, { type: 'voyage', sector: def.sectors[2]! });
    if (!sailed.ok) throw new Error(sailed.error);
    expect(sailed.world.islands[home]!.goods.coin).toBe(5000 - rules.voyageCost.coin!);
    expect(applyWorldAction(def, sailed.world, { type: 'voyage', sector: def.sectors[1]! })).toEqual({ ok: false, error: 'under-way' });
    // Until it arrives it keeps the season of where it was; then it has the season of where it is.
    expect(season(advanceWorld(def, sailed.world, rules.voyageSeconds - 1))).toBe('spring');
    const there = advanceWorld(def, sailed.world, rules.voyageSeconds);
    expect(there.homeSector).toBe(def.sectors[2]);
    expect(season(there)).toBe('autumn');

    const fitted = applyWorldAction(def, rich, { type: 'upgradeSails' });
    if (!fitted.ok) throw new Error(fitted.error);
    expect(deriveWorld(def, fitted.world).seasons!.voyageSeconds).toBe(Math.ceil(rules.voyageSeconds * rules.sails[0]!.time));
  });
});

describe('upkeep', () => {
  it('rises steeply with the level of a building, so a developed island needs better-paying people', () => {
    const net = createRun(ctx, 1).buildings.find(b => b.type === 'driftNet')!;
    const power = def.defs.rules.coin!.upkeepPower ?? 2;
    expect(power).toBeGreaterThanOrEqual(2);
    expect(upkeepOf(ctx, { ...net, level: 2 })).toBeCloseTo(upkeepOf(ctx, net) * 2 ** power);
    expect(upkeepOf(ctx, { ...net, level: 4 })).toBeCloseTo(upkeepOf(ctx, net) * 4 ** power);
    expect(upkeepOf(ctx, { ...net, paused: true })).toBe(0);
  });

  it('each rank of people pays several times what the one below does', () => {
    const tiers = def.defs.rules.tiers;
    expect(tiers[1]!.tax!).toBeGreaterThanOrEqual(tiers[0]!.tax! * 4);
    expect(tiers[2]!.tax!).toBeGreaterThanOrEqual(tiers[1]!.tax! * 3);
  });
});

describe('finding the sky', () => {
  const start = createWorld(def, 1);
  const home = def.home.id;
  const other = def.sky.map(s => s.island.id);

  it('counts home, every island held and every island sighted', () => {
    expect(islandsFound(start)).toBe(1);
    expect(islandsFound({ ...start, sighted: [other[0]!, other[1]!] })).toBe(3);
  });

  it('holds back each rank of people until enough has been found', () => {
    expect(tierFound(def, start)).toBe(0);
    expect(islandCtx(def, start, home, start.islands[home])!.island.maxTier).toBe(0);
    const one = { ...start, sighted: [other[0]!] };
    expect(tierFound(def, one)).toBe(1);
    const three = { ...start, sighted: [other[0]!, other[1]!, other[2]!] };
    expect(tierFound(def, three)).toBe(2);
    expect(deriveWorld(def, start).discovery).toMatchObject({ found: 1 });
    expect(deriveWorld(def, start).discovery.tiers.map(t => t.open)).toEqual([true, false, false]);
  });

  it('refuses to promote a Roost before then, and allows it after', () => {
    const rich = (w: typeof start) => {
      const goods: Record<string, number> = {};
      for (const g of def.defs.goods) goods[g.id] = 5000;
      return { ...w, islands: { ...w.islands, [home]: { ...w.islands[home]!, goods, citizens: [4, 0, 0], satisfaction: [1, 1, 1] } } };
    };
    const built = applyWorldAction(def, rich(start), { type: 'island', islandId: home, action: { type: 'build', building: 'dwelling', x: 0, y: 5 } });
    if (!built.ok) throw new Error(built.error);
    const roost = built.world.islands[home]!.buildings.find(b => b.type === 'dwelling')!;
    const promote = { type: 'island' as const, islandId: home, action: { type: 'promote' as const, id: roost.id } };
    expect(applyWorldAction(def, rich(built.world), promote)).toEqual({ ok: false, error: 'max-tier' });
    const found = { ...rich(built.world), sighted: [other[0]!] };
    expect(applyWorldAction(def, found, promote).ok).toBe(true);
  });
});

describe('working over the side', () => {
  const start = createRun(ctx, 1);
  const island = def.home;

  it('a Drift Net and a Skydock stand only at the edge of the island', () => {
    expect(def.defs.buildings.driftNet!.edge).toBe(true);
    expect(def.defs.buildings.dock!.edge).toBe(true);
    // Open ground at the edge takes a net; open ground inland does not, though a Roost may stand there.
    const open = start.tiles
      .map((t, i) => ({ t, x: i % start.gridSize, y: Math.floor(i / start.gridSize) }))
      .filter(({ t, x, y }) => !t.gap && t.blocker === null && !(x === island.keel.x && y === island.keel.y) && !start.buildings.some(b => b.x === x && b.y === y));
    const coast = open.find(({ x, y }) => isEdgeTile(start, x, y))!;
    const inland = open.find(({ x, y }) => !isEdgeTile(start, x, y))!;
    expect(placeError(ctx, start, 'driftNet', coast.x, coast.y)).toBeNull();
    expect(placeError(ctx, start, 'driftNet', inland.x, inland.y)).toBe('needs-edge');
    expect(placeError(ctx, start, 'dwelling', inland.x, inland.y)).toBeNull();
  });

  it('counts open sky inside the grid as an edge, so every bay in an outline is coast', () => {
    const gap = start.tiles.findIndex(t => t.gap);
    expect(gap).toBeGreaterThanOrEqual(0);
    const gx = gap % start.gridSize;
    const gy = Math.floor(gap / start.gridSize);
    expect(isEdgeTile(start, gx, gy)).toBe(false);
    const beside = [[gx + 1, gy], [gx - 1, gy], [gx, gy + 1], [gx, gy - 1]].filter(([x, y]) => x! >= 0 && y! >= 0 && x! < start.gridSize && y! < start.gridSize && !start.tiles[y! * start.gridSize + x!]!.gap);
    for (const [x, y] of beside) expect(isEdgeTile(start, x!, y!)).toBe(true);
  });

  it('every place to begin has its first Drift Net, and any Skydock, at the edge', () => {
    for (const s of starts) {
      const run = createRun({ defs: s.world.defs, island: s.world.home }, 1);
      for (const b of run.buildings) {
        if (s.world.defs.buildings[b.type]?.edge) expect(placeError({ defs: s.world.defs, island: s.world.home }, run, b.type, b.x, b.y, b.id), `${s.id} ${b.type}`).toBeNull();
      }
    }
  });
});
