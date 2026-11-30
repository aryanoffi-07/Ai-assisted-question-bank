import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import prisma from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { logError } from "@/lib/logger";

export async function POST(request) {
  try {
    const admin = await getSessionUser();
    if (!admin || admin.role !== "ADMIN") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    const body = await request.json();

    if (body.kind === "OUTCOME") {
      const courseId = String(body.courseId || "");
      const code = String(body.code || "").trim().toUpperCase();
      const title = String(body.title || "").trim();
      if (!courseId || !code || !title) {
        return NextResponse.json(
          { error: "Course, CO code, and title are required." },
          { status: 400 }
        );
      }
      const outcome = await prisma.courseOutcome.create({
        data: { courseId, code, title, description: String(body.description || "") },
      });
      await prisma.auditLog.create({
        data: {
          actorId: admin.id,
          actorName: admin.name,
          actorRole: admin.role,
          action: "ADDED_OUTCOME",
          entityType: "CourseOutcome",
          entityId: outcome.id,
          details: `Added ${code}: ${title}`,
        },
      });
      revalidatePath("/users-courses");
      return NextResponse.json({ outcome }, { status: 201 });
    }

    // Create new course
    const code = String(body.code || "").trim().toUpperCase();
    const title = String(body.title || "").trim();
    const department = String(body.department || "Computer Science").trim();
    const credits = Math.max(1, Math.min(10, Number(body.credits || 4)));
    const semester = String(body.semester || "Semester 4").trim();

    if (!code || !title) {
      return NextResponse.json(
        { error: "Course code and title are required." },
        { status: 400 }
      );
    }

    const existingCourse = await prisma.course.findUnique({ where: { code } });
    if (existingCourse) {
      return NextResponse.json(
        { error: `Course with code "${code}" already exists.` },
        { status: 400 }
      );
    }

    const requestedOutcomes = Array.isArray(body.outcomes)
      ? body.outcomes
      : [];
    const outcomesCount = Math.max(
      1,
      Math.min(10, Number(body.outcomesCount || requestedOutcomes.length || 4))
    );

    const outcomesToCreate = Array.from({ length: outcomesCount }, (_, i) => {
      const provided = requestedOutcomes[i];
      const coCode = (provided?.code || `CO${i + 1}`).trim().toUpperCase();
      const coTitle =
        (provided?.title || "").trim() || `Course Outcome ${i + 1}`;
      return { code: coCode, title: coTitle };
    });

    const course = await prisma.course.create({
      data: {
        code,
        title,
        department,
        credits,
        semester,
        outcomes: {
          create: outcomesToCreate,
        },
      },
      include: { outcomes: { orderBy: { code: "asc" } } },
    });

    await prisma.auditLog.create({
      data: {
        actorId: admin.id,
        actorName: admin.name,
        actorRole: admin.role,
        action: "CREATED_COURSE",
        entityType: "Course",
        entityId: course.id,
        details: `Created course ${code} ${title} with ${outcomesToCreate.length} COs`,
      },
    });

    revalidatePath("/users-courses");
    revalidatePath("/question-bank");
    revalidatePath("/blueprints");
    revalidatePath("/assessments");
    return NextResponse.json({ course }, { status: 201 });
  } catch (err) {
    logError("AdminCoursesAPI:POST", err);
    return NextResponse.json({ error: "Failed to save course/outcome" }, { status: 500 });
  }
}
