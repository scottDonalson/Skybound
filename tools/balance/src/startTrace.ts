/**
 * Look at how home stands, hour by hour, for one bot on one start:
 * `npx tsx tools/balance/src/startTrace.ts reach "Build up first" 12`
 */
import { worldFor } from '@skybound/content';
import { WORLD_POLICIES, runWorldBot } from './worldBot';

const world = worldFor(process.argv[2]);
const policy = WORLD_POLICIES.find(p => p.name === (process.argv[3] ?? 'Build up first')) ?? WORLD_POLICIES[0]!;
const hours = Number(process.argv[4] ?? 12);
let next = 0;

runWorldBot(world, policy, hours * 3600, [], (w, view) => {
  if (w.time < next) return;
  next = w.time + 3600;
  const home = w.islands[world.home.id]!;
  const v = view.islands[world.home.id]!;
  const goods = ['driftwood', 'water', 'berries', 'coin'].map(g => `${g} ${Math.floor(home.goods[g] ?? 0)}/${v.caps[g] === Infinity ? '-' : v.caps[g]}`).join('  ');
  const types: Record<string, number> = {};
  for (const b of home.buildings) types[b.type] = (types[b.type] ?? 0) + 1;
  console.log(
    `${String(Math.floor(w.time / 3600)).padStart(2)}h  people ${v.tiers.map(t => `${t.count}/${t.capacity}`).join(' ')}  ${goods}` +
      `  keel stage ${v.keel.stage} reachable ${v.keel.reachable}  open ${v.emptyOpenTiles}  frontier ${v.frontier.length} (${v.frontier.filter(f => f.affordable).length} affordable)` +
      `\n     ${Object.entries(types).map(([t, n]) => `${t}×${n}`).join(' ')}\n     ${v.bottleneck ?? ''}`
  );
});
