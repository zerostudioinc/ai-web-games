/**
 * Tests for the ship's weapon: upgrades from power-ups, what a trigger pull fires and the split laser's beams.
 */
import { describe, expect, it } from 'vitest';
import { MAX_ROCKETS } from './powerUps';
import { BASIC_WEAPON, DOUBLE_LASER_POWER, LASER_POWER, planShot, splitVelocities, upgradeWeapon } from './weapon';

describe('upgradeWeapon', () => {
  it('switches on the split and double upgrades and adds rockets three at a time, up to the limit', () => {
    let weapon = upgradeWeapon(BASIC_WEAPON, 'split');
    weapon = upgradeWeapon(weapon, 'double');
    weapon = upgradeWeapon(weapon, 'rocket');
    expect(weapon).toEqual({ split: true, double: true, rockets: 3 });
    for (let i = 0; i < 5; i++) weapon = upgradeWeapon(weapon, 'rocket');
    expect(weapon.rockets).toBe(MAX_ROCKETS);
    // Power-ups that are not weapon upgrades change nothing.
    expect(upgradeWeapon(BASIC_WEAPON, 'freeze')).toEqual(BASIC_WEAPON);
  });
});

describe('planShot', () => {
  it('fires a plain laser by default and a long double-power one with Double Laser', () => {
    expect(planShot(BASIC_WEAPON).shot).toMatchObject({ kind: 'laser', power: LASER_POWER, long: false, canSplit: false });
    expect(planShot({ split: true, double: true, rockets: 0 }).shot).toMatchObject({ kind: 'laser', power: DOUBLE_LASER_POWER, long: true, canSplit: true });
  });

  it('fires rockets while any are left, one at a time', () => {
    const { shot, weapon } = planShot({ split: true, double: false, rockets: 2 });
    expect(shot.kind).toBe('rocket');
    expect(weapon).toEqual({ split: true, double: false, rockets: 1 });
  });
});

describe('splitVelocities', () => {
  it('keeps the middle beam and turns the side beams outward at the same speed', () => {
    const [left, middle, right] = splitVelocities(0, -900, 0.26);
    expect(middle).toEqual({ vx: 0, vy: -900 });
    expect(left.vx).toBeLessThan(0);
    expect(right.vx).toBeGreaterThan(0);
    expect(Math.hypot(left.vx, left.vy)).toBeCloseTo(900);
    expect(Math.hypot(right.vx, right.vy)).toBeCloseTo(900);
    expect(left.vy).toBeLessThan(0); // still climbing
  });
});
