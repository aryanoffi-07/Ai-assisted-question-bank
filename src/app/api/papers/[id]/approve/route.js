import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import prisma from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { logError } from "@/lib/logger";

export async function POST(request, { params }) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();
    const action = String(body.action || "").toUpperCase();
    const comment = String(body.comment || "").trim();

    if (action === "SEND_FOR_HOD") {
      if (!["FACULTY", "ADMIN", "HOD"].includes(user.role)) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      const paper = await prisma.examPaper.update({
        where: { id },
        data: { status: "PENDING_HOD" },
        include: { course: true },
      });
      await prisma.auditLog.create({
        data: {
          actorId: user.id,
          actorName: user.name,
          actorRole: user.role,
          action: "SENT_PAPER_FOR_HOD",
          entityType: "ExamPaper",
          entityId: id,
          details: `Sent ${paper.course.code} ${paper.title} (${paper.setLabel}) for HoD approval`,
        },
      });
      revalidatePath("/papers");
      revalidatePath(`/papers/${id}`);
      revalidatePath("/dashboard");
      return NextResponse.json({ paper });
    }

    if (action === "HOD_APPROVE" || action === "HOD_REVISION") {
      if (!["HOD", "ADMIN"].includes(user.role)) {
        return NextResponse.json(
          { error: "Only HoD or Admin can approve or return papers." },
          { status: 403 }
        );
      }
      const nextStatus =
        action === "HOD_APPROVE" ? "APPROVED" : "REVISION_REQUESTED";

      const paper = await prisma.examPaper.update({
        where: { id },
        data: {
          status: nextStatus,
          hodApprovedById: user.id,
          hodComment:
            comment ||
            (action === "HOD_APPROVE"
              ? "Approved for institutional examination delivery."
              : "Revision requested by HoD."),
        },
        include: { course: true, questions: true },
      });

      if (action === "HOD_APPROVE") {
        // Increment question usage counter when paper is approved
        await prisma.question.updateMany({
          where: { id: { in: paper.questions.map((pq) => pq.questionId) } },
          data: { timesUsed: { increment: 1 } },
        });
      }

      await prisma.auditLog.create({
        data: {
          actorId: user.id,
          actorName: user.name,
          actorRole: user.role,
          action:
            action === "HOD_APPROVE"
              ? "APPROVED_PAPER"
              : "REQUESTED_PAPER_REVISION",
          entityType: "ExamPaper",
          entityId: id,
          details: `${
            action === "HOD_APPROVE" ? "Approved" : "Returned"
          } ${paper.course.code} ${paper.title} (${paper.setLabel})`,
        },
      });

      revalidatePath("/papers");
      revalidatePath(`/papers/${id}`);
      revalidatePath("/dashboard");
      return NextResponse.json({ paper });
    }

    return NextResponse.json({ error: "Invalid paper action." }, { status: 400 });
  } catch (err) {
    logError("PaperApproveAPI:POST", err);
    return NextResponse.json(
      { error: "Failed to update paper approval status." },
      { status: 500 }
    );
  }
}
