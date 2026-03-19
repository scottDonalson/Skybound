// Resource types for V0.1
export type ResourceType = 'cloudWisps' | 'freshWater';

// Building types for V0.1
export type BuildingType =
  | 'wispCollector'
  | 'condenser'
  | 'dwelling'
  | 'storage'
  | 'workshop';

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
}

// Resource state
export interface Resources {
  cloudWisps: number;
  freshWater: number;
}

// Resource caps (storage limits)
export interface ResourceCaps {
  cloudWisps: number;
  freshWater: number;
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

// Grid size for V0.1
export const GRID_SIZE = 7;
