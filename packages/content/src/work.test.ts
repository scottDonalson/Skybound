import { describe, expect, it } from 'vitest';
import { advance, applyAction, createRun, derive, stationsOf, type Building, type Ctx, type Run } from '@skybound/sim';
import { world as def } from './index';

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
