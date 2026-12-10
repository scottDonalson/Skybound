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

export type NodeKind = 'oreVein' | 'fertileSoil' | 'mistMeadow' | 'amberGrove' | 'terrace';
export const NODE_KINDS: readonly NodeKind[] = ['oreVein', 'fertileSoil', 'mistMeadow', 'amberGrove', 'terrace'];
export type BuildingKind =
  | 'extractor'
  | 'processor'
  | 'dwelling'
  | 'warehouse'
  | 'tradingPost'
  | 'observatory'
  | 'dock'
  | 'shipyard'
  | 'service';
export type BlockerFamily = 'cloudbank' | 'overgrowth' | 'rockfall' | 'ruin' | 'stormwall';

export interface Flow {
  good: GoodId;
  perMinute: number;
}

/**
 * Something a tier of citizen consumes. With `from`, the need only begins once
 * that many of the tier live on the island: a small community makes do, a
 * large one expects more.
 */
export interface Need extends Flow {
  from?: number;
}

export interface GoodDef {
  id: GoodId;
  name: string;
  /** Worth of one unit when trading. Goods without a value cannot be traded. */
  value?: number;
  /**
   * Coin: what people pay in tax. It needs no storage, and a world keeps one
   * purse of it for all its islands. At most one good is money.
   */
  money?: true;
}

export interface BuildingDef {
  id: string;
  name: string;
  kind: BuildingKind;
  /** Price of the first one on an island. Later ones cost more (rules.priceGrowth). */
  baseCost: Goods;
  /**
   * Tiles of ground it stands on: `w` along x, `h` along y. One tile when
   * omitted. A building's x and y are the corner of this with the lowest x and y.
   * Buildings that need a node are always one tile: a node is one tile.
   */
  size?: { w: number; h: number };
  /**
   * It works over the side: it can only stand where at least one tile under it has open sky on a
   * side (the edge of the grid, or a gap). A Drift Net catches what the wind carries past; a Skydock
   * needs somewhere for a ship to lie.
   */
  edge?: true;
  /** Extractors that only work on a matching node tile. */
  requiresNode?: NodeKind;
  /** Output at level 1 with full staffing. */
  produces?: Flow;
  /** Inputs at level 1 with full staffing. Scaled with output. */
  consumes?: Flow[];
  /**
   * A service building: every Dwelling in its lee houses `housing` more, as a
   * fraction. The lee is the ground downwind of it (see IslandDef.wind): as
   * wide as the building and a tile to either side, and `reach` tiles deep.
   * It grows a tile deeper with each level. Standing in the lee of two does
   * no more than standing in the lee of one.
   */
  serves?: { reach: number; housing: number };
  /** Which tier of citizen works here. 0 (settlers) when omitted. */
  workforceTier?: number;
  /** The advanced recipe, in effect from rules.advancedLevel upward. */
  advanced?: { inputFactor?: number; outputFactor?: number };
}

export interface BlockerDef {
  id: string;
  name: string;
  family: BlockerFamily;
  /** Cost in the first ring of the first island. */
  baseCost: Goods;
  baseSeconds: number;
}

export interface TierDef {
  id: string;
  name: string;
  /** What one citizen of this tier consumes. */
  needs: Need[];
  /** Cost to promote a Dwelling into this tier. Empty for the first tier. */
  promotionCost: Goods;
  /**
   * Islands that must have been found (held, joined or sighted, home included)
   * before anyone of this tier will settle anywhere. Finding the sky is how the
   * game moves forward. See islandCtx in world.ts.
   */
  minFound?: number;
  /** Coin one citizen of this tier pays a minute when they have everything they need; less in proportion when they do not. */
  tax?: number;
  /**
   * Tiles of land an island needs before anyone of this tier will live there.
   * This is what joining islands is for: some people only settle on a big home.
   */
  minLand?: number;
}

/**
 * Inside a workplace there are three jobs in a row: bringing materials in,
 * working them, and sending the goods out. Each has a pace, and the slowest
 * sets how much the workplace makes.
 *
 * A job's pace is its share of the crew, times what its station has learned,
 * and for bringing in, less whatever haul distance costs. So a workplace whose
 * inputs come a long way does better with more of its crew carrying.
 */
export interface StationRules {
  /** Crew points on each job until the player moves them. Three times this is shared out. */
  evenPoints: number;
  /** Seconds of work a station needs to reach each level after its first. */
  levelSeconds: number[];
  /** Pace a station gains per level. */
  levelBonus: number;
  /**
   * Seconds of work, with the app open, before something breaks at one station;
   * the seconds its own people then take to mend it; and the share of that
   * station's pace lost until they have. Nothing breaks while the player is away.
   */
  wearSeconds: number;
  mendSeconds: number;
  wearLoss: number;
  /** Seconds of work between finds, and how many minutes of the workplace's own output a find is worth. */
  findSeconds: number;
  findMinutes: number;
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
  /** Share of a building's level 1 base cost returned when it is taken down. Upgrades return nothing. */
  demolishRefund: number;
  /**
   * Upgrading (merging two buildings into one of the next level) charges the
   * building's base cost times this. Index 0 is the upgrade to level 2.
   */
  upgradeCostByLevel: number[];
  /**
   * Goods an upgrade needs on top of that, whatever the building. Index 0 is
   * the upgrade to level 2. This is how later materials gate later levels.
   */
  upgradeFittings: Goods[];
  /** Every blocker hides a find worth this share of what it costs to clear. */
  findShare: number;
  /** Chance that a find is a rich one, and how much bigger a rich one is. */
  richFindChance: number;
  richFindFactor: number;
  /** Citizen tiers, lowest first. */
  tiers: TierDef[];
  /** Seconds for one citizen to arrive, or to leave when needs are unmet. */
  arrivalSeconds: number;
  departureSeconds: number;
  /** Added to every storage cap by a level 1 warehouse; scaled by outputByLevel. */
  warehouseCapacity: number;
  offlineCapSeconds: number;

  /** Output bonus for each neighbour that makes one of a building's inputs, and its ceiling. */
  adjacencyBonus: number;
  adjacencyMax: number;
  /** Output bonus a top-level building gives each producing neighbour. */
  auraBonus: number;
  /**
   * Haulage. What a workplace uses has to be carried to it from the nearest
   * building that makes it, or from the nearest Hold or Skydock. Up to
   * `freeTiles` away costs nothing; every tile beyond takes `lossPerTile` off
   * its output, down to `maxLoss` at worst. Its furthest input is the one that
   * counts. Left out, distance costs nothing.
   */
  haul?: { freeTiles: number; lossPerTile: number; maxLoss: number };
  /** The three jobs inside every workplace. Left out, a workplace is one undivided thing. */
  stations?: StationRules;
  /**
   * Coin. Every building but a Dwelling costs upkeepPerTile a minute for each
   * tile it stands on and each level it has, taken out of the tax before it
   * is paid in. Upkeep can eat all of the tax but never more: the purse does
   * not go down for standing still. Coin cannot hurry a crew: only a Drift
   * Crate given to them can.
   */
  coin?: { upkeepPerTile: number; /** Upkeep goes up with a building's level to this power. Two when omitted. */ upkeepPower?: number;
    /**
     * How much coin the purse holds: `base`, and for every person there is a roof for, what their
     * tier adds. Tax and trade stop at it; a reward or a find can go over. Left out, it holds any amount.
     * This is what makes coin scarce however long a settlement stands still, and what makes the
     * dearest things need people of rank: a purse of Drifters cannot hold their price.
     */
    purse?: { base: number; perHead: number[] };
  };
  /** Level from which a building's advanced recipe applies. */
  advancedLevel: number;
  /** Share of value kept when trading, by the level of the best Trading Post. */
  tradeRateByLevel: number[];

  /** Drift Crates: seconds of open-app time between crates, and what one is worth. */
  crateIntervalSeconds: number;
  /** A goods crate holds this many minutes of the island's current production of one good. */
  crateMinutes: number;
  crateMinimum: number;
  /** A crate given to a crew takes this many seconds off what they are clearing, at least. */
  crateClearSeconds: number;
  /** And this share of the whole clear, when that is more: so a crate still matters far from the Keelstone. */
  crateClearShare?: number;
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
  /** Open sky: the island does not reach this far. Nothing else is set on such a tile. See shape.ts. */
  gap?: true;
}

/** A side of an island's grid. North is row 0, west is column 0. */
export type Wind = 'north' | 'east' | 'south' | 'west';

export interface IslandDef {
  id: string;
  name: string;
  gridSize: number;
  /** The side the wind blows from here, all year round. From the west when omitted. */
  wind?: Wind;
  /** Row-major, gridSize * gridSize. */
  tiles: IslandTileDef[];
  keel: { x: number; y: number; stages: Goods[] };
  /** Building ids that can be built here. */
  buildable: string[];
  /** Highest citizen tier Dwellings can be promoted to here. 0 means settlers only. */
  maxTier: number;
  start: {
    goods: Goods;
    buildings: { type: string; x: number; y: number; level: number }[];
    crews: number;
    /** The landing party: settler workforce that needs no housing or supplies. */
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
  /** What clearing this blocker turns up. Gone once collected. */
  find?: Goods;
  /** Open sky inside the grid of a joined island: no land here, nothing can stand on it. */
  gap?: true;
  /** Set on land that came from a joined island: its own scales, in place of the host's. */
  costScale?: number;
  timeScale?: number;
}

/** One of the islands a joined island is made of, and where its own grid sits in the shared one. */
export interface IslandPart {
  islandId: string;
  x: number;
  y: number;
}

export interface Building {
  id: number;
  type: string;
  level: number;
  x: number;
  y: number;
  /** Switched off by the player: makes nothing, uses nothing, needs no workers. */
  paused?: boolean;
  /** Dwellings only: the citizen tier living here. 0 when omitted. */
  tier?: number;
  /** Turned a quarter: its footprint runs along y where it would run along x. */
  turned?: true;
  /** Workplaces only: crew points on bringing in, working and sending out. Even when omitted. */
  crew?: readonly number[];
  /** Seconds each of the three stations has been worked. */
  worked?: readonly number[];
  /** Seconds of open-app work since something last broke here. Past the rules' wearSeconds, something has. */
  wear?: number;
  /** Seconds of work toward the next find. At the rules' findSeconds, one is waiting. */
  found?: number;
}

export interface Clearing {
  tile: number;
  remaining: number;
  total: number;
  paid: Goods;
}

export type CrateReward =
  | { kind: 'goods'; good: GoodId; amount: number }
  | { kind: 'crew'; seconds: number };

export interface Run {
  islandId: string;
  /** Whole seconds of simulated time since landing. */
  time: number;
  /** How many of those seconds passed with the app open. */
  foregroundTime: number;
  gridSize: number;
  tiles: readonly Tile[];
  buildings: readonly Building[];
  nextBuildingId: number;
  /** How many of each building type have been bought on this island. */
  purchases: Readonly<Record<string, number>>;
  goods: Goods;
  /** Citizens per tier. The fractional part is one on the way. */
  citizens: readonly number[];
  /** Per tier, 0 to 1: how fully needs were met in the last second. */
  satisfaction: readonly number[];
  /** One entry per crew; null when idle. */
  crews: readonly (Clearing | null)[];
  keelStage: number;
  keelDelivered: Goods;
  /** When this island's Keelstone was fully rigged, or null. Rigging it does not end anything: the island is kept. */
  keelRiggedAt: number | null;
  /** Drift Crate: open-app seconds counted toward the next one, and whether one is waiting. */
  crate: { timer: number; ready: boolean };
  /** What the last opened crate held, for the interface to announce. */
  lastCrate: CrateReward | null;
  /** The most recent find from a cleared blocker, and when, for the interface to announce. */
  lastFind: { goods: Goods; at: number } | null;
  rng: number;
  /**
   * The actions taken here since landing. Tile coordinates in it are only good
   * up to the first join, which moves every tile.
   */
  log: readonly LoggedAction[];
  /** Set once another island has been joined to this one: every island it is made of, itself first. */
  parts?: readonly IslandPart[];
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

export type Action =
  | { type: 'build'; building: string; x: number; y: number; turned?: boolean }
  | { type: 'move'; id: number; x: number; y: number }
  /** Turn a building a quarter where it stands. Only a building longer one way than the other can be. */
  | { type: 'turn'; id: number }
  | { type: 'merge'; sourceId: number; targetId: number }
  /** Switch a producing building off or on. The way out when one chain starves another. */
  | { type: 'setPaused'; id: number; paused: boolean }
  /** Share a workplace's crew between its three jobs: points for bringing in, working, sending out. */
  | { type: 'setCrew'; id: number; crew: number[] }
  /** Mend what has broken at a workplace now, rather than wait for its people to. */
  | { type: 'mend'; id: number }
  /** Take what a workplace has turned up. */
  | { type: 'collectFind'; id: number }
  /**
   * Take a building down for good. Part of its base cost comes back, as far as
   * there is room to store it; the rest is lost.
   */
  | { type: 'demolish'; id: number }
  /** Raise a Dwelling and its residents to the next citizen tier. */
  | { type: 'promote'; id: number }
  /** Swap goods at a Trading Post, at a loss. `amount` is how much of `from` to give. */
  | { type: 'trade'; from: GoodId; to: GoodId; amount: number }
  /** Open the waiting crate for goods, or, with `crew`, give it to that crew to speed what they are clearing. */
  | { type: 'openCrate'; crew?: number }
  | { type: 'startClear'; x: number; y: number }
  | { type: 'cancelClear'; crew: number }
  /** Deliver to the Keelstone's current stage. Omit `good` to deliver everything it will take. */
  | { type: 'deliver'; good?: GoodId };

export interface LoggedAction {
  t: number;
  /** Foreground seconds at the time, so a replay can reproduce Drift Crate timing. */
  f: number;
  action: Action;
}

export type ActionError =
  | 'keel-rigged'
  | 'not-buildable-here'
  | 'outside-grid'
  | 'tile-not-open'
  | 'tile-occupied'
  | 'cannot-turn'
  | 'no-room-to-turn'
  | 'needs-node'
  | 'needs-edge'
  | 'cannot-afford'
  | 'no-such-building'
  | 'same-building'
  | 'different-buildings'
  | 'max-level'
  | 'cannot-pause'
  | 'not-a-dwelling'
  | 'max-tier'
  | 'island-too-small'
  | 'needs-unmet'
  | 'no-trading-post'
  | 'bad-trade'
  | 'no-crate'
  | 'no-blocker'
  | 'not-frontier'
  | 'already-clearing'
  | 'no-free-crew'
  | 'crew-idle'
  | 'keel-unreachable'
  | 'nothing-to-deliver'
  | 'bad-crew'
  | 'not-broken'
  | 'nothing-found';

export type ActionResult = { ok: true; run: Run } | { ok: false; error: ActionError };
