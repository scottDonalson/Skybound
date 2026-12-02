/**
 * Definitions (static game data) and state (one island in progress).
 *
 * Definition types live here so the simulation does not depend on the content
 * package; content imports these types and supplies validated data.
 */

// ---------------------------------------------------------------------------
// Definitions
// ---------------------------------------------------------------------------

export type GoodId = string;
export type Goods = Readonly<Record<GoodId, number>>;

export type NodeKind = 'oreVein' | 'fertileSoil';
export type BuildingKind = 'extractor' | 'processor' | 'dwelling' | 'warehouse';
export type BlockerFamily = 'cloudbank' | 'overgrowth' | 'rockfall' | 'ruin' | 'stormwall';

export interface Flow {
  good: GoodId;
  perMinute: number;
}

export interface GoodDef {
  id: GoodId;
  name: string;
}

export interface BuildingDef {
  id: string;
  name: string;
  kind: BuildingKind;
  /** Price of the first one on an island. Later ones cost more (rules.priceGrowth). */
  baseCost: Goods;
  /** Extractors that only work on a matching node tile. */
  requiresNode?: NodeKind;
  /** Output at level 1 with full staffing. */
  produces?: Flow;
  /** Inputs at level 1 with full staffing. Scaled with output. */
  consumes?: Flow[];
}

export interface BlockerDef {
  id: string;
  name: string;
  family: BlockerFamily;
  /** Cost in the first ring of the first island. */
  baseCost: Goods;
  baseSeconds: number;
}

export interface RulesDef {
  maxLevel: number;
  /** Index 0 is level 1. */
  outputByLevel: number[];
  workforceByLevel: number[];
  dwellingCapacityByLevel: number[];
  /** Each further purchase of a building type on an island multiplies its price by this. */
  priceGrowth: number;
  /** Blocker cost and time multipliers per ring away from the landing area. */
  ringCostGrowth: number;
  ringTimeGrowth: number;
  /** Share of a blocker's cost returned when a clear is cancelled. */
  cancelRefund: number;
  /** What one settler consumes. */
  settlerNeeds: Flow[];
  /** Seconds for one settler to arrive, or to leave when needs are unmet. */
  arrivalSeconds: number;
  departureSeconds: number;
  /** Added to every storage cap by a level 1 warehouse; scaled by outputByLevel. */
  warehouseCapacity: number;
  offlineCapSeconds: number;
}

export interface GameDefs {
  rules: RulesDef;
  goods: GoodDef[];
  buildings: Readonly<Record<string, BuildingDef>>;
  blockers: Readonly<Record<string, BlockerDef>>;
}

export interface IslandTileDef {
  blocker?: string;
  node?: NodeKind;
}

export interface IslandDef {
  id: string;
  name: string;
  gridSize: number;
  /** Row-major, gridSize * gridSize. */
  tiles: IslandTileDef[];
  beacon: { x: number; y: number; stages: Goods[] };
  /** Building ids that can be built here. */
  buildable: string[];
  start: {
    goods: Goods;
    buildings: { type: string; x: number; y: number; level: number }[];
    crews: number;
    /** The landing party: workforce that needs no housing or supplies. */
    baseWorkforce: number;
  };
  baseCaps: Goods;
  /** Multipliers on every blocker cost and clear time on this island. */
  costScale: number;
  timeScale: number;
}

/** Everything the simulation needs to know that is not state. */
export interface Ctx {
  defs: GameDefs;
  island: IslandDef;
}

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

export interface Tile {
  blocker: string | null;
  node: NodeKind | null;
  /** Steps from the landing area. 0 for tiles open at the start. */
  ring: number;
}

export interface Building {
  id: number;
  type: string;
  level: number;
  x: number;
  y: number;
  /** Switched off by the player: makes nothing, uses nothing, needs no workers. */
  paused?: boolean;
}

export interface Clearing {
  tile: number;
  remaining: number;
  total: number;
  paid: Goods;
}

export interface Run {
  islandId: string;
  /** Whole seconds of simulated time since landing. */
  time: number;
  gridSize: number;
  tiles: readonly Tile[];
  buildings: readonly Building[];
  nextBuildingId: number;
  /** How many of each building type have been bought on this island. */
  purchases: Readonly<Record<string, number>>;
  goods: Goods;
  /** Settlers. The fractional part is one on the way. */
  citizens: number;
  /** 0 to 1: how fully settler needs were met in the last second. */
  satisfaction: number;
  /** One entry per crew; null when idle. */
  crews: readonly (Clearing | null)[];
  beaconStage: number;
  beaconDelivered: Goods;
  completedAt: number | null;
  rng: number;
  log: readonly LoggedAction[];
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

export type Action =
  | { type: 'build'; building: string; x: number; y: number }
  | { type: 'move'; id: number; x: number; y: number }
  | { type: 'merge'; sourceId: number; targetId: number }
  /** Switch a producing building off or on. The way out when one chain starves another. */
  | { type: 'setPaused'; id: number; paused: boolean }
  | { type: 'startClear'; x: number; y: number }
  | { type: 'cancelClear'; crew: number }
  /** Deliver to the Beacon's current stage. Omit `good` to deliver everything it will take. */
  | { type: 'deliver'; good?: GoodId };

export interface LoggedAction {
  t: number;
  action: Action;
}

export type ActionError =
  | 'completed'
  | 'not-buildable-here'
  | 'outside-grid'
  | 'tile-not-open'
  | 'tile-occupied'
  | 'needs-node'
  | 'cannot-afford'
  | 'no-such-building'
  | 'same-building'
  | 'different-buildings'
  | 'max-level'
  | 'cannot-pause'
  | 'no-blocker'
  | 'not-frontier'
  | 'already-clearing'
  | 'no-free-crew'
  | 'crew-idle'
  | 'beacon-unreachable'
  | 'nothing-to-deliver';

export type ActionResult = { ok: true; run: Run } | { ok: false; error: ActionError };
