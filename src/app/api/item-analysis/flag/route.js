import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import prisma from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { logError } from "@/lib/logger";

export async function POST(request) {
  try {
    const user = await getSessionUser();
    if (!user || !["FACULTY", "MODERATOR", "HOD", "ADMIN"].includes(user.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const questionId = String(body.questionId || "");
    const actionType = String(body.actionType || "Send to review");

    const q = await prisma.question.update({
      where: { id: questionId },
      data: {
        flagged: true,
        status: actionType === "Send to review" ? "IN_REVIEW" : undefined,
      },
      include: { course: true },
    });

    await prisma.auditLog.create({
      data: {
        actorId: user.id,
        actorName: user.name,
        actorRole: user.role,
        action: "FLAGGED_IN_ITEM_ANALYSIS",
        entityType: "Question",
        entityId: q.id,
        details: `${actionType}: "${q.text.slice(0, 45)}" flagged in ${q.course.code} item analysis`,
      },
    });

    revalidatePath("/item-analysis");
    revalidatePath("/moderation");
    revalidatePath("/dashboard");

    return NextResponse.json({ question: q });
  } catch (err) {
    logError("ItemAnalysisFlagAPI:POST", err);
    return NextResponse.json({ error: "Failed to flag question" }, { status: 500 });
  }
}
