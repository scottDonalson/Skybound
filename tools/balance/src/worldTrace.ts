/**
 * Look inside one world bot run: `npx tsx src/worldTrace.ts "Expand early" 2 10`
 * prints the home island every 10 minutes for 2 hours.
 */
import { world } from '@skybound/content';
import { WORLD_POLICIES, runWorldBot } from './worldBot';

const policy = WORLD_POLICIES.find(p => p.name === (process.argv[2] ?? 'Expand early')) ?? WORLD_POLICIES[0]!;
const hours = Number(process.argv[3] ?? 2);
const every = Number(process.argv[4] ?? 10) * 60;
const round = (bag: Record<string, number>) =>
  Object.entries(bag).filter(([, v]) => v >= 1).map(([k, v]) => `${k} ${Math.floor(v)}`).join(', ');

runWorldBot(world, policy, hours * 3600, [], (w, view, hold, want) => {
  if (w.time % every !== 0) return;
  console.log(`\n${Math.floor(w.time / 60)}m  ships: ${w.ships.map(s => JSON.stringify(s.task)).join(' ') || 'none'}`);
  for (const id in w.islands) {
    const run = w.islands[id]!;
    const v = view.islands[id]!;
    const net = Object.fromEntries(Object.entries(v.rates).map(([k, r]) => [k, r.net]));
    console.log(`  ${id}: ${run.buildings.map(b => `${b.type}${b.level}`).join(' ')}`);
    console.log(`    stock: ${round(run.goods as Record<string, number>)}`);
    console.log(`    net/min: ${round(net)} | people ${v.tiers.map(t => `${t.count}/${t.capacity}`).join(' ')} | workers ${v.tiers[0]!.supply}/${v.tiers[0]!.demand} | free crews ${v.freeCrews} | frontier ${v.frontier.length}`);
    console.log(`    hold: ${round((hold[id] ?? {}) as Record<string, number>) || '-'} | want: ${round((want[id] ?? {}) as Record<string, number>) || '-'} | ${v.bottleneck ?? ''}`);
  }
});
