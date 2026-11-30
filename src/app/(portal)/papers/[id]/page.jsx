import { notFound } from "next/navigation";
import prisma from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import PaperPreviewClient from "@/components/PaperPreviewClient";

export const metadata = {
  title: "Paper Preview & Question Set",
};

export const dynamic = "force-dynamic";

export default async function PaperDetailPage({ params }) {
  const { id } = await params;
  const user = await getSessionUser();

  const paper = await prisma.examPaper.findUnique({
    where: { id },
    include: {
      course: true,
      blueprint: true,
      createdBy: { select: { name: true } },
      questions: {
        orderBy: { orderIndex: "asc" },
        include: {
          question: { include: { courseOutcome: true } },
        },
      },
    },
  });

  if (!paper) notFound();

  const [siblingSets, replacementPool, otherPaperLinks] = await Promise.all([
    prisma.examPaper.findMany({
      where: { groupKey: paper.groupKey },
      orderBy: { setLabel: "asc" },
      select: { id: true, setLabel: true },
    }),
    prisma.question.findMany({
      where: { courseId: paper.courseId, status: "APPROVED" },
      include: { courseOutcome: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.paperQuestion.findMany({
      where: {
        paper: {
          courseId: paper.courseId,
          id: { not: paper.id },
        },
      },
      select: { questionId: true, paper: { select: { title: true } } },
    }),
  ]);

  const usedInOtherPapersMap = {};
  for (const link of otherPaperLinks) {
    usedInOtherPapersMap[link.questionId] = link.paper.title;
  }

  return (
    <PaperPreviewClient
      paper={paper}
      siblingSets={siblingSets}
      replacementPool={replacementPool}
      usedInOtherPapersMap={usedInOtherPapersMap}
      userRole={user?.role}
    />
  );
}
