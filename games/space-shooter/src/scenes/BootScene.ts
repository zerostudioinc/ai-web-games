/**
 * Start-up scene: waits for the display font, then draws every texture and opens the menu. The font comes first because
 * some textures (the fire button, the Double Laser icon) have text drawn into them.
 */
import Phaser from 'phaser';
import { generateTextures } from '../assets/generateTextures';
import { SceneKey } from '../config';

const FONT_TIMEOUT_MS = 2000; // longest the boot waits for the display font before carrying on with the fallback fonts, ms

/** First scene to run: it prepares the font and the textures, then hands over to the main menu. */
export class BootScene extends Phaser.Scene {
  /** Registers the scene under its key. */
  constructor() {
    super(SceneKey.Boot);
  }

  /** Waits for the font (or the timeout), then bakes all textures and opens the menu. */
  create(): void {
    let started = false; // true once the menu has been requested, so a second trigger does nothing
    let fallback: number | undefined; // id of the timeout below, so it can be cancelled when the font finishes first
    /** Bakes the textures and opens the menu once, whichever of the font load and the timeout gets here first. */
    const start = (): void => {
      if (started) return;
      started = true;
      window.clearTimeout(fallback);
      generateTextures(this);
      this.scene.start(SceneKey.Menu);
    };
    // 'Aa0' is the sample text the font must cover; a failed load carries on too, using the fallback fonts.
    document.fonts.load('48px "Lilita One"', 'Aa0').then(start, start);
    fallback = window.setTimeout(start, FONT_TIMEOUT_MS);
  }
}
