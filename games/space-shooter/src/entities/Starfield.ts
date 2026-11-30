/**
 * A layer of twinkling stars drifting slowly down the screen, nearer (larger) stars faster, which gives the feeling of
 * flying through space. Driven by frame delta, so it stops whenever its owner stops updating it.
 */
import type Phaser from 'phaser';
import { TextureKey } from '../config';

/** One drifting star. */
interface Star {
  image: Phaser.GameObjects.Image;
  speed: number; // px per second, downward
  phase: number; // offset of its twinkle, radians
  baseAlpha: number; // opacity it twinkles around
}

/** The drifting star field. */
export class Starfield {
  private readonly stars: Star[] = [];
  private readonly height: number;
  private elapsedMs = 0;

  /**
   * Scatters the stars over the screen.
   *
   * @param scene - Scene the stars are added to.
   * @param count - Number of stars.
   * @param depth - Draw order of the layer; it should sit just above the backdrop.
   */
  constructor(scene: Phaser.Scene, count: number, depth: number) {
    const { width, height } = scene.scale;
    this.height = height;
    for (let i = 0; i < count; i++) {
      const near = Math.random(); // 0 for the farthest stars, 1 for the nearest
      const image = scene.add
        .image(Math.random() * width, Math.random() * height, TextureKey.Star)
        .setScale(0.25 + near * 0.55)
        .setTint(i % 5 === 0 ? 0xbfe4ff : i % 7 === 0 ? 0xffe9c4 : 0xffffff)
        .setDepth(depth);
      this.stars.push({ image, speed: 8 + near * 46, phase: Math.random() * Math.PI * 2, baseAlpha: 0.35 + near * 0.45 });
    }
  }

  /**
   * Drifts and twinkles the stars. Call once per frame.
   *
   * @param deltaMs - Time since the previous frame, ms.
   */
  update(deltaMs: number): void {
    this.elapsedMs += deltaMs;
    for (const star of this.stars) {
      star.image.y += star.speed * (deltaMs / 1000);
      if (star.image.y > this.height + 8) star.image.y = -8;
      star.image.setAlpha(star.baseAlpha * (0.65 + 0.35 * Math.sin(this.elapsedMs * 0.003 + star.phase)));
    }
  }
}
