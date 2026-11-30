/**
 * The aliens, drawn in code. A basic alien is a green, big-eyed critter on wriggling tentacles. A special alien is a larger,
 * purple, gold-armoured cyclops with horns, so the two are easy to tell apart; once it has been shot it shows its damage
 * (cracked armour, a broken horn, a drooping eye and sparks) until a second shot finishes it. Each has two poses for its
 * wiggle. Also the block of ice laid over aliens while Freeze holds them.
 */
import type Phaser from 'phaser';
import { TextureKey, alienKey } from '../config';
import { COLOR, hex } from '../style';
import { fillCircle, litGradient, paint, polygon, roundedRect, type Ctx } from './paint';

/** Size of a basic alien's texture, px. */
export const BASIC_ALIEN_TEXTURE = { width: 56, height: 46 } as const;
/** Size of a special alien's texture, px. */
export const SPECIAL_ALIEN_TEXTURE = { width: 62, height: 52 } as const;
/** Size of the ice block texture, px. */
export const ICE_TEXTURE = { width: 64, height: 54 } as const;

const INK = hex(COLOR.ink);

/**
 * Strokes the current path with the dark outline every alien part shares.
 *
 * @param ctx - Drawing context.
 * @param width - Line width, px.
 */
function outline(ctx: Ctx, width = 2): void {
  ctx.lineWidth = width;
  ctx.strokeStyle = INK;
  ctx.stroke();
}

/**
 * Draws a basic alien: a green dome with two angry eyes and glowing antennae, on four tentacles.
 *
 * @param ctx - Drawing context.
 * @param frame - 0 with the tentacles spread out, 1 with them tucked in; alternating them makes it wiggle.
 */
function drawBasicAlien(ctx: Ctx, frame: number): void {
  const cx = BASIC_ALIEN_TEXTURE.width / 2;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const spread = frame === 0 ? 1 : -0.4; // how far the tentacle tips reach outward

  // Antennae with glowing tips; they sway between the poses.
  for (const side of [-1, 1]) {
    const tipX = cx + side * (13 + (frame === 0 ? 2 : -1));
    ctx.beginPath();
    ctx.moveTo(cx + side * 7, 10);
    ctx.quadraticCurveTo(cx + side * 10, 3, tipX, 3);
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#7ed957';
    ctx.stroke();
    fillCircle(ctx, tipX, 3, 3.4, INK);
    fillCircle(ctx, tipX, 3, 2.3, '#fff176');
  }

  // Four tentacles under the dome.
  for (const [baseX, side] of [
    [cx - 12, -1],
    [cx - 4, -0.4],
    [cx + 4, 0.4],
    [cx + 12, 1],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(baseX, 28);
    ctx.quadraticCurveTo(baseX + side * 4 * spread, 36, baseX + side * 7 * spread, 42);
    ctx.lineWidth = 6.5;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#3fae45';
    ctx.stroke();
  }

  // The dome: a rounded head flattening into a skirt.
  ctx.beginPath();
  ctx.moveTo(cx - 19, 27);
  ctx.bezierCurveTo(cx - 21, 4, cx + 21, 4, cx + 19, 27);
  ctx.quadraticCurveTo(cx + 12, 33, cx, 31);
  ctx.quadraticCurveTo(cx - 12, 33, cx - 19, 27);
  ctx.closePath();
  ctx.fillStyle = litGradient(ctx, cx, 19, 20, ['#d4ff9a', '#6ee05a', '#2f9d3c', '#1b5e2a']);
  ctx.fill();
  outline(ctx, 2.5);
  // Spots on the dome.
  fillCircle(ctx, cx - 11, 14, 2, 'rgba(27, 94, 42, 0.55)');
  fillCircle(ctx, cx + 12, 12, 1.6, 'rgba(27, 94, 42, 0.55)');

  // Eyes looking down at the ship, under angry brows.
  for (const side of [-1, 1]) {
    const ex = cx + side * 7;
    ctx.beginPath();
    ctx.ellipse(ex, 19, 5, 6, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    outline(ctx, 1.8);
    fillCircle(ctx, ex + side * -0.5, 21, 2.8, INK);
    fillCircle(ctx, ex - 1, 19.6, 1, '#ffffff');
    ctx.beginPath();
    ctx.moveTo(ex - side * 5, 11);
    ctx.lineTo(ex + side * 4, 13.5);
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }
  // A small fanged grin.
  ctx.beginPath();
  ctx.moveTo(cx - 4, 27);
  ctx.quadraticCurveTo(cx, 29, cx + 4, 27);
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = INK;
  ctx.stroke();
  polygon(ctx, [
    [cx - 2.5, 27.6],
    [cx - 1.5, 30],
    [cx - 0.5, 27.9],
  ]);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
}

/**
 * Draws a special alien: a purple cyclops in a gold helmet with horns and claws, wrapped in a magenta glow.
 *
 * @param ctx - Drawing context.
 * @param frame - 0 with the claws open, 1 with them closed.
 * @param damaged - True once it has been shot: duller colours, cracked armour, a broken horn, a drooping eye, sparks and smoke.
 */
function drawSpecialAlien(ctx: Ctx, frame: number, damaged: boolean): void {
  const cx = SPECIAL_ALIEN_TEXTURE.width / 2;
  const cy = 28;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const gold = damaged ? ['#e3c77a', '#a8823a', '#5e4416'] : ['#fff3a8', '#ffcc33', '#b8741a'];

  // Claws at each side, open or closed.
  for (const side of [-1, 1]) {
    const open = frame === 0 ? 1 : 0.35;
    const baseX = cx + side * 15;
    ctx.beginPath();
    ctx.moveTo(baseX, cy + 4);
    ctx.quadraticCurveTo(baseX + side * 11, cy + 2, baseX + side * (9 + 5 * open), cy + 14 + 4 * (1 - open));
    ctx.quadraticCurveTo(baseX + side * 6, cy + 10, baseX + side * 2, cy + 12);
    ctx.closePath();
    ctx.fillStyle = damaged ? '#7b3f96' : '#b04ee0';
    ctx.fill();
    outline(ctx, 2);
  }

  // Horns: two golden hooks; one is snapped off once the alien is damaged.
  for (const side of [-1, 1]) {
    const broken = damaged && side === 1;
    ctx.beginPath();
    ctx.moveTo(cx + side * 8, cy - 12);
    if (broken) {
      ctx.quadraticCurveTo(cx + side * 13, cy - 17, cx + side * 15, cy - 19);
      ctx.lineTo(cx + side * 17, cy - 16);
      ctx.lineTo(cx + side * 15.5, cy - 14.5);
      ctx.lineTo(cx + side * 17, cy - 12);
    } else {
      ctx.quadraticCurveTo(cx + side * 16, cy - 18, cx + side * 21, cy - 26);
      ctx.quadraticCurveTo(cx + side * 19, cy - 15, cx + side * 15, cy - 9);
    }
    ctx.closePath();
    const horn = ctx.createLinearGradient(cx, cy - 26, cx, cy - 8);
    horn.addColorStop(0, gold[0]);
    horn.addColorStop(1, gold[2]);
    ctx.fillStyle = horn;
    ctx.fill();
    outline(ctx, 2);
  }

  // The body, glowing magenta while it is undamaged.
  ctx.save();
  if (!damaged) {
    ctx.shadowColor = 'rgba(255, 79, 216, 0.9)';
    ctx.shadowBlur = 8;
  }
  ctx.beginPath();
  ctx.arc(cx, cy, 17, 0, Math.PI * 2);
  ctx.fillStyle = litGradient(ctx, cx, cy, 17, damaged ? ['#c39ad6', '#7d3f9e', '#3f1656', '#1f0a2c'] : ['#ffc2ff', '#d66bff', '#8a24c4', '#3c0a5e']);
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(cx, cy, 17, 0, Math.PI * 2);
  outline(ctx, 2.5);

  // Gold helmet band across the brow, with rivets.
  ctx.beginPath();
  ctx.arc(cx, cy, 17, Math.PI * 1.12, Math.PI * 1.88);
  ctx.arc(cx, cy + 3, 12, Math.PI * 1.85, Math.PI * 1.15, true);
  ctx.closePath();
  const band = ctx.createLinearGradient(cx, cy - 17, cx, cy - 6);
  band.addColorStop(0, gold[0]);
  band.addColorStop(0.6, gold[1]);
  band.addColorStop(1, gold[2]);
  ctx.fillStyle = band;
  ctx.fill();
  outline(ctx, 2);
  for (const dx of [-9, 0, 9]) fillCircle(ctx, cx + dx, cy - 12 + Math.abs(dx) * 0.25, 1.4, damaged ? '#5e4416' : '#fff8d0');

  // The single big eye; damaged, its lid droops half shut.
  const eyeY = cy + 3;
  fillCircle(ctx, cx, eyeY, 8.5, '#ffffff');
  ctx.beginPath();
  ctx.arc(cx, eyeY, 8.5, 0, Math.PI * 2);
  outline(ctx, 1.8);
  const iris = ctx.createRadialGradient(cx - 1, eyeY - 1, 0.5, cx, eyeY, 5.5);
  iris.addColorStop(0, damaged ? '#ff8a65' : '#ffe082');
  iris.addColorStop(0.5, damaged ? '#c62828' : '#ff3b3b');
  iris.addColorStop(1, '#5c0000');
  fillCircle(ctx, cx, eyeY + 0.5, 5.5, iris);
  roundedRect(ctx, cx - 1.2, eyeY - 4, 2.4, 9, 1.2);
  ctx.fillStyle = INK;
  ctx.fill();
  fillCircle(ctx, cx - 2.5, eyeY - 2.5, 1.4, '#ffffff');
  if (damaged) {
    ctx.beginPath();
    ctx.arc(cx, eyeY, 8.6, Math.PI * 1.05, Math.PI * 1.95);
    ctx.quadraticCurveTo(cx, eyeY + 1, cx - 8.6 * Math.cos(Math.PI * 0.05), eyeY - 8.6 * Math.sin(Math.PI * 0.05));
    ctx.closePath();
    ctx.fillStyle = '#5a2a75';
    ctx.fill();
    outline(ctx, 1.8);
  }

  // Fangs.
  for (const dx of [-4, 4]) {
    polygon(ctx, [
      [cx + dx - 2.2, cy + 14.5],
      [cx + dx, cy + 19],
      [cx + dx + 2.2, cy + 14.5],
    ]);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    outline(ctx, 1.4);
  }

  if (!damaged) return;
  // Cracks across the body and helmet.
  ctx.strokeStyle = '#120318';
  ctx.lineWidth = 1.8;
  for (const crack of [
    [
      [cx - 15, cy - 3],
      [cx - 10, cy - 1],
      [cx - 11, cy + 4],
      [cx - 6, cy + 7],
    ],
    [
      [cx + 6, cy - 16],
      [cx + 8, cy - 11],
      [cx + 12, cy - 9],
      [cx + 11, cy - 4],
    ],
    [
      [cx + 9, cy + 13],
      [cx + 12, cy + 9],
      [cx + 16, cy + 8],
    ],
  ]) {
    ctx.beginPath();
    crack.forEach(([x, y], index) => (index === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.stroke();
  }
  // A puff of smoke and a few sparks from the broken horn.
  fillCircle(ctx, cx + 20, cy - 21, 4.5, 'rgba(90, 90, 110, 0.55)');
  fillCircle(ctx, cx + 24, cy - 25, 3.2, 'rgba(120, 120, 140, 0.45)');
  fillCircle(ctx, cx + 16, cy - 18, 1.8, '#ffd54f');
  fillCircle(ctx, cx + 19, cy - 15, 1.3, '#ff8a3d');
  fillCircle(ctx, cx - 14, cy + 2, 1.3, '#ffd54f');
}

/**
 * Draws the translucent ice block laid over a frozen alien: a pale blue slab with bright edges, facets and frost.
 *
 * @param ctx - Drawing context.
 */
function drawIceBlock(ctx: Ctx): void {
  const { width, height } = ICE_TEXTURE;
  roundedRect(ctx, 3, 3, width - 6, height - 6, 9);
  const body = ctx.createLinearGradient(0, 0, width, height);
  body.addColorStop(0, 'rgba(225, 250, 255, 0.72)');
  body.addColorStop(0.5, 'rgba(150, 225, 255, 0.5)');
  body.addColorStop(1, 'rgba(90, 180, 245, 0.6)');
  ctx.fillStyle = body;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgba(240, 253, 255, 0.95)';
  ctx.stroke();
  // Facets and glints.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  polygon(ctx, [
    [8, 8],
    [26, 8],
    [10, 24],
  ]);
  ctx.fill();
  polygon(ctx, [
    [width - 8, height - 8],
    [width - 24, height - 8],
    [width - 8, height - 22],
  ]);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(14, height - 14);
  ctx.lineTo(width - 26, 12);
  ctx.moveTo(24, height - 10);
  ctx.lineTo(width - 16, 18);
  ctx.stroke();
  // Frost specks along the edges.
  for (const [x, y] of [
    [6, 18],
    [9, 36],
    [width - 7, 14],
    [width - 10, 30],
    [30, 5],
    [44, height - 5],
  ]) {
    fillCircle(ctx, x, y, 1.5, 'rgba(255, 255, 255, 0.95)');
  }
}

/**
 * Bakes both poses of both kinds of alien, the damaged special alien and the ice block.
 *
 * @param scene - Scene used to create the textures (the boot scene).
 */
export function generateAlienTextures(scene: Phaser.Scene): void {
  for (const frame of [0, 1]) {
    paint(scene, alienKey('basic', frame), BASIC_ALIEN_TEXTURE.width, BASIC_ALIEN_TEXTURE.height, (ctx) => drawBasicAlien(ctx, frame));
    paint(scene, alienKey('special', frame), SPECIAL_ALIEN_TEXTURE.width, SPECIAL_ALIEN_TEXTURE.height, (ctx) => drawSpecialAlien(ctx, frame, false));
    paint(scene, alienKey('special', frame, true), SPECIAL_ALIEN_TEXTURE.width, SPECIAL_ALIEN_TEXTURE.height, (ctx) => drawSpecialAlien(ctx, frame, true));
  }
  paint(scene, TextureKey.IceBlock, ICE_TEXTURE.width, ICE_TEXTURE.height, drawIceBlock);
}
