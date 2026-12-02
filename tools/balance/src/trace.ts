/** Debug aid: print a bot's progress over time. `npx tsx src/trace.ts <island> <bot> [minutes] [stepMinutes]` */
import { ctxFor, getIsland } from '@skybound/content';
import { advance, applyAction, createRun, derive } from '@skybound/sim';
import { POLICIES } from './bots';
import * as bots from './bots';

const [islandId = 'homestead', botName = 'Balanced', minutes = '60', stepArg = '5'] = process.argv.slice(2);
const island = getIsland(islandId);
const policy = POLICIES.find(p => p.name === botName);
if (!island || !policy) throw new Error('unknown island or bot');
const ctx = ctxFor(island);
const decide = (bots as unknown as { decideForTrace: typeof import('./bots').decideForTrace }).decideForTrace;

let run = createRun(ctx, 1);
const limit = Number(minutes) * 60;
const step = Number(stepArg) * 60;
let nextPrint = 0;
const recent: string[] = [];
while (run.completedAt === null && run.time < limit) {
  for (let guard = 0; guard < 50; guard++) {
    const view = derive(ctx, run);
    const action = decide(ctx, run, view, policy);
    if (!action) break;
    const result = applyAction(ctx, run, action);
    if (!result.ok) { recent.push(`!${action.type}:${result.error}`); break; }
    recent.push(action.type === 'build' ? `+${action.building}` : action.type === 'startClear' ? `clear(${action.x},${action.y})` : action.type);
    run = result.run;
  }
  if (run.time >= nextPrint) {
    const v = derive(ctx, run);
    const counts: Record<string, number> = {};
    for (const b of run.buildings) counts[`${b.type}${b.level}`] = (counts[`${b.type}${b.level}`] ?? 0) + 1;
    const goods = Object.entries(run.goods).filter(([, n]) => n > 0 || (v.rates[0 as never] ?? true)).map(([g, n]) => `${g} ${Math.floor(n)}/${v.caps[g]} (${(v.rates[g]?.net ?? 0).toFixed(1)})`).join(', ');
    console.log(`t=${Math.floor(run.time / 60)}m pop ${v.population.count}/${v.population.capacity} sat ${v.population.satisfaction.toFixed(2)} staff ${v.workforce.supply}/${v.workforce.demand} empty ${v.emptyOpenTiles} beacon ${v.beacon.reachable ? 'R' : '-'}${run.beaconStage}`);
    console.log(`   ${goods}`);
    console.log(`   ${Object.entries(counts).map(([k, n]) => `${n}x${k}`).join(' ')}`);
    console.log(`   did: ${recent.join(' ') || '-'} | ${v.bottleneck ?? ''}`);
    recent.length = 0;
    nextPrint += step;
  }
  run = advance(ctx, run, 5, { foreground: true });
}
console.log(run.completedAt !== null ? `finished at ${Math.floor(run.completedAt / 60)}m` : 'not finished');
