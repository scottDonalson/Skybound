/**
 * @skybound/sim: the pure game simulation.
 *
 * Rules for everything in this package (see docs/05-technical-architecture.md):
 * - no React, React Native or storage imports
 * - no Date.now(): callers pass elapsed time in
 * - no Math.random(): use the seeded generator in ./rng
 * - no Math.pow, Math.exp and the like: use ./rules powInt
 */

export const SIM_VERSION = 3;

export * from './types';
export * from './rng';
export { createRun } from './run';
export { shaped } from './shape';
export { advance, previewSecond, vitalGoods, type AdvanceOptions, type StallReason, type Tally, type Work } from './step';
export { applyAction, promotionCost, shortfall, tradeQuote } from './actions';
export { derive, hintFor, type FrontierEntry, type Hint, type TierView, type View } from './derive';
export { replay } from './replay';
export {
  keelIndex,
  moneyOf,
  upkeepOf,
  hurryCost,
  hasStations,
  crewOf,
  stationLevel,
  brokenStation,
  findOf,
  stationsOf,
  type StationsView,
  blockerCost,
  blockerSeconds,
  buildingAt,
  sizeOf,
  occupancy,
  placeError,
  anchorFor,
  settle,
  overlapped,
  padRun,
  buildingPrice,
  canAfford,
  demolishRefund,
  dwellingCapacity,
  housingCapacity,
  housingBonuses,
  haulFor,
  haulLosses,
  haulRoutes,
  type Haul,
  type HaulRoute,
  serviceReach,
  inGrid,
  isFrontier,
  isOpen,
  landCount,
  neighbours,
  outputBonuses,
  outputMultiplier,
  scoutRange,
  storageCaps,
  tierCount,
  tileIndex,
  touchesOpen,
  tradeRate,
  upgradeCost,
  workforceDemand,
  workforceNeeded,
  workforceSupply,
  workforceTier,
} from './rules';
export {
  advanceSprint,
  applySprintAction,
  createSprint,
  deriveSprint,
  sprintCtx,
  sprintDefs,
  type Sprint,
  type SprintAction,
  type SprintError,
  type SprintStep,
  type SprintTemplate,
  type SprintView,
} from './sprint';
export { endlessId, endlessSky, parseEndless, type EndlessDef } from './endless';
export {
  SIDES,
  berth,
  berthHolds,
  berthOffsets,
  landBounds,
  seamLength,
  stitch,
  type Bounds,
  type Side,
} from './join';
export {
  advanceWorld,
  applyWorldAction,
  createWorld,
  ctxOf,
  deriveWorld,
  withPurse,
  isJoined,
  chartedSkyKnown,
  islandDef,
  islandName,
  skyOf,
  peopleCount,
  sailCost,
  sailSeconds,
  shipCapacity,
  shipyardLevel,
  scoutCost,
  scoutReach,
  scoutSeconds,
  shipPrice,
  travelSeconds,
  type AdvanceWorldOptions,
  type MilestoneDef,
  type ChallengeDef,
  type ChallengeGoal,
  challengeProgress,
  type PerkDef,
  type MilestoneReward,
  type PeopleView,
  type Sailing,
  type Trader,
  type ScoutReport,
  type Ship,
  type ShipTask,
  type SkyIslandDef,
  type World,
  type WorldAction,
  type WorldDef,
  type WorldError,
  type WorldResult,
  type WorldRules,
  type WorldView,
} from './world';
