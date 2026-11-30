/**
 * The planets the levels are fought over. A run travels inward through the solar system: Pluto first, the Moon and then
 * the Earth on the way, and the Sun last. There are eleven stops for ten levels, so each run skips one of the others at
 * random, keeping the rest in order from the outside in.
 */
import { LEVEL_COUNT } from './levels';
import { shuffle, type Random } from './rng';

/** Every body a level can be fought over. */
export type PlanetId = 'pluto' | 'neptune' | 'uranus' | 'saturn' | 'jupiter' | 'mars' | 'moon' | 'earth' | 'venus' | 'mercury' | 'sun';

/** Every body, from the outside of the solar system in: the order the levels visit them. */
export const PLANET_ORDER: readonly PlanetId[] = ['pluto', 'neptune', 'uranus', 'saturn', 'jupiter', 'mars', 'moon', 'earth', 'venus', 'mercury', 'sun'];

/** Bodies a run always visits: the first level (Pluto), the Moon right before the Earth, and the final level (the Sun). */
export const FIXED_PLANETS: readonly PlanetId[] = ['pluto', 'moon', 'earth', 'sun'];

/** Name of each body, as shown to the player. */
export const PLANET_LABELS: Record<PlanetId, string> = {
  pluto: 'Pluto',
  neptune: 'Neptune',
  uranus: 'Uranus',
  saturn: 'Saturn',
  jupiter: 'Jupiter',
  mars: 'Mars',
  moon: 'The Moon',
  earth: 'Earth',
  venus: 'Venus',
  mercury: 'Mercury',
  sun: 'The Sun',
};

/**
 * Picks the body of every level of a run: all of them in order from the outside in, minus enough of the optional ones
 * (chosen at random) to leave one per level.
 *
 * @param random - Random source that chooses which bodies are skipped.
 * @param levelCount - Levels in the run; defaults to `LEVEL_COUNT`. It must be at least the number of fixed bodies.
 * @returns One body per level, level 1 first.
 */
export function planetSchedule(random: Random, levelCount: number = LEVEL_COUNT): PlanetId[] {
  const optional = PLANET_ORDER.filter((planet) => !FIXED_PLANETS.includes(planet));
  const skipCount = Math.max(0, PLANET_ORDER.length - levelCount);
  const skipped = new Set(shuffle(random, optional).slice(0, skipCount));
  return PLANET_ORDER.filter((planet) => !skipped.has(planet));
}
