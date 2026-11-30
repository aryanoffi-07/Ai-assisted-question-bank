import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import prisma from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { evaluateAnswer, evaluateCodeResponse } from "@/lib/evaluator";
import { logError } from "@/lib/logger";

export async function PATCH(request, { params }) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { id } = await params;
    const body = await request.json();
    const {
      attemptId,
      questionId,
      responseText,
      selectedOption,
      codeText,
      isMarkedForReview,
      isVisited,
      tabSwitchDelta,
    } = body;

    if (tabSwitchDelta) {
      await prisma.assessmentAttempt.update({
        where: { id: attemptId },
        data: { tabSwitchCount: { increment: 1 } },
      });
      return NextResponse.json({ ok: true });
    }

    if (!attemptId || !questionId) {
      return NextResponse.json({ error: "Missing attempt or question" }, { status: 400 });
    }

    const attempt = await prisma.assessmentAttempt.findUnique({
      where: { id: attemptId },
    });
    if (!attempt || attempt.studentId !== user.id || attempt.assessmentId !== id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (attempt.status !== "IN_PROGRESS") {
      return NextResponse.json({ error: "Attempt already submitted" }, { status: 400 });
    }

    const updated = await prisma.attemptAnswer.update({
      where: { attemptId_questionId: { attemptId, questionId } },
      data: {
        responseText: responseText !== undefined ? String(responseText) : undefined,
        selectedOption:
          selectedOption !== undefined ? String(selectedOption) : undefined,
        codeText: codeText !== undefined ? String(codeText) : undefined,
        isMarkedForReview:
          isMarkedForReview !== undefined ? Boolean(isMarkedForReview) : undefined,
        isVisited: isVisited !== undefined ? Boolean(isVisited) : true,
      },
    });

    return NextResponse.json({ answer: updated, savedAt: new Date().toISOString() });
  } catch (err) {
    logError("AttemptAPI:PATCH", err);
    return NextResponse.json({ error: "Auto-save failed" }, { status: 500 });
  }
}

export async function POST(request, { params }) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { id } = await params;
    const body = await request.json();
    const action = String(body.action || "SUBMIT").toUpperCase();

    const attempt = await prisma.assessmentAttempt.findUnique({
      where: { id: body.attemptId },
      include: {
        answers: {
          include: { question: true },
        },
      },
    });

    if (!attempt || attempt.studentId !== user.id || attempt.assessmentId !== id) {
      return NextResponse.json({ error: "Attempt not found" }, { status: 404 });
    }

    if (action === "RUN_TESTS") {
      const target = attempt.answers.find((a) => a.questionId === body.questionId);
      if (!target) {
        return NextResponse.json({ error: "Question not in attempt" }, { status: 404 });
      }
      const results = evaluateCodeResponse(
        body.codeText ?? target.codeText,
        target.question.codeConfigJson
      );
      await prisma.attemptAnswer.update({
        where: { id: target.id },
        data: {
          codeText: body.codeText ?? target.codeText,
          testResultsJson: JSON.stringify(results),
          isVisited: true,
        },
      });
      return NextResponse.json({ results });
    }

    // Final SUBMIT & auto-evaluation
    let totalScore = 0;
    let maxScore = 0;

    for (const ans of attempt.answers) {
      maxScore += ans.maxMarks;
      const evaluated = evaluateAnswer({
        question: ans.question,
        answer: ans,
      });
      const effectiveScore =
        evaluated.manualScore !== null
          ? evaluated.manualScore
          : evaluated.autoScore ?? 0;
      totalScore += effectiveScore;

      await prisma.attemptAnswer.update({
        where: { id: ans.id },
        data: {
          autoScore: evaluated.autoScore,
          manualScore: evaluated.manualScore,
          isCorrect: evaluated.isCorrect,
          testResultsJson: evaluated.testResultsJson,
        },
      });
    }

    const hasSubjective = attempt.answers.some((a) =>
      ["SHORT", "LONG"].includes(a.question.type)
    );

    const finalized = await prisma.assessmentAttempt.update({
      where: { id: attempt.id },
      data: {
        status: hasSubjective ? "SUBMITTED" : "EVALUATED",
        submittedAt: new Date(),
        totalScore,
        maxScore,
      },
    });

    await prisma.auditLog.create({
      data: {
        actorId: user.id,
        actorName: user.name,
        actorRole: user.role,
        action: "SUBMITTED_ASSESSMENT",
        entityType: "AssessmentAttempt",
        entityId: finalized.id,
        details: `${user.name} submitted assessment (${totalScore}/${maxScore})`,
      },
    });

    revalidatePath("/assessments");
    revalidatePath("/results");
    revalidatePath(`/results/${finalized.id}`);
    revalidatePath("/item-analysis");

    return NextResponse.json({ attempt: finalized });
  } catch (err) {
    logError("AttemptAPI:POST", err);
    return NextResponse.json({ error: "Submission failed" }, { status: 500 });
  }
}
