/**
 * App-side holder for the game: the world, which island is on screen, and
 * wall-clock bookkeeping. All rules live in @skybound/sim; this file only
 * decides when to call them and how to save.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { persist, type PersistStorage, type StorageValue } from 'zustand/middleware';
import { world as worldDef } from '@skybound/content';
import {
  advanceWorld,
  applyWorldAction,
  createWorld,
  ctxOf,
  deriveWorld,
  type Action,
  type ScoutReport,
  type World,
  type WorldAction,
  type WorldError,
} from '@skybound/sim';

export { worldDef };

/** Bump when the saved shape or the rules change in a way old saves cannot survive. */
const SAVE_VERSION = 4;

/** Version 3 called things by older names. Everything else about it still holds. */
const RENAMED_SINCE_3: [RegExp, string][] = [
  [/"beaconLitAt"/g, '"keelRiggedAt"'],
  [/"beaconStage"/g, '"keelStage"'],
  [/"beaconDelivered"/g, '"keelDelivered"'],
  [/"wispCollector"/g, '"driftNet"'],
  [/"wisps"/g, '"driftwood"'],
];
const SAVE_KEY = 'skybound-world-save';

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
  /** Wall-clock time, in ms, that the world has been advanced up to. */
  lastWall: number;
  /** The island on screen. */
  viewing: string;
  /** Whether the first-time guide is shown. */
  guide: boolean;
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
  restart: (now: number) => void;
  setGuide: (on: boolean) => void;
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

const fresh: Saved = { world: null, lastWall: 0, viewing: worldDef.home.id, guide: true };

export const useGame = create<GameState>()(
  persist(
    (set, get) => ({
      ...fresh,
      summary: null,

      ensureWorld: now => {
        const state = get();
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
        const after = advanceWorld(worldDef, world, seconds, { viewing });
        set({ world: after, lastWall: lastWall + seconds * 1000, viewing: stillViewing(after, viewing) });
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
          summary: seconds >= SUMMARY_AFTER_SECONDS ? summarise(world, after, seconds, away > cap) : get().summary,
        });
      },

      dismissSummary: () => set({ summary: null }),

      setGuide: on => set({ guide: on }),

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

      restart: now =>
        set({ world: createWorld(worldDef, newSeed(now)), lastWall: now, viewing: worldDef.home.id, summary: null }),

      debugSkip: seconds => {
        const { world } = get();
        if (!world) return;
        const after = advanceWorld(worldDef, world, seconds);
        set({ world: after, viewing: stillViewing(after, get().viewing), summary: summarise(world, after, seconds, false) });
      },
    }),
    {
      name: SAVE_KEY,
      version: SAVE_VERSION,
      storage,
      partialize: state => ({ world: state.world, lastWall: state.lastWall, viewing: state.viewing, guide: state.guide }),
      // Older saves start over, except the one version that only differs in names.
      migrate: (saved, version) => {
        if (version !== 3) return { ...fresh };
        try {
          let text = JSON.stringify(saved);
          for (const [from, to] of RENAMED_SINCE_3) text = text.replace(from, to);
          return { ...fresh, ...(JSON.parse(text) as Partial<Saved>) };
        } catch {
          return { ...fresh };
        }
      },
    }
  )
);
