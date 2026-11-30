import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import prisma from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { selectQuestionsForBlueprint, cryptoShuffle } from "@/lib/paperGenerator";
import { logError } from "@/lib/logger";

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const papers = await prisma.examPaper.findMany({
      include: {
        course: true,
        blueprint: { select: { id: true, title: true } },
        _count: { select: { questions: true } },
      },
      orderBy: { updatedAt: "desc" },
    });
    return NextResponse.json({ papers });
  } catch (err) {
    logError("PapersAPI:GET", err);
    return NextResponse.json({ error: "Failed to fetch papers" }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const user = await getSessionUser();
    if (!user || !["FACULTY", "HOD", "ADMIN"].includes(user.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const courseId = String(body.courseId || "");
    const title = String(body.title || "").trim();
    const setLabel = String(body.setLabel || "Question Set 1").trim();
    const blueprintId = body.blueprintId ? String(body.blueprintId) : null;
    const questionCount = Math.max(1, Number(body.questionCount || 20));
    const poolSize = Math.max(questionCount, Number(body.poolSize || questionCount));
    const durationMinutes = Math.max(15, Number(body.durationMinutes || 90));
    const autoPopulate = body.autoPopulate !== false;

    if (!courseId || !title) {
      return NextResponse.json(
        { error: "Course and Paper title are required." },
        { status: 400 }
      );
    }

    const course = await prisma.course.findUnique({ where: { id: courseId } });
    if (!course) {
      return NextResponse.json({ error: "Course not found" }, { status: 404 });
    }

    let selectedItems = [];
    if (autoPopulate) {
      const [approvedPool, otherCoursePqs] = await Promise.all([
        prisma.question.findMany({
          where: { courseId, status: "APPROVED" },
        }),
        prisma.paperQuestion.findMany({
          where: { paper: { courseId } },
          select: { questionId: true },
        }),
      ]);

      const usedInOtherPapers = new Set(otherCoursePqs.map((p) => p.questionId));

      if (blueprintId) {
        const bp = await prisma.blueprint.findUnique({
          where: { id: blueprintId },
          include: { rows: true },
        });
        if (bp) {
          const bpQty = bp.rows.reduce((s, r) => s + Number(r.quantity || 0), 0);
          const extra = Math.max(0, poolSize - bpQty);
          const { selected } = selectQuestionsForBlueprint({
            rows: bp.rows,
            approvedPool,
            avoidLastTwoExams: true,
            setIndex: 0,
            excludeQuestionIds: Array.from(usedInOtherPapers),
            extraPoolCount: extra,
          });
          selectedItems = selected;
        }
      }

      if (selectedItems.length === 0 && approvedPool.length > 0) {
        // Prioritize questions NOT already in other papers of this same course
        const unusedInCourse = cryptoShuffle(
          approvedPool.filter((q) => !usedInOtherPapers.has(q.id))
        );
        const fallbackUsed = cryptoShuffle(
          approvedPool.filter((q) => usedInOtherPapers.has(q.id))
        );
        const ordered = [...unusedInCourse, ...fallbackUsed].slice(0, poolSize);
        selectedItems = ordered.map((q) => ({ question: q, marks: q.marks || 1 }));
      }
    }

    const sampleMarks = selectedItems
      .slice(0, questionCount)
      .reduce((s, it) => s + it.marks, 0);

    const paper = await prisma.examPaper.create({
      data: {
        blueprintId,
        courseId,
        title,
        setLabel,
        groupKey: `${course.code.toLowerCase()}-${Date.now()}`,
        questionCount,
        totalMarks: sampleMarks || questionCount,
        durationMinutes,
        status: "DRAFT",
        createdById: user.id,
        questions: {
          create: selectedItems.map((it, idx) => ({
            questionId: it.question.id,
            orderIndex: idx + 1,
            marks: it.marks,
          })),
        },
      },
      include: {
        course: true,
        _count: { select: { questions: true } },
      },
    });

    await prisma.auditLog.create({
      data: {
        actorId: user.id,
        actorName: user.name,
        actorRole: user.role,
        action: "CREATED_PAPER_SET",
        entityType: "ExamPaper",
        entityId: paper.id,
        details: `Created ${course.code} "${title}" (${setLabel}) with ${selectedItems.length} questions in set (${questionCount}/student)`,
      },
    });

    revalidatePath("/papers");
    return NextResponse.json({ paper }, { status: 201 });
  } catch (err) {
    logError("PapersAPI:POST", err);
    return NextResponse.json({ error: "Failed to create paper" }, { status: 500 });
  }
}
