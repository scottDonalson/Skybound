/**
 * Seeded random number generator (mulberry32).
 *
 * The simulation must give the same result on a phone, in a test and on a
 * server, so it never calls Math.random. The generator's whole state is one
 * 32-bit integer, which is stored in the Run and advanced explicitly.
 */

export type RngState = number;

/** Normalise any number into a valid 32-bit seed. */
export function seedRng(seed: number): RngState {
  return seed >>> 0;
}

/** Returns a float in [0, 1) and the next state. Does not mutate. */
export function nextFloat(state: RngState): { value: number; state: RngState } {
  const next = (state + 0x6d2b79f5) >>> 0;
  let t = next;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { value, state: next };
}

/** Returns an integer in [0, maxExclusive) and the next state. */
export function nextInt(
  state: RngState,
  maxExclusive: number
): { value: number; state: RngState } {
  if (!Number.isInteger(maxExclusive) || maxExclusive <= 0) {
    throw new RangeError(`maxExclusive must be a positive integer, got ${maxExclusive}`);
  }
  const r = nextFloat(state);
  return { value: Math.floor(r.value * maxExclusive), state: r.state };
}
