import type { WorldDef } from '@skybound/sim';
import { defs } from './defs';
import { homestead } from './islands/homestead';
import { ironRidge } from './islands/ironRidge';
import { mistMeadow } from './islands/mistMeadow';

/**
 * The sky: your home island, what else is out there, and what ships cost.
 *
 * Every number is a starting value. Nothing here has been balance-tested yet:
 * the bots only know how to play one island at a time.
 */
export const world: WorldDef = {
  defs,
  home: homestead,
  sectors: ['north', 'east', 'south', 'west'],
  sky: [
    {
      // Close, and the only ore. Almost no soil: it has to be fed from home.
      island: ironRidge,
      sector: 'east',
      distance: 1,
      landingKit: { driftwood: 350, water: 170, berries: 120 },
      // Rigged with its own metal.
      sailCost: { driftwood: 400, ingots: 150 },
    },
    {
      // Further out. The only Mist Meadow, so the only Mistcotton, so the only
      // Sailcloth: what Riggers need and home cannot grow.
      island: mistMeadow,
      sector: 'north',
      distance: 2,
      // The kit needs metal: Iron Ridge has to be working before Mist Meadow can be taken.
      landingKit: { driftwood: 600, water: 250, berries: 200, ingots: 300 },
      // Rigged with its own cloth.
      sailCost: { driftwood: 500, cloth: 150 },
    },
  ],
  rules: {
    travelSeconds: 450,
    unriggedFactor: 2,
    // Basic goods only, so a first ship can be afforded from home alone, by
    // going without everything else for a while.
    shipCost: { driftwood: 350, water: 150, berries: 100 },
    shipPriceGrowth: 1.6,
    // The first ship is driftwood and stores. A second needs metal, so it waits
    // for Iron Ridge. After that they need Sailcloth, and then Rigging.
    shipFittings: [{}, { ingots: 40 }, { ingots: 60, cloth: 40 }, { ingots: 80, cloth: 60, tools: 30 }],
    shipCapacity: 120,
    scoutSupplies: { water: 60, berries: 40 },
    maxScoutRange: 3,
    loadRetrySeconds: 30,
    shipBuildSeconds: 3600,
    // An island is slow: eight hours for each unit of distance.
    sailSeconds: 8 * 60 * 60,
  },
  milestones: [
    { id: 'drifters-10', tier: 0, count: 10 },
    { id: 'drifters-30', tier: 0, count: 30 },
    { id: 'riggers-4', tier: 1, count: 4 },
    { id: 'riggers-12', tier: 1, count: 12 },
    { id: 'riggers-30', tier: 1, count: 30 },
  ],
};
