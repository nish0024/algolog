import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { getActiveUserId } from "@/lib/auth-user";
import { connectToDatabase } from "@/lib/db";
import { calculateNextReview } from "@/lib/sm2";
import { reviewSubmissionSchema } from "@/lib/validation";
import { ProblemModel } from "@/models/Problem";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json({ error: "Invalid problem ID." }, { status: 400 });
    }

    const body = await request.json().catch(() => null);
    const parsed = reviewSubmissionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid review quality." },
        { status: 400 }
      );
    }

    await connectToDatabase();
    const userId = await getActiveUserId();
    const problem = await ProblemModel.findOne({ _id: id, userId });

    if (!problem) {
      return NextResponse.json({ error: "Problem not found." }, { status: 404 });
    }

    const now = new Date();
    const next = calculateNextReview(
      {
        repetitions: problem.repetitions,
        intervalDays: problem.intervalDays,
        easeFactor: problem.easeFactor,
      },
      parsed.data.quality,
      now
    );

    problem.repetitions = next.repetitions;
    problem.intervalDays = next.intervalDays;
    problem.easeFactor = next.easeFactor;
    problem.nextReviewAt = next.nextReviewAt;
    problem.lastReviewedAt = now;
    problem.reviewCount += 1;

    await problem.save();

    return NextResponse.json({ problem });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to record review.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
