// Game balance constants for V0.2

// Tick rate
export const TICK_INTERVAL_MS = 1000;  // 1 second per tick

// Offline accumulation
export const MAX_OFFLINE_HOURS = 8;  // Free tier max
export const MAX_OFFLINE_MS = MAX_OFFLINE_HOURS * 60 * 60 * 1000;

// Level multipliers for building output
export const LEVEL_MULTIPLIERS: Record<number, number> = {
  1: 1.0,
  2: 1.5,
  3: 2.25,
  4: 3.5,
};

// Max building level
export const MAX_BUILDING_LEVEL = 4;

// Grid size (default for homestead)
export const GRID_SIZE = 7;

// Production rates (per second, before level multiplier)
export const PRODUCTION_RATES = {
  wispCollector: {
    output: 1,  // wisps per second
  },
  condenser: {
    input: 2,   // wisps consumed per cycle
    output: 1,  // water produced per cycle
    cycleTime: 2,  // seconds per cycle
  },
  dwelling: {
    input: 1,      // water consumed per cycle
    output: 0.1,   // citizens produced per cycle (slow)
    cycleTime: 10, // seconds per cycle
  },
  oreCollector: {
    output: 1,  // ore per 2 seconds
    cycleTime: 2,
  },
  smelter: {
    input: 2,   // ore consumed per cycle
    output: 1,  // ingots produced per cycle
    cycleTime: 4,
  },
  cottonField: {
    output: 1,  // cotton per 2 seconds
    cycleTime: 2,
  },
  loom: {
    input: 2,   // cotton consumed per cycle
    output: 1,  // cloth produced per cycle
    cycleTime: 4,
  },
};

// Starting resources (V0.4 expanded)
export const STARTING_RESOURCES = {
  cloudWisps: 50,
  freshWater: 10,
  skyOre: 0,
  metalIngots: 0,
  cloudCotton: 0,
  cloth: 0,
  skyBerries: 0,
};

// Starting citizens
export const STARTING_CITIZENS = 0;

// UI constants
export const CELL_SIZE = 48;
export const CELL_GAP = 4;

// === V0.2: Island System ===

// Island grid sizes
export const ISLAND_GRID_SIZES: Record<string, number> = {
  homestead: 7,
  'iron-ridge': 5,
  'cotton-fields': 5,
};

// Airship travel time in milliseconds between islands
export const AIRSHIP_TRAVEL_TIME_MS = 30000;  // 30 seconds base travel time

// Maximum cargo capacity per airship trip
export const AIRSHIP_CARGO_CAPACITY = 50;

// Resources that can be transported
export const TRANSPORTABLE_RESOURCES = [
  'cloudWisps',
  'freshWater',
  'skyOre',
  'metalIngots',
  'cloudCotton',
  'cloth',
  'skyBerries',
];

// === V1.0: Isometric Graphics ===

// Isometric tile dimensions (2:1 ratio)
export const ISO_TILE_WIDTH = 64;
export const ISO_TILE_HEIGHT = 32;
export const ISO_TILE_DEPTH = 16;  // Height for 3D effect

// Feature flag for isometric view
export const USE_ISOMETRIC_VIEW = true;
