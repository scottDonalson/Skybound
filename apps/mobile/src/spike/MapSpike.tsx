/**
 * M0 spike: the island map drawn with Skia, with pan, pinch-zoom and
 * drag-to-merge.
 *
 * Purpose (docs/06-roadmap.md, M0 exit test): show that a full 9x9 grid renders
 * at 60 frames per second on a phone and that dragging one building onto its
 * twin fires a merge callback. Placeholder art, no game rules.
 *
 * Native only. `MapSpike.web.tsx` is the web stand-in.
 *
 * How it stays smooth: pan, zoom and the dragged building are driven by shared
 * values read directly by Skia on the UI thread. React only re-renders when a
 * drag starts or ends.
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';
import { Canvas, Circle, Group, Path, Skia, type SkPathBuilder } from '@shopify/react-native-skia';
import {
  GestureDetector,
  GestureHandlerRootView,
  usePanGesture,
  usePinchGesture,
  useSimultaneousGestures,
} from 'react-native-gesture-handler';
import { useDerivedValue, useFrameCallback, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { spikeIsland } from '@skybound/content';
import { MAX_LEVEL, resolveDrop, type SpikeBuilding } from './dropLogic';

// ---------------------------------------------------------------------------
// Geometry. Tile (0,0) is centred on the world origin.
// ---------------------------------------------------------------------------

const TILE_W = 64;
const TILE_H = 32;
const HALF_W = TILE_W / 2;
const HALF_H = TILE_H / 2;
const MIN_SCALE = 0.4;
const MAX_SCALE = 3;
const DRAG_LIFT = 14;

const GRID = spikeIsland.gridSize;

function tileCentre(x: number, y: number) {
  return { x: (x - y) * HALF_W, y: (x + y) * HALF_H };
}

function diamond(path: SkPathBuilder, cx: number, cy: number) {
  path.moveTo(cx, cy - HALF_H);
  path.lineTo(cx + HALF_W, cy);
  path.lineTo(cx, cy + HALF_H);
  path.lineTo(cx - HALF_W, cy);
  path.close();
}

// ---------------------------------------------------------------------------
// Static paths, built once.
// ---------------------------------------------------------------------------

const openTilesBuilder = Skia.PathBuilder.Make();
const blockedTilesBuilder = Skia.PathBuilder.Make();
const blockerTopsBuilder = Skia.PathBuilder.Make();
for (let y = 0; y < GRID; y++) {
  for (let x = 0; x < GRID; x++) {
    const c = tileCentre(x, y);
    if (spikeIsland.tiles[y * GRID + x] === 'open') {
      diamond(openTilesBuilder, c.x, c.y);
    } else {
      diamond(blockedTilesBuilder, c.x, c.y);
      diamond(blockerTopsBuilder, c.x, c.y - 10);
    }
  }
}

const openTilesPath = openTilesBuilder.build();
const blockedTilesPath = blockedTilesBuilder.build();
const blockerTopsPath = blockerTopsBuilder.build();

const highlightBuilder = Skia.PathBuilder.Make();
diamond(highlightBuilder, 0, 0);
const highlightPath = highlightBuilder.build();

const BOX_INSET = 0.72;
const BOX_W = HALF_W * BOX_INSET;
const BOX_H = HALF_H * BOX_INSET;
const BOX_BASE_HEIGHT = 10;
const BOX_HEIGHT_PER_LEVEL = 7;

/**
 * Which building is under a point, judged by what is drawn rather than by the
 * ground tile.
 *
 * A building's top sits above its own tile, over the tile behind it, and its
 * base can be hidden by the building in front. So the tile under the finger is
 * the wrong test. Instead, walk the buildings front to back and return the
 * first one whose drawn outline contains the point.
 *
 * @param occupancy per tile: type index * 10 + level, or 0 when empty
 * @returns tile index, or -1
 */
function pickBuilding(wx: number, wy: number, occupancy: number[]): number {
  'worklet';
  for (let depth = 2 * (GRID - 1); depth >= 0; depth--) {
    for (let x = Math.min(depth, GRID - 1); x >= 0; x--) {
      const y = depth - x;
      if (y >= GRID) break;
      const tile = y * GRID + x;
      const code = occupancy[tile] ?? 0;
      if (code === 0) continue;
      const dx = wx - (x - y) * HALF_W;
      const dy = wy - (x + y) * HALF_H;
      const ax = Math.abs(dx);
      if (ax > BOX_W) continue;
      // The outline of the box at this column: from the top face's upper edge
      // down to the base's lower edge.
      const slope = BOX_H * (1 - ax / BOX_W);
      const height = BOX_BASE_HEIGHT + (code % 10) * BOX_HEIGHT_PER_LEVEL;
      if (dy >= -height - slope && dy <= slope) return tile;
    }
  }
  return -1;
}

/** A box standing on a tile: top, left face, right face. Taller per level. */
function boxPaths(level: number) {
  const w = BOX_W;
  const h = BOX_H;
  const height = BOX_BASE_HEIGHT + level * BOX_HEIGHT_PER_LEVEL;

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

const BOXES = [1, 2, 3, 4].map(boxPaths);

const TYPE_COLOURS: Record<string, { top: string; left: string; right: string }> = {
  wispCollector: { top: '#F4F9FF', left: '#B9CBE0', right: '#D5E2F0' },
  condenser: { top: '#6EC1E4', left: '#3C86A8', right: '#539FC2' },
  dwelling: { top: '#F2B872', left: '#B67A39', right: '#D49852' },
  smelter: { top: '#E07A5F', left: '#A04A35', right: '#C26048' },
  loom: { top: '#B79CED', left: '#7A5FB5', right: '#987DD1' },
};
const FALLBACK_COLOUR = { top: '#CCCCCC', left: '#888888', right: '#AAAAAA' };

// ---------------------------------------------------------------------------
// Building sprite
// ---------------------------------------------------------------------------

const BuildingSprite = React.memo(function BuildingSprite({
  type,
  level,
}: {
  type: string;
  level: number;
}) {
  const colours = TYPE_COLOURS[type] ?? FALLBACK_COLOUR;
  const box = BOXES[Math.min(Math.max(level, 1), MAX_LEVEL) - 1]!;
  const pips = [];
  for (let i = 0; i < level; i++) {
    pips.push(
      <Circle key={i} cx={(i - (level - 1) / 2) * 7} cy={-box.height} r={2.2} color="#2B2B3A" />
    );
  }
  return (
    <Group>
      <Path path={box.left} color={colours.left} />
      <Path path={box.right} color={colours.right} />
      <Path path={box.top} color={colours.top} />
      {pips}
    </Group>
  );
});

// ---------------------------------------------------------------------------
// Screen
// ---------------------------------------------------------------------------

export interface MapSpikeProps {
  /** Fired when one building is dropped on a matching one. */
  onMerge?: (event: { type: string; level: number; x: number; y: number }) => void;
}

const initialBuildings: SpikeBuilding[] = spikeIsland.placements.map((p, i) => ({
  id: `b${i}`,
  x: p.x,
  y: p.y,
  type: p.type,
  level: p.level,
}));

const tilesOpen: boolean[] = spikeIsland.tiles.map(t => t === 'open');

export const MapSpike: React.FC<MapSpikeProps> = ({ onMerge }) => {
  const [buildings, setBuildings] = useState(initialBuildings);
  const [dragging, setDragging] = useState<SpikeBuilding | null>(null);
  const [merges, setMerges] = useState(0);
  const [lastEvent, setLastEvent] = useState('Drag a building onto a matching one to merge.');
  const [fps, setFps] = useState(0);

  // View transform (UI thread).
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const scale = useSharedValue(1);

  // Drag state (UI thread). Positions are in world coordinates.
  const dragFrom = useSharedValue(-1); // tile index, or -1 when not dragging
  const dragX = useSharedValue(0);
  const dragY = useSharedValue(0);
  const hover = useSharedValue(-1); // tile index under the finger
  const hoverState = useSharedValue(0); // 0 none, 1 move, 2 merge, 3 invalid
  // Offset from the finger to the building's base, fixed at pick-up, so a
  // building grabbed by its roof does not jump under the finger.
  const grabX = useSharedValue(0);
  const grabY = useSharedValue(0);

  // Per-tile mirror of the building list for hit-testing on the UI thread.
  // Encoded as type index * 10 + level, or 0 when empty.
  const occupancy = useSharedValue<number[]>([]);
  const typeIds = useMemo(() => Object.keys(TYPE_COLOURS), []);

  useEffect(() => {
    const next = new Array<number>(GRID * GRID).fill(0);
    for (const b of buildings) {
      next[b.y * GRID + b.x] = (typeIds.indexOf(b.type) + 1) * 10 + b.level;
    }
    occupancy.value = next;
  }, [buildings, occupancy, typeIds]);

  const onLayout = useCallback(
    (e: LayoutChangeEvent) => {
      const { width, height } = e.nativeEvent.layout;
      const fit = Math.min(1, (width - 16) / (GRID * TILE_W));
      scale.value = fit;
      tx.value = width / 2;
      // The grid's centre sits (GRID - 1) half-heights below tile (0,0).
      ty.value = height / 2 - (GRID - 1) * HALF_H * fit;
    },
    [scale, tx, ty]
  );

  // --- JS-side handlers, called from worklets -----------------------------

  const startDrag = useCallback(
    (tile: number) => {
      const x = tile % GRID;
      const y = Math.floor(tile / GRID);
      setDragging(buildings.find(b => b.x === x && b.y === y) ?? null);
    },
    [buildings]
  );

  const endDrag = useCallback(
    (fromTile: number, toX: number, toY: number) => {
      const from = { x: fromTile % GRID, y: Math.floor(fromTile / GRID) };
      const result = resolveDrop(buildings, tilesOpen, GRID, from, { x: toX, y: toY });
      if (result.kind === 'merge') {
        setBuildings(result.buildings);
        setMerges(n => n + 1);
        setLastEvent(`Merged into ${result.type} level ${result.level} at (${result.x}, ${result.y}).`);
        onMerge?.({ type: result.type, level: result.level, x: result.x, y: result.y });
      } else if (result.kind === 'move') {
        setBuildings(result.buildings);
        setLastEvent(`Moved to (${toX}, ${toY}).`);
      } else if (result.reason !== 'same-tile') {
        setLastEvent(`No drop: ${result.reason}.`);
      }
      setDragging(null);
    },
    [buildings, onMerge]
  );

  // --- Gestures -------------------------------------------------------------

  const pan = usePanGesture({
    maxPointers: 1,
    onBegin: e => {
      'worklet';
      const wx = (e.x - tx.value) / scale.value;
      const wy = (e.y - ty.value) / scale.value;
      const tile = pickBuilding(wx, wy, occupancy.value);
      if (tile < 0) return;
      const baseX = ((tile % GRID) - Math.floor(tile / GRID)) * HALF_W;
      const baseY = ((tile % GRID) + Math.floor(tile / GRID)) * HALF_H;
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
      if (dragFrom.value < 0) {
        tx.value += e.changeX;
        ty.value += e.changeY;
        return;
      }
      // Follow the finger, keeping the pick-up offset. The drop target is the
      // tile under the building's base, which the highlight shows.
      const wx = (e.x - tx.value) / scale.value + grabX.value;
      const wy = (e.y - ty.value) / scale.value + grabY.value;
      dragX.value = wx;
      dragY.value = wy;
      const gx = Math.round((wx / HALF_W + wy / HALF_H) / 2);
      const gy = Math.round((wy / HALF_H - wx / HALF_W) / 2);
      if (gx < 0 || gy < 0 || gx >= GRID || gy >= GRID) {
        hover.value = -1;
        hoverState.value = 0;
        return;
      }
      const tile = gy * GRID + gx;
      hover.value = tile;
      if (tile === dragFrom.value) {
        hoverState.value = 0;
        return;
      }
      const source = occupancy.value[dragFrom.value] ?? 0;
      const target = occupancy.value[tile] ?? 0;
      if (target === 0) {
        hoverState.value = tilesOpen[tile] ? 1 : 3;
      } else {
        hoverState.value = target === source && source % 10 < MAX_LEVEL ? 2 : 3;
      }
    },
    onFinalize: () => {
      'worklet';
      if (dragFrom.value < 0) return;
      const from = dragFrom.value;
      const gx = Math.round((dragX.value / HALF_W + dragY.value / HALF_H) / 2);
      const gy = Math.round((dragY.value / HALF_H - dragX.value / HALF_W) / 2);
      dragFrom.value = -1;
      hover.value = -1;
      hoverState.value = 0;
      scheduleOnRN(endDrag, from, gx, gy);
    },
  });

  const pinch = usePinchGesture({
    onUpdate: e => {
      'worklet';
    const next = Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale.value * e.scaleChange));
    const ratio = next / scale.value;
    // Keep the point under the fingers fixed.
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
    const gx = tile % GRID;
    const gy = Math.floor(tile / GRID);
    return [{ translateX: (gx - gy) * HALF_W }, { translateY: (gx + gy) * HALF_H }];
  });
  const highlightOpacity = useDerivedValue(() => (hoverState.value === 0 ? 0 : 0.75));
  const highlightColour = useDerivedValue(() =>
    hoverState.value === 2 ? '#3DDC84' : hoverState.value === 1 ? '#FFE066' : '#FF5C5C'
  );

  // --- Frame rate, measured on the UI thread -------------------------------

  const frameCount = useSharedValue(0);
  const frameTime = useSharedValue(0);
  useFrameCallback(info => {
    'worklet';
    if (info.timeSincePreviousFrame == null) return;
    frameCount.value += 1;
    frameTime.value += info.timeSincePreviousFrame;
    if (frameTime.value >= 500) {
      scheduleOnRN(setFps, Math.round((frameCount.value * 1000) / frameTime.value));
      frameCount.value = 0;
      frameTime.value = 0;
    }
  });

  // Back-to-front so nearer buildings overlap farther ones.
  const sorted = useMemo(
    () =>
      buildings
        .filter(b => b.id !== dragging?.id)
        .sort((a, b) => a.x + a.y - (b.x + b.y)),
    [buildings, dragging]
  );

  return (
    <GestureHandlerRootView style={styles.root}>
      <GestureDetector gesture={gesture}>
        <View style={styles.root} onLayout={onLayout}>
          <Canvas style={styles.root}>
            <Group transform={worldTransform}>
              <Path path={blockedTilesPath} color="#5E6B7A" />
              <Path path={blockerTopsPath} color="#8A98A8" />
              <Path path={openTilesPath} color="#7CC47F" />
              <Path path={openTilesPath} color="#4E9A55" style="stroke" strokeWidth={1} />

              <Group transform={highlightTransform} opacity={highlightOpacity}>
                <Path path={highlightPath} color={highlightColour} />
              </Group>

              {sorted.map(b => {
                const c = tileCentre(b.x, b.y);
                return (
                  <Group key={b.id} transform={[{ translateX: c.x }, { translateY: c.y }]}>
                    <BuildingSprite type={b.type} level={b.level} />
                  </Group>
                );
              })}

              {dragging && (
                <Group transform={ghostTransform} opacity={0.9}>
                  <BuildingSprite type={dragging.type} level={dragging.level} />
                </Group>
              )}
            </Group>
          </Canvas>
        </View>
      </GestureDetector>

      <View style={styles.hud} pointerEvents="none">
        <Text style={styles.hudTitle}>Map spike · {GRID}×{GRID}</Text>
        <Text style={styles.hudLine}>
          {fps} fps · {buildings.length} buildings · {merges} merges
        </Text>
        <Text style={styles.hudLine}>{lastEvent}</Text>
        <Text style={styles.hudHint}>One finger: drag a building or pan. Two fingers: zoom.</Text>
      </View>
    </GestureHandlerRootView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#BFE6F5' },
  hud: {
    position: 'absolute',
    top: 48,
    left: 12,
    right: 12,
    padding: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(20, 30, 45, 0.78)',
  },
  hudTitle: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
  hudLine: { color: '#E6EEF5', fontSize: 13, marginTop: 2 },
  hudHint: { color: '#A9BACB', fontSize: 12, marginTop: 6 },
});

export default MapSpike;
