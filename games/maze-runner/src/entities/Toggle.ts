/**
 * A labelled on/off switch on a button plate: an optional icon and the label on the left, a sliding switch on the right.
 */
import type Phaser from 'phaser';
import { COLOR, labelStyle } from '../style';
import { Button } from './Button';

const TRACK_WIDTH = 64; // length of the switch's track, px
const TRACK_HEIGHT = 30; // height of the track, px; its ends are fully rounded
const KNOB_RADIUS = 11; // px
const TRACK_OFF = 0x546e7a; // track colour while off (grey)
const TRACK_ON = 0x43a047; // track colour while on (green)
const CONTENT_Y = -3; // centre line of the plate's content, px; the plate's darker bottom lip makes its face sit a little high
const EDGE_PADDING = 18; // space between the plate's left and right edges and its content, px

/** Settings for a `Toggle`. */
export interface ToggleOptions {
  width: number; // plate width, px
  height: number; // plate height, px
  label: string; // what the switch turns on and off
  fontSize: number; // label size, px
  color: number; // plate colour as 0xRRGGBB
  icon?: string; // texture key of a small picture shown left of the label
  onToggle: () => void; // called on a full click; the scene flips its setting and calls `setOn`
}

/** An on/off switch. It only shows the state: the scene owns the setting and calls `setOn` whenever it changes. */
export class Toggle extends Button {
  private readonly switchArt: Phaser.GameObjects.Graphics; // the track and its knob, redrawn by `setOn`
  private readonly stateText: Phaser.GameObjects.Text; // "ON" or "OFF", on the part of the track the knob leaves free
  private readonly trackX: number; // x of the track's centre, relative to the plate's centre, px

  /**
   * Draws the plate, the label and the switch (off), and adds the toggle to the scene.
   *
   * @param scene - Scene the toggle is added to.
   * @param x - Centre x in px.
   * @param y - Centre y in px.
   * @param options - Size, label, colour, icon and click handler.
   */
  constructor(scene: Phaser.Scene, x: number, y: number, options: ToggleOptions) {
    // A button without a label of its own: the label goes on the left, leaving room for the switch.
    super(scene, x, y, { width: options.width, height: options.height, label: '', color: options.color, onClick: options.onToggle });
    const left = -options.width / 2; // x of the plate's left edge, px
    let labelX = left + EDGE_PADDING; // x of the label's left edge, px
    if (options.icon) {
      this.add(scene.make.image({ x: labelX + 14, y: CONTENT_Y, key: options.icon }, false).setScale(0.62));
      labelX += 36;
    }
    this.add(scene.make.text({ x: labelX, y: CONTENT_Y, text: options.label, style: labelStyle(options.fontSize) }, false).setOrigin(0, 0.5));

    this.trackX = options.width / 2 - EDGE_PADDING - TRACK_WIDTH / 2;
    this.switchArt = scene.make.graphics({}, false);
    this.stateText = scene.make.text({ x: this.trackX, y: CONTENT_Y, text: '', style: labelStyle(14) }, false).setOrigin(0.5);
    this.add([this.switchArt, this.stateText]);
    this.setOn(false);
  }

  /**
   * Shows the switch on (a green track with the knob at the right end) or off (a grey track with the knob at the left end).
   *
   * @param on - The state to show.
   * @returns This toggle, so calls can be chained.
   */
  setOn(on: boolean): this {
    const radius = TRACK_HEIGHT / 2;
    const left = this.trackX - TRACK_WIDTH / 2;
    const top = CONTENT_Y - radius;
    const travel = TRACK_WIDTH / 2 - radius; // distance from the track's centre to either resting place of the knob, px
    const knobX = this.trackX + (on ? travel : -travel);
    this.switchArt
      .clear()
      .fillStyle(on ? TRACK_ON : TRACK_OFF)
      .fillRoundedRect(left, top, TRACK_WIDTH, TRACK_HEIGHT, radius)
      .lineStyle(3, COLOR.ink)
      .strokeRoundedRect(left, top, TRACK_WIDTH, TRACK_HEIGHT, radius)
      .fillStyle(0xffffff)
      .fillCircle(knobX, CONTENT_Y, KNOB_RADIUS)
      .lineStyle(2, COLOR.ink)
      .strokeCircle(knobX, CONTENT_Y, KNOB_RADIUS);
    // The word sits halfway between the far end of the track and the knob's edge.
    const wordOffset = (TRACK_WIDTH / 2 - travel + KNOB_RADIUS) / 2;
    this.stateText.setText(on ? 'ON' : 'OFF').setX(this.trackX + (on ? -wordOffset : wordOffset));
    return this;
  }
}
