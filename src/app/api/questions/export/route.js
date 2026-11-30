import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

export async function GET(request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const courseId = searchParams.get("courseId") || "";
  const status = searchParams.get("status") || "";

  const where = {};
  if (courseId) where.courseId = courseId;
  if (status && status !== "ALL") where.status = status;

  const questions = await prisma.question.findMany({
    where,
    include: { course: true, courseOutcome: true },
    orderBy: { createdAt: "desc" },
  });

  const header = [
    "Course",
    "Outcome",
    "Bloom",
    "Difficulty",
    "Topic",
    "Type",
    "Marks",
    "Status",
    "Question",
  ].join(",");

  const rows = questions.map((q) =>
    [
      q.course.code,
      q.courseOutcome.code,
      q.bloomLevel,
      q.difficulty,
      `"${(q.topicLabel || "").replace(/"/g, '""')}"`,
      q.type,
      q.marks,
      q.status,
      `"${q.text.replace(/"/g, '""')}"`,
    ].join(",")
  );

  const csv = [header, ...rows].join("\n");
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="qbank-export.csv"',
    },
  });
}
