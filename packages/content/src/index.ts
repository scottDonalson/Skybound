/**
 * @skybound/content: game data and the schemas that validate it.
 *
 * M0 contains one schema and one placeholder island for the renderer spike.
 * Real islands, buildings, blockers, tech and relics arrive from M1.
 */

export const CONTENT_VERSION = 1;

export * from './island';
export { spikeIsland } from './spikeIsland';
