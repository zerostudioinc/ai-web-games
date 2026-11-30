/**
 * Tests for level scoring: the speed multiplier, level points per difficulty, and the clock and score formats.
 */
import { describe, expect, it } from 'vitest';
import { parTimeMs } from './levels';
import { MIN_TIME_FACTOR, formatScore, formatTime, levelScore, timeFactor } from './score';

describe('timeFactor', () => {
  it('is 1.5 for an instant clear, 1 at par and fades after that', () => {
    expect(timeFactor(0, 60_000)).toBeCloseTo(1.5);
    expect(timeFactor(30_000, 60_000)).toBeCloseTo(1.25); // half of par
    expect(timeFactor(60_000, 60_000)).toBeCloseTo(1);
    expect(timeFactor(120_000, 60_000)).toBeCloseTo(0.5); // twice par
    expect(timeFactor(60_000_000, 60_000)).toBe(MIN_TIME_FACTOR);
  });

  it('never rises as the clear takes longer', () => {
    let previous = Infinity;
    for (let ms = 0; ms <= 600_000; ms += 5_000) {
      const factor = timeFactor(ms, 60_000);
      expect(factor).toBeLessThanOrEqual(previous);
      previous = factor;
    }
  });
});

describe('levelScore', () => {
  it('pays the base value at par on Normal, more on later levels', () => {
    expect(levelScore(1, parTimeMs(1), 'normal').points).toBe(1000);
    expect(levelScore(10, parTimeMs(10), 'normal').points).toBe(3250); // 1000 + 9 x 250
  });

  it('scores a quicker clear higher', () => {
    expect(levelScore(3, 30_000, 'normal').points).toBeGreaterThan(levelScore(3, 90_000, 'normal').points);
  });

  it('applies the difficulty multiplier and reports the breakdown', () => {
    const normal = levelScore(4, 50_000, 'normal');
    const easy = levelScore(4, 50_000, 'easy');
    const hard = levelScore(4, 50_000, 'hard');
    expect(easy.points).toBe(Math.round(normal.base * normal.timeFactor * 0.75));
    expect(hard.points).toBe(Math.round(normal.base * normal.timeFactor * 1.5));
    expect(normal.parMs).toBe(parTimeMs(4));
    expect(Number.isInteger(normal.points)).toBe(true);
  });
});

describe('formatTime and formatScore', () => {
  it('formats the clock as m:ss.t and scores with thousands separators', () => {
    expect(formatTime(0)).toBe('0:00.0');
    expect(formatTime(65_300)).toBe('1:05.3');
    expect(formatTime(-50)).toBe('0:00.0');
    expect(formatScore(999)).toBe('999');
    expect(formatScore(1_234_567)).toBe('1,234,567');
  });
});
