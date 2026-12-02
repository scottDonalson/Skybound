/**
 * How long does offline catch-up take? `npx tsx src/perf.ts`
 *
 * Plays each island to its midpoint with the Balanced bot, then times an
 * eight-hour and a seventy-two-hour advance from there.
 */

import { ctxFor, islands } from '@skybound/content';
import { advance, applyAction, createRun, derive } from '@skybound/sim';
import { POLICIES, decideForTrace } from './bots';

const policy = POLICIES.find(p => p.name === 'Balanced')!;

for (const island of islands) {
  const ctx = ctxFor(island);
  let run = createRun(ctx, 1);
  // Play until the second Keelstone stage, so there is a real economy to simulate.
  while (run.keelRiggedAt === null && run.keelStage < 1 && run.time < 6 * 3600) {
    for (let guard = 0; guard < 50; guard++) {
      const action = decideForTrace(ctx, run, derive(ctx, run), policy);
      if (!action) break;
      const result = applyAction(ctx, run, action);
      if (!result.ok) break;
      run = result.run;
    }
    run = advance(ctx, run, 5, { foreground: true });
  }

  const time = (seconds: number) => {
    const started = performance.now();
    advance(ctx, run, seconds);
    return (performance.now() - started).toFixed(1);
  };
  time(600); // warm up
  console.log(
    `${island.name.padEnd(14)} ${String(run.buildings.length).padStart(2)} buildings   8h: ${time(8 * 3600).padStart(6)} ms   72h: ${time(72 * 3600).padStart(6)} ms`
  );
}
