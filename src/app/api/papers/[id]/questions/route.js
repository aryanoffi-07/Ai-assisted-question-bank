import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import prisma from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { logError } from "@/lib/logger";

async function recomputePaperTotals(paperId) {
  const paper = await prisma.examPaper.findUnique({
    where: { id: paperId },
    include: { questions: { orderBy: { orderIndex: "asc" } } },
  });
  if (!paper) return null;

  // Re-index orderIndex sequentially 1..N
  for (let i = 0; i < paper.questions.length; i++) {
    if (paper.questions[i].orderIndex !== i + 1) {
      await prisma.paperQuestion.update({
        where: { id: paper.questions[i].id },
        data: { orderIndex: i + 1 },
      });
    }
  }

  const targetN =
    paper.questionCount > 0
      ? Math.min(paper.questionCount, paper.questions.length)
      : paper.questions.length;

  const totalMarks = paper.questions
    .slice(0, targetN)
    .reduce((sum, pq) => sum + pq.marks, 0);

  return prisma.examPaper.update({
    where: { id: paperId },
    data: { totalMarks },
  });
}

export async function POST(request, { params }) {
  try {
    const user = await getSessionUser();
    if (!user || !["FACULTY", "HOD", "ADMIN"].includes(user.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await params;
    const body = await request.json();
    const ids = Array.isArray(body.questionIds)
      ? body.questionIds
      : body.questionId
      ? [body.questionId]
      : [];

    if (ids.length === 0) {
      return NextResponse.json(
        { error: "Select at least one approved question to add." },
        { status: 400 }
      );
    }

    const paper = await prisma.examPaper.findUnique({
      where: { id },
      include: { questions: true },
    });
    if (!paper) {
      return NextResponse.json({ error: "Paper not found" }, { status: 404 });
    }
    if (paper.status === "APPROVED") {
      return NextResponse.json(
        { error: "Approved papers are locked and cannot be modified." },
        { status: 400 }
      );
    }

    const existingQIds = new Set(paper.questions.map((pq) => pq.questionId));
    const questionsToAdd = await prisma.question.findMany({
      where: {
        id: { in: ids },
        courseId: paper.courseId,
        status: "APPROVED",
      },
    });

    let nextOrder = paper.questions.length + 1;
    let addedCount = 0;

    for (const q of questionsToAdd) {
      if (existingQIds.has(q.id)) continue;
      await prisma.paperQuestion.create({
        data: {
          paperId: paper.id,
          questionId: q.id,
          orderIndex: nextOrder++,
          marks: q.marks || 1,
        },
      });
      existingQIds.add(q.id);
      addedCount++;
    }

    const updated = await recomputePaperTotals(paper.id);
    revalidatePath(`/papers/${id}`);
    revalidatePath("/papers");

    return NextResponse.json({ paper: updated, addedCount });
  } catch (err) {
    logError("PaperQuestionsAPI:POST", err);
    return NextResponse.json(
      { error: "Failed to add questions to this paper." },
      { status: 500 }
    );
  }
}

export async function DELETE(request, { params }) {
  try {
    const user = await getSessionUser();
    if (!user || !["FACULTY", "HOD", "ADMIN"].includes(user.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const paperQuestionId = searchParams.get("paperQuestionId");

    if (!paperQuestionId) {
      return NextResponse.json(
        { error: "paperQuestionId is required." },
        { status: 400 }
      );
    }

    const paper = await prisma.examPaper.findUnique({ where: { id } });
    if (!paper) {
      return NextResponse.json({ error: "Paper not found" }, { status: 404 });
    }
    if (paper.status === "APPROVED") {
      return NextResponse.json(
        { error: "Approved papers are locked." },
        { status: 400 }
      );
    }

    await prisma.paperQuestion.deleteMany({
      where: { id: paperQuestionId, paperId: id },
    });

    const updated = await recomputePaperTotals(id);
    revalidatePath(`/papers/${id}`);
    revalidatePath("/papers");

    return NextResponse.json({ paper: updated });
  } catch (err) {
    logError("PaperQuestionsAPI:DELETE", err);
    return NextResponse.json(
      { error: "Failed to remove question from paper." },
      { status: 500 }
    );
  }
}

export async function PATCH(request, { params }) {
  try {
    const user = await getSessionUser();
    if (!user || !["FACULTY", "HOD", "ADMIN"].includes(user.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await params;
    const body = await request.json();
    const paper = await prisma.examPaper.findUnique({ where: { id } });
    if (!paper) {
      return NextResponse.json({ error: "Paper not found" }, { status: 404 });
    }
    if (paper.status === "APPROVED") {
      return NextResponse.json(
        { error: "Approved papers are locked." },
        { status: 400 }
      );
    }

    await prisma.examPaper.update({
      where: { id },
      data: {
        questionCount:
          body.questionCount !== undefined
            ? Math.max(0, Number(body.questionCount))
            : undefined,
        title: body.title ? String(body.title).trim() : undefined,
        setLabel: body.setLabel ? String(body.setLabel).trim() : undefined,
      },
    });

    const updated = await recomputePaperTotals(id);
    revalidatePath(`/papers/${id}`);
    revalidatePath("/papers");

    return NextResponse.json({ paper: updated });
  } catch (err) {
    logError("PaperQuestionsAPI:PATCH", err);
    return NextResponse.json(
      { error: "Failed to update paper settings." },
      { status: 500 }
    );
  }
}
