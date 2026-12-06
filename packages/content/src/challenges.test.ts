import { describe, expect, it } from 'vitest';
import { applyWorldAction, challengeProgress, createWorld, deriveWorld, type World, type WorldAction } from '@skybound/sim';
import { world as def } from './index';

const home = def.home.id;
const stocked = (w: World): World => {
  const goods: Record<string, number> = {};
  for (const g of def.defs.goods) goods[g.id] = 500;
  return { ...w, islands: { ...w.islands, [home]: { ...w.islands[home]!, goods } } };
};
const act = (w: World, action: WorldAction): World => {
  const result = applyWorldAction(def, w, action);
  if (!result.ok) throw new Error(result.error);
  return result.world;
};
const build = (w: World, building: string, x: number, y: number) =>
  act(stocked(w), { type: 'island', islandId: home, action: { type: 'build', building, x, y } });

describe('opening challenges', () => {
  const list = def.challenges!;

  it('starts with the first one set and not done', () => {
    const view = deriveWorld(def, createWorld(def, 1));
    expect(view.challenge).toMatchObject({ id: list[0]!.id, have: 0, want: 1, done: false, index: 0, total: list.length });
  });

  it('cannot be claimed before it is done', () => {
    expect(applyWorldAction(def, createWorld(def, 1), { type: 'claimChallenge' })).toEqual({ ok: false, error: 'not-reached' });
  });

  it('pays its reward to home and sets the next', () => {
    let w = build(createWorld(def, 1), 'dwelling', 0, 5);
    expect(deriveWorld(def, w).challenge).toMatchObject({ id: 'first-roost', done: true });
    const before = w.islands[home]!.goods.driftwood ?? 0;
    w = act(w, { type: 'claimChallenge' });
    expect(w.islands[home]!.goods.driftwood).toBe(before + (list[0]!.reward.driftwood ?? 0));
    expect(deriveWorld(def, w).challenge).toMatchObject({ id: list[1]!.id, index: 1 });
    // The same one cannot be taken twice: the next is not done yet.
    expect(applyWorldAction(def, w, { type: 'claimChallenge' })).toEqual({ ok: false, error: 'not-reached' });
  });

  it('counts buildings bought, so merging two does not undo a challenge', () => {
    let w = build(createWorld(def, 1), 'dwelling', 0, 5);
    w = build(w, 'dwelling', 1, 6);
    w = build(w, 'dwelling', 0, 7);
    const goal = { kind: 'build', building: 'dwelling', count: 3 } as const;
    expect(challengeProgress(def, w, goal).have).toBe(3);
    const [a, b] = w.islands[home]!.buildings.filter(x => x.type === 'dwelling');
    w = act(stocked(w), { type: 'island', islandId: home, action: { type: 'merge', sourceId: a!.id, targetId: b!.id } });
    expect(challengeProgress(def, w, goal).have).toBe(3);
    expect(challengeProgress(def, w, { kind: 'level', level: 2 })).toEqual({ have: 2, want: 2 });
  });

  it('ends: with every one claimed there is none set', () => {
    const w: World = { ...createWorld(def, 1), challengesDone: list.length };
    expect(deriveWorld(def, w).challenge).toBeNull();
    expect(applyWorldAction(def, w, { type: 'claimChallenge' })).toEqual({ ok: false, error: 'no-challenge' });
  });

  it('never pays in something home cannot make before it has left', () => {
    // Up to the first landing, a reward in metal would undo the reason to leave.
    const landing = list.findIndex(c => c.goal.kind === 'islands');
    for (const c of list.slice(0, landing + 1)) {
      for (const good of Object.keys(c.reward)) expect(['coin', 'driftwood', 'water', 'berries'], c.id).toContain(good);
    }
  });

  it('a save from before challenges starts at the first', () => {
    const { challengesDone: _none, ...old } = createWorld(def, 1);
    expect(deriveWorld(def, old as World).challenge?.index).toBe(0);
  });
});
