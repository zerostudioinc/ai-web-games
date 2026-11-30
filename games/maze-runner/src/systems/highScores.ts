/**
 * Top-5 score tables, one per difficulty, kept in localStorage. Scores earned with unlimited lives share the table and are flagged.
 */
import type { Difficulty } from './difficulty';
import { formatScore } from './score';

/** How many high scores are kept per difficulty. */
export const TOP_SCORE_COUNT = 5;

/** Shown next to a score earned with unlimited lives. */
export const UNLIMITED_MARK = '*';

/** One entry of a top-score table. */
export interface HighScore {
  score: number; // the run's final score
  unlimited: boolean; // true when the run was played with unlimited lives
}

/**
 * Storage key under which one difficulty's top scores are saved.
 *
 * @param difficulty - The difficulty whose table is addressed.
 * @returns The localStorage key.
 */
export const topScoresKey = (difficulty: Difficulty): string => `maze-runner:top-scores:${difficulty}`;

/** The part of the Web Storage API used here, so tests can pass an in-memory fake. */
export interface ScoreStorage {
  getItem(key: string): string | null; // the stored text for `key`, or null when nothing is saved
  setItem(key: string, value: string): void; // saves `value` under `key`; may throw (e.g. quota exceeded)
}

/**
 * Gets the browser's localStorage. It can throw (blocked cookies, private mode), so reaching for it is guarded.
 *
 * @returns The storage, or undefined when it is unavailable.
 */
function browserStorage(): ScoreStorage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

/**
 * Whether a number can be a table entry.
 *
 * @param score - The number to check.
 * @returns True for a positive, finite number.
 */
const isValidScore = (score: number): boolean => Number.isFinite(score) && score > 0;

/**
 * Reads one element of a saved table.
 *
 * @param value - The element as parsed from storage.
 * @returns The entry, or null when the element is not a positive, finite score.
 */
function parseEntry(value: unknown): HighScore | null {
  // Saves from before unlimited lives existed hold plain numbers.
  if (typeof value === 'number') return isValidScore(value) ? { score: value, unlimited: false } : null;
  if (typeof value !== 'object' || value === null || !('score' in value)) return null;
  const { score } = value;
  if (typeof score !== 'number' || !isValidScore(score)) return null;
  return { score, unlimited: 'unlimited' in value && value.unlimited === true };
}

/**
 * Loads a difficulty's saved top scores. Anything unreadable or malformed is ignored.
 *
 * @param difficulty - Which difficulty's table to load.
 * @param storage - Where to read from; defaults to the browser's localStorage.
 * @returns Valid entries, highest first, at most `TOP_SCORE_COUNT` of them (empty when nothing usable is saved).
 */
export function loadTopScores(difficulty: Difficulty, storage: ScoreStorage | undefined = browserStorage()): HighScore[] {
  try {
    const parsed: unknown = JSON.parse(storage?.getItem(topScoresKey(difficulty)) ?? '[]');
    if (!Array.isArray(parsed)) return [];
    // Junk in storage is dropped so it cannot break the table; the sort is stable, so equal scores keep their saved order.
    return parsed
      .map(parseEntry)
      .filter((entry): entry is HighScore => entry !== null)
      .sort((a, b) => b.score - a.score)
      .slice(0, TOP_SCORE_COUNT);
  } catch {
    // Corrupt JSON or storage that refuses to be read: treat it as an empty table.
    return [];
  }
}

/**
 * The best saved score for a difficulty.
 *
 * @param difficulty - Which difficulty's table to read.
 * @param storage - Where to read from; undefined falls back to the browser's localStorage.
 * @returns The top entry, or undefined when none is saved.
 */
export const bestScore = (difficulty: Difficulty, storage?: ScoreStorage): HighScore | undefined => loadTopScores(difficulty, storage)[0];

/**
 * An entry as shown on screen.
 *
 * @param entry - The entry to show.
 * @returns The score with thousands separators, followed by `UNLIMITED_MARK` when it was earned with unlimited lives.
 */
export const formatHighScore = (entry: HighScore): string => formatScore(entry.score) + (entry.unlimited ? UNLIMITED_MARK : '');

/** Outcome of recording a finished run's score. */
export interface RecordedScore {
  /** The table after recording, highest first. */
  top: HighScore[];
  /** 0-based position in the top list, or null if the score did not make it. */
  rank: number | null;
}

/**
 * Slots an entry into a table without saving anything. A tie ranks below the existing equal scores.
 *
 * @param top - The table so far, highest first; it is left unchanged.
 * @param entry - The entry to add; a score of 0 or less never qualifies.
 * @returns The table after adding the entry, and the rank earned (null when it did not make the table).
 */
export function insertScore(top: readonly HighScore[], entry: HighScore): RecordedScore {
  if (entry.score <= 0) return { top: [...top], rank: null };

  // The new score slots in above the first entry it strictly beats, so ties rank below equal scores.
  let rank = top.findIndex((existing) => entry.score > existing.score);
  // It beat nobody: it only qualifies if there is still room at the end of the table.
  if (rank === -1) rank = top.length;
  if (rank >= TOP_SCORE_COUNT) return { top: [...top], rank: null };

  // Insert at `rank` and drop whatever falls off the end of the table.
  return { top: [...top.slice(0, rank), entry, ...top.slice(rank)].slice(0, TOP_SCORE_COUNT), rank };
}

/**
 * Saves a difficulty's table. Saving is best-effort: a storage that refuses (quota exceeded, blocked) is ignored.
 *
 * @param difficulty - Which difficulty's table to save.
 * @param top - The table to save, highest first.
 * @param storage - Where to save it; undefined saves nothing.
 */
function saveTopScores(difficulty: Difficulty, top: readonly HighScore[], storage: ScoreStorage | undefined): void {
  try {
    storage?.setItem(topScoresKey(difficulty), JSON.stringify(top));
  } catch {
    // The result still counts for this session.
  }
}

/**
 * Adds an entry to the difficulty's table if it qualifies. A tie ranks below the existing equal scores.
 *
 * @param difficulty - Which difficulty's table to update.
 * @param entry - The finished run's total score and whether it had unlimited lives; a score of 0 or less never qualifies.
 * @param storage - Where to read and save the table; defaults to the browser's localStorage.
 * @returns The resulting table and the rank earned (null when the score did not make the table).
 */
export function recordScore(difficulty: Difficulty, entry: HighScore, storage: ScoreStorage | undefined = browserStorage()): RecordedScore {
  const recorded = insertScore(loadTopScores(difficulty, storage), entry);
  if (recorded.rank !== null) saveTopScores(difficulty, recorded.top, storage);
  return recorded;
}

/**
 * Adds several entries to the difficulty's table in one go, for the players of a versus match. The best score goes in first, so
 * the rank reported for each is the place it finally holds, whatever the other scores do to the table afterwards; equal scores
 * keep their player order. The table is kept in memory between the entries, so they rank against each other even when saving fails.
 *
 * @param difficulty - Which difficulty's table to update.
 * @param entries - The finished runs' entries, one per player, in player order.
 * @param storage - Where to read and save the table; defaults to the browser's localStorage.
 * @returns The outcome for each entry, in the same order as `entries`; each `top` is the table right after that entry went in.
 */
export function recordScores(difficulty: Difficulty, entries: readonly HighScore[], storage: ScoreStorage | undefined = browserStorage()): RecordedScore[] {
  let top = loadTopScores(difficulty, storage);
  // Positions in `entries`, from the highest score to the lowest.
  const order = entries.map((_, index) => index).sort((a, b) => entries[b].score - entries[a].score);
  const recorded: RecordedScore[] = [];
  for (const index of order) {
    recorded[index] = insertScore(top, entries[index]);
    top = recorded[index].top;
  }
  // Nothing to write when nobody made the table.
  if (recorded.some((entry) => entry.rank !== null)) saveTopScores(difficulty, top, storage);
  return recorded;
}
