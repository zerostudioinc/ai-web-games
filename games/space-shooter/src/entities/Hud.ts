/**
 * The status bar along the top of the play screen: the level and its planet, lives, clock, score and the pause button, plus
 * a row of badges under it showing the power-ups in effect. Landscape fits it on one row; portrait uses two.
 */
import type Phaser from 'phaser';
import { POWER_UP_COLORS, TextureKey, hudBarKey, powerUpKey } from '../config';
import { COLOR, hex, labelStyle } from '../style';
import type { PlayLayout } from '../systems/layout';
import { LEVEL_COUNT } from '../systems/levels';
import type { PowerUpId } from '../systems/powerUps';
import { formatScore, formatTime } from '../systems/score';
import type { WeaponState } from '../systems/weapon';
import { Button } from './Button';

const DEPTH = 50; // draw order of the bar's background; its text, icons and button sit one level above
const BADGE_SCALE = 0.62; // size of a power-up badge relative to its capsule texture
const BADGE_STEP = 72; // distance between neighbouring badges, px

/** A text position and size. */
interface TextSpot {
  x: number;
  y: number;
  size: number;
}

/** Where each part of the status bar goes, px. */
interface HudSpots {
  level: TextSpot;
  planet: TextSpot & { originX: number };
  livesIcon: { x: number; y: number };
  lives: TextSpot;
  time: TextSpot; // the clock's left edge; its caption sits just left of it
  score: TextSpot; // the score's left edge; its caption sits just left of it
  pause: { x: number; y: number; width: number; height: number };
}

/** One row (landscape) or two rows (portrait). */
const SPOTS: Record<PlayLayout['orientation'], HudSpots> = {
  landscape: {
    level: { x: 20, y: 19, size: 22 },
    planet: { x: 20, y: 43, size: 15, originX: 0 },
    livesIcon: { x: 206, y: 28 },
    lives: { x: 226, y: 28, size: 26 },
    time: { x: 400, y: 28, size: 28 },
    score: { x: 660, y: 28, size: 28 },
    pause: { x: 1200, y: 26, width: 120, height: 44 },
  },
  portrait: {
    level: { x: 20, y: 26, size: 24 },
    planet: { x: 340, y: 26, size: 22, originX: 0.5 },
    livesIcon: { x: 36, y: 70 },
    lives: { x: 56, y: 70, size: 26 },
    time: { x: 300, y: 70, size: 28 },
    score: { x: 520, y: 70, size: 28 },
    pause: { x: 650, y: 26, width: 110, height: 42 },
  },
};

/** The badges, in the order they are listed. Fortify works at once, so it has none. */
const BADGE_IDS: readonly PowerUpId[] = ['split', 'double', 'rocket', 'slow', 'freeze'];

/** One power-up badge: its capsule and the count or time left next to it. */
interface Badge {
  icon: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.Text;
}

/** The play screen's status bar. The scene feeds it values through the `set...` methods; it keeps no game state of its own. */
export class Hud {
  private readonly levelText: Phaser.GameObjects.Text;
  private readonly planetText: Phaser.GameObjects.Text;
  private readonly livesText: Phaser.GameObjects.Text | null; // null when lives are unlimited
  private readonly timeText: Phaser.GameObjects.Text;
  private readonly scoreText: Phaser.GameObjects.Text;
  private readonly badges = new Map<PowerUpId, Badge>();
  private readonly badgeRow: { x: number; y: number }; // centre of the first badge, px
  private shown = { lives: -1, time: '', score: -1, badges: '' }; // what is on screen, so unchanged values are not set again

  /**
   * Builds the bar for the layout's orientation.
   *
   * @param scene - Scene the bar is added to.
   * @param layout - The play layout; it sets the orientation and the bar's height.
   * @param unlimitedLives - True to show an infinity sign instead of a lives count.
   * @param onPause - Runs when the pause button is clicked or tapped.
   */
  constructor(scene: Phaser.Scene, layout: PlayLayout, unlimitedLives: boolean, onPause: () => void) {
    const spots = SPOTS[layout.orientation];
    const above = DEPTH + 1;
    scene.add.image(0, 0, hudBarKey(layout.orientation)).setOrigin(0).setDepth(DEPTH);
    this.levelText = scene.add.text(spots.level.x, spots.level.y, '', labelStyle(spots.level.size)).setOrigin(0, 0.5).setDepth(above);
    this.planetText = scene.add.text(spots.planet.x, spots.planet.y, '', labelStyle(spots.planet.size, hex(COLOR.sky))).setOrigin(spots.planet.originX, 0.5).setDepth(above);

    scene.add.image(spots.livesIcon.x, spots.livesIcon.y, TextureKey.LifeIcon).setDepth(above);
    if (unlimitedLives) {
      this.livesText = null;
      scene.add.image(spots.lives.x + 26, spots.lives.y, TextureKey.Infinity).setScale(0.75).setDepth(above);
    } else {
      this.livesText = scene.add.text(spots.lives.x, spots.lives.y, '', labelStyle(spots.lives.size)).setOrigin(0, 0.5).setDepth(above);
    }

    // Small captions sit just left of the value they describe.
    const caption = labelStyle(16, hex(COLOR.sky));
    scene.add.text(spots.time.x - 10, spots.time.y + 3, 'TIME', caption).setOrigin(1, 0.5).setDepth(above);
    this.timeText = scene.add.text(spots.time.x, spots.time.y, formatTime(0), labelStyle(spots.time.size)).setOrigin(0, 0.5).setDepth(above);
    scene.add.text(spots.score.x - 10, spots.score.y + 3, 'SCORE', caption).setOrigin(1, 0.5).setDepth(above);
    this.scoreText = scene.add.text(spots.score.x, spots.score.y, '0', labelStyle(spots.score.size, hex(COLOR.gold))).setOrigin(0, 0.5).setDepth(above);

    const { pause } = spots;
    new Button(scene, pause.x, pause.y, { width: pause.width, height: pause.height, label: 'Pause', fontSize: 22, color: 0x90caf9, onClick: onPause }).setDepth(above);

    // Power-up badges, hidden until their power-up is in effect.
    this.badgeRow = { x: 30, y: layout.hudHeight + 26 };
    for (const id of BADGE_IDS) {
      const icon = scene.add.image(0, this.badgeRow.y, powerUpKey(id)).setScale(BADGE_SCALE).setDepth(above).setVisible(false);
      const label = scene.add.text(0, this.badgeRow.y + 1, '', labelStyle(16, hex(POWER_UP_COLORS[id]))).setOrigin(0, 0.5).setDepth(above).setVisible(false);
      this.badges.set(id, { icon, label });
    }
  }

  /**
   * Shows which level is being played and where.
   *
   * @param level - 1-based level number.
   * @param planet - Name of the body the level is fought over.
   */
  setLevel(level: number, planet: string): void {
    this.levelText.setText(`LEVEL ${level}/${LEVEL_COUNT}`);
    this.planetText.setText(planet.toUpperCase());
  }

  /**
   * Shows the lives left; nothing changes with unlimited lives.
   *
   * @param lives - Lives left.
   */
  setLives(lives: number): void {
    if (!this.livesText || lives === this.shown.lives) return;
    this.shown.lives = lives;
    this.livesText.setText(`x${lives}`);
  }

  /**
   * Updates the level clock. Only touches the text when the visible tenth of a second changes.
   *
   * @param ms - Time on the level clock, ms.
   */
  setTime(ms: number): void {
    const text = formatTime(ms);
    if (text === this.shown.time) return;
    this.shown.time = text;
    this.timeText.setText(text);
  }

  /**
   * Updates the score.
   *
   * @param score - The run's total so far.
   */
  setScore(score: number): void {
    if (score === this.shown.score) return;
    this.shown.score = score;
    this.scoreText.setText(formatScore(score));
  }

  /**
   * Shows a badge for every power-up in effect, packed from the left: the weapon upgrades, the rockets left, and the
   * seconds left of Slow Down and Freeze.
   *
   * @param weapon - The ship's weapon.
   * @param slowMs - Slow Down time left, ms.
   * @param freezeMs - Freeze time left, ms.
   */
  setPowerUps(weapon: WeaponState, slowMs: number, freezeMs: number): void {
    const labels: Partial<Record<PowerUpId, string>> = {};
    if (weapon.split) labels.split = '';
    if (weapon.double) labels.double = '';
    if (weapon.rockets > 0) labels.rocket = `x${weapon.rockets}`;
    if (slowMs > 0) labels.slow = `${(slowMs / 1000).toFixed(1)}s`;
    if (freezeMs > 0) labels.freeze = `${(freezeMs / 1000).toFixed(1)}s`;
    const key = JSON.stringify(labels);
    if (key === this.shown.badges) return;
    this.shown.badges = key;
    let slot = 0;
    for (const id of BADGE_IDS) {
      const badge = this.badges.get(id);
      if (!badge) continue;
      const label = labels[id];
      const active = label !== undefined;
      badge.icon.setVisible(active);
      badge.label.setVisible(active);
      if (!active) continue;
      const x = this.badgeRow.x + slot * BADGE_STEP;
      badge.icon.setX(x);
      badge.label.setX(x + 18).setText(label);
      slot++;
    }
  }
}
