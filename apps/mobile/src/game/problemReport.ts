/**
 * A record of what went wrong, kept on the phone.
 *
 * Nothing here is sent anywhere. Faults are written to the phone's own storage,
 * and the player can choose to share a report (from the menu or the crash
 * screen) through whatever app they like. The report holds the faults, the app
 * version, the kind of phone and a few numbers about the game: no name, no
 * account, nothing that identifies anyone.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform, Share } from 'react-native';
import { CONTENT_VERSION } from '@skybound/content';
import type { World } from '@skybound/sim';

const KEY = 'skybound-problems';
const KEEP = 8;
const APP_VERSION = '0.1.0';

export interface Problem {
  /** Wall-clock time, in ms. */
  at: number;
  /** Where it was caught: while drawing, or anywhere else. */
  where: 'drawing' | 'running';
  message: string;
  stack: string;
}

async function load(): Promise<Problem[]> {
  try {
    const text = await AsyncStorage.getItem(KEY);
    const list = text ? (JSON.parse(text) as Problem[]) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

/** Note a fault. Never throws: a fault while recording a fault must not become another. */
export function recordProblem(error: unknown, where: Problem['where']) {
  try {
    const e = error instanceof Error ? error : new Error(String(error));
    const problem: Problem = {
      at: Date.now(),
      where,
      message: String(e.message).slice(0, 500),
      // The top of the stack is what says where; the rest is the framework.
      stack: String(e.stack ?? '').split('\n').slice(0, 12).join('\n').slice(0, 2500),
    };
    load()
      .then(list => AsyncStorage.setItem(KEY, JSON.stringify([...list, problem].slice(-KEEP))))
      .catch(() => {});
  } catch {
    // Nothing more can be done.
  }
}

let watching = false;
/** Catch faults that happen outside drawing (timers, taps), record them, and let the app carry on as it would have. */
export function watchForProblems() {
  if (watching) return;
  watching = true;
  const utils = (globalThis as { ErrorUtils?: { getGlobalHandler: () => (e: unknown, fatal?: boolean) => void; setGlobalHandler: (h: (e: unknown, fatal?: boolean) => void) => void } }).ErrorUtils;
  if (!utils) return;
  const before = utils.getGlobalHandler();
  utils.setGlobalHandler((error, fatal) => {
    recordProblem(error, 'running');
    before(error, fatal);
  });
}

/** The report as text, ready to share. `world` adds a few numbers about the game when there is one. */
export async function problemReport(world: World | null): Promise<string> {
  const problems = await load();
  const lines = [
    `Ventorum problem report`,
    `App ${APP_VERSION}, content ${CONTENT_VERSION}, ${Platform.OS} ${String(Platform.Version)}`,
  ];
  if (world) {
    const islands = Object.values(world.islands);
    lines.push(
      `Game: ${Math.round(world.time / 3600)}h played, ${islands.length} islands, ${islands.reduce((n, run) => n + run.buildings.length, 0)} buildings, ${world.ships.length} ships, seed ${world.seed}`
    );
  }
  lines.push('');
  if (problems.length === 0) lines.push('No faults recorded on this phone.');
  for (const p of problems) {
    lines.push(`--- ${new Date(p.at).toISOString()} (${p.where})`, p.message, p.stack, '');
  }
  lines.push('What were you doing when it went wrong?', '');
  return lines.join('\n');
}

/** Open the phone's share sheet with the report. Returns false if that could not be done. */
export async function shareProblemReport(world: World | null): Promise<boolean> {
  try {
    await Share.share({ message: await problemReport(world) });
    return true;
  } catch {
    return false;
  }
}

/** Forget the recorded faults. */
export function clearProblems() {
  AsyncStorage.removeItem(KEY).catch(() => {});
}
