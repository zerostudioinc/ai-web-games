/**
 * The player's spacecraft, drawn in code: a white fighter with blue swept wings, a glass cockpit and twin engines. It has three
 * roll poses for its movement animation (banking left, level, banking right) and a flickering engine flame drawn separately.
 * Also the small ship of the lives counter and the guided rocket.
 */
import type Phaser from 'phaser';
import { FLAME_FRAMES, TextureKey, flameKey, shipKey, type Bank } from '../config';
import { COLOR, hex } from '../style';
import { fillCircle, paint, polygon, roundedRect, type Ctx } from './paint';

/** Width and height of one ship texture, px; the ship faces up with its centre in the middle. */
export const SHIP_FRAME = 76;
/** Size of one engine-flame texture, px; it hangs under the ship's tail. */
export const FLAME_SIZE = { width: 26, height: 34 } as const;
/** Distance from the ship's centre down to the top of its flame, px. */
export const FLAME_OFFSET = 26;
/** Size of the rocket texture, px; it points up. */
export const ROCKET_TEXTURE = { width: 18, height: 38 } as const;

const MID = SHIP_FRAME / 2; // centre line of the ship texture, px
const INK = hex(COLOR.ink);

/**
 * Draws the ship, facing up, in a 76 x 76 px box.
 *
 * @param ctx - Drawing context.
 * @param bank - Roll pose: -1 banking left, 0 level, 1 banking right. The wing on the side it rolls toward dips away and
 *   looks shorter and darker; the other wing catches the light.
 */
function drawShip(ctx: Ctx, bank: Bank): void {
  /**
   * Maps an x of the level ship to the banked ship: the dipping side is squeezed toward the centre line.
   *
   * @param x - X on the level ship, px.
   * @returns X on the banked ship, px.
   */
  const bx = (x: number): number => {
    const side = Math.sign(x - MID); // -1 left of the centre line, 1 right of it
    const dipping = bank !== 0 && side === bank;
    const scale = bank === 0 ? 1 : dipping ? 0.68 : 0.96;
    return MID + (x - MID) * scale - bank * 1.5;
  };
  /**
   * Maps a list of level-ship corners to the banked ship.
   *
   * @param points - Corners as [x, y], px.
   * @returns The mapped corners.
   */
  const map = (points: readonly (readonly [number, number])[]): [number, number][] => points.map(([x, y]) => [bx(x), y]);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Wings first, so the fuselage overlaps their roots. The dipping wing is shaded darker.
  for (const side of [-1, 1] as const) {
    /**
     * Mirrors an x offset onto this side of the ship.
     *
     * @param dx - Distance from the centre line, px.
     * @returns The x on this side, px.
     */
    const sx = (dx: number): number => MID + side * dx;
    const dipping = bank !== 0 && side === bank;
    const wing = ctx.createLinearGradient(MID, 30, sx(32), 60);
    wing.addColorStop(0, dipping ? '#2a58b8' : '#5b95ff');
    wing.addColorStop(1, dipping ? '#0f2357' : '#1b3e94');
    polygon(
      ctx,
      map([
        [sx(8), 28],
        [sx(32), 50],
        [sx(33), 58],
        [sx(22), 60],
        [sx(8), 55],
      ]),
    );
    ctx.fillStyle = wing;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = INK;
    ctx.stroke();
    // A red stripe along the wing's leading edge.
    ctx.strokeStyle = '#ff4d6d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(bx(sx(12)), 36);
    ctx.lineTo(bx(sx(28)), 50);
    ctx.stroke();
    // Wing-tip cannon pod.
    roundedRect(ctx, bx(sx(31)) - 3, 40, 6, 18, 3);
    ctx.fillStyle = dipping ? '#8796b3' : '#d9e3f5';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    fillCircle(ctx, bx(sx(31)), 40, 2.2, '#ff4d6d');
    // Small tail fin.
    polygon(
      ctx,
      map([
        [sx(6), 50],
        [sx(14), 64],
        [sx(6), 62],
      ]),
    );
    ctx.fillStyle = dipping ? '#9aa8c4' : '#e6eefb';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Twin engine nozzles under the tail.
  for (const dx of [-4, 4]) {
    roundedRect(ctx, bx(MID + dx) - 3, 60, 6, 8, 2);
    ctx.fillStyle = '#3a4566';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }

  // Fuselage: a pointed nose curving out to a broad body and a squared-off tail.
  ctx.beginPath();
  ctx.moveTo(bx(MID), 4);
  ctx.quadraticCurveTo(bx(MID + 10), 16, bx(MID + 10), 36);
  ctx.lineTo(bx(MID + 9), 58);
  ctx.lineTo(bx(MID + 4), 63);
  ctx.lineTo(bx(MID - 4), 63);
  ctx.lineTo(bx(MID - 9), 58);
  ctx.lineTo(bx(MID - 10), 36);
  ctx.quadraticCurveTo(bx(MID - 10), 16, bx(MID), 4);
  ctx.closePath();
  const hull = ctx.createLinearGradient(bx(MID - 10), 4, bx(MID + 10), 64);
  hull.addColorStop(0, '#ffffff');
  hull.addColorStop(0.55, '#dbe5f6');
  hull.addColorStop(1, '#8ea2c6');
  ctx.fillStyle = hull;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = INK;
  ctx.stroke();

  // Racing stripe down the spine.
  ctx.strokeStyle = '#ff4d6d';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(bx(MID), 38);
  ctx.lineTo(bx(MID), 57);
  ctx.stroke();

  // Glass cockpit with a glint.
  const cockpitX = bx(MID) + bank * 0.8;
  const glass = ctx.createLinearGradient(cockpitX, 13, cockpitX, 34);
  glass.addColorStop(0, '#a6f4ff');
  glass.addColorStop(0.5, '#2bb3e6');
  glass.addColorStop(1, '#0b3a7a');
  ctx.beginPath();
  ctx.ellipse(cockpitX, 24, bank === 0 ? 5.5 : 4.6, 10, 0, 0, Math.PI * 2);
  ctx.fillStyle = glass;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(cockpitX - 1.8, 20, 1.6, 4, -0.2, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.fill();
}

/**
 * Draws one frame of the twin engine flames: an orange glow around a yellow flame with a white-hot core, one under each nozzle.
 *
 * @param ctx - Drawing context.
 * @param frame - 0-based frame; each has its own flame length, so looping the frames makes the flame flicker.
 */
function drawFlame(ctx: Ctx, frame: number): void {
  const length = [22, 30, 26][frame % 3]; // px
  for (const x of [FLAME_SIZE.width / 2 - 4, FLAME_SIZE.width / 2 + 4]) {
    /**
     * Fills one teardrop of the flame.
     *
     * @param width - Half the teardrop's width at the nozzle, px.
     * @param reach - Its length below the nozzle, px.
     * @param color - Its colour.
     */
    const teardrop = (width: number, reach: number, color: string): void => {
      ctx.beginPath();
      ctx.moveTo(x - width, 2);
      ctx.quadraticCurveTo(x - width, reach * 0.55, x, reach);
      ctx.quadraticCurveTo(x + width, reach * 0.55, x + width, 2);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    };
    teardrop(4.2, length, 'rgba(255, 110, 30, 0.85)');
    teardrop(2.8, length * 0.7, 'rgba(255, 214, 64, 0.95)');
    teardrop(1.4, length * 0.38, '#ffffff');
  }
}

/**
 * Draws a guided rocket pointing up: a white body with a red nose cone, dark fins and a small exhaust flame.
 *
 * @param ctx - Drawing context.
 */
function drawRocket(ctx: Ctx): void {
  const mid = ROCKET_TEXTURE.width / 2;
  ctx.lineJoin = 'round';
  // Exhaust.
  ctx.beginPath();
  ctx.moveTo(mid - 3, 29);
  ctx.quadraticCurveTo(mid, 40, mid + 3, 29);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255, 170, 40, 0.95)';
  ctx.fill();
  // Fins.
  polygon(ctx, [
    [mid - 4, 20],
    [mid - 8, 29],
    [mid - 3, 28],
  ]);
  ctx.fillStyle = '#ff7a1a';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  polygon(ctx, [
    [mid + 4, 20],
    [mid + 8, 29],
    [mid + 3, 28],
  ]);
  ctx.fill();
  ctx.stroke();
  // Body and nose cone.
  roundedRect(ctx, mid - 4, 8, 8, 22, 3);
  ctx.fillStyle = '#f4f7ff';
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(mid - 4, 10);
  ctx.quadraticCurveTo(mid, -1, mid + 4, 10);
  ctx.closePath();
  ctx.fillStyle = '#ff3b55';
  ctx.fill();
  ctx.stroke();
  fillCircle(ctx, mid, 16, 1.8, '#2bb3e6');
}

/**
 * Bakes the ship's three poses, its flame frames, the lives icon and the rocket.
 *
 * @param scene - Scene used to create the textures (the boot scene).
 */
export function generateShipTextures(scene: Phaser.Scene): void {
  for (const bank of [-1, 0, 1] as const) paint(scene, shipKey(bank), SHIP_FRAME, SHIP_FRAME, (ctx) => drawShip(ctx, bank));
  for (let frame = 0; frame < FLAME_FRAMES; frame++) paint(scene, flameKey(frame), FLAME_SIZE.width, FLAME_SIZE.height, (ctx) => drawFlame(ctx, frame));
  // The lives icon is the level ship drawn small.
  paint(scene, TextureKey.LifeIcon, 32, 32, (ctx) => {
    ctx.scale(32 / SHIP_FRAME, 32 / SHIP_FRAME);
    drawShip(ctx, 0);
  });
  paint(scene, TextureKey.Rocket, ROCKET_TEXTURE.width, ROCKET_TEXTURE.height, drawRocket);
}
