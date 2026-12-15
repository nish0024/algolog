export interface ReviewState {
  /** Number of consecutive successful reviews (quality >= 3). */
  repetitions: number;
  /** Current interval in days until the next review. */
  intervalDays: number;
  /** SM-2 ease factor (minimum 1.3). */
  easeFactor: number;
}

export interface ReviewScheduleResult extends ReviewState {
  nextReviewAt: Date;
}

export const DEFAULT_EASE_FACTOR = 2.5;
export const MIN_EASE_FACTOR = 1.3;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Computes the next SM-2 spaced-repetition schedule for a DSA problem review.
 *
 * Quality scale (0–5):
 * - 0–2: Failed recall — resets repetitions to 0 and schedules a 1-day retry.
 * - 3–5: Successful recall — advances interval (1d -> 6d -> round(interval * EF)).
 */
export function calculateNextReview(
  state: ReviewState,
  quality: number,
  now: Date = new Date()
): ReviewScheduleResult {
  if (!Number.isInteger(quality) || quality < 0 || quality > 5) {
    throw new RangeError("Review quality must be an integer between 0 and 5.");
  }

  let { repetitions, intervalDays, easeFactor } = state;

  if (quality < 3) {
    repetitions = 0;
    intervalDays = 1;
  } else {
    if (repetitions === 0) {
      intervalDays = 1;
    } else if (repetitions === 1) {
      intervalDays = 6;
    } else {
      intervalDays = Math.round(intervalDays * easeFactor);
    }
    repetitions += 1;
  }

  const delta = 0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02);
  easeFactor = Math.max(MIN_EASE_FACTOR, Number((easeFactor + delta).toFixed(4)));

  const nextReviewAt = new Date(now.getTime() + intervalDays * MS_PER_DAY);

  return {
    repetitions,
    intervalDays,
    easeFactor,
    nextReviewAt,
  };
}

/** Returns true when a problem's scheduled review date is due at or before `now`. */
export function isDueForReview(nextReviewAt: Date, now: Date = new Date()): boolean {
  return nextReviewAt.getTime() <= now.getTime();
}
