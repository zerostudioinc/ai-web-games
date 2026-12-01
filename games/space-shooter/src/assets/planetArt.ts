/**
 * Space backdrops, painted with the 2D canvas: a deep-space gradient with soft nebulae, a faint band of the Milky Way and a
 * field of stars, and the body a level is fought over drawn large near the edge of the screen. Nothing is left to chance: each
 * body has a fixed place, size and seed for its details (craters, clouds, nebulae, stars), so a level looks the same every
 * time it is played, while each level in turn looks different. Each body has its own look: Pluto's pale heart, Neptune's dark
 * spot, Uranus's thin upright rings, Saturn's great rings, Jupiter's bands and red spot, red Mars with its ice cap, the blue
 * Earth with the Moon beside it, cloudy Venus, scarred Mercury, and finally the blazing Sun.
 */
import type Phaser from 'phaser';
import { TextureKey, menuBackgroundKey } from '../config';
import { SCREEN_SIZES, type Orientation } from '../systems/orientation';
import type { PlanetId } from '../systems/planets';
import { between, createRng, pick, type Random } from '../systems/rng';
import { fillCircle, paint, repaint, type Ctx } from './paint';

/** The colours of one body and of the sky around it. Colours are CSS strings; `rgb` values are 'r, g, b' for use with alpha. */
interface PlanetLook {
  stops: readonly string[]; // the sphere's shading, from its lit spot to its night side
  atmosphere?: string; // rgb of the glow round a body with an atmosphere
  nebula: readonly string[]; // rgb tints of the nebulae behind it
  sky: readonly [string, string]; // the backdrop gradient, top and bottom
}

/** The look of each body. */
const LOOKS: Record<PlanetId, PlanetLook> = {
  pluto: { stops: ['#f1dfc6', '#c9ab88', '#8a6a4d', '#2e2118'], nebula: ['120, 90, 160', '60, 80, 160'], sky: ['#05060f', '#0b0f24'] },
  neptune: { stops: ['#9cc9ff', '#3f74e6', '#1d3da8', '#060f3a'], atmosphere: '110, 170, 255', nebula: ['40, 90, 220', '20, 140, 200'], sky: ['#030a1f', '#071a3d'] },
  uranus: { stops: ['#e2fffd', '#9be3e4', '#4aa7b5', '#123a46'], atmosphere: '160, 245, 240', nebula: ['40, 170, 170', '80, 120, 200'], sky: ['#031417', '#08243a'] },
  saturn: { stops: ['#fff3cf', '#e6c98b', '#b08a4a', '#3a2a12'], atmosphere: '255, 225, 160', nebula: ['170, 130, 60', '90, 70, 150'], sky: ['#0d0a05', '#1a1530'] },
  jupiter: { stops: ['#fbe6c8', '#dcae7f', '#9e6a43', '#2c1a0e'], atmosphere: '255, 200, 150', nebula: ['190, 110, 60', '120, 60, 120'], sky: ['#0f0705', '#1d1024'] },
  mars: { stops: ['#ffb38a', '#e0602c', '#9c2f0f', '#2a0a03'], atmosphere: '255, 140, 100', nebula: ['200, 60, 40', '120, 40, 90'], sky: ['#120403', '#1e0a14'] },
  earth: { stops: ['#8fd0ff', '#2f7fe0', '#1546a0', '#04122e'], atmosphere: '130, 200, 255', nebula: ['40, 110, 220', '40, 160, 140'], sky: ['#020814', '#06183a'] },
  venus: { stops: ['#fff7d6', '#f1d08a', '#c08a3c', '#3c260c'], atmosphere: '255, 220, 140', nebula: ['210, 160, 70', '160, 90, 60'], sky: ['#120c03', '#24160a'] },
  mercury: { stops: ['#e4dcd3', '#aa9f94', '#6c625a', '#1f1b18'], nebula: ['150, 120, 100', '90, 80, 120'], sky: ['#0a0806', '#16121c'] },
  sun: { stops: ['#ffffff', '#fff6c2', '#ffd75a', '#ffa22e', '#ff7a12'], nebula: ['255, 140, 40', '255, 80, 30'], sky: ['#1a0602', '#2e1206'] },
};

/** The Moon's shading, from its lit spot to its night side; it is not a level of its own, but hangs small beside the Earth. */
const MOON_STOPS: readonly string[] = ['#f4f4f4', '#c6c6c9', '#85858c', '#26262b'];

/**
 * Runs a drawing with the canvas clipped to a disc.
 *
 * @param ctx - Drawing context.
 * @param x - Disc centre x, px.
 * @param y - Disc centre y, px.
 * @param r - Disc radius, px.
 * @param draw - What to draw inside the disc.
 */
function clipped(ctx: Ctx, x: number, y: number, r: number, draw: () => void): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  draw();
  ctx.restore();
}

/**
 * Fills a disc with the body's shading, lit from the upper left.
 *
 * @param ctx - Drawing context.
 * @param x - Centre x, px.
 * @param y - Centre y, px.
 * @param r - Radius, px.
 * @param stops - Colours from the lit spot to the night side.
 */
function sphere(ctx: Ctx, x: number, y: number, r: number, stops: readonly string[]): void {
  const gradient = ctx.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.05, x - r * 0.1, y - r * 0.1, r * 1.25);
  stops.forEach((color, index) => gradient.addColorStop(index / (stops.length - 1), color));
  fillCircle(ctx, x, y, r, gradient);
}

/**
 * Darkens the side of a body away from the light, so it reads as a lit ball rather than a flat disc.
 *
 * @param ctx - Drawing context.
 * @param x - Centre x, px.
 * @param y - Centre y, px.
 * @param r - Radius, px.
 * @param strength - Darkness of the night side, 0 to 1.
 */
function nightSide(ctx: Ctx, x: number, y: number, r: number, strength: number): void {
  const gradient = ctx.createRadialGradient(x - r * 0.45, y - r * 0.5, r * 0.6, x - r * 0.3, y - r * 0.35, r * 1.75);
  gradient.addColorStop(0, 'rgba(0, 0, 0, 0)');
  gradient.addColorStop(0.55, `rgba(0, 0, 8, ${strength * 0.45})`);
  gradient.addColorStop(1, `rgba(0, 0, 8, ${strength})`);
  fillCircle(ctx, x, y, r, gradient);
}

/**
 * Draws the soft glow of an atmosphere round a body.
 *
 * @param ctx - Drawing context.
 * @param x - Centre x, px.
 * @param y - Centre y, px.
 * @param r - Radius of the body, px.
 * @param rgb - Glow colour as 'r, g, b'.
 * @param width - How far the glow reaches beyond the surface, px.
 */
function atmosphere(ctx: Ctx, x: number, y: number, r: number, rgb: string, width: number): void {
  const gradient = ctx.createRadialGradient(x, y, r * 0.92, x, y, r + width);
  gradient.addColorStop(0, `rgba(${rgb}, 0.55)`);
  gradient.addColorStop(0.35, `rgba(${rgb}, 0.22)`);
  gradient.addColorStop(1, `rgba(${rgb}, 0)`);
  fillCircle(ctx, x, y, r + width, gradient);
}

/**
 * Paints wavy horizontal bands across a body (gas giants and cloudy worlds). Call it inside `clipped`.
 *
 * @param ctx - Drawing context.
 * @param x - Centre x, px.
 * @param y - Centre y, px.
 * @param r - Radius, px.
 * @param colors - Band colours, cycled from top to bottom.
 * @param count - Number of bands.
 * @param wave - Height of the bands' wobble, as a fraction of `r`.
 * @param random - Random source for band widths and wobble.
 */
function bands(ctx: Ctx, x: number, y: number, r: number, colors: readonly string[], count: number, wave: number, random: Random): void {
  let top = y - r;
  for (let i = 0; i < count; i++) {
    const height = ((2 * r) / count) * between(random, 0.6, 1.4);
    const phase = random() * Math.PI * 2;
    const wobble = r * wave * between(random, 0.4, 1);
    ctx.beginPath();
    for (let step = 0; step <= 24; step++) {
      const px = x - r + (step / 24) * 2 * r;
      const py = top + Math.sin(step * 0.7 + phase) * wobble;
      if (step === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    for (let step = 24; step >= 0; step--) {
      const px = x - r + (step / 24) * 2 * r;
      ctx.lineTo(px, top + height + Math.sin(step * 0.8 + phase + 1) * wobble);
    }
    ctx.closePath();
    ctx.fillStyle = colors[i % colors.length];
    ctx.fill();
    top += height;
  }
}

/**
 * Scatters soft round patches over a body: seas, continents, dust or ice. Call it inside `clipped`.
 *
 * @param ctx - Drawing context.
 * @param x - Centre x, px.
 * @param y - Centre y, px.
 * @param r - Radius, px.
 * @param color - Patch colour.
 * @param count - Number of patches.
 * @param size - Smallest and largest patch radius, as fractions of `r`.
 * @param random - Random source.
 */
function patches(ctx: Ctx, x: number, y: number, r: number, color: string, count: number, size: readonly [number, number], random: Random): void {
  for (let i = 0; i < count; i++) {
    const angle = random() * Math.PI * 2;
    const distance = Math.sqrt(random()) * r;
    const px = x + Math.cos(angle) * distance;
    const py = y + Math.sin(angle) * distance;
    const radius = r * between(random, size[0], size[1]);
    // Each patch is a few overlapping blobs, so its edge is ragged rather than round.
    for (let blob = 0; blob < 4; blob++) {
      ctx.beginPath();
      ctx.ellipse(px + between(random, -0.6, 0.6) * radius, py + between(random, -0.4, 0.4) * radius, radius * between(random, 0.5, 1), radius * between(random, 0.35, 0.7), random() * Math.PI, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    }
  }
}

/**
 * Pocks a body with craters, each a dark bowl with a bright rim on the side facing the light. Call it inside `clipped`.
 *
 * @param ctx - Drawing context.
 * @param x - Centre x, px.
 * @param y - Centre y, px.
 * @param r - Radius, px.
 * @param count - Number of craters.
 * @param size - Smallest and largest crater radius, as fractions of `r`.
 * @param random - Random source.
 */
function craters(ctx: Ctx, x: number, y: number, r: number, count: number, size: readonly [number, number], random: Random): void {
  for (let i = 0; i < count; i++) {
    const angle = random() * Math.PI * 2;
    const distance = Math.sqrt(random()) * r * 0.95;
    const cx = x + Math.cos(angle) * distance;
    const cy = y + Math.sin(angle) * distance;
    const radius = r * between(random, size[0], size[1]);
    fillCircle(ctx, cx, cy, radius, 'rgba(20, 16, 14, 0.28)');
    fillCircle(ctx, cx + radius * 0.12, cy + radius * 0.12, radius * 0.8, 'rgba(0, 0, 0, 0.18)');
    ctx.beginPath();
    ctx.arc(cx, cy, radius, Math.PI * 0.05, Math.PI * 0.95);
    ctx.lineWidth = Math.max(1, radius * 0.18);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.stroke();
  }
}

/**
 * Draws a ring system round a body: several translucent bands of an ellipse, tilted. Draw the back half before the body and
 * the front half after it, so the body sits inside its rings.
 *
 * @param ctx - Drawing context.
 * @param x - Centre x, px.
 * @param y - Centre y, px.
 * @param r - Radius of the body, px.
 * @param tilt - Rotation of the ring plane, radians.
 * @param squash - Height of the rings' ellipse relative to their width.
 * @param ringBands - Each band: its inner and outer radius (as multiples of `r`) and colour.
 * @param half - 'back' for the half behind the body, 'front' for the half in front of it.
 */
function rings(
  ctx: Ctx,
  x: number,
  y: number,
  r: number,
  tilt: number,
  squash: number,
  ringBands: readonly (readonly [number, number, string])[],
  half: 'back' | 'front',
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(1, squash);
  // The back half is the part above the ring plane's centre line (further away); the front half is the part below it.
  ctx.beginPath();
  if (half === 'back') ctx.rect(-r * 4, -r * 4, r * 8, r * 4);
  else ctx.rect(-r * 4, 0, r * 8, r * 4);
  ctx.clip();
  for (const [inner, outer, color] of ringBands) {
    ctx.beginPath();
    ctx.arc(0, 0, r * outer, 0, Math.PI * 2);
    ctx.arc(0, 0, r * inner, 0, Math.PI * 2, true);
    ctx.fillStyle = color;
    ctx.fill('evenodd');
  }
  ctx.restore();
}

/**
 * Draws Pluto: a beige world with dark patches and its pale heart-shaped plain.
 *
 * @param ctx - Drawing context.
 * @param x - Centre x, px.
 * @param y - Centre y, px.
 * @param r - Radius, px.
 * @param random - Random source for its surface details.
 */
function drawPluto(ctx: Ctx, x: number, y: number, r: number, random: Random): void {
  sphere(ctx, x, y, r, LOOKS.pluto.stops);
  clipped(ctx, x, y, r, () => {
    patches(ctx, x, y, r, 'rgba(110, 72, 48, 0.35)', 7, [0.12, 0.3], random);
    // The heart: two lobes over a point.
    const hx = x + r * between(random, -0.1, 0.25);
    const hy = y + r * between(random, -0.05, 0.2);
    const s = r * 0.32;
    ctx.fillStyle = 'rgba(255, 246, 230, 0.85)';
    ctx.beginPath();
    ctx.moveTo(hx, hy + s * 1.1);
    ctx.bezierCurveTo(hx - s * 1.5, hy + s * 0.2, hx - s * 1.1, hy - s * 1.0, hx - s * 0.1, hy - s * 0.45);
    ctx.bezierCurveTo(hx + s * 0.9, hy - s * 1.1, hx + s * 1.6, hy + s * 0.1, hx, hy + s * 1.1);
    ctx.fill();
    craters(ctx, x, y, r, 6, [0.02, 0.06], random);
    nightSide(ctx, x, y, r, 0.85);
  });
}

/**
 * Draws Neptune: deep blue bands, a dark storm spot and streaks of white cloud.
 *
 * @param ctx - Drawing context.
 * @param x - Centre x, px.
 * @param y - Centre y, px.
 * @param r - Radius, px.
 * @param random - Random source for its surface details.
 */
function drawNeptune(ctx: Ctx, x: number, y: number, r: number, random: Random): void {
  atmosphere(ctx, x, y, r, LOOKS.neptune.atmosphere ?? '255, 255, 255', r * 0.12);
  sphere(ctx, x, y, r, LOOKS.neptune.stops);
  clipped(ctx, x, y, r, () => {
    bands(ctx, x, y, r, ['rgba(120, 170, 255, 0.12)', 'rgba(20, 40, 140, 0.14)'], 9, 0.03, random);
    ctx.beginPath();
    ctx.ellipse(x + r * between(random, -0.3, 0.2), y + r * between(random, -0.2, 0.25), r * 0.2, r * 0.11, -0.15, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(8, 22, 90, 0.75)';
    ctx.fill();
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.ellipse(x + r * between(random, -0.6, 0.6), y + r * between(random, -0.6, 0.6), r * between(random, 0.12, 0.28), r * 0.025, between(random, -0.2, 0.2), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(240, 250, 255, 0.7)';
      ctx.fill();
    }
    nightSide(ctx, x, y, r, 0.85);
  });
}

/**
 * Draws Uranus: a pale cyan ball with faint bands and thin rings standing almost upright.
 *
 * @param ctx - Drawing context.
 * @param x - Centre x, px.
 * @param y - Centre y, px.
 * @param r - Radius, px.
 * @param random - Random source for its surface details.
 */
function drawUranus(ctx: Ctx, x: number, y: number, r: number, random: Random): void {
  const ringBands = [
    [1.45, 1.5, 'rgba(210, 250, 255, 0.55)'],
    [1.58, 1.62, 'rgba(210, 250, 255, 0.35)'],
    [1.7, 1.76, 'rgba(210, 250, 255, 0.5)'],
  ] as const;
  const tilt = 1.35 + between(random, -0.1, 0.1);
  rings(ctx, x, y, r, tilt, 0.28, ringBands, 'back');
  atmosphere(ctx, x, y, r, LOOKS.uranus.atmosphere ?? '255, 255, 255', r * 0.1);
  sphere(ctx, x, y, r, LOOKS.uranus.stops);
  clipped(ctx, x, y, r, () => {
    bands(ctx, x, y, r, ['rgba(255, 255, 255, 0.07)', 'rgba(40, 120, 140, 0.08)'], 7, 0.02, random);
    nightSide(ctx, x, y, r, 0.8);
  });
  rings(ctx, x, y, r, tilt, 0.28, ringBands, 'front');
}

/**
 * Draws Saturn: a golden banded ball inside its great rings, with the dark Cassini gap.
 *
 * @param ctx - Drawing context.
 * @param x - Centre x, px.
 * @param y - Centre y, px.
 * @param r - Radius, px.
 * @param random - Random source for its surface details.
 */
function drawSaturn(ctx: Ctx, x: number, y: number, r: number, random: Random): void {
  const ringBands = [
    [1.22, 1.42, 'rgba(200, 170, 120, 0.55)'],
    [1.42, 1.78, 'rgba(240, 220, 170, 0.85)'],
    [1.84, 2.12, 'rgba(215, 190, 140, 0.75)'],
    [2.16, 2.24, 'rgba(200, 175, 130, 0.45)'],
  ] as const;
  const tilt = -0.32 + between(random, -0.12, 0.12);
  rings(ctx, x, y, r, tilt, 0.3, ringBands, 'back');
  sphere(ctx, x, y, r, LOOKS.saturn.stops);
  clipped(ctx, x, y, r, () => {
    bands(ctx, x, y, r, ['rgba(255, 240, 200, 0.22)', 'rgba(170, 120, 60, 0.22)', 'rgba(230, 200, 140, 0.18)'], 11, 0.015, random);
    nightSide(ctx, x, y, r, 0.85);
  });
  rings(ctx, x, y, r, tilt, 0.3, ringBands, 'front');
}

/**
 * Draws Jupiter: cream and brown bands with the Great Red Spot.
 *
 * @param ctx - Drawing context.
 * @param x - Centre x, px.
 * @param y - Centre y, px.
 * @param r - Radius, px.
 * @param random - Random source for its surface details.
 */
function drawJupiter(ctx: Ctx, x: number, y: number, r: number, random: Random): void {
  atmosphere(ctx, x, y, r, LOOKS.jupiter.atmosphere ?? '255, 255, 255', r * 0.06);
  sphere(ctx, x, y, r, LOOKS.jupiter.stops);
  clipped(ctx, x, y, r, () => {
    bands(ctx, x, y, r, ['rgba(250, 235, 210, 0.45)', 'rgba(170, 100, 60, 0.45)', 'rgba(235, 200, 160, 0.4)', 'rgba(140, 80, 50, 0.4)'], 14, 0.025, random);
    const spotX = x + r * between(random, -0.35, 0.25);
    const spotY = y + r * between(random, 0.15, 0.35);
    ctx.beginPath();
    ctx.ellipse(spotX, spotY, r * 0.2, r * 0.11, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(245, 215, 190, 0.7)';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(spotX, spotY, r * 0.16, r * 0.08, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(196, 80, 50, 0.9)';
    ctx.fill();
    nightSide(ctx, x, y, r, 0.85);
  });
}

/**
 * Draws Mars: rusty red with darker plains, craters and a white polar ice cap.
 *
 * @param ctx - Drawing context.
 * @param x - Centre x, px.
 * @param y - Centre y, px.
 * @param r - Radius, px.
 * @param random - Random source for its surface details.
 */
function drawMars(ctx: Ctx, x: number, y: number, r: number, random: Random): void {
  atmosphere(ctx, x, y, r, LOOKS.mars.atmosphere ?? '255, 255, 255', r * 0.05);
  sphere(ctx, x, y, r, LOOKS.mars.stops);
  clipped(ctx, x, y, r, () => {
    patches(ctx, x, y, r, 'rgba(110, 30, 10, 0.32)', 8, [0.1, 0.28], random);
    patches(ctx, x, y, r, 'rgba(255, 190, 140, 0.15)', 5, [0.08, 0.2], random);
    craters(ctx, x, y, r, 10, [0.02, 0.06], random);
    ctx.beginPath();
    ctx.ellipse(x - r * 0.1, y - r * 0.93, r * 0.38, r * 0.16, -0.1, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fill();
    nightSide(ctx, x, y, r, 0.85);
  });
}

/**
 * Draws the Moon: grey, with dark seas and many craters. It appears small in the distance on the Earth's level.
 *
 * @param ctx - Drawing context.
 * @param x - Centre x, px.
 * @param y - Centre y, px.
 * @param r - Radius, px.
 * @param random - Random source for its surface details.
 */
function drawMoon(ctx: Ctx, x: number, y: number, r: number, random: Random): void {
  sphere(ctx, x, y, r, MOON_STOPS);
  clipped(ctx, x, y, r, () => {
    patches(ctx, x, y, r, 'rgba(70, 70, 80, 0.3)', 6, [0.12, 0.3], random);
    craters(ctx, x, y, r, 26, [0.02, 0.09], random);
    nightSide(ctx, x, y, r, 0.9);
  });
}

/**
 * Draws the Earth: blue oceans, green and tan continents, white clouds and ice caps, in a blue haze.
 *
 * @param ctx - Drawing context.
 * @param x - Centre x, px.
 * @param y - Centre y, px.
 * @param r - Radius, px.
 * @param random - Random source for its surface details.
 */
function drawEarth(ctx: Ctx, x: number, y: number, r: number, random: Random): void {
  atmosphere(ctx, x, y, r, LOOKS.earth.atmosphere ?? '255, 255, 255', r * 0.14);
  sphere(ctx, x, y, r, LOOKS.earth.stops);
  clipped(ctx, x, y, r, () => {
    patches(ctx, x, y, r, 'rgba(70, 160, 70, 0.9)', 6, [0.12, 0.26], random);
    patches(ctx, x, y, r, 'rgba(170, 150, 90, 0.55)', 4, [0.06, 0.14], random);
    patches(ctx, x, y, r, 'rgba(255, 255, 255, 0.5)', 9, [0.06, 0.18], random);
    for (const capY of [y - r * 0.95, y + r * 0.95]) {
      ctx.beginPath();
      ctx.ellipse(x, capY, r * 0.5, r * 0.14, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.fill();
    }
    nightSide(ctx, x, y, r, 0.9);
  });
}

/**
 * Draws Venus: a yellow world wrapped in thick swirling clouds.
 *
 * @param ctx - Drawing context.
 * @param x - Centre x, px.
 * @param y - Centre y, px.
 * @param r - Radius, px.
 * @param random - Random source for its surface details.
 */
function drawVenus(ctx: Ctx, x: number, y: number, r: number, random: Random): void {
  atmosphere(ctx, x, y, r, LOOKS.venus.atmosphere ?? '255, 255, 255', r * 0.16);
  sphere(ctx, x, y, r, LOOKS.venus.stops);
  clipped(ctx, x, y, r, () => {
    bands(ctx, x, y, r, ['rgba(255, 250, 225, 0.3)', 'rgba(200, 150, 80, 0.25)'], 10, 0.08, random);
    patches(ctx, x, y, r, 'rgba(255, 245, 210, 0.2)', 8, [0.1, 0.25], random);
    nightSide(ctx, x, y, r, 0.8);
  });
}

/**
 * Draws Mercury: a small grey-brown world scarred with craters.
 *
 * @param ctx - Drawing context.
 * @param x - Centre x, px.
 * @param y - Centre y, px.
 * @param r - Radius, px.
 * @param random - Random source for its surface details.
 */
function drawMercury(ctx: Ctx, x: number, y: number, r: number, random: Random): void {
  sphere(ctx, x, y, r, LOOKS.mercury.stops);
  clipped(ctx, x, y, r, () => {
    patches(ctx, x, y, r, 'rgba(80, 66, 55, 0.25)', 5, [0.1, 0.25], random);
    craters(ctx, x, y, r, 34, [0.015, 0.08], random);
    nightSide(ctx, x, y, r, 0.9);
  });
}

/**
 * Draws the Sun: a blazing disc with a wide corona, mottled surface, sunspots and arcing flares.
 *
 * @param ctx - Drawing context.
 * @param x - Centre x, px.
 * @param y - Centre y, px.
 * @param r - Radius, px.
 * @param random - Random source for its surface details.
 */
function drawSun(ctx: Ctx, x: number, y: number, r: number, random: Random): void {
  const corona = ctx.createRadialGradient(x, y, r * 0.95, x, y, r * 1.75);
  corona.addColorStop(0, 'rgba(255, 236, 140, 0.85)');
  corona.addColorStop(0.25, 'rgba(255, 170, 60, 0.4)');
  corona.addColorStop(1, 'rgba(255, 90, 20, 0)');
  fillCircle(ctx, x, y, r * 1.75, corona);
  // Flares: thin glowing loops arcing off the edge.
  ctx.save();
  ctx.shadowColor = 'rgba(255, 140, 40, 0.9)';
  ctx.shadowBlur = 12;
  ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const angle = random() * Math.PI * 2;
    const span = between(random, 0.05, 0.11);
    const height = r * between(random, 0.05, 0.12);
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(angle) * r, y + Math.sin(angle) * r);
    ctx.quadraticCurveTo(
      x + Math.cos(angle + span / 2) * (r + height * 2),
      y + Math.sin(angle + span / 2) * (r + height * 2),
      x + Math.cos(angle + span) * r,
      y + Math.sin(angle + span) * r,
    );
    ctx.lineWidth = Math.max(2, r * 0.008);
    ctx.strokeStyle = 'rgba(255, 200, 90, 0.8)';
    ctx.stroke();
  }
  ctx.restore();
  const disc = ctx.createRadialGradient(x - r * 0.2, y - r * 0.2, r * 0.05, x, y, r);
  LOOKS.sun.stops.forEach((color, index) => disc.addColorStop(index / (LOOKS.sun.stops.length - 1), color));
  fillCircle(ctx, x, y, r, disc);
  clipped(ctx, x, y, r, () => {
    // Granulation: a fine mottle of light and dark cells.
    for (let i = 0; i < 520; i++) {
      const angle = random() * Math.PI * 2;
      const distance = Math.sqrt(random()) * r;
      fillCircle(ctx, x + Math.cos(angle) * distance, y + Math.sin(angle) * distance, r * between(random, 0.004, 0.014), random() < 0.5 ? 'rgba(255, 255, 230, 0.18)' : 'rgba(220, 90, 0, 0.12)');
    }
    for (let i = 0; i < 4; i++) {
      const angle = random() * Math.PI * 2;
      const distance = Math.sqrt(random()) * r * 0.8;
      fillCircle(ctx, x + Math.cos(angle) * distance, y + Math.sin(angle) * distance, r * between(random, 0.012, 0.028), 'rgba(140, 40, 0, 0.5)');
    }
    // The limb darkens a little toward the edge.
    const limb = ctx.createRadialGradient(x, y, r * 0.75, x, y, r);
    limb.addColorStop(0, 'rgba(230, 90, 0, 0)');
    limb.addColorStop(1, 'rgba(230, 90, 0, 0.3)');
    fillCircle(ctx, x, y, r, limb);
  });
}

/** The painter of each body. */
const PAINTERS: Record<PlanetId, (ctx: Ctx, x: number, y: number, r: number, random: Random) => void> = {
  pluto: drawPluto,
  neptune: drawNeptune,
  uranus: drawUranus,
  saturn: drawSaturn,
  jupiter: drawJupiter,
  mars: drawMars,
  earth: drawEarth,
  venus: drawVenus,
  mercury: drawMercury,
  sun: drawSun,
};

/**
 * Paints deep space: the sky gradient, nebulae, a faint Milky Way band and stars.
 *
 * @param ctx - Drawing context.
 * @param width - Screen width, px.
 * @param height - Screen height, px.
 * @param look - Colours of the body the backdrop is for, which tint the sky and nebulae.
 * @param random - Random source.
 */
function paintSpace(ctx: Ctx, width: number, height: number, look: PlanetLook, random: Random): void {
  const sky = ctx.createLinearGradient(0, 0, width * 0.3, height);
  sky.addColorStop(0, look.sky[0]);
  sky.addColorStop(1, look.sky[1]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  // Nebulae: big soft clouds of colour.
  const size = Math.max(width, height);
  for (let i = 0; i < 5; i++) {
    const nx = random() * width;
    const ny = random() * height;
    const radius = size * between(random, 0.2, 0.45);
    const cloud = ctx.createRadialGradient(nx, ny, 0, nx, ny, radius);
    cloud.addColorStop(0, `rgba(${pick(random, look.nebula)}, ${between(random, 0.12, 0.22)})`);
    cloud.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = cloud;
    ctx.fillRect(0, 0, width, height);
  }
  // A faint band of the Milky Way across the sky, with its own dense dusting of tiny stars.
  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.rotate(between(random, -0.9, -0.4));
  const band = ctx.createLinearGradient(0, -size * 0.18, 0, size * 0.18);
  band.addColorStop(0, 'rgba(255, 255, 255, 0)');
  band.addColorStop(0.5, 'rgba(210, 220, 255, 0.07)');
  band.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = band;
  ctx.fillRect(-size, -size * 0.18, size * 2, size * 0.36);
  for (let i = 0; i < 260; i++) {
    fillCircle(ctx, between(random, -size, size), (random() + random() - 1) * size * 0.14, between(random, 0.3, 0.9), `rgba(255, 255, 255, ${between(random, 0.2, 0.6)})`);
  }
  ctx.restore();
  // Stars: mostly tiny, a few bright ones with a twinkle.
  const count = Math.round((width * height) / 2800);
  for (let i = 0; i < count; i++) {
    const sx = random() * width;
    const sy = random() * height;
    const tint = pick(random, ['255, 255, 255', '200, 220, 255', '255, 240, 210']);
    const bright = random() < 0.05;
    const radius = bright ? between(random, 1.4, 2.2) : between(random, 0.4, 1.3);
    if (bright) {
      const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, radius * 5);
      glow.addColorStop(0, `rgba(${tint}, 0.5)`);
      glow.addColorStop(1, `rgba(${tint}, 0)`);
      fillCircle(ctx, sx, sy, radius * 5, glow);
      ctx.fillStyle = `rgba(${tint}, 0.6)`;
      ctx.fillRect(sx - radius * 4, sy - 0.5, radius * 8, 1);
      ctx.fillRect(sx - 0.5, sy - radius * 4, 1, radius * 8);
    }
    fillCircle(ctx, sx, sy, radius, `rgba(${tint}, ${between(random, 0.45, 1)})`);
  }
}

/**
 * Darkens the screen's edges, which draws the eye to the middle and keeps the corners from competing with the action.
 *
 * @param ctx - Drawing context.
 * @param width - Screen width, px.
 * @param height - Screen height, px.
 * @param strength - Darkness at the corners, 0 to 1.
 */
function vignette(ctx: Ctx, width: number, height: number, strength: number): void {
  const gradient = ctx.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.35, width / 2, height / 2, Math.hypot(width, height) * 0.6);
  gradient.addColorStop(0, 'rgba(0, 0, 0, 0)');
  gradient.addColorStop(1, `rgba(0, 0, 6, ${strength})`);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
}

/** Where a body is drawn and how large. */
interface Placement {
  x: number; // centre x, px
  y: number; // centre y, px
  r: number; // radius, px
}

/** The places a body can sit: each hugs an edge of the screen, partly off it, so the body frames the action. */
type Spot = 'bottomLeft' | 'bottomRight' | 'leftEdge' | 'rightEdge' | 'topRight' | 'sunrise';

/**
 * The centre of a body at a spot.
 *
 * @param spot - Where the body sits.
 * @param width - Screen width, px.
 * @param height - Screen height, px.
 * @param r - The body's radius, px; how far it reaches past the screen's edge is a share of it.
 * @returns The body's centre, px.
 */
function spotCentre(spot: Spot, width: number, height: number, r: number): { x: number; y: number } {
  switch (spot) {
    case 'bottomLeft':
      return { x: r * 0.35, y: height - r * 0.3 };
    case 'bottomRight':
      return { x: width - r * 0.35, y: height - r * 0.3 };
    case 'leftEdge':
      return { x: -r * 0.05, y: height * 0.42 };
    case 'rightEdge':
      return { x: width + r * 0.05, y: height * 0.42 };
    case 'topRight':
      return { x: width - r * 0.6, y: r * 0.75 };
    case 'sunrise':
      // The Sun's spot: huge, rising from the top-right corner.
      return { x: width + r * 0.05, y: -r * 0.3 };
  }
}

/** How one level's backdrop is composed. */
interface Composition {
  spot: Spot; // where the body sits
  scale: number; // the body's radius as a share of the screen's shorter side; ringed planets are smaller so their rings fit
  seed: number; // seed of the details (surface, nebulae, stars), so the backdrop is drawn the same way every time
}

/** Each body's backdrop. Neighbouring levels sit their bodies on different sides, so each level looks fresh. */
const COMPOSITIONS: Record<PlanetId, Composition> = {
  pluto: { spot: 'bottomRight', scale: 0.4, seed: 101 },
  neptune: { spot: 'leftEdge', scale: 0.42, seed: 202 },
  uranus: { spot: 'rightEdge', scale: 0.3, seed: 303 },
  saturn: { spot: 'bottomLeft', scale: 0.26, seed: 404 },
  jupiter: { spot: 'rightEdge', scale: 0.44, seed: 505 },
  mars: { spot: 'bottomLeft', scale: 0.38, seed: 606 },
  earth: { spot: 'bottomRight', scale: 0.4, seed: 707 },
  venus: { spot: 'leftEdge', scale: 0.4, seed: 808 },
  mercury: { spot: 'topRight', scale: 0.32, seed: 909 },
  sun: { spot: 'sunrise', scale: 0.78, seed: 1010 },
};

/**
 * Where a body appears on a screen of the given size.
 *
 * @param planet - The body.
 * @param width - Screen width, px.
 * @param height - Screen height, px.
 * @returns The body's centre and radius.
 */
function placePlanet(planet: PlanetId, width: number, height: number): Placement {
  const { spot, scale } = COMPOSITIONS[planet];
  const r = Math.min(width, height) * scale;
  return { ...spotCentre(spot, width, height, r), r };
}

/**
 * Paints a whole level backdrop for a body: space, the body itself and, on the Earth's level, the Moon small in the
 * distance. The same body and screen size always give the same picture.
 *
 * @param ctx - Drawing context.
 * @param planet - The body the level is fought over.
 * @param width - Screen width, px.
 * @param height - Screen height, px.
 */
function paintBackdrop(ctx: Ctx, planet: PlanetId, width: number, height: number): void {
  const random = createRng(COMPOSITIONS[planet].seed);
  paintSpace(ctx, width, height, LOOKS[planet], random);
  const place = placePlanet(planet, width, height);
  // The Moon keeps the Earth company, hanging small on the far side of the screen.
  if (planet === 'earth') drawMoon(ctx, place.x < width / 2 ? width * 0.82 : width * 0.18, height * 0.3, Math.min(width, height) * 0.05, random);
  PAINTERS[planet](ctx, place.x, place.y, place.r, random);
  // The Sun's level stays bright; everywhere else the edges darken more.
  vignette(ctx, width, height, planet === 'sun' ? 0.35 : 0.55);
  // A light veil of deep blue keeps the backdrop from competing with the ships and shots on top of it.
  ctx.fillStyle = planet === 'sun' ? 'rgba(20, 5, 0, 0.12)' : 'rgba(4, 6, 20, 0.16)';
  ctx.fillRect(0, 0, width, height);
}

/**
 * Paints the backdrop of a level, replacing the previous level's. Call it only once no image shows the old backdrop.
 *
 * @param scene - Scene used to create the texture (the play scene).
 * @param planet - The body the level is fought over; it alone decides the picture, which is the same every time.
 * @param orientation - The screen's orientation, which sets the backdrop's size.
 */
export function paintLevelBackground(scene: Phaser.Scene, planet: PlanetId, orientation: Orientation): void {
  const { width, height } = SCREEN_SIZES[orientation];
  repaint(scene, TextureKey.LevelBackground, width, height, (ctx) => paintBackdrop(ctx, planet, width, height));
}

/**
 * Paints the menu backdrop for an orientation once: deep space with ringed Saturn and a glimpse of Neptune.
 *
 * @param scene - Scene used to create the texture.
 * @param orientation - Landscape or portrait.
 */
export function paintMenuBackground(scene: Phaser.Scene, orientation: Orientation): void {
  const { width, height } = SCREEN_SIZES[orientation];
  paint(scene, menuBackgroundKey(orientation), width, height, (ctx) => {
    const random = createRng(20260);
    paintSpace(ctx, width, height, { ...LOOKS.saturn, sky: ['#04061a', '#120a2e'], nebula: ['90, 60, 200', '200, 60, 160', '40, 120, 220'] }, random);
    const short = Math.min(width, height);
    drawNeptune(ctx, width * 0.075, height * 0.2, short * 0.07, random);
    if (orientation === 'landscape') drawSaturn(ctx, width * 0.86, height * 0.86, short * 0.2, random);
    else drawSaturn(ctx, width * 0.72, height * 0.9, short * 0.26, random);
    vignette(ctx, width, height, 0.5);
  });
}
