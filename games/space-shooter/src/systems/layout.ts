/**
 * Where everything goes on the play screen, for each orientation. Landscape gives the ship a wide lane, four broad walls and
 * a 10 x 5 block of aliens; portrait is narrower, so it has four narrow walls and a taller honeycomb of aliens, which makes
 * it harder. On touch devices room is kept free for the on-screen buttons: side gutters in landscape, a bottom strip in portrait.
 */
import type { Point, Rect } from './geometry';
import { SCREEN_SIZES, type Orientation } from './orientation';

/** Aliens in every level's formation. */
export const ALIEN_COUNT = 50;

/** The tuning a layout is built from; one per orientation. */
interface OrientationSpec {
  hudHeight: number; // height of the status bar along the top, px
  touchStrip: number; // touch devices: height kept free along the bottom for the buttons, px
  touchGutter: number; // touch devices: width kept free at each side of the ship's lane for the buttons, px
  laneMargin: number; // gap between the ends of the ship's lane and the screen edge (or gutter), px
  shipBottomGap: number; // distance from the field's bottom edge up to the ship's centre, px
  wallAboveShip: number; // distance from the ship's centre up to the walls' top edge, px
  wallCount: number; // defensive walls spread along the lane
  wallGrid: WallGrid; // size of each wall in cells
  formationTopGap: number; // distance from the field's top edge down to the top row of aliens (their centres), px
  rows: readonly number[]; // aliens in each row, top to bottom; a shorter row is centred under the longer ones
  spacing: { x: number; y: number }; // distance between neighbouring aliens' centres, px
  shipSpeed: number; // top speed of the ship, px per second
}

/** The cell grid every wall is built from. */
export interface WallGrid {
  cols: number; // cells across
  rows: number; // cells down
  cell: number; // edge of one square cell, px
}

/** Where the touch buttons go. */
export interface TouchLayout {
  left: Point; // centre of the "move left" arrow
  right: Point; // centre of the "move right" arrow
  arrowSize: number; // edge of an arrow button, px
  fire: Point; // centre of the round fire button
  fireRadius: number; // px
  panels: Rect[]; // darker backing behind the buttons, so they read against the planet backdrop
}

/** Everything the battle and its view need to know about the screen. */
export interface PlayLayout {
  orientation: Orientation;
  width: number; // screen width, px
  height: number; // screen height, px
  hudHeight: number; // height of the status bar along the top, px
  field: Rect; // where the aliens march and shots fly: under the status bar, above any touch strip
  lane: { left: number; right: number }; // range the ship's centre may move in, px
  shipY: number; // centre y of the ship, px
  shipSpeed: number; // top speed of the ship, px per second
  wallTop: number; // y of every wall's top edge, px; a 3-split laser splits once it climbs past it
  walls: Rect[]; // each defensive wall, left to right
  wallGrid: WallGrid; // the cells each wall is made of
  invasionY: number; // an alien whose bottom edge reaches this y has invaded, px
  formationStart: Point; // centre of the formation's first slot (top-left alien) when a level starts, px
  slots: Point[]; // each alien's centre relative to the first slot, ALIEN_COUNT entries, top row first
  slotSpacing: { x: number; y: number }; // distance between neighbouring slots, px
  marchMargin: number; // gap the marching aliens keep from the field's side edges, px
  shotSpeedScale: number; // multiplier on alien shot speeds, so a shot takes about as long to fall in either orientation
  touch: TouchLayout | null; // the touch buttons, or null when no room is kept for them
}

/** Tuning of each orientation (see `OrientationSpec`). */
const SPECS: Record<Orientation, OrientationSpec> = {
  landscape: {
    hudHeight: 56,
    touchStrip: 0,
    touchGutter: 200,
    laneMargin: 40,
    shipBottomGap: 52,
    wallAboveShip: 128,
    wallCount: 4,
    wallGrid: { cols: 18, rows: 8, cell: 6 },
    formationTopGap: 74,
    rows: [10, 10, 10, 10, 10],
    spacing: { x: 64, y: 50 },
    shipSpeed: 460,
  },
  portrait: {
    hudHeight: 96,
    touchStrip: 190,
    touchGutter: 0,
    laneMargin: 40,
    shipBottomGap: 58,
    wallAboveShip: 144,
    // Four narrow walls, so the middle of the lane (where every ship starts) is a gap, as in landscape.
    wallCount: 4,
    wallGrid: { cols: 13, rows: 8, cell: 6 },
    formationTopGap: 100,
    // A honeycomb: rows of six and five alternate, each row of five sitting in the gaps of the rows around it.
    rows: [6, 5, 6, 5, 6, 5, 6, 5, 6],
    spacing: { x: 84, y: 52 },
    shipSpeed: 400,
  },
};

/** Gap the marching aliens keep from the field's side edges, px. */
const MARCH_MARGIN = 16;
/** An alien whose bottom edge comes this close above the ship's centre has invaded, px. */
const INVASION_ABOVE_SHIP = 30;

/**
 * Distance a shot falls from the bottom row of a fresh landscape formation to the ship, px. Alien shot speeds are tuned
 * for it; other layouts scale their speeds by their own distance over this one.
 */
const REFERENCE_FALL = 338;

/**
 * Offsets of the aliens' centres from the first one, row by row; a row shorter than the widest is centred under it.
 *
 * @param rows - Aliens in each row, top to bottom.
 * @param spacing - Distance between neighbouring centres, px.
 * @returns One offset per alien, top row first and left to right within a row.
 */
export function formationSlots(rows: readonly number[], spacing: { x: number; y: number }): Point[] {
  const widest = Math.max(...rows);
  const slots: Point[] = [];
  rows.forEach((count, row) => {
    // Half a slot of indent for every alien the row is short of the widest one.
    const indent = ((widest - count) * spacing.x) / 2;
    for (let col = 0; col < count; col++) slots.push({ x: indent + col * spacing.x, y: row * spacing.y });
  });
  return slots;
}

/**
 * Where the touch buttons go in an orientation.
 *
 * @param orientation - The screen's orientation.
 * @returns Landscape: arrows in the bottom of the left gutter and fire in the right one. Portrait: all three along the bottom strip.
 */
export function touchLayout(orientation: Orientation): TouchLayout {
  const { width, height } = SCREEN_SIZES[orientation];
  if (orientation === 'landscape') {
    const gutter = SPECS.landscape.touchGutter;
    return {
      left: { x: 52, y: height - 74 },
      right: { x: 148, y: height - 74 },
      arrowSize: 88,
      fire: { x: width - gutter / 2, y: height - 84 },
      fireRadius: 64,
      panels: [
        { x: 0, y: height - 160, width: gutter, height: 160 },
        { x: width - gutter, y: height - 160, width: gutter, height: 160 },
      ],
    };
  }
  const strip = SPECS.portrait.touchStrip;
  return {
    left: { x: 92, y: height - strip / 2 },
    right: { x: 212, y: height - strip / 2 },
    arrowSize: 104,
    fire: { x: width - 104, y: height - strip / 2 },
    fireRadius: 72,
    panels: [{ x: 0, y: height - strip, width, height: strip }],
  };
}

/**
 * Lays out the play screen.
 *
 * @param orientation - Landscape or portrait.
 * @param touch - True to keep room for the touch buttons (touch devices), false to give the field the whole screen.
 * @returns The positions and sizes of every part of the play screen.
 */
export function playLayout(orientation: Orientation, touch: boolean): PlayLayout {
  const spec = SPECS[orientation];
  const { width, height } = SCREEN_SIZES[orientation];
  const strip = touch ? spec.touchStrip : 0; // height taken by touch buttons along the bottom, px
  const gutter = touch ? spec.touchGutter : 0; // width taken by touch buttons at each side of the lane, px

  // The field fills the screen below the status bar; the aliens may use its whole width, even beside the touch gutters.
  const field: Rect = { x: 0, y: spec.hudHeight, width, height: height - spec.hudHeight - strip };
  const lane = { left: gutter + spec.laneMargin, right: width - gutter - spec.laneMargin };
  const shipY = field.y + field.height - spec.shipBottomGap;
  const wallTop = shipY - spec.wallAboveShip;

  // Walls are spread evenly along the lane, each centred in its share of it.
  const wallWidth = spec.wallGrid.cols * spec.wallGrid.cell;
  const wallHeight = spec.wallGrid.rows * spec.wallGrid.cell;
  const share = (lane.right - lane.left) / spec.wallCount;
  const walls = Array.from({ length: spec.wallCount }, (_, i): Rect => ({
    x: Math.round(lane.left + share * (i + 0.5) - wallWidth / 2),
    y: wallTop,
    width: wallWidth,
    height: wallHeight,
  }));

  // The formation starts centred across the field, its top row `formationTopGap` below the status bar.
  const slots = formationSlots(spec.rows, spec.spacing);
  const spanX = Math.max(...slots.map((slot) => slot.x));
  const spanY = Math.max(...slots.map((slot) => slot.y));
  const formationStart = { x: field.x + (field.width - spanX) / 2, y: field.y + spec.formationTopGap };

  return {
    orientation,
    width,
    height,
    hudHeight: spec.hudHeight,
    field,
    lane,
    shipY,
    shipSpeed: spec.shipSpeed,
    wallTop,
    walls,
    wallGrid: spec.wallGrid,
    invasionY: shipY - INVASION_ABOVE_SHIP,
    formationStart,
    slots,
    slotSpacing: spec.spacing,
    marchMargin: MARCH_MARGIN,
    shotSpeedScale: (shipY - (formationStart.y + spanY)) / REFERENCE_FALL,
    touch: touch ? touchLayout(orientation) : null,
  };
}
