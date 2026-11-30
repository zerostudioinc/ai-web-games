/**
 * Particle effects: bursts of sparks for explosions and hits, expanding flashes and shock-wave rings, and floating text.
 * Particles are pooled images moved by frame delta, so they freeze with the game when it pauses and nothing is left running
 * when the scene ends.
 */
import type Phaser from 'phaser';
import { TextureKey } from '../config';
import { labelStyle } from '../style';

const DEPTH = 30; // draw order: above the ship and aliens, below the status bar
const MAX_PARTICLES = 400; // most particles alive at once; a burst beyond this is cut short

/** How a burst of sparks looks. */
export interface BurstOptions {
  count: number; // sparks in the burst
  colors: readonly number[]; // tints (0xRRGGBB) picked at random for the sparks
  speed: readonly [number, number]; // slowest and fastest launch speed, px per second
  lifeMs: readonly [number, number]; // shortest and longest life, ms
  size: readonly [number, number]; // smallest and largest scale of the spark texture
  gravity?: number; // downward pull, px per second squared; defaults to none
}

/** One live particle. */
interface Particle {
  image: Phaser.GameObjects.Image;
  vx: number; // px per second
  vy: number;
  gravity: number; // px per second squared
  drag: number; // fraction of speed kept each second
  ageMs: number;
  lifeMs: number;
  startScale: number;
  endScale: number;
  startAlpha: number;
}

/** One floating line of text. */
interface Floater {
  text: Phaser.GameObjects.Text;
  ageMs: number;
  lifeMs: number;
  riseSpeed: number; // px per second
}

/** The scene's particles and floating texts. */
export class Effects {
  private readonly scene: Phaser.Scene;
  private readonly live: Particle[] = [];
  private readonly idle: Phaser.GameObjects.Image[] = [];
  private readonly floaters: Floater[] = [];

  /**
   * Prepares an empty pool.
   *
   * @param scene - Scene the particles are added to.
   */
  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  /**
   * Throws a burst of sparks out from a point.
   *
   * @param x - Centre x, px.
   * @param y - Centre y, px.
   * @param options - How many sparks, their colours, speeds, lives and sizes.
   */
  burst(x: number, y: number, options: BurstOptions): void {
    for (let i = 0; i < options.count && this.live.length < MAX_PARTICLES; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = options.speed[0] + Math.random() * (options.speed[1] - options.speed[0]);
      const scale = options.size[0] + Math.random() * (options.size[1] - options.size[0]);
      const color = options.colors[Math.floor(Math.random() * options.colors.length)];
      this.spawn(x, y, TextureKey.Spark, color, {
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        gravity: options.gravity ?? 0,
        drag: 0.25,
        lifeMs: options.lifeMs[0] + Math.random() * (options.lifeMs[1] - options.lifeMs[0]),
        startScale: scale,
        endScale: scale * 0.2,
        startAlpha: 1,
      });
    }
  }

  /**
   * A soft flash of light that swells and fades.
   *
   * @param x - Centre x, px.
   * @param y - Centre y, px.
   * @param color - Tint (0xRRGGBB).
   * @param size - Scale the flash swells to.
   * @param lifeMs - How long it lasts, ms.
   */
  flash(x: number, y: number, color: number, size: number, lifeMs = 260): void {
    this.spawn(x, y, TextureKey.Glow, color, { vx: 0, vy: 0, gravity: 0, drag: 1, lifeMs, startScale: size * 0.4, endScale: size, startAlpha: 0.9 });
  }

  /**
   * A ring that expands outward from a point, like a shock wave.
   *
   * @param x - Centre x, px.
   * @param y - Centre y, px.
   * @param color - Tint (0xRRGGBB).
   * @param size - Scale the ring grows to.
   * @param lifeMs - How long it lasts, ms.
   */
  ring(x: number, y: number, color: number, size: number, lifeMs = 420): void {
    this.spawn(x, y, TextureKey.Ring, color, { vx: 0, vy: 0, gravity: 0, drag: 1, lifeMs, startScale: 0.2, endScale: size, startAlpha: 0.9 });
  }

  /**
   * A single drifting spark, for exhaust trails.
   *
   * @param x - Position x, px.
   * @param y - Position y, px.
   * @param color - Tint (0xRRGGBB).
   */
  trail(x: number, y: number, color: number): void {
    this.spawn(x, y, TextureKey.Spark, color, {
      vx: (Math.random() - 0.5) * 30,
      vy: (Math.random() - 0.5) * 30,
      gravity: 0,
      drag: 0.4,
      lifeMs: 260,
      startScale: 0.9,
      endScale: 0.1,
      startAlpha: 0.8,
    });
  }

  /**
   * A line of text that rises and fades, such as the name of a power-up just collected.
   *
   * @param x - Centre x, px.
   * @param y - Centre y, px.
   * @param message - The text.
   * @param color - CSS colour of the text.
   * @param size - Font size, px.
   */
  float(x: number, y: number, message: string, color: string, size = 26): void {
    const { width } = this.scene.scale;
    const text = this.scene.add.text(x, y, message, labelStyle(size, color)).setOrigin(0.5).setDepth(DEPTH + 5);
    // Keep the text on screen even when it starts near an edge.
    text.setX(Math.min(width - text.width / 2 - 8, Math.max(text.width / 2 + 8, x)));
    this.floaters.push({ text, ageMs: 0, lifeMs: 1100, riseSpeed: 60 });
  }

  /**
   * Moves, shrinks and fades every particle and floating text, retiring those whose time is up. Call once per frame.
   *
   * @param deltaMs - Time since the previous frame, ms.
   */
  update(deltaMs: number): void {
    const seconds = deltaMs / 1000;
    for (let i = this.live.length - 1; i >= 0; i--) {
      const p = this.live[i];
      p.ageMs += deltaMs;
      if (p.ageMs >= p.lifeMs) {
        p.image.setVisible(false);
        this.idle.push(p.image);
        this.live.splice(i, 1);
        continue;
      }
      const t = p.ageMs / p.lifeMs;
      const keep = Math.pow(p.drag, seconds);
      p.vx *= keep;
      p.vy = p.vy * keep + p.gravity * seconds;
      p.image.x += p.vx * seconds;
      p.image.y += p.vy * seconds;
      p.image.setScale(p.startScale + (p.endScale - p.startScale) * t).setAlpha(p.startAlpha * (1 - t));
    }
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      f.ageMs += deltaMs;
      if (f.ageMs >= f.lifeMs) {
        f.text.destroy();
        this.floaters.splice(i, 1);
        continue;
      }
      f.text.y -= f.riseSpeed * seconds;
      f.text.setAlpha(Math.min(1, (f.lifeMs - f.ageMs) / 350));
    }
  }

  /**
   * Starts one particle, reusing an idle image when there is one.
   *
   * @param x - Start x, px.
   * @param y - Start y, px.
   * @param texture - Texture key.
   * @param color - Tint (0xRRGGBB).
   * @param motion - Its velocity, pull, drag, life and how it shrinks and fades.
   */
  private spawn(x: number, y: number, texture: string, color: number, motion: Omit<Particle, 'image' | 'ageMs'>): void {
    if (this.live.length >= MAX_PARTICLES) return;
    const image = this.idle.pop() ?? this.scene.add.image(0, 0, texture).setDepth(DEPTH).setBlendMode('ADD');
    image.setTexture(texture).setPosition(x, y).setTint(color).setScale(motion.startScale).setAlpha(motion.startAlpha).setVisible(true);
    this.live.push({ image, ageMs: 0, ...motion });
  }
}
