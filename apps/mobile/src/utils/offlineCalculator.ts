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
 * V0.2: Handles all resource types and production chains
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

  // V0.2 resources
  let oreProduction = 0;
  let oreConsumption = 0;
  let ingotProduction = 0;
  let cottonProduction = 0;
  let cottonConsumption = 0;
  let clothProduction = 0;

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
      // V0.2 buildings
      case 'oreCollector':
        oreProduction += def.baseProduction * multiplier;
        break;
      case 'smelter':
        if (def.inputAmount && def.outputAmount) {
          oreConsumption += def.inputAmount * (1 / 4); // per second (4 sec cycle)
          ingotProduction += def.outputAmount * multiplier * (1 / 4);
        }
        break;
      case 'cottonField':
        cottonProduction += def.baseProduction * multiplier;
        break;
      case 'loom':
        if (def.inputAmount && def.outputAmount) {
          cottonConsumption += def.inputAmount * (1 / 4); // per second (4 sec cycle)
          clothProduction += def.outputAmount * multiplier * (1 / 4);
        }
        break;
    }
  });

  // Calculate net rates
  const netWispRate = wispProduction - wispConsumption;
  const netWaterRate = waterProduction - waterConsumption;
  const netOreRate = oreProduction - oreConsumption;
  const netCottonRate = cottonProduction - cottonConsumption;

  // Simulate with cap consideration
  let wisps = currentResources.cloudWisps;
  let water = currentResources.freshWater;
  let ore = currentResources.skyOre;
  let ingots = currentResources.metalIngots;
  let cotton = currentResources.cloudCotton;
  let cloth = currentResources.cloth;
  let citizens = currentCitizens;

  // For efficiency, calculate in batches if rates are positive
  const allRatesPositive =
    netWispRate >= 0 &&
    netWaterRate >= 0 &&
    netOreRate >= 0 &&
    netCottonRate >= 0;

  if (allRatesPositive) {
    // Simple case: everything positive, just multiply
    wisps = Math.min(resourceCaps.cloudWisps, wisps + netWispRate * ticksToProcess);
    water = Math.min(resourceCaps.freshWater, water + netWaterRate * ticksToProcess);
    ore = Math.min(resourceCaps.skyOre, ore + netOreRate * ticksToProcess);
    ingots = Math.min(resourceCaps.metalIngots, ingots + ingotProduction * ticksToProcess);
    cotton = Math.min(resourceCaps.cloudCotton, cotton + netCottonRate * ticksToProcess);
    cloth = Math.min(resourceCaps.cloth, cloth + clothProduction * ticksToProcess);
    citizens += citizenProduction * ticksToProcess;
  } else {
    // Complex case: simulate tick by tick (capped at reasonable amount)
    const maxSimTicks = Math.min(ticksToProcess, 10000); // Cap simulation for performance

    for (let i = 0; i < maxSimTicks; i++) {
      // Process wisp collectors (always produce)
      wisps = Math.min(resourceCaps.cloudWisps, wisps + wispProduction);

      // Check if condensers can run
      if (wisps >= wispConsumption) {
        wisps = Math.max(0, wisps - wispConsumption);
        water = Math.min(resourceCaps.freshWater, water + waterProduction);
      }

      // Check if dwellings can run
      if (water >= waterConsumption) {
        water = Math.max(0, water - waterConsumption);
        citizens += citizenProduction;
      }

      // V0.2 chains
      // Ore collectors (always produce)
      ore = Math.min(resourceCaps.skyOre, ore + oreProduction);

      // Smelters
      if (ore >= oreConsumption) {
        ore = Math.max(0, ore - oreConsumption);
        ingots = Math.min(resourceCaps.metalIngots, ingots + ingotProduction);
      }

      // Cotton fields (always produce)
      cotton = Math.min(resourceCaps.cloudCotton, cotton + cottonProduction);

      // Looms
      if (cotton >= cottonConsumption) {
        cotton = Math.max(0, cotton - cottonConsumption);
        cloth = Math.min(resourceCaps.cloth, cloth + clothProduction);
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
      if (ore < resourceCaps.skyOre && netOreRate > 0) {
        ore = Math.min(resourceCaps.skyOre, ore + netOreRate * remainingTicks);
      }
      if (ingots < resourceCaps.metalIngots && ingotProduction > 0) {
        ingots = Math.min(resourceCaps.metalIngots, ingots + ingotProduction * remainingTicks);
      }
      if (cotton < resourceCaps.cloudCotton && netCottonRate > 0) {
        cotton = Math.min(resourceCaps.cloudCotton, cotton + netCottonRate * remainingTicks);
      }
      if (cloth < resourceCaps.cloth && clothProduction > 0) {
        cloth = Math.min(resourceCaps.cloth, cloth + clothProduction * remainingTicks);
      }
      citizens += citizenProduction * remainingTicks;
    }
  }

  return {
    resources: {
      cloudWisps: Math.floor(wisps),
      freshWater: Math.floor(water),
      skyOre: Math.floor(ore),
      metalIngots: Math.floor(ingots),
      cloudCotton: Math.floor(cotton),
      cloth: Math.floor(cloth),
      // Farms are not simulated here, so berries carry over unchanged
      skyBerries: currentResources.skyBerries,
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
