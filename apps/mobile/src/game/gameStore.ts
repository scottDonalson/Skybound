/**
 * App-side holder for the game: the world, which island is on screen, and
 * wall-clock bookkeeping. All rules live in @skybound/sim; this file only
 * decides when to call them and how to save.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { persist, type PersistStorage, type StorageValue } from 'zustand/middleware';
import { HOME_GREW_BY, sprints, worldFor } from '@skybound/content';
import {
  advanceSprint,
  applySprintAction,
  createSprint,
  type Sprint,
  type SprintAction,
  type SprintError,
  type SprintStep,
  type SprintTemplate,
  advanceWorld,
  applyWorldAction,
  createRun,
  createWorld,
  ctxOf,
  padRun,
  settle,
  sprintCtx,
  deriveWorld,
  type Action,
  type ScoutReport,
  type World,
  type WorldAction,
  type WorldError,
} from '@skybound/sim';

/**
 * The world this game is played in: the same for everyone but for the home it began on.
 * It changes only when a saved game is loaded or a new one begun, and everything that
 * reads it does so afresh each time, so it is a plain variable.
 */
export let worldDef = worldFor(null);
function playFrom(start: string | null | undefined): void {
  worldDef = worldFor(start);
}

/** Bump when the saved shape or the rules change in a way old saves cannot survive. */
const SAVE_VERSION = 6;

/** Version 3 called things by older names. Everything else about it still holds. */
const RENAMED_SINCE_3: [RegExp, string][] = [
  [/"beaconLitAt"/g, '"keelRiggedAt"'],
  [/"beaconStage"/g, '"keelStage"'],
  [/"beaconDelivered"/g, '"keelDelivered"'],
  [/"wispCollector"/g, '"driftNet"'],
  [/"wisps"/g, '"driftwood"'],
];
const SAVE_KEY = 'skybound-world-save';

/**
 * Version 4 was from before buildings had sizes, when home was seven tiles
 * square. Home's old ground is set into the bigger island, and anything that
 * no longer fits where it stood is moved or paid back.
 */
function sizesArrived(saved: Partial<Saved>): Partial<Saved> {
  let world = saved.world ?? null;
  if (world) {
    const islands = { ...world.islands };
    const homeId = worldDef.home.id;
    const home = islands[homeId];
    if (home && !home.parts && home.gridSize + 2 * HOME_GREW_BY === worldDef.home.gridSize) {
      islands[homeId] = padRun(home, createRun({ defs: worldDef.defs, island: worldDef.home }, home.rng), HOME_GREW_BY);
    }
    for (const id in islands) {
      const ctx = ctxOf(worldDef, id, islands[id]);
      if (ctx) islands[id] = settle(ctx, islands[id]!);
    }
    world = { ...world, islands };
  }
  let sprint = saved.sprint ?? null;
  if (sprint) {
    const template = sprints.find(t => t.id === sprint!.sprint.templateId);
    sprint = template
      ? { ...sprint, sprint: { ...sprint.sprint, run: settle(sprintCtx(worldDef.defs, template), sprint.sprint.run) } }
      : null;
  }
  return { ...saved, world, sprint };
}

/** Time away shorter than this is not worth a summary. */
const SUMMARY_AFTER_SECONDS = 60;

export interface ReturnSummary {
  seconds: number;
  capped: boolean;
  /** Goods gained, added up over every island. */
  gained: Record<string, number>;
  clearsFinished: number;
  citizensArrived: number;
  /** Islands a landing party reached while away. */
  landed: string[];
  /** A scout that came back while away. */
  scout: ScoutReport | null;
  /** Islands that finished sailing and joined home while away. */
  joined: string[];
}

interface Saved {
  world: World | null;
  /** Which home the game began on (see `starts` in the content). Null until one has been chosen. */
  start: string | null;
  /** Wall-clock time, in ms, that the world has been advanced up to. */
  lastWall: number;
  /** The island on screen. */
  viewing: string;
  /** Whether the first-time guide is shown. */
  guide: boolean;
  /** Tips from the guide that the player has read and put away. */
  tipsSeen: string[];
  /** Whether sound effects play. */
  sound: boolean;
  /** Whether the phone buzzes on picking up, dropping and upgrading. */
  haptics: boolean;
  /** Whether buildings on the map wear a tag of dots for their level. A stalled building is always marked. */
  tags: boolean;
  /** Whether the map is looked at straight down. Remembered between sessions. */
  topDown: boolean;
  /** Eighths of a turn clockwise the map is being looked at from: 0 to 7. Even ones are from a corner, odd ones from a side. */
  facing: number;
  /** The Sprint in progress or just finished, if any, and how many have been played. */
  sprint: SprintSave | null;
  sprintsPlayed: number;
  /** Wall-clock time, in ms, from which the next Sprint can be started. */
  sprintReadyAt: number;
}

/** A new Sprint opens this long after the last one was started: two a week. */
export const SPRINT_EVERY_MS = 3.5 * 24 * 60 * 60 * 1000;

/**
 * A Sprint runs on the device's clock: it ends 24 hours after it starts,
 * whether or not the game was open. Its island only works unattended for as
 * long as any island does, so time away past that is lost, as it is at home.
 */
export interface SprintSave {
  sprint: Sprint;
  startedWall: number;
  endsWall: number;
  /** Wall-clock time, in ms, the Sprint's island has been advanced up to. */
  simulatedTo: number;
  /**
   * The latest wall-clock time seen while this Sprint ran. The deadline is
   * judged against this, so setting the phone's clock back buys no time.
   * (Setting it forward only ends the Sprint early. A server is the real fix.)
   */
  latestWall: number;
  over: boolean;
}

/** The Sprint that would start next. They come round in order. */
export function nextSprint(played: number): SprintTemplate {
  return sprints[played % sprints.length]!;
}

export function sprintTemplate(save: SprintSave): SprintTemplate {
  return sprints.find(s => s.id === save.sprint.templateId) ?? sprints[0]!;
}

interface GameState extends Saved {
  summary: ReturnSummary | null;

  /** Make sure there is a world to play. Call once the save has loaded. */
  ensureWorld: (now: number) => void;
  dispatch: (action: WorldAction) => WorldError | null;
  /** An action on the island on screen. */
  onIsland: (action: Action) => WorldError | null;
  view: (islandId: string) => void;
  /** Advance for time that passed with the app open. */
  tick: (now: number) => void;
  /** Advance for time that passed with the app closed or in the background. */
  resume: (now: number) => void;
  dismissSummary: () => void;
  /** Begin a new world on the home chosen. */
  restart: (now: number, start: string) => void;
  setGuide: (on: boolean) => void;
  setHaptics: (on: boolean) => void;
  setTags: (on: boolean) => void;
  setSound: (on: boolean) => void;
  /** Put a tip away for good. */
  seeTip: (key: string) => void;
  setTopDown: (on: boolean) => void;
  turnMap: (by: number) => void;
  /** Which is on screen: the world or the Sprint. Not saved. */
  screen: 'world' | 'sprint';
  setScreen: (screen: 'world' | 'sprint') => void;
  startSprint: (now: number) => void;
  sprintAct: (action: SprintAction) => SprintError | 'sprint-over' | null;
  /** Take every reward reached and put the finished Sprint away. */
  closeSprint: () => void;
  /** Testing aid: let the next Sprint be started now. */
  debugSprintReady: () => void;
  /** Testing aid: jump forward as if the app had been closed. */
  debugSkip: (seconds: number) => void;
  /** Testing aid: fill the storage of the island on screen. */
  debugFill: () => void;
  /** Testing aid: rig the Keelstone of the island on screen without paying for it. */
  debugRig: () => void;
  /** Testing aid: bring the island under sail home now. */
  debugLandfall: () => void;
}

function newSeed(now: number): number {
  return now % 2147483647;
}

// ---------------------------------------------------------------------------
// Storage: the world changes every second, so writes are held back and bundled.
// ---------------------------------------------------------------------------

let pending: string | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
const WRITE_EVERY_MS = 3000;

function writeNow() {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  if (pending === null) return;
  const value = pending;
  pending = null;
  AsyncStorage.setItem(SAVE_KEY, value).catch(() => {
    // A failed save is not fatal; the next one will try again.
  });
}

/** Write any held-back save immediately. Call when the app goes to the background. */
export function flushSave() {
  writeNow();
}

const storage: PersistStorage<Saved> = {
  getItem: async name => {
    const raw = await AsyncStorage.getItem(name);
    if (raw === null) return null;
    try {
      return JSON.parse(raw) as StorageValue<Saved>;
    } catch {
      return null;
    }
  },
  setItem: (_name, value) => {
    pending = JSON.stringify(value);
    if (!timer) timer = setTimeout(writeNow, WRITE_EVERY_MS);
  },
  removeItem: async name => {
    pending = null;
    await AsyncStorage.removeItem(name);
  },
};

// ---------------------------------------------------------------------------

function summarise(before: World, after: World, seconds: number, capped: boolean): ReturnSummary {
  const gained: Record<string, number> = {};
  let clearsFinished = 0;
  let citizensArrived = 0;
  const landed: string[] = [];

  for (const id in after.islands) {
    const now = after.islands[id]!;
    const then = before.islands[id];
    if (!then) {
      landed.push(id);
      continue;
    }
    for (const good in now.goods) {
      const diff = Math.floor(now.goods[good] ?? 0) - Math.floor(then.goods[good] ?? 0);
      if (diff > 0) gained[good] = (gained[good] ?? 0) + diff;
    }
    clearsFinished += Math.max(0, then.crews.filter(c => c !== null).length - now.crews.filter(c => c !== null).length);
    const heads = (run: typeof now) => run.citizens.reduce((sum, c) => sum + Math.floor(c), 0);
    citizensArrived += Math.max(0, heads(now) - heads(then));
  }

  return {
    seconds,
    capped,
    gained,
    clearsFinished,
    citizensArrived,
    landed,
    scout: after.lastScout !== before.lastScout ? after.lastScout : null,
    joined: Object.keys(before.islands).filter(id => !(id in after.islands)),
  };
}

/** An island that joins home stops being a place to look at: show home. */
function stillViewing(world: World, viewing: string): string {
  return world.islands[viewing] ? viewing : worldDef.home.id;
}

const fresh: Saved = {
  world: null,
  start: null,
  lastWall: 0,
  viewing: worldDef.home.id,
  guide: true,
  haptics: true,
  tags: true,
  sound: true,
  tipsSeen: [],
  topDown: false,
  facing: 0,
  sprint: null,
  sprintsPlayed: 0,
  sprintReadyAt: 0,
};

/** Bring a Sprint's island up to `now`, or to the end of the Sprint if that came first. */
function runSprint(save: SprintSave | null, wall: number, foreground: boolean, cap: number): SprintSave | null {
  if (!save || save.over) return save;
  // Time only ever moves forward for a Sprint, whatever the phone's clock says.
  const now = Math.max(wall, save.latestWall ?? save.simulatedTo);
  const until = Math.min(now, save.endsWall);
  const seconds = Math.min(cap, Math.max(0, Math.floor((until - save.simulatedTo) / 1000)));
  const over = now >= save.endsWall;
  if (seconds < 1) return { ...save, latestWall: now, over };
  return {
    ...save,
    latestWall: now,
    sprint: advanceSprint(worldDef.defs, sprintTemplate(save), save.sprint, seconds, foreground),
    // Time away past the cap is lost, not owed.
    simulatedTo: foreground ? save.simulatedTo + seconds * 1000 : until,
    over,
  };
}

/** Pay a track step into the world: Renown, and goods landed at home. */
function payInto(world: World, step: SprintStep): World {
  const home = world.islands[worldDef.home.id];
  const goods: Record<string, number> = { ...(home?.goods ?? {}) };
  for (const good in step.goods ?? {}) goods[good] = (goods[good] ?? 0) + (step.goods?.[good] ?? 0);
  return {
    ...world,
    renown: (world.renown ?? 0) + (step.renown ?? 0),
    islands: home ? { ...world.islands, [worldDef.home.id]: { ...home, goods } } : world.islands,
  };
}

export const useGame = create<GameState>()(
  persist(
    (set, get) => ({
      ...fresh,
      summary: null,

      ensureWorld: now => {
        const state = get();
        playFrom(state.start);
        if (state.world && state.world.islands[worldDef.home.id]) {
          if (!state.world.islands[state.viewing]) set({ viewing: worldDef.home.id });
          return;
        }
        set({ world: createWorld(worldDef, newSeed(now)), lastWall: now, viewing: worldDef.home.id, summary: null });
      },

      dispatch: action => {
        const { world } = get();
        if (!world) return 'no-such-island';
        const result = applyWorldAction(worldDef, world, action);
        if (!result.ok) return result.error;
        set({ world: result.world });
        return null;
      },

      onIsland: action => get().dispatch({ type: 'island', islandId: get().viewing, action }),

      view: islandId => {
        if (get().world?.islands[islandId]) set({ viewing: islandId });
      },

      tick: now => {
        const { world, lastWall, viewing } = get();
        if (!world) return;
        if (now < lastWall) {
          // The clock went backwards. Never run time in reverse; just resync.
          set({ lastWall: now });
          return;
        }
        const seconds = Math.floor((now - lastWall) / 1000);
        if (seconds < 1) return;
        // Only what is on screen counts as watched: an island of the world, or the Sprint.
        const onSprint = get().screen === 'sprint';
        const after = advanceWorld(worldDef, world, seconds, onSprint ? {} : { viewing });
        set({
          world: after,
          lastWall: lastWall + seconds * 1000,
          viewing: stillViewing(after, viewing),
          sprint: runSprint(get().sprint, lastWall + seconds * 1000, onSprint, seconds),
        });
      },

      resume: now => {
        const { world, lastWall } = get();
        if (!world) return;
        const away = Math.floor((now - lastWall) / 1000);
        if (away < 1) {
          if (now < lastWall) set({ lastWall: now });
          return;
        }
        const cap = worldDef.defs.rules.offlineCapSeconds;
        const seconds = Math.min(away, cap);
        const after = advanceWorld(worldDef, world, seconds);
        set({
          world: after,
          lastWall: now,
          viewing: stillViewing(after, get().viewing),
          sprint: runSprint(get().sprint, now, false, cap),
          summary: seconds >= SUMMARY_AFTER_SECONDS ? summarise(world, after, seconds, away > cap) : get().summary,
        });
      },

      dismissSummary: () => set({ summary: null }),

      setGuide: on => set({ guide: on }),
      setHaptics: on => set({ haptics: on }),
      setTags: on => set({ tags: on }),
      setSound: on => set({ sound: on }),
      seeTip: key => set(state => ({ tipsSeen: (state.tipsSeen ?? []).includes(key) ? state.tipsSeen : [...(state.tipsSeen ?? []), key] })),
      setTopDown: on => set({ topDown: on }),
      turnMap: by => set(state => ({ facing: ((((state.facing ?? 0) + by) % 8) + 8) % 8 })),

      screen: 'world',
      setScreen: screen => set({ screen: screen === 'sprint' && !get().sprint ? 'world' : screen }),

      startSprint: now => {
        const { sprint, sprintsPlayed, sprintReadyAt } = get();
        if (sprint || now < (sprintReadyAt ?? 0)) return;
        const template = nextSprint(sprintsPlayed);
        set({
          sprint: {
            sprint: createSprint(worldDef.defs, template, newSeed(now)),
            startedWall: now,
            endsWall: now + template.durationSeconds * 1000,
            simulatedTo: now,
            latestWall: now,
            over: false,
          },
          screen: 'sprint',
        });
      },

      sprintAct: action => {
        const { sprint: save, world } = get();
        if (!save) return 'sprint-over';
        // Once the clock has run out the score stands: only rewards can still be taken.
        if (save.over && action.type !== 'claim') return 'sprint-over';
        const result = applySprintAction(worldDef.defs, sprintTemplate(save), save.sprint, action);
        if (!result.ok) return result.error;
        set({
          sprint: { ...save, sprint: result.sprint },
          world: result.reward && world ? payInto(world, result.reward) : world,
        });
        return null;
      },

      closeSprint: () => {
        const { sprint: save, sprintsPlayed } = get();
        if (!save) return;
        let { world } = get();
        const template = sprintTemplate(save);
        template.track.forEach((step, index) => {
          if (world && save.sprint.score >= step.score && !save.sprint.claimed.includes(index)) world = payInto(world, step);
        });
        set({
          world,
          sprint: null,
          sprintsPlayed: sprintsPlayed + 1,
          sprintReadyAt: save.startedWall + SPRINT_EVERY_MS,
          screen: 'world',
        });
      },

      debugSprintReady: () => set({ sprintReadyAt: 0 }),

      debugFill: () => {
        const { world, viewing } = get();
        const run = world?.islands[viewing];
        if (!world || !run) return;
        const caps = deriveWorld(worldDef, world).islands[viewing]?.caps ?? {};
        const goods: Record<string, number> = { ...run.goods };
        for (const good in caps) goods[good] = Math.max(goods[good] ?? 0, caps[good] ?? 0);
        set({ world: { ...world, islands: { ...world.islands, [viewing]: { ...run, goods } } } });
      },

      debugRig: () => {
        const { world, viewing } = get();
        const run = world?.islands[viewing];
        const ctx = run ? ctxOf(worldDef, viewing, run) : undefined;
        if (!world || !run || !ctx || run.keelRiggedAt !== null) return;
        const rigged = { ...run, keelStage: ctx.island.keel.stages.length, keelDelivered: {}, keelRiggedAt: run.time };
        set({ world: { ...world, islands: { ...world.islands, [viewing]: rigged } } });
      },

      debugLandfall: () => {
        const { world, viewing } = get();
        if (!world?.sailing) return;
        const soon = { ...world, sailing: { ...world.sailing, arrivesAt: world.time + 1 } };
        const after = advanceWorld(worldDef, soon, 1, { viewing });
        set({ world: after, viewing: stillViewing(after, viewing) });
      },

      restart: (now, start) => {
        playFrom(start);
        set({
          start,
          world: createWorld(worldDef, newSeed(now)),
          lastWall: now,
          viewing: worldDef.home.id,
          summary: null,
          sprint: null,
          sprintsPlayed: 0,
          sprintReadyAt: 0,
          screen: 'world',
        });
      },

      debugSkip: seconds => {
        const { world } = get();
        if (!world) return;
        const after = advanceWorld(worldDef, world, seconds);
        // Skipping moves the Sprint's island on too, without moving its deadline: a way to try the late game.
        const save = get().sprint;
        const skipped =
          save && !save.over
            ? { ...save, sprint: advanceSprint(worldDef.defs, sprintTemplate(save), save.sprint, seconds, false) }
            : save;
        set({ world: after, viewing: stillViewing(after, get().viewing), sprint: skipped, summary: summarise(world, after, seconds, false) });
      },
    }),
    {
      name: SAVE_KEY,
      version: SAVE_VERSION,
      storage,
      // The saved game says which home it began on; everything is read against that world.
      onRehydrateStorage: () => state => playFrom(state?.start),
      partialize: state => ({
        world: state.world,
        start: state.start,
        lastWall: state.lastWall,
        viewing: state.viewing,
        guide: state.guide,
        haptics: state.haptics,
        tags: state.tags,
        sound: state.sound,
        tipsSeen: state.tipsSeen,
        topDown: state.topDown,
        facing: state.facing,
        sprint: state.sprint,
        sprintsPlayed: state.sprintsPlayed,
        sprintReadyAt: state.sprintReadyAt,
      }),
      // Older saves start over, except the versions that can be carried forward.
      migrate: (saved, version) => {
        if (version < 3 || version > 5) return { ...fresh };
        try {
          let text = JSON.stringify(saved);
          if (version === 3) for (const [from, to] of RENAMED_SINCE_3) text = text.replace(from, to);
          // Version 5 called the Windbreak a Well.
          text = text.replace(/"well"/g, '"windbreak"');
          const parsed = JSON.parse(text) as Partial<Saved>;
          return { ...fresh, ...(version <= 4 ? sizesArrived(parsed) : parsed) };
        } catch {
          return { ...fresh };
        }
      },
    }
  )
);
