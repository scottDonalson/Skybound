// Game balance constants for V0.1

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

// Grid size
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
};

// Starting resources
export const STARTING_RESOURCES = {
  cloudWisps: 50,
  freshWater: 10,
};

// Starting citizens
export const STARTING_CITIZENS = 0;

// UI constants
export const CELL_SIZE = 48;
export const CELL_GAP = 4;
