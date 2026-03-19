import { BuildingDefinition, BuildingType } from '../types';

// Building definitions for V0.1
export const BUILDINGS: Record<BuildingType, BuildingDefinition> = {
  wispCollector: {
    type: 'wispCollector',
    name: 'Wisp Collector',
    description: 'Collects cloud wisps from the sky',
    baseProduction: 1,  // 1 wisp per second base
    outputResource: 'cloudWisps',
    outputAmount: 1,
    baseCost: {},  // Free starting building
  },
  condenser: {
    type: 'condenser',
    name: 'Condenser',
    description: 'Converts cloud wisps into fresh water',
    baseProduction: 0.5,  // 1 water per 2 seconds base
    inputResource: 'cloudWisps',
    inputAmount: 2,
    outputResource: 'freshWater',
    outputAmount: 1,
    baseCost: {
      cloudWisps: 10,
    },
  },
  dwelling: {
    type: 'dwelling',
    name: 'Dwelling',
    description: 'Houses citizens who consume water',
    baseProduction: 0.1,  // 1 citizen per 10 seconds of operation
    inputResource: 'freshWater',
    inputAmount: 1,
    baseCost: {
      cloudWisps: 20,
      freshWater: 5,
    },
  },
  storage: {
    type: 'storage',
    name: 'Storage',
    description: 'Increases resource storage capacity',
    baseProduction: 0,  // No production, passive effect
    baseCost: {
      cloudWisps: 15,
    },
  },
  workshop: {
    type: 'workshop',
    name: 'Workshop',
    description: 'Placeholder for future crafting',
    baseProduction: 0,  // Not implemented in V0.1
    baseCost: {
      cloudWisps: 50,
      freshWater: 20,
    },
  },
};

// Building costs scale with level
export const getBuildingCost = (
  type: BuildingType,
  level: number
): Partial<Record<string, number>> => {
  const base = BUILDINGS[type].baseCost;
  const multiplier = Math.pow(1.5, level - 1);

  const scaled: Partial<Record<string, number>> = {};
  for (const [resource, amount] of Object.entries(base)) {
    if (amount !== undefined) {
      scaled[resource] = Math.ceil(amount * multiplier);
    }
  }
  return scaled;
};

// Storage increase per storage building level
export const STORAGE_CAPACITY_PER_LEVEL = 50;

// Base storage (without any storage buildings)
export const BASE_STORAGE = {
  cloudWisps: 100,
  freshWater: 50,
};
