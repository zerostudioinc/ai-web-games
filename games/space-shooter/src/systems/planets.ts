/**
 * The planets the levels are fought over. Every run travels inward through the solar system in the same order, one body per
 * level, from the farthest to the closest to the Sun: Pluto first and the Sun itself last.
 */
import { LEVEL_COUNT } from './levels';

/** Every body a level is fought over. */
export type PlanetId = 'pluto' | 'neptune' | 'uranus' | 'saturn' | 'jupiter' | 'mars' | 'earth' | 'venus' | 'mercury' | 'sun';

/** The body of each level, level 1 first: from the farthest from the Sun to the Sun itself, ten in all. */
export const PLANET_ORDER: readonly PlanetId[] = ['pluto', 'neptune', 'uranus', 'saturn', 'jupiter', 'mars', 'earth', 'venus', 'mercury', 'sun'];

/** Name of each body, as shown to the player. */
export const PLANET_LABELS: Record<PlanetId, string> = {
  pluto: 'Pluto',
  neptune: 'Neptune',
  uranus: 'Uranus',
  saturn: 'Saturn',
  jupiter: 'Jupiter',
  mars: 'Mars',
  earth: 'Earth',
  venus: 'Venus',
  mercury: 'Mercury',
  sun: 'The Sun',
};

/**
 * The body a level is fought over. The order never changes, so a level always shows the same planet.
 *
 * @param level - 1-based level number; levels outside 1 to `LEVEL_COUNT` count as the first or last level.
 * @returns That level's body.
 */
export const planetOfLevel = (level: number): PlanetId => PLANET_ORDER[Math.min(LEVEL_COUNT, Math.max(1, Math.round(level))) - 1];
