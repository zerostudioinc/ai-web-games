/**
 * On-screen controls for touch devices: a left and a right arrow to steer and a big fire button. Instead of tracking
 * press and release events, the controls look at every finger on the screen each frame, so several fingers, a finger
 * sliding from one arrow to the other, and a finger lifted off-screen are all handled the same reliable way.
 */
import Phaser from 'phaser';
import { TextureKey } from '../config';
import type { TouchLayout } from '../systems/layout';
import { ARROW_BUTTON_TEXTURE, FIRE_BUTTON_TEXTURE } from '../assets/uiArt';

const DEPTH = 45; // above the battle, below the status bar (50)
const IDLE_ALPHA = 0.78; // opacity of a button that is not being pressed

/** What the touch controls ask for this frame. */
export interface TouchState {
  move: number; // -1 left, 0 still, 1 right
  fire: boolean; // true while fire is held or was tapped since the last frame
}

/** The arrows and fire button, drawn over dimmed backing panels. */
export class TouchControls {
  private readonly scene: Phaser.Scene;
  private readonly layout: TouchLayout;
  private readonly left: Phaser.GameObjects.Image;
  private readonly right: Phaser.GameObjects.Image;
  private readonly fire: Phaser.GameObjects.Image;
  private readonly panels: Phaser.GameObjects.Rectangle[];
  private readonly arrowScale: number; // arrow size relative to its texture
  private readonly fireScale: number; // fire button size relative to its texture
  private fireTapped = false; // a finger went down on fire since the last frame, even if it has already lifted
  private visible = false;

  /**
   * Builds the controls where the layout puts them.
   *
   * @param scene - Scene the controls are added to.
   * @param layout - Where the buttons go.
   * @param visible - Whether they start shown (true on touch devices); `setVisible` can reveal them later.
   */
  constructor(scene: Phaser.Scene, layout: TouchLayout, visible: boolean) {
    this.scene = scene;
    this.layout = layout;
    this.arrowScale = layout.arrowSize / ARROW_BUTTON_TEXTURE;
    this.fireScale = (layout.fireRadius * 2) / FIRE_BUTTON_TEXTURE;
    this.panels = layout.panels.map((panel) => scene.add.rectangle(panel.x, panel.y, panel.width, panel.height, 0x02030c, 0.45).setOrigin(0).setDepth(DEPTH - 1));
    this.left = scene.add.image(layout.left.x, layout.left.y, TextureKey.ArrowButton).setFlipX(true).setScale(this.arrowScale).setDepth(DEPTH);
    this.right = scene.add.image(layout.right.x, layout.right.y, TextureKey.ArrowButton).setScale(this.arrowScale).setDepth(DEPTH);
    this.fire = scene.add.image(layout.fire.x, layout.fire.y, TextureKey.FireButton).setScale(this.fireScale).setDepth(DEPTH);
    // A tap can start and end between two frames; this remembers it.
    scene.input.on(Phaser.Input.Events.POINTER_DOWN, this.onPointerDown, this);
    this.setVisible(visible);
  }

  /**
   * Reads the controls for this frame and shows which buttons are pressed.
   *
   * @returns The steering and fire requested; nothing while the controls are hidden.
   */
  sample(): TouchState {
    let left = false;
    let right = false;
    let fire = this.fireTapped;
    this.fireTapped = false;
    if (this.visible) {
      for (const pointer of this.scene.input.manager.pointers) {
        if (!pointer.isDown) continue;
        if (this.onArrow(pointer, this.layout.left)) left = true;
        if (this.onArrow(pointer, this.layout.right)) right = true;
        if (this.onFire(pointer)) fire = true;
      }
    }
    this.left.setScale(this.arrowScale * (left ? 0.92 : 1)).setAlpha(left ? 1 : IDLE_ALPHA);
    this.right.setScale(this.arrowScale * (right ? 0.92 : 1)).setAlpha(right ? 1 : IDLE_ALPHA);
    this.fire.setScale(this.fireScale * (fire ? 0.93 : 1)).setAlpha(fire ? 1 : IDLE_ALPHA);
    return { move: (right ? 1 : 0) - (left ? 1 : 0), fire: this.visible && fire };
  }

  /**
   * Shows or hides the controls.
   *
   * @param visible - True to show them and read them, false to hide them and ignore them.
   */
  setVisible(visible: boolean): void {
    this.visible = visible;
    for (const part of [this.left, this.right, this.fire, ...this.panels]) part.setVisible(visible);
    if (!visible) this.fireTapped = false;
  }

  /** Forgets a pending tap, e.g. when the game pauses, so nothing fires when it resumes. */
  release(): void {
    this.fireTapped = false;
  }

  /** Stops listening for taps; call when the scene shuts down. */
  destroy(): void {
    this.scene.input.off(Phaser.Input.Events.POINTER_DOWN, this.onPointerDown, this);
  }

  /**
   * Remembers a tap on the fire button.
   *
   * @param pointer - The pointer that went down.
   */
  private onPointerDown(pointer: Phaser.Input.Pointer): void {
    if (this.visible && this.onFire(pointer)) this.fireTapped = true;
  }

  /**
   * Whether a pointer is on an arrow. The touch area is a little larger than the drawn button, which forgives a slightly
   * missed thumb.
   *
   * @param pointer - The pointer.
   * @param centre - The arrow's centre.
   * @returns True when the pointer is over it.
   */
  private onArrow(pointer: Phaser.Input.Pointer, centre: { x: number; y: number }): boolean {
    const half = this.layout.arrowSize * 0.6;
    return Math.abs(pointer.x - centre.x) <= half && Math.abs(pointer.y - centre.y) <= half;
  }

  /**
   * Whether a pointer is on the fire button (again a little larger than drawn).
   *
   * @param pointer - The pointer.
   * @returns True when the pointer is over it.
   */
  private onFire(pointer: Phaser.Input.Pointer): boolean {
    return Math.hypot(pointer.x - this.layout.fire.x, pointer.y - this.layout.fire.y) <= this.layout.fireRadius * 1.15;
  }
}
