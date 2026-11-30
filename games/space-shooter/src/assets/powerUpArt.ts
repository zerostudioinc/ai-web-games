/**
 * Power-up capsules, drawn in code: a glossy orb in the power-up's colour with a white icon of what it does, ringed by its
 * rarity (silver for common, blue for rare, gold with sparkles for very rare), so each one is easy to recognise as it falls.
 */
import type Phaser from 'phaser';
import { POWER_UP_COLORS, powerUpKey } from '../config';
import { COLOR, hex, mix, rgba, shade } from '../style';
import { POWER_UPS, POWER_UP_IDS, type PowerUpId, type Rarity } from '../systems/powerUps';
import { fillCircle, paint, polygon, roundedRect, type Ctx } from './paint';

/** Width and height of a capsule texture, px. */
export const POWER_UP_TEXTURE = 52;

const C = POWER_UP_TEXTURE / 2; // centre of the texture, px
const INK = hex(COLOR.ink);
/** Colour of each rarity's ring. */
const RARITY_RING: Record<Rarity, string> = { common: 'rgba(235, 242, 255, 0.95)', rare: '#5ad1ff', veryRare: '#ffd54f' };

/**
 * Strokes the current path twice, dark and wide then white and narrow, so the icon reads on any capsule colour.
 *
 * @param ctx - Drawing context.
 * @param width - Width of the white line, px.
 */
function iconStroke(ctx: Ctx, width = 3): void {
  ctx.lineWidth = width + 2.5;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.lineWidth = width;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
}

/**
 * Fills the current path white with a dark outline.
 *
 * @param ctx - Drawing context.
 */
function iconFill(ctx: Ctx): void {
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
}

/**
 * Three beams fanning out from one point, each with an arrowhead: the 3-Split Laser.
 *
 * @param ctx - Drawing context.
 */
function drawSplitIcon(ctx: Ctx): void {
  const baseY = C + 10;
  for (const angle of [-0.5, 0, 0.5]) {
    const tipX = C + Math.sin(angle) * 17;
    const tipY = baseY - Math.cos(angle) * 19;
    ctx.beginPath();
    ctx.moveTo(C, baseY);
    ctx.lineTo(tipX, tipY);
    iconStroke(ctx, 2.6);
  }
  for (const angle of [-0.5, 0, 0.5]) {
    const tipX = C + Math.sin(angle) * 19;
    const tipY = baseY - Math.cos(angle) * 21;
    const back = 6;
    polygon(ctx, [
      [tipX, tipY],
      [tipX - Math.cos(angle) * 3.5 - Math.sin(angle) * back, tipY + Math.cos(angle) * back - Math.sin(angle) * 3.5],
      [tipX + Math.cos(angle) * 3.5 - Math.sin(angle) * back, tipY + Math.cos(angle) * back + Math.sin(angle) * 3.5],
    ]);
    iconFill(ctx);
  }
}

/**
 * An hourglass with its sand running low: Slow Down.
 *
 * @param ctx - Drawing context.
 */
function drawSlowIcon(ctx: Ctx): void {
  polygon(ctx, [
    [C - 9, C - 12],
    [C + 9, C - 12],
    [C + 1.5, C],
    [C + 9, C + 12],
    [C - 9, C + 12],
    [C - 1.5, C],
  ]);
  iconFill(ctx);
  // The sand: a little left in the top bulb, a heap in the bottom one.
  polygon(ctx, [
    [C - 4, C - 5],
    [C + 4, C - 5],
    [C, C - 1],
  ]);
  ctx.fillStyle = '#d99a00';
  ctx.fill();
  polygon(ctx, [
    [C - 7, C + 11],
    [C + 7, C + 11],
    [C, C + 4],
  ]);
  ctx.fill();
  // Caps on both ends.
  for (const y of [C - 14, C + 12]) {
    roundedRect(ctx, C - 12, y, 24, 3.5, 1.5);
    iconFill(ctx);
  }
}

/**
 * Two long laser beams side by side with a "2": Double Laser.
 *
 * @param ctx - Drawing context.
 */
function drawDoubleIcon(ctx: Ctx): void {
  for (const dx of [-6, 2]) {
    roundedRect(ctx, C + dx - 2.5, C - 15, 5, 30, 2.5);
    iconFill(ctx);
  }
  ctx.font = '900 15px "Lilita One", "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 4;
  ctx.strokeStyle = INK;
  ctx.strokeText('2', C + 11, C + 7);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('2', C + 11, C + 7);
}

/**
 * A six-armed snowflake: Freeze.
 *
 * @param ctx - Drawing context.
 */
function drawFreezeIcon(ctx: Ctx): void {
  for (let arm = 0; arm < 3; arm++) {
    const angle = (arm * Math.PI) / 3 + Math.PI / 2;
    const dx = Math.cos(angle) * 15;
    const dy = Math.sin(angle) * 15;
    ctx.beginPath();
    ctx.moveTo(C - dx, C - dy);
    ctx.lineTo(C + dx, C + dy);
    iconStroke(ctx, 2.6);
  }
  // A little V near the end of every arm.
  for (let arm = 0; arm < 6; arm++) {
    const angle = (arm * Math.PI) / 3 + Math.PI / 2;
    const px = C + Math.cos(angle) * 9;
    const py = C + Math.sin(angle) * 9;
    ctx.beginPath();
    ctx.moveTo(px + Math.cos(angle + 0.9) * 5, py + Math.sin(angle + 0.9) * 5);
    ctx.lineTo(px, py);
    ctx.lineTo(px + Math.cos(angle - 0.9) * 5, py + Math.sin(angle - 0.9) * 5);
    iconStroke(ctx, 2);
  }
}

/**
 * A shield with a plus sign: Fortify, which repairs the walls.
 *
 * @param ctx - Drawing context.
 */
function drawFortifyIcon(ctx: Ctx): void {
  ctx.beginPath();
  ctx.moveTo(C, C - 15);
  ctx.quadraticCurveTo(C + 8, C - 11, C + 13, C - 11);
  ctx.quadraticCurveTo(C + 13, C + 6, C, C + 15);
  ctx.quadraticCurveTo(C - 13, C + 6, C - 13, C - 11);
  ctx.quadraticCurveTo(C - 8, C - 11, C, C - 15);
  ctx.closePath();
  iconFill(ctx);
  ctx.fillStyle = '#2e9e44';
  ctx.fillRect(C - 2.2, C - 8, 4.4, 15);
  ctx.fillRect(C - 7.5, C - 2.7, 15, 4.4);
}

/**
 * A rocket flying up and to the right with a flame behind it: Guided Rockets.
 *
 * @param ctx - Drawing context.
 */
function drawRocketIcon(ctx: Ctx): void {
  ctx.save();
  ctx.translate(C, C);
  ctx.rotate(Math.PI / 4);
  // Flame.
  ctx.beginPath();
  ctx.moveTo(-3.5, 9);
  ctx.quadraticCurveTo(0, 20, 3.5, 9);
  ctx.closePath();
  ctx.fillStyle = '#ffe14d';
  ctx.fill();
  // Fins, body and window.
  polygon(ctx, [
    [-4.5, 2],
    [-9, 10],
    [-3, 9],
  ]);
  iconFill(ctx);
  polygon(ctx, [
    [4.5, 2],
    [9, 10],
    [3, 9],
  ]);
  iconFill(ctx);
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.quadraticCurveTo(7, -8, 5, 10);
  ctx.lineTo(-5, 10);
  ctx.quadraticCurveTo(-7, -8, 0, -16);
  ctx.closePath();
  iconFill(ctx);
  fillCircle(ctx, 0, -4, 3, '#ff7a1a');
  ctx.restore();
}

/** The icon painter of each power-up. */
const ICONS: Record<PowerUpId, (ctx: Ctx) => void> = {
  split: drawSplitIcon,
  slow: drawSlowIcon,
  double: drawDoubleIcon,
  freeze: drawFreezeIcon,
  fortify: drawFortifyIcon,
  rocket: drawRocketIcon,
};

/**
 * Draws one capsule: a glow in the power-up's colour, the glossy orb, its rarity ring and its icon.
 *
 * @param ctx - Drawing context.
 * @param id - The power-up.
 */
function drawCapsule(ctx: Ctx, id: PowerUpId): void {
  const color = POWER_UP_COLORS[id];
  const rarity = POWER_UPS[id].rarity;
  // Soft glow behind the orb.
  const glow = ctx.createRadialGradient(C, C, 14, C, C, C);
  glow.addColorStop(0, rgba(color, 0.55));
  glow.addColorStop(1, rgba(color, 0));
  fillCircle(ctx, C, C, C, glow);
  // The orb, lit from the upper left.
  const orb = ctx.createRadialGradient(C - 6, C - 7, 2, C, C, 20);
  orb.addColorStop(0, hex(mix(color, 0xffffff, 0.55)));
  orb.addColorStop(0.55, hex(color));
  orb.addColorStop(1, hex(shade(color, 0.45)));
  fillCircle(ctx, C, C, 19, orb);
  // Rarity ring with a dark outline either side.
  ctx.beginPath();
  ctx.arc(C, C, 20.5, 0, Math.PI * 2);
  ctx.lineWidth = 6;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.strokeStyle = RARITY_RING[rarity];
  ctx.stroke();
  ICONS[id](ctx);
  // Gloss over the top of the orb.
  ctx.beginPath();
  ctx.ellipse(C - 5, C - 11, 9, 4, -0.4, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
  ctx.fill();
  // Very rare power-ups sparkle.
  if (rarity === 'veryRare') {
    for (const [x, y, size] of [
      [C + 17, C - 17, 4],
      [C - 18, C + 15, 3],
    ]) {
      ctx.beginPath();
      ctx.moveTo(x, y - size);
      ctx.lineTo(x + size * 0.3, y - size * 0.3);
      ctx.lineTo(x + size, y);
      ctx.lineTo(x + size * 0.3, y + size * 0.3);
      ctx.lineTo(x, y + size);
      ctx.lineTo(x - size * 0.3, y + size * 0.3);
      ctx.lineTo(x - size, y);
      ctx.lineTo(x - size * 0.3, y - size * 0.3);
      ctx.closePath();
      ctx.fillStyle = '#fff8d0';
      ctx.fill();
    }
  }
}

/**
 * Bakes the capsule of every power-up.
 *
 * @param scene - Scene used to create the textures (the boot scene).
 */
export function generatePowerUpTextures(scene: Phaser.Scene): void {
  for (const id of POWER_UP_IDS) paint(scene, powerUpKey(id), POWER_UP_TEXTURE, POWER_UP_TEXTURE, (ctx) => drawCapsule(ctx, id));
}
