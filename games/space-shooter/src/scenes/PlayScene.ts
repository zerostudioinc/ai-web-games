/**
 * One level of a run: the planet backdrop, the battle and everything drawn from it, the status bar, the touch controls and
 * the pause menu. The battle itself (systems/battle.ts) holds every rule; this scene feeds it the player's input in short
 * steps, draws it, and turns what happens into effects. A level goes from its fly-in to play, and then to the level-complete
 * screen once every alien is destroyed, or to the result screen once the last life is lost.
 */
import Phaser from 'phaser';
import { paintLevelBackground } from '../assets/planetArt';
import { Banner } from '../entities/Banner';
import { Effects } from '../entities/Effects';
import { Hud } from '../entities/Hud';
import { PauseOverlay } from '../entities/PauseOverlay';
import { ShipView } from '../entities/ShipView';
import { SpriteSync } from '../entities/SpriteSync';
import { Starfield } from '../entities/Starfield';
import { SwarmView } from '../entities/SwarmView';
import { TouchControls } from '../entities/TouchControls';
import { WallView } from '../entities/WallView';
import { CLEAR_MS, GAME_OVER_MS, MAX_FRAME_MS, POWER_UP_COLORS, SIM_STEP_MS, SceneKey, TextureKey, powerUpKey } from '../config';
import { COLOR, hex } from '../style';
import { INTRO_MS, createBattle, isFrozen, laserSize, stepBattle, type BattleEvent, type BattleInput, type BattleState, type Laser, type PowerUpDrop, type Rocket, type AlienShot } from '../systems/battle';
import { onKeyPress } from '../systems/KeyPress';
import { playLayout, touchLayout, type PlayLayout } from '../systems/layout';
import { MenuPadInput, type MenuPadEvents } from '../systems/MenuPadInput';
import { PLANET_LABELS, planetOfLevel, type PlanetId } from '../systems/planets';
import { POWER_UPS } from '../systems/powerUps';
import { createRng, randomSeed } from '../systems/rng';
import { completeLevel, startRun, type RunState } from '../systems/run';
import { levelScore } from '../systems/score';
import { setCanvasOrientation } from '../systems/screenOrientation';
import { ShipInput } from '../systems/ShipInput';
import { prefersTouchControls } from '../systems/touchDevice';
import type { LevelCompleteData } from './LevelCompleteScene';
import type { ResultData } from './ResultScene';

/**
 * Stage of the level, as the scene sees it.
 *
 * playing  - the fly-in and the fight
 * cleared  - every alien is destroyed; celebrating before the level-complete screen
 * gameOver - the last life is lost; showing the message before the result screen
 */
type Phase = 'playing' | 'cleared' | 'gameOver';

/** Scene data for PlayScene: a new run from the menu or result screen, the next level from the level-complete screen, or a restart. */
export interface PlaySceneData {
  run: RunState; // the run being played: its choices, the level to play, the points banked and the lives
}

/** Choices of the run played when the scene starts without one, which normal play never does. */
const FALLBACK_RUN = { difficulty: 'normal', unlimitedLives: false, orientation: 'landscape' } as const;
const TRAIL_MS = 18; // a rocket leaves a spark of exhaust this often, ms
const SPARK_COLORS = { basic: [0x9cff6e, 0x3fbf3f, 0xfff176, 0xffffff], special: [0xff4fd8, 0xb04ee0, 0xffd54f, 0xffffff], ice: [0xffffff, 0xbfefff, 0x7fe7ff] } as const;

/** Plays one level of a run. Phaser reuses one instance for every level and restart, so `init` resets all per-level state. */
export class PlayScene extends Phaser.Scene {
  private run: RunState = startRun(FALLBACK_RUN);
  private planet: PlanetId = 'pluto';
  private layout!: PlayLayout;
  private battle!: BattleState;

  private starfield!: Starfield;
  private walls!: WallView;
  private swarm!: SwarmView;
  private ship!: ShipView;
  private lasers!: SpriteSync<Laser>;
  private alienShots!: SpriteSync<AlienShot>;
  private rockets!: SpriteSync<Rocket>;
  private drops!: SpriteSync<PowerUpDrop>;
  private effects!: Effects;
  private banner!: Banner;
  private hud!: Hud;
  private tint!: Phaser.GameObjects.Rectangle; // a faint full-screen wash while Freeze (icy) or Slow Down (amber) lasts
  private touchControls!: TouchControls;
  private controls!: ShipInput;
  private menuPad!: MenuPadInput;
  private pauseOverlay!: PauseOverlay;

  private phase: Phase = 'playing';
  private phaseMs = 0; // time spent in the current phase, ms
  private clockMs = 0; // time since the level opened (pauses excluded), ms; drives small animations
  private trailMs = 0; // time toward the next rocket exhaust spark, ms
  private paused = false;
  private pauseRequested = false; // Esc or P went down since the last frame
  private leaving = false; // true once the scene has asked for another, so a second request cannot start a second one

  /** Registers the scene under its key. */
  constructor() {
    super(SceneKey.Play);
  }

  /**
   * Reads the scene data and resets all per-level state; Phaser calls this before `create()` on every start.
   *
   * @param data - Scene data (see `PlaySceneData`); a missing run becomes a new Normal run.
   */
  init(data: Partial<PlaySceneData>): void {
    this.run = data.run ?? startRun(FALLBACK_RUN);
    this.phase = 'playing';
    this.phaseMs = 0;
    this.clockMs = 0;
    this.trailMs = 0;
    this.paused = false;
    this.pauseRequested = false;
    this.leaving = false;
  }

  /** Builds the level: backdrop, battle, views, status bar, controls, pause menu and the level banner. */
  create(): void {
    const { run } = this;
    // A run keeps the orientation it started in, whatever the window does meanwhile.
    setCanvasOrientation(this, run.orientation);
    const touch = prefersTouchControls(this.sys.game.device.input.touch);
    this.layout = playLayout(run.orientation, touch);
    const { layout } = this;
    this.planet = planetOfLevel(run.level);

    // This level's planet backdrop, the same every time the level is played, with stars drifting over it.
    paintLevelBackground(this, this.planet, run.orientation);
    this.add.image(0, 0, TextureKey.LevelBackground).setOrigin(0).setDepth(0);
    this.starfield = new Starfield(this, run.orientation === 'landscape' ? 50 : 60, 1);
    this.tint = this.add.rectangle(0, 0, layout.width, layout.height, 0xffffff, 0).setOrigin(0).setDepth(2);

    // Every level starts afresh with a plain laser: the battle never takes power-ups from the previous level.
    this.battle = createBattle({
      layout,
      difficulty: run.difficulty,
      level: run.level,
      lives: run.lives,
      unlimitedLives: run.unlimitedLives,
      random: createRng(randomSeed()),
    });
    this.walls = new WallView(this, this.battle.walls);
    this.swarm = new SwarmView(this, this.battle);
    this.ship = new ShipView(this);
    this.createProjectileViews();
    this.effects = new Effects(this);

    // Touch devices get on-screen buttons in the room the layout keeps for them; other devices get them over the field on their first touch.
    this.touchControls = new TouchControls(this, layout.touch ?? touchLayout(run.orientation), touch);
    this.controls = new ShipInput(this, () => this.touchControls.sample());

    this.hud = new Hud(this, layout, run.unlimitedLives, () => this.pause());
    this.hud.setLevel(run.level, PLANET_LABELS[this.planet]);
    this.syncHud();

    const fieldMiddle = layout.field.y + layout.field.height * 0.42;
    this.banner = new Banner(this, layout.width / 2, fieldMiddle, layout.orientation === 'landscape' ? 76 : 72);
    this.banner.show(`LEVEL ${run.level}`, PLANET_LABELS[this.planet], INTRO_MS + 300);

    this.menuPad = new MenuPadInput(this);
    this.pauseOverlay = new PauseOverlay(this, {
      onResume: () => this.resume(),
      onRestart: () => this.leave(SceneKey.Play, { run: startRun(this.run) }),
      onQuit: () => this.leave(SceneKey.Menu),
    });

    // Esc or P pauses (and resumes); the press is read in `update` together with a controller's Start.
    onKeyPress(this, ['ESC', 'P'], () => {
      this.pauseRequested = true;
    });
    // Keyboard choices for the pause menu; they only act while paused.
    onKeyPress(this, ['UP', 'W'], () => this.moveMenu(-1));
    onKeyPress(this, ['DOWN', 'S'], () => this.moveMenu(1));
    onKeyPress(this, ['ENTER', 'SPACE'], () => this.confirmMenu());

    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.revealTouchControls, this);
    // Pause when the window loses focus, so the level clock never runs while the player is away.
    this.game.events.on(Phaser.Core.Events.BLUR, this.pause, this);
    this.game.events.on(Phaser.Core.Events.HIDDEN, this.pause, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.cleanUp, this);
  }

  /**
   * Per-frame loop: pause handling first, then the battle in short steps, its effects, the views and the level's phase.
   *
   * @param _time - Total elapsed time in ms (unused).
   * @param delta - Time since the previous frame, in ms; capped by `MAX_FRAME_MS`.
   */
  update(_time: number, delta: number): void {
    const dt = Math.min(delta, MAX_FRAME_MS);
    // Polled every frame, even when unused, so its idea of what is held never goes stale.
    const padEvents = this.menuPad.poll();
    const pausePressed = this.pauseRequested || padEvents.start;
    this.pauseRequested = false;
    if (this.paused) {
      this.updatePauseMenu(padEvents, pausePressed);
      return;
    }
    if (pausePressed && this.pause()) return;

    this.clockMs += dt;
    this.phaseMs += dt;
    // The controls still fly the ship (without firing) while the level-cleared banner shows.
    const input: BattleInput = this.phase === 'gameOver' ? { move: 0, fire: false } : this.controls.read();
    // Long frames are split into short battle steps, so fast shots are tested often and never skip past a target.
    const events: BattleEvent[] = [];
    for (let left = dt; left > 0; left -= SIM_STEP_MS) events.push(...stepBattle(this.battle, Math.min(SIM_STEP_MS, left), input));
    for (const event of events) this.showEvent(event);

    this.drawBattle(dt);
    this.effects.update(dt);
    this.starfield.update(dt);
    this.banner.update(dt);
    this.syncHud();
    this.updatePhase();
  }

  // ------------------------------------------------------------------ drawing

  /** Creates the sprite lists of the lasers, alien shots, rockets and power-ups. */
  private createProjectileViews(): void {
    this.lasers = new SpriteSync<Laser>(
      (laser) => this.add.image(laser.x, laser.y, laser.long ? TextureKey.LongLaser : TextureKey.Laser).setDepth(15).setBlendMode('ADD'),
      (sprite, laser) => {
        const size = laserSize(laser);
        // The texture is a little larger than the beam's hit box, for its glow.
        sprite.setPosition(laser.x, laser.y).setRotation(Math.atan2(laser.vx, -laser.vy)).setDisplaySize(size.width * 2, size.height * 1.2);
      },
    );
    this.alienShots = new SpriteSync<AlienShot>(
      (shot) => this.add.image(shot.x, shot.y, TextureKey.AlienShot).setDepth(15).setBlendMode('ADD'),
      (sprite, shot) => sprite.setPosition(shot.x, shot.y),
    );
    this.rockets = new SpriteSync<Rocket>(
      (rocket) => this.add.image(rocket.x, rocket.y, TextureKey.Rocket).setDepth(16),
      (sprite, rocket) => sprite.setPosition(rocket.x, rocket.y).setRotation(Math.atan2(rocket.vy, rocket.vx) + Math.PI / 2),
    );
    this.drops = new SpriteSync<PowerUpDrop>(
      (drop) => this.add.image(drop.x, drop.y, powerUpKey(drop.type)).setDepth(14),
      (sprite, drop) => sprite.setPosition(drop.x, drop.y).setScale(1 + 0.08 * Math.sin(this.clockMs * 0.008 + drop.id)),
    );
  }

  /**
   * Matches every view to the battle and adds the rockets' exhaust.
   *
   * @param dt - Time since the previous frame, ms.
   */
  private drawBattle(dt: number): void {
    const { battle } = this;
    this.walls.update(battle.walls);
    this.swarm.update(battle, dt);
    this.ship.update(battle, dt);
    this.lasers.sync(battle.lasers);
    this.alienShots.sync(battle.alienShots);
    this.rockets.sync(battle.rockets);
    this.drops.sync(battle.drops);
    // Exhaust sparks behind every rocket, at a steady rate whatever the frame rate.
    this.trailMs += dt;
    for (; this.trailMs >= TRAIL_MS; this.trailMs -= TRAIL_MS) {
      for (const rocket of battle.rockets) {
        const speed = Math.hypot(rocket.vx, rocket.vy) || 1;
        this.effects.trail(rocket.x - (rocket.vx / speed) * 16, rocket.y - (rocket.vy / speed) * 16, 0xffa53d);
      }
    }
    // A faint icy wash while Freeze lasts, an amber one under Slow Down.
    if (isFrozen(battle)) this.tint.setFillStyle(0x7fe7ff, 0.1);
    else if (battle.slowMs > 0) this.tint.setFillStyle(0xffc928, 0.06);
    else this.tint.setFillStyle(0xffffff, 0);
  }

  /**
   * Shows an effect for something that happened in the battle.
   *
   * @param event - What happened.
   */
  private showEvent(event: BattleEvent): void {
    const fx = this.effects;
    switch (event.type) {
      case 'fired':
        fx.flash(event.x, event.y, event.rocket ? 0xffa53d : COLOR.cyan, 0.5, 120);
        break;
      case 'laserSplit':
        fx.flash(event.x, event.y, 0xff4fd8, 0.8, 160);
        fx.burst(event.x, event.y, { count: 6, colors: [0xff4fd8, 0xffffff], speed: [60, 160], lifeMs: [120, 260], size: [0.4, 0.8] });
        break;
      case 'alienHit': {
        this.swarm.flash(event.id);
        const colors = event.frozen ? SPARK_COLORS.ice : SPARK_COLORS.special;
        fx.burst(event.x, event.y, { count: 10, colors, speed: [60, 200], lifeMs: [150, 350], size: [0.4, 0.9] });
        break;
      }
      case 'alienDestroyed': {
        const special = event.kind === 'special';
        const colors = event.frozen ? SPARK_COLORS.ice : SPARK_COLORS[event.kind];
        fx.flash(event.x, event.y, event.frozen ? 0xbfefff : special ? 0xff4fd8 : 0x9cff6e, special ? 1.6 : 1.2);
        fx.ring(event.x, event.y, event.frozen ? 0xbfefff : 0xffffff, special ? 1.4 : 1);
        fx.burst(event.x, event.y, { count: special ? 26 : 18, colors, speed: [80, special ? 320 : 260], lifeMs: [250, 600], size: [0.5, 1.2], gravity: 120 });
        if (special) this.cameras.main.shake(90, 0.003);
        break;
      }
      case 'wallHit': {
        const colors = [0x3fe0a8, 0xffffff, 0xffb36b];
        fx.burst(event.x, event.y, { count: event.destroyed ? 30 : event.damaged ? 7 : 3, colors, speed: [40, event.destroyed ? 260 : 140], lifeMs: [150, 450], size: [0.4, 0.9], gravity: 200 });
        if (event.destroyed) fx.flash(event.x, event.y, 0x3fe0a8, 2);
        break;
      }
      case 'shipDestroyed':
        fx.flash(event.x, event.y, 0xffffff, 3, 420);
        fx.ring(event.x, event.y, 0x5ce1ff, 2.4, 600);
        fx.burst(event.x, event.y, { count: 46, colors: [0xffffff, 0x5ce1ff, 0xffb36b, 0xff5252], speed: [80, 380], lifeMs: [400, 900], size: [0.5, 1.4], gravity: 80 });
        this.cameras.main.shake(260, 0.01);
        if (event.invasion) fx.float(event.x, event.y - 70, 'INVASION!', hex(COLOR.red), 34);
        else if (!this.run.unlimitedLives && !event.gameOver) fx.float(event.x, event.y - 60, '-1 LIFE', hex(COLOR.red), 28);
        break;
      case 'shipRespawned':
        fx.ring(event.x, event.y, 0x5ce1ff, 1.6, 500);
        break;
      case 'powerUpDropped':
        fx.flash(event.x, event.y, POWER_UP_COLORS[event.powerUp], 1, 300);
        break;
      case 'powerUpCollected': {
        const color = POWER_UP_COLORS[event.powerUp];
        fx.flash(event.x, event.y, color, 1.8, 320);
        fx.ring(event.x, event.y, color, 1.6, 450);
        fx.float(event.x, this.layout.shipY - 70, `${POWER_UPS[event.powerUp].label.toUpperCase()}!`, hex(color), 28);
        // Fortify sparkles over every repaired wall.
        if (event.powerUp === 'fortify') {
          for (const wall of this.battle.walls) {
            const { x, y, width, height } = wall.rect;
            fx.burst(x + width / 2, y + height / 2, { count: 14, colors: [0x5ee36b, 0xffffff], speed: [30, 120], lifeMs: [300, 600], size: [0.4, 0.9] });
          }
        }
        break;
      }
      case 'powerUpExpired': {
        // A power-up still in play when the level is won fizzles out in a puff of its own colour.
        const color = POWER_UP_COLORS[event.powerUp];
        fx.flash(event.x, event.y, color, 1, 240);
        fx.burst(event.x, event.y, { count: 10, colors: [color, 0xffffff], speed: [40, 150], lifeMs: [180, 400], size: [0.3, 0.8] });
        break;
      }
      case 'cleared':
        break;
    }
  }

  /** Copies the battle's lives, clock, score and power-ups to the status bar; the bar only redraws what changed. */
  private syncHud(): void {
    const { battle } = this;
    this.hud.setLives(battle.lives);
    this.hud.setTime(battle.elapsedMs);
    this.hud.setScore(this.run.total);
    this.hud.setPowerUps(battle.weapon, battle.slowMs, battle.freezeMs);
  }

  // ------------------------------------------------------------------ the level's phases

  /** Moves on once the battle is won or lost, and hands over to the next screen when the celebration or lament is over. */
  private updatePhase(): void {
    const { battle } = this;
    if (this.phase === 'playing') {
      if (battle.status === 'cleared') {
        this.enter('cleared');
        this.banner.show('LEVEL CLEARED!', `${PLANET_LABELS[this.planet]} is safe`, CLEAR_MS, hex(COLOR.gold));
      } else if (battle.status === 'defeated') {
        this.enter('gameOver');
        this.banner.show('GAME OVER', 'The invaders have won this time', GAME_OVER_MS, hex(COLOR.red));
      }
      return;
    }
    if (this.phase === 'cleared' && this.phaseMs >= CLEAR_MS) {
      const score = levelScore(this.run.level, battle.elapsedMs, this.run.difficulty);
      const data: LevelCompleteData = {
        run: completeLevel(this.run, score.points, battle.lives),
        level: this.run.level,
        planet: this.planet,
        elapsedMs: battle.elapsedMs,
        score,
        stats: { ...battle.stats },
      };
      this.leave(SceneKey.LevelComplete, data);
    } else if (this.phase === 'gameOver' && this.phaseMs >= GAME_OVER_MS) {
      const data: ResultData = { run: this.run, won: false };
      this.leave(SceneKey.Result, data);
    }
  }

  /**
   * Starts another scene, once: any later request (such as two pause-menu choices in the same frame) is ignored.
   *
   * @param key - Key of the scene to start.
   * @param data - Scene data to hand it.
   */
  private leave(key: string, data?: object): void {
    if (this.leaving) return;
    this.leaving = true;
    this.scene.start(key, data);
  }

  /**
   * Switches to another phase and restarts the phase timer.
   *
   * @param phase - The phase to enter.
   */
  private enter(phase: Phase): void {
    this.phase = phase;
    this.phaseMs = 0;
  }

  // ------------------------------------------------------------------ pause

  /**
   * Opens the pause menu and freezes the level. Does nothing once the level is won or lost.
   *
   * @returns True if the pause menu was opened, false if nothing changed.
   */
  private pause(): boolean {
    if (this.paused || this.phase !== 'playing') return false;
    this.paused = true;
    this.touchControls.release();
    this.pauseOverlay.show();
    return true;
  }

  /** Closes the pause menu and carries on with the level. */
  private resume(): void {
    this.paused = false;
    this.pauseOverlay.hide();
    // The key or tap that chose Resume must not also fire a shot.
    this.controls.discard();
    this.touchControls.release();
  }

  /**
   * Drives the pause menu while paused: Esc, P, Start or the controller's B resume, and the controller moves the highlight.
   *
   * @param events - Controller presses of this frame.
   * @param pausePressed - True when Esc, P or Start was pressed this frame.
   */
  private updatePauseMenu(events: MenuPadEvents, pausePressed: boolean): void {
    if (pausePressed || events.cancel) {
      this.resume();
      return;
    }
    if (events.up) this.pauseOverlay.move(-1);
    if (events.down) this.pauseOverlay.move(1);
    if (events.confirm) this.pauseOverlay.activateSelected();
  }

  /**
   * Moves the pause-menu highlight from the keyboard; ignored unless paused.
   *
   * @param step - -1 to move up one choice, +1 to move down one.
   */
  private moveMenu(step: number): void {
    if (this.paused) this.pauseOverlay.move(step);
  }

  /** Activates the highlighted pause-menu choice from the keyboard; ignored unless paused. */
  private confirmMenu(): void {
    if (this.paused) this.pauseOverlay.activateSelected();
  }

  /**
   * Shows the touch controls the first time a finger touches the screen on a device that was not detected as a touch
   * screen, then stops listening.
   *
   * @param pointer - The pointer that went down; a mouse click is ignored.
   */
  private revealTouchControls(pointer: Phaser.Input.Pointer): void {
    if (!pointer.wasTouch) return;
    this.touchControls.setVisible(true);
    this.input.off(Phaser.Input.Events.POINTER_DOWN, this.revealTouchControls, this);
  }

  /** Removes everything that outlives the scene: game-level listeners, pointer listeners and claimed keys. */
  private cleanUp(): void {
    this.game.events.off(Phaser.Core.Events.BLUR, this.pause, this);
    this.game.events.off(Phaser.Core.Events.HIDDEN, this.pause, this);
    this.input.off(Phaser.Input.Events.POINTER_DOWN, this.revealTouchControls, this);
    this.touchControls.destroy();
    this.controls.dispose();
  }
}
