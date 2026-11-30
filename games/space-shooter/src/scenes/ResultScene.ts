/**
 * End of a run: victory after the Sun or game over, the final score, whether it earned a place in the top five, and options
 * to play again or return to the menu.
 */
import Phaser from 'phaser';
import { panelImage } from '../assets/panelArt';
import { Button } from '../entities/Button';
import { Starfield } from '../entities/Starfield';
import { TitleBanner } from '../entities/TitleBanner';
import { MAX_FRAME_MS, SceneKey, TextureKey, menuBackgroundKey } from '../config';
import { COLOR, hex, labelStyle, plainStyle } from '../style';
import { DIFFICULTY_SETTINGS } from '../systems/difficulty';
import { formatHighScore, recordScore, type RecordedScore } from '../systems/highScores';
import { onKeyPress } from '../systems/KeyPress';
import { LEVEL_COUNT } from '../systems/levels';
import { MenuPadInput } from '../systems/MenuPadInput';
import { PLANET_LABELS } from '../systems/planets';
import { planetOfLevel, startRun, type RunState } from '../systems/run';
import { formatScore } from '../systems/score';
import { canvasOrientation } from '../systems/screenOrientation';

/** Scene data sent when a run ends: by LevelCompleteScene after the last level (a win) or by PlayScene when the last life is lost. */
export interface ResultData {
  run: RunState; // the run that ended: `total` is the final score; after a defeat `level` is the level being played
  won: boolean; // true when every level was cleared
}

const INPUT_DELAY_MS = 700; // ms after the screen opens during which input is ignored, so the press that ended the run cannot skip it

/** Shows how a run ended, saves its score to the high-score table, and offers Play again or Menu. */
export class ResultScene extends Phaser.Scene {
  private run!: RunState;
  private won = false;
  private recorded!: RecordedScore;
  private title!: TitleBanner;
  private starfield!: Starfield;
  private pad!: MenuPadInput;
  // Time since the screen opened, ms. Counted from frame deltas, since `time.now` can be stale right after a restart.
  private sinceOpenMs = 0;
  // True once the screen has asked for another, so a second press in the same frame cannot start a second one.
  private leaving = false;

  /** Registers the scene under its key. */
  constructor() {
    super(SceneKey.Result);
  }

  /**
   * Stores how the run ended; Phaser calls this before `create()` on every start.
   *
   * @param data - Scene data from LevelCompleteScene (a win) or PlayScene (a defeat).
   */
  init(data: ResultData): void {
    this.run = data.run;
    this.won = data.won;
    this.sinceOpenMs = 0;
    this.leaving = false;
  }

  /** Saves the final score once, then builds the heading, the score card, the high-score note, the buttons and the hint. */
  create(): void {
    const { width, height } = this.scale;
    const cx = width / 2;
    const portrait = canvasOrientation(this) === 'portrait';
    const { difficulty, total, unlimitedLives } = this.run;
    this.recorded = recordScore(difficulty, { score: total, unlimited: unlimitedLives });
    const label = DIFFICULTY_SETTINGS[difficulty].label;

    const backdrop = this.textures.exists(TextureKey.LevelBackground) ? TextureKey.LevelBackground : menuBackgroundKey(canvasOrientation(this));
    this.add.image(0, 0, backdrop).setOrigin(0);
    this.add.rectangle(0, 0, width, height, 0x02030c, 0.5).setOrigin(0);
    this.starfield = new Starfield(this, 50, 0);

    const titleY = portrait ? 230 : 118;
    this.title = new TitleBanner(this, cx, [
      this.won ? { text: 'VICTORY!', y: titleY, size: 104, top: '#fff59d', bottom: '#ff9a1f' } : { text: 'GAME OVER', y: titleY, size: portrait ? 82 : 104, top: '#ffcdd2', bottom: '#e53935' },
    ]);
    const lives = unlimitedLives ? ' with unlimited lives' : '';
    const where = PLANET_LABELS[planetOfLevel(this.run, this.run.level)];
    const subtitle = this.won
      ? `You drove the invaders out of the solar system: all ${LEVEL_COUNT} levels cleared on ${label}${lives}!`
      : `The invaders stopped you at ${where}, level ${this.run.level} of ${LEVEL_COUNT}, on ${label}.`;
    this.add.text(cx, titleY + (portrait ? 116 : 92), subtitle, { ...labelStyle(26), align: 'center', wordWrap: { width: width - 100 } }).setOrigin(0.5);

    // The score card.
    const cardY = portrait ? 560 : 352;
    panelImage(this, cx, cardY, { width: portrait ? 600 : 560, height: 200, radius: 24, border: this.won ? COLOR.gold : COLOR.sky });
    this.add.text(cx, cardY - 54, 'FINAL SCORE', plainStyle(28, hex(COLOR.grey))).setOrigin(0.5);
    this.add.text(cx, cardY + 18, formatScore(total), plainStyle(90, hex(COLOR.gold))).setOrigin(0.5);

    // A new high score is announced in gold; otherwise the best saved score is shown.
    const { rank, top } = this.recorded;
    const note = rank !== null ? `NEW HIGH SCORE!  #${rank + 1} on ${label}` : `Best on ${label}: ${top[0] === undefined ? '-' : formatHighScore(top[0])}`;
    this.add.text(cx, cardY + (portrait ? 170 : 154), note, labelStyle(rank !== null ? 38 : 28, rank !== null ? hex(COLOR.gold) : undefined)).setOrigin(0.5);

    // Play again and Menu: side by side in landscape, stacked in portrait.
    const buttons = portrait
      ? [
          { x: cx, y: 860 },
          { x: cx, y: 970 },
        ]
      : [
          { x: cx - 200, y: 610 },
          { x: cx + 200, y: 610 },
        ];
    new Button(this, buttons[0].x, buttons[0].y, { width: 340, height: 80, label: 'Play again', fontSize: 40, color: 0x69e08a, onClick: () => this.playAgain() });
    new Button(this, buttons[1].x, buttons[1].y, { width: 340, height: 80, label: 'Menu', fontSize: 40, color: 0x90caf9, onClick: () => this.toMenu() });
    this.add.text(cx, portrait ? 1060 : 686, 'Enter or controller A / Start: play again   |   Esc or controller B: menu', { ...labelStyle(18), align: 'center', wordWrap: { width: width - 60 } }).setOrigin(0.5);

    onKeyPress(this, ['ENTER', 'SPACE'], () => this.playAgain());
    onKeyPress(this, ['ESC'], () => this.toMenu());
    this.pad = new MenuPadInput(this);
  }

  /**
   * Per-frame update: animates the title and stars, and acts on controller presses.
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
    if (events.confirm || events.start) this.playAgain();
    if (events.cancel || events.select) this.toMenu();
  }

  /** Starts a fresh run with the same choices and orientation, unless the screen opened a moment ago. */
  private playAgain(): void {
    if (this.sinceOpenMs < INPUT_DELAY_MS || this.leaving) return;
    this.leaving = true;
    this.scene.start(SceneKey.Play, { run: startRun(this.run) });
  }

  /** Returns to the main menu, unless the screen opened a moment ago. */
  private toMenu(): void {
    if (this.sinceOpenMs < INPUT_DELAY_MS || this.leaving) return;
    this.leaving = true;
    this.scene.start(SceneKey.Menu);
  }
}
