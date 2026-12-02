/**
 * Sprint report: a bot plays each Sprint for its whole length without a break.
 *
 * Run with `npm run balance:sprint`. Its final score is what `par` in
 * packages/content/src/sprints.ts should be near: the track is laid out as
 * shares of par.
 *
 * The bot runs the island with the Balanced island bot, asks it to make what
 * the ship pays for, loads a good whenever storage of it is most of the way
 * full, and loads everything in the last minutes.
 */

import { defs, sprints, validateIsland } from '@skybound/content';
import { advanceSprint, applySprintAction, createSprint, deriveSprint, sprintCtx, sprintDefs, type Sprint } from '@skybound/sim';
import { POLICIES, decideHolding } from './bots';

const policy = POLICIES.find(p => p.merge === 'weigh')!;
const THINK = 5;
const MARKS = [1, 2, 4, 8, 12, 24];

for (const template of sprints) {
  const problems = validateIsland(sprintDefs(defs, template), template.island);
  if (problems.length > 0) {
    console.log(`${template.name}: ${problems.join('; ')}`);
    continue;
  }
  const ctx = sprintCtx(defs, template);
  let sprint: Sprint = createSprint(defs, template, 1);
  const scores: Record<number, number> = {};
  const want: Record<string, number> = {};
  // Always short of what the ship pays for, so the island keeps building toward it.
  for (const good in template.weights) want[good] = 100000;

  for (let time = 0; time < template.durationSeconds; time += THINK) {
    const closing = template.durationSeconds - time <= 300;
    const view = deriveSprint(defs, template, sprint);
    for (const c of view.cargo) {
      const cap = view.island.caps[c.good] ?? 0;
      // Keep what the island itself runs on until the end; ship the rest as storage fills.
      const needed = ctx.defs.rules.tiers.some(t => t.needs.some(n => n.good === c.good));
      const spare = c.amount >= cap * (needed ? 0.5 : 0.7);
      if ((closing || spare) && c.amount > 0) {
        const kept = closing || !needed ? 0 : Math.floor(cap * 0.3);
        const result = applySprintAction(defs, template, sprint, { type: 'load', good: c.good, amount: c.amount - kept });
        if (result.ok) sprint = result.sprint;
      }
    }
    for (let guard = 0; guard < 20; guard++) {
      const action = decideHolding(ctx, sprint.run, policy, {}, want, false);
      if (!action) break;
      const result = applySprintAction(defs, template, sprint, { type: 'island', action });
      if (!result.ok) break;
      sprint = result.sprint;
    }
    sprint = advanceSprint(defs, template, sprint, THINK, true);
    for (const hours of MARKS) if (time + THINK === hours * 3600) scores[hours] = sprint.score;
  }

  const end = deriveSprint(defs, template, sprint);
  console.log(`\n${template.name}`);
  console.log(`  score by hour: ${MARKS.map(h => `${h}h ${Math.round(scores[h] ?? sprint.score)}`).join('   ')}`);
  console.log(`  loaded: ${Object.entries(sprint.loaded).map(([g, n]) => `${g} ${n}`).join(', ')}`);
  console.log(`  people: ${end.island.tiers.map(t => `${t.name} ${t.count}`).join(', ')} | buildings ${sprint.run.buildings.length}`);
  const top = template.track[template.track.length - 1]!.score;
  const reached = end.track.filter(s => s.reached).length;
  console.log(`  track: ${reached} of ${end.track.length} steps (top step ${top}; the bot scored ${Math.round((sprint.score / top) * 100)}% of it)`);
}
