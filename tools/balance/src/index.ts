/**
 * Balance tooling entry point.
 *
 * M0: proves the tool can import the simulation and content packages and run
 * headless. The bots described in docs/02-strategy-and-balance.md arrive in M1,
 * once there are rules for them to play.
 */

import { CONTENT_VERSION, spikeIsland } from '@skybound/content';
import { SIM_VERSION, nextFloat, seedRng } from '@skybound/sim';

let state = seedRng(1);
const sample: string[] = [];
for (let i = 0; i < 3; i++) {
  const r = nextFloat(state);
  sample.push(r.value.toFixed(6));
  state = r.state;
}

console.log(`sim v${SIM_VERSION}, content v${CONTENT_VERSION}`);
console.log(
  `island "${spikeIsland.name}": ${spikeIsland.gridSize}x${spikeIsland.gridSize}, ${spikeIsland.placements.length} buildings`
);
console.log(`rng(seed 1): ${sample.join(', ')}`);
console.log('No bots yet: they need the M1 rules.');
