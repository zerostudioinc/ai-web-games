/**
 * Entry point: configures Phaser and registers the scenes in the order they are first needed. The canvas starts in the
 * orientation of the window; the menu re-lays itself out if the window turns, and a run keeps the orientation it began in.
 */
import Phaser from 'phaser';
// Bundles the Lilita One display font, the first family of `FONT` in style.ts.
import '@fontsource/lilita-one/400.css';
import { BootScene } from './scenes/BootScene';
import { HighScoresScene } from './scenes/HighScoresScene';
import { LevelCompleteScene } from './scenes/LevelCompleteScene';
import { MenuScene } from './scenes/MenuScene';
import { PlayScene } from './scenes/PlayScene';
import { ResultScene } from './scenes/ResultScene';
import { SCREEN_SIZES } from './systems/orientation';
import { windowOrientation } from './systems/screenOrientation';

const { width, height } = SCREEN_SIZES[windowOrientation()];

new Phaser.Game({
  type: Phaser.AUTO, // WebGL when the browser supports it, otherwise Canvas
  parent: 'game', // id of the <div> in index.html that receives the canvas
  width,
  height,
  backgroundColor: '#070b1f', // same as COLOR.night in style.ts
  // Scale to fit the window while keeping the game's shape, letterboxing the rest.
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  // The gamepad plugin reads controllers; 4 touch points let a player steer and fire with both thumbs while another finger taps Pause.
  input: { gamepad: true, activePointers: 4 },
  // The first scene (BootScene) starts automatically; every other scene is started with `scene.start`.
  scene: [BootScene, MenuScene, HighScoresScene, PlayScene, LevelCompleteScene, ResultScene],
});
