import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import prisma from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { selectQuestionsForBlueprint } from "@/lib/paperGenerator";
import { logError } from "@/lib/logger";

export async function POST(request, { params }) {
  try {
    const user = await getSessionUser();
    if (!user || !["FACULTY", "HOD", "ADMIN"].includes(user.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await params;
    let body = {};
    try {
      body = await request.json();
    } catch {}

    const blueprint = await prisma.blueprint.findUnique({
      where: { id },
      include: {
        course: true,
        rows: true,
      },
    });
    if (!blueprint) {
      return NextResponse.json({ error: "Blueprint not found" }, { status: 404 });
    }

    let options = {};
    try {
      options = JSON.parse(blueprint.optionsJson || "{}");
    } catch {}

    const [approvedPool, existingCoursePaperQuestions] = await Promise.all([
      prisma.question.findMany({
        where: {
          courseId: blueprint.courseId,
          status: "APPROVED",
        },
      }),
      prisma.paperQuestion.findMany({
        where: {
          paper: { courseId: blueprint.courseId },
        },
        select: { questionId: true },
      }),
    ]);

    if (approvedPool.length === 0) {
      return NextResponse.json(
        { error: "No approved questions exist for this course yet." },
        { status: 400 }
      );
    }

    const alreadyUsedInCourse = existingCoursePaperQuestions.map(
      (pq) => pq.questionId
    );
    const blueprintQtyTotal = blueprint.rows.reduce(
      (sum, r) => sum + Number(r.quantity || 0),
      0
    );
    const targetQuestionCount = Math.max(
      1,
      Number(body.questionCount || blueprintQtyTotal || 12)
    );
    const extraPoolCount = Math.max(0, Number(body.extraPoolCount || 0));
    const paperTitle = String(body.paperTitle || "").trim() || blueprint.title;

    const setLabels = options.createSetsABC
      ? ["Set A", "Set B", "Set C"]
      : ["Set A"];
    const groupKey = `${blueprint.course.code.toLowerCase()}-${Date.now()}`;

    const generatedPapers = [];
    const crossSetExcludes = [...alreadyUsedInCourse];

    for (let i = 0; i < setLabels.length; i++) {
      const { selected } = selectQuestionsForBlueprint({
        rows: blueprint.rows,
        approvedPool,
        avoidLastTwoExams: options.avoidLastTwoExams !== false,
        setIndex: i,
        excludeQuestionIds: crossSetExcludes,
        extraPoolCount,
      });

      selected.forEach((s) => crossSetExcludes.push(s.question.id));

      // Total marks reflects target student paper marks (or full pool if no extra)
      const studentSampleMarks = selected
        .slice(0, targetQuestionCount)
        .reduce((sum, item) => sum + item.marks, 0);

      const paper = await prisma.examPaper.create({
        data: {
          blueprintId: blueprint.id,
          courseId: blueprint.courseId,
          title: paperTitle,
          setLabel: setLabels[i],
          groupKey,
          questionCount: targetQuestionCount,
          totalMarks: studentSampleMarks || blueprint.totalMarks,
          durationMinutes: blueprint.durationMinutes,
          status: "DRAFT",
          createdById: user.id,
          questions: {
            create: selected.map((item, idx) => ({
              questionId: item.question.id,
              orderIndex: idx + 1,
              marks: item.marks,
            })),
          },
        },
      });
      generatedPapers.push(paper);
    }

    await prisma.auditLog.create({
      data: {
        actorId: user.id,
        actorName: user.name,
        actorRole: user.role,
        action: "GENERATED_PAPER",
        entityType: "ExamPaper",
        entityId: generatedPapers[0].id,
        details: `${setLabels.join(", ")} generated for ${blueprint.course.code} ${paperTitle} (${targetQuestionCount} Qs/student)`,
      },
    });

    revalidatePath("/papers");
    revalidatePath("/dashboard");

    return NextResponse.json({
      paper: generatedPapers[0],
      papers: generatedPapers,
    });
  } catch (err) {
    logError("BlueprintGenerateAPI:POST", err);
    return NextResponse.json(
      { error: "Failed to generate exam paper." },
      { status: 500 }
    );
  }
}
