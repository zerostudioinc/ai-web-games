/**
 * Tests for the defensive walls: their shape, how hits wear them down from where they land, crushing and repairs.
 */
import { describe, expect, it } from 'vitest';
import type { WallGrid } from './layout';
import { createRng } from './rng';
import { bunkerShape, createWall, crushWall, damageWall, restoreWall, wallHit } from './walls';

const GRID: WallGrid = { cols: 18, rows: 8, cell: 6 };
const RECT = { x: 100, y: 500, width: 108, height: 48 };

/**
 * Number of cells still standing.
 *
 * @param cells - A wall's cells.
 * @returns How many are true.
 */
const standing = (cells: readonly boolean[]): number => cells.filter(Boolean).length;

describe('bunkerShape', () => {
  it('bevels the top corners and cuts an arch out of the bottom middle', () => {
    const shape = bunkerShape(GRID);
    /**
     * Whether the undamaged wall has a cell.
     *
     * @param col - 0-based column, from the left.
     * @param row - 0-based row, from the top.
     * @returns True when the shape includes that cell.
     */
    const at = (col: number, row: number): boolean => shape[row * GRID.cols + col];
    expect(at(0, 0)).toBe(false); // top-left corner
    expect(at(GRID.cols - 1, 0)).toBe(false); // top-right corner
    expect(at(GRID.cols / 2, 0)).toBe(true); // top middle
    expect(at(GRID.cols / 2, GRID.rows - 1)).toBe(false); // inside the arch
    expect(at(0, GRID.rows - 1)).toBe(true); // bottom-left foot
  });
});

describe('damageWall', () => {
  it('is destroyed by exactly its number of hits, crumbling a little more with each one', () => {
    const wall = createWall(RECT, GRID, 10);
    const random = createRng(5);
    let previous = standing(wall.cells);
    for (let hit = 1; hit <= 10; hit++) {
      const destroyed = damageWall(wall, 1, { x: 100 + hit * 9, y: 500 }, random);
      expect(destroyed).toBe(hit === 10);
      const left = standing(wall.cells);
      expect(left).toBeLessThan(previous);
      // The standing cells always match the hit points left.
      expect(left).toBe(hit === 10 ? 0 : Math.ceil((wall.totalCells * (10 - hit)) / 10));
      previous = left;
    }
    expect(wall.hp).toBe(0);
  });

  it('takes twice as many half-strength hits (the player shooting it)', () => {
    const wall = createWall(RECT, GRID, 10);
    const random = createRng(9);
    let hits = 0;
    while (!damageWall(wall, 0.5, { x: 154, y: 548 }, random)) hits++;
    expect(hits + 1).toBe(20);
  });

  it('knocks out the cells nearest the impact first', () => {
    const wall = createWall(RECT, GRID, 10);
    damageWall(wall, 1, { x: RECT.x + 3, y: RECT.y + 21 }, createRng(1)); // on the left edge
    const leftHalf = wall.cells.filter((alive, index) => !alive && wall.shape[index] && index % GRID.cols < GRID.cols / 2).length;
    const rightHalf = wall.cells.filter((alive, index) => !alive && wall.shape[index] && index % GRID.cols >= GRID.cols / 2).length;
    expect(leftHalf).toBeGreaterThan(0);
    expect(rightHalf).toBe(0);
  });

  it('ignores a zero-damage hit', () => {
    const wall = createWall(RECT, GRID, 15);
    expect(damageWall(wall, 0, { x: 150, y: 500 }, createRng(1))).toBe(false);
    expect(wall.hp).toBe(15);
    expect(standing(wall.cells)).toBe(wall.totalCells);
  });
});

describe('wallHit', () => {
  it('finds the first standing cell in the direction the shot travels', () => {
    const wall = createWall(RECT, GRID, 10);
    // A falling shot over the middle meets the top row; a rising one under the middle meets the first cell above the arch.
    expect(wallHit(wall, { x: 152, y: 480, width: 6, height: 40 }, true)).toEqual({ x: 151, y: 503 });
    const fromBelow = wallHit(wall, { x: 152, y: 500, width: 6, height: 70 }, false);
    expect(fromBelow).toEqual({ x: 151, y: 527 });
    expect(wallHit(wall, { x: 0, y: 0, width: 6, height: 20 }, true)).toBeNull(); // nowhere near
  });

  it('lets a shot through a hole', () => {
    const wall = createWall(RECT, GRID, 10);
    // Knock out the whole column at x 148 to 154.
    for (let row = 0; row < GRID.rows; row++) wall.cells[row * GRID.cols + 8] = false;
    expect(wallHit(wall, { x: 149, y: 480, width: 4, height: 80 }, true)).toBeNull();
  });
});

describe('crushWall and restoreWall', () => {
  it('crushes where an alien marches in, then repairs completely', () => {
    const wall = createWall(RECT, GRID, 10);
    crushWall(wall, { x: 80, y: 480, width: 60, height: 40 });
    expect(standing(wall.cells)).toBeLessThan(wall.totalCells);
    expect(wall.hp).toBeLessThan(10);
    expect(crushWall(wall, { x: 0, y: 0, width: 400, height: 600 })).toBe(true); // all of it
    restoreWall(wall);
    expect(wall.hp).toBe(10);
    expect(wall.cells).toEqual(wall.shape);
  });
});
