import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";
import { DEFAULT_EASE_FACTOR } from "@/lib/sm2";

const ProblemSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    platform: {
      type: String,
      enum: ["leetcode", "codeforces", "gfg", "other"],
      default: "leetcode",
    },
    url: { type: String, trim: true, default: "" },
    difficulty: {
      type: String,
      enum: ["easy", "medium", "hard"],
      default: "medium",
    },
    topics: { type: [String], default: [] },
    notes: { type: String, default: "", maxlength: 5000 },
    solutionCode: { type: String, default: "", maxlength: 20000 },
    language: { type: String, trim: true, default: "typescript" },

    // SM-2 spaced-repetition state
    repetitions: { type: Number, default: 0, min: 0 },
    intervalDays: { type: Number, default: 0, min: 0 },
    easeFactor: { type: Number, default: DEFAULT_EASE_FACTOR, min: 1.3 },
    nextReviewAt: { type: Date, default: () => new Date(), index: true },
    lastReviewedAt: { type: Date, default: null },
    reviewCount: { type: Number, default: 0, min: 0 },
  },
  {
    timestamps: true,
  }
);

ProblemSchema.index({ userId: 1, nextReviewAt: 1 });

export type ProblemDocument = InferSchemaType<typeof ProblemSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const ProblemModel: Model<ProblemDocument> =
  (mongoose.models.Problem as Model<ProblemDocument> | undefined) ??
  mongoose.model<ProblemDocument>("Problem", ProblemSchema);
