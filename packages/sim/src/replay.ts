import { applyAction } from './actions';
import { createRun } from './run';
import { advance } from './step';
import type { Ctx, LoggedAction, Run } from './types';

/**
 * Rebuild a run from its seed and action log.
 *
 * This is what lets a server check an Expedition score, and what makes a bug
 * report reproducible. It assumes background time between actions, which is
 * exact for everything except settlers leaving.
 *
 * @throws if a logged action is rejected: the log does not belong to these rules.
 */
export function replay(ctx: Ctx, seed: number, log: readonly LoggedAction[], endTime: number): Run {
  let run = createRun(ctx, seed);
  for (const entry of log) {
    if (entry.t < run.time) throw new Error(`log out of order at t=${entry.t}`);
    run = advance(ctx, run, entry.t - run.time);
    const result = applyAction(ctx, run, entry.action);
    if (!result.ok) throw new Error(`replay rejected ${entry.action.type} at t=${entry.t}: ${result.error}`);
    run = result.run;
  }
  return advance(ctx, run, endTime - run.time);
}
