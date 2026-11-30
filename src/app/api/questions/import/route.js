import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import prisma from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { logError } from "@/lib/logger";

function parseCsvLine(line) {
  const result = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export async function POST(request) {
  try {
    const user = await getSessionUser();
    if (!user || !["FACULTY", "ADMIN", "HOD"].includes(user.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const formData = await request.formData();
    const file = formData.get("file");
    if (!file || typeof file.text !== "function") {
      return NextResponse.json(
        { error: "Please attach a valid CSV file." },
        { status: 400 }
      );
    }

    const csvText = await file.text();
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length < 2) {
      return NextResponse.json(
        { error: "CSV file must contain a header row and at least one question." },
        { status: 400 }
      );
    }

    const courses = await prisma.course.findMany({
      include: { outcomes: true },
    });

    const imported = [];
    // Expected columns: courseCode,outcomeCode,bloomLevel,difficulty,topic,type,marks,text,optionsPipe,correctAnswer,explanation
    for (let i = 1; i < lines.length; i++) {
      const cols = parseCsvLine(lines[i]);
      if (cols.length < 8) continue;
      const [
        courseCode,
        outcomeCode,
        bloomLevel,
        difficulty,
        topicLabel,
        type,
        marksStr,
        text,
        optionsPipe = "",
        correctAnswer = "",
        explanation = "",
      ] = cols;

      const course =
        courses.find((c) => c.code.toUpperCase() === courseCode.toUpperCase()) ||
        courses[0];
      const outcome =
        course?.outcomes.find(
          (o) => o.code.toUpperCase() === outcomeCode.toUpperCase()
        ) || course?.outcomes[0];

      if (!course || !outcome || !text) continue;

      const options = optionsPipe
        ? optionsPipe.split("|").map((s) => s.trim())
        : [];

      const q = await prisma.question.create({
        data: {
          courseId: course.id,
          courseOutcomeId: outcome.id,
          topicLabel: topicLabel || "Imported",
          authorId: user.id,
          type: (type || "MCQ").toUpperCase(),
          text,
          marks: Math.max(1, Number(marksStr) || 1),
          bloomLevel: bloomLevel || "Remember",
          difficulty: difficulty || "Medium",
          optionsJson: JSON.stringify(options),
          correctAnswer: correctAnswer || "0",
          explanation,
          status: "IN_REVIEW",
          version: 1,
        },
      });
      imported.push(q.id);
    }

    await prisma.auditLog.create({
      data: {
        actorId: user.id,
        actorName: user.name,
        actorRole: user.role,
        action: "IMPORTED_CSV",
        entityType: "Question",
        details: `Imported ${imported.length} questions from CSV`,
      },
    });

    revalidatePath("/question-bank");
    revalidatePath("/moderation");
    return NextResponse.json({ importedCount: imported.length });
  } catch (err) {
    logError("QuestionsImportAPI:POST", err);
    return NextResponse.json(
      { error: "Failed to import CSV." },
      { status: 500 }
    );
  }
}
