import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import prisma from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { logError } from "@/lib/logger";

export async function POST(request, { params }) {
  try {
    const user = await getSessionUser();
    if (!user || !["FACULTY", "HOD", "ADMIN"].includes(user.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const { id } = await params; // attemptId
    const body = await request.json();
    const answerId = String(body.answerId || "");
    const manualScore = Number(body.manualScore);
    const feedback = String(body.feedback || "").trim();

    const ans = await prisma.attemptAnswer.findUnique({ where: { id: answerId } });
    if (!ans || ans.attemptId !== id) {
      return NextResponse.json({ error: "Answer not found" }, { status: 404 });
    }

    const clamped = Math.max(0, Math.min(ans.maxMarks, manualScore));
    await prisma.attemptAnswer.update({
      where: { id: answerId },
      data: {
        manualScore: clamped,
        feedback,
        isCorrect: clamped >= ans.maxMarks * 0.6,
      },
    });

    const allAnswers = await prisma.attemptAnswer.findMany({
      where: { attemptId: id },
    });
    const totalScore = allAnswers.reduce(
      (sum, a) => sum + (a.manualScore ?? a.autoScore ?? 0),
      0
    );

    const updatedAttempt = await prisma.assessmentAttempt.update({
      where: { id },
      data: {
        totalScore,
        status: "EVALUATED",
      },
    });

    revalidatePath(`/results/${id}`);
    revalidatePath("/results");
    revalidatePath("/item-analysis");
    return NextResponse.json({ attempt: updatedAttempt });
  } catch (err) {
    logError("ResultEvaluateAPI:POST", err);
    return NextResponse.json({ error: "Failed to save rubric score" }, { status: 500 });
  }
}
