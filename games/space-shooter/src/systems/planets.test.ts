/**
 * Tests for the planet of each level: a run always travels from Pluto to the Sun in the same order.
 */
import { describe, expect, it } from 'vitest';
import { LEVEL_COUNT } from './levels';
import { PLANET_LABELS, planetOfLevel } from './planets';

describe('planetOfLevel', () => {
  it('visits one planet per level, from the farthest from the Sun to the Sun itself', () => {
    const planets = Array.from({ length: LEVEL_COUNT }, (_, index) => planetOfLevel(index + 1));
    expect(planets).toEqual(['pluto', 'neptune', 'uranus', 'saturn', 'jupiter', 'mars', 'earth', 'venus', 'mercury', 'sun']);
    expect(planets.every((planet) => PLANET_LABELS[planet])).toBe(true);
  });

  it('treats levels past either end as the first or last level', () => {
    expect(planetOfLevel(0)).toBe('pluto');
    expect(planetOfLevel(LEVEL_COUNT + 1)).toBe('sun');
  });
});
