import { applyAction } from './actions';
import { createRun } from './run';
import { advance } from './step';
import type { Ctx, LoggedAction, Run } from './types';

/**
 * Rebuild a run from its seed and action log.
 *
 * This is what lets a server check an Expedition score, and what makes a bug
 * report reproducible. Each logged action records how much open-app time had
 * passed, so Drift Crate timing is reproduced exactly. Within a gap between two
 * actions the open-app seconds are replayed first; the one thing that can
 * therefore differ from the original is settlers leaving, which depends on
 * exactly which seconds were in the foreground.
 *
 * @throws if a logged action is rejected: the log does not belong to these rules.
 */
export function replay(
  ctx: Ctx,
  seed: number,
  log: readonly LoggedAction[],
  endTime: number,
  endForegroundTime = 0
): Run {
  let run = createRun(ctx, seed);
  const moveTo = (t: number, f: number) => {
    const foreground = Math.max(0, Math.min(f - run.foregroundTime, t - run.time));
    run = advance(ctx, run, foreground, { foreground: true });
    run = advance(ctx, run, t - run.time);
  };
  for (const entry of log) {
    if (entry.t < run.time) throw new Error(`log out of order at t=${entry.t}`);
    moveTo(entry.t, entry.f);
    const result = applyAction(ctx, run, entry.action);
    if (!result.ok) throw new Error(`replay rejected ${entry.action.type} at t=${entry.t}: ${result.error}`);
    run = result.run;
  }
  moveTo(endTime, endForegroundTime);
  return run;
}
