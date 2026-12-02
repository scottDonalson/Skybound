import { describe, expect, it } from 'vitest';
import {
  advanceSprint,
  applySprintAction,
  createSprint,
  deriveSprint,
  sprintDefs,
  type Sprint,
  type SprintAction,
  type SprintTemplate,
} from '@skybound/sim';
import { defs, sprints, validateDefs, validateIsland } from './index';

const gale = sprints.find(s => s.id === 'gale-season')!;

function act(template: SprintTemplate, sprint: Sprint, action: SprintAction): Sprint {
  const result = applySprintAction(defs, template, sprint, action);
  if (!result.ok) throw new Error(`${action.type} failed: ${result.error}`);
  return result.sprint;
}
const errorOf = (template: SprintTemplate, sprint: Sprint, action: SprintAction) => {
  const result = applySprintAction(defs, template, sprint, action);
  return result.ok ? null : result.error;
};
const stock = (sprint: Sprint, goods: Record<string, number>): Sprint => ({
  ...sprint,
  run: { ...sprint.run, goods: { ...sprint.run.goods, ...goods } },
});

describe('sprint templates', () => {
  it('are sound, each with its own island, twist and rising track', () => {
    expect(sprints.length).toBeGreaterThanOrEqual(3);
    expect(new Set(sprints.map(s => s.id)).size).toBe(sprints.length);
    for (const template of sprints) {
      const twisted = sprintDefs(defs, template);
      expect(validateDefs(twisted)).toEqual([]);
      expect(validateIsland(twisted, template.island)).toEqual([]);
      for (const id in template.output) expect(defs.buildings[id]?.produces).toBeDefined();
      for (const good in template.weights) expect(defs.goods.some(g => g.id === good)).toBe(true);
      const scores = template.track.map(step => step.score);
      expect(scores).toEqual([...scores].sort((a, b) => a - b));
      expect(new Set(scores).size).toBe(scores.length);
      // Rewards never include metal or anything else home cannot make.
      for (const step of template.track) {
        for (const good in step.goods ?? {}) expect(['driftwood', 'water', 'berries']).toContain(good);
      }
      // The ship is moored beside the landing area: reachable from the first second.
      expect(deriveSprint(defs, template, createSprint(defs, template, 1)).island.keel.reachable).toBe(true);
    }
  });

  it('apply their twist to the rules without touching the real ones', () => {
    expect(sprintDefs(defs, gale).buildings.driftNet!.produces!.perMinute).toBe(defs.buildings.driftNet!.produces!.perMinute * 2);
    expect(sprintDefs(defs, gale).buildings.condenser).toBe(defs.buildings.condenser);
    expect(sprintDefs(defs, gale)).toBe(sprintDefs(defs, gale));
    const sprint = advanceSprint(defs, gale, createSprint(defs, gale, 1), 60, true);
    // One starting Drift Net at twice 90 a minute, on top of the 80 it began with.
    expect(Math.round(sprint.run.goods.driftwood!)).toBe(260);
  });
});

describe('a sprint', () => {
  it('scores what is loaded, takes it away, and can take part of it', () => {
    let sprint = stock(createSprint(defs, gale, 1), { berries: 100, driftwood: 50 });
    expect(errorOf(gale, sprint, { type: 'load', good: 'driftwood' })).toBe('not-wanted');
    sprint = act(gale, sprint, { type: 'load', good: 'berries', amount: 40 });
    expect(sprint.run.goods.berries).toBe(60);
    expect(sprint.score).toBe(40 * gale.weights.berries!);
    sprint = act(gale, sprint, { type: 'load', good: 'berries' });
    expect(sprint.run.goods.berries).toBe(0);
    expect(sprint.loaded).toEqual({ berries: 100 });
    expect(sprint.score).toBe(100 * gale.weights.berries!);
    expect(errorOf(gale, sprint, { type: 'load', good: 'berries' })).toBe('nothing-to-load');
  });

  it('pays each step of the track once, and only when the score has reached it', () => {
    let sprint = createSprint(defs, gale, 1);
    expect(errorOf(gale, sprint, { type: 'claim', step: 0 })).toBe('not-reached');
    expect(errorOf(gale, sprint, { type: 'claim', step: 99 })).toBe('no-such-step');
    const first = gale.track[0]!;
    sprint = act(gale, stock(sprint, { berries: Math.ceil(first.score / gale.weights.berries!) }), { type: 'load', good: 'berries' });
    const result = applySprintAction(defs, gale, sprint, { type: 'claim', step: 0 });
    expect(result.ok && result.reward).toEqual(first);
    sprint = act(gale, sprint, { type: 'claim', step: 0 });
    expect(errorOf(gale, sprint, { type: 'claim', step: 0 })).toBe('already-claimed');
    const view = deriveSprint(defs, gale, sprint);
    expect(view.track[0]).toMatchObject({ reached: true, claimed: true });
    expect(view.next).toEqual(gale.track[1]);
  });

  it('is played with the ordinary island rules', () => {
    let sprint = createSprint(defs, gale, 1);
    sprint = act(gale, stock(sprint, { driftwood: 200, water: 50 }), { type: 'island', action: { type: 'build', building: 'dwelling', x: 3, y: 5 } });
    expect(sprint.run.buildings).toHaveLength(2);
    expect(errorOf(gale, sprint, { type: 'island', action: { type: 'build', building: 'dock', x: 4, y: 5 } })).toBe('not-buildable-here');
  });
});
