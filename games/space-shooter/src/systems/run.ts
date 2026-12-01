/**
 * State that carries from one level to the next within a single run: the menu's choices, the level about to be played,
 * the points banked and the lives left. Power-ups do not carry over: every level starts with a plain laser (see
 * `createBattle` in battle.ts).
 */
import { DIFFICULTY_SETTINGS, type Difficulty } from './difficulty';
import { LEVEL_COUNT } from './levels';
import type { Orientation } from './orientation';
import { planetSchedule, type PlanetId } from './planets';
import type { Random } from './rng';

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
  planets: readonly PlanetId[]; // the body each level is fought over, level 1 first
}

/**
 * Starts a new run.
 *
 * @param settings - The menu's choices; passing a finished run starts a new one with the same choices.
 * @param random - Random source that picks which planets the run visits; defaults to `Math.random`.
 * @returns A run at level 1 with no points and the difficulty's lives.
 */
export const startRun = (settings: RunSettings, random: Random = Math.random): RunState => ({
  difficulty: settings.difficulty,
  unlimitedLives: settings.unlimitedLives,
  orientation: settings.orientation,
  level: 1,
  total: 0,
  lives: DIFFICULTY_SETTINGS[settings.difficulty].lives,
  planets: planetSchedule(random),
});

/**
 * The body a level is fought over.
 *
 * @param run - The run the level belongs to.
 * @param level - 1-based level number, 1 to `LEVEL_COUNT`.
 * @returns That level's planet (the last one for a level past the end).
 */
export const planetOfLevel = (run: RunState, level: number): PlanetId => run.planets[Math.min(run.planets.length, Math.max(1, level)) - 1];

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
