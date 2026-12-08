/**
 * Inside a workplace: a room seen from above, with the three places its work
 * happens and the people doing it.
 *
 * Materials come in on the left, are worked on in the middle and go out on the
 * right. How fast each group of figures moves is how that job is really going
 * (View.work), so a room that has run out of ore shows carriers standing idle
 * by an empty pile while the furnace crew waits.
 *
 * Drawn with plain views so it can be replaced piece by piece with art later:
 * a floor, three stations and a figure are each one small component.
 */

import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, LayoutChangeEvent, StyleSheet, Text, View as RNView } from 'react-native';
import { roomArt, toolArt, workerArt } from './art';
import { RoomPicture } from './RoomPicture';
import { workforceNeeded, type Building, type Ctx, type View } from '@skybound/sim';
import { BUILDING_LOOK, EFFECT_LOOK, FALLBACK_BUILDING, FALLBACK_GESTURE, FALLBACK_JOBS, GESTURE, GOOD_ICON, JOBS, ROOM_MOTION, ROOM_TOOL, ROOM_WIDTH, ROOMS, STATION_EFFECT, type Effect } from './look';

/** A room is three wide by two tall on every phone, so one picture fits them all (docs/09-art-guide.md). */
const STAGE_SHAPE = 2 / 3;
const MAX_FIGURES = 12;
/** Milliseconds for a carrier to go there and back at full pace. */
const ROUND_TRIP = 3200;
const BOB = 620;

/** In quarters, so a small change in the numbers does not restart every figure. */
const stepped = (share: number) => Math.ceil(Math.max(0, Math.min(1, share)) * 4) / 4;

interface Point {
  x: number;
  y: number;
}

/** Milliseconds for the four pictures of a walk (stride, passing, stride, passing) at full pace. */
const STRIDE = 560;
const INSTANT = 0.001;

/**
 * Someone mid-step: the pictures of a walk laid on top of each other, one shown at a time as `step`
 * runs from 0 to 4. `kind` is with empty hands or with a load. The pictures face right.
 */
function Strider({ step, kind, left, tier }: { step: Animated.Value; kind: 'walk' | 'carry'; left: boolean; tier: number }) {
  const frames = [
    { pose: `${kind}1`, on: { inputRange: [0, 1 - INSTANT, 1, 4], outputRange: [1, 1, 0, 0] } },
    { pose: `${kind}0`, on: { inputRange: [0, 1 - INSTANT, 1, 2 - INSTANT, 2, 3 - INSTANT, 3, 4], outputRange: [0, 0, 1, 1, 0, 0, 1, 1] } },
    { pose: `${kind}2`, on: { inputRange: [0, 2 - INSTANT, 2, 3 - INSTANT, 3, 4], outputRange: [0, 0, 1, 1, 0, 0] } },
  ];
  return (
    <RNView style={[styles.pictured, left && styles.mirrored]}>
      {frames.map(frame => {
        const picture = workerArt(frame.pose, tier);
        return picture === null ? null : (
          <Animated.Image key={frame.pose} source={picture} style={[styles.pictured, styles.stacked, { opacity: step.interpolate(frame.on) }]} resizeMode="contain" />
        );
      })}
    </RNView>
  );
}

function Figure({ colour, faded = false, tier = 0 }: { colour: string; faded?: boolean; tier?: number }) {
  const picture = workerArt(undefined, tier);
  if (picture !== null) return <Image source={picture} style={[styles.pictured, faded && styles.faded]} resizeMode="contain" />;
  return (
    <RNView style={[styles.figure, faded && styles.faded]}>
      <RNView style={styles.head} />
      <RNView style={[styles.body, { backgroundColor: colour }]} />
    </RNView>
  );
}

/**
 * Someone walking from `from` to `to` with something in their arms and back without it.
 * `offset` (0 to 2) is where on that round they start, so a group is spread along the way.
 */
function Carrier({ from, to, pace, offset, carrying, colour, tier }: { from: Point; to: Point; pace: number; offset: number; carrying: string; colour: string; tier: number }) {
  const round = useRef(new Animated.Value(0)).current;
  const step = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    round.setValue(0);
    step.setValue(0);
    if (pace <= 0) return;
    const loop = Animated.loop(Animated.timing(round, { toValue: 2, duration: ROUND_TRIP / pace, easing: Easing.linear, useNativeDriver: true }));
    // Their legs keep their own time, so a slow carrier takes slow steps and not long ones.
    const legs = Animated.loop(Animated.timing(step, { toValue: 4, duration: STRIDE / Math.max(0.5, pace), easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    legs.start();
    return () => {
      loop.stop();
      legs.stop();
    };
  }, [round, step, pace]);
  const strides = workerArt('walk1') !== null && workerArt('carry1') !== null && pace > 0;
  // They carry toward `to` and come back with empty hands, facing the way they go.
  const rightward = to.x >= from.x;

  // Keep clear of the ends, where two turning points would fall on the same instant.
  const e = 0.01;
  let o = Math.min(1.97, Math.max(0.03, offset));
  if (Math.abs(o - 1) < 0.03) o = 1.03;
  const at = (t: number, a: number, b: number) => a + (b - a) * t;
  const going = o < 1;
  // Going out at the start: reaches the far end, comes back, sets out again.
  // Coming back at the start: reaches home, goes out, turns round.
  const turns = going ? [0, 1 - o, 2 - o, 2] : [0, 2 - o, 3 - o, 2];
  const along = going ? o : 2 - o;
  const xs = going ? [at(along, from.x, to.x), to.x, from.x, at(along, from.x, to.x)] : [at(along, from.x, to.x), from.x, to.x, at(along, from.x, to.x)];
  const ys = going ? [at(along, from.y, to.y), to.y, from.y, at(along, from.y, to.y)] : [at(along, from.y, to.y), from.y, to.y, at(along, from.y, to.y)];
  const loaded = going
    ? { inputRange: [0, 1 - o, 1 - o + e, 2 - o, 2 - o + e, 2], outputRange: [1, 1, 0, 0, 1, 1] }
    : { inputRange: [0, 2 - o, 2 - o + e, 3 - o, 3 - o + e, 2], outputRange: [0, 0, 1, 1, 0, 0] };

  return (
    <Animated.View
      style={[
        styles.place,
        {
          transform: [
            { translateX: round.interpolate({ inputRange: turns, outputRange: xs }) },
            { translateY: round.interpolate({ inputRange: turns, outputRange: ys }) },
          ],
        },
      ]}
    >
      <Animated.Text style={[styles.load, { opacity: round.interpolate(loaded) }]}>{carrying}</Animated.Text>
      {strides ? (
        <RNView style={styles.pictured}>
          <Animated.View style={[styles.stacked, { opacity: round.interpolate(loaded) }]}>
            <Strider step={step} kind="carry" left={!rightward} tier={tier} />
          </Animated.View>
          <Animated.View style={[styles.stacked, { opacity: round.interpolate({ ...loaded, outputRange: loaded.outputRange.map(v => 1 - v) }) }]}>
            <Strider step={step} kind="walk" left={rightward} tier={tier} />
          </Animated.View>
        </RNView>
      ) : (
        <Figure colour={colour} tier={tier} />
      )}
    </Animated.View>
  );
}

/** Someone at their place of work, moving as they work. `missing` is a place nobody has come to fill. */
function Hand({ at, pace, delay, colour, missing, gesture, tier }: { at: Point; pace: number; delay: number; colour: string; missing: boolean; gesture: string; tier: number }) {
  const bob = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    bob.setValue(0);
    if (pace <= 0 || missing) return;
    const half = BOB / pace / 2;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(bob, { toValue: 1, duration: half, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(bob, { toValue: 0, duration: half, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [bob, pace, delay, missing]);
  // Their job, in two pictures: wound up, then struck.
  const up = workerArt(`${gesture}1`, tier);
  const down = workerArt(`${gesture}2`, tier);
  return (
    <Animated.View
      style={[
        styles.place,
        { transform: [{ translateX: at.x }, { translateY: Animated.add(at.y, bob.interpolate({ inputRange: [0, 1], outputRange: [0, -3] })) }] },
      ]}
    >
      {up !== null && down !== null && pace > 0 && !missing ? (
        // The arm goes up as they rise and comes down as they settle.
        <RNView style={styles.pictured}>
          <Animated.Image source={down} style={[styles.pictured, styles.stacked, { opacity: bob.interpolate({ inputRange: [0, 0.5 - INSTANT, 0.5, 1], outputRange: [1, 1, 0, 0] }) }]} resizeMode="contain" />
          <Animated.Image source={up} style={[styles.pictured, styles.stacked, { opacity: bob.interpolate({ inputRange: [0, 0.5 - INSTANT, 0.5, 1], outputRange: [0, 0, 1, 1] }) }]} resizeMode="contain" />
        </RNView>
      ) : (
        <Figure colour={colour} faded={missing} tier={tier} />
      )}
    </Animated.View>
  );
}

function Station({
  at,
  icon,
  label,
  state,
  stars,
  broken,
  painted,
}: {
  at: Point;
  icon: string;
  label: string;
  state: 'going' | 'slow' | 'stopped';
  stars: number;
  broken: boolean;
  /** The room's picture already shows this station: draw only the ring that says how it is going. */
  painted: boolean;
}) {
  return (
    <RNView style={[styles.station, { left: at.x - 44, top: at.y - 34 }]}>
      <RNView style={[styles.pad, painted && styles.padPainted, state === 'slow' && styles.padSlow, (state === 'stopped' || broken) && styles.padStopped]}>
        {painted ? null : <Text style={styles.icon}>{icon}</Text>}
        {broken ? <Text style={styles.badge}>🔧</Text> : null}
        {stars > 0 ? <Text style={styles.stars}>{'★'.repeat(stars)}</Text> : null}
      </RNView>
      <Text style={styles.label} numberOfLines={2}>
        {label}
      </Text>
    </RNView>
  );
}

/**
 * A tool painted into the room (an axe in its block, a hammer in its tray), swung: a cut-out of it
 * rises off the painting toward you, growing as it comes and leaving a shadow, then drops back
 * onto itself with a snap. At rest it lies exactly on its own painting and cannot be told from it.
 */
function Swing({ type, scale, pace }: { type: string; scale: number; pace: number }) {
  const lift = useRef(new Animated.Value(0)).current;
  const picture = toolArt(type);
  const where = ROOM_TOOL[type];
  useEffect(() => {
    lift.setValue(0);
    if (pace <= 0) return;
    const beat = 1000 / Math.max(0.5, pace);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(lift, { toValue: 1, duration: beat * 0.6, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(lift, { toValue: 0, duration: beat * 0.16, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
        Animated.delay(beat * 0.24),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [lift, pace]);
  if (picture === null || !where || pace <= 0) return null;
  const w = where.w * scale;
  const h = where.h * scale;
  // Its middle, from the middle of the cut-out: what it grows from.
  const mx = (where.midX - (where.x + where.w / 2)) * scale;
  const my = (where.midY - (where.y + where.h / 2)) * scale;
  const grown = lift.interpolate({ inputRange: [0, 1], outputRange: [1, 1.3] });
  const place = { position: 'absolute' as const, left: where.x * scale, top: where.y * scale, width: w, height: h };
  const about = [{ translateX: mx }, { translateY: my }, { scale: grown }, { translateX: -mx }, { translateY: -my }];
  return (
    <>
      <Animated.Image
        source={picture}
        resizeMode="stretch"
        style={[
          place,
          {
            tintColor: '#000000',
            opacity: lift.interpolate({ inputRange: [0, 1], outputRange: [0, 0.35] }),
            transform: [
              { translateX: lift.interpolate({ inputRange: [0, 1], outputRange: [0, 5 * scale] }) },
              { translateY: lift.interpolate({ inputRange: [0, 1], outputRange: [0, 6 * scale] }) },
              ...about,
            ],
          },
        ]}
      />
      <Animated.Image
        source={picture}
        resizeMode="stretch"
        style={[place, { transform: [{ translateY: lift.interpolate({ inputRange: [0, 1], outputRange: [0, -6 * scale] }) }, ...about] }]}
      />
    </>
  );
}

const MOTES = [-9, 6, -2, 11];

/**
 * A station at work: motes of whatever it gives off (smoke, sparks, steam, dust) rising from it one
 * after another, and a glow that swells and fades where there is a fire. Nothing moves when the
 * work has stopped.
 */
function Lively({ at, kind, pace }: { at: Point; kind: Effect; pace: number }) {
  const motes = useRef(MOTES.map(() => new Animated.Value(0))).current;
  const glow = useRef(new Animated.Value(0)).current;
  const on = kind !== 'none' && pace > 0;
  useEffect(() => {
    motes.forEach(mote => mote.setValue(0));
    glow.setValue(0);
    if (!on) return;
    const period = 1700 / Math.max(0.5, pace);
    const loops = motes.map((mote, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay((period * i) / motes.length),
          Animated.timing(mote, { toValue: 1, duration: period, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.delay((period * (motes.length - 1 - i)) / motes.length),
        ])
      )
    );
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(glow, { toValue: 0, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ])
    );
    loops.forEach(loop => loop.start());
    pulse.start();
    return () => {
      loops.forEach(loop => loop.stop());
      pulse.stop();
    };
  }, [motes, glow, on, pace]);
  if (kind === 'none' || !on) return null;
  const look = EFFECT_LOOK[kind];
  return (
    <RNView pointerEvents="none" style={{ position: 'absolute', left: at.x, top: at.y - 6 }}>
      {look.glow && (
        <Animated.View
          style={[styles.glow, { backgroundColor: look.colour, opacity: glow.interpolate({ inputRange: [0, 1], outputRange: [0.12, 0.38] }), transform: [{ scale: glow.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1.1] }) }] }]}
        />
      )}
      {motes.map((mote, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            left: -look.size / 2,
            top: -look.size / 2,
            width: look.size,
            height: look.size,
            borderRadius: look.size / 2,
            backgroundColor: look.colour,
            opacity: mote.interpolate({ inputRange: [0, 0.12, 0.6, 1], outputRange: [0, 0.9, 0.55, 0] }),
            transform: [
              { translateX: mote.interpolate({ inputRange: [0, 1], outputRange: [MOTES[i]!, MOTES[i]! * 2.2] }) },
              { translateY: mote.interpolate({ inputRange: [0, 1], outputRange: [-8, -8 - look.rise] }) },
              { scale: mote.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1.4] }) },
            ],
          }}
        />
      ))}
    </RNView>
  );
}

const stateOf = (share: number) => (share <= 0 ? 'stopped' : share < 0.995 ? 'slow' : 'going');

export function Room({ ctx, view, building }: { ctx: Ctx; view: View; building: Building }) {
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);
  const def = ctx.defs.buildings[building.type];
  const work = view.work[building.id];
  if (!def?.produces) return null;

  const jobs = JOBS[building.type] ?? FALLBACK_JOBS;
  // Which of your people work here: they wear the colour of their Roost's roof.
  const tier = def.workforceTier ?? 0;
  const room = ROOMS[building.type] ?? { floor: '#4A4034', coming: '📦', bench: '🛠️' };
  const colour = (BUILDING_LOOK[building.type] ?? FALLBACK_BUILDING).colours.top;
  const inputs = (def.consumes ?? []).map(c => GOOD_ICON[c.good] ?? c.good);
  const product = GOOD_ICON[def.produces.good] ?? def.produces.good;

  const staffed = work?.staffed ?? 0;
  const idle = staffed <= 0;
  const intake = !work || idle ? 0 : work.intake;
  const sending = !work || idle ? 0 : work.room;
  // One pace for the whole room: nothing can be worked on faster than it comes in, or than there is
  // room to put it. When the store is full the carriers bringing more stand still too.
  const making = Math.min(intake, sending);
  const held = !idle && making <= 0;
  const effects = STATION_EFFECT[building.type] ?? (['none', 'none', 'none'] as const);

  // Figures stand for the crew rather than counting it one for one: a big crew would not fit, and
  // the smallest still needs someone at each of the three jobs to show what is going on.
  const needed = workforceNeeded(ctx, { ...building, paused: false });
  const figures = Math.max(3, Math.min(MAX_FIGURES, needed));
  // Shared between the three jobs as the crew is.
  const st = view.stations[building.id];
  const crew = st?.crew ?? [1, 1, 1];
  const all = Math.max(1, (crew[0] ?? 0) + (crew[1] ?? 0) + (crew[2] ?? 0));
  const carriersIn = Math.max(1, Math.round((figures * (crew[0] ?? 0)) / all));
  const carriersOut = Math.max(1, Math.round((figures * (crew[2] ?? 0)) / all));
  const hands = Math.max(1, figures - carriersIn - carriersOut);
  const handsHere = Math.round(hands * staffed);

  const height = Math.round(width * STAGE_SHAPE);
  const mid = height * 0.46;
  const picture = roomArt(building.type);
  const painted = picture !== null;
  const inAt = { x: width * 0.15, y: mid };
  const benchAt = { x: width * 0.5, y: mid };
  const outAt = { x: width * 0.85, y: mid };
  const lane = (i: number, of: number) => (of === 1 ? 0 : (i / (of - 1) - 0.5) * 44);

  return (
    <RNView style={[styles.stage, { backgroundColor: room.floor }, width > 0 && { height }]} onLayout={onLayout}>
      {width > 0 && (
        <>
          {picture !== null ? (
            <RoomPicture
              source={picture}
              width={width}
              height={height}
              motions={ROOM_MOTION[building.type] ?? (['none', 'none', 'none'] as const)}
              xs={[inAt.x, benchAt.x, outAt.x]}
              cy={mid}
              pace={stepped(making)}
            />
          ) : (
            <RNView style={[styles.path, { left: inAt.x, width: outAt.x - inAt.x, top: mid - 30 }]} />
          )}
          <Station at={inAt} icon={inputs.length > 0 ? inputs.join('') : room.coming} label={jobs[0]} state={held && intake > 0 ? 'slow' : stateOf(intake)} stars={st?.levels[0] ?? 0} broken={st?.broken === 0} painted={painted} />
          <Station at={benchAt} icon={room.bench} label={jobs[1]} state={idle ? 'stopped' : held ? 'slow' : stateOf(staffed)} stars={st?.levels[1] ?? 0} broken={st?.broken === 1} painted={painted} />
          <Station at={outAt} icon={product} label={jobs[2]} state={held && sending > 0 ? 'slow' : stateOf(sending)} stars={st?.levels[2] ?? 0} broken={st?.broken === 2} painted={painted} />
          <Swing type={building.type} scale={width / ROOM_WIDTH} pace={stepped(making)} />
          <Lively at={inAt} kind={effects[0]} pace={stepped(making)} />
          <Lively at={benchAt} kind={effects[1]} pace={stepped(making)} />
          <Lively at={outAt} kind={effects[2]} pace={stepped(making)} />
          {st?.findReady ? <Text style={[styles.sparkle, { left: benchAt.x + 24, top: mid - 62 }]}>✨</Text> : null}

          {Array.from({ length: hands }, (_, i) => {
            // Round the bench: alternately above and below it.
            const side = i % 2 === 0 ? -1 : 1;
            const column = Math.floor(i / 2) - (Math.ceil(hands / 2) - 1) / 2;
            return (
              <Hand
                key={`hand-${i}`}
                at={{ x: benchAt.x + column * 20, y: mid + side * 52 - (side < 0 ? 8 : -8) }}
                pace={stepped(making)}
                delay={(i * 170) % BOB}
                colour={colour}
                missing={i >= handsHere}
                gesture={GESTURE[building.type] ?? FALLBACK_GESTURE}
                tier={tier}
              />
            );
          })}
          {!idle &&
            Array.from({ length: carriersIn }, (_, i) => (
              <Carrier
                key={`in-${i}`}
                from={{ x: inAt.x + 36, y: mid + lane(i, carriersIn) }}
                to={{ x: benchAt.x - 40, y: mid + lane(i, carriersIn) }}
                pace={stepped(making)}
                offset={(2 * (i + 0.35)) / carriersIn}
                // Where nothing is brought in (a net, a pit, a field), what is carried from the first station is what was gathered there.
                carrying={inputs[i % Math.max(1, inputs.length)] ?? product}
                colour={colour}
                tier={tier}
              />
            ))}
          {!idle &&
            Array.from({ length: carriersOut }, (_, i) => (
              <Carrier
                key={`out-${i}`}
                from={{ x: benchAt.x + 40, y: mid + lane(i, carriersOut) }}
                to={{ x: outAt.x - 36, y: mid + lane(i, carriersOut) }}
                pace={stepped(making)}
                offset={(2 * (i + 0.8)) / carriersOut}
                carrying={product}
                colour={colour}
                tier={tier}
              />
            ))}
          {idle && (
            <RNView style={styles.banner}>
              <Text style={styles.bannerText}>{building.paused ? 'Switched off' : 'Nobody here to work'}</Text>
            </RNView>
          )}
        </>
      )}
    </RNView>
  );
}

const styles = StyleSheet.create({
  stage: { height: 250, borderRadius: 14, overflow: 'hidden', borderWidth: 3, borderColor: 'rgba(0,0,0,0.35)' },
  path: { position: 'absolute', height: 60, backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 30 },
  station: { position: 'absolute', width: 88, alignItems: 'center' },
  pad: {
    width: 68,
    height: 68,
    borderRadius: 16,
    backgroundColor: 'rgba(20,30,45,0.55)',
    borderWidth: 3,
    borderColor: '#3DDC84',
    alignItems: 'center',
    justifyContent: 'center',
  },
  padPainted: { backgroundColor: 'transparent' },
  pictured: { width: 26, height: 36 },
  stacked: { position: 'absolute', left: 0, top: 0 },
  mirrored: { transform: [{ scaleX: -1 }] },
  padSlow: { borderColor: '#FFD166', borderStyle: 'dashed' },
  padStopped: { borderColor: '#FF5C5C', borderStyle: 'dotted' },
  icon: { fontSize: 26 },
  badge: { position: 'absolute', top: -8, right: -8, fontSize: 18 },
  stars: { position: 'absolute', bottom: 0, color: '#FFE066', fontSize: 10 },
  sparkle: { position: 'absolute', fontSize: 22 },
  label: { color: '#FFFFFF', fontSize: 11, fontWeight: '600', textAlign: 'center', marginTop: 4 },
  place: { position: 'absolute', left: -13, top: -30, width: 26, alignItems: 'center' },
  figure: { alignItems: 'center' },
  faded: { opacity: 0.25 },
  glow: { position: 'absolute', left: -30, top: -30, width: 60, height: 60, borderRadius: 30 },
  head: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#F4D9B0', borderWidth: 1, borderColor: '#1F2430' },
  body: { width: 14, height: 13, borderTopLeftRadius: 6, borderTopRightRadius: 6, borderWidth: 1, borderColor: '#1F2430', marginTop: -1 },
  load: { fontSize: 12, height: 16, marginBottom: -2 },
  banner: { position: 'absolute', left: 0, right: 0, bottom: 10, alignItems: 'center' },
  bannerText: { color: '#FFD166', fontWeight: '700', fontSize: 13, backgroundColor: 'rgba(20,30,45,0.7)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
});
