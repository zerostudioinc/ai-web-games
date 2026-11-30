/**
 * Plain geometry helpers used by the battle simulation and the layout, with no Phaser dependency.
 */

/** A point, px. */
export interface Point {
  x: number;
  y: number;
}

/** An axis-aligned rectangle, px; `x`/`y` is its top-left corner. */
export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Keeps a number inside a range.
 *
 * @param value - The number to clamp.
 * @param min - Lowest allowed value.
 * @param max - Highest allowed value; expected to be at least `min`.
 * @returns `value`, raised to `min` or lowered to `max` when it lies outside them.
 */
export const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

/**
 * A rectangle of the given size centred on a point.
 *
 * @param cx - Centre x, px.
 * @param cy - Centre y, px.
 * @param width - Width, px.
 * @param height - Height, px.
 * @returns The rectangle.
 */
export const centeredRect = (cx: number, cy: number, width: number, height: number): Rect => ({ x: cx - width / 2, y: cy - height / 2, width, height });

/**
 * Whether two rectangles overlap. Rectangles that only touch along an edge do not.
 *
 * @param a - First rectangle.
 * @param b - Second rectangle.
 * @returns True when they share some area.
 */
export const rectsOverlap = (a: Rect, b: Rect): boolean => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/**
 * The smallest rectangle covering both; used to sweep a fast projectile over the path it travelled in one step, so it
 * cannot jump over a thin target between two frames.
 *
 * @param a - First rectangle.
 * @param b - Second rectangle.
 * @returns A rectangle containing both.
 */
export function unionRect(a: Rect, b: Rect): Rect {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return { x, y, width: Math.max(a.x + a.width, b.x + b.width) - x, height: Math.max(a.y + a.height, b.y + b.height) - y };
}

/**
 * Squared distance between two points; cheaper than the distance when only comparing.
 *
 * @param ax - First point's x.
 * @param ay - First point's y.
 * @param bx - Second point's x.
 * @param by - Second point's y.
 * @returns The squared distance, px squared.
 */
export const distanceSq = (ax: number, ay: number, bx: number, by: number): number => (ax - bx) ** 2 + (ay - by) ** 2;
