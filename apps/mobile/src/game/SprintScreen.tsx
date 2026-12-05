/**
 * A Sprint on screen: its island, the clock, the ship taking deliveries and
 * the track of rewards. The island is played with the same map and panels as
 * any other; only the tile where the ship is moored behaves differently.
 */

import { playFor } from './sound';
import React, { useCallback, useMemo, useState } from 'react';
import { Platform, ScrollView, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { overlapped, deriveSprint, keelIndex, sprintCtx, type Action, type SprintTemplate } from '@skybound/sim';
import { IslandMap } from './IslandMap';
import { Hud, Panel } from './Panels';
import { useGame, worldDef, type SprintSave } from './gameStore';
import { ERROR_TEXT, GOOD_ICON, formatDuration, formatGoods } from './look';

const number = (n: number) => Math.round(n).toLocaleString('en-US');

export function SprintScreen({ save, template, now }: { save: SprintSave; template: SprintTemplate; now: number }) {
  const defs = worldDef.defs;
  const ctx = useMemo(() => sprintCtx(defs, template), [defs, template]);
  const view = useMemo(() => deriveSprint(defs, template, save.sprint), [defs, template, save.sprint]);
  const run = save.sprint.run;
  const [selected, setSelected] = useState<number | null>(null);
  const topDown = useGame(s => s.topDown) ?? false;
  const facing = useGame(s => s.facing) ?? 0;
  const [note, setNote] = useState<string | null>(null);
  const shipTile = keelIndex(template.island);
  const left = Math.max(0, Math.floor((save.endsWall - Math.max(now, save.latestWall ?? 0)) / 1000));
  const over = save.over || left <= 0;

  const say = useCallback((text: string) => {
    setNote(text);
    setTimeout(() => setNote(current => (current === text ? null : current)), 2600);
  }, []);

  const act = useCallback(
    (action: Action) => {
      const error = useGame.getState().sprintAct({ type: 'island', action });
      if (error) say(ERROR_TEXT[error] ?? error);
      playFor(action, !!error);
      return error;
    },
    [say]
  );

  const onDrop = useCallback(
    (buildingId: number, x: number, y: number) => {
      const current = useGame.getState().sprint?.sprint.run;
      if (!current) return;
      const moving = current.buildings.find(b => b.id === buildingId);
      const target = moving ? overlapped(worldDef.defs, current, moving.type, x, y, buildingId, moving.turned)[0] : undefined;
      const error = target ? act({ type: 'merge', sourceId: buildingId, targetId: target.id }) : act({ type: 'move', id: buildingId, x, y });
      if (!error) setSelected(y * current.gridSize + x);
    },
    [act]
  );

  const load = (good: string, amount?: number) => {
    const error = useGame.getState().sprintAct({ type: 'load', good, ...(amount === undefined ? {} : { amount }) });
    if (error) say(ERROR_TEXT[error] ?? error);
  };
  const claim = (step: number) => {
    const error = useGame.getState().sprintAct({ type: 'claim', step });
    if (error) say(ERROR_TEXT[error] ?? error);
    else say('Sent home to your world.');
  };

  const showShip = selected === null || selected === shipTile;
  const reward = (step: { renown?: number; goods?: Record<string, number> }) =>
    [step.renown ? `★ ${step.renown} Renown` : '', step.goods ? formatGoods(step.goods) : ''].filter(Boolean).join('  ');
  const progress = view.next ? Math.min(1, view.score / view.next.score) : 1;

  return (
    <GestureHandlerRootView style={styles.root}>
      <View style={styles.statusPad} />
      <View style={styles.bar}>
        <TouchableOpacity style={styles.back} onPress={() => useGame.getState().setScreen('world')}>
          <Text style={styles.backText}>‹ Your world</Text>
        </TouchableOpacity>
        <View style={styles.barMid}>
          <Text style={styles.name}>⏱ {template.name}</Text>
          <Text style={[styles.clock, left < 3600 && !over && styles.clockLate]}>
            {over ? 'Over' : `${formatDuration(left)} left`} · {number(view.score)} points
          </Text>
        </View>
      </View>

      <Hud ctx={ctx} run={run} view={view.island} onMenu={() => useGame.getState().setScreen('world')} />

      <View style={styles.map}>
        <IslandMap
          key={`sprint-${template.id}-${save.startedWall}`}
          defs={ctx.defs}
          island={ctx.island}
          run={run}
          view={view.island}
          selectedTile={selected}
          topDown={topDown}
          turns={facing}
          onTapTile={tile => setSelected(previous => (previous === tile ? null : tile))}
          onDrop={onDrop}
        />
        <View style={styles.turns}>
          <TouchableOpacity
            style={styles.turn}
            accessibilityRole="button"
            accessibilityLabel="Turn the island to the left"
            onPress={() => useGame.getState().turnMap(-1)}
          >
            <Text style={styles.turnText}>↺</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.turn}
            accessibilityRole="button"
            accessibilityLabel="Turn the island to the right"
            onPress={() => useGame.getState().turnMap(1)}
          >
            <Text style={styles.turnText}>↻</Text>
          </TouchableOpacity>
        </View>
        {view.island.crate.ready && !over ? (
          <TouchableOpacity style={styles.crate} onPress={() => act({ type: 'openCrate' })}>
            <Text style={styles.crateText}>🎈 Crate</Text>
          </TouchableOpacity>
        ) : null}
        {note ? (
          <View style={styles.toast} pointerEvents="none">
            <Text style={styles.toastText}>{note}</Text>
          </View>
        ) : null}
      </View>

      {showShip ? (
        <ScrollView style={styles.panel} contentContainerStyle={styles.panelInner}>
          <Text style={styles.twist}>{template.twist}</Text>

          <View style={styles.track}>
            <View style={[styles.trackFill, { width: `${progress * 100}%` }]} />
          </View>
          <Text style={styles.small}>
            {view.next
              ? `${number(view.score)} of ${number(view.next.score)} for the next reward: ${reward(view.next)}`
              : 'Every reward on the track reached.'}
          </Text>

          <Text style={styles.label}>The ship takes</Text>
          {over ? <Text style={styles.small}>The ship has sailed. Your score stands.</Text> : null}
          {view.cargo.map(c => (
            <View key={c.good} style={styles.row}>
              <Text style={styles.body}>
                {GOOD_ICON[c.good] ?? ''} {defs.goods.find(g => g.id === c.good)?.name ?? c.good}
                <Text style={styles.small}>
                  {'  '}
                  {c.weight} each · you have {c.amount}
                </Text>
              </Text>
              {!over ? (
                <View style={styles.buttons}>
                  <TouchableOpacity
                    style={[styles.button, styles.quiet, c.amount < 2 && styles.off]}
                    disabled={c.amount < 2}
                    onPress={() => load(c.good, Math.floor(c.amount / 2))}
                  >
                    <Text style={styles.buttonText}>Half</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.button, c.amount < 1 && styles.off]} disabled={c.amount < 1} onPress={() => load(c.good)}>
                    <Text style={styles.buttonText}>All +{number(c.worth)}</Text>
                  </TouchableOpacity>
                </View>
              ) : null}
            </View>
          ))}
          {!over ? <Text style={styles.small}>What you load is gone. Weigh it against building with it.</Text> : null}

          <Text style={styles.label}>Rewards, sent home to your world</Text>
          {view.track.map(step => (
            <View key={step.index} style={styles.row}>
              <Text style={[styles.body, step.claimed && styles.faint]}>
                {step.claimed ? '✓' : step.reached ? '★' : '○'} {number(step.score)}
                <Text style={styles.small}>
                  {'  '}
                  {reward(step)}
                </Text>
              </Text>
              {step.reached && !step.claimed ? (
                <TouchableOpacity style={styles.button} onPress={() => claim(step.index)}>
                  <Text style={styles.buttonText}>Claim</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ))}

          {over ? (
            <TouchableOpacity style={[styles.button, styles.finish]} onPress={() => useGame.getState().closeSprint()}>
              <Text style={styles.buttonText}>Collect everything and finish</Text>
            </TouchableOpacity>
          ) : null}
        </ScrollView>
      ) : (
        <Panel ctx={ctx} run={run} view={view.island} tile={selected} act={act} close={() => setSelected(null)} />
      )}
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#2A1E3F' },
  statusPad: { height: Platform.OS === 'android' ? (StatusBar.currentHeight ?? 24) + 4 : 50 },
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingBottom: 6 },
  back: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8, backgroundColor: '#3E2F5B' },
  backText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  barMid: { flex: 1, alignItems: 'flex-end' },
  name: { color: '#FFD166', fontSize: 16, fontWeight: '800' },
  clock: { color: '#E6DDF5', fontSize: 13 },
  clockLate: { color: '#FF8A80', fontWeight: '700' },
  map: { flex: 1 },
  turns: { position: 'absolute', top: 10, left: 10, flexDirection: 'row', gap: 8 },
  turn: { backgroundColor: 'rgba(20, 30, 45, 0.85)', width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  turnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 22 },
  crate: { position: 'absolute', top: 10, right: 10, backgroundColor: '#FFD166', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 20 },
  crateText: { color: '#1F2430', fontWeight: '800', fontSize: 15 },
  toast: { position: 'absolute', bottom: 12, alignSelf: 'center', backgroundColor: 'rgba(20, 30, 45, 0.92)', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 16, maxWidth: '92%' },
  toastText: { color: '#FFFFFF', fontSize: 13 },
  panel: { maxHeight: 300, backgroundColor: '#1D1530' },
  panelInner: { padding: 12, paddingBottom: 24 },
  twist: { color: '#F2ECFA', fontSize: 14, lineHeight: 19 },
  track: { height: 8, borderRadius: 4, backgroundColor: '#3E2F5B', marginTop: 10, overflow: 'hidden' },
  trackFill: { height: 8, backgroundColor: '#FFD166' },
  label: { color: '#B9A7D6', fontSize: 12, fontWeight: '700', marginTop: 14, marginBottom: 2, textTransform: 'uppercase' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 36 },
  body: { color: '#FFFFFF', fontSize: 14, flexShrink: 1 },
  small: { color: '#B9A7D6', fontSize: 12, marginTop: 3 },
  faint: { color: '#8C7FA6' },
  buttons: { flexDirection: 'row' },
  button: { backgroundColor: '#7C4DFF', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8, marginLeft: 6 },
  quiet: { backgroundColor: '#4A3A6B' },
  off: { opacity: 0.4 },
  finish: { marginLeft: 0, marginTop: 14, alignItems: 'center', paddingVertical: 11 },
  buttonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
});
