/**
 * Draws the alien formation from the battle state: every living alien wiggles between its two poses, a special alien shows
 * its damage once it has been hit, an alien flashes white when struck, and Freeze turns them all to ice.
 */
import type Phaser from 'phaser';
import { TextureKey, alienKey } from '../config';
import { alienPosition, isFrozen, type BattleState } from '../systems/battle';

const WIGGLE_MS = 420; // time each pose of the wiggle is held at the starting march speed, ms
const FLASH_MS = 90; // how long a struck alien flashes white, ms
const ICE_TINT = 0xbfeeff; // tint of a frozen alien under its ice
const DEPTH = 10; // draw order: above the backdrop and walls, below the ship

/** The sprites of one alien. */
interface AlienSprites {
  body: Phaser.GameObjects.Image;
  ice: Phaser.GameObjects.Image; // shown while Freeze lasts
  flashMs: number; // time left of the white hit flash, ms
}

/** The formation's sprites, matched to the aliens by id. */
export class SwarmView {
  private readonly sprites = new Map<number, AlienSprites>();

  /**
   * Creates a sprite for every alien of the battle.
   *
   * @param scene - Scene the aliens are added to.
   * @param state - The battle whose aliens are drawn.
   */
  constructor(scene: Phaser.Scene, state: BattleState) {
    for (const alien of state.aliens) {
      const { x, y } = alienPosition(state, alien);
      const body = scene.add.image(x, y, alienKey(alien.kind, 0)).setDepth(DEPTH);
      const ice = scene.add.image(x, y, TextureKey.IceBlock).setDepth(DEPTH + 1).setVisible(false);
      this.sprites.set(alien.id, { body, ice, flashMs: 0 });
    }
  }

  /**
   * Makes an alien flash white, as it does when struck.
   *
   * @param id - The alien's id.
   */
  flash(id: number): void {
    const sprites = this.sprites.get(id);
    if (sprites) sprites.flashMs = FLASH_MS;
  }

  /**
   * Matches the sprites to the aliens: positions, poses, damage and ice; the sprites of destroyed aliens are removed. Call
   * once per frame, after the battle has been stepped.
   *
   * @param state - The battle.
   * @param deltaMs - Time since the previous frame, ms.
   */
  update(state: BattleState, deltaMs: number): void {
    const frozen = isFrozen(state);
    const frame = Math.floor(state.formation.animMs / WIGGLE_MS) % 2;
    for (const alien of state.aliens) {
      const sprites = this.sprites.get(alien.id);
      if (!sprites) continue;
      if (!alien.alive) {
        sprites.body.destroy();
        sprites.ice.destroy();
        this.sprites.delete(alien.id);
        continue;
      }
      const { x, y } = alienPosition(state, alien);
      const damaged = alien.kind === 'special' && alien.hp < 2;
      sprites.body.setTexture(alienKey(alien.kind, frame, damaged)).setPosition(x, y);
      sprites.ice.setPosition(x, y).setVisible(frozen);
      sprites.flashMs = Math.max(0, sprites.flashMs - deltaMs);
      if (sprites.flashMs > 0) sprites.body.setTintFill(0xffffff);
      else if (frozen) sprites.body.setTint(ICE_TINT);
      else sprites.body.clearTint();
    }
  }
}
