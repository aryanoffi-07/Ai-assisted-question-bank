import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import prisma from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { logError } from "@/lib/logger";

export async function POST(request, { params }) {
  try {
    const user = await getSessionUser();
    if (!user || !["FACULTY", "HOD", "ADMIN"].includes(user.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await params;
    const body = await request.json();
    const paperQuestionId = String(body.paperQuestionId || "");
    const replacementQuestionId = String(body.replacementQuestionId || "");

    const paper = await prisma.examPaper.findUnique({ where: { id } });
    if (!paper) {
      return NextResponse.json({ error: "Paper not found" }, { status: 404 });
    }
    if (paper.status === "APPROVED") {
      return NextResponse.json(
        { error: "Approved papers are locked and cannot be edited." },
        { status: 400 }
      );
    }

    const replacement = await prisma.question.findUnique({
      where: { id: replacementQuestionId },
    });
    if (!replacement || replacement.status !== "APPROVED") {
      return NextResponse.json(
        { error: "Replacement must be an Approved question." },
        { status: 400 }
      );
    }

    const updated = await prisma.paperQuestion.update({
      where: { id: paperQuestionId },
      data: {
        questionId: replacement.id,
      },
      include: {
        question: { include: { courseOutcome: true } },
      },
    });

    revalidatePath(`/papers/${id}`);
    return NextResponse.json({ paperQuestion: updated });
  } catch (err) {
    logError("PaperSwapAPI:POST", err);
    return NextResponse.json({ error: "Failed to swap question." }, { status: 500 });
  }
}
