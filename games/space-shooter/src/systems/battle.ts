/**
 * The battle of one level, simulated without Phaser so every rule can be unit tested: the ship and its weapon, the marching
 * formation and its fire, the walls, the power-ups and the lives. The play scene steps it every frame with the player's
 * input and draws whatever it holds; `stepBattle` also reports what happened as events (hits, explosions, pick-ups) so the
 * scene can show effects for them.
 */
import { DIFFICULTY_SETTINGS, PLAYER_WALL_DAMAGE, type Difficulty, type DifficultySettings } from './difficulty';
import { DESCEND_SPEED, chooseShooter, createFormation, frontLine, livingBounds, marchFormation, spreadPick, type FormationState } from './formation';
import { centeredRect, clamp, distanceSq, rectsOverlap, unionRect, type Point, type Rect } from './geometry';
import { steerToward } from './homing';
import type { PlayLayout } from './layout';
import { alienFire, MARCH_SPEEDUP, marchSpeed, type AlienFire } from './levels';
import { assignCarriers, EFFECT_MS, safeDropX, SLOW_FACTOR, type PowerUpId } from './powerUps';
import type { Random } from './rng';
import { createWall, crushWall, damageWall, isStanding, restoreWall, wallHit, type WallState } from './walls';
import { BASIC_WEAPON, planShot, SPLIT_ANGLE, splitVelocities, upgradeWeapon, type WeaponState } from './weapon';

// ------------------------------------------------------------------ sizes and tuning

/** A width and height, px. */
interface Box {
  readonly width: number;
  readonly height: number;
}

export const ALIEN_SIZE: Box = { width: 44, height: 32 }; // hit box of an alien; its art is drawn a little larger
export const SHIP_HITBOX: Box = { width: 46, height: 26 }; // hit box of the ship for alien shots, a little smaller than its art so near misses stay misses
export const SHIP_REACH: Box = { width: 72, height: 54 }; // area in which the ship collects a power-up, a little larger than its art
export const LASER_SIZE: Box = { width: 6, height: 26 }; // a plain laser beam
export const LONG_LASER_SIZE: Box = { width: 8, height: 48 }; // a Double Laser beam, drawn longer
export const ALIEN_SHOT_SIZE: Box = { width: 6, height: 22 }; // an alien's laser
export const ROCKET_SIZE: Box = { width: 14, height: 30 }; // a guided rocket
export const DROP_SIZE: Box = { width: 40, height: 40 }; // a dropped power-up capsule

export const SHIP_ACCELERATION = 4200; // how quickly the ship reaches its top speed or stops, px per second squared
export const SHIP_NOSE = 26; // distance from the ship's centre up to its nose, where shots appear, px
export const LASER_SPEED = 900; // px per second
export const ROCKET_SPEED = 620; // px per second
export const DROP_SPEED = 150; // fall speed of a power-up, px per second (scaled like the alien shots)
export const DROP_DRIFT_SPEED = 220; // slowest sideways speed of a power-up moving clear of a wall, px per second
export const HOMING_DROP_SPEED = 420; // Easy: top speed at which a power-up flies to the ship, px per second
export const HOMING_RAMP_MS = 450; // Easy: time a power-up takes to reach that speed, ms
export const RESPAWN_MS = 1600; // time from losing the ship to the next one appearing, ms
export const INVULNERABLE_MS = 2000; // a fresh ship blinks and cannot be hit for this long, ms
export const INTRO_MS = 1800; // the formation flies in from above for this long before the level clock starts, ms
export const AIM_CHANCE = 0.4; // share of alien shots fired by the alien most nearly above the ship
export const SPECIAL_HP = 2; // shots a special alien takes (a basic alien takes one)

// ------------------------------------------------------------------ state

/** The two kinds of alien. */
export type AlienKind = 'basic' | 'special';

/** One alien of the formation. */
export interface Alien {
  id: number; // unique within the battle, so the view can match its sprite
  slot: number; // index into the layout's formation slots
  kind: AlienKind;
  hp: number; // hits left: 1 for a basic alien, 2 for a fresh special alien
  carrier: PowerUpId | null; // the power-up it drops when destroyed, if any
  alive: boolean;
}

/** One of the player's laser beams. */
export interface Laser {
  id: number;
  x: number; // centre, px
  y: number;
  vx: number; // px per second
  vy: number; // px per second; negative is upward
  power: number; // damage it deals: 1, or 2 for a Double Laser
  long: boolean; // true for a Double Laser, which is drawn longer
  canSplit: boolean; // true until a 3-split laser has split
}

/** One alien laser, falling straight down. */
export interface AlienShot {
  id: number;
  x: number; // centre, px
  y: number;
  vy: number; // px per second, downward
}

/** One guided rocket. */
export interface Rocket {
  id: number;
  x: number; // centre, px
  y: number;
  vx: number; // px per second
  vy: number;
  ageMs: number; // time in flight, ms
  targetId: number | null; // id of the alien it chases, or null when none is left
}

/** One power-up capsule on its way down (or, on Easy, on its way to the ship). */
export interface PowerUpDrop {
  id: number;
  type: PowerUpId;
  x: number; // centre, px
  y: number;
  targetX: number; // x it drifts to as it falls, clear of the walls, px
  driftSpeed: number; // how fast it drifts there, px per second; fast enough to be clear before it reaches the walls
  homing: boolean; // true when it flies to the ship by itself (Easy)
  ageMs: number; // time since it dropped, ms
}

/** The player's ship. */
export interface ShipState {
  x: number; // centre x, px; its centre y is the layout's `shipY`
  vx: number; // px per second
  alive: boolean; // false between being destroyed and the next ship appearing
  respawnMs: number; // while destroyed: time until the next ship appears, ms
  invulnerableMs: number; // time left of a fresh ship's grace period, ms
  cooldownMs: number; // time until the next shot may be fired, ms
}

/** What happened in the battle so far, for the level-complete screen. */
export interface BattleStats {
  beams: number; // lasers and rockets fired, split beams included
  hits: number; // beams that hit an alien
  aliensDestroyed: number;
  livesLost: number;
  powerUpsCollected: number;
}

/**
 * Stage of the battle.
 *
 * intro    - the formation flies in; the ship can move but not shoot, and the level clock has not started
 * playing  - the fight is on
 * cleared  - every alien is destroyed
 * defeated - the last life was lost
 */
export type BattleStatus = 'intro' | 'playing' | 'cleared' | 'defeated';

/** Something that happened during a step, for the view's effects. Positions are px. */
export type BattleEvent =
  | { type: 'fired'; x: number; y: number; rocket: boolean }
  | { type: 'laserSplit'; x: number; y: number }
  | { type: 'alienHit'; id: number; x: number; y: number; kind: AlienKind; frozen: boolean } // an alien survived a hit
  | { type: 'alienDestroyed'; id: number; x: number; y: number; kind: AlienKind; frozen: boolean }
  | { type: 'wallHit'; x: number; y: number; destroyed: boolean; damaged: boolean }
  | { type: 'shipDestroyed'; x: number; y: number; invasion: boolean; gameOver: boolean }
  | { type: 'shipRespawned'; x: number; y: number }
  | { type: 'powerUpDropped'; x: number; y: number; powerUp: PowerUpId }
  | { type: 'powerUpCollected'; x: number; y: number; powerUp: PowerUpId }
  | { type: 'powerUpExpired'; x: number; y: number; powerUp: PowerUpId } // still in play when the level was won, so it fizzled out
  | { type: 'cleared' };

/** The player's controls for one step. */
export interface BattleInput {
  move: number; // -1 (full left) to 1 (full right); 0 holds still
  fire: boolean; // true while fire is held; shots come as fast as the weapon allows
}

/** What a battle is set up from. */
export interface BattleSetup {
  layout: PlayLayout;
  difficulty: Difficulty;
  level: number; // 1-based
  lives: number; // lives at the start of the level
  unlimitedLives: boolean;
  random: Random; // drives every random choice of the battle
}

/** The whole battle. The view reads it; only `stepBattle` (and the tests) change it. */
export interface BattleState {
  readonly layout: PlayLayout;
  readonly difficulty: Difficulty;
  readonly settings: DifficultySettings;
  readonly level: number;
  readonly fire: AlienFire; // how the aliens fire on this level and difficulty
  readonly marchBase: number; // march speed with every alien alive, px per second
  readonly introRise: number; // how far above its start the formation begins its fly-in, px
  readonly random: Random;
  status: BattleStatus;
  introMs: number; // fly-in time left, ms
  elapsedMs: number; // level clock: time since the fly-in ended, ms
  lives: number;
  unlimitedLives: boolean;
  weapon: WeaponState; // the ship's upgrades: a plain laser at the start of the level and after every lost ship
  ship: ShipState;
  aliens: Alien[];
  formation: FormationState;
  walls: WallState[];
  lasers: Laser[];
  alienShots: AlienShot[];
  rockets: Rocket[];
  drops: PowerUpDrop[];
  slowMs: number; // Slow Down time left, ms
  freezeMs: number; // Freeze time left, ms
  alienFireMs: number; // time until the aliens' next shot, ms
  stats: BattleStats;
  nextId: number; // id handed to the next object created
}

// ------------------------------------------------------------------ set-up and queries

/**
 * Sets up a level: a fresh formation with its special aliens spread through it and its power-up carriers chosen at random,
 * undamaged walls, and the ship in the middle of its lane with a plain laser, since power-ups never carry over from one
 * level to the next.
 *
 * @param setup - The layout, difficulty, level, lives and random source.
 * @returns The battle, in its fly-in stage.
 */
export function createBattle(setup: BattleSetup): BattleState {
  const { layout, difficulty, level, random } = setup;
  const settings = DIFFICULTY_SETTINGS[difficulty];
  let nextId = 1;
  // Special aliens are placed at random but kept apart; power-ups go to random aliens, special or not.
  const specials = new Set(spreadPick(layout.slots, Math.round(layout.slots.length * settings.specialShare), random));
  const carriers = assignCarriers(layout.slots.length, settings.powerUpsPerLevel, random);
  const aliens = layout.slots.map((_, slot): Alien => {
    const special = specials.has(slot);
    return { id: nextId++, slot, kind: special ? 'special' : 'basic', hp: special ? SPECIAL_HP : 1, carrier: carriers[slot], alive: true };
  });
  const fire = alienFire(level, difficulty);
  const lowestSlot = Math.max(...layout.slots.map((slot) => slot.y));
  return {
    layout,
    difficulty,
    settings,
    level,
    fire,
    marchBase: marchSpeed(level),
    introRise: layout.formationStart.y + lowestSlot + ALIEN_SIZE.height,
    random,
    status: 'intro',
    introMs: INTRO_MS,
    elapsedMs: 0,
    lives: setup.lives,
    unlimitedLives: setup.unlimitedLives,
    weapon: { ...BASIC_WEAPON },
    ship: { x: laneCentre(layout), vx: 0, alive: true, respawnMs: 0, invulnerableMs: 0, cooldownMs: 0 },
    aliens,
    formation: createFormation(layout.formationStart),
    walls: layout.walls.map((rect) => createWall(rect, layout.wallGrid, settings.wallHits)),
    lasers: [],
    alienShots: [],
    rockets: [],
    drops: [],
    slowMs: 0,
    freezeMs: 0,
    alienFireMs: fire.intervalMs,
    stats: { beams: 0, hits: 0, aliensDestroyed: 0, livesLost: 0, powerUpsCollected: 0 },
    nextId,
  };
}

/**
 * The middle of the ship's lane, where every ship starts.
 *
 * @param layout - The play layout.
 * @returns Centre x of the lane, px.
 */
export const laneCentre = (layout: PlayLayout): number => (layout.lane.left + layout.lane.right) / 2;

/**
 * How far the formation is still above its place during the fly-in: it eases in, fast at first and slowing as it arrives.
 *
 * @param state - The battle.
 * @returns The offset, px; 0 once the fly-in is over.
 */
const introOffset = (state: BattleState): number => state.introRise * (state.introMs / INTRO_MS) ** 3;

/**
 * Where an alien is right now.
 *
 * @param state - The battle.
 * @param alien - One of its aliens.
 * @returns The alien's centre, px.
 */
export function alienPosition(state: BattleState, alien: Alien): Point {
  const slot = state.layout.slots[alien.slot];
  return { x: state.formation.originX + slot.x, y: state.formation.originY + slot.y - introOffset(state) };
}

/**
 * An alien's hit box right now.
 *
 * @param state - The battle.
 * @param alien - One of its aliens.
 * @returns The hit box, px.
 */
export function alienRect(state: BattleState, alien: Alien): Rect {
  const { x, y } = alienPosition(state, alien);
  return centeredRect(x, y, ALIEN_SIZE.width, ALIEN_SIZE.height);
}

/**
 * Size of a laser beam.
 *
 * @param laser - The beam.
 * @returns Its width and height, px.
 */
export const laserSize = (laser: Laser): Box => (laser.long ? LONG_LASER_SIZE : LASER_SIZE);

/**
 * Whether Freeze is holding the aliens.
 *
 * @param state - The battle.
 * @returns True while Freeze lasts.
 */
export const isFrozen = (state: BattleState): boolean => state.freezeMs > 0;

/**
 * How many aliens are left.
 *
 * @param state - The battle.
 * @returns The number of living aliens.
 */
export const aliensLeft = (state: BattleState): number => state.aliens.reduce((count, alien) => count + (alien.alive ? 1 : 0), 0);

/**
 * The formation's sideways speed right now: faster as it thins out, halved by Slow Down, nothing while frozen.
 *
 * @param state - The battle.
 * @returns Speed in px per second.
 */
export function formationSpeed(state: BattleState): number {
  if (isFrozen(state)) return 0;
  const killed = 1 - aliensLeft(state) / state.aliens.length;
  return state.marchBase * (1 + MARCH_SPEEDUP * killed) * (state.slowMs > 0 ? SLOW_FACTOR : 1);
}

// ------------------------------------------------------------------ the step

/**
 * Advances the battle by one step.
 *
 * @param state - The battle; it is modified.
 * @param dtMs - Length of the step, ms; keep it short (the play scene splits long frames) so fast shots are tested often.
 * @param input - The player's controls during the step.
 * @returns What happened during the step, in order.
 */
export function stepBattle(state: BattleState, dtMs: number, input: BattleInput): BattleEvent[] {
  const events: BattleEvent[] = [];
  if (state.status === 'defeated') return events;
  if (state.status === 'cleared') {
    // The level is won and its clock has stopped. The ship can still fly about (without firing), and the shots and rockets
    // already in the air fly on; alien shots can no longer hurt the ship.
    updateShip(state, dtMs, input, events);
    updateLasers(state, dtMs, events);
    updateRockets(state, dtMs, events);
    updateAlienShots(state, dtMs, events);
    return events;
  }
  updateShip(state, dtMs, input, events);
  if (state.status === 'intro') {
    // The formation flies in; nothing else moves until it is in place.
    state.introMs = Math.max(0, state.introMs - dtMs);
    if (state.introMs === 0) state.status = 'playing';
    return events;
  }
  state.elapsedMs += dtMs;
  state.slowMs = Math.max(0, state.slowMs - dtMs);
  state.freezeMs = Math.max(0, state.freezeMs - dtMs);
  updateFormation(state, dtMs);
  updateAlienFire(state, dtMs);
  updateLasers(state, dtMs, events);
  updateRockets(state, dtMs, events);
  updateAlienShots(state, dtMs, events);
  updateDrops(state, dtMs, events);
  updateInvasion(state, events);
  // A level can only be cleared while it is still being fought: losing the last ship in the same step ends it first.
  if (state.status === 'playing' && aliensLeft(state) === 0) {
    state.status = 'cleared';
    events.push({ type: 'cleared' });
    // Power-ups do not carry over to the next level, so any still in play when the level is won fizzle out, on Easy too.
    for (const drop of state.drops) events.push({ type: 'powerUpExpired', x: drop.x, y: drop.y, powerUp: drop.type });
    state.drops = [];
  }
  return events;
}

/**
 * Moves the ship toward the speed the player asks for, fires when allowed, and brings a new ship in after a loss.
 *
 * @param state - The battle; it is modified.
 * @param dtMs - Length of the step, ms.
 * @param input - The player's controls.
 * @param events - Collects what happened.
 */
function updateShip(state: BattleState, dtMs: number, input: BattleInput, events: BattleEvent[]): void {
  const { ship, layout } = state;
  const seconds = dtMs / 1000;
  if (!ship.alive) {
    // A lost ship is replaced during the fight and after it is won, but not during the fly-in.
    if (state.status === 'intro') return;
    ship.respawnMs -= dtMs;
    if (ship.respawnMs > 0) return;
    // Every new ship starts in the middle, blinking through its grace period.
    ship.alive = true;
    ship.x = laneCentre(layout);
    ship.vx = 0;
    ship.invulnerableMs = INVULNERABLE_MS;
    ship.cooldownMs = 0;
    events.push({ type: 'shipRespawned', x: ship.x, y: layout.shipY });
    return;
  }
  ship.invulnerableMs = Math.max(0, ship.invulnerableMs - dtMs);
  ship.cooldownMs = Math.max(0, ship.cooldownMs - dtMs);
  // Smooth movement: the speed eases toward what the input asks for instead of jumping to it.
  const wanted = clamp(input.move, -1, 1) * layout.shipSpeed;
  const change = SHIP_ACCELERATION * seconds;
  ship.vx += clamp(wanted - ship.vx, -change, change);
  ship.x += ship.vx * seconds;
  if (ship.x < layout.lane.left || ship.x > layout.lane.right) {
    ship.x = clamp(ship.x, layout.lane.left, layout.lane.right);
    ship.vx = 0;
  }
  if (state.status === 'playing' && input.fire && ship.cooldownMs <= 0) fireWeapon(state, events);
}

/**
 * Fires the ship's weapon once: a rocket while any are left, otherwise a laser with the weapon's upgrades.
 *
 * @param state - The battle; it is modified.
 * @param events - Collects what happened.
 */
function fireWeapon(state: BattleState, events: BattleEvent[]): void {
  const { ship, layout } = state;
  const { shot, weapon } = planShot(state.weapon);
  state.weapon = weapon;
  ship.cooldownMs = shot.cooldownMs;
  const noseY = layout.shipY - SHIP_NOSE;
  if (shot.kind === 'rocket') {
    const rocket: Rocket = { id: state.nextId++, x: ship.x, y: noseY, vx: 0, vy: -ROCKET_SPEED, ageMs: 0, targetId: null };
    rocket.targetId = pickRocketTarget(state, rocket)?.id ?? null;
    state.rockets.push(rocket);
  } else {
    const size = shot.long ? LONG_LASER_SIZE : LASER_SIZE;
    state.lasers.push({ id: state.nextId++, x: ship.x, y: noseY - size.height / 2, vx: 0, vy: -LASER_SPEED, power: shot.power, long: shot.long, canSplit: shot.canSplit });
  }
  state.stats.beams++;
  events.push({ type: 'fired', x: ship.x, y: noseY, rocket: shot.kind === 'rocket' });
}

/**
 * Marches the formation, unless Freeze holds it. Slow Down halves both its march and its steps down.
 *
 * @param state - The battle; it is modified.
 * @param dtMs - Length of the step, ms.
 */
function updateFormation(state: BattleState, dtMs: number): void {
  if (isFrozen(state)) return;
  const bounds = livingBounds(
    state.layout.slots,
    state.aliens.map((alien) => alien.alive),
  );
  if (!bounds) return;
  const { field, marchMargin } = state.layout;
  const speed = formationSpeed(state);
  const descendSpeed = DESCEND_SPEED * (state.slowMs > 0 ? SLOW_FACTOR : 1);
  marchFormation(state.formation, bounds, field.x + marchMargin, field.x + field.width - marchMargin, ALIEN_SIZE.width / 2, speed, dtMs, descendSpeed);
  // The wiggle keeps time with the march: quicker as the formation speeds up, slower under Slow Down.
  state.formation.animMs += dtMs * (speed / state.marchBase);
}

/**
 * Counts down to the aliens' next shot and fires it from the front line, unless Freeze holds them or the sky is already
 * as full of their shots as this level allows.
 *
 * @param state - The battle; it is modified.
 * @param dtMs - Length of the step, ms.
 */
function updateAlienFire(state: BattleState, dtMs: number): void {
  if (isFrozen(state)) return;
  state.alienFireMs -= dtMs;
  if (state.alienFireMs > 0) return;
  // The gaps between shots vary from 60% to 140% of the level's average, so the rain has no steady beat.
  state.alienFireMs += state.fire.intervalMs * (0.6 + 0.8 * state.random());
  if (state.alienShots.length >= state.fire.maxShots) return;
  const positions = state.aliens.map((alien) => alienPosition(state, alien));
  const alive = state.aliens.map((alien) => alien.alive);
  const shooter = chooseShooter(frontLine(positions, alive, ALIEN_SIZE.width / 2), positions, state.ship.x, state.random, AIM_CHANCE);
  if (shooter === null) return;
  const { x, y } = positions[shooter];
  state.alienShots.push({ id: state.nextId++, x, y: y + (ALIEN_SIZE.height + ALIEN_SHOT_SIZE.height) / 2, vy: state.fire.speed * state.layout.shotSpeedScale });
}

/**
 * The first standing wall cell a shot meets.
 *
 * @param state - The battle.
 * @param area - The area the shot swept this step, px.
 * @param fromAbove - True for a falling (alien) shot, false for a rising (player) one.
 * @returns The wall and the impact point, or null when the shot meets no wall.
 */
function hitWalls(state: BattleState, area: Rect, fromAbove: boolean): { wall: WallState; point: Point } | null {
  for (const wall of state.walls) {
    if (!isStanding(wall) || !rectsOverlap(wall.rect, area)) continue;
    const point = wallHit(wall, area, fromAbove);
    if (point) return { wall, point };
  }
  return null;
}

/**
 * The living alien a rising shot meets first: of those in its path, the lowest one.
 *
 * @param state - The battle.
 * @param area - The area the shot swept this step, px.
 * @returns The alien, or undefined when the path is clear.
 */
function firstAlienIn(state: BattleState, area: Rect): Alien | undefined {
  let best: Alien | undefined;
  let bestY = -Infinity;
  for (const alien of state.aliens) {
    if (!alien.alive) continue;
    const rect = alienRect(state, alien);
    if (rectsOverlap(rect, area) && rect.y > bestY) {
      best = alien;
      bestY = rect.y;
    }
  }
  return best;
}

/**
 * Moves the player's lasers: walls stop them, a 3-split laser splits once it is past the walls, and the first alien in a
 * laser's path takes its hit.
 *
 * @param state - The battle; it is modified.
 * @param dtMs - Length of the step, ms.
 * @param events - Collects what happened.
 */
function updateLasers(state: BattleState, dtMs: number, events: BattleEvent[]): void {
  const seconds = dtMs / 1000;
  const { field, wallTop } = state.layout;
  const kept: Laser[] = [];
  const spawned: Laser[] = [];
  for (const laser of state.lasers) {
    const size = laserSize(laser);
    const before = centeredRect(laser.x, laser.y, size.width, size.height);
    laser.x += laser.vx * seconds;
    laser.y += laser.vy * seconds;
    const after = centeredRect(laser.x, laser.y, size.width, size.height);
    const swept = unionRect(before, after);

    // A wall in the way stops the laser; on Normal and Hard it wears the wall down too, at half an alien shot's damage.
    const impact = hitWalls(state, swept, false);
    if (impact) {
      const amount = state.settings.playerShotsDamageWalls ? PLAYER_WALL_DAMAGE : 0;
      const destroyed = damageWall(impact.wall, amount, impact.point, state.random);
      events.push({ type: 'wallHit', x: impact.point.x, y: impact.point.y, destroyed, damaged: amount > 0 });
      continue;
    }

    // A 3-split laser becomes three beams once its tip has climbed past the top of the walls.
    if (laser.canSplit && after.y < wallTop) {
      laser.canSplit = false;
      const [left, , right] = splitVelocities(laser.vx, laser.vy, SPLIT_ANGLE);
      for (const velocity of [left, right]) spawned.push({ ...laser, id: state.nextId++, vx: velocity.vx, vy: velocity.vy });
      state.stats.beams += 2;
      events.push({ type: 'laserSplit', x: laser.x, y: after.y });
    }

    const target = firstAlienIn(state, swept);
    if (target) {
      state.stats.hits++;
      damageAlien(state, target, laser.power, events);
      continue;
    }
    // A beam that has left the field is gone.
    if (after.y + after.height < field.y || after.x + after.width < field.x || after.x > field.x + field.width) continue;
    kept.push(laser);
  }
  state.lasers = [...kept, ...spawned];
}

/**
 * The alien a rocket should chase: the nearest living one that no other rocket is already after, or simply the nearest when
 * every alien is taken.
 *
 * @param state - The battle.
 * @param rocket - The rocket choosing a target.
 * @returns The alien, or undefined when none is left.
 */
function pickRocketTarget(state: BattleState, rocket: Rocket): Alien | undefined {
  const taken = new Set(state.rockets.filter((other) => other !== rocket).map((other) => other.targetId));
  const alive = state.aliens.filter((alien) => alien.alive);
  const free = alive.filter((alien) => !taken.has(alien.id));
  let best: Alien | undefined;
  let bestDistance = Infinity;
  for (const alien of free.length > 0 ? free : alive) {
    const { x, y } = alienPosition(state, alien);
    const distance = distanceSq(rocket.x, rocket.y, x, y);
    if (distance < bestDistance) {
      best = alien;
      bestDistance = distance;
    }
  }
  return best;
}

/**
 * Flies the guided rockets after their targets. A rocket passes over walls and other aliens and always reaches the alien it
 * chases; if that alien is destroyed first, it picks a new one. A rocket destroys any alien, special or not, in one hit.
 *
 * @param state - The battle; it is modified.
 * @param dtMs - Length of the step, ms.
 * @param events - Collects what happened.
 */
function updateRockets(state: BattleState, dtMs: number, events: BattleEvent[]): void {
  const seconds = dtMs / 1000;
  const { field } = state.layout;
  const kept: Rocket[] = [];
  for (const rocket of state.rockets) {
    rocket.ageMs += dtMs;
    let target = state.aliens.find((alien) => alien.id === rocket.targetId && alien.alive);
    if (!target) {
      target = pickRocketTarget(state, rocket);
      rocket.targetId = target?.id ?? null;
    }
    if (target) {
      const { x, y } = alienPosition(state, target);
      steerToward(rocket, x, y, ROCKET_SPEED, rocket.ageMs, dtMs);
      if (rectsOverlap(centeredRect(rocket.x, rocket.y, ROCKET_SIZE.width, ROCKET_SIZE.width), alienRect(state, target))) {
        state.stats.hits++;
        damageAlien(state, target, target.hp, events);
        continue;
      }
    } else {
      // Nothing left to chase: fly straight on until off the field.
      rocket.x += rocket.vx * seconds;
      rocket.y += rocket.vy * seconds;
    }
    const outside = rocket.y < field.y - ROCKET_SIZE.height || rocket.x < field.x - ROCKET_SIZE.height || rocket.x > field.x + field.width + ROCKET_SIZE.height;
    if (!outside) kept.push(rocket);
  }
  state.rockets = kept;
}

/**
 * Deals damage to an alien. A basic alien, or a special one out of hit points, is destroyed and drops its power-up if it
 * carries one; a special alien that survives shows its damage.
 *
 * @param state - The battle; it is modified.
 * @param alien - The alien hit.
 * @param power - Damage dealt.
 * @param events - Collects what happened.
 */
function damageAlien(state: BattleState, alien: Alien, power: number, events: BattleEvent[]): void {
  const { x, y } = alienPosition(state, alien);
  const frozen = isFrozen(state);
  alien.hp -= power;
  if (alien.hp > 0) {
    events.push({ type: 'alienHit', id: alien.id, x, y, kind: alien.kind, frozen });
    return;
  }
  alien.alive = false;
  state.stats.aliensDestroyed++;
  events.push({ type: 'alienDestroyed', id: alien.id, x, y, kind: alien.kind, frozen });
  if (alien.carrier) dropPowerUp(state, alien.carrier, x, y, events);
}

/**
 * Releases a power-up where an alien was destroyed. On Easy it flies to the ship by itself; otherwise it falls, drifting
 * sideways where needed so it never comes down on top of a wall, and staying where the ship can reach it. The drift is
 * quick enough to clear the wall before the power-up reaches it, however close above the wall it was released.
 *
 * @param state - The battle; it is modified.
 * @param type - The power-up.
 * @param x - Where it was released, px.
 * @param y - Where it was released, px.
 * @param events - Collects what happened.
 */
function dropPowerUp(state: BattleState, type: PowerUpId, x: number, y: number, events: BattleEvent[]): void {
  const { lane, wallTop, shotSpeedScale } = state.layout;
  const homing = state.settings.autoCollect;
  const walls = state.walls.filter(isStanding).map((wall) => ({ left: wall.rect.x, right: wall.rect.x + wall.rect.width }));
  const targetX = homing ? x : safeDropX(x, walls, DROP_SIZE.width / 2, lane.left, lane.right);
  // Time until its bottom edge reaches the top of the walls, s; one released lower than that starts clear of them at once.
  const timeToWalls = (wallTop - (y + DROP_SIZE.height / 2)) / (DROP_SPEED * shotSpeedScale);
  const startX = timeToWalls > 0 ? x : targetX;
  const driftSpeed = timeToWalls > 0 ? Math.max(DROP_DRIFT_SPEED, Math.abs(targetX - x) / timeToWalls) : DROP_DRIFT_SPEED;
  state.drops.push({ id: state.nextId++, type, x: startX, y, targetX, driftSpeed, homing, ageMs: 0 });
  events.push({ type: 'powerUpDropped', x, y, powerUp: type });
}

/**
 * Moves the alien shots: a wall stops one and takes a full hit, and one that reaches the ship destroys it (unless the ship is
 * still in its grace period, or the level is already won).
 *
 * @param state - The battle; it is modified.
 * @param dtMs - Length of the step, ms.
 * @param events - Collects what happened.
 */
function updateAlienShots(state: BattleState, dtMs: number, events: BattleEvent[]): void {
  const seconds = dtMs / 1000;
  const { field, shipY } = state.layout;
  const { ship } = state;
  const kept: AlienShot[] = [];
  for (const shot of state.alienShots) {
    const before = centeredRect(shot.x, shot.y, ALIEN_SHOT_SIZE.width, ALIEN_SHOT_SIZE.height);
    shot.y += shot.vy * seconds;
    const after = centeredRect(shot.x, shot.y, ALIEN_SHOT_SIZE.width, ALIEN_SHOT_SIZE.height);
    const swept = unionRect(before, after);
    const impact = hitWalls(state, swept, true);
    if (impact) {
      const destroyed = damageWall(impact.wall, 1, impact.point, state.random);
      events.push({ type: 'wallHit', x: impact.point.x, y: impact.point.y, destroyed, damaged: true });
      continue;
    }
    const vulnerable = state.status === 'playing' && ship.alive && ship.invulnerableMs <= 0;
    if (vulnerable && rectsOverlap(swept, centeredRect(ship.x, shipY + 4, SHIP_HITBOX.width, SHIP_HITBOX.height))) {
      destroyShip(state, false, events);
      continue;
    }
    if (after.y < field.y + field.height) kept.push(shot);
  }
  state.alienShots = kept;
}

/**
 * Moves the power-ups and hands the ship any it reaches. A falling one that passes the ship is lost; on Easy they fly to
 * the ship, waiting in place while it is gone.
 *
 * @param state - The battle; it is modified.
 * @param dtMs - Length of the step, ms.
 * @param events - Collects what happened.
 */
function updateDrops(state: BattleState, dtMs: number, events: BattleEvent[]): void {
  const seconds = dtMs / 1000;
  const { ship, layout } = state;
  const reach = centeredRect(ship.x, layout.shipY, SHIP_REACH.width, SHIP_REACH.height);
  const kept: PowerUpDrop[] = [];
  for (const drop of state.drops) {
    drop.ageMs += dtMs;
    if (drop.homing) {
      if (ship.alive) {
        // Speeds up over its first moments, then heads straight for the ship.
        const speed = HOMING_DROP_SPEED * Math.min(1, drop.ageMs / HOMING_RAMP_MS);
        const dx = ship.x - drop.x;
        const dy = layout.shipY - drop.y;
        const distance = Math.hypot(dx, dy);
        const travel = Math.min(distance, speed * seconds);
        if (distance > 0) {
          drop.x += (dx / distance) * travel;
          drop.y += (dy / distance) * travel;
        }
      }
    } else {
      drop.y += DROP_SPEED * layout.shotSpeedScale * seconds;
      const drift = drop.driftSpeed * seconds;
      drop.x += clamp(drop.targetX - drop.x, -drift, drift);
    }
    if (ship.alive && rectsOverlap(centeredRect(drop.x, drop.y, DROP_SIZE.width, DROP_SIZE.height), reach)) {
      collectPowerUp(state, drop, events);
      continue;
    }
    if (drop.y - DROP_SIZE.height / 2 < layout.field.y + layout.field.height) kept.push(drop);
  }
  state.drops = kept;
}

/**
 * Hands a power-up to the ship: applies it, counts it and reports it. The caller removes it from the battle.
 *
 * @param state - The battle; it is modified.
 * @param drop - The power-up collected.
 * @param events - Collects what happened.
 */
function collectPowerUp(state: BattleState, drop: PowerUpDrop, events: BattleEvent[]): void {
  applyPowerUp(state, drop.type);
  state.stats.powerUpsCollected++;
  events.push({ type: 'powerUpCollected', x: drop.x, y: drop.y, powerUp: drop.type });
}

/**
 * Applies a collected power-up: Slow Down and Freeze start (or restart) their timers, Fortify repairs every wall, and the
 * rest upgrade the weapon.
 *
 * @param state - The battle; it is modified.
 * @param type - The power-up.
 */
export function applyPowerUp(state: BattleState, type: PowerUpId): void {
  switch (type) {
    case 'slow':
      state.slowMs = EFFECT_MS;
      break;
    case 'freeze':
      state.freezeMs = EFFECT_MS;
      break;
    case 'fortify':
      for (const wall of state.walls) restoreWall(wall);
      break;
    default:
      state.weapon = upgradeWeapon(state.weapon, type);
  }
}

/**
 * Lets aliens crush any wall they march into, and handles an invasion: once an alien reaches the ship's level the ship is
 * lost and the formation is driven back up to where it started.
 *
 * @param state - The battle; it is modified.
 * @param events - Collects what happened.
 */
function updateInvasion(state: BattleState, events: BattleEvent[]): void {
  let lowest = -Infinity;
  for (const alien of state.aliens) {
    if (!alien.alive) continue;
    const rect = alienRect(state, alien);
    lowest = Math.max(lowest, rect.y + rect.height);
    for (const wall of state.walls) {
      if (isStanding(wall) && rectsOverlap(rect, wall.rect) && crushWall(wall, rect)) {
        events.push({ type: 'wallHit', x: wall.rect.x + wall.rect.width / 2, y: wall.rect.y + wall.rect.height / 2, destroyed: true, damaged: true });
      }
    }
  }
  if (lowest < state.layout.invasionY) return;
  if (state.ship.alive) destroyShip(state, true, events);
  state.formation.originY = state.layout.formationStart.y;
  state.formation.descendLeft = 0;
}

/**
 * Destroys the ship: a life is lost (unless lives are unlimited), the weapon goes back to a single laser, and either the next
 * ship is on its way or, with no lives left, the battle is lost.
 *
 * @param state - The battle; it is modified.
 * @param invasion - True when the aliens reached the ship's level, false when it was shot.
 * @param events - Collects what happened.
 */
function destroyShip(state: BattleState, invasion: boolean, events: BattleEvent[]): void {
  const { ship } = state;
  ship.alive = false;
  ship.vx = 0;
  ship.respawnMs = RESPAWN_MS;
  state.weapon = { ...BASIC_WEAPON };
  state.stats.livesLost++;
  if (!state.unlimitedLives) state.lives = Math.max(0, state.lives - 1);
  const gameOver = !state.unlimitedLives && state.lives === 0;
  if (gameOver) state.status = 'defeated';
  events.push({ type: 'shipDestroyed', x: ship.x, y: state.layout.shipY, invasion, gameOver });
}
