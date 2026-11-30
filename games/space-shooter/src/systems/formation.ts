/**
 * The alien formation: how it marches side to side and steps down at the edges, which aliens can shoot, and how the
 * special aliens are spread through it.
 */
import { distanceSq, type Point } from './geometry';
import { shuffle, type Random } from './rng';

/** How far the formation steps down each time it reaches a side edge, px. */
export const DESCEND_STEP = 20;
/** How fast it steps down, px per second; it does not march sideways meanwhile. */
export const DESCEND_SPEED = 160;

/** Where the formation is and where it is heading. */
export interface FormationState {
  originX: number; // centre x of the first slot (the top-left alien), px; every alien sits at its slot offset from here
  originY: number; // centre y of the first slot, px
  direction: 1 | -1; // +1 while marching right, -1 while marching left
  descendLeft: number; // px of the current step down still to go; the march sideways waits until it is 0
  animMs: number; // drives the aliens' two-frame wiggle; it only advances while they move
}

/**
 * A formation at its starting position, about to march right.
 *
 * @param start - Centre of the first slot, px.
 * @returns The formation.
 */
export const createFormation = (start: Point): FormationState => ({ originX: start.x, originY: start.y, direction: 1, descendLeft: 0, animMs: 0 });

/** Extent of the living aliens' slot offsets, px, relative to the formation origin. */
export interface SlotBounds {
  minX: number;
  maxX: number;
  maxY: number;
}

/**
 * The extent of the slots that still hold a living alien.
 *
 * @param slots - Every slot's offset from the origin.
 * @param alive - For each slot, whether its alien is alive.
 * @returns The smallest and largest x and the largest y of the living slots, or null when every alien is gone.
 */
export function livingBounds(slots: readonly Point[], alive: readonly boolean[]): SlotBounds | null {
  let bounds: SlotBounds | null = null;
  slots.forEach((slot, index) => {
    if (!alive[index]) return;
    if (!bounds) bounds = { minX: slot.x, maxX: slot.x, maxY: slot.y };
    else {
      bounds.minX = Math.min(bounds.minX, slot.x);
      bounds.maxX = Math.max(bounds.maxX, slot.x);
      bounds.maxY = Math.max(bounds.maxY, slot.y);
    }
  });
  return bounds;
}

/**
 * Moves the formation for one step: sideways at `speed` until its living edge reaches a side of the field, then down by
 * `DESCEND_STEP` before marching back the other way.
 *
 * @param formation - The formation; it is modified.
 * @param bounds - Extent of the living aliens (see `livingBounds`).
 * @param left - Leftmost x an alien's edge may reach, px.
 * @param right - Rightmost x an alien's edge may reach, px.
 * @param halfWidth - Half an alien's width, px.
 * @param speed - Sideways speed, px per second.
 * @param dtMs - Length of the step, ms.
 * @param descendSpeed - Speed of a step down, px per second; defaults to `DESCEND_SPEED`.
 */
export function marchFormation(
  formation: FormationState,
  bounds: SlotBounds,
  left: number,
  right: number,
  halfWidth: number,
  speed: number,
  dtMs: number,
  descendSpeed: number = DESCEND_SPEED,
): void {
  const seconds = dtMs / 1000;
  // A step down in progress finishes before the formation marches sideways again.
  if (formation.descendLeft > 0) {
    const drop = Math.min(formation.descendLeft, descendSpeed * seconds);
    formation.originY += drop;
    formation.descendLeft -= drop;
    return;
  }
  let dx = formation.direction * speed * seconds;
  const leftEdge = formation.originX + bounds.minX - halfWidth;
  const rightEdge = formation.originX + bounds.maxX + halfWidth;
  // Reaching a side stops the march exactly at it, turns the formation round and starts a step down.
  if (formation.direction > 0 && rightEdge + dx >= right) {
    dx = right - rightEdge;
    formation.direction = -1;
    formation.descendLeft = DESCEND_STEP;
  } else if (formation.direction < 0 && leftEdge + dx <= left) {
    dx = left - leftEdge;
    formation.direction = 1;
    formation.descendLeft = DESCEND_STEP;
  }
  formation.originX += dx;
}

/**
 * The aliens that can shoot: those with no living alien below them in their column, so they never shoot their own side.
 *
 * @param positions - Every alien's centre, px.
 * @param alive - For each alien, whether it is alive.
 * @param columnHalfWidth - Two aliens share a column when their centres are closer than this horizontally, px.
 * @returns Indices of the aliens in the front line.
 */
export function frontLine(positions: readonly Point[], alive: readonly boolean[], columnHalfWidth: number): number[] {
  const result: number[] = [];
  positions.forEach((position, index) => {
    if (!alive[index]) return;
    const blocked = positions.some((other, j) => j !== index && alive[j] && other.y > position.y && Math.abs(other.x - position.x) < columnHalfWidth);
    if (!blocked) result.push(index);
  });
  return result;
}

/**
 * Picks which alien fires next. Some shots are aimed: the shooter is the one most nearly above the ship; the rest come from
 * a random alien of the front line.
 *
 * @param candidates - Indices of the aliens that may shoot (see `frontLine`).
 * @param positions - Every alien's centre, px.
 * @param targetX - Centre x of the ship, px.
 * @param random - Random source.
 * @param aimChance - Chance (0 to 1) that the shot is aimed.
 * @returns The index of the shooter, or null when there are no candidates.
 */
export function chooseShooter(candidates: readonly number[], positions: readonly Point[], targetX: number, random: Random, aimChance: number): number | null {
  if (candidates.length === 0) return null;
  if (random() < aimChance) {
    return candidates.reduce((best, index) => (Math.abs(positions[index].x - targetX) < Math.abs(positions[best].x - targetX) ? index : best));
  }
  return candidates[Math.floor(random() * candidates.length)];
}

/**
 * Picks `count` of the points at random, keeping them spread out: no two chosen points are closer than a minimum spacing,
 * which starts at what an even spread would allow and is relaxed only as far as needed.
 *
 * @param points - The points to choose from (slot offsets), px.
 * @param count - How many to choose; capped at the number of points.
 * @param random - Random source.
 * @returns Indices of the chosen points, all different.
 */
export function spreadPick(points: readonly Point[], count: number, random: Random): number[] {
  const want = Math.max(0, Math.min(points.length, Math.floor(count)));
  if (want === 0) return [];
  const indices = points.map((_, index) => index);
  if (want === points.length) return indices;
  // Closest spacing of any two points: the grid step.
  let step = Infinity;
  for (let i = 0; i < points.length; i++) {
    for (let j = i + 1; j < points.length; j++) step = Math.min(step, Math.sqrt(distanceSq(points[i].x, points[i].y, points[j].x, points[j].y)));
  }
  // Start at the spacing of an even spread and shrink it until a random greedy pass manages to place every point.
  let spacing = step * Math.sqrt(points.length / want);
  for (;;) {
    for (let attempt = 0; attempt < 12; attempt++) {
      const chosen: number[] = [];
      for (const index of shuffle(random, indices)) {
        const p = points[index];
        if (chosen.every((other) => distanceSq(p.x, p.y, points[other].x, points[other].y) >= spacing * spacing)) chosen.push(index);
        if (chosen.length === want) return chosen;
      }
    }
    spacing *= 0.92;
  }
}
