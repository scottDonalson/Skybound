/**
 * Pictures for the map, where there are any.
 *
 * The map can draw everything itself. A PNG dropped into assets/art and
 * registered with `npm run art` takes the place of the drawn shape for whatever
 * it is named after (docs/09-art-guide.md). Pictures are for the angled view;
 * looking straight down the map keeps its own flat shapes and letters.
 */

import React, { useEffect, useRef } from 'react';
import { useImage, type SkImage } from '@shopify/react-native-skia';
import { ART } from './artRegistry';

export type ArtSet = ReadonlyMap<string, SkImage>;

export const NO_ART: ArtSet = new Map();

// Rooms and people are drawn with ordinary views, not on the map: only the rest is loaded for it.
const NAMES = Object.keys(ART).filter(name => !name.startsWith('room-') && name !== 'worker');

function Slot({ name, onImage }: { name: string; onImage: (name: string, image: SkImage) => void }) {
  const image = useImage(ART[name]!);
  useEffect(() => {
    if (image) onImage(name, image);
  }, [image, name, onImage]);
  return null;
}

/** Loads every registered picture and hands back the set as each one arrives. Draws nothing. */
export function ArtLoader({ onLoaded }: { onLoaded: (art: ArtSet) => void }) {
  const loaded = useRef(new Map<string, SkImage>());
  const onImage = useRef((name: string, image: SkImage) => {
    loaded.current.set(name, image);
    onLoaded(new Map(loaded.current));
  }).current;
  if (NAMES.length === 0) return null;
  return (
    <>
      {NAMES.map(name => (
        <Slot key={name} name={name} onImage={onImage} />
      ))}
    </>
  );
}

/**
 * The most exact picture there is of a building: for its tier and level, then either, then neither.
 *
 * `view` is which way the building is seen from: 0 to 3 are how many quarters the island has been
 * turned, seen from a corner; 4 to 7 are the same an eighth of a turn further on, seen from a side.
 * A building can have a picture for each (`-v1` to `-v7` after anything else in the name). Where it
 * has one, `own` is true and the picture is shown as it is; where it has not, the front view is
 * used and the map mirrors it on the side-on quarters.
 */
export function buildingArt(art: ArtSet, type: string, level: number, tier = 0, view = 0, season: string | null = null): { image: SkImage | null; own: boolean } {
  const plain = [`${type}-t${tier}-${level}`, `${type}-t${tier}`, `${type}-${level}`, type];
  // A picture for the season (`-winter` after the level, before the view) comes before one for any season.
  const names = season ? [...plain.map(name => `${name}-${season}`), ...plain] : plain;
  if (view !== 0) {
    for (const name of names) {
      const turned = art.get(`${name}-v${view}`);
      if (turned) return { image: turned, own: true };
    }
  }
  for (const name of names) {
    const image = art.get(name);
    if (image) return { image, own: view === 0 };
  }
  return { image: null, own: false };
}

/** The picture of the room inside a workplace, for an ordinary Image, or null. */
export function roomArt(type: string): number | null {
  return ART[`room-${type}`] ?? null;
}

/** The picture of one of your people, for an ordinary Image, or null. */
export function workerArt(): number | null {
  return ART['worker'] ?? null;
}

export function blockerPicture(art: ArtSet, blocker: string): SkImage | null {
  return art.get(`blocker-${blocker}`) ?? null;
}

export function keelArt(art: ArtSet, rigged: boolean): SkImage | null {
  return (rigged ? art.get('keel-rigged') : undefined) ?? art.get('keel') ?? null;
}
