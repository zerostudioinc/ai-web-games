/**
 * Edge-detected controller input for menu screens, across every connected controller.
 */
import type Phaser from 'phaser';
import { stickDirection } from './stick';

const MAX_PADS = 4; // controller slots that are polled
// Button indices of the standard gamepad mapping.
const CONFIRM_BUTTONS = [0, 2, 3] as const; // A, X and Y; any of them confirms
const CANCEL_BUTTON = 1; // B: backs out, as players expect
const SHOULDER_BUTTONS = [4, 5] as const; // left and right bumpers
const SELECT_BUTTON = 8; // Back / View
const START_BUTTON = 9;

/** The menu actions a controller can trigger. */
const KEYS = ['confirm', 'cancel', 'shoulder', 'select', 'start', 'left', 'right', 'up', 'down'] as const;
/**
 * One flag per menu action: `confirm` is A, X or Y, `cancel` is B, `shoulder` either bumper, `select` and `start` are the
 * Back / View and Start buttons, and the four directions come from the D-pad or the left stick.
 */
export type MenuPadEvents = Record<(typeof KEYS)[number], boolean>;

/**
 * A fresh event set with every action off.
 *
 * @returns An object whose flags are all false.
 */
const noEvents = (): MenuPadEvents => ({ confirm: false, cancel: false, shoulder: false, select: false, start: false, left: false, right: false, up: false, down: false });

/**
 * Reads every connected controller for menu navigation and reports each press once. Call `poll()` every frame, even when
 * the result is unused, so the held-state baseline never goes stale.
 */
export class MenuPadInput {
  private held: MenuPadEvents; // what was held at the previous poll, used to spot new presses

  /**
   * Snapshots what is already held, so a button down when the screen opens is not reported as a press.
   *
   * @param scene - Scene whose gamepad plugin is read.
   */
  constructor(private readonly scene: Phaser.Scene) {
    this.held = this.read();
  }

  /**
   * Which inputs went down since the last call. A held button reports once, not every frame.
   *
   * @returns Flags that are true only for inputs pressed since the previous poll.
   */
  poll(): MenuPadEvents {
    const now = this.read();
    const events = noEvents();
    for (const key of KEYS) events[key] = now[key] && !this.held[key];
    this.held = now;
    return events;
  }

  /**
   * Reads what is held right now, merged across all connected controllers.
   *
   * @returns Flags that are true while any connected controller holds that input.
   */
  private read(): MenuPadEvents {
    const state = noEvents();
    for (let i = 0; i < MAX_PADS; i++) {
      const pad = this.scene.input.gamepad?.getPad(i);
      if (!pad?.connected) continue;
      if (CONFIRM_BUTTONS.some((button) => pad.buttons[button]?.pressed)) state.confirm = true;
      if (pad.buttons[CANCEL_BUTTON]?.pressed) state.cancel = true;
      if (SHOULDER_BUTTONS.some((button) => pad.buttons[button]?.pressed)) state.shoulder = true;
      if (pad.buttons[SELECT_BUTTON]?.pressed) state.select = true;
      if (pad.buttons[START_BUTTON]?.pressed) state.start = true;
      const stick = stickDirection(pad.leftStick.x, pad.leftStick.y);
      if (pad.left || stick === 'left') state.left = true;
      if (pad.right || stick === 'right') state.right = true;
      if (pad.up || stick === 'up') state.up = true;
      if (pad.down || stick === 'down') state.down = true;
    }
    return state;
  }
}
