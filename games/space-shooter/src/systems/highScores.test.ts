/**
 * Tests for the saved top-five score tables: ranking, trimming, the unlimited-lives flag and coping with bad storage.
 */
import { describe, expect, it } from 'vitest';
import { TOP_SCORE_COUNT, bestScore, formatHighScore, insertScore, loadTopScores, recordScore, topScoresKey, type HighScore, type ScoreStorage } from './highScores';

/**
 * In-memory stand-in for localStorage.
 *
 * @param initial - Key/value pairs the storage starts with.
 * @returns A `ScoreStorage` backed by a copy of `initial`.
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
 * An entry earned with limited lives.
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

describe('loadTopScores', () => {
  it('ignores corrupt or malformed data', () => {
    expect(loadTopScores('normal', memoryStorage({ [topScoresKey('normal')]: '{not json' }))).toEqual([]);
    const saved = '[5,"x",null,{"score":400,"unlimited":true},{"score":"9"},{"score":-1},{"score":70}]';
    expect(loadTopScores('normal', memoryStorage({ [topScoresKey('normal')]: saved }))).toEqual([unlimited(400), limited(70)]);
  });
});

describe('recordScore', () => {
  it('keeps the top five per difficulty, highest first, with their unlimited-lives flags', () => {
    const storage = memoryStorage();
    for (const score of [100, 200, 300, 400, 500]) recordScore('hard', limited(score), storage);
    const recorded = recordScore('hard', unlimited(350), storage);
    expect(recorded.rank).toBe(2);
    expect(recorded.top).toEqual([limited(500), limited(400), unlimited(350), limited(300), limited(200)]);
    expect(recordScore('hard', limited(50), storage).rank).toBeNull();
    expect(loadTopScores('hard', storage)).toHaveLength(TOP_SCORE_COUNT);
    // The other difficulties keep their own tables.
    expect(bestScore('easy', storage)).toBeUndefined();
  });

  it('ranks a tie below the existing score and ignores zero', () => {
    expect(insertScore([limited(600)], unlimited(600)).rank).toBe(1);
    expect(insertScore([], limited(0)).rank).toBeNull();
  });

  it('still reports the result when saving fails', () => {
    const failing: ScoreStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota exceeded');
      },
    };
    expect(recordScore('normal', limited(250), failing)).toEqual({ top: [limited(250)], rank: 0 });
  });
});

describe('formatHighScore', () => {
  it('marks only unlimited-lives scores with an asterisk', () => {
    expect(formatHighScore(limited(12345))).toBe('12,345');
    expect(formatHighScore(unlimited(12345))).toBe('12,345*');
  });
});
