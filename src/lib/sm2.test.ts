import { describe, expect, it } from "vitest";
import {
  calculateNextReview,
  DEFAULT_EASE_FACTOR,
  isDueForReview,
  MIN_EASE_FACTOR,
} from "./sm2";

describe("calculateNextReview (SM-2)", () => {
  const baseDate = new Date("2026-12-15T12:00:00.000Z");

  it("schedules 1 day on first successful review (rep 0 -> 1)", () => {
    const result = calculateNextReview(
      { repetitions: 0, intervalDays: 0, easeFactor: DEFAULT_EASE_FACTOR },
      4,
      baseDate
    );

    expect(result.repetitions).toBe(1);
    expect(result.intervalDays).toBe(1);
    expect(result.easeFactor).toBe(2.5);
    expect(result.nextReviewAt.toISOString()).toBe("2026-12-16T12:00:00.000Z");
  });

  it("schedules 6 days on second successful review (rep 1 -> 2)", () => {
    const result = calculateNextReview(
      { repetitions: 1, intervalDays: 1, easeFactor: DEFAULT_EASE_FACTOR },
      5,
      baseDate
    );

    expect(result.repetitions).toBe(2);
    expect(result.intervalDays).toBe(6);
    expect(result.easeFactor).toBe(2.6);
    expect(result.nextReviewAt.toISOString()).toBe("2026-12-21T12:00:00.000Z");
  });

  it("multiplies interval by easeFactor on subsequent reviews", () => {
    const result = calculateNextReview(
      { repetitions: 2, intervalDays: 6, easeFactor: 2.5 },
      4,
      baseDate
    );

    expect(result.repetitions).toBe(3);
    expect(result.intervalDays).toBe(15);
    expect(result.nextReviewAt.toISOString()).toBe("2026-12-30T12:00:00.000Z");
  });

  it("resets repetitions and interval to 1 day when quality < 3", () => {
    const result = calculateNextReview(
      { repetitions: 4, intervalDays: 30, easeFactor: 2.5 },
      2,
      baseDate
    );

    expect(result.repetitions).toBe(0);
    expect(result.intervalDays).toBe(1);
    expect(result.easeFactor).toBeLessThan(2.5);
    expect(result.nextReviewAt.toISOString()).toBe("2026-12-16T12:00:00.000Z");
  });

  it("never drops easeFactor below MIN_EASE_FACTOR (1.3)", () => {
    const result = calculateNextReview(
      { repetitions: 2, intervalDays: 6, easeFactor: MIN_EASE_FACTOR },
      0,
      baseDate
    );

    expect(result.easeFactor).toBe(MIN_EASE_FACTOR);
  });

  it("throws RangeError for non-integer or out-of-range quality", () => {
    const state = { repetitions: 0, intervalDays: 0, easeFactor: DEFAULT_EASE_FACTOR };
    expect(() => calculateNextReview(state, -1, baseDate)).toThrow(RangeError);
    expect(() => calculateNextReview(state, 6, baseDate)).toThrow(RangeError);
    expect(() => calculateNextReview(state, 3.5, baseDate)).toThrow(RangeError);
  });
});

describe("isDueForReview", () => {
  const now = new Date("2026-12-15T12:00:00.000Z");

  it("returns true when nextReviewAt is in the past or equal to now", () => {
    expect(isDueForReview(new Date("2026-12-15T11:59:59.000Z"), now)).toBe(true);
    expect(isDueForReview(new Date("2026-12-15T12:00:00.000Z"), now)).toBe(true);
  });

  it("returns false when nextReviewAt is in the future", () => {
    expect(isDueForReview(new Date("2026-12-15T12:00:01.000Z"), now)).toBe(false);
  });
});
