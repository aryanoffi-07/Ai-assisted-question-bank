import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import prisma from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { logError } from "@/lib/logger";

export async function GET(request, { params }) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { id } = await params;
    const paper = await prisma.examPaper.findUnique({
      where: { id },
      include: {
        course: true,
        blueprint: true,
        questions: {
          orderBy: { orderIndex: "asc" },
          include: { question: { include: { courseOutcome: true } } },
        },
      },
    });
    if (!paper) {
      return NextResponse.json({ error: "Paper not found" }, { status: 404 });
    }
    return NextResponse.json({ paper });
  } catch (err) {
    logError("PaperDetailAPI:GET", err);
    return NextResponse.json({ error: "Failed to fetch paper" }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const user = await getSessionUser();
    if (!user || !["FACULTY", "HOD", "ADMIN"].includes(user.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await params;
    const paper = await prisma.examPaper.findUnique({
      where: { id },
      include: {
        course: true,
        assessments: {
          include: { _count: { select: { attempts: true } } },
        },
      },
    });

    if (!paper) {
      return NextResponse.json({ error: "Paper not found" }, { status: 404 });
    }

    const hasAttempts = paper.assessments.some((a) => a._count.attempts > 0);
    if (hasAttempts) {
      return NextResponse.json(
        {
          error:
            "Cannot delete this paper because it is linked to an assessment with recorded student attempts.",
        },
        { status: 400 }
      );
    }

    // If linked to scheduled assessments with 0 attempts, revert those assessments to PAPER_PENDING
    if (paper.assessments.length > 0) {
      await prisma.assessment.updateMany({
        where: { paperId: id },
        data: { paperId: null, status: "PAPER_PENDING" },
      });
    }

    await prisma.examPaper.delete({ where: { id } });

    await prisma.auditLog.create({
      data: {
        actorId: user.id,
        actorName: user.name,
        actorRole: user.role,
        action: "DELETED_PAPER",
        entityType: "ExamPaper",
        entityId: id,
        details: `Deleted ${paper.course.code} "${paper.title}" (${paper.setLabel})`,
      },
    });

    revalidatePath("/papers");
    revalidatePath("/assessments");
    revalidatePath("/dashboard");

    return NextResponse.json({ ok: true });
  } catch (err) {
    logError("PaperDetailAPI:DELETE", err);
    return NextResponse.json(
      { error: "Failed to delete paper." },
      { status: 500 }
    );
  }
}
