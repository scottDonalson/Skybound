/**
 * @skybound/sim: the pure game simulation.
 *
 * Rules for everything in this package (see docs/05-technical-architecture.md):
 * - no React, React Native or storage imports
 * - no Date.now(): callers pass elapsed time in
 * - no Math.random(): use the seeded generator in ./rng
 *
 * M0 contains only the foundations. Game rules arrive in M1.
 */

export const SIM_VERSION = 1;

export * from './rng';
