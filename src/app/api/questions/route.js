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

function normalizeQuestionPayload(body, submitForModeration, prefix = "") {
  const text = String(body?.text || "").trim();
  const type = String(body?.type || "MCQ").toUpperCase();
  const courseId = String(body?.courseId || "");
  const courseOutcomeId = String(body?.courseOutcomeId || "");
  const bloomLevel = String(body?.bloomLevel || "");
  const difficulty = String(body?.difficulty || "");
  const topicLabel = String(body?.topicLabel || "").trim();
  const marks = Math.max(1, Number(body?.marks || 1));
  const status = submitForModeration ? "IN_REVIEW" : "DRAFT";

  if (!text) {
    return { error: `${prefix}Question text is required.` };
  }

  if (
    status === "IN_REVIEW" &&
    (!courseId || !courseOutcomeId || !bloomLevel || !difficulty || !topicLabel)
  ) {
    return {
      error: `${prefix}All four mandatory tags (Course Outcome, Bloom Level, Difficulty, Topic) and Course are required to submit for moderation.`,
    };
  }

  return {
    data: {
      courseId,
      courseOutcomeId,
      topicLabel: topicLabel || "General",
      type,
      text,
      marks,
      bloomLevel: bloomLevel || "Remember",
      difficulty: difficulty || "Easy",
      optionsJson: JSON.stringify(body?.options || []),
      correctAnswer: String(body?.correctAnswer ?? ""),
      explanation: String(body?.explanation || ""),
      codeConfigJson: JSON.stringify(type === "CODE" ? body?.codeConfig || {} : {}),
      status,
    },
  };
}

export async function POST(request) {
  try {
    const user = await getSessionUser();
    if (!user || !["FACULTY", "MODERATOR", "HOD", "ADMIN"].includes(user.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const submitForModeration = Boolean(body.submitForModeration);
    const isBatch = Array.isArray(body.questions);
    const rawList = isBatch ? body.questions : [body];

    if (rawList.length === 0 || rawList.length > 25) {
      return NextResponse.json(
        { error: "Provide between 1 and 25 questions at a time." },
        { status: 400 }
      );
    }

    const prepared = [];
    for (let i = 0; i < rawList.length; i++) {
      const itemSubmit =
        rawList[i].submitForModeration !== undefined
          ? Boolean(rawList[i].submitForModeration)
          : submitForModeration;
      const prefix = isBatch ? `Question #${i + 1}: ` : "";
      const norm = normalizeQuestionPayload(rawList[i], itemSubmit, prefix);
      if (norm.error) {
        return NextResponse.json({ error: norm.error }, { status: 400 });
      }
      prepared.push(norm.data);
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: { id: true },
    });
    if (!dbUser) {
      return NextResponse.json(
        { error: "Session no longer matches the database. Please log out and sign in again." },
        { status: 401 }
      );
    }

    const createdList = await prisma.$transaction(
      prepared.map((item) =>
        prisma.question.create({
          data: {
            ...item,
            authorId: user.id,
            version: 1,
            versions: {
              create: {
                version: 1,
                text: item.text,
                bloomLevel: item.bloomLevel,
                difficulty: item.difficulty,
                optionsJson: item.optionsJson,
                correctAnswer: item.correctAnswer,
                explanation: item.explanation,
                codeConfigJson: item.codeConfigJson,
                editedById: user.id,
                changeSummary:
                  item.status === "IN_REVIEW"
                    ? "v1 created and submitted for moderation"
                    : "v1 saved as draft",
              },
            },
          },
          include: {
            course: true,
            courseOutcome: true,
          },
        })
      )
    );

    if (createdList.length > 0) {
      await prisma.auditLog.createMany({
        data: createdList.map((created) => ({
          actorId: user.id,
          actorName: user.name,
          actorRole: user.role,
          action:
            created.status === "IN_REVIEW"
              ? "SUBMITTED_QUESTION"
              : "CREATED_DRAFT",
          entityType: "Question",
          entityId: created.id,
          details: `${created.course.code} ${created.courseOutcome.code}: "${created.text.slice(0, 55)}"`,
        })),
      });
    }

    revalidatePath("/question-bank");
    revalidatePath("/moderation");
    revalidatePath("/dashboard");
    logInfo("QuestionsAPI:POST", "Questions created", {
      count: createdList.length,
      firstId: createdList[0]?.id,
    });

    return NextResponse.json(
      isBatch
        ? { questions: createdList, count: createdList.length }
        : { question: createdList[0] },
      { status: 201 }
    );
  } catch (err) {
    logError("QuestionsAPI:POST", err);
    if (err?.code === "P2003") {
      return NextResponse.json(
        { error: "Invalid course, outcome, or user reference. Refresh the page and try again." },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Failed to create question." },
      { status: 500 }
    );
  }
}
