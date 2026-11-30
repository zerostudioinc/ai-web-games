/**
 * Helpers for drawing textures with the browser's 2D canvas, which offers gradients, glows and smooth curves that Phaser's
 * Graphics object lacks. Each texture is drawn once and then used by key like any loaded image. Nothing is loaded from disk.
 */
import type Phaser from 'phaser';

/** Shorthand for the 2D drawing context every paint function draws on. */
export type Ctx = CanvasRenderingContext2D;

/**
 * Draws a texture once on a fresh canvas and registers it under `key`. Does nothing if the key already exists.
 *
 * @param scene - Scene whose texture manager receives the texture.
 * @param key - Texture key to register.
 * @param width - Texture width, px.
 * @param height - Texture height, px.
 * @param draw - Paints the picture, in texture pixels from (0, 0) at the top-left.
 */
export function paint(scene: Phaser.Scene, key: string, width: number, height: number, draw: (ctx: Ctx) => void): void {
  if (scene.textures.exists(key)) return;
  const texture = scene.textures.createCanvas(key, Math.ceil(width), Math.ceil(height));
  if (!texture) return;
  draw(texture.context);
  // Uploads the finished picture to the GPU when WebGL is in use.
  texture.refresh();
}

/**
 * Like `paint`, but replaces a texture that already exists, for pictures that change from one level to the next. Only call it
 * when nothing on screen still shows the old texture.
 *
 * @param scene - Scene whose texture manager receives the texture.
 * @param key - Texture key to (re)register.
 * @param width - Texture width, px.
 * @param height - Texture height, px.
 * @param draw - Paints the picture.
 */
export function repaint(scene: Phaser.Scene, key: string, width: number, height: number, draw: (ctx: Ctx) => void): void {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  paint(scene, key, width, height, draw);
}

/**
 * Traces a rounded rectangle as the current path (it is not filled or stroked).
 *
 * @param ctx - Drawing context.
 * @param x - Left edge, px.
 * @param y - Top edge, px.
 * @param width - Width, px.
 * @param height - Height, px.
 * @param radius - Corner radius, px; capped at half the shorter side.
 */
export function roundedRect(ctx: Ctx, x: number, y: number, width: number, height: number, radius: number): void {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

/**
 * Traces a closed polygon as the current path.
 *
 * @param ctx - Drawing context.
 * @param points - Corners as [x, y] pairs, px, in drawing order.
 */
export function polygon(ctx: Ctx, points: readonly (readonly [number, number])[]): void {
  ctx.beginPath();
  points.forEach(([x, y], index) => (index === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
}

/**
 * Fills a circle.
 *
 * @param ctx - Drawing context.
 * @param x - Centre x, px.
 * @param y - Centre y, px.
 * @param radius - Radius, px.
 * @param style - Fill colour or gradient.
 */
export function fillCircle(ctx: Ctx, x: number, y: number, radius: number, style: string | CanvasGradient): void {
  ctx.fillStyle = style;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, radius), 0, Math.PI * 2);
  ctx.fill();
}

/**
 * A radial gradient lit from the upper left, for rounded shapes.
 *
 * @param ctx - Drawing context.
 * @param x - Centre x of the shape, px.
 * @param y - Centre y of the shape, px.
 * @param radius - Radius of the shape, px.
 * @param stops - Colours from the lit spot outward, spread evenly from 0 to 1.
 * @returns The gradient.
 */
export function litGradient(ctx: Ctx, x: number, y: number, radius: number, stops: readonly string[]): CanvasGradient {
  const gradient = ctx.createRadialGradient(x - radius * 0.35, y - radius * 0.4, radius * 0.05, x, y, radius * 1.05);
  stops.forEach((color, index) => gradient.addColorStop(index / Math.max(1, stops.length - 1), color));
  return gradient;
}
