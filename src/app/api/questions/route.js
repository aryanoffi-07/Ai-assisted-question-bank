import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import prisma from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { logError, logInfo } from "@/lib/logger";

export async function GET(request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const courseId = searchParams.get("courseId") || "";
    const courseOutcomeId = searchParams.get("courseOutcomeId") || "";
    const bloomLevel = searchParams.get("bloomLevel") || "";
    const difficulty = searchParams.get("difficulty") || "";
    const topicLabel = searchParams.get("topicLabel") || "";
    const status = searchParams.get("status") || "";
    const search = (searchParams.get("search") || "").trim();
    const page = Math.max(1, Number(searchParams.get("page") || 1));
    const limit = Math.min(50, Math.max(1, Number(searchParams.get("limit") || 10)));

    const where = {};
    if (courseId) where.courseId = courseId;
    if (courseOutcomeId) where.courseOutcomeId = courseOutcomeId;
    if (bloomLevel) where.bloomLevel = bloomLevel;
    if (difficulty) where.difficulty = difficulty;
    if (topicLabel) where.topicLabel = topicLabel;
    if (status && status !== "ALL") where.status = status;
    if (search) {
      where.OR = [
        { text: { contains: search } },
        { topicLabel: { contains: search } },
      ];
    }

    const [total, items] = await Promise.all([
      prisma.question.count({ where }),
      prisma.question.findMany({
        where,
        include: {
          course: { select: { id: true, code: true, title: true } },
          courseOutcome: { select: { id: true, code: true, title: true } },
          author: { select: { id: true, name: true } },
        },
        orderBy: { updatedAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return NextResponse.json({
      items,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (err) {
    logError("QuestionsAPI:GET", err);
    return NextResponse.json(
      { error: "Failed to fetch questions." },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    const user = await getSessionUser();
    if (!user || !["FACULTY", "MODERATOR", "HOD", "ADMIN"].includes(user.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const text = String(body.text || "").trim();
    const type = String(body.type || "MCQ").toUpperCase();
    const courseId = String(body.courseId || "");
    const courseOutcomeId = String(body.courseOutcomeId || "");
    const bloomLevel = String(body.bloomLevel || "");
    const difficulty = String(body.difficulty || "");
    const topicLabel = String(body.topicLabel || "").trim();
    const marks = Math.max(1, Number(body.marks || 1));
    const status = body.submitForModeration ? "IN_REVIEW" : "DRAFT";

    if (!text) {
      return NextResponse.json(
        { error: "Question text is required." },
        { status: 400 }
      );
    }

    if (
      status === "IN_REVIEW" &&
      (!courseId || !courseOutcomeId || !bloomLevel || !difficulty || !topicLabel)
    ) {
      return NextResponse.json(
        {
          error:
            "All four mandatory tags (Course Outcome, Bloom Level, Difficulty, Topic) and Course are required to submit for moderation.",
        },
        { status: 400 }
      );
    }

    const optionsJson = JSON.stringify(body.options || []);
    const codeConfigJson = JSON.stringify(body.codeConfig || {});
    const correctAnswer = String(body.correctAnswer ?? "");
    const explanation = String(body.explanation || "");

    const created = await prisma.question.create({
      data: {
        courseId,
        courseOutcomeId,
        topicLabel: topicLabel || "General",
        authorId: user.id,
        type,
        text,
        marks,
        bloomLevel: bloomLevel || "Remember",
        difficulty: difficulty || "Easy",
        optionsJson,
        correctAnswer,
        explanation,
        codeConfigJson,
        status,
        version: 1,
        versions: {
          create: {
            version: 1,
            text,
            bloomLevel: bloomLevel || "Remember",
            difficulty: difficulty || "Easy",
            optionsJson,
            correctAnswer,
            explanation,
            codeConfigJson,
            editedById: user.id,
            changeSummary:
              status === "IN_REVIEW"
                ? "v1 created and submitted for moderation"
                : "v1 saved as draft",
          },
        },
      },
      include: {
        course: true,
        courseOutcome: true,
      },
    });

    await prisma.auditLog.create({
      data: {
        actorId: user.id,
        actorName: user.name,
        actorRole: user.role,
        action: status === "IN_REVIEW" ? "SUBMITTED_QUESTION" : "CREATED_DRAFT",
        entityType: "Question",
        entityId: created.id,
        details: `${created.course.code} ${created.courseOutcome.code}: "${text.slice(0, 55)}"`,
      },
    });

    revalidatePath("/question-bank");
    revalidatePath("/moderation");
    revalidatePath("/dashboard");
    logInfo("QuestionsAPI:POST", "Question created", { id: created.id, status });

    return NextResponse.json({ question: created }, { status: 201 });
  } catch (err) {
    logError("QuestionsAPI:POST", err);
    return NextResponse.json(
      { error: "Failed to create question." },
      { status: 500 }
    );
  }
}
