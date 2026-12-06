/**
 * Sprints: a timed run on an island of its own, beside the world.
 *
 * Everyone starts from nothing. A ship is moored at the island and takes
 * deliveries without limit; what is loaded scores by its weight and is gone.
 * So every hour asks the same question: build with it, or ship it? When the
 * clock runs out the score stands, and a track of score thresholds pays out
 * into the real world.
 *
 * A template is data: an island, a twist on the rules, what scores, and the
 * track. This file knows nothing about clocks: the caller says how much time
 * has passed and stops when the event is over.
 */

import { applyAction } from './actions';
import { derive, type View } from './derive';
import { EPSILON } from './rules';
import { createRun } from './run';
import { advance } from './step';
import type { Action, ActionError, Ctx, GameDefs, Goods, IslandDef, Run } from './types';

export interface SprintStep {
  /** Score at which this step is reached. */
  score: number;
  /** What it pays into the world: Renown, and goods landed at home. */
  renown?: number;
  goods?: Goods;
}

export interface SprintTemplate {
  id: string;
  name: string;
  /** One or two sentences on what is different this time. */
  twist: string;
  island: IslandDef;
  /** Output multipliers by building id. The twist, in numbers. */
  output: Readonly<Record<string, number>>;
  /** Score for one unit of each good loaded. Goods not listed cannot be loaded. */
  weights: Goods;
  track: SprintStep[];
  durationSeconds: number;
}

export interface Sprint {
  templateId: string;
  run: Run;
  /** Everything loaded so far, and what it has scored. */
  loaded: Goods;
  score: number;
  /** Indices of track steps whose reward has been taken. */
  claimed: readonly number[];
}

export type SprintAction =
  /** Anything done on the island. */
  | { type: 'island'; action: Action }
  /** Load a good onto the ship: every whole unit, or `amount` of them. It scores, and it is gone. */
  | { type: 'load'; good: string; amount?: number }
  /** Take the reward for a track step the score has reached. */
  | { type: 'claim'; step: number };

export type SprintError = ActionError | 'not-wanted' | 'nothing-to-load' | 'no-such-step' | 'not-reached' | 'already-claimed';

export type SprintResult = { ok: true; sprint: Sprint; reward?: SprintStep } | { ok: false; error: SprintError };

const twisted = new WeakMap<SprintTemplate, { base: GameDefs; defs: GameDefs }>();

/** The game's rules with a template's twist applied. */
export function sprintDefs(defs: GameDefs, template: SprintTemplate): GameDefs {
  const known = twisted.get(template);
  if (known && known.base === defs) return known.defs;
  const money = defs.goods.find(g => g.money)?.id;
  const without = (cost: Goods): Goods => {
    if (money === undefined || cost[money] === undefined) return cost;
    const { [money]: _coin, ...rest } = cost;
    return rest;
  };
  const buildings: Record<string, GameDefs['buildings'][string]> = {};
  for (const id in defs.buildings) {
    const building = defs.buildings[id]!;
    const factor = template.output[id];
    // A Sprint island is a small square with hardly any coast: nothing there has to stand at the edge.
    // And a Sprint is a short race on goods alone: there is no coin in it, so nothing costs any.
    const { edge: _edge, ...unbound } = building;
    const costsCoin = money !== undefined && building.baseCost[money] !== undefined;
    const anywhere = building.edge || costsCoin ? { ...unbound, baseCost: without(building.baseCost) } : building;
    buildings[id] =
      factor !== undefined && anywhere.produces
        ? { ...anywhere, produces: { ...anywhere.produces, perMinute: anywhere.produces.perMinute * factor } }
        : anywhere;
  }
  const { coin: _coin, ...rules } = defs.rules;
  const result: GameDefs = {
    ...defs,
    buildings,
    rules: { ...rules, tiers: defs.rules.tiers.map(t => ({ ...t, promotionCost: without(t.promotionCost) })) },
  };
  twisted.set(template, { base: defs, defs: result });
  return result;
}

export function sprintCtx(defs: GameDefs, template: SprintTemplate): Ctx {
  return { defs: sprintDefs(defs, template), island: template.island };
}

export function createSprint(defs: GameDefs, template: SprintTemplate, seed: number): Sprint {
  return { templateId: template.id, run: createRun(sprintCtx(defs, template), seed), loaded: {}, score: 0, claimed: [] };
}

export function applySprintAction(defs: GameDefs, template: SprintTemplate, sprint: Sprint, action: SprintAction): SprintResult {
  switch (action.type) {
    case 'island': {
      const result = applyAction(sprintCtx(defs, template), sprint.run, action.action);
      return result.ok ? { ok: true, sprint: { ...sprint, run: result.run } } : { ok: false, error: result.error };
    }
    case 'load': {
      const weight = template.weights[action.good] ?? 0;
      if (weight <= 0) return { ok: false, error: 'not-wanted' };
      const have = Math.floor((sprint.run.goods[action.good] ?? 0) + EPSILON);
      const amount = action.amount === undefined ? have : Math.min(have, Math.floor(action.amount));
      if (amount <= 0) return { ok: false, error: 'nothing-to-load' };
      return {
        ok: true,
        sprint: {
          ...sprint,
          run: { ...sprint.run, goods: { ...sprint.run.goods, [action.good]: (sprint.run.goods[action.good] ?? 0) - amount } },
          loaded: { ...sprint.loaded, [action.good]: (sprint.loaded[action.good] ?? 0) + amount },
          score: sprint.score + amount * weight,
        },
      };
    }
    case 'claim': {
      const step = template.track[action.step];
      if (!step) return { ok: false, error: 'no-such-step' };
      if (sprint.claimed.includes(action.step)) return { ok: false, error: 'already-claimed' };
      if (sprint.score < step.score) return { ok: false, error: 'not-reached' };
      return { ok: true, sprint: { ...sprint, claimed: [...sprint.claimed, action.step] }, reward: step };
    }
  }
}

/** Let time pass on the Sprint's island. The caller stops calling once the event is over. */
export function advanceSprint(defs: GameDefs, template: SprintTemplate, sprint: Sprint, seconds: number, foreground: boolean): Sprint {
  if (!(seconds >= 1)) return sprint;
  return { ...sprint, run: advance(sprintCtx(defs, template), sprint.run, seconds, { foreground }) };
}

export interface SprintView {
  island: View;
  score: number;
  /** What could be loaded now, and what it would score. */
  cargo: { good: string; amount: number; weight: number; worth: number }[];
  track: (SprintStep & { index: number; reached: boolean; claimed: boolean })[];
  /** The first step not yet reached, or null once the track is finished. */
  next: SprintStep | null;
}

export function deriveSprint(defs: GameDefs, template: SprintTemplate, sprint: Sprint): SprintView {
  const cargo = Object.keys(template.weights)
    .filter(good => (template.weights[good] ?? 0) > 0)
    .map(good => {
      const amount = Math.floor((sprint.run.goods[good] ?? 0) + EPSILON);
      const weight = template.weights[good] ?? 0;
      return { good, amount, weight, worth: amount * weight };
    });
  const track = template.track.map((step, index) => ({
    ...step,
    index,
    reached: sprint.score >= step.score,
    claimed: sprint.claimed.includes(index),
  }));
  return {
    island: derive(sprintCtx(defs, template), sprint.run),
    score: sprint.score,
    cargo,
    track,
    next: template.track.find(step => sprint.score < step.score) ?? null,
  };
}
