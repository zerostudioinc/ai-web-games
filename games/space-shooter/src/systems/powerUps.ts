/**
 * Power-ups: what each one is called, how rare it is, which aliens carry one, and where a dropped one may fall.
 */
import { clamp } from './geometry';
import { shuffle, type Random } from './rng';

/** Every kind of power-up. */
export type PowerUpId = 'split' | 'slow' | 'double' | 'freeze' | 'fortify' | 'rocket';

/** How often a kind of power-up drops. */
export type Rarity = 'common' | 'rare' | 'veryRare';

/** What the player is told about a power-up. */
export interface PowerUpInfo {
  label: string; // full name, shown when it is collected
  short: string; // short name for tight spaces such as the menu legend
  rarity: Rarity;
}

/** Every power-up in the order the menu and HUD list them. */
export const POWER_UP_IDS: readonly PowerUpId[] = ['split', 'slow', 'double', 'freeze', 'fortify', 'rocket'];

/** Name and rarity of each power-up. */
export const POWER_UPS: Record<PowerUpId, PowerUpInfo> = {
  split: { label: '3-Split Laser', short: 'Split', rarity: 'common' },
  slow: { label: 'Slow Down', short: 'Slow', rarity: 'common' },
  double: { label: 'Double Laser', short: 'Double', rarity: 'common' },
  freeze: { label: 'Freeze', short: 'Freeze', rarity: 'rare' },
  fortify: { label: 'Fortify', short: 'Fortify', rarity: 'veryRare' },
  rocket: { label: 'Guided Rockets', short: 'Rockets', rarity: 'veryRare' },
};

/**
 * Relative chance of one power-up of each rarity. With three common, one rare and two very rare kinds the drop chances
 * add up to 100%: 24% for each common kind, 14% for the rare one and 7% for each very rare kind.
 */
export const RARITY_WEIGHTS: Record<Rarity, number> = { common: 24, rare: 14, veryRare: 7 };

/** How long Slow Down and Freeze last, ms. */
export const EFFECT_MS = 5000;
/** Slow Down multiplies the formation's march speed by this. */
export const SLOW_FACTOR = 0.5;
/** Rockets granted by one Guided Rockets power-up. */
export const ROCKETS_PER_PICKUP = 3;
/** Most rockets the ship can hold at once. */
export const MAX_ROCKETS = 9;

/**
 * Picks the kind of one dropped power-up, weighted by rarity.
 *
 * @param random - Random source returning [0, 1).
 * @returns A power-up kind; common kinds come up most often.
 */
export function pickPowerUp(random: Random): PowerUpId {
  const total = POWER_UP_IDS.reduce((sum, id) => sum + RARITY_WEIGHTS[POWER_UPS[id].rarity], 0);
  let roll = random() * total;
  for (const id of POWER_UP_IDS) {
    roll -= RARITY_WEIGHTS[POWER_UPS[id].rarity];
    if (roll < 0) return id;
  }
  // Only reachable through rounding at the very top of the range.
  return POWER_UP_IDS[POWER_UP_IDS.length - 1];
}

/**
 * Chooses which aliens carry a power-up and which kind each one carries.
 *
 * @param alienCount - Aliens in the formation.
 * @param carrierCount - How many of them carry one; capped at `alienCount`.
 * @param random - Random source for the choice of aliens and kinds.
 * @returns One entry per alien, in formation order: the kind it drops when destroyed, or null when it drops nothing.
 */
export function assignCarriers(alienCount: number, carrierCount: number, random: Random): (PowerUpId | null)[] {
  const carriers: (PowerUpId | null)[] = Array.from({ length: alienCount }, () => null);
  const chosen = shuffle(
    random,
    Array.from({ length: alienCount }, (_, index) => index),
  ).slice(0, Math.max(0, Math.min(alienCount, carrierCount)));
  for (const index of chosen) carriers[index] = pickPowerUp(random);
  return carriers;
}

/** A horizontal span, px. */
export interface Span {
  left: number;
  right: number;
}

/**
 * Where a power-up dropped at `x` should fall, so it never lands on top of a wall: when it would overlap one it is moved
 * sideways to the nearer side of it, and it always stays where the ship can reach it.
 *
 * @param x - Centre x where the power-up was dropped, px.
 * @param walls - Horizontal spans of the walls still standing.
 * @param halfWidth - Half the power-up's width, px; it must clear a wall by this much.
 * @param minX - Lowest centre x the ship can reach, px.
 * @param maxX - Highest centre x the ship can reach, px.
 * @returns The centre x it falls at: `x` itself when it is clear of every wall.
 */
export function safeDropX(x: number, walls: readonly Span[], halfWidth: number, minX: number, maxX: number): number {
  const start = clamp(x, minX, maxX);
  // Spans the power-up's centre must stay out of, widened by its half width and merged where they touch.
  const blocked = walls.map((wall) => ({ left: wall.left - halfWidth, right: wall.right + halfWidth })).sort((a, b) => a.left - b.left);
  const merged: Span[] = [];
  for (const span of blocked) {
    const last = merged[merged.length - 1];
    if (last && span.left <= last.right) last.right = Math.max(last.right, span.right);
    else merged.push({ ...span });
  }
  const hit = merged.find((span) => start > span.left && start < span.right);
  if (!hit) return start;
  // Move to whichever side of the blocked span is nearer and still reachable; stay put when neither is.
  const sides = [hit.left, hit.right].filter((side) => side >= minX && side <= maxX).sort((a, b) => Math.abs(a - start) - Math.abs(b - start));
  return sides[0] ?? start;
}
