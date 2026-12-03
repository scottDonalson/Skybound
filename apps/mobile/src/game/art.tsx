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

const NAMES = Object.keys(ART);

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

/** The most exact picture there is of a building: for its tier and level, then either, then neither. */
export function buildingArt(art: ArtSet, type: string, level: number, tier = 0): SkImage | null {
  return (
    art.get(`${type}-t${tier}-${level}`) ??
    art.get(`${type}-t${tier}`) ??
    art.get(`${type}-${level}`) ??
    art.get(type) ??
    null
  );
}

export function blockerPicture(art: ArtSet, blocker: string): SkImage | null {
  return art.get(`blocker-${blocker}`) ?? null;
}

export function keelArt(art: ArtSet, rigged: boolean): SkImage | null {
  return (rigged ? art.get('keel-rigged') : undefined) ?? art.get('keel') ?? null;
}
