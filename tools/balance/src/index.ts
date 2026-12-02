/**
 * Balance report: every bot plays every island, and the results are checked
 * against the pass conditions in docs/02-strategy-and-balance.md, section 5.
 *
 * Run with `npm run balance`. Bots play continuously, so their times are the
 * floor for an attentive player with the app open the whole time.
 */

import { ctxFor, defs, islands, validateDefs, validateIsland } from '@skybound/content';
import { createRun } from '@skybound/sim';
import { POLICIES, runBot, type BotResult } from './bots';

const LIMIT_SECONDS = 4 * 24 * 60 * 60;

function clock(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return h > 0 ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m ${String(s).padStart(2, '0')}s`;
}

const problems = [...validateDefs(defs), ...islands.flatMap(i => validateIsland(defs, i))];
if (problems.length > 0) {
  console.log('Content problems:\n' + problems.map(p => `  - ${p}`).join('\n'));
  process.exit(1);
}

const results: BotResult[] = [];
for (const island of islands) {
  const ctx = ctxFor(island);
  for (const policy of POLICIES) {
    results.push(runBot(ctx, createRun(ctx, 1), policy, LIMIT_SECONDS));
  }
}

for (const island of islands) {
  console.log(`\n${island.name}`);
  console.log('  bot        time        actions  clears  merges  buildings  stages');
  for (const r of results.filter(x => x.island === island.id)) {
    const time = r.finished ? clock(r.seconds) : 'did not finish';
    const stages = r.stageTimes.map(clock).join(' / ');
    console.log(
      `  ${r.policy.padEnd(10)} ${time.padEnd(11)} ${String(r.actions).padStart(7)} ${String(r.clears).padStart(7)} ` +
        `${String(r.merges).padStart(7)} ${String(r.buildings).padStart(10)}  ${stages}`
    );
    if (!r.finished) console.log(`             stuck on: ${r.stuckOn}`);
  }
}

// Pass conditions.
const checks: { name: string; pass: boolean; detail: string }[] = [];
const finished = results.every(r => r.finished);
checks.push({ name: 'Every bot finishes every island', pass: finished, detail: finished ? '' : 'see "did not finish" above' });

const time = (island: string, bot: string): number =>
  results.find(r => r.island === island && r.policy === bot && r.finished)?.seconds ?? Infinity;

// A pure strategy that wins everywhere means the decision it ignores is not a decision.
for (const pure of ['Sprawler', 'Stacker']) {
  const wins = islands.filter(island =>
    POLICIES.every(p => p.name === pure || time(island.id, pure) <= time(island.id, p.name))
  );
  checks.push({
    name: `${pure} (a pure strategy) is not fastest on every island`,
    pass: wins.length < islands.length,
    detail: wins.length === 0 ? 'fastest on none' : `fastest on ${wins.map(i => i.name).join(', ')}`,
  });
}

// Mixing strategies should beat committing to one.
const mixedWins = islands.filter(
  island =>
    time(island.id, 'Balanced') <= time(island.id, 'Sprawler') &&
    time(island.id, 'Balanced') <= time(island.id, 'Stacker')
);
checks.push({
  name: 'Balanced beats both pure strategies on most islands',
  pass: mixedWins.length * 2 > islands.length,
  detail: `${mixedWins.length} of ${islands.length}`,
});

for (const island of islands) {
  const rows = results.filter(r => r.island === island.id && r.finished);
  if (rows.length < 2) continue;
  const best = Math.min(...rows.map(r => r.seconds));
  const worst = Math.max(...rows.map(r => r.seconds));
  const gap = worst / best;
  checks.push({
    name: `${island.name}: best-to-worst gap between 1.3x and 3x`,
    pass: gap >= 1.3 && gap <= 3,
    detail: `${gap.toFixed(2)}x`,
  });
}

console.log('\nChecks');
for (const c of checks) console.log(`  ${c.pass ? 'PASS' : 'FAIL'}  ${c.name}${c.detail ? ` (${c.detail})` : ''}`);
console.log('\nA FAIL here is a balance finding, not a broken build.');
