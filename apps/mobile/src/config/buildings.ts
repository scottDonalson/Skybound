import { BuildingDefinition, BuildingType, Resources } from '../types';

// Building definitions for V0.4
export const BUILDINGS: Record<BuildingType, BuildingDefinition> = {
  // === V0.1 Buildings ===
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

  // === V0.2 New Buildings ===
  oreCollector: {
    type: 'oreCollector',
    name: 'Ore Collector',
    description: 'Extracts sky ore from floating rocks',
    baseProduction: 0.5,  // 1 ore per 2 seconds base
    outputResource: 'skyOre',
    outputAmount: 1,
    baseCost: {
      cloudWisps: 30,
    },
  },
  smelter: {
    type: 'smelter',
    name: 'Smelter',
    description: 'Converts sky ore into metal ingots',
    baseProduction: 0.25,  // 1 ingot per 4 seconds base
    inputResource: 'skyOre',
    inputAmount: 2,
    outputResource: 'metalIngots',
    outputAmount: 1,
    baseCost: {
      cloudWisps: 50,
      freshWater: 10,
    },
  },
  cottonField: {
    type: 'cottonField',
    name: 'Cotton Field',
    description: 'Grows cloud cotton in the sky',
    baseProduction: 0.5,  // 1 cotton per 2 seconds base
    outputResource: 'cloudCotton',
    outputAmount: 1,
    baseCost: {
      cloudWisps: 25,
    },
  },
  loom: {
    type: 'loom',
    name: 'Loom',
    description: 'Weaves cloud cotton into cloth',
    baseProduction: 0.25,  // 1 cloth per 4 seconds base
    inputResource: 'cloudCotton',
    inputAmount: 2,
    outputResource: 'cloth',
    outputAmount: 1,
    baseCost: {
      cloudWisps: 40,
      freshWater: 5,
    },
  },
  airshipDock: {
    type: 'airshipDock',
    name: 'Airship Dock',
    description: 'Enables transport between islands. Unlocks new islands.',
    baseProduction: 0,  // No production, enables transport
    baseCost: {
      cloudWisps: 100,
      metalIngots: 20,
    },
  },

  // === V0.4 New Buildings ===
  farm: {
    type: 'farm',
    name: 'Sky Garden',
    description: 'Grows sky berries to feed your citizens. Fed dwellings produce citizens faster.',
    baseProduction: 0.5,  // 1 berry per 2 seconds
    outputResource: 'skyBerries',
    outputAmount: 1,
    baseCost: {
      cloudWisps: 30,
      freshWater: 15,
    },
  },

  // === V0.6 New Buildings ===
  observatory: {
    type: 'observatory',
    name: 'Observatory',
    description: 'Generates knowledge points for research. Unlock new technologies!',
    baseProduction: 0.1,  // 1 knowledge per 10 seconds
    baseCost: {
      cloudWisps: 75,
      metalIngots: 15,
      cloth: 10,
    },
  },

  // === V0.8 New Buildings ===
  tradingPost: {
    type: 'tradingPost',
    name: 'Trading Post',
    description: 'Enables trading with visiting merchants. Exchange resources at dynamic rates!',
    baseProduction: 0,  // No production, enables trading
    baseCost: {
      cloudWisps: 100,
      metalIngots: 25,
      cloth: 15,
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

// Base storage (without any storage buildings) - V0.4 expanded
export const BASE_STORAGE = {
  cloudWisps: 100,
  freshWater: 50,
  skyOre: 100,
  metalIngots: 50,
  cloudCotton: 100,
  cloth: 50,
  skyBerries: 100,
};
