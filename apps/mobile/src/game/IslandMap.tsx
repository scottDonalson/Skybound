/**
 * The island, drawn with Skia. Grew out of the M0 spike.
 *
 * - One finger on a building picks it up; drop it on a twin to merge or on
 *   empty ground to move. One finger on anything else pans. Two fingers zoom.
 * - A Drift Crate hangs over the island when one has come in: a tap opens it,
 *   and it can be carried onto a crew clearing a blocker to speed them.
 * - A touch that does not travel is a tap, reported with the tile it landed on.
 * - Touch picks what is drawn: buildings are tested front to back against their
 *   outline, so one can be grabbed by its roof when its base is hidden.
 * - The island can be turned a quarter at a time to see behind what stands on
 *   it. The camera can also look straight down (a setting), where nothing
 *   hides anything else.
 *
 * Pan, zoom and the dragged building run on the UI thread through shared
 * values. React re-renders only when the island itself changes.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LayoutChangeEvent, Platform, StyleSheet, View as RNView } from 'react-native';
import {
  Atlas,
  Canvas,
  Circle,
  DashPathEffect,
  Path1DPathEffect,
  LinearGradient,
  RadialGradient,
  RoundedRect,
  vec,
  Group,
  Image as SkiaImage,
  ImageShader,
  Path,
  Rect,
  Skia,
  Text as SkiaText,
  matchFont,
  useClock,
  usePathValue,
  useRSXformBuffer,
  useRectBuffer,
  type SkFont,
  type SkImage,
  type SkPath,
  type SkPathBuilder,
} from '@shopify/react-native-skia';
import {
  GestureDetector,
  usePanGesture,
  usePinchGesture,
  useSimultaneousGestures,
} from 'react-native-gesture-handler';
import { Easing, useDerivedValue, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { NODE_KINDS, buildingAt, isEdgeTile, keelIndex, landBounds, leeOf, sizeOf, windOf, type Building, type GameDefs, type IslandDef, type Run, type View } from '@skybound/sim';
import {
  KEEL,
  BLOCKER_LOOK,
  BUILDING_LOOK,
  DWELLING_TIER_LABEL,
  FALLBACK_BLOCKER,
  FALLBACK_BUILDING,
  GROUND,
  NODE_COLOUR,
  SEASON_LOOK,
  SEASON_WEATHER,
  type BoxColours,
} from './look';
import { ArtLoader, GROUND_TILE, NO_ART, blockerPicture, buildingArt, cliffArt, groundArt, keelArt, type ArtSet } from './art';

// ---------------------------------------------------------------------------
// Geometry. Tile (0,0) is centred on the world origin.
//
// The camera's elevation decides two things: how squashed the ground is
// (its sine) and how tall anything standing on it looks (its cosine).
// ---------------------------------------------------------------------------

// A tile is wider than the buildings that stand on it, so a lane is left along every border for
// carts to run on. Pictures of buildings are drawn for a tile of ART_HALF and keep that size.
const TILE_W = 84;
const HALF_W = TILE_W / 2;
const ART_HALF = 32;
/** How wide a lane is drawn. */
const LANE = 9;
/**
 * The sheet of carts and buggies (traffic.png, made by tools/art/traffic.py): a row for each kind,
 * a column for each way it can be heading, every cell this many pixels square with the ground under
 * the vehicle's middle at the anchor.
 */
const TRAFFIC_CELL = 144;
const TRAFFIC_ANCHOR = { x: 72, y: 104 };
/** The rows are repeated for each tier of your people, in their colours. */
const TRAFFIC_ROWS_A_TIER = 6;
const TRAFFIC_TIERS = 3;
const TRAFFIC_ROW = { cartLoaded: 0, cartEmpty: 2, buggyLoaded: 4, buggyEmpty: 5 };
/** How fast traffic moves along a lane, in the map's units a second. */
const TRAFFIC_SPEED = 24;
/**
 * The Drift Crate under its balloon (crate.png, made by tools/art/crate.py): the picture's size, where
 * the ground under it is, and how big it is drawn. It is drawn larger than life, to be easy to take hold of.
 */
const CRATE_SIZE = { w: 192, h: 320 };
const CRATE_ANCHOR = { x: 96, y: 288 };
const CRATE_SCALE = 0.36;
/** How far above its ground the middle of the picture (box and balloon together) is, in the map's units. */
const CRATE_MIDDLE = 52;
/** And how far above its ground the box hangs: where a finger carrying it is pointing. */
const CRATE_BOX = 30;

/**
 * Where vehicle `i` of a fleet is at `seconds`: its place on the map and the column of the sheet
 * for the way it is heading. `segs` holds six numbers for each straight stretch of road (start,
 * end, length, column); `carts` five for each vehicle (its road's first stretch, how many
 * stretches, the road's length, how far along it started, its row of the sheet).
 */
function trafficAt(segs: number[], carts: number[], i: number, seconds: number): { x: number; y: number; col: number } {
  'worklet';
  const c = i * 5;
  const first = carts[c]!;
  const count = carts[c + 1]!;
  const total = carts[c + 2]!;
  let along = (carts[c + 3]! + seconds * TRAFFIC_SPEED) % total;
  for (let k = 0; k < count; k++) {
    const g = (first + k) * 6;
    const length = segs[g + 4]!;
    if (along <= length || k === count - 1) {
      const t = Math.min(1, along / length);
      return { x: segs[g]! + (segs[g + 2]! - segs[g]!) * t, y: segs[g + 1]! + (segs[g + 3]! - segs[g + 1]!) * t, col: segs[g + 5]! };
    }
    along -= length;
  }
  return { x: 0, y: 0, col: 0 };
}
// A home made of many islands is far wider than one: let the view pull right back.
const MIN_SCALE = 0.12;
const MAX_SCALE = 3;
const DRAG_LIFT = 26;
const TAP_SLOP = 8;

/** Ground squash at the angled view (a 2:1 diamond) and looking straight down. */
const SQUASH_ANGLED = 0.5;
const SQUASH_TOP_DOWN = 1;

const BOX_INSET = 0.72;
const BOX_W = HALF_W * BOX_INSET;
/** Ground left clear round a building, as a share of a tile, on each side. */
const MARGIN = (1 - BOX_INSET) / 2;
const BOX_BASE_HEIGHT = 12;
const BOX_HEIGHT_PER_LEVEL = 3;
const SLAB_HEIGHT = 10;
/** How thick the slab of rock under an island looks, at the angled view. */
const UNDERSIDE = 40;
/** How far the turf hangs over the top of the cliff. */
const LIP = 5;
/** Above this many tiles of land, only what is near the screen is drawn. */
const CULL_ABOVE = 140;
/** Distance between one carrier and the next along a road. */
const CARRIER_GAP = 90;

/**
 * How the grid lies on the screen: where one tile along x, and one tile along y, moves a thing.
 * From a corner (the four quarter views) a tile is a diamond; from a side (the four views between
 * them, an eighth of a turn on) it is seen square on, as a rectangle.
 */
interface Lens {
  xx: number;
  xy: number;
  yx: number;
  yy: number;
}

/** Where a point of the grid is on screen. Tile (0, 0) is centred on the origin. */
function at(lens: Lens, x: number, y: number): { x: number; y: number } {
  return { x: x * lens.xx + y * lens.yx, y: x * lens.xy + y * lens.yy };
}

/** The outline of one tile, round its middle at (cx, cy). */
function tileShape(path: SkPathBuilder, lens: Lens, cx: number, cy: number) {
  const a = at(lens, 0.5, 0.5);
  const b = at(lens, 0.5, -0.5);
  path.moveTo(cx - a.x, cy - a.y);
  path.lineTo(cx + b.x, cy + b.y);
  path.lineTo(cx + a.x, cy + a.y);
  path.lineTo(cx - b.x, cy - b.y);
  path.close();
}

interface BoxPaths {
  top: SkPath;
  left: SkPath;
  right: SkPath;
  height: number;
  /** The highest point of its top, on screen. */
  roof: number;
}

/**
 * A box standing on the ground round the origin, reaching `ax` tiles either way along x and `ay`
 * along y: its top, and the walls that face the viewer. From a corner that is one on the left and
 * one on the right; from a side it is the one in front, which goes in `right`.
 */
function prism(lens: Lens, ax: number, ay: number, height: number): BoxPaths {
  const ring: [number, number][] = [[-ax, -ay], [ax, -ay], [ax, ay], [-ax, ay]];
  const corner = ([dx, dy]: [number, number], up: number): [number, number] => {
    const p = at(lens, dx, dy);
    return [p.x, p.y - up];
  };
  const left = Skia.PathBuilder.Make();
  const right = Skia.PathBuilder.Make();
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % 4]!;
    // The middle of a side is also which way it faces.
    const facing = at(lens, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    if (facing.y <= 0.5) return;
    const wall = facing.x < -0.5 ? left : right;
    [corner(a, height), corner(b, height), corner(b, 0), corner(a, 0)].forEach(([x, y], n) => (n === 0 ? wall.moveTo(x, y) : wall.lineTo(x, y)));
    wall.close();
  });
  const top = ring.map(c => corner(c, height));
  return { top: poly(top), left: left.build(), right: right.build(), height, roof: Math.min(...top.map(p => p[1])) };
}

interface Geometry extends Lens {
  /** Names this geometry, for what is worked out once and kept. */
  key: string;
  /** Seen from a side, not from a corner. */
  half: boolean;
  /** Half a tile's height on screen, seen from a corner. */
  halfH: number;
  boxH: number;
  /** How much of a thing's height shows: 1 at the angled view, 0 straight down. */
  rise: number;
  slab: BoxPaths;
}

const geometries = new Map<string, Geometry>();
function geometryFor(squash: number, half: boolean): Geometry {
  const key = `${squash}|${half ? 'side' : 'corner'}`;
  let geo = geometries.get(key);
  if (geo) return geo;
  const halfH = HALF_W * squash;
  const boxH = halfH * BOX_INSET;
  const angled = Math.sqrt(1 - SQUASH_ANGLED * SQUASH_ANGLED);
  const rise = Math.sqrt(Math.max(0, 1 - squash * squash)) / angled;
  // A tile is as long across its corners as it is wide times the root of two.
  const lens: Lens = half
    ? { xx: 0, xy: Math.SQRT2 * halfH, yx: -Math.SQRT2 * HALF_W, yy: 0 }
    : { xx: HALF_W, xy: halfH, yx: -HALF_W, yy: halfH };
  geo = { ...lens, key, half, halfH, boxH, rise, slab: prism(lens, 0.5, 0.5, SLAB_HEIGHT * rise) };
  geometries.set(key, geo);
  return geo;
}

const labelFont: SkFont | null = (() => {
  try {
    return matchFont({
      fontFamily: Platform.select({ ios: 'Helvetica', default: 'sans-serif' }),
      fontSize: 11,
      fontWeight: 'bold',
    });
  } catch {
    return null;
  }
})();

const labelWidths = new Map<string, number>();
function labelWidth(text: string): number {
  if (!labelFont) return 0;
  let width = labelWidths.get(text);
  if (width === undefined) {
    width = labelFont.measureText(text).width;
    labelWidths.set(text, width);
  }
  return width;
}

/** How far the middle of a footprint is from the middle of its corner tile, on screen. */
function footOffset(w: number, h: number, lens: Lens): { x: number; y: number } {
  return at(lens, (w - 1) / 2, (h - 1) / 2);
}

const sizedBoxes = new Map<string, BoxPaths>();
/** A box standing on a footprint of w by h tiles, drawn round the footprint's middle. */
function sizedBox(geo: Geometry, w: number, h: number, level: number): BoxPaths {
  const key = `${geo.key}|${w}|${h}|${level}`;
  let box = sizedBoxes.get(key);
  if (box) return box;
  box = prism(geo, w / 2 - MARGIN, h / 2 - MARGIN, (BOX_BASE_HEIGHT + level * BOX_HEIGHT_PER_LEVEL) * geo.rise);
  sizedBoxes.set(key, box);
  return box;
}

/** A pointer hanging over whatever is selected, its tip at the origin. */
let marker: SkPath | null = null;
const markerPath = (): SkPath => (marker ??= poly([[-9, -13], [9, -13], [0, 0]]));

const footPaths = new Map<string, SkPath>();
/** The outline of a footprint on the ground, drawn round the middle of its corner tile. */
function footPath(geo: Geometry, w: number, h: number): SkPath {
  const key = `${geo.key}|${w}|${h}`;
  let path = footPaths.get(key);
  if (!path) {
    const corner = (dx: number, dy: number): [number, number] => {
      const p = at(geo, dx, dy);
      return [p.x, p.y];
    };
    path = poly([corner(-0.5, -0.5), corner(w - 0.5, -0.5), corner(w - 0.5, h - 0.5), corner(-0.5, h - 0.5)]);
    footPaths.set(key, path);
  }
  return path;
}

/**
 * Which building is under a point, judged by what is drawn.
 * @param occupancy per tile: a code whose last digit is the level, or 0 when empty
 */
function pickBuilding(
  wx: number,
  wy: number,
  occupancy: number[],
  grid: number,
  halfH: number,
  boxH: number,
  rise: number,
  half: boolean
): number {
  'worklet';
  if (half) {
    // Seen from a side: the nearest row is the one furthest along x, and a box is a plain rectangle.
    const wide = Math.SQRT2 * HALF_W;
    const deep = Math.SQRT2 * halfH;
    for (let x = grid - 1; x >= 0; x--) {
      for (let y = 0; y < grid; y++) {
        const tile = y * grid + x;
        const code = occupancy[tile] ?? 0;
        if (code === 0) continue;
        const dx = wx + y * wide;
        const dy = wy - x * deep;
        if (Math.abs(dx) > wide / 2) continue;
        const height = (BOX_BASE_HEIGHT + (code % 10) * BOX_HEIGHT_PER_LEVEL) * rise;
        if (dy >= -height - deep / 2 && dy <= deep / 2) return tile;
      }
    }
    return -1;
  }
  for (let depth = 2 * (grid - 1); depth >= 0; depth--) {
    for (let x = Math.min(depth, grid - 1); x >= 0; x--) {
      const y = depth - x;
      if (y >= grid) break;
      const tile = y * grid + x;
      const code = occupancy[tile] ?? 0;
      if (code === 0) continue;
      const dx = wx - (x - y) * HALF_W;
      const dy = wy - (x + y) * halfH;
      const ax = Math.abs(dx);
      if (ax > BOX_W) continue;
      const slope = boxH * (1 - ax / BOX_W);
      const height = (BOX_BASE_HEIGHT + (code % 10) * BOX_HEIGHT_PER_LEVEL) * rise;
      if (dy >= -height - slope && dy <= slope) return tile;
    }
  }
  return -1;
}

// ---------------------------------------------------------------------------
// Sprites
// ---------------------------------------------------------------------------

const STATUS_COLOUR: Record<string, string> = {
  'no-input': '#FF9F1C',
  'storage-full': '#3A86FF',
  'no-workers': '#E63946',
  paused: '#C5CCD3',
};

// ---------------------------------------------------------------------------
// Art, drawn in code. Every building is a box of walls with something on top
// that says what it is; height says its level. Everything that stands up is
// scaled by `rise`, so looking straight down it lies flat.
// ---------------------------------------------------------------------------

type Layer =
  | { path: SkPath; color: string; opacity?: number }
  | { cx: number; cy: number; r: number; color: string; opacity?: number };

function poly(points: [number, number][]): SkPath {
  const b = Skia.PathBuilder.Make();
  points.forEach(([x, y], i) => (i === 0 ? b.moveTo(x, y) : b.lineTo(x, y)));
  b.close();
  return b.build();
}

/** An upright post standing at (x, y), `height` tall. */
function post(x: number, y: number, height: number, width: number, color: string): Layer {
  return { path: poly([[x - width / 2, y - height], [x + width / 2, y - height], [x + width / 2, y], [x - width / 2, y]]), color };
}

/** A four-sided roof over a diamond of half-size (w, h) whose corners sit at height `y`. */
function hipRoof(w: number, h: number, y: number, height: number, light: string, mid: string, dark: string): Layer[] {
  const apex: [number, number] = [0, y - height];
  return [
    { path: poly([[-w, y], [0, y - h], apex]), color: light },
    { path: poly([[0, y - h], [w, y], apex]), color: light },
    { path: poly([[-w, y], [0, y + h], apex]), color: dark },
    { path: poly([[w, y], [0, y + h], apex]), color: mid },
  ];
}

/** A small box standing on a point: for chimneys, crates and towers. */
function smallBox(cx: number, cy: number, w: number, h: number, height: number, top: string, left: string, right: string): Layer[] {
  return [
    { path: poly([[cx - w, cy - height], [cx, cy + h - height], [cx, cy + h], [cx - w, cy]]), color: left },
    { path: poly([[cx + w, cy - height], [cx, cy + h - height], [cx, cy + h], [cx + w, cy]]), color: right },
    { path: poly([[cx, cy - h - height], [cx + w, cy - height], [cx, cy + h - height], [cx - w, cy - height]]), color: top },
  ];
}

const ROOF_BY_TIER = [
  { light: '#E8A05C', mid: '#C97B3F', dark: '#A8612E' },
  { light: '#7FA8E8', mid: '#5681C9', dark: '#3F65A8' },
  { light: '#B79CED', mid: '#8E6FD1', dark: '#6F52B0' },
];

/** What stands on a building's walls. `y` is the height of the top of the walls. */
function topper(type: string, tier: number, geo: Geometry, y: number, fw = 1, fh = 1, grown = 1): Layer[] {
  const r = geo.rise;
  const h = geo.boxH;
  const w = BOX_W;
  switch (type) {
    case 'dwelling': {
      const roof = ROOF_BY_TIER[Math.min(tier, ROOF_BY_TIER.length - 1)]!;
      return hipRoof(w, h, y, 13 * r, roof.light, roof.mid, roof.dark);
    }
    case 'driftNet':
      return [
        post(0, y, 24 * r, 2.5, '#6B4F2E'),
        { path: poly([[1, y - 24 * r], [1, y - 5 * r - 1], [15, y - 2 * r + 2]]), color: '#F3EBD3', opacity: 0.92 },
        { path: poly([[-1, y - 24 * r], [-1, y - 5 * r - 1], [-15, y - 2 * r + 2]]), color: '#E2D8BA', opacity: 0.92 },
      ];
    case 'condenser':
      return [
        { cx: 0, cy: y - 3 * r, r: 11, color: '#8ED3EE' },
        { cx: -3, cy: y - 3 * r - 3, r: 4, color: '#DDF4FC', opacity: 0.9 },
      ];
    case 'skyGarden':
      return [
        { cx: -8, cy: y + 2, r: 6.5, color: '#3E9B4B' },
        { cx: 7, cy: y + 1, r: 6.5, color: '#4CAF50' },
        { cx: 0, cy: y - 4 * r - 2, r: 7, color: '#66BB6A' },
        { cx: -2, cy: y - 4 * r - 3, r: 1.8, color: '#5B4BC4' },
        { cx: 6, cy: y, r: 1.8, color: '#5B4BC4' },
        { cx: -8, cy: y + 3, r: 1.8, color: '#5B4BC4' },
      ];
    case 'windbreak':
      // A tall panel of cloth stretched between two posts, bellied by the wind.
      return [
        post(-11, y + 2, 24 * r, 2.4, '#5E4A2C'),
        post(11, y + 2, 24 * r, 2.4, '#5E4A2C'),
        { path: poly([[-10, y + 1 - 22 * r], [10, y + 1 - 22 * r], [12, y - 11 * r], [10, y - 1], [-10, y - 1], [-8, y - 11 * r]]), color: '#EDE3C8' },
        { path: poly([[-9, y - 14 * r], [11, y - 14 * r], [11.5, y - 12 * r], [-8.5, y - 12 * r]]), color: '#C7B88F' },
        { path: poly([[-9, y - 7 * r], [10.5, y - 7 * r], [10.5, y - 5 * r], [-9, y - 5 * r]]), color: '#C7B88F' },
      ];
    case 'warehouse':
      return [
        ...smallBox(-5, y - 1, w * 0.42, h * 0.42, 8 * r, '#D9B88C', '#8A6A48', '#A98560'),
        ...smallBox(7, y + 3, w * 0.3, h * 0.3, 5 * r, '#E3C79E', '#93714D', '#B38E66'),
      ];
    case 'oreCollector':
      return [
        { path: poly([[-10, y + 1], [-7, y + 1], [1.5, y - 22 * r], [-1.5, y - 22 * r]]), color: '#4A4A57' },
        { path: poly([[10, y + 1], [7, y + 1], [-1.5, y - 22 * r], [1.5, y - 22 * r]]), color: '#5E5E6C' },
        { cx: 0, cy: y + 3, r: 4.5, color: '#7E8FA6' },
      ];
    case 'smelter':
      return [
        ...smallBox(5, y - 3, w * 0.24, h * 0.24, 18 * r, '#5A3B32', '#3B2620', '#4A3029'),
        { cx: -6, cy: y + 2, r: 5, color: '#FF8A3D' },
        { cx: -6, cy: y + 2, r: 2.5, color: '#FFE08A' },
      ];
    case 'cottonField':
      return [
        { cx: -8, cy: y + 1, r: 5, color: '#FFFFFF' },
        { cx: 0, cy: y - 3 * r - 1, r: 5.5, color: '#FFF3F8' },
        { cx: 8, cy: y + 1, r: 5, color: '#FFFFFF' },
        { cx: 0, cy: y + 5, r: 4.5, color: '#FCE4EE' },
      ];
    case 'loom': {
      // Corners of the real footprint at the top of the walls, shrunk by what the topper is later grown by.
      const ax = fw / 2 - MARGIN;
      const ay = fh / 2 - MARGIN;
      const at = (dx: number, dy: number): [number, number] => [((dx - dy) * HALF_W) / grown, y + ((dx + dy) * geo.halfH) / grown];
      const north = at(-ax, -ay);
      const east = at(ax, -ay);
      const south = at(ax, ay);
      const west = at(-ax, ay);
      const apex: [number, number] = [0, y - 8 * r];
      return [
        { path: poly([west, north, apex]), color: '#C9B6F2' },
        { path: poly([north, east, apex]), color: '#C9B6F2' },
        { path: poly([west, south, apex]), color: '#8368C4' },
        { path: poly([east, south, apex]), color: '#A48BE0' },
        { path: poly([[-7, y + 5], [7, y + 5], [7, y + 8], [-7, y + 8]]), color: '#F4F0FF' },
      ];
    }
    case 'workshop':
      return [
        { cx: 0, cy: y - 2 * r, r: 9.5, color: '#8D6E1F' },
        { cx: 0, cy: y - 2 * r, r: 6, color: '#F4D35E' },
        { cx: 0, cy: y - 2 * r, r: 2.2, color: '#8D6E1F' },
      ];
    case 'tradingPost':
      return [
        post(-2, y, 26 * r, 2.5, '#2E5E59'),
        { path: poly([[-1, y - 26 * r], [14, y - 21 * r], [-1, y - 16 * r]]), color: '#FFD166' },
      ];
    case 'observatory':
      return [
        ...smallBox(0, y - 1, w * 0.32, h * 0.32, 22 * r, '#8FA0E8', '#34408A', '#4755A5'),
        { cx: 0, cy: y - 22 * r - 2, r: 5, color: '#C9D4FF' },
      ];
    case 'dock':
      return [
        { path: poly([[-15, y - 2], [15, y - 2], [9, y + 5], [-9, y + 5]]), color: '#7A4A2A' },
        post(0, y - 2, 20 * r, 2.2, '#5A3A22'),
        { path: poly([[1, y - 2 - 20 * r], [1, y - 5], [13, y - 5]]), color: '#FFFFFF', opacity: 0.95 },
      ];
    case 'shipyard':
      return [
        post(-11, y + 2, 16 * r, 2.2, '#2F5570'),
        post(11, y + 2, 16 * r, 2.2, '#2F5570'),
        { path: poly([[-12, y - 16 * r], [12, y - 16 * r], [12, y - 16 * r + 2.5], [-12, y - 16 * r + 2.5]]), color: '#2F5570' },
        { path: poly([[-12, y - 1], [12, y - 1], [7, y + 5], [-7, y + 5]]), color: '#8A5A34' },
      ];
    case 'resinTap':
      return [
        post(0, y + 2, 12 * r, 3.5, '#6B4423'),
        { cx: 0, cy: y - 13 * r - 2, r: 10.5, color: '#D98A1E' },
        { cx: -3, cy: y - 13 * r - 5, r: 4, color: '#F5B94A' },
      ];
    case 'lampworks':
      return [
        post(0, y + 1, 12 * r, 2.5, '#6B5320'),
        { cx: 0, cy: y - 12 * r - 3, r: 10, color: '#FFE9A8', opacity: 0.45 },
        { cx: 0, cy: y - 12 * r - 3, r: 5.5, color: '#FFC93C' },
      ];
    case 'grainTerrace':
      return [
        { cx: -9, cy: y + 1, r: 3.2, color: '#D4B93A' },
        { cx: -3, cy: y - 2, r: 3.2, color: '#E3C94A' },
        { cx: 3, cy: y + 1, r: 3.2, color: '#D4B93A' },
        { cx: 9, cy: y - 1, r: 3.2, color: '#E3C94A' },
        { cx: 0, cy: y + 5, r: 3.2, color: '#C9AD2F' },
      ];
    case 'bakehouse':
      return [
        { cx: -3, cy: y - 2 * r, r: 9.5, color: '#C98B5A' },
        { cx: -3, cy: y - 2 * r + 2, r: 3.5, color: '#3B2416' },
        ...smallBox(8, y - 1, w * 0.18, h * 0.18, 13 * r, '#8A5A3A', '#5E3B24', '#74492D'),
      ];
    default:
      return [];
  }
}

const toppers = new Map<string, Layer[]>();
function topperFor(type: string, tier: number, level: number, geo: Geometry, y: number, fw = 1, fh = 1, grown = 1): Layer[] {
  const key = `${geo.halfH}|${type}|${tier}|${level}|${fw}|${fh}`;
  let made = toppers.get(key);
  if (!made) toppers.set(key, (made = topper(type, tier, geo, y, fw, fh, grown)));
  return made;
}

function Layers({ layers }: { layers: Layer[] }) {
  return (
    <>
      {layers.map((layer, i) =>
        'path' in layer ? (
          <Path key={i} path={layer.path} color={layer.color} opacity={layer.opacity ?? 1} />
        ) : (
          <Circle key={i} cx={layer.cx} cy={layer.cy} r={layer.r} color={layer.color} opacity={layer.opacity ?? 1} />
        )
      )}
    </>
  );
}

// Every cue on the map that is told by colour is told by shape as well, for eyes that cannot
// tell the colours apart. A stalled building's mark, drawn round the origin:
//   square: storage is full      triangle: an input has run out
//   cross: no workers            two bars: switched off
const marks = new Map<string, SkPath>();
function markPath(status: string): SkPath {
  let path = marks.get(status);
  if (path) return path;
  const b = Skia.PathBuilder.Make();
  const bar = (x0: number, y0: number, x1: number, y1: number) => {
    b.moveTo(x0, y0);
    b.lineTo(x1, y0);
    b.lineTo(x1, y1);
    b.lineTo(x0, y1);
    b.close();
  };
  if (status === 'storage-full') bar(-3, -3, 3, 3);
  else if (status === 'no-input') {
    b.moveTo(0, -3.6);
    b.lineTo(3.8, 3);
    b.lineTo(-3.8, 3);
    b.close();
  } else if (status === 'no-workers') {
    // A cross: two bars turned on their corners.
    for (const sign of [1, -1]) {
      b.moveTo(-3.4, -2.3 * sign);
      b.lineTo(-2.3, -3.4 * sign);
      b.lineTo(3.4, 2.3 * sign);
      b.lineTo(2.3, 3.4 * sign);
      b.close();
    }
  } else {
    bar(-3, -3.2, -0.9, 3.2);
    bar(0.9, -3.2, 3, 3.2);
  }
  path = b.build();
  marks.set(status, path);
  return path;
}

/** A level pip that points up (the layout is helping) or down (hauling is costing), round the origin. */
const arrowPips = new Map<number, SkPath>();
function arrowPip(direction: 1 | -1): SkPath {
  let path = arrowPips.get(direction);
  if (!path) arrowPips.set(direction, (path = poly([[0, -2.9 * direction], [2.7, 2.2 * direction], [-2.7, 2.2 * direction]])));
  return path;
}

let crossPath: SkPath | null = null;
let plusPath: SkPath | null = null;
/** "Not here", for the drop target. */
const dropCross = (): SkPath => (crossPath ??= poly([[-9, -6], [-6, -9], [0, -3], [6, -9], [9, -6], [3, 0], [9, 6], [6, 9], [0, 3], [-6, 9], [-9, 6], [-3, 0]]));
/** "These two become one", for the drop target. */
const dropPlus = (): SkPath => (plusPath ??= poly([[-2.2, -9], [2.2, -9], [2.2, -2.2], [9, -2.2], [9, 2.2], [2.2, 2.2], [2.2, 9], [-2.2, 9], [-2.2, 2.2], [-9, 2.2], [-9, -2.2], [-2.2, -2.2]]));

/** How a picture is laid out, in its own pixels. The same numbers as tools/art/art.py. */
/** The height of the cliff's picture in its own pixels. The same number as tools/art/cliff.py. */
const CLIFF_HEIGHT = 192;
const ART_TILE = 256;
/** Room in a picture below its ground's nearest corner, for what hangs over the island's edge. */
const ART_FOOT = 128;

/**
 * A picture of something standing on w by h tiles, drawn round the middle of them. Its ground is
 * as wide as the tiles, with the same room spare on each side and ART_FOOT below the nearest corner,
 * as in the templates. `mirrored` flips it left to right, for a long building turned the other way.
 */
function Picture({ image, w, h, mirrored = false, opacity = 1, fill = false }: { image: SkImage; w: number; h: number; mirrored?: boolean; opacity?: number; /** Drawn to cover its whole tile, lanes and all: for cloud, which leaves no way through. */ fill?: boolean }) {
  const half = fill ? HALF_W : ART_HALF;
  const scale = half / (ART_TILE / 2);
  const width = image.width() * scale;
  const height = image.height() * scale;
  const corner = ((w + h) / 2) * half * SQUASH_ANGLED;
  return (
    <Group transform={mirrored ? [{ scaleX: -1 }] : []} opacity={opacity}>
      <SkiaImage image={image} x={-width / 2} y={corner + ART_FOOT * scale - height} width={width} height={height} fit="fill" />
    </Group>
  );
}

const BuildingSprite = React.memo(function BuildingSprite({
  geo,
  type,
  level,
  status,
  tier,
  boosted,
  slowed,
  w = 1,
  h = 1,
  image = null,
  mirrored = false,
  tags = true,
}: {
  /** Whether to show the level and layout dots. A stalled mark is shown regardless. */
  tags?: boolean;
  geo: Geometry;
  type: string;
  level: number;
  status?: string;
  tier?: number;
  boosted?: boolean;
  /** Losing output to carrying its inputs a long way. */
  slowed?: boolean;
  /** Tiles it stands on. It is drawn round the middle of them. */
  w?: number;
  h?: number;
  /** A picture of it, used in place of the drawn shape when looking from an angle. */
  image?: SkImage | null;
  mirrored?: boolean;
}) {
  const look = BUILDING_LOOK[type] ?? FALLBACK_BUILDING;
  const box = sizedBox(geo, w, h, Math.min(Math.max(level, 1), 4));
  const paused = status === 'paused';
  // What stands on a bigger building is drawn bigger, about the top of its walls.
  const grown = w * h >= 4 ? 1.6 : w * h >= 2 ? 1.25 : 1;
  const layers = topperFor(type, tier ?? 0, level, geo, -box.height, w, h, grown);
  const topperTransform = [{ translateY: -box.height }, { scale: grown }, { translateY: box.height }];
  // Looking straight down nothing stands up to tell buildings apart, so they keep a letter.
  const flat = geo.rise < 0.2;
  const letter = type === 'dwelling' ? DWELLING_TIER_LABEL[tier ?? 0] ?? look.label : look.label;
  const topperTop = layers.reduce(
    (top, layer) => Math.min(top, 'path' in layer ? layer.path.getBounds().y : layer.cy - layer.r),
    -box.height
  );
  const pictured = image !== null && !flat;
  // A picture can be any height; its tag goes a fixed way above where the walls would have ended.
  const tallest = pictured ? box.roof - 30 : Math.min(box.roof, -box.height + (topperTop + box.height) * grown);
  const stalled = status ? STATUS_COLOUR[status] ?? null : null;
  const lead = stalled ? 9 : 0;
  const tagW = level * 6 + lead + 5;
  const tagY = flat ? 15 : tallest - 9;
  return (
    <Group opacity={paused ? 0.55 : 1}>
      {pictured ? (
        <Picture image={image} w={w} h={h} mirrored={mirrored} />
      ) : (
        <>
          <Path path={box.left} color={look.colours.left} />
          <Path path={box.right} color={look.colours.right} />
          <Path path={box.top} color={look.colours.top} />
          <Group transform={topperTransform}>
            <Layers layers={layers} />
          </Group>
        </>
      )}
      {flat && labelFont && (
        <SkiaText font={labelFont} text={letter} x={-labelWidth(letter) / 2} y={4} color="#1F2430" />
      )}
      {/* A tag over the roof, where nothing in front can hide it: a mark when stalled (its shape says why), then a pip for each level: an arrow up in gold when the layout gives a bonus, an arrow down in red when hauling costs it. A plain level 1 building has nothing to say and gets none. */}
      {(stalled || (tags && (level > 1 || boosted || slowed))) && (
        <>
          <RoundedRect x={-tagW / 2} y={tagY - 5} width={tagW} height={10} r={5} color="#1F2430" opacity={0.85} />
          {stalled && status && (
            <Group transform={[{ translateX: -tagW / 2 + 6 }, { translateY: tagY }]}>
              <Path path={markPath(status)} color={stalled} />
            </Group>
          )}
          {Array.from({ length: level }, (_, i) =>
            boosted || slowed ? (
              <Group key={i} transform={[{ translateX: -tagW / 2 + lead + 5.5 + i * 6 }, { translateY: tagY }]}>
                <Path path={arrowPip(boosted ? 1 : -1)} color={boosted ? '#FFD166' : '#F2A29B'} />
              </Group>
            ) : (
              <Circle key={i} cx={-tagW / 2 + lead + 5.5 + i * 6} cy={tagY} r={2.1} color="#FFFFFF" />
            )
          )}
        </>
      )}
    </Group>
  );
});

/** What a blocker looks like on top of its slab. */
function blockerArt(blocker: string, geo: Geometry, y: number, top: string, side: string): Layer[] {
  const r = geo.rise;
  switch (blocker) {
    case 'cloudbank':
    case 'thickCloudbank': {
      const thick = blocker === 'thickCloudbank';
      return [
        { cx: -11, cy: y + 4, r: 9, color: side },
        { cx: 11, cy: y + 4, r: 8.5, color: side },
        { cx: 0, cy: y + 7, r: 9, color: side },
        { cx: -10, cy: y + 1, r: 8.5, color: top },
        { cx: 10, cy: y + 1, r: 8, color: top },
        { cx: 0, cy: y - 4 * r - 1, r: thick ? 11.5 : 10.5, color: top },
        { cx: 1, cy: y + 4, r: 8.5, color: top },
      ];
    }
    case 'overgrowth':
      return [
        { cx: -12, cy: y + 2, r: 8, color: '#2F6B3A' },
        { cx: 11, cy: y + 2, r: 8, color: '#3E8A4B' },
        { cx: 0, cy: y - 6 * r - 1, r: 10, color: '#4E9A55' },
        { cx: 1, cy: y + 7, r: 7.5, color: '#3E8A4B' },
        { cx: -4, cy: y - 6 * r - 4, r: 3, color: '#7CC47F' },
      ];
    case 'rockfall':
      return [
        { path: poly([[-18, y + 4], [-10, y - 9 * r - 2], [-1, y + 1], [-6, y + 9]]), color: '#7A6A5B' },
        { path: poly([[-2, y + 2], [6, y - 14 * r - 3], [17, y + 1], [9, y + 10]]), color: '#93826F' },
        { path: poly([[-8, y + 8], [0, y + 2], [7, y + 9], [0, y + 13]]), color: '#6B5D50' },
      ];
    case 'stormwall':
      return [
        { cx: -12, cy: y + 2, r: 11, color: '#3A2F5E' },
        { cx: 12, cy: y + 2, r: 10, color: '#3A2F5E' },
        { cx: 0, cy: y - 7 * r - 2, r: 14, color: '#5B4B8A' },
        { cx: 1, cy: y + 6, r: 11, color: '#4A3D75' },
        { path: poly([[1, y - 6 * r - 6], [-5, y + 3], [0, y + 3], [-3, y + 12], [6, y], [1, y]]), color: '#FFE066' },
      ];
    default:
      return [];
  }
}

const blockerArts = new Map<string, Layer[]>();

const HAZE = [0x8f, 0xa3, 0xb5];
const hazed = new Map<string, string>();
/** A colour faded toward the haze of things not yet in reach. */
function haze(colour: string): string {
  let out = hazed.get(colour);
  if (out) return out;
  const n = parseInt(colour.slice(1), 16);
  const parts = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v, i) => Math.round(v * 0.55 + HAZE[i]! * 0.45));
  out = '#' + parts.map(v => v.toString(16).padStart(2, '0')).join('');
  hazed.set(colour, out);
  return out;
}

/** A carrier as stamped along a road: a figure a little smaller than those at work. `grow` fattens it, for an outline. */
const carrierShapes = new Map<number, SkPath>();
function carrierPath(grow: number): SkPath {
  let shape = carrierShapes.get(grow);
  if (shape) return shape;
  const p = Skia.PathBuilder.Make();
  const s = 0.8 * grow;
  p.addCircle(0, -9 * 0.8, 2.6 * s);
  p.addRRect(Skia.RRectXY(Skia.XYWHRect(-2.8 * s, -6.2 * 0.8 - (grow - 1) * 2, 5.6 * s, 6.4 * s), 2 * s, 2 * s));
  shape = p.build();
  carrierShapes.set(grow, shape);
  return shape;
}

/**
 * A handcart as stamped along a road with its carrier, in parts so each can have its colour.
 * `side` is which side of the carrier it is on: -1 behind someone going one way, 1 the other.
 */
const cartShapes = new Map<string, SkPath>();
function cartPath(part: 'outline' | 'body' | 'wheels' | 'load', side: 1 | -1): SkPath {
  const key = part + side;
  let shape = cartShapes.get(key);
  if (shape) return shape;
  const p = Skia.PathBuilder.Make();
  const x = (from: number, to: number) => (side < 0 ? [-to, to - from] : [from, to - from]) as [number, number];
  if (part === 'outline') {
    const [bx, bw] = x(4, 17.5);
    p.addRRect(Skia.RRectXY(Skia.XYWHRect(bx, -12.5, bw, 12.5), 2.5, 2.5));
  } else if (part === 'body') {
    const [bx, bw] = x(5.5, 16);
    p.addRRect(Skia.RRectXY(Skia.XYWHRect(bx, -7.5, bw, 5), 1.5, 1.5));
    const [hx, hw] = x(2.5, 6);
    p.addRect(Skia.XYWHRect(hx, -6, hw, 1.4));
  } else if (part === 'wheels') {
    p.addCircle(side * 8, -1.9, 2.1);
    p.addCircle(side * 13.5, -1.9, 2.1);
  } else {
    const [lx, lw] = x(7, 14.5);
    p.addRRect(Skia.RRectXY(Skia.XYWHRect(lx, -11.5, lw, 4.2), 1, 1));
  }
  shape = p.build();
  cartShapes.set(key, shape);
  return shape;
}

/** The outline of one of your people, feet at the origin. Small: a tile is 64 across. */
let figureShape: SkPath | null = null;
function figurePath(): SkPath {
  if (figureShape) return figureShape;
  const p = Skia.PathBuilder.Make();
  p.addCircle(0, -10.5, 2.8);
  p.moveTo(-3.2, 0);
  p.lineTo(-3.2, -5.5);
  p.quadTo(-3.2, -8, 0, -8);
  p.quadTo(3.2, -8, 3.2, -5.5);
  p.lineTo(3.2, 0);
  p.close();
  figureShape = p.build();
  return figureShape;
}

/**
 * Someone at work: they dip and rise in time with the island's clock, each a little out of step
 * with the next. `still` is someone with nothing to do, who stands and is drawn fainter.
 */
function Toiler({ clock, x, y, step, colour, still = false }: { clock: SharedValue<number>; x: number; y: number; step: number; colour: string; still?: boolean }) {
  const transform = useDerivedValue(() => {
    const beat = still ? 0 : Math.abs(Math.sin((clock.value + step) * Math.PI));
    return [{ translateX: x }, { translateY: y - beat * 3 }];
  });
  return (
    <Group transform={transform} opacity={still ? 0.55 : 1}>
      <Path path={figurePath()} color="#1F2430" style="stroke" strokeWidth={1.6} />
      <Path path={figurePath()} color={colour} />
    </Group>
  );
}

/**
 * The sheet of the crew who clear blockers (crew.png, made by tools/art/crew.py): two rows for each
 * job (wound up, then struck), a column for each way they can face, as for the carts.
 */
const CREW_CELL = 112;
const CREW_ANCHOR = { x: 56, y: 92 };
const CREW_ROW: Record<string, number> = { cloudbank: 0, thickCloudbank: 0, stormwall: 0, overgrowth: 2, rockfall: 4 };

/** One of the crew at work on a blocker, at (x, y) from the middle of its tile, facing along `col`. They swing in time with the island's clock. */
function CrewMember({ sheet, clock, x, y, step, row, col }: { sheet: SkImage; clock: SharedValue<number>; x: number; y: number; step: number; row: number; col: number }) {
  const sprites = useRectBuffer(1, cell => {
    'worklet';
    const up = Math.abs(Math.sin((clock.value + step) * Math.PI)) > 0.5;
    cell.setXYWH(col * CREW_CELL, (row + (up ? 0 : 1)) * CREW_CELL, CREW_CELL, CREW_CELL);
  });
  const transforms = useMemo(() => {
    const scale = ART_HALF / (ART_TILE / 2);
    return [Skia.RSXform(scale, 0, x - CREW_ANCHOR.x * scale, y - CREW_ANCHOR.y * scale)];
  }, [x, y]);
  return <Atlas image={sheet} sprites={sprites} transforms={transforms} />;
}

const BlockerSprite = React.memo(function BlockerSprite({
  geo,
  blocker,
  frontier,
  hintColour,
  progress,
  image = null,
  clock,
  crew = null,
}: {
  /** The sheet of the clearing crew, where there is one. */
  crew?: SkImage | null;
  geo: Geometry;
  blocker: string;
  frontier: boolean;
  hintColour: string | null;
  progress: number | null;
  /** The island's work clock, for the crew clearing this. */
  clock?: SharedValue<number>;
  image?: SkImage | null;
}) {
  const look = BLOCKER_LOOK[blocker] ?? FALLBACK_BLOCKER;
  const top = -geo.slab.height;
  const key = `${geo.halfH}|${blocker}|${frontier}`;
  let art = blockerArts.get(key);
  if (!art) {
    art = blockerArt(blocker, geo, top, look.top, look.side);
    if (!frontier) art = art.map(layer => ({ ...layer, color: haze(layer.color) }));
    blockerArts.set(key, art);
  }
  const topColour = frontier ? look.top : haze(look.top);
  const sideColour = frontier ? look.side : haze(look.side);
  const pictured = image !== null && geo.rise >= 0.2;
  return (
    <Group>
      {pictured ? (
        <Picture image={image} w={1} h={1} opacity={frontier ? 1 : 0.6} fill />
      ) : (
        <>
          <Path path={geo.slab.left} color={sideColour} />
          <Path path={geo.slab.right} color={sideColour} />
          <Path path={geo.slab.top} color={topColour} />
          {/* Straight down there are no sides to tell one slab from the next. */}
          {geo.rise < 0.2 && <Path path={geo.slab.top} color={sideColour} style="stroke" strokeWidth={1.5} />}
          <Layers layers={art} />
        </>
      )}
      {hintColour && (
        <>
          <Circle cx={0} cy={top - 14 * geo.rise} r={6.5} color="#1F2430" />
          <Circle cx={0} cy={top - 14 * geo.rise} r={4.8} color={hintColour} />
        </>
      )}
      {progress !== null && clock && crew && geo.rise >= 0.2 ? (
        // The crew clearing it, at the two near edges of the tile and facing in toward it: from a
        // corner one faces up each edge, from a side both face straight in.
        <>
          <CrewMember sheet={crew} clock={clock} x={-HALF_W * 0.5} y={geo.halfH * 0.62} step={0} row={CREW_ROW[blocker] ?? 0} col={geo.half ? 6 : 3} />
          <CrewMember sheet={crew} clock={clock} x={HALF_W * 0.5} y={geo.halfH * 0.62} step={0.5} row={CREW_ROW[blocker] ?? 0} col={geo.half ? 6 : 2} />
        </>
      ) : progress !== null && clock ? (
        <>
          <Toiler clock={clock} x={-15} y={geo.halfH * 0.55} step={0} colour="#F2C14E" />
          <Toiler clock={clock} x={13} y={geo.halfH * 0.6} step={0.5} colour="#F2C14E" />
        </>
      ) : null}
      {progress !== null && (
        <>
          <Rect x={-16} y={top - 30 * geo.rise - 8} width={32} height={6} color="#1F2430" />
          <Rect x={-15} y={top - 30 * geo.rise - 7} width={30 * progress} height={4} color="#3DDC84" />
        </>
      )}
    </Group>
  );
});

/** The Keelstone: a cut stone standing in a ring of bare rock. */
const KeelSprite = React.memo(function KeelSprite({
  geo,
  dim,
  rigged,
  image = null,
}: {
  geo: Geometry;
  dim: boolean;
  rigged: boolean;
  image?: SkImage | null;
}) {
  const r = geo.rise;
  const tip = -34 * r - 8;
  const waist = -14 * r - 2;
  const parts = useMemo<Layer[]>(
    () => [
      { path: poly([[0, tip], [-10, waist], [0, 9]]), color: KEEL.left },
      { path: poly([[0, tip], [10, waist], [0, 9]]), color: KEEL.right },
      { path: poly([[0, tip], [-10, waist], [0, waist + 5], [10, waist]]), color: KEEL.top },
    ],
    [tip, waist]
  );
  if (image && geo.rise >= 0.2) return <Picture image={image} w={1} h={1} opacity={dim ? KEEL.dim : 1} />;
  return (
    <Group opacity={dim ? KEEL.dim : 1}>
      <Circle cx={0} cy={2} r={15} color="#6E6253" opacity={0.55} />
      {rigged && <Circle cx={0} cy={waist} r={17} color="#FFF3C4" opacity={0.35} />}
      <Layers layers={parts} />
    </Group>
  );
});

function Box({ box, colours, opacity = 1 }: { box: BoxPaths; colours: BoxColours; opacity?: number }) {
  return (
    <Group opacity={opacity}>
      <Path path={box.left} color={colours.left} />
      <Path path={box.right} color={colours.right} />
      <Path path={box.top} color={colours.top} />
    </Group>
  );
}

// ---------------------------------------------------------------------------
// Map
// ---------------------------------------------------------------------------

interface BoardProps {
  defs: GameDefs;
  island: IslandDef;
  run: Run;
  view: View;
  selectedTile: number | null;
  /** The Keelstone's tile. */
  keelTile: number;
  /** Which way round the island has been handed over, 0 to 3. Only used to notice a turn. */
  facing: number;
  /** Seen an eighth of a turn further round than that: from a side, not from a corner. */
  half?: boolean;
  /** The season here (its id), for how the sky and ground look. */
  season?: string | null;
  /** Whether buildings wear their level as a tag of dots. One that has stalled is marked either way. */
  tags?: boolean;
  /** Look straight down instead of from an angle. */
  topDown?: boolean;
  onTapTile: (tile: number) => void;
  /** A building was dropped on a different tile. */
  onDrop: (buildingId: number, x: number, y: number) => void;
  /** A building was picked up. For a touch of feedback. */
  onPickUp?: () => void;
  /** Whether a Drift Crate has come in and is waiting over the island. */
  crate?: boolean;
  /** The crate was tapped (null), or carried onto the tile a crew is clearing. */
  onCrate?: (clearingTile: number | null) => void;
}

const Board: React.FC<BoardProps> = ({
  defs,
  island,
  run,
  view,
  selectedTile,
  keelTile,
  facing,
  half = false,
  season = null,
  tags = true,
  topDown = false,
  onPickUp,
  onTapTile,
  onDrop,
  crate = false,
  onCrate,
}) => {
  const grid = run.gridSize;
  const maxLevel = defs.rules.maxLevel;
  const keel = keelTile;
  const [dragging, setDragging] = useState<Building | null>(null);
  const [art, setArt] = useState<ArtSet>(NO_ART);

  const geo = geometryFor(topDown ? SQUASH_TOP_DOWN : SQUASH_ANGLED, half);

  // A building's picture for the side the island is seen from. With one drawn for that side it is
  // shown as it is; without, the front view stands in, mirrored where the building lies the other way.
  // Something that works over the side (a Drift Net, a Skydock) turns to face the open sky beside it, whichever
  // way the island is turned. A picture's front faces +y; the views after it face -x, -y and +x.
  // The near sides are tried first, where what hangs over the edge can be seen.
  const skyward = useCallback(
    (b: Building): number | null => {
      const def = defs.buildings[b.type];
      // Only for a square footprint: a long building's four views are already spoken for by how it lies.
      const n = def?.size?.w ?? 1;
      if (!def?.edge || (def.size?.h ?? 1) !== n) return null;
      const sky = (x: number, y: number) => x < 0 || y < 0 || x >= grid || y >= grid || run.tiles[y * grid + x]?.gap === true;
      // Open sky anywhere along one side of the footprint counts as that side.
      const side = (at: (i: number) => [number, number]) => {
        for (let i = 0; i < n; i++) if (sky(...at(i))) return true;
        return false;
      };
      if (side(i => [b.x + i, b.y + n])) return 0;
      if (side(i => [b.x + n, b.y + i])) return 3;
      if (side(i => [b.x - 1, b.y + i])) return 1;
      if (side(i => [b.x + i, b.y - 1])) return 2;
      return null;
    },
    [defs, grid, run.tiles]
  );
  // Which way the wind blows across the grid as it is shown: the island's own wind, turned with the map.
  const wind = useMemo(() => {
    let { x, y } = windOf(island);
    for (let i = 0; i < facing; i++) [x, y] = [-y, x];
    return { x, y };
  }, [island, facing]);
  const pictureOf = useCallback(
    (b: Building) => {
      // A long building the player set down a quarter turned is one view further round than the island:
      // `turned` here is how it lies as shown, so how it was built is that with the island's turn taken off.
      const size = defs.buildings[b.type]?.size;
      const long = size !== undefined && size.w !== size.h;
      const builtTurned = long && (b.turned === true) !== (facing % 2 === 1);
      // A Windbreak is modelled standing across a wind along x, and always stands across the wind.
      const across = defs.buildings[b.type]?.serves ? (wind.x !== 0 ? 0 : 1) : null;
      // The four views from the sides are numbered after the four from the corners.
      const view = (across ?? skyward(b) ?? (facing + (builtTurned ? 1 : 0)) % 4) + (half ? 4 : 0);
      const { image, own } = buildingArt(art, b.type, b.level, b.tier, view, season);
      return { image, mirrored: !own && b.turned === true };
    },
    [art, defs, facing, half, season, skyward, wind]
  );

  // One slow clock for everyone at work on the island.
  const toil = useSharedValue(0);
  useEffect(() => {
    toil.value = 0;
    toil.value = withRepeat(withTiming(1, { duration: 900, easing: Easing.linear }), -1, false);
  }, [toil]);
  const { halfH, boxH, rise, xx, xy, yx, yy } = geo;
  /** For turning a point on the screen back into a place on the grid. */
  const det = xx * yy - yx * xy;

  // View transform (UI thread).
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const scale = useSharedValue(1);

  // Gesture state (UI thread). Positions are in world coordinates.
  const dragFrom = useSharedValue(-1);
  const dragX = useSharedValue(0);
  const dragY = useSharedValue(0);
  const grabX = useSharedValue(0);
  const grabY = useSharedValue(0);
  const hoverX = useSharedValue(0);
  const hoverY = useSharedValue(0);
  const hoverState = useSharedValue(0); // 0 none, 1 move, 2 merge, 3 invalid
  const downX = useSharedValue(0);
  const downY = useSharedValue(0);
  const travelled = useSharedValue(0);

  // The Drift Crate: the ground it hangs over (world coordinates), whether it is there to be touched,
  // whether a finger has it, how far it has drifted in (0 to 1) and where it is in its bob.
  const crateX = useSharedValue(0);
  const crateY = useSharedValue(0);
  const crateThere = useSharedValue(0);
  const crateHeld = useSharedValue(0);
  const crateIn = useSharedValue(0);
  const crateBob = useSharedValue(0);
  /** Per tile: 1 where a crew is clearing, and can use a crate. */
  const clearingMask = useSharedValue<number[]>([]);

  // Per-tile mirrors of the island for hit-testing on the UI thread.
  const occupancy = useSharedValue<number[]>([]);
  /** Per tile: the corner tile of the building standing there, or -1. */
  const anchorOf = useSharedValue<number[]>([]);
  const spanW = useSharedValue<number[]>([]);
  const spanH = useSharedValue<number[]>([]);
  const dragW = useSharedValue(1);
  const dragH = useSharedValue(1);
  const requiredNode = useSharedValue<number[]>([]);
  const openMask = useSharedValue<number[]>([]);
  const landMask = useSharedValue<number[]>([]);
  const nodeMask = useSharedValue<number[]>([]);
  /** Per tile: 1 where the land has open sky on a side. And per tile: 1 where what stands there must be at the edge. */
  const edgeMask = useSharedValue<number[]>([]);
  const requiredEdge = useSharedValue<number[]>([]);

  const typeIds = useMemo(() => Object.keys(defs.buildings), [defs]);

  useEffect(() => {
    const nodeCode = (node: string | null | undefined) => NODE_KINDS.indexOf(node as (typeof NODE_KINDS)[number]) + 1;
    const count = grid * grid;
    const occ = new Array<number>(count).fill(0);
    const req = new Array<number>(count).fill(0);
    const coast = new Array<number>(count).fill(0);
    const anchors = new Array<number>(count).fill(-1);
    const widths = new Array<number>(count).fill(1);
    const heights = new Array<number>(count).fill(1);
    for (const b of run.buildings) {
      const { w, h } = sizeOf(defs, b.type, b.turned);
      for (let dy = 0; dy < h; dy++) {
        for (let dx = 0; dx < w; dx++) {
          const tile = (b.y + dy) * grid + b.x + dx;
          if (b.x + dx >= grid || tile >= count) continue;
          // Type, tier and level in one number: same code means the two can merge.
          occ[tile] = ((typeIds.indexOf(b.type) + 1) * 10 + (b.tier ?? 0)) * 10 + b.level;
          req[tile] = nodeCode(defs.buildings[b.type]?.requiresNode);
          coast[tile] = defs.buildings[b.type]?.edge ? 1 : 0;
          anchors[tile] = b.y * grid + b.x;
          widths[tile] = w;
          heights[tile] = h;
        }
      }
    }
    occupancy.value = occ;
    anchorOf.value = anchors;
    spanW.value = widths;
    spanH.value = heights;
    requiredNode.value = req;
    requiredEdge.value = coast;
    edgeMask.value = run.tiles.map((_, i) => (isEdgeTile(run, i % grid, Math.floor(i / grid)) ? 1 : 0));
    openMask.value = run.tiles.map((t, i) => (t.blocker === null && !t.gap && i !== keel ? 1 : 0));
    landMask.value = run.tiles.map(t => (t.gap ? 0 : 1));
    nodeMask.value = run.tiles.map(t => nodeCode(t.node));
  }, [run, run.buildings, run.tiles, grid, keel, defs, typeIds, occupancy, anchorOf, spanW, spanH, requiredNode, requiredEdge, edgeMask, openMask, landMask, nodeMask]);

  // Fit the land to the view when the view is laid out or the island's shape changes.
  const [size, setSize] = useState({ width: 0, height: 0 });
  const onLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setSize(prev => (prev.width === width && prev.height === height ? prev : { width, height }));
  }, []);
  const land = useMemo(() => {
    const b = landBounds(run);
    return `${b.minX},${b.minY},${b.maxX},${b.maxY}`;
  }, [run]);
  // Fit the whole island in the view, both ways: looking straight down it is twice as tall as from an angle.
  // Tilting fits it again, so neither view starts with a corner off the screen.
  const faced = useRef({ facing, half, geo });
  // What the view was last fitted to. Only a different island, shape, tilt or width is a reason to fit it again.
  const fitted = useRef('');
  useEffect(() => {
    if (size.width === 0) return;
    const was = faced.current;
    faced.current = { facing, half, geo };
    if (was.facing !== facing || was.half !== half) {
      // The island was turned. Keep the zoom, and keep whatever was in the middle of the screen in the middle:
      // find the place on the grid that was there as it lay before, and where the turn has taken it.
      const by = (facing - was.facing + 4) % 4;
      const s = scale.value;
      const wx = (size.width / 2 - tx.value) / s;
      const wy = (size.height / 2 - ty.value) / s;
      const old = was.geo;
      const oldDet = old.xx * old.yy - old.yx * old.xy;
      const p = spun(grid, by, (wx * old.yy - wy * old.yx) / oldDet, (wy * old.xx - wx * old.xy) / oldDet);
      const now = at(geo, p.x, p.y);
      const x = size.width / 2 - now.x * s;
      const y = size.height / 2 - now.y * s;
      tx.value = x;
      ty.value = y;
      setViewport({ tx: x, ty: y, scale: s });
      return;
    }
    // A panel sliding up over the map makes the view shorter. That is no reason to move anything:
    // whoever zoomed in to tap a cloud wants to stay where they are.
    const fitFor = `${island.id}|${land}|${geo.key}|${size.width}`;
    if (fitted.current === fitFor) return;
    fitted.current = fitFor;
    const [minX = 0, minY = 0, maxX = 0, maxY = 0] = land.split(',').map(Number);
    const corners = [at(geo, minX - 0.5, minY - 0.5), at(geo, maxX + 0.5, minY - 0.5), at(geo, maxX + 0.5, maxY + 0.5), at(geo, minX - 0.5, maxY + 0.5)];
    const wide = Math.max(...corners.map(c => c.x)) - Math.min(...corners.map(c => c.x));
    // Room above for what stands on the far tiles and below for the rock under the near ones.
    const tall = Math.max(...corners.map(c => c.y)) - Math.min(...corners.map(c => c.y)) + 70 * rise;
    const fit = Math.min(1.4, (size.width - 16) / wide, (size.height - 16) / tall);
    const mid = at(geo, (minX + maxX) / 2, (minY + maxY) / 2);
    const x = size.width / 2 - mid.x * fit;
    const y = size.height / 2 - (mid.y - 10 * rise) * fit;
    scale.value = fit;
    tx.value = x;
    ty.value = y;
    setViewport({ tx: x, ty: y, scale: fit });
  }, [size, land, island.id, geo, rise, scale, tx, ty, facing, half, grid]);

  // --- JS-side handlers, called from worklets -----------------------------

  // Where the view was when it last came to rest, for leaving out what is far off screen.
  const [viewport, setViewport] = useState<{ tx: number; ty: number; scale: number } | null>(null);
  const sinceReport = useSharedValue(0);
  const reportView = useCallback((x: number, y: number, s: number) => {
    setViewport(prev => (prev && prev.tx === x && prev.ty === y && prev.scale === s ? prev : { tx: x, ty: y, scale: s }));
  }, []);

  const startDrag = useCallback(
    (tile: number) => {
      const x = tile % grid;
      const y = Math.floor(tile / grid);
      setDragging(run.buildings.find(b => b.x === x && b.y === y) ?? null);
      onPickUp?.();
    },
    [run.buildings, grid, onPickUp]
  );

  const endDrag = useCallback(
    (fromTile: number, toX: number, toY: number) => {
      const fromX = fromTile % grid;
      const fromY = Math.floor(fromTile / grid);
      const building = run.buildings.find(b => b.x === fromX && b.y === fromY);
      setDragging(null);
      if (building && (toX !== fromX || toY !== fromY)) onDrop(building.id, toX, toY);
    },
    [run.buildings, grid, onDrop]
  );

  const tap = useCallback(
    (tile: number) => {
      setDragging(null);
      // Open sky between the parts of a joined island is not something to select.
      if (run.tiles[tile]?.gap) return;
      onTapTile(tile);
    },
    [onTapTile, run.tiles]
  );

  // --- The Drift Crate ------------------------------------------------------

  useEffect(() => {
    const mask = new Array<number>(grid * grid).fill(0);
    for (const c of run.crews) if (c && c.remaining > 1) mask[c.tile] = 1;
    clearingMask.value = mask;
  }, [run.crews, grid, clearingMask]);

  // Which way the wind carries things across the picture, as a step of length one.
  const windAcross = useMemo(() => {
    const p = at(geo, wind.x, wind.y);
    const length = Math.hypot(p.x, p.y) || 1;
    return { x: p.x / length, y: p.y / length };
  }, [geo, wind]);

  // A crate comes in on the wind and stops over some tile of the island, picked afresh each time.
  // It hangs there, bobbing, until it is opened; the player can carry it about.
  useEffect(() => {
    crateThere.value = crate ? 1 : 0;
    crateHeld.value = 0;
    if (!crate) return;
    const land: number[] = [];
    run.tiles.forEach((t, i) => {
      if (!t.gap) land.push(i);
    });
    const tile = land[Math.floor(Math.random() * land.length)] ?? 0;
    const p = at(geo, tile % grid, Math.floor(tile / grid));
    crateX.value = p.x;
    crateY.value = p.y;
    crateIn.value = 0;
    crateIn.value = withTiming(1, { duration: 2600, easing: Easing.out(Easing.cubic) });
    crateBob.value = 0;
    crateBob.value = withRepeat(withTiming(1, { duration: 1700, easing: Easing.inOut(Easing.sin) }), -1, true);
    // Only a new crate, another island or another side of this one is a reason to place it again:
    // the island changing under a crate that is waiting must not move it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [crate, island.id, facing, geo.key]);

  const crateTapped = useCallback(() => onCrate?.(null), [onCrate]);
  const crateGiven = useCallback((tile: number) => onCrate?.(tile), [onCrate]);

  // --- Gestures -------------------------------------------------------------

  const pan = usePanGesture({
    maxPointers: 1,
    minDistance: 4,
    onBegin: e => {
      'worklet';
      downX.value = e.x;
      downY.value = e.y;
      travelled.value = 0;
      const wx = (e.x - tx.value) / scale.value;
      const wy = (e.y - ty.value) / scale.value;
      // The crate hangs in front of everything, and is never smaller under a finger than a fingertip.
      crateHeld.value = 0;
      if (crateThere.value === 1 && crateIn.value > 0.8) {
        const reachX = Math.max(22, 24 / scale.value);
        const reachY = Math.max(36, 30 / scale.value);
        if (Math.abs(wx - crateX.value) < reachX && Math.abs(wy - (crateY.value - CRATE_MIDDLE)) < reachY) {
          crateHeld.value = 1;
          grabX.value = crateX.value - wx;
          grabY.value = crateY.value - wy;
          hoverState.value = 0;
          return;
        }
      }
      const hit = pickBuilding(wx, wy, occupancy.value, grid, halfH, boxH, rise, half);
      if (hit < 0) return;
      const tile = anchorOf.value[hit] ?? hit;
      const w = spanW.value[hit] ?? 1;
      const h = spanH.value[hit] ?? 1;
      dragW.value = w;
      dragH.value = h;
      const midX = (tile % grid) + (w - 1) / 2;
      const midY = Math.floor(tile / grid) + (h - 1) / 2;
      const baseX = midX * xx + midY * yx;
      const baseY = midX * xy + midY * yy;
      grabX.value = baseX - wx;
      grabY.value = baseY - wy;
      dragFrom.value = tile;
      dragX.value = baseX;
      dragY.value = baseY;
      hoverX.value = tile % grid;
      hoverY.value = Math.floor(tile / grid);
      hoverState.value = 0;
      scheduleOnRN(startDrag, tile);
    },
    onUpdate: e => {
      'worklet';
      travelled.value += Math.abs(e.changeX) + Math.abs(e.changeY);
      if (crateHeld.value === 1) {
        crateX.value = (e.x - tx.value) / scale.value + grabX.value;
        crateY.value = (e.y - ty.value) / scale.value + grabY.value;
        // Over a crew at work, their tile lights up: let go and the crate is theirs.
        const gx = Math.round((crateX.value * yy - crateY.value * yx) / det);
        const gy = Math.round((crateY.value * xx - crateX.value * xy) / det);
        const over = gx >= 0 && gy >= 0 && gx < grid && gy < grid && (clearingMask.value[gy * grid + gx] ?? 0) === 1;
        hoverX.value = gx;
        hoverY.value = gy;
        hoverState.value = over ? 2 : 0;
        return;
      }
      if (dragFrom.value < 0) {
        tx.value += e.changeX;
        ty.value += e.changeY;
        // On a long pan, say where the view has got to now and then, so new ground is drawn as it comes into reach.
        sinceReport.value += Math.abs(e.changeX) + Math.abs(e.changeY);
        if (sinceReport.value > 160) {
          sinceReport.value = 0;
          scheduleOnRN(reportView, tx.value, ty.value, scale.value);
        }
        return;
      }
      const wx = (e.x - tx.value) / scale.value + grabX.value;
      const wy = (e.y - ty.value) / scale.value + grabY.value;
      dragX.value = wx;
      dragY.value = wy;
      // The corner tile the building would stand on, from where its middle is held.
      const w = dragW.value;
      const h = dragH.value;
      const gx = Math.round((wx * yy - wy * yx) / det - (w - 1) / 2);
      const gy = Math.round((wy * xx - wx * xy) / det - (h - 1) / 2);
      hoverX.value = gx;
      hoverY.value = gy;
      const from = dragFrom.value;
      if (gy * grid + gx === from && gx >= 0 && gx < grid) {
        hoverState.value = 0;
        return;
      }
      const needs = requiredNode.value[from] ?? 0;
      const needsCoast = (requiredEdge.value[from] ?? 0) === 1;
      let atCoast = false;
      let onLand = 0;
      let bad = false;
      let other = -1;
      let several = false;
      for (let dy = 0; dy < h; dy++) {
        for (let dx = 0; dx < w; dx++) {
          const x = gx + dx;
          const y = gy + dy;
          if (x < 0 || y < 0 || x >= grid || y >= grid || (landMask.value[y * grid + x] ?? 0) === 0) {
            bad = true;
            continue;
          }
          onLand++;
          const tile = y * grid + x;
          const there = anchorOf.value[tile] ?? -1;
          if (there >= 0 && there !== from) {
            if (other < 0) other = there;
            else if (other !== there) several = true;
          } else if ((openMask.value[tile] ?? 0) !== 1) bad = true;
          if (needs !== 0 && (nodeMask.value[tile] ?? 0) !== needs) bad = true;
          if ((edgeMask.value[tile] ?? 0) === 1) atCoast = true;
        }
      }
      if (onLand === 0) {
        hoverState.value = 0;
      } else if (other >= 0) {
        // Dropped on one other building: a merge if it is a twin, whatever else the footprint touches.
        const source = occupancy.value[from] ?? 0;
        hoverState.value = !several && occupancy.value[other] === source && source % 10 < maxLevel ? 2 : 3;
      } else {
        // Something that works over the side cannot be set down inland.
        hoverState.value = bad || (needsCoast && !atCoast) ? 3 : 1;
      }
    },
    onFinalize: () => {
      'worklet';
      scheduleOnRN(reportView, tx.value, ty.value, scale.value);
      const from = dragFrom.value;
      dragFrom.value = -1;
      hoverState.value = 0;

      if (crateHeld.value === 1) {
        crateHeld.value = 0;
        if (travelled.value < TAP_SLOP) {
          scheduleOnRN(crateTapped);
          return;
        }
        const gx = Math.round((crateX.value * yy - crateY.value * yx) / det);
        const gy = Math.round((crateY.value * xx - crateX.value * xy) / det);
        if (gx >= 0 && gy >= 0 && gx < grid && gy < grid && (clearingMask.value[gy * grid + gx] ?? 0) === 1) {
          scheduleOnRN(crateGiven, gy * grid + gx);
        }
        // Set down anywhere else, it stays where it was left.
        return;
      }

      if (from >= 0) {
        const gx = Math.round((dragX.value * yy - dragY.value * yx) / det - (dragW.value - 1) / 2);
        const gy = Math.round((dragY.value * xx - dragX.value * xy) / det - (dragH.value - 1) / 2);
        if (travelled.value < TAP_SLOP || (gy * grid + gx === from && gx >= 0 && gx < grid)) {
          scheduleOnRN(tap, from);
        } else {
          scheduleOnRN(endDrag, from, gx, gy);
        }
        return;
      }
      if (travelled.value >= TAP_SLOP) return;
      const wx = (downX.value - tx.value) / scale.value;
      const wy = (downY.value - ty.value) / scale.value;
      const gx = Math.round((wx * yy - wy * yx) / det);
      const gy = Math.round((wy * xx - wx * xy) / det);
      if (gx < 0 || gy < 0 || gx >= grid || gy >= grid) return;
      scheduleOnRN(tap, gy * grid + gx);
    },
  });

  const pinch = usePinchGesture({
    onUpdate: e => {
      'worklet';
      // A pinch is never a tap, however little the first finger moved.
      travelled.value += TAP_SLOP;
      const next = Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale.value * e.scaleChange));
      const ratio = next / scale.value;
      tx.value = e.focalX - (e.focalX - tx.value) * ratio;
      ty.value = e.focalY - (e.focalY - ty.value) * ratio;
      scale.value = next;
    },
    onFinalize: () => {
      'worklet';
      scheduleOnRN(reportView, tx.value, ty.value, scale.value);
    },
  });

  const gesture = useSimultaneousGestures(pan, pinch);

  // --- Values Skia reads on the UI thread ----------------------------------

  const worldTransform = useDerivedValue(() => [
    { translateX: tx.value },
    { translateY: ty.value },
    { scale: scale.value },
  ]);
  const ghostTransform = useDerivedValue(() => [
    { translateX: dragX.value },
    { translateY: dragY.value - DRAG_LIFT },
  ]);
  const highlightTransform = useDerivedValue(() => [
    { translateX: hoverX.value * xx + hoverY.value * yx },
    { translateY: hoverX.value * xy + hoverY.value * yy },
  ]);
  const highlightOpacity = useDerivedValue(() => (hoverState.value === 0 ? 0 : 1));
  const crossOpacity = useDerivedValue(() => (hoverState.value === 3 ? 1 : 0));
  const plusOpacity = useDerivedValue(() => (hoverState.value === 2 ? 1 : 0));
  const highlightColour = useDerivedValue(() =>
    hoverState.value === 2 ? '#3DDC84' : hoverState.value === 1 ? '#FFE066' : '#FF5C5C'
  );
  // The crate comes in from upwind, fading in as it nears; it bobs where it hangs and lifts when picked up.
  const crateTransform = useDerivedValue(() => {
    const away = (1 - crateIn.value) * 260;
    return [
      { translateX: crateX.value - windAcross.x * away },
      { translateY: crateY.value - windAcross.y * away + (crateBob.value - 0.5) * 5 - crateHeld.value * 8 },
    ];
  });
  // Its shadow lies on the ground under it, and does not bob.
  const crateShadowTransform = useDerivedValue(() => {
    const away = (1 - crateIn.value) * 260;
    return [{ translateX: crateX.value - windAcross.x * away }, { translateY: crateY.value - windAcross.y * away }, { scaleY: 0.5 }];
  });
  const crateOpacity = useDerivedValue(() => Math.min(1, crateIn.value * 1.6));

  // --- Static layers --------------------------------------------------------

  const centre = useCallback(
    (index: number) => {
      const x = index % grid;
      const y = Math.floor(index / grid);
      return at(geo, x, y);
    },
    [grid, geo]
  );

  const ground = useMemo(() => {
    const plain = Skia.PathBuilder.Make();
    const special = new Map(NODE_KINDS.map(kind => [kind, Skia.PathBuilder.Make()]));
    const all = Skia.PathBuilder.Make();
    // The rock under the island: a face hanging from every edge with nothing beyond it toward the viewer.
    // One stretch of cliff for each straight run of edge, so the rock's picture can be hung from its top.
    const runs = new Map<string, { path: SkPathBuilder; left: boolean; ox: number; oy: number; ax: number; ay: number }>();
    const lip = Skia.PathBuilder.Make();
    const depth = UNDERSIDE * rise;
    const turf = LIP * rise;
    const land = (x: number, y: number) => x >= 0 && y >= 0 && x < grid && y < grid && !run.tiles[y * grid + x]!.gap;
    // The sides of a tile that face the viewer: from a corner two of them, from a side the one in front.
    // Each is the step to the tile beyond it, the two corners it runs between, and which way it leans.
    const nearest = Math.max(at(geo, 0.5, 0.5).y, at(geo, 0.5, -0.5).y);
    const faces = ([[1, 0], [0, 1], [-1, 0], [0, -1]] as const)
      .map(([sx, sy]) => {
        const out = at(geo, sx, sy);
        // A corner that is not the nearest point of the tile hangs less far down, so the rock tapers away from the viewer.
        const end = (ex: number, ey: number) => {
          const p = at(geo, ex, ey);
          return { ...p, drop: p.y >= nearest - 0.5 ? 1 : 0.55 };
        };
        return { sx, sy, out, a: end(sx / 2 - sy / 2, sy / 2 + sx / 2), b: end(sx / 2 + sy / 2, sy / 2 - sx / 2) };
      })
      .filter(face => face.out.y > 0.5);
    run.tiles.forEach((tile, i) => {
      if (tile.gap) return;
      const c = centre(i);
      if (depth > 0) {
        const x = i % grid;
        const y = Math.floor(i / grid);
        for (const face of faces) {
          if (land(x + face.sx, y + face.sy)) continue;
          // Edges in one line (the same column, or the same row) share a stretch.
          const key = `${face.sx},${face.sy},${face.sx !== 0 ? x : y}`;
          let stretch = runs.get(key);
          if (!stretch) {
            stretch = { path: Skia.PathBuilder.Make(), left: face.out.x < -0.5, ox: c.x + face.a.x, oy: c.y + face.a.y, ax: face.b.x - face.a.x, ay: face.b.y - face.a.y };
            runs.set(key, stretch);
          }
          const under = stretch.path;
          // The rock hangs lower in the middle of each tile than at its corners, some more than others: a ragged underside.
          const hang = 0.95 + (((i * 2654435761 + face.sx * 97 + face.sy * 31) >>> 0) % 100) / 180;
          const mx = c.x + (face.a.x + face.b.x) / 2;
          const my = c.y + (face.a.y + face.b.y) / 2;
          under.moveTo(c.x + face.a.x, c.y + face.a.y);
          under.lineTo(c.x + face.b.x, c.y + face.b.y);
          under.lineTo(c.x + face.b.x, c.y + face.b.y + depth * face.b.drop);
          under.lineTo(mx, my + depth * ((face.a.drop + face.b.drop) / 2) * hang);
          under.lineTo(c.x + face.a.x, c.y + face.a.y + depth * face.a.drop);
          under.close();
          lip.moveTo(c.x + face.a.x, c.y + face.a.y);
          lip.lineTo(c.x + face.b.x, c.y + face.b.y);
          lip.lineTo(c.x + face.b.x, c.y + face.b.y + turf);
          lip.lineTo(c.x + face.a.x, c.y + face.a.y + turf);
          lip.close();
        }
      }
      tileShape(all, geo, c.x, c.y);
      if (tile.blocker !== null) return;
      tileShape((tile.node && special.get(tile.node)) || plain, geo, c.x, c.y);
    });
    return {
      plain: plain.build(),
      special: NODE_KINDS.map(kind => ({ kind, path: special.get(kind)!.build() })),
      all: all.build(),
      cliffs: [...runs.entries()].map(([key, run]) => ({
        key,
        path: run.path.build(),
        left: run.left,
        // The rock's picture: along the edge one tile for every GROUND_TILE pixels, and straight down its whole height.
        matrix: Skia.Matrix([run.ax / GROUND_TILE, 0, run.ox, run.ay / GROUND_TILE, (depth * 1.5) / CLIFF_HEIGHT, run.oy, 0, 0, 1]),
      })),
      lip: lip.build(),
    };
  }, [run.tiles, centre, geo, rise, grid]);

  // The grass picture is painted from straight above. This lays it on the ground as the tiles lie:
  // squashed and sheared by the view, and turned with the island so a patch stays on its own tile.
  const grass = groundArt(art);
  const rock = cliffArt(art);
  const grassMatrix = useMemo(() => {
    const cos = [1, 0, -1, 0][facing % 4]!;
    const sin = [0, 1, 0, -1][facing % 4]!;
    const mid = (grid - 1) / 2;
    // A point of the picture, in tiles from the island's first corner, to where the board has it.
    const turned = (gx: number, gy: number) => ({ x: cos * (gx - mid) - sin * (gy - mid) + mid, y: sin * (gx - mid) + cos * (gy - mid) + mid });
    const o = turned(-0.5, -0.5);
    const origin = at(geo, o.x, o.y);
    const ax = at(geo, cos, sin);
    const ay = at(geo, -sin, cos);
    const t = GROUND_TILE;
    return Skia.Matrix([ax.x / t, ay.x / t, origin.x, ax.y / t, ay.y / t, origin.y, 0, 0, 1]);
  }, [geo, grid, facing]);

  const gapCount = useMemo(() => run.tiles.reduce((n, t) => n + (t.gap ? 1 : 0), 0), [run.tiles]);

  const sprites = useMemo(() => {
    // A home made of many islands can hold far more than fits on screen. Draw what is on it, and a
    // margin round it for the view to move into before the next report.
    const culling = viewport !== null && size.width > 0 && run.tiles.length - gapCount > CULL_ABOVE ? viewport : null;
    const reach = Math.max(size.width, size.height) * 0.75;
    const frontier = new Map(view.frontier.map(f => [f.tile, f]));
    const hints = view.hints;
    const clearing = new Map<number, number>();
    for (const c of run.crews) if (c) clearing.set(c.tile, 1 - c.remaining / Math.max(1, c.total));
    const byTile = new Map(
      run.buildings.map(b => {
        const { w, h } = sizeOf(defs, b.type, b.turned);
        return [(b.y + h - 1) * grid + b.x + w - 1, b] as const;
      })
    );

    // Open sky inside a joined island's grid is never drawn: leave it out before sorting.
    const order = run.tiles
      .map((_, i) => i)
      .filter(i => !run.tiles[i]!.gap)
      .sort((a, b) => {
        // Furthest from the viewer first. From a side that is by column alone.
        const da = (a % grid) + (half ? 0 : Math.floor(a / grid));
        const db = (b % grid) + (half ? 0 : Math.floor(b / grid));
        return da - db || a - b;
      });

    const out: React.ReactNode[] = [];
    for (const i of order) {
      const tile = run.tiles[i]!;
      if (tile.gap) continue;
      const c = centre(i);
      if (culling) {
        const sx = culling.tx + c.x * culling.scale;
        const sy = culling.ty + c.y * culling.scale;
        if (sx < -reach || sx > size.width + reach || sy < -reach || sy > size.height + reach) continue;
      }
      const transform = [{ translateX: c.x }, { translateY: c.y }];

      if (i === keel) {
        out.push(
          <Group key={`keel`} transform={transform}>
            <KeelSprite geo={geo} dim={!view.keel.reachable} rigged={run.keelRiggedAt !== null} image={keelArt(art, run.keelRiggedAt !== null)} />
          </Group>
        );
        continue;
      }
      if (tile.blocker !== null) {
        const entry = frontier.get(i);
        const hint = hints[i] ?? null;
        const hintColour = hint === null ? null : hint === 'keel' ? KEEL.top : NODE_COLOUR[hint];
        out.push(
          <Group key={`blocker-${i}`} transform={transform}>
            <BlockerSprite
              geo={geo}
              blocker={tile.blocker}
              frontier={entry !== undefined}
              hintColour={hintColour}
              progress={clearing.get(i) ?? null}
              image={blockerPicture(art, tile.blocker, (facing % 4) + (half ? 4 : 0))}
              clock={toil}
              crew={art.get('crew') ?? null}
            />
          </Group>
        );
        continue;
      }
      const building = byTile.get(i);
      if (building && building.id !== dragging?.id) {
        const { w, h } = sizeOf(defs, building.type, building.turned);
        const corner = centre(building.y * grid + building.x);
        const off = footOffset(w, h, geo);
        const inside = view.stations[building.id];
        const call = inside?.broken !== undefined && inside.broken >= 0 ? 'broken' : inside?.findReady ? 'find' : null;
        out.push(
          <Group key={`building-${building.id}`} transform={[{ translateX: corner.x + off.x }, { translateY: corner.y + off.y }]}>
            <BuildingSprite
              geo={geo}
              tags={tags}
              w={w}
              h={h}
              type={building.type}
              level={building.level}
              status={view.stalled[building.id]}
              tier={building.tier}
              boosted={(view.bonuses[building.id] ?? 0) > 0}
              slowed={(view.bonuses[building.id] ?? 0) < 0}
              image={pictureOf(building).image}
              mirrored={pictureOf(building).mirrored}
            />
            {call && (
              // Something inside wants a look: a red square for a breakdown, a yellow diamond for a find.
              <Group transform={[{ translateX: 15 }, { translateY: sizedBox(geo, w, h, Math.min(Math.max(building.level, 1), 4)).roof - 30 * geo.rise - 6 }]}>
                <Circle cx={0} cy={0} r={call === 'broken' ? 7.5 : 5} color="#1F2430" />
                {call === 'broken' ? (
                  <Rect x={-4} y={-4} width={8} height={8} color="#FF5C5C" />
                ) : (
                  // A find waits and costs nothing, so its mark is the quieter of the two.
                  <Group transform={[{ rotate: Math.PI / 4 }]}>
                    <Rect x={-2.6} y={-2.6} width={5.2} height={5.2} color="#FFE066" />
                  </Group>
                )}
              </Group>
            )}
          </Group>
        );
      }
    }
    return out;
  }, [run.tiles, run.buildings, run.crews, run.keelRiggedAt, view.frontier, view.hints, view.stalled, view.bonuses, view.stations, view.work, view.keel.reachable, toil, pictureOf, grid, keel, dragging, geo, half, centre, viewport, size, gapCount, defs, art, tags]);

  // A ring spreads from wherever something was just built, upgraded or cleared.
  const pulse = useSharedValue(1);
  const [pulseTile, setPulseTile] = useState<number | null>(null);
  const before = useRef<{ levels: Map<number, number>; blockers: (string | null)[]; island: string } | null>(null);
  useEffect(() => {
    const levels = new Map(run.buildings.map(b => [b.id, b.level]));
    const blockers = run.tiles.map(t => t.blocker);
    const was = before.current;
    const which = run.islandId + ':' + grid + ':' + facing;
    before.current = { levels, blockers, island: which };
    // Nothing to compare with on first sight of an island, or once joining has moved every tile.
    if (!was || was.island !== which) return;
    let tile: number | null = null;
    for (const b of run.buildings) {
      const old = was.levels.get(b.id);
      if (old === undefined || old < b.level) tile = b.y * grid + b.x;
    }
    if (tile === null) {
      const cleared = blockers.findIndex((blocker, i) => blocker === null && was.blockers[i] !== null && was.blockers[i] !== undefined);
      if (cleared >= 0) tile = cleared;
    }
    if (tile === null) return;
    setPulseTile(tile);
    pulse.value = 0;
    pulse.value = withTiming(1, { duration: 520 });
  }, [run.buildings, run.tiles, run.islandId, grid, facing, pulse]);
  const pulseRadius = useDerivedValue(() => 8 + pulse.value * 34);
  const pulseOpacity = useDerivedValue(() => (pulse.value >= 1 ? 0 : 0.9 * (1 - pulse.value)));
  const pulseTransform = useMemo(() => {
    if (pulseTile === null) return null;
    const c = centre(pulseTile);
    return [{ translateX: c.x }, { translateY: c.y }];
  }, [pulseTile, centre]);

  const selectedBuilding = useMemo(
    () => (selectedTile === null ? undefined : buildingAt(defs, run, selectedTile % grid, Math.floor(selectedTile / grid))),
    [selectedTile, defs, run, grid]
  );
  const selectedSize = selectedBuilding ? sizeOf(defs, selectedBuilding.type, selectedBuilding.turned) : { w: 1, h: 1 };
  const selectedTransform = useMemo(() => {
    if (selectedTile === null) return null;
    const c = centre(selectedBuilding ? selectedBuilding.y * grid + selectedBuilding.x : selectedTile);
    return [{ translateX: c.x }, { translateY: c.y }];
  }, [selectedTile, selectedBuilding, grid, centre]);
  // Roads the game lays for itself: a worn path from every workplace back to whatever it fetches
  // from, bending once along the grid. Red where the distance is costing output. Nothing is
  // decided by them; they show what haul distance is doing.
  const roads = useMemo(() => {
    const fine = Skia.PathBuilder.Make();
    const long = Skia.PathBuilder.Make();
    const busy = Skia.PathBuilder.Make();
    const back = Skia.PathBuilder.Make();
    // Each stream of traffic: where it runs on the map, which way each stretch heads along the grid (0 to 3: +x, +y, -x, -y), and what it is.
    const streams: { points: { x: number; y: number }[]; headings: number[]; loaded: boolean; far: boolean; tier: number }[] = [];
    const byId = new Map(run.buildings.map(b => [b.id, b]));
    const middle = (b: Building) => {
      const { w, h } = sizeOf(defs, b.type, b.turned);
      return { x: b.x + (w - 1) / 2, y: b.y + (h - 1) / 2 };
    };
    const seen = new Set<string>();
    let any = false;
    // Tiles along a straight run that are still blocked, or are open sky.
    const uncleared = (from: { x: number; y: number }, to: { x: number; y: number }) => {
      const steps = Math.round(Math.abs(to.x - from.x) + Math.abs(to.y - from.y));
      let count = 0;
      for (let i = 0; i <= steps; i++) {
        const t = steps === 0 ? 0 : i / steps;
        const tile = run.tiles[Math.round(from.y + (to.y - from.y) * t) * grid + Math.round(from.x + (to.x - from.x) * t)];
        if (!tile || tile.gap || tile.blocker !== null) count++;
      }
      return count;
    };
    for (const route of view.routes) {
      const from = byId.get(route.from);
      const to = byId.get(route.to);
      if (!from || !to || from.id === dragging?.id || to.id === dragging?.id) continue;
      const key = `${route.from}>${route.to}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const a = middle(from);
      const b = middle(to);
      const sa = sizeOf(defs, from.type, from.turned);
      const sb = sizeOf(defs, to.type, to.turned);
      // A road keeps to the lanes between tiles: out of one building to the border on the side the
      // other lies, along the borders, and in. The border of `one` that faces `other`, along x or y.
      const borderX = (one: Building, size: { w: number }, mid: { x: number }, other: { x: number }) => (other.x > mid.x ? one.x + size.w - 0.5 : one.x - 0.5);
      const borderY = (one: Building, size: { h: number }, mid: { y: number }, other: { y: number }) => (other.y > mid.y ? one.y + size.h - 0.5 : one.y - 0.5);
      const ways = [
        // Leave by the side, arrive by the end.
        [a, { x: borderX(from, sa, a, b), y: a.y }, { x: borderX(from, sa, a, b), y: borderY(to, sb, b, a) }, { x: b.x, y: borderY(to, sb, b, a) }, b],
        // Leave by the end, arrive by the side.
        [a, { x: a.x, y: borderY(from, sa, a, b) }, { x: borderX(to, sb, b, a), y: borderY(from, sa, a, b) }, { x: borderX(to, sb, b, a), y: b.y }, b],
      ];
      // Whichever crosses less uncleared ground, so a road is not laid under cloud when it need not be.
      const points = ways
        .map(way => ({ way, cost: uncleared(way[1]!, way[2]!) + uncleared(way[2]!, way[3]!) }))
        .sort((p, q) => p.cost - q.cost)[0]!.way;
      const draw = (path: SkPathBuilder, dy = 0, reversed = false) => {
        (reversed ? [...points].reverse() : points).forEach((p, i) => {
          const s = at(geo, p.x, p.y);
          if (i === 0) path.moveTo(s.x, s.y + dy);
          else path.lineTo(s.x, s.y + dy);
        });
      };
      draw(fine);
      if (view.haul[to.id]) draw(long);
      // Something is only being carried while the workplace is working: loaded carts one way on
      // one side of the lane, empty ones coming back on the other.
      if (view.stalled[to.id] === undefined) {
        draw(busy, -2.5);
        draw(back, 3, true);
        for (const returning of [false, true]) {
          const way = returning ? [...points].reverse() : points;
          streams.push({
            points: way.map(q => {
              const on = at(geo, q.x, q.y);
              return { x: on.x, y: on.y + (returning ? 3 : -2.5) };
            }),
            headings: way.slice(1).map((q, i) => {
              const dx = q.x - way[i]!.x;
              const dy = q.y - way[i]!.y;
              return Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 0 : 2) : dy >= 0 ? 1 : 3;
            }),
            loaded: !returning,
            far: !!view.haul[to.id],
            // Driven by the people who work where it is going.
            tier: Math.min(TRAFFIC_TIERS - 1, defs.buildings[to.type]?.workforceTier ?? 0),
          });
        }
      }
      any = true;
    }
    // A lane on every border round a building, where there is open ground on the other side.
    const open = (x: number, y: number) => {
      if (x < 0 || y < 0 || x >= grid || y >= grid) return false;
      const tile = run.tiles[y * grid + x]!;
      return !tile.gap && tile.blocker === null;
    };
    for (const building of run.buildings) {
      if (building.id === dragging?.id) continue;
      const { w, h } = sizeOf(defs, building.type, building.turned);
      const edge = (x0: number, y0: number, x1: number, y1: number) => {
        const p = at(geo, x0, y0);
        const q = at(geo, x1, y1);
        fine.moveTo(p.x, p.y);
        fine.lineTo(q.x, q.y);
        any = true;
      };
      for (let i = 0; i < w; i++) {
        if (open(building.x + i, building.y - 1)) edge(building.x + i - 0.5, building.y - 0.5, building.x + i + 0.5, building.y - 0.5);
        if (open(building.x + i, building.y + h)) edge(building.x + i - 0.5, building.y + h - 0.5, building.x + i + 0.5, building.y + h - 0.5);
      }
      for (let j = 0; j < h; j++) {
        if (open(building.x - 1, building.y + j)) edge(building.x - 0.5, building.y + j - 0.5, building.x - 0.5, building.y + j + 0.5);
        if (open(building.x + w, building.y + j)) edge(building.x + w - 0.5, building.y + j - 0.5, building.x + w - 0.5, building.y + j + 0.5);
      }
    }
    return any ? { fine: fine.build(), long: long.build(), busy: busy.build(), back: back.build(), streams } : null;
  }, [view.routes, view.haul, view.stalled, run.buildings, run.tiles, grid, defs, geo, dragging]);

  // The carts and buggies: every stream of traffic gets vehicles spaced along it, each a picture
  // cut from the sheet for the way it is heading, moved by a clock that runs off the main thread.
  const trafficSheet = art.get('traffic') ?? null;
  const fleet = useMemo(() => {
    const segs: number[] = [];
    const carts: number[] = [];
    for (const stream of roads?.streams ?? []) {
      const first = segs.length / 6;
      let total = 0;
      let count = 0;
      for (let i = 1; i < stream.points.length; i++) {
        const a = stream.points[i - 1]!;
        const b = stream.points[i]!;
        const length = Math.hypot(b.x - a.x, b.y - a.y);
        if (length < 0.5) continue;
        segs.push(a.x, a.y, b.x, b.y, length, stream.headings[i - 1]! + (half ? 4 : 0));
        total += length;
        count++;
      }
      if (count === 0) continue;
      const row = stream.far ? (stream.loaded ? TRAFFIC_ROW.buggyLoaded : TRAFFIC_ROW.buggyEmpty) : stream.loaded ? TRAFFIC_ROW.cartLoaded : TRAFFIC_ROW.cartEmpty;
      const vehicles = Math.max(1, Math.round(total / CARRIER_GAP));
      // Each road starts its traffic at a different point, so they do not all move in step.
      const stagger = (first * 37) % total;
      for (let k = 0; k < vehicles; k++) carts.push(first, count, total, stagger + (k * total) / vehicles, row + stream.tier * TRAFFIC_ROWS_A_TIER);
    }
    return { segs, carts, count: carts.length / 5 };
  }, [roads, half]);
  const trafficClock = useClock();
  const fleetSegs = fleet.segs;
  const fleetCarts = fleet.carts;
  const trafficSprites = useRectBuffer(fleet.count, (rect, i) => {
    'worklet';
    const where = trafficAt(fleetSegs, fleetCarts, i, trafficClock.value / 1000);
    const row = fleetCarts[i * 5 + 4]!;
    // Someone pulling a cart has two pictures, a stride each; a buggy has one.
    const stride = row % TRAFFIC_ROWS_A_TIER < TRAFFIC_ROW.buggyLoaded ? Math.floor(trafficClock.value / 280) % 2 : 0;
    rect.setXYWH(where.col * TRAFFIC_CELL, (row + stride) * TRAFFIC_CELL, TRAFFIC_CELL, TRAFFIC_CELL);
  });
  const trafficTransforms = useRSXformBuffer(fleet.count, (form, i) => {
    'worklet';
    const where = trafficAt(fleetSegs, fleetCarts, i, trafficClock.value / 1000);
    const scale = ART_HALF / (ART_TILE / 2);
    form.set(scale, 0, where.x - TRAFFIC_ANCHOR.x * scale, where.y - TRAFFIC_ANCHOR.y * scale);
  });
  const pictured = trafficSheet !== null && geo.rise >= 0.2;

  // What the season sends down: rain in spring, leaves in autumn, snow in winter. Drawn over the
  // whole screen, each mote falling at its own pace and coming round again at the top.
  const weather = season ? SEASON_WEATHER[season] : undefined;
  const falls = weather?.falls ?? null;
  const skyW = size.width;
  const skyH = size.height;
  // Which way the wind blows across the screen, as the island lies now: everything in the air goes with it.
  const blowing = at(geo, wind.x, wind.y);
  const gust = Math.hypot(blowing.x, blowing.y) || 1;
  const windX = blowing.x / gust;
  const windY = blowing.y / gust;
  // Always in the air, whatever the season: wisps of mist and the odd seed, carried across on the wind.
  const driftPath = usePathValue(sky => {
    'worklet';
    if (skyW <= 0) return;
    const t = trafficClock.value / 1000;
    // Far enough to cross the screen corner to corner, with room to come in from outside it.
    const span = Math.hypot(skyW, skyH) + 80;
    for (let i = 0; i < 22; i++) {
      const a = (i * 0.618034) % 1;
      const b = (i * 0.754878 + 0.17) % 1;
      // Along the wind, round and round; and a fixed place across it, wavering a little.
      const along = ((a * span + t * (34 + b * 46)) % span) - span / 2;
      const across = (b - 0.5) * span + Math.sin(t * 0.8 + i * 1.7) * 9;
      const x = skyW / 2 + windX * along - windY * across;
      const y = skyH / 2 + windY * along + windX * across;
      // Most are streaks of mist, long and faint; every third is a seed, a dot with a short tail.
      const length = i % 3 === 0 ? 3 : 14 + a * 22;
      sky.moveTo(x, y);
      sky.lineTo(x - windX * length, y - windY * length);
    }
  });
  const weatherPath = usePathValue(sky => {
    'worklet';
    if (falls === null || skyW <= 0) return;
    const t = trafficClock.value / 1000;
    const motes = falls === 'rain' ? 70 : falls === 'snow' ? 60 : 26;
    for (let i = 0; i < motes; i++) {
      // Two numbers that differ for every mote and never change: where it starts across and down.
      const a = (i * 0.618034) % 1;
      const b = (i * 0.754878 + 0.31) % 1;
      if (falls === 'rain') {
        // Rain slants the way the wind blows.
        const y = (b * skyH + t * (520 + a * 260)) % skyH;
        const x = (((a * skyW * 1.3 + y * 0.3 * windX) % skyW) + skyW) % skyW;
        sky.moveTo(x, y);
        sky.lineTo(x + 4 * windX, y + 13);
      } else if (falls === 'snow') {
        const y = (b * skyH + t * (26 + a * 34)) % skyH;
        const x = (((a * skyW + Math.sin(t * 0.9 + i) * 14 + t * 16 * windX) % skyW) + skyW) % skyW;
        sky.addCircle(x, y, 1.3 + b * 1.7);
      } else {
        const y = (b * skyH + t * (38 + a * 40)) % skyH;
        const x = (((a * skyW + Math.sin(t * 1.3 + i * 2.1) * 26 + t * 42 * windX) % skyW) + skyW) % skyW;
        const tilt = Math.sin(t * 2.2 + i);
        sky.moveTo(x - 4, y - tilt * 2);
        sky.quadTo(x, y - 3 - tilt, x + 4, y + tilt * 2);
        sky.quadTo(x, y + 2.5 - tilt, x - 4, y - tilt * 2);
        sky.close();
      }
    }
  });

  // One clock moves every carrier: the dashes of the busy paths slide along them.
  const march = useSharedValue(0);
  useEffect(() => {
    march.value = 0;
    march.value = withRepeat(withTiming(1, { duration: 3700, easing: Easing.linear }), -1, false);
  }, [march]);
  const marchPhase = useDerivedValue(() => -march.value * CARRIER_GAP);

  // The ground a selected service building shelters: every tile of land in its lee, downwind of it.
  const reachPath = useMemo(() => {
    const lee = selectedBuilding ? leeOf(defs, selectedBuilding, wind) : null;
    if (!lee) return null;
    const path = Skia.PathBuilder.Make();
    run.tiles.forEach((tile, i) => {
      if (tile.gap) return;
      const x = i % grid;
      const y = Math.floor(i / grid);
      if (x < lee.x0 || x > lee.x1 || y < lee.y0 || y > lee.y1) return;
      const c = centre(i);
      tileShape(path, geo, c.x, c.y);
    });
    return path.build();
  }, [selectedBuilding, defs, run.tiles, grid, centre, geo, wind]);
  // The wind, drawn on the sky off the coast it comes in over: three streaks, each ending in an arrowhead.
  const windPath = useMemo(() => {
    const mid = (grid - 1) / 2;
    const out = grid / 2 + 1.1;
    const path = Skia.PathBuilder.Make();
    for (const [aside, length] of [[-1.3, 0.55], [0, 0.85], [1.3, 0.55]] as const) {
      const cx = mid - wind.x * out - wind.y * aside;
      const cy = mid - wind.y * out + wind.x * aside;
      const tail = at(geo, cx - wind.x * length, cy - wind.y * length);
      const head = at(geo, cx + wind.x * length, cy + wind.y * length);
      const barbA = at(geo, cx + wind.x * (length - 0.32) - wind.y * 0.22, cy + wind.y * (length - 0.32) + wind.x * 0.22);
      const barbB = at(geo, cx + wind.x * (length - 0.32) + wind.y * 0.22, cy + wind.y * (length - 0.32) - wind.x * 0.22);
      path.moveTo(tail.x, tail.y);
      path.lineTo(head.x, head.y);
      path.moveTo(barbA.x, barbA.y);
      path.lineTo(head.x, head.y);
      path.lineTo(barbB.x, barbB.y);
    }
    return path.build();
  }, [grid, geo, wind]);
  // From an angle a building hides most of its own ground, so it also gets a marker hanging over its roof.
  const selectedMarker = useMemo(() => {
    if (!selectedBuilding || geo.rise < 0.2 || selectedBuilding.id === dragging?.id) return null;
    const off = footOffset(selectedSize.w, selectedSize.h, geo);
    const box = sizedBox(geo, selectedSize.w, selectedSize.h, Math.min(Math.max(selectedBuilding.level, 1), 4));
    return [{ translateX: off.x }, { translateY: off.y + box.roof - 58 * geo.rise }];
  }, [selectedBuilding, selectedSize.w, selectedSize.h, geo, dragging]);
  const draggingSize = dragging ? sizeOf(defs, dragging.type, dragging.turned) : { w: 1, h: 1 };
  // The middle of the ground a carried building would cover, where its cross or plus is drawn.
  const dropMarkTransform = useMemo(() => {
    const off = footOffset(draggingSize.w, draggingSize.h, geo);
    return [{ translateX: off.x }, { translateY: off.y }];
  }, [draggingSize.w, draggingSize.h, geo]);

  return (
    <GestureDetector gesture={gesture}>
      <RNView style={styles.root} onLayout={onLayout}>
        <ArtLoader onLoaded={setArt} />
        <Canvas style={styles.root}>
          {/* The sky of the Unfinished World: pale above, warm toward the Heart, which hangs small and bright below the horizon line. */}
          {size.width > 0 && (
            <>
              <Rect x={0} y={0} width={size.width} height={size.height}>
                <LinearGradient start={vec(0, 0)} end={vec(0, size.height)} colors={(season && SEASON_LOOK[season]?.sky) || ['#8FD0F0', '#BFE6F5', '#F6E3C5']} />
              </Rect>
              <Circle cx={size.width * 0.8} cy={size.height * 0.86} r={80}>
                <RadialGradient
                  c={vec(size.width * 0.8, size.height * 0.86)}
                  r={80}
                  colors={['rgba(255,250,235,0.95)', 'rgba(255,236,200,0.5)', 'rgba(255,225,175,0)']}
                  positions={[0, 0.16, 1]}
                />
              </Circle>
            </>
          )}
          <Group transform={worldTransform}>
            <Path path={windPath} color="#FFFFFF" style="stroke" strokeWidth={4} strokeCap="round" strokeJoin="round" opacity={0.75} />
            {ground.cliffs.map(cliff => (
              <React.Fragment key={cliff.key}>
                <Path path={cliff.path} color={cliff.left ? '#5A4A3C' : '#74624F'}>
                  {rock && <ImageShader image={rock} tx="repeat" ty="clamp" fit="none" matrix={cliff.matrix} />}
                </Path>
                {/* The side turned from the sun is darker. */}
                {rock && cliff.left && <Path path={cliff.path} color="#1B1420" opacity={0.28} />}
              </React.Fragment>
            ))}
            <Path path={ground.lip} color="#4E9A55" />
            <Path path={ground.all} color="#5E6B7A" />
            <Path path={ground.plain} color={GROUND.plain}>
              {grass && <ImageShader image={grass} tx="repeat" ty="repeat" fit="none" matrix={grassMatrix} />}
            </Path>
            {ground.special.map(s => {
              // Special ground is a patch of its own kind lying on the grass, where there are pictures for both.
              const patch = grass ? groundArt(art, s.kind) : null;
              return patch && grass ? (
                <React.Fragment key={s.kind}>
                  <Path path={s.path}>
                    <ImageShader image={grass} tx="repeat" ty="repeat" fit="none" matrix={grassMatrix} />
                  </Path>
                  <Path path={s.path}>
                    <ImageShader image={patch} tx="repeat" ty="repeat" fit="none" matrix={grassMatrix} />
                  </Path>
                </React.Fragment>
              ) : (
                <Path key={s.kind} path={s.path} color={GROUND[s.kind]} />
              );
            })}
            {/* The season lies over the ground: green after rain, gold in the gales, white in the stillness. */}
            {season && SEASON_LOOK[season] ? <Path path={ground.all} color={SEASON_LOOK[season]!.wash} opacity={SEASON_LOOK[season]!.washOpacity} /> : null}
            <Path path={ground.all} color={GROUND.line} style="stroke" strokeWidth={1} opacity={grass ? 0.3 : 0.5} />

            {roads && (
              <>
                {/* The lanes: packed earth with a darker verge. */}
                <Path path={roads.fine} color="#A8926A" style="stroke" strokeWidth={LANE + 3} strokeCap="round" strokeJoin="round" />
                <Path path={roads.fine} color="#DCCBA2" style="stroke" strokeWidth={LANE} strokeCap="round" strokeJoin="round" />
                <Path path={roads.long} color="#E0796B" style="stroke" strokeWidth={3} strokeJoin="round" opacity={0.9}>
                  <DashPathEffect intervals={[9, 5]} />
                </Path>
                {/* The carriers: someone with a handcart stamped along every busy path, loaded on the way to the workplace and empty on the way back. */}
                {pictured && fleet.count > 0 && <Atlas image={trafficSheet} sprites={trafficSprites} transforms={trafficTransforms} />}
                {!pictured && ([
                  { path: roads.busy, side: -1, loaded: true },
                  { path: roads.back, side: -1, loaded: false },
                ] as const).map(stream => (
                  <React.Fragment key={stream.loaded ? 'out' : 'back'}>
                    <Path path={stream.path} color="#1F2430" style="stroke" strokeWidth={1}>
                      <Path1DPathEffect path={cartPath('outline', stream.side)} advance={CARRIER_GAP} phase={marchPhase} style="translate" />
                    </Path>
                    <Path path={stream.path} color="#1F2430" style="stroke" strokeWidth={1}>
                      <Path1DPathEffect path={carrierPath(1.25)} advance={CARRIER_GAP} phase={marchPhase} style="translate" />
                    </Path>
                    <Path path={stream.path} color="#9A6534" style="stroke" strokeWidth={1}>
                      <Path1DPathEffect path={cartPath('body', stream.side)} advance={CARRIER_GAP} phase={marchPhase} style="translate" />
                    </Path>
                    {stream.loaded && (
                      <Path path={stream.path} color="#E8C77E" style="stroke" strokeWidth={1}>
                        <Path1DPathEffect path={cartPath('load', stream.side)} advance={CARRIER_GAP} phase={marchPhase} style="translate" />
                      </Path>
                    )}
                    <Path path={stream.path} color="#2B2118" style="stroke" strokeWidth={1}>
                      <Path1DPathEffect path={cartPath('wheels', stream.side)} advance={CARRIER_GAP} phase={marchPhase} style="translate" />
                    </Path>
                    <Path path={stream.path} color={stream.loaded ? '#F4D9B0' : '#D9C3A0'} style="stroke" strokeWidth={1}>
                      <Path1DPathEffect path={carrierPath(1)} advance={CARRIER_GAP} phase={marchPhase} style="translate" />
                    </Path>
                  </React.Fragment>
                ))}
              </>
            )}

            {reachPath && <Path path={reachPath} color="#3A86FF" opacity={0.35} />}


            {sprites}

            {pulseTransform && (
              <Group transform={pulseTransform}>
                <Circle cx={0} cy={0} r={pulseRadius} color="#FFFFFF" style="stroke" strokeWidth={3} opacity={pulseOpacity} />
              </Group>
            )}

            {/* What is selected, drawn over everything so a building cannot hide it: its ground outlined, and a marker over its roof. */}
            {selectedTransform && (
              <Group transform={selectedTransform}>
                <Path path={footPath(geo, selectedSize.w, selectedSize.h)} color="#1F2430" style="stroke" strokeWidth={5} opacity={0.6} />
                <Path path={footPath(geo, selectedSize.w, selectedSize.h)} color="#FFE066" style="stroke" strokeWidth={3} />
                {selectedMarker && (
                  <Group transform={selectedMarker}>
                    <Path path={markerPath()} color="#1F2430" style="stroke" strokeWidth={3} />
                    <Path path={markerPath()} color="#FFE066" />
                  </Group>
                )}
              </Group>
            )}

            {/* Where a carried building would land: every tile it would cover, filled and outlined, over the
                buildings so nothing hides it. Yellow to move, green to merge, red when it cannot go there. */}
            <Group transform={highlightTransform} opacity={highlightOpacity}>
              <Path path={footPath(geo, draggingSize.w, draggingSize.h)} color={highlightColour} opacity={0.5} />
              <Path path={footPath(geo, draggingSize.w, draggingSize.h)} color="#1F2430" style="stroke" strokeWidth={5} opacity={0.6} />
              <Path path={footPath(geo, draggingSize.w, draggingSize.h)} color={highlightColour} style="stroke" strokeWidth={3} />
              <Group transform={dropMarkTransform}>
                <Group opacity={crossOpacity}>
                  <Path path={dropCross()} color="#1F2430" style="stroke" strokeWidth={3} />
                  <Path path={dropCross()} color="#FFFFFF" />
                </Group>
                <Group opacity={plusOpacity}>
                  <Path path={dropPlus()} color="#1F2430" style="stroke" strokeWidth={3} />
                  <Path path={dropPlus()} color="#FFFFFF" />
                </Group>
              </Group>
            </Group>

            {dragging && (
              <Group transform={ghostTransform} opacity={0.6}>
                <BuildingSprite
                  geo={geo}
                  type={dragging.type}
                  level={dragging.level}
                  tier={dragging.tier}
                  w={draggingSize.w}
                  h={draggingSize.h}
                  image={pictureOf(dragging).image}
                  mirrored={pictureOf(dragging).mirrored}
                />
              </Group>
            )}

            {/* The Drift Crate, over everything: tap it to open it, or carry it to a crew. */}
            {crate && (
              <Group opacity={crateOpacity}>
                <Group transform={crateShadowTransform}>
                  <Circle cx={0} cy={0} r={13} color="#1B1420" opacity={0.22} />
                </Group>
                <Group transform={crateTransform}>
                  {art.get('crate') ? (
                    <SkiaImage
                      image={art.get('crate')!}
                      x={-CRATE_ANCHOR.x * CRATE_SCALE}
                      y={-CRATE_ANCHOR.y * CRATE_SCALE}
                      width={CRATE_SIZE.w * CRATE_SCALE}
                      height={CRATE_SIZE.h * CRATE_SCALE}
                    />
                  ) : (
                    <>
                      <Circle cx={0} cy={-CRATE_BOX - 44} r={20} color="#C8452F" />
                      <RoundedRect x={-11} y={-CRATE_BOX - 9} width={22} height={18} r={3} color="#9A6534" />
                    </>
                  )}
                </Group>
              </Group>
            )}
          </Group>
          <Path path={driftPath} color="#FFFFFF" opacity={0.5} style="stroke" strokeWidth={1.8} strokeCap="round" />
          {weather && (
            <Path path={weatherPath} color={weather.colour} opacity={weather.opacity} style={weather.falls === 'rain' ? 'stroke' : 'fill'} strokeWidth={1.4} strokeCap="round" />
          )}
        </Canvas>
      </RNView>
    </GestureDetector>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#BFE6F5' },
});

// ---------------------------------------------------------------------------
// Turning the map
//
// The board above always draws its grid the same way round. To look at the
// island from another side, everything it is given is turned first, and what
// it reports back (taps, drops) is turned back again. The game itself never
// knows which way the player is looking.
// ---------------------------------------------------------------------------

/** Where a point on the grid goes when the map is turned `turns` quarter turns clockwise. */
function spun(grid: number, turns: number, x: number, y: number): { x: number; y: number } {
  const n = grid - 1;
  switch (((turns % 4) + 4) % 4) {
    case 1:
      return { x: n - y, y: x };
    case 2:
      return { x: n - x, y: n - y };
    case 3:
      return { x: y, y: n - x };
    default:
      return { x, y };
  }
}

function spunTile(grid: number, turns: number, tile: number): number {
  const p = spun(grid, turns, tile % grid, Math.floor(tile / grid));
  return p.y * grid + p.x;
}

export interface IslandMapProps extends Omit<BoardProps, 'keelTile' | 'facing' | 'half'> {
  /** Eighths of a turn clockwise from the way the island is stored: 0 to 7. */
  turns?: number;
}

export const IslandMap: React.FC<IslandMapProps> = ({ turns = 0, defs, island, run, view, selectedTile, onTapTile, onDrop, onCrate, ...rest }) => {
  const grid = run.gridSize;
  // Every second step is a quarter turn, done by turning what the board is given. The steps between
  // are an eighth further on, and the board draws those itself, square on.
  const eighths = ((Math.round(turns) % 8) + 8) % 8;
  const facing = Math.floor(eighths / 2);
  const half = eighths % 2 === 1;
  const back = (4 - facing) % 4;

  // Each part is turned on its own, so a part that has not changed keeps the board from redrawing it.
  const tiles = useMemo(() => {
    if (facing === 0) return run.tiles;
    const out = run.tiles.slice();
    run.tiles.forEach((tile, i) => {
      out[spunTile(grid, facing, i)] = tile;
    });
    return out;
  }, [run.tiles, grid, facing]);
  const buildings = useMemo(() => {
    if (facing === 0) return run.buildings;
    return run.buildings.map((b): Building => {
      const { w, h } = sizeOf(defs, b.type, b.turned);
      const a = spun(grid, facing, b.x, b.y);
      const c = spun(grid, facing, b.x + w - 1, b.y + h - 1);
      const { turned, ...rest } = b;
      // Seen from the side, a long building runs the other way; its picture is mirrored to match.
      const nowTurned = facing % 2 === 1 ? !turned : turned === true;
      return { ...rest, x: Math.min(a.x, c.x), y: Math.min(a.y, c.y), ...(nowTurned ? { turned: true as const } : {}) };
    });
  }, [run.buildings, defs, grid, facing]);
  const crews = useMemo(
    () => (facing === 0 ? run.crews : run.crews.map(c => (c ? { ...c, tile: spunTile(grid, facing, c.tile) } : c))),
    [run.crews, grid, facing]
  );
  const shownRun = useMemo(() => (facing === 0 ? run : { ...run, tiles, buildings, crews }), [run, tiles, buildings, crews, facing]);

  const frontier = useMemo(
    () => (facing === 0 ? view.frontier : view.frontier.map(f => ({ ...f, tile: spunTile(grid, facing, f.tile) }))),
    [view.frontier, grid, facing]
  );
  const hints = useMemo(() => {
    if (facing === 0) return view.hints;
    const out: View['hints'] = {};
    for (const key in view.hints) out[spunTile(grid, facing, Number(key))] = view.hints[key]!;
    return out;
  }, [view.hints, grid, facing]);
  const shownView = useMemo(() => (facing === 0 ? view : { ...view, frontier, hints }), [view, frontier, hints, facing]);

  const tapped = useCallback((tile: number) => onTapTile(spunTile(grid, back, tile)), [onTapTile, grid, back]);
  const crated = useCallback((tile: number | null) => onCrate?.(tile === null ? null : spunTile(grid, back, tile)), [onCrate, grid, back]);
  const dropped = useCallback(
    (id: number, x: number, y: number) => {
      const building = run.buildings.find(b => b.id === id);
      if (!building) return;
      const size = sizeOf(defs, building.type, building.turned);
      const w = facing % 2 === 1 ? size.h : size.w;
      const h = facing % 2 === 1 ? size.w : size.h;
      const a = spun(grid, back, x, y);
      const c = spun(grid, back, x + w - 1, y + h - 1);
      onDrop(id, Math.min(a.x, c.x), Math.min(a.y, c.y));
    },
    [onDrop, run.buildings, defs, grid, facing, back]
  );

  return (
    <Board
      {...rest}
      defs={defs}
      island={island}
      run={shownRun}
      view={shownView}
      keelTile={spunTile(grid, facing, keelIndex(island))}
      facing={facing}
      half={half}
      selectedTile={selectedTile === null ? null : spunTile(grid, facing, selectedTile)}
      onTapTile={tapped}
      onDrop={dropped}
      onCrate={crated}
    />
  );
};

export default IslandMap;
