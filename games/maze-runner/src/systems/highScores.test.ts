/**
 * Tests for the saved top-five score tables: loading, ranking, trimming, the unlimited-lives flag and coping with bad storage.
 */
import { describe, expect, it } from 'vitest';
import {
  TOP_SCORE_COUNT,
  bestScore,
  formatHighScore,
  insertScore,
  loadTopScores,
  recordScore,
  recordScores,
  topScoresKey,
  type HighScore,
  type ScoreStorage,
} from './highScores';

/**
 * In-memory stand-in for localStorage.
 *
 * @param initial - Key/value pairs the storage starts with, keyed the way the game saves them.
 * @returns A `ScoreStorage` backed by a copy of `initial`, so a test never touches the real browser storage.
 */
function memoryStorage(initial: Record<string, string> = {}): ScoreStorage {
  const data = { ...initial };
  return {
    getItem: (key) => data[key] ?? null,
    setItem: (key, value) => {
      data[key] = value;
    },
  };
}

/**
 * An entry earned with the usual three lives.
 *
 * @param score - The entry's score.
 * @returns The entry.
 */
const limited = (score: number): HighScore => ({ score, unlimited: false });

/**
 * An entry earned with unlimited lives.
 *
 * @param score - The entry's score.
 * @returns The entry.
 */
const unlimited = (score: number): HighScore => ({ score, unlimited: true });

/**
 * The scores of a table, without their flags.
 *
 * @param table - Entries, highest first.
 * @returns Their scores, in the same order.
 */
const scoresOf = (table: readonly HighScore[]): number[] => table.map((entry) => entry.score);

// Loading returns only valid positive scores, highest first, and treats unreadable data as an empty table.
describe('loadTopScores', () => {
  it('is empty before anything is saved', () => {
    expect(loadTopScores('normal', memoryStorage())).toEqual([]);
  });

  it('ignores corrupt or malformed data', () => {
    expect(loadTopScores('normal', memoryStorage({ [topScoresKey('normal')]: '{not json' }))).toEqual([]); // not valid JSON
    expect(loadTopScores('normal', memoryStorage({ [topScoresKey('normal')]: '{"a":1}' }))).toEqual([]); // valid JSON, but an object rather than an array
    // Only the positive scores survive, highest first.
    const saved = '[5,"x",null,-3,400,{"score":"9"},{"unlimited":true},{"score":-1,"unlimited":true}]';
    expect(loadTopScores('normal', memoryStorage({ [topScoresKey('normal')]: saved }))).toEqual([limited(400), limited(5)]);
  });

  it('reads the unlimited-lives flag, and old saves of plain numbers as limited lives', () => {
    const saved = '[300,{"score":700,"unlimited":true},{"score":500},{"score":200,"unlimited":"yes"}]';
    expect(loadTopScores('normal', memoryStorage({ [topScoresKey('normal')]: saved }))).toEqual([unlimited(700), limited(500), limited(300), limited(200)]);
  });
});

// Recording a score slots it in by rank, keeps at most five per difficulty, and still reports the result if saving fails.
describe('recordScore', () => {
  it('keeps scores sorted highest first and reports the rank', () => {
    const storage = memoryStorage();
    expect(recordScore('normal', limited(500), storage).rank).toBe(0); // the first score takes first place (rank is 0-based)
    expect(recordScore('normal', limited(900), storage).rank).toBe(0); // beats 500
    expect(recordScore('normal', limited(700), storage).rank).toBe(1); // lands between 900 and 500
    expect(scoresOf(loadTopScores('normal', storage))).toEqual([900, 700, 500]);
  });

  it('keeps whether each score was earned with unlimited lives', () => {
    const storage = memoryStorage();
    recordScore('hard', limited(600), storage);
    recordScore('hard', unlimited(800), storage);
    expect(loadTopScores('hard', storage)).toEqual([unlimited(800), limited(600)]);
  });

  it('rewrites an old save of plain numbers as flagged entries', () => {
    const storage = memoryStorage({ [topScoresKey('normal')]: '[900,500]' });
    recordScore('normal', unlimited(700), storage);
    expect(JSON.parse(storage.getItem(topScoresKey('normal')) ?? '[]')).toEqual([limited(900), unlimited(700), limited(500)]);
  });

  it('keeps only the top five and drops the lowest', () => {
    const storage = memoryStorage();
    for (const score of [100, 200, 300, 400, 500]) recordScore('hard', limited(score), storage);

    // The table is full: 500, 400, 300, 200, 100. A 350 beats 300 and below, so it ranks third and pushes 100 off.
    const beaten = recordScore('hard', unlimited(350), storage);
    expect(beaten.rank).toBe(2);
    expect(beaten.top).toEqual([limited(500), limited(400), unlimited(350), limited(300), limited(200)]);
    expect(beaten.top).toHaveLength(TOP_SCORE_COUNT);
  });

  it('does not rank a score that misses the table', () => {
    const storage = memoryStorage();
    for (const score of [100, 200, 300, 400, 500]) recordScore('hard', limited(score), storage);

    // The table is full and 50 is below its lowest score (100), so it does not make the table.
    const missed = recordScore('hard', limited(50), storage);
    expect(missed.rank).toBeNull();
    expect(scoresOf(loadTopScores('hard', storage))).toEqual([500, 400, 300, 200, 100]);
  });

  it('ranks a tie below the existing equal score', () => {
    const storage = memoryStorage();
    recordScore('normal', limited(600), storage);
    expect(recordScore('normal', unlimited(600), storage).rank).toBe(1); // the earlier 600 keeps first place
    expect(loadTopScores('normal', storage)).toEqual([limited(600), unlimited(600)]);
  });

  it('ignores zero and negative scores', () => {
    const storage = memoryStorage();
    expect(recordScore('normal', limited(0), storage).rank).toBeNull();
    expect(recordScore('normal', unlimited(-10), storage).rank).toBeNull();
    expect(loadTopScores('normal', storage)).toEqual([]);
  });

  it('keeps a separate table for each difficulty', () => {
    const storage = memoryStorage();
    recordScore('easy', limited(500), storage);
    recordScore('normal', unlimited(800), storage);
    recordScore('hard', limited(300), storage);
    recordScore('veryHard', limited(200), storage);
    expect(bestScore('easy', storage)).toEqual(limited(500));
    expect(bestScore('normal', storage)).toEqual(unlimited(800));
    expect(bestScore('hard', storage)).toEqual(limited(300));
    expect(bestScore('veryHard', storage)).toEqual(limited(200));
  });

  it('still reports the result when saving fails', () => {
    // Empty storage that refuses every save, as when the quota is exceeded.
    const failing: ScoreStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota exceeded');
      },
    };
    expect(recordScore('normal', limited(250), failing)).toEqual({ top: [limited(250)], rank: 0 }); // the score still counts for this session
  });
});

// The best score is the top entry, or undefined when nothing is saved.
describe('bestScore', () => {
  it('is undefined when there are no scores', () => {
    expect(bestScore('normal', memoryStorage())).toBeUndefined();
  });
});

// An entry is shown with thousands separators, and an asterisk when it was earned with unlimited lives.
describe('formatHighScore', () => {
  it('marks only unlimited-lives scores', () => {
    expect(formatHighScore(limited(12345))).toBe('12,345');
    expect(formatHighScore(unlimited(12345))).toBe('12,345*');
  });
});

// Inserting works on a table in memory: it ranks the score and returns the new table without touching the old one or any storage.
describe('insertScore', () => {
  it('slots the score in by rank and leaves the old table unchanged', () => {
    const table = [limited(900), limited(500)];
    expect(insertScore(table, unlimited(700))).toEqual({ top: [limited(900), unlimited(700), limited(500)], rank: 1 });
    expect(table).toEqual([limited(900), limited(500)]);
  });

  it('ranks a tie below the equal score, and drops the lowest of a full table', () => {
    expect(insertScore([limited(600)], limited(600))).toEqual({ top: [limited(600), limited(600)], rank: 1 });
    const full = [500, 400, 300, 200, 100].map(limited);
    expect(scoresOf(insertScore(full, limited(250)).top)).toEqual([500, 400, 300, 250, 200]);
    expect(insertScore(full, limited(250)).rank).toBe(3);
  });

  it('does not rank a score that misses the table', () => {
    expect(insertScore([500, 400, 300, 200, 100].map(limited), limited(100)).rank).toBeNull(); // ties the last place, which the earlier score keeps
    expect(insertScore([], limited(0)).rank).toBeNull();
  });
});

// Both players of a versus match are recorded together; the better score goes in first so each rank reported is final.
describe('recordScores', () => {
  it('reports each rank as the place it finally holds when both scores qualify', () => {
    const storage = memoryStorage();
    recordScore('normal', limited(1000), storage);
    recordScore('normal', limited(500), storage);
    // Player two's 900 beats player one's 700, whatever the order they are given in.
    const [one, two] = recordScores('normal', [unlimited(700), unlimited(900)], storage);
    expect(two.rank).toBe(1);
    expect(one.rank).toBe(2);
    expect(loadTopScores('normal', storage)).toEqual([limited(1000), unlimited(900), unlimited(700), limited(500)]);
  });

  it('ranks equal scores in player order', () => {
    const [one, two] = recordScores('hard', [limited(800), limited(800)], memoryStorage());
    expect(one.rank).toBe(0);
    expect(two.rank).toBe(1);
  });

  it('records only the score that makes a full table, and pushes the lowest entries out', () => {
    const storage = memoryStorage();
    for (const score of [500, 400, 300, 200, 100]) recordScore('easy', limited(score), storage);
    const [one, two] = recordScores('easy', [limited(450), limited(50)], storage);
    expect(one.rank).toBe(1);
    expect(two.rank).toBeNull(); // below the lowest score that is left
    expect(scoresOf(loadTopScores('easy', storage))).toEqual([500, 450, 400, 300, 200]);

    const [first, second] = recordScores('easy', [limited(600), limited(550)], storage);
    expect([first.rank, second.rank]).toEqual([0, 1]);
    expect(scoresOf(loadTopScores('easy', storage))).toEqual([600, 550, 500, 450, 400]);
  });

  it('writes nothing when nobody makes the table', () => {
    const storage = memoryStorage();
    const written: string[] = [];
    const spy: ScoreStorage = { getItem: (key) => storage.getItem(key), setItem: (key) => written.push(key) };
    expect(recordScores('normal', [limited(0), limited(-5)], spy).map((entry) => entry.rank)).toEqual([null, null]);
    expect(written).toEqual([]);
  });

  it('still ranks the scores against each other when saving fails', () => {
    const failing: ScoreStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota exceeded');
      },
    };
    const [one, two] = recordScores('normal', [limited(10), limited(20)], failing);
    expect(two.rank).toBe(0);
    expect(one.rank).toBe(1); // a second read of the unsaved table would have said 0 for both
  });
});
