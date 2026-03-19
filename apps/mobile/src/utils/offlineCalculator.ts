import { Building, Resources, ResourceCaps, LEVEL_MULTIPLIERS } from '../types';
import { BUILDINGS } from '../config/buildings';
import { MAX_OFFLINE_MS } from '../config/constants';

interface OfflineResult {
  resources: Resources;
  citizens: number;
  ticksProcessed: number;
}

/**
 * Calculate resources accumulated while offline
 * Uses a simplified simulation for performance
 */
export const calculateOfflineProgress = (
  buildings: Building[],
  currentResources: Resources,
  resourceCaps: ResourceCaps,
  currentCitizens: number,
  elapsedMs: number
): OfflineResult => {
  // Cap elapsed time
  const cappedElapsed = Math.min(elapsedMs, MAX_OFFLINE_MS);
  const ticksToProcess = Math.floor(cappedElapsed / 1000);

  if (ticksToProcess <= 0) {
    return {
      resources: currentResources,
      citizens: currentCitizens,
      ticksProcessed: 0,
    };
  }

  // Calculate per-second production rates
  let wispProduction = 0;
  let waterProduction = 0;
  let citizenProduction = 0;
  let wispConsumption = 0;
  let waterConsumption = 0;

  buildings.forEach(building => {
    if (!building.isProducing) return;

    const multiplier = LEVEL_MULTIPLIERS[building.level] || 1;
    const def = BUILDINGS[building.type];

    switch (building.type) {
      case 'wispCollector':
        wispProduction += def.baseProduction * multiplier;
        break;
      case 'condenser':
        // Consumes wisps, produces water
        if (def.inputAmount && def.outputAmount) {
          wispConsumption += def.inputAmount * (1 / 2); // per second (2 sec cycle)
          waterProduction += def.outputAmount * multiplier * (1 / 2);
        }
        break;
      case 'dwelling':
        // Consumes water, produces citizens
        if (def.inputAmount) {
          waterConsumption += def.inputAmount * (1 / 10); // per second (10 sec cycle)
          citizenProduction += def.baseProduction * multiplier;
        }
        break;
    }
  });

  // Calculate net rates
  const netWispRate = wispProduction - wispConsumption;
  const netWaterRate = waterProduction - waterConsumption;

  // Simulate with cap consideration
  let wisps = currentResources.cloudWisps;
  let water = currentResources.freshWater;
  let citizens = currentCitizens;

  // For efficiency, calculate in batches if rates are positive
  if (netWispRate >= 0 && netWaterRate >= 0) {
    // Simple case: everything positive, just multiply
    wisps = Math.min(resourceCaps.cloudWisps, wisps + netWispRate * ticksToProcess);
    water = Math.min(resourceCaps.freshWater, water + netWaterRate * ticksToProcess);
    citizens += citizenProduction * ticksToProcess;
  } else {
    // Complex case: simulate tick by tick (capped at reasonable amount)
    const maxSimTicks = Math.min(ticksToProcess, 10000); // Cap simulation for performance

    for (let i = 0; i < maxSimTicks; i++) {
      // Check if condensers can run
      if (wisps >= wispConsumption) {
        wisps = Math.min(resourceCaps.cloudWisps, wisps - wispConsumption + wispProduction);
        water = Math.min(resourceCaps.freshWater, water + waterProduction);
      } else {
        wisps = Math.min(resourceCaps.cloudWisps, wisps + wispProduction);
      }

      // Check if dwellings can run
      if (water >= waterConsumption) {
        water = Math.max(0, water - waterConsumption);
        citizens += citizenProduction;
      }
    }

    // Scale up if we hit the cap
    if (ticksToProcess > maxSimTicks) {
      const remainingTicks = ticksToProcess - maxSimTicks;
      if (wisps < resourceCaps.cloudWisps && netWispRate > 0) {
        wisps = Math.min(resourceCaps.cloudWisps, wisps + netWispRate * remainingTicks);
      }
      if (water < resourceCaps.freshWater && netWaterRate > 0) {
        water = Math.min(resourceCaps.freshWater, water + netWaterRate * remainingTicks);
      }
      citizens += citizenProduction * remainingTicks;
    }
  }

  return {
    resources: {
      cloudWisps: Math.floor(wisps),
      freshWater: Math.floor(water),
    },
    citizens: Math.floor(citizens),
    ticksProcessed: ticksToProcess,
  };
};

/**
 * Format elapsed time for display
 */
export const formatOfflineTime = (ms: number): string => {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);

  if (hours > 0) {
    return `${hours}h ${minutes % 60}m`;
  }
  if (minutes > 0) {
    return `${minutes}m ${seconds % 60}s`;
  }
  return `${seconds}s`;
};
