/**
 * Placeholder look for M1: colours, short labels and icons. No art yet.
 * Shared by the map and the panels so a building reads the same in both.
 */

import type { BlockerFamily, Goods, NodeKind } from '@skybound/sim';

export interface BoxColours {
  top: string;
  left: string;
  right: string;
}

export const BUILDING_LOOK: Record<string, { colours: BoxColours; label: string }> = {
  driftNet: { colours: { top: '#D9B382', left: '#8F6B3F', right: '#B58A56' }, label: 'D' },
  condenser: { colours: { top: '#6EC1E4', left: '#3C86A8', right: '#539FC2' }, label: 'C' },
  dwelling: { colours: { top: '#F2B872', left: '#B67A39', right: '#D49852' }, label: 'D' },
  skyGarden: { colours: { top: '#8FD694', left: '#4E9A55', right: '#6BB872' }, label: 'G' },
  windbreak: { colours: { top: '#C9BFA5', left: '#7D7257', right: '#A0947A' }, label: 'Wb' },
  warehouse: { colours: { top: '#C9A27A', left: '#8A6A48', right: '#A98560' }, label: 'H' },
  oreCollector: { colours: { top: '#A9A9B8', left: '#6B6B7A', right: '#8A8A99' }, label: 'O' },
  smelter: { colours: { top: '#E07A5F', left: '#A04A35', right: '#C26048' }, label: 'S' },
  cottonField: { colours: { top: '#F7C6D9', left: '#B97C95', right: '#D99DB5' }, label: 'F' },
  loom: { colours: { top: '#B79CED', left: '#7A5FB5', right: '#987DD1' }, label: 'L' },
  workshop: { colours: { top: '#F4D35E', left: '#B0902A', right: '#D2B041' }, label: 'T' },
  tradingPost: { colours: { top: '#5FD0C5', left: '#2E8F86', right: '#45AEA4' }, label: 'P' },
  observatory: { colours: { top: '#5C6BC0', left: '#34408A', right: '#4755A5' }, label: 'N' },
  dock: { colours: { top: '#FF9F6B', left: '#B5633A', right: '#D97F50' }, label: 'K' },
  resinTap: { colours: { top: '#F2A93B', left: '#A86A12', right: '#CC8A25' }, label: 'A' },
  lampworks: { colours: { top: '#FFE08A', left: '#B8922E', right: '#DDB85A' }, label: 'L' },
  grainTerrace: { colours: { top: '#E3D27A', left: '#9C8B35', right: '#C0AE55' }, label: 'G' },
  bakehouse: { colours: { top: '#D9A066', left: '#93602C', right: '#B67F47' }, label: 'B' },
  shipyard: { colours: { top: '#7FB5D6', left: '#3F6F8E', right: '#5D92B3' }, label: 'Y' },
};

/** Dwellings change letter with the tier living in them. */
export const DWELLING_TIER_LABEL = ['D', 'R', 'W'];
export const FALLBACK_BUILDING = { colours: { top: '#CCCCCC', left: '#888888', right: '#AAAAAA' }, label: '?' };

export const BLOCKER_LOOK: Record<string, { top: string; side: string }> = {
  cloudbank: { top: '#FFFFFF', side: '#C9D6E2' },
  thickCloudbank: { top: '#B8C4D0', side: '#8A98A8' },
  overgrowth: { top: '#3E7D4A', side: '#2A5A34' },
  rockfall: { top: '#8C7B6B', side: '#5E5146' },
  stormwall: { top: '#5B4B8A', side: '#3A2F5E' },
};
export const FALLBACK_BLOCKER = { top: '#999999', side: '#666666' };

export const GROUND = {
  plain: '#7CC47F',
  line: '#4E9A55',
  fertileSoil: '#9C7A4D',
  oreVein: '#7E8FA6',
  mistMeadow: '#B9A7D6',
  amberGrove: '#C9A25B',
  terrace: '#C7C36A',
};

export const NODE_COLOUR: Record<NodeKind, string> = {
  fertileSoil: '#C98A3C',
  oreVein: '#5B6F8C',
  mistMeadow: '#8E6FC9',
  amberGrove: '#E08A1E',
  terrace: '#B5A61F',
};

export const KEEL = { top: '#FFE066', left: '#C9A227', right: '#E6BE3F', dim: 0.55 };

export const GOOD_ICON: Record<string, string> = {
  driftwood: '🪵',
  water: '💧',
  berries: '🫐',
  ore: '🪨',
  ingots: '🔩',
  cotton: '🌸',
  cloth: '🧵',
  tools: '🔧',
  resin: '🍯',
  lamps: '🏮',
  grain: '🌾',
  bread: '🫓',
  coin: '🪙',
};

export const FAMILY_NAME: Record<BlockerFamily, string> = {
  cloudbank: 'Cloudbank',
  overgrowth: 'Overgrowth',
  rockfall: 'Rockfall',
  ruin: 'Ruin',
  stormwall: 'Stormwall',
};

export const NODE_NAME: Record<NodeKind, string> = {
  fertileSoil: 'Fertile Soil',
  oreVein: 'Ore Vein',
  mistMeadow: 'Mist Meadow',
  amberGrove: 'Amber Grove',
  terrace: 'Terrace',
};

export function formatGoods(goods: Goods): string {
  const parts = Object.entries(goods)
    .filter(([, amount]) => amount > 0)
    .map(([good, amount]) => `${GOOD_ICON[good] ?? good} ${amount}`);
  return parts.length > 0 ? parts.join('  ') : 'Free';
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return s % 60 === 0 ? `${m}m` : `${m}m ${s % 60}s`;
  const h = Math.floor(m / 60);
  return m % 60 === 0 ? `${h}h` : `${h}h ${m % 60}m`;
}

export const ERROR_TEXT: Record<string, string> = {
  'keel-rigged': 'The Keelstone is already rigged.',
  'not-buildable-here': 'That cannot be built on this island.',
  'outside-grid': 'That is off the island.',
  'tile-not-open': 'That tile is not open ground.',
  'tile-occupied': 'Something is already there.',
  'cannot-turn': 'It is the same both ways round.',
  'no-room-to-turn': 'There is no room to turn it here. Move it somewhere clearer first.',
  'needs-node': 'That building needs its own kind of ground.',
  'needs-edge': 'That works over the side: it has to stand at the edge of the island.',
  'cannot-afford': 'Not enough goods for that.',
  'no-such-building': 'That building is gone.',
  'same-building': '',
  'different-buildings': 'Only matching buildings of the same level merge.',
  'max-level': 'Already at the highest level.',
  'cannot-pause': 'That building cannot be switched off.',
  'bad-crew': 'Every job needs someone on it.',
  'not-broken': 'Nothing is broken there.',
  'nothing-found': 'Nothing has turned up there yet.',
  'not-a-dwelling': 'Only Roosts can be promoted.',
  'max-tier': 'They cannot rise any higher on this island.',
  'island-too-small': 'They will only settle on a bigger home. Join more islands to it.',
  'no-such-milestone': 'No such milestone.',
  'no-challenge': 'There is no challenge set.',
  'not-reached': 'Not reached yet.',
  'already-claimed': 'Already claimed.',
  'no-such-trader': 'That ship has moved on.',
  'no-such-perk': 'No such thing to buy.',
  'sprint-over': 'The Sprint is over.',
  'not-wanted': 'The ship does not take that.',
  'nothing-to-load': 'None to load.',
  'no-such-step': 'No such reward.',
  'perk-maxed': 'That is as good as it gets.',
  'not-enough-renown': 'Not enough Renown yet.',
  'needs-unmet': 'Meet their needs fully first.',
  'no-trading-post': 'Build a Mooring first.',
  'bad-trade': 'Nothing to trade: too little offered, or no room for what you would get.',
  'no-crate': 'No crate waiting.',
  'no-such-island': 'You do not hold that island.',
  'no-dock': 'Build a Skydock there first.',
  'no-such-ship': 'That ship is gone.',
  'ship-busy': 'That ship is already out.',
  'bad-sector': 'Pick a direction.',
  'already-there': 'Home is already there.',
  'under-way': 'Home is already under sail.',
  'bad-range': 'Pick how far to look.',
  'not-sighted': 'Nobody has seen that island yet.',
  'bad-route': 'A route needs two different islands you hold.',
  'ship-idle': 'That ship is not on a route.',
  'dock-in-use': 'Your ships need this Skydock. Build another first.',
  'is-home': 'Home stays where it is. Other islands come to it.',
  'keel-unrigged': 'Rig that island’s Keelstone first.',
  'home-unrigged': 'Rig home’s Keelstone first: it is what other islands are made fast to.',
  'already-sailing': 'Another island is already under sail.',
  'bad-berth': 'It has to touch home’s edge there.',
  'no-blocker': 'Nothing to clear there.',
  'not-frontier': 'Clear a path to it first.',
  'already-clearing': 'Already being cleared.',
  'no-free-crew': 'Your crew is busy.',
  'crew-idle': 'That crew is not clearing anything.',
  'keel-unreachable': 'Clear a path to the Keelstone first.',
  'nothing-to-deliver': 'Nothing the Keelstone needs right now.',
};

/**
 * The three jobs inside each workplace: bringing in, working, sending out.
 * Names only; how each is going comes from the game's own numbers.
 */
export const JOBS: Record<string, readonly [string, string, string]> = {
  driftNet: ['Cast the nets', 'Haul in and sort', 'Stack the wood'],
  condenser: ['Split the fuel', 'Fire the still', 'Fill the casks'],
  skyGarden: ['Fill the cans', 'Tend and pick', 'Pack the baskets'],
  oreCollector: ['Wind up the ore', 'Break and sort', 'Bag the ore'],
  smelter: ['Feed the furnace', 'Smelt the ore', 'Stack the ingots'],
  cottonField: ['Tend the rows', 'Pick the cotton', 'Bale it'],
  loom: ['Spin the thread', 'Weave the cloth', 'Roll the bolts'],
  workshop: ['Forge the fittings', 'Reeve the blocks', 'Coil the rigging'],
  resinTap: ['Cut the bark', 'Gather the amber', 'Fill the jars'],
  lampworks: ['Shape the frames', 'Melt the amber', 'Light the lanterns'],
  grainTerrace: ['Water the terraces', 'Cut the grain', 'Bind the sheaves'],
  bakehouse: ['Grind the grain', 'Bake the bread', 'Rack the loaves'],
};
/**
 * What the crew at the middle of each room is seen doing: a pair of pictures of a worker,
 * `worker-<this>1` and `worker-<this>2` (tools/art/blender_people.py makes them).
 */
export const GESTURE: Record<string, string> = {
  driftNet: 'haul',
  condenser: 'stoke',
  skyGarden: 'gather',
  oreCollector: 'pick',
  smelter: 'stoke',
  cottonField: 'gather',
  loom: 'weave',
  workshop: 'hammer',
  resinTap: 'gather',
  lampworks: 'stir',
  grainTerrace: 'scythe',
  bakehouse: 'knead',
};
export const FALLBACK_GESTURE = 'hammer';

/** How the paint of a station moves while it is at work (RoomPicture.tsx). */
export type Motion = 'fire' | 'sway' | 'water' | 'glow' | 'spin' | 'none';
/** For each workplace, what its three stations do: bringing in, working, sending out. */
export const ROOM_MOTION: Record<string, readonly [Motion, Motion, Motion]> = {
  driftNet: ['sway', 'sway', 'none'],
  condenser: ['none', 'fire', 'water'],
  skyGarden: ['water', 'sway', 'none'],
  oreCollector: ['none', 'glow', 'none'],
  smelter: ['glow', 'fire', 'none'],
  cottonField: ['sway', 'sway', 'none'],
  loom: ['spin', 'sway', 'none'],
  workshop: ['none', 'none', 'none'],
  resinTap: ['none', 'glow', 'glow'],
  lampworks: ['none', 'fire', 'glow'],
  grainTerrace: ['water', 'sway', 'sway'],
  bakehouse: ['none', 'fire', 'none'],
};

/**
 * A tool that is lifted off a room's painting and brought down again while the room works. Where
 * its cut-out (`tool-<building>.png`) lies on the room's picture, in that picture's 1200 by 800
 * pixels, and its middle, which it grows from. Printed by tools/art/room_tools.py.
 */
export const ROOM_TOOL: Record<string, { x: number; y: number; w: number; h: number; midX: number; midY: number }> = {
  condenser: { x: 112, y: 275, w: 113, h: 105, midX: 170, midY: 325 },
  oreCollector: { x: 601, y: 348, w: 57, h: 68, midX: 628, midY: 378 },
};
export const ROOM_WIDTH = 1200;

/** What rises from a station while it is at work. */
export type Effect = 'fire' | 'sparks' | 'steam' | 'dust' | 'leaves' | 'lint' | 'none';
/** For each workplace, what its three stations give off: bringing in, working, sending out. */
export const STATION_EFFECT: Record<string, readonly [Effect, Effect, Effect]> = {
  driftNet: ['steam', 'dust', 'dust'],
  condenser: ['dust', 'fire', 'steam'],
  skyGarden: ['steam', 'leaves', 'leaves'],
  oreCollector: ['dust', 'dust', 'dust'],
  smelter: ['dust', 'fire', 'sparks'],
  cottonField: ['leaves', 'lint', 'lint'],
  loom: ['lint', 'lint', 'none'],
  workshop: ['fire', 'sparks', 'none'],
  resinTap: ['leaves', 'leaves', 'none'],
  lampworks: ['sparks', 'fire', 'sparks'],
  grainTerrace: ['steam', 'dust', 'dust'],
  bakehouse: ['dust', 'fire', 'steam'],
};
/** How each looks: its colour, how big a mote of it is, how high it rises, and whether the station glows. */
export const EFFECT_LOOK: Record<Exclude<Effect, 'none'>, { colour: string; size: number; rise: number; glow: boolean }> = {
  fire: { colour: '#FFB347', size: 5, rise: 40, glow: false },
  sparks: { colour: '#FFE066', size: 4, rise: 46, glow: false },
  steam: { colour: '#FFFFFF', size: 11, rise: 44, glow: false },
  dust: { colour: '#D9C7A3', size: 8, rise: 26, glow: false },
  leaves: { colour: '#9BE39F', size: 5, rise: 30, glow: false },
  lint: { colour: '#F5F1E6', size: 5, rise: 34, glow: false },
};
export const FALLBACK_JOBS: readonly [string, string, string] = ['Bring in materials', 'Do the work', 'Send out the goods'];

/**
 * The room inside each workplace: its floor, what stands at the middle of it, and what is
 * shown where materials arrive for a building that has nothing carried in.
 */
export const ROOMS: Record<string, { floor: string; coming: string; bench: string }> = {
  driftNet: { floor: '#5B6E7C', coming: '💨', bench: '🕸️' },
  condenser: { floor: '#3F5F73', coming: '💨', bench: '⚗️' },
  skyGarden: { floor: '#4E7048', coming: '☀️', bench: '🌿' },
  oreCollector: { floor: '#544B45', coming: '🪜', bench: '⛏️' },
  smelter: { floor: '#5A3A30', coming: '📦', bench: '🔥' },
  cottonField: { floor: '#6B7350', coming: '☀️', bench: '🌱' },
  loom: { floor: '#6A5068', coming: '📦', bench: '🧶' },
  workshop: { floor: '#4F4A44', coming: '📦', bench: '🔨' },
  resinTap: { floor: '#5E5236', coming: '☀️', bench: '🌳' },
  lampworks: { floor: '#4A4460', coming: '📦', bench: '🕯️' },
  grainTerrace: { floor: '#77693A', coming: '☀️', bench: '🌾' },
  bakehouse: { floor: '#6B4F38', coming: '📦', bench: '🍞' },
};

/** What a workplace turns up now and then. */
export const FINDS: Record<string, string> = {
  driftNet: 'A lost crate came in with the nets',
  condenser: 'A night of heavy mist filled the spare casks',
  skyGarden: 'A wild bush by the wall came into fruit',
  oreCollector: 'The diggers struck a rich seam',
  smelter: 'The slag heap gave up good metal',
  cottonField: 'A second flowering',
  loom: 'A bolt found at the back of the store',
  workshop: 'A chest of old tackle, good as new',
  resinTap: 'An old tree ran freely',
  lampworks: 'A shelf of lanterns thought broken was not',
  grainTerrace: 'A sheltered terrace ripened early',
  bakehouse: 'The night batch came out double',
};

/** What breaks at each of a workplace's three stations. */
export const BROKEN: Record<string, readonly [string, string, string]> = {
  driftNet: ['A net has torn', 'The sorting hooks are bent', 'The stacking sledge has lost a runner'],
  condenser: ['The splitting axe is blunt', 'The fire grate has cracked', 'A cask is leaking'],
  skyGarden: ['The water butt has sprung a leak', 'The ladders need new rungs', 'The baskets have split'],
  oreCollector: ['The winch rope has frayed', 'The hammers are worn', 'The sacks have split'],
  smelter: ['The charging door has jammed', 'The bellows have split', 'A mould has cracked'],
  cottonField: ['The hoes are blunt', 'The picking sacks have torn', 'The baling press has stuck'],
  loom: ['The spinning wheel has thrown its band', 'A warp thread has snapped', 'The rolling bar has cracked'],
  workshop: ['The anvil has come off its block', 'A pulley block has split', 'The coiling pegs have pulled out'],
  resinTap: ['The hatchet is blunt', 'The ladle has cracked', 'A jar has cracked'],
  lampworks: ['The pliers have sprung', 'The melting pot has cracked', 'The wicks are damp'],
  grainTerrace: ['The water butt has sprung a leak', 'The sickles are blunt', 'The binding twine has run out'],
  bakehouse: ['The millstone has cracked', 'The oven door has dropped', 'A cooling rack has collapsed'],
};

/**
 * How each season looks: its mark, the sky from top to horizon, and a wash laid over the ground.
 * Until there is seasonal art this is all that changes.
 */
export const SEASON_LOOK: Record<string, { icon: string; sky: [string, string, string]; wash: string; washOpacity: number }> = {
  spring: { icon: '🌧️', sky: ['#8FBFDC', '#BFE0EC', '#DCEBD8'], wash: '#7CCB6B', washOpacity: 0.14 },
  summer: { icon: '☀️', sky: ['#8FD0F0', '#BFE6F5', '#F6E3C5'], wash: '#FFE07A', washOpacity: 0.08 },
  autumn: { icon: '🍂', sky: ['#B9A9C9', '#E6C9B0', '#F4C38A'], wash: '#D9822B', washOpacity: 0.2 },
  winter: { icon: '❄️', sky: ['#A9BCD0', '#D5E0EA', '#EEF3F7'], wash: '#FFFFFF', washOpacity: 0.38 },
};

/** What falls through the air in each season: over the whole map, and only for show. */
export const SEASON_WEATHER: Record<string, { falls: 'rain' | 'leaves' | 'snow'; colour: string; opacity: number } | undefined> = {
  spring: { falls: 'rain', colour: '#DCEBFA', opacity: 0.55 },
  autumn: { falls: 'leaves', colour: '#E08A2B', opacity: 0.85 },
  winter: { falls: 'snow', colour: '#FFFFFF', opacity: 0.9 },
};

/** What a season does, in a line: "💧 +25%  🪨 −25%". */
export function seasonEffects(output: Readonly<Record<string, number>>): string {
  return Object.entries(output)
    .sort((a, b) => b[1] - a[1])
    .map(([good, factor]) => `${GOOD_ICON[good] ?? good} ${factor >= 1 ? '+' : '−'}${Math.round(Math.abs(factor - 1) * 100)}%`)
    .join('  ');
}
