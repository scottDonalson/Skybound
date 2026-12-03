/**
 * Sound effects. One short sound for each kind of thing that happens; no music.
 *
 * The files are made by tools/sounds/make.py. Replace any of them with a
 * recording of the same name and nothing here changes.
 *
 * Nothing in the game waits on a sound or cares whether one played: every call
 * is wrapped so that a phone that cannot play audio simply stays silent.
 */

import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import type { Action } from '@skybound/sim';
import { useGame } from './gameStore';

const FILES = {
  tap: require('../../assets/sounds/tap.wav'),
  pickup: require('../../assets/sounds/pickup.wav'),
  drop: require('../../assets/sounds/drop.wav'),
  build: require('../../assets/sounds/build.wav'),
  merge: require('../../assets/sounds/merge.wav'),
  clear: require('../../assets/sounds/clear.wav'),
  crate: require('../../assets/sounds/crate.wav'),
  refuse: require('../../assets/sounds/refuse.wav'),
  fanfare: require('../../assets/sounds/fanfare.wav'),
} as const;

export type SoundName = keyof typeof FILES;

const players = new Map<SoundName, AudioPlayer>();
let prepared = false;

function prepare() {
  if (prepared) return;
  prepared = true;
  // Effects only: respect the phone's silent switch, and play over the player's own music, not instead of it.
  setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(() => {});
}

/** Play a sound, if sound is switched on. Never throws. */
export function play(name: SoundName) {
  try {
    if (!(useGame.getState().sound ?? true)) return;
    prepare();
    let player = players.get(name);
    if (!player) {
      player = createAudioPlayer(FILES[name]);
      players.set(name, player);
    }
    // Start it again from the top, also when the last one has not finished.
    player.seekTo(0).catch(() => {});
    player.play();
  } catch {
    // Silence is an acceptable failure.
  }
}

/** The sound of something the player just did on an island, or of it being refused. */
export function playFor(action: Action, refused: boolean) {
  if (refused) return play('refuse');
  switch (action.type) {
    case 'build':
      return play('build');
    case 'merge':
    case 'promote':
      return play('merge');
    case 'move':
    case 'turn':
    case 'demolish':
      return play('drop');
    case 'openCrate':
      return play('crate');
    default:
      return play('tap');
  }
}
