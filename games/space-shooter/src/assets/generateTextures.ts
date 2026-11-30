/**
 * Draws every texture the game needs, once, at start-up. Nothing is loaded from disk; the only texture painted later is
 * each level's backdrop (see planetArt.ts).
 */
import type Phaser from 'phaser';
import { generateAlienTextures } from './alienArt';
import { paintMenuBackground } from './planetArt';
import { generatePowerUpTextures } from './powerUpArt';
import { generateShipTextures } from './shipArt';
import { generateUiTextures } from './uiArt';

/**
 * Bakes every texture the game uses: the ship, the aliens, the power-ups, the interface graphics and the menu backdrops of
 * both orientations.
 *
 * @param scene - Scene used to create the textures (the boot scene).
 */
export function generateTextures(scene: Phaser.Scene): void {
  generateShipTextures(scene);
  generateAlienTextures(scene);
  generatePowerUpTextures(scene);
  generateUiTextures(scene);
  paintMenuBackground(scene, 'landscape');
  paintMenuBackground(scene, 'portrait');
}
