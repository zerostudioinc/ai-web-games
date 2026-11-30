/**
 * Difficulty modes. They differ in lives, how fast the aliens' shots rain down, how many power-ups drop and whether they
 * fly to the ship by themselves, how many hits a wall takes, whether the player's own shots wear the walls down, how many
 * of the aliens are special, and how much a cleared level pays.
 */

/** The selectable modes. */
export type Difficulty = 'easy' | 'normal' | 'hard';

/** Every mode, in the order the menu lists them: the easiest first. */
export const DIFFICULTIES: readonly Difficulty[] = ['easy', 'normal', 'hard'];

/** The rules that change with the difficulty. */
export interface DifficultySettings {
  label: string; // name shown to the player
  lives: number; // lives at the start of a run (unless unlimited lives is switched on)
  /** Multiplier on Normal's alien shots: both how fast they fall and how often they are fired. */
  shotSpeedMultiplier: number;
  powerUpsPerLevel: number; // aliens per level that drop a power-up when destroyed
  /** True when dropped power-ups fly to the ship wherever it is; false when the ship must be under them to catch them. */
  autoCollect: boolean;
  wallHits: number; // alien shots a wall takes before it is destroyed
  /** True when the player's own shots wear the walls down too (at half the rate of an alien shot). */
  playerShotsDamageWalls: boolean;
  specialShare: number; // fraction of the aliens that are special (two hits to destroy)
  scoreMultiplier: number; // applied to every level score, so the harder modes pay more
}

/**
 * Settings of each mode. Easy: 10 lives, alien shots at half Normal's rate, half again as many power-ups (15 per level)
 * that fly to the ship, walls that take 15 hits and ignore the player's shots, and 20% special aliens. Normal: 5 lives,
 * 10 power-ups that must be caught, walls that take 10 hits, 30% special aliens. Hard: like Normal with 3 lives and
 * alien shots 10% faster. A level pays 0.75x on Easy, 1x on Normal and 1.5x on Hard.
 */
export const DIFFICULTY_SETTINGS: Record<Difficulty, DifficultySettings> = {
  easy: {
    label: 'Easy',
    lives: 10,
    shotSpeedMultiplier: 0.5,
    powerUpsPerLevel: 15,
    autoCollect: true,
    wallHits: 15,
    playerShotsDamageWalls: false,
    specialShare: 0.2,
    scoreMultiplier: 0.75,
  },
  normal: {
    label: 'Normal',
    lives: 5,
    shotSpeedMultiplier: 1,
    powerUpsPerLevel: 10,
    autoCollect: false,
    wallHits: 10,
    playerShotsDamageWalls: true,
    specialShare: 0.3,
    scoreMultiplier: 1,
  },
  hard: {
    label: 'Hard',
    lives: 3,
    shotSpeedMultiplier: 1.1,
    powerUpsPerLevel: 10,
    autoCollect: false,
    wallHits: 10,
    playerShotsDamageWalls: true,
    specialShare: 0.3,
    scoreMultiplier: 1.5,
  },
};

/** Wall damage of one player shot relative to an alien shot (when player shots damage walls at all). */
export const PLAYER_WALL_DAMAGE = 0.5;
