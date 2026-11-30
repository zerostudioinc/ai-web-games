/**
 * Small seedable random number helpers, so a level set-up (special aliens, power-up carriers, planet order) can be reproduced
 * from its seed in tests.
 */

/** Returns a float in [0, 1) each time it is called, like `Math.random`. */
export type Random = () => number;

/**
 * Mulberry32: a tiny, fast generator that is plenty good for game set-ups.
 *
 * @param seed - Any number; it is truncated to an unsigned 32-bit integer, and the same seed always gives the same sequence.
 * @returns A generator that yields the next float in [0, 1) on every call.
 */
export function createRng(seed: number): Random {
  let state = seed >>> 0; // 32-bit generator state, advanced once per call
  // Each call steps the state forward and turns it into the next number of the sequence.
  return () => {
    // Advance by Mulberry32's odd constant, wrapping within 32 bits.
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    // Scramble the bits with multiply and xor-shift rounds so consecutive outputs look random.
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    // Treat the result as unsigned 32-bit and scale it down to [0, 1).
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A fresh seed, for a new level or run; only what it produces needs to be repeatable, not the seed itself.
 *
 * @returns A random integer from 0 up to, but not including, 2^32.
 */
export const randomSeed = (): number => Math.floor(Math.random() * 0x100000000);

/**
 * A random element of a non-empty list.
 *
 * @param random - Random source returning [0, 1).
 * @param items - The list to choose from; it must not be empty (an empty list gives undefined).
 * @returns One element of `items`, each equally likely.
 */
export const pick = <T>(random: Random, items: readonly T[]): T => items[Math.floor(random() * items.length)];

/**
 * A random float in a range.
 *
 * @param random - Random source returning [0, 1).
 * @param min - Smallest value that can come out.
 * @param max - Value the result stays below.
 * @returns A float in [min, max).
 */
export const between = (random: Random, min: number, max: number): number => min + random() * (max - min);

/**
 * A shuffled copy of a list (Fisher-Yates), so every order is equally likely.
 *
 * @param random - Random source returning [0, 1); the same sequence gives the same order.
 * @param items - The list to shuffle; it is not modified.
 * @returns A new array with the same elements in a random order.
 */
export function shuffle<T>(random: Random, items: readonly T[]): T[] {
  const result = [...items];
  // Walk from the end, swapping each element with a random one at or before it.
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
