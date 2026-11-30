import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

export async function GET(request, { params }) {
  const user = await getSessionUser();
  if (!user || user.role === "STUDENT") {
    return NextResponse.json(
      { error: "Answer keys are restricted to staff only." },
      { status: 403 }
    );
  }

  const { id } = await params;
  const paper = await prisma.examPaper.findUnique({
    where: { id },
    include: {
      course: true,
      questions: {
        orderBy: { orderIndex: "asc" },
        include: { question: { include: { courseOutcome: true } } },
      },
    },
  });

  if (!paper) {
    return NextResponse.json({ error: "Paper not found" }, { status: 404 });
  }

  const lines = [
    `LOVELY PROFESSIONAL UNIVERSITY — ANSWER KEY & MARKING SCHEME (STAFF ONLY)`,
    `Course: ${paper.course.code} ${paper.course.title}`,
    `Paper: ${paper.title} (${paper.setLabel}) | Max Marks: ${paper.totalMarks} | Time: ${paper.durationMinutes} min`,
    `====================================================================`,
    "",
  ];

  for (const pq of paper.questions) {
    const q = pq.question;
    let ansText = q.correctAnswer;
    if (q.type === "MCQ") {
      try {
        const opts = JSON.parse(q.optionsJson || "[]");
        const idx = Number(q.correctAnswer);
        ansText = `Option ${String.fromCharCode(65 + idx)}: ${opts[idx] || q.correctAnswer}`;
      } catch {}
    }
    lines.push(
      `Q${pq.orderIndex}. [${pq.marks} Marks | ${q.courseOutcome.code} | ${q.bloomLevel}] ${q.text}`
    );
    lines.push(`   Answer: ${ansText}`);
    if (q.explanation) {
      lines.push(`   Marking Scheme: ${q.explanation}`);
    }
    lines.push("");
  }

  return new NextResponse(lines.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Content-Disposition": `attachment; filename="${paper.course.code}-${paper.setLabel.replace(/\s+/g, "")}-AnswerKey.txt"`,
    },
  });
}
