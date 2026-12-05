/**
 * @skybound/content: game data and the checks that validate it.
 */

import type { Ctx, IslandDef } from '@skybound/sim';
import { defs } from './defs';
import { world } from './world';

export const CONTENT_VERSION = 5;

export { defs } from './defs';
export { world, starts, worldFor, type StartDef } from './world';
export { HOME_GREW_BY } from './islands/homestead';
export { getSprint, sprints } from './sprints';
export { islandFromMaps, shapedIsland, type IslandSource } from './islandMap';
export { validateDefs, validateIsland, validateWorld } from './validate';

/** Every island in the sky, home first. */
export const islands: IslandDef[] = [world.home, ...world.sky.map(s => s.island)];

export function getIsland(id: string): IslandDef | undefined {
  return islands.find(i => i.id === id);
}

/** What the simulation needs to run one island on its own. */
export function ctxFor(island: IslandDef): Ctx {
  return { defs, island };
}
