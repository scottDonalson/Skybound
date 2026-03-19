// Island and Airship types for V0.2

// Island type variants
export type IslandType = 'homestead' | 'mining' | 'farming';

// Island definition
export interface Island {
  id: string;
  name: string;
  type: IslandType;
  gridSize: number;
  unlockedAt?: number; // timestamp when unlocked
}

// Airship cargo
export interface AirshipCargo {
  resourceType: string;
  amount: number;
}

// Airship state
export interface Airship {
  id: string;
  sourceIslandId: string;
  targetIslandId: string;
  cargo: AirshipCargo[];
  departureTime: number;
  arrivalTime: number;
  travelDurationMs: number;
}

// Default islands configuration
export const DEFAULT_ISLANDS: Island[] = [
  {
    id: 'homestead',
    name: 'Homestead',
    type: 'homestead',
    gridSize: 7,
  },
];

// Additional islands that can be unlocked
export const UNLOCKABLE_ISLANDS: Island[] = [
  {
    id: 'iron-ridge',
    name: 'Iron Ridge',
    type: 'mining',
    gridSize: 5,
  },
  {
    id: 'cotton-fields',
    name: 'Cotton Fields',
    type: 'farming',
    gridSize: 5,
  },
];
