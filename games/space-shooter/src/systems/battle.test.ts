/**
 * Tests for the battle simulation: shooting aliens, the split and double lasers, rockets, walls, lives, power-ups,
 * Freeze and Slow Down, invasions and clearing a level.
 */
import { describe, expect, it } from 'vitest';
import {
  ALIEN_SIZE,
  DROP_SIZE,
  INTRO_MS,
  RESPAWN_MS,
  alienPosition,
  applyPowerUp,
  createBattle,
  formationSpeed,
  stepBattle,
  type Alien,
  type BattleEvent,
  type BattleInput,
  type BattleSetup,
  type BattleState,
} from './battle';
import { playLayout } from './layout';
import { createRng } from './rng';
import { BASIC_WEAPON } from './weapon';

const IDLE: BattleInput = { move: 0, fire: false };
const FIRE: BattleInput = { move: 0, fire: true };

/**
 * A landscape Normal battle on level 1, set up straight into play, with the aliens holding their fire unless a test lets
 * them shoot.
 *
 * @param overrides - Set-up values to change.
 * @param skipIntro - True (the default) to skip the fly-in.
 * @returns The battle.
 */
function battle(overrides: Partial<BattleSetup> = {}, skipIntro = true): BattleState {
  const state = createBattle({
    layout: playLayout('landscape', false),
    difficulty: 'normal',
    level: 1,
    lives: 5,
    unlimitedLives: false,
    random: createRng(42),
    ...overrides,
  });
  if (skipIntro) {
    state.introMs = 0;
    state.status = 'playing';
  }
  state.alienFireMs = Infinity;
  return state;
}

/**
 * Steps a battle in 16 ms steps.
 *
 * @param state - The battle.
 * @param ms - How long to run it, ms.
 * @param input - The controls held throughout.
 * @returns Every event of every step.
 */
function run(state: BattleState, ms: number, input: BattleInput = IDLE): BattleEvent[] {
  const events: BattleEvent[] = [];
  for (let t = 0; t < ms; t += 16) events.push(...stepBattle(state, 16, input));
  return events;
}

/**
 * The aliens of the bottom row, left to right; nothing stands between them and the ship.
 *
 * @param state - The battle.
 * @returns The aliens.
 */
function bottomRow(state: BattleState): Alien[] {
  const lowest = Math.max(...state.layout.slots.map((slot) => slot.y));
  return state.aliens.filter((alien) => state.layout.slots[alien.slot].y === lowest);
}

/**
 * Turns an alien into a basic or special one carrying nothing.
 *
 * @param alien - The alien; it is modified.
 * @param kind - The kind to make it.
 * @returns The alien.
 */
function make(alien: Alien, kind: 'basic' | 'special'): Alien {
  alien.kind = kind;
  alien.hp = kind === 'special' ? 2 : 1;
  alien.carrier = null;
  return alien;
}

/**
 * Puts a rising laser just under an alien.
 *
 * @param state - The battle.
 * @param alien - The alien to hit.
 * @param power - The laser's damage.
 */
function laserAt(state: BattleState, alien: Alien, power = 1): void {
  const { x, y } = alienPosition(state, alien);
  state.lasers.push({ id: state.nextId++, x, y: y + 40, vx: 0, vy: -900, power, long: power > 1, canSplit: false });
}

/**
 * Puts a falling alien shot just above the ship.
 *
 * @param state - The battle.
 */
function shotAtShip(state: BattleState): void {
  state.alienShots.push({ id: state.nextId++, x: state.ship.x, y: state.layout.shipY - 50, vy: 400 });
}

/**
 * The events of one type.
 *
 * @param events - Events to look through.
 * @param type - The type wanted.
 * @returns The matching events.
 */
const ofType = <T extends BattleEvent['type']>(events: BattleEvent[], type: T): Extract<BattleEvent, { type: T }>[] =>
  events.filter((event): event is Extract<BattleEvent, { type: T }> => event.type === type);

describe('createBattle', () => {
  it("sets up 50 aliens with the difficulty's share of specials, its power-up carriers and wall strength", () => {
    for (const [difficulty, specials, carriers, wallHits] of [
      ['easy', 10, 15, 15],
      ['normal', 15, 10, 10],
      ['hard', 15, 10, 10],
    ] as const) {
      const state = battle({ difficulty });
      expect(state.aliens).toHaveLength(50);
      expect(state.aliens.filter((alien) => alien.kind === 'special')).toHaveLength(specials);
      expect(state.aliens.filter((alien) => alien.carrier !== null)).toHaveLength(carriers);
      expect(state.walls.every((wall) => wall.hp === wallHits)).toBe(true);
      expect(state.ship.x).toBe(640); // the middle
    }
  });

  it('flies the formation in before the clock starts, and the ship cannot shoot meanwhile', () => {
    const state = battle({}, false);
    expect(alienPosition(state, state.aliens[0]).y).toBeLessThan(0);
    const events = run(state, INTRO_MS - 96, FIRE);
    expect(ofType(events, 'fired')).toHaveLength(0);
    expect(state.elapsedMs).toBe(0);
    run(state, 160);
    expect(state.status).toBe('playing');
    expect(state.elapsedMs).toBeGreaterThan(0);
    expect(alienPosition(state, state.aliens[0]).y).toBeCloseTo(state.layout.formationStart.y);
  });
});

describe('the ship', () => {
  it('eases up to speed and stays in its lane', () => {
    const state = battle();
    stepBattle(state, 16, { move: 1, fire: false });
    expect(state.ship.vx).toBeGreaterThan(0);
    expect(state.ship.vx).toBeLessThan(state.layout.shipSpeed);
    run(state, 4000, { move: 1, fire: false });
    expect(state.ship.x).toBe(state.layout.lane.right);
  });

  it('fires as fast as its weapon allows while fire is held, with the upgrades it has', () => {
    const state = battle();
    state.weapon.double = true;
    stepBattle(state, 16, FIRE);
    expect(state.lasers[0]).toMatchObject({ power: 2, long: true });
    run(state, 984, FIRE);
    expect(state.stats.beams).toBe(4); // at 0, 300, 600 and 900 ms
  });
});

describe('shooting aliens', () => {
  it('destroys a basic alien with one laser, a special alien with two, or with one Double Laser', () => {
    const state = battle();
    const [basic, special, other] = bottomRow(state);
    make(basic, 'basic');
    make(special, 'special');
    make(other, 'special');

    laserAt(state, basic);
    expect(ofType(run(state, 64), 'alienDestroyed')).toMatchObject([{ kind: 'basic' }]);
    expect(basic.alive).toBe(false);

    laserAt(state, special);
    expect(ofType(run(state, 64), 'alienHit')).toMatchObject([{ kind: 'special' }]);
    expect(special).toMatchObject({ alive: true, hp: 1 });
    laserAt(state, special);
    run(state, 64);
    expect(special.alive).toBe(false);

    laserAt(state, other, 2);
    run(state, 64);
    expect(other.alive).toBe(false);
    expect(state.stats.hits).toBe(4);
  });

  it('splits a 3-split laser into three beams once it is past the walls', () => {
    const state = battle();
    state.weapon.split = true;
    stepBattle(state, 16, FIRE); // from the middle, between two walls
    expect(state.lasers).toHaveLength(1);
    const events = run(state, 160);
    expect(ofType(events, 'laserSplit')).toHaveLength(1);
    expect(state.lasers).toHaveLength(3);
    expect(state.lasers.map((laser) => Math.sign(Math.round(laser.vx))).sort()).toEqual([-1, 0, 1]);
  });

  it('sends guided rockets over the walls to their targets, destroying even a special alien in one hit', () => {
    const state = battle();
    for (const alien of state.aliens) make(alien, 'special');
    state.weapon.rockets = 3;
    state.ship.x = state.walls[1].rect.x + state.walls[1].rect.width / 2; // right under a wall
    for (let rocket = 1; rocket <= 3; rocket++) {
      stepBattle(state, 16, FIRE);
      const events = run(state, 2000);
      expect(ofType(events, 'alienDestroyed')).toHaveLength(1);
      expect(state.stats.aliensDestroyed).toBe(rocket);
    }
    expect(state.weapon.rockets).toBe(0);
    expect(state.walls[1].hp).toBe(10); // the rockets flew over it
  });
});

describe('walls', () => {
  it('take a full hit from an alien shot and half a hit from a laser, but no damage from lasers on Easy', () => {
    for (const [difficulty, expected] of [
      ['normal', 9.5],
      ['easy', 15],
    ] as const) {
      const state = battle({ difficulty });
      const wall = state.walls[0];
      state.lasers.push({ id: 999, x: wall.rect.x + 12, y: wall.rect.y + wall.rect.height + 20, vx: 0, vy: -900, power: 1, long: false, canSplit: false });
      expect(ofType(run(state, 96), 'wallHit')).toHaveLength(1);
      expect(wall.hp).toBe(expected);
      expect(state.lasers).toHaveLength(0); // stopped either way
    }
    const state = battle();
    const wall = state.walls[1];
    state.alienShots.push({ id: 998, x: wall.rect.x + 30, y: wall.rect.y - 20, vy: 300 });
    run(state, 160);
    expect(wall.hp).toBe(9);
    expect(state.alienShots).toHaveLength(0);
  });
});

describe('losing the ship', () => {
  it('costs a life and the upgrades, then brings a new ship in the middle that cannot be hit at first', () => {
    const state = battle();
    state.weapon = { split: true, double: true, rockets: 2 };
    state.ship.x = 320;
    shotAtShip(state);
    expect(ofType(run(state, 300), 'shipDestroyed')).toMatchObject([{ invasion: false, gameOver: false }]);
    expect(state.lives).toBe(4);
    expect(state.weapon).toEqual(BASIC_WEAPON);

    expect(ofType(run(state, RESPAWN_MS), 'shipRespawned')).toHaveLength(1);
    expect(state.ship).toMatchObject({ alive: true, x: 640 });
    shotAtShip(state);
    run(state, 300);
    expect(state.lives).toBe(4); // the grace period
  });

  it('loses the battle with the last life, but never with unlimited lives', () => {
    const last = battle({ lives: 1 });
    shotAtShip(last);
    expect(ofType(run(last, 300), 'shipDestroyed')).toMatchObject([{ gameOver: true }]);
    expect(last.status).toBe('defeated');
    expect(run(last, 100)).toEqual([]); // nothing happens any more

    const endless = battle({ lives: 1, unlimitedLives: true });
    shotAtShip(endless);
    run(endless, 300 + RESPAWN_MS);
    expect(endless.status).toBe('playing');
    expect(endless.ship.alive).toBe(true);
    expect(endless.lives).toBe(1);
  });

  it('costs a life and drives the formation back up when the aliens reach the ship', () => {
    const state = battle();
    const lowest = Math.max(...state.layout.slots.map((slot) => slot.y));
    state.formation.originY = state.layout.invasionY - lowest - ALIEN_SIZE.height / 2 + 1;
    expect(ofType(run(state, 16), 'shipDestroyed')).toMatchObject([{ invasion: true }]);
    expect(state.lives).toBe(4);
    expect(state.formation.originY).toBe(state.layout.formationStart.y);
  });
});

describe('power-ups', () => {
  it('fall clear of the walls and are collected by a ship flying under them', () => {
    const state = battle();
    const alien = make(bottomRow(state)[0], 'basic');
    alien.carrier = 'double';
    // Put the alien right above a wall.
    const wall = state.walls[1];
    state.formation.originX = wall.rect.x + wall.rect.width / 2 - state.layout.slots[alien.slot].x;
    laserAt(state, alien);
    expect(ofType(run(state, 64), 'powerUpDropped')).toMatchObject([{ powerUp: 'double' }]);
    const drop = state.drops[0];
    const clear = drop.targetX <= wall.rect.x - DROP_SIZE.width / 2 || drop.targetX >= wall.rect.x + wall.rect.width + DROP_SIZE.width / 2;
    expect(clear).toBe(true);

    state.ship.x = drop.targetX;
    expect(ofType(run(state, 4000), 'powerUpCollected')).toMatchObject([{ powerUp: 'double' }]);
    expect(state.weapon.double).toBe(true);
  });

  it('are lost when the ship is not under them', () => {
    const state = battle();
    const alien = make(bottomRow(state)[9], 'basic');
    alien.carrier = 'split';
    state.ship.x = state.layout.lane.left;
    laserAt(state, alien);
    run(state, 5000);
    expect(state.drops).toHaveLength(0);
    expect(state.weapon.split).toBe(false);
  });

  it('fly to the ship by themselves on Easy', () => {
    const state = battle({ difficulty: 'easy' });
    const alien = make(bottomRow(state)[9], 'basic');
    alien.carrier = 'slow';
    state.ship.x = state.layout.lane.left;
    laserAt(state, alien);
    expect(ofType(run(state, 4000), 'powerUpCollected')).toMatchObject([{ powerUp: 'slow' }]);
    expect(state.slowMs).toBeGreaterThan(0);
  });

  it('Freeze holds the formation and its fire still, and Slow Down halves its march', () => {
    const state = battle();
    state.alienFireMs = 10;
    applyPowerUp(state, 'freeze');
    const x = state.formation.originX;
    run(state, 4800);
    expect(state.formation.originX).toBe(x);
    expect(state.alienShots).toHaveLength(0);
    run(state, 400);
    expect(state.formation.originX).not.toBe(x);
    expect(state.alienShots).toHaveLength(1);

    const slow = battle();
    const normal = formationSpeed(slow);
    applyPowerUp(slow, 'slow');
    expect(formationSpeed(slow)).toBeCloseTo(normal / 2);
    run(slow, 5100);
    expect(formationSpeed(slow)).toBeCloseTo(normal, 0);
  });

  it('Fortify repairs every wall, even a destroyed one', () => {
    const state = battle();
    state.walls[0].hp = 0;
    state.walls[0].cells.fill(false);
    state.walls[2].hp = 3;
    applyPowerUp(state, 'fortify');
    for (const wall of state.walls) {
      expect(wall.hp).toBe(wall.maxHp);
      expect(wall.cells).toEqual(wall.shape);
    }
  });
});

describe('clearing a level', () => {
  it('is cleared when the last alien is destroyed', () => {
    const state = battle();
    for (const alien of state.aliens.slice(1)) alien.alive = false;
    laserAt(state, make(state.aliens[0], 'basic'));
    expect(ofType(run(state, 64), 'cleared')).toHaveLength(1);
    expect(state.status).toBe('cleared');
    const clock = state.elapsedMs;
    run(state, 100);
    expect(state.elapsedMs).toBe(clock); // the clock has stopped
  });

  it('lets the power-ups still in play fizzle out when the level is won, on Easy too, as they would not carry over', () => {
    for (const difficulty of ['easy', 'normal'] as const) {
      const state = battle({ difficulty });
      // One power-up already on its way down to the ship, and one carried by the last alien.
      const { x } = state.ship;
      state.drops.push({ id: 900, type: 'split', x, y: state.layout.shipY - 150, targetX: x, driftSpeed: 220, homing: difficulty === 'easy', ageMs: 0 });
      for (const alien of state.aliens.slice(1)) alien.alive = false;
      const last = make(state.aliens[0], 'basic');
      last.carrier = 'double';
      laserAt(state, last);
      const events = run(state, 3000);
      expect(state.status).toBe('cleared');
      expect(ofType(events, 'powerUpExpired').map((event) => event.powerUp).sort()).toEqual(['double', 'split']);
      expect(ofType(events, 'powerUpCollected')).toHaveLength(0);
      expect(state.drops).toHaveLength(0);
      expect(state.weapon).toEqual(BASIC_WEAPON);
    }
  });

  it('lets the shots and rockets already in the air fly on after the level is won, without hurting the ship', () => {
    const state = battle();
    state.ship.x = 300;
    for (const alien of state.aliens) alien.alive = false;
    stepBattle(state, 16, IDLE);
    expect(state.status).toBe('cleared');
    shotAtShip(state);
    state.rockets.push({ id: 901, x: 300, y: 400, vx: 0, vy: -620, ageMs: 0, targetId: null });
    run(state, 1500);
    expect(state.alienShots).toHaveLength(0); // it fell past the ship and off the field
    expect(state.rockets).toHaveLength(0); // it flew off the top instead of hanging in mid-air
    expect(state.ship.alive).toBe(true);
    expect(state.lives).toBe(5);
    // The ship still answers the controls.
    run(state, 200, { move: 1, fire: false });
    expect(state.ship.x).toBeGreaterThan(300);
  });
});

describe('Slow Down and the drops', () => {
  it('halves the speed of the formation stepping down as well as marching', () => {
    const normal = battle();
    const slowed = battle();
    applyPowerUp(slowed, 'slow');
    for (const state of [normal, slowed]) {
      state.formation.descendLeft = 20;
      stepBattle(state, 50, IDLE);
    }
    const start = normal.layout.formationStart.y;
    expect(slowed.formation.originY - start).toBeCloseTo((normal.formation.originY - start) / 2);
  });

  it('keeps a power-up released just above a wall from ever falling onto it', () => {
    const state = battle();
    const alien = make(bottomRow(state)[0], 'basic');
    alien.carrier = 'freeze';
    // Put the alien right above the middle of a wall, its bottom edge 30 px over the wall's top.
    const wall = state.walls[2];
    const slot = state.layout.slots[alien.slot];
    state.formation.originX = wall.rect.x + wall.rect.width / 2 - slot.x;
    state.formation.originY = wall.rect.y - ALIEN_SIZE.height / 2 - 30 - slot.y;
    // A laser just under the alien, still clear of the wall.
    const { x, y } = alienPosition(state, alien);
    state.lasers.push({ id: 999, x, y: y + 26, vx: 0, vy: -900, power: 1, long: false, canSplit: false });
    run(state, 32);
    expect(state.drops).toHaveLength(1);
    for (let t = 0; t < 3000 && state.drops.length > 0; t += 16) {
      const drop = state.drops[0];
      const overlapping = drop.x + DROP_SIZE.width / 2 > wall.rect.x && drop.x - DROP_SIZE.width / 2 < wall.rect.x + wall.rect.width && drop.y + DROP_SIZE.height / 2 > wall.rect.y;
      expect(overlapping).toBe(false);
      stepBattle(state, 16, IDLE);
    }
  });
});
