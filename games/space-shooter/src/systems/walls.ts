/**
 * Defensive walls. Each wall is a classic bunker shape built from a grid of small cells. It can take a set number of hits:
 * every hit knocks out the cells nearest the impact, in proportion to the damage, so the wall visibly crumbles from where it
 * is shot, and it is gone once its hit points run out. A shot passing through a hole hits nothing.
 */
import type { Point, Rect } from './geometry';
import type { WallGrid } from './layout';
import type { Random } from './rng';

/** One wall's state. */
export interface WallState {
  rect: Rect; // where the wall stands, px
  grid: WallGrid; // its cell grid
  shape: readonly boolean[]; // which cells the undamaged wall has, row by row (top row first)
  cells: boolean[]; // which of those cells are still standing
  totalCells: number; // cells of the undamaged wall
  maxHp: number; // hits an undamaged wall takes
  hp: number; // hits left; the wall is gone once this reaches 0
  version: number; // goes up whenever cells change, so a view knows to redraw
}

/**
 * The bunker shape: the full grid with its two top corners bevelled off and a rounded arch cut out of the middle of the bottom.
 *
 * @param grid - The cell grid.
 * @returns For each cell, row by row, whether the undamaged wall has it.
 */
export function bunkerShape(grid: WallGrid): boolean[] {
  const { cols, rows } = grid;
  const bevel = Math.round(rows * 0.4); // cells cut off each top corner, along its diagonal
  const archRadius = cols * 0.18; // radius of the arch, in cells
  const shape: boolean[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const inBevel = col + row < bevel || cols - 1 - col + row < bevel;
      // Distance from the cell's centre to the middle of the bottom edge, in cells.
      const archDistance = Math.hypot(col + 0.5 - cols / 2, row + 0.5 - rows);
      shape.push(!inBevel && archDistance > archRadius);
    }
  }
  return shape;
}

/**
 * Builds an undamaged wall.
 *
 * @param rect - Where the wall stands, px; it should be `grid.cols` x `grid.rows` cells.
 * @param grid - The cell grid.
 * @param maxHp - Hits the wall takes before it is destroyed.
 * @returns The wall at full strength.
 */
export function createWall(rect: Rect, grid: WallGrid, maxHp: number): WallState {
  const shape = bunkerShape(grid);
  return { rect, grid, shape, cells: [...shape], totalCells: shape.filter(Boolean).length, maxHp, hp: maxHp, version: 0 };
}

/**
 * Whether a wall still stands.
 *
 * @param wall - The wall.
 * @returns True while it has hit points left.
 */
export const isStanding = (wall: WallState): boolean => wall.hp > 0;

/**
 * The fraction of hit points a wall has left.
 *
 * @param wall - The wall.
 * @returns From 0 (destroyed) to 1 (undamaged).
 */
export const wallHealth = (wall: WallState): number => wall.hp / wall.maxHp;

/**
 * Finds where a shot sweeping over `area` first meets the wall's standing cells.
 *
 * @param wall - The wall.
 * @param area - The area the shot covered this step, px.
 * @param fromAbove - True for a shot falling down onto the wall (an alien's), false for one rising up into it (the player's).
 * @returns The centre of the first standing cell the shot meets (the top-most when falling, the bottom-most when rising), or
 *   null when it meets none.
 */
export function wallHit(wall: WallState, area: Rect, fromAbove: boolean): Point | null {
  if (!isStanding(wall)) return null;
  const { rect, grid } = wall;
  // The range of cells the area overlaps, clamped to the grid.
  const firstCol = Math.max(0, Math.floor((area.x - rect.x) / grid.cell));
  const lastCol = Math.min(grid.cols - 1, Math.ceil((area.x + area.width - rect.x) / grid.cell) - 1);
  const firstRow = Math.max(0, Math.floor((area.y - rect.y) / grid.cell));
  const lastRow = Math.min(grid.rows - 1, Math.ceil((area.y + area.height - rect.y) / grid.cell) - 1);
  if (firstCol > lastCol || firstRow > lastRow) return null;
  // Scan rows in the direction the shot travels, so the first standing cell found is the one it meets first.
  for (let step = 0; step <= lastRow - firstRow; step++) {
    const row = fromAbove ? firstRow + step : lastRow - step;
    for (let col = firstCol; col <= lastCol; col++) {
      if (wall.cells[row * grid.cols + col]) return { x: rect.x + (col + 0.5) * grid.cell, y: rect.y + (row + 0.5) * grid.cell };
    }
  }
  return null;
}

/**
 * Takes hit points off a wall and knocks out the cells nearest the impact, so the standing cells always match the hit
 * points left. A wall whose hit points run out loses every cell.
 *
 * @param wall - The wall; it is modified.
 * @param amount - Hit points to take off: 1 for an alien shot, less for the player's own shots.
 * @param impact - Where the shot struck, px.
 * @param random - Random source that roughens the crater's edge.
 * @returns True when this hit destroyed the wall.
 */
export function damageWall(wall: WallState, amount: number, impact: Point, random: Random): boolean {
  if (!isStanding(wall) || amount <= 0) return false;
  wall.hp = Math.max(0, wall.hp - amount);
  wall.version++;
  if (wall.hp <= 0) {
    wall.cells.fill(false);
    return true;
  }
  // Cells the wall should keep for the hit points it has left; the rest go, nearest the impact first.
  const keep = Math.ceil(wall.totalCells * wallHealth(wall));
  const standing = wall.cells.flatMap((alive, index) => (alive ? [index] : []));
  const remove = standing.length - keep;
  if (remove <= 0) return false;
  const { rect, grid } = wall;
  /**
   * Distance from a cell to the impact, roughened by up to one cell so craters are not perfect circles.
   *
   * @param index - Cell index, row by row.
   * @returns The distance, px.
   */
  const distance = (index: number): number => {
    const x = rect.x + ((index % grid.cols) + 0.5) * grid.cell;
    const y = rect.y + (Math.floor(index / grid.cols) + 0.5) * grid.cell;
    return Math.hypot(x - impact.x, y - impact.y) + random() * grid.cell;
  };
  const byDistance = standing.map((index) => ({ index, distance: distance(index) })).sort((a, b) => a.distance - b.distance);
  for (const { index } of byDistance.slice(0, remove)) wall.cells[index] = false;
  return false;
}

/**
 * Crushes the part of a wall an alien has marched into: every standing cell under `area` is knocked out, and the hit points
 * drop to match what is left.
 *
 * @param wall - The wall; it is modified.
 * @param area - The alien's area, px.
 * @returns True when this destroyed the wall.
 */
export function crushWall(wall: WallState, area: Rect): boolean {
  if (!isStanding(wall)) return false;
  const { rect, grid } = wall;
  let changed = false;
  for (let row = 0; row < grid.rows; row++) {
    for (let col = 0; col < grid.cols; col++) {
      const index = row * grid.cols + col;
      if (!wall.cells[index]) continue;
      const x = rect.x + col * grid.cell;
      const y = rect.y + row * grid.cell;
      // The cell is crushed when it overlaps the area.
      if (x < area.x + area.width && area.x < x + grid.cell && y < area.y + area.height && area.y < y + grid.cell) {
        wall.cells[index] = false;
        changed = true;
      }
    }
  }
  if (!changed) return false;
  wall.version++;
  const left = wall.cells.filter(Boolean).length;
  // Hit points follow the cells that are left, so a half-crushed wall is half as strong.
  wall.hp = left === 0 ? 0 : Math.min(wall.hp, (wall.maxHp * left) / wall.totalCells);
  return wall.hp === 0;
}

/**
 * Repairs a wall to its undamaged state, even one that was destroyed (the Fortify power-up).
 *
 * @param wall - The wall; it is modified.
 */
export function restoreWall(wall: WallState): void {
  wall.cells = [...wall.shape];
  wall.hp = wall.maxHp;
  wall.version++;
}
