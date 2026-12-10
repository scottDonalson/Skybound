/**
 * The game on a phone: a tab per island you hold, that island's goods bar and
 * map, a panel for whatever is selected, and the World screen for everything
 * between islands. Rules live in @skybound/sim; this screen shows state and
 * sends actions.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AppState,
  Modal,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { play, playFor } from './sound';
import { starts } from '@skybound/content';
import { shareProblemReport } from './problemReport';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { overlapped, ctxOf, deriveWorld, islandCtx, islandsFound, withPurse, islandName as nameOfIsland, type Action, type ChallengeGoal, type WorldAction } from '@skybound/sim';
import { IslandMap } from './IslandMap';
import { Hud, Panel } from './Panels';
import { PeopleSheet } from './PeopleSheet';
import { SprintScreen } from './SprintScreen';
import { WorldSheet } from './WorldSheet';
import { suggest } from './guide';
import { flushSave, nextSprint, sprintTemplate, useGame, worldDef } from './gameStore';
import { ERROR_TEXT, GOOD_ICON, formatDuration, formatGoods, SEASON_LOOK, seasonEffects } from './look';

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

const islandName = (id: string) => nameOfIsland(worldDef, id);

/** A challenge's goal, said as something to do. */
function challengeText(def: typeof worldDef, goal: ChallengeGoal): string {
  const { buildings, rules } = def.defs;
  switch (goal.kind) {
    case 'people':
      return `Have ${goal.count} ${rules.tiers[goal.tier]?.name ?? 'people'} living on your islands`;
    case 'build': {
      const name = buildings[goal.building]?.name ?? goal.building;
      return goal.count === 1 ? `Build a ${name}` : `Build ${goal.count} ${name}s`;
    }
    case 'level':
      return `Upgrade a building to level ${goal.level}: drag one onto its twin`;
    case 'ships':
      return goal.count === 1 ? 'Build a ship, from the World screen' : `Own ${goal.count} ships`;
    case 'islands':
      return goal.count === 2 ? 'Land on a second island' : `Hold ${goal.count} islands`;
    case 'found':
      return `Find ${goal.count - 1} other islands: send a ship to scout, from the World screen`;
    case 'joined':
      return goal.count === 1 ? 'Bring an island home and join it on' : `Bring ${goal.count} islands home`;
    case 'keel':
      return `Rig ${def.home.name}’s Keelstone`;
  }
}

/** One empty list, so a save without tips does not look new on every render. */
const NO_TIPS: string[] = [];

export const GameScreen: React.FC = () => {
  const loaded = useSaveLoaded();
  const world = useGame(s => s.world);
  const viewing = useGame(s => s.viewing);
  const summary = useGame(s => s.summary);
  const guideOn = useGame(s => s.guide);
  const tipsSeen = useGame(s => s.tipsSeen) ?? NO_TIPS;
  const sprintSave = useGame(s => s.sprint);
  const screen = useGame(s => s.screen);
  const sprintsPlayed = useGame(s => s.sprintsPlayed);
  const sprintReadyAt = useGame(s => s.sprintReadyAt) ?? 0;
  const lastWall = useGame(s => s.lastWall);
  const [sprintOpen, setSprintOpen] = useState(false);

  const [selected, setSelected] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [worldOpen, setWorldOpen] = useState(false);
  const [peopleOpen, setPeopleOpen] = useState(false);
  const topDown = useGame(s => s.topDown) ?? false;
  const facing = useGame(s => s.facing) ?? 0;
  const startChosen = useGame(s => s.start);
  // Choosing where to begin: asked for from the menu, or on a first game that has not been asked yet.
  const [choosing, setChoosing] = useState(false);
  const hapticsOn = useGame(s => s.haptics) ?? true;
  const tagsOn = useGame(s => s.tags) ?? true;
  const soundOn = useGame(s => s.sound) ?? true;
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Start, keep time while open, and catch up after being away. Nothing runs
  // until the save has loaded, or a returning player would be treated as new.
  useEffect(() => {
    if (!loaded) return;
    const game = useGame.getState();
    game.ensureWorld(Date.now());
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

  const worldView = useMemo(() => (world ? deriveWorld(worldDef, world) : null), [world]);
  // A brand new game that has not been asked where to begin. A game from before there was a choice is left alone.
  const firstGame = startChosen === null && world !== null && world.time < 60;
  // Seen with the world's purse in hand: coin is kept at home but spent anywhere.
  const found = world ? islandsFound(world) : 0;
  const run = useMemo(() => {
    const raw = world?.islands[viewing];
    return world && raw ? withPurse(worldDef, world, viewing, raw) : null;
  }, [world, viewing]);
  // A joined island is played under rules put together from all its parts.
  const parts = run?.parts;
  const gridSize = run?.gridSize;
  const ctx = useMemo(
    () => (world ? islandCtx(worldDef, world, viewing, run ?? undefined) : ctxOf(worldDef, viewing, run ?? undefined)),
    // The parts and the grid are all of the run that the rules depend on, and what has been found decides who will settle.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [viewing, parts, gridSize, found]
  );
  // Joining moves every tile, so a selection made before it points somewhere else now.
  useEffect(() => setSelected(null), [gridSize]);
  const view = worldView?.islands[viewing] ?? null;

  const suggestion = useMemo(
    () => (guideOn && world && worldView && ctx ? suggest(worldDef, world, worldView, viewing, ctx, tipsSeen) : null),
    [guideOn, world, worldView, viewing, ctx, tipsSeen]
  );

  const say = useCallback((message: string) => {
    if (!message) return;
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  }, []);

  const act = useCallback(
    (action: Action) => {
      const error = useGame.getState().onIsland(action);
      if (error) say(ERROR_TEXT[error] ?? error);
      playFor(action, !!error);
      return error;
    },
    [say]
  );

  const actWorld = useCallback(
    (action: WorldAction) => {
      const error = useGame.getState().dispatch(action);
      if (error) say(ERROR_TEXT[error] ?? error);
      play(error ? 'refuse' : action.type === 'claim' || action.type === 'claimChallenge' ? 'fanfare' : 'tap');
    },
    [say]
  );

  // Announce things that happen while the game is open.
  const seen = useRef<{
    find: number;
    lit: boolean;
    islands: number;
    scoutAt: number;
    joinAt: number;
    traderAt: number;
    dealAt: number;
  } | null>(null);
  const traderAt = world?.lastTraderAt ?? -1;
  const dealAt = world?.lastDeal?.at ?? -1;
  const joinAt = world?.lastJoin?.at ?? -1;
  const findAt = run?.lastFind?.at ?? -1;
  const lit = run?.keelRiggedAt != null;
  const islandCount = world ? Object.keys(world.islands).length : 0;
  const scoutAt = world?.lastScout?.at ?? -1;
  useEffect(() => {
    const before = seen.current;
    seen.current = { find: findAt, lit, islands: islandCount, scoutAt, joinAt, traderAt, dealAt };
    if (!before || !world) return;
    if (dealAt !== before.dealAt && world.lastDeal) {
      say(`The trader paid ${formatGoods(world.lastDeal.pays)}.`);
      play('crate');
      return;
    }
    if (traderAt !== before.traderAt && traderAt >= 0) {
      say('A passing ship has hove to off home. Open World to see what it wants.');
      return;
    }
    if (joinAt !== before.joinAt && world.lastJoin) {
      say(`${islandName(world.lastJoin.islandId)} has joined ${islandName(worldDef.home.id)}. It is all one island now.`);
      play('fanfare');
    } else if (findAt !== before.find && run?.lastFind) {
      say(`Cleared. Found ${formatGoods(run.lastFind.goods)}.`);
      play('clear');
    } else if (lit && !before.lit) {
      say('The Keelstone is rigged. This island holds steady now, and ships find it at full speed.');
      play('fanfare');
    } else if (islandCount > before.islands) {
      say('A landing party has made landfall. A new island is yours to work.');
      play('fanfare');
    } else if (scoutAt !== before.scoutAt && world.lastScout) {
      say(world.lastScout.found ? `Scout: sighted ${islandName(world.lastScout.found)}${world.lastScout.clear === false ? ', from a long way off' : ''}.` : 'Scout: nothing found that far out.');
    }
    // Only the values above decide when to speak.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [findAt, lit, islandCount, scoutAt, joinAt, traderAt, dealAt]);

  const onDrop = useCallback(
    (buildingId: number, x: number, y: number) => {
      const state = useGame.getState();
      const current = state.world?.islands[state.viewing];
      if (!current) return;
      const moving = current.buildings.find(b => b.id === buildingId);
      const target = moving ? overlapped(worldDef.defs, current, moving.type, x, y, buildingId, moving.turned)[0] : undefined;
      const error = target
        ? act({ type: 'merge', sourceId: buildingId, targetId: target.id })
        : act({ type: 'move', id: buildingId, x, y });
      if (!error) setSelected(y * current.gridSize + x);
      // An upgrade lands with a thump, a move with a tick, a refusal with a buzz.
      if (state.haptics ?? true) {
        if (error) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
        else if (target) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        else Haptics.selectionAsync().catch(() => {});
      }
    },
    [act]
  );

  const onPickUp = useCallback(() => {
    play('pickup');
    if (useGame.getState().haptics ?? true) Haptics.selectionAsync().catch(() => {});
  }, []);

  const onTapTile = useCallback((tile: number) => {
    play('tap');
    setSelected(previous => (previous === tile ? null : tile));
  }, []);

  // The Drift Crate on the map: tapped, it is opened for goods; carried onto a crew, it speeds their clearing.
  const onCrate = useCallback(
    (clearingTile: number | null) => {
      const before = useGame.getState();
      const crew = clearingTile === null ? -1 : (before.world?.islands[before.viewing]?.crews.findIndex(c => c?.tile === clearingTile) ?? -1);
      if (clearingTile !== null && crew < 0) return;
      if (act(crew >= 0 ? { type: 'openCrate', crew } : { type: 'openCrate' })) return;
      const state = useGame.getState();
      const reward = state.world?.islands[state.viewing]?.lastCrate;
      if (!reward) return;
      if (reward.kind === 'crew') say(`Drift Crate: your crew saved ${formatDuration(reward.seconds)}.`);
      else if (reward.amount > 0) say(`Drift Crate: ${GOOD_ICON[reward.good] ?? reward.good} +${reward.amount}`);
      else say('Drift Crate: nothing would fit. Storage is full.');
      if (state.haptics ?? true) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    },
    [act, say]
  );

  if (!loaded || !world || !worldView || !run || !view || !ctx) {
    return (
      <View style={styles.loading}>
        <Text style={styles.loadingText}>Ventorum</Text>
      </View>
    );
  }

  if (screen === 'sprint' && sprintSave) {
    return <SprintScreen save={sprintSave} template={sprintTemplate(sprintSave)} now={lastWall} />;
  }

  const held = Object.keys(world.islands);
  const upcoming = nextSprint(sprintsPlayed);
  const sprintLeft = sprintSave
    ? Math.max(0, Math.floor((sprintSave.endsWall - Math.max(lastWall, sprintSave.latestWall ?? 0)) / 1000))
    : 0;
  // Until the next Sprint opens.
  const sprintWait = Math.max(0, Math.floor((sprintReadyAt - lastWall) / 1000));
  const busyShips = world.ships.filter(s => s.task.kind !== 'idle').length;

  // Workplaces here with something found and waiting.
  const finds = Object.keys(view.stations)
    .map(Number)
    .filter(id => view.stations[id]?.findReady);
  // The season where this island is, for the top bar and for how the map looks.
  const seasonHere = worldView?.seasons?.islands[viewing] ?? null;
  const seasonLine = seasonHere
    ? `${SEASON_LOOK[seasonHere.season.id]?.icon ?? ''} ${seasonHere.season.name} · ${formatDuration(Math.ceil((worldView?.seasons?.turnsIn ?? 0) / 60) * 60)} left · ${seasonEffects(seasonHere.season.output)}`
    : null;

  return (
    <GestureHandlerRootView style={styles.root}>
      <View style={styles.statusPad} />

      {/* Islands you hold, and the way to everything between them */}
      {/* With more than one island the tabs get a row to themselves: squeezed beside the buttons, the
          second island's tab was off the edge of the screen and nobody would know to swipe for it. */}
      {held.length > 1 ? (
        <View style={styles.tabs}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabScroll}>
            {held.map(id => (
              <TouchableOpacity
                key={id}
                style={[styles.tab, id === viewing && styles.tabOn]}
                onPress={() => {
                  setSelected(null);
                  useGame.getState().view(id);
                }}
              >
                <Text style={styles.tabText}>
                  {world.islands[id]!.keelRiggedAt !== null ? '✦ ' : ''}
                  {islandName(id)}
                  {world.sailing?.islandId === id ? ' ⛵' : ''}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      ) : null}
      <View style={styles.tabs}>
        {held.length > 1 ? (
          <View style={styles.tabScroll} />
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabScroll}>
            {held.map(id => (
              <TouchableOpacity
                key={id}
                style={[styles.tab, id === viewing && styles.tabOn]}
                onPress={() => {
                  setSelected(null);
                  useGame.getState().view(id);
                }}
              >
                <Text style={styles.tabText}>
                  {world.islands[id]!.keelRiggedAt !== null ? '✦ ' : ''}
                  {islandName(id)}
                  {world.sailing?.islandId === id ? ' ⛵' : ''}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}
        <TouchableOpacity
          style={styles.sprintButton}
          onPress={() => (sprintSave ? useGame.getState().setScreen('sprint') : setSprintOpen(true))}
        >
          <Text style={styles.sprintButtonText}>
            ⏱ {sprintSave ? (sprintSave.over || sprintLeft <= 0 ? 'Done •' : formatDuration(sprintLeft)) : sprintWait > 0 ? 'Sprint' : 'Sprint •'}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.peopleButton}
          accessibilityRole="button"
          accessibilityLabel={`People: ${worldView.people.reduce((sum, p) => sum + p.count, 0)} in all`}
          onPress={() => setPeopleOpen(true)}
        >
          <Text style={styles.peopleButtonText}>
            👥 {worldView.people.reduce((sum, p) => sum + p.count, 0)}
            {worldView.milestones.some(m => m.reached && !m.claimed) ? ' •' : ''}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.worldButton}
          accessibilityRole="button"
          accessibilityLabel={world.ships.length > 0 ? `World: ${busyShips} of ${world.ships.length} ships out` : 'World'}
          onPress={() => setWorldOpen(true)}
        >
          <Text style={styles.worldButtonText}>
            ⛵ World{world.ships.length > 0 ? ` ${busyShips}/${world.ships.length}` : ''}
            {world.sighted.length > 0 || worldView.traders.length > 0 ? ' •' : ''}
          </Text>
        </TouchableOpacity>
      </View>

      <Hud ctx={ctx} run={run} view={view} onMenu={() => setMenuOpen(true)} season={seasonLine} />

      {suggestion ? (
        <View style={styles.guide}>
          <Text style={styles.guideText}>💡 {suggestion.text}</Text>
          {suggestion.tip ? (
            <TouchableOpacity onPress={() => useGame.getState().seeTip(suggestion.key)} hitSlop={10}>
              <Text style={styles.guideGotIt}>Got it</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Turn the guide off" onPress={() => useGame.getState().setGuide(false)} hitSlop={10}>
              <Text style={styles.guideClose}>✕</Text>
            </TouchableOpacity>
          )}
        </View>
      ) : null}

      {worldView.challenge ? (
        <View style={styles.challenge}>
          <View style={styles.challengeText}>
            <Text style={styles.challengeTitle} numberOfLines={1}>
              🎯 {challengeText(worldDef, worldView.challenge.goal)}
            </Text>
            <Text style={styles.challengeNote} numberOfLines={1}>
              {worldView.challenge.done ? 'Done' : `${worldView.challenge.have}/${worldView.challenge.want}`} · {formatGoods(worldView.challenge.reward)}
            </Text>
          </View>
          {worldView.challenge.done ? (
            <TouchableOpacity style={styles.challengeClaim} accessibilityRole="button" onPress={() => actWorld({ type: 'claimChallenge' })}>
              <Text style={styles.challengeClaimText}>Claim</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}

      <View style={styles.map}>
        <IslandMap
          key={`${viewing}-${world.seed}`}
          defs={worldDef.defs}
          island={ctx.island}
          run={run}
          view={view}
          selectedTile={selected}
          topDown={topDown}
          turns={facing}
          season={seasonHere?.season.id ?? null}
          tags={tagsOn}
          onPickUp={onPickUp}
          onTapTile={onTapTile}
          onDrop={onDrop}
          crate={view.crate.ready}
          onCrate={onCrate}
        />
        {finds.length > 0 ? (
          <TouchableOpacity
            style={styles.finds}
            accessibilityRole="button"
            accessibilityLabel={`Take all ${finds.length} finds waiting in your workplaces`}
            onPress={() => {
              for (const id of finds) act({ type: 'collectFind', id });
              say(finds.length === 1 ? 'Took 1 find.' : `Took ${finds.length} finds.`);
            }}
          >
            <Text style={styles.findsText}>✨ Take {finds.length}</Text>
          </TouchableOpacity>
        ) : null}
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
        {toast ? (
          <View style={styles.toast} pointerEvents="none">
            <Text style={styles.toastText}>{toast}</Text>
          </View>
        ) : null}
      </View>

      <Panel ctx={ctx} run={run} view={view} tile={selected} act={act} close={() => setSelected(null)} discovery={worldView?.discovery} />

      <PeopleSheet
        visible={peopleOpen}
        onClose={() => setPeopleOpen(false)}
        def={worldDef}
        world={world}
        view={worldView}
        act={actWorld}
        goTo={id => {
          setPeopleOpen(false);
          setSelected(null);
          useGame.getState().view(id);
        }}
      />

      <WorldSheet
        visible={worldOpen}
        onClose={() => setWorldOpen(false)}
        def={worldDef}
        world={world}
        view={worldView}
        viewing={viewing}
        act={actWorld}
      />

      {/* Start a Sprint */}
      <Modal visible={sprintOpen} transparent animationType="fade" onRequestClose={() => setSprintOpen(false)}>
        <View style={styles.scrim}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>⏱ Sprint: {upcoming.name}</Text>
            <Text style={styles.cardBody}>
              A fresh island and {formatDuration(upcoming.durationSeconds)} on the clock, starting when you say. Build it
              up and load the ship: what you load scores, and is gone. The score pays rewards into your world.
            </Text>
            <Text style={styles.cardLine}>{upcoming.twist}</Text>
            <Text style={styles.cardNote}>
              The clock keeps running while the game is closed, and your world carries on as usual alongside it.
            </Text>
            {sprintWait > 0 ? (
              <Text style={styles.cardLine}>It opens in {formatDuration(Math.ceil(sprintWait / 60) * 60)}. A new Sprint opens twice a week.</Text>
            ) : (
              <TouchableOpacity
                style={styles.cardButton}
                onPress={() => {
                  setSprintOpen(false);
                  setSelected(null);
                  useGame.getState().startSprint(Date.now());
                }}
              >
                <Text style={styles.cardButtonText}>Start the clock</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity style={[styles.cardButton, styles.cardButtonQuiet]} onPress={() => setSprintOpen(false)}>
              <Text style={styles.cardButtonText}>{sprintWait > 0 ? 'Close' : 'Not now'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Welcome back */}
      <Modal visible={summary !== null} transparent animationType="fade">
        <View style={styles.scrim}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Welcome back</Text>
            {summary ? (
              <>
                <Text style={styles.cardBody}>
                  You were away {formatDuration(summary.seconds)}
                  {summary.capped ? ' (your islands only work unattended for that long)' : ''}.
                </Text>
                {Object.entries(summary.gained).map(([good, amount]) => (
                  <Text key={good} style={styles.cardLine}>
                    {GOOD_ICON[good] ?? good} +{amount}
                  </Text>
                ))}
                {summary.citizensArrived > 0 ? (
                  <Text style={styles.cardLine}>👥 +{summary.citizensArrived} citizens</Text>
                ) : null}
                {summary.clearsFinished > 0 ? (
                  <Text style={styles.cardLine}>⛏ A blocker was cleared. A crew is waiting.</Text>
                ) : null}
                {summary.landed.map(id => (
                  <Text key={id} style={styles.cardLine}>
                    🏝 Your landing party reached {islandName(id)}.
                  </Text>
                ))}
                {summary.joined.map(id => (
                  <Text key={id} style={styles.cardLine}>
                    ⛵ {islandName(id)} arrived and is now part of {islandName(worldDef.home.id)}.
                  </Text>
                ))}
                {summary.scout ? (
                  <Text style={styles.cardLine}>
                    ⛵{' '}
                    {summary.scout.found
                      ? `Your scout sighted ${islandName(summary.scout.found)}.`
                      : 'Your scout came back having found nothing.'}
                  </Text>
                ) : null}
                {Object.keys(summary.gained).length === 0 &&
                summary.clearsFinished === 0 &&
                summary.landed.length === 0 &&
                summary.joined.length === 0 &&
                !summary.scout ? (
                  <Text style={styles.cardLine}>Nothing new: storage was full or production was stalled.</Text>
                ) : null}
                {worldView.traders.length > 0 ? (
                  <Text style={styles.cardLine}>
                    ⛵ {worldView.traders.length === 1 ? 'A passing ship is' : `${worldView.traders.length} passing ships are`} waiting to trade.
                  </Text>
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

      {/* Menu: playtest tools */}
      <Modal visible={choosing || firstGame} transparent animationType="fade" onRequestClose={() => setChoosing(false)}>
        <View style={styles.scrim}>
          <ScrollView style={styles.card} contentContainerStyle={styles.cardScroll}>
            <Text style={styles.cardTitle}>Where will you begin?</Text>
            <Text style={styles.cardNote}>
              {firstGame ? 'Each home is good at one thing and poor at another.' : 'This starts the whole world again. Everything you have built is lost.'}
            </Text>
            {starts.map(start => (
              <TouchableOpacity
                key={start.id}
                style={styles.start}
                accessibilityRole="button"
                accessibilityLabel={`Begin on ${start.name}. ${start.blurb} Good: ${start.good} Hard: ${start.hard}`}
                onPress={() => {
                  setChoosing(false);
                  setSelected(null);
                  useGame.getState().restart(Date.now(), start.id);
                }}
              >
                <Text style={styles.startName}>{start.name}</Text>
                <Text style={styles.cardLine}>{start.blurb}</Text>
                <Text style={styles.startGood}>＋ {start.good}</Text>
                <Text style={styles.startHard}>− {start.hard}</Text>
              </TouchableOpacity>
            ))}
            {!firstGame ? (
              <TouchableOpacity style={styles.cardButton} onPress={() => setChoosing(false)}>
                <Text style={styles.cardButtonText}>Keep my world</Text>
              </TouchableOpacity>
            ) : null}
          </ScrollView>
        </View>
      </Modal>
      <Modal visible={menuOpen} transparent animationType="fade" onRequestClose={() => setMenuOpen(false)}>
        <View style={styles.scrim}>
          <ScrollView style={styles.card} contentContainerStyle={styles.cardScroll}>
            <Text style={styles.cardTitle}>Settings</Text>
            {[
              { label: 'Guide', on: guideOn, set: () => useGame.getState().setGuide(!guideOn) },
              { label: 'Sound', on: soundOn, set: () => useGame.getState().setSound(!soundOn) },
              { label: 'Vibration', on: hapticsOn, set: () => useGame.getState().setHaptics(!hapticsOn) },
              { label: 'Level dots over buildings', on: tagsOn, set: () => useGame.getState().setTags(!tagsOn) },
              { label: 'Look straight down at the map', on: topDown, set: () => useGame.getState().setTopDown(!topDown) },
            ].map(option => (
              <TouchableOpacity key={option.label} style={styles.setting} onPress={option.set}>
                <Text style={styles.cardLine}>{option.label}</Text>
                <Text style={[styles.switch, option.on && styles.switchOn]}>{option.on ? 'On' : 'Off'}</Text>
              </TouchableOpacity>
            ))}
            <Text style={styles.cardNote}>Playtest tools. World time so far: {formatDuration(world.time)}.</Text>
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
            {[
              { label: 'Fill this island’s storage', run: () => useGame.getState().debugFill() },
              { label: 'Rig this island’s Keelstone', run: () => useGame.getState().debugRig() },
              ...(world.sailing ? [{ label: 'Bring the sailing island in now', run: () => useGame.getState().debugLandfall() }] : []),
              ...(sprintWait > 0 ? [{ label: 'Open the next Sprint now', run: () => useGame.getState().debugSprintReady() }] : []),
            ].map(option => (
              <TouchableOpacity
                key={option.label}
                style={[styles.cardButton, styles.cardButtonQuiet]}
                onPress={() => {
                  setMenuOpen(false);
                  option.run();
                }}
              >
                <Text style={styles.cardButtonText}>{option.label}</Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity
              style={[styles.cardButton, styles.cardButtonQuiet]}
              onPress={() => {
                setMenuOpen(false);
                void shareProblemReport(world).then(ok => {
                  if (!ok) say('The report could not be shared from this phone.');
                });
              }}
            >
              <Text style={styles.cardButtonText}>Share a problem report</Text>
            </TouchableOpacity>
            <Text style={styles.cardNote}>
              Something wrong? This opens your phone’s share sheet with any faults the game has recorded, so you can send them
              on. Nothing is sent unless you do, and it says nothing about you.
            </Text>
            <TouchableOpacity
              style={[styles.cardButton, styles.cardButtonDanger]}
              onPress={() => {
                setMenuOpen(false);
                setSelected(null);
                setChoosing(true);
              }}
            >
              <Text style={styles.cardButtonText}>Start the whole world again</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.cardButton} onPress={() => setMenuOpen(false)}>
              <Text style={styles.cardButtonText}>Close</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </Modal>
    </GestureHandlerRootView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#152232' },
  statusPad: { height: Platform.OS === 'android' ? (StatusBar.currentHeight ?? 24) + 4 : 50 },
  tabs: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingBottom: 6 },
  tabScroll: { flex: 1 },
  tab: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8, backgroundColor: '#22344A', marginRight: 6 },
  tabOn: { backgroundColor: '#3A86FF' },
  tabText: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
  worldButton: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8, backgroundColor: '#FFD166', marginLeft: 4 },
  worldButtonText: { color: '#1F2430', fontSize: 13, fontWeight: '800' },
  sprintButton: { paddingHorizontal: 10, paddingVertical: 7, borderRadius: 8, backgroundColor: '#B79CED', marginLeft: 4 },
  sprintButtonText: { color: '#1F2430', fontSize: 13, fontWeight: '800' },
  peopleButton: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8, backgroundColor: '#7BE0A1', marginLeft: 4 },
  peopleButtonText: { color: '#1F2430', fontSize: 13, fontWeight: '800' },
  map: { flex: 1 },
  guide: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#24415F',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  guideText: { color: '#F2F7FB', fontSize: 13, lineHeight: 18, flex: 1 },
  guideClose: { color: '#9FB2C6', fontSize: 16, marginLeft: 10 },
  guideGotIt: { color: '#FFE066', fontWeight: '700', fontSize: 14, paddingLeft: 12 },
  challenge: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#22364B', paddingHorizontal: 14, paddingVertical: 5, borderTopWidth: 1, borderTopColor: '#152232' },
  challengeText: { flex: 1 },
  challengeTitle: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  challengeNote: { color: '#B9C7D6', fontSize: 12 },
  challengeClaim: { backgroundColor: '#3DDC84', borderRadius: 10, paddingHorizontal: 16, paddingVertical: 9, marginLeft: 10 },
  challengeClaimText: { color: '#10301E', fontWeight: '800', fontSize: 15 },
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
    maxWidth: '92%',
  },
  toastText: { color: '#FFFFFF', fontSize: 13 },
  turns: { position: 'absolute', top: 10, left: 10, flexDirection: 'row', gap: 8 },
  finds: { position: 'absolute', top: 64, right: 10, backgroundColor: 'rgba(20, 30, 45, 0.85)', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 18 },
  findsText: { color: '#FFE066', fontWeight: '800', fontSize: 14 },
  turn: {
    backgroundColor: 'rgba(20, 30, 45, 0.85)',
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  turnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 22 },
  start: { backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 12, padding: 12, marginTop: 10 },
  startName: { color: '#FFE066', fontSize: 17, fontWeight: '800' },
  startGood: { color: '#8FE3A8', fontSize: 13, marginTop: 4 },
  startHard: { color: '#FFB3A8', fontSize: 13, marginTop: 2 },
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { backgroundColor: '#1D2D40', borderRadius: 14, padding: 18, width: '100%', maxWidth: 380, flexGrow: 0 },
  cardScroll: { paddingBottom: 18 },
  cardTitle: { color: '#FFFFFF', fontSize: 20, fontWeight: '700', marginBottom: 6 },
  cardBody: { color: '#E6EEF5', fontSize: 14, marginBottom: 8 },
  cardLine: { color: '#FFFFFF', fontSize: 15, marginTop: 2 },
  cardNote: { color: '#FFD166', fontSize: 13, marginTop: 8 },
  cardButton: { backgroundColor: '#3A86FF', borderRadius: 10, paddingVertical: 11, alignItems: 'center', marginTop: 12 },
  cardButtonQuiet: { backgroundColor: '#3B4B5E' },
  cardButtonDanger: { backgroundColor: '#B23A48' },
  setting: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8 },
  switch: { color: '#9FB2C6', fontWeight: '700', fontSize: 14, minWidth: 34, textAlign: 'right' },
  switchOn: { color: '#7BE0A1' },
  cardButtonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
});

export default GameScreen;
