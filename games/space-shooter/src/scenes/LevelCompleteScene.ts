/**
 * Level-complete screen, shown after each cleared level: the clear time against par and how the level's score was worked
 * out, a few stats, and the way on to the next planet (or to the final result after the Sun).
 */
import Phaser from 'phaser';
import { panelImage } from '../assets/panelArt';
import { Button } from '../entities/Button';
import { Starfield } from '../entities/Starfield';
import { TitleBanner } from '../entities/TitleBanner';
import { MAX_FRAME_MS, SceneKey, TextureKey, menuBackgroundKey } from '../config';
import { COLOR, hex, labelStyle, plainStyle } from '../style';
import type { BattleStats } from '../systems/battle';
import { DIFFICULTY_SETTINGS } from '../systems/difficulty';
import { onKeyPress } from '../systems/KeyPress';
import { MenuPadInput } from '../systems/MenuPadInput';
import { PLANET_LABELS, type PlanetId } from '../systems/planets';
import { isRunComplete, planetOfLevel, type RunState } from '../systems/run';
import { formatScore, formatTime, type LevelScore } from '../systems/score';
import { canvasOrientation } from '../systems/screenOrientation';
import type { PlaySceneData } from './PlayScene';
import type { ResultData } from './ResultScene';

/** Scene data sent by PlayScene when every alien of a level is destroyed. */
export interface LevelCompleteData {
  run: RunState; // the run after the cleared level was added to it: the level counter has moved on and the total includes this level
  level: number; // 1-based number of the level just cleared
  planet: PlanetId; // where it was fought
  elapsedMs: number; // time it took to destroy every alien, ms
  score: LevelScore; // how the level's points were worked out
  stats: BattleStats; // shots, hits, lives lost and power-ups collected on the level
}

const INPUT_DELAY_MS = 700; // ms after the screen opens during which input is ignored, so the press that ended the level cannot skip it

/** Summary of the level just cleared; continues to the next level, or to the final result after the last one. */
export class LevelCompleteScene extends Phaser.Scene {
  private summary!: LevelCompleteData; // the cleared level's data; not called `data`, which Phaser scenes already use
  private title!: TitleBanner;
  private starfield!: Starfield;
  private pad!: MenuPadInput;
  // Time since the screen opened, ms. Counted from frame deltas, since `time.now` can be stale right after a restart.
  private sinceOpenMs = 0;
  // True once the screen has moved on, so a second press in the same frame cannot start the next screen twice.
  private leaving = false;

  /** Registers the scene under its key. */
  constructor() {
    super(SceneKey.LevelComplete);
  }

  /**
   * Stores the cleared level's data and restarts the open-time counter; Phaser calls this before `create()` on every start.
   *
   * @param data - Scene data from PlayScene (see `LevelCompleteData`).
   */
  init(data: LevelCompleteData): void {
    this.summary = data;
    this.sinceOpenMs = 0;
    this.leaving = false;
  }

  /** Builds the dimmed backdrop, the heading, the score card, the stats, the continue button and the key hint. */
  create(): void {
    const { width, height } = this.scale;
    const cx = width / 2;
    const portrait = canvasOrientation(this) === 'portrait';
    const { run, level, planet, elapsedMs, score, stats } = this.summary;

    // The level's own backdrop, dimmed, keeps the sense of where the battle just was.
    const backdrop = this.textures.exists(TextureKey.LevelBackground) ? TextureKey.LevelBackground : menuBackgroundKey(canvasOrientation(this));
    this.add.image(0, 0, backdrop).setOrigin(0);
    this.add.rectangle(0, 0, width, height, 0x02030c, 0.55).setOrigin(0);
    this.starfield = new Starfield(this, 40, 0);
    this.title = new TitleBanner(
      this,
      cx,
      portrait
        ? [
            { text: `LEVEL ${level}`, y: 150, size: 84, top: '#fff59d', bottom: '#ff9a1f' },
            { text: 'CLEARED!', y: 244, size: 84, top: '#fff59d', bottom: '#ff4fd8' },
          ]
        : [{ text: `LEVEL ${level} CLEARED!`, y: 84, size: 72, top: '#fff59d', bottom: '#ff4fd8' }],
    );

    // The score card: the workings, a divider, then this level's points and the running total.
    const card = portrait ? { top: 318, width: 640, height: 430 } : { top: 140, width: 620, height: 404 };
    panelImage(this, cx, card.top + card.height / 2, { width: card.width, height: card.height, radius: 24 });
    const left = cx - card.width / 2 + 36;
    const right = cx + card.width / 2 - 36;
    const cream = hex(COLOR.cream);
    const rows: [string, string][] = [
      ['Clear time', formatTime(elapsedMs)],
      ['Par time', formatTime(score.parMs)],
      [`Level ${level} value`, formatScore(score.base)],
      ['Speed bonus', `x${score.timeFactor.toFixed(2)}`],
      [`${DIFFICULTY_SETTINGS[run.difficulty].label} mode`, `x${score.difficultyMultiplier.toFixed(2)}`],
    ];
    rows.forEach(([label, value], index) => {
      const y = card.top + 42 + index * 44;
      this.add.text(left, y, label, plainStyle(28, cream)).setOrigin(0, 0.5);
      this.add.text(right, y, value, plainStyle(28, cream)).setOrigin(1, 0.5);
    });
    const dividerY = card.top + 42 + rows.length * 44 - 10;
    this.add.rectangle(cx, dividerY, right - left, 3, COLOR.sky, 0.6);
    this.add.text(left, dividerY + 46, 'Level score', plainStyle(34, cream)).setOrigin(0, 0.5);
    this.add.text(right, dividerY + 46, `+${formatScore(score.points)}`, plainStyle(50, hex(COLOR.gold))).setOrigin(1, 0.5);
    this.add.text(left, dividerY + 100, 'Total score', plainStyle(28, cream)).setOrigin(0, 0.5);
    this.add.text(right, dividerY + 100, formatScore(run.total), plainStyle(34, cream)).setOrigin(1, 0.5);

    // A line of stats under the card.
    const accuracy = stats.beams > 0 ? Math.round((100 * stats.hits) / stats.beams) : 0;
    const lost = run.unlimitedLives ? '' : `   |   Ships lost ${stats.livesLost}`;
    const statsY = card.top + card.height + (portrait ? 44 : 30);
    this.add.text(cx, statsY, `${PLANET_LABELS[planet]}   |   Accuracy ${accuracy}%   |   Power-ups ${stats.powerUpsCollected}${lost}`, { ...labelStyle(22, hex(COLOR.sky)), align: 'center', wordWrap: { width: width - 60 } }).setOrigin(0.5);

    // `run` is already on the next level, so it is complete after the Sun, when the next stop is the result screen.
    const last = isRunComplete(run);
    const buttonY = statsY + (portrait ? 96 : 66);
    new Button(this, cx, buttonY, {
      width: 400,
      height: 76,
      label: last ? 'See results' : `Next: ${PLANET_LABELS[planetOfLevel(run, run.level)]}`,
      fontSize: 36,
      color: 0x69e08a,
      onClick: () => this.proceed(),
    });
    this.add.text(cx, buttonY + 60, 'Press Enter or controller A / Start to continue', labelStyle(18)).setOrigin(0.5);

    onKeyPress(this, ['ENTER', 'SPACE'], () => this.proceed());
    this.pad = new MenuPadInput(this);
  }

  /**
   * Per-frame update: animates the title and stars, and continues when a controller button asks to.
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
    if (events.confirm || events.start) this.proceed();
  }

  /** Moves on to the next level, or to the result screen once the last level is cleared. Ignored for a moment after opening. */
  private proceed(): void {
    if (this.sinceOpenMs < INPUT_DELAY_MS || this.leaving) return;
    this.leaving = true;
    const { run } = this.summary;
    if (isRunComplete(run)) {
      const data: ResultData = { run, won: true };
      this.scene.start(SceneKey.Result, data);
      return;
    }
    const next: PlaySceneData = { run };
    this.scene.start(SceneKey.Play, next);
  }
}
