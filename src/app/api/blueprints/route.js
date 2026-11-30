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
    const blueprints = await prisma.blueprint.findMany({
      include: {
        course: { include: { outcomes: { orderBy: { code: "asc" } } } },
        rows: { include: { courseOutcome: true } },
      },
      orderBy: { updatedAt: "desc" },
    });
    return NextResponse.json({ blueprints });
  } catch (err) {
    logError("BlueprintsAPI:GET", err);
    return NextResponse.json({ error: "Failed to load blueprints" }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const user = await getSessionUser();
    if (!user || !["FACULTY", "HOD", "ADMIN"].includes(user.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const title = String(body.title || "").trim() || "Mid Semester";
    const courseId = String(body.courseId || "");
    const totalMarks = Math.max(10, Number(body.totalMarks || 50));
    const durationMinutes = Math.max(15, Number(body.durationMinutes || 90));
    const rows = Array.isArray(body.rows) ? body.rows : [];
    const optionsJson = JSON.stringify(body.options || {});

    if (!courseId || rows.length === 0) {
      return NextResponse.json(
        { error: "Course and at least one blueprint row are required." },
        { status: 400 }
      );
    }

    const created = await prisma.blueprint.create({
      data: {
        title,
        courseId,
        createdById: user.id,
        totalMarks,
        durationMinutes,
        isTemplate: true,
        optionsJson,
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
    return NextResponse.json({ blueprint: created }, { status: 201 });
  } catch (err) {
    logError("BlueprintsAPI:POST", err);
    return NextResponse.json({ error: "Failed to save blueprint" }, { status: 500 });
  }
}
