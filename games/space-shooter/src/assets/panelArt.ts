/**
 * Glassy panels for menu cards and score boards, drawn once per style to a texture: a dark translucent card with a soft drop
 * shadow, a light border and, optionally, a coloured heading strip.
 */
import type Phaser from 'phaser';
import { COLOR, hex, mix, rgba } from '../style';
import { paint, roundedRect } from './paint';

const MARGIN = 14; // transparent border round the panel, so its shadow and glow are never clipped, px
const SHADOW = 8; // how far the drop shadow sits below the panel, px

/** Size and colours of a panel; panels with the same style share one cached texture. */
export interface PanelStyle {
  width: number; // panel width, px, not counting the margin
  height: number; // panel height, px
  radius: number; // corner radius, px
  border?: number; // colour of the border (0xRRGGBB); defaults to sky blue
  heading?: { height: number; color: number }; // a strip across the top: its height (px) and colour (0xRRGGBB)
}

/**
 * Creates an image of the panel centred on (x, y). The texture is cached by style, so panels of the same size and colours
 * share one texture across scenes.
 *
 * @param scene - Scene used to paint the texture and create the image.
 * @param x - Centre x of the panel, px.
 * @param y - Centre y of the panel, px.
 * @param style - Size, corner radius and colours of the panel.
 * @param addToScene - True (the default) to add the image to the scene; false to leave it free, e.g. to put it in a container.
 * @returns The panel's image, with its origin set so the panel itself (not the whole texture) is centred on (x, y).
 */
export function panelImage(scene: Phaser.Scene, x: number, y: number, style: PanelStyle, addToScene = true): Phaser.GameObjects.Image {
  const { width, height, radius, heading } = style;
  const border = style.border ?? COLOR.sky;
  const key = `panel-${width}x${height}-r${radius}-${border.toString(16)}-${heading ? `${heading.height}-${heading.color.toString(16)}` : 'plain'}`;
  const textureWidth = width + MARGIN * 2;
  const textureHeight = height + MARGIN * 2 + SHADOW;

  paint(scene, key, textureWidth, textureHeight, (ctx) => {
    // Drop shadow.
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = SHADOW;
    roundedRect(ctx, MARGIN, MARGIN, width, height, radius);
    ctx.fillStyle = 'rgba(6, 9, 30, 0.95)';
    ctx.fill();
    ctx.restore();
    // Glassy body: lighter at the top.
    roundedRect(ctx, MARGIN, MARGIN, width, height, radius);
    const body = ctx.createLinearGradient(0, MARGIN, 0, MARGIN + height);
    body.addColorStop(0, rgba(mix(COLOR.panel, 0x3a4c9a, 0.6), 0.94));
    body.addColorStop(1, rgba(COLOR.panel, 0.94));
    ctx.fillStyle = body;
    ctx.fill();
    // Heading strip, rounded at the top corners only, with a gloss on its upper half.
    if (heading) {
      ctx.save();
      roundedRect(ctx, MARGIN, MARGIN, width, height, radius);
      ctx.clip();
      const strip = ctx.createLinearGradient(0, MARGIN, 0, MARGIN + heading.height);
      strip.addColorStop(0, hex(mix(heading.color, 0xffffff, 0.25)));
      strip.addColorStop(1, hex(heading.color));
      ctx.fillStyle = strip;
      ctx.fillRect(MARGIN, MARGIN, width, heading.height);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.fillRect(MARGIN, MARGIN, width, heading.height / 2);
      ctx.fillStyle = hex(COLOR.ink);
      ctx.fillRect(MARGIN, MARGIN + heading.height - 2, width, 3);
      ctx.restore();
    }
    // Border with a faint glow.
    ctx.save();
    ctx.shadowColor = rgba(border, 0.7);
    ctx.shadowBlur = 10;
    roundedRect(ctx, MARGIN, MARGIN, width, height, radius);
    ctx.lineWidth = 3;
    ctx.strokeStyle = rgba(border, 0.9);
    ctx.stroke();
    ctx.restore();
  });

  return scene.make.image({ x, y, key }, addToScene).setOrigin((MARGIN + width / 2) / textureWidth, (MARGIN + height / 2) / textureHeight);
}
