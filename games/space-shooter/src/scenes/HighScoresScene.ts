/**
 * High-score screen: the top-5 scores of each difficulty, side by side in landscape and stacked in portrait; scores earned
 * with unlimited lives carry an asterisk. Like the menu, it follows the window's orientation.
 */
import Phaser from 'phaser';
import { panelImage } from '../assets/panelArt';
import { Button } from '../entities/Button';
import { Starfield } from '../entities/Starfield';
import { TitleBanner } from '../entities/TitleBanner';
import { CORNER_BUTTON, DIFFICULTY_COLORS, MAX_FRAME_MS, SceneKey, menuBackgroundKey } from '../config';
import { COLOR, hex, labelStyle, plainStyle } from '../style';
import { DIFFICULTIES, DIFFICULTY_SETTINGS, type Difficulty } from '../systems/difficulty';
import { TOP_SCORE_COUNT, UNLIMITED_MARK, loadTopScores } from '../systems/highScores';
import { onKeyPress } from '../systems/KeyPress';
import { MenuPadInput } from '../systems/MenuPadInput';
import { formatScore } from '../systems/score';
import { canvasOrientation, setCanvasOrientation, windowOrientation } from '../systems/screenOrientation';

const INPUT_DELAY_MS = 400; // ms after the screen opens during which input is ignored, so a key held from the previous screen does nothing
const MEDALS = [0xffd54f, 0xcfd8dc, 0xd7955a, 0x7d8fb3, 0x7d8fb3] as const; // fill of each rank's medal: gold, silver, bronze, then plain

/** The size of the score panels in one orientation, px. */
interface PanelSpec {
  width: number;
  heading: number; // height of the coloured strip holding the difficulty name
  row: number; // height of one score row
  scoreSize: number; // font size of the scores
}

/** Landscape shows three tall panels; portrait stacks three wide, shorter ones. */
const PANELS: Record<'landscape' | 'portrait', PanelSpec> = {
  landscape: { width: 340, heading: 64, row: 66, scoreSize: 40 },
  portrait: { width: 620, heading: 52, row: 44, scoreSize: 32 },
};

/** Shows the saved top-5 scores of every difficulty; Back, Esc, Enter, Space, H or a controller button returns to the menu. */
export class HighScoresScene extends Phaser.Scene {
  private title!: TitleBanner;
  private starfield!: Starfield;
  private pad!: MenuPadInput;
  // Time since the screen opened, ms. Counted from frame deltas, since `time.now` can be stale right after a restart.
  private sinceOpenMs = 0;
  // True once the screen has asked for another, so a second press in the same frame cannot start a second one.
  private leaving = false;

  /** Registers the scene under its key. */
  constructor() {
    super(SceneKey.HighScores);
  }

  /** Restarts the open-time counter; Phaser reuses this scene instance each time the screen opens. */
  init(): void {
    this.sinceOpenMs = 0;
    this.leaving = false;
  }

  /** Matches the canvas to the window, then builds the backdrop, title, one panel per difficulty, the Back button and the hints. */
  create(): void {
    setCanvasOrientation(this, windowOrientation());
    const orientation = canvasOrientation(this);
    const { width, height } = this.scale;
    const cx = width / 2;
    const spec = PANELS[orientation];
    const panelHeight = spec.heading + TOP_SCORE_COUNT * spec.row + 20;

    this.add.image(0, 0, menuBackgroundKey(orientation)).setOrigin(0);
    this.starfield = new Starfield(this, 50, 0);
    this.title = new TitleBanner(this, cx, [{ text: 'HIGH SCORES', y: orientation === 'landscape' ? 106 : 130, size: orientation === 'landscape' ? 92 : 70, top: '#fff59d', bottom: '#ff4fd8' }]);

    DIFFICULTIES.forEach((difficulty, index) => {
      if (orientation === 'landscape') this.drawPanel(cx + (index - 1) * 380, 188, spec, difficulty);
      else this.drawPanel(cx, 222 + index * (panelHeight + 28), spec, difficulty);
    });

    const { width: buttonWidth, height: buttonHeight, fontSize, margin } = CORNER_BUTTON;
    new Button(this, margin + buttonWidth / 2, margin + buttonHeight / 2 - 2, { width: buttonWidth, height: buttonHeight, label: 'Back', fontSize, color: 0x90caf9, onClick: () => this.back() });
    const legendY = orientation === 'landscape' ? 640 : height - 110;
    this.add.text(cx, legendY, `${UNLIMITED_MARK} Played with unlimited lives`, labelStyle(20, hex(COLOR.gold))).setOrigin(0.5);
    this.add.text(cx, legendY + 40, 'Press Esc, Enter or H (or controller A / B / Start) to go back', { ...labelStyle(18), align: 'center', wordWrap: { width: width - 60 } }).setOrigin(0.5);

    onKeyPress(this, ['ESC', 'ENTER', 'SPACE', 'H'], () => this.back());
    this.scale.on(Phaser.Scale.Events.RESIZE, this.onResize, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off(Phaser.Scale.Events.RESIZE, this.onResize, this));
    this.pad = new MenuPadInput(this);
  }

  /**
   * Per-frame update: animates the title and stars, and leaves the screen when a controller button asks to.
   *
   * @param _time - Total elapsed time in ms (unused).
   * @param delta - Time since the previous frame, in ms.
   */
  update(_time: number, delta: number): void {
    const dt = Math.min(delta, MAX_FRAME_MS);
    this.sinceOpenMs += dt;
    this.title.update(dt);
    this.starfield.update(dt);
    const events = this.pad.poll();
    if (events.confirm || events.cancel || events.start || events.select) this.back();
  }

  /**
   * Draws one difficulty's panel: a heading in its colour and one row per rank, filled from the saved scores.
   *
   * @param x - Centre x of the panel, px.
   * @param top - Y of the panel's top edge, px.
   * @param spec - The panel's size.
   * @param difficulty - Difficulty whose table is shown.
   */
  private drawPanel(x: number, top: number, spec: PanelSpec, difficulty: Difficulty): void {
    const height = spec.heading + TOP_SCORE_COUNT * spec.row + 20;
    const left = x - spec.width / 2;
    panelImage(this, x, top + height / 2, { width: spec.width, height, radius: 20, heading: { height: spec.heading, color: DIFFICULTY_COLORS[difficulty] } });
    this.add.text(x, top + spec.heading / 2, DIFFICULTY_SETTINGS[difficulty].label, plainStyle(Math.round(spec.heading * 0.6), hex(COLOR.ink))).setOrigin(0.5);

    const scores = loadTopScores(difficulty);
    for (let rank = 0; rank < TOP_SCORE_COUNT; rank++) {
      const y = top + spec.heading + 10 + rank * spec.row + spec.row / 2;
      const entry = scores[rank];
      const medal = Math.round(spec.row * 0.33);
      this.add.circle(left + 40, y, medal, MEDALS[rank]).setStrokeStyle(3, COLOR.ink);
      this.add.text(left + 40, y, `${rank + 1}`, plainStyle(Math.round(medal * 1.2), hex(COLOR.ink))).setOrigin(0.5);
      this.add.text(left + spec.width - 34, y, entry ? formatScore(entry.score) : '-', plainStyle(spec.scoreSize, entry ? hex(COLOR.cream) : hex(COLOR.grey))).setOrigin(1, 0.5);
      // An unlimited-lives score gets its asterisk in the margin, so the digits of every row stay lined up.
      if (entry?.unlimited) this.add.text(left + spec.width - 32, y - 6, UNLIMITED_MARK, plainStyle(32, hex(COLOR.gold))).setOrigin(0, 0.5);
    }
  }

  /** Returns to the main menu, unless the screen opened less than `INPUT_DELAY_MS` ago. */
  private back(): void {
    if (this.sinceOpenMs < INPUT_DELAY_MS || this.leaving) return;
    this.leaving = true;
    this.scene.start(SceneKey.Menu);
  }

  /** Rebuilds the screen when the window's orientation no longer matches the canvas. */
  private onResize(): void {
    if (this.leaving || windowOrientation() === canvasOrientation(this)) return;
    this.leaving = true;
    this.scene.restart();
  }
}
