import { describe, expect, it } from 'vitest';
import { nextFloat, nextInt, seedRng } from './rng';

function take(seed: number, n: number): number[] {
  let state = seedRng(seed);
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const r = nextFloat(state);
    out.push(r.value);
    state = r.state;
  }
  return out;
}

describe('rng', () => {
  it('gives the same sequence for the same seed', () => {
    expect(take(12345, 50)).toEqual(take(12345, 50));
  });

  it('gives different sequences for different seeds', () => {
    expect(take(1, 10)).not.toEqual(take(2, 10));
  });

  it('stays in [0, 1)', () => {
    for (const v of take(987654321, 5000)) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('is roughly uniform', () => {
    const values = take(42, 20000);
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    expect(mean).toBeGreaterThan(0.48);
    expect(mean).toBeLessThan(0.52);
  });

  it('does not mutate: the same state always yields the same value', () => {
    const state = seedRng(7);
    expect(nextFloat(state)).toEqual(nextFloat(state));
  });

  it('normalises negative and fractional seeds', () => {
    expect(seedRng(-1)).toBe(4294967295);
    expect(seedRng(3.9)).toBe(3);
  });

  it('nextInt stays in range and rejects bad bounds', () => {
    let state = seedRng(99);
    for (let i = 0; i < 1000; i++) {
      const r = nextInt(state, 6);
      expect(r.value).toBeGreaterThanOrEqual(0);
      expect(r.value).toBeLessThan(6);
      state = r.state;
    }
    expect(() => nextInt(state, 0)).toThrow(RangeError);
    expect(() => nextInt(state, 2.5)).toThrow(RangeError);
  });
});
