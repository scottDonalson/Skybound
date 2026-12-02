/**
 * The game on a phone: goods bar, island map, and a panel for whatever is
 * selected. Rules live in @skybound/sim; this screen shows state and sends
 * actions.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Modal, Platform, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { defs, nextIsland } from '@skybound/content';
import { buildingAt, derive, type Action } from '@skybound/sim';
import { IslandMap } from './IslandMap';
import { Hud, Panel } from './Panels';
import { currentCtx, flushSave, useGame } from './gameStore';
import { ERROR_TEXT, GOOD_ICON, formatDuration } from './look';

function useSaveLoaded(): boolean {
  const [loaded, setLoaded] = useState(() => useGame.persist.hasHydrated());
  useEffect(() => {
    if (useGame.persist.hasHydrated()) {
      setLoaded(true);
      return;
    }
    return useGame.persist.onFinishHydration(() => setLoaded(true));
  }, []);
  return loaded;
}

export const GameScreen: React.FC = () => {
  const loaded = useSaveLoaded();
  const run = useGame(s => s.run);
  const islandId = useGame(s => s.islandId);
  const summary = useGame(s => s.summary);

  const [selected, setSelected] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Start, keep time while open, and catch up after being away. Nothing runs
  // until the save has loaded, or a returning player would be treated as new.
  useEffect(() => {
    if (!loaded) return;
    const game = useGame.getState();
    game.ensureRun(Date.now());
    game.resume(Date.now());

    const interval = setInterval(() => useGame.getState().tick(Date.now()), 1000);
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') useGame.getState().resume(Date.now());
      else flushSave();
    });
    return () => {
      clearInterval(interval);
      subscription.remove();
      flushSave();
    };
  }, [loaded]);

  const ctx = useMemo(() => currentCtx(islandId), [islandId]);
  const view = useMemo(() => (run ? derive(ctx, run) : null), [ctx, run]);

  const say = useCallback((message: string) => {
    if (!message) return;
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2200);
  }, []);

  const act = useCallback(
    (action: Action) => {
      const error = useGame.getState().dispatch(action);
      if (error) say(ERROR_TEXT[error] ?? error);
      return error;
    },
    [say]
  );

  const onDrop = useCallback(
    (buildingId: number, x: number, y: number) => {
      const current = useGame.getState().run;
      if (!current) return;
      const target = buildingAt(current, x, y);
      const error = target
        ? act({ type: 'merge', sourceId: buildingId, targetId: target.id })
        : act({ type: 'move', id: buildingId, x, y });
      if (!error) setSelected(y * current.gridSize + x);
    },
    [act]
  );

  const onTapTile = useCallback((tile: number) => {
    setSelected(previous => (previous === tile ? null : tile));
  }, []);

  if (!loaded || !run || !view) {
    return (
      <View style={styles.loading}>
        <Text style={styles.loadingText}>Skybound</Text>
      </View>
    );
  }

  const next = nextIsland(islandId);
  const done = run.completedAt !== null;

  return (
    <GestureHandlerRootView style={styles.root}>
      <View style={styles.statusPad} />
      <Hud ctx={ctx} run={run} view={view} onMenu={() => setMenuOpen(true)} />

      <View style={styles.map}>
        <IslandMap
          key={`${islandId}-${run.rng}`}
          defs={defs}
          island={ctx.island}
          run={run}
          view={view}
          selectedTile={selected}
          onTapTile={onTapTile}
          onDrop={onDrop}
        />
        {toast ? (
          <View style={styles.toast} pointerEvents="none">
            <Text style={styles.toastText}>{toast}</Text>
          </View>
        ) : null}
      </View>

      <Panel ctx={ctx} run={run} view={view} tile={selected} act={act} close={() => setSelected(null)} />

      {/* Welcome back */}
      <Modal visible={summary !== null && !done} transparent animationType="fade">
        <View style={styles.scrim}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Welcome back</Text>
            {summary ? (
              <>
                <Text style={styles.cardBody}>
                  You were away {formatDuration(summary.seconds)}
                  {summary.capped ? ' (the island only works unattended for that long)' : ''}.
                </Text>
                {Object.entries(summary.gained).map(([good, amount]) => (
                  <Text key={good} style={styles.cardLine}>
                    {GOOD_ICON[good] ?? good} +{amount}
                  </Text>
                ))}
                {summary.settlersArrived > 0 ? (
                  <Text style={styles.cardLine}>👥 +{summary.settlersArrived} settlers</Text>
                ) : null}
                {summary.clearsFinished > 0 ? (
                  <Text style={styles.cardLine}>⛏ A blocker was cleared. Your crew is waiting.</Text>
                ) : null}
                {Object.keys(summary.gained).length === 0 && summary.clearsFinished === 0 ? (
                  <Text style={styles.cardLine}>Nothing new: storage was full or production was stalled.</Text>
                ) : null}
                {view.bottleneck ? <Text style={styles.cardNote}>⚠ {view.bottleneck}</Text> : null}
              </>
            ) : null}
            <TouchableOpacity style={styles.cardButton} onPress={() => useGame.getState().dismissSummary()}>
              <Text style={styles.cardButtonText}>Continue</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Island complete */}
      <Modal visible={done} transparent animationType="fade">
        <View style={styles.scrim}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>The Beacon is lit</Text>
            <Text style={styles.cardBody}>
              {ctx.island.name} is complete in {formatDuration(run.completedAt ?? 0)} of island time.
            </Text>
            {next ? (
              <TouchableOpacity
                style={styles.cardButton}
                onPress={() => {
                  setSelected(null);
                  useGame.getState().goToNextIsland(Date.now());
                }}
              >
                <Text style={styles.cardButtonText}>Sail to {next.name}</Text>
              </TouchableOpacity>
            ) : (
              <Text style={styles.cardNote}>That is every island in this prototype.</Text>
            )}
            <TouchableOpacity
              style={[styles.cardButton, styles.cardButtonQuiet]}
              onPress={() => {
                setSelected(null);
                useGame.getState().restartIsland(Date.now());
              }}
            >
              <Text style={styles.cardButtonText}>Play {ctx.island.name} again</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Menu: playtest tools */}
      <Modal visible={menuOpen} transparent animationType="fade" onRequestClose={() => setMenuOpen(false)}>
        <View style={styles.scrim}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Playtest menu</Text>
            <Text style={styles.cardNote}>
              Island time so far: {formatDuration(run.time)}. Actions taken: {run.log.length}.
            </Text>
            {[
              { label: 'Skip 10 minutes (as if away)', seconds: 600 },
              { label: 'Skip 1 hour (as if away)', seconds: 3600 },
              { label: 'Skip 8 hours (as if away)', seconds: 28800 },
            ].map(option => (
              <TouchableOpacity
                key={option.seconds}
                style={[styles.cardButton, styles.cardButtonQuiet]}
                onPress={() => {
                  setMenuOpen(false);
                  useGame.getState().debugSkip(option.seconds);
                }}
              >
                <Text style={styles.cardButtonText}>{option.label}</Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity
              style={[styles.cardButton, styles.cardButtonDanger]}
              onPress={() => {
                setMenuOpen(false);
                setSelected(null);
                useGame.getState().restartIsland(Date.now());
              }}
            >
              <Text style={styles.cardButtonText}>Restart this island</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.cardButton} onPress={() => setMenuOpen(false)}>
              <Text style={styles.cardButtonText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </GestureHandlerRootView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#152232' },
  statusPad: { height: Platform.OS === 'android' ? (StatusBar.currentHeight ?? 24) + 4 : 50 },
  map: { flex: 1 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#152232' },
  loadingText: { color: '#FFFFFF', fontSize: 24, fontWeight: '700' },
  toast: {
    position: 'absolute',
    bottom: 12,
    alignSelf: 'center',
    backgroundColor: 'rgba(20, 30, 45, 0.92)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
  },
  toastText: { color: '#FFFFFF', fontSize: 13 },
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { backgroundColor: '#1D2D40', borderRadius: 14, padding: 18, width: '100%', maxWidth: 380 },
  cardTitle: { color: '#FFFFFF', fontSize: 20, fontWeight: '700', marginBottom: 6 },
  cardBody: { color: '#E6EEF5', fontSize: 14, marginBottom: 8 },
  cardLine: { color: '#FFFFFF', fontSize: 15, marginTop: 2 },
  cardNote: { color: '#FFD166', fontSize: 13, marginTop: 8 },
  cardButton: { backgroundColor: '#3A86FF', borderRadius: 10, paddingVertical: 11, alignItems: 'center', marginTop: 12 },
  cardButtonQuiet: { backgroundColor: '#3B4B5E' },
  cardButtonDanger: { backgroundColor: '#B23A48' },
  cardButtonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
});

export default GameScreen;
