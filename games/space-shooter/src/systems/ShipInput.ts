/**
 * Gathers everything that can fly the ship into one steering value and one fire flag per frame: the arrow keys or A / D,
 * Space, Up or W to fire, any connected controller (D-pad or left stick to steer; D-pad up, a face button, the right bumper
 * or trigger to fire) and the touch controls. Pausing (Esc, P or a controller's Start) is read by the scene instead.
 */
import Phaser from 'phaser';
import type { BattleInput } from './battle';
import { stickAxis } from './stick';

const { KeyCodes } = Phaser.Input.Keyboard;
const MAX_PADS = 4; // controller slots that are polled
const FIRE_BUTTONS = [0, 1, 2, 3, 5, 7] as const; // A, B, X, Y, right bumper and right trigger in the standard mapping
const LEFT_KEYS = [KeyCodes.LEFT, KeyCodes.A] as const;
const RIGHT_KEYS = [KeyCodes.RIGHT, KeyCodes.D] as const;
const FIRE_KEYS = [KeyCodes.SPACE, KeyCodes.UP, KeyCodes.W] as const;

/** Reads the player's controls. */
export class ShipInput {
  private readonly left: Phaser.Input.Keyboard.Key[];
  private readonly right: Phaser.Input.Keyboard.Key[];
  private readonly fire: Phaser.Input.Keyboard.Key[];
  private fireTapped = false; // a fire key went down since the last frame, even if it is already up again
  private suppressed = true; // true until every fire input has been let go, so a press carried over from a menu does not shoot

  /**
   * Registers the keys and starts listening for quick fire taps.
   *
   * @param scene - Scene whose keyboard and gamepad plugins are used.
   * @param touch - Reads the touch controls for this frame.
   */
  constructor(
    private readonly scene: Phaser.Scene,
    private readonly touch: () => BattleInput,
  ) {
    const keyboard = scene.input.keyboard;
    /**
     * Registers a group of keys.
     *
     * @param codes - Key codes.
     * @returns The keys; empty when keyboard input is unavailable.
     */
    const keys = (codes: readonly number[]): Phaser.Input.Keyboard.Key[] => (keyboard ? codes.map((code) => keyboard.addKey(code)) : []);
    this.left = keys(LEFT_KEYS);
    this.right = keys(RIGHT_KEYS);
    this.fire = keys(FIRE_KEYS);
    for (const key of this.fire) key.on(Phaser.Input.Keyboard.Events.DOWN, this.onFireKey, this);
  }

  /**
   * Reads every source for this frame.
   *
   * @returns Steering from -1 (full left) to 1 (full right), and whether fire is held or was tapped.
   */
  read(): BattleInput {
    const touch = this.touch();
    let move = touch.move;
    let fire = touch.fire || this.fireTapped || this.fire.some((key) => key.isDown);
    this.fireTapped = false;
    if (this.left.some((key) => key.isDown)) move -= 1;
    if (this.right.some((key) => key.isDown)) move += 1;

    // Phaser keeps the last reading of a controller that was switched off, which would hold an input for good, so the
    // browser's own list says which controllers are really there.
    const listed = typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : [];
    for (let slot = 0; slot < MAX_PADS; slot++) {
      const pad = this.scene.input.gamepad?.getPad(slot);
      if (!pad?.connected || !listed[slot]?.connected) continue;
      if (pad.left) move -= 1;
      if (pad.right) move += 1;
      move += stickAxis(pad.leftStick.x);
      // Like the Up key, the D-pad's up fires, so the game can be played with the directional pad alone.
      if (pad.up || FIRE_BUTTONS.some((button) => pad.buttons[button]?.pressed)) fire = true;
    }

    // Fire held over from the screen before (such as Space or A pressed to start) must be let go once before it counts.
    if (this.suppressed) {
      if (!fire) this.suppressed = false;
      fire = false;
    }
    return { move: Math.max(-1, Math.min(1, move)), fire };
  }

  /** Forgets held and tapped fire until it is let go, e.g. after the pause menu, so the press that resumed does not shoot. */
  discard(): void {
    this.fireTapped = false;
    this.suppressed = true;
  }

  /** Hands the keys back, so none stays registered after the scene ends. */
  dispose(): void {
    const keyboard = this.scene.input.keyboard;
    for (const key of [...this.left, ...this.right, ...this.fire]) {
      key.off(Phaser.Input.Keyboard.Events.DOWN, this.onFireKey, this);
      keyboard?.removeKey(key, true);
    }
  }

  /** Remembers a fire press, so a tap shorter than a frame still fires. */
  private onFireKey(): void {
    this.fireTapped = true;
  }
}
