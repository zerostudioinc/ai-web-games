/**
 * Interface and effect graphics: the laser beams, alien shots, particles, the touch buttons, the status bars and the
 * infinity sign of unlimited lives.
 */
import type Phaser from 'phaser';
import { TextureKey, hudBarKey } from '../config';
import { COLOR, hex } from '../style';
import { playLayout } from '../systems/layout';
import { fillCircle, paint, roundedRect, type Ctx } from './paint';

/** Size of the plain laser texture, px. */
export const LASER_TEXTURE = { width: 12, height: 32 } as const;
/** Size of the Double Laser texture, px; it is longer to show its extra power. */
export const LONG_LASER_TEXTURE = { width: 16, height: 56 } as const;
/** Size of the alien shot texture, px. */
export const ALIEN_SHOT_TEXTURE = { width: 12, height: 28 } as const;
/** Edge of the square arrow touch button texture, px. */
export const ARROW_BUTTON_TEXTURE = 104;
/** Edge of the round fire touch button texture, px. */
export const FIRE_BUTTON_TEXTURE = 152;

/**
 * Draws a glowing beam: a translucent coloured halo around a bright core.
 *
 * @param ctx - Drawing context.
 * @param width - Texture width, px.
 * @param height - Texture height, px.
 * @param halo - Colour of the outer glow.
 * @param body - Colour of the beam's body.
 * @param core - Colour of the hot core.
 */
function drawBeam(ctx: Ctx, width: number, height: number, halo: string, body: string, core: string): void {
  roundedRect(ctx, 1, 1, width - 2, height - 2, (width - 2) / 2);
  ctx.fillStyle = halo;
  ctx.fill();
  roundedRect(ctx, width * 0.28, 3, width * 0.44, height - 6, width * 0.22);
  ctx.fillStyle = body;
  ctx.fill();
  roundedRect(ctx, width * 0.4, 5, width * 0.2, height - 10, width * 0.1);
  ctx.fillStyle = core;
  ctx.fill();
}

/**
 * Draws a touch button with an arrow pointing right; the left button is the same texture mirrored.
 *
 * @param ctx - Drawing context.
 */
function drawArrowButton(ctx: Ctx): void {
  const s = ARROW_BUTTON_TEXTURE;
  roundedRect(ctx, 5, 5, s - 10, s - 10, 24);
  const fill = ctx.createLinearGradient(0, 0, 0, s);
  fill.addColorStop(0, 'rgba(40, 60, 140, 0.72)');
  fill.addColorStop(1, 'rgba(10, 16, 50, 0.72)');
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(150, 220, 255, 0.85)';
  ctx.stroke();
  // Arrow: a shaft and a head.
  ctx.beginPath();
  ctx.moveTo(s * 0.28, s * 0.5);
  ctx.lineTo(s * 0.56, s * 0.5);
  ctx.lineWidth = 12;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(s * 0.5, s * 0.27);
  ctx.lineTo(s * 0.76, s * 0.5);
  ctx.lineTo(s * 0.5, s * 0.73);
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
}

/**
 * Draws the round fire button: a red glowing disc with a crosshair and the word FIRE.
 *
 * @param ctx - Drawing context.
 */
function drawFireButton(ctx: Ctx): void {
  const c = FIRE_BUTTON_TEXTURE / 2;
  const disc = ctx.createRadialGradient(c - 18, c - 22, 8, c, c, c - 6);
  disc.addColorStop(0, 'rgba(255, 140, 120, 0.85)');
  disc.addColorStop(0.6, 'rgba(225, 40, 70, 0.78)');
  disc.addColorStop(1, 'rgba(110, 10, 40, 0.8)');
  fillCircle(ctx, c, c, c - 6, disc);
  ctx.beginPath();
  ctx.arc(c, c, c - 6, 0, Math.PI * 2);
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(255, 220, 220, 0.9)';
  ctx.stroke();
  // Crosshair.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(c, c - 12, 22, 0, Math.PI * 2);
  ctx.moveTo(c, c - 42);
  ctx.lineTo(c, c - 28);
  ctx.moveTo(c, c + 4);
  ctx.lineTo(c, c + 18);
  ctx.moveTo(c - 30, c - 12);
  ctx.lineTo(c - 16, c - 12);
  ctx.moveTo(c + 16, c - 12);
  ctx.lineTo(c + 30, c - 12);
  ctx.stroke();
  fillCircle(ctx, c, c - 12, 5, '#ffffff');
  ctx.font = '30px "Lilita One", "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 6;
  ctx.strokeStyle = hex(COLOR.ink);
  ctx.strokeText('FIRE', c, c + 38);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('FIRE', c, c + 38);
}

/**
 * Draws the status bar's background: a dark glassy strip with a glowing cyan line along its bottom edge.
 *
 * @param ctx - Drawing context.
 * @param width - Bar width, px.
 * @param height - Bar height, px.
 */
function drawHudBar(ctx: Ctx, width: number, height: number): void {
  const fill = ctx.createLinearGradient(0, 0, 0, height);
  fill.addColorStop(0, 'rgba(14, 20, 58, 0.94)');
  fill.addColorStop(1, 'rgba(6, 9, 30, 0.9)');
  ctx.fillStyle = fill;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.fillRect(0, 0, width, height / 2);
  const line = ctx.createLinearGradient(0, 0, width, 0);
  line.addColorStop(0, 'rgba(92, 225, 255, 0.1)');
  line.addColorStop(0.5, 'rgba(92, 225, 255, 0.95)');
  line.addColorStop(1, 'rgba(255, 79, 216, 0.3)');
  ctx.fillStyle = line;
  ctx.fillRect(0, height - 3, width, 3);
}

/**
 * Draws an infinity sign: a cream band with a dark outline, matching the status bar's text.
 *
 * @param ctx - Drawing context (a 60 x 36 px texture).
 */
function drawInfinity(ctx: Ctx): void {
  const cx = 30;
  const cy = 17;
  ctx.beginPath();
  for (let i = 0; i <= 64; i++) {
    const t = (i / 64) * Math.PI * 2;
    const d = 1 + Math.sin(t) ** 2;
    const x = cx + (22 * Math.cos(t)) / d;
    const y = cy + (32 * Math.sin(t) * Math.cos(t)) / d;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.lineWidth = 10;
  ctx.strokeStyle = hex(COLOR.ink);
  ctx.stroke();
  ctx.lineWidth = 5;
  ctx.strokeStyle = hex(COLOR.cream);
  ctx.stroke();
}

/**
 * Bakes the interface and effect textures.
 *
 * @param scene - Scene used to create the textures (the boot scene).
 */
export function generateUiTextures(scene: Phaser.Scene): void {
  paint(scene, TextureKey.Laser, LASER_TEXTURE.width, LASER_TEXTURE.height, (ctx) =>
    drawBeam(ctx, LASER_TEXTURE.width, LASER_TEXTURE.height, 'rgba(92, 225, 255, 0.45)', '#7cf0ff', '#ffffff'),
  );
  paint(scene, TextureKey.LongLaser, LONG_LASER_TEXTURE.width, LONG_LASER_TEXTURE.height, (ctx) =>
    drawBeam(ctx, LONG_LASER_TEXTURE.width, LONG_LASER_TEXTURE.height, 'rgba(255, 106, 61, 0.5)', '#ffb36b', '#fffbe8'),
  );
  paint(scene, TextureKey.AlienShot, ALIEN_SHOT_TEXTURE.width, ALIEN_SHOT_TEXTURE.height, (ctx) =>
    drawBeam(ctx, ALIEN_SHOT_TEXTURE.width, ALIEN_SHOT_TEXTURE.height, 'rgba(255, 50, 70, 0.5)', '#ff5a6e', '#ffe6e6'),
  );
  // Particles: a dot, a soft glow and a thin ring, all white so they can be tinted.
  paint(scene, TextureKey.Spark, 8, 8, (ctx) => fillCircle(ctx, 4, 4, 4, '#ffffff'));
  paint(scene, TextureKey.Glow, 64, 64, (ctx) => {
    const glow = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    glow.addColorStop(0, 'rgba(255, 255, 255, 1)');
    glow.addColorStop(0.35, 'rgba(255, 255, 255, 0.55)');
    glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
    fillCircle(ctx, 32, 32, 32, glow);
  });
  paint(scene, TextureKey.Ring, 64, 64, (ctx) => {
    ctx.beginPath();
    ctx.arc(32, 32, 28, 0, Math.PI * 2);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
  });
  // A star: a bright dot with a faint four-point twinkle.
  paint(scene, TextureKey.Star, 16, 16, (ctx) => {
    const glow = ctx.createRadialGradient(8, 8, 0, 8, 8, 8);
    glow.addColorStop(0, 'rgba(255, 255, 255, 1)');
    glow.addColorStop(0.3, 'rgba(255, 255, 255, 0.6)');
    glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
    fillCircle(ctx, 8, 8, 8, glow);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.fillRect(7.4, 0, 1.2, 16);
    ctx.fillRect(0, 7.4, 16, 1.2);
  });
  paint(scene, TextureKey.ArrowButton, ARROW_BUTTON_TEXTURE, ARROW_BUTTON_TEXTURE, drawArrowButton);
  paint(scene, TextureKey.FireButton, FIRE_BUTTON_TEXTURE, FIRE_BUTTON_TEXTURE, drawFireButton);
  paint(scene, TextureKey.Infinity, 60, 36, drawInfinity);
  // One status bar per orientation, as wide as the screen.
  for (const orientation of ['landscape', 'portrait'] as const) {
    const { width, hudHeight } = playLayout(orientation, false);
    paint(scene, hudBarKey(orientation), width, hudHeight, (ctx) => drawHudBar(ctx, width, hudHeight));
  }
}
