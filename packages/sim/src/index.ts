/**
 * @skybound/sim: the pure game simulation.
 *
 * Rules for everything in this package (see docs/05-technical-architecture.md):
 * - no React, React Native or storage imports
 * - no Date.now(): callers pass elapsed time in
 * - no Math.random(): use the seeded generator in ./rng
 * - no Math.pow, Math.exp and the like: use ./rules powInt
 */

export const SIM_VERSION = 2;

export * from './types';
export * from './rng';
export { createRun } from './run';
export { advance, previewSecond, type AdvanceOptions, type StallReason, type Tally } from './step';
export { applyAction, shortfall } from './actions';
export { derive, hintFor, type FrontierEntry, type Hint, type View } from './derive';
export { replay } from './replay';
export {
  beaconIndex,
  blockerCost,
  blockerSeconds,
  buildingAt,
  buildingPrice,
  canAfford,
  housingCapacity,
  inGrid,
  isFrontier,
  isOpen,
  neighbours,
  outputMultiplier,
  storageCaps,
  tileIndex,
  touchesOpen,
  workforceDemand,
  workforceNeeded,
} from './rules';
