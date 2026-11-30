import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import prisma from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { logError } from "@/lib/logger";

export async function GET(request, { params }) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { id } = await params;
    const question = await prisma.question.findUnique({
      where: { id },
      include: {
        course: true,
        courseOutcome: true,
        author: { select: { id: true, name: true, email: true } },
        versions: {
          include: { editedBy: { select: { name: true, role: true } } },
          orderBy: { version: "desc" },
        },
        comments: {
          include: { reviewer: { select: { name: true, role: true } } },
          orderBy: { createdAt: "desc" },
        },
      },
    });
    if (!question) {
      return NextResponse.json({ error: "Question not found" }, { status: 404 });
    }
    return NextResponse.json({ question });
  } catch (err) {
    logError("QuestionDetailAPI:GET", err);
    return NextResponse.json({ error: "Failed to fetch question" }, { status: 500 });
  }
}

export async function PATCH(request, { params }) {
  try {
    const user = await getSessionUser();
    if (!user || !["FACULTY", "MODERATOR", "HOD", "ADMIN"].includes(user.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const { id } = await params;
    const existing = await prisma.question.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Question not found" }, { status: 404 });
    }

    const body = await request.json();
    const nextVersion = existing.version + 1;
    const text = String(body.text ?? existing.text).trim();
    const bloomLevel = String(body.bloomLevel ?? existing.bloomLevel);
    const difficulty = String(body.difficulty ?? existing.difficulty);
    const topicLabel = String(body.topicLabel ?? existing.topicLabel);
    const marks = Number(body.marks ?? existing.marks);
    const type = String(body.type ?? existing.type).toUpperCase();
    const courseId = String(body.courseId ?? existing.courseId);
    const courseOutcomeId = String(body.courseOutcomeId ?? existing.courseOutcomeId);
    const optionsJson =
      body.options !== undefined ? JSON.stringify(body.options) : existing.optionsJson;
    const codeConfigJson =
      body.codeConfig !== undefined
        ? JSON.stringify(body.codeConfig)
        : existing.codeConfigJson;
    const correctAnswer =
      body.correctAnswer !== undefined
        ? String(body.correctAnswer)
        : existing.correctAnswer;
    const explanation =
      body.explanation !== undefined
        ? String(body.explanation)
        : existing.explanation;
    const status = body.submitForModeration
      ? "IN_REVIEW"
      : body.status || existing.status;

    const updated = await prisma.question.update({
      where: { id },
      data: {
        text,
        type,
        courseId,
        courseOutcomeId,
        bloomLevel,
        difficulty,
        topicLabel,
        marks,
        optionsJson,
        codeConfigJson,
        correctAnswer,
        explanation,
        status,
        version: nextVersion,
        versions: {
          create: {
            version: nextVersion,
            text,
            bloomLevel,
            difficulty,
            optionsJson,
            correctAnswer,
            explanation,
            codeConfigJson,
            editedById: user.id,
            changeSummary:
              body.changeSummary ||
              (body.submitForModeration
                ? `v${nextVersion} resubmitted for moderation`
                : `v${nextVersion} updated by ${user.role}`),
          },
        },
      },
      include: { course: true, courseOutcome: true },
    });

    revalidatePath("/question-bank");
    revalidatePath(`/question-bank/${id}`);
    revalidatePath("/moderation");
    revalidatePath("/dashboard");

    return NextResponse.json({ question: updated });
  } catch (err) {
    logError("QuestionDetailAPI:PATCH", err);
    return NextResponse.json({ error: "Failed to update question" }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const user = await getSessionUser();
    if (!user || !["FACULTY", "ADMIN", "HOD"].includes(user.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const { id } = await params;
    await prisma.question.delete({ where: { id } });
    revalidatePath("/question-bank");
    revalidatePath("/dashboard");
    return NextResponse.json({ ok: true });
  } catch (err) {
    logError("QuestionDetailAPI:DELETE", err);
    return NextResponse.json({ error: "Failed to delete question" }, { status: 500 });
  }
}
