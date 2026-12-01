/**
 * State that carries from one level to the next within a single run: the menu's choices, the level about to be played,
 * the points banked and the lives left. Power-ups do not carry over: every level starts with a plain laser (see
 * `createBattle` in battle.ts). Each level's planet follows from its number (see `planetOfLevel` in planets.ts).
 */
import { DIFFICULTY_SETTINGS, type Difficulty } from './difficulty';
import { LEVEL_COUNT } from './levels';
import type { Orientation } from './orientation';

/** The choices made on the menu; they stay fixed for the whole run. */
export interface RunSettings {
  difficulty: Difficulty; // mode picked on the menu
  unlimitedLives: boolean; // true when losing the ship never costs a life, so the run cannot be lost
  orientation: Orientation; // the screen's orientation when the run started; it is locked for the whole run
}

/** Progress of one run. */
export interface RunState extends RunSettings {
  level: number; // 1-based level about to be played; LEVEL_COUNT + 1 once every level is cleared
  total: number; // the sum of the points of every level cleared so far
  lives: number; // lives left (ignored with unlimited lives)
}

/**
 * Starts a new run.
 *
 * @param settings - The menu's choices; passing a finished run starts a new one with the same choices.
 * @returns A run at level 1 with no points and the difficulty's lives.
 */
export const startRun = (settings: RunSettings): RunState => ({
  difficulty: settings.difficulty,
  unlimitedLives: settings.unlimitedLives,
  orientation: settings.orientation,
  level: 1,
  total: 0,
  lives: DIFFICULTY_SETTINGS[settings.difficulty].lives,
});

/**
 * The run after clearing the current level. The power-ups the ship had are left behind with the level.
 *
 * @param run - The run before the level was cleared; it is not modified.
 * @param points - The score the level earned.
 * @param lives - Lives left at the end of the level.
 * @returns A new run state on the next level, with the points added to the total.
 */
export const completeLevel = (run: RunState, points: number, lives: number): RunState => ({
  ...run,
  level: run.level + 1,
  total: run.total + points,
  lives,
});

/**
 * Whether every level has been cleared.
 *
 * @param run - The run to check.
 * @returns True once the level counter has moved past `LEVEL_COUNT`.
 */
export const isRunComplete = (run: RunState): boolean => run.level > LEVEL_COUNT;
