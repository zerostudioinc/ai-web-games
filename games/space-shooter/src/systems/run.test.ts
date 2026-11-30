/**
 * Tests for the state a run carries from level to level.
 */
import { describe, expect, it } from 'vitest';
import { LEVEL_COUNT } from './levels';
import { createRng } from './rng';
import { completeLevel, isRunComplete, planetOfLevel, startRun } from './run';
import { BASIC_WEAPON } from './weapon';

describe('startRun and completeLevel', () => {
  it('starts at level 1 with the difficulty\'s lives and a plain laser, and carries lives and upgrades forward', () => {
    const run = startRun({ difficulty: 'hard', unlimitedLives: false, orientation: 'portrait' }, createRng(2));
    expect(run).toMatchObject({ level: 1, total: 0, lives: 3, weapon: BASIC_WEAPON, orientation: 'portrait' });
    expect(planetOfLevel(run, 1)).toBe('pluto');
    expect(planetOfLevel(run, LEVEL_COUNT)).toBe('sun');

    const next = completeLevel(run, 1500, 2, { split: true, double: false, rockets: 1 });
    expect(next).toMatchObject({ level: 2, total: 1500, lives: 2, weapon: { split: true, double: false, rockets: 1 } });
    expect(run.level).toBe(1); // the earlier state is left alone
  });

  it('is complete once the last level is cleared', () => {
    let run = startRun({ difficulty: 'easy', unlimitedLives: true, orientation: 'landscape' });
    for (let level = 1; level <= LEVEL_COUNT; level++) {
      expect(isRunComplete(run)).toBe(false);
      run = completeLevel(run, 100, run.lives, run.weapon);
    }
    expect(isRunComplete(run)).toBe(true);
    expect(run.total).toBe(100 * LEVEL_COUNT);
  });
});
