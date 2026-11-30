/**
 * Main menu: the title with a hovering ship and aliens, an unlimited-lives switch, a card per difficulty showing its best
 * score, corner buttons for High Scores and Home, the game's version in the bottom-right corner and a copyright notice at the
 * bottom centre. The menu follows the window's orientation: turning a phone or resizing the window re-lays it out, and the
 * run that starts from it keeps that orientation.
 */
import Phaser from 'phaser';
import { DifficultyCard } from '../entities/DifficultyCard';
import { Button } from '../entities/Button';
import { Starfield } from '../entities/Starfield';
import { TitleBanner } from '../entities/TitleBanner';
import { Toggle } from '../entities/Toggle';
import {
  COPYRIGHT_LABEL,
  CORNER_BUTTON,
  FLAME_FRAMES,
  HOME_URL,
  MAX_FRAME_MS,
  SceneKey,
  TextureKey,
  VERSION_LABEL,
  alienKey,
  flameKey,
  menuBackgroundKey,
  shipKey,
} from '../config';
import { FLAME_OFFSET } from '../assets/shipArt';
import { labelStyle } from '../style';
import { DIFFICULTIES, type Difficulty } from '../systems/difficulty';
import { bestScore, UNLIMITED_MARK } from '../systems/highScores';
import { onKeyPress } from '../systems/KeyPress';
import { LEVEL_COUNT } from '../systems/levels';
import { MenuPadInput } from '../systems/MenuPadInput';
import type { Orientation } from '../systems/orientation';
import { startRun } from '../systems/run';
import { canvasOrientation, setCanvasOrientation, windowOrientation } from '../systems/screenOrientation';

const INPUT_DELAY_MS = 600; // ms after the menu opens during which a start or High Scores is ignored, so a key held from the previous screen cannot trigger them
const VERSION_FONT_SIZE = 16; // px; small, so the version label stays unobtrusive
const COPYRIGHT_FONT_SIZE = 14; // px; tiny, so the copyright notice stays unobtrusive
const NUMBER_KEYS = ['ONE', 'TWO', 'THREE'] as const; // number key n starts the nth difficulty
const DEFAULT_CARD = DIFFICULTIES.indexOf('normal'); // the card highlighted when the menu opens
const TAGLINE = `Fly from Pluto to the Sun through ${LEVEL_COUNT} levels and blast the invaders out of the solar system!`;

/** Where the menu's parts go in one orientation, px. */
interface MenuSpots {
  title: [number, number]; // centre y of the two title lines
  titleSizes: [number, number]; // font sizes of the two title lines
  tagline: number; // centre y of the goal line
  toggle: number; // centre y of the unlimited-lives switch
  cards: readonly { x: number; y: number }[]; // centre of each difficulty card, easiest first
  hint: number; // centre y of the controls hint
  hintText: string;
  ship: { x: number; y: number }; // where the decorative ship hovers
  aliens: readonly { x: number; y: number; kind: 'basic' | 'special' }[]; // where the decorative aliens hover
}

/**
 * The menu layout of an orientation.
 *
 * @param orientation - Landscape or portrait.
 * @param width - Screen width, px.
 * @returns Where each part goes.
 */
function menuSpots(orientation: Orientation, width: number): MenuSpots {
  const cx = width / 2;
  if (orientation === 'landscape') {
    return {
      title: [84, 164],
      titleSizes: [80, 96],
      tagline: 226,
      toggle: 274,
      cards: DIFFICULTIES.map((_, index) => ({ x: cx + (index - 1) * 336, y: 470 })),
      hint: 652,
      hintText: 'Left / Right: difficulty   |   Enter or 1-3: start   |   L or bumper: unlimited lives   |   H: high scores',
      ship: { x: cx - 410, y: 128 },
      aliens: [
        { x: cx + 380, y: 104, kind: 'basic' },
        { x: cx + 440, y: 160, kind: 'special' },
      ],
    };
  }
  return {
    title: [168, 262],
    titleSizes: [88, 100],
    tagline: 346,
    toggle: 418,
    cards: DIFFICULTIES.map((_, index) => ({ x: cx, y: 566 + index * 228 })),
    hint: 1166,
    hintText: 'Up / Down: difficulty   |   Enter or 1-3: start\nL or bumper: unlimited lives   |   H: high scores',
    ship: { x: 96, y: 172 },
    aliens: [
      { x: 616, y: 140, kind: 'basic' },
      { x: 652, y: 204, kind: 'special' },
    ],
  };
}

/** A hovering decoration: its sprite, where it rests and how it bobs. */
interface Hoverer {
  image: Phaser.GameObjects.Image;
  baseY: number;
  phase: number; // offset of its bob, radians
  kind: 'basic' | 'special' | 'ship';
}

/** Main menu: picks the difficulty and the lives setting and starts a run; also links to the high scores and the home page. */
export class MenuScene extends Phaser.Scene {
  private title!: TitleBanner;
  private starfield!: Starfield;
  private livesToggle!: Toggle;
  private pad!: MenuPadInput;
  private cards: DifficultyCard[] = [];
  private hoverers: Hoverer[] = [];
  private flame!: Phaser.GameObjects.Image; // engine flame of the decorative ship
  private selected = DEFAULT_CARD; // index of the highlighted card
  // Whether the next run has unlimited lives; off until switched on, and kept across visits to the menu.
  private unlimitedLives = false;
  // Time since the menu opened, ms. Counted from frame deltas, since `time.now` can be stale right after a restart.
  private clockMs = 0;
  // True once the menu has asked for another screen, so a second press in the same frame cannot start a second one.
  private leaving = false;

  /** Registers the scene under its key. */
  constructor() {
    super(SceneKey.Menu);
  }

  /** Clears the per-visit state; Phaser reuses this scene instance each time the menu opens. */
  init(): void {
    this.cards = [];
    this.hoverers = [];
    this.selected = DEFAULT_CARD;
    this.clockMs = 0;
    this.leaving = false;
  }

  /** Matches the canvas to the window, then builds the menu for that orientation and starts listening for input. */
  create(): void {
    setCanvasOrientation(this, windowOrientation());
    const orientation = canvasOrientation(this);
    const { width, height } = this.scale;
    const cx = width / 2;
    const spots = menuSpots(orientation, width);

    this.add.image(0, 0, menuBackgroundKey(orientation)).setOrigin(0);
    this.starfield = new Starfield(this, orientation === 'landscape' ? 60 : 70, 0);

    this.title = new TitleBanner(this, cx, [
      { text: 'SPACE', y: spots.title[0], size: spots.titleSizes[0], top: '#ffffff', bottom: '#7fe7ff' },
      { text: 'SHOOTER', y: spots.title[1], size: spots.titleSizes[1], top: '#ffe57f', bottom: '#ff4fd8' },
    ]);
    this.add.text(cx, spots.tagline, TAGLINE, { ...labelStyle(22), align: 'center', wordWrap: { width: width - 80 } }).setOrigin(0.5);
    this.addHoverers(spots);

    this.livesToggle = new Toggle(this, cx, spots.toggle, {
      width: 340,
      height: 46,
      label: 'UNLIMITED LIVES',
      fontSize: 22,
      color: 0xf48fb1,
      icon: TextureKey.LifeIcon,
      onToggle: () => this.toggleLives(),
    }).setOn(this.unlimitedLives);

    // One card per difficulty, each showing its best saved score.
    const shape = orientation === 'landscape' ? 'tall' : 'wide';
    const bests = DIFFICULTIES.map((difficulty) => bestScore(difficulty));
    DIFFICULTIES.forEach((difficulty, index) => {
      const { x, y } = spots.cards[index];
      this.cards.push(new DifficultyCard(this, x, y, shape, difficulty, bests[index], () => this.startGame(difficulty), () => this.select(index)));
    });
    this.select(DEFAULT_CARD);

    // High Scores and Home share one size and sit in the top corners.
    const { width: buttonWidth, height: buttonHeight, fontSize, margin } = CORNER_BUTTON;
    const cornerY = margin + buttonHeight / 2 - 2;
    new Button(this, margin + buttonWidth / 2, cornerY, { width: buttonWidth, height: buttonHeight, label: 'High Scores', fontSize, color: 0xffd54f, onClick: () => this.openHighScores() });
    new Button(this, width - margin - buttonWidth / 2, cornerY, { width: buttonWidth, height: buttonHeight, label: 'Home', fontSize, color: 0x90caf9, onClick: () => window.location.assign(HOME_URL) });

    this.add.text(cx, spots.hint, spots.hintText, { ...labelStyle(17), align: 'center' }).setOrigin(0.5);
    // Small version label in the bottom-right corner, in line with the Home button's right edge; skipped when there is no version.
    if (VERSION_LABEL) this.add.text(width - margin, height - margin, VERSION_LABEL, labelStyle(VERSION_FONT_SIZE)).setOrigin(1, 1).setDepth(10);
    // Tiny copyright notice at the bottom centre, level with the version label.
    this.add.text(cx, height - margin, COPYRIGHT_LABEL, labelStyle(COPYRIGHT_FONT_SIZE)).setOrigin(0.5, 1).setDepth(10);
    // What a best score's asterisk means, in the bottom-left corner, when a card shows one.
    if (bests.some((best) => best?.unlimited)) {
      this.add.text(margin, height - margin, `${UNLIMITED_MARK} Unlimited lives`, labelStyle(VERSION_FONT_SIZE)).setOrigin(0, 1).setDepth(10);
    }

    // Keyboard: Left/Up and Right/Down move the highlight, Enter or Space starts it, 1-3 start a difficulty directly, L switches
    // unlimited lives and H opens the high scores. `onKeyPress` ignores auto-repeat and unhooks on shutdown.
    onKeyPress(this, ['LEFT', 'A', 'UP', 'W'], () => this.select(this.selected - 1));
    onKeyPress(this, ['RIGHT', 'D', 'DOWN', 'S'], () => this.select(this.selected + 1));
    onKeyPress(this, ['ENTER', 'SPACE'], () => this.startGame(DIFFICULTIES[this.selected]));
    DIFFICULTIES.forEach((difficulty, index) => onKeyPress(this, [NUMBER_KEYS[index]], () => this.startGame(difficulty)));
    onKeyPress(this, ['L'], () => this.toggleLives());
    onKeyPress(this, ['H'], () => this.openHighScores());

    // Turning the device (or resizing the window past square) re-lays the menu out for the new orientation.
    this.scale.on(Phaser.Scale.Events.RESIZE, this.onResize, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off(Phaser.Scale.Events.RESIZE, this.onResize, this));

    // Created last, so a controller button already held when the menu opens is not read as a press.
    this.pad = new MenuPadInput(this);
  }

  /**
   * Per-frame update: animates the title, stars and decorations, and acts on controller presses.
   *
   * @param _time - Total elapsed time in ms (unused).
   * @param delta - Time since the previous frame, in ms.
   */
  update(_time: number, delta: number): void {
    const dt = Math.min(delta, MAX_FRAME_MS);
    this.clockMs += dt;
    this.title.update(dt);
    this.starfield.update(dt);
    for (const hoverer of this.hoverers) {
      hoverer.image.y = hoverer.baseY + Math.sin(this.clockMs * 0.0025 + hoverer.phase) * 6;
      if (hoverer.kind !== 'ship') hoverer.image.setTexture(alienKey(hoverer.kind, Math.floor(this.clockMs / 420) % 2));
    }
    const ship = this.hoverers.find((hoverer) => hoverer.kind === 'ship');
    if (ship) this.flame.setTexture(flameKey(Math.floor(this.clockMs / 55) % FLAME_FRAMES)).setPosition(ship.image.x, ship.image.y + FLAME_OFFSET);

    const events = this.pad.poll();
    if (events.left || events.up) this.select(this.selected - 1);
    if (events.right || events.down) this.select(this.selected + 1);
    if (events.shoulder) this.toggleLives();
    if (events.confirm || events.start) this.startGame(DIFFICULTIES[this.selected]);
    if (events.select) this.openHighScores();
  }

  /**
   * Adds the decorative ship and aliens that hover beside the title.
   *
   * @param spots - The menu layout.
   */
  private addHoverers(spots: MenuSpots): void {
    this.flame = this.add.image(spots.ship.x, spots.ship.y + FLAME_OFFSET, flameKey(0)).setOrigin(0.5, 0);
    const ship = this.add.image(spots.ship.x, spots.ship.y, shipKey(0)).setScale(1.1);
    this.hoverers.push({ image: ship, baseY: spots.ship.y, phase: 0, kind: 'ship' });
    spots.aliens.forEach(({ x, y, kind }, index) => {
      this.hoverers.push({ image: this.add.image(x, y, alienKey(kind, 0)).setScale(1.15), baseY: y, phase: 1.5 + index * 1.7, kind });
    });
  }

  /**
   * Highlights one difficulty card; the highlight stops at either end rather than wrapping.
   *
   * @param index - 0-based index of the card; values outside the cards are clamped.
   */
  private select(index: number): void {
    this.selected = Math.min(this.cards.length - 1, Math.max(0, index));
    this.cards.forEach((card, i) => card.setSelected(i === this.selected));
  }

  /** Turns unlimited lives on or off for the next run. */
  private toggleLives(): void {
    this.unlimitedLives = !this.unlimitedLives;
    this.livesToggle.setOn(this.unlimitedLives);
  }

  /**
   * Starts a new run on a difficulty, in the menu's orientation. Ignored until `INPUT_DELAY_MS` has passed since the menu opened.
   *
   * @param difficulty - Difficulty to play; it stays fixed for the whole run, and so do the lives setting and the orientation.
   */
  private startGame(difficulty: Difficulty): void {
    if (this.clockMs < INPUT_DELAY_MS || this.leaving) return;
    this.leaving = true;
    this.scene.start(SceneKey.Play, { run: startRun({ difficulty, unlimitedLives: this.unlimitedLives, orientation: canvasOrientation(this) }) });
  }

  /** Opens the high-score screen, unless the menu opened less than `INPUT_DELAY_MS` ago. */
  private openHighScores(): void {
    if (this.clockMs < INPUT_DELAY_MS || this.leaving) return;
    this.leaving = true;
    this.scene.start(SceneKey.HighScores);
  }

  /** Rebuilds the menu when the window's orientation no longer matches the canvas. */
  private onResize(): void {
    if (this.leaving || windowOrientation() === canvasOrientation(this)) return;
    this.leaving = true;
    this.scene.restart();
  }
}
