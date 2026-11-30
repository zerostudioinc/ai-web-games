/**
 * Per-level tuning: how hard the aliens' shots rain down, how fast the formation marches and the par time of each level.
 *
 * Alien shots on Normal, level by level. Each level the shots fall about 8% faster and are fired about 9% more often
 * (speed = 220 x 1.08^(level - 1) px/s, interval = 1100 x 0.91^(level - 1) ms), and one more may be in the air every three
 * levels, so level 10 rains down twice as fast and well over twice as often as level 1:
 *
 * | Level | Fall speed (px/s) | Fired every (ms) | Shots/s | Most in the air |
 * |-------|-------------------|------------------|---------|-----------------|
 * |   1   |        220        |       1100       |  0.91   |        3        |
 * |   2   |        238        |       1001       |  1.00   |        3        |
 * |   3   |        257        |        911       |  1.10   |        3        |
 * |   4   |        277        |        829       |  1.21   |        4        |
 * |   5   |        299        |        754       |  1.33   |        4        |
 * |   6   |        323        |        686       |  1.46   |        4        |
 * |   7   |        349        |        625       |  1.60   |        5        |
 * |   8   |        377        |        568       |  1.76   |        5        |
 * |   9   |        407        |        517       |  1.93   |        5        |
 * |  10   |        440        |        471       |  2.12   |        6        |
 *
 * Easy halves both the speed and the rate; Hard raises both by 10%. Speeds are for the landscape screen; the layout
 * scales them so a shot takes about as long to reach the ship in portrait.
 */
import { DIFFICULTY_SETTINGS, type Difficulty } from './difficulty';

/** Levels in a run; the last one is fought at the Sun. */
export const LEVEL_COUNT = 10;

/** How the aliens fire on one level. */
export interface AlienFire {
  speed: number; // fall speed of a shot, px per second
  intervalMs: number; // average time between two shots, ms
  maxShots: number; // most alien shots in the air at once
}

/** Normal difficulty's alien fire for each level, level 1 first (see the table above). */
export const NORMAL_ALIEN_FIRE: readonly AlienFire[] = [
  { speed: 220, intervalMs: 1100, maxShots: 3 },
  { speed: 238, intervalMs: 1001, maxShots: 3 },
  { speed: 257, intervalMs: 911, maxShots: 3 },
  { speed: 277, intervalMs: 829, maxShots: 4 },
  { speed: 299, intervalMs: 754, maxShots: 4 },
  { speed: 323, intervalMs: 686, maxShots: 4 },
  { speed: 349, intervalMs: 625, maxShots: 5 },
  { speed: 377, intervalMs: 568, maxShots: 5 },
  { speed: 407, intervalMs: 517, maxShots: 5 },
  { speed: 440, intervalMs: 471, maxShots: 6 },
];

/**
 * Keeps a level number within the run.
 *
 * @param level - 1-based level number.
 * @returns The level, clamped to 1 to `LEVEL_COUNT`.
 */
const levelIndex = (level: number): number => Math.min(LEVEL_COUNT, Math.max(1, Math.round(level))) - 1;

/**
 * How the aliens fire on a level and difficulty: Normal's table, with both the speed and the rate scaled by the
 * difficulty's multiplier.
 *
 * @param level - 1-based level number.
 * @param difficulty - The difficulty played.
 * @returns The fall speed (px/s), the average interval between shots (ms) and the most shots in the air at once.
 */
export function alienFire(level: number, difficulty: Difficulty): AlienFire {
  const normal = NORMAL_ALIEN_FIRE[levelIndex(level)];
  const multiplier = DIFFICULTY_SETTINGS[difficulty].shotSpeedMultiplier;
  return { speed: normal.speed * multiplier, intervalMs: normal.intervalMs / multiplier, maxShots: normal.maxShots };
}

/**
 * Starting march speed of the formation: 28 px/s on level 1, 3 px/s more on each level after it.
 *
 * @param level - 1-based level number.
 * @returns Speed in px per second while every alien is alive; it rises as they are shot down (see `MARCH_SPEEDUP`).
 */
export const marchSpeed = (level: number): number => 28 + 3 * levelIndex(level);

/** How much faster the formation marches as it thins out: the last alien standing moves at 1 + MARCH_SPEEDUP times the starting speed. */
export const MARCH_SPEEDUP = 2;

/** Par time of level 1, ms; a level cleared at par earns its base points (see score.ts). */
export const BASE_PAR_MS = 60_000;
/** Extra par time for each level after the first, ms, as the shots get harder to dodge. */
export const PAR_STEP_MS = 4_000;

/**
 * The time a steady player should take to clear a level.
 *
 * @param level - 1-based level number.
 * @returns Par time in ms: 60 s on level 1, rising by 4 s a level to 96 s on level 10.
 */
export const parTimeMs = (level: number): number => BASE_PAR_MS + PAR_STEP_MS * levelIndex(level);
