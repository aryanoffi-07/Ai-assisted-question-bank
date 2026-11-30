import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import prisma from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { logError } from "@/lib/logger";

export async function PATCH(request) {
  try {
    const user = await getSessionUser();
    if (!user || !["FACULTY", "MODERATOR", "HOD", "ADMIN"].includes(user.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const ids = Array.isArray(body.ids) ? body.ids : [];
    if (ids.length === 0) {
      return NextResponse.json({ error: "No questions selected." }, { status: 400 });
    }

    const data = {};
    if (body.courseOutcomeId) data.courseOutcomeId = String(body.courseOutcomeId);
    if (body.bloomLevel) data.bloomLevel = String(body.bloomLevel);
    if (body.difficulty) data.difficulty = String(body.difficulty);
    if (body.topicLabel) data.topicLabel = String(body.topicLabel).trim();

    if (Object.keys(data).length === 0) {
      return NextResponse.json(
        { error: "Select at least one tag field to update." },
        { status: 400 }
      );
    }

    const result = await prisma.question.updateMany({
      where: { id: { in: ids } },
      data,
    });

    await prisma.auditLog.create({
      data: {
        actorId: user.id,
        actorName: user.name,
        actorRole: user.role,
        action: "BULK_TAG_QUESTIONS",
        entityType: "Question",
        details: `Bulk tagged ${result.count} questions`,
      },
    });

    revalidatePath("/question-bank");
    return NextResponse.json({ updatedCount: result.count });
  } catch (err) {
    logError("QuestionsBulkAPI:PATCH", err);
    return NextResponse.json({ error: "Bulk tag failed." }, { status: 500 });
  }
}
