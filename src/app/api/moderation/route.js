import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import prisma from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { logError } from "@/lib/logger";

export async function POST(request) {
  try {
    const user = await getSessionUser();
    if (!user || !["MODERATOR", "HOD", "ADMIN"].includes(user.role)) {
      return NextResponse.json(
        { error: "Only Moderator, HoD, or Admin can moderate questions." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const questionId = String(body.questionId || "");
    const action = String(body.action || "").toUpperCase(); // APPROVE | REQUEST_CHANGES | REJECT
    const comment = String(body.comment || "").trim();
    const tagChecks = body.tagChecks || {
      co: true,
      bloom: true,
      difficulty: true,
      topic: true,
    };

    if (!questionId || !["APPROVE", "REQUEST_CHANGES", "REJECT"].includes(action)) {
      return NextResponse.json(
        { error: "Invalid moderation action." },
        { status: 400 }
      );
    }

    if ((action === "REQUEST_CHANGES" || action === "REJECT") && !comment) {
      return NextResponse.json(
        { error: "Please provide a comment to the author explaining the feedback." },
        { status: 400 }
      );
    }

    const statusMap = {
      APPROVE: "APPROVED",
      REQUEST_CHANGES: "CHANGES_REQUESTED",
      REJECT: "REJECTED",
    };

    const nextStatus = statusMap[action];

    const updated = await prisma.question.update({
      where: { id: questionId },
      data: {
        status: nextStatus,
        flagged: action === "APPROVE" ? false : undefined,
        comments: {
          create: {
            reviewerId: user.id,
            action,
            comment: comment || "Verified all tags and marking scheme.",
            tagChecksJson: JSON.stringify(tagChecks),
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
        action:
          action === "APPROVE"
            ? "APPROVED_QUESTION"
            : action === "REQUEST_CHANGES"
            ? "REQUESTED_CHANGES"
            : "REJECTED_QUESTION",
        entityType: "Question",
        entityId: updated.id,
        details: `${action} on "${updated.text.slice(0, 50)}" (${updated.course.code})`,
      },
    });

    revalidatePath("/moderation");
    revalidatePath("/question-bank");
    revalidatePath("/dashboard");

    return NextResponse.json({ question: updated });
  } catch (err) {
    logError("ModerationAPI:POST", err);
    return NextResponse.json(
      { error: "Moderation update failed." },
      { status: 500 }
    );
  }
}
