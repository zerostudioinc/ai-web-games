/**
 * A main-menu card for one difficulty: its name, what changes on it (lives, alien fire, power-ups, walls, special aliens),
 * the score multiplier and the best score so far. Landscape shows three tall cards side by side; portrait stacks three
 * wide ones.
 */
import Phaser from 'phaser';
import { panelImage } from '../assets/panelArt';
import { DIFFICULTY_COLORS } from '../config';
import { COLOR, hex, plainStyle } from '../style';
import { DIFFICULTY_SETTINGS, type Difficulty } from '../systems/difficulty';
import { formatHighScore, type HighScore } from '../systems/highScores';

/** How a card is laid out: tall (landscape menu) or wide (portrait menu). */
export type CardShape = 'tall' | 'wide';

/** Size of each card shape, px. */
export const CARD_SIZES: Record<CardShape, { width: number; height: number }> = {
  tall: { width: 300, height: 300 },
  wide: { width: 640, height: 206 },
};

const HEADING = { tall: 56, wide: 50 } as const; // height of the coloured heading strip, px
const RING_GAP = 7; // distance from the card edge to the selection ring, px
const SELECTED_SCALE = 1.04; // how much larger the selected card is drawn
/** Text colour of a rule that makes the game easier than Normal, the same, or harder. */
const TONES = { easier: '#7dffa8', same: hex(COLOR.cream), harder: '#ff9e9e' } as const;

/** One line describing a difficulty. */
interface Fact {
  text: string;
  tone: keyof typeof TONES;
}

/**
 * Compares a value with Normal's.
 *
 * @param value - The difficulty's value.
 * @param normal - Normal's value.
 * @param higherIsEasier - True when a larger value helps the player.
 * @returns How the value changes the game.
 */
const compare = (value: number, normal: number, higherIsEasier: boolean): Fact['tone'] =>
  value === normal ? 'same' : value > normal === higherIsEasier ? 'easier' : 'harder';

/**
 * The lines describing a difficulty, coloured by how each one compares with Normal.
 *
 * @param difficulty - The difficulty.
 * @returns Its facts, most important first.
 */
function factsOf(difficulty: Difficulty): Fact[] {
  const s = DIFFICULTY_SETTINGS[difficulty];
  const n = DIFFICULTY_SETTINGS.normal;
  const fire = s.shotSpeedMultiplier;
  return [
    { text: `${s.lives} lives`, tone: compare(s.lives, n.lives, true) },
    { text: fire === 1 ? 'Normal alien fire' : fire < 1 ? `Alien fire at ${Math.round(fire * 100)}%` : `Alien fire +${Math.round((fire - 1) * 100)}%`, tone: compare(fire, n.shotSpeedMultiplier, false) },
    { text: `${s.powerUpsPerLevel} power-ups${s.autoCollect ? ', auto-collect' : ' to catch'}`, tone: compare(s.powerUpsPerLevel, n.powerUpsPerLevel, true) },
    { text: `Walls take ${s.wallHits}${s.playerShotsDamageWalls ? '' : ' alien'} hits`, tone: compare(s.wallHits, n.wallHits, true) },
    { text: `${Math.round(s.specialShare * 100)}% special aliens`, tone: compare(s.specialShare, n.specialShare, false) },
  ];
}

/** A clickable difficulty card. The scene calls `setSelected` to show which card keyboard or controller input would start. */
export class DifficultyCard extends Phaser.GameObjects.Container {
  private readonly ring: Phaser.GameObjects.Graphics; // white outline floating around the card; visible only while selected

  /**
   * Builds the card, adds it to the scene and wires up its pointer events. The card starts unselected.
   *
   * @param scene - Scene the card is added to.
   * @param x - Centre x in px.
   * @param y - Centre y in px.
   * @param shape - Tall (landscape) or wide (portrait).
   * @param difficulty - Which difficulty the card describes.
   * @param best - Best saved entry for this difficulty, or undefined if none yet (shown as a dash).
   * @param onChoose - Runs when the card is clicked or tapped.
   * @param onHover - Runs when the pointer moves onto the card, so the scene can move its selection there.
   */
  constructor(scene: Phaser.Scene, x: number, y: number, shape: CardShape, difficulty: Difficulty, best: HighScore | undefined, onChoose: () => void, onHover: () => void) {
    super(scene, x, y);
    const { width, height } = CARD_SIZES[shape];
    const heading = HEADING[shape];
    const left = -width / 2;
    const top = -height / 2;
    const settings = DIFFICULTY_SETTINGS[difficulty];
    const ink = hex(COLOR.ink);

    this.add(panelImage(scene, 0, 0, { width, height, radius: 22, heading: { height: heading, color: DIFFICULTY_COLORS[difficulty] } }, false));
    this.ring = scene.make.graphics({}, false);
    this.ring.lineStyle(6, 0xffffff).strokeRoundedRect(left - RING_GAP, top - RING_GAP, width + RING_GAP * 2, height + RING_GAP * 2, 28);
    this.add(this.ring);

    /**
     * Makes a text object positioned relative to the card's centre.
     *
     * @param px - X, px from the card's centre.
     * @param py - Y, px from the card's centre.
     * @param content - The text.
     * @param size - Font size, px.
     * @param color - CSS colour.
     * @param originX - Horizontal origin: 0 for left-aligned, 0.5 centred, 1 right-aligned.
     * @returns The text object, not yet added to the card.
     */
    const text = (px: number, py: number, content: string, size: number, color: string, originX = 0.5): Phaser.GameObjects.Text =>
      scene.make.text({ x: px, y: py, text: content, style: plainStyle(size, color) }, false).setOrigin(originX, 0.5);

    const facts = factsOf(difficulty);
    const multiplier = `Score x${settings.scoreMultiplier.toFixed(2)}`;
    const bestText = best ? formatHighScore(best) : '-';
    const bestColor = best ? hex(COLOR.gold) : hex(COLOR.grey);
    if (shape === 'tall') {
      this.add(text(0, top + heading / 2, settings.label.toUpperCase(), 38, ink));
      facts.forEach((fact, index) => this.add(text(0, top + heading + 26 + index * 27, fact.text, 19, TONES[fact.tone])));
      this.add(text(0, top + heading + 26 + facts.length * 27 + 2, multiplier, 19, hex(COLOR.cyan)));
      this.add(text(0, top + height - 52, 'BEST', 16, hex(COLOR.grey)));
      this.add(text(0, top + height - 26, bestText, 32, bestColor));
    } else {
      this.add(text(left + 24, top + heading / 2, settings.label.toUpperCase(), 34, ink, 0));
      this.add(text(width / 2 - 24, top + heading / 2, multiplier, 22, ink, 1));
      // Facts in two columns: three on the left, two on the right, with the best score under the right-hand ones.
      facts.forEach((fact, index) => {
        const column = index < 3 ? 0 : 1;
        const row = index < 3 ? index : index - 3;
        this.add(text(column === 0 ? left + 22 : 10, top + heading + 30 + row * 42, fact.text, 19, TONES[fact.tone], 0));
      });
      this.add(text(10, top + heading + 30 + 2 * 42 + 2, 'BEST', 16, hex(COLOR.grey), 0));
      this.add(text(64, top + heading + 30 + 2 * 42, bestText, 30, bestColor, 0));
    }

    this.setSize(width, height);
    // Container hit areas are measured from the top-left corner, not the centre.
    this.setInteractive({ hitArea: new Phaser.Geom.Rectangle(0, 0, width, height), hitAreaCallback: Phaser.Geom.Rectangle.Contains, useHandCursor: true });
    // Only a press that started on the card and ends on it counts as a choice.
    let pressed = false;
    this.on(Phaser.Input.Events.POINTER_OVER, onHover);
    this.on(Phaser.Input.Events.POINTER_OUT, () => {
      pressed = false;
    });
    this.on(Phaser.Input.Events.POINTER_DOWN, () => {
      pressed = true;
    });
    this.on(Phaser.Input.Events.POINTER_UP, () => {
      if (!pressed) return;
      pressed = false;
      onChoose();
    });

    this.setSelected(false);
    scene.add.existing(this);
  }

  /**
   * Highlights the card with a white ring and a slight enlargement.
   *
   * @param selected - True to highlight the card, false to return it to its normal look.
   */
  setSelected(selected: boolean): void {
    this.ring.setVisible(selected);
    this.setScale(selected ? SELECTED_SCALE : 1);
  }
}
