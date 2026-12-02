/**
 * @skybound/content: game data and the checks that validate it.
 */

import type { Ctx, IslandDef } from '@skybound/sim';
import { defs } from './defs';
import { homestead } from './islands/homestead';
import { ironRidge } from './islands/ironRidge';

export const CONTENT_VERSION = 2;

export { defs } from './defs';
export { islandFromMaps, type IslandSource } from './islandMap';
export { validateDefs, validateIsland } from './validate';

/** Islands in the order they are played. */
export const islands: IslandDef[] = [homestead, ironRidge];

export function getIsland(id: string): IslandDef | undefined {
  return islands.find(i => i.id === id);
}

/** What the simulation needs to run an island. */
export function ctxFor(island: IslandDef): Ctx {
  return { defs, island };
}

/** The island after this one, or undefined at the end of the available content. */
export function nextIsland(id: string): IslandDef | undefined {
  const index = islands.findIndex(i => i.id === id);
  return index < 0 ? undefined : islands[index + 1];
}
