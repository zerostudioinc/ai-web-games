/**
 * A big centred message with a smaller line under it, such as "LEVEL 3" over "Saturn". It fades in, holds and fades out,
 * driven by frame delta.
 */
import type Phaser from 'phaser';
import { labelStyle } from '../style';

const FADE_IN_MS = 220; // ms
const FADE_OUT_MS = 380; // ms
const DEPTH = 60; // above the status bar, below the pause menu

/** The banner's two lines of text. */
export class Banner {
  private readonly title: Phaser.GameObjects.Text;
  private readonly subtitle: Phaser.GameObjects.Text;
  private ageMs = 0;
  private holdMs = 0; // total time shown, fades included; 0 when hidden

  /**
   * Creates the banner, hidden, centred on a point.
   *
   * @param scene - Scene the banner is added to.
   * @param x - Centre x, px.
   * @param y - Centre y of the title, px.
   * @param size - Title font size, px; the subtitle is just under half of it.
   */
  constructor(scene: Phaser.Scene, x: number, y: number, size: number) {
    this.title = scene.add.text(x, y, '', { ...labelStyle(size), align: 'center' }).setOrigin(0.5).setDepth(DEPTH).setAlpha(0);
    this.subtitle = scene.add
      .text(x, y + size * 0.78, '', { ...labelStyle(Math.round(size * 0.42)), align: 'center' })
      .setOrigin(0.5)
      .setDepth(DEPTH)
      .setAlpha(0);
  }

  /**
   * Shows a message.
   *
   * @param title - The big line.
   * @param subtitle - The small line under it; may be empty.
   * @param durationMs - How long it stays, fades included, ms; Infinity keeps it until `hide`.
   * @param color - CSS colour of the big line; defaults to cream.
   */
  show(title: string, subtitle: string, durationMs: number, color?: string): void {
    this.title.setText(title).setColor(color ?? '#fff3cf');
    this.subtitle.setText(subtitle);
    this.ageMs = 0;
    this.holdMs = durationMs;
  }

  /** Hides the banner at once. */
  hide(): void {
    this.holdMs = 0;
    this.title.setAlpha(0);
    this.subtitle.setAlpha(0);
  }

  /**
   * Fades the banner in and out. Call once per frame.
   *
   * @param deltaMs - Time since the previous frame, ms.
   */
  update(deltaMs: number): void {
    if (this.holdMs <= 0) return;
    this.ageMs += deltaMs;
    if (this.ageMs >= this.holdMs) {
      this.hide();
      return;
    }
    const alpha = Math.min(1, this.ageMs / FADE_IN_MS, (this.holdMs - this.ageMs) / FADE_OUT_MS);
    // It also settles from slightly larger as it fades in.
    const scale = 1 + 0.12 * Math.max(0, 1 - this.ageMs / FADE_IN_MS);
    this.title.setAlpha(alpha).setScale(scale);
    this.subtitle.setAlpha(alpha);
  }
}
