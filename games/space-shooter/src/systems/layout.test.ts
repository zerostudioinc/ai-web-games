/**
 * Tests for the play-screen layout of both orientations: the formation, the walls, the ship's lane and the room kept for
 * the touch buttons.
 */
import { describe, expect, it } from 'vitest';
import { rectsOverlap } from './geometry';
import { ALIEN_COUNT, formationSlots, playLayout, type PlayLayout } from './layout';
import { orientationForSize, type Orientation } from './orientation';

const ORIENTATIONS: readonly Orientation[] = ['landscape', 'portrait'];

/**
 * Every layout the game can use.
 *
 * @returns The landscape and portrait layouts, each with and without the touch buttons.
 */
const everyLayout = (): PlayLayout[] => ORIENTATIONS.flatMap((orientation) => [playLayout(orientation, false), playLayout(orientation, true)]);

describe('orientationForSize', () => {
  it('is landscape for a wide or square area and portrait for a tall one', () => {
    expect(orientationForSize(1920, 1080)).toBe('landscape');
    expect(orientationForSize(800, 800)).toBe('landscape');
    expect(orientationForSize(390, 844)).toBe('portrait');
  });
});

describe('formationSlots', () => {
  it('centres a shorter row under the widest one', () => {
    const slots = formationSlots([3, 2], { x: 10, y: 20 });
    expect(slots).toEqual([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 20, y: 0 },
      { x: 5, y: 20 },
      { x: 15, y: 20 },
    ]);
  });
});

describe('playLayout', () => {
  it('always has a 50-alien formation that starts inside the field', () => {
    for (const layout of everyLayout()) {
      expect(layout.slots).toHaveLength(ALIEN_COUNT);
      const xs = layout.slots.map((slot) => layout.formationStart.x + slot.x);
      expect(Math.min(...xs)).toBeGreaterThan(layout.field.x);
      expect(Math.max(...xs)).toBeLessThan(layout.field.x + layout.field.width);
      // Centred: as much room on the left as on the right.
      expect(Math.min(...xs) - layout.field.x).toBeCloseTo(layout.field.x + layout.field.width - Math.max(...xs));
    }
  });

  it('lays the aliens and walls out differently in each orientation', () => {
    const landscape = playLayout('landscape', false);
    const portrait = playLayout('portrait', false);
    // Portrait's walls are narrower.
    expect(portrait.walls[0].width).toBeLessThan(landscape.walls[0].width);
    // Portrait's taller honeycomb has more rows, and its rows are offset from each other.
    /**
     * Number of rows in a layout's formation.
     *
     * @param layout - The layout.
     * @returns How many different slot heights it has.
     */
    const rows = (layout: PlayLayout): number => new Set(layout.slots.map((slot) => slot.y)).size;
    expect(rows(portrait)).toBeGreaterThan(rows(landscape));
    expect(portrait.slots.some((slot) => slot.x % portrait.slotSpacing.x !== 0)).toBe(true);
    // Portrait gives the ship a narrower lane, which makes it harder.
    expect(portrait.lane.right - portrait.lane.left).toBeLessThan(landscape.lane.right - landscape.lane.left);
  });

  it('starts the ship in a gap between walls, so its first shots are not wasted on its own cover', () => {
    for (const layout of everyLayout()) {
      const start = (layout.lane.left + layout.lane.right) / 2;
      const shipHalfWidth = 30;
      for (const wall of layout.walls) expect(start + shipHalfWidth <= wall.x || start - shipHalfWidth >= wall.x + wall.width).toBe(true);
    }
  });

  it('keeps every wall inside the lane, apart from the others and between the formation and the ship', () => {
    for (const layout of everyLayout()) {
      const formationBottom = layout.formationStart.y + Math.max(...layout.slots.map((slot) => slot.y));
      layout.walls.forEach((wall, index) => {
        expect(wall.x).toBeGreaterThanOrEqual(layout.lane.left - wall.width / 2);
        expect(wall.x + wall.width).toBeLessThanOrEqual(layout.lane.right + wall.width / 2);
        expect(wall.y).toBeGreaterThan(formationBottom);
        expect(wall.y + wall.height).toBeLessThan(layout.shipY);
        for (const other of layout.walls.slice(index + 1)) expect(rectsOverlap(wall, other)).toBe(false);
      });
      expect(layout.wallTop).toBe(layout.walls[0].y);
      // The invasion line is below the walls and above the ship.
      expect(layout.invasionY).toBeGreaterThan(layout.wallTop);
      expect(layout.invasionY).toBeLessThan(layout.shipY);
    }
  });

  it('keeps the touch buttons clear of the ship and its lane', () => {
    for (const orientation of ORIENTATIONS) {
      const layout = playLayout(orientation, true);
      const touch = layout.touch;
      expect(touch).not.toBeNull();
      if (!touch) continue;
      const half = touch.arrowSize / 2;
      if (orientation === 'landscape') {
        // In the side gutters, beside the lane.
        expect(touch.right.x + half).toBeLessThan(layout.lane.left);
        expect(touch.fire.x - touch.fireRadius).toBeGreaterThan(layout.lane.right);
      } else {
        // In the strip under the field.
        const fieldBottom = layout.field.y + layout.field.height;
        expect(touch.left.y - half).toBeGreaterThanOrEqual(fieldBottom);
        expect(touch.fire.y - touch.fireRadius).toBeGreaterThanOrEqual(fieldBottom);
      }
    }
    expect(playLayout('landscape', false).touch).toBeNull();
  });

  it('scales alien shots so they take about as long to fall in every layout', () => {
    expect(playLayout('landscape', false).shotSpeedScale).toBeCloseTo(1);
    for (const layout of everyLayout()) {
      const fall = layout.shipY - (layout.formationStart.y + Math.max(...layout.slots.map((slot) => slot.y)));
      expect(fall / layout.shotSpeedScale).toBeCloseTo(338);
    }
  });
});
