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
  wispCollector: { colours: { top: '#F4F9FF', left: '#B9CBE0', right: '#D5E2F0' }, label: 'W' },
  condenser: { colours: { top: '#6EC1E4', left: '#3C86A8', right: '#539FC2' }, label: 'C' },
  dwelling: { colours: { top: '#F2B872', left: '#B67A39', right: '#D49852' }, label: 'D' },
  skyGarden: { colours: { top: '#8FD694', left: '#4E9A55', right: '#6BB872' }, label: 'G' },
  warehouse: { colours: { top: '#C9A27A', left: '#8A6A48', right: '#A98560' }, label: 'H' },
  oreCollector: { colours: { top: '#A9A9B8', left: '#6B6B7A', right: '#8A8A99' }, label: 'O' },
  smelter: { colours: { top: '#E07A5F', left: '#A04A35', right: '#C26048' }, label: 'S' },
};
export const FALLBACK_BUILDING = { colours: { top: '#CCCCCC', left: '#888888', right: '#AAAAAA' }, label: '?' };

export const BLOCKER_LOOK: Record<string, { top: string; side: string }> = {
  cloudbank: { top: '#FFFFFF', side: '#C9D6E2' },
  thickCloudbank: { top: '#B8C4D0', side: '#8A98A8' },
  overgrowth: { top: '#3E7D4A', side: '#2A5A34' },
  rockfall: { top: '#8C7B6B', side: '#5E5146' },
};
export const FALLBACK_BLOCKER = { top: '#999999', side: '#666666' };

export const GROUND = {
  plain: '#7CC47F',
  line: '#4E9A55',
  fertileSoil: '#9C7A4D',
  oreVein: '#7E8FA6',
};

export const NODE_COLOUR: Record<NodeKind, string> = {
  fertileSoil: '#C98A3C',
  oreVein: '#5B6F8C',
};

export const BEACON = { top: '#FFE066', left: '#C9A227', right: '#E6BE3F', dim: 0.55 };

export const GOOD_ICON: Record<string, string> = {
  wisps: '☁️',
  water: '💧',
  berries: '🫐',
  ore: '🪨',
  ingots: '🔩',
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
  completed: 'This island is complete.',
  'not-buildable-here': 'That cannot be built on this island.',
  'outside-grid': 'That is off the island.',
  'tile-not-open': 'That tile is not open ground.',
  'tile-occupied': 'Something is already there.',
  'needs-node': 'That building needs its own kind of ground.',
  'cannot-afford': 'Not enough goods.',
  'no-such-building': 'That building is gone.',
  'same-building': '',
  'different-buildings': 'Only matching buildings of the same level merge.',
  'max-level': 'Already at the highest level.',
  'cannot-pause': 'That building cannot be switched off.',
  'no-blocker': 'Nothing to clear there.',
  'not-frontier': 'Clear a path to it first.',
  'already-clearing': 'Already being cleared.',
  'no-free-crew': 'Your crew is busy.',
  'crew-idle': 'That crew is not clearing anything.',
  'beacon-unreachable': 'Clear a path to the Beacon first.',
  'nothing-to-deliver': 'Nothing the Beacon needs right now.',
};
