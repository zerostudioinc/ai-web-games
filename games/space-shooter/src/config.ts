/**
 * Space Shooter's shared constants: the game's id, version and copyright labels, timings, colours, and the scene and
 * texture keys. Sizes and positions that depend on the screen's orientation live in systems/layout.ts.
 */
import { copyrightLabel } from '../../../shared/copyright';
import { formatVersion } from '../../../shared/version';
import type { AlienKind } from './systems/battle';
import type { Difficulty } from './systems/difficulty';
import type { Orientation } from './systems/orientation';
import type { PowerUpId } from './systems/powerUps';

/** Folder name of this game, which is also the key of its version in `__GAME_VERSIONS__`. */
export const GAME_ID = 'space-shooter';
/** Version label such as "v1.0", from the `Version:` line of games/space-shooter.md; empty when the file has none. */
export const VERSION_LABEL = formatVersion(__GAME_VERSIONS__[GAME_ID]);
/** Copyright notice such as "© 2026 Zero Studio Inc", with the current year; drawn at the bottom centre of the main menu. */
export const COPYRIGHT_LABEL = copyrightLabel();

/** Address of the site's home page, from games/space-shooter/index.html; the menu's Home button goes there. */
export const HOME_URL = '../../index.html';

// Frame timing, ms.
export const MAX_FRAME_MS = 100; // longest frame that is simulated in full; a longer one (e.g. after a tab switch) is cut to this
export const SIM_STEP_MS = 20; // longest single battle step; longer frames are split into several, so fast shots never skip a target

// How long each beat of a level lasts, ms.
export const CLEAR_MS = 1800; // "LEVEL CLEARED!" banner before the level-complete screen
export const GAME_OVER_MS = 2600; // "GAME OVER" banner before the result screen

/** Scene keys, so scenes can start each other without repeating string literals. */
export const SceneKey = {
  Boot: 'BootScene',
  Menu: 'MenuScene',
  HighScores: 'HighScoresScene',
  Play: 'PlayScene',
  LevelComplete: 'LevelCompleteScene',
  Result: 'ResultScene',
} as const;

/** Keys of the textures generated at boot (see assets/generateTextures.ts); keys of textures with variants come from the functions below. */
export const TextureKey = {
  Flame: 'flame', // prefix of the ship's engine-flame frames (see `flameKey`)
  IceBlock: 'ice-block', // translucent ice laid over a frozen alien
  Laser: 'laser', // a plain laser beam
  LongLaser: 'laser-long', // a Double Laser beam
  AlienShot: 'alien-shot', // an alien's laser
  Rocket: 'rocket', // a guided rocket
  LifeIcon: 'life-icon', // small ship shown beside the lives count
  Infinity: 'infinity', // shown instead of a lives count when lives are unlimited
  Spark: 'spark', // small white dot for particles
  Glow: 'glow', // soft white disc for flashes and halos
  Ring: 'ring', // thin white ring for shock waves
  Star: 'star', // twinkling star of the drifting star field
  ArrowButton: 'arrow-button', // touch button with an arrow pointing right (the left one is mirrored)
  FireButton: 'fire-button', // round touch fire button
  LevelBackground: 'level-bg', // backdrop of the level being played, painted when it starts
} as const;

/** The ship's three roll poses: banking left, level, banking right. */
export type Bank = -1 | 0 | 1;

/** Frames of the ship's engine flame, played in a loop. */
export const FLAME_FRAMES = 3;

/**
 * Texture key of one ship pose.
 *
 * @param bank - -1 when banking left, 0 when level, 1 when banking right.
 * @returns The key.
 */
export const shipKey = (bank: Bank): string => `ship-${bank}`;

/**
 * Texture key of one engine-flame frame.
 *
 * @param frame - 0-based frame, below `FLAME_FRAMES`.
 * @returns The key.
 */
export const flameKey = (frame: number): string => `${TextureKey.Flame}-${frame}`;

/**
 * Texture key of one alien frame.
 *
 * @param kind - Basic or special.
 * @param frame - 0 or 1: the two poses of its wiggle.
 * @param damaged - True for a special alien that has already been hit once.
 * @returns The key.
 */
export const alienKey = (kind: AlienKind, frame: number, damaged = false): string => `alien-${kind}-${frame}${damaged ? '-damaged' : ''}`;

/**
 * Texture key of a power-up capsule.
 *
 * @param id - The power-up.
 * @returns The key.
 */
export const powerUpKey = (id: PowerUpId): string => `power-${id}`;

/**
 * Texture key of the menu backdrop for an orientation.
 *
 * @param orientation - Landscape or portrait.
 * @returns The key.
 */
export const menuBackgroundKey = (orientation: Orientation): string => `menu-bg-${orientation}`;

/**
 * Texture key of the status bar for an orientation.
 *
 * @param orientation - Landscape or portrait.
 * @returns The key.
 */
export const hudBarKey = (orientation: Orientation): string => `hud-bar-${orientation}`;

// High Scores (or Back) and Home share one size and sit in the top corners of menu screens.
/** Size (px) of the corner buttons, their font size (px), and their distance from the screen edge (`margin`, px). */
export const CORNER_BUTTON = { width: 150, height: 42, fontSize: 22, margin: 20 } as const;

/** Accent colour (0xRRGGBB) of each difficulty: its menu card heading and high-score panel heading. */
export const DIFFICULTY_COLORS: Record<Difficulty, number> = { easy: 0x69e08a, normal: 0xffd54f, hard: 0xff6b6b };

/** Colour (0xRRGGBB) of each power-up: its capsule, its HUD badge and the text shown when it is collected. */
export const POWER_UP_COLORS: Record<PowerUpId, number> = {
  split: 0xff4fd8,
  slow: 0xffc928,
  double: 0xff6a3d,
  freeze: 0x7fe7ff,
  fortify: 0x5ee36b,
  rocket: 0xff9a1f,
};
