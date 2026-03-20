// Resource types for V0.4
export type ResourceType =
  | 'cloudWisps'
  | 'freshWater'
  | 'skyOre'
  | 'metalIngots'
  | 'cloudCotton'
  | 'cloth'
  | 'skyBerries';

// Building types for V0.8
export type BuildingType =
  | 'wispCollector'
  | 'condenser'
  | 'dwelling'
  | 'storage'
  | 'workshop'
  | 'oreCollector'
  | 'smelter'
  | 'cottonField'
  | 'loom'
  | 'airshipDock'
  | 'farm'
  | 'observatory'
  | 'tradingPost';

// Grid position
export interface Position {
  x: number;
  y: number;
}

// Building instance
export interface Building {
  id: string;
  type: BuildingType;
  level: number;  // 1-4
  position: Position;
  isProducing: boolean;
  lastProductionTime: number;
  islandId: string;  // V0.2: Which island this building is on
}

// Resource state (V0.4 expanded)
export interface Resources {
  cloudWisps: number;
  freshWater: number;
  skyOre: number;
  metalIngots: number;
  cloudCotton: number;
  cloth: number;
  skyBerries: number;
}

// Resource caps (storage limits) (V0.4 expanded)
export interface ResourceCaps {
  cloudWisps: number;
  freshWater: number;
  skyOre: number;
  metalIngots: number;
  cloudCotton: number;
  cloth: number;
  skyBerries: number;
}

// Island grid cell
export interface GridCell {
  position: Position;
  buildingId: string | null;
}

// Game state
export interface GameState {
  buildings: Building[];
  resources: Resources;
  resourceCaps: ResourceCaps;
  citizens: number;
  lastTickTime: number;
  isInitialized: boolean;
}

// Building definition (for production configs)
export interface BuildingDefinition {
  type: BuildingType;
  name: string;
  description: string;
  baseProduction: number;  // per second
  inputResource?: ResourceType;
  inputAmount?: number;
  outputResource?: ResourceType;
  outputAmount?: number;
  baseCost: Partial<Resources>;
}

// Level multipliers: 1.0 → 1.5 → 2.25 → 3.5
export const LEVEL_MULTIPLIERS: Record<number, number> = {
  1: 1.0,
  2: 1.5,
  3: 2.25,
  4: 3.5,
};

// Grid size for V0.1 (default)
export const GRID_SIZE = 7;

// Re-export island types
export * from './island';

// Re-export prestige types
export * from './prestige';

// Re-export achievement types
export * from './achievements';

// Re-export weather types
export * from './weather';

// Re-export research types
export * from './research';

// Re-export quest types
export * from './quests';

// Re-export trading types
export * from './trading';

// Re-export expedition types
export * from './expeditions';
