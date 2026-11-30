import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import {
  assistQuestionAuthoring,
  assistQuestionBatch,
  adviseBlueprint,
  assistModerationReview,
  assistStudentStudyCoach,
} from "@/lib/aiAssistant";
import { logError } from "@/lib/logger";

export async function POST(request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const action = String(body.action || "").toUpperCase();

    if (
      action === "QUESTION_SUGGEST_TAGS" ||
      action === "QUESTION_GENERATE_DRAFT" ||
      action === "QUESTION_GENERATE_BATCH"
    ) {
      if (!["FACULTY", "MODERATOR", "HOD", "ADMIN"].includes(user.role)) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      const course = await prisma.course.findUnique({
        where: { id: String(body.courseId || "") },
        include: {
          outcomes: { orderBy: { code: "asc" } },
          topics: true,
        },
      });
      if (!course) {
        return NextResponse.json({ error: "Course not found" }, { status: 404 });
      }
      if (action === "QUESTION_GENERATE_BATCH") {
        const res = await assistQuestionBatch({
          prompt: String(body.prompt || ""),
          slots: Array.isArray(body.slots) ? body.slots : [{ index: 0, type: body.type || "MCQ" }],
          course,
          outcomes: course.outcomes,
          topics: course.topics,
        });
        return NextResponse.json(res);
      }
      const res = await assistQuestionAuthoring({
        mode:
          action === "QUESTION_SUGGEST_TAGS"
            ? "SUGGEST_TAGS"
            : "GENERATE_DRAFT",
        prompt: String(body.prompt || ""),
        type: String(body.type || "MCQ"),
        course,
        outcomes: course.outcomes,
        topics: course.topics,
        existingText: String(body.existingText || ""),
      });
      return NextResponse.json(res);
    }

    if (action === "BLUEPRINT_ADVISE") {
      if (!["FACULTY", "HOD", "ADMIN"].includes(user.role)) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      const course = await prisma.course.findUnique({
        where: { id: String(body.courseId || "") },
        include: { outcomes: { orderBy: { code: "asc" } } },
      });
      if (!course) {
        return NextResponse.json({ error: "Course not found" }, { status: 404 });
      }
      const approvedQuestions = await prisma.question.findMany({
        where: { courseId: course.id, status: "APPROVED" },
        select: { id: true, courseOutcomeId: true, type: true, difficulty: true },
      });
      const res = await adviseBlueprint({
        course,
        outcomes: course.outcomes,
        totalMarks: Number(body.totalMarks || 50),
        approvedQuestions,
      });
      return NextResponse.json(res);
    }

    if (action === "MODERATION_DRAFT") {
      if (!["MODERATOR", "HOD", "ADMIN"].includes(user.role)) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      const question = await prisma.question.findUnique({
        where: { id: String(body.questionId || "") },
        include: { course: true, courseOutcome: true },
      });
      if (!question) {
        return NextResponse.json({ error: "Question not found" }, { status: 404 });
      }
      const res = await assistModerationReview({ question });
      return NextResponse.json(res);
    }

    if (action === "STUDENT_STUDY_COACH") {
      const attempt = await prisma.assessmentAttempt.findUnique({
        where: { id: String(body.attemptId || "") },
        include: {
          assessment: true,
          answers: {
            include: { question: { include: { courseOutcome: true } } },
          },
        },
      });
      if (!attempt) {
        return NextResponse.json({ error: "Attempt not found" }, { status: 404 });
      }
      if (user.role === "STUDENT" && attempt.studentId !== user.id) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      const coGroups = {};
      for (const ans of attempt.answers) {
        const co = ans.question.courseOutcome;
        const key = co?.code || "CO1";
        if (!coGroups[key]) {
          coGroups[key] = { code: key, title: co?.title || "", earned: 0, max: 0 };
        }
        coGroups[key].earned += ans.manualScore ?? ans.autoScore ?? 0;
        coGroups[key].max += ans.maxMarks;
      }
      const res = await assistStudentStudyCoach({
        attempt,
        coList: Object.values(coGroups),
      });
      return NextResponse.json(res);
    }

    return NextResponse.json({ error: "Unknown AI action" }, { status: 400 });
  } catch (err) {
    logError("AiAssistAPI:POST", err);
    return NextResponse.json(
      { error: "AI assistant request failed." },
      { status: 500 }
    );
  }
}
