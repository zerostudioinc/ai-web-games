/**
 * Keeps the canvas in the orientation the game needs. The menu screens follow the window (turning a phone re-lays them
 * out), while a run keeps the orientation it started in until the player is back on the menu.
 */
import type Phaser from 'phaser';
import { SCREEN_SIZES, orientationForSize, type Orientation } from './orientation';

/**
 * The orientation the browser window is in now.
 *
 * @returns 'landscape' for a window at least as wide as it is tall, otherwise 'portrait'.
 */
export const windowOrientation = (): Orientation => orientationForSize(window.innerWidth, window.innerHeight);

/**
 * The orientation the canvas is in now.
 *
 * @param scene - Any running scene.
 * @returns The canvas's orientation.
 */
export const canvasOrientation = (scene: Phaser.Scene): Orientation => orientationForSize(scene.scale.width, scene.scale.height);

/**
 * Resizes the canvas to an orientation's size if it is not already that size. Phaser then refits it to the window.
 *
 * @param scene - Any running scene.
 * @param orientation - The orientation wanted.
 */
export function setCanvasOrientation(scene: Phaser.Scene, orientation: Orientation): void {
  const { width, height } = SCREEN_SIZES[orientation];
  if (scene.scale.width !== width || scene.scale.height !== height) scene.scale.setGameSize(width, height);
}
