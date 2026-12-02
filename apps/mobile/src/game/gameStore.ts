/**
 * App-side holder for the game: which island, its run, and wall-clock
 * bookkeeping. All rules live in @skybound/sim; this file only decides when to
 * call them and how to save.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { persist, type PersistStorage, type StorageValue } from 'zustand/middleware';
import { ctxFor, defs, getIsland, islands, nextIsland } from '@skybound/content';
import {
  advance,
  applyAction,
  createRun,
  type Action,
  type ActionError,
  type Ctx,
  type Run,
} from '@skybound/sim';

/** Bump when the saved shape or the rules change in a way old saves cannot survive. */
const SAVE_VERSION = 1;
const SAVE_KEY = 'skybound-m1-save';

/** Time away shorter than this is not worth a summary. */
const SUMMARY_AFTER_SECONDS = 60;

export interface ReturnSummary {
  seconds: number;
  capped: boolean;
  gained: Record<string, number>;
  clearsFinished: number;
  settlersArrived: number;
}

interface Saved {
  islandId: string;
  run: Run | null;
  seed: number;
  /** Wall-clock time, in ms, that the run has been advanced up to. */
  lastWall: number;
  completedIslands: string[];
}

interface GameState extends Saved {
  summary: ReturnSummary | null;

  /** Make sure there is a run to play. Call once the save has loaded. */
  ensureRun: (now: number) => void;
  dispatch: (action: Action) => ActionError | null;
  /** Advance for time that passed with the app open. */
  tick: (now: number) => void;
  /** Advance for time that passed with the app closed or in the background. */
  resume: (now: number) => void;
  dismissSummary: () => void;
  goToNextIsland: (now: number) => void;
  restartIsland: (now: number) => void;
  /** Testing aid: jump forward as if the app had been closed. */
  debugSkip: (seconds: number) => void;
}

export function currentCtx(islandId: string): Ctx {
  return ctxFor(getIsland(islandId) ?? islands[0]!);
}

function newSeed(now: number): number {
  return now % 2147483647;
}

// ---------------------------------------------------------------------------
// Storage: the run changes every second, so writes are held back and bundled.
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

function summarise(before: Run, after: Run, seconds: number, capped: boolean): ReturnSummary {
  const gained: Record<string, number> = {};
  for (const good in after.goods) {
    const diff = Math.floor(after.goods[good] ?? 0) - Math.floor(before.goods[good] ?? 0);
    if (diff > 0) gained[good] = diff;
  }
  const wasBusy = before.crews.filter(c => c !== null).length;
  const stillBusy = after.crews.filter(c => c !== null).length;
  return {
    seconds,
    capped,
    gained,
    clearsFinished: Math.max(0, wasBusy - stillBusy),
    settlersArrived: Math.max(0, Math.floor(after.citizens) - Math.floor(before.citizens)),
  };
}

const fresh: Saved = {
  islandId: islands[0]!.id,
  run: null,
  seed: 1,
  lastWall: 0,
  completedIslands: [],
};

export const useGame = create<GameState>()(
  persist(
    (set, get) => ({
      ...fresh,
      summary: null,

      ensureRun: now => {
        const state = get();
        const island = getIsland(state.islandId);
        if (state.run && island && state.run.islandId === island.id) return;
        const islandId = island?.id ?? islands[0]!.id;
        const seed = newSeed(now);
        set({ islandId, seed, run: createRun(currentCtx(islandId), seed), lastWall: now, summary: null });
      },

      dispatch: action => {
        const { run, islandId } = get();
        if (!run) return 'completed';
        const result = applyAction(currentCtx(islandId), run, action);
        if (!result.ok) return result.error;
        const completed = result.run.completedAt !== null && run.completedAt === null;
        set(state => ({
          run: result.run,
          completedIslands:
            completed && !state.completedIslands.includes(islandId)
              ? [...state.completedIslands, islandId]
              : state.completedIslands,
        }));
        return null;
      },

      tick: now => {
        const { run, islandId, lastWall } = get();
        if (!run) return;
        if (now < lastWall) {
          // The clock went backwards. Never run time in reverse; just resync.
          set({ lastWall: now });
          return;
        }
        const seconds = Math.floor((now - lastWall) / 1000);
        if (seconds < 1) return;
        set({
          run: advance(currentCtx(islandId), run, seconds, { foreground: true }),
          lastWall: lastWall + seconds * 1000,
        });
      },

      resume: now => {
        const { run, islandId, lastWall } = get();
        if (!run) return;
        const away = Math.floor((now - lastWall) / 1000);
        if (away < 1) {
          if (now < lastWall) set({ lastWall: now });
          return;
        }
        const cap = defs.rules.offlineCapSeconds;
        const seconds = Math.min(away, cap);
        const after = advance(currentCtx(islandId), run, seconds);
        set({
          run: after,
          lastWall: now,
          summary: seconds >= SUMMARY_AFTER_SECONDS ? summarise(run, after, seconds, away > cap) : get().summary,
        });
      },

      dismissSummary: () => set({ summary: null }),

      goToNextIsland: now => {
        const next = nextIsland(get().islandId);
        if (!next) return;
        const seed = newSeed(now);
        set({ islandId: next.id, seed, run: createRun(ctxFor(next), seed), lastWall: now, summary: null });
      },

      restartIsland: now => {
        const { islandId } = get();
        const seed = newSeed(now);
        set({ seed, run: createRun(currentCtx(islandId), seed), lastWall: now, summary: null });
      },

      debugSkip: seconds => {
        const { run, islandId } = get();
        if (!run) return;
        const after = advance(currentCtx(islandId), run, seconds);
        set({ run: after, summary: summarise(run, after, seconds, false) });
      },
    }),
    {
      name: SAVE_KEY,
      version: SAVE_VERSION,
      storage,
      partialize: state => ({
        islandId: state.islandId,
        run: state.run,
        seed: state.seed,
        lastWall: state.lastWall,
        completedIslands: state.completedIslands,
      }),
      // A save from an incompatible version starts over. There are no players yet.
      migrate: () => ({ ...fresh }),
    }
  )
);
