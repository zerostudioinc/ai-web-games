/**
 * Tests for power-ups: the rarity weights, the choice of carriers and keeping dropped power-ups off the walls.
 */
import { describe, expect, it } from 'vitest';
import { POWER_UP_IDS, assignCarriers, pickPowerUp, safeDropX, type PowerUpId } from './powerUps';
import { createRng } from './rng';

describe('pickPowerUp', () => {
  it('drops common kinds most often and very rare kinds least', () => {
    const random = createRng(3);
    const counts = Object.fromEntries(POWER_UP_IDS.map((id) => [id, 0])) as Record<PowerUpId, number>;
    const draws = 20_000;
    for (let i = 0; i < draws; i++) counts[pickPowerUp(random)]++;
    // Expected shares: 24% each for the common kinds, 14% for Freeze, 7% each for the very rare kinds.
    for (const id of ['split', 'slow', 'double'] as const) expect(counts[id] / draws).toBeCloseTo(0.24, 1);
    expect(counts.freeze / draws).toBeCloseTo(0.14, 1);
    expect(counts.fortify / draws).toBeCloseTo(0.07, 1);
    expect(counts.rocket / draws).toBeCloseTo(0.07, 1);
    expect(counts.freeze).toBeLessThan(counts.split);
    expect(counts.rocket).toBeLessThan(counts.freeze);
  });
});

describe('assignCarriers', () => {
  it('gives exactly the asked number of aliens a power-up', () => {
    const carriers = assignCarriers(50, 15, createRng(11));
    expect(carriers).toHaveLength(50);
    expect(carriers.filter((carrier) => carrier !== null)).toHaveLength(15);
    expect(assignCarriers(5, 9, createRng(1)).every((carrier) => carrier !== null)).toBe(true);
  });
});

describe('safeDropX', () => {
  const walls = [
    { left: 100, right: 200 },
    { left: 400, right: 500 },
  ];

  it('leaves a power-up that is clear of the walls where it is', () => {
    expect(safeDropX(300, walls, 20, 0, 1000)).toBe(300);
  });

  it('moves a power-up over a wall to the nearer side of it, fully clear', () => {
    expect(safeDropX(130, walls, 20, 0, 1000)).toBe(80); // nearer the left edge
    expect(safeDropX(190, walls, 20, 0, 1000)).toBe(220); // nearer the right edge
  });

  it('treats walls closer together than the power-up as one, and stays within reach', () => {
    const close = [
      { left: 100, right: 200 },
      { left: 230, right: 330 },
    ];
    expect(safeDropX(225, close, 20, 0, 1000)).toBe(350); // the 30 px gap is narrower than the power-up, so it goes past the second wall
    expect(safeDropX(110, walls, 20, 90, 1000)).toBe(220); // the left side (80) is out of reach
    expect(safeDropX(-50, walls, 20, 0, 1000)).toBe(0); // clamped into the ship's lane
  });
});
