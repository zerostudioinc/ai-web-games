/**
 * Pause screen: a dimmed overlay with Resume, Restart and Quit choices that mouse, touch, keyboard and controller can all drive.
 * It centres itself on the screen, so it suits both orientations.
 */
import type Phaser from 'phaser';
import { labelStyle } from '../style';
import { Button } from './Button';

const BUTTON_WIDTH = 380; // px
const BUTTON_HEIGHT = 76; // px
const BUTTON_STEP = 100; // distance between the centres of neighbouring buttons, px

/** What each pause-menu choice does when it is picked. */
export interface PauseActions {
  onResume: () => void; // leave the pause menu and carry on playing
  onRestart: () => void; // abandon the run and start a fresh one with the same choices
  onQuit: () => void; // leave the game for the main menu
}

/**
 * Full-screen pause menu with three choices. It starts hidden; the scene opens it with `show` and feeds it keyboard or
 * controller input through `move` and `activateSelected`.
 */
export class PauseOverlay {
  private readonly container: Phaser.GameObjects.Container; // holds everything below, so the menu shows and hides as one
  private readonly buttons: Button[]; // Resume, Restart and Quit, top to bottom
  private readonly dim: Phaser.GameObjects.Rectangle; // translucent layer that darkens the game and blocks clicks to it
  private readonly ring: Phaser.GameObjects.Graphics; // white outline around the highlighted button
  private readonly actions: (() => void)[]; // the choices' handlers, in the same order as `buttons`
  private readonly buttonYs: number[]; // centre y of each button, px
  private readonly centerX: number; // x of the screen's centre line, px
  private selected = 0; // index of the highlighted choice (0 is Resume)

  /**
   * Builds the menu, hidden.
   *
   * @param scene - Scene the overlay is added to.
   * @param actions - What each choice does (see `PauseActions`).
   */
  constructor(scene: Phaser.Scene, { onResume, onRestart, onQuit }: PauseActions) {
    const { width, height } = scene.scale;
    this.centerX = width / 2;
    const cy = height / 2;
    this.actions = [onResume, onRestart, onQuit];
    this.buttonYs = [cy - BUTTON_STEP + 20, cy + 20, cy + BUTTON_STEP + 20];

    // Full-screen dark layer. Interactive so clicks cannot reach the buttons underneath.
    this.dim = scene.add.rectangle(0, 0, width, height, 0x02030c, 0.72).setOrigin(0).setInteractive();
    const title = scene.add.text(this.centerX, cy - 200, 'PAUSED', labelStyle(100)).setOrigin(0.5);
    const hintText = width < height ? 'Esc / P / Start / B: resume\nUp / Down + Enter or A: choose' : 'Esc / P / Start / B: resume  |  Up / Down + Enter or A: choose';
    const hint = scene.add.text(this.centerX, cy + 210, hintText, { ...labelStyle(20), align: 'center' }).setOrigin(0.5);
    const resume = new Button(scene, this.centerX, this.buttonYs[0], { width: BUTTON_WIDTH, height: BUTTON_HEIGHT, label: 'Resume', fontSize: 40, color: 0x69e08a, onClick: onResume });
    const restart = new Button(scene, this.centerX, this.buttonYs[1], { width: BUTTON_WIDTH, height: BUTTON_HEIGHT, label: 'Restart run', fontSize: 36, color: 0xffd54f, onClick: onRestart });
    const quit = new Button(scene, this.centerX, this.buttonYs[2], { width: BUTTON_WIDTH, height: BUTTON_HEIGHT, label: 'Quit to menu', fontSize: 36, color: 0xff9e9e, onClick: onQuit });
    this.ring = scene.add.graphics();
    this.buttons = [resume, restart, quit];
    // The ring is listed before the buttons, so it draws behind them as a halo. Depth 100 is above every other game element.
    this.container = scene.add.container(0, 0, [this.dim, title, hint, this.ring, resume, restart, quit]).setDepth(100);
    this.hide();
  }

  /** Opens the menu with Resume highlighted. */
  show(): void {
    this.selected = 0;
    this.drawRing();
    this.setShown(true);
  }

  /** Closes the menu. */
  hide(): void {
    this.setShown(false);
  }

  /**
   * Moves the highlighted choice for keyboard and controller users. The highlight stops at the first and last choice.
   *
   * @param step - -1 for the choice above, +1 for the one below.
   */
  move(step: number): void {
    this.selected = Math.min(this.actions.length - 1, Math.max(0, this.selected + step));
    this.drawRing();
  }

  /** Runs the highlighted choice, as if its button had been clicked. */
  activateSelected(): void {
    this.actions[this.selected]();
  }

  /** Redraws the white outline around the highlighted button. */
  private drawRing(): void {
    this.ring
      .clear()
      .lineStyle(6, 0xffffff)
      .strokeRoundedRect(this.centerX - BUTTON_WIDTH / 2 - 10, this.buttonYs[this.selected] - BUTTON_HEIGHT / 2 - 10, BUTTON_WIDTH + 20, BUTTON_HEIGHT + 20, 26);
  }

  /**
   * Shows or hides everything, and switches pointer input on the dim layer and the buttons to match, so a hidden menu
   * cannot swallow clicks.
   *
   * @param shown - True to show the menu and accept input, false to hide it and ignore input.
   */
  private setShown(shown: boolean): void {
    this.container.setVisible(shown);
    if (this.dim.input) this.dim.input.enabled = shown;
    for (const button of this.buttons) button.setEnabled(shown);
  }
}
