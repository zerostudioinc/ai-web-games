/**
 * Tests for the per-level tuning: alien fire on each level and difficulty, the formation's march speed and the par times.
 */
import { describe, expect, it } from 'vitest';
import { DIFFICULTIES, DIFFICULTY_SETTINGS } from './difficulty';
import { LEVEL_COUNT, NORMAL_ALIEN_FIRE, alienFire, marchSpeed, parTimeMs } from './levels';

describe('NORMAL_ALIEN_FIRE', () => {
  it('has one entry per level, each harder than the one before', () => {
    expect(NORMAL_ALIEN_FIRE).toHaveLength(LEVEL_COUNT);
    for (let i = 1; i < LEVEL_COUNT; i++) {
      expect(NORMAL_ALIEN_FIRE[i].speed).toBeGreaterThan(NORMAL_ALIEN_FIRE[i - 1].speed);
      expect(NORMAL_ALIEN_FIRE[i].intervalMs).toBeLessThan(NORMAL_ALIEN_FIRE[i - 1].intervalMs);
      expect(NORMAL_ALIEN_FIRE[i].maxShots).toBeGreaterThanOrEqual(NORMAL_ALIEN_FIRE[i - 1].maxShots);
    }
  });

  it('follows its formula: 8% faster and 9% more often each level', () => {
    NORMAL_ALIEN_FIRE.forEach((fire, i) => {
      expect(fire.speed).toBe(Math.round(220 * 1.08 ** i));
      expect(fire.intervalMs).toBe(Math.round(1100 * 0.91 ** i));
    });
  });
});

describe('alienFire', () => {
  it('halves the shots on Easy and speeds them up by 10% on Hard', () => {
    for (let level = 1; level <= LEVEL_COUNT; level++) {
      const normal = alienFire(level, 'normal');
      const easy = alienFire(level, 'easy');
      const hard = alienFire(level, 'hard');
      expect(easy.speed).toBeCloseTo(normal.speed * 0.5);
      expect(easy.intervalMs).toBeCloseTo(normal.intervalMs * 2); // half as often
      expect(hard.speed).toBeCloseTo(normal.speed * 1.1);
      expect(hard.intervalMs).toBeCloseTo(normal.intervalMs / 1.1);
    }
  });

  it('treats levels past either end as the first or last level', () => {
    expect(alienFire(0, 'normal')).toEqual(alienFire(1, 'normal'));
    expect(alienFire(11, 'normal')).toEqual(alienFire(LEVEL_COUNT, 'normal'));
  });
});

describe('marchSpeed and parTimeMs', () => {
  it('grow with the level', () => {
    expect(marchSpeed(1)).toBe(28);
    expect(marchSpeed(10)).toBe(55);
    expect(parTimeMs(1)).toBe(60_000);
    expect(parTimeMs(10)).toBe(96_000);
  });
});

describe('DIFFICULTY_SETTINGS', () => {
  it('gives Easy more lives, power-ups and wall strength, and Hard fewer lives', () => {
    const [easy, normal, hard] = DIFFICULTIES.map((difficulty) => DIFFICULTY_SETTINGS[difficulty]);
    expect([easy.lives, normal.lives, hard.lives]).toEqual([10, 5, 3]);
    expect(easy.powerUpsPerLevel).toBe(normal.powerUpsPerLevel * 1.5);
    expect([easy.wallHits, normal.wallHits, hard.wallHits]).toEqual([15, 10, 10]);
    expect(easy.autoCollect && !easy.playerShotsDamageWalls).toBe(true);
    expect(normal.autoCollect || hard.autoCollect).toBe(false);
    expect([easy.specialShare, normal.specialShare, hard.specialShare]).toEqual([0.2, 0.3, 0.3]);
  });
});
