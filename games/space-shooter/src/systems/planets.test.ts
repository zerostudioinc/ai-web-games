/**
 * Tests for the planet schedule: a run travels from Pluto to the Sun, always visiting the Moon right before the Earth.
 */
import { describe, expect, it } from 'vitest';
import { LEVEL_COUNT } from './levels';
import { PLANET_ORDER, planetSchedule } from './planets';
import { createRng } from './rng';

describe('planetSchedule', () => {
  it('starts at Pluto, ends at the Sun and visits the Moon right before the Earth', () => {
    for (let seed = 0; seed < 50; seed++) {
      const planets = planetSchedule(createRng(seed));
      expect(planets).toHaveLength(LEVEL_COUNT);
      expect(planets[0]).toBe('pluto');
      expect(planets[LEVEL_COUNT - 1]).toBe('sun');
      expect(planets.indexOf('earth') - planets.indexOf('moon')).toBe(1);
    }
  });

  it('keeps the order from the outside in, with no repeats', () => {
    const planets = planetSchedule(createRng(7));
    expect(new Set(planets).size).toBe(planets.length);
    const positions = planets.map((planet) => PLANET_ORDER.indexOf(planet));
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  });

  it('varies which planet is skipped from run to run', () => {
    const skipped = new Set<string>();
    for (let seed = 0; seed < 50; seed++) {
      const planets = planetSchedule(createRng(seed));
      skipped.add(PLANET_ORDER.filter((planet) => !planets.includes(planet)).join());
    }
    expect(skipped.size).toBeGreaterThan(3);
  });
});
