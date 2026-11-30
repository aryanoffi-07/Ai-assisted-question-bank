import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import prisma from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { logError } from "@/lib/logger";

export async function PATCH(request, { params }) {
  try {
    const user = await getSessionUser();
    if (!user || !["FACULTY", "HOD", "ADMIN"].includes(user.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const { id } = await params;
    const body = await request.json();
    const rows = Array.isArray(body.rows) ? body.rows : [];

    await prisma.blueprintRow.deleteMany({ where: { blueprintId: id } });

    const updated = await prisma.blueprint.update({
      where: { id },
      data: {
        title: body.title ? String(body.title).trim() : undefined,
        courseId: body.courseId ? String(body.courseId) : undefined,
        totalMarks: body.totalMarks ? Number(body.totalMarks) : undefined,
        durationMinutes: body.durationMinutes
          ? Number(body.durationMinutes)
          : undefined,
        optionsJson: body.options ? JSON.stringify(body.options) : undefined,
        rows: {
          create: rows.map((r) => ({
            courseOutcomeId: String(r.courseOutcomeId),
            bloomLevel: String(r.bloomLevel || "Remember"),
            difficulty: String(r.difficulty || "Easy"),
            questionType: String(r.questionType || "MCQ"),
            quantity: Math.max(1, Number(r.quantity || 1)),
            marksEach: Math.max(1, Number(r.marksEach || 1)),
          })),
        },
      },
      include: {
        course: true,
        rows: { include: { courseOutcome: true } },
      },
    });

    revalidatePath("/blueprints");
    revalidatePath(`/blueprints/${id}`);
    return NextResponse.json({ blueprint: updated });
  } catch (err) {
    logError("BlueprintDetailAPI:PATCH", err);
    return NextResponse.json({ error: "Failed to update blueprint" }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const user = await getSessionUser();
    if (!user || !["FACULTY", "HOD", "ADMIN"].includes(user.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const { id } = await params;

    const blueprint = await prisma.blueprint.findUnique({
      where: { id },
      include: { course: true },
    });
    if (!blueprint) {
      return NextResponse.json({ error: "Blueprint not found" }, { status: 404 });
    }

    await prisma.blueprint.delete({ where: { id } });

    await prisma.auditLog.create({
      data: {
        actorId: user.id,
        actorName: user.name,
        actorRole: user.role,
        action: "DELETED_BLUEPRINT",
        entityType: "Blueprint",
        entityId: id,
        details: `Deleted blueprint "${blueprint.title}" (${blueprint.course.code})`,
      },
    });

    revalidatePath("/blueprints");
    revalidatePath("/papers");
    revalidatePath("/dashboard");

    return NextResponse.json({ ok: true });
  } catch (err) {
    logError("BlueprintDetailAPI:DELETE", err);
    return NextResponse.json(
      { error: "Failed to delete blueprint." },
      { status: 500 }
    );
  }
}
