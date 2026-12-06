/**
 * World report: scripted players take the whole game from one island onward,
 * differing only in when they leave home.
 *
 * Run with `npm run balance:world`. The question it answers is in
 * docs/01-game-design.md, section 9: expanding early and building up first
 * should both be reasonable. If one is far ahead on everything, it is not a
 * decision.
 */

import { starts, validateWorld, worldFor } from '@skybound/content';
import { WORLD_POLICIES, runWorldBot, type WorldBotResult } from './worldBot';

const HOURS = Number(process.argv[2] ?? 24);
const LIMIT = HOURS * 3600;
const CHECKPOINTS = [1, 2, 4, 8, 12, 24, 48, 96, 168, 336].filter(h => h <= HOURS).map(h => h * 3600);

function clock(seconds: number | undefined): string {
  if (seconds === undefined) return 'never';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return h > 0 ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m`;
}

// `npm run balance:world -- 40 shelf` plays from another start.
const start = starts.find(s => s.id === process.argv[3]) ?? starts[0]!;
// A fourth argument tries the start from another part of the sky: `-- 40 reach south`.
const world = process.argv[4] ? { ...worldFor(start.id), startSector: process.argv[4] } : worldFor(start.id);
console.log(`Start: ${start.name}${process.argv[4] ? ` from the ${process.argv[4]}` : ''}`);
const problems = validateWorld(world);
if (problems.length > 0) {
  console.log('Content problems:\n' + problems.map(p => `  - ${p}`).join('\n'));
  process.exit(1);
}

const results: WorldBotResult[] = WORLD_POLICIES.map(policy => runWorldBot(world, policy, LIMIT, CHECKPOINTS));
const names = results.map(r => r.policy);
const width = 16;
const row = (label: string, cells: string[]) => console.log(`  ${label.padEnd(24)}${cells.map(c => c.padEnd(width)).join('')}`);

console.log(`\nThe world over ${HOURS} hours of continuous play`);
row('', names);

console.log('\nFirst time each thing happened');
const order: string[] = [];
for (const r of results) for (const key of Object.keys(r.firsts)) if (!order.includes(key)) order.push(key);
order.sort((a, b) => Math.min(...results.map(r => r.firsts[a] ?? Infinity)) - Math.min(...results.map(r => r.firsts[b] ?? Infinity)));
for (const key of order) row(key, results.map(r => clock(r.firsts[key])));

console.log('\nPeople across the world (per tier)');
for (const at of CHECKPOINTS) {
  row(`at ${at / 3600}h`, results.map(r => (r.people.find(p => p.at === at)?.counts ?? []).join(' / ')));
}

console.log('\nAt the end');
row('ships', results.map(r => String(r.ships)));
row('islands held apart', results.map(r => String(r.islandsHeld - 1)));
row('islands joined', results.map(r => String(r.islandsJoined)));
row('highest building level', results.map(r => String(r.topLevel)));
for (const r of results) console.log(`  ${r.policy}: home held back by: ${r.endBottleneck ?? 'nothing reported'}`);

// Checks.
const early = results.find(r => r.policy === 'Expand early')!;
const late = results.find(r => r.policy === 'Build up first')!;
const stay = results.find(r => r.policy === 'Stay home')!;
const total = (r: WorldBotResult, at: number) => (r.people.find(p => p.at === at)?.counts ?? []).reduce((a, b) => a + b, 0);
const last = CHECKPOINTS[CHECKPOINTS.length - 1]!;
const checks: { name: string; pass: boolean; detail: string }[] = [];

for (const r of [early, late]) {
  for (const key of ['first landing', 'Ingots at home', 'a level 3 building', 'first join', 'second join', '30 Riggers']) {
    checks.push({ name: `${r.policy}: reaches "${key}"`, pass: key in r.firsts, detail: clock(r.firsts[key]) });
  }
}
const ratio = (a: number | undefined, b: number | undefined) => (a === undefined || b === undefined ? Infinity : Math.max(a, b) / Math.min(a, b));
for (const key of ['Ingots at home', 'first join', 'second join']) {
  const gap = ratio(early.firsts[key], late.firsts[key]);
  checks.push({
    name: `Neither way of leaving home is far ahead to "${key}" (within 1.5x)`,
    pass: gap <= 1.5,
    detail: gap === Infinity ? 'one never got there' : `${gap.toFixed(2)}x`,
  });
}
checks.push({
  name: 'Leaving home ends with more people than staying',
  pass: Math.min(total(early, last), total(late, last)) > total(stay, last),
  detail: `${total(early, last)} and ${total(late, last)} against ${total(stay, last)}`,
});
checks.push({
  name: 'Staying home is not ruinous early (at least 70% of the best at 2h)',
  pass: total(stay, 7200) >= 0.7 * Math.max(total(early, 7200), total(late, 7200)),
  detail: `${total(stay, 7200)} against ${Math.max(total(early, 7200), total(late, 7200))}`,
});

console.log('\nChecks');
for (const c of checks) console.log(`  ${c.pass ? 'PASS' : 'FAIL'}  ${c.name}${c.detail ? ` (${c.detail})` : ''}`);
console.log('\nA FAIL here is a balance finding, not a broken build.');
