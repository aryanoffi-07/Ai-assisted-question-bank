import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import prisma from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { logError } from "@/lib/logger";

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const assessments = await prisma.assessment.findMany({
      include: {
        course: true,
        paper: { select: { id: true, setLabel: true, totalMarks: true, status: true } },
      },
      orderBy: { scheduledAt: "asc" },
    });
    return NextResponse.json({ assessments });
  } catch (err) {
    logError("AssessmentsAPI:GET", err);
    return NextResponse.json({ error: "Failed to load assessments" }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const user = await getSessionUser();
    if (!user || !["FACULTY", "HOD", "ADMIN"].includes(user.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const title = String(body.title || "").trim();
    const courseId = String(body.courseId || "");
    const paperId = body.paperId ? String(body.paperId) : null;
    const scheduledAt = body.scheduledAt ? new Date(body.scheduledAt) : new Date();
    const durationMinutes = Math.max(10, Number(body.durationMinutes || 90));
    const shufflePerStudent = Boolean(body.shufflePerStudent);
    const status = paperId ? "SCHEDULED" : "PAPER_PENDING";

    if (!title || !courseId) {
      return NextResponse.json(
        { error: "Title and Course are required." },
        { status: 400 }
      );
    }

    const created = await prisma.assessment.create({
      data: {
        title,
        courseId,
        paperId,
        scheduledAt,
        durationMinutes,
        shufflePerStudent,
        status,
        createdById: user.id,
      },
      include: { course: true },
    });

    await prisma.auditLog.create({
      data: {
        actorId: user.id,
        actorName: user.name,
        actorRole: user.role,
        action: "SCHEDULED_ASSESSMENT",
        entityType: "Assessment",
        entityId: created.id,
        details: `Scheduled "${created.title}" for ${created.course.code}`,
      },
    });

    revalidatePath("/assessments");
    revalidatePath("/dashboard");
    return NextResponse.json({ assessment: created }, { status: 201 });
  } catch (err) {
    logError("AssessmentsAPI:POST", err);
    return NextResponse.json(
      { error: "Failed to schedule assessment." },
      { status: 500 }
    );
  }
}
