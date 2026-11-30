/**
 * Decides whether the play screen keeps room for the on-screen touch buttons.
 */

/**
 * Whether the device is driven mainly by touch, like a phone or a tablet. A touchscreen laptop is driven mainly by its mouse
 * or trackpad, so its touch support alone does not count: it keeps the full-width layout and shows the buttons over the field
 * if the screen is ever touched.
 *
 * @param touchSupported - Whether the browser reports touch input at all (Phaser's `device.input.touch`).
 * @returns True when room should be kept for the touch buttons.
 */
export function prefersTouchControls(touchSupported: boolean): boolean {
  if (!touchSupported) return false;
  // `pointer: coarse` describes the primary pointer: a finger on phones and tablets, a mouse or trackpad on laptops.
  return typeof window.matchMedia !== 'function' || window.matchMedia('(pointer: coarse)').matches;
}
