import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { computeItemAnalysis } from "@/lib/itemAnalysis";

export async function GET(request) {
  const user = await getSessionUser();
  if (!user || user.role === "STUDENT") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const assessmentId = searchParams.get("assessmentId");

  const assessment = await prisma.assessment.findFirst({
    where: assessmentId ? { id: assessmentId } : { status: "COMPLETED" },
    include: {
      course: true,
      paper: {
        include: {
          questions: {
            orderBy: { orderIndex: "asc" },
            include: { question: { include: { courseOutcome: true } } },
          },
        },
      },
    },
  });

  if (!assessment) {
    return new NextResponse("No completed assessment found", { status: 404 });
  }

  const attempts = await prisma.assessmentAttempt.findMany({
    where: { assessmentId: assessment.id },
    include: { answers: true },
  });

  const stats = computeItemAnalysis({ assessment, attempts });
  const header = "Question,Outcome,DifficultyIndex,Discrimination,Distractors,Flag,Action";
  const rows = stats.items.map((it) =>
    [
      `"${it.title.replace(/"/g, '""')}"`,
      it.outcomeCode,
      it.difficultyIndex,
      it.discrimination,
      `"${it.distractors}"`,
      it.flag,
      it.actionLabel,
    ].join(",")
  );

  return new NextResponse([header, ...rows].join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${assessment.course.code}-item-analysis.csv"`,
    },
  });
}
