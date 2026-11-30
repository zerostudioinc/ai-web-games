/**
 * Draws the player's ship from the battle state: it rolls into its banking pose as it moves, its engine flame flickers,
 * and a fresh ship blinks through its grace period behind a soft shield glow.
 */
import type Phaser from 'phaser';
import { FLAME_FRAMES, TextureKey, flameKey, shipKey, type Bank } from '../config';
import { FLAME_OFFSET } from '../assets/shipArt';
import type { BattleState } from '../systems/battle';

const FLAME_FRAME_MS = 55; // time each flame frame is shown, ms
const BANK_SPEED = 0.35; // fraction of top speed at which the ship rolls into its banking pose
const DEPTH = 20; // draw order: above the walls and aliens, below the effects and the status bar

/** The ship's sprites. */
export class ShipView {
  private readonly hull: Phaser.GameObjects.Image;
  private readonly flame: Phaser.GameObjects.Image;
  private readonly shield: Phaser.GameObjects.Image;
  private flameMs = 0; // drives the flame's flicker
  private blinkMs = 0; // drives the grace-period blink

  /**
   * Creates the ship's sprites.
   *
   * @param scene - Scene the ship is added to.
   */
  constructor(scene: Phaser.Scene) {
    this.flame = scene.add.image(0, 0, flameKey(0)).setOrigin(0.5, 0).setDepth(DEPTH);
    this.hull = scene.add.image(0, 0, shipKey(0)).setDepth(DEPTH + 1);
    this.shield = scene.add.image(0, 0, TextureKey.Glow).setScale(2.2).setTint(0x5ce1ff).setAlpha(0).setDepth(DEPTH + 2).setBlendMode('ADD');
  }

  /**
   * Matches the sprites to the ship. Call once per frame, after the battle has been stepped.
   *
   * @param state - The battle.
   * @param deltaMs - Time since the previous frame, ms.
   */
  update(state: BattleState, deltaMs: number): void {
    const { ship, layout } = state;
    const shown = ship.alive;
    this.hull.setVisible(shown);
    this.flame.setVisible(shown);
    if (!shown) {
      this.shield.setAlpha(0);
      return;
    }
    const lean = ship.vx / layout.shipSpeed;
    const bank: Bank = lean > BANK_SPEED ? 1 : lean < -BANK_SPEED ? -1 : 0;
    this.hull.setTexture(shipKey(bank)).setPosition(ship.x, layout.shipY);
    this.flameMs += deltaMs;
    this.flame.setTexture(flameKey(Math.floor(this.flameMs / FLAME_FRAME_MS) % FLAME_FRAMES)).setPosition(ship.x - bank * 1.5, layout.shipY + FLAME_OFFSET);
    // A fresh ship blinks about eight times a second while it cannot be hit.
    if (ship.invulnerableMs > 0) {
      this.blinkMs += deltaMs;
      const on = Math.floor(this.blinkMs / 65) % 2 === 0;
      this.hull.setAlpha(on ? 1 : 0.35);
      this.shield.setPosition(ship.x, layout.shipY).setAlpha(0.35 + 0.15 * Math.sin(this.blinkMs * 0.02));
    } else {
      this.blinkMs = 0;
      this.hull.setAlpha(1);
      this.shield.setAlpha(0);
    }
  }
}
