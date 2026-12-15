import { z } from "zod";

export const createProblemSchema = z.object({
  title: z.string().trim().min(1, "Title is required.").max(200),
  platform: z.enum(["leetcode", "codeforces", "gfg", "other"]).default("leetcode"),
  url: z
    .string()
    .trim()
    .url("Must be a valid URL.")
    .or(z.literal(""))
    .default(""),
  difficulty: z.enum(["easy", "medium", "hard"]).default("medium"),
  topics: z
    .array(z.string().trim().min(1).max(40))
    .max(10)
    .default([]),
  notes: z.string().max(5000).default(""),
  solutionCode: z.string().max(20000).default(""),
  language: z.string().trim().min(1).max(40).default("typescript"),
});

export const reviewSubmissionSchema = z.object({
  quality: z
    .number()
    .int("Quality must be an integer.")
    .min(0, "Quality must be between 0 and 5.")
    .max(5, "Quality must be between 0 and 5."),
});

export const analyzeCodeSchema = z.object({
  title: z.string().trim().min(1, "Problem title is required.").max(200),
  language: z.string().trim().min(1).max(40).default("typescript"),
  code: z
    .string()
    .trim()
    .min(1, "Solution code is required.")
    .max(20000, "Code exceeds the 20,000 character limit."),
});

export type CreateProblemInput = z.infer<typeof createProblemSchema>;
export type ReviewSubmissionInput = z.infer<typeof reviewSubmissionSchema>;
export type AnalyzeCodeInput = z.infer<typeof analyzeCodeSchema>;
