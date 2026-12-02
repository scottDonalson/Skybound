/**
 * The island, drawn with Skia. Grew out of the M0 spike.
 *
 * - One finger on a building picks it up; drop it on a twin to merge or on
 *   empty ground to move. One finger on anything else pans. Two fingers zoom.
 * - A touch that does not travel is a tap, reported with the tile it landed on.
 * - Touch picks what is drawn: buildings are tested front to back against their
 *   outline, so one can be grabbed by its roof when its base is hidden.
 * - The camera can look from an angle or straight down. Straight down, nothing
 *   hides anything else, which makes crowded ground easier to work.
 *
 * Pan, zoom and the dragged building run on the UI thread through shared
 * values. React re-renders only when the island itself changes.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LayoutChangeEvent, Platform, StyleSheet, View as RNView } from 'react-native';
import {
  Canvas,
  Circle,
  Group,
  Path,
  Rect,
  Skia,
  Text as SkiaText,
  matchFont,
  type SkFont,
  type SkPath,
  type SkPathBuilder,
} from '@shopify/react-native-skia';
import {
  GestureDetector,
  usePanGesture,
  usePinchGesture,
  useSimultaneousGestures,
} from 'react-native-gesture-handler';
import { useDerivedValue, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { keelIndex, landBounds, type Building, type GameDefs, type IslandDef, type Run, type View } from '@skybound/sim';
import {
  KEEL,
  BLOCKER_LOOK,
  BUILDING_LOOK,
  DWELLING_TIER_LABEL,
  FALLBACK_BLOCKER,
  FALLBACK_BUILDING,
  GROUND,
  NODE_COLOUR,
  type BoxColours,
} from './look';

// ---------------------------------------------------------------------------
// Geometry. Tile (0,0) is centred on the world origin.
//
// The camera's elevation decides two things: how squashed the ground is
// (its sine) and how tall anything standing on it looks (its cosine).
// ---------------------------------------------------------------------------

const TILE_W = 64;
const HALF_W = TILE_W / 2;
const MIN_SCALE = 0.4;
const MAX_SCALE = 3;
const DRAG_LIFT = 14;
const TAP_SLOP = 8;

/** Ground squash at the angled view (a 2:1 diamond) and looking straight down. */
const SQUASH_ANGLED = 0.5;
const SQUASH_TOP_DOWN = 1;

const BOX_INSET = 0.72;
const BOX_W = HALF_W * BOX_INSET;
const BOX_BASE_HEIGHT = 10;
const BOX_HEIGHT_PER_LEVEL = 7;
const SLAB_HEIGHT = 10;
const KEEL_HEIGHT = 46;

function diamond(path: SkPathBuilder, cx: number, cy: number, w: number, h: number) {
  path.moveTo(cx, cy - h);
  path.lineTo(cx + w, cy);
  path.lineTo(cx, cy + h);
  path.lineTo(cx - w, cy);
  path.close();
}

interface BoxPaths {
  top: SkPath;
  left: SkPath;
  right: SkPath;
  height: number;
}

/** A box standing on a tile: top, left face, right face. */
function boxPaths(height: number, w: number, h: number): BoxPaths {
  const top = Skia.PathBuilder.Make();
  top.moveTo(0, -h - height);
  top.lineTo(w, -height);
  top.lineTo(0, h - height);
  top.lineTo(-w, -height);
  top.close();

  const left = Skia.PathBuilder.Make();
  left.moveTo(-w, -height);
  left.lineTo(0, h - height);
  left.lineTo(0, h);
  left.lineTo(-w, 0);
  left.close();

  const right = Skia.PathBuilder.Make();
  right.moveTo(w, -height);
  right.lineTo(0, h - height);
  right.lineTo(0, h);
  right.lineTo(w, 0);
  right.close();

  return { top: top.build(), left: left.build(), right: right.build(), height };
}

interface Geometry {
  /** Half a tile's height on screen. */
  halfH: number;
  boxH: number;
  /** How much of a thing's height shows: 1 at the angled view, 0 straight down. */
  rise: number;
  boxes: BoxPaths[];
  keelBox: BoxPaths;
  slab: BoxPaths;
  tilePath: SkPath;
}

const geometries = new Map<number, Geometry>();
function geometryFor(squash: number): Geometry {
  let geo = geometries.get(squash);
  if (geo) return geo;
  const halfH = HALF_W * squash;
  const boxH = halfH * BOX_INSET;
  const angled = Math.sqrt(1 - SQUASH_ANGLED * SQUASH_ANGLED);
  const rise = Math.sqrt(Math.max(0, 1 - squash * squash)) / angled;
  const tile = Skia.PathBuilder.Make();
  diamond(tile, 0, 0, HALF_W, halfH);
  geo = {
    halfH,
    boxH,
    rise,
    boxes: [1, 2, 3, 4].map(level => boxPaths((BOX_BASE_HEIGHT + level * BOX_HEIGHT_PER_LEVEL) * rise, BOX_W, boxH)),
    keelBox: boxPaths(KEEL_HEIGHT * rise, BOX_W * 0.8, boxH * 0.8),
    slab: boxPaths(SLAB_HEIGHT * rise, HALF_W, halfH),
    tilePath: tile.build(),
  };
  geometries.set(squash, geo);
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
  rise: number
): number {
  'worklet';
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
  paused: '#6C757D',
};

const BuildingSprite = React.memo(function BuildingSprite({
  geo,
  type,
  level,
  status,
  tier,
  boosted,
}: {
  geo: Geometry;
  type: string;
  level: number;
  status?: string;
  tier?: number;
  boosted?: boolean;
}) {
  const look = BUILDING_LOOK[type] ?? FALLBACK_BUILDING;
  const box = geo.boxes[Math.min(Math.max(level, 1), geo.boxes.length) - 1]!;
  const letter = type === 'dwelling' ? DWELLING_TIER_LABEL[tier ?? 0] ?? look.label : look.label;
  const text = `${letter}${level}${boosted ? '+' : ''}`;
  const paused = status === 'paused';
  return (
    <Group opacity={paused ? 0.55 : 1}>
      <Path path={box.left} color={look.colours.left} />
      <Path path={box.right} color={look.colours.right} />
      <Path path={box.top} color={look.colours.top} />
      {labelFont && (
        <SkiaText font={labelFont} text={text} x={-labelWidth(text) / 2} y={-box.height + 4} color="#1F2430" />
      )}
      {status && STATUS_COLOUR[status] && (
        <>
          <Circle cx={0} cy={-box.height - geo.boxH - 6} r={4.5} color="#FFFFFF" />
          <Circle cx={0} cy={-box.height - geo.boxH - 6} r={3.3} color={STATUS_COLOUR[status]} />
        </>
      )}
    </Group>
  );
});

const BlockerSprite = React.memo(function BlockerSprite({
  geo,
  blocker,
  frontier,
  hintColour,
  progress,
}: {
  geo: Geometry;
  blocker: string;
  frontier: boolean;
  hintColour: string | null;
  progress: number | null;
}) {
  const look = BLOCKER_LOOK[blocker] ?? FALLBACK_BLOCKER;
  const top = -geo.slab.height;
  return (
    <Group opacity={frontier ? 1 : 0.5}>
      <Path path={geo.slab.left} color={look.side} />
      <Path path={geo.slab.right} color={look.side} />
      <Path path={geo.slab.top} color={look.top} />
      {/* Straight down there are no sides to tell one slab from the next. */}
      {geo.rise < 0.2 && <Path path={geo.slab.top} color={look.side} style="stroke" strokeWidth={1.5} />}
      {hintColour && (
        <>
          <Circle cx={0} cy={top} r={6} color="#1F2430" />
          <Circle cx={0} cy={top} r={4.5} color={hintColour} />
        </>
      )}
      {progress !== null && (
        <>
          <Rect x={-16} y={top - 22} width={32} height={6} color="#1F2430" />
          <Rect x={-15} y={top - 21} width={30 * progress} height={4} color="#3DDC84" />
        </>
      )}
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

export interface IslandMapProps {
  defs: GameDefs;
  island: IslandDef;
  run: Run;
  view: View;
  selectedTile: number | null;
  /** Look straight down instead of from an angle. */
  topDown?: boolean;
  onTapTile: (tile: number) => void;
  /** A building was dropped on a different tile. */
  onDrop: (buildingId: number, x: number, y: number) => void;
}

export const IslandMap: React.FC<IslandMapProps> = ({
  defs,
  island,
  run,
  view,
  selectedTile,
  topDown = false,
  onTapTile,
  onDrop,
}) => {
  const grid = run.gridSize;
  const maxLevel = defs.rules.maxLevel;
  const keel = keelIndex(island);
  const [dragging, setDragging] = useState<Building | null>(null);

  const geo = geometryFor(topDown ? SQUASH_TOP_DOWN : SQUASH_ANGLED);
  const { halfH, boxH, rise } = geo;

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
  const hover = useSharedValue(-1);
  const hoverState = useSharedValue(0); // 0 none, 1 move, 2 merge, 3 invalid
  const downX = useSharedValue(0);
  const downY = useSharedValue(0);
  const travelled = useSharedValue(0);

  // Per-tile mirrors of the island for hit-testing on the UI thread.
  const occupancy = useSharedValue<number[]>([]);
  const requiredNode = useSharedValue<number[]>([]);
  const openMask = useSharedValue<number[]>([]);
  const landMask = useSharedValue<number[]>([]);
  const nodeMask = useSharedValue<number[]>([]);

  const typeIds = useMemo(() => Object.keys(defs.buildings), [defs]);

  useEffect(() => {
    const nodeCode = (node: string | null | undefined) =>
      node === 'oreVein' ? 1 : node === 'fertileSoil' ? 2 : node === 'mistMeadow' ? 3 : 0;
    const count = grid * grid;
    const occ = new Array<number>(count).fill(0);
    const req = new Array<number>(count).fill(0);
    for (const b of run.buildings) {
      const tile = b.y * grid + b.x;
      // Type, tier and level in one number: same code means the two can merge.
      occ[tile] = ((typeIds.indexOf(b.type) + 1) * 10 + (b.tier ?? 0)) * 10 + b.level;
      req[tile] = nodeCode(defs.buildings[b.type]?.requiresNode);
    }
    occupancy.value = occ;
    requiredNode.value = req;
    openMask.value = run.tiles.map((t, i) => (t.blocker === null && !t.gap && i !== keel ? 1 : 0));
    landMask.value = run.tiles.map(t => (t.gap ? 0 : 1));
    nodeMask.value = run.tiles.map(t => nodeCode(t.node));
  }, [run.buildings, run.tiles, grid, keel, defs, typeIds, occupancy, requiredNode, openMask, landMask, nodeMask]);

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
  const halfHRef = useRef(halfH);
  useEffect(() => {
    if (size.width === 0) return;
    const [minX = 0, minY = 0, maxX = 0, maxY = 0] = land.split(',').map(Number);
    const across = maxX - minX + 1 + (maxY - minY + 1);
    const fit = Math.min(1.4, (size.width - 16) / (across * HALF_W));
    const midX = (minX + maxX) / 2;
    const midY = (minY + maxY) / 2;
    scale.value = fit;
    tx.value = size.width / 2 - (midX - midY) * HALF_W * fit;
    ty.value = size.height / 2 - (midX + midY) * halfHRef.current * fit;
  }, [size, land, island.id, scale, tx, ty]);

  // Tilting keeps whatever is in the middle of the screen in the middle.
  useEffect(() => {
    const before = halfHRef.current;
    halfHRef.current = halfH;
    if (before === halfH || size.height === 0) return;
    const middle = size.height / 2;
    ty.value = middle - (middle - ty.value) * (halfH / before);
  }, [halfH, size.height, ty]);

  // --- JS-side handlers, called from worklets -----------------------------

  const startDrag = useCallback(
    (tile: number) => {
      const x = tile % grid;
      const y = Math.floor(tile / grid);
      setDragging(run.buildings.find(b => b.x === x && b.y === y) ?? null);
    },
    [run.buildings, grid]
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
      const tile = pickBuilding(wx, wy, occupancy.value, grid, halfH, boxH, rise);
      if (tile < 0) return;
      const baseX = ((tile % grid) - Math.floor(tile / grid)) * HALF_W;
      const baseY = ((tile % grid) + Math.floor(tile / grid)) * halfH;
      grabX.value = baseX - wx;
      grabY.value = baseY - wy;
      dragFrom.value = tile;
      dragX.value = baseX;
      dragY.value = baseY;
      hover.value = tile;
      hoverState.value = 0;
      scheduleOnRN(startDrag, tile);
    },
    onUpdate: e => {
      'worklet';
      travelled.value += Math.abs(e.changeX) + Math.abs(e.changeY);
      if (dragFrom.value < 0) {
        tx.value += e.changeX;
        ty.value += e.changeY;
        return;
      }
      const wx = (e.x - tx.value) / scale.value + grabX.value;
      const wy = (e.y - ty.value) / scale.value + grabY.value;
      dragX.value = wx;
      dragY.value = wy;
      const gx = Math.round((wx / HALF_W + wy / halfH) / 2);
      const gy = Math.round((wy / halfH - wx / HALF_W) / 2);
      if (gx < 0 || gy < 0 || gx >= grid || gy >= grid || (landMask.value[gy * grid + gx] ?? 0) === 0) {
        hover.value = -1;
        hoverState.value = 0;
        return;
      }
      const tile = gy * grid + gx;
      hover.value = tile;
      if (tile === dragFrom.value) {
        hoverState.value = 0;
        return;
      }
      const source = occupancy.value[dragFrom.value] ?? 0;
      const target = occupancy.value[tile] ?? 0;
      if (target !== 0) {
        hoverState.value = target === source && source % 10 < maxLevel ? 2 : 3;
      } else {
        const needs = requiredNode.value[dragFrom.value] ?? 0;
        const fits = needs === 0 || (nodeMask.value[tile] ?? 0) === needs;
        hoverState.value = (openMask.value[tile] ?? 0) === 1 && fits ? 1 : 3;
      }
    },
    onFinalize: () => {
      'worklet';
      const from = dragFrom.value;
      dragFrom.value = -1;
      hover.value = -1;
      hoverState.value = 0;

      if (from >= 0) {
        const gx = Math.round((dragX.value / HALF_W + dragY.value / halfH) / 2);
        const gy = Math.round((dragY.value / halfH - dragX.value / HALF_W) / 2);
        if (travelled.value < TAP_SLOP || gy * grid + gx === from) {
          scheduleOnRN(tap, from);
        } else {
          scheduleOnRN(endDrag, from, gx, gy);
        }
        return;
      }
      if (travelled.value >= TAP_SLOP) return;
      const wx = (downX.value - tx.value) / scale.value;
      const wy = (downY.value - ty.value) / scale.value;
      const gx = Math.round((wx / HALF_W + wy / halfH) / 2);
      const gy = Math.round((wy / halfH - wx / HALF_W) / 2);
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
  const highlightTransform = useDerivedValue(() => {
    const tile = hover.value < 0 ? 0 : hover.value;
    const gx = tile % grid;
    const gy = Math.floor(tile / grid);
    return [{ translateX: (gx - gy) * HALF_W }, { translateY: (gx + gy) * halfH }];
  }, [grid, halfH]);
  const highlightOpacity = useDerivedValue(() => (hoverState.value === 0 ? 0 : 0.8));
  const highlightColour = useDerivedValue(() =>
    hoverState.value === 2 ? '#3DDC84' : hoverState.value === 1 ? '#FFE066' : '#FF5C5C'
  );

  // --- Static layers --------------------------------------------------------

  const centre = useCallback(
    (index: number) => {
      const x = index % grid;
      const y = Math.floor(index / grid);
      return { x: (x - y) * HALF_W, y: (x + y) * halfH };
    },
    [grid, halfH]
  );

  const ground = useMemo(() => {
    const plain = Skia.PathBuilder.Make();
    const soil = Skia.PathBuilder.Make();
    const vein = Skia.PathBuilder.Make();
    const meadow = Skia.PathBuilder.Make();
    const all = Skia.PathBuilder.Make();
    run.tiles.forEach((tile, i) => {
      if (tile.gap) return;
      const c = centre(i);
      diamond(all, c.x, c.y, HALF_W, halfH);
      if (tile.blocker !== null) return;
      if (tile.node === 'fertileSoil') diamond(soil, c.x, c.y, HALF_W, halfH);
      else if (tile.node === 'oreVein') diamond(vein, c.x, c.y, HALF_W, halfH);
      else if (tile.node === 'mistMeadow') diamond(meadow, c.x, c.y, HALF_W, halfH);
      else diamond(plain, c.x, c.y, HALF_W, halfH);
    });
    return { plain: plain.build(), soil: soil.build(), vein: vein.build(), meadow: meadow.build(), all: all.build() };
  }, [run.tiles, centre, halfH]);

  const sprites = useMemo(() => {
    const frontier = new Map(view.frontier.map(f => [f.tile, f]));
    const hints = view.hints;
    const clearing = new Map<number, number>();
    for (const c of run.crews) if (c) clearing.set(c.tile, 1 - c.remaining / Math.max(1, c.total));
    const byTile = new Map(run.buildings.map(b => [b.y * grid + b.x, b]));

    const order = run.tiles.map((_, i) => i).sort((a, b) => {
      const da = (a % grid) + Math.floor(a / grid);
      const db = (b % grid) + Math.floor(b / grid);
      return da - db || a - b;
    });

    const out: React.ReactNode[] = [];
    for (const i of order) {
      const tile = run.tiles[i]!;
      if (tile.gap) continue;
      const c = centre(i);
      const transform = [{ translateX: c.x }, { translateY: c.y }];

      if (i === keel) {
        out.push(
          <Group key={`keel`} transform={transform}>
            <Box box={geo.keelBox} colours={KEEL} opacity={view.keel.reachable ? 1 : KEEL.dim} />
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
            />
          </Group>
        );
        continue;
      }
      const building = byTile.get(i);
      if (building && building.id !== dragging?.id) {
        out.push(
          <Group key={`building-${building.id}`} transform={transform}>
            <BuildingSprite
              geo={geo}
              type={building.type}
              level={building.level}
              status={view.stalled[building.id]}
              tier={building.tier}
              boosted={(view.bonuses[building.id] ?? 0) > 0}
            />
          </Group>
        );
      }
    }
    return out;
  }, [run.tiles, run.buildings, run.crews, view.frontier, view.hints, view.stalled, view.bonuses, view.keel.reachable, grid, keel, dragging, geo, centre]);

  const selectedTransform = useMemo(() => {
    if (selectedTile === null) return null;
    const c = centre(selectedTile);
    return [{ translateX: c.x }, { translateY: c.y }];
  }, [selectedTile, centre]);

  return (
    <GestureDetector gesture={gesture}>
      <RNView style={styles.root} onLayout={onLayout}>
        <Canvas style={styles.root}>
          <Group transform={worldTransform}>
            <Path path={ground.all} color="#5E6B7A" />
            <Path path={ground.plain} color={GROUND.plain} />
            <Path path={ground.soil} color={GROUND.fertileSoil} />
            <Path path={ground.vein} color={GROUND.oreVein} />
            <Path path={ground.meadow} color={GROUND.mistMeadow} />
            <Path path={ground.all} color={GROUND.line} style="stroke" strokeWidth={1} opacity={0.5} />

            {selectedTransform && (
              <Group transform={selectedTransform}>
                <Path path={geo.tilePath} color="#FFFFFF" style="stroke" strokeWidth={3} />
              </Group>
            )}

            <Group transform={highlightTransform} opacity={highlightOpacity}>
              <Path path={geo.tilePath} color={highlightColour} />
            </Group>

            {sprites}

            {dragging && (
              <Group transform={ghostTransform} opacity={0.9}>
                <BuildingSprite geo={geo} type={dragging.type} level={dragging.level} tier={dragging.tier} />
              </Group>
            )}
          </Group>
        </Canvas>
      </RNView>
    </GestureDetector>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#BFE6F5' },
});

export default IslandMap;
