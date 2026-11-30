/**
 * Draws the defensive walls from the battle state as blocks of small cells. Their colour fades from a healthy green toward
 * a hot orange as they wear down, and a wall is redrawn only when its cells change.
 */
import type Phaser from 'phaser';
import { COLOR, mix } from '../style';
import { wallHealth, type WallState } from '../systems/walls';

const HEALTHY = 0x3fe0a8; // colour of an undamaged wall
const CRITICAL = 0xff7a3d; // colour of a wall about to give way
const DEPTH = 5; // draw order: above the backdrop, below the aliens

/** One wall's drawing and the version of its cells it shows. */
interface WallSprite {
  graphics: Phaser.GameObjects.Graphics;
  version: number;
}

/** The walls' drawings, in the battle's wall order. */
export class WallView {
  private readonly walls: WallSprite[];

  /**
   * Creates a drawing for every wall.
   *
   * @param scene - Scene the walls are added to.
   * @param walls - The battle's walls.
   */
  constructor(scene: Phaser.Scene, walls: readonly WallState[]) {
    this.walls = walls.map(() => ({ graphics: scene.add.graphics().setDepth(DEPTH), version: -1 }));
  }

  /**
   * Redraws any wall whose cells have changed since it was last drawn. Call once per frame.
   *
   * @param walls - The battle's walls, in the same order as when the view was made.
   */
  update(walls: readonly WallState[]): void {
    walls.forEach((wall, index) => {
      const sprite = this.walls[index];
      if (!sprite || sprite.version === wall.version) return;
      sprite.version = wall.version;
      this.draw(sprite.graphics, wall);
    });
  }

  /**
   * Draws one wall: each standing cell as a block in the wall's health colour, a little lighter or darker block by block,
   * with a bright top edge and a dark lower edge that give it depth.
   *
   * @param g - The wall's graphics object.
   * @param wall - The wall.
   */
  private draw(g: Phaser.GameObjects.Graphics, wall: WallState): void {
    g.clear();
    const base = mix(CRITICAL, HEALTHY, wallHealth(wall));
    const { rect, grid } = wall;
    for (let row = 0; row < grid.rows; row++) {
      for (let col = 0; col < grid.cols; col++) {
        const index = row * grid.cols + col;
        if (!wall.cells[index]) continue;
        const x = rect.x + col * grid.cell;
        const y = rect.y + row * grid.cell;
        // A fixed pattern of slightly lighter and darker blocks, so the wall looks built rather than flat.
        const variation = ((index * 37) % 7) / 7;
        g.fillStyle(mix(base, variation > 0.5 ? 0xffffff : COLOR.ink, 0.08 + 0.1 * Math.abs(variation - 0.5)));
        g.fillRect(x, y, grid.cell, grid.cell);
        // A cell with nothing above it catches the light; one with nothing below it is in shadow.
        if (row === 0 || !wall.cells[index - grid.cols]) {
          g.fillStyle(0xffffff, 0.45);
          g.fillRect(x, y, grid.cell, 1.5);
        }
        if (row === grid.rows - 1 || !wall.cells[index + grid.cols]) {
          g.fillStyle(COLOR.ink, 0.5);
          g.fillRect(x, y + grid.cell - 1.5, grid.cell, 1.5);
        }
      }
    }
  }
}
