import { NextRequest, NextResponse } from "next/server";
import { getActiveUserId } from "@/lib/auth-user";
import { connectToDatabase } from "@/lib/db";
import { createProblemSchema } from "@/lib/validation";
import { ProblemModel } from "@/models/Problem";

export async function GET(request: NextRequest) {
  try {
    await connectToDatabase();
    const userId = await getActiveUserId();
    const dueOnly = request.nextUrl.searchParams.get("due") === "true";

    const filter: Record<string, unknown> = { userId };
    if (dueOnly) {
      filter.nextReviewAt = { $lte: new Date() };
    }

    const problems = await ProblemModel.find(filter)
      .sort({ nextReviewAt: 1, createdAt: -1 })
      .lean();

    return NextResponse.json({ problems });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to fetch problems.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = createProblemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Invalid problem payload.",
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    await connectToDatabase();
    const userId = await getActiveUserId();

    const created = await ProblemModel.create({
      ...parsed.data,
      userId,
      nextReviewAt: new Date(),
    });

    return NextResponse.json({ problem: created }, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to create problem.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
