/**
 * Tests for rocket steering and the gamepad stick helpers.
 */
import { describe, expect, it } from 'vitest';
import { steerToward, type Mover } from './homing';
import { createRng } from './rng';
import { stickAxis, stickDirection } from './stick';

describe('steerToward', () => {
  it('always reaches its target, wherever the target is', () => {
    const random = createRng(21);
    for (let trial = 0; trial < 200; trial++) {
      // Launched straight up from the bottom of the screen at a target anywhere above or beside it, even right next to it.
      const rocket: Mover = { x: 640, y: 640, vx: 0, vy: -620 };
      const target = { x: random() * 1280, y: 80 + random() * 560 };
      let reached = false;
      for (let ms = 0; ms < 3000 && !reached; ms += 16) {
        steerToward(rocket, target.x, target.y, 620, ms, 16);
        reached = Math.hypot(rocket.x - target.x, rocket.y - target.y) < 16;
      }
      expect(reached).toBe(true);
    }
  });
});

describe('stickAxis', () => {
  it('ignores drift and rescales the rest', () => {
    expect(stickAxis(0.1)).toBe(0);
    expect(stickAxis(-1)).toBe(-1);
    expect(stickAxis(0.6)).toBeCloseTo(0.5);
  });
});

describe('stickDirection', () => {
  it('reports the stronger axis once it passes the threshold', () => {
    expect(stickDirection(0.2, 0.3)).toBeNull();
    expect(stickDirection(-0.8, 0.6)).toBe('left');
    expect(stickDirection(0.3, 0.9)).toBe('down');
  });
});
