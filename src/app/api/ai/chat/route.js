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

    const [
      courses,
      allQuestions,
      inReviewQuestions,
      papers,
      assessments,
      allUsers,
      flaggedQuestions,
      myQuestions,
      blueprintsCount,
      myQuestions,
      blueprintsCount,
    ] = await Promise.all([
      prisma.course.findMany({
        include: {
          outcomes: { orderBy: { code: "asc" } },
          _count: { select: { questions: true } },
        },
        orderBy: { code: "asc" },
      }),
      prisma.question.findMany({
        select: { status: true },
      }),
      prisma.question.findMany({
        where: { status: { in: ["IN_REVIEW", "CHANGES_REQUESTED"] } },
        include: { course: { select: { code: true } } },
        take: 6,
      }),
      prisma.examPaper.findMany({
        include: {
          course: { select: { code: true } },
          _count: { select: { questions: true } },
        },
        orderBy: { updatedAt: "desc" },
        take: 8,
      }),
      prisma.assessment.findMany({
        include: { course: { select: { code: true } } },
        orderBy: { scheduledAt: "asc" },
        take: 6,
      }),
      prisma.user.findMany({
        select: { role: true, status: true, department: true },
      }),
      prisma.question.findMany({
        where: { flagged: true },
        select: { text: true, topicLabel: true },
        take: 5,
      }),
      prisma.question.findMany({
        where: { authorId: user.id },
        select: { status: true },
      }),
      prisma.blueprint.count(),
      prisma.question.findMany({
        where: { authorId: user.id },
        select: { status: true },
      }),
      prisma.blueprint.count(),
    ]);

    const questionsByStatus = {};
    for (const qItem of allQuestions) {
      questionsByStatus[qItem.status] = (questionsByStatus[qItem.status] || 0) + 1;
    }
    const approvedCount = questionsByStatus.APPROVED || 0;

    const totalUsers = allUsers.length;
    const userCountsByRole = {};
    const userCountsByStatus = {};
    const studentStatusCounts = {};
    for (const u of allUsers) {
      userCountsByRole[u.role] = (userCountsByRole[u.role] || 0) + 1;
      userCountsByStatus[u.status] = (userCountsByStatus[u.status] || 0) + 1;
      if (u.role === "STUDENT") {
        studentStatusCounts[u.status] = (studentStatusCounts[u.status] || 0) + 1;
      }
    }
    const studentStats = {
      totalStudents: userCountsByRole.STUDENT || 0,
      byStatus: studentStatusCounts,
    };

    const myQuestionsByStatus = {};
    for (const mq of myQuestions) {
      myQuestionsByStatus[mq.status] = (myQuestionsByStatus[mq.status] || 0) + 1;
    }

    const myQuestionsByStatus = {};
    for (const mq of myQuestions) {
      myQuestionsByStatus[mq.status] = (myQuestionsByStatus[mq.status] || 0) + 1;
    }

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
      const availableCount = assessments.filter((a) =>
        ["SCHEDULED", "LIVE"].includes(a.status)
      ).length;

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
        courses: courses.map((c) => ({
          code: c.code,
          title: c.title,
          semester: c.semester,
          outcomesCount: c.outcomes.length,
          outcomes: c.outcomes.map((o) => `${o.code}: ${o.title}`),
          totalQuestions: c._count.questions,
        })),
        totalQuestionsInBank: allQuestions.length,
        questionsByStatus,
        approvedCount,
        blueprintsCount,
        inReviewCount: inReviewQuestions.length,
        pendingList: inReviewQuestions.map(
          (q) => `[${q.course.code}] ${q.text.slice(0, 55)}`
        ),
        papersCount: papers.length,
        recentPapers: papers.map((p) => ({
          title: p.title,
          setLabel: p.setLabel,
          courseCode: p.course.code,
          poolSize: p._count.questions,
          questionCount: p.questionCount,
          status: p.status,
        })),
        pendingHodCount: papers.filter((p) => p.status === "PENDING_HOD").length,
        assessmentsCount: assessments.length,
        upcomingAssessments: assessments.map((a) => ({
          title: a.title,
          courseCode: a.course.code,
          status: a.status,
        })),
        totalUsers,
        userCountsByRole,
        userCountsByStatus,
        studentStats,
        flaggedCount: flaggedQuestions.length,
        myQuestionsCount: myQuestions.length,
        myQuestionsByStatus,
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
