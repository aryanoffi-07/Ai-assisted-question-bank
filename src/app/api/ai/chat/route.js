import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { runPortalCopilot } from "@/lib/aiAssistant";
import { logError } from "@/lib/logger";

export async function POST(request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const message = String(body.message || "").trim();
    const history = Array.isArray(body.history) ? body.history : [];

    if (!message) {
      return NextResponse.json(
        { error: "Please enter a question for QBank AI." },
        { status: 400 }
      );
    }

    const [courses, approvedCount, inReviewCount, papersCount, pendingHodCount, assessmentsCount] =
      await Promise.all([
        prisma.course.findMany({
          include: {
            outcomes: {
              include: {
                _count: {
                  select: { questions: true },
                },
              },
            },
          },
        }),
        prisma.question.count({ where: { status: "APPROVED" } }),
        prisma.question.count({
          where: { status: { in: ["IN_REVIEW", "CHANGES_REQUESTED"] } },
        }),
        prisma.examPaper.count(),
        prisma.examPaper.count({ where: { status: "PENDING_HOD" } }),
        prisma.assessment.count(),
      ]);

    const coBreakdown = [];
    for (const c of courses) {
      for (const co of c.outcomes) {
        const count = await prisma.question.count({
          where: { courseOutcomeId: co.id, status: "APPROVED" },
        });
        coBreakdown.push({
          courseCode: c.code,
          coCode: co.code,
          title: co.title,
          count,
        });
      }
    }

    let studentSummary = null;
    if (user.role === "STUDENT") {
      const attempts = await prisma.assessmentAttempt.findMany({
        where: { studentId: user.id },
        include: {
          answers: { include: { question: { include: { courseOutcome: true } } } },
        },
      });
      const completed = attempts.filter((a) => a.status !== "IN_PROGRESS");
      const avgPct =
        completed.length > 0
          ? Math.round(
              completed.reduce(
                (s, a) => s + (a.maxScore > 0 ? (a.totalScore / a.maxScore) * 100 : 0),
                0
              ) / completed.length
            )
          : 0;
      const availableCount = await prisma.assessment.count({
        where: { status: { in: ["SCHEDULED", "LIVE"] } },
      });

      const coScores = {};
      completed.forEach((a) => {
        a.answers.forEach((ans) => {
          const code = ans.question?.courseOutcome?.code || "CO1";
          if (!coScores[code]) coScores[code] = { earned: 0, max: 0 };
          coScores[code].earned += ans.manualScore ?? ans.autoScore ?? 0;
          coScores[code].max += ans.maxMarks;
        });
      });
      const weakestEntry = Object.entries(coScores).sort(
        (a, b) =>
          (a[1].max > 0 ? a[1].earned / a[1].max : 1) -
          (b[1].max > 0 ? b[1].earned / b[1].max : 1)
      )[0];

      studentSummary = {
        completedCount: completed.length,
        avgPct,
        availableCount,
        weakestCo: weakestEntry ? weakestEntry[0] : null,
      };
    }

    const result = await runPortalCopilot({
      user,
      message,
      history,
      contextData: {
        courses: courses.map((c) => ({ code: c.code, title: c.title })),
        approvedCount,
        inReviewCount,
        papersCount,
        pendingHodCount,
        assessmentsCount,
        coBreakdown,
        studentSummary,
      },
    });

    return NextResponse.json(result);
  } catch (err) {
    logError("AiChatAPI:POST", err);
    return NextResponse.json(
      { error: "AI Assistant encountered an error." },
      { status: 500 }
    );
  }
}
