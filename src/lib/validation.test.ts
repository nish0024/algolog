import { describe, expect, it } from "vitest";
import {
  analyzeCodeSchema,
  createProblemSchema,
  reviewSubmissionSchema,
} from "./validation";

describe("createProblemSchema", () => {
  it("accepts a valid payload and applies defaults", () => {
    const parsed = createProblemSchema.safeParse({
      title: "  Two Sum  ",
      topics: ["arrays", "hash-map"],
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data).toMatchObject({
        title: "Two Sum",
        platform: "leetcode",
        difficulty: "medium",
        url: "",
        topics: ["arrays", "hash-map"],
        language: "typescript",
      });
    }
  });

  it("rejects empty title or invalid URL", () => {
    expect(createProblemSchema.safeParse({ title: "   " }).success).toBe(false);
    expect(
      createProblemSchema.safeParse({ title: "Two Sum", url: "not-a-url" }).success
    ).toBe(false);
  });

  it("rejects more than 10 topics", () => {
    const topics = Array.from({ length: 11 }, (_, i) => `topic-${i}`);
    expect(createProblemSchema.safeParse({ title: "Test", topics }).success).toBe(false);
  });
});

describe("reviewSubmissionSchema", () => {
  it("accepts integer ratings 0..5", () => {
    expect(reviewSubmissionSchema.safeParse({ quality: 0 }).success).toBe(true);
    expect(reviewSubmissionSchema.safeParse({ quality: 5 }).success).toBe(true);
  });

  it("rejects out-of-range or non-integer ratings", () => {
    expect(reviewSubmissionSchema.safeParse({ quality: -1 }).success).toBe(false);
    expect(reviewSubmissionSchema.safeParse({ quality: 6 }).success).toBe(false);
    expect(reviewSubmissionSchema.safeParse({ quality: 3.5 }).success).toBe(false);
  });
});

describe("analyzeCodeSchema", () => {
  it("requires non-empty title and code", () => {
    expect(
      analyzeCodeSchema.safeParse({ title: "Two Sum", code: "function twoSum() {}" })
        .success
    ).toBe(true);
    expect(
      analyzeCodeSchema.safeParse({ title: "Two Sum", code: "   " }).success
    ).toBe(false);
  });
});
