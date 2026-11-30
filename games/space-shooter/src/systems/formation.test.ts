/**
 * Tests for the formation: marching and stepping down, the front line of shooters and spreading the special aliens.
 */
import { describe, expect, it } from 'vitest';
import { DESCEND_STEP, chooseShooter, createFormation, frontLine, livingBounds, marchFormation, spreadPick } from './formation';
import { playLayout } from './layout';
import { createRng } from './rng';

describe('marchFormation', () => {
  it('marches to the edge, steps down, then marches back', () => {
    const formation = createFormation({ x: 100, y: 50 });
    const bounds = { minX: 0, maxX: 200, maxY: 0 };
    // The aliens' right edge starts at 100 + 200 + 20 = 320 and moves 10 px a step; the field ends at 400.
    for (let i = 0; i < 8; i++) marchFormation(formation, bounds, 0, 400, 20, 100, 100);
    expect(formation.originX).toBeCloseTo(180); // stopped exactly at the edge
    expect(formation.direction).toBe(-1);
    // The step down (16 px a step) comes first...
    for (let i = 0; i < 2; i++) marchFormation(formation, bounds, 0, 400, 20, 100, 100);
    expect(formation.originY).toBeCloseTo(50 + DESCEND_STEP);
    expect(formation.originX).toBeCloseTo(180);
    // ...then the march back to the left.
    marchFormation(formation, bounds, 0, 400, 20, 100, 100);
    expect(formation.originX).toBeCloseTo(170);
  });
});

describe('livingBounds', () => {
  it('covers only the living aliens', () => {
    const slots = [
      { x: 0, y: 0 },
      { x: 50, y: 0 },
      { x: 100, y: 40 },
    ];
    expect(livingBounds(slots, [false, true, true])).toEqual({ minX: 50, maxX: 100, maxY: 40 });
    expect(livingBounds(slots, [false, false, false])).toBeNull();
  });
});

describe('frontLine and chooseShooter', () => {
  const positions = [
    { x: 0, y: 0 },
    { x: 0, y: 50 },
    { x: 64, y: 0 },
  ];

  it('lets only aliens with a clear shot fire', () => {
    expect(frontLine(positions, [true, true, true], 22)).toEqual([1, 2]);
    expect(frontLine(positions, [true, false, true], 22)).toEqual([0, 2]);
  });

  it('aims some shots from the alien most nearly above the ship', () => {
    expect(chooseShooter([1, 2], positions, 60, () => 0, 0.4)).toBe(2); // the roll is under the aim chance
    expect(chooseShooter([], positions, 60, () => 0, 0.4)).toBeNull();
  });
});

describe('spreadPick', () => {
  it('picks the asked number of different slots, never side by side or one above the other', () => {
    for (const orientation of ['landscape', 'portrait'] as const) {
      const { slots, slotSpacing } = playLayout(orientation, false);
      for (const count of [10, 15]) {
        for (let seed = 0; seed < 20; seed++) {
          const picked = spreadPick(slots, count, createRng(seed));
          expect(new Set(picked).size).toBe(count);
          // Closer than this would be a neighbour in the same row or column (a diagonal neighbour is further away).
          const neighbour = Math.max(slotSpacing.x, slotSpacing.y);
          for (const a of picked) {
            for (const b of picked) {
              if (a !== b) expect(Math.hypot(slots[a].x - slots[b].x, slots[a].y - slots[b].y)).toBeGreaterThan(neighbour);
            }
          }
        }
      }
    }
  });

  it('spreads them over the whole formation', () => {
    const { slots } = playLayout('landscape', false);
    const picked = spreadPick(slots, 15, createRng(4));
    const rows = new Set(picked.map((index) => slots[index].y));
    expect(rows.size).toBeGreaterThanOrEqual(3);
    expect(picked.some((index) => slots[index].x < 288)).toBe(true); // left half
    expect(picked.some((index) => slots[index].x >= 288)).toBe(true); // right half
  });
});
