/**
 * Keeps one sprite per object of a changing list (lasers, alien shots, rockets, power-ups): a sprite is made when an object
 * appears, updated while it lasts, and destroyed when it is gone.
 */
import type Phaser from 'phaser';

/** Anything with an id that is unique within its list. */
interface Identified {
  id: number;
}

/** Sprites matched to the objects of a list by id. */
export class SpriteSync<T extends Identified> {
  private readonly sprites = new Map<number, Phaser.GameObjects.Image>();

  /**
   * Prepares an empty set of sprites.
   *
   * @param create - Makes the sprite of a new object.
   * @param update - Matches a sprite to its object each frame.
   */
  constructor(
    private readonly create: (item: T) => Phaser.GameObjects.Image,
    private readonly update: (sprite: Phaser.GameObjects.Image, item: T) => void,
  ) {}

  /**
   * Brings the sprites in line with the list. Call once per frame.
   *
   * @param items - The objects as they are now.
   */
  sync(items: readonly T[]): void {
    const seen = new Set<number>();
    for (const item of items) {
      seen.add(item.id);
      let sprite = this.sprites.get(item.id);
      if (!sprite) {
        sprite = this.create(item);
        this.sprites.set(item.id, sprite);
      }
      this.update(sprite, item);
    }
    for (const [id, sprite] of this.sprites) {
      if (seen.has(id)) continue;
      sprite.destroy();
      this.sprites.delete(id);
    }
  }
}
