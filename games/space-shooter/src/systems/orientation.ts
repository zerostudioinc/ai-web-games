/**
 * Screen orientation. The game picks landscape or portrait from the shape of the window; once a run starts the
 * orientation stays fixed until the player is back on the menu.
 */

/** The two ways the game can be laid out. */
export type Orientation = 'landscape' | 'portrait';

/** A width and height, px. */
export interface Size {
  width: number;
  height: number;
}

/** Logical canvas size of each orientation, px; Phaser scales it to fit the window, keeping its shape. */
export const SCREEN_SIZES: Record<Orientation, Size> = {
  landscape: { width: 1280, height: 720 },
  portrait: { width: 720, height: 1280 },
};

/**
 * The orientation that suits a window or canvas of the given size.
 *
 * @param width - Width, px.
 * @param height - Height, px.
 * @returns 'landscape' when the area is at least as wide as it is tall, otherwise 'portrait'.
 */
export const orientationForSize = (width: number, height: number): Orientation => (width >= height ? 'landscape' : 'portrait');
